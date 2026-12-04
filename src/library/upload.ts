/*
 * Checking a picture before it enters the library: the kind of file it claims to be, what its bytes
 * actually are, and how large it is, all before anything decodes it. Decoding itself needs the
 * browser and is passed in (see images.ts).
 */
import type { ImageType } from './types.ts'

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
export const MAX_UPLOAD_SIDE = 4096

export const UPLOAD_ACCEPT = 'image/png,image/webp,.png,.webp'
export const UPLOAD_RULES = `PNG 或 WebP 靜態圖片，最大 ${MAX_UPLOAD_BYTES / 1024 / 1024} MB、長寬各 ${MAX_UPLOAD_SIDE} 像素以內。透明背景會保留。`

export type ImageInfo = { type: ImageType; width: number; height: number; animated: boolean }

const ascii = (b: Uint8Array, from: number, length: number) => String.fromCharCode(...b.subarray(from, from + length))
const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]

function inspectPng(b: Uint8Array): ImageInfo | null {
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
  if (b.length < 33 || ascii(b, 12, 4) !== 'IHDR') return null
  const width = view.getUint32(16)
  const height = view.getUint32(20)
  let animated = false
  // Walk the chunks up to the picture data; an animated PNG announces itself before it.
  for (let at = 8; at + 8 <= b.length; ) {
    const length = view.getUint32(at)
    const kind = ascii(b, at + 4, 4)
    if (kind === 'acTL') animated = true
    if (kind === 'IDAT') return { type: 'image/png', width, height, animated }
    at += 12 + length
  }
  return null // no picture data at all
}

function inspectWebp(b: Uint8Array): ImageInfo | null {
  if (b.length < 30) return null
  const view = new DataView(b.buffer, b.byteOffset, b.byteLength)
  // The container states its own length; less than that means a cut-off file.
  if (view.getUint32(4, true) + 8 > b.length) return null
  const kind = ascii(b, 12, 4)
  const u24 = (at: number) => b[at] | (b[at + 1] << 8) | (b[at + 2] << 16)
  if (kind === 'VP8X') return { type: 'image/webp', width: u24(24) + 1, height: u24(27) + 1, animated: (b[20] & 0x02) !== 0 }
  if (kind === 'VP8 ') {
    if (b[23] !== 0x9d || b[24] !== 0x01 || b[25] !== 0x2a) return null
    return { type: 'image/webp', width: view.getUint16(26, true) & 0x3fff, height: view.getUint16(28, true) & 0x3fff, animated: false }
  }
  if (kind === 'VP8L') {
    if (b[20] !== 0x2f) return null
    const bits = view.getUint32(21, true)
    return { type: 'image/webp', width: (bits & 0x3fff) + 1, height: ((bits >>> 14) & 0x3fff) + 1, animated: false }
  }
  return null
}

/** What the bytes really are, whatever the file is called; null if not a readable PNG or WebP. */
export function inspectImage(b: Uint8Array): ImageInfo | null {
  let info: ImageInfo | null = null
  if (b.length >= 8 && PNG_SIGNATURE.every((v, i) => b[i] === v)) info = inspectPng(b)
  else if (b.length >= 12 && ascii(b, 0, 4) === 'RIFF' && ascii(b, 8, 4) === 'WEBP') info = inspectWebp(b)
  return info && info.width > 0 && info.height > 0 ? info : null
}

export type Decoded = { width: number; height: number; thumbnail: Blob }
/** Fully decodes a picture and makes its thumbnail; rejects if the picture cannot be read. */
export type Decode = (image: Blob) => Promise<Decoded>

export type CheckedUpload = { image: Blob; type: ImageType; width: number; height: number; thumbnail: Blob }
export type UploadResult = { ok: true; upload: CheckedUpload } | { ok: false; error: string }

const refuse = (error: string): UploadResult => ({ ok: false, error })
const megabytes = (bytes: number) => `${(Math.ceil((bytes / 1024 / 1024) * 10) / 10).toFixed(1)} MB`

export async function checkUpload(file: File, decode: Decode): Promise<UploadResult> {
  const extension = /\.([^.]+)$/.exec(file.name)?.[1].toLowerCase()
  const claimed = file.type === 'image/png' || file.type === 'image/webp' || (!file.type && (extension === 'png' || extension === 'webp'))
  if (!claimed) return refuse('只能上傳 PNG 或 WebP 圖片。')
  if (file.size === 0) return refuse('這個檔案是空的，請選擇其他圖片。')
  if (file.size > MAX_UPLOAD_BYTES) return refuse(`這張圖片有 ${megabytes(file.size)}，超過 ${MAX_UPLOAD_BYTES / 1024 / 1024} MB 的上限。請縮小後再上傳。`)

  let bytes: Uint8Array
  try {
    bytes = new Uint8Array(await file.arrayBuffer())
  } catch {
    return refuse('無法讀取這個檔案，請再試一次。')
  }
  const info = inspectImage(bytes)
  if (!info) return refuse('這個檔案的內容不是有效的 PNG 或 WebP 圖片，可能已損毀或副檔名不正確。')
  if (info.animated) return refuse('目前不支援動態圖片，請上傳靜態的 PNG 或 WebP。')
  if (info.width > MAX_UPLOAD_SIDE || info.height > MAX_UPLOAD_SIDE) {
    return refuse(`這張圖片是 ${info.width} × ${info.height} 像素，長寬各需在 ${MAX_UPLOAD_SIDE} 像素以內。`)
  }

  // The stored copy is exactly the user's bytes, labelled with the type they really are.
  const image = new Blob([bytes as Uint8Array<ArrayBuffer>], { type: info.type })
  try {
    const { width, height, thumbnail } = await decode(image)
    if (!width || !height) throw new Error('empty picture')
    return { ok: true, upload: { image, type: info.type, width, height, thumbnail } }
  } catch {
    return refuse('無法開啟這張圖片，檔案可能已損毀。請選擇其他圖片。')
  }
}
