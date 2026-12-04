/*
 * Decoration for the margins, in poster pixels. A frame only ever paints outside the safe area, so
 * it can not cover the month, the dates or the announcement.
 */
import { circle, leaf, line, path, polygon, type Point, type Role, type Shape } from './shapes.ts'

export type FrameArea = { width: number; height: number; safe: { x: number; y: number; w: number; h: number } }
type Frame = (area: FrameArea) => Shape[]

/** The narrowest margin: sizes follow it. */
const unitOf = ({ safe }: FrameArea) => Math.min(safe.x, safe.y)

const cornerLeaves: Frame = (area) => {
  const u = unitOf(area)
  const corners: [number, number, number, number][] = [
    [0, 0, 1, 1],
    [area.width, 0, -1, 1],
    [0, area.height, 1, -1],
    [area.width, area.height, -1, -1],
  ]
  return corners.flatMap(([x, y, sx, sy]) => {
    const p = (a: number, b: number): Point => [x + sx * a * u, y + sy * b * u]
    return [
      leaf(p(0.08, 0.08), p(0.9, 0.3), u * 0.18, { fill: 'accent', opacity: 0.8 }),
      leaf(p(0.08, 0.08), p(0.3, 0.9), u * 0.18, { fill: 'accent', opacity: 0.8 }),
      circle(...p(0.52, 0.56), u * 0.1, { fill: 'primary' }),
    ]
  })
}

const confetti: Frame = (area) => {
  const u = unitOf(area)
  const colours: Role[] = ['primary', 'accent', 'secondary']
  const count = Math.floor(area.safe.w / (u * 1.5))
  const rows = [area.safe.y - u * 0.5, area.safe.y + area.safe.h + u * 0.5]
  return rows.flatMap((y, row) =>
    Array.from({ length: count }, (_, i) =>
      circle(area.safe.x + ((i + 0.5) * area.safe.w) / count, y + (i % 2 ? -1 : 1) * u * 0.1, u * (i % 3 ? 0.1 : 0.15), {
        fill: colours[(i + row) % colours.length],
        opacity: 0.75,
      }),
    ),
  )
}

const hills: Frame = ({ width, height, safe }) => {
  // As tall as the bottom margin allows, without towering over a story's wide margin.
  const rise = Math.min((height - safe.y - safe.h) * 0.9, width * 0.12)
  const y = (f: number) => height - rise * f
  const r = (v: number) => Math.round(v * 100) / 100
  const wave = (a: number, b: number, c: number) =>
    `M0 ${height}L0 ${r(y(a))}Q${r(width * 0.2)} ${r(y(1))} ${r(width * 0.42)} ${r(y(b))}Q${r(width * 0.68)} ${r(y(0.05))} ${r(width * 0.84)} ${r(y(c))}Q${r(width * 0.93)} ${r(y(0.9))} ${width} ${r(y(a))}L${width} ${height}Z`
  return [path(wave(0.55, 0.4, 0.55), { fill: 'primary', opacity: 0.6 }), path(wave(0.25, 0.2, 0.3), { fill: 'secondary', opacity: 0.7 })]
}

const rules: Frame = (area) => {
  const u = unitOf(area)
  const i = u * 0.45
  const r = area.width - i
  const b = area.height - i
  const style = { stroke: 'primary' as const, width: Math.max(1.5, u * 0.035) }
  const edges: [Point, Point][] = [
    [[i + u * 0.3, i], [r - u * 0.3, i]],
    [[i + u * 0.3, b], [r - u * 0.3, b]],
    [[i, i + u * 0.3], [i, b - u * 0.3]],
    [[r, i + u * 0.3], [r, b - u * 0.3]],
  ]
  const corners: Point[] = [[i, i], [r, i], [i, b], [r, b]]
  const d = u * 0.12
  return [
    ...edges.map((e) => line(e, style)),
    ...corners.map(([x, y]) => polygon([[x, y - d], [x + d, y], [x, y + d], [x - d, y]], { fill: 'primary' })),
  ]
}

export const FRAME_ART = {
  'corner-leaves': { name: '角落葉片', draw: cornerLeaves },
  confetti: { name: '彩色圓點', draw: confetti },
  hills: { name: '遠山', draw: hills },
  rules: { name: '細框線', draw: rules },
} satisfies Record<string, { name: string; draw: Frame }>
