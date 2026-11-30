import { useState } from 'react'
import { BrandMark, STAR_PATH } from '../components/BrandLogo'
import { ArrowRightIcon } from '../components/icons'
import { FEATURES, type Feature } from '../features'
import { formatEditedTime, loadRecentProjects, type RecentProject } from '../recentProjects'
import { href } from '../router'
import './HomePage.css'

export function HomePage() {
  const studio = FEATURES.studio

  return (
    <div className="home">
      <h1 className="visually-hidden">MAGIC STUDIO 首頁</h1>

      {/* Main feature: the whole card is one link. */}
      <a
        href={href(studio.path)}
        className="home-hero"
        aria-label={`${studio.title}，${studio.description}，開始創作`}
      >
        <span className="home-hero__art">
          <StudioIllustration />
        </span>
        <span className="home-hero__body">
          <span className="t-label" aria-hidden="true">
            Product Studio
          </span>
          <span className="home-hero__title">{studio.title}</span>
          <span className="home-hero__desc">{studio.description}</span>
          <span className="btn btn-primary home-hero__cta">
            開始創作
            <ArrowRightIcon size={18} />
          </span>
        </span>
      </a>

      <section aria-label="更多功能" className="home-features">
        <FeatureCard feature={FEATURES.calendar} tone="calendar" />
        <FeatureCard feature={FEATURES.library} tone="library" />
      </section>

      <RecentProjects />
    </div>
  )
}

function FeatureCard({ feature, tone }: { feature: Feature; tone: 'calendar' | 'library' }) {
  return (
    <a
      href={href(feature.path)}
      className={`feature-card feature-card--${tone}`}
      aria-label={`${feature.title}，${feature.description}`}
    >
      <span className="feature-card__icon">{feature.icon(24)}</span>
      <span className="feature-card__title">{feature.title}</span>
      <span className="feature-card__desc">{feature.description}</span>
      <span className="feature-card__arrow" aria-hidden="true">
        <ArrowRightIcon size={18} />
      </span>
    </a>
  )
}

function RecentProjects() {
  // Read once on mount; nothing on this page can change the list.
  const [projects] = useState<RecentProject[]>(loadRecentProjects)

  return (
    <section className="home-recent" aria-labelledby="recent-title">
      <h2 id="recent-title" className="home-section-title">
        最近的作品
      </h2>

      {projects.length === 0 ? (
        <div className="recent-empty">
          <EmptyFrames />
          <p className="recent-empty__title">還沒有作品</p>
          <p className="recent-empty__text">在商品攝影工作室完成的作品，會依編輯時間出現在這裡。</p>
          <a href={href('/studio')} className="btn btn-secondary">
            開始第一件作品
          </a>
        </div>
      ) : (
        <ul className="recent-list">
          {projects.map((p) => (
            <li key={p.id} className="recent-item">
              <div className="recent-item__thumb">
                {p.thumbnail ? <img src={p.thumbnail} alt="" loading="lazy" /> : <BrandMark size={32} />}
              </div>
              <p className="recent-item__name" title={p.name}>
                {p.name}
              </p>
              <p className="recent-item__time">
                <time dateTime={p.updatedAt} title={new Date(p.updatedAt).toLocaleString('zh-Hant')}>
                  {formatEditedTime(p.updatedAt)}
                </time>
                編輯
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}

/* A product on a pedestal under an arch, lit by the brand star. Decorative. */
function StudioIllustration() {
  return (
    <svg viewBox="0 0 280 200" aria-hidden="true" focusable="false">
      <ellipse cx="140" cy="186" rx="96" ry="6" className="ill-shadow" />
      <path d="M70 186V100a70 70 0 0 1 140 0v86Z" className="ill-arch" />
      <path d="M84 186V102a56 56 0 0 1 112 0v84" className="ill-line" />
      <rect x="92" y="146" width="96" height="40" rx="2" className="ill-pedestal" />
      <ellipse cx="140" cy="146" rx="48" ry="7" className="ill-pedestal-top" />
      <rect x="128" y="52" width="24" height="15" rx="4" className="ill-cap" />
      <rect x="131" y="64" width="18" height="22" rx="4" className="ill-product" />
      <rect x="118" y="82" width="44" height="64" rx="14" className="ill-product" />
      <rect x="126" y="106" width="28" height="18" rx="3" className="ill-label" />
      <rect x="125" y="90" width="4" height="44" rx="2" className="ill-highlight" />
      <path d={STAR_PATH} transform="translate(186 30) scale(0.5)" className="ill-star" />
      <circle cx="96" cy="70" r="2.2" className="ill-spark" />
    </svg>
  )
}

function EmptyFrames() {
  return (
    <svg className="recent-empty__art" viewBox="0 0 120 72" aria-hidden="true" focusable="false">
      <rect x="10" y="14" width="40" height="48" rx="6" className="empty-frame empty-frame--back" />
      <rect x="70" y="14" width="40" height="48" rx="6" className="empty-frame empty-frame--back" />
      <rect x="36" y="6" width="48" height="60" rx="7" className="empty-frame" />
      <path d={STAR_PATH} transform="translate(50 26) scale(0.31)" className="ill-star" />
    </svg>
  )
}
