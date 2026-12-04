import { useId } from 'react'
import { FRAME_ART, SLOT_ART } from './artwork/registry.ts'
import type { Shape } from './artwork/shapes.ts'
import { lineOf, type Layout } from './layouts/layout.ts'
import type { Measure } from './layouts/text.ts'
import { STATUS_LABEL, type CalendarDoc } from './model'
import { PosterDay, StatusBox, Stripes } from './PosterDay'
import type { Pictures } from './render/pictures.ts'
import { artworkOf, themeOf, type Design } from './themes/theme.ts'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

type Props = {
  layout: Layout
  doc: CalendarDoc
  /** The month's theme and artwork. */
  design: Design
  /** Accessible name of the picture. */
  label: string
  /** What date marks draw, and how their labels are measured. */
  pictures: Pictures
  measure: Measure
}

/**
 * The poster as one self-contained SVG: every colour and font is an attribute, with no CSS, so the
 * same markup can later be turned into an image file.
 */
export function CalendarPoster({ layout, doc, design, label, pictures, measure }: Props) {
  const theme = themeOf(design.theme)
  const artwork = artworkOf(design)
  const id = useId().replace(/[^a-zA-Z0-9]/g, '')
  const { width, height, heading, weekdays, cells, cell, legend, announcement } = layout
  const middle = { textAnchor: 'middle', dominantBaseline: 'central' } as const
  const line = lineOf(cell)
  const headingAnchor = heading.align === 'center' ? 'middle' : 'start'

  const paths = (shapes: Shape[]) =>
    shapes.map((s, i) => (
      <path
        key={i}
        d={s.d}
        fill={s.fill ? theme.art[s.fill] : 'none'}
        stroke={s.stroke ? theme.art[s.stroke] : undefined}
        strokeWidth={s.stroke ? s.width : undefined}
        strokeLinecap="round"
        strokeLinejoin="round"
        opacity={s.opacity}
      />
    ))

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} fontFamily={theme.font}>
      <defs>
        <Stripes id={id} metrics={cell} theme={theme} />
      </defs>
      <rect width={width} height={height} fill={theme.background} />

      <g data-part="frame" aria-hidden="true">
        {paths(FRAME_ART[artwork.frame].draw(layout))}
      </g>
      {layout.decorations.map((d) => (
        // A square illustration, centred in its area.
        <svg key={d.slot} data-part="decoration" aria-hidden="true" x={d.x} y={d.y} width={d.w} height={d.h} viewBox="0 0 100 100">
          {paths(SLOT_ART[artwork[d.slot]].shapes)}
        </svg>
      ))}

      <g textAnchor={headingAnchor} dominantBaseline="central">
        <text data-part="year" x={heading.x} y={heading.year.y} fontSize={heading.year.size} fontWeight={500} fill={theme.secondary} letterSpacing="0.06em">
          {heading.year.text}
        </text>
        <text data-part="month" x={heading.x} y={heading.month.y} fontSize={heading.month.size} fontWeight={700} fill={theme.text}>
          {heading.month.text}
        </text>
      </g>

      {weekdays.columns.map((c, i) => (
        <text key={WEEKDAYS[i]} {...middle} x={c.x + c.w / 2} y={c.y + c.h / 2} fontSize={weekdays.size} fontWeight={i > 4 ? 700 : 500} fill={i > 4 ? theme.text : theme.secondary}>
          {WEEKDAYS[i]}
        </text>
      ))}

      {cells.map(
        (c) =>
          // Days of the neighbouring months are left blank.
          c.date.inMonth && <PosterDay key={c.date.day} id={id} cell={c} metrics={cell} doc={doc} theme={theme} pictures={pictures} measure={measure} />,
      )}

      {legend.items.map((item) => (
        <g key={item.status}>
          <StatusBox id={id} rect={item.swatch} status={item.status} radius={item.swatch.w * 0.25} line={line} theme={theme} />
          <text data-part="legend" x={item.labelX} y={legend.rect.y + legend.rect.h / 2} dominantBaseline="central" fontSize={legend.size} fontWeight={500} fill={theme.text}>
            {STATUS_LABEL[item.status]}
          </text>
        </g>
      ))}

      {announcement && (
        <g data-part="announcement">
          <rect x={announcement.rect.x} y={announcement.rect.y} width={announcement.rect.w} height={announcement.rect.h} rx={cell.radius * 1.4} fill={theme.panel.fill} stroke={theme.panel.stroke} strokeWidth={line} />
          {announcement.lines.map((text, i) => {
            const { textRect, align, lineHeight, lines, size } = announcement
            // Centred layouts centre the block vertically too; side columns read from the top.
            const top = align === 'center' ? textRect.y + (textRect.h - lines.length * lineHeight) / 2 : textRect.y
            return (
              <text
                key={i}
                x={align === 'center' ? textRect.x + textRect.w / 2 : textRect.x}
                y={top + (i + 0.5) * lineHeight}
                textAnchor={align === 'center' ? 'middle' : 'start'}
                dominantBaseline="central"
                fontSize={size}
                fontWeight={500}
                fill={theme.text}
              >
                {text}
              </text>
            )
          })}
        </g>
      )}
    </svg>
  )
}
