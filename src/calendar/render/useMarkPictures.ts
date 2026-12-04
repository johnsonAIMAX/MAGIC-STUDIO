import { useCallback, useEffect, useMemo, useState } from 'react'
import { BUILTIN_ASSETS } from '../../library/builtin/index.ts'
import { pictureDataUrl } from '../../library/images.ts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'
import type { AssetId } from '../dateMarks/assets.ts'
import { decorOf, type CalendarDoc } from '../model.ts'
import type { MarkPicture, Pictures } from './pictures.ts'

/** A stored picture never changes under its id, so one reading serves the whole visit. */
const read = new Map<string, MarkPicture>()

const builtins = new Map<string, MarkPicture>(BUILTIN_ASSETS.map((a) => [a.id, { state: 'art', art: a.art, tintable: a.tintable === true }]))

/** The pictures for every asset the calendar refers to, read from the library as needed. */
export function useMarkPictures(doc: CalendarDoc, library: AssetLibraryState) {
  const [version, setVersion] = useState(0)
  const { status, assets, read: readLibrary } = library
  const used = useMemo(() => [...new Set(decorOf(doc).rules.flatMap((r) => r.marks.flatMap((m) => (m.asset ? [m.asset] : []))))], [doc])
  const stored = new Set(assets.filter((a) => a.source === 'user').map((a) => a.id))
  const wanted = used.filter((id) => stored.has(id) && !read.has(id)).join(' ')

  useEffect(() => {
    if (!wanted) return
    let left = false
    void (async () => {
      for (const id of wanted.split(' ') as AssetId[]) {
        const outcome = await readLibrary((store) => store.picture(id))
        let picture: MarkPicture = { state: 'missing' }
        if (outcome.ok && outcome.value) {
          try {
            picture = { state: 'image', ...(await pictureDataUrl(outcome.value)) }
          } catch {
            // an unreadable picture shows as missing
          }
        }
        read.set(id, picture)
        if (left) return
        setVersion((v) => v + 1)
      }
    })()
    return () => {
      left = true
    }
  }, [wanted, readLibrary])

  const known = [...stored].join(' ')
  const pictures: Pictures = useCallback(
    (id) => {
      const builtin = builtins.get(id)
      if (builtin) return builtin
      if (status === 'loading') return { state: 'loading' }
      if (!known.split(' ').includes(id)) return { state: 'missing' }
      return read.get(id) ?? { state: 'loading' }
    },
    // `version` renews the function when a picture arrives, so whatever draws with it redraws.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [status, known, version],
  )

  return {
    pictures,
    loading: used.some((id) => pictures(id).state === 'loading'),
    missing: used.filter((id) => pictures(id).state === 'missing').length,
  }
}
