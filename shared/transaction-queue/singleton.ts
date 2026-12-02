import { createTransactionQueue, type TransactionQueue } from './queue-manager'
import { createIndexedDbStorage } from './indexeddb-storage'
import { createMemoryStorage } from './memory-storage'

let instance: TransactionQueue | null = null

/**
 * The app-wide transaction queue, created lazily on first access.
 *
 * Backed by IndexedDB in a real browser, or an in-memory store during SSR
 * (where nothing ever calls `enqueue`/`drain` anyway, since those are only
 * reachable from client-side event handlers).
 */
export function getTransactionQueue(): TransactionQueue {
  if (!instance) {
    const storage = typeof indexedDB !== 'undefined' ? createIndexedDbStorage() : createMemoryStorage()
    instance = createTransactionQueue(storage)
  }
  return instance
}

/**
 * Forces the next `getTransactionQueue()` call to create a brand new
 * instance. Test-only — lets each test start from an empty queue without
 * `jest.resetModules()`, which would also hand back a second, disconnected
 * copy of React and break any hook under test (its dispatcher ends up
 * null). Mirrors `clearAll()` in shared/optimistic/escrow-state.ts.
 */
export function resetTransactionQueueForTests(): void {
  instance = null
}
