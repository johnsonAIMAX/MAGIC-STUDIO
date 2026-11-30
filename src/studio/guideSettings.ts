/* Composition guide settings. The overlay and toggle components live in Guides.tsx. */

export type GuideState = { thirds: boolean; horizontal: boolean; vertical: boolean; crosshair: boolean }
export type GuideKey = keyof GuideState

export const NO_GUIDES: GuideState = { thirds: false, horizontal: false, vertical: false, crosshair: false }

export const GUIDE_OPTIONS: { key: GuideKey; label: string }[] = [
  { key: 'thirds', label: '三分線' },
  { key: 'horizontal', label: '水平中線' },
  { key: 'vertical', label: '垂直中線' },
  { key: 'crosshair', label: '中心十字' },
]
