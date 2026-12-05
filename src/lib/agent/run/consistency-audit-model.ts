import { useAIConfigStore } from '../../../stores/ai-config'
import { describeResolvedAIRequestSettingsV1, resolveRequestConfig, type ChatResult } from '../../ai/client'
import { prepareModelCapacityV1 } from '../../ai/model-capacity'
import type { AIConfig } from '../../types'
import { executeRegisteredAIEntryV1 } from '../formal-ai-entry'
import { AgentTeamBudgetTracker } from '../team-budget'
import type { RunDurableConsistencyAuditInputV1 } from './consistency-audit-durable'

export function consistencyAuditModelCategoryV1(mode: RunDurableConsistencyAuditInputV1['mode']) {
  return mode === 'fast' ? 'review.consistency.fast' : 'review.consistency.deep'
}

export async function prepareConsistencyAuditModelV1(input: {
  projectId: number
  mode: RunDurableConsistencyAuditInputV1['mode']
  signal: AbortSignal
  assertBeforeDispatch?: (config: AIConfig) => Promise<void>
}) {
  const { projectId, mode, signal } = input
  const settings = useAIConfigStore.getState()
  const meta = { category: consistencyAuditModelCategoryV1(mode), projectId,
    contextOverflowPolicy: 'reject' as const, transportRetryPolicy: 'none' as const }
  const resolved = resolveRequestConfig(settings.config, meta)
  const config = await prepareModelCapacityV1(resolved.config)
  const resolution = { ...resolved, config }
  const output = { responseFormat: 'json_object' as const }
  const call: RunDurableConsistencyAuditInputV1['call'] = async messages => {
    const guard = input.assertBeforeDispatch
    const delivery: ChatResult = guard ? { beforeModelDispatch: () => guard(config) } : {}
    const raw = await executeRegisteredAIEntryV1('prose.review.consistency', messages, config, meta, signal, delivery, output, resolution)
    return { raw, completion: delivery.finishReason === 'stop' ? 'complete' : 'incomplete', finishReason: delivery.finishReason }
  }
  return { provider: config.provider, model: config.model, modelConfig: config, requestSettings: describeResolvedAIRequestSettingsV1(resolution, false, output),
    budget: new AgentTeamBudgetTracker(settings.agentTeamBudgetProfile), call }
}
