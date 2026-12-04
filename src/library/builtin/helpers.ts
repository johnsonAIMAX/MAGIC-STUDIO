/*
 * Drawing helpers for the built-in collection, on top of the calendar's shape primitives (absolute
 * M, L, Q, C and Z only, painted with colour roles that each collection's palette fills in).
 */
import type { Role, Shape } from '../../calendar/artwork/shapes.ts'
import { leaf, type Point } from '../../calendar/artwork/shapes.ts'
import type { BuiltinAsset, CategoryId, Usage } from '../types.ts'

export type Style = Omit<Shape, 'd'>
export type Palette = Record<Role, string>

const n = (v: number) => Math.round(v * 100) / 100
const at = ([x, y]: Point) => `${n(x)} ${n(y)}`

/** A soft irregular blob, like a wash of watercolour. The same seed always gives the same outline. */
export function wash(cx: number, cy: number, rx: number, ry: number, seed: number, style: Style): Shape {
  const count = 9
  const points: Point[] = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * Math.PI * 2 + seed
    const wobble = 1 + 0.12 * Math.sin(seed * 7 + i * 2.7) + 0.06 * Math.cos(seed * 3 + i * 4.1)
    return [cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]
  })
  const p = (i: number) => points[(i + count) % count]
  let d = `M${at(points[0])}`
  for (let i = 0; i < count; i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)]
    d += `C${at([b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6])} ${at([c[0] - (e[0] - b[0]) / 6, c[1] - (e[1] - b[1]) / 6])} ${at(c)}`
  }
  return { d: `${d}Z`, ...style }
}

export const polar = (cx: number, cy: number, r: number, degrees: number): Point => [
  cx + r * Math.cos((degrees * Math.PI) / 180),
  cy + r * Math.sin((degrees * Math.PI) / 180),
]

/** Petals spread evenly around a centre. */
export const petals = (cx: number, cy: number, count: number, length: number, breadth: number, style: Style, turn = -90): Shape[] =>
  Array.from({ length: count }, (_, i) => leaf([cx, cy], polar(cx, cy, length, turn + (i * 360) / count), breadth, style))

export function star(cx: number, cy: number, outer: number, inner: number, count: number, style: Style): Shape {
  const points = Array.from({ length: count * 2 }, (_, i) => at(polar(cx, cy, i % 2 ? inner : outer, -90 + (i * 180) / count)))
  return { d: `M${points.join('L')}Z`, ...style }
}

export function box(x: number, y: number, w: number, h: number, r: number, style: Style): Shape {
  return {
    d:
      `M${at([x + r, y])}L${at([x + w - r, y])}Q${at([x + w, y])} ${at([x + w, y + r])}L${at([x + w, y + h - r])}` +
      `Q${at([x + w, y + h])} ${at([x + w - r, y + h])}L${at([x + r, y + h])}Q${at([x, y + h])} ${at([x, y + h - r])}` +
      `L${at([x, y + r])}Q${at([x, y])} ${at([x + r, y])}Z`,
    ...style,
  }
}

export function heart(cx: number, cy: number, s: number, style: Style): Shape {
  const p = (x: number, y: number) => at([cx + x * s, cy + y * s])
  return {
    d: `M${p(0, 0.9)}C${p(-1.4, -0.1)} ${p(-0.9, -1.2)} ${p(0, -0.45)}C${p(0.9, -1.2)} ${p(1.4, -0.1)} ${p(0, 0.9)}Z`,
    ...style,
  }
}

export type Item = {
  /** Part of the asset's permanent id: never change or reuse one. */
  slug: string
  name: string
  shapes: Shape[]
  /** The drawing box; 100 × 100 unless given. */
  size?: [number, number]
  /** Further categories this asset also belongs to. */
  also?: CategoryId[]
  usage?: Usage[]
  palette?: Partial<Palette>
}

/** `tintable`: only for artwork drawn entirely in one colour. */
export function collection(category: CategoryId, palette: Palette, usage: Usage[], items: Item[], { tintable = false } = {}): BuiltinAsset[] {
  return items.map((item) => {
    const [width, height] = item.size ?? [100, 100]
    return {
      id: `builtin:${category}-${item.slug}`,
      source: 'builtin',
      name: item.name,
      categories: [category, ...(item.also ?? [])],
      usage: item.usage ?? usage,
      ...(tintable && { tintable }),
      aspect: width / height,
      art: { width, height, shapes: item.shapes, palette: { ...palette, ...item.palette } },
    }
  })
}
