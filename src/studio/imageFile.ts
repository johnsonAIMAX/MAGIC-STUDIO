/*
 * Image import: validation and decoding.
 * The original File is kept as-is; the app only ever reads it through an object URL.
 */

export const MAX_FILE_BYTES = 20 * 1024 * 1024 // 20 MB

export type ImageFormat = 'JPEG' | 'PNG' | 'WebP'

export type LoadedImage = {
  /** The untouched original file. */
  file: File
  /** Object URL for display. Revoke it when the image is replaced or the page closes. */
  url: string
  width: number
  height: number
  format: ImageFormat
}

export type ReadResult = { ok: true; image: LoadedImage } | { ok: false; error: string }

/** Value for the file input's accept attribute. Listing MIME types lets iOS convert HEIC photos to JPEG. */
export const ACCEPT_ATTRIBUTE = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp'

const BY_MIME: Record<string, ImageFormat> = {
  'image/jpeg': 'JPEG',
  'image/jpg': 'JPEG',
  'image/pjpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
}

const BY_EXTENSION: Record<string, ImageFormat> = {
  jpg: 'JPEG',
  jpeg: 'JPEG',
  png: 'PNG',
  webp: 'WebP',
}

function extensionOf(name: string) {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : ''
}

/** Identifies the real format from the file's first bytes, whatever its name or MIME type claims. */
function sniffFormat(b: Uint8Array): ImageFormat | null {
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'JPEG'
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
  if (b.length >= 8 && png.every((v, i) => b[i] === v)) return 'PNG'
  const ascii = (from: number, to: number) => String.fromCharCode(...b.slice(from, to))
  if (b.length >= 12 && ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP') return 'WebP'
  return null
}

/** "20 MB", "3.4 MB", "512 KB". Uses a no-break space so the unit never wraps away from the number. */
export function formatBytes(bytes: number) {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`
  return `${bytes} B`
}

export async function readImageFile(file: File): Promise<ReadResult> {
  const claimed = BY_MIME[file.type] ?? BY_EXTENSION[extensionOf(file.name)]
  if (!claimed) {
    const what = extensionOf(file.name) ? `「.${extensionOf(file.name)}」` : file.type ? `「${file.type}」` : ''
    return { ok: false, error: `不支援這種檔案格式${what}。請選擇 JPEG、PNG 或 WebP 圖片。` }
  }

  if (file.size === 0) {
    return { ok: false, error: '這個檔案是空的，請選擇其他圖片。' }
  }

  if (file.size > MAX_FILE_BYTES) {
    const size = formatBytes(file.size)
    const limit = formatBytes(MAX_FILE_BYTES)
    // A file just over the limit rounds to the limit itself ("20 MB, over 20 MB"), so say "slightly" instead.
    const amount = size === limit ? `略大於 ${limit} 的上限` : `有 ${size}，超過 ${limit} 的上限`
    return { ok: false, error: `這張圖片${amount}。請選擇較小的檔案。` }
  }

  let format: ImageFormat | null
  try {
    format = sniffFormat(new Uint8Array(await file.slice(0, 12).arrayBuffer()))
  } catch {
    return { ok: false, error: '無法讀取這個檔案，請再試一次。' }
  }
  if (!format) {
    return { ok: false, error: '這個檔案不是有效的 JPEG、PNG 或 WebP 圖片，可能已損毀或副檔名不正確。' }
  }

  const url = URL.createObjectURL(file)
  try {
    const img = new Image()
    img.src = url
    await img.decode()
    if (!img.naturalWidth || !img.naturalHeight) throw new Error('empty image')
    return { ok: true, image: { file, url, width: img.naturalWidth, height: img.naturalHeight, format } }
  } catch {
    URL.revokeObjectURL(url)
    return { ok: false, error: '無法開啟這張圖片，檔案可能已損毀。請選擇其他圖片。' }
  }
}
