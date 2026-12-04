/* Which assets a view of the library shows. */
import type { AssetId } from '../calendar/dateMarks/assets.ts'
import type { Asset, AssetPrefs, CategoryId, Usage } from './types.ts'

export type View = 'all' | 'favorites' | 'recent' | CategoryId

export const RECENT_LIMIT = 24

/** Matches names whatever their letter case or character width. */
const fold = (text: string) => text.normalize('NFKC').toLowerCase().trim()

export type Query = {
  view: View
  search?: string
  /** Only assets that may be used this way (for a future picker). */
  purpose?: Usage
}

/** `assets` in library order; "recent" re-orders by last use, newest first. */
export function queryAssets(assets: readonly Asset[], prefs: ReadonlyMap<AssetId, AssetPrefs>, { view, search = '', purpose }: Query): Asset[] {
  const needle = fold(search)
  let found: Asset[]
  if (view === 'all') found = [...assets]
  else if (view === 'favorites') found = assets.filter((a) => prefs.get(a.id)?.favorite)
  else if (view === 'recent') {
    const usedAt = (a: Asset) => prefs.get(a.id)?.usedAt ?? 0
    found = assets.filter((a) => usedAt(a) > 0).sort((a, b) => usedAt(b) - usedAt(a)).slice(0, RECENT_LIMIT)
  } else found = assets.filter((a) => a.categories.includes(view))
  return found.filter((a) => (!purpose || a.usage.includes(purpose)) && (!needle || fold(a.name).includes(needle)))
}
