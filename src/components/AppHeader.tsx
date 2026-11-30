import { useRef, useState, type ReactNode } from 'react'
import { FEATURES } from '../features'
import { href, type RoutePath } from '../router'
import type { Theme } from '../theme'
import { BrandMark } from './BrandLogo'
import { CloseIcon, CloudIcon, HomeIcon, MenuIcon } from './icons'
import { ThemeToggle } from './ThemeToggle'
import './AppHeader.css'

type AppHeaderProps = {
  route: RoutePath
  theme: Theme
  onToggleTheme: () => void
}

const NAV_ITEMS: { path: RoutePath; label: string; icon: ReactNode }[] = [
  { path: '/', label: '首頁', icon: <HomeIcon size={20} /> },
  ...Object.values(FEATURES).map((f) => ({ path: f.path, label: f.title, icon: f.icon(20) })),
  { path: '/brand', label: '品牌識別', icon: <BrandMark size={20} /> },
]

export function AppHeader({ route, theme, onToggleTheme }: AppHeaderProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const [menuOpen, setMenuOpen] = useState(false)

  const openMenu = () => {
    dialogRef.current?.showModal()
    setMenuOpen(true)
  }
  // Update state directly: the dialog's async "close" event is not reliably delivered when
  // a menu link navigates at the same moment, which left aria-expanded stuck at "true".
  // onClose below still covers Escape, which the browser closes on its own.
  const closeMenu = () => {
    dialogRef.current?.close()
    setMenuOpen(false)
  }

  return (
    <header className="app-header">
      <button
        type="button"
        className="icon-btn app-header__menu"
        aria-label="開啟選單"
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        aria-controls="nav-drawer"
        onClick={openMenu}
      >
        <MenuIcon />
      </button>

      <a href={href('/')} className="app-header__brand" aria-label="MAGIC STUDIO 首頁">
        <BrandMark size={24} />
        <span className="app-header__name" aria-hidden="true">
          MAGIC STUDIO
        </span>
      </a>

      <div className="app-header__actions">
        {/* Visual only: cloud sync does not exist yet, so the honest state is "local". */}
        <span className="sync-status" role="img" aria-label="同步狀態：目前僅儲存於本機" title="目前僅儲存於本機">
          <CloudIcon size={16} />
          <span className="sync-status__dot" />
          <span className="sync-status__text" aria-hidden="true">
            本機儲存
          </span>
        </span>
        <ThemeToggle theme={theme} onToggle={onToggleTheme} />
      </div>

      <dialog
        id="nav-drawer"
        ref={dialogRef}
        className="nav-drawer"
        aria-label="主選單"
        // Read the real state: a late "close" event can arrive after the menu was already reopened.
        onClose={() => setMenuOpen(dialogRef.current?.open ?? false)}
        // A click that lands on the dialog element itself is a click on the backdrop.
        onClick={(e) => e.target === e.currentTarget && closeMenu()}
      >
        <div className="nav-drawer__panel">
          <div className="nav-drawer__head">
            <span className="nav-drawer__brand">
              <BrandMark size={22} />
              MAGIC STUDIO
            </span>
            <button type="button" className="icon-btn" aria-label="關閉選單" onClick={closeMenu}>
              <CloseIcon />
            </button>
          </div>

          <nav aria-label="主要">
            <ul className="nav-drawer__list">
              {NAV_ITEMS.map((item, i) => (
                <li key={item.path} className={i === NAV_ITEMS.length - 1 ? 'nav-drawer__item--split' : undefined}>
                  <a
                    href={href(item.path)}
                    className="nav-drawer__link"
                    aria-current={route === item.path ? 'page' : undefined}
                    onClick={closeMenu}
                  >
                    <span className="nav-drawer__icon">{item.icon}</span>
                    {item.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <p className="nav-drawer__foot">讓每一個魔法，都成為作品。</p>
        </div>
      </dialog>
    </header>
  )
}
