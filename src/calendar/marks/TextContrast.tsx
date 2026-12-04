/* Says where a mark's words will be hard to read. It never changes the colour. */
import type { DateMark } from '../dateMarks/mark.ts'
import type { Status } from '../model.ts'
import { textWarnings, type TextWarning } from '../render/contrast.ts'
import type { PosterTheme } from '../themes/theme.ts'

const PLACE: Record<TextWarning['where'], string> = { poster: '匯出的月曆', light: '淺色介面的月曆格', dark: '深色介面的月曆格' }

export type TextSurroundings = { theme: PosterTheme; statuses: Status[] }

export function TextContrast({ mark, around }: { mark: DateMark; around: TextSurroundings }) {
  const found = textWarnings(mark.color.text, mark.opacity, around.theme, around.statuses)
  if (found.length === 0) return null
  const poster = found.find((w) => w.where === 'poster')
  const screen = found.filter((w) => w.where !== 'poster')
  const list = (warnings: TextWarning[]) => warnings.map((w) => `${PLACE[w.where]}（${w.ratio.toFixed(1)}:1）`).join('、')
  const why = mark.opacity < 1 ? '可提高不透明度' : '可改選較深或較淺的顏色'
  return (
    <div className="dm-contrast" role="status">
      {poster && (
        <p className="dm-warn">
          文字對比不足：在{around.theme.name}主題的{list([poster])}上不易閱讀，建議至少 4.5:1。{why}
          {mark.color.text && '，或改用「跟隨主題」'}。
        </p>
      )}
      {screen.length > 0 && (
        <p className="cal-tools__hint">
          在{list(screen)}上對比較低。{mark.color.text && mark.opacity === 1 && '月曆格會加底色襯托；你選的顏色不會被更改，匯出結果也不受影響。'}
        </p>
      )}
    </div>
  )
}
