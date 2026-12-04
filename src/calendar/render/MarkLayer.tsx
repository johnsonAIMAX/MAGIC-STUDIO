/* A date's marks as SVG, with every colour as an attribute so that it survives export. */
import { shapeAttributes } from '../../library/svg.ts'
import type { Rect } from '../layouts/layout.ts'
import { tinted, type DrawnMark } from './pictures.ts'

type Props = {
  /** Unique within the document. */
  clipId: string
  area: Rect
  marks: DrawnMark[]
  textColor: string
  /** Screen only: backings for custom-coloured text, per app theme. Exports pass nothing. */
  plates?: (color: string) => { light: string | null; dark: string | null }
}

function Artwork({ drawn }: { drawn: DrawnMark }) {
  const { picture, art, mark } = drawn
  if (!picture || !art) return null
  const place = { x: art.x, y: art.y, width: art.w, height: art.h }
  if (picture.state === 'image') return <image {...place} href={picture.url} preserveAspectRatio="xMidYMid meet" />
  if (picture.state === 'art') {
    // Multicolour artwork keeps its colours whatever the mark says.
    const drawing = picture.tintable && mark.color.tint ? tinted(picture.art, mark.color.tint) : picture.art
    return (
      <svg {...place} viewBox={`0 0 ${drawing.width} ${drawing.height}`} preserveAspectRatio="xMidYMid meet">
        {drawing.shapes.map((shape, i) => (
          <path key={i} {...shapeAttributes(drawing, shape)} strokeLinecap="round" strokeLinejoin="round" />
        ))}
      </svg>
    )
  }
  // Only editing screens keep marks without a picture.
  return (
    <g data-missing={picture.state}>
      <rect {...place} rx={art.w * 0.15} fill="none" stroke="#8a6f79" strokeWidth={art.w * 0.05} strokeDasharray={`${art.w * 0.12} ${art.w * 0.08}`} />
      <text x={art.x + art.w / 2} y={art.y + art.h / 2} textAnchor="middle" dominantBaseline="central" fontSize={art.h * 0.55} fill="#8a6f79">
        {picture.state === 'loading' ? '…' : '?'}
      </text>
    </g>
  )
}

function Plates({ text, colors }: { text: NonNullable<DrawnMark['text']>; colors: { light: string | null; dark: string | null } }) {
  const pad = text.size * 0.15
  return (['light', 'dark'] as const).map(
    (theme) =>
      colors[theme] && (
        <rect
          key={theme}
          data-plate={theme}
          x={text.x - text.width / 2 - pad}
          y={text.y - text.lineHeight / 2}
          width={text.width + 2 * pad}
          height={text.lines.length * text.lineHeight}
          rx={pad * 2}
          fill={colors[theme]}
        />
      ),
  )
}

export function MarkLayer({ clipId, area, marks, textColor, plates }: Props) {
  if (marks.length === 0) return null
  return (
    <g data-part="marks" aria-hidden="true" pointerEvents="none">
      <clipPath id={clipId}>
        <rect x={area.x} y={area.y} width={area.w} height={area.h} />
      </clipPath>
      <g clipPath={`url(#${clipId})`}>
        {marks.map((drawn) => {
          const { mark, box, text } = drawn
          return (
            <g key={mark.id} data-mark={mark.id} opacity={mark.opacity} transform={mark.rotation ? `rotate(${mark.rotation} ${box.x + box.w / 2} ${box.y + box.h / 2})` : undefined}>
              <Artwork drawn={drawn} />
              {text && mark.color.text && plates && <Plates text={text} colors={plates(mark.color.text)} />}
              {text?.lines.map((line, i) => (
                <text key={i} x={text.x} y={text.y + i * text.lineHeight} textAnchor="middle" dominantBaseline="central" fontSize={text.size} fontWeight={600} fill={mark.color.text ?? textColor}>
                  {line}
                </text>
              ))}
            </g>
          )
        })}
      </g>
    </g>
  )
}
