import type { QueuedAction, QueueStorage } from './types'

const DB_NAME = 'trustflow-transaction-queue'
const DB_VERSION = 1
const STORE_NAME = 'queuedActions'

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)

    request.onupgradeneeded = () => {
      const db = request.result
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' })
      }
    }

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'))
  })
}

function runTransaction<T>(
  db: IDBDatabase,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, mode)
    const store = tx.objectStore(STORE_NAME)
    const request = run(store)

    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error('IndexedDB request failed'))
  })
}

/**
 * Durable `QueueStorage` backed by IndexedDB, so queued actions survive a
 * page reload or the browser being closed entirely — unlike `localStorage`,
 * it isn't subject to the (synchronous, size-limited) storage quota that
 * makes it a poor fit for durable queues, and reads/writes don't block the
 * main thread.
 *
 * Only call this in a browser; it throws if `indexedDB` isn't available.
 */
export function createIndexedDbStorage(): QueueStorage {
  if (typeof indexedDB === 'undefined') {
    throw new Error('IndexedDB is not available in this environment')
  }

  const dbPromise = openDb()

  return {
    async getAll() {
      const db = await dbPromise
      return runTransaction<QueuedAction[]>(db, 'readonly', (store) => store.getAll())
    },
    async put(action) {
      const db = await dbPromise
      await runTransaction(db, 'readwrite', (store) => store.put(action))
    },
    async delete(id) {
      const db = await dbPromise
      await runTransaction(db, 'readwrite', (store) => store.delete(id))
    },
  }
}
