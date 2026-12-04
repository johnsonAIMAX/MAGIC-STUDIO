/*
 * Main-thread side of background removal. Owns one worker for the studio session, so the model is
 * loaded once and reused. Cancelling terminates the worker (the only safe way to stop inference);
 * the next request starts a new one and reloads the model from Cache Storage.
 */
import type { Backend, ErrorCode, FromWorker, Stage, ToWorker } from './protocol'

export type { Backend, Stage }

export type Progress = { stage: Stage; loaded?: number; total?: number; fromCache?: boolean; backend?: Backend }

export type CutoutResult = {
  blob: Blob
  width: number
  height: number
  backend: Backend
  inferenceMs: number
  totalMs: number
}

export class BackgroundRemovalError extends Error {
  code: ErrorCode | 'cancelled' | 'decode'
  constructor(code: BackgroundRemovalError['code'], detail = '') {
    super(detail || code)
    this.code = code
  }
}

let worker: Worker | null = null
let nextId = 1

function getWorker() {
  worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module', name: 'background-removal' })
  return worker
}

/** Frees the worker, its model session and all its memory (e.g. when leaving the studio). */
export function disposeBackgroundRemoval() {
  worker?.terminate()
  worker = null
}

type Options = {
  onProgress?: (p: Progress) => void
  signal?: AbortSignal
  backend?: 'auto' | Backend
  modelBaseUrl?: string
}

export async function removeBackground(file: Blob, { onProgress, signal, backend = 'auto', modelBaseUrl }: Options = {}) {
  if (signal?.aborted) throw new BackgroundRemovalError('cancelled')

  let bitmap: ImageBitmap
  try {
    // Decoded once, applying EXIF orientation exactly like the <img> on the canvas, then transferred.
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch (e) {
    throw new BackgroundRemovalError('decode', String(e))
  }

  const w = getWorker()
  const id = nextId++

  return new Promise<CutoutResult>((resolve, reject) => {
    const cleanup = () => {
      w.removeEventListener('message', onMessage)
      w.removeEventListener('error', onError)
      signal?.removeEventListener('abort', onAbort)
    }
    const onMessage = (event: MessageEvent<FromWorker>) => {
      const msg = event.data
      if (msg.id !== id) return
      if (msg.type === 'progress') {
        onProgress?.({ stage: msg.stage, loaded: msg.loaded, total: msg.total, fromCache: msg.fromCache, backend: msg.backend })
      } else if (msg.type === 'done') {
        cleanup()
        resolve({ blob: msg.blob, width: msg.width, height: msg.height, backend: msg.backend, inferenceMs: msg.inferenceMs, totalMs: msg.totalMs })
      } else {
        cleanup()
        reject(new BackgroundRemovalError(msg.code, msg.detail))
      }
    }
    const onError = (event: ErrorEvent) => {
      cleanup()
      // The worker itself crashed (often memory). Start fresh next time.
      disposeBackgroundRemoval()
      reject(new BackgroundRemovalError(/memory/i.test(event.message) ? 'memory' : 'unsupported', event.message))
    }
    const onAbort = () => {
      cleanup()
      disposeBackgroundRemoval()
      reject(new BackgroundRemovalError('cancelled'))
    }
    w.addEventListener('message', onMessage)
    w.addEventListener('error', onError)
    signal?.addEventListener('abort', onAbort, { once: true })
    const message: ToWorker = { type: 'run', id, bitmap, backend, modelBaseUrl }
    w.postMessage(message, [bitmap])
  })
}

/** Plain-language Traditional Chinese explanation for each failure. */
export function describeError(e: unknown): string {
  const code = e instanceof BackgroundRemovalError ? e.code : 'inference'
  switch (code) {
    case 'cancelled':
      return '已取消去背。'
    case 'network':
      return '無法下載 AI 模型，請確認網路連線後再試一次。首次使用需要下載約 45 MB。'
    case 'integrity':
      return 'AI 模型下載不完整或已損毀，已捨棄。請再試一次。'
    case 'unsupported':
      return '這個瀏覽器無法執行 AI 模型（需要 WebGPU 或 WebAssembly）。請改用最新版的 Chrome、Edge 或 Safari。'
    case 'memory':
      return '裝置記憶體不足，無法完成去背。請關閉其他分頁或應用程式後再試。'
    case 'too-large':
      return '這張圖片解析度過高，這台裝置無法以原始尺寸產生去背結果。原圖不受影響；請改用較小的圖片再試。'
    case 'decode':
      return '無法讀取這張圖片進行去背。'
    default:
      return 'AI 去背失敗，請再試一次。原圖不受影響。'
  }
}
