/* Creating a rule, or changing the dates of an existing one. */
import { useState } from 'react'
import { addRule, newMarkId, newRuleId, setRuleEnd, updateRule, type DateMarkRule } from '../dateMarks/decor.ts'
import { seededIds, splitRule } from '../dateMarks/editing.ts'
import { createMark } from '../dateMarks/mark.ts'
import { compareDates } from '../dateMarks/schedule.ts'
import { isoDate, parseIsoDate, type CalendarDate } from '../dates.ts'
import type { CalendarSession } from '../useCalendarSession'
import type { Asset } from '../../library/types.ts'
import type { AssetLibraryState } from '../../library/useAssetLibrary'
import { useMarkActions } from './actions.ts'
import { AssetPicker } from './AssetPicker'
import { Segmented } from './Fields'
import { RuleFields } from './RuleFields'
import { draftOf, scheduleFrom, splitProblem, type RuleDraft } from './ruleDraft.ts'

type Shared = { session: CalendarSession; onDone: (message: string) => void; onCancel: () => void }

function Problem({ text }: { text: string }) {
  return text ? (
    <p className="dm-warn" role="alert">
      {text}
    </p>
  ) : null
}

export function NewRule({ session, library, date, onDone, onCancel }: Shared & { library: AssetLibraryState; date: CalendarDate }) {
  const [draft, setDraft] = useState<RuleDraft>({ type: 'weekly', date: isoDate(date), start: isoDate(date), end: '', weekdays: [], days: [] })
  const [kind, setKind] = useState<'asset' | 'text'>('asset')
  const [asset, setAsset] = useState<Asset | null>(null)
  const [text, setText] = useState('')
  const [picking, setPicking] = useState(false)
  const [problem, setProblem] = useState('')
  const { applyAsset } = useMarkActions(library)

  const create = () => {
    const built = scheduleFrom(draft)
    if ('problem' in built) return setProblem(built.problem)
    if (kind === 'asset' ? !asset : !text.trim()) return setProblem(kind === 'asset' ? '請先選擇素材。' : '請輸入標記文字。')
    const mark = createMark(newMarkId(), { ...(kind === 'asset' ? { asset: asset!.id } : { label: text }), size: { width: 0.9, height: 0.9 } })
    const rule: DateMarkRule = { id: newRuleId(), enabled: true, schedule: built.schedule, marks: [mark] }
    const apply = () => {
      const refused = session.decorate((d) => addRule(d, rule))
      if (refused) setProblem(refused)
      else onDone('已建立規則。')
      return refused
    }
    if (kind === 'asset') void applyAsset(asset!, apply)
    else apply()
  }

  return (
    <div className="dm-form">
      <RuleFields value={draft} onChange={setDraft} types={['weekly', 'monthly', 'range', 'date']} />
      <fieldset className="dm-group">
        <legend>第一個標記</legend>
        <Segmented
          label="標記類型"
          name="dm-first"
          value={kind}
          onChange={setKind}
          options={[
            ['asset', '素材圖案'],
            ['text', '文字'],
          ]}
        />
        {kind === 'asset' ? (
          <div className="dm-actions">
            <span>{asset ? asset.name : '尚未選擇'}</span>
            <button type="button" className="btn btn-secondary" onClick={() => setPicking(true)}>
              {asset ? '更換素材' : '選擇素材'}
            </button>
          </div>
        ) : (
          <input className="lib-input" type="text" aria-label="標記文字" value={text} onChange={(e) => setText(e.target.value)} />
        )}
      </fieldset>
      <Problem text={problem} />
      <div className="dm-actions">
        <button type="button" className="btn btn-primary" onClick={create}>
          建立規則
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          取消
        </button>
      </div>
      {picking && (
        <AssetPicker
          session={session}
          library={library}
          onClose={() => setPicking(false)}
          onChoose={(chosen) => {
            setAsset(chosen)
            setPicking(false)
          }}
        />
      )}
    </div>
  )
}

type Change = 'whole' | 'split' | 'end'

export function EditRule({ session, rule, date, onDone, onCancel }: Shared & { rule: DateMarkRule; date: CalendarDate }) {
  const old = rule.schedule
  const recurring = old.type === 'weekly' || old.type === 'monthly'
  const [change, setChange] = useState<Change>('whole')
  const [draft, setDraft] = useState(() => draftOf(old))
  const [from, setFrom] = useState(isoDate(date))
  const [last, setLast] = useState(isoDate(date))
  const [problem, setProblem] = useState('')

  const finish = (refused: string | null, done: string) => (refused ? setProblem(refused) : onDone(done))

  const apply = () => {
    if (change === 'end') {
      const end = parseIsoDate(last)
      if (!end) return setProblem('請選擇規則的最後一天。')
      if (old.type !== 'date' && old.start && compareDates(end, old.start) < 0) return setProblem('最後一天不能早於規則的開始日。')
      return finish(session.decorate((d) => setRuleEnd(d, rule.id, end)), '已結束規則，較早的日期維持原樣。')
    }
    if (change === 'split') {
      const day = parseIsoDate(from)
      const wrong = splitProblem(old, day)
      if (wrong) return setProblem(wrong)
      const built = scheduleFrom(draft, day!)
      if ('problem' in built) return setProblem(built.problem)
      const seed = crypto.randomUUID()
      return finish(session.decorate((d) => splitRule(d, rule.id, day!, built.schedule, seededIds(seed))), '已結束原規則並建立新規則，較早的日期維持原樣。')
    }
    const built = scheduleFrom(draft)
    if ('problem' in built) return setProblem(built.problem)
    return finish(session.decorate((d) => updateRule(d, rule.id, { schedule: built.schedule })), '已更新整個規則。')
  }

  const choose = (next: Change) => {
    setChange(next)
    setProblem('')
    // A later period starts on the chosen day and inherits the old end.
    setDraft(next === 'split' ? { ...draftOf(old), start: '' } : draftOf(old))
  }

  return (
    <div className="dm-form">
      {old.type !== 'date' && (
        <Segmented<Change>
          label="修改方式"
          name="dm-change"
          value={change}
          onChange={choose}
          options={[['whole', '修改整個規則'], ['split', '從某天起改用新設定'], ...(recurring ? [['end', '在某天結束'] as [Change, string]] : [])]}
        />
      )}

      {change === 'whole' && (
        <>
          {old.type !== 'date' && <p className="dm-warn">修改整個規則會改變它過去與未來的所有日期。若要保留以前的樣子，請選「從某天起改用新設定」。</p>}
          <RuleFields value={draft} onChange={setDraft} />
        </>
      )}
      {change === 'split' && (
        <>
          <p className="cal-tools__hint">原規則會在前一天結束，較早的日期維持原樣；從這天起使用下面的新設定，並複製原有的標記。</p>
          <label className="dm-select">
            <span>新設定開始日</span>
            <input className="lib-input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </label>
          <RuleFields value={draft} onChange={setDraft} types={['weekly', 'monthly', 'range']} fixedStart />
        </>
      )}
      {change === 'end' && (
        <>
          <p className="cal-tools__hint">這一天（含）以前維持原樣，之後不再出現。</p>
          <label className="dm-select">
            <span>規則最後一天</span>
            <input className="lib-input" type="date" value={last} onChange={(e) => setLast(e.target.value)} />
          </label>
        </>
      )}

      <Problem text={problem} />
      <div className="dm-actions">
        <button type="button" className="btn btn-primary" onClick={apply}>
          套用
        </button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>
          取消
        </button>
      </div>
    </div>
  )
}
