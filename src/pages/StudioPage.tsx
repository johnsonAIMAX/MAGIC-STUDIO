import { useCallback, useEffect, useRef, useState, type ChangeEvent, type DragEvent } from 'react'
import { AlertIcon, ArrowLeftIcon, CloseIcon, ImagePlusIcon } from '../components/icons'
import { FEATURES } from '../features'
import { href } from '../router'
import { CanvasSizeControl } from '../studio/CanvasSizeControl'
import { sizeOf, useCanvasSizeControl } from '../studio/canvasSize'
import { EditorCanvas } from '../studio/EditorCanvas'
import { useHistory, type SetOptions } from '../studio/history'
import { ACCEPT_ATTRIBUTE, MAX_FILE_BYTES, formatBytes, readImageFile, type LoadedImage } from '../studio/imageFile'
import { freshProject, type ProjectState } from '../studio/project'
import './StudioPage.css'

export function StudioPage() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [image, setImage] = useState<LoadedImage | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  // The one editing history for the studio: canvas size, crop and image placement.
  // It lives here, not in the canvas, so the chosen canvas size survives replacing the image.
  const history = useHistory<ProjectState>(freshProject)
  const project = history.present
  const { set: setProject } = history
  /** Records a change to the project (merged into one entry when `options.group` repeats). */
  const commit = useCallback(
    (patch: Partial<ProjectState>, options?: SetOptions) => setProject((prev) => ({ ...prev, ...patch }), options),
    [setProject],
  )
  const canvasSize = useCanvasSizeControl(project.canvas, (canvas, options) => commit({ canvas }, options))
  // The canvas renders its undo / redo buttons into the title row through this slot.
  const [historySlot, setHistorySlot] = useState<HTMLDivElement | null>(null)
  const alive = useRef(true)

  // Release the previous object URL whenever the image is replaced, and on leaving the page.
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image.url)
    },
    [image],
  )
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])

  const openPicker = () => inputRef.current?.click()

  const handleFile = async (file: File | undefined) => {
    if (!file || busy) return
    setBusy(true)
    const result = await readImageFile(file)
    if (!alive.current) {
      // The user left while the image was decoding.
      if (result.ok) URL.revokeObjectURL(result.image.url)
      return
    }
    setBusy(false)
    if (result.ok) {
      setImage(result.image)
      // A new image starts a new history: earlier crops refer to the old image's pixels.
      // The chosen canvas size carries over.
      history.reset((prev) => freshProject(prev.canvas))
      setError(null)
    } else {
      // A failed replacement keeps the current image on the canvas.
      setError(result.error)
    }
  }

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    // Clear the input so choosing the same file again still triggers a change.
    e.target.value = ''
    void handleFile(file)
  }

  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDragOver(false)
    void handleFile(e.dataTransfer.files[0])
  }

  return (
    <div className="studio">
      <div className="studio-head">
        <a href={href('/')} className="back-link">
          <ArrowLeftIcon size={18} />
          返回首頁
        </a>
        <div className="studio-head__row">
          <h1 className="studio-head__title">{FEATURES.studio.title}</h1>
          <div className="studio-head__actions">
            <div ref={setHistorySlot} className="studio-history-slot" />
          {/* Mobile only: keeps the toolbar under the canvas short. Desktop has it in the side panel. */}
          {image && (
            <button
              type="button"
              className="tool-btn studio-head__replace"
              aria-label="更換圖片"
              title="更換圖片"
              onClick={openPicker}
            >
              <ImagePlusIcon size={20} />
            </button>
          )}
          </div>
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        className="visually-hidden"
        tabIndex={-1}
        aria-hidden="true"
        onChange={onInputChange}
      />

      {error && (
        <div className="studio-error" role="alert">
          <AlertIcon size={20} />
          <p className="studio-error__text">{error}</p>
          <button type="button" className="icon-btn studio-error__close" aria-label="關閉訊息" onClick={() => setError(null)}>
            <CloseIcon size={18} />
          </button>
        </div>
      )}

      {image ? (
        <div className="studio-workspace">
          {/* key: a new image starts fitted, with fresh gesture state. */}
          <EditorCanvas
            key={image.url}
            image={image}
            canvasSize={sizeOf(project.canvas)}
            crop={project.crop}
            view={project.view}
            history={history}
            historySlot={historySlot}
            onCommit={commit}
            sizeControl={<CanvasSizeControl state={canvasSize} />}
            onReplace={openPicker}
          />
        </div>
      ) : (
        <section
          className="studio-import"
          data-drag-over={dragOver || undefined}
          aria-labelledby="import-title"
          onDragOver={(e) => {
            e.preventDefault()
            setDragOver(true)
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
        >
          <span className="studio-import__icon">
            <ImagePlusIcon size={32} />
          </span>
          <h2 id="import-title" className="studio-import__title">
            匯入商品照片
          </h2>
          <p className="studio-import__text">
            支援 JPEG、PNG、WebP，單檔上限 {formatBytes(MAX_FILE_BYTES)}。
            <br />
            手機可從相簿選擇，電腦可選擇本機檔案。
          </p>
          <button type="button" className="btn btn-primary" onClick={openPicker} disabled={busy}>
            {busy ? '讀取中…' : '選擇圖片'}
          </button>
          <p className="studio-import__drop">也可以直接把圖片拖曳到這裡</p>
          <p className="studio-import__note">圖片只在這台裝置上處理，不會上傳。</p>
        </section>
      )}
    </div>
  )
}
