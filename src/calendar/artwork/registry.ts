/*
 * Every piece of artwork by ID. Themes name artwork by ID and layouts provide the areas, so art can
 * be redrawn, swapped or added here without touching either.
 */
import { FRAME_ART } from './frames.ts'
import { SLOT_ART } from './slots.ts'

export { FRAME_ART, SLOT_ART }
export type SlotArtId = keyof typeof SLOT_ART
export type FrameArtId = keyof typeof FRAME_ART

/** All artwork is original to this project; outside work would record its source and licence here. */
export const ARTWORK_LICENCE = 'MAGIC STUDIO original'

export const isSlotArt = (id: unknown): id is SlotArtId => typeof id === 'string' && Object.hasOwn(SLOT_ART, id)
export const isFrameArt = (id: unknown): id is FrameArtId => typeof id === 'string' && Object.hasOwn(FRAME_ART, id)
