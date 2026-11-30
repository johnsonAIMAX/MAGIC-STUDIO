import { useSyncExternalStore } from 'react'

/*
 * Minimal hash router. Hash URLs (#/studio) work on GitHub Pages without
 * server-side rewrites, and need no extra dependency.
 */
export const ROUTES = ['/', '/studio', '/calendar', '/library', '/brand'] as const
export type RoutePath = (typeof ROUTES)[number]

function isRoute(path: string): path is RoutePath {
  return (ROUTES as readonly string[]).includes(path)
}

function readRoute(): RoutePath {
  const path = window.location.hash.replace(/^#/, '') || '/'
  // Unknown paths fall back to the homepage.
  return isRoute(path) ? path : '/'
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): RoutePath {
  return useSyncExternalStore(subscribe, readRoute)
}

/** href for a route, e.g. href('/studio') → "#/studio". */
export function href(path: RoutePath) {
  return `#${path}`
}
