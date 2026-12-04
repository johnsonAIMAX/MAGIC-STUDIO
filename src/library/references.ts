/*
 * Where calendar data refers to an asset, and what to show when a reference leads nowhere. Reading
 * only: nothing here changes the calendar.
 */
import { isAssetId, type AssetCatalog, type MarkAsset } from '../calendar/dateMarks/assets.ts'
import type { Schedule } from '../calendar/dateMarks/schedule.ts'
import type { CalendarDate, YearMonth } from '../calendar/dates.ts'
import { decorOf, parseMonthKey, type CalendarDoc } from '../calendar/model.ts'

export type AssetReference =
  /** A date mark rule, enabled or not, with hidden marks included: all of them still need the asset. */
  | { kind: 'rule'; ruleId: string; schedule: Schedule; enabled: boolean; marks: number }
  /** A month's own choice of layout artwork. */
  | { kind: 'month-artwork'; month: YearMonth; slot: string }

export function findAssetReferences(doc: CalendarDoc, assetId: string): AssetReference[] {
  const rules: AssetReference[] = decorOf(doc).rules.flatMap((rule) => {
    const marks = rule.marks.filter((m) => m.asset === assetId).length
    return marks ? [{ kind: 'rule' as const, ruleId: rule.id, schedule: rule.schedule, enabled: rule.enabled, marks }] : []
  })
  const artwork: AssetReference[] = Object.entries(doc.months).flatMap(([key, month]) =>
    Object.entries(month.design.artwork)
      .filter(([, id]) => id === assetId)
      .map(([slot]) => ({ kind: 'month-artwork' as const, month: parseMonthKey(key), slot })),
  )
  return [...rules, ...artwork]
}

/** Monday first, as the calendar counts weekdays. */
const WEEKDAYS = ['一', '二', '三', '四', '五', '六', '日']

const day = ({ year, month, day }: CalendarDate) => `${year} 年 ${month} 月 ${day} 日`

export function describeSchedule(schedule: Schedule): string {
  if (schedule.type === 'date') return day(schedule.date)
  if (schedule.type === 'range') return `${day(schedule.start)}至 ${day(schedule.end)}`
  const repeat =
    schedule.type === 'weekly' ? `每週${schedule.weekdays.map((d) => WEEKDAYS[d]).join('、')}` : `每月 ${schedule.days.join('、')} 日`
  const from = schedule.start ? `自 ${day(schedule.start)}起` : ''
  const until = schedule.end ? `至 ${day(schedule.end)}止` : ''
  return from || until ? `${repeat}（${[from, until].filter(Boolean).join('，')}）` : repeat
}

export function describeReference(ref: AssetReference): string {
  if (ref.kind === 'month-artwork') return `${ref.month.year} 年 ${ref.month.month} 月的版面裝飾`
  return `日期標記：${describeSchedule(ref.schedule)}，${ref.marks} 個標記${ref.enabled ? '' : '（已停用）'}`
}

export type Resolved =
  | { state: 'ok'; asset: MarkAsset }
  /** A well-formed id that the library does not have (any more). The reference is left alone. */
  | { state: 'missing' }
  /** Not an asset id at all. */
  | { state: 'invalid' }

export function resolveAsset(catalog: AssetCatalog, ref: unknown): Resolved {
  if (!isAssetId(ref)) return { state: 'invalid' }
  const asset = catalog.find(ref)
  return asset ? { state: 'ok', asset } : { state: 'missing' }
}

/** Asset ids the calendar refers to that the library cannot supply. */
export function missingAssets(doc: CalendarDoc, catalog: AssetCatalog): string[] {
  const used = decorOf(doc).rules.flatMap((r) => r.marks.flatMap((m) => (m.asset ? [m.asset] : [])))
  return [...new Set(used)].filter((id) => resolveAsset(catalog, id).state !== 'ok')
}
