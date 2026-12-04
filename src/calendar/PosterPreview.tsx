import { useMemo, useRef, type ReactNode } from 'react'
import { CalendarPoster } from './CalendarPoster'
import type { YearMonth } from './dates'
import { ExportPanel, type ExportOutput } from './ExportPanel'
import { fileName } from './export/files.ts'
import { posterToPdf } from './export/posterPdf.ts'
import { posterToPng } from './export/png.ts'
import { FORMATS, formatOf, ORIENTATION_LABEL, ORIENTATIONS, type FormatId, type Orientation } from './layouts/formats.ts'
import { computeLayout } from './layouts/layout.ts'
import { canvasMeasure } from './layouts/measure.ts'
import { monthKey, monthOf, type CalendarDoc } from './model'
import { posterLegibility } from './render/legibility.ts'
import type { Pictures } from './render/pictures.ts'
import { THEMES, themeOf, type ThemeId } from './themes/theme.ts'

type Props = {
  month: YearMonth
  doc: CalendarDoc
  /** The artwork date marks draw, and whether it is all there. */
  art: { pictures: Pictures; loading: boolean; missing: number }
  format: FormatId
  orientation: Orientation
  onFormat: (f: FormatId) => void
  onOrientation: (o: Orientation) => void
  onTheme: (t: ThemeId) => void
}

function Choice<T extends string>({ name, label, options, value, onChange }: { name: string; label: string; options: [T, ReactNode][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="cal-preview__choice" role="radiogroup" aria-label={label}>
      {options.map(([id, text]) => (
        <label key={id} className="cal-chip" data-checked={value === id || undefined}>
          <input type="radio" name={name} className="visually-hidden" checked={value === id} onChange={() => onChange(id)} />
          {text}
        </label>
      ))}
    </div>
  )
}

/** The poster as it will be exported, in the chosen format and orientation. */
export function PosterPreview({ month, doc, art, format, orientation, onFormat, onOrientation, onTheme }: Props) {
  const { announcement, design } = monthOf(doc, month)
  const measure = useMemo(() => canvasMeasure(themeOf(design.theme).font), [design.theme])
  const layout = useMemo(() => computeLayout({ format, orientation, month, announcement, measure }), [format, orientation, month, announcement, measure])
  const { label, files } = formatOf(format)
  const fitted = layout.announcement
  const frame = useRef<HTMLDivElement>(null)
  const legible = useMemo(() => posterLegibility(layout, doc, art.pictures, measure), [layout, doc, art.pictures, measure])

  const { width, height } = layout
  const isA4 = format === 'a4'
  const millimetres = orientation === 'portrait' ? '210 × 297 mm' : '297 × 210 mm'
  const outputs: ExportOutput[] = [
    {
      kind: 'png',
      fileName: fileName(month, format, orientation, 'png'),
      size: `${width} × ${height}`,
      // A4 files carry their print resolution; screen formats need none.
      make: (svg) => posterToPng(svg, { width, height, dpi: isA4 ? 300 : undefined }),
    },
  ]
  if (isA4) {
    outputs.push({
      kind: 'pdf',
      fileName: fileName(month, format, orientation, 'pdf'),
      size: `A4 ${ORIENTATION_LABEL[orientation]} ${millimetres}`,
      make: (svg) => posterToPdf(svg, { width, height, background: themeOf(design.theme).background, title: `${month.year} 年 ${month.month} 月營業月曆` }),
    })
  }

  return (
    <section className="cal-preview" aria-labelledby="cal-preview-title">
      <h2 id="cal-preview-title" className="t-label">
        版面預覽
      </h2>
      <Choice
        name="cal-theme"
        label={`${month.month} 月主題`}
        options={THEMES.map((t) => [
          t.id,
          <>
            <span className="cal-theme-dot" aria-hidden="true" style={{ background: `linear-gradient(135deg, ${t.background} 50%, ${t.art.primary} 50%)` }} />
            {t.name}
          </>,
        ])}
        value={design.theme}
        onChange={onTheme}
      />
      <Choice name="cal-format" label="版面格式" options={FORMATS.map((f) => [f.id, f.label])} value={format} onChange={onFormat} />
      <Choice name="cal-orientation" label="版面方向" options={ORIENTATIONS.map((o) => [o, ORIENTATION_LABEL[o]])} value={orientation} onChange={onOrientation} />
      <p className="cal-tools__hint cal-preview__size">
        {width} × {height} px・{files}
        {isA4 && `・列印尺寸 ${millimetres}`}
      </p>
      <div className="cal-preview__notes" role="status">
        {fitted?.cut ? (
          <p className="cal-preview__warning">公告過長，部分文字無法顯示在這個版面上，請精簡文字。</p>
        ) : fitted?.small ? (
          <p className="cal-preview__warning">公告文字較多，這個版面已縮小到建議字級以下，手機上可能不易閱讀。</p>
        ) : null}
        {art.missing > 0 && <p className="cal-preview__warning">有日期標記的素材找不到，預覽與匯出的檔案不會包含該圖案。</p>}
        {legible.hidden.length > 0 && (
          <p className="cal-preview__warning">
            {month.month} 月 {legible.hidden.join('、')} 日有標記文字被蓋住或超出日期格。請在「裝飾日期」中調整後再匯出。
          </p>
        )}
        {legible.tiny.length > 0 && (
          <p className="cal-preview__warning">
            {month.month} 月 {legible.tiny.join('、')} 日的標記文字在這個版面上很小，可能看不清楚。可縮短或換行、減少當天標記，或改用其他排列。
          </p>
        )}
        {format === 'ig-story' && orientation === 'landscape' && <p className="cal-tools__hint">限時動態是直式畫面，橫式圖片發布時上下通常會留白。</p>}
      </div>
      <div ref={frame} className="cal-preview__frame" style={{ maxWidth: `calc(75vh * ${layout.width / layout.height})` }}>
        <CalendarPoster layout={layout} doc={doc} design={design} pictures={art.pictures} measure={measure} label={`${month.year} 年 ${month.month} 月月曆預覽，${themeOf(design.theme).name}主題，${label}${ORIENTATION_LABEL[orientation]}`} />
      </div>
      <ExportPanel
        poster={() => frame.current?.querySelector<SVGSVGElement>(':scope > svg') ?? null}
        outputs={outputs}
        blocked={fitted?.cut ? '公告過長，這個版面無法完整顯示。請先精簡公告，再匯出檔案。' : art.loading ? '正在載入日期標記的素材，完成後即可匯出。' : null}
        // `pictures` is renewed whenever artwork arrives, so older files are withdrawn then too.
        version={[doc, art.pictures, monthKey(month), format, orientation]}
      />
    </section>
  )
}
