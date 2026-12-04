/* The asset library, opened to choose artwork for a date mark. Choosing applies nothing by itself. */
import { useState } from 'react'
import type { CalendarSession } from '../useCalendarSession'
import { AssetLibrary } from '../../library/ui/AssetLibrary'
import { Modal } from '../../library/ui/parts'
import type { Asset } from '../../library/types.ts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'
import '../../pages/LibraryPage.css'

type Props = {
  session: CalendarSession
  library: AssetLibraryState
  onChoose: (asset: Asset) => void
  onClose: () => void
}

export function AssetPicker({ session, library, onChoose, onClose }: Props) {
  const [message, setMessage] = useState('')
  return (
    <Modal label="選擇日期標記素材" className="dm-picker" onClose={onClose}>
      {library.problem && (
        <p className="lib-alert" role="alert">
          {library.problem}
        </p>
      )}
      <p className="lib-note" role="status">
        {message || '只列出可用於日期標記的素材。點素材預覽後，按「選用此素材」。'}
      </p>
      <AssetLibrary library={library} calendar={session.doc} snapshots={session.snapshots} purpose="date-mark" onMessage={setMessage} onUse={onChoose} />
    </Modal>
  )
}
