import type { Theme } from '../theme'
import './ThemeToggle.css'

type ThemeToggleProps = {
  theme: Theme
  onToggle: () => void
}

export function ThemeToggle({ theme, onToggle }: ThemeToggleProps) {
  const isDark = theme === 'dark'
  const label = isDark ? '切換為淺色主題' : '切換為深色主題'

  return (
    <button type="button" className="theme-toggle" onClick={onToggle} aria-label={label} title={label}>
      <span className="theme-toggle__track" aria-hidden="true">
        <span className="theme-toggle__thumb">
          {isDark ? (
            // Crescent
            <svg viewBox="0 0 24 24" width="14" height="14">
              <path d="M15.5 3.5a8.5 8.5 0 1 0 5 13.9A7 7 0 0 1 15.5 3.5Z" fill="currentColor" />
            </svg>
          ) : (
            // Sun
            <svg viewBox="0 0 24 24" width="14" height="14">
              <circle cx="12" cy="12" r="4.2" fill="currentColor" />
              <g stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.5 1.5M17.2 17.2l1.5 1.5M5.3 18.7l1.5-1.5M17.2 6.8l1.5-1.5" />
              </g>
            </svg>
          )}
        </span>
      </span>
      <span className="theme-toggle__text" aria-hidden="true">
        {isDark ? '深色' : '淺色'}
      </span>
    </button>
  )
}
