/* How the marks of a date share its cell, set for one date, one month or the whole calendar. */
import { useState } from 'react'
import { arrangementOn, decorationOn, setArrangement, setDayArrangement, setMonthArrangement } from '../dateMarks/decor.ts'
import { arrangementOf, ARRANGEMENT_MODES, DEFAULT_ARRANGEMENT, type Arrangement, type ArrangementMode, type Corner } from '../dateMarks/mark.ts'
import { monthKey, type CalendarDate } from '../dates.ts'
import { decorOf } from '../model.ts'
import type { CalendarSession } from '../useCalendarSession'
import type { Asset } from '../../library/types.ts'
import { Segmented, Slider } from './Fields'
import { markName } from './markName.ts'

const MODE_NAME: Record<ArrangementMode, string> = { overlay: '重疊', 'side-by-side': '並排', 'primary-secondary': '主次' }

const MODE_HINT: Record<ArrangementMode, string> = {
  overlay: '每個標記照自己的位置放置，上層蓋住下層。',
  'side-by-side': '標記排成一列或一欄，平均分配空間。',
  'primary-secondary': '主要標記照自己的位置與大小，其他縮小放在角落。',
}

const CORNER_NAME: [Corner, string][] = [
  ['top-left', '左上'],
  ['top-right', '右上'],
  ['bottom-left', '左下'],
  ['bottom-right', '右下'],
]

type Scope = 'day' | 'month' | 'calendar'

export function ArrangementFields({ session, date, assets, onProblem }: { session: CalendarSession; date: CalendarDate; assets: Asset[]; onProblem: (p: string | null) => void }) {
  const [scope, setScope] = useState<Scope>('day')
  const decor = decorOf(session.doc)
  const month = decor.months[monthKey(date)]
  const own: Record<Scope, Arrangement | undefined> = { day: month?.days?.[date.day], month: month?.arrangement, calendar: decor.arrangement }
  const effective = arrangementOn(decor, date)
  const source = own.day ? '這一天的設定' : own.month ? '本月的設定' : own.calendar ? '整個月曆的設定' : '預設值'
  const inherited: Record<Scope, Arrangement> = { day: own.month ?? own.calendar ?? DEFAULT_ARRANGEMENT, month: own.calendar ?? DEFAULT_ARRANGEMENT, calendar: DEFAULT_ARRANGEMENT }
  const value = own[scope]
  const overridden = (scope !== 'day' && own.day) || (scope === 'calendar' && own.month)

  const write = (next: Arrangement | null, step?: string) =>
    onProblem(
      session.decorate(
        (d) => (scope === 'day' ? setDayArrangement(d, date, next) : scope === 'month' ? setMonthArrangement(d, date, next) : setArrangement(d, next)),
        step ? { group: `arrangement:${scope}:${date.year}-${date.month}-${date.day}:${step}`, windowMs: 1000 } : undefined,
      ),
    )

  const inheritName = scope === 'day' ? '跟隨本月' : scope === 'month' ? '跟隨整個月曆' : '使用預設'
  const { marks, primary } = decorationOn(decor, date)
  // The chosen leader may be shown by this date's copy of it.
  const chosen = value?.mode === 'primary-secondary' && value.primaryMarkId && primary && (primary.mark.id === value.primaryMarkId || primary.mark.source?.mark === value.primaryMarkId) ? primary.mark.id : ''

  return (
    <fieldset className="dm-group">
      <legend>排列方式</legend>
      <p className="cal-tools__hint">
        {date.month} 月 {date.day} 日目前使用「{MODE_NAME[effective.mode]}」（來自{source}）。優先順序：這一天 ＞ 本月 ＞ 整個月曆。
      </p>
      <Segmented
        label="設定範圍"
        name="dm-scope"
        value={scope}
        onChange={setScope}
        options={[
          ['day', '這一天'],
          ['month', '本月'],
          ['calendar', '整個月曆'],
        ]}
      />
      <Segmented<ArrangementMode | 'inherit'>
        label="排列方式"
        name="dm-mode"
        value={value?.mode ?? 'inherit'}
        onChange={(mode) => write(mode === 'inherit' ? null : arrangementOf(mode))}
        options={[['inherit', inheritName], ...ARRANGEMENT_MODES.map((m): [ArrangementMode, string] => [m, MODE_NAME[m]])]}
      />
      <p className="cal-tools__hint">{value ? MODE_HINT[value.mode] : `目前沿用「${MODE_NAME[inherited[scope].mode]}」。`}</p>
      {overridden && <p className="cal-tools__hint">這一天另有較優先的設定，所以此範圍的變更不會影響這天的預覽。</p>}

      {value?.mode === 'side-by-side' && (
        <Segmented
          label="並排方向"
          name="dm-direction"
          value={value.direction}
          onChange={(direction) => write({ ...value, direction })}
          options={[
            ['row', '左右並排'],
            ['column', '上下並排'],
          ]}
        />
      )}
      {value?.mode === 'primary-secondary' && (
        <>
          {scope === 'day' ? (
            <label className="dm-select">
              <span>主要標記</span>
              <select className="lib-input" value={chosen} onChange={(e) => write({ ...value, primaryMarkId: e.target.value || null })}>
                <option value="">最上層的標記</option>
                {marks.map(({ mark }) => (
                  <option key={mark.id} value={mark.id}>
                    {markName(mark, assets.find((a) => a.id === mark.asset))}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="cal-tools__hint">各日期以最上層的標記為主要標記；單一日期可另外指定。</p>
          )}
          <Segmented label="次要標記位置" name="dm-corner" value={value.corner} onChange={(corner) => write({ ...value, corner })} options={CORNER_NAME} />
          <Slider
            label="次要標記大小"
            unit="%"
            min={10}
            max={100}
            step={5}
            value={Math.round(value.secondaryScale * 100)}
            onChange={(v, g) => write({ ...value, secondaryScale: v / 100 }, `scale:${g}`)}
          />
        </>
      )}
      {value && value.mode !== 'overlay' && <Slider label="間距" unit="%" min={0} max={50} step={1} value={Math.round(value.gap * 100)} onChange={(v, g) => write({ ...value, gap: v / 100 }, `gap:${g}`)} />}
    </fieldset>
  )
}
