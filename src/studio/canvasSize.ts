import { useState } from 'react'

/*
 * Canvas dimensions: the size of the finished picture, independent of the imported image.
 * The image is placed inside this canvas; neither is ever stretched to match the other.
 */

export type CanvasSize = { width: number; height: number }
export type PresetId = 'square' | 'portrait-3-4' | 'portrait-4-5' | 'landscape-16-9'
export type CanvasChoice = PresetId | 'custom'

export const CANVAS_PRESETS: { id: PresetId; ratio: string; name: string; size: CanvasSize }[] = [
  { id: 'square', ratio: '1:1', name: '方形', size: { width: 1080, height: 1080 } },
  { id: 'portrait-3-4', ratio: '3:4', name: '直式', size: { width: 1080, height: 1440 } },
  { id: 'portrait-4-5', ratio: '4:5', name: '直式', size: { width: 1080, height: 1350 } },
  { id: 'landscape-16-9', ratio: '16:9', name: '橫式', size: { width: 1920, height: 1080 } },
]

/** Upper bound keeps later export within what phones can safely hold in memory. */
export const MAX_CANVAS_PX = 10000

type Parsed = { ok: true; value: number } | { ok: false; error: string }

/** Validates one dimension typed by the user. Full-width digits (１０８０) from a Chinese IME are accepted. */
export function parseDimension(raw: string, label: '寬度' | '高度'): Parsed {
  const s = raw.replace(/[０-９]/g, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0)).trim()
  if (!s) return { ok: false, error: `請輸入${label}。` }
  if (/^-\s*\d/.test(s)) return { ok: false, error: `${label}必須大於 0。` }
  if (/^\d*[.,]\d+$/.test(s)) return { ok: false, error: `${label}必須是整數，不能有小數點。` }
  if (!/^\d+$/.test(s)) return { ok: false, error: `${label}只能輸入數字，例如 1080。` }
  const value = Number(s)
  if (value === 0) return { ok: false, error: `${label}必須大於 0。` }
  if (value > MAX_CANVAS_PX) return { ok: false, error: `${label}不能超過 ${MAX_CANVAS_PX} px。` }
  return { ok: true, value }
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)

/** "4:5" when it reduces to small numbers, otherwise "≈ 1.33:1". */
export function ratioLabel({ width, height }: CanvasSize) {
  const g = gcd(width, height)
  const a = width / g
  const b = height / g
  return Math.max(a, b) <= 50 ? `${a}:${b}` : `≈ ${(width / height).toFixed(2)}:1`
}

type Draft = { width: string; height: string }

/**
 * Selected canvas size. Switching between presets and custom never loses anything:
 * the custom fields keep what was typed, and the canvas keeps the last valid custom size.
 */
export function useCanvasSize() {
  const [choice, setChoice] = useState<CanvasChoice>('square')
  const [draft, setDraft] = useState<Draft | null>(null)
  const [custom, setCustom] = useState<CanvasSize | null>(null)

  const preset = CANVAS_PRESETS.find((p) => p.id === choice)
  const size: CanvasSize = choice === 'custom' && custom ? custom : (preset ?? CANVAS_PRESETS[0]).size

  const widthResult = draft ? parseDimension(draft.width, '寬度') : null
  const heightResult = draft ? parseDimension(draft.height, '高度') : null

  const selectPreset = (id: PresetId) => setChoice(id)

  const selectCustom = () => {
    // First time only: start from the size currently on screen, so nothing jumps.
    if (!draft) {
      setDraft({ width: String(size.width), height: String(size.height) })
      setCustom(size)
    }
    setChoice('custom')
  }

  const updateDraft = (field: keyof Draft, value: string) => {
    const next = { ...(draft ?? { width: '', height: '' }), [field]: value }
    setDraft(next)
    const w = parseDimension(next.width, '寬度')
    const h = parseDimension(next.height, '高度')
    // Only a fully valid pair changes the canvas; otherwise it keeps the last valid size.
    if (w.ok && h.ok) setCustom({ width: w.value, height: h.value })
  }

  return {
    choice,
    size,
    draft,
    errors: {
      width: widthResult && !widthResult.ok ? widthResult.error : null,
      height: heightResult && !heightResult.ok ? heightResult.error : null,
    },
    selectPreset,
    selectCustom,
    updateDraft,
  }
}

export type CanvasSizeState = ReturnType<typeof useCanvasSize>
