/*
 * The library's operations on stored data. Built-in assets can not be changed or deleted, and an
 * asset the calendar still refers to can not be deleted; both are enforced here, not only on screen.
 */
import { isAssetId, type AssetId } from '../calendar/dateMarks/assets.ts'
import { STORES, type Database } from './db.ts'
import { LibraryError } from './errors.ts'
import type { AssetReference } from './references.ts'
import { USAGE_NAME, type AssetPrefs, type BuiltinAsset, type CategoryId, type ImageType, type Usage, type UserAsset } from './types.ts'
import { checkCategories, checkName, checkUsage } from './validate.ts'

export type NewAsset = {
  name: string
  categories: CategoryId[]
  usage: Usage[]
  image: Blob
  type: ImageType
  width: number
  height: number
  thumbnail: Blob
  copiedFrom?: AssetId
}

export type AssetChanges = Partial<Pick<UserAsset, 'name' | 'categories' | 'usage'>>

export type LibraryData = {
  /** Newest first. */
  assets: UserAsset[]
  prefs: Map<AssetId, AssetPrefs>
  /** Stored records that could not be understood. They are left in place. */
  unreadable: number
}

export type LibraryOptions = {
  db: Database
  builtins: readonly BuiltinAsset[]
  /** Where an asset is used right now; asked again at the moment of deletion. */
  referencesTo: (id: AssetId) => AssetReference[]
  now?: () => number
  newId?: () => AssetId
}

/** The record as the app expects it, or null if what was stored cannot be trusted. */
function readRecord(input: unknown): UserAsset | null {
  const r = input as UserAsset
  try {
    if (!isAssetId(r.id) || !r.id.startsWith('user:')) return null
    if (r.type !== 'image/png' && r.type !== 'image/webp') return null
    if (![r.width, r.height].every((v) => Number.isFinite(v) && v > 0) || !(r.thumbnail instanceof Blob)) return null
    return { ...r, source: 'user', aspect: r.width / r.height, name: checkName(r.name), categories: checkCategories(r.categories), usage: checkUsage(r.usage) }
  } catch {
    return null
  }
}

export function createLibrary({ db, builtins, referencesTo, now = Date.now, newId = () => `user:${crypto.randomUUID()}` }: LibraryOptions) {
  const builtin = (id: string) => builtins.find((a) => a.id === id)

  function refuseBuiltin(id: AssetId, action: string) {
    if (id.startsWith('builtin:')) throw new LibraryError('protected', `內建素材無法${action}。可以先複製為我的素材。`)
  }

  const gone = () => new LibraryError('missing', '找不到這個素材，可能已在其他分頁中刪除。')

  /** Reads and rewrites an asset's preferences within one transaction. */
  const editPrefs = (id: AssetId, change: (prefs: AssetPrefs) => AssetPrefs, purpose?: Usage) =>
    db.run([STORES.assets, STORES.prefs], 'readwrite', async (tx) => {
      const asset = builtin(id) ?? readRecord(await tx.get(STORES.assets, id))
      if (!asset) throw gone()
      if (purpose && !asset.usage.includes(purpose)) throw new LibraryError('invalid', `這個素材沒有開放用於${USAGE_NAME[purpose]}。`)
      const prefs = (await tx.get<AssetPrefs>(STORES.prefs, id)) ?? { id, favorite: false, usedAt: null }
      tx.put(STORES.prefs, change(prefs))
    })

  return {
    async load(): Promise<LibraryData> {
      const [records, prefs] = await db.run([STORES.assets, STORES.prefs], 'readonly', (tx) =>
        Promise.all([tx.getAll<unknown>(STORES.assets), tx.getAll<AssetPrefs>(STORES.prefs)]),
      )
      const assets = records.map(readRecord).filter((a) => a !== null)
      return {
        assets: assets.sort((a, b) => b.createdAt - a.createdAt),
        prefs: new Map(prefs.filter((p) => isAssetId(p.id)).map((p) => [p.id, p])),
        unreadable: records.length - assets.length,
      }
    },

    /** The full picture of a user asset; undefined if it is not stored. */
    async picture(id: AssetId): Promise<Blob | undefined> {
      const file = await db.run([STORES.files], 'readonly', (tx) => tx.get<{ image: Blob }>(STORES.files, id))
      return file?.image
    },

    async add(input: NewAsset): Promise<UserAsset> {
      const at = now()
      const asset: UserAsset = {
        id: newId(),
        source: 'user',
        name: checkName(input.name),
        categories: checkCategories(input.categories),
        usage: checkUsage(input.usage),
        type: input.type,
        width: input.width,
        height: input.height,
        aspect: input.width / input.height,
        bytes: input.image.size,
        thumbnail: input.thumbnail,
        ...(input.copiedFrom && { copiedFrom: input.copiedFrom }),
        createdAt: at,
        updatedAt: at,
      }
      if (!readRecord(asset)) throw new LibraryError('invalid', '素材資料不完整，無法儲存。')
      await db.run([STORES.assets, STORES.files], 'readwrite', (tx) => {
        tx.put(STORES.assets, asset)
        tx.put(STORES.files, { id: asset.id, image: input.image } as { id: string })
      })
      return asset
    },

    /** Renames a user asset or changes its tags. The picture and the id never change. */
    async update(id: AssetId, changes: AssetChanges): Promise<UserAsset> {
      refuseBuiltin(id, '修改')
      return db.run([STORES.assets], 'readwrite', async (tx) => {
        const asset = readRecord(await tx.get(STORES.assets, id))
        if (!asset) throw gone()
        const next: UserAsset = {
          ...asset,
          name: checkName(changes.name ?? asset.name),
          categories: checkCategories(changes.categories ?? asset.categories),
          usage: checkUsage(changes.usage ?? asset.usage),
          updatedAt: now(),
        }
        tx.put(STORES.assets, next)
        return next
      })
    },

    setFavorite: (id: AssetId, favorite: boolean) => editPrefs(id, (p) => ({ ...p, favorite })),

    /** Call only once an asset has really been applied to a date mark or a layout. */
    recordUse: (id: AssetId, purpose: Usage) => editPrefs(id, (p) => ({ ...p, usedAt: now() }), purpose),

    async remove(id: AssetId): Promise<void> {
      refuseBuiltin(id, '刪除')
      await db.run([STORES.assets, STORES.files, STORES.prefs], 'readwrite', (tx) => {
        const references = referencesTo(id)
        if (references.length) throw new LibraryError('referenced', '月曆仍在使用這個素材，請先移除或更換所有使用處。', references)
        tx.delete(STORES.assets, id)
        tx.delete(STORES.files, id)
        tx.delete(STORES.prefs, id)
      })
    },
  }
}

export type Library = ReturnType<typeof createLibrary>
