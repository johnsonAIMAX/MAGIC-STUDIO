/* Small pieces shared by the library's grid and dialogs. */
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { CloseIcon } from '../../components/icons'
import { shapeAttributes } from '../svg.ts'
import { CATEGORIES, NAME_LIMIT, USAGES, type Art, type Asset, type CategoryId, type Usage } from '../types.ts'

export function ArtDrawing({ art }: { art: Art }) {
  return (
    <svg className="lib-art" viewBox={`0 0 ${art.width} ${art.height}`} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {art.shapes.map((shape, i) => (
        <path key={i} {...shapeAttributes(art, shape)} />
      ))}
    </svg>
  )
}

/** A stored picture. Its temporary address is released when the picture changes or leaves. */
export function BlobImage({ blob, alt }: { blob: Blob; alt: string }) {
  const ref = useRef<HTMLImageElement>(null)
  useEffect(() => {
    const url = URL.createObjectURL(blob)
    ref.current!.src = url
    return () => URL.revokeObjectURL(url)
  }, [blob])
  return <img ref={ref} className="lib-art" alt={alt} draggable={false} />
}

/** An asset at grid size: the drawing itself, or a user asset's thumbnail. */
export function AssetThumb({ asset }: { asset: Asset }) {
  return asset.source === 'builtin' ? <ArtDrawing art={asset.art} /> : <BlobImage blob={asset.thumbnail} alt="" />
}

export function SourceBadge({ source }: { source: Asset['source'] }) {
  return (
    <span className="lib-badge" data-source={source}>
      {source === 'builtin' ? '內建' : '我的素材'}
    </span>
  )
}

/** A modal dialog: focus stays inside, Escape closes, and focus returns where it was. */
export function Modal({ label, onClose, locked = false, className = '', children }: { label: string; onClose: () => void; locked?: boolean; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      className={`lib-dialog ${className}`}
      aria-label={label}
      // Dialogs can open dialogs; each answers only for itself.
      onCancel={(e) => {
        if (e.target !== e.currentTarget) return
        e.preventDefault()
        if (!locked) onClose()
      }}
      // A late "close" event can arrive after the dialog was reopened, so read the real state.
      onClose={(e) => e.target === e.currentTarget && !ref.current?.open && onClose()}
      onClick={(e) => e.target === e.currentTarget && !locked && onClose()}
    >
      <div className="lib-dialog__body">
        <div className="lib-dialog__head">
          <h2 className="lib-dialog__title">{label}</h2>
          <button type="button" className="icon-btn" aria-label="關閉" disabled={locked} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export type Details = { name: string; categories: CategoryId[]; usage: Usage[] }

function Choices<T extends string>({ legend, options, chosen, onChange }: { legend: string; options: readonly { id: T; name: string }[]; chosen: T[]; onChange: (next: T[]) => void }) {
  return (
    <fieldset className="lib-choices">
      <legend className="lib-form__label">{legend}</legend>
      <div className="lib-choices__list">
        {options.map((o) => (
          <label key={o.id} className="lib-choice" data-checked={chosen.includes(o.id) || undefined}>
            <input type="checkbox" checked={chosen.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...chosen, o.id] : chosen.filter((id) => id !== o.id))} />
            {o.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

export function DetailFields({ value, onChange }: { value: Details; onChange: (next: Details) => void }) {
  return (
    <>
      <label className="lib-form__field">
        <span className="lib-form__label">素材名稱</span>
        <input className="lib-input" type="text" value={value.name} maxLength={NAME_LIMIT} onChange={(e) => onChange({ ...value, name: e.target.value })} />
      </label>
      <Choices legend="分類（可複選）" options={CATEGORIES} chosen={value.categories} onChange={(categories) => onChange({ ...value, categories })} />
      <Choices legend="用途（可複選）" options={USAGES} chosen={value.usage} onChange={(usage) => onChange({ ...value, usage })} />
    </>
  )
}
