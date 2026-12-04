/* One date cell of the poster. The date editor's preview draws with this too, so it can not differ. */
import { comfortableMark, lineOf, type Layout, type Rect } from './layouts/layout.ts'
import type { Measure } from './layouts/text.ts'
import { decorationFor, STATUS_LABEL, statusOf, type CalendarDoc, type Status } from './model'
import { cellParts } from './render/markLayout.ts'
import { MarkLayer } from './render/MarkLayer'
import { drawnMarks, type Pictures } from './render/pictures.ts'
import type { PosterTheme } from './themes/theme.ts'

type Metrics = Layout['cell']


/** The pattern closed days are filled with; goes in the SVG's <defs>. `id` is unique in the document. */
export function Stripes({ id, metrics, theme }: { id: string; metrics: Metrics; theme: PosterTheme }) {
  const stripe = metrics.day * 0.36
  return (
    <pattern id={`stripes-${id}`} width={stripe} height={stripe} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width={stripe} height={stripe} fill={theme.closed.fill} />
      <rect width={stripe * 0.3} height={stripe} fill={theme.closed.stripe} />
    </pattern>
  )
}

export function StatusBox({ id, rect, status, radius, line, theme }: { id: string; rect: Rect; status: Status; radius: number; line: number; theme: PosterTheme }) {
  const paint = status === 'full' ? theme.full : status === 'closed' ? theme.closed : theme.cell
  return (
    <rect
      x={rect.x}
      y={rect.y}
      width={rect.w}
      height={rect.h}
      rx={radius}
      fill={status === 'closed' ? `url(#stripes-${id})` : paint.fill}
      stroke={paint.stroke}
      strokeWidth={line}
      strokeDasharray={status === 'closed' ? `${line * 4} ${line * 3}` : undefined}
    />
  )
}

type Props = {
  id: string
  cell: Layout['cells'][number]
  metrics: Metrics
  doc: CalendarDoc
  theme: PosterTheme
  pictures: Pictures
  measure: Measure
  /** Show a placeholder where artwork can not be drawn (editing screens only). */
  keepEmpty?: boolean
}

export function PosterDay({ id, cell, metrics, doc, theme, pictures, measure, keepEmpty = false }: Props) {
  const { date } = cell
  const status = statusOf(doc, date)
  const middle = { textAnchor: 'middle', dominantBaseline: 'central' } as const
  const x = cell.x + cell.w / 2
  // Number and status are centred together, so open and marked days line up.
  const block = metrics.day * 1.15 + metrics.status * 1.25
  const top = cell.y + (cell.h - block) / 2
  // A day with marks moves its number to the corner and its status to the foot, and the marks get
  // the room between: they never cover either.
  const parts = cellParts(cell, metrics, status !== 'open')
  const marks = drawnMarks(parts.area, decorationFor(doc, date), pictures, measure, { keepEmpty, comfortable: comfortableMark(metrics) })
  const decorated = marks.length > 0
  return (
    <g data-day={date.day} data-status={status}>
      <StatusBox id={id} rect={cell} status={status} radius={metrics.radius} line={lineOf(metrics)} theme={theme} />
      <MarkLayer clipId={`marks-${id}-${date.day}`} area={parts.area} marks={marks} textColor={theme.text} />
      <text
        data-part="number"
        {...middle}
        x={decorated ? parts.number.x + parts.number.w / 2 : x}
        y={decorated ? parts.number.y + parts.number.h / 2 : top + metrics.day * 0.575}
        fontSize={metrics.day}
        fontWeight={600}
        fill={theme.text}
      >
        {date.day}
      </text>
      {status !== 'open' && (
        <text
          data-part="status"
          {...middle}
          x={x}
          y={decorated && parts.status ? parts.status.y + parts.status.h / 2 : top + metrics.day * 1.15 + metrics.status * 0.625}
          fontSize={metrics.status}
          fontWeight={600}
          fill={theme.text}
        >
          {STATUS_LABEL[status]}
        </text>
      )}
    </g>
  )
}
