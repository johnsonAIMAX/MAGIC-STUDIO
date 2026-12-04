/*
 * The five poster formats, each in portrait and landscape. Sizes are the export sizes in pixels.
 * The social sizes follow common practice; they have not been checked against official Meta or LINE
 * specifications.
 */

export type FormatId = 'a4' | 'ig-feed' | 'ig-story' | 'line' | 'facebook'
export type Orientation = 'portrait' | 'landscape'
export type Size = { width: number; height: number }

export type Format = {
  id: FormatId
  label: string
  /** File types this format will export to. */
  files: string
  sizes: Record<Orientation, Size>
}

export const FORMATS: Format[] = [
  { id: 'a4', label: 'A4 列印', files: 'PDF、PNG', sizes: { portrait: { width: 2480, height: 3508 }, landscape: { width: 3508, height: 2480 } } },
  { id: 'ig-feed', label: 'Instagram 貼文', files: 'PNG', sizes: { portrait: { width: 1080, height: 1350 }, landscape: { width: 1080, height: 864 } } },
  { id: 'ig-story', label: 'Instagram 限時動態', files: 'PNG', sizes: { portrait: { width: 1080, height: 1920 }, landscape: { width: 1920, height: 1080 } } },
  { id: 'line', label: 'LINE 公告', files: 'PNG', sizes: { portrait: { width: 1040, height: 1300 }, landscape: { width: 1040, height: 780 } } },
  { id: 'facebook', label: 'Facebook 貼文', files: 'PNG', sizes: { portrait: { width: 1080, height: 1350 }, landscape: { width: 1350, height: 1080 } } },
]

export const ORIENTATIONS: Orientation[] = ['portrait', 'landscape']
export const ORIENTATION_LABEL: Record<Orientation, string> = { portrait: '直式', landscape: '橫式' }

export const formatOf = (id: FormatId) => FORMATS.find((f) => f.id === id)!
