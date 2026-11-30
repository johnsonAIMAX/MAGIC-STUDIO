import { useRef, useState, type KeyboardEvent, type PointerEvent, type Ref } from 'react'
import { moveRect, resizeRect, scaleRect, type Dims, type Handle, type Rect } from './crop'
import { GuidesOverlay } from './Guides'
import type { GuideState } from './guideSettings'

/*
 * Crop mode view: the whole original image, fitted to the workspace, with a movable,
 * resizable crop frame. Everything outside the frame is dimmed, not removed.
 */

const PADDING = 32 // screen px around the image, so corner handles stay reachable
const MIN_FRAME = 48 // screen px: the smallest frame that stays easy to grab
const KEY_STEP = 8 // screen px per arrow key press
const HANDLES: Handle[] = ['nw', 'ne', 'sw', 'se']

type Drag = { id: number; mode: 'move' | Handle; x: number; y: number; start: Rect; last: Rect | null }

type CropOverlayProps = {
  src: string
  image: Dims
  rect: Rect
  ratio: number | null
  workspace: { w: number; h: number }
  guides: GuideState
  frameRef: Ref<HTMLDivElement>
  /** Shows the frame while it is being dragged or resized (not recorded). */
  onPreview: (rect: Rect) => void
  /** Records a finished change: one per drag or resize; repeated key presses merge via `group`. */
  onCommit: (rect: Rect, options?: { group?: string; windowMs?: number }) => void
  onApply: () => void
  onCancel: () => void
}

export function CropOverlay({
  src,
  image,
  rect,
  ratio,
  workspace,
  guides,
  frameRef,
  onPreview,
  onCommit,
  onApply,
  onCancel,
}: CropOverlayProps) {
  const drag = useRef<Drag | null>(null)
  const [active, setActive] = useState<Drag['mode'] | null>(null)

  // Screen px per image px, so the whole image fits the workspace.
  const ds = Math.max(
    0.0001,
    Math.min((workspace.w - PADDING * 2) / image.width, (workspace.h - PADDING * 2) / image.height),
  )
  const min = Math.min(MIN_FRAME / ds, image.width, image.height)

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (drag.current) return // one pointer at a time; a second finger is ignored
    if (e.pointerType === 'mouse' && e.button !== 0) return
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-crop]')
    if (!target) return
    e.stopPropagation()
    try {
      e.currentTarget.setPointerCapture(e.pointerId)
    } catch {
      // Synthetic events cannot be captured; the drag still works while over the image.
    }
    const mode = target.dataset.crop as Drag['mode']
    drag.current = { id: e.pointerId, mode, x: e.clientX, y: e.clientY, start: rect, last: null }
    setActive(mode)
  }

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    const dx = (e.clientX - d.x) / ds
    const dy = (e.clientY - d.y) / ds
    d.last = d.mode === 'move' ? moveRect(d.start, dx, dy, image) : resizeRect(d.start, d.mode, dx, dy, image, ratio, min)
    onPreview(d.last)
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current
    if (d?.id !== e.pointerId) return
    drag.current = null
    setActive(null)
    // The whole drag or resize becomes one history entry (the history ignores it if nothing changed).
    if (d.last) onCommit(d.last)
  }

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = (e.shiftKey ? KEY_STEP * 4 : KEY_STEP) / ds
    // Holding or repeating a key is one history entry.
    const key = (r: Rect) => onCommit(r, { group: 'crop-key', windowMs: 800 })
    const actions: Record<string, () => void> = {
      ArrowLeft: () => key(moveRect(rect, -step, 0, image)),
      ArrowRight: () => key(moveRect(rect, step, 0, image)),
      ArrowUp: () => key(moveRect(rect, 0, -step, image)),
      ArrowDown: () => key(moveRect(rect, 0, step, image)),
      '+': () => key(scaleRect(rect, 1.05, image, min)),
      '=': () => key(scaleRect(rect, 1.05, image, min)),
      '-': () => key(scaleRect(rect, 1 / 1.05, image, min)),
      Enter: onApply,
      Escape: onCancel,
    }
    const action = actions[e.key]
    if (action) {
      e.preventDefault()
      e.stopPropagation()
      action()
    }
  }

  const w = Math.round(rect.width)
  const h = Math.round(rect.height)

  return (
    <div
      className="crop-layer"
      style={{ width: image.width * ds, height: image.height * ds }}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerEnd}
      onPointerCancel={onPointerEnd}
      onLostPointerCapture={onPointerEnd}
    >
      <img className="crop-layer__image" src={src} alt="" draggable={false} />
      {/* Dims what is outside the frame. Clipped to the image on its own layer, so the handles stay fully grabbable at the edges. */}
      <div className="crop-scrim" aria-hidden="true">
        <span
          className="crop-scrim__hole"
          style={{ left: rect.x * ds, top: rect.y * ds, width: rect.width * ds, height: rect.height * ds }}
        />
      </div>
      <div
        ref={frameRef}
        className="crop-frame"
        data-crop="move"
        data-active={active ?? undefined}
        tabIndex={0}
        role="group"
        aria-roledescription="裁切框"
        aria-label={`裁切框 ${w} × ${h} px`}
        aria-describedby="crop-help"
        style={{ left: rect.x * ds, top: rect.y * ds, width: rect.width * ds, height: rect.height * ds }}
        onKeyDown={onKeyDown}
      >
        <GuidesOverlay guides={guides} />
        {HANDLES.map((handle) => (
          <span key={handle} className={`crop-handle crop-handle--${handle}`} data-crop={handle} aria-hidden="true" />
        ))}
        {active && (
          <span className="crop-frame__size" aria-hidden="true">
            {w} × {h}
          </span>
        )}
      </div>
    </div>
  )
}
