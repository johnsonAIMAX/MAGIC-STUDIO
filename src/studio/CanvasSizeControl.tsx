import { CANVAS_PRESETS, ratioLabel, type CanvasSize, type CanvasSizeState } from './canvasSize'

/** A small outline of the ratio, at most 18px on its long side. */
function RatioShape({ size, dashed }: { size: CanvasSize; dashed?: boolean }) {
  const r = size.width / size.height
  const w = r >= 1 ? 18 : Math.max(6, 18 * r)
  const h = r >= 1 ? Math.max(6, 18 / r) : 18
  return <span className="size-chip__shape" data-dashed={dashed || undefined} style={{ width: w, height: h }} />
}

export function CanvasSizeControl({ state }: { state: CanvasSizeState }) {
  const { choice, size, draft, errors, selectPreset, selectCustom, beginTyping, updateDraft } = state
  const hasError = Boolean(errors.width || errors.height)
  const preset = CANVAS_PRESETS.find((p) => p.id === choice)

  return (
    <section className="studio-size" aria-labelledby="size-title">
      <h2 id="size-title" className="t-label studio-size__title">
        畫布尺寸
      </h2>
      {/* Current output size. Shown in the desktop side panel; on mobile the canvas badge says the same. */}
      <p className="size-summary">
        <span className="size-summary__dims">
          {size.width} × {size.height} px
        </span>
        <span className="size-summary__ratio">
          比例 {ratioLabel(size)} · {preset ? preset.name : '自訂'}
        </span>
      </p>
      <div className="size-presets" role="radiogroup" aria-label="畫布比例">
        {CANVAS_PRESETS.map((p) => (
          <label
            key={p.id}
            className="size-chip"
            data-checked={choice === p.id || undefined}
            title={`${p.ratio} ${p.name}（${p.size.width} × ${p.size.height} px）`}
          >
            <input
              type="radio"
              name="canvas-size"
              className="visually-hidden"
              checked={choice === p.id}
              onChange={() => selectPreset(p.id)}
            />
            <RatioShape size={p.size} />
            <span className="size-chip__ratio">{p.ratio}</span>
            <span className="size-chip__name">{p.name}</span>
          </label>
        ))}
        <label className="size-chip" data-checked={choice === 'custom' || undefined} title="自訂寬度與高度">
          <input
            type="radio"
            name="canvas-size"
            className="visually-hidden"
            checked={choice === 'custom'}
            onChange={selectCustom}
          />
          <RatioShape size={choice === 'custom' ? size : { width: 1, height: 1 }} dashed />
          <span className="size-chip__ratio">自訂</span>
          <span className="size-chip__name">尺寸</span>
        </label>
      </div>

      {choice === 'custom' && draft && (
        <div className="size-custom">
          <div className="size-custom__fields">
            <label className="size-field">
              <span className="size-field__label">寬</span>
              <input
                className="size-field__input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={draft.width}
                aria-label="畫布寬度（像素）"
                aria-invalid={errors.width ? true : undefined}
                aria-describedby={errors.width ? 'size-error-width' : undefined}
                onFocus={beginTyping}
                onChange={(e) => updateDraft('width', e.target.value)}
              />
              <span className="size-field__unit">px</span>
            </label>
            <span className="size-custom__times" aria-hidden="true">
              ×
            </span>
            <label className="size-field">
              <span className="size-field__label">高</span>
              <input
                className="size-field__input"
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                value={draft.height}
                aria-label="畫布高度（像素）"
                aria-invalid={errors.height ? true : undefined}
                aria-describedby={errors.height ? 'size-error-height' : undefined}
                onFocus={beginTyping}
                onChange={(e) => updateDraft('height', e.target.value)}
              />
              <span className="size-field__unit">px</span>
            </label>
            {!hasError && <span className="size-custom__ratio">比例 {ratioLabel(size)}</span>}
          </div>

          <div aria-live="polite">
            {errors.width && (
              <p id="size-error-width" className="size-error">
                {errors.width}
              </p>
            )}
            {errors.height && (
              <p id="size-error-height" className="size-error">
                {errors.height}
              </p>
            )}
            {hasError && (
              <p className="size-custom__keep">
                畫布維持 {size.width} × {size.height} px，直到輸入有效的數值。
              </p>
            )}
          </div>
        </div>
      )}
    </section>
  )
}
