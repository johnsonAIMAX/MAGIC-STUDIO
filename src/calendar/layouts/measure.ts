import type { Measure } from './text.ts'

/** Measures with the font the poster is drawn in, so line breaks match what is shown. */
export function canvasMeasure(font: string, weight = 500): Measure {
  const context = document.createElement('canvas').getContext('2d')!
  return (text, size) => {
    context.font = `${weight} ${size}px ${font}`
    return context.measureText(text).width
  }
}
