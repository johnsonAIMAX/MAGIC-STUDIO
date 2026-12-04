/*
 * Mask editing engine for manual cutout repair. Pure data: an 8-bit alpha mask at the photo's full
 * resolution, brush strokes that change it, and compact per-stroke deltas for undo / redo.
 *
 * A delta stores, per touched 128 px tile, the XOR of the mask before and after the stroke,
 * run-length encoded. XOR is its own inverse, so applying a delta once undoes it and applying it
 * again redoes it, restoring exact bytes. No full-size copies are kept in history.
 */

export const TILE = 128

export type Mask = { data: Uint8Array; width: number; height: number }
export type Box = { x: number; y: number; w: number; h: number }
export type BrushMode = 'keep' | 'remove'
export type Brush = { mode: BrushMode; /** radius in mask px */ radius: number; /** 0 (soft) … 1 (hard) */ hardness: number }

type TileDelta = { tx: number; ty: number; rle: Uint8Array }
export type StrokeDelta = { tiles: TileDelta[]; box: Box; changed: number; bytes: number }

type LiveTile = { before: Uint8Array; coverage: Float32Array }
export type Stroke = { brush: Brush; tiles: Map<number, LiveTile>; last: { x: number; y: number } | null }

export const beginStroke = (brush: Brush): Stroke => ({ brush, tiles: new Map(), last: null })

function tileBox(mask: Mask, tx: number, ty: number): Box {
  const x = tx * TILE
  const y = ty * TILE
  return { x, y, w: Math.min(TILE, mask.width - x), h: Math.min(TILE, mask.height - y) }
}

function liveTile(mask: Mask, stroke: Stroke, tx: number, ty: number) {
  const key = ty * 65536 + tx
  let t = stroke.tiles.get(key)
  if (!t) {
    const b = tileBox(mask, tx, ty)
    const before = new Uint8Array(b.w * b.h)
    for (let row = 0; row < b.h; row++) {
      const from = (b.y + row) * mask.width + b.x
      before.set(mask.data.subarray(from, from + b.w), row * b.w)
    }
    t = { before, coverage: new Float32Array(b.w * b.h) }
    stroke.tiles.set(key, t)
  }
  return t
}

/**
 * Extends the stroke to (x, y), editing the mask in place. Coverage is kept as the maximum over the
 * whole stroke, so going back over the same spot in one stroke does not build up.
 * Returns the area that changed on screen, or null.
 */
export function extendStroke(mask: Mask, stroke: Stroke, x: number, y: number): Box | null {
  const { radius, hardness, mode } = stroke.brush
  const from = stroke.last ?? { x, y }
  stroke.last = { x, y }

  // At least ~1 px of anti-aliasing, even for the hardest brush.
  const inner = Math.max(0, Math.min(radius * hardness, radius - 0.75))
  const outer = radius + 0.75

  const x0 = Math.max(0, Math.floor(Math.min(from.x, x) - outer))
  const y0 = Math.max(0, Math.floor(Math.min(from.y, y) - outer))
  const x1 = Math.min(mask.width, Math.ceil(Math.max(from.x, x) + outer))
  const y1 = Math.min(mask.height, Math.ceil(Math.max(from.y, y) + outer))
  if (x1 <= x0 || y1 <= y0) return null

  const dx = x - from.x
  const dy = y - from.y
  const len2 = dx * dx + dy * dy
  const outer2 = outer * outer

  for (let ty = Math.floor(y0 / TILE); ty * TILE < y1; ty++) {
    for (let tx = Math.floor(x0 / TILE); tx * TILE < x1; tx++) {
      const b = tileBox(mask, tx, ty)
      let tile: LiveTile | null = null
      for (let py = Math.max(y0, b.y); py < Math.min(y1, b.y + b.h); py++) {
        for (let px = Math.max(x0, b.x); px < Math.min(x1, b.x + b.w); px++) {
          // Distance from the pixel centre to the stroke segment.
          const cx = px + 0.5
          const cy = py + 0.5
          const t = len2 ? Math.max(0, Math.min(1, ((cx - from.x) * dx + (cy - from.y) * dy) / len2)) : 0
          const ex = cx - from.x - t * dx
          const ey = cy - from.y - t * dy
          const d2 = ex * ex + ey * ey
          if (d2 >= outer2) continue
          const d = Math.sqrt(d2)
          let c = 1
          if (d > inner) {
            const u = (outer - d) / (outer - inner)
            c = u * u * (3 - 2 * u)
          }
          tile ??= liveTile(mask, stroke, tx, ty)
          const i = (py - b.y) * b.w + (px - b.x)
          if (c <= tile.coverage[i]) continue
          tile.coverage[i] = c
          const before = tile.before[i]
          // Keep moves alpha toward opaque, Remove toward transparent, by the brush coverage.
          mask.data[py * mask.width + px] = Math.round(mode === 'keep' ? before + (255 - before) * c : before * (1 - c))
        }
      }
    }
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
}

// ---- Run-length coding of XOR tiles: pairs of (value, runLength 1…65535) ----

function encode(xor: Uint8Array) {
  const out: number[] = []
  for (let i = 0; i < xor.length; ) {
    const v = xor[i]
    let n = 1
    while (i + n < xor.length && xor[i + n] === v && n < 65535) n++
    out.push(v, n & 255, n >> 8)
    i += n
  }
  return Uint8Array.from(out)
}

/** Closes the stroke. Returns null when nothing in the mask actually changed. */
export function finishStroke(mask: Mask, stroke: Stroke): StrokeDelta | null {
  const tiles: TileDelta[] = []
  let changed = 0
  let bytes = 0
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (const [key, live] of stroke.tiles) {
    const tx = key % 65536
    const ty = Math.floor(key / 65536)
    const b = tileBox(mask, tx, ty)
    const xor = new Uint8Array(b.w * b.h)
    let n = 0
    for (let row = 0; row < b.h; row++) {
      const from = (b.y + row) * mask.width + b.x
      for (let col = 0; col < b.w; col++) {
        const i = row * b.w + col
        xor[i] = live.before[i] ^ mask.data[from + col]
        if (xor[i]) n++
      }
    }
    if (!n) continue
    changed += n
    const rle = encode(xor)
    bytes += rle.length
    tiles.push({ tx, ty, rle })
    x0 = Math.min(x0, b.x)
    y0 = Math.min(y0, b.y)
    x1 = Math.max(x1, b.x + b.w)
    y1 = Math.max(y1, b.y + b.h)
  }
  return tiles.length ? { tiles, box: { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }, changed, bytes } : null
}

/** Throws away an unfinished stroke (e.g. a second finger turned it into a pinch). */
export function revertStroke(mask: Mask, stroke: Stroke): Box | null {
  let box: Box | null = null
  for (const [key, live] of stroke.tiles) {
    const b = tileBox(mask, key % 65536, Math.floor(key / 65536))
    for (let row = 0; row < b.h; row++) mask.data.set(live.before.subarray(row * b.w, (row + 1) * b.w), (b.y + row) * mask.width + b.x)
    box = union(box, b)
  }
  return box
}

/** Applies a delta. Calling it twice returns the mask to where it started (undo ⇄ redo). */
export function toggleDelta(mask: Mask, delta: StrokeDelta): Box {
  for (const { tx, ty, rle } of delta.tiles) {
    const b = tileBox(mask, tx, ty)
    let i = 0
    for (let k = 0; k < rle.length; k += 3) {
      const v = rle[k]
      const n = rle[k + 1] | (rle[k + 2] << 8)
      if (v) {
        for (let j = i; j < i + n; j++) mask.data[(b.y + Math.floor(j / b.w)) * mask.width + b.x + (j % b.w)] ^= v
      }
      i += n
    }
  }
  return delta.box
}

export function union(a: Box | null, b: Box): Box {
  if (!a) return { ...b }
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return { x, y, w: Math.max(a.x + a.w, b.x + b.w) - x, h: Math.max(a.y + a.h, b.y + b.h) - y }
}
