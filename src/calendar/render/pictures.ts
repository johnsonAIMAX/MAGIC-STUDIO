/*
 * What there is to draw for a mark's asset, and how a date's marks become drawing instructions.
 * Pure; loading the user's pictures is in useMarkPictures.ts.
 */
import type { DateDecoration } from '../dateMarks/decor.ts'
import type { AssetId } from '../dateMarks/assets.ts'
import type { Rect } from '../layouts/layout.ts'
import type { Measure } from '../layouts/text.ts'
import type { Art } from '../../library/types.ts'
import { placeMarks, type PlacedBox } from './markLayout.ts'

export type MarkPicture =
  /** Built-in vector artwork. Only artwork drawn in one colour may be tinted. */
  | { state: 'art'; art: Art; tintable: boolean }
  /** A user's picture, held as a data: address so that exports can contain it. */
  | { state: 'image'; url: string; aspect: number }
  | { state: 'loading' }
  | { state: 'missing' }

export type Pictures = (id: AssetId) => MarkPicture

export const aspectOf = (picture: MarkPicture) => (picture.state === 'art' ? picture.art.width / picture.art.height : picture.state === 'image' ? picture.aspect : null)

export type DrawnMark = PlacedBox & { picture: MarkPicture | null }

/**
 * A date's marks ready to draw. A mark whose picture is missing keeps its text; with no text either
 * it is left out, unless `keepEmpty` (editing screens show a placeholder there).
 */
export function drawnMarks(area: Rect, decoration: DateDecoration, pictures: Pictures, measure: Measure, { keepEmpty = false, comfortable = 0 } = {}): DrawnMark[] {
  const items = decoration.marks.flatMap(({ mark }) => {
    const picture = mark.asset ? pictures(mark.asset) : null
    let aspect = picture && aspectOf(picture)
    if (picture && aspect === null) {
      if (keepEmpty) aspect = 1
      else if (!mark.label) return []
    }
    return [{ mark, aspect, picture }]
  })
  const placed = placeMarks(area, items, decoration.arrangement, decoration.primary?.mark.id ?? null, measure, comfortable)
  return placed.map((p) => ({ ...p, picture: items.find((i) => i.mark === p.mark)!.picture }))
}

/** The built-in colour palette with every colour replaced by the tint. */
export const tinted = (art: Art, tint: string): Art => ({ ...art, palette: { primary: tint, secondary: tint, accent: tint, soft: tint, ink: tint } })
