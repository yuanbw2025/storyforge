import type { AgentTeamBudgetEvidence } from '../lib/agent/team-budget'
import type { WorldviewTaskBudgetEvidenceV2 } from '../lib/agent/run/worldview-field-v2-durable'
import type { MasterSystemMessagePartV1 } from './master-message-presentation'

type BudgetFacts = Pick<AgentTeamBudgetEvidence, 'profile' | 'maxTokens' | 'usedTokens' | 'calls' | 'canonRetries'>
  | Pick<WorldviewTaskBudgetEvidenceV2, 'calls' | 'observedInputTokens' | 'observedOutputTokens'>

/** Snapshot facts already returned by the run. No quota, receipt, generation
 * setting or historical budget formatter is changed by this presentation. */
export function masterBudgetMessagePartsV1(evidence: BudgetFacts): MasterSystemMessagePartV1[] {
  if ('usedTokens' in evidence) return [
    evidence.profile === 'service-capacity'
      ? { key: 'systemBudgetUsed', params: { used: evidence.usedTokens } }
      : { key: 'systemBudgetLimit', params: { used: evidence.usedTokens, limit: evidence.maxTokens } },
    { key: 'systemBudgetCalls', params: { calls: evidence.calls, retries: evidence.canonRetries } },
  ]
  const calls = evidence.calls, input = evidence.observedInputTokens, output = evidence.observedOutputTokens
  if (input === null && output === null) return [{ key: 'systemBudgetMissingBoth', params: { calls } }]
  if (input === null) return [{ key: 'systemBudgetMissingInput', params: { calls, output: output! } }]
  if (output === null) return [{ key: 'systemBudgetMissingOutput', params: { calls, input } }]
  return [{ key: 'systemBudgetReportedBoth', params: { calls, input, output } }]
}
