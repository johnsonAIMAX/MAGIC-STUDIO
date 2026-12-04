/* Date marks inside one day button of the month grid. Decoration only: it takes no taps. */
import { useId } from 'react'
import type { DateDecoration } from '../dateMarks/decor.ts'
import type { Measure } from '../layouts/text.ts'
import type { Status } from '../model.ts'
import { gridPlate } from './contrast.ts'
import { cellParts } from './markLayout.ts'
import { MarkLayer } from './MarkLayer'
import { drawnMarks, type Pictures } from './pictures.ts'

/** The number and note sizes CalendarPage.css gives a day that has marks. */
const GRID_TEXT = { day: 13, status: 12 }
/** In pixels: arranged marks smaller than this may wrap to stay visible. */
const GRID_COMFORTABLE = 16

type Props = {
  /** The button's inner size in pixels. */
  size: { w: number; h: number }
  decoration: DateDecoration
  hasNote: boolean
  status: Status
  pictures: Pictures
  measure: Measure
}

export function GridMarks({ size, decoration, hasNote, status, pictures, measure }: Props) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { area } = cellParts({ x: 0, y: 0, ...size }, GRID_TEXT, hasNote)
  return (
    <svg className="cal-day__marks" width={size.w} height={size.h} viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true" focusable="false">
      <MarkLayer
        clipId={`grid-${id}`}
        area={area}
        marks={drawnMarks(area, decoration, pictures, measure, { keepEmpty: true, comfortable: GRID_COMFORTABLE })}
        textColor="currentColor"
        plates={(color) => ({ light: gridPlate(color, 'light', status), dark: gridPlate(color, 'dark', status) })}
      />
    </svg>
  )
}
