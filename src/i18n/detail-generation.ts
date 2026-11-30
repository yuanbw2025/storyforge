import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { DETAIL_GENERATION_CATALOGS, DetailGenerationChangedErrorV1, detailGenerationTranslatorV1, type DetailGenerationMessagesV1 } from './detail-generation-source'
import { prepareNarrativeBriefLocaleV1 } from './narrative-brief'
import { NARRATIVE_BRIEF_CATALOGS, type NarrativeBriefMessagesV1 } from './narrative-brief-source'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from './builtin-prompts'
import { prepareRegisteredContextLocale } from './registered-context'
import { usePromptStore } from '../stores/prompt'
import { hashCanonicalValue } from '../lib/agent/run/hash'
import { getAgentSkillV1, buildAgentSkillInputGuidanceV1 } from '../lib/agent/skill-registry'
import type { PromptTemplate } from '../lib/types'

const DOMAIN = 'domain:detail-generation'
const service = createMessageDomainLocaleService(DOMAIN, DETAIL_GENERATION_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => DETAIL_GENERATION_CATALOGS)
export async function prepareDetailGenerationLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareNarrativeBriefLocaleV1(locale), prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale)])
}
export interface DetailSceneInstructionsV1 {
  locale: LangCode
  template: PromptTemplate
  templateHash: string
  messages: DetailGenerationMessagesV1
  brief: NarrativeBriefMessagesV1
  policy: ReturnType<typeof getAgentSkillV1>['inputPolicy']
  resourceVersion: string
}
async function resources(locale: LangCode) {
  await prepareDetailGenerationLocaleV1(locale)
  return structuredClone({ locale, messages: DETAIL_GENERATION_CATALOGS[locale], brief: NARRATIVE_BRIEF_CATALOGS[locale], policy: getAgentSkillV1('outline.details', 'outline').inputPolicy })
}
function templateContent(template: PromptTemplate) {
  return template.id != null && template.id > 0 ? template : { ...template, createdAt: 0, updatedAt: 0 }
}
/** Select the actual author/builtin template before any asynchronous preparation. */
export async function captureDetailSceneInstructionsV1(locale: LangCode): Promise<DetailSceneInstructionsV1> {
  const original = structuredClone(usePromptStore.getState().getActive('detail.scene', 'zh-CN'))
  const snapshot = await resources(locale)
  const template = structuredClone(resolveBuiltinPrompt(original, locale))
  return { ...snapshot, template, templateHash: await hashCanonicalValue(templateContent(template)), resourceVersion: await hashCanonicalValue(snapshot) }
}
export async function assertDetailSceneInstructionsCurrentV1(instructions: DetailSceneInstructionsV1, operation: 'scenes' | 'enhanced'): Promise<void> {
  const captured = { locale: instructions.locale, messages: instructions.messages, brief: instructions.brief, policy: instructions.policy }
  if (await hashCanonicalValue(captured) !== instructions.resourceVersion) throw new DetailGenerationChangedErrorV1()
  if (await hashCanonicalValue(await resources(instructions.locale)) !== instructions.resourceVersion) throw new DetailGenerationChangedErrorV1()
  if (operation === 'scenes') {
    const current = resolveBuiltinPrompt(structuredClone(usePromptStore.getState().getActive('detail.scene', 'zh-CN')), instructions.locale)
    if (await hashCanonicalValue(templateContent(current)) !== instructions.templateHash
      || await hashCanonicalValue(templateContent(instructions.template)) !== instructions.templateHash) throw new DetailGenerationChangedErrorV1()
  }
}
export function detailSceneInputGuidanceV1(instructions: DetailSceneInstructionsV1, state: Parameters<typeof buildAgentSkillInputGuidanceV1>[1]): string {
  const skill = getAgentSkillV1('outline.details', 'outline')
  const policy = skill.inputPolicy.states[state.state], key = ('policy_' + state.state) as 'policy_empty' | 'policy_partial' | 'policy_complete'
  if (!policy || policy.handling !== state.handling || policy.instruction !== DETAIL_GENERATION_CATALOGS['zh-CN'][key]) throw new DetailGenerationChangedErrorV1()
  if (instructions.locale === 'zh-CN') return buildAgentSkillInputGuidanceV1(skill, state)
  const t = detailGenerationTranslatorV1(instructions.locale, instructions.messages)
  const list = (items: readonly string[]) => items.length ? items.join(t('inputSeparator')) : t('noSources')
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [t('inputHeader', { state: state.state, handling: state.handling }), t(key),
    t('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [t('inputDegraded', { sources: list(degraded) })] : []),
  ].join('\n')
}
