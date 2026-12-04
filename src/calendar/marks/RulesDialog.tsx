/* Every date mark rule of the calendar. */
import { useState } from 'react'
import { ArrowLeftIcon, RedoIcon, UndoIcon } from '../../components/icons'
import { isRuleHidden, removeRule, ruleOf, setRuleEnabled, setRuleHidden, type DecorDoc } from '../dateMarks/decor.ts'
import { daysOccurring } from '../dateMarks/schedule.ts'
import type { CalendarDate } from '../dates.ts'
import { decorOf, monthOf } from '../model'
import { themeOf } from '../themes/theme.ts'
import type { CalendarSession } from '../useCalendarSession'
import { describeSchedule } from '../../library/references.ts'
import { Modal } from '../../library/ui/parts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'
import { markName } from './markName.ts'
import { EditRule, NewRule } from './RuleEditor'
import { RuleMarks } from './RuleMarks'
import { TYPE_NAME } from './ruleDraft.ts'
import '../../pages/LibraryPage.css'

type View = { name: 'list' } | { name: 'new' } | { name: 'dates' | 'marks'; ruleId: string }

const TITLE: Record<View['name'], string> = { list: '日期裝飾規則', new: '新增規則', dates: '規則日期', marks: '規則的標記' }

type Props = {
  session: CalendarSession
  library: AssetLibraryState
  /** The month on screen, with the day new dates start from. */
  date: CalendarDate
  onClose: () => void
}

export function RulesDialog({ session, library, date, onClose }: Props) {
  const [view, setView] = useState<View>({ name: 'list' })
  const [message, setMessage] = useState('')
  const [deleting, setDeleting] = useState<string | null>(null)
  const decor = decorOf(session.doc)
  // Undo can take away the rule being looked at; then show the list.
  const rule = 'ruleId' in view ? ruleOf(decor, view.ruleId) : undefined
  const showing = 'ruleId' in view && !rule ? 'list' : view.name

  const go = (next: View, said = '') => {
    setView(next)
    setMessage(said)
    setDeleting(null)
  }
  const act = (change: (d: DecorDoc) => DecorDoc, said = '') => setMessage(session.decorate(change) ?? said)

  return (
    <Modal label={TITLE[showing]} className="dm-dialog" onClose={onClose}>
      <div className="dm-actions">
        {showing !== 'list' && (
          <button type="button" className="btn btn-secondary" onClick={() => go({ name: 'list' })}>
            <ArrowLeftIcon size={18} />
            回到規則清單
          </button>
        )}
        <span className="dm-head__space" />
        <button type="button" className="icon-btn cal-history" aria-label="復原" disabled={!session.canUndo} onClick={() => session.undo(date)}>
          <UndoIcon size={18} />
        </button>
        <button type="button" className="icon-btn cal-history" aria-label="重做" disabled={!session.canRedo} onClick={() => session.redo(date)}>
          <RedoIcon size={18} />
        </button>
      </div>
      <p className="dm-message" role="status">
        {message}
      </p>

      {showing === 'new' && <NewRule session={session} library={library} date={date} onDone={(said) => go({ name: 'list' }, said)} onCancel={() => go({ name: 'list' })} />}
      {showing === 'dates' && rule && <EditRule key={rule.id} session={session} rule={rule} date={date} onDone={(said) => go({ name: 'list' }, said)} onCancel={() => go({ name: 'list' })} />}
      {showing === 'marks' && rule && (
        <>
          <p>{describeSchedule(rule.schedule)}</p>
          {/* A rule's dates can have any status. */}
          <RuleMarks key={rule.id} session={session} library={library} rule={rule} around={{ theme: themeOf(monthOf(session.doc, date).design.theme), statuses: ['open', 'full', 'closed'] }} />
        </>
      )}

      {showing === 'list' && (
        <>
          <button type="button" className="btn btn-primary" onClick={() => go({ name: 'new' })}>
            新增規則
          </button>
          {decor.rules.length === 0 ? (
            <p className="lib-empty">還沒有任何規則。可以設定例如「每週六放花圈」，或某段期間的節慶裝飾。</p>
          ) : (
            <ul className="dm-list">
              {decor.rules.map((r) => {
                const when = describeSchedule(r.schedule)
                const hidden = isRuleHidden(decor, date, r.id)
                const here = daysOccurring(r.schedule, date).length > 0
                const names = r.marks.map((m) => markName(m, library.assets.find((a) => a.id === m.asset)))
                return (
                  <li key={r.id} className="dm-item" data-hidden={!r.enabled || undefined}>
                    <span className="dm-item__text">
                      <span className="dm-item__name">{when}</span>
                      <span className="cal-tools__hint">
                        {TYPE_NAME[r.schedule.type]}・{names.length ? names.join('、') : '沒有標記'}
                        {r.excluded?.length ? `・略過 ${r.excluded.length} 天` : ''}
                        {!r.enabled && '・已停用'}
                        {hidden && `・${date.month} 月不顯示`}
                      </span>
                    </span>
                    <span className="dm-item__actions">
                      <button type="button" className="cal-chip" aria-label={`編輯日期：${when}`} onClick={() => go({ name: 'dates', ruleId: r.id })}>
                        日期
                      </button>
                      <button type="button" className="cal-chip" aria-label={`編輯標記：${when}`} onClick={() => go({ name: 'marks', ruleId: r.id })}>
                        標記
                      </button>
                      <button type="button" className="cal-chip" aria-label={`${r.enabled ? '停用' : '啟用'}：${when}`} onClick={() => act((d) => setRuleEnabled(d, r.id, !r.enabled))}>
                        {r.enabled ? '停用' : '啟用'}
                      </button>
                      {(here || hidden) && (
                        <button type="button" className="cal-chip" aria-label={`${date.month} 月${hidden ? '顯示' : '隱藏'}：${when}`} onClick={() => act((d) => setRuleHidden(d, date, r.id, !hidden))}>
                          {hidden ? '本月顯示' : '本月隱藏'}
                        </button>
                      )}
                      <button type="button" className="cal-chip" aria-label={`刪除：${when}`} onClick={() => setDeleting(r.id)}>
                        刪除
                      </button>
                    </span>
                    {deleting === r.id && (
                      <div className="cal-copy__confirm dm-item__confirm" role="alertdialog" aria-label="刪除規則">
                        <p>刪除後，這個規則在所有日期（包含過去）的裝飾都會消失；已個別調整過的日期會保留調整版本。若只想停止之後的日期，請用「日期」裡的「在某天結束」。</p>
                        <div className="dm-actions">
                          <button
                            type="button"
                            className="btn btn-primary"
                            onClick={() => {
                              setDeleting(null)
                              act((d) => removeRule(d, r.id), '已刪除規則，可按「復原」取回。')
                            }}
                          >
                            確定刪除
                          </button>
                          <button type="button" className="btn btn-secondary" autoFocus onClick={() => setDeleting(null)}>
                            取消
                          </button>
                        </div>
                      </div>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </>
      )}
    </Modal>
  )
}
