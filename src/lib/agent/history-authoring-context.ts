import { HistoryGuardErrorV1 } from '../history/guard-errors'
import type { HistoryAuthorScopeV1 } from '../types/history'
import type { LangCode } from '../../i18n/catalog'
import { prepareHistoryGenerationLocale, historyGenerationTranslator } from '../../i18n/history-generation'
import type { AIConfig } from '../types'
import type { History, HistoricalTimelineEvent, HistoricalKeyword } from '../types/history'
import { readOwnedRows } from '../workspace/scope'
import { canonRowResourceKeysV1 } from '../context-gateway/canon-provider'
import { executeContextGatewayV1 } from '../context-gateway/execution'
import { assembleContextGatewayPacketV1, projectContextGatewayInputStateV1, contextGatewayInputStateSourceKeysV1 } from './context-gateway-input'
import { attachAgentContextInputStateV1, evidenceFromContextResult, resolveAgentContextPolicy, type AgentContextProfile } from './context-policy'
import type { AgentSkillDefinitionV1 } from './skill-registry'

/** Resource identities are resolved here; only the registered Canon Gateway
 * renders formal content. The UI and individual history actions never splice DB text. */
export async function prepareHistoryAuthoringContextV1(input: {
  scope: HistoryAuthorScopeV1; worldGroupId: number | null; skill: AgentSkillDefinitionV1; config: AIConfig
  locale?: LangCode; label: string; authorRequest: string; includeKeywords?: boolean; profile?: AgentContextProfile; signal?: AbortSignal
}) {
  input = { ...input, scope: { ...input.scope } }
  const locale = input.locale === undefined ? 'zh-CN' : input.locale
  await prepareHistoryGenerationLocale(locale)
  const t = historyGenerationTranslator(locale)
  const profile = input.profile ?? 'balanced', policy = resolveAgentContextPolicy(input.skill.contextTaskKind, profile)
  const [historyRows, eventRows, keywordRows] = await Promise.all([
    readOwnedRows<History>(input.scope, 'histories', { owner: 'world' }),
    readOwnedRows<HistoricalTimelineEvent>(input.scope, 'historicalTimelineEvents', { owner: 'world' }),
    input.includeKeywords ? readOwnedRows<HistoricalKeyword>(input.scope, 'historicalKeywords', { owner: 'world' }) : Promise.resolve([]),
  ])
  const histories = historyRows.filter(row => (row.worldGroupId ?? null) === input.worldGroupId)
  if (histories.length > 1) throw new HistoryGuardErrorV1('contextOverviewNotUnique')
  const resources = await Promise.all([
    ...histories.map(row => canonRowResourceKeysV1('histories', { ...row })),
    ...eventRows.filter(row => (row.worldGroupId ?? null) === input.worldGroupId).map(row => canonRowResourceKeysV1('historicalTimelineEvents', { ...row })),
    ...keywordRows.filter(row => (row.worldGroupId ?? null) === input.worldGroupId).map(row => canonRowResourceKeysV1('historicalKeywords', { ...row })),
  ])
  const mandatory = resources.map(item => { if (!item.record) throw new HistoryGuardErrorV1('contextUnverifiableIdentity'); return item.record })
  const contextGatewayExecution = await executeContextGatewayV1({ locale, skill: input.skill, modelConfig: input.config, scope: input.scope, worldGroupId: input.worldGroupId,
    query: t('query', { label: input.label, request: input.authorRequest }),
    mandatoryResourceKeys: mandatory, mandatoryFullResourceKeys: mandatory, targetResourceKeys: histories.length ? [mandatory[0]] : [],
    budgetTokens: Math.min(policy.maxInputTokens, input.skill.contextGateway!.maxRetrievedTokens), additionalReadsEnabled: false, signal: input.signal })
  const assembled = assembleContextGatewayPacketV1(contextGatewayExecution, contextGatewayExecution.modelBudget?.inputBudget ?? policy.maxInputTokens)
  const state = projectContextGatewayInputStateV1(input.skill, contextGatewayExecution, assembled)
  const contextEvidence = attachAgentContextInputStateV1(evidenceFromContextResult(profile, assembled), state)
  contextEvidence.inputStateSourceKeys = contextGatewayInputStateSourceKeysV1(input.skill, contextGatewayExecution)
  return { assembled, state, contextEvidence, contextGatewayExecution }
}
