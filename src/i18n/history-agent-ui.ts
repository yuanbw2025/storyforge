import { displayHistoryUI } from './history-ui'
import type { HistoryUIFailureKey } from './history-ui-failure'
import type { HistoryAgentLegacyFailureKindV1 } from '../lib/history/ui-errors'

export type HistoryAgentNoticeKey = 'laneRecovered' | 'laneAdoptionFrozen' | 'laneUnsafe' | 'laneChecking'
  | 'laneGenerating' | 'lanePersisted' | 'laneAdopting' | 'laneAdopted' | 'laneRejected' | 'laneRejecting' | 'laneAbandoned'
/** Preserve the original hook's message API for callers. Native UI renders
 * the ephemeral identity; neither value is stored in a run or candidate. */
export function historyAgentNotice(notice: HistoryAgentNoticeKey) {
  return { message: displayHistoryUI('zh-CN', notice), notice, failure: null }
}
export const HISTORY_AGENT_FAILURE_KEYS: Record<HistoryAgentLegacyFailureKindV1, HistoryUIFailureKey> = {
  recovery: 'agentRecoveryFailed', generation: 'agentGenerationFailed', adoption: 'agentAdoptionFailed',
  rejection: 'agentRejectionFailed', retry: 'agentRetryFailed', abandon: 'agentAbandonFailed', target: 'operationFailed',
}
