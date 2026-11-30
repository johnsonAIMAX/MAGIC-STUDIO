/*
 * Crop geometry. All rectangles are in ORIGINAL image pixels.
 * A crop is only a description of which part of the original to show: the file itself is never
 * re-encoded, so cropping (and re-cropping) never loses quality.
 */

export type Rect = { x: number; y: number; width: number; height: number }
export type Dims = { width: number; height: number }
export type Handle = 'nw' | 'ne' | 'sw' | 'se'

export type CropRatioId = 'free' | '1:1' | '3:4' | '4:5' | '16:9'

export const CROP_RATIOS: { id: CropRatioId; label: string; ratio: number | null }[] = [
  { id: 'free', label: '自由', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
]

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export const fullRect = (img: Dims): Rect => ({ x: 0, y: 0, width: img.width, height: img.height })

/** Moves the frame, keeping it inside the image. */
export function moveRect(start: Rect, dx: number, dy: number, img: Dims): Rect {
  return {
    ...start,
    x: clamp(start.x + dx, 0, img.width - start.width),
    y: clamp(start.y + dy, 0, img.height - start.height),
  }
}

/**
 * Resizes from a corner while the opposite corner stays put.
 * With a ratio, the frame keeps that ratio; it always stays inside the image and above `min` px.
 */
export function resizeRect(start: Rect, handle: Handle, dx: number, dy: number, img: Dims, ratio: number | null, min: number): Rect {
  const east = handle === 'ne' || handle === 'se'
  const south = handle === 'sw' || handle === 'se'
  const anchorX = east ? start.x : start.x + start.width
  const anchorY = south ? start.y : start.y + start.height
  const maxW = east ? img.width - anchorX : anchorX
  const maxH = south ? img.height - anchorY : anchorY

  let w = (east ? start.width : -start.width) + dx
  let h = (south ? start.height : -start.height) + dy
  w = east ? w : -w
  h = south ? h : -h

  // Dragging past the fixed corner never flips the frame; it stops at the minimum size.
  w = Math.max(w, Math.min(min, maxW))
  h = Math.max(h, Math.min(min, maxH))

  if (ratio) {
    // Follow whichever direction the pointer moved further, then shrink to fit the image.
    if (w / ratio >= h) h = w / ratio
    else w = h * ratio
    const shrink = Math.min(1, maxW / w, maxH / h)
    w *= shrink
    h *= shrink
    if (w < min || h < min) {
      const grow = Math.max(min / w, min / h)
      w = Math.min(w * grow, maxW, maxH * ratio)
      h = w / ratio
    }
  } else {
    w = clamp(w, Math.min(min, maxW), maxW)
    h = clamp(h, Math.min(min, maxH), maxH)
  }

  return { x: east ? anchorX : anchorX - w, y: south ? anchorY : anchorY - h, width: w, height: h }
}

/** The largest frame of `ratio` that fits the image, centred on the image. */
export function rectForRatio(img: Dims, ratio: number): Rect {
  const width = Math.min(img.width, img.height * ratio)
  const height = width / ratio
  return { x: (img.width - width) / 2, y: (img.height - height) / 2, width, height }
}

/** Scales the frame about its centre (keyboard + / −), keeping its ratio and keeping it in the image. */
export function scaleRect(r: Rect, factor: number, img: Dims, min: number): Rect {
  const maxF = Math.min(img.width / r.width, img.height / r.height)
  const minF = Math.min(1, Math.max(min / r.width, min / r.height))
  const f = clamp(factor, minF, maxF)
  const width = r.width * f
  const height = r.height * f
  const cx = r.x + r.width / 2
  const cy = r.y + r.height / 2
  return {
    width,
    height,
    x: clamp(cx - width / 2, 0, img.width - width),
    y: clamp(cy - height / 2, 0, img.height - height),
  }
}

/** Whole pixels, inside the image. Used when a crop is applied. */
export function roundRect(r: Rect, img: Dims): Rect {
  const x = clamp(Math.round(r.x), 0, img.width - 1)
  const y = clamp(Math.round(r.y), 0, img.height - 1)
  return {
    x,
    y,
    width: clamp(Math.round(r.width), 1, img.width - x),
    height: clamp(Math.round(r.height), 1, img.height - y),
  }
}

export const isFullRect = (r: Rect, img: Dims) =>
  r.x === 0 && r.y === 0 && r.width === img.width && r.height === img.height
