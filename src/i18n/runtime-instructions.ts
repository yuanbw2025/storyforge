import type { LangCode } from './catalog'
import { runtimeInstructionPartsV1, type RuntimeInstructionInputV1 } from '../lib/character-interaction/runtime-instructions'
import { CHAT_ACTION_INSTRUCTION_KEYS, CHAT_INSTRUCTION_AUDIENCE_TOKEN, CHAT_INSTRUCTION_WIRE_TOKEN } from './chat-action-instructions.generated'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

/** Project policy only. Author context stays in the caller's original message;
 * audience identities and the schema enter after native resource lookup. */
export function runtimeInstructionTextV1(locale: LangCode, input: RuntimeInstructionInputV1): string {
  if (locale === 'zh-CN') return runtimeInstructionPartsV1(input).join('\n')
  return runtimeInstructionPartsV1({...input, audience: [CHAT_INSTRUCTION_AUDIENCE_TOKEN], wireExample: CHAT_INSTRUCTION_WIRE_TOKEN})
    .map(part => {
      if (!part.trim()) return part
      const entry = CHAT_ACTION_INSTRUCTION_KEYS.get(messageCatalogSourceHash(part))
      if (!entry || entry.parameter === 'disclosureChecklist') throw new MessageContractError('I18N_CHAT_INSTRUCTION_UNKNOWN', locale, '')
      return entry.read(locale, entry.parameter === 'audience' ? JSON.stringify(input.audience ?? []) : input.wireExample)
    }).join('\n')
}
