/* What the date screens share: applying a library asset, and reporting what could not be done. */
import { useState } from 'react'
import { applyThenRecord } from '../dateMarks/editing.ts'
import type { Asset } from '../../library/types.ts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'

export function useMarkActions(library: AssetLibraryState) {
  const [message, setMessage] = useState('')

  /** Shows why a change was refused; true if it was applied. */
  const report = (problem: string | null, done = '') => {
    setMessage(problem ?? done)
    return problem === null
  }

  /** Applies a chosen asset; it counts as used only once it is on the calendar. */
  const applyAsset = async (asset: Asset, apply: () => string | null) => {
    const { problem } = await applyThenRecord(apply, async () => {
      const outcome = await library.run((store) => store.recordUse(asset.id, 'date-mark'))
      return outcome.ok ? null : outcome.error.message
    })
    setMessage(problem ?? `已套用「${asset.name}」。`)
  }

  return { message, setMessage, report, applyAsset }
}
