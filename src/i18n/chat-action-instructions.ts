import type { LangCode } from './catalog'
import type { InteractionVisibilityView } from '../lib/character-interaction/runtime'
import { chatRuntimeConsolidatedActionPromptV1 } from '../lib/character-interaction/action-instructions'
import { CHAT_ACTION_INSTRUCTION_KEYS, CHAT_INSTRUCTION_AUDIENCE_TOKEN, CHAT_INSTRUCTION_WIRE_TOKEN } from './chat-action-instructions.generated'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

/** Build only project-owned policy with fixed parameter tokens. Historical
 * substitutions finish before lookup; author values never enter that lookup. */
export function chatRuntimeActionInstructionTextV1(locale: LangCode, view: InteractionVisibilityView, audience: readonly string[], wireExample: string, producerVersion: string): string {
  if (locale === 'zh-CN') return chatRuntimeConsolidatedActionPromptV1(view, audience, wireExample, producerVersion)
  const canonical = chatRuntimeConsolidatedActionPromptV1(view, [CHAT_INSTRUCTION_AUDIENCE_TOKEN], CHAT_INSTRUCTION_WIRE_TOKEN, producerVersion)
  return canonical.split('\n').map(line => {
    const entry = CHAT_ACTION_INSTRUCTION_KEYS.get(messageCatalogSourceHash(line))
    if (!entry) throw new MessageContractError('I18N_CHAT_INSTRUCTION_UNKNOWN', locale, '')
    const value = entry.parameter === 'audience' ? JSON.stringify(audience) : wireExample
    return entry.read(locale, value)
  }).join('\n')
}
