import type { LangCode } from './catalog'
import { formatMessage } from './message-contract.mjs'
import catalog from './shared-error-copy.json'

export function sharedErrorCopy(locale: LangCode, key: keyof typeof catalog.messages['zh-CN']): string {
  return formatMessage(locale, key, catalog.messages[locale]?.[key])
}
