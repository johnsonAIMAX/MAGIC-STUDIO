import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { BrushIcon, CheckIcon, EraserIcon, FitIcon, HandIcon, ZoomInIcon, ZoomOutIcon } from '../../components/icons'
import type { Rect } from '../crop'
import type { MaskRepairState, Tool } from './useMaskRepair'
import './MaskRepair.css'

type ImageInfo = { url: string; width: number; height: number }
type View = { s: number; x: number; y: number } // screen = x + imagePx * s
type Point = { x: number; y: number }

const TOOLS: { id: Tool; name: string; key: string; hint: string }[] = [
  { id: 'keep', name: '保留筆刷', key: 'K', hint: '塗抹被誤刪的部分，找回原圖' },
  { id: 'remove', name: '移除筆刷', key: 'R', hint: '塗抹多留下的背景，設為透明' },
  { id: 'pan', name: '平移', key: 'H', hint: '拖曳移動畫面' },
]

const toolIcon = (id: Tool) => (id === 'keep' ? <BrushIcon size={20} /> : id === 'remove' ? <EraserIcon size={20} /> : <HandIcon size={20} />)

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** The zoomable repair view: checkerboard, live cutout, brush cursor. */
export function MaskRepairStage({ repair, image, crop }: { repair: MaskRepairState; image: ImageInfo; crop: Rect | null }) {
  const ref = useRef<HTMLDivElement>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [userView, setUserView] = useState<View | null>(null) // null = fitted
  const [cursor, setCursor] = useState<Point | null>(null)
  const pointers = useRef(new Map<number, Point & { type: string }>())
  const mode = useRef<'none' | 'paint' | 'pan'>('none')
  const spaceDown = useRef(false)
  const ready = repair.status === 'ready' || repair.status === 'saving'

  const fit = Math.max(0.001, Math.min((box.w - 24) / image.width, (box.h - 24) / image.height))
  const fitted: View = { s: fit, x: (box.w - image.width * fit) / 2, y: (box.h - image.height * fit) / 2 }
  const view = userView ?? fitted
  const maxS = Math.max(8, fit * 24)
  const viewRef = useRef(view)
  useEffect(() => {
    viewRef.current = view
  })

  /** Keeps at least a quarter of the stage covered by the photo, so it can't be lost. */
  const constrain = (v: View): View => {
    const mx = box.w / 4
    const my = box.h / 4
    return { s: v.s, x: clamp(v.x, mx - image.width * v.s, box.w - mx), y: clamp(v.y, my - image.height * v.s, box.h - my) }
  }
  const setView = (v: View) => {
    const next = constrain(v)
    viewRef.current = next
    setUserView(next)
  }
  const zoomAt = (factor: number, px = box.w / 2, py = box.h / 2) => {
    const v = viewRef.current
    const s = clamp(v.s * factor, fit * 0.5, maxS)
    setView({ s, x: px - ((px - v.x) * s) / v.s, y: py - ((py - v.y) * s) / v.s })
  }
  const zoomRef = useRef(zoomAt)
  useEffect(() => {
    zoomRef.current = zoomAt
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setBox({ w: e.contentRect.width, h: e.contentRect.height }))
    ro.observe(el)
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      e.stopPropagation()
      const r = el.getBoundingClientRect()
      zoomRef.current(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015)), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    el.focus({ preventScroll: true })
    return () => {
      ro.disconnect()
      el.removeEventListener('wheel', onWheel)
    }
  }, [])

  const local = (e: PointerEvent): Point => {
    const r = ref.current!.getBoundingClientRect()
    return { x: e.clientX - r.left, y: e.clientY - r.top }
  }
  /** Screen point → photo pixel. Exact at any zoom or pan, and independent of the canvas or crop. */
  const toImage = (p: Point) => ({ x: (p.x - viewRef.current.x) / viewRef.current.s, y: (p.y - viewRef.current.y) / viewRef.current.s })

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    e.stopPropagation()
    if ((e.target as HTMLElement).closest('.repair-float')) return
    if (!ready) return
    // While a stylus is drawing, resting fingers are ignored.
    if (e.pointerType === 'touch' && [...pointers.current.values()].some((p) => p.type === 'pen')) return
    if (pointers.current.size >= 2) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic events cannot be captured.
    }
    const p = local(e)
    pointers.current.set(e.pointerId, { ...p, type: e.pointerType })
    ref.current?.focus({ preventScroll: true })
    setCursor(p)

    if (pointers.current.size === 2) {
      // A second finger turns the gesture into pinch / pan: the half-drawn stroke is thrown away.
      repair.strokeAbort()
      mode.current = 'pan'
      return
    }
    const wantsPan = repair.tool === 'pan' || repair.compare || spaceDown.current || e.button === 1
    if (!wantsPan && e.button === 0) {
      const at = toImage(p)
      mode.current = repair.strokeStart(at.x, at.y, repair.size / 2 / viewRef.current.s) ? 'paint' : 'none'
    } else {
      mode.current = 'pan'
    }
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const p = local(e)
    const prev = pointers.current.get(e.pointerId)
    if (!prev) {
      if (e.pointerType !== 'touch') setCursor(p)
      return
    }
    const others = [...pointers.current.entries()].filter(([id]) => id !== e.pointerId).map(([, v]) => v)
    pointers.current.set(e.pointerId, { ...p, type: e.pointerType })
    setCursor(p)
    if (mode.current === 'paint') {
      const at = toImage(p)
      repair.strokeMove(at.x, at.y)
    } else if (mode.current === 'pan') {
      const v = viewRef.current
      if (others.length) {
        const o = others[0]
        const d0 = Math.hypot(prev.x - o.x, prev.y - o.y) || 1
        const d1 = Math.hypot(p.x - o.x, p.y - o.y) || 1
        const m0 = { x: (prev.x + o.x) / 2, y: (prev.y + o.y) / 2 }
        const m1 = { x: (p.x + o.x) / 2, y: (p.y + o.y) / 2 }
        const s = clamp((v.s * d1) / d0, fit * 0.5, maxS)
        setView({ s, x: m1.x - ((m0.x - v.x) * s) / v.s, y: m1.y - ((m0.y - v.y) * s) / v.s })
      } else {
        setView({ s: v.s, x: v.x + p.x - prev.x, y: v.y + p.y - prev.y })
      }
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    if (mode.current === 'paint') repair.strokeEnd()
    // After a pinch, the remaining finger keeps panning; it never starts painting.
    if (!pointers.current.size) mode.current = 'none'
    if (e.pointerType === 'touch') setCursor(null)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    // Ctrl / ⌘ shortcuts (undo, redo) bubble on to the studio.
    if (e.ctrlKey || e.metaKey || e.altKey) return
    e.stopPropagation()
    const pan = (dx: number, dy: number) => setView({ s: viewRef.current.s, x: viewRef.current.x + dx, y: viewRef.current.y + dy })
    const actions: Record<string, () => void> = {
      k: () => repair.setTool('keep'),
      r: () => repair.setTool('remove'),
      h: () => repair.setTool('pan'),
      '[': () => repair.setSize(Math.max(4, repair.size - 4)),
      ']': () => repair.setSize(Math.min(120, repair.size + 4)),
      '+': () => zoomAt(1.25),
      '=': () => zoomAt(1.25),
      '-': () => zoomAt(1 / 1.25),
      '0': () => setUserView(null),
      arrowleft: () => pan(40, 0),
      arrowright: () => pan(-40, 0),
      arrowup: () => pan(0, 40),
      arrowdown: () => pan(0, -40),
      // Escape only leaves when there is nothing to lose.
      escape: () => repair.history.present.ids.length === 0 && repair.cancel(),
      ' ': () => {
        spaceDown.current = true
      },
    }
    const action = actions[e.key.toLowerCase()]
    if (action) {
      e.preventDefault()
      action()
    }
  }

  const painting = repair.tool !== 'pan' && !repair.compare
  const w = image.width * view.s
  const h = image.height * view.s

  return (
    <div
      ref={ref}
      className="repair-stage"
      data-tool={repair.compare ? 'pan' : repair.tool}
      tabIndex={0}
      role="application"
      aria-label={`手動修補畫面，目前工具：${TOOLS.find((t) => t.id === repair.tool)!.name}，縮放 ${Math.round(view.s * 100)}%`}
      aria-describedby="repair-help"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
      onPointerLeave={() => !pointers.current.size && setCursor(null)}
      onKeyDown={onKeyDown}
      onKeyUp={(e) => {
        if (e.key === ' ') spaceDown.current = false
      }}
    >
      {ready && box.w > 0 && (
        <div className="repair-photo" data-pixelated={view.s > 3 || undefined} style={{ left: view.x, top: view.y, width: w, height: h }}>
          <canvas ref={repair.attach} className="repair-photo__canvas" aria-label="修補中的去背結果" />
          {repair.compare && <img className="repair-photo__original" src={image.url} alt="原始照片（對照）" draggable={false} />}
          {crop && (
            <span
              className="repair-photo__crop"
              aria-hidden="true"
              style={{ left: crop.x * view.s, top: crop.y * view.s, width: crop.width * view.s, height: crop.height * view.s }}
            />
          )}
        </div>
      )}

      {painting && cursor && ready && (
        <span className="brush-cursor" data-tool={repair.tool} aria-hidden="true" style={{ left: cursor.x, top: cursor.y, width: repair.size, height: repair.size }}>
          <span className="brush-cursor__core" style={{ width: `${repair.hardness * 100}%`, height: `${repair.hardness * 100}%` }} />
        </span>
      )}

      {repair.status === 'loading' && <p className="repair-message">正在讀取原圖與遮罩…</p>}
      {repair.status === 'saving' && <p className="repair-message">正在產生修補後的圖片…</p>}
      {repair.status === 'error' && <p className="repair-message">無法處理這張圖片的遮罩（可能記憶體不足）。請按取消，原圖與目前的去背結果不受影響。</p>}

      <div className="repair-float" role="group" aria-label="檢視">
        <button type="button" className="tool-btn" aria-label="縮小檢視" onClick={() => zoomAt(1 / 1.5)}>
          <ZoomOutIcon size={20} />
        </button>
        <output className="repair-float__zoom" aria-label="檢視縮放">
          {Math.round(view.s * 100)}%
        </output>
        <button type="button" className="tool-btn" aria-label="放大檢視" onClick={() => zoomAt(1.5)}>
          <ZoomInIcon size={20} />
        </button>
        <button type="button" className="tool-btn" aria-label="檢視整張圖" onClick={() => setUserView(null)}>
          <FitIcon size={20} />
        </button>
        <button type="button" className="repair-compare" aria-pressed={repair.compare} onClick={() => repair.setCompare(!repair.compare)}>
          {repair.compare ? '看修補結果' : '對照原圖'}
        </button>
      </div>
    </div>
  )
}

/** Tools, brush settings and Apply / Cancel. */
export function MaskRepairPanel({ repair }: { repair: MaskRepairState }) {
  const busy = repair.status !== 'ready'
  const strokes = repair.history.present.ids.length
  return (
    <>
      <section className="repair-tools" aria-labelledby="repair-title">
        <h2 id="repair-title" className="t-label">
          手動修補
        </h2>
        <div className="repair-tools__list" role="radiogroup" aria-label="修補工具">
          {TOOLS.map((t) => (
            <label key={t.id} className="repair-tool" data-tool={t.id} data-checked={repair.tool === t.id || undefined} title={`${t.hint}（${t.key}）`}>
              <input type="radio" name="repair-tool" className="visually-hidden" checked={repair.tool === t.id} onChange={() => repair.setTool(t.id)} />
              {toolIcon(t.id)}
              <span>{t.name}</span>
            </label>
          ))}
        </div>
        <p className="repair-tools__hint" aria-live="polite">
          目前：{TOOLS.find((t) => t.id === repair.tool)!.name}。{TOOLS.find((t) => t.id === repair.tool)!.hint}。
        </p>
      </section>

      <section className="repair-settings" aria-label="筆刷設定">
        <label className="repair-slider">
          <span>大小</span>
          <input type="range" min={4} max={120} step={1} value={repair.size} aria-label="筆刷大小" onChange={(e) => repair.setSize(Number(e.target.value))} />
          <output>{repair.size}</output>
        </label>
        <label className="repair-slider">
          <span>硬度</span>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={Math.round(repair.hardness * 100)}
            aria-label="筆刷硬度"
            onChange={(e) => repair.setHardness(Number(e.target.value) / 100)}
          />
          <output>{Math.round(repair.hardness * 100)}%</output>
        </label>
        <label className="repair-check">
          <input type="checkbox" checked={repair.highlight} onChange={(e) => repair.setHighlight(e.target.checked)} />
          標示變更
          <span className="repair-legend">
            <i data-kind="keep" />
            找回
            <i data-kind="remove" />
            移除
          </span>
        </label>
        <p className="repair-status">{strokes ? `已修改 ${strokes} 筆` : '尚未修改'}。筆刷大小以螢幕為準：修邊緣前請先放大。</p>
      </section>

      <div className="repair-actions">
        <button type="button" className="btn btn-secondary" onClick={repair.cancel}>
          取消
        </button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void repair.apply()}>
          <CheckIcon size={18} />
          套用修補
        </button>
      </div>
      <p id="repair-help" className="visually-hidden">
        用滑鼠、手指或觸控筆塗抹。K 保留筆刷、R 移除筆刷、H 平移，[ 和 ] 調整大小，+、−、0 縮放，方向鍵平移，Ctrl+Z 復原。
      </p>
    </>
  )
}
