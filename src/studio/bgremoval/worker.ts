/// <reference lib="webworker" />
/*
 * Background-removal worker. Runs entirely off the main thread:
 * model download / cache → ONNX Runtime session (WebGPU, else WebAssembly) → ISNet inference
 * → alpha mask → full-resolution transparent PNG.
 *
 * Pre/post-processing follows the official IS-Net inference (xuebinqin/DIS, IS-Net/Inference.py):
 * resize to 1024 × 1024, RGB / 255 − 0.5 (std 1.0), NCHW; output min-max normalised, resized back
 * to the original size and used as the alpha channel.
 */
import * as ort from 'onnxruntime-web/webgpu'
import { MAX_SOURCE_PIXELS, MODEL_BASE_URL, MODEL_CACHE, MODEL_INPUT_SIZE, MODEL_PARTS, MODEL_TOTAL_BYTES } from './model'
import type { Backend, ErrorCode, FromWorker, ToWorker } from './protocol'

declare const self: DedicatedWorkerGlobalScope

// Multi-threaded WebAssembly needs cross-origin isolation, which static hosting such as GitHub Pages
// cannot provide. Use threads when available, otherwise one thread (slower, but always works).
ort.env.wasm.numThreads = self.crossOriginIsolated ? Math.min(4, navigator.hardwareConcurrency || 1) : 1

class WorkerError extends Error {
  code: ErrorCode
  constructor(code: ErrorCode, detail: string) {
    super(detail)
    this.code = code
  }
}

const post = (msg: FromWorker, transfer: Transferable[] = []) => self.postMessage(msg, transfer)

// ---- Model bytes: Cache Storage first, otherwise download with progress and verify ----

async function sha256Hex(buf: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', buf)
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

async function loadModelBytes(id: number, baseUrl: string): Promise<Uint8Array> {
  const cache = 'caches' in self ? await caches.open(MODEL_CACHE).catch(() => null) : null
  const out = new Uint8Array(MODEL_TOTAL_BYTES)
  let offset = 0
  let anyDownloaded = false

  for (const part of MODEL_PARTS) {
    const url = baseUrl + part.name
    let cached = cache ? await cache.match(url) : undefined
    let buf: ArrayBuffer

    if (cached) {
      buf = await cached.arrayBuffer()
      if (buf.byteLength !== part.bytes) {
        // A damaged cache entry: drop it and download again.
        await cache?.delete(url)
        cached = undefined
      }
    }

    if (!cached) {
      anyDownloaded = true
      let res: Response
      try {
        res = await fetch(url, { cache: 'no-store' })
      } catch {
        throw new WorkerError('network', `fetch failed: ${part.name}`)
      }
      if (!res.ok || !res.body) throw new WorkerError('network', `HTTP ${res.status}: ${part.name}`)

      // Stream straight into the final buffer, reporting progress as bytes arrive.
      const reader = res.body.getReader()
      const start = offset
      let received = 0
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        if (received + value.byteLength > part.bytes) throw new WorkerError('integrity', `unexpected size: ${part.name}`)
        out.set(value, start + received)
        received += value.byteLength
        post({ type: 'progress', id, stage: 'download', loaded: start + received, total: MODEL_TOTAL_BYTES })
      }
      if (received !== part.bytes) throw new WorkerError('integrity', `incomplete download: ${part.name}`)

      const partBytes = out.slice(start, start + part.bytes)
      if ((await sha256Hex(partBytes.buffer)) !== part.sha256) throw new WorkerError('integrity', `checksum mismatch: ${part.name}`)
      // Only verified parts are cached.
      await cache?.put(url, new Response(partBytes)).catch(() => undefined)
      offset += part.bytes
      continue
    }

    out.set(new Uint8Array(buf!), offset)
    offset += part.bytes
    post({ type: 'progress', id, stage: 'download', loaded: offset, total: MODEL_TOTAL_BYTES, fromCache: true })
  }

  if (!anyDownloaded) post({ type: 'progress', id, stage: 'download', loaded: MODEL_TOTAL_BYTES, total: MODEL_TOTAL_BYTES, fromCache: true })
  return out
}

// ---- Session: WebGPU when it works, otherwise WebAssembly ----

let session: ort.InferenceSession | null = null
let sessionBackend: Backend | null = null
let modelBytes: Uint8Array | null = null

async function webgpuAvailable() {
  const gpu = (navigator as Navigator & { gpu?: { requestAdapter(): Promise<unknown> } }).gpu
  if (!gpu) return false
  try {
    return (await gpu.requestAdapter()) !== null
  } catch {
    return false
  }
}

async function createSession(backend: Backend) {
  return ort.InferenceSession.create(modelBytes!, {
    executionProviders: [backend],
    graphOptimizationLevel: 'all',
  })
}

async function ensureSession(id: number, wanted: 'auto' | Backend, baseUrl: string) {
  if (session && (wanted === 'auto' || wanted === sessionBackend)) return
  if (!modelBytes) modelBytes = await loadModelBytes(id, baseUrl)

  await session?.release().catch(() => undefined)
  session = null

  const order: Backend[] = wanted === 'auto' ? ((await webgpuAvailable()) ? ['webgpu', 'wasm'] : ['wasm']) : [wanted]
  let lastError = ''
  for (const backend of order) {
    post({ type: 'progress', id, stage: 'init', backend })
    try {
      session = await createSession(backend)
      sessionBackend = backend
      return
    } catch (e) {
      lastError = String(e)
    }
  }
  throw new WorkerError(/memory|allocat/i.test(lastError) ? 'memory' : 'unsupported', lastError)
}

// ---- Pre / post-processing ----

function toInputTensor(bitmap: ImageBitmap) {
  const S = MODEL_INPUT_SIZE
  const canvas = new OffscreenCanvas(S, S)
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(bitmap, 0, 0, S, S) // same square resize as the official IS-Net inference
  const rgba = ctx.getImageData(0, 0, S, S).data
  const n = S * S
  const data = new Float32Array(3 * n)
  for (let i = 0; i < n; i++) {
    data[i] = rgba[i * 4] / 255 - 0.5
    data[n + i] = rgba[i * 4 + 1] / 255 - 0.5
    data[2 * n + i] = rgba[i * 4 + 2] / 255 - 0.5
  }
  return new ort.Tensor('float32', data, [1, 3, S, S])
}

/** Min-max normalised matte as a 1024 × 1024 canvas whose alpha channel is the mask. */
function toMaskCanvas(matte: Float32Array) {
  const S = MODEL_INPUT_SIZE
  let min = Infinity
  let max = -Infinity
  for (const v of matte) {
    if (v < min) min = v
    if (v > max) max = v
  }
  const range = max - min || 1
  const img = new ImageData(S, S)
  for (let i = 0; i < S * S; i++) {
    img.data[i * 4 + 3] = Math.round(((matte[i] - min) / range) * 255)
  }
  const canvas = new OffscreenCanvas(S, S)
  canvas.getContext('2d')!.putImageData(img, 0, 0)
  return canvas
}

/** Original pixels, full resolution, with the mask (smoothly scaled up) as their alpha. */
async function composeCutout(bitmap: ImageBitmap, mask: OffscreenCanvas) {
  const { width, height } = bitmap
  let canvas: OffscreenCanvas
  let ctx: OffscreenCanvasRenderingContext2D | null
  try {
    canvas = new OffscreenCanvas(width, height)
    ctx = canvas.getContext('2d')
  } catch {
    ctx = null
  }
  if (!ctx) throw new WorkerError('too-large', `canvas ${width}×${height} unavailable`)
  ctx.drawImage(bitmap, 0, 0)
  ctx.globalCompositeOperation = 'destination-in'
  ctx.imageSmoothingEnabled = true
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(mask, 0, 0, width, height)
  try {
    return await canvas!.convertToBlob({ type: 'image/png' })
  } catch (e) {
    throw new WorkerError('too-large', String(e))
  }
}

// ---- Run ----

self.onmessage = async (event: MessageEvent<ToWorker>) => {
  const msg = event.data
  if (msg.type !== 'run') return
  const { id, bitmap } = msg
  const t0 = performance.now()
  try {
    if (bitmap.width * bitmap.height > MAX_SOURCE_PIXELS) {
      throw new WorkerError('too-large', `${bitmap.width}×${bitmap.height}`)
    }

    await ensureSession(id, msg.backend, msg.modelBaseUrl ?? MODEL_BASE_URL)

    post({ type: 'progress', id, stage: 'infer', backend: sessionBackend! })
    const input = toInputTensor(bitmap)
    const t1 = performance.now()
    let outputs: ort.InferenceSession.OnnxValueMapType
    try {
      outputs = await session!.run({ [session!.inputNames[0]]: input })
    } catch (e) {
      // A WebGPU device can fail at run time (driver, memory). Retry once on WebAssembly.
      if (sessionBackend !== 'webgpu' || msg.backend !== 'auto') throw e
      await session!.release().catch(() => undefined)
      session = null
      await ensureSession(id, 'wasm', msg.modelBaseUrl ?? MODEL_BASE_URL)
      post({ type: 'progress', id, stage: 'infer', backend: 'wasm' })
      outputs = await session!.run({ [session!.inputNames[0]]: input })
    }
    const inferenceMs = performance.now() - t1
    input.dispose()

    const output = outputs[session!.outputNames[0]]
    const matte = output.data as Float32Array
    post({ type: 'progress', id, stage: 'compose', backend: sessionBackend! })
    const mask = toMaskCanvas(matte)
    for (const value of Object.values(outputs)) value.dispose()

    const blob = await composeCutout(bitmap, mask)
    post({
      type: 'done',
      id,
      blob,
      width: bitmap.width,
      height: bitmap.height,
      backend: sessionBackend!,
      inferenceMs,
      totalMs: performance.now() - t0,
    })
  } catch (e) {
    const error =
      e instanceof WorkerError
        ? e
        : new WorkerError(/memory|allocat|RangeError/i.test(String(e)) ? 'memory' : 'inference', String(e))
    post({ type: 'error', id, code: error.code, detail: error.message })
  } finally {
    bitmap.close()
  }
}
