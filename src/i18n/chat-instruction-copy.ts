import type { LangCode } from './catalog'
import { CHAT_ACTION_INSTRUCTION_KEYS, CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES } from './chat-action-instructions.generated'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

/** Optional metadata of a retained request, never an author-content setting. */
export function chatInstructionLocaleV1(value: unknown): LangCode | undefined {
  if (value === undefined) return undefined
  if (typeof value !== 'string' || !Object.prototype.hasOwnProperty.call(CHAT_RUNTIME_OBJECTIVE_CONTEXT_FRAMES, value)) {
    throw new MessageContractError('I18N_CHAT_INSTRUCTION_LOCALE_INVALID', '', '')
  }
  return value as LangCode
}

/** Only explicit project policy fragments call this reader. Author data is
 * appended separately, after lookup; undefined keeps historical request bytes. */
export function chatOwnedInstructionTextV1(locale: LangCode | undefined, original: string, disclosureChecklist?: string): string {
  if (!original.trim() || locale === undefined || locale === 'zh-CN') return original
  const entry = CHAT_ACTION_INSTRUCTION_KEYS.get(messageCatalogSourceHash(original))
  if (!entry || (entry.parameter && (entry.parameter !== 'disclosureChecklist' || disclosureChecklist === undefined))) throw new MessageContractError('I18N_CHAT_INSTRUCTION_UNKNOWN', locale, '')
  return entry.read(locale, disclosureChecklist ?? '')
}
