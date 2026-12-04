/*
 * A small in-memory stand-in for the part of IndexedDB that src/library/db.ts uses, so the real
 * storage code runs under Node. Like the real thing: requests answer asynchronously, a transaction
 * commits once it has gone idle, and an aborted one leaves no trace. It can be told to fail.
 */
type Records = Map<string, unknown>
type Stored = { version: number; stores: Map<string, Records> }

export function fakeIndexedDB() {
  const databases = new Map<string, Stored>()
  const faults: { commit?: string; request?: string; open?: string } = {}

  function transaction(db: Stored, names: string[], mode: string) {
    let working: Map<string, Records> | null = null
    let pending = 0
    let finished = false
    const tx = {
      error: null as DOMException | null,
      oncomplete: null as null | (() => void),
      onabort: null as null | (() => void),
      abort() {
        if (finished) throw new DOMException('finished', 'InvalidStateError')
        finished = true
        setTimeout(() => tx.onabort?.())
      },
      objectStore(name: string) {
        if (!names.includes(name)) throw new DOMException(name, 'NotFoundError')
        const records = () => {
          working ??= new Map(names.map((n) => [n, new Map(db.stores.get(n))]))
          return working.get(name)!
        }
        const request = (work: () => unknown, writes = false) => {
          if (finished) throw new DOMException('finished', 'TransactionInactiveError')
          if (writes && mode !== 'readwrite') throw new DOMException('read only', 'ReadOnlyError')
          const r = { result: undefined as unknown, error: null as DOMException | null, onsuccess: null as null | (() => void), onerror: null as null | (() => void) }
          pending++
          queueMicrotask(() => {
            pending--
            if (!finished && faults.request) {
              r.error = new DOMException('request failed', faults.request)
              tx.error = r.error
              tx.abort()
            }
            if (finished) {
              r.error ??= new DOMException('aborted', 'AbortError')
              return r.onerror?.()
            }
            r.result = work()
            r.onsuccess?.()
            setTimeout(settle)
          })
          return r
        }
        return {
          get: (key: string) => request(() => structuredClone(records().get(key))),
          getAll: () => request(() => [...records().values()].map((v) => structuredClone(v))),
          put: (value: { id: string }) => {
            const copy = structuredClone(value)
            return request(() => records().set(copy.id, copy), true)
          },
          delete: (key: string) => request(() => records().delete(key), true),
        }
      },
    }
    function settle() {
      if (finished || pending) return
      finished = true
      if (faults.commit && mode === 'readwrite') {
        tx.error = new DOMException('commit failed', faults.commit)
        return tx.onabort?.()
      }
      if (mode === 'readwrite') for (const [name, records] of working ?? []) db.stores.set(name, records)
      tx.oncomplete?.()
    }
    setTimeout(settle)
    return tx
  }

  const factory = {
    open(name: string, version: number) {
      const r = { result: undefined as unknown, error: null as DOMException | null, onsuccess: null as null | (() => void), onerror: null as null | (() => void), onupgradeneeded: null as null | (() => void), onblocked: null }
      queueMicrotask(() => {
        if (faults.open) {
          r.error = new DOMException('open failed', faults.open)
          return r.onerror?.()
        }
        const stored = databases.get(name) ?? { version: 0, stores: new Map<string, Records>() }
        databases.set(name, stored)
        let closed = false
        r.result = {
          objectStoreNames: { contains: (n: string) => stored.stores.has(n) },
          createObjectStore: (n: string) => void stored.stores.set(n, new Map()),
          transaction: (names: string[], mode: string) => {
            if (closed) throw new DOMException('closed', 'InvalidStateError')
            return transaction(stored, names, mode)
          },
          close: () => void (closed = true),
        }
        if (stored.version < version) {
          stored.version = version
          r.onupgradeneeded?.()
        }
        r.onsuccess?.()
      })
      return r
    },
  }

  return {
    factory: factory as unknown as IDBFactory,
    faults,
    /** What is really on "disk". */
    records: (store: string, database = 'magic-studio-library') => databases.get(database)!.stores.get(store)!,
  }
}
