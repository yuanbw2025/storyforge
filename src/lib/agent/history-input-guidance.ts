import type { LangCode } from '../../i18n/catalog'
import { HistoryGenerationError, historyGenerationTranslator, type HistoryGenerationKey } from '../../i18n/history-generation'
import source from '../../i18n/domains/history-generation/zh-CN.json'
import { buildAgentSkillInputGuidanceV1, type AgentSkillDefinitionV1 } from './skill-registry'
import type { AgentContextInputStateEvidenceV1 } from './context-policy'

const POLICY_KEYS = {
  'world-origin.history-text': ['policyTextPartial', 'policyTextComplete'],
  'world-origin.history-events': ['policyEventsPartial', 'policyEventsComplete'],
  'world-origin.history-event-refine': ['policyEventRefinePartial', 'policyEventRefineComplete'],
  'world-origin.history-keyword-suggestions': ['policySuggestionsPartial', 'policySuggestionsComplete'],
  'world-origin.history-keyword-content': ['policyContentPartial', 'policyContentComplete'],
  'world-origin.history-keyword-refine': ['policyRefinePartial', 'policyRefineComplete'],
} as const satisfies Record<string, readonly HistoryGenerationKey[]>

/** Translate presentation only after checking the exact canonical policy text.
 * Skill identity, handling, source permissions and tool-schema hashes stay intact. */
export function buildHistorySkillInputGuidanceV1(skill: AgentSkillDefinitionV1, state: AgentContextInputStateEvidenceV1, locale: LangCode): string {
  if (locale === 'zh-CN') return buildAgentSkillInputGuidanceV1(skill, state)
  const t = historyGenerationTranslator(locale)
  const policy = skill.inputPolicy.states[state.state]
  if (!policy || policy.handling !== state.handling) throw new HistoryGenerationError(locale, 'errorPolicyHandling')
  const keys = Object.prototype.hasOwnProperty.call(POLICY_KEYS, skill.id) ? POLICY_KEYS[skill.id as keyof typeof POLICY_KEYS] : undefined
  const key = !keys ? undefined : state.state === 'empty' ? 'policyEmpty' : state.state === 'partial' ? keys[0] : state.state === 'complete' ? keys[1] : undefined
  if (!key || source[key] !== policy.instruction) throw new HistoryGenerationError(locale, 'errorPolicyUnavailable')
  const separator = t('inputSeparator'), list = (values: readonly string[]) => values.length ? values.join(separator) : t('inputNone')
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [
    t('inputHeader', { state: state.state, handling: state.handling }),
    t(key),
    t('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [t('inputDegraded', { sources: list(degraded) })] : []),
  ].join('\n')
}
