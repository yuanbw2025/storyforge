import type { LangCode } from '../../i18n/catalog'
import { LocalizedMessageError } from '../../i18n/message-error'
import { masterGenerationTranslator, type MasterGenerationKey } from '../../i18n/master-generation'
import source from '../../i18n/domains/master-generation/zh-CN.json'
import worldSource from '../../i18n/domains/world-field-generation/zh-CN.json'
import { worldFieldGenerationTranslator, type WorldFieldGenerationKey } from '../../i18n/world-field-generation'
import { buildAgentSkillInputGuidanceV1, type AgentSkillDefinitionV1 } from './skill-registry'
import type { AgentContextInputStateEvidenceV1 } from './context-policy'

const POLICY_KEYS = {
  'character.create': { empty: 'policyCharacterEmpty', partial: 'policyCharacterPartial', complete: 'policyCharacterComplete' },
  'world-origin.story-core': { empty: 'policyStoryEmpty', partial: 'policyStoryPartial', complete: 'policyStoryComplete' },
  'inspiration.reverse': { empty: 'policyInspirationEmpty', partial: 'policyInspirationPartial', complete: 'policyInspirationComplete' },
  'inspiration.prepare': { empty: 'policyInspirationEmpty', partial: 'policyInspirationPartial', complete: 'policyInspirationComplete' },
} as const satisfies Record<string, Record<'empty' | 'partial' | 'complete', MasterGenerationKey>>

/** Presentation must match the real registered policy. Translations never
 * select handling, add sources or relax the original input contract. */
export function buildCoreSkillInputGuidanceV1(skill: AgentSkillDefinitionV1, state: AgentContextInputStateEvidenceV1, locale: LangCode): string {
  if (locale === 'zh-CN') return buildAgentSkillInputGuidanceV1(skill, state)
  const t = masterGenerationTranslator(locale), policy = skill.inputPolicy.states[state.state]
  if (!policy || policy.handling !== state.handling) throw new LocalizedMessageError(locale, 'common.unavailable', undefined, new Error('I18N_CORE_INPUT_POLICY_HANDLING_MISMATCH'))
  const keys = Object.prototype.hasOwnProperty.call(POLICY_KEYS, skill.id) ? POLICY_KEYS[skill.id as keyof typeof POLICY_KEYS] : undefined
  const key = keys?.[state.state]
  const worldKey = ('policy_' + state.state) as WorldFieldGenerationKey
  const world = skill.id === 'world-origin.worldview-field'
  if (world ? worldSource[worldKey] !== policy.instruction : !key || source[key] !== policy.instruction) throw new LocalizedMessageError(locale, 'common.unavailable', undefined, new Error('I18N_CORE_INPUT_POLICY_UNAVAILABLE'))
  const list = (values: readonly string[]) => values.length ? values.join(t('inputSeparator')) : t('inputNone')
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [
    t('inputHeader', { state: state.state, handling: state.handling }), world ? worldFieldGenerationTranslator(locale)(worldKey) : t(key!),
    t('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [t('inputDegraded', { sources: list(degraded) })] : []),
  ].join('\n')
}
