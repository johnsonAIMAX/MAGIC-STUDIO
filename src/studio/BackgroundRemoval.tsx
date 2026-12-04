import { useEffect, useRef } from 'react'
import { AlertIcon, CheckIcon, CloseIcon, SparklesIcon } from '../components/icons'
import type { Progress } from './bgremoval/client'
import { MODEL_TOTAL_BYTES } from './bgremoval/model'
import type { BackgroundRemoval } from './useBackgroundRemoval'

/*
 * 「AI 去背」 state and its on-canvas overlays. The cutout is computed from the ORIGINAL file every time
 * (never from an earlier cutout), shown for review on a checkerboard, and only enters the project
 * (as a derived asset, through the editing history) when the user chooses 套用去背.
 */

const MB = (bytes: number) => (bytes / 1024 / 1024).toFixed(1)
const backendName = (b?: string) => (b === 'webgpu' ? 'GPU 加速（WebGPU）' : 'CPU（WebAssembly）')

/** Status text and an overall percentage (null = this step cannot report progress). */
function describeProgress(p: Progress | null): { stage: string; detail: string; percent: number | null } {
  if (!p) return { stage: '準備中', detail: '', percent: null }
  switch (p.stage) {
    case 'download':
      return p.fromCache
        ? { stage: '從裝置快取載入 AI 模型', detail: '', percent: Math.round(((p.loaded ?? 0) / MODEL_TOTAL_BYTES) * 40) }
        : {
            stage: '下載 AI 模型（只有第一次需要）',
            detail: `${MB(p.loaded ?? 0)} / ${MB(p.total ?? MODEL_TOTAL_BYTES)} MB`,
            percent: Math.round(((p.loaded ?? 0) / (p.total ?? MODEL_TOTAL_BYTES)) * 40),
          }
    case 'init':
      return { stage: '啟動 AI 模型', detail: backendName(p.backend), percent: 45 }
    case 'infer':
      return { stage: 'AI 正在辨識商品、分離背景', detail: backendName(p.backend), percent: null }
    case 'compose':
      return { stage: '以原始解析度產生透明背景', detail: '', percent: 95 }
  }
}

const NOTICES_URL = `${import.meta.env.BASE_URL}licenses/THIRD_PARTY_NOTICES.txt`

type OverlayProps = {
  ai: BackgroundRemoval
  originalSize: { width: number; height: number }
}

/** Progress, error and preview layers, drawn over the editing workspace. */
export function BackgroundRemovalOverlay({ ai, originalSize }: OverlayProps) {
  const applyRef = useRef<HTMLButtonElement>(null)
  const { state } = ai
  const isPreview = state.status === 'preview'

  // Move focus to the decision when the result appears; Escape discards it.
  useEffect(() => {
    if (isPreview) applyRef.current?.focus({ preventScroll: true })
  }, [isPreview])

  if (state.status === 'idle') return null

  // Stop pointer and wheel events from reaching the canvas underneath.
  const shield = {
    onPointerDown: (e: React.PointerEvent) => e.stopPropagation(),
    onKeyDown: (e: React.KeyboardEvent) => {
      e.stopPropagation()
      if (e.key === 'Escape') {
        if (state.status === 'running') ai.cancel()
        else if (state.status === 'preview') ai.discard()
        else ai.dismiss()
      }
    },
  }

  if (state.status === 'running') {
    const p = describeProgress(state.progress)
    return (
      <div className="ai-layer" {...shield}>
        <div className="ai-card" role="group" aria-labelledby="ai-title">
          <p id="ai-title" className="ai-card__title">
            <SparklesIcon size={20} />
            AI 去背處理中
          </p>
          <p className="ai-card__stage" aria-live="polite">
            {p.stage}
          </p>
          <div
            className="ai-progress"
            role="progressbar"
            aria-label="去背進度"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={p.percent ?? undefined}
            data-indeterminate={p.percent === null || undefined}
          >
            <span className="ai-progress__bar" style={p.percent !== null ? { width: `${p.percent}%` } : undefined} />
          </div>
          <p className="ai-card__detail">{p.detail || ' '}</p>
          <p className="ai-card__note">在這台裝置上處理，圖片不會上傳。</p>
          <button type="button" className="btn btn-secondary ai-card__action" onClick={ai.cancel}>
            取消
          </button>
        </div>
      </div>
    )
  }

  if (state.status === 'error') {
    return (
      <div className="ai-layer" {...shield}>
        <div className="ai-card" role="alert">
          <p className="ai-card__title">
            <AlertIcon size={20} />
            無法完成去背
          </p>
          <p className="ai-card__message">{state.message}</p>
          <div className="ai-card__actions">
            <button type="button" className="btn btn-secondary" onClick={ai.dismiss}>
              關閉
            </button>
            <button type="button" className="btn btn-primary" onClick={() => void ai.start()}>
              再試一次
            </button>
          </div>
        </div>
      </div>
    )
  }

  // Preview: the transparent result on a checkerboard, at its own aspect ratio.
  const { result, url } = state
  const sameSize = result.width === originalSize.width && result.height === originalSize.height
  return (
    <div className="ai-layer ai-layer--preview" {...shield} role="dialog" aria-modal="false" aria-labelledby="ai-preview-title">
      <div className="ai-preview__stage">
        <img className="ai-preview__image" src={url} alt="去背結果：透明背景的商品" />
      </div>
      <div className="ai-preview__bar">
        <div className="ai-preview__info">
          <p id="ai-preview-title" className="ai-preview__title">
            去背結果預覽
          </p>
          <p className="ai-preview__meta">
            {result.width} × {result.height} px{sameSize ? '（原始尺寸）' : ''} · {backendName(result.backend)} ·{' '}
            {(result.totalMs / 1000).toFixed(1)} 秒 ·{' '}
            <a href={NOTICES_URL} target="_blank" rel="noreferrer">
              模型與授權
            </a>
          </p>
        </div>
        <div className="ai-preview__actions">
          <button type="button" className="btn btn-secondary" onClick={ai.discard}>
            <CloseIcon size={18} />
            放棄
          </button>
          <button ref={applyRef} type="button" className="btn btn-primary" onClick={ai.apply}>
            <CheckIcon size={18} />
            套用去背
          </button>
        </div>
      </div>
    </div>
  )
}

type TriggerProps = {
  ai: BackgroundRemoval
  cutoutActive: boolean
  disabled: boolean
  onRemoveCutout: () => void
  className?: string
}

/** 「AI 去背」, or 「移除去背」 once a cutout is applied. */
export function BackgroundRemovalButton({ ai, cutoutActive, disabled, onRemoveCutout, className = '' }: TriggerProps) {
  if (cutoutActive) {
    return (
      <button
        type="button"
        className={`ai-trigger ai-trigger--remove ${className}`}
        aria-label="移除去背，改回原圖"
        title="移除去背，改回原圖（可復原）"
        disabled={disabled}
        onPointerDown={(e) => e.stopPropagation()}
        onClick={onRemoveCutout}
      >
        <SparklesIcon size={18} />
        <span className="ai-trigger__text">移除去背</span>
      </button>
    )
  }
  return (
    <button
      type="button"
      className={`ai-trigger ${className}`}
      aria-label="AI 去背"
      title="AI 去背：移除商品照片的背景"
      disabled={disabled || ai.busy}
      onPointerDown={(e) => e.stopPropagation()}
      onClick={() => void ai.start()}
    >
      <SparklesIcon size={18} />
      <span className="ai-trigger__text">AI 去背</span>
    </button>
  )
}
