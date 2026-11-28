import type { MessageParams } from './types'
import { formatMessage } from './message-contract.mjs'
import source from './domains/registered-context/zh-CN.json'

export type RegisteredContextKey = keyof typeof source
export type RegisteredContextTranslator = (key: RegisteredContextKey, params?: MessageParams) => string

/** Pure legacy default for shared projections. No preference, loader or app imports. */
export const translateRegisteredContextSource: RegisteredContextTranslator = (key, params) =>
  formatMessage('zh-CN', key, source[key], params)
