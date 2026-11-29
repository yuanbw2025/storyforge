import type { ChatMessage } from '../lib/types'
import type { LangCode } from './catalog'
import { languageOutputConstraint as zh } from './domains/prose-generation/zh-CN.json'
import { languageOutputConstraint as en } from './domains/prose-generation/en.json'
import { languageOutputConstraint as fr } from './domains/prose-generation/fr.json'
import { languageOutputConstraint as de } from './domains/prose-generation/de.json'
import { languageOutputConstraint as it } from './domains/prose-generation/it.json'
import { languageOutputConstraint as es } from './domains/prose-generation/es.json'

export const OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1 = { 'zh-CN': zh, en, fr, de, it, es }
// Exact witness for the existing legacy chapter adapter, not a new instruction
// or a claim about messages without this text. Its producer still needs the
// full legacy-adapter language migration recorded in the construction ledger.
export const LEGACY_AUTHOR_PRIORITY_WITNESS_V1 = '本轮作者明确指定的篇幅、文风、章节收尾和禁止事项优先于模板默认值'
export function promptOutputConstraintLocalesV1(messages: readonly ChatMessage[]): LangCode[] {
  const instructions = messages.filter(message => message.role === 'system' || message.role === 'user').map(message => message.content)
  return (Object.entries(OUTPUT_LANGUAGE_CONSTRAINT_WITNESSES_V1) as Array<[LangCode, string]>).filter(([, constraint]) => instructions.some(content => content.includes(constraint))).map(([locale]) => locale)
}
