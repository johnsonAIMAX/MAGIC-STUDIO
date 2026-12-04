/*
 * Line breaking and fitting for poster text (SVG has no automatic wrapping).
 *
 * Chinese may break between any two characters, except that closing punctuation never starts a line
 * and opening brackets never end one. Latin words stay whole unless a word is wider than the line.
 */

/** Width of `text` set at `size` pixels. The browser measures with the real font; tests estimate. */
export type Measure = (text: string, size: number) => number

const graphemes = new Intl.Segmenter('zh-Hant', { granularity: 'grapheme' })
const split = (text: string) => [...graphemes.segment(text)].map((s) => s.segment)

const WIDE = /[⺀-鿿가-힯豈-﫿︰-﹏＀-￯\u{1f000}-\u{3ffff}]/u
const NO_LINE_START = /^[，。、．！？：；）」』】〉》〕｝…‥・％,.!?:;)\]}%]$/
const NO_LINE_END = /^[（「『【〈《〔｛([{]$/

/** The smallest pieces a line may be broken between. */
function units(paragraph: string): string[] {
  const tokens: string[] = []
  let word = ''
  const flush = () => {
    if (word) tokens.push(word)
    word = ''
  }
  for (const g of split(paragraph)) {
    if (/^\s+$/.test(g)) {
      flush()
      tokens.push(' ')
    } else if (WIDE.test(g) || NO_LINE_START.test(g) || NO_LINE_END.test(g)) {
      // Latin punctuation stays on its word.
      if (word && /^[,.!?:;)\]}%]$/.test(g)) word += g
      else {
        flush()
        tokens.push(g)
      }
    } else word += g
  }
  flush()

  const joined: string[] = []
  let opening = ''
  for (const token of tokens) {
    if (NO_LINE_END.test(token)) opening += token
    else if (NO_LINE_START.test(token) && joined.length && joined[joined.length - 1] !== ' ' && !opening) joined[joined.length - 1] += token
    else {
      joined.push(opening + token)
      opening = ''
    }
  }
  if (opening) joined.push(opening)
  return joined
}

export function wrapText(text: string, maxWidth: number, size: number, measure: Measure): string[] {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    const push = () => {
      lines.push(line.trimEnd())
      line = ''
    }
    for (const unit of units(paragraph)) {
      if (unit === ' ') {
        if (line) line += ' '
        continue
      }
      if (measure(line + unit, size) <= maxWidth) {
        line += unit
        continue
      }
      if (line) push()
      if (measure(unit, size) <= maxWidth) {
        line = unit
        continue
      }
      // Wider than a whole line (a long address or word): break it between characters.
      for (const g of split(unit)) {
        if (line && measure(line + g, size) > maxWidth) push()
        line += g
      }
    }
    push()
  }
  return lines
}

export const LINE_HEIGHT = 1.5
/** Below this nothing is readable at any format, so shrinking stops. */
const FLOOR = 4

export type FittedText = {
  size: number
  lineHeight: number
  lines: string[]
  /** Had to go below the readable minimum to keep all of the text. */
  small: boolean
  /** Even the smallest size can not hold it (hundreds of line breaks, say): the end is not shown. */
  cut: boolean
}

type Fit = { width: number; height: number; max: number; min: number; step: number; measure: Measure }

/** The largest size from `max` down at which all of the text fits the box. */
export function fitText(text: string, { width, height, max, min, step, measure }: Fit): FittedText {
  const at = (size: number) => {
    const lineHeight = size * LINE_HEIGHT
    const lines = wrapText(text, width, size, measure)
    return { size, lineHeight, lines, fits: lines.length * lineHeight <= height }
  }
  for (let size = max; size >= min; size -= step) {
    const { fits, ...result } = at(size)
    if (fits) return { ...result, small: false, cut: false }
  }
  for (let size = min - 1; size >= FLOOR; size -= 1) {
    const { fits, ...result } = at(size)
    if (fits) return { ...result, small: true, cut: false }
  }
  const { fits: _fits, ...result } = at(FLOOR)
  const room = Math.max(1, Math.floor(height / result.lineHeight))
  return { ...result, lines: result.lines.slice(0, room), small: true, cut: true }
}
