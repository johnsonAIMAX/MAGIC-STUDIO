/* A list of marks, topmost first, with what can be done to each. */
import type { ReactNode } from 'react'
import type { DateMark } from '../dateMarks/mark.ts'
import type { Asset } from '../../library/types.ts'
import { AssetThumb } from '../../library/ui/parts'
import { markName } from './markName.ts'

export type MarkItem = { key: string; mark: DateMark; note: ReactNode }

type Props = {
  /** In drawing order: bottom layer first. */
  items: MarkItem[]
  assets: Asset[]
  onEdit: (key: string) => void
  onMove: (key: string, direction: 'up' | 'down') => void
  onToggle: (key: string) => void
  onRemove: (key: string) => void
}

export function MarkList({ items, assets, onEdit, onMove, onToggle, onRemove }: Props) {
  return (
    <ul className="dm-list">
      {[...items].reverse().map(({ key, mark, note }, i) => {
        const asset = assets.find((a) => a.id === mark.asset)
        const name = markName(mark, asset)
        return (
          <li key={key} className="dm-item" data-hidden={!mark.visible || undefined}>
            <span className="dm-item__art lib-checker" aria-hidden="true">
              {asset ? <AssetThumb asset={asset} /> : mark.asset ? '?' : '字'}
            </span>
            <span className="dm-item__text">
              <span className="dm-item__name">{name}</span>
              <span className="cal-tools__hint">
                {!mark.visible && '已隱藏・'}
                {note}
              </span>
            </span>
            <span className="dm-item__actions">
              <button type="button" className="cal-chip" aria-label={`上移一層：${name}`} disabled={i === 0} onClick={() => onMove(key, 'up')}>
                上移
              </button>
              <button type="button" className="cal-chip" aria-label={`下移一層：${name}`} disabled={i === items.length - 1} onClick={() => onMove(key, 'down')}>
                下移
              </button>
              <button type="button" className="cal-chip" aria-label={`${mark.visible ? '隱藏' : '顯示'}：${name}`} onClick={() => onToggle(key)}>
                {mark.visible ? '隱藏' : '顯示'}
              </button>
              <button type="button" className="cal-chip" aria-label={`編輯：${name}`} onClick={() => onEdit(key)}>
                編輯
              </button>
              <button type="button" className="cal-chip" aria-label={`移除：${name}`} onClick={() => onRemove(key)}>
                移除
              </button>
            </span>
          </li>
        )
      })}
    </ul>
  )
}
