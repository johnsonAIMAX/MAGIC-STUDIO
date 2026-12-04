import { useCallback, useEffect, useRef, useState } from 'react'
import { useHistory } from '../history'
import { beginStroke, extendStroke, finishStroke, revertStroke, toggleDelta, union, type Box, type BrushMode, type Stroke, type StrokeDelta } from './maskEngine'
import { exportCutout, loadSurface, paint, releaseSurface, type Surface } from './surface'

/*
 * Manual mask repair session. It has its own history of the same kind as the project's: each snapshot
 * lists the ids of the strokes in effect, and the compressed deltas are kept beside it. Apply records
 * the repaired cutout as one new derived asset in the project history; Cancel discards everything.
 */

export type Tool = BrushMode | 'pan'
type Session = { cutoutUrl: string }
type Strokes = { ids: number[] }

type Options = {
  originalFile: Blob
  onApply: (blob: Blob, width: number, height: number) => void
  onExit: () => void
}

export function useMaskRepair({ originalFile, onApply, onExit }: Options) {
  const [session, setSession] = useState<Session | null>(null)
  const [status, setStatus] = useState<'loading' | 'ready' | 'saving' | 'error'>('loading')
  const [tool, setTool] = useState<Tool>('keep')
  const [size, setSize] = useState(32) // brush diameter in screen px
  const [hardness, setHardness] = useState(0.6)
  const [highlight, setHighlight] = useState(true)
  const [compare, setCompare] = useState(false)
  const [stroking, setStroking] = useState(false)

  const history = useHistory<Strokes>({ ids: [] })
  const surface = useRef<Surface | null>(null)
  const canvas = useRef<HTMLCanvasElement | null>(null)
  const deltas = useRef(new Map<number, StrokeDelta>())
  const applied = useRef(new Set<number>()) // strokes currently baked into the mask
  const live = useRef<Stroke | null>(null)
  const nextId = useRef(1)
  const highlightRef = useRef(highlight)

  const repaint = useCallback((box?: Box | null) => {
    const s = surface.current
    if (!s || !canvas.current || box === null) return
    paint(s, canvas.current, box ?? { x: 0, y: 0, w: s.mask.width, h: s.mask.height }, highlightRef.current)
  }, [])

  const dispose = useCallback(() => {
    if (surface.current) releaseSurface(surface.current)
    surface.current = null
    deltas.current.clear()
    applied.current.clear()
    live.current = null
  }, [])

  // Load the original and the cutout's mask when a session starts.
  useEffect(() => {
    if (!session) return
    let stale = false
    loadSurface(originalFile, session.cutoutUrl).then(
      (s) => {
        if (stale) return releaseSurface(s)
        surface.current = s
        setStatus('ready')
      },
      () => !stale && setStatus('error'),
    )
    return () => {
      stale = true
      dispose()
    }
  }, [session, originalFile, dispose])

  /** The stage hands over its preview canvas once the mask is ready. */
  const attach = useCallback(
    (el: HTMLCanvasElement | null) => {
      // Leaving: free the full-resolution preview buffer right away rather than waiting for GC.
      if (!el && canvas.current) canvas.current.width = canvas.current.height = 0
      canvas.current = el
      const s = surface.current
      if (el && s) {
        el.width = s.mask.width
        el.height = s.mask.height
        repaint()
      }
    },
    [repaint],
  )

  useEffect(() => {
    highlightRef.current = highlight
    repaint()
  }, [highlight, repaint])

  // Undo / redo: bring the mask in line with the strokes the history says are in effect.
  useEffect(() => {
    const s = surface.current
    if (!s) return
    const wanted = new Set(history.present.ids)
    let box: Box | null = null
    for (const id of [...applied.current]) {
      if (!wanted.has(id)) {
        box = union(box, toggleDelta(s.mask, deltas.current.get(id)!))
        applied.current.delete(id)
      }
    }
    for (const id of wanted) {
      if (!applied.current.has(id)) {
        box = union(box, toggleDelta(s.mask, deltas.current.get(id)!))
        applied.current.add(id)
      }
    }
    repaint(box)
  }, [history.present, repaint])

  // Free deltas that can no longer be toggled: in every reachable state, or in none.
  useEffect(() => {
    const counts = new Map<number, number>()
    for (const entry of history.entries) for (const id of entry.ids) counts.set(id, (counts.get(id) ?? 0) + 1)
    for (const id of deltas.current.keys()) {
      const n = counts.get(id) ?? 0
      if (n === 0 || n === history.entries.length) deltas.current.delete(id)
    }
  }, [history.entries])

  const start = (cutoutUrl: string) => {
    history.reset({ ids: [] })
    setStatus('loading')
    setTool('keep')
    setCompare(false)
    setSession({ cutoutUrl })
  }

  const exit = () => {
    setSession(null)
    history.reset({ ids: [] })
    onExit()
  }

  // ---- Strokes (mask coordinates) ----
  const strokeStart = (x: number, y: number, radius: number) => {
    const s = surface.current
    if (!s || status !== 'ready' || tool === 'pan') return false
    live.current = beginStroke({ mode: tool, radius, hardness })
    setStroking(true)
    repaint(extendStroke(s.mask, live.current, x, y))
    return true
  }
  const strokeMove = (x: number, y: number) => {
    if (surface.current && live.current) repaint(extendStroke(surface.current.mask, live.current, x, y))
  }
  /** One completed stroke = one history entry; a stroke that changed nothing adds none. */
  const strokeEnd = () => {
    const s = surface.current
    const stroke = live.current
    if (!s || !stroke) return
    live.current = null
    setStroking(false)
    const delta = finishStroke(s.mask, stroke)
    if (!delta) return
    const id = nextId.current++
    deltas.current.set(id, delta)
    applied.current.add(id)
    history.set((prev) => ({ ids: [...prev.ids, id] }))
  }
  const strokeAbort = () => {
    const s = surface.current
    if (!s || !live.current) return
    repaint(revertStroke(s.mask, live.current))
    live.current = null
    setStroking(false)
  }

  const apply = async () => {
    const s = surface.current
    if (!s || !canvas.current || status !== 'ready') return
    if (s.mask.data.every((v, i) => v === s.base[i])) return exit() // nothing changed
    setStatus('saving')
    try {
      const blob = await exportCutout(s, canvas.current)
      onApply(blob, s.mask.width, s.mask.height)
      exit()
    } catch {
      repaint()
      setStatus('error')
    }
  }

  /** Read-only figures for the status line. */
  const memory = () => ({ strokes: history.present.ids.length, deltaBytes: [...deltas.current.values()].reduce((n, d) => n + d.bytes, 0) })

  return {
    active: session !== null,
    status,
    tool,
    setTool,
    size,
    setSize,
    hardness,
    setHardness,
    highlight,
    setHighlight,
    compare,
    setCompare,
    stroking,
    history,
    start,
    cancel: exit,
    apply,
    attach,
    strokeStart,
    strokeMove,
    strokeEnd,
    strokeAbort,
    memory,
  }
}

export type MaskRepairState = ReturnType<typeof useMaskRepair>
