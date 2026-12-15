import zhProseGeneration from '../../../i18n/domains/prose-generation/zh-CN.json'
import { translateProseGeneration } from '../../../i18n/prose-generation'
import type { LangCode } from '../../../i18n/catalog'
import type { ChatMessage } from '../../types'

export const SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT = zhProseGeneration.languageOutputConstraint

export function appendUserConstraint(messages: ChatMessage[], constraint: string): ChatMessage[] {
  const next = messages.map(message => ({ ...message }))
  const user = [...next].reverse().find(message => message.role === 'user')
  if (user) user.content = `${user.content}\n\n${constraint}`
  return next
}

export function appendSimplifiedChineseOutputConstraint(messages: ChatMessage[]): ChatMessage[] {
  return appendUserConstraint(messages, SIMPLIFIED_CHINESE_OUTPUT_CONSTRAINT)
}

/** New requests use native instructions without imposing an output language.
 * The historical Chinese-only renderer above remains available for frozen readers. */
export function appendLanguageOutputConstraint(messages: ChatMessage[], locale: LangCode, legacyUnboundRequest = false): ChatMessage[] {
  if (legacyUnboundRequest) return appendSimplifiedChineseOutputConstraint(messages)
  if (!messages.some(message => message.role === 'user')) return messages.map(message => ({ ...message }))
  return appendUserConstraint(messages, translateProseGeneration(locale, 'sourceIntegrityConstraint'))
}
