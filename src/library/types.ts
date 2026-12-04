/*
 * What an asset in the library is. Calendar data refers to assets by id only (see
 * ../calendar/dateMarks/assets.ts); everything else about them lives here.
 */
import type { AssetCatalog, AssetId, MarkAsset } from '../calendar/dateMarks/assets.ts'
import type { Shape, Role } from '../calendar/artwork/shapes.ts'

export const CATEGORIES = [
  { id: 'botanical', name: '花卉植物' },
  { id: 'cute', name: '可愛插畫' },
  { id: 'business', name: '商務預約' },
  { id: 'delivery', name: '配送取貨' },
  { id: 'seasonal', name: '季節節慶' },
  { id: 'ornament', name: '裝飾元素' },
] as const

export type CategoryId = (typeof CATEGORIES)[number]['id']
export const CATEGORY_NAME = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.name])) as Record<CategoryId, string>

/** What an asset may be used for. */
export const USAGES = [
  { id: 'date-mark', name: '日期標記' },
  { id: 'layout', name: '版面裝飾' },
] as const

export type Usage = (typeof USAGES)[number]['id']
export const USAGE_NAME = Object.fromEntries(USAGES.map((u) => [u.id, u.name])) as Record<Usage, string>

export const NAME_LIMIT = 40

type Common = MarkAsset & {
  /** At least one; tags only, the asset itself exists once. */
  categories: CategoryId[]
  /** At least one. */
  usage: Usage[]
}

/** Vector artwork shipped with the app, drawn on a width × height box. */
export type Art = { width: number; height: number; shapes: Shape[]; palette: Record<Role, string> }

export type BuiltinAsset = Common & {
  source: 'builtin'
  art: Art
  /** Drawn in a single colour, so a mark may give it another. */
  tintable?: boolean
}

export type ImageType = 'image/png' | 'image/webp'

/** A user's asset as stored. The full picture is stored separately under the same id. */
export type UserAsset = Common & {
  source: 'user'
  type: ImageType
  /** Pixels. */
  width: number
  height: number
  bytes: number
  /** A small copy of the picture for the grid. */
  thumbnail: Blob
  /** The built-in asset this was duplicated from. */
  copiedFrom?: AssetId
  /** Epoch milliseconds. */
  createdAt: number
  updatedAt: number
}

export type Asset = BuiltinAsset | UserAsset

/** What the user has done with an asset, built-in or their own. */
export type AssetPrefs = {
  id: AssetId
  favorite: boolean
  /** When it was last applied to something (never merely previewed); null = never. */
  usedAt: number | null
}

export const catalogOf = (assets: readonly Asset[]): AssetCatalog => {
  const byId = new Map(assets.map((a) => [a.id, a]))
  return {
    find: (id) => {
      const asset = byId.get(id)
      return asset && { id: asset.id, name: asset.name, aspect: asset.aspect }
    },
  }
}
