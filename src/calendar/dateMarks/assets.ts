/*
 * References to mark artwork. Calendar data only ever holds an asset's id, never the picture, so
 * snapshots stay small and assets can be managed on their own. A future asset library supplies both
 * built-in and uploaded pictures through the same two types below.
 */

/** "builtin:<name>" for artwork shipped with the app, "user:<name>" for the user's own. */
export type AssetId = `builtin:${string}` | `user:${string}`

export type MarkAsset = {
  id: AssetId
  name: string
  /** Width ÷ height of the artwork. */
  aspect: number
}

/** Anything that can look assets up. An id it does not know stays in the calendar untouched. */
export type AssetCatalog = { find: (id: AssetId) => MarkAsset | undefined }

const ID = /^(builtin|user):[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/

export const isAssetId = (value: unknown): value is AssetId => typeof value === 'string' && ID.test(value)
