import { createTransactionQueue, type TransactionQueue } from './queue-manager'
import { createMemoryStorage } from './memory-storage'
import type { QueueStorage } from './types'

function createQueue(storage: QueueStorage = createMemoryStorage()): TransactionQueue {
  return createTransactionQueue(storage)
}

describe('TransactionQueue', () => {
  it('starts empty and hydrates from storage', async () => {
    const queue = createQueue()
    await queue.ready()
    expect(queue.getSnapshot()).toEqual([])
  })

  it('restores previously persisted actions on creation', async () => {
    const storage = createMemoryStorage()
    const seed = await createQueue(storage).enqueue('test_kind', { foo: 'bar' })

    // A fresh queue instance over the same storage simulates a page reload.
    const reloaded = createTransactionQueue(storage)
    await reloaded.ready()

    expect(reloaded.getSnapshot()).toHaveLength(1)
    expect(reloaded.getSnapshot()[0]).toMatchObject({ id: seed.id, kind: 'test_kind', payload: { foo: 'bar' } })
  })

  it('enqueue adds a pending action and notifies subscribers', async () => {
    const queue = createQueue()
    await queue.ready()

    const listener = jest.fn()
    queue.subscribe(listener)

    const action = await queue.enqueue('milestone_action', { gigId: 'abc', milestoneIndex: 0 })

    expect(action.status).toBe('pending')
    expect(action.attempts).toBe(0)
    expect(queue.getSnapshot()).toHaveLength(1)
    expect(listener).toHaveBeenCalled()
  })

  it('keeps actions ordered oldest-first', async () => {
    const queue = createQueue()
    await queue.ready()

    const first = await queue.enqueue('a', 1)
    const second = await queue.enqueue('a', 2)

    expect(queue.getSnapshot().map((a) => a.id)).toEqual([first.id, second.id])
  })

  it('drain leaves an action pending when no handler is registered for its kind', async () => {
    const queue = createQueue()
    await queue.ready()
    await queue.enqueue('unregistered_kind', {})

    const result = await queue.drain()

    expect(result).toEqual({ attempted: 0, succeeded: 0, failed: 0 })
    expect(queue.getSnapshot()[0].status).toBe('pending')
  })

  it('drain replays a pending action through its handler and removes it on success', async () => {
    const queue = createQueue()
    await queue.ready()
    const handler = jest.fn().mockResolvedValue(undefined)
    queue.setHandler('create_gig_escrow', handler)

    await queue.enqueue('create_gig_escrow', { depositor: 'GABC' })
    const result = await queue.drain()

    expect(handler).toHaveBeenCalledWith({ depositor: 'GABC' })
    expect(result).toEqual({ attempted: 1, succeeded: 1, failed: 0 })
    expect(queue.getSnapshot()).toEqual([])
  })

  it('marks an action failed and increments attempts when its handler throws', async () => {
    const queue = createQueue()
    await queue.ready()
    queue.setHandler('milestone_action', jest.fn().mockRejectedValue(new Error('bad sequence number')))

    await queue.enqueue('milestone_action', {})
    const result = await queue.drain()

    expect(result).toEqual({ attempted: 1, succeeded: 0, failed: 1 })
    const [action] = queue.getSnapshot()
    expect(action.status).toBe('failed')
    expect(action.attempts).toBe(1)
    expect(action.lastError).toBe('bad sequence number')
  })

  it('does not replay actions that are already failed until retried', async () => {
    const queue = createQueue()
    await queue.ready()
    const handler = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    queue.setHandler('k', handler)

    await queue.enqueue('k', {})
    await queue.drain() // fails, marks 'failed'
    await queue.drain() // should NOT retry a 'failed' action automatically

    expect(handler).toHaveBeenCalledTimes(1)
    expect(queue.getSnapshot()[0].status).toBe('failed')
  })

  it('retry resets a failed action back to pending so the next drain can replay it', async () => {
    const queue = createQueue()
    await queue.ready()
    const handler = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
    queue.setHandler('k', handler)

    const action = await queue.enqueue('k', {})
    await queue.drain()
    expect(queue.getSnapshot()[0].status).toBe('failed')

    await queue.retry(action.id)
    expect(queue.getSnapshot()[0]).toMatchObject({ status: 'pending', lastError: undefined })

    const result = await queue.drain()
    expect(result).toEqual({ attempted: 1, succeeded: 1, failed: 0 })
    expect(queue.getSnapshot()).toEqual([])
  })

  it('remove permanently discards an action', async () => {
    const queue = createQueue()
    await queue.ready()
    const action = await queue.enqueue('k', {})

    await queue.remove(action.id)

    expect(queue.getSnapshot()).toEqual([])
  })

  it('persists mutations to storage so they are visible to a fresh instance', async () => {
    const storage = createMemoryStorage()
    const queue = createTransactionQueue(storage)
    await queue.ready()
    queue.setHandler('k', jest.fn().mockRejectedValue(new Error('down')))

    const action = await queue.enqueue('k', { x: 1 })
    await queue.drain() // -> failed, persisted

    const reloaded = createTransactionQueue(storage)
    await reloaded.ready()
    expect(reloaded.getSnapshot()).toEqual([
      expect.objectContaining({ id: action.id, status: 'failed', attempts: 1 }),
    ])
  })

  it('ignores concurrent drain calls rather than racing them', async () => {
    const queue = createQueue()
    await queue.ready()

    let resolveHandler: () => void = () => {}
    let onHandlerCalled: () => void = () => {}
    const handlerCalled = new Promise<void>((resolve) => {
      onHandlerCalled = resolve
    })
    const handler = jest.fn(() => {
      onHandlerCalled()
      return new Promise<void>((resolve) => {
        resolveHandler = resolve
      })
    })
    queue.setHandler('k', handler)
    await queue.enqueue('k', {})

    const first = queue.drain()
    const second = queue.drain()

    // Don't resolve the in-flight handler until drain() has actually called
    // it — otherwise this resolves a dummy promise before `handler` ever
    // reassigns `resolveHandler`, and the real one hangs forever.
    await handlerCalled
    resolveHandler()
    const [firstResult, secondResult] = await Promise.all([first, second])

    expect(handler).toHaveBeenCalledTimes(1)
    expect(secondResult).toEqual({ attempted: 0, succeeded: 0, failed: 0 })
    expect(firstResult).toEqual({ attempted: 1, succeeded: 1, failed: 0 })
  })

  it('clearHandler stops an action from being replayed until a handler is set again', async () => {
    const queue = createQueue()
    await queue.ready()
    const handler = jest.fn().mockResolvedValue(undefined)
    queue.setHandler('k', handler)
    queue.clearHandler('k')

    await queue.enqueue('k', {})
    const result = await queue.drain()

    expect(handler).not.toHaveBeenCalled()
    expect(result).toEqual({ attempted: 0, succeeded: 0, failed: 0 })
  })
})
