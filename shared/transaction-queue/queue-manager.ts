/**
 * Durable, framework-agnostic transaction queue.
 *
 * Follows the same module-level pub-sub pattern as
 * shared/optimistic/escrow-state.ts (designed for React's
 * `useSyncExternalStore`), but is created via a factory rather than a bare
 * singleton so it can be backed by different `QueueStorage` implementations
 * — IndexedDB in the browser, an in-memory map in tests/SSR.
 *
 * Queued actions are plain data (see types.ts); the code that knows how to
 * actually replay a given `kind` of action is registered separately via
 * `setHandler`, so this module has no knowledge of escrow contracts,
 * wallets, or any other domain concern.
 */
import type {
  DrainResult,
  QueueHandler,
  QueuedAction,
  QueueStorage,
} from './types'

export interface TransactionQueue {
  /** Subscribe to queue changes. Returns an unsubscribe function. */
  subscribe(listener: () => void): () => void
  /** Synchronous snapshot of all queued actions, oldest first. */
  getSnapshot(): ReadonlyArray<QueuedAction>
  /** Resolves once the queue has hydrated from storage. */
  ready(): Promise<void>
  /** Durably enqueues a new action and returns it. */
  enqueue<TPayload>(kind: string, payload: TPayload): Promise<QueuedAction<TPayload>>
  /** Registers (or replaces) the replay handler for a given action kind. */
  setHandler<TPayload>(kind: string, handler: QueueHandler<TPayload>): void
  /** Unregisters the replay handler for a given action kind, if any. */
  clearHandler(kind: string): void
  /**
   * Attempts to replay every pending action once, in the order it was
   * queued. An action with no registered handler is left pending for the
   * next drain. Concurrent calls while a drain is already running are
   * no-ops (returning a zeroed result) rather than racing each other.
   */
  drain(): Promise<DrainResult>
  /** Resets a failed action back to pending so the next drain retries it. */
  retry(id: string): Promise<void>
  /** Permanently discards a queued action. */
  remove(id: string): Promise<void>
}

export function createTransactionQueue(storage: QueueStorage): TransactionQueue {
  const actions = new Map<string, QueuedAction>()
  const listeners = new Set<() => void>()
  const handlers = new Map<string, QueueHandler>()
  let draining = false

  function snapshotArray(): QueuedAction[] {
    return Array.from(actions.values()).sort((a, b) => a.createdAt - b.createdAt)
  }

  let cached: ReadonlyArray<QueuedAction> = snapshotArray()

  function invalidate(): void {
    cached = snapshotArray()
    for (const listener of listeners) listener()
  }

  // Hydrate from durable storage once at creation. All mutating methods
  // await this first, so a slow initial `getAll()` can never resolve after
  // (and clobber) a mutation made once the queue already looked ready.
  const hydrated: Promise<void> = storage.getAll().then((all) => {
    for (const action of all) actions.set(action.id, action)
    invalidate()
  })

  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },

    getSnapshot() {
      return cached
    },

    ready() {
      return hydrated
    },

    async enqueue(kind, payload) {
      await hydrated
      const action: QueuedAction = {
        id: `${kind}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
        kind,
        payload,
        createdAt: Date.now(),
        attempts: 0,
        status: 'pending',
      }
      actions.set(action.id, action)
      invalidate()
      await storage.put(action)
      return action as QueuedAction<typeof payload>
    },

    setHandler(kind, handler) {
      handlers.set(kind, handler as QueueHandler)
    },

    clearHandler(kind) {
      handlers.delete(kind)
    },

    async drain() {
      await hydrated
      if (draining) return { attempted: 0, succeeded: 0, failed: 0 }
      draining = true

      let attempted = 0
      let succeeded = 0
      let failed = 0

      try {
        const pending = snapshotArray().filter((action) => action.status === 'pending')

        for (const action of pending) {
          const handler = handlers.get(action.kind)
          if (!handler) continue // no owner mounted right now; try again on the next drain

          attempted += 1
          actions.set(action.id, { ...action, status: 'replaying' })
          invalidate()

          try {
            await handler(action.payload)
            actions.delete(action.id)
            invalidate()
            await storage.delete(action.id)
            succeeded += 1
          } catch (err) {
            const lastError = err instanceof Error ? err.message : String(err)
            const failedAction: QueuedAction = {
              ...action,
              status: 'failed',
              attempts: action.attempts + 1,
              lastError,
            }
            actions.set(action.id, failedAction)
            invalidate()
            await storage.put(failedAction)
            failed += 1
          }
        }
      } finally {
        draining = false
      }

      return { attempted, succeeded, failed }
    },

    async retry(id) {
      await hydrated
      const action = actions.get(id)
      if (!action) return
      const reset: QueuedAction = { ...action, status: 'pending', lastError: undefined }
      actions.set(id, reset)
      invalidate()
      await storage.put(reset)
    },

    async remove(id) {
      await hydrated
      actions.delete(id)
      invalidate()
      await storage.delete(id)
    },
  }
}
