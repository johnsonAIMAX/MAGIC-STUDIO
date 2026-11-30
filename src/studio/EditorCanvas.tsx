import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'
import { CenterIcon, FitIcon, ImagePlusIcon, ZoomInIcon, ZoomOutIcon } from '../components/icons'
import { formatBytes, type LoadedImage } from './imageFile'

/*
 * Editing canvas: shows the image and lets the user zoom and reposition it.
 * Mouse, pen and touch all go through Pointer Events; two touch points pinch-zoom.
 * Only the on-screen view changes. The original file is never touched.
 */

/** Fit mode follows the canvas size; free mode is whatever the user set. */
type View = { mode: 'fit' } | Free
type Free = { mode: 'free'; scale: number; x: number; y: number }
type Size = { w: number; h: number }
type Dims = { width: number; height: number }

const FIT_PADDING = 24 // px of breathing room around a fitted image
const ZOOM_STEP = 1.25
const KEEP_VISIBLE = 64 // px of the image that must stay inside the canvas when dragging
const KEY_PAN = 24

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

function limits(size: Size, img: Dims) {
  const fit = Math.max(
    0.0001,
    Math.min((size.w - FIT_PADDING * 2) / img.width, (size.h - FIT_PADDING * 2) / img.height),
  )
  return { fit, min: fit * 0.25, max: Math.max(fit * 8, 4) }
}

function resolve(view: View, size: Size, img: Dims): Free {
  return view.mode === 'fit' ? { mode: 'free', scale: limits(size, img).fit, x: 0, y: 0 } : view
}

/** Keeps the zoom in range and at least part of the image inside the canvas. */
function constrain(v: Free, size: Size, img: Dims): Free {
  const { min, max } = limits(size, img)
  const scale = clamp(v.scale, min, max)
  const halfW = (img.width * scale) / 2
  const halfH = (img.height * scale) / 2
  const limitX = Math.max(0, size.w / 2 + halfW - Math.min(KEEP_VISIBLE, halfW * 2))
  const limitY = Math.max(0, size.h / 2 + halfH - Math.min(KEEP_VISIBLE, halfH * 2))
  return { mode: 'free', scale, x: clamp(v.x, -limitX, limitX), y: clamp(v.y, -limitY, limitY) }
}

/** Zooms by `factor` keeping the point (px, py), relative to the canvas centre, fixed on screen. */
function zoomAbout(v: Free, factor: number, px: number, py: number, size: Size, img: Dims): Free {
  const { min, max } = limits(size, img)
  const scale = clamp(v.scale * factor, min, max)
  const k = scale / v.scale
  return constrain({ mode: 'free', scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, size, img)
}

type Point = { x: number; y: number }
type Gesture = { base: Free; start: Point[] }

export function EditorCanvas({ image, onReplace }: { image: LoadedImage; onReplace: () => void }) {
  const canvasRef = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState<Size>({ w: 0, h: 0 })
  const [view, setView] = useState<View>({ mode: 'fit' })
  const [dragging, setDragging] = useState(false)

  // Latest values for event handlers that outlive a render (wheel listener, multi-pointer gestures).
  const sizeRef = useRef(size)
  const viewRef = useRef<View>(view)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)

  const commit = (next: View) => {
    viewRef.current = next
    setView(next)
  }
  const current = () => resolve(viewRef.current, sizeRef.current, image)

  // Track the canvas size; fit mode re-fits automatically when it changes.
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => {
      const next = { w: entry.contentRect.width, h: entry.contentRect.height }
      sizeRef.current = next
      setSize(next)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Wheel / trackpad zoom. Registered natively so preventDefault can stop the page from scrolling.
  useEffect(() => {
    const el = canvasRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const px = e.clientX - rect.left - rect.width / 2
      const py = e.clientY - rect.top - rect.height / 2
      // ctrlKey is set for trackpad pinch, which sends small deltas.
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))
      const next = zoomAbout(resolve(viewRef.current, sizeRef.current, image), factor, px, py, sizeRef.current, image)
      viewRef.current = next
      setView(next)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [image])

  const toLocal = (e: PointerEvent): Point => {
    const rect = canvasRef.current!.getBoundingClientRect()
    return { x: e.clientX - rect.left - rect.width / 2, y: e.clientY - rect.top - rect.height / 2 }
  }

  const beginGesture = () => {
    gesture.current = pointers.current.size ? { base: current(), start: [...pointers.current.values()] } : null
    setDragging(pointers.current.size > 0)
  }

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return
    if (pointers.current.size >= 2) return
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Capture can fail for synthetic events; dragging still works while the pointer stays over the canvas.
    }
    pointers.current.set(e.pointerId, toLocal(e))
    beginGesture()
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, toLocal(e))
    const { base, start } = gesture.current
    const now = [...pointers.current.values()]
    const s = sizeRef.current

    if (now.length === 1 && start.length === 1) {
      commit(constrain({ ...base, x: base.x + now[0].x - start[0].x, y: base.y + now[0].y - start[0].y }, s, image))
    } else if (now.length === 2 && start.length === 2) {
      const dist = (p: Point[]) => Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) || 1
      const mid = (p: Point[]) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 })
      const m0 = mid(start)
      const m1 = mid(now)
      // Zoom about where the fingers started, then follow the fingers' movement.
      const zoomed = zoomAbout(base, dist(now) / dist(start), m0.x, m0.y, s, image)
      commit(constrain({ ...zoomed, x: zoomed.x + m1.x - m0.x, y: zoomed.y + m1.y - m0.y }, s, image))
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    // Restart from the current view so lifting one finger of a pinch doesn't make the image jump.
    beginGesture()
  }

  const zoomBy = (factor: number) => commit(zoomAbout(current(), factor, 0, 0, sizeRef.current, image))
  const fit = () => commit({ mode: 'fit' })
  const recenter = () => commit(constrain({ ...current(), x: 0, y: 0 }, sizeRef.current, image))

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.shiftKey ? KEY_PAN * 4 : KEY_PAN
    const pan = (dx: number, dy: number) => {
      const v = current()
      commit(constrain({ ...v, x: v.x + dx, y: v.y + dy }, sizeRef.current, image))
    }
    const actions: Record<string, () => void> = {
      ArrowLeft: () => pan(-step, 0),
      ArrowRight: () => pan(step, 0),
      ArrowUp: () => pan(0, -step),
      ArrowDown: () => pan(0, step),
      '+': () => zoomBy(ZOOM_STEP),
      '=': () => zoomBy(ZOOM_STEP),
      '-': () => zoomBy(1 / ZOOM_STEP),
      '0': fit,
    }
    const action = actions[e.key]
    if (action) {
      e.preventDefault()
      action()
    }
  }

  const ready = size.w > 0 && size.h > 0
  const v = resolve(view, size, image)
  const { min, max } = limits(size, image)
  const percent = `${Math.round(v.scale * 100)}%`

  return (
    <>
      <div
        ref={canvasRef}
        className="studio-canvas"
        data-dragging={dragging || undefined}
        tabIndex={0}
        role="group"
        aria-roledescription="編輯畫布"
        aria-label={`編輯畫布，目前縮放 ${percent}`}
        aria-describedby="canvas-help"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        {ready && (
          <img
            className="studio-canvas__image"
            src={image.url}
            alt={`匯入的圖片：${image.file.name}`}
            draggable={false}
            style={{
              width: image.width,
              height: image.height,
              transform: `translate(-50%, -50%) translate(${v.x}px, ${v.y}px) scale(${v.scale})`,
            }}
          />
        )}
      </div>

      <aside className="studio-panel" aria-label="編輯工具">
        <section className="studio-panel__section studio-panel__file">
          <h2 className="t-label">圖片</h2>
          <p className="studio-panel__name" title={image.file.name}>
            {image.file.name}
          </p>
          <p className="studio-panel__meta">
            {image.format} · {image.width} × {image.height} px · {formatBytes(image.file.size)}
          </p>
        </section>

        <section className="studio-panel__section studio-panel__view">
          <h2 className="t-label">檢視</h2>
          <div className="studio-zoom">
            <button
              type="button"
              className="tool-btn"
              aria-label="縮小"
              title="縮小"
              onClick={() => zoomBy(1 / ZOOM_STEP)}
              disabled={v.scale <= min + 1e-6}
            >
              <ZoomOutIcon size={20} />
            </button>
            <output className="studio-zoom__value" aria-label="縮放比例">
              {percent}
            </output>
            <button
              type="button"
              className="tool-btn"
              aria-label="放大"
              title="放大"
              onClick={() => zoomBy(ZOOM_STEP)}
              disabled={v.scale >= max - 1e-6}
            >
              <ZoomInIcon size={20} />
            </button>
          </div>
          <div className="studio-view-actions">
            <button type="button" className="tool-btn tool-btn--labelled" aria-label="符合畫布" title="符合畫布" onClick={fit}>
              <FitIcon size={20} />
              <span className="tool-btn__text">符合畫布</span>
            </button>
            <button
              type="button"
              className="tool-btn tool-btn--labelled"
              aria-label="重設位置"
              title="重設位置（置中）"
              onClick={recenter}
            >
              <CenterIcon size={20} />
              <span className="tool-btn__text">重設位置</span>
            </button>
          </div>
        </section>

        <section className="studio-panel__section studio-panel__hint">
          <h2 className="t-label">操作方式</h2>
          <p id="canvas-help">
            拖曳可移動圖片；滾輪或雙指可縮放。選取畫布後，也能用方向鍵移動、+ / − 縮放、0 符合畫布。
          </p>
        </section>

        <button
          type="button"
          className="tool-btn tool-btn--labelled studio-panel__replace"
          aria-label="更換圖片"
          title="更換圖片"
          onClick={onReplace}
        >
          <ImagePlusIcon size={20} />
          <span className="tool-btn__text">更換圖片</span>
        </button>
      </aside>
    </>
  )
}
