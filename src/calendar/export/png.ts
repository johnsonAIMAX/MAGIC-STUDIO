/*
 * Draws the poster on screen at the format's exact size, and saves that drawing as a PNG. It
 * serialises the very SVG the preview shows, so the two can not differ. Everything happens on this
 * device.
 */
import { withDpi } from './files.ts'

type Options = { width: number; height: number; dpi?: number }

function load(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const image = new Image()
    image.onload = () => resolve(image)
    image.onerror = () => reject(new Error('the poster could not be drawn'))
    image.src = url
  })
}

/** Frees a canvas's memory at once instead of waiting for garbage collection. */
export function release(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = 0
}

/** The poster on a canvas, which the caller must release. */
export async function drawPoster(svg: SVGSVGElement, width: number, height: number) {
  // Serialised before anything is awaited: later edits can not slip into the file.
  const markup = new XMLSerializer().serializeToString(svg)
  const url = URL.createObjectURL(new Blob([markup], { type: 'image/svg+xml;charset=utf-8' }))
  const canvas = document.createElement('canvas')
  try {
    const image = await load(url)
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('no drawing surface')
    context.drawImage(image, 0, 0, width, height)
    return { canvas, context }
  } catch (e) {
    release(canvas)
    throw e
  } finally {
    URL.revokeObjectURL(url)
  }
}

export async function posterToPng(svg: SVGSVGElement, { width, height, dpi }: Options): Promise<Blob> {
  const { canvas } = await drawPoster(svg, width, height)
  try {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
    // Phones short of memory give back nothing rather than failing.
    if (!blob) throw new Error('the image could not be encoded')
    if (!dpi) return blob
    return new Blob([withDpi(new Uint8Array(await blob.arrayBuffer()), dpi)], { type: 'image/png' })
  } finally {
    release(canvas)
  }
}
