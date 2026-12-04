/*
 * Export file names and PNG print metadata. Pure, so Node can test them.
 */
import type { YearMonth } from '../dates.ts'
import type { FormatId, Orientation } from '../layouts/formats.ts'
import { monthKey } from '../model.ts'

/** Plain ASCII, because some phones and messaging apps mangle other characters. */
export const fileName = (month: YearMonth, format: FormatId, orientation: Orientation, type: 'png' | 'pdf') => `calendar-${monthKey(month)}-${format}-${orientation}.${type}`

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

export function crc32(bytes: Uint8Array) {
  let c = 0xffffffff
  for (const b of bytes) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

const SIGNATURE = [137, 80, 78, 71, 13, 10, 26, 10]
const typeAt = (png: Uint8Array, offset: number) => String.fromCharCode(...png.subarray(offset + 4, offset + 8))

/**
 * Records the print resolution in a PNG (its pHYs chunk), so that A4 pages print at A4 size.
 * Pixels are untouched.
 */
export function withDpi(png: Uint8Array, dpi: number): Uint8Array<ArrayBuffer> {
  if (!SIGNATURE.every((b, i) => png[i] === b)) throw new Error('not a PNG')
  const perMetre = Math.round(dpi / 0.0254)

  const chunk = new Uint8Array(21)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, 9)
  chunk.set([...'pHYs'].map((c) => c.charCodeAt(0)), 4)
  view.setUint32(8, perMetre)
  view.setUint32(12, perMetre)
  chunk[16] = 1 // unit: metre
  view.setUint32(17, crc32(chunk.subarray(4, 17)))

  // Copy every other chunk, replacing any resolution already there; ours follows the header.
  const parts: Uint8Array[] = [png.subarray(0, 8)]
  const data = new DataView(png.buffer, png.byteOffset, png.byteLength)
  for (let offset = 8; offset < png.length; ) {
    const end = offset + 12 + data.getUint32(offset)
    const type = typeAt(png, offset)
    if (type !== 'pHYs') parts.push(png.subarray(offset, end))
    if (type === 'IHDR') parts.push(chunk)
    offset = end
  }

  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let at = 0
  for (const p of parts) {
    out.set(p, at)
    at += p.length
  }
  return out
}
