/* Everything about the decorations of one date. The business status is edited elsewhere. */
import { useState } from 'react'
import { ArrowLeftIcon, ArrowRightIcon, CloseIcon, RedoIcon, UndoIcon } from '../../components/icons'
import {
  arrangementOn,
  decorationOn,
  isRuleHidden,
  newMarkId,
  newRuleId,
  removeMark,
  ruleOf,
  setDateExcluded,
  setRuleEnabled,
  setRuleHidden,
  updateMark,
  type DecorDoc,
} from '../dateMarks/decor.ts'
import { addMarkOnDate, discardMark, editMarkOnDate, isDateOnly, marksOnDate, moveOnDate, newMarkFor, overriddenOn, removeMarkOnDate, restoreRuleOnDate, seededIds, silencedOn } from '../dateMarks/editing.ts'
import type { DateMark } from '../dateMarks/mark.ts'
import { daysInMonth, weekdayOf, type CalendarDate } from '../dates.ts'
import { decorOf, monthOf, STATUS_LABEL, statusOf } from '../model'
import type { Pictures } from '../render/pictures.ts'
import { themeOf } from '../themes/theme.ts'
import type { CalendarSession } from '../useCalendarSession'
import { describeSchedule } from '../../library/references.ts'
import type { Asset } from '../../library/types.ts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'
import type { SetOptions } from '../../studio/history'
import { useMarkActions } from './actions.ts'
import { ArrangementFields } from './ArrangementFields'
import { AssetPicker } from './AssetPicker'
import { DayPreview } from './DayPreview'
import { Segmented } from './Fields'
import { MarkForm } from './MarkForm'
import { MarkList } from './MarkList'
import { markName } from './markName.ts'
import { TextMarkField } from './TextMarkField'

const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

type Props = {
  session: CalendarSession
  library: AssetLibraryState
  pictures: Pictures
  date: CalendarDate
  onDate: (day: number) => void
  onManageRules: () => void
  onClose: () => void
}

/** The mark being edited. `key` stays the same while a shared mark is copied for this date. */
type Selected = { markId: string; key: string }
type Picking = 'add' | 'replace' | null

export function DateEditor({ session, library, pictures, date, onDate, onManageRules, onClose }: Props) {
  const [selected, setSelected] = useState<Selected | null>(null)
  const [scope, setScope] = useState<'day' | 'rule'>('day')
  const [picking, setPicking] = useState<Picking>(null)
  const [writing, setWriting] = useState(false)
  const [removing, setRemoving] = useState<{ ruleId: string; markId: string; name: string } | null>(null)
  const [restoring, setRestoring] = useState<string | null>(null)
  const { message, setMessage, report, applyAsset } = useMarkActions(library)

  const decor = decorOf(session.doc)
  const entries = marksOnDate(decor, date)
  const decoration = decorationOn(decor, date)
  const current = selected && entries.find((e) => e.mark.id === selected.markId)
  const overridden = overriddenOn(decor, date)
  // A skipped rule is offered for restoring instead.
  const silenced = silencedOn(decor, date).filter((s) => s.reason !== 'skipped')
  const sharedRules = [...new Set(entries.filter((e) => !isDateOnly(e.rule)).map((e) => e.rule))]
  const status = statusOf(session.doc, date)

  /** One change to the mark being edited, on the chosen scope. Returns why it was refused. */
  const changeMark = (changes: Partial<Omit<DateMark, 'id'>>, step?: string): string | null => {
    if (!current || !selected) return '找不到這個標記。'
    const options: SetOptions | undefined = step ? { group: `mark:${selected.key}:${step}`, windowMs: step.startsWith('label') ? 2000 : 1000 } : undefined
    const { rule, mark } = current
    if (isDateOnly(rule) || scope === 'rule') return session.decorate((d) => updateMark(d, rule.id, mark.id, changes), options)
    const seed = crypto.randomUUID()
    const edit = (d: DecorDoc) => editMarkOnDate(d, date, rule.id, mark.id, changes, seededIds(seed))
    const problem = session.decorate((d) => edit(d).decor, options)
    // The date may now have its own copy; keep editing that one.
    if (!problem) setSelected({ ...selected, markId: edit(decor).markId })
    return problem
  }

  const add = (content: Pick<Partial<DateMark>, 'asset' | 'label'>) => {
    const markId = newMarkId()
    const ruleId = newRuleId()
    return session.decorate((d) => addMarkOnDate(d, date, newMarkFor(d, date, markId, content), ruleId))
  }

  const chosen = (asset: Asset) => {
    const purpose = picking
    setPicking(null)
    void applyAsset(asset, () => (purpose === 'replace' && current ? changeMark({ asset: asset.id, color: { ...current.mark.color, tint: null } }) : add({ asset: asset.id })))
  }

  const entry = (markId: string) => entries.find((e) => e.mark.id === markId)!

  const open = (markId: string) => {
    setSelected({ markId, key: crypto.randomUUID() })
    setScope('day')
    setMessage('')
  }

  const toggle = (markId: string) => {
    const { rule, mark } = entry(markId)
    const seed = crypto.randomUUID()
    report(session.decorate((d) => editMarkOnDate(d, date, rule.id, markId, { visible: !mark.visible }, seededIds(seed)).decor))
  }

  const move = (markId: string, direction: 'up' | 'down') => {
    const seed = crypto.randomUUID()
    report(session.decorate((d) => moveOnDate(d, date, markId, direction, seededIds(seed))))
  }

  const askRemove = (markId: string) => {
    const { rule, mark } = entry(markId)
    const name = markName(mark, library.assets.find((a) => a.id === mark.asset))
    if (!isDateOnly(rule)) return setRemoving({ ruleId: rule.id, markId, name })
    if (report(session.decorate((d) => discardMark(d, rule.id, markId)), `已移除${name}，可按「復原」取回。`)) setSelected(null)
  }

  const removeShared = (everywhere: boolean) => {
    const { ruleId, markId, name } = removing!
    const seed = crypto.randomUUID()
    setRemoving(null)
    const problem = session.decorate((d) => (everywhere ? removeMark(d, ruleId, markId) : removeMarkOnDate(d, date, ruleId, markId, seededIds(seed))))
    if (report(problem, everywhere ? `已從整個規則移除${name}。` : `已從這一天移除${name}，其他日期不受影響。`)) setSelected(null)
  }

  const bringBack = (ruleId: string) =>
    report(
      session.decorate((d) => {
        if (!ruleOf(d, ruleId)) return d
        return isRuleHidden(d, date, ruleId) ? setRuleHidden(d, date, ruleId, false) : setRuleEnabled(d, ruleId, true)
      }),
    )

  const restore = (ruleId: string) => {
    setRestoring(null)
    if (report(session.decorate((d) => restoreRuleOnDate(d, date, ruleId)), '已恢復套用原始規則，可按「復原」取回先前的調整。')) setSelected(null)
  }
  const restoreTarget = overridden.find((r) => r.id === restoring)
  const source = current?.mark.source && overridden.find((r) => r.id === current.mark.source!.rule)

  return (
    <div className="dm-editor">
      <div className="dm-head">
        <button type="button" className="icon-btn" aria-label="前一天" disabled={date.day <= 1} onClick={() => onDate(date.day - 1)}>
          <ArrowLeftIcon size={18} />
        </button>
        <h2 className="dm-title" aria-live="polite">
          {date.month} 月 {date.day} 日（{WEEKDAYS[weekdayOf(date)]}）
        </h2>
        <button type="button" className="icon-btn" aria-label="後一天" disabled={date.day >= daysInMonth(date.year, date.month)} onClick={() => onDate(date.day + 1)}>
          <ArrowRightIcon size={18} />
        </button>
        <span className="dm-head__space" />
        <button type="button" className="icon-btn cal-history" aria-label="復原" disabled={!session.canUndo} onClick={() => session.undo(date)}>
          <UndoIcon size={18} />
        </button>
        <button type="button" className="icon-btn cal-history" aria-label="重做" disabled={!session.canRedo} onClick={() => session.redo(date)}>
          <RedoIcon size={18} />
        </button>
        <button type="button" className="icon-btn dm-close" aria-label="關閉日期裝飾" onClick={onClose}>
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="dm-stage">
        <DayPreview date={date} doc={session.doc} format={session.format} orientation={session.orientation} pictures={pictures} />
        <p className="cal-tools__hint">營業狀態：{STATUS_LABEL[status]}（裝飾不會改變它）</p>
      </div>

      <p className="dm-message" role="status">
        {message}
      </p>

      {removing && (
        <div className="cal-copy__confirm" role="alertdialog" aria-label="移除標記">
          <p>{removing.name}來自重複或區間規則。要移除哪些日期？</p>
          <div className="dm-actions">
            <button type="button" className="btn btn-primary" autoFocus onClick={() => removeShared(false)}>
              只從這天移除
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => removeShared(true)}>
              從整個規則移除
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setRemoving(null)}>
              取消
            </button>
          </div>
        </div>
      )}

      {restoreTarget && (
        <div className="cal-copy__confirm" role="alertdialog" aria-label="恢復套用原始規則">
          <p>
            {date.month} 月 {date.day} 日將恢復套用「{describeSchedule(restoreTarget.schedule)}」的原始標記，這天對它所做的修改會移除。自行新增的標記、其他規則與其他日期不受影響。
          </p>
          <div className="dm-actions">
            <button type="button" className="btn btn-primary" autoFocus onClick={() => restore(restoreTarget.id)}>
              確定恢復
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setRestoring(null)}>
              取消
            </button>
          </div>
        </div>
      )}

      {current && selected ? (
        <>
          <button type="button" className="btn btn-secondary dm-back" onClick={() => setSelected(null)}>
            <ArrowLeftIcon size={18} />
            回到這天的標記
          </button>
          {!isDateOnly(current.rule) && (
            <fieldset className="dm-group">
              <legend>套用範圍</legend>
              <Segmented
                label="套用範圍"
                name="dm-apply"
                value={scope}
                onChange={setScope}
                options={[
                  ['day', '只改這一天'],
                  ['rule', '整個規則'],
                ]}
              />
              <p className="cal-tools__hint">
                這個標記來自規則「{describeSchedule(current.rule.schedule)}」。
                {scope === 'day' ? '修改時會為這一天另存一份，其他日期維持原樣。' : '注意：規則涵蓋的所有日期（包含過去與未來）都會一起改變。'}
              </p>
            </fieldset>
          )}
          {source && (
            <div className="dm-group">
              <p className="cal-tools__hint">這是規則「{describeSchedule(source.schedule)}」在這一天的調整版本。</p>
              <button type="button" className="btn btn-secondary" onClick={() => setRestoring(source.id)}>
                恢復套用原始規則
              </button>
            </div>
          )}
          <MarkForm
            key={selected.key}
            mark={current.mark}
            asset={library.assets.find((a) => a.id === current.mark.asset)}
            arrangement={arrangementOn(decor, date)}
            isPrimary={decoration.primary?.mark.id === current.mark.id}
            around={{ theme: themeOf(monthOf(session.doc, date).design.theme), statuses: [status] }}
            onChange={(changes, step) => report(changeMark(changes, step))}
            onPickAsset={() => setPicking('replace')}
          />
          <button type="button" className="btn btn-secondary" onClick={() => askRemove(current.mark.id)}>
            移除這個標記
          </button>
        </>
      ) : (
        <>
          <section className="dm-section" aria-label="這天的標記">
            <h3 className="t-label">這天的標記（上層在前）</h3>
            {entries.length === 0 ? (
              <p className="lib-empty">這一天還沒有裝飾。可以從素材庫挑一個圖案，或加一段文字。</p>
            ) : (
              <MarkList
                items={entries.map(({ rule, mark }) => ({ key: mark.id, mark, note: !isDateOnly(rule) ? `規則：${describeSchedule(rule.schedule)}` : mark.source ? '規則在這天的調整' : '只在這一天' }))}
                assets={library.assets}
                onEdit={open}
                onMove={move}
                onToggle={toggle}
                onRemove={askRemove}
              />
            )}
            {sharedRules.length > 0 && <p className="cal-tools__hint">清單上的上移、下移、顯示與隱藏只影響這一天。</p>}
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
          </section>

          {overridden.length > 0 && (
            <section className="dm-section" aria-label="這天調整過的規則">
              <h3 className="t-label">這天調整過的規則</h3>
              <ul className="dm-rules dm-rules--stacked">
                {overridden.map((rule) => (
                  <li key={rule.id}>
                    <span>{describeSchedule(rule.schedule)}</span>
                    <button type="button" className="cal-chip" aria-label={`恢復套用原始規則：${describeSchedule(rule.schedule)}`} onClick={() => setRestoring(rule.id)}>
                      恢復套用原始規則
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {(sharedRules.length > 0 || silenced.length > 0) && (
            <section className="dm-section" aria-label="這天的規則">
              <h3 className="t-label">這天的規則</h3>
              <ul className="dm-rules">
                {sharedRules.map((rule) => (
                  <li key={rule.id}>
                    <span>{describeSchedule(rule.schedule)}</span>
                    <button type="button" className="cal-chip" onClick={() => report(session.decorate((d) => setDateExcluded(d, rule.id, date, true)), '這一天已略過該規則，其他日期不受影響。')}>
                      這天略過
                    </button>
                  </li>
                ))}
                {silenced.map(({ rule, reason }) => (
                  <li key={rule.id}>
                    <span>
                      {describeSchedule(rule.schedule)}
                      <span className="cal-tools__hint">{reason === 'hidden-month' ? '（本月不顯示）' : '（規則已停用）'}</span>
                    </span>
                    <button type="button" className="cal-chip" onClick={() => bringBack(rule.id)}>
                      {reason === 'hidden-month' ? '本月顯示' : '啟用整個規則'}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <ArrangementFields session={session} date={date} assets={library.assets} onProblem={report} />
          <button type="button" className="btn btn-secondary" onClick={onManageRules}>
            管理重複與區間規則
          </button>
        </>
      )}

      {picking && <AssetPicker session={session} library={library} onChoose={chosen} onClose={() => setPicking(null)} />}
    </div>
  )
}
