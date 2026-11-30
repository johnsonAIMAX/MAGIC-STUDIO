import type { ReactNode } from 'react'
import { BrandLogo, BrandMark } from '../components/BrandLogo'
import { ThemeToggle } from '../components/ThemeToggle'
import { useTheme } from '../theme'
import './BrandPreview.css'

type Swatch = {
  name: string
  en: string
  token: string
  role: string
  /** Name to show in the dark theme when the colour family changes. */
  dark?: { name: string; en: string }
}

const SWATCHES: Swatch[] = [
  { name: '奶油白', en: 'Cream', token: '--color-bg', role: '頁面背景', dark: { name: '深炭灰', en: 'Charcoal' } },
  { name: '鼠尾草綠', en: 'Sage', token: '--color-sage', role: '輔助色' },
  { name: '霧玫瑰', en: 'Dusty Rose', token: '--color-rose', role: '輔助色' },
  { name: '陶土橘', en: 'Terracotta', token: '--color-accent', role: '主要強調' },
  { name: '咖啡棕', en: 'Coffee', token: '--color-text', role: '主要文字', dark: { name: '暖象牙', en: 'Warm Ivory' } },
  { name: '暖灰', en: 'Warm Gray', token: '--color-text-secondary', role: '次要文字', dark: { name: '淺暖灰', en: 'Light Warm Gray' } },
]

const SURFACES = [
  { token: '--color-bg', label: 'Background' },
  { token: '--color-surface', label: 'Surface' },
  { token: '--color-surface-elevated', label: 'Elevated' },
  { token: '--color-surface-sunken', label: 'Sunken' },
] as const

function readToken(token: string) {
  return getComputedStyle(document.documentElement).getPropertyValue(token).trim().toUpperCase()
}

export function BrandPreview() {
  const { theme, toggleTheme } = useTheme()
  // useTheme sets data-theme before re-rendering, so reading here always reflects the active theme
  // and the labels never drift from the CSS.
  const values: Record<string, string> = Object.fromEntries(
    [...SWATCHES, ...SURFACES].map((s) => [s.token, readToken(s.token)]),
  )

  return (
    <div className="bp">
      <header className="bp-bar">
        <div className="bp-bar__brand">
          <BrandMark size={28} />
          <span className="bp-bar__name">MAGIC STUDIO</span>
        </div>
        <ThemeToggle theme={theme} onToggle={toggleTheme} />
      </header>

      <main className="bp-main">
        <section className="bp-hero surface-elevated" aria-labelledby="bp-title">
          <h1 id="bp-title" className="t-label bp-hero__eyebrow">
            Brand Identity · 品牌識別系統
          </h1>
          <BrandLogo />
        </section>

        <section className="bp-section" aria-labelledby="sec-mark">
          <div className="bp-section__head">
            <p className="t-label">01 — Symbol</p>
            <h2 id="sec-mark" className="t-heading">靈感星芒</h2>
            <p className="t-body bp-muted">
              四道光芒象徵靈感乍現的瞬間；縱向略長，如一道柔和的光。中心留白是被照亮的那一刻，右上的小點是落下的火花——想法成為作品的起點。
            </p>
          </div>
          <div className="bp-scale surface">
            {[96, 48, 32, 24, 16].map((s) => (
              <figure key={s} className="bp-scale__item">
                <BrandMark size={s} />
                <figcaption className="t-label">{s}px</figcaption>
              </figure>
            ))}
          </div>
        </section>

        <section className="bp-section" aria-labelledby="sec-color">
          <div className="bp-section__head">
            <p className="t-label">02 — Color</p>
            <h2 id="sec-color" className="t-heading">品牌色彩</h2>
          </div>
          <ul className="bp-swatches">
            {SWATCHES.map((s) => {
              const label = theme === 'dark' && s.dark ? s.dark : s
              return (
              <li key={s.token} className="bp-swatch surface">
                <span className="bp-swatch__chip" style={{ background: `var(${s.token})` }} />
                <span className="bp-swatch__meta">
                  <span className="bp-swatch__name">
                    {label.name} <span className="bp-muted">{label.en}</span>
                  </span>
                  <span className="t-label">{s.role}</span>
                  <code className="bp-code">
                    {s.token} · {values[s.token]}
                  </code>
                </span>
              </li>
              )
            })}
          </ul>
        </section>

        <section className="bp-section" aria-labelledby="sec-type">
          <div className="bp-section__head">
            <p className="t-label">03 — Typography</p>
            <h2 id="sec-type" className="t-heading">字體系統</h2>
          </div>
          <div className="bp-type surface">
            <TypeRow name="Wordmark" spec="Serif · 500 · 0.18em">
              <span className="t-wordmark">MAGIC STUDIO</span>
            </TypeRow>
            <TypeRow name="Slogan" spec="Sans · 400 · 0.24em">
              <span className="t-slogan">讓每一個魔法，都成為作品。</span>
            </TypeRow>
            <TypeRow name="Heading" spec="Sans · 600">
              <span className="t-heading">把靈感，安靜地做好</span>
            </TypeRow>
            <TypeRow name="Body" spec="Sans · 400 · 1.85">
              <p className="t-body">
                我們相信好的作品來自專注與耐心。從一個念頭到一件完成的創作，每一步都值得被細心對待。
              </p>
            </TypeRow>
            <TypeRow name="Label" spec="Sans · 500 · 0.14em">
              <span className="t-label">Studio Notes · 工作室筆記</span>
            </TypeRow>
          </div>
        </section>

        <section className="bp-section" aria-labelledby="sec-btn">
          <div className="bp-section__head">
            <p className="t-label">04 — Buttons</p>
            <h2 id="sec-btn" className="t-heading">按鈕</h2>
          </div>
          <div className="bp-buttons surface">
            <button type="button" className="btn btn-primary">開始創作</button>
            <button type="button" className="btn btn-secondary">瀏覽作品</button>
            <button type="button" className="btn btn-primary" disabled>
              尚未開放
            </button>
          </div>
        </section>

        <section className="bp-section" aria-labelledby="sec-surface">
          <div className="bp-section__head">
            <p className="t-label">05 — Surfaces</p>
            <h2 id="sec-surface" className="t-heading">層次與卡片</h2>
          </div>
          <div className="bp-layers">
            {SURFACES.map((s) => (
              <div key={s.token} className="bp-layer" style={{ background: `var(${s.token})` }}>
                <span className="t-label">{s.label}</span>
                <code className="bp-code">{values[s.token]}</code>
              </div>
            ))}
          </div>
          <div className="bp-cards">
            <article className="bp-card surface-elevated">
              <span className="bp-tag bp-tag--sage">插畫</span>
              <h3 className="t-subheading">晨光裡的植物圖鑑</h3>
              <p className="t-body bp-muted">以水彩記錄窗邊植物的四季變化。</p>
              <button type="button" className="btn btn-secondary bp-card__action">查看作品</button>
            </article>
            <article className="bp-card surface-elevated">
              <span className="bp-tag bp-tag--rose">手作</span>
              <h3 className="t-subheading">陶土與溫度</h3>
              <p className="t-body bp-muted">一系列以手捏陶為主題的小型創作。</p>
              <button type="button" className="btn btn-secondary bp-card__action">查看作品</button>
            </article>
            <article className="bp-card surface">
              <span className="bp-tag bp-tag--terracotta">工作坊</span>
              <h3 className="t-subheading">週末創作時光</h3>
              <p className="t-body bp-muted">平面卡片：使用 Surface 與邊框，不帶陰影。</p>
              <button type="button" className="btn btn-primary bp-card__action">了解更多</button>
            </article>
          </div>
        </section>
      </main>

      <footer className="bp-footer">
        <BrandMark size={20} />
        <span className="t-label">MAGIC STUDIO · Brand Preview · Chapter 01-A</span>
      </footer>
    </div>
  )
}

function TypeRow({ name, spec, children }: { name: string; spec: string; children: ReactNode }) {
  return (
    <div className="bp-type__row">
      <div className="bp-type__meta">
        <span className="t-label">{name}</span>
        <span className="bp-code">{spec}</span>
      </div>
      <div className="bp-type__sample">{children}</div>
    </div>
  )
}
