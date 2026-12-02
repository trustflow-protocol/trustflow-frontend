import { useCallback, useEffect, useState, useSyncExternalStore } from 'react'
import { getTransactionQueue } from '../shared/transaction-queue/singleton'
import type { QueuedAction, QueueHandler } from '../shared/transaction-queue/types'

function getServerSnapshot(): ReadonlyArray<QueuedAction> {
  return []
}

export interface UseTransactionQueueResult {
  /** All queued actions, oldest first. */
  actions: ReadonlyArray<QueuedAction>
  /** Live `navigator.onLine` state. */
  isOnline: boolean
  /** Durably enqueues a new action. */
  enqueue: <TPayload>(kind: string, payload: TPayload) => Promise<QueuedAction<TPayload>>
  /** Resets a failed action back to pending and attempts to drain immediately. */
  retry: (id: string) => Promise<void>
  /** Permanently discards a queued action. */
  remove: (id: string) => Promise<void>
}

/**
 * Subscribes to the app-wide transaction queue and keeps `isOnline` in
 * sync with the browser's connectivity state. Automatically drains the
 * queue whenever the app transitions (or is already) online, so any
 * action queued while offline replays as soon as a connection — and a
 * handler for its `kind` — is available.
 */
export function useTransactionQueue(): UseTransactionQueueResult {
  const queue = getTransactionQueue()
  const actions = useSyncExternalStore(queue.subscribe, queue.getSnapshot, getServerSnapshot)
  // Always starts `true` — matching what SSR renders, since there's no
  // `navigator` on the server — and corrected (if needed) from inside the
  // effect below, which only runs after hydration. Reading the real
  // `navigator.onLine` here instead would mismatch the server-rendered HTML
  // whenever a user's very first paint happens while actually offline,
  // exactly the case this hook exists for.
  const [isOnline, setIsOnline] = useState(true)

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true)
      void queue.drain()
    }
    function handleOffline() {
      setIsOnline(false)
    }

    setIsOnline(navigator.onLine)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)

    // Covers the case where the app reloads while already online with
    // actions left over from a previous (now-closed) session.
    if (navigator.onLine) void queue.drain()

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [queue])

  const enqueue = useCallback(
    async <TPayload>(kind: string, payload: TPayload) => {
      const action = await queue.enqueue(kind, payload)
      // Don't make the caller wait for a future `online` event if we're
      // already online right now (e.g. connectivity was already back by
      // the time this was called, or the caller enqueues speculatively).
      if (navigator.onLine) void queue.drain()
      return action
    },
    [queue],
  )

  const retry = useCallback(
    async (id: string) => {
      await queue.retry(id)
      void queue.drain()
    },
    [queue],
  )

  const remove = useCallback((id: string) => queue.remove(id), [queue])

  return { actions, isOnline, enqueue, retry, remove }
}

/**
 * Registers (and keeps up to date) the replay handler for one action
 * `kind` on the app-wide transaction queue, for as long as the calling
 * component is mounted. `handler` should be stable (e.g. wrapped in
 * `useCallback`) to avoid re-registering on every render.
 */
export function useQueueHandler<TPayload>(kind: string, handler: QueueHandler<TPayload>): void {
  const queue = getTransactionQueue()

  useEffect(() => {
    queue.setHandler(kind, handler)
    return () => queue.clearHandler(kind)
  }, [queue, kind, handler])
}
