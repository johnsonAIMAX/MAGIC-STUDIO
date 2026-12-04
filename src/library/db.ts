/*
 * A thin promise layer over IndexedDB. The one rule that matters: run() resolves only after the
 * transaction has COMMITTED, so a save that fails at commit time (a full disk, usually) is never
 * reported as saved, and everything one run() writes is kept or discarded together.
 */
import { storageError } from './errors.ts'

export const DB_NAME = 'magic-studio-library'
export const DB_VERSION = 1

export const STORES = {
  /** UserAsset records (details and thumbnail), keyed by id. */
  assets: 'assets',
  /** The full pictures: { id, image: Blob }. Apart, so listing the library does not load them. */
  files: 'files',
  /** AssetPrefs (favourite, last use) for built-in and user assets alike, keyed by id. */
  prefs: 'prefs',
} as const

export type StoreName = (typeof STORES)[keyof typeof STORES]

/** Only await these calls inside run(): waiting for anything else lets the transaction close. */
export type Tx = {
  get: <T>(store: StoreName, key: string) => Promise<T | undefined>
  getAll: <T>(store: StoreName) => Promise<T[]>
  put: (store: StoreName, value: { id: string }) => void
  delete: (store: StoreName, key: string) => void
}

export type Database = {
  run: <T>(stores: StoreName[], mode: IDBTransactionMode, work: (tx: Tx) => T | Promise<T>) => Promise<T>
  close: () => void
}

const result = <T>(request: IDBRequest) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result as T)
    request.onerror = () => reject(request.error)
  })

export async function openDatabase(factory: IDBFactory | undefined, name = DB_NAME): Promise<Database> {
  if (!factory) throw storageError({ name: 'SecurityError' })
  let db: IDBDatabase
  try {
    db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = factory.open(name, DB_VERSION)
      request.onupgradeneeded = () => {
        for (const store of Object.values(STORES)) {
          if (!request.result.objectStoreNames.contains(store)) request.result.createObjectStore(store, { keyPath: 'id' })
        }
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('database upgrade blocked'))
    })
  } catch (cause) {
    throw storageError(cause)
  }
  // Let a newer version of the app (in another tab) upgrade instead of blocking it.
  db.onversionchange = () => db.close()

  return {
    close: () => db.close(),
    async run(stores, mode, work) {
      try {
        const transaction = db.transaction(stores, mode)
        const committed = new Promise<void>((resolve, reject) => {
          transaction.oncomplete = () => resolve()
          transaction.onabort = () => reject(transaction.error ?? new Error('transaction aborted'))
        })
        committed.catch(() => {}) // handled below; this stops an early abort being reported twice
        const store = (n: StoreName) => transaction.objectStore(n)
        let value
        try {
          value = await work({
            get: (n, key) => result(store(n).get(key)),
            getAll: (n) => result(store(n).getAll()),
            put: (n, record) => void store(n).put(record),
            delete: (n, key) => void store(n).delete(key),
          })
        } catch (cause) {
          try {
            transaction.abort()
          } catch {
            // already finished
          }
          // A request fails when the transaction aborts; the transaction knows the real reason.
          throw transaction.error ?? cause
        }
        await committed
        return value
      } catch (cause) {
        throw storageError(cause)
      }
    },
  }
}
