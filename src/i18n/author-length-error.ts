import zhAuthorLength from './domains/author-length/zh-CN.json'

export type AuthorLengthErrorKey = Extract<keyof typeof zhAuthorLength, `error${string}`>

/** Stable identity for current-language display. Legacy message bytes remain
 * Chinese for old consumers; only the display layer loads foreign dictionaries. */
export class AuthorLengthError extends Error {
  constructor(readonly key: AuthorLengthErrorKey, readonly cause?: unknown) {
    super(zhAuthorLength[key])
  }
}
