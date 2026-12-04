import { useEffect, useState, type FormEvent } from 'react'
import { AlertIcon } from '../../components/icons'
import { decodePicture } from '../images.ts'
import { checkUpload, UPLOAD_RULES, type CheckedUpload } from '../upload.ts'
import type { AssetLibraryState } from '../useAssetLibrary'
import type { UserAsset } from '../types.ts'
import { checkCategories, checkName, checkUsage, nameFromFile } from '../validate.ts'
import { BlobImage, DetailFields, Modal, type Details } from './parts'

type Props = {
  file: File
  run: AssetLibraryState['run']
  onSaved: (asset: UserAsset) => void
  onPickAnother: () => void
  onClose: () => void
}

type Step = { step: 'checking' } | { step: 'refused'; error: string } | { step: 'ready' | 'saving'; upload: CheckedUpload; error?: string }

/** Checks the chosen file, then asks for its details. Mounted once per file. */
export function UploadDialog({ file, run, onSaved, onPickAnother, onClose }: Props) {
  const [state, setState] = useState<Step>({ step: 'checking' })
  const [details, setDetails] = useState<Details>({ name: nameFromFile(file.name), categories: [], usage: ['date-mark', 'layout'] })

  useEffect(() => {
    let left = false
    void checkUpload(file, decodePicture).then((result) => {
      if (!left) setState(result.ok ? { step: 'ready', upload: result.upload } : { step: 'refused', error: result.error })
    })
    return () => {
      left = true
    }
  }, [file])

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (state.step !== 'ready') return
    const { upload } = state
    try {
      checkName(details.name)
      checkCategories(details.categories)
      checkUsage(details.usage)
    } catch (error) {
      return setState({ step: 'ready', upload, error: (error as Error).message })
    }
    setState({ step: 'saving', upload })
    const outcome = await run((library) => library.add({ ...details, ...upload }))
    if (outcome.ok) onSaved(outcome.value)
    else setState({ step: 'ready', upload, error: outcome.error.message })
  }

  return (
    <Modal label="上傳素材" onClose={onClose} locked={state.step === 'saving'}>
      {state.step === 'checking' && (
        <div className="lib-progress" role="status">
          <progress aria-label="處理中" />
          <p>正在檢查檔案內容並產生縮圖…</p>
        </div>
      )}

      {state.step === 'refused' && (
        <div className="lib-form">
          <p className="lib-alert" role="alert">
            <AlertIcon size={20} />
            {state.error}
          </p>
          <p className="lib-note">{UPLOAD_RULES}</p>
          <div className="lib-actions">
            <button type="button" className="btn btn-primary" onClick={onPickAnother}>
              選擇其他檔案
            </button>
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              取消
            </button>
          </div>
        </div>
      )}

      {(state.step === 'ready' || state.step === 'saving') && (
        <form className="lib-split" onSubmit={save} noValidate>
          <div className="lib-stage lib-checker">
            <BlobImage blob={state.upload.image} alt="上傳圖片預覽" />
          </div>
          <div className="lib-form">
            <p className="lib-note">
              {state.upload.width} × {state.upload.height} 像素
            </p>
            <DetailFields value={details} onChange={setDetails} />
            {state.error && (
              <p className="lib-alert" role="alert">
                <AlertIcon size={20} />
                {state.error}
              </p>
            )}
            {state.step === 'saving' && (
              <div className="lib-progress" role="status">
                <progress aria-label="儲存中" />
                <p>正在儲存到這台裝置…</p>
              </div>
            )}
            <div className="lib-actions">
              <button type="submit" className="btn btn-primary" disabled={state.step === 'saving'}>
                儲存到素材庫
              </button>
              <button type="button" className="btn btn-secondary" disabled={state.step === 'saving'} onClick={onClose}>
                取消
              </button>
            </div>
          </div>
        </form>
      )}
    </Modal>
  )
}
