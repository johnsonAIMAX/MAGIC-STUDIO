import { useRef, useState } from 'react'
import { HeartIcon, SearchIcon, UploadIcon } from '../../components/icons'
import type { CalendarDoc } from '../../calendar/model.ts'
import type { AssetId } from '../../calendar/dateMarks/assets.ts'
import { queryAssets, type View } from '../query.ts'
import { CATEGORIES, USAGE_NAME, type Asset, type Usage } from '../types.ts'
import { UPLOAD_ACCEPT, UPLOAD_RULES } from '../upload.ts'
import type { AssetLibraryState } from '../useAssetLibrary'
import { AssetPreview } from './AssetPreview'
import { AssetThumb, SourceBadge } from './parts'
import { UploadDialog } from './UploadDialog'

type Props = {
  library: AssetLibraryState
  calendar: CalendarDoc
  snapshots: readonly CalendarDoc[]
  /** Only offer assets usable this way (for a picker inside an editor). */
  purpose?: Usage
  /**
   * The user confirmed an asset in its preview. Whoever applies it must then call
   * library.run((store) => store.recordUse(asset.id, purpose)); choosing alone is not a use.
   */
  onUse: (asset: Asset) => void
  onMessage: (message: string) => void
}

const VIEWS: { id: View; name: string }[] = [
  { id: 'all', name: '全部' },
  { id: 'favorites', name: '我的最愛' },
  { id: 'recent', name: '最近使用' },
  ...CATEGORIES,
]

const EMPTY: Partial<Record<View, string>> = {
  favorites: '還沒有最愛的素材。點素材上的愛心，就會收在這裡。',
  recent: '還沒有使用紀錄。素材實際套用到日期標記或版面後，才會出現在這裡。',
}

export function AssetLibrary({ library, calendar, snapshots, purpose, onUse, onMessage }: Props) {
  const [view, setView] = useState<View>('all')
  const [search, setSearch] = useState('')
  const [openId, setOpenId] = useState<AssetId | null>(null)
  // The key remounts the dialog for each chosen file, even the same one twice.
  const [upload, setUpload] = useState<{ file: File; key: number } | null>(null)
  const fileInput = useRef<HTMLInputElement>(null)

  const { assets, prefs, status } = library
  const stored = status === 'ready'
  const shown = queryAssets(assets, prefs, { view, search, purpose })
  const open = assets.find((a) => a.id === openId)

  const toggleFavorite = async (asset: Asset) => {
    const favorite = !prefs.get(asset.id)?.favorite
    const outcome = await library.run((store) => store.setFavorite(asset.id, favorite))
    if (!outcome.ok) onMessage(outcome.error.message)
  }

  return (
    <div className="lib-browser">
      <div className="lib-toolbar">
        <label className="lib-search">
          <SearchIcon size={18} />
          <span className="visually-hidden">依名稱搜尋素材</span>
          <input type="search" className="lib-search__input" placeholder="搜尋素材名稱" value={search} onChange={(e) => setSearch(e.target.value)} />
        </label>
        <button type="button" className="btn btn-primary lib-upload" disabled={!stored} onClick={() => fileInput.current?.click()}>
          <UploadIcon size={18} />
          上傳<span className="lib-upload__more">素材</span>
        </button>
        <input
          ref={fileInput}
          type="file"
          accept={UPLOAD_ACCEPT}
          hidden
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = ''
            if (file) setUpload((previous) => ({ file, key: (previous?.key ?? 0) + 1 }))
          }}
        />
      </div>

      <nav className="lib-nav" aria-label="素材分類">
        <ul className="lib-nav__list">
          {VIEWS.map((v) => (
            <li key={v.id}>
              <button type="button" className="lib-nav__item" aria-pressed={view === v.id} onClick={() => setView(v.id)}>
                <span>{v.name}</span>
                <span className="lib-nav__count">{queryAssets(assets, prefs, { view: v.id, purpose }).length}</span>
              </button>
            </li>
          ))}
        </ul>
      </nav>

      <section className="lib-results" aria-label="素材列表">
        <p className="lib-note" role="status">
          {status === 'loading' ? '正在讀取我的素材…' : `${VIEWS.find((v) => v.id === view)!.name}：${shown.length} 個素材`}
        </p>
        {shown.length === 0 ? (
          <p className="lib-empty">{search.trim() ? `找不到名稱含「${search.trim()}」的素材。` : (EMPTY[view] ?? '這個分類目前沒有素材。')}</p>
        ) : (
          <ul className="lib-grid">
            {shown.map((asset) => {
              const favorite = prefs.get(asset.id)?.favorite ?? false
              return (
                <li key={asset.id} className="lib-card" data-source={asset.source}>
                  <button type="button" className="lib-card__open" aria-haspopup="dialog" onClick={() => setOpenId(asset.id)}>
                    <span className="lib-card__art lib-checker">
                      <AssetThumb asset={asset} />
                    </span>
                    <span className="lib-card__name">{asset.name}</span>
                    <span className="lib-card__tags">
                      <SourceBadge source={asset.source} />
                      {asset.usage.map((u) => (
                        <span key={u} className="lib-usage">
                          {USAGE_NAME[u]}
                        </span>
                      ))}
                    </span>
                  </button>
                  <button
                    type="button"
                    className="lib-card__favorite"
                    aria-label={`我的最愛：${asset.name}`}
                    aria-pressed={favorite}
                    disabled={!stored}
                    onClick={() => void toggleFavorite(asset)}
                  >
                    <HeartIcon size={18} filled={favorite} />
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <p className="lib-note">上傳限制：{UPLOAD_RULES}我的素材只保存在這台裝置的瀏覽器中，清除網站資料會一併刪除。</p>
      </section>

      {open && (
        <AssetPreview
          key={open.id}
          asset={open}
          library={library}
          calendar={calendar}
          snapshots={snapshots}
          onUse={(asset) => {
            setOpenId(null)
            onUse(asset)
          }}
          onDuplicated={(copy) => {
            setOpenId(copy.id)
            onMessage(`已複製為我的素材「${copy.name}」。`)
          }}
          onDeleted={(name) => {
            setOpenId(null)
            onMessage(`已刪除「${name}」。`)
          }}
          onClose={() => setOpenId(null)}
        />
      )}

      {upload && (
        <UploadDialog
          key={upload.key}
          file={upload.file}
          run={library.run}
          onSaved={(asset) => {
            setUpload(null)
            setView('all')
            setSearch('')
            onMessage(`已儲存「${asset.name}」。`)
          }}
          onPickAnother={() => fileInput.current?.click()}
          onClose={() => setUpload(null)}
        />
      )}
    </div>
  )
}
