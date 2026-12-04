/*
 * A one-page PDF holding one lossless picture: just enough of the format to print a poster. Pure
 * (CompressionStream exists in browsers and Node alike), so Node can test it. No dependencies.
 */

/** PDF units (points) per millimetre. */
export const POINTS_PER_MM = 72 / 25.4

export type PageSize = { width: number; height: number }

/** ISO A4, 210 × 297 mm, in points. */
export function a4Page(orientation: 'portrait' | 'landscape'): PageSize {
  const short = 210 * POINTS_PER_MM
  const long = 297 * POINTS_PER_MM
  return orientation === 'portrait' ? { width: short, height: long } : { width: long, height: short }
}

/** The largest centred box on the page with the picture's own proportions: never stretched, never cropped. */
export function placeImage(page: PageSize, image: PageSize) {
  const scale = Math.min(page.width / image.width, page.height / image.height)
  const width = image.width * scale
  const height = image.height * scale
  return { x: (page.width - width) / 2, y: (page.height - height) / 2, width, height }
}

/** Rows handled at a time, so an A4 picture is never copied whole. */
const STRIP = 128

/**
 * RGBA pixels as the compressed RGB stream of a PDF image. Each row is stored as its difference from
 * the row above (PNG's "Up" predictor), which shrinks flat artwork a great deal and loses nothing.
 */
export async function compressPixels(width: number, height: number, read: (top: number, rows: number) => Uint8ClampedArray | Uint8Array): Promise<Uint8Array> {
  const stream = new CompressionStream('deflate')
  const writer = stream.writable.getWriter()
  // Drained while writing, or a large picture would stall the stream.
  const compressed = new Response(stream.readable).arrayBuffer()
  compressed.catch(() => {})

  const rowBytes = width * 3
  const above = new Uint8Array(rowBytes)
  for (let top = 0; top < height; top += STRIP) {
    const rows = Math.min(STRIP, height - top)
    const rgba = read(top, rows)
    if (rgba.length !== width * rows * 4) throw new Error('unexpected amount of pixel data')
    const out = new Uint8Array(rows * (rowBytes + 1))
    let to = 0
    let from = 0
    for (let y = 0; y < rows; y++) {
      out[to++] = 2 // filter type: Up
      for (let i = 0; i < rowBytes; i += 3, from += 4) {
        for (let c = 0; c < 3; c++) {
          const value = rgba[from + c]
          out[to++] = value - above[i + c] // wraps modulo 256, as the predictor expects
          above[i + c] = value
        }
      }
    }
    await writer.write(out)
  }
  await writer.close()
  return new Uint8Array(await compressed)
}

export type PdfOptions = {
  page: PageSize
  /** `data` comes from compressPixels. */
  image: { width: number; height: number; data: Uint8Array }
  /** Paints the whole page first, so a hair's difference in proportions never shows as white. Parts 0–1. */
  background: [number, number, number]
  title: string
}

const number = (v: number) => String(Math.round(v * 10000) / 10000)

/** Text as a UTF-16 hex string, which PDF readers accept for any language. */
const textString = (text: string) => `<FEFF${Array.from({ length: text.length }, (_, i) => text.charCodeAt(i).toString(16).padStart(4, '0')).join('')}>`

export function writePdf({ page, image, background, title }: PdfOptions): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder()
  const parts: Uint8Array[] = []
  let length = 0
  const push = (part: string | Uint8Array) => {
    const bytes = typeof part === 'string' ? encoder.encode(part) : part
    parts.push(bytes)
    length += bytes.length
  }

  const box = placeImage(page, image)
  const content = [
    'q',
    `${background.map(number).join(' ')} rg`,
    `0 0 ${number(page.width)} ${number(page.height)} re f`,
    `${number(box.width)} 0 0 ${number(box.height)} ${number(box.x)} ${number(box.y)} cm`,
    '/Poster Do',
    'Q',
  ].join('\n')

  const objects: (string | [string, Uint8Array])[] = [
    // Print dialogs should keep the real size rather than "fit to page".
    '<< /Type /Catalog /Pages 2 0 R /Lang (zh-Hant) /ViewerPreferences << /PrintScaling /None >> >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(page.width)} ${number(page.height)}] /Resources << /XObject << /Poster 5 0 R >> >> /Contents 4 0 R >>`,
    [`<< /Length ${content.length} >>`, encoder.encode(content)],
    [
      `<< /Type /XObject /Subtype /Image /Width ${image.width} /Height ${image.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 ` +
        `/Filter /FlateDecode /DecodeParms << /Predictor 12 /Colors 3 /BitsPerComponent 8 /Columns ${image.width} >> /Length ${image.data.length} >>`,
      image.data,
    ],
    `<< /Title ${textString(title)} /Producer (MAGIC STUDIO) >>`,
  ]

  push('%PDF-1.7\n')
  push(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a])) // marks the file as binary
  const offsets: number[] = []
  objects.forEach((object, i) => {
    offsets.push(length)
    push(`${i + 1} 0 obj\n`)
    if (typeof object === 'string') push(`${object}\n`)
    else {
      push(`${object[0]}\nstream\n`)
      push(object[1])
      push('\nendstream\n')
    }
    push('endobj\n')
  })

  const table = length
  push(`xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`)
  for (const offset of offsets) push(`${String(offset).padStart(10, '0')} 00000 n \n`)
  push(`trailer\n<< /Size ${objects.length + 1} /Root 1 0 R /Info ${objects.length} 0 R >>\nstartxref\n${table}\n%%EOF\n`)

  const out = new Uint8Array(length)
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}
