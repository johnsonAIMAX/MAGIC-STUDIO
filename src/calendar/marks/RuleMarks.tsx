/* The marks of one rule. Changes here reach every date the rule covers. */
import { useState } from 'react'
import { ArrowLeftIcon } from '../../components/icons'
import { addMark, newMarkId, removeMark, updateMark, type DateMarkRule } from '../dateMarks/decor.ts'
import { moveInRule } from '../dateMarks/editing.ts'
import { createMark, MAX_LAYER, type DateMark } from '../dateMarks/mark.ts'
import type { CalendarSession } from '../useCalendarSession'
import type { Asset } from '../../library/types.ts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'
import { useMarkActions } from './actions.ts'
import { AssetPicker } from './AssetPicker'
import { MarkForm } from './MarkForm'
import { MarkList } from './MarkList'
import { markName } from './markName.ts'
import type { TextSurroundings } from './TextContrast'
import { TextMarkField } from './TextMarkField'

type Props = { session: CalendarSession; library: AssetLibraryState; rule: DateMarkRule; around: TextSurroundings }

export function RuleMarks({ session, library, rule, around }: Props) {
  const [selected, setSelected] = useState<{ markId: string; key: string } | null>(null)
  const [picking, setPicking] = useState<'add' | 'replace' | null>(null)
  const [writing, setWriting] = useState(false)
  const { message, report, applyAsset } = useMarkActions(library)
  const current = selected && rule.marks.find((m) => m.id === selected.markId)
  const ordered = [...rule.marks].sort((a, b) => a.layer - b.layer)

  const add = (content: Pick<Partial<DateMark>, 'asset' | 'label'>) => {
    const layer = Math.min(MAX_LAYER, (ordered.at(-1)?.layer ?? -1) + 1)
    const mark = createMark(newMarkId(), { ...content, size: { width: 0.9, height: 0.9 }, layer })
    return session.decorate((d) => addMark(d, rule.id, mark))
  }

  const change = (changes: Partial<Omit<DateMark, 'id'>>, step?: string) =>
    session.decorate((d) => updateMark(d, rule.id, current!.id, changes), step ? { group: `rule-mark:${selected!.key}:${step}`, windowMs: step.startsWith('label') ? 2000 : 1000 } : undefined)

  const remove = (markId: string) => {
    const mark = rule.marks.find((m) => m.id === markId)!
    const name = markName(mark, library.assets.find((a) => a.id === mark.asset))
    if (report(session.decorate((d) => removeMark(d, rule.id, markId)), `已從整個規則移除${name}，可按「復原」取回。`)) setSelected(null)
  }

  const chosen = (asset: Asset) => {
    const purpose = picking
    setPicking(null)
    void applyAsset(asset, () => (purpose === 'replace' && current ? change({ asset: asset.id, color: { ...current.color, tint: null } }) : add({ asset: asset.id })))
  }

  return (
    <div className="dm-form">
      <p className="dm-warn">這裡的變更會套用到規則涵蓋的所有日期。只想改某一天，請回到月曆點那一天。</p>
      <p className="dm-message" role="status">
        {message}
      </p>
      {current && selected ? (
        <>
          <button type="button" className="btn btn-secondary dm-back" onClick={() => setSelected(null)}>
            <ArrowLeftIcon size={18} />
            回到規則的標記
          </button>
          <MarkForm key={selected.key} mark={current} asset={library.assets.find((a) => a.id === current.asset)} around={around} onChange={(c, step) => report(change(c, step))} onPickAsset={() => setPicking('replace')} />
        </>
      ) : (
        <>
          {ordered.length === 0 ? (
            <p className="lib-empty">這個規則目前沒有標記。</p>
          ) : (
            <MarkList
              items={ordered.map((mark) => ({ key: mark.id, mark, note: '整個規則' }))}
              assets={library.assets}
              onEdit={(markId) => setSelected({ markId, key: crypto.randomUUID() })}
              onMove={(markId, direction) => report(session.decorate((d) => moveInRule(d, rule.id, markId, direction)))}
              onToggle={(markId) => report(session.decorate((d) => updateMark(d, rule.id, markId, { visible: !rule.marks.find((m) => m.id === markId)!.visible })))}
              onRemove={remove}
            />
          )}
          {writing ? (
            <TextMarkField
              onCancel={() => setWriting(false)}
              onAdd={(label) => {
                if (report(add({ label }), '已加入文字標記。')) setWriting(false)
              }}
            />
          ) : (
            <div className="dm-actions">
              <button type="button" className="btn btn-primary" onClick={() => setPicking('add')}>
                從素材庫新增
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => setWriting(true)}>
                新增文字標記
              </button>
            </div>
          )}
        </>
      )}
      {picking && <AssetPicker session={session} library={library} onChoose={chosen} onClose={() => setPicking(null)} />}
    </div>
  )
}
