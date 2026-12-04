import type { CanvasValue } from './canvasSize'
import type { Rect } from './crop'

/*
 * The editable project state: everything needed to reproduce the composition, nothing else.
 * This is exactly what the undo / redo history stores. The original image (file, object URL,
 * pixel data) is NOT part of it: it is loaded once and never changes, so no snapshot copies it.
 * Future editing features add their fields here and get undo / redo for free.
 */

export type HAlign = 'left' | 'center' | 'right'
export type VAlign = 'top' | 'center' | 'bottom'

/**
 * Where the image sits, stored as intentions rather than pixels:
 * - zoom: 'fit' (whole image visible), 'fill' (canvas fully covered) or a manual scale;
 * - h / v: an alignment or a manual offset of the image centre from the canvas centre, in canvas px.
 */
export type View = { zoom: 'fit' | 'fill' | number; h: HAlign | number; v: VAlign | number }

export const FITTED: View = { zoom: 'fit', h: 'center', v: 'center' }

export type ProjectState = {
  /** Chosen preset or custom canvas size (plus the last valid custom size). */
  canvas: CanvasValue
  /** Applied crop in original image pixels; null = the whole image. */
  crop: Rect | null
  /** Image placement on the canvas. */
  view: View
  /**
   * Derived transparent cutout (AI background removal), as an asset id; null = the original photo.
   * Only the id is stored: the cutout image itself lives in the studio's asset registry.
   */
  cutout: string | null
}

export const INITIAL_CANVAS: CanvasValue = { choice: 'square', custom: null }

export const freshProject = (canvas: CanvasValue = INITIAL_CANVAS): ProjectState => ({ canvas, crop: null, view: FITTED, cutout: null })
