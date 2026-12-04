/*
 * Artwork is plain data: SVG paths painted with colour roles that each theme fills in. Paths use
 * only absolute M, L, Q, C and Z commands, so their control points bound them and tests can prove
 * that artwork stays inside its area.
 */

export type Role = 'primary' | 'secondary' | 'accent' | 'soft' | 'ink'

export type Shape = {
  d: string
  fill?: Role
  stroke?: Role
  /** Stroke width, in the artwork's own units. */
  width?: number
  opacity?: number
}

type Style = Omit<Shape, 'd'>
export type Point = [number, number]

const n = (v: number) => Math.round(v * 100) / 100
const at = ([x, y]: Point) => `${n(x)} ${n(y)}`

export const path = (d: string, style: Style): Shape => ({ d, ...style })

export const polygon = (points: Point[], style: Style): Shape => ({ d: `M${points.map(at).join('L')}Z`, ...style })

export const line = (points: Point[], style: Style): Shape => ({ d: `M${points.map(at).join('L')}`, ...style })

/** A curve from `a` to `b` pulled toward `control`. */
export const curve = (a: Point, control: Point, b: Point, style: Style): Shape => ({ d: `M${at(a)}Q${at(control)} ${at(b)}`, ...style })

/** An ellipse as four cubic curves, optionally turned by `angle` degrees. */
export function ellipse(cx: number, cy: number, rx: number, ry: number, style: Style, angle = 0): Shape {
  const k = 0.5523
  const cos = Math.cos((angle * Math.PI) / 180)
  const sin = Math.sin((angle * Math.PI) / 180)
  const p = (x: number, y: number) => at([cx + x * cos - y * sin, cy + x * sin + y * cos])
  return {
    d:
      `M${p(rx, 0)}C${p(rx, ry * k)} ${p(rx * k, ry)} ${p(0, ry)}C${p(-rx * k, ry)} ${p(-rx, ry * k)} ${p(-rx, 0)}` +
      `C${p(-rx, -ry * k)} ${p(-rx * k, -ry)} ${p(0, -ry)}C${p(rx * k, -ry)} ${p(rx, -ry * k)} ${p(rx, 0)}Z`,
    ...style,
  }
}

export const circle = (cx: number, cy: number, r: number, style: Style) => ellipse(cx, cy, r, r, style)

/** A pointed leaf from its stalk end to its tip. */
export function leaf(from: Point, to: Point, breadth: number, style: Style): Shape {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const length = Math.hypot(dx, dy) || 1
  const side: Point = [(-dy / length) * breadth, (dx / length) * breadth]
  const mid: Point = [from[0] + dx / 2, from[1] + dy / 2]
  return {
    d: `M${at(from)}Q${at([mid[0] + side[0], mid[1] + side[1]])} ${at(to)}Q${at([mid[0] - side[0], mid[1] - side[1]])} ${at(from)}Z`,
    ...style,
  }
}

/** The box around a path's points and control points; the drawn path never leaves it. */
export function bounds(shape: Shape) {
  const v = (shape.d.match(/-?\d+(\.\d+)?/g) ?? []).map(Number)
  const xs = v.filter((_, i) => i % 2 === 0)
  const ys = v.filter((_, i) => i % 2 === 1)
  const pad = shape.stroke ? (shape.width ?? 1) / 2 : 0
  return { x: Math.min(...xs) - pad, y: Math.min(...ys) - pad, x2: Math.max(...xs) + pad, y2: Math.max(...ys) + pad }
}
