/* Checks for the details of a user asset, with messages for the user. */
import { LibraryError } from './errors.ts'
import { CATEGORIES, NAME_LIMIT, USAGES, type CategoryId, type Usage } from './types.ts'

const invalid = (message: string): never => {
  throw new LibraryError('invalid', message)
}

export function checkName(name: unknown): string {
  const text = typeof name === 'string' ? name.replace(/\s+/g, ' ').trim() : ''
  if (!text) invalid('請輸入素材名稱。')
  if ([...text].length > NAME_LIMIT) invalid(`素材名稱最多 ${NAME_LIMIT} 個字。`)
  return text
}

/** Known values only, without repeats, in the order the app lists them; at least one. */
function checkTags<T extends string>(input: unknown, all: readonly { id: T }[], empty: string): T[] {
  if (!Array.isArray(input) || input.length === 0) invalid(empty)
  const chosen = input as unknown[]
  if (chosen.some((v) => !all.some((a) => a.id === v))) invalid('含有無法辨識的選項。')
  return all.map((a) => a.id).filter((id) => chosen.includes(id))
}

export const checkCategories = (input: unknown): CategoryId[] => checkTags(input, CATEGORIES, '請至少選擇一個分類。')
export const checkUsage = (input: unknown): Usage[] => checkTags(input, USAGES, '請至少選擇一種用途。')

/** A name suggested by a file name: no extension, kept within the limit. */
export function nameFromFile(fileName: string): string {
  const base = fileName.replace(/\.[^.]*$/, '').replace(/\s+/g, ' ').trim()
  return [...base].slice(0, NAME_LIMIT).join('') || '我的素材'
}
