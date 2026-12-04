/* Messages between the studio (main thread) and the background-removal worker. */

export type Backend = 'webgpu' | 'wasm'
export type Stage = 'download' | 'init' | 'infer' | 'compose'

export type ErrorCode =
  | 'network' // model could not be downloaded
  | 'integrity' // downloaded model did not match its checksum
  | 'unsupported' // no usable WebGPU or WebAssembly backend
  | 'memory' // ran out of memory
  | 'too-large' // photo too large to process at full resolution on this device
  | 'inference' // the model ran but failed

export type ToWorker = {
  type: 'run'
  id: number
  /** The decoded original photo. Transferred, not copied. */
  bitmap: ImageBitmap
  /** 'auto' tries WebGPU first and falls back to WebAssembly. */
  backend: 'auto' | Backend
  /** Optional mirror of the model files (defaults to the pinned Hugging Face revision). */
  modelBaseUrl?: string
}

export type FromWorker =
  | { type: 'progress'; id: number; stage: Stage; loaded?: number; total?: number; fromCache?: boolean; backend?: Backend }
  | { type: 'done'; id: number; blob: Blob; width: number; height: number; backend: Backend; inferenceMs: number; totalMs: number }
  | { type: 'error'; id: number; code: ErrorCode; detail: string }
