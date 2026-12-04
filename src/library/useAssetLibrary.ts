import { useCallback, useEffect, useRef, useState } from 'react'
import type { CalendarDoc } from '../calendar/model.ts'
import { BUILTIN_ASSETS } from './builtin/index.ts'
import { openDatabase, type Database } from './db.ts'
import { storageError, type LibraryError } from './errors.ts'
import { findAssetReferences } from './references.ts'
import { createLibrary, type Library, type LibraryData } from './store.ts'
import type { Asset } from './types.ts'

export type LibraryStatus = 'loading' | 'ready' | 'unavailable'
export type Outcome<T> = { ok: true; value: T } | { ok: false; error: LibraryError }

const NOTHING: LibraryData = { assets: [], prefs: new Map(), unreadable: 0 }

/*
 * The library as the screen sees it. What is shown is always read back from IndexedDB after a change,
 * so nothing appears saved unless it is. If storage cannot be used, the built-in collection remains.
 */
export function useAssetLibrary(calendar: CalendarDoc) {
  const [status, setStatus] = useState<LibraryStatus>('loading')
  const [data, setData] = useState<LibraryData>(NOTHING)
  const [problem, setProblem] = useState<string | null>(null)
  const library = useRef<Library | null>(null)
  // Deletion asks for references at the moment it happens, so it needs the latest calendar.
  const doc = useRef(calendar)
  useEffect(() => {
    doc.current = calendar
  }, [calendar])

  useEffect(() => {
    let left = false
    let db: Database | null = null
    const open = async () => {
      try {
        // Merely reading window.indexedDB can throw when site data is blocked.
        db = await openDatabase(window.indexedDB)
        if (left) return db.close()
        library.current = createLibrary({ db, builtins: BUILTIN_ASSETS, referencesTo: (id) => findAssetReferences(doc.current, id) })
        const loaded = await library.current.load()
        if (left) return
        setData(loaded)
        setStatus('ready')
      } catch (cause) {
        if (left) return
        setProblem(storageError(cause).message)
        setStatus('unavailable')
      }
    }
    void open()
    return () => {
      left = true
      library.current = null
      db?.close()
    }
  }, [])

  /** Runs one operation, then shows what is really stored. */
  const run = useCallback(async <T,>(work: (library: Library) => Promise<T>): Promise<Outcome<T>> => {
    const current = library.current
    if (!current) return { ok: false, error: storageError({ name: 'SecurityError' }) }
    let outcome: Outcome<T>
    try {
      outcome = { ok: true, value: await work(current) }
    } catch (cause) {
      outcome = { ok: false, error: storageError(cause) }
    }
    try {
      setData(await current.load())
      setProblem(null)
    } catch (cause) {
      setProblem(storageError(cause).message)
    }
    return outcome
  }, [])

  /** Reads without changing anything, so the lists on screen stay as they are. */
  const read = useCallback(async <T,>(work: (library: Library) => Promise<T>): Promise<Outcome<T>> => {
    const current = library.current
    if (!current) return { ok: false, error: storageError({ name: 'SecurityError' }) }
    try {
      return { ok: true, value: await work(current) }
    } catch (cause) {
      return { ok: false, error: storageError(cause) }
    }
  }, [])

  const assets: Asset[] = [...data.assets, ...BUILTIN_ASSETS]
  return { status, problem, assets, prefs: data.prefs, unreadable: data.unreadable, run, read }
}

export type AssetLibraryState = ReturnType<typeof useAssetLibrary>
