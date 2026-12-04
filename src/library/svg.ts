/* Built-in artwork as SVG attributes, shared by the screen and by duplication into a picture. */
import type { Shape } from '../calendar/artwork/shapes.ts'
import type { Art } from './types.ts'

export const shapeAttributes = (art: Art, s: Shape) => ({
  d: s.d,
  fill: s.fill ? art.palette[s.fill] : 'none',
  stroke: s.stroke ? art.palette[s.stroke] : undefined,
  strokeWidth: s.stroke ? (s.width ?? 1) : undefined,
  opacity: s.opacity,
})

/** A standalone SVG document whose longer side is `longest` pixels. */
export function artSvg(art: Art, longest: number): string {
  const scale = longest / Math.max(art.width, art.height)
  const paths = art.shapes.map((shape) => {
    const { strokeWidth, ...rest } = shapeAttributes(art, shape)
    const attributes = Object.entries({ ...rest, 'stroke-width': strokeWidth })
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => `${k}="${v}"`)
    return `<path ${attributes.join(' ')}/>`
  })
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${Math.round(art.width * scale)}" height="${Math.round(art.height * scale)}" ` +
    `viewBox="0 0 ${art.width} ${art.height}" stroke-linecap="round" stroke-linejoin="round">${paths.join('')}</svg>`
  )
}
