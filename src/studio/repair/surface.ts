/*
 * Pixel side of mask repair. The preview canvas always shows ORIGINAL pixels with the current mask as
 * their alpha, so restoring an area brings back the real photo colours, never a copy of a copy.
 * Only the changed rectangle is repainted.
 */
import type { Box, Mask } from './maskEngine'

const STRIP = 512

export type Surface = {
  mask: Mask
  /** The mask as it was when repair started, to show what has been restored or removed. */
  base: Uint8Array
  original: ImageBitmap
  patch: HTMLCanvasElement
  stencil: HTMLCanvasElement
}

/** Decodes the original photo and reads the current cutout's alpha channel into the mask. */
export async function loadSurface(originalFile: Blob, cutoutUrl: string): Promise<Surface> {
  const original = await createImageBitmap(originalFile, { imageOrientation: 'from-image' })
  const cutout = await createImageBitmap(await (await fetch(cutoutUrl)).blob())
  const { width, height } = original
  if (cutout.width !== width || cutout.height !== height) {
    original.close()
    cutout.close()
    throw new Error('cutout size does not match the original')
  }
  const data = new Uint8Array(width * height)
  const reader = document.createElement('canvas')
  reader.width = width
  reader.height = Math.min(STRIP, height)
  const ctx = reader.getContext('2d', { willReadFrequently: true })
  if (!ctx) throw new Error('canvas unavailable')
  // Strip by strip, to avoid a second full-size RGBA buffer.
  for (let y = 0; y < height; y += STRIP) {
    const h = Math.min(STRIP, height - y)
    ctx.clearRect(0, 0, width, reader.height)
    ctx.drawImage(cutout, 0, y, width, h, 0, 0, width, h)
    const rgba = ctx.getImageData(0, 0, width, h).data
    for (let i = 0; i < width * h; i++) data[y * width + i] = rgba[i * 4 + 3]
  }
  cutout.close()
  reader.width = reader.height = 0
  return {
    mask: { data, width, height },
    base: data.slice(),
    original,
    patch: document.createElement('canvas'),
    stencil: document.createElement('canvas'),
  }
}

export function releaseSurface(s: Surface) {
  s.original.close()
  s.patch.width = s.patch.height = 0
  s.stencil.width = s.stencil.height = 0
}

/**
 * Repaints `box` of the preview. With `highlight`, restored pixels are tinted blue and removed pixels
 * pink (both relative to the mask when repair started).
 */
export function paint(s: Surface, target: HTMLCanvasElement, box: Box, highlight: boolean) {
  const { mask, base } = s
  const x = Math.max(0, box.x)
  const y = Math.max(0, box.y)
  const w = Math.min(mask.width - x, box.w)
  const h = Math.min(mask.height - y, box.h)
  if (w <= 0 || h <= 0) return
  const out = target.getContext('2d')
  if (!out) return

  for (let top = y; top < y + h; top += STRIP) {
    const sh = Math.min(STRIP, y + h - top)
    s.patch.width = s.stencil.width = w
    s.patch.height = s.stencil.height = sh

    const alpha = new ImageData(w, sh)
    for (let row = 0; row < sh; row++) {
      for (let col = 0; col < w; col++) alpha.data[(row * w + col) * 4 + 3] = mask.data[(top + row) * mask.width + x + col]
    }
    s.stencil.getContext('2d')!.putImageData(alpha, 0, 0)

    const p = s.patch.getContext('2d')!
    p.drawImage(s.original, x, top, w, sh, 0, 0, w, sh)
    p.globalCompositeOperation = 'destination-in'
    p.drawImage(s.stencil, 0, 0)
    p.globalCompositeOperation = 'source-over'

    if (highlight) {
      const tint = new ImageData(w, sh)
      for (let row = 0; row < sh; row++) {
        for (let col = 0; col < w; col++) {
          const i = (top + row) * mask.width + x + col
          const diff = mask.data[i] - base[i]
          if (!diff) continue
          const o = (row * w + col) * 4
          tint.data.set(diff > 0 ? [30, 144, 255] : [255, 32, 140], o)
          tint.data[o + 3] = Math.round(Math.min(1, Math.abs(diff) / 160) * 150)
        }
      }
      s.stencil.getContext('2d')!.putImageData(tint, 0, 0)
      p.drawImage(s.stencil, 0, 0)
    }

    out.clearRect(x, top, w, sh)
    out.drawImage(s.patch, x, top)
  }
}

/** The repaired cutout as a full-resolution transparent PNG. No inference involved. */
export async function exportCutout(s: Surface, target: HTMLCanvasElement) {
  paint(s, target, { x: 0, y: 0, w: s.mask.width, h: s.mask.height }, false)
  return new Promise<Blob>((resolve, reject) =>
    target.toBlob((b) => (b ? resolve(b) : reject(new Error('could not encode the repaired image'))), 'image/png'),
  )
}
