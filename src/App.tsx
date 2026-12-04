import { useEffect, useRef } from 'react'
import { useCalendarSession } from './calendar/useCalendarSession'
import { AppHeader } from './components/AppHeader'
import { FEATURES } from './features'
import { BrandPreview } from './pages/BrandPreview'
import { CalendarPage } from './pages/CalendarPage'
import { HomePage } from './pages/HomePage'
import { PlaceholderPage } from './pages/PlaceholderPage'
import { StudioPage } from './pages/StudioPage'
import { useRoute, type RoutePath } from './router'
import { useTheme } from './theme'
import './App.css'

const TITLES: Record<RoutePath, string> = {
  '/': 'MAGIC STUDIO',
  '/studio': `${FEATURES.studio.title} · MAGIC STUDIO`,
  '/calendar': `${FEATURES.calendar.title} · MAGIC STUDIO`,
  '/library': `${FEATURES.library.title} · MAGIC STUDIO`,
  '/brand': '品牌識別 · MAGIC STUDIO',
}

/* Every page shares one shell: the same header, menu, sync status and theme toggle. */
function App() {
  const route = useRoute()
  const { theme, toggleTheme } = useTheme()
  const mainRef = useRef<HTMLElement>(null)
  const isFirstRender = useRef(true)
  // Owned here so the calendar keeps its state while the user visits other pages (memory only).
  const calendar = useCalendarSession()

  useEffect(() => {
    document.title = TITLES[route]
  }, [route])

  // An unknown hash renders the homepage; also correct the address bar so it matches.
  useEffect(() => {
    const hash = window.location.hash
    if (route === '/' && hash !== '' && hash !== '#/') {
      window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}#/`)
    }
  }, [route])

  // On navigation: start at the top and move focus to the new page for keyboard and screen-reader users.
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    window.scrollTo(0, 0)
    mainRef.current?.focus({ preventScroll: true })
  }, [route])

  return (
    <div className="app">
      <AppHeader route={route} theme={theme} onToggleTheme={toggleTheme} />
      <main ref={mainRef} tabIndex={-1} className="app__main">
        {route === '/' && <HomePage />}
        {route === '/studio' && <StudioPage />}
        {route === '/calendar' && <CalendarPage session={calendar} />}
        {route === '/library' && <PlaceholderPage feature={FEATURES.library} />}
        {route === '/brand' && <BrandPreview theme={theme} />}
      </main>
    </div>
  )
}

export default App
