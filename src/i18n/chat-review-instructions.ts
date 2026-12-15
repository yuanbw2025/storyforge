import type { LangCode } from './catalog'
import { chatOwnedInstructionTextV1 } from './chat-instruction-copy'
import { CHAT_REVIEW_DISCLOSURE_TOKEN, chatRuntimeReviewInstructionPartsV1, type ChatRuntimeReviewInstructionInputV1 } from '../lib/character-interaction/review-instructions'
import { chatReviewDisclosureChecklistV1 } from '../lib/character-interaction/narrative-action-prompt'

export function chatRuntimeReviewInstructionTextV1(locale: LangCode, input: ChatRuntimeReviewInstructionInputV1): string {
  if (locale === 'zh-CN') return chatRuntimeReviewInstructionPartsV1(input).join('\n')
  const candidate = input.candidate, options = candidate.kind === 'chat-narrative-options-candidate'
  const actions = candidate.kind === 'chat-narrative-action-candidate' ? [candidate.action] : options ? candidate.options : []
  const checklist = chatReviewDisclosureChecklistV1(actions, options)
  return chatRuntimeReviewInstructionPartsV1({...input, disclosureChecklist: CHAT_REVIEW_DISCLOSURE_TOKEN})
    .map(part => chatOwnedInstructionTextV1(locale, part, checklist)).join('\n')
}
