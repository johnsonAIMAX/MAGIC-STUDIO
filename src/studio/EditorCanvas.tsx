import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { CenterIcon, FitIcon, ImagePlusIcon, ZoomInIcon, ZoomOutIcon } from '../components/icons'
import { ratioLabel, type CanvasSize } from './canvasSize'
import { formatBytes, type LoadedImage } from './imageFile'

/*
 * Editing canvas.
 *
 * Three coordinate spaces:
 * - image pixels: the untouched imported file;
 * - canvas pixels: the chosen output size (e.g. 1080 × 1350). The image's zoom and position live here;
 * - screen pixels: the canvas is drawn scaled by `display` to fit the workspace.
 *
 * The canvas keeps its exact ratio and the image keeps its own; neither is ever stretched.
 * Mouse, pen and touch all go through Pointer Events; two touch points pinch-zoom.
 */

/** Fit mode follows the canvas size; free mode is whatever the user set (in canvas pixels). */
type View = { mode: 'fit' } | Free
type Free = { mode: 'free'; scale: number; x: number; y: number }
type Size = { w: number; h: number }
type Dims = { width: number; height: number }

const WORKSPACE_PADDING = 24 // screen px between the canvas and the workspace edge
const ZOOM_STEP = 1.25
const KEEP_VISIBLE = 48 // screen px of the image that must stay on the canvas when dragging
const KEY_PAN = 24 // screen px per arrow key press

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

/** Screen pixels per canvas pixel, so the whole canvas fits the workspace. */
function displayScale(workspace: Size, canvas: Dims) {
  return Math.max(
    0.0001,
    Math.min((workspace.w - WORKSPACE_PADDING * 2) / canvas.width, (workspace.h - WORKSPACE_PADDING * 2) / canvas.height),
  )
}

/** Image scale bounds, in canvas pixels per image pixel. `fit` shows the whole image inside the canvas. */
function limits(canvas: Dims, img: Dims) {
  const fit = Math.min(canvas.width / img.width, canvas.height / img.height)
  return { fit, min: fit * 0.25, max: Math.max(fit * 8, 4) }
}

function resolve(view: View, canvas: Dims, img: Dims): Free {
  return view.mode === 'fit' ? { mode: 'free', scale: limits(canvas, img).fit, x: 0, y: 0 } : view
}

/** Keeps the zoom in range and at least `keep` canvas px of the image on the canvas. */
function constrain(v: Free, canvas: Dims, img: Dims, keep: number): Free {
  const { min, max } = limits(canvas, img)
  const scale = clamp(v.scale, min, max)
  const halfW = (img.width * scale) / 2
  const halfH = (img.height * scale) / 2
  const limitX = Math.max(0, canvas.width / 2 + halfW - Math.min(keep, halfW * 2))
  const limitY = Math.max(0, canvas.height / 2 + halfH - Math.min(keep, halfH * 2))
  return { mode: 'free', scale, x: clamp(v.x, -limitX, limitX), y: clamp(v.y, -limitY, limitY) }
}

/** Zooms by `factor` keeping the canvas point (px, py), relative to the canvas centre, fixed. */
function zoomAbout(v: Free, factor: number, px: number, py: number, canvas: Dims, img: Dims, keep: number): Free {
  const { min, max } = limits(canvas, img)
  const scale = clamp(v.scale * factor, min, max)
  const k = scale / v.scale
  return constrain({ mode: 'free', scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, canvas, img, keep)
}

type Point = { x: number; y: number }
type Gesture = { base: Free; start: Point[] }

type EditorCanvasProps = {
  image: LoadedImage
  canvasSize: CanvasSize
  /** Canvas size control, shown first in the side panel (above the canvas on mobile). */
  sizeControl: ReactNode
  onReplace: () => void
}

export function EditorCanvas({ image, canvasSize, sizeControl, onReplace }: EditorCanvasProps) {
  const workspaceRef = useRef<HTMLDivElement>(null)
  const [workspace, setWorkspace] = useState<Size>({ w: 0, h: 0 })
  const [view, setView] = useState<View>({ mode: 'fit' })
  const [dragging, setDragging] = useState(false)

  // Latest view for gestures that span many events between renders.
  const viewRef = useRef<View>(view)
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)

  const ready = workspace.w > 0 && workspace.h > 0
  const display = ready ? displayScale(workspace, canvasSize) : 1
  const keep = KEEP_VISIBLE / display

  const commit = (next: View) => {
    viewRef.current = next
    setView(next)
  }
  const current = () => constrain(resolve(viewRef.current, canvasSize, image), canvasSize, image, keep)

  // Track the workspace size; the canvas re-scales to fit it, and fit mode re-fits the image.
  useEffect(() => {
    const el = workspaceRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWorkspace({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Wheel / trackpad zoom. Registered natively so preventDefault can stop the page from scrolling.
  useEffect(() => {
    const el = workspaceRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = el.getBoundingClientRect()
      const px = (e.clientX - rect.left - rect.width / 2) / display
      const py = (e.clientY - rect.top - rect.height / 2) / display
      // ctrlKey is set for trackpad pinch, which sends small deltas.
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))
      const base = constrain(resolve(viewRef.current, canvasSize, image), canvasSize, image, keep)
      const next = zoomAbout(base, factor, px, py, canvasSize, image, keep)
      viewRef.current = next
      setView(next)
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [image, canvasSize, display, keep])

  /** Pointer position in canvas pixels, relative to the canvas centre (which is the workspace centre). */
  const toCanvas = (e: PointerEvent): Point => {
    const rect = workspaceRef.current!.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left - rect.width / 2) / display,
      y: (e.clientY - rect.top - rect.height / 2) / display,
    }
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
    pointers.current.set(e.pointerId, toCanvas(e))
    beginGesture()
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(e.pointerId) || !gesture.current) return
    pointers.current.set(e.pointerId, toCanvas(e))
    const { base, start } = gesture.current
    const now = [...pointers.current.values()]

    if (now.length === 1 && start.length === 1) {
      const moved = { ...base, x: base.x + now[0].x - start[0].x, y: base.y + now[0].y - start[0].y }
      commit(constrain(moved, canvasSize, image, keep))
    } else if (now.length === 2 && start.length === 2) {
      const dist = (p: Point[]) => Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) || 1
      const mid = (p: Point[]) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 })
      const m0 = mid(start)
      const m1 = mid(now)
      // Zoom about where the fingers started, then follow the fingers' movement.
      const zoomed = zoomAbout(base, dist(now) / dist(start), m0.x, m0.y, canvasSize, image, keep)
      commit(constrain({ ...zoomed, x: zoomed.x + m1.x - m0.x, y: zoomed.y + m1.y - m0.y }, canvasSize, image, keep))
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    // Restart from the current view so lifting one finger of a pinch doesn't make the image jump.
    beginGesture()
  }

  const zoomBy = (factor: number) => commit(zoomAbout(current(), factor, 0, 0, canvasSize, image, keep))
  const fit = () => commit({ mode: 'fit' })
  const recenter = () => commit(constrain({ ...current(), x: 0, y: 0 }, canvasSize, image, keep))

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = (e.shiftKey ? KEY_PAN * 4 : KEY_PAN) / display
    const pan = (dx: number, dy: number) => {
      const v = current()
      commit(constrain({ ...v, x: v.x + dx, y: v.y + dy }, canvasSize, image, keep))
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

  const v = constrain(resolve(view, canvasSize, image), canvasSize, image, keep)
  const { min, max } = limits(canvasSize, image)
  // Zoom is shown relative to the output: 100% means one image pixel per canvas pixel.
  const percent = `${Math.round(v.scale * 100)}%`
  const imageStyle = {
    width: image.width,
    height: image.height,
    transform: `translate(-50%, -50%) translate(${v.x * display}px, ${v.y * display}px) scale(${v.scale * display})`,
  }
  const sizeText = `${canvasSize.width} × ${canvasSize.height} px`

  return (
    <>
      <div
        ref={workspaceRef}
        className="studio-canvas"
        data-dragging={dragging || undefined}
        tabIndex={0}
        role="group"
        aria-roledescription="編輯畫布"
        aria-label={`編輯畫布 ${sizeText}，圖片縮放 ${percent}`}
        aria-describedby="canvas-help"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        {ready && (
          <>
            {/* Anything outside the canvas is clipped from view only; the image itself is never cropped. */}
            <div
              className="studio-artboard"
              style={{ width: canvasSize.width * display, height: canvasSize.height * display }}
            >
              <img
                className="studio-canvas__image"
                src={image.url}
                alt={`匯入的圖片：${image.file.name}`}
                draggable={false}
                style={imageStyle}
              />
            </div>
            <span className="studio-canvas__badge" aria-hidden="true">
              {sizeText} · {ratioLabel(canvasSize)}
            </span>
          </>
        )}
      </div>

      <aside className="studio-panel" aria-label="編輯工具">
        {sizeControl}

        <section className="studio-panel__section studio-panel__file" aria-labelledby="panel-image-title">
          <h2 id="panel-image-title" className="t-label">
            圖片
          </h2>
          <p className="studio-panel__name" title={image.file.name}>
            {image.file.name}
          </p>
          <p className="studio-panel__meta">
            {image.format} · {image.width} × {image.height} px · {formatBytes(image.file.size)}
          </p>
          <p className="studio-panel__meta">原始圖片不會被裁切或修改。</p>
        </section>

        {/* On mobile this group is the single toolbar row under the canvas. */}
        <div className="studio-tools">
          <section className="studio-panel__section studio-panel__view" aria-labelledby="panel-zoom-title">
            <h2 id="panel-zoom-title" className="t-label">
              圖片縮放
            </h2>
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
              <output className="studio-zoom__value" aria-label="圖片相對於畫布的縮放" title="100% = 圖片原始像素">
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
              <button
                type="button"
                className="tool-btn tool-btn--labelled"
                aria-label="符合畫布"
                title="符合畫布"
                onClick={fit}
              >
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
        </div>

        <section className="studio-panel__section studio-panel__hint" aria-labelledby="panel-help-title">
          <h2 id="panel-help-title" className="t-label">
            操作方式
          </h2>
          <p id="canvas-help">拖曳移動圖片，滾輪或雙指縮放；選取畫布後可用方向鍵、+ / −、0（符合畫布）。</p>
        </section>
      </aside>
    </>
  )
}
