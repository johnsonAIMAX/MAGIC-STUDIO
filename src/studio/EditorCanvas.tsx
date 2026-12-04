import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import {
  CenterIcon,
  CheckIcon,
  CropIcon,
  FillIcon,
  FitIcon,
  GridIcon,
  AlignBottomIcon,
  BrushIcon,
  AlignCenterHIcon,
  AlignCenterVIcon,
  AlignLeftIcon,
  AlignRightIcon,
  AlignTopIcon,
  ImagePlusIcon,
  LockIcon,
  RestoreIcon,
  UnlockIcon,
  RedoIcon,
  UndoIcon,
  ZoomInIcon,
  ZoomOutIcon,
} from '../components/icons'
import { ratioLabel, type CanvasSize } from './canvasSize'
import { BackgroundRemovalButton, BackgroundRemovalOverlay } from './BackgroundRemoval'
import { useBackgroundRemoval } from './useBackgroundRemoval'
import { MaskRepairPanel, MaskRepairStage } from './repair/MaskRepair'
import { useMaskRepair } from './repair/useMaskRepair'
import { CROP_RATIOS, fullRect, isFullRect, rectForRatio, roundRect, type CropRatioId, type Rect } from './crop'
import { CropOverlay } from './CropOverlay'
import { GuideToggles, GuidesOverlay } from './Guides'
import { NO_GUIDES, type GuideKey, type GuideState } from './guideSettings'
import { useHistory, type History, type SetOptions } from './history'
import { formatBytes, type LoadedImage } from './imageFile'
import { FITTED, type HAlign, type ProjectState, type VAlign, type View } from './project'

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

/*
 * The placement (View, in project.ts) is stored as intentions and resolved on every render against
 * the current canvas and the VISIBLE (cropped) image, so alignment, fit and fill follow canvas-size and
 * crop changes automatically.
 *
 * State ownership:
 * - crop, placement and canvas size are project state, owned by the studio's history (props here);
 * - an in-progress gesture is only previewed (liveView / liveDraft) and recorded once when it ends;
 * - crop mode keeps its own history of frame edits; 套用 records the whole session as one project entry.
 */

/** A resolved placement in canvas pixels: scale and the image centre's offset from the canvas centre. */
type Free = { scale: number; x: number; y: number }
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

/**
 * Image scale bounds, in canvas pixels per image pixel.
 * `fit` shows the whole image inside the canvas; `fill` covers the canvas completely.
 */
function limits(canvas: Dims, img: Dims) {
  const fit = Math.min(canvas.width / img.width, canvas.height / img.height)
  const fill = Math.max(canvas.width / img.width, canvas.height / img.height)
  return { fit, fill, min: fit * 0.25, max: Math.max(fit * 8, fill * 2, 4) }
}

/** Turns the stored intentions into canvas pixels. One scale for both axes, so the image is never distorted. */
function resolve(view: View, canvas: Dims, img: Dims): Free {
  const { fit, fill } = limits(canvas, img)
  const scale = view.zoom === 'fit' ? fit : view.zoom === 'fill' ? fill : view.zoom
  // Offset of the image centre that puts its edge exactly on the canvas edge.
  const edgeX = (canvas.width - img.width * scale) / 2
  const edgeY = (canvas.height - img.height * scale) / 2
  const x = view.h === 'left' ? -edgeX : view.h === 'right' ? edgeX : view.h === 'center' ? 0 : view.h
  const y = view.v === 'top' ? -edgeY : view.v === 'bottom' ? edgeY : view.v === 'center' ? 0 : view.v
  return { scale, x, y }
}

/** Keeps the zoom in range and at least `keep` canvas px of the image on the canvas. */
function constrain(v: Free, canvas: Dims, img: Dims, keep: number): Free {
  const { min, max } = limits(canvas, img)
  const scale = clamp(v.scale, min, max)
  const halfW = (img.width * scale) / 2
  const halfH = (img.height * scale) / 2
  const limitX = Math.max(0, canvas.width / 2 + halfW - Math.min(keep, halfW * 2))
  const limitY = Math.max(0, canvas.height / 2 + halfH - Math.min(keep, halfH * 2))
  return { scale, x: clamp(v.x, -limitX, limitX), y: clamp(v.y, -limitY, limitY) }
}

/** Zooms by `factor` keeping the canvas point (px, py), relative to the canvas centre, fixed. */
function zoomAbout(v: Free, factor: number, px: number, py: number, canvas: Dims, img: Dims, keep: number): Free {
  const { min, max } = limits(canvas, img)
  const scale = clamp(v.scale * factor, min, max)
  const k = scale / v.scale
  return constrain({ scale, x: px - (px - v.x) * k, y: py - (py - v.y) * k }, canvas, img, keep)
}

type Point = { x: number; y: number }
/** `base` is where the image was when the gesture began; `baseView` keeps its zoom intention for plain drags. */
type Gesture = { base: Free; baseView: View; start: Point[] }
/** Crop mode state: the frame being edited and its ratio. `locked` is the enforced ratio, or null for free. */
type Cropping = { draft: Rect; ratioId: CropRatioId; locked: number | null }

/** The part of a history the undo / redo controls need. */
type HistoryControls = Pick<History<unknown>, 'canUndo' | 'canRedo' | 'undoCount' | 'redoCount' | 'undo' | 'redo'>

type EditorCanvasProps = {
  image: LoadedImage
  canvasSize: CanvasSize
  /** Applied crop (project state). */
  crop: Rect | null
  /** Image placement (project state). */
  view: View
  /** What to draw: the AI cutout when one is applied, otherwise the original photo. */
  displayUrl: string
  /** Whether an AI cutout is currently applied. */
  cutoutActive: boolean
  /** Registers a new cutout as a derived asset and returns its id. */
  onAddCutout: (blob: Blob, width: number, height: number) => string
  /** The studio's project history, for the undo / redo controls. */
  history: HistoryControls
  /** Where to render the undo / redo controls (the studio title row). */
  historySlot: HTMLElement | null
  /** Records a completed change to the project. */
  onCommit: (patch: Partial<ProjectState>, options?: SetOptions) => void
  /** Canvas size control, shown first in the side panel (above the canvas on mobile). */
  sizeControl: ReactNode
  onReplace: () => void
}

/** Text fields keep the browser's own Ctrl + Z; everything else gets the studio's undo. */
const NON_TEXT_INPUTS = new Set(['radio', 'checkbox', 'button', 'submit', 'reset', 'range', 'color', 'file', 'image'])
function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  if (target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true
  return target instanceof HTMLInputElement && !NON_TEXT_INPUTS.has(target.type)
}

const H_ALIGN: { to: HAlign; label: string; icon: ReactNode }[] = [
  { to: 'left', label: '靠左對齊', icon: <AlignLeftIcon size={20} /> },
  { to: 'center', label: '水平置中', icon: <AlignCenterHIcon size={20} /> },
  { to: 'right', label: '靠右對齊', icon: <AlignRightIcon size={20} /> },
]

const V_ALIGN: { to: VAlign; label: string; icon: ReactNode }[] = [
  { to: 'top', label: '靠上對齊', icon: <AlignTopIcon size={20} /> },
  { to: 'center', label: '垂直置中', icon: <AlignCenterVIcon size={20} /> },
  { to: 'bottom', label: '靠下對齊', icon: <AlignBottomIcon size={20} /> },
]

const H_TEXT: Record<HAlign, string> = { left: '靠左', center: '水平置中', right: '靠右' }
const V_TEXT: Record<VAlign, string> = { top: '靠上', center: '垂直置中', bottom: '靠下' }

/** Plain-language summary of the current placement, e.g. "填滿 · 靠左、垂直置中". */
function describePlacement(view: View, percent: string) {
  const zoom = view.zoom === 'fit' ? '符合' : view.zoom === 'fill' ? '填滿' : `縮放 ${percent}`
  const h = typeof view.h === 'number' ? null : H_TEXT[view.h]
  const v = typeof view.v === 'number' ? null : V_TEXT[view.v]
  const where = h && v ? `${h}、${v}` : h ? `${h}、自訂垂直位置` : v ? `自訂水平位置、${v}` : '自訂位置'
  return `${zoom} · ${where}`
}

export function EditorCanvas({
  image,
  canvasSize,
  crop,
  view,
  displayUrl,
  cutoutActive,
  onAddCutout,
  history,
  historySlot,
  onCommit,
  sizeControl,
  onReplace,
}: EditorCanvasProps) {
  const workspaceRef = useRef<HTMLDivElement>(null)
  const cropFrameRef = useRef<HTMLDivElement>(null)
  const cropButtonRef = useRef<HTMLButtonElement>(null)
  const mobileCropButtonRef = useRef<HTMLButtonElement>(null)
  const [workspace, setWorkspace] = useState<Size>({ w: 0, h: 0 })
  const [dragging, setDragging] = useState(false)
  const undoRef = useRef<HTMLButtonElement>(null)
  const redoRef = useRef<HTMLButtonElement>(null)

  // Preview of an in-progress drag / pinch. Not in the history until the gesture ends.
  const [liveView, setLiveView] = useState<View | null>(null)
  const liveRef = useRef<View | null>(null)

  // Crop mode: the frame being edited and its ratio setting, with its own history of the same kind.
  // Nothing reaches the project until 套用, which records the whole session as one entry.
  const cropHistory = useHistory<Cropping | null>(null)
  const cropping = cropHistory.present
  // Preview of an in-progress crop-frame drag or resize.
  const [liveDraft, setLiveDraft] = useState<Rect | null>(null)
  const [guides, setGuides] = useState<GuideState>(NO_GUIDES)

  // AI background removal. Always computed from the original file; applying it records ONE history
  // entry that points at the new cutout asset, so undo returns to the original photo.
  const ai = useBackgroundRemoval(image.file, (result) => {
    const id = onAddCutout(result.blob, result.width, result.height)
    onCommit({ cutout: id })
  })
  const removeCutout = () => onCommit({ cutout: null })

  // Manual mask repair of the applied cutout. Apply records the repaired image as ONE new derived
  // asset (no inference); undo goes back to the previous cutout, and further back to the original.
  const repairButtons = useRef(new Set<HTMLButtonElement>())
  const repair = useMaskRepair({
    originalFile: image.file,
    onApply: (blob, width, height) => onCommit({ cutout: onAddCutout(blob, width, height) }),
    onExit: () => requestAnimationFrame(() => [...repairButtons.current].find((b) => b.isConnected && b.offsetParent !== null)?.focus()),
  })
  const isRepairing = repair.active
  const startRepair = () => {
    setGuidesOpen(false)
    setPositionOpen(false)
    repair.start(displayUrl)
  }
  const repairButton = (className: string) =>
    cutoutActive && (
      <button
        ref={(el) => {
          if (el) repairButtons.current.add(el)
        }}
        type="button"
        className={`ai-trigger ai-trigger--remove ${className}`}
        aria-label="手動修補去背邊緣"
        title="手動修補：用筆刷找回或移除"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={startRepair}
      >
        <BrushIcon size={18} />
        <span className="ai-trigger__text">修補</span>
      </button>
    )
  const [guidesOpen, setGuidesOpen] = useState(false) // mobile only: the guide toggles row
  const [positionOpen, setPositionOpen] = useState(false) // mobile only: the position row

  // The part of the original that is placed on the canvas: the crop region, or the whole image.
  const source = useMemo<Dims>(
    () => (crop ? { width: crop.width, height: crop.height } : { width: image.width, height: image.height }),
    [crop, image.width, image.height],
  )

  // The committed placement, for handlers that run between renders (wheel bursts, gestures).
  const viewRef = useRef<View>(view)
  useEffect(() => {
    viewRef.current = view
  }, [view])
  const pointers = useRef(new Map<number, Point>())
  const gesture = useRef<Gesture | null>(null)

  const ready = workspace.w > 0 && workspace.h > 0
  const display = ready ? displayScale(workspace, canvasSize) : 1
  const keep = KEEP_VISIBLE / display

  /** Shows a placement while a gesture is in progress, without recording it. */
  const preview = (next: View) => {
    liveRef.current = next
    setLiveView(next)
  }
  /** Records a completed placement change: one history entry, or merged into `options.group`. */
  const commitView = (next: View, options?: SetOptions) => {
    liveRef.current = null
    setLiveView(null)
    viewRef.current = next
    onCommit({ view: next }, options)
  }
  const shown = () => liveRef.current ?? viewRef.current
  const current = () => constrain(resolve(shown(), canvasSize, source), canvasSize, source, keep)

  // Track the workspace size; the canvas re-scales to fit it, and fit mode re-fits the image.
  useEffect(() => {
    const el = workspaceRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setWorkspace({ w: entry.contentRect.width, h: entry.contentRect.height }))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Crop mode opens with keyboard focus on the frame, ready for arrow keys.
  const isCropping = cropping !== null
  useEffect(() => {
    if (isCropping) cropFrameRef.current?.focus({ preventScroll: true })
  }, [isCropping])

  // Wheel / trackpad zoom. Registered natively so preventDefault can stop the page from scrolling.
  useEffect(() => {
    const el = workspaceRef.current
    if (!el) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      if (isCropping || isRepairing) return // these views handle (or ignore) the wheel themselves
      const rect = el.getBoundingClientRect()
      const px = (e.clientX - rect.left - rect.width / 2) / display
      const py = (e.clientY - rect.top - rect.height / 2) / display
      // ctrlKey is set for trackpad pinch, which sends small deltas.
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015))
      const base = constrain(resolve(viewRef.current, canvasSize, source), canvasSize, source, keep)
      const z = zoomAbout(base, factor, px, py, canvasSize, source, keep)
      // A continuous burst of wheel / trackpad zooming becomes one history entry.
      viewRef.current = { zoom: z.scale, h: z.x, v: z.y }
      onCommit({ view: viewRef.current }, { group: 'wheel-zoom', windowMs: 600 })
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [source, canvasSize, display, keep, isCropping, isRepairing, onCommit])

  /** Pointer position in canvas pixels, relative to the canvas centre (which is the workspace centre). */
  const toCanvas = (e: PointerEvent): Point => {
    const rect = workspaceRef.current!.getBoundingClientRect()
    return {
      x: (e.clientX - rect.left - rect.width / 2) / display,
      y: (e.clientY - rect.top - rect.height / 2) / display,
    }
  }

  const beginGesture = () => {
    gesture.current = pointers.current.size
      ? { base: current(), baseView: shown(), start: [...pointers.current.values()] }
      : null
    setDragging(pointers.current.size > 0)
  }

  // Canvas drag and pinch. In crop mode the crop frame owns the pointer instead.
  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    if (isCropping || isRepairing) return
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
    const { base, baseView, start } = gesture.current
    const now = [...pointers.current.values()]

    if (now.length === 1 && start.length === 1) {
      // A plain drag keeps the zoom intention (fit / fill / manual) and makes the position manual.
      const moved = constrain({ ...base, x: base.x + now[0].x - start[0].x, y: base.y + now[0].y - start[0].y }, canvasSize, source, keep)
      preview({ ...baseView, h: moved.x, v: moved.y })
    } else if (now.length === 2 && start.length === 2) {
      const dist = (p: Point[]) => Math.hypot(p[1].x - p[0].x, p[1].y - p[0].y) || 1
      const mid = (p: Point[]) => ({ x: (p[0].x + p[1].x) / 2, y: (p[0].y + p[1].y) / 2 })
      const m0 = mid(start)
      const m1 = mid(now)
      // Zoom about where the fingers started, then follow the fingers' movement.
      const zoomed = zoomAbout(base, dist(now) / dist(start), m0.x, m0.y, canvasSize, source, keep)
      const p = constrain({ ...zoomed, x: zoomed.x + m1.x - m0.x, y: zoomed.y + m1.y - m0.y }, canvasSize, source, keep)
      preview({ zoom: p.scale, h: p.x, v: p.y })
    }
  }

  const onPointerEnd = (e: PointerEvent<HTMLDivElement>) => {
    if (!pointers.current.delete(e.pointerId)) return
    if (pointers.current.size) {
      // Restart from the current view so lifting one finger of a pinch doesn't make the image jump.
      beginGesture()
      return
    }
    gesture.current = null
    setDragging(false)
    // The whole drag or pinch becomes ONE history entry (none if nothing actually changed).
    if (liveRef.current) commitView(liveRef.current)
  }

  const zoomBy = (factor: number) => {
    const z = zoomAbout(current(), factor, 0, 0, canvasSize, source, keep)
    commitView({ zoom: z.scale, h: z.x, v: z.y })
  }
  /** FIT: whole visible image inside the canvas, centred. FILL: canvas fully covered, centred, overflow clipped. */
  const fit = () => commitView(FITTED)
  const fill = () => commitView({ zoom: 'fill', h: 'center', v: 'center' })
  /** Alignment keeps the zoom and the other axis; only this axis snaps to the canvas edge or centre. */
  const alignH = (to: HAlign) => commitView({ ...shown(), h: to })
  const alignV = (to: VAlign) => commitView({ ...shown(), v: to })

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (isCropping || isRepairing) return
    const step = (e.shiftKey ? KEY_PAN * 4 : KEY_PAN) / display
    const pan = (dx: number, dy: number) => {
      const v = constrain({ ...current(), x: current().x + dx, y: current().y + dy }, canvasSize, source, keep)
      // Holding or repeating an arrow key is one entry.
      commitView({ ...shown(), h: v.x, v: v.y }, { group: 'key-pan', windowMs: 800 })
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

  // ---- Crop mode ----
  // Return focus to whichever 裁切 button is on screen (side panel on desktop, toolbar on mobile).
  const focusCropButton = () =>
    requestAnimationFrame(() =>
      [cropButtonRef.current, mobileCropButtonRef.current].find((el) => el && el.offsetParent !== null)?.focus(),
    )

  const startCrop = () => {
    setGuidesOpen(false)
    setPositionOpen(false)
    setLiveDraft(null)
    cropHistory.reset({ draft: crop ?? fullRect(image), ratioId: 'free', locked: null })
  }

  const cancelCrop = () => {
    cropHistory.reset(null)
    setLiveDraft(null)
    focusCropButton()
  }

  const applyCrop = () => {
    if (!cropping) return
    const next = roundRect(liveDraft ?? cropping.draft, image)
    // ONE project entry for the whole crop session: the new crop, shown fitted to the canvas.
    viewRef.current = FITTED
    onCommit({ crop: isFullRect(next, image) ? null : next, view: FITTED })
    cropHistory.reset(null)
    setLiveDraft(null)
    focusCropButton()
  }

  const resetDraft = () => cropHistory.set((c) => c && { draft: fullRect(image), ratioId: 'free', locked: null })

  /** Back to the original composition: no crop, image fitted to the canvas. One history entry. */
  const restoreOriginal = () => {
    viewRef.current = FITTED
    onCommit({ crop: null, view: FITTED })
  }

  const chooseRatio = (id: CropRatioId) =>
    cropHistory.set((c) => {
      if (!c) return c
      const ratio = CROP_RATIOS.find((r) => r.id === id)?.ratio ?? null
      return ratio ? { draft: rectForRatio(image, ratio), ratioId: id, locked: ratio } : { ...c, ratioId: 'free', locked: null }
    })

  const toggleLock = () =>
    cropHistory.set((c) => c && (c.locked ? { ...c, ratioId: 'free', locked: null } : { ...c, locked: c.draft.width / c.draft.height }))

  const toggleGuide = (key: GuideKey) => setGuides((g) => ({ ...g, [key]: !g[key] }))

  // ---- Undo / redo ----
  const activeHistory: HistoryControls = isRepairing ? repair.history : isCropping ? cropHistory : history
  const historyScope = isRepairing ? '筆刷' : isCropping ? '裁切框調整' : ''

  const runUndo = () => {
    if (!activeHistory.canUndo) return
    setLiveDraft(null)
    activeHistory.undo()
    // The last step was undone: 復原 disables, so keep keyboard focus on 重做.
    if (activeHistory.undoCount === 1 && document.activeElement === undoRef.current) {
      requestAnimationFrame(() => redoRef.current?.focus())
    }
  }

  const runRedo = () => {
    if (!activeHistory.canRedo) return
    setLiveDraft(null)
    activeHistory.redo()
    if (activeHistory.redoCount === 1 && document.activeElement === redoRef.current) {
      requestAnimationFrame(() => undoRef.current?.focus())
    }
  }

  // Ctrl + Z, Ctrl + Shift + Z and Ctrl + Y (⌘ on Mac). Re-subscribed each render so it always uses the
  // latest history. Text fields keep their own undo, and nothing happens mid-gesture.
  useEffect(() => {
    const onKey = (e: WindowEventMap['keydown']) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return
      if (isTypingTarget(e.target)) return
      const key = e.key.toLowerCase()
      const isZ = key === 'z' || e.code === 'KeyZ'
      const isY = key === 'y' || e.code === 'KeyY'
      if (!isZ && !isY) return
      if (pointers.current.size || repair.stroking) return
      const redo = isY || e.shiftKey
      if (redo ? !activeHistory.canRedo : !activeHistory.canUndo) return
      e.preventDefault()
      if (redo) runRedo()
      else runUndo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  const shownView = liveView ?? view
  const v = constrain(resolve(shownView, canvasSize, source), canvasSize, source, keep)
  const { min, max } = limits(canvasSize, source)
  // Zoom is shown relative to the output: 100% means one image pixel per canvas pixel.
  const percent = `${Math.round(v.scale * 100)}%`
  const sizeText = `${canvasSize.width} × ${canvasSize.height} px`
  const placementText = describePlacement(shownView, percent)
  const draftRect = cropping ? (liveDraft ?? cropping.draft) : null
  const draftText = draftRect ? `${Math.round(draftRect.width)} × ${Math.round(draftRect.height)} px` : ''
  const lockedLabel = cropping?.locked
    ? (CROP_RATIOS.find((r) => r.id === cropping.ratioId && r.ratio)?.label ?? `${cropping.locked.toFixed(2)}:1`)
    : null

  const historyControls = (
    <div className="history-controls" role="group" aria-label="復原與重做">
      <button
        ref={undoRef}
        type="button"
        className="tool-btn tool-btn--labelled history-btn"
        aria-label={`復原${historyScope}`}
        aria-keyshortcuts="Control+Z Meta+Z"
        title="復原（Ctrl+Z）"
        disabled={!activeHistory.canUndo || repair.stroking}
        onClick={runUndo}
      >
        <UndoIcon size={20} />
        <span className="tool-btn__text">復原</span>
      </button>
      <button
        ref={redoRef}
        type="button"
        className="tool-btn tool-btn--labelled history-btn"
        aria-label={`重做${historyScope}`}
        aria-keyshortcuts="Control+Shift+Z Control+Y Meta+Shift+Z"
        title="重做（Ctrl+Shift+Z 或 Ctrl+Y）"
        disabled={!activeHistory.canRedo || repair.stroking}
        onClick={runRedo}
      >
        <RedoIcon size={20} />
        <span className="tool-btn__text">重做</span>
      </button>
    </div>
  )

  return (
    <>
      {historySlot &&
        createPortal(
          <>
            {!cropping && !isRepairing && (
              <>
                {repairButton('ai-trigger--title')}
                <BackgroundRemovalButton
                  ai={ai}
                  cutoutActive={cutoutActive}
                  disabled={false}
                  onRemoveCutout={removeCutout}
                  className="ai-trigger--title"
                />
              </>
            )}
            {historyControls}
          </>,
          historySlot,
        )}
      <div
        ref={workspaceRef}
        className="studio-canvas"
        data-dragging={dragging || undefined}
        data-cropping={isCropping || undefined}
        data-repairing={isRepairing || undefined}
        tabIndex={isCropping || isRepairing ? -1 : 0}
        role="group"
        aria-roledescription="編輯畫布"
        aria-label={isCropping ? `裁切模式，原始圖片 ${image.width} × ${image.height} px` : `編輯畫布 ${sizeText}，圖片縮放 ${percent}`}
        aria-describedby="canvas-help"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd}
        onPointerCancel={onPointerEnd}
        onLostPointerCapture={onPointerEnd}
        onKeyDown={onKeyDown}
      >
        {ready && cropping && (
          <>
            <CropOverlay
              src={displayUrl}
              image={image}
              rect={draftRect ?? cropping.draft}
              ratio={cropping.locked}
              workspace={workspace}
              guides={guides}
              frameRef={cropFrameRef}
              onPreview={setLiveDraft}
              onCommit={(draft, options) => {
                setLiveDraft(null)
                cropHistory.set((c) => c && { ...c, draft }, options)
              }}
              onApply={applyCrop}
              onCancel={cancelCrop}
            />
            <span className="studio-canvas__badge" aria-hidden="true">
              裁切 {draftText}
            </span>
          </>
        )}

        {isRepairing && <MaskRepairStage repair={repair} image={image} crop={crop} />}

        {ready && !cropping && !isRepairing && (
          <>
            {/* Anything outside the canvas is clipped from view only; the image itself is never cropped. */}
            <div
              className="studio-artboard"
              style={{ width: canvasSize.width * display, height: canvasSize.height * display }}
            >
              {/* The crop is a window onto the untouched original: a clipping box, no re-encoding. */}
              <div
                className="studio-canvas__image"
                style={{
                  width: source.width,
                  height: source.height,
                  transform: `translate(-50%, -50%) translate(${v.x * display}px, ${v.y * display}px) scale(${v.scale * display})`,
                }}
              >
                <img
                  className="studio-canvas__source"
                  src={displayUrl}
                  alt={`匯入的圖片：${image.file.name}${crop ? '（已裁切）' : ''}`}
                  draggable={false}
                  style={{
                    width: image.width,
                    height: image.height,
                    transform: crop ? `translate(${-crop.x}px, ${-crop.y}px)` : undefined,
                  }}
                />
              </div>
              <GuidesOverlay guides={guides} />
            </div>
            <span className="studio-canvas__badge" aria-hidden="true">
              {sizeText} · {ratioLabel(canvasSize)}
            </span>
          </>
        )}
        {ready && !cropping && !isRepairing && (
          <div className="ai-floating">
            {repairButton('')}
            <BackgroundRemovalButton ai={ai} cutoutActive={cutoutActive} disabled={false} onRemoveCutout={removeCutout} />
          </div>
        )}
        <BackgroundRemovalOverlay ai={ai} originalSize={image} />
      </div>

      <aside className="studio-panel" data-mode={isRepairing ? 'repair' : isCropping ? 'crop' : 'edit'} aria-label="編輯工具">
        {isRepairing && <MaskRepairPanel repair={repair} />}
        {!isRepairing && (
          <>
        {!cropping && sizeControl}

        {!cropping && (
          <section
            className="studio-panel__section studio-panel__file"
            data-cropped={crop ? true : undefined}
            aria-label="圖片"
          >
            <p className="studio-panel__name" title={image.file.name}>
              {image.file.name}
            </p>
            <p className="studio-panel__meta">
              {image.format} · {image.width} × {image.height} px · {formatBytes(image.file.size)}
            </p>
            {(crop || cutoutActive) && (
              <p className="studio-panel__meta studio-panel__crop-info" title="原始圖片保留不變">
                {[cutoutActive && '已 AI 去背', crop && `已裁切 ${crop.width} × ${crop.height} px`].filter(Boolean).join(' · ')} ·
                原圖不變
              </p>
            )}
            <div className="studio-panel__row">
              <button
                ref={cropButtonRef}
                type="button"
                className="tool-btn tool-btn--labelled"
                aria-label="裁切圖片"
                onClick={startCrop}
              >
                <CropIcon size={20} />
                <span className="tool-btn__text">裁切</span>
              </button>
              <button
                type="button"
                className="tool-btn tool-btn--labelled"
                aria-label="還原原始構圖"
                title="取消裁切並重新符合畫布"
                onClick={restoreOriginal}
                disabled={!crop}
              >
                <RestoreIcon size={20} />
                <span className="tool-btn__text">還原</span>
              </button>
            </div>
          </section>
        )}

        {/* Image position: fit / fill, then horizontal and vertical alignment. On mobile it opens from the toolbar. */}
        {!cropping && (
          <section
            id="position-section"
            className="studio-panel__section studio-position"
            data-open={positionOpen || undefined}
            aria-labelledby="position-title"
          >
            <div className="studio-position__head">
              <h2 id="position-title" className="t-label">
                位置
              </h2>
              <p className="position-status" title="目前的圖片位置">
                {placementText}
              </p>
            </div>

            <div className="fit-fill" role="group" aria-label="縮放方式">
              <button
                type="button"
                className="fit-fill__btn"
                aria-pressed={shownView.zoom === 'fit'}
                aria-label="符合：完整顯示圖片，畫布可能留白"
                onClick={fit}
              >
                <FitIcon size={20} />
                <span className="fit-fill__text">
                  <span className="fit-fill__name">符合</span>
                  <span className="fit-fill__hint">完整可見・可能留白</span>
                </span>
              </button>
              <button
                type="button"
                className="fit-fill__btn"
                aria-pressed={shownView.zoom === 'fill'}
                aria-label="填滿：鋪滿畫布，超出畫布的部分不顯示"
                onClick={fill}
              >
                <FillIcon size={20} />
                <span className="fit-fill__text">
                  <span className="fit-fill__name">填滿</span>
                  <span className="fit-fill__hint">沒有留白・邊緣超出</span>
                </span>
              </button>
            </div>

            <div className="align-groups">
              <div className="align-group" role="group" aria-label="水平對齊">
                {H_ALIGN.map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className="align-btn"
                    aria-pressed={shownView.h === a.to}
                    aria-label={a.label}
                    title={a.label}
                    onClick={() => alignH(a.to)}
                  >
                    {a.icon}
                  </button>
                ))}
              </div>
              <div className="align-group" role="group" aria-label="垂直對齊">
                {V_ALIGN.map((a) => (
                  <button
                    key={a.to}
                    type="button"
                    className="align-btn"
                    aria-pressed={shownView.v === a.to}
                    aria-label={a.label}
                    title={a.label}
                    onClick={() => alignV(a.to)}
                  >
                    {a.icon}
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* On mobile this group is the single toolbar row under the canvas. */}
        {!cropping && (
          <div className="studio-tools">
            <section className="studio-panel__section studio-panel__view" aria-label="圖片縮放">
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
            </section>

            {/* Mobile only: crop and guides live in the toolbar; on desktop they have their own panel sections. */}
            <div className="studio-tools__mobile">
              <button
                type="button"
                className="tool-btn"
                aria-label="位置與符合／填滿"
                title="位置"
                aria-expanded={positionOpen}
                aria-controls="position-section"
                onClick={() => {
                  setPositionOpen((o) => !o)
                  setGuidesOpen(false)
                }}
              >
                <CenterIcon size={20} />
              </button>
              <button
                ref={mobileCropButtonRef}
                type="button"
                className="tool-btn"
                aria-label="裁切圖片"
                title="裁切"
                onClick={startCrop}
              >
                <CropIcon size={20} />
              </button>
              <button
                type="button"
                className="tool-btn"
                aria-label="參考線"
                title="參考線"
                aria-expanded={guidesOpen}
                aria-controls="guides-section"
                onClick={() => {
                  setGuidesOpen((o) => !o)
                  setPositionOpen(false)
                }}
              >
                <GridIcon size={20} />
              </button>
            </div>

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
        )}

        {cropping && (
          <section className="crop-options" aria-labelledby="crop-title">
            <h2 id="crop-title" className="t-label">
              裁切比例
            </h2>
            <div className="crop-ratios" role="radiogroup" aria-label="裁切比例">
              {CROP_RATIOS.map((r) => (
                <label key={r.id} className="size-chip crop-chip" data-checked={cropping.ratioId === r.id || undefined}>
                  <input
                    type="radio"
                    name="crop-ratio"
                    className="visually-hidden"
                    checked={cropping.ratioId === r.id}
                    onChange={() => chooseRatio(r.id)}
                  />
                  <span className="size-chip__ratio">{r.label}</span>
                </label>
              ))}
              <button
                type="button"
                className="tool-btn crop-lock"
                aria-pressed={cropping.locked !== null}
                aria-label={cropping.locked ? '解除比例鎖定' : '鎖定目前比例'}
                title={cropping.locked ? '解除比例鎖定' : '鎖定目前比例'}
                onClick={toggleLock}
              >
                {cropping.locked ? <LockIcon size={20} /> : <UnlockIcon size={20} />}
                <span className="tool-btn__text">{cropping.locked ? '比例已鎖定' : '鎖定目前比例'}</span>
              </button>
            </div>
            <p className="crop-status">
              {draftText}
              {lockedLabel ? ` · 比例已鎖定 ${lockedLabel}` : ' · 自由比例'}
            </p>
          </section>
        )}

        {cropping && (
          <div className="crop-actions">
            <button
              type="button"
              className="tool-btn crop-actions__guides"
              aria-label="參考線"
              title="參考線"
              aria-expanded={guidesOpen}
              aria-controls="guides-section"
              onClick={() => setGuidesOpen((o) => !o)}
            >
              <GridIcon size={20} />
            </button>
            <button type="button" className="btn btn-secondary crop-actions__reset" onClick={resetDraft}>
              <RestoreIcon size={18} />
              重設
            </button>
            <button type="button" className="btn btn-secondary" onClick={cancelCrop}>
              取消
            </button>
            <button type="button" className="btn btn-primary crop-actions__apply" onClick={applyCrop}>
              <CheckIcon size={18} />
              套用
            </button>
          </div>
        )}

        <section
          id="guides-section"
          className="studio-panel__section studio-guides"
          data-open={guidesOpen || undefined}
          aria-labelledby="guides-title"
        >
          <h2 id="guides-title" className="t-label">
            參考線
          </h2>
          <GuideToggles guides={guides} onToggle={toggleGuide} />
        </section>

        <p id="canvas-help" className="visually-hidden">
          拖曳移動圖片，滾輪或雙指縮放；選取畫布後可用方向鍵移動、+ / − 縮放、0 符合畫布。
        </p>
        <p id="crop-help" className="visually-hidden">
          拖曳裁切框可移動，拖曳四個角可調整大小。方向鍵移動、+ / − 縮放裁切框，Enter 套用，Esc 取消。
        </p>
          </>
        )}
      </aside>
    </>
  )
}
