import type { DateMark } from '../dateMarks/mark.ts'

/** What a mark is called in lists and messages. */
export const markName = (mark: DateMark, asset: { name: string } | undefined) => (mark.asset ? (asset?.name ?? '找不到的素材') : `文字「${mark.label.replace(/\n/g, ' ')}」`)
