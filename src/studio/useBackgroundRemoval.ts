import { useEffect, useRef, useState } from 'react'
import { BackgroundRemovalError, describeError, removeBackground, type CutoutResult, type Progress } from './bgremoval/client'

/*
 * State for 「AI 去背」: run → (progress) → preview → apply / discard, with cancel and errors.
 * Always computed from the ORIGINAL file; the result only enters the project when applied.
 */

export type AiState =
  | { status: 'idle' }
  | { status: 'running'; progress: Progress | null }
  | { status: 'preview'; url: string; result: CutoutResult }
  | { status: 'error'; message: string }

export function useBackgroundRemoval(file: Blob, onApply: (result: CutoutResult) => void) {
  const [state, setState] = useState<AiState>({ status: 'idle' })
  const abortRef = useRef<AbortController | null>(null)
  const previewUrlRef = useRef<string | null>(null)

  const clearPreview = () => {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
  }

  const start = async () => {
    if (abortRef.current) return // one request at a time
    const controller = new AbortController()
    abortRef.current = controller
    clearPreview()
    setState({ status: 'running', progress: null })
    try {
      const result = await removeBackground(file, {
        signal: controller.signal,
        onProgress: (progress) => setState((s) => (s.status === 'running' ? { status: 'running', progress } : s)),
      })
      if (controller.signal.aborted) return
      const url = URL.createObjectURL(result.blob)
      previewUrlRef.current = url
      setState({ status: 'preview', url, result })
    } catch (e) {
      const cancelled = e instanceof BackgroundRemovalError && e.code === 'cancelled'
      setState(cancelled ? { status: 'idle' } : { status: 'error', message: describeError(e) })
    } finally {
      if (abortRef.current === controller) abortRef.current = null
    }
  }

  const cancel = () => abortRef.current?.abort()

  const apply = () => {
    if (state.status !== 'preview') return
    onApply(state.result)
    clearPreview() // the studio keeps its own URL for the applied cutout
    setState({ status: 'idle' })
  }

  const discard = () => {
    clearPreview()
    setState({ status: 'idle' })
  }

  const dismiss = () => setState({ status: 'idle' })

  // Leaving (or replacing the image): stop any inference and release the preview.
  useEffect(
    () => () => {
      abortRef.current?.abort()
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
    },
    [],
  )

  return { state, busy: state.status === 'running' || state.status === 'preview', start, cancel, apply, discard, dismiss }
}

export type BackgroundRemoval = ReturnType<typeof useBackgroundRemoval>

