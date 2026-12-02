import type { QueuedAction, QueueStorage } from './types'

/**
 * Non-durable `QueueStorage` backed by a plain in-memory map.
 *
 * Used during SSR (where IndexedDB doesn't exist) and in tests, where it
 * also doubles as a way to exercise `TransactionQueue`'s logic without a
 * browser. Never use this in a real browser session — queued actions
 * would be lost on reload, defeating the point of the feature.
 */
export function createMemoryStorage(): QueueStorage {
  const store = new Map<string, QueuedAction>()

  return {
    async getAll() {
      return Array.from(store.values())
    },
    async put(action) {
      store.set(action.id, action)
    },
    async delete(id) {
      store.delete(id)
    },
  }
}
