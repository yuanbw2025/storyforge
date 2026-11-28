import { formatMessage } from './message-contract.mjs'
import type { MessageParams } from './types'
import source from './domains/world-generation/zh-CN.json'

export type WorldGenerationKey = keyof typeof source
/** Canonical compatibility is independent of global language and application state. */
export function translateWorldGenerationSource(key: WorldGenerationKey, params?: MessageParams): string {
  return formatMessage('zh-CN', key, source[key], params)
}
