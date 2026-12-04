import { useCallback, useMemo, useReducer } from 'react'

/*
 * Generic undo / redo history for small, serialisable editing state.
 *
 * - Stores whole snapshots, so undo and redo restore exact prior states.
 * - A change equal to the present state creates no entry.
 * - New changes after an undo discard the redo branch.
 * - Changes sharing a `group` key (optionally within `windowMs`) merge into one entry,
 *   e.g. typing into a field or a burst of wheel zooming.
 * - At most `limit` states are kept (present included); the oldest are dropped.
 *
 * Callers must only put editable project data in here: never image binaries, object URLs,
 * gesture state, open panels or validation errors. Any future editing feature extends the
 * snapshot type instead of adding its own undo system.
 */

export const HISTORY_LIMIT = 50

export type SetOptions = {
  /** Consecutive changes with the same group merge into one entry. */
  group?: string
  /** Only merge when the previous change in the group was this recent. Default: no time limit. */
  windowMs?: number
}

type State<T> = {
  past: T[]
  present: T
  future: T[]
  group: { key: string; at: number } | null
}

type Action<T> =
  | { type: 'set'; next: T | ((prev: T) => T); group?: string; windowMs: number; now: number; limit: number; equals: (a: T, b: T) => boolean }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'reset'; present: T | ((prev: T) => T) }

function reducer<T>(s: State<T>, a: Action<T>): State<T> {
  switch (a.type) {
    case 'set': {
      const next = typeof a.next === 'function' ? (a.next as (prev: T) => T)(s.present) : a.next
      if (a.equals(s.present, next)) return s

      const merge = a.group !== undefined && s.group?.key === a.group && a.now - s.group.at <= a.windowMs
      if (merge) {
        // A group that ends where it started leaves no entry behind.
        const before = s.past[s.past.length - 1]
        if (before !== undefined && a.equals(before, next)) {
          return { past: s.past.slice(0, -1), present: before, future: [], group: null }
        }
        return { ...s, present: next, future: [], group: { key: a.group!, at: a.now } }
      }

      return {
        past: [...s.past, s.present].slice(-(a.limit - 1)),
        present: next,
        future: [],
        group: a.group !== undefined ? { key: a.group, at: a.now } : null,
      }
    }
    case 'undo': {
      if (!s.past.length) return s
      return { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future], group: null }
    }
    case 'redo': {
      if (!s.future.length) return s
      return { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1), group: null }
    }
    case 'reset': {
      const present = typeof a.present === 'function' ? (a.present as (prev: T) => T)(s.present) : a.present
      return { past: [], present, future: [], group: null }
    }
  }
}

/** The rules behind useHistory, exported so they can be tested without a screen. */
export { reducer as historyReducer }

/** Structural equality for small JSON-like snapshots. */
export const sameJSON = <T,>(a: T, b: T) => a === b || JSON.stringify(a) === JSON.stringify(b)

export type History<T> = {
  present: T
  canUndo: boolean
  canRedo: boolean
  undoCount: number
  redoCount: number
  /** Every state still reachable by undo / redo (oldest first). Used to release resources no state refers to. */
  entries: readonly T[]
  set: (next: T | ((prev: T) => T), options?: SetOptions) => void
  undo: () => void
  redo: () => void
  /** Replaces the whole history with one state (e.g. a new image). */
  reset: (present: T | ((prev: T) => T)) => void
}

export function useHistory<T>(
  initial: T | (() => T),
  { limit = HISTORY_LIMIT, equals = sameJSON }: { limit?: number; equals?: (a: T, b: T) => boolean } = {},
): History<T> {
  const [state, dispatch] = useReducer(
    reducer as (s: State<T>, a: Action<T>) => State<T>,
    initial,
    (init): State<T> => ({ past: [], present: typeof init === 'function' ? (init as () => T)() : init, future: [], group: null }),
  )

  const set = useCallback(
    (next: T | ((prev: T) => T), options: SetOptions = {}) =>
      dispatch({ type: 'set', next, group: options.group, windowMs: options.windowMs ?? Infinity, now: Date.now(), limit, equals }),
    [limit, equals],
  )
  const undo = useCallback(() => dispatch({ type: 'undo' }), [])
  const redo = useCallback(() => dispatch({ type: 'redo' }), [])
  const reset = useCallback((present: T | ((prev: T) => T)) => dispatch({ type: 'reset', present }), [])

  return useMemo(
    () => ({
      present: state.present,
      canUndo: state.past.length > 0,
      canRedo: state.future.length > 0,
      undoCount: state.past.length,
      redoCount: state.future.length,
      entries: [...state.past, state.present, ...state.future],
      set,
      undo,
      redo,
      reset,
    }),
    [state, set, undo, redo, reset],
  )
}
