/* Failures the library reports, each with a message for the user. */
import type { AssetReference } from './references.ts'

export type LibraryErrorCode = 'protected' | 'missing' | 'referenced' | 'invalid' | 'quota' | 'unavailable' | 'storage'

export class LibraryError extends Error {
  readonly code: LibraryErrorCode
  /** For 'referenced': where the asset is still used. */
  readonly references: AssetReference[]

  constructor(code: LibraryErrorCode, message: string, references: AssetReference[] = []) {
    super(message)
    this.name = 'LibraryError'
    this.code = code
    this.references = references
  }
}

export const UNAVAILABLE_MESSAGE = '這個瀏覽器目前無法使用本機儲存空間（例如無痕模式或已停用網站資料）。仍可瀏覽內建素材。'

/** Turns whatever storage threw into a LibraryError. */
export function storageError(cause: unknown): LibraryError {
  if (cause instanceof LibraryError) return cause
  const name = (cause as { name?: unknown } | null)?.name
  if (name === 'QuotaExceededError') return new LibraryError('quota', '裝置儲存空間不足，這次的變更沒有儲存。請刪除不需要的素材或清出空間後再試一次。')
  if (name === 'SecurityError' || name === 'InvalidStateError') return new LibraryError('unavailable', UNAVAILABLE_MESSAGE)
  return new LibraryError('storage', '無法存取本機儲存空間，這次的變更沒有儲存。請重新整理頁面後再試一次。')
}
