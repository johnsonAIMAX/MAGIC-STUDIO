import { useEffect, useState, type FormEvent } from 'react'
import { AlertIcon, CheckIcon, HeartIcon } from '../../components/icons'
import type { CalendarDoc } from '../../calendar/model.ts'
import { href } from '../../router'
import { formatBytes } from '../../studio/imageFile'
import { LibraryError } from '../errors.ts'
import { decodePicture, rasterizeArt } from '../images.ts'
import { describeReference, findAssetReferences } from '../references.ts'
import { CATEGORY_NAME, NAME_LIMIT, USAGE_NAME, type Asset, type BuiltinAsset, type UserAsset } from '../types.ts'
import type { AssetLibraryState } from '../useAssetLibrary'
import { ArtDrawing, BlobImage, DetailFields, Modal, SourceBadge, type Details } from './parts'

type Props = {
  asset: Asset
  library: AssetLibraryState
  calendar: CalendarDoc
  /** Calendar states undo or redo can still bring back. */
  snapshots: readonly CalendarDoc[]
  onUse: (asset: Asset) => void
  onDuplicated: (copy: UserAsset) => void
  onDeleted: (name: string) => void
  onClose: () => void
}

const copyName = (name: string) => `${[...name].slice(0, NAME_LIMIT - 4).join('')}（副本）`

function FullPicture({ asset, run }: { asset: UserAsset; run: AssetLibraryState['run'] }) {
  const [picture, setPicture] = useState<Blob | 'lost' | null>(null)
  useEffect(() => {
    let left = false
    void run((library) => library.picture(asset.id)).then((outcome) => {
      if (!left) setPicture((outcome.ok && outcome.value) || 'lost')
    })
    return () => {
      left = true
    }
  }, [asset.id, run])
  if (picture === 'lost')
    return (
      <p className="lib-alert" role="alert">
        <AlertIcon size={20} />
        讀不到這個素材的原始圖片。
      </p>
    )
  // The thumbnail stands in until the full picture is read.
  return <BlobImage blob={picture ?? asset.thumbnail} alt={asset.name} />
}

export function AssetPreview({ asset, library, calendar, snapshots, onUse, onDuplicated, onDeleted, onClose }: Props) {
  const [mode, setMode] = useState<'view' | 'edit' | 'delete'>('view')
  const [details, setDetails] = useState<Details>(asset)
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [dark, setDark] = useState(false)
  const stored = library.status === 'ready'
  const favorite = library.prefs.get(asset.id)?.favorite ?? false
  const references = findAssetReferences(calendar, asset.id)
  const inHistory = references.length === 0 && snapshots.some((doc) => findAssetReferences(doc, asset.id).length > 0)

  const change = (next: 'view' | 'edit' | 'delete') => {
    setMode(next)
    setDetails(asset)
    setError(null)
  }

  /** Runs one operation with a message while it works; reports failure here in the dialog. */
  const attempt = async <T,>(message: string, work: Parameters<typeof library.run<T>>[0], done: (value: T) => void) => {
    setBusy(message)
    setError(null)
    const outcome = await library.run(work)
    setBusy(null)
    if (outcome.ok) done(outcome.value)
    else setError(outcome.error.message)
  }

  const duplicate = (source: BuiltinAsset) =>
    attempt(
      '正在複製…',
      async (store) => {
        let image: Blob
        let picture
        try {
          image = await rasterizeArt(source.art)
          picture = await decodePicture(image)
        } catch {
          throw new LibraryError('invalid', '無法把這個內建素材轉成圖片，請再試一次。')
        }
        return store.add({ name: copyName(source.name), categories: source.categories, usage: source.usage, image, type: 'image/png', copiedFrom: source.id, ...picture })
      },
      onDuplicated,
    )

  const save = (event: FormEvent) => {
    event.preventDefault()
    void attempt('正在儲存…', (store) => store.update(asset.id, details), () => setMode('view'))
  }

  return (
    <Modal label={mode === 'edit' ? '編輯素材' : mode === 'delete' ? '刪除素材' : asset.name} onClose={onClose} locked={busy !== null}>
      <div className="lib-split">
        <div className="lib-stage-wrap">
          <div className="lib-stage lib-checker" data-ground={dark ? 'dark' : 'light'}>
            {asset.source === 'builtin' ? (
              <div className="lib-stage__art" role="img" aria-label={asset.name}>
                <ArtDrawing art={asset.art} />
              </div>
            ) : (
              <FullPicture asset={asset} run={library.run} />
            )}
          </div>
          <button type="button" className="lib-ground" aria-pressed={dark} onClick={() => setDark(!dark)}>
            深色底預覽
          </button>
        </div>

        <div className="lib-form">
          {mode === 'view' && (
            <>
              <dl className="lib-facts">
                <div>
                  <dt>名稱</dt>
                  <dd>{asset.name}</dd>
                </div>
                <div>
                  <dt>分類</dt>
                  <dd>{asset.categories.map((c) => CATEGORY_NAME[c]).join('、')}</dd>
                </div>
                <div>
                  <dt>用途</dt>
                  <dd>{asset.usage.map((u) => USAGE_NAME[u]).join('、')}</dd>
                </div>
                <div>
                  <dt>來源</dt>
                  <dd>
                    <SourceBadge source={asset.source} />
                    {asset.source === 'user' && (
                      <span className="lib-note">
                        {asset.width} × {asset.height} 像素 · {formatBytes(asset.bytes)}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>

              <button type="button" className="btn btn-primary" onClick={() => onUse(asset)}>
                <CheckIcon size={18} />
                選用此素材
              </button>
              <div className="lib-actions">
                <button
                  type="button"
                  className="btn btn-secondary"
                  aria-pressed={favorite}
                  disabled={!stored || busy !== null}
                  onClick={() => void attempt('正在儲存…', (store) => store.setFavorite(asset.id, !favorite), () => {})}
                >
                  <HeartIcon size={18} filled={favorite} />
                  {favorite ? '移除最愛' : '加入最愛'}
                </button>
                {asset.source === 'builtin' ? (
                  <button type="button" className="btn btn-secondary" disabled={!stored || busy !== null} onClick={() => void duplicate(asset)}>
                    複製為我的素材
                  </button>
                ) : (
                  <>
                    <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => change('edit')}>
                      編輯
                    </button>
                    <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => change('delete')}>
                      刪除
                    </button>
                  </>
                )}
              </div>
              {asset.source === 'builtin' && <p className="lib-note">內建素材無法改名、修改或刪除；複製後即可調整分類與名稱。</p>}
            </>
          )}

          {mode === 'edit' && (
            <form className="lib-form" onSubmit={save} noValidate>
              <DetailFields value={details} onChange={setDetails} />
              <div className="lib-actions">
                <button type="submit" className="btn btn-primary" disabled={busy !== null}>
                  儲存變更
                </button>
                <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => change('view')}>
                  取消
                </button>
              </div>
            </form>
          )}

          {mode === 'delete' &&
            (references.length ? (
              <>
                <p className="lib-alert" role="alert">
                  <AlertIcon size={20} />
                  月曆仍在使用「{asset.name}」，目前無法刪除。
                </p>
                <ul className="lib-references">
                  {references.map((ref, i) => (
                    <li key={i}>{describeReference(ref)}</li>
                  ))}
                </ul>
                <p className="lib-note">請先移除或更換上面所有使用處，再回來刪除。</p>
                <div className="lib-actions">
                  <a className="btn btn-primary" href={href('/calendar')}>
                    前往商家月曆
                  </a>
                  <button type="button" className="btn btn-secondary" onClick={() => change('view')}>
                    返回
                  </button>
                </div>
              </>
            ) : (
              <>
                <p>確定要刪除「{asset.name}」嗎？刪除後無法復原。</p>
                {inHistory && <p className="lib-note">月曆的復原紀錄中仍有使用這個素材；刪除後若復原到那些步驟，會顯示為遺失素材。</p>}
                <div className="lib-actions">
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={busy !== null}
                    onClick={() => void attempt('正在刪除…', (store) => store.remove(asset.id), () => onDeleted(asset.name))}
                  >
                    確定刪除
                  </button>
                  <button type="button" className="btn btn-secondary" disabled={busy !== null} onClick={() => change('view')}>
                    取消
                  </button>
                </div>
              </>
            ))}

          {busy && (
            <p className="lib-note" role="status">
              {busy}
            </p>
          )}
          {error && (
            <p className="lib-alert" role="alert">
              <AlertIcon size={20} />
              {error}
            </p>
          )}
        </div>
      </div>
    </Modal>
  )
}
