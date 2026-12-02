/**
 * Types for the offline transaction queue.
 *
 * Queued actions are plain, serializable data — never closures or signed
 * transaction envelopes — because they must survive a page reload via
 * IndexedDB. The code that actually rebuilds and (re-)signs a transaction
 * from an action's payload is registered separately as a `QueueHandler`,
 * keyed by `kind`, and looked up at replay time.
 */

export type QueuedActionStatus = 'pending' | 'replaying' | 'failed'

export interface QueuedAction<TPayload = unknown> {
  id: string
  /** Identifies which registered handler can replay this action. */
  kind: string
  /** Serializable parameters the handler needs to rebuild the action. */
  payload: TPayload
  createdAt: number
  /** Number of replay attempts made so far (0 before the first attempt). */
  attempts: number
  status: QueuedActionStatus
  /** Set when the most recent replay attempt failed. */
  lastError?: string
}

/**
 * Storage backend for the queue. Implementations must be safe to call
 * before the store has fully hydrated (e.g. return `[]` from `getAll()`).
 */
export interface QueueStorage {
  getAll(): Promise<QueuedAction[]>
  put(action: QueuedAction): Promise<void>
  delete(id: string): Promise<void>
}

/**
 * Replays a single queued action — rebuilding and (re-)signing the
 * underlying transaction against current state as needed. Should throw
 * with a descriptive message on failure; the queue manager handles
 * retries/bookkeeping.
 */
export type QueueHandler<TPayload = unknown> = (payload: TPayload) => Promise<void>

export interface DrainResult {
  attempted: number
  succeeded: number
  failed: number
}
