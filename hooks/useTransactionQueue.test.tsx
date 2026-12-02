import { act, renderHook, waitFor } from '@testing-library/react'
import { useTransactionQueue, useQueueHandler } from './useTransactionQueue'
import { resetTransactionQueueForTests } from '../shared/transaction-queue/singleton'

function setOnline(value: boolean) {
  Object.defineProperty(window.navigator, 'onLine', { value, configurable: true })
}

describe('useTransactionQueue', () => {
  beforeEach(() => {
    resetTransactionQueueForTests()
    setOnline(true)
  })

  it('enqueues an action and reflects it in `actions`', async () => {
    const { result } = renderHook(() => useTransactionQueue())

    await act(async () => {
      await result.current.enqueue('test_kind', { foo: 1 })
    })

    expect(result.current.actions).toHaveLength(1)
    expect(result.current.actions[0]).toMatchObject({ kind: 'test_kind', payload: { foo: 1 }, status: 'pending' })
  })

  it('tracks navigator.onLine and updates on online/offline events', async () => {
    setOnline(false)
    const { result } = renderHook(() => useTransactionQueue())

    expect(result.current.isOnline).toBe(false)

    await act(async () => {
      setOnline(true)
      window.dispatchEvent(new Event('online'))
    })
    expect(result.current.isOnline).toBe(true)

    await act(async () => {
      setOnline(false)
      window.dispatchEvent(new Event('offline'))
    })
    expect(result.current.isOnline).toBe(false)
  })

  it('replays a queued action through its registered handler when the app comes back online', async () => {
    setOnline(false)
    const handler = jest.fn().mockResolvedValue(undefined)

    const { result } = renderHook(() => {
      useQueueHandler('milestone_action', handler)
      return useTransactionQueue()
    })

    await act(async () => {
      await result.current.enqueue('milestone_action', { gigId: 'abc', milestoneIndex: 0 })
    })
    expect(result.current.actions).toHaveLength(1)
    expect(handler).not.toHaveBeenCalled()

    await act(async () => {
      setOnline(true)
      window.dispatchEvent(new Event('online'))
    })

    await waitFor(() => expect(result.current.actions).toHaveLength(0))
    expect(handler).toHaveBeenCalledWith({ gigId: 'abc', milestoneIndex: 0 })
  })

  it('does not replay an action whose kind has no registered handler', async () => {
    setOnline(false)
    const { result } = renderHook(() => useTransactionQueue())

    await act(async () => {
      await result.current.enqueue('unregistered_kind', {})
    })

    await act(async () => {
      setOnline(true)
      window.dispatchEvent(new Event('online'))
    })

    expect(result.current.actions).toHaveLength(1)
    expect(result.current.actions[0].status).toBe('pending')
  })

  it('retry resets a failed action to pending and re-drains', async () => {
    setOnline(true)
    const handler = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)

    const { result } = renderHook(() => {
      useQueueHandler('k', handler)
      return useTransactionQueue()
    })

    let actionId = ''
    await act(async () => {
      const action = await result.current.enqueue('k', {})
      actionId = action.id
    })
    // enqueue() drains immediately since we're online; wait for that
    // in-flight replay (which fails once) to settle.
    await waitFor(() => expect(result.current.actions[0]?.status).toBe('failed'))

    await act(async () => {
      await result.current.retry(actionId)
    })

    await waitFor(() => expect(result.current.actions).toHaveLength(0))
    expect(handler).toHaveBeenCalledTimes(2)
  })
})
