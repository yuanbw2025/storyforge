import type { ChatMessage } from '../lib/types'
import type { LangCode } from './catalog'
import { languageOutputConstraint as zh } from './domains/prose-generation/zh-CN.json'
import { languageOutputConstraint as en } from './domains/prose-generation/en.json'
import { languageOutputConstraint as fr } from './domains/prose-generation/fr.json'
import { languageOutputConstraint as de } from './domains/prose-generation/de.json'
import { languageOutputConstraint as it } from './domains/prose-generation/it.json'
import { languageOutputConstraint as es } from './domains/prose-generation/es.json'
import { PROSE_AUTHORING_MESSAGES } from './prose-authoring-source'

export const OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1 = { 'zh-CN': zh, en, fr, de, it, es }
// Retain this original prefix as a witness for saved legacy requests.
export const LEGACY_AUTHOR_PRIORITY_WITNESS_V1 = '本轮作者明确指定的篇幅、文风、章节收尾和禁止事项优先于模板默认值'
/** Evidence comes only from actual instruction roles, never the display locale. */
export function promptAuthorPriorityPresentV1(messages: readonly ChatMessage[]): boolean {
  const witnesses = Object.values(PROSE_AUTHORING_MESSAGES).map(catalog => catalog.authorPriority)
  return messages.some(message => (message.role === 'system' || message.role === 'user')
    && (message.content.includes(LEGACY_AUTHOR_PRIORITY_WITNESS_V1) || witnesses.some(text => message.content.includes(text))))
}
export function promptOutputConstraintLocalesV1(messages: readonly ChatMessage[]): LangCode[] {
  const instructions = messages.filter(message => message.role === 'system' || message.role === 'user').map(message => message.content)
  return (Object.entries(OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1) as Array<[LangCode, string]>).filter(([, constraint]) => instructions.some(content => content.includes(constraint))).map(([locale]) => locale)
}
