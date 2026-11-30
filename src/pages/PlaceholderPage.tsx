import { ArrowLeftIcon } from '../components/icons'
import type { Feature } from '../features'
import { href } from '../router'
import './PlaceholderPage.css'

/* Destination for features that are not built yet. States that plainly, and leads back home. */
export function PlaceholderPage({ feature }: { feature: Feature }) {
  return (
    <div className="placeholder">
      <a href={href('/')} className="back-link">
        <ArrowLeftIcon size={18} />
        返回首頁
      </a>

      <section className="placeholder__card surface-elevated" aria-labelledby="placeholder-title">
        <span className="placeholder__icon">{feature.icon(28)}</span>
        <span className="placeholder__tag">即將推出</span>
        <h1 id="placeholder-title" className="t-heading">
          {feature.title}
        </h1>
        <p className="placeholder__desc">{feature.description}</p>
        <p className="placeholder__note">這個功能正在製作中，完成後就能從首頁直接進入。</p>
        <a href={href('/')} className="btn btn-primary">
          返回首頁
        </a>
      </section>
    </div>
  )
}
