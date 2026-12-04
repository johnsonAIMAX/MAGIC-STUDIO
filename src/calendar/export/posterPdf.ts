/*
 * The A4 PDF: the same drawing of the same preview SVG as the PNG, placed on a true A4 page.
 */
import { a4Page, compressPixels, writePdf } from './pdf.ts'
import { drawPoster, release } from './png.ts'

type Options = {
  width: number
  height: number
  /** The poster's background colour, "#rrggbb". */
  background: string
  title: string
}

/** The browser lacks something the PDF needs; retrying will not help. */
export const UNSUPPORTED = 'PdfUnsupported'

export async function posterToPdf(svg: SVGSVGElement, { width, height, background, title }: Options): Promise<Blob> {
  if (typeof CompressionStream === 'undefined') {
    throw Object.assign(new Error('this browser can not compress'), { name: UNSUPPORTED })
  }
  const { canvas, context } = await drawPoster(svg, width, height)
  try {
    const data = await compressPixels(width, height, (top, rows) => context.getImageData(0, top, width, rows).data)
    const colour = [1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16) / 255) as [number, number, number]
    const page = a4Page(width > height ? 'landscape' : 'portrait')
    return new Blob([writePdf({ page, image: { width, height, data }, background: colour, title })], { type: 'application/pdf' })
  } finally {
    release(canvas)
  }
}
