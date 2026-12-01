import type { LangCode } from './catalog'
import { createMessageDomainLocaleService } from './message-domain'
import { prepareProseGenerationLocale, translateProseGeneration } from './prose-generation'
import type { AgentSkillDefinitionV1, buildAgentSkillInputGuidanceV1 } from '../lib/agent/skill-registry'
import manifest from './catalog-source-hashes.json'
import { prepareOutlineRulesContentLocaleV1, captureOutlineRulesContentV1 } from './outline-rules-content'
import { prepareStructuredOutputRepairLocaleV1 } from './structured-output-repair'
import { outlineRulesRepairResourcesV1 } from './outline-rules-repair'
import { captureOutlineCopilotInstructionVersionV1 } from './outline-copilot'

import { OUTLINE_RULES_GENERATION_CATALOGS, outlineRulesGenerationTranslator, OutlineRulesInstructionErrorV1, outlineRulesCharacterMessageResources, type OutlineRulesGenerationKey } from './outline-rules-generation-source'
export { OUTLINE_RULES_GENERATION_CATALOGS, outlineRulesGenerationTranslator, OutlineRulesInstructionErrorV1, outlineRulesPovLabel, type OutlineRulesGenerationKey } from './outline-rules-generation-source'
const zh = OUTLINE_RULES_GENERATION_CATALOGS['zh-CN']
export type OutlineRulesPromptModuleV1 = 'plot.character-driven' | 'plot.character-revision' | 'rules.generate' | 'outline.volume' | 'outline.chapter'
const DOMAIN = 'domain:outline-rules-generation'
const service = createMessageDomainLocaleService(DOMAIN, zh, { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => OUTLINE_RULES_GENERATION_CATALOGS)
export async function prepareOutlineRulesGenerationLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProseGenerationLocale(locale), prepareOutlineRulesContentLocaleV1(locale), prepareStructuredOutputRepairLocaleV1(locale),
    import('./character-authoring').then(module => module.prepareCharacterAuthoringLocale(locale)),
  ])
}
export async function captureOutlineRulesInstructionVersionV1(moduleKey: OutlineRulesPromptModuleV1, locale: LangCode): Promise<string> {
  if (moduleKey === 'outline.volume' || moduleKey === 'outline.chapter') return captureOutlineCopilotInstructionVersionV1(moduleKey, locale)
  await prepareOutlineRulesGenerationLocale(locale)
  const [{ hashCanonicalValue }, { createSystemFictionElementsV1, SYSTEM_FICTION_ELEMENT_FIELDS }] = await Promise.all([
    import('../lib/agent/run/hash'), import('../lib/prose/system-fiction-contract'),
  ])
  for (const field of SYSTEM_FICTION_ELEMENT_FIELDS) {
    if (zh[('system_' + field.key) as OutlineRulesGenerationKey] !== field.label) throw new OutlineRulesInstructionErrorV1(locale)
  }
  return hashCanonicalValue({ format: 'outline-rules-instructions-v1', moduleKey,
    messages: Object.fromEntries(Object.entries(OUTLINE_RULES_GENERATION_CATALOGS[locale]).filter(([key]) => key !== 'errorInstructionChanged')),
    languageConstraint: translateProseGeneration(locale, 'sourceIntegrityConstraint'),
    systemFictionDefault: createSystemFictionElementsV1(), systemFictionFieldKeys: SYSTEM_FICTION_ELEMENT_FIELDS.map(field => field.key),
    characterMessages: outlineRulesCharacterMessageResources(locale),
    contentMessages: captureOutlineRulesContentV1(locale).messages,
    repairMessages: outlineRulesRepairResourcesV1(locale),
  })
}
export async function assertCurrentOutlineRulesInstructionVersionV1(moduleKey: OutlineRulesPromptModuleV1, locale: LangCode, expected: string): Promise<void> {
  if (await captureOutlineRulesInstructionVersionV1(moduleKey, locale) !== expected) throw new OutlineRulesInstructionErrorV1(locale)
}
const POLICY_PREFIXES = { 'outline.character-driven': 'driven', 'outline.character-revision': 'revision', 'world-origin.creative-rules': 'rules' } as const
export function outlineRulesInputGuidance(locale: LangCode, skill: AgentSkillDefinitionV1,
  state: Parameters<typeof buildAgentSkillInputGuidanceV1>[1], legacy: () => string,
): string {
  const prefix = POLICY_PREFIXES[skill.id as keyof typeof POLICY_PREFIXES]
  const key = ('policy_' + prefix + '_' + state.state) as OutlineRulesGenerationKey, policy = skill.inputPolicy.states[state.state]
  if (!prefix || !policy || policy.handling !== state.handling || zh[key] !== policy.instruction) throw new OutlineRulesInstructionErrorV1(locale)
  if (locale === 'zh-CN') return legacy()
  const t = outlineRulesGenerationTranslator(locale), list = (values: readonly string[]) => values.length ? values.join(t('inputSeparator')) : t('none')
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [t('inputHeader', { state: state.state, handling: state.handling }), t(key),
    t('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [t('inputDegraded', { sources: list(degraded) })] : []),
  ].join('\n')
}
export function explicitCreativeRuleFieldFromRequestV1(request: string): string | undefined {
  const markers = [...new Set(Object.values(OUTLINE_RULES_GENERATION_CATALOGS).map(catalog => catalog.requestMarker))]
  const escaped = markers.map(marker => marker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')
  return new RegExp('(?:' + escaped + ')\\s*=\\s*(writingStyle|atmosphere|specialRequirements|systemFictionElements)\\b', 'i').exec(request)?.[1]
}
