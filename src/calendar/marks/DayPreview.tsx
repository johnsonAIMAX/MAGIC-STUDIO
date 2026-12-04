/* One date exactly as the poster in the chosen format draws it, enlarged. */
import { useId } from 'react'
import type { CalendarDate } from '../dates.ts'
import type { FormatId, Orientation } from '../layouts/formats.ts'
import { computeLayout, lineOf } from '../layouts/layout.ts'
import { canvasMeasure } from '../layouts/measure.ts'
import { monthOf, STATUS_LABEL, statusOf, type CalendarDoc } from '../model'
import { PosterDay, Stripes } from '../PosterDay'
import { dayLegibility } from '../render/legibility.ts'
import type { Pictures } from '../render/pictures.ts'
import { themeOf } from '../themes/theme.ts'

type Props = { date: CalendarDate; doc: CalendarDoc; format: FormatId; orientation: Orientation; pictures: Pictures }

export function DayPreview({ date, doc, format, orientation, pictures }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { announcement, design } = monthOf(doc, date)
  const theme = themeOf(design.theme)
  const measure = canvasMeasure(theme.font)
  const layout = computeLayout({ format, orientation, month: { year: date.year, month: date.month }, announcement, measure })
  const cell = layout.cells.find((c) => c.date.inMonth && c.date.day === date.day)!
  const edge = lineOf(layout.cell)
  const { covered, clipped, small } = dayLegibility(layout, date.day, doc, pictures, measure, true)
  return (
    <>
      <svg
        className="dm-preview"
      viewBox={`${cell.x - edge} ${cell.y - edge} ${cell.w + 2 * edge} ${cell.h + 2 * edge}`}
      style={{ aspectRatio: `${cell.w} / ${cell.h}` }}
      role="img"
      aria-label={`${date.month} 月 ${date.day} 日在匯出版面上的樣子，${STATUS_LABEL[statusOf(doc, date)]}`}
      fontFamily={theme.font}
    >
      <defs>
        <Stripes id={id} metrics={layout.cell} theme={theme} />
      </defs>
      <PosterDay id={id} cell={cell} metrics={layout.cell} doc={doc} theme={theme} pictures={pictures} measure={measure} keepEmpty />
    </svg>
      {covered && <p className="dm-warn">這天有文字被其他標記蓋住。系統不會自動更改排列；可在標記的「位置」把它們分開、調整上下層，或把排列改為「並排」。</p>}
      {clipped && <p className="dm-warn">這天有文字超出可放置的範圍，超出的部分不會出現。可縮小、減少旋轉或移向中間。</p>}
      {small && <p className="dm-warn">這個版面上有圖案或文字會很小。可減少這天的標記、放大它們、將文字縮短或換行，或改用其他排列。</p>}
    </>
  )
}
