/* The settings of one mark. Every change is applied at once; the caller decides its scope. */
import { useId, useRef } from 'react'
import type { Arrangement, DateMark } from '../dateMarks/mark.ts'
import type { Asset } from '../../library/types.ts'
import { ColorField, Slider } from './Fields'
import { TextContrast, type TextSurroundings } from './TextContrast'

type Props = {
  mark: DateMark
  /** The mark's asset if the library has it. */
  asset: Asset | undefined
  /** The arrangement the mark is drawn under, when editing for one date. */
  arrangement?: Arrangement
  isPrimary?: boolean
  /** The poster theme and statuses the mark's words are read against. */
  around: TextSurroundings
  /** `step` groups the changes of one continuous adjustment. */
  onChange: (changes: Partial<Omit<DateMark, 'id'>>, step?: string) => void
  onPickAsset: () => void
}

const SPOTS = [
  ['左上', 0.25, 0.25], ['上方', 0.5, 0.25], ['右上', 0.75, 0.25],
  ['左側', 0.25, 0.5], ['置中', 0.5, 0.5], ['右側', 0.75, 0.5],
  ['左下', 0.25, 0.75], ['下方', 0.5, 0.75], ['右下', 0.75, 0.75],
] as const

const percent = (v: number) => Math.round(v * 100)

export function MarkForm({ mark, asset, arrangement, isPrimary, around, onChange, onPickAsset }: Props) {
  const typing = useRef(0)
  const labelId = useId()
  const { size, position, color } = mark
  const tintable = asset?.source === 'builtin' && asset.tintable === true
  const unused =
    arrangement?.mode === 'side-by-side'
      ? '目前是「並排」排列，位置由排列決定；改回「重疊」後才會使用。'
      : arrangement?.mode === 'primary-secondary' && !isPrimary
        ? '目前是「主次」排列，次要標記固定放在角落；位置只在它是主要標記或「重疊」排列時使用。'
        : null

  return (
    <div className="dm-form">
      <fieldset className="dm-group">
        <legend>圖案</legend>
        {mark.asset ? (
          <p>{asset ? asset.name : <span className="dm-warn">找不到這個素材（可能已刪除）。可以更換素材，或移除這個標記。</span>}</p>
        ) : (
          <p className="cal-tools__hint">這是文字標記，沒有圖案。</p>
        )}
        <div className="dm-actions">
          <button type="button" className="btn btn-secondary" onClick={onPickAsset}>
            {mark.asset ? '更換素材' : '加上素材圖案'}
          </button>
          {mark.asset && mark.label.trim() && (
            <button type="button" className="btn btn-secondary" onClick={() => onChange({ asset: null, color: { ...color, tint: null } })}>
              移除圖案
            </button>
          )}
        </div>
        {mark.asset &&
          (tintable ? (
            <ColorField label="圖案顏色" value={color.tint} fallback="#55434d" fallbackName="使用原色" onChange={(tint, g) => onChange({ color: { ...color, tint } }, `tint:${g}`)} />
          ) : (
            asset && <p className="cal-tools__hint">這個素材保留原本的顏色。只有單色線條素材可以改色。</p>
          ))}
      </fieldset>

      <fieldset className="dm-group">
        <legend id={labelId}>文字</legend>
        <textarea
          className="cal-announce__input dm-text"
          aria-labelledby={labelId}
          rows={2}
          value={mark.label}
          placeholder="可留空"
          onFocus={() => {
            typing.current = Date.now()
          }}
          onChange={(e) => {
            // A mark with no artwork needs its words; keep the last ones instead of an empty mark.
            if (mark.asset === null && !e.target.value.trim()) return
            onChange({ label: e.target.value }, `label:${typing.current}`)
          }}
        />
        <p className="cal-tools__hint">文字不會被裁短；放不下時會自動縮小，建議 6 個字以內。{mark.asset === null && '文字標記至少要保留一個字。'}</p>
        {mark.label && (
          <>
            <ColorField label="文字顏色" value={color.text} fallback={around.theme.text} fallbackName="跟隨主題" onChange={(text, g) => onChange({ color: { ...color, text } }, `text:${g}`)} />
            <TextContrast mark={mark} around={around} />
          </>
        )}
      </fieldset>

      <fieldset className="dm-group">
        <legend>大小與透明度</legend>
        <Slider label="大小" unit="%" min={10} max={200} step={5} value={percent(Math.max(size.width, size.height))} onChange={(v, g) => {
          const scale = v / 100 / Math.max(size.width, size.height)
          onChange({ size: { width: Math.max(0.01, size.width * scale), height: Math.max(0.01, size.height * scale) } }, `size:${g}`)
        }} />
        <details className="dm-more">
          <summary>分別調整寬與高</summary>
          <p className="cal-tools__hint">調整的是放置範圍；圖案會保持原本比例，不會變形。</p>
          <Slider label="寬度" unit="%" min={10} max={200} step={5} value={percent(size.width)} onChange={(v, g) => onChange({ size: { ...size, width: v / 100 } }, `width:${g}`)} />
          <Slider label="高度" unit="%" min={10} max={200} step={5} value={percent(size.height)} onChange={(v, g) => onChange({ size: { ...size, height: v / 100 } }, `height:${g}`)} />
        </details>
        <Slider label="旋轉" unit="°" min={-180} max={180} step={5} value={mark.rotation} onChange={(v, g) => onChange({ rotation: v }, `rotation:${g}`)} />
        <Slider label="不透明度" unit="%" min={0} max={100} step={5} value={percent(mark.opacity)} onChange={(v, g) => onChange({ opacity: v / 100 }, `opacity:${g}`)} />
      </fieldset>

      <fieldset className="dm-group">
        <legend>位置</legend>
        {unused && <p className="cal-tools__hint">{unused}</p>}
        <div className="dm-spots" role="group" aria-label="快速位置">
          {SPOTS.map(([name, x, y]) => (
            <button key={name} type="button" className="cal-chip" aria-pressed={position.x === x && position.y === y} onClick={() => onChange({ position: { x, y } })}>
              {name}
            </button>
          ))}
        </div>
        <Slider label="水平位置" unit="%" min={0} max={100} step={5} value={percent(position.x)} onChange={(v, g) => onChange({ position: { ...position, x: v / 100 } }, `x:${g}`)} />
        <Slider label="垂直位置" unit="%" min={0} max={100} step={5} value={percent(position.y)} onChange={(v, g) => onChange({ position: { ...position, y: v / 100 } }, `y:${g}`)} />
      </fieldset>

      <label className="dm-check">
        <input type="checkbox" checked={mark.visible} onChange={(e) => onChange({ visible: e.target.checked })} />
        顯示這個標記
      </label>
    </div>
  )
}
