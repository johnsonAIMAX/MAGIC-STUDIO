/*
 * Recent projects source.
 * Nothing creates projects yet, so this is empty until the studio exists.
 * The studio is expected to write here; the homepage only reads.
 */
export type RecentProject = {
  id: string
  name: string
  /** ISO 8601 timestamp of the last edit. */
  updatedAt: string
  /** Image URL for the thumbnail. Optional. */
  thumbnail?: string
}

export const RECENT_PROJECTS_KEY = 'magic-studio-recent-projects'
export const RECENT_PROJECTS_LIMIT = 3

function isRecentProject(value: unknown): value is RecentProject {
  if (typeof value !== 'object' || value === null) return false
  const v = value as Record<string, unknown>
  return (
    typeof v.id === 'string' &&
    typeof v.name === 'string' &&
    typeof v.updatedAt === 'string' &&
    !Number.isNaN(Date.parse(v.updatedAt)) &&
    (v.thumbnail === undefined || typeof v.thumbnail === 'string')
  )
}

/** Returns up to three valid projects, most recently edited first. Never throws. */
export function loadRecentProjects(): RecentProject[] {
  try {
    const raw = localStorage.getItem(RECENT_PROJECTS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(isRecentProject)
      .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt))
      .slice(0, RECENT_PROJECTS_LIMIT)
  } catch {
    return []
  }
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['year', 31_536_000],
  ['month', 2_592_000],
  ['week', 604_800],
  ['day', 86_400],
  ['hour', 3_600],
  ['minute', 60],
]

const relative = new Intl.RelativeTimeFormat('zh-Hant', { numeric: 'auto' })

/** "3 小時前", "昨天", or "剛剛" for anything under a minute. */
export function formatEditedTime(iso: string, now = Date.now()) {
  const seconds = (Date.parse(iso) - now) / 1000
  for (const [unit, size] of UNITS) {
    if (Math.abs(seconds) >= size) return relative.format(Math.round(seconds / size), unit)
  }
  return '剛剛'
}
