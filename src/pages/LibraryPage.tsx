import { useState } from 'react'
import { AlertIcon, ArrowLeftIcon, CloseIcon } from '../components/icons'
import type { CalendarSession } from '../calendar/useCalendarSession'
import { FEATURES } from '../features'
import { missingAssets } from '../library/references.ts'
import { catalogOf } from '../library/types.ts'
import { AssetLibrary } from '../library/ui/AssetLibrary'
import { useAssetLibrary } from '../library/useAssetLibrary'
import { href } from '../router'
import './LibraryPage.css'

export function LibraryPage({ session }: { session: CalendarSession }) {
  const library = useAssetLibrary(session.doc)
  const [message, setMessage] = useState('')
  // Only meaningful once the user's own assets have been read.
  const missing = library.status === 'ready' ? missingAssets(session.doc, catalogOf(library.assets)) : []

  return (
    <div className="library">
      <div className="library__head">
        <a href={href('/')} className="back-link">
          <ArrowLeftIcon size={18} />
          返回首頁
        </a>
        <h1 className="library__title">{FEATURES.library.title}</h1>
        <p className="lib-note">{FEATURES.library.description}</p>
      </div>

      {library.problem && (
        <p className="lib-alert" role="alert">
          <AlertIcon size={20} />
          {library.problem}
        </p>
      )}
      {library.unreadable > 0 && (
        <p className="lib-alert">
          <AlertIcon size={20} />有 {library.unreadable} 筆儲存的素材資料無法讀取，已略過（未刪除）。
        </p>
      )}
      {missing.length > 0 && (
        <p className="lib-alert">
          <AlertIcon size={20} />
          月曆中有 {missing.length} 個日期標記素材找不到，可能已被刪除。月曆資料保持原樣。
        </p>
      )}

      <AssetLibrary
        library={library}
        calendar={session.doc}
        snapshots={session.snapshots}
        onMessage={setMessage}
        // Assets are applied from the calendar; choosing here applies nothing and is not a use.
        onUse={(asset) =>
          setMessage(
            asset.usage.includes('date-mark')
              ? `要把「${asset.name}」放到日期上，請到商家月曆的「日期裝飾」新增標記。這次尚未套用。`
              : `版面裝飾的編輯功能尚未推出，「${asset.name}」這次尚未套用。`,
          )
        }
      />

      <div className="lib-toast" role="status">
        {message && (
          <div className="lib-toast__card surface-elevated">
            <p>{message}</p>
            <button type="button" className="icon-btn" aria-label="關閉訊息" onClick={() => setMessage('')}>
              <CloseIcon size={18} />
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
