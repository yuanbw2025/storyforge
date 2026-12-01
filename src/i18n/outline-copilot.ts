import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { OUTLINE_COPILOT_CATALOGS, outlineCopilotTranslatorV1 } from './outline-copilot-source'
import { prepareOutlineRequestLocaleV1 } from './outline-request'
import { OUTLINE_REQUEST_CATALOGS, OutlineRequestChangedErrorV1 } from './outline-request-source'
import { prepareNarrativeBriefLocaleV1 } from './narrative-brief'
import { NARRATIVE_BRIEF_CATALOGS } from './narrative-brief-source'
import { translateProseGeneration } from './prose-generation'
import { registeredContextTranslator } from './registered-context'
import { captureWorkGenrePresentationV1 } from './work-intent'
import type { AgentSkillDefinitionV1, buildAgentSkillInputGuidanceV1 } from '../lib/agent/skill-registry'

const DOMAIN = 'domain:outline-copilot'
const service = createMessageDomainLocaleService(DOMAIN, OUTLINE_COPILOT_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => OUTLINE_COPILOT_CATALOGS)
export async function prepareOutlineCopilotLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareNarrativeBriefLocaleV1(locale), prepareOutlineRequestLocaleV1(locale)])
}
export async function captureOutlineCopilotResourcesV1(locale: LangCode) {
  await prepareOutlineCopilotLocaleV1(locale)
  const { getAgentSkillV1 } = await import('../lib/agent/skill-registry')
  return structuredClone({
    messages: OUTLINE_COPILOT_CATALOGS[locale], brief: NARRATIVE_BRIEF_CATALOGS[locale], fixed: OUTLINE_REQUEST_CATALOGS[locale],
    languageConstraint: translateProseGeneration(locale, 'sourceIntegrityConstraint'),
    progressHeading: registeredContextTranslator(locale)('progressHeading', { title: '__OUTLINE_TITLE__' }),
    genrePresentation: captureWorkGenrePresentationV1(locale),
    policies: (['outline.compose', 'outline.volumes', 'outline.chapters'] as const).map(id => getAgentSkillV1(id).inputPolicy),
  })
}
export type OutlineCopilotResourcesV1 = Awaited<ReturnType<typeof captureOutlineCopilotResourcesV1>>
export async function outlineCopilotVersionForResourcesV1(moduleKey: 'outline.volume' | 'outline.chapter', resources: OutlineCopilotResourcesV1): Promise<string> {
  const { hashCanonicalValue } = await import('../lib/agent/run/hash')
  return hashCanonicalValue({ format: 'outline-copilot-instructions-v1', moduleKey, ...resources })
}
export async function captureOutlineCopilotInstructionVersionV1(moduleKey: 'outline.volume' | 'outline.chapter', locale: LangCode): Promise<string> {
  return outlineCopilotVersionForResourcesV1(moduleKey, await captureOutlineCopilotResourcesV1(locale))
}

export function outlineCopilotInputGuidanceV1(locale: LangCode, skill: AgentSkillDefinitionV1,
  state: Parameters<typeof buildAgentSkillInputGuidanceV1>[1], legacy: () => string,
  messages = OUTLINE_COPILOT_CATALOGS[locale],
): string {
  const prefix = skill.id === 'outline.chapters' ? 'chapter' : 'volume'
  const key = ('policy_' + prefix + '_' + state.state) as keyof typeof OUTLINE_COPILOT_CATALOGS['zh-CN']
  const policy = skill.inputPolicy.states[state.state]
  if (!['outline.compose', 'outline.volumes', 'outline.chapters'].includes(skill.id) || !policy
    || policy.handling !== state.handling || policy.instruction !== OUTLINE_COPILOT_CATALOGS['zh-CN'][key]) throw new OutlineRequestChangedErrorV1()
  if (locale === 'zh-CN') return legacy()
  const t = outlineCopilotTranslatorV1(locale, messages), list = (items: readonly string[]) => items.length ? items.join(t('inputSeparator')) : t('none')
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [t('inputHeader', { state: state.state, handling: state.handling }), t(key),
    t('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [t('inputDegraded', { sources: list(degraded) })] : []),
  ].join('\n')
}
