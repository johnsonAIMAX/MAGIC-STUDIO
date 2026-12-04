/* The parts of the library that need the browser's image decoder and canvas. */
import { artSvg } from './svg.ts'
import type { Art } from './types.ts'
import type { Decoded } from './upload.ts'

const THUMBNAIL_SIDE = 320
const COPY_SIDE = 1024

function toPng(source: CanvasImageSource, width: number, height: number): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d')
  if (!context) return Promise.reject(new Error('no canvas'))
  context.imageSmoothingQuality = 'high'
  context.drawImage(source, 0, 0, width, height)
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('encoding failed'))), 'image/png'))
}

/** Decodes a picture completely and draws its thumbnail (PNG, so transparency stays). */
export async function decodePicture(image: Blob): Promise<Decoded> {
  const bitmap = await createImageBitmap(image)
  try {
    const { width, height } = bitmap
    const scale = Math.min(1, THUMBNAIL_SIDE / Math.max(width, height))
    const thumbnail = await toPng(bitmap, Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)))
    return { width, height, thumbnail }
  } finally {
    bitmap.close()
  }
}

/** Large enough for the biggest mark on an A4 page. */
const MARK_SIDE = 1024

/** A picture as a self-contained data: address (PNG, so transparency stays), reduced if very large. */
export async function pictureDataUrl(image: Blob): Promise<{ url: string; aspect: number }> {
  const bitmap = await createImageBitmap(image)
  try {
    const scale = Math.min(1, MARK_SIDE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * scale))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no canvas')
    context.imageSmoothingQuality = 'high'
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const url = canvas.toDataURL('image/png')
    canvas.width = canvas.height = 0
    return { url, aspect: bitmap.width / bitmap.height }
  } finally {
    bitmap.close()
  }
}

/** A built-in drawing as a transparent PNG, for duplicating it into the user's own assets. */
export async function rasterizeArt(art: Art): Promise<Blob> {
  const url = URL.createObjectURL(new Blob([artSvg(art, COPY_SIDE)], { type: 'image/svg+xml' }))
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    return await toPng(img, img.naturalWidth, img.naturalHeight)
  } finally {
    URL.revokeObjectURL(url)
  }
}
