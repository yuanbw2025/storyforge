import type { ChatMessage } from '../lib/types'
import type { LangCode } from './catalog'
import { masterGenerationTranslator } from './master-generation'

export interface MasterPlannerMessageInputV1 {
  readOnlyDiscussion: boolean
  planningOnly: boolean
  freeDiscussion: boolean
  request: string
  conversationText: string
  pendingCandidateText: string
  status: { ok: boolean; content: string }
  discussionSource?: string
  referenceContent?: string | null
}
/** Complete host instructions and wrappers use the captured locale. Supplied
 * author text, context and quotes stay literal. This pure formatter performs
 * no reads, model calls, task admission or formal writes. */
export function buildMasterPlannerMessagesV1(locale: LangCode, input: MasterPlannerMessageInputV1): ChatMessage[] {
  const t = masterGenerationTranslator(locale)
  const example = JSON.stringify({
    summary: t('plannerExampleSummary'),
    tasks: [{ id: t('plannerExampleId'), agentId: 'world-origin|character|inspiration|outline|prose', instruction: t('plannerExampleInstruction'), dependsOn: [] }],
  })
  const messages: ChatMessage[] = [{
    role: 'system',
    content: (input.readOnlyDiscussion ? t('readOnlyIntro') : '') + (input.planningOnly ? t('planningIntro') : '') + t('plannerSystem', { example }),
  }, {
    role: 'user',
    content: t('plannerUser', { conversation: input.conversationText, pending: input.readOnlyDiscussion ? input.pendingCandidateText : '', status: input.status.ok ? input.status.content : t('statusUnavailable'), request: input.request }),
  }]
  if (input.freeDiscussion) {
    messages[0].content = t('freeSystem')
    messages[1].content += t('freeReference', { source: input.discussionSource ?? 'none', reference: input.referenceContent ?? t('freeReferenceDefault'), pending: input.pendingCandidateText })
  }
  return messages
}
