/* Form controls shared by the date mark screens. */
import { useRef, type ReactNode } from 'react'

type SliderProps = {
  label: string
  value: number
  min: number
  max: number
  step?: number
  unit: string
  /** `gesture` is the same for all values of one drag, so they make one undo step. */
  onChange: (value: number, gesture: number) => void
}

export function Slider({ label, value, min, max, step = 1, unit, onChange }: SliderProps) {
  const gesture = useRef(0)
  const next = () => {
    gesture.current = Date.now()
  }
  const set = (v: number) => onChange(Math.max(min, Math.min(max, v)), gesture.current)
  const text = `${Math.round(value)}${unit}`
  return (
    <div className="dm-slider">
      <span className="dm-slider__label">{label}</span>
      <output className="dm-slider__value">{text}</output>
      <button
        type="button"
        className="dm-step"
        aria-label={`${label}減少`}
        disabled={value <= min}
        onClick={() => {
          next()
          set(Math.round(value) - step)
        }}
      >
        −
      </button>
      <input type="range" aria-label={label} aria-valuetext={text} min={min} max={max} step={step} value={value} onPointerDown={next} onChange={(e) => set(Number(e.target.value))} />
      <button
        type="button"
        className="dm-step"
        aria-label={`${label}增加`}
        disabled={value >= max}
        onClick={() => {
          next()
          set(Math.round(value) + step)
        }}
      >
        ＋
      </button>
    </div>
  )
}

export function Segmented<T extends string>({ label, name, options, value, onChange }: { label: string; name: string; options: [T, ReactNode][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="dm-segmented" role="radiogroup" aria-label={label}>
      {options.map(([id, text]) => (
        <label key={id} className="cal-chip" data-checked={value === id || undefined}>
          <input type="radio" name={name} className="visually-hidden" checked={value === id} onChange={() => onChange(id)} />
          {text}
        </label>
      ))}
    </div>
  )
}

/** A colour that may also be left to follow the artwork or theme. */
export function ColorField({ label, value, fallback, fallbackName, onChange }: { label: string; value: string | null; fallback: string; fallbackName: string; onChange: (v: string | null, gesture: number) => void }) {
  const gesture = useRef(0)
  return (
    <div className="dm-color">
      <label className="dm-color__pick">
        <span>{label}</span>
        <input
          type="color"
          value={value ?? fallback}
          onFocus={() => {
            gesture.current = Date.now()
          }}
          onChange={(e) => onChange(e.target.value, gesture.current)}
        />
      </label>
      <button type="button" className="cal-chip dm-color__reset" aria-pressed={value === null} onClick={() => onChange(null, Date.now())}>
        {fallbackName}
      </button>
    </div>
  )
}
