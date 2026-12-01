import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { formatMessage } from './message-contract.mjs'
import { prepareBuiltinPromptLocale } from './builtin-prompts'
import { prepareProseGenerationLocale, describeProseLengthPlan } from './prose-generation'
import { PROSE_GENERATION_CATALOGS } from './prose-generation-catalogs'
import { prepareNarrativeBriefLocaleV1 } from './narrative-brief'
import { NARRATIVE_BRIEF_CATALOGS } from './narrative-brief-source'
import { prepareNodeContextLocaleV1, captureNodeContextLanguageV1 } from './node-context'
import { MASTER_GENERATION_CATALOGS } from './master-generation-catalogs'
import { prepareMasterGenerationLocale } from './master-generation'
import { HISTORY_GENERATION_CATALOGS } from './history-generation-catalogs'
import { prepareHistoryGenerationLocale } from './history-generation'
import { PROSE_AUTHORING_MESSAGES, PROSE_NATIVE_MOTION_V1, parseProseInstructionLanguageV1, proseAuthoringTranslatorV1, ProseInstructionErrorV1, type ProseInstructionLanguageV1 } from './prose-authoring-source'
import { PROSE_BOUNDARY_LOCALE_RULES_V1, PROSE_BOUNDARY_NATIVE_RULES_V1, MULTILINGUAL_PROSE_BOUNDARY_V1 } from '../lib/agent/information-boundary-language'
import { usePromptStore } from '../stores/prompt'
import { readPromptTemplateContent } from '../lib/ai/prompt-template-exchange'
import { hashCanonicalValue } from '../lib/agent/run/hash'
import type { AgentSkillDefinitionV1, buildAgentSkillInputGuidanceV1 } from '../lib/agent/skill-registry'
import { PROSE_NATIVE_INTENT_PATTERNS_V1 } from '../lib/agent/prose-author-intent'
import { authorLengthRevisionInstructionV1, type AuthorLengthObservationV1 } from '../lib/ai/author-length-revision'
import type { TaskLengthPlanV1 } from '../lib/types/agent-run'

const DOMAIN = 'domain:prose-authoring'
const service = createMessageDomainLocaleService(DOMAIN, PROSE_AUTHORING_MESSAGES['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => PROSE_AUTHORING_MESSAGES)
const categories = ['chapter.content', 'chapter.continue'] as const
const templates = (locale: LangCode) => categories.map(category => structuredClone(usePromptStore.getState().getActive(category, locale)))
const templateContent = (rows: ReturnType<typeof templates>) => rows.map(row => ({ scope: row.scope, ...readPromptTemplateContent(row) }))
const regex = (value: RegExp) => ({ source: value.source, flags: value.flags })

/** Select before waiting, then resolve that detached selection in the captured
 * locale. Volatile local row IDs/timestamps never invalidate identical content. */
export async function captureProseInstructionResourcesV1(locale: LangCode) {
  const selected = templates('zh-CN'), original = await hashCanonicalValue(templateContent(selected))
  await Promise.all([service.prepare(locale), prepareBuiltinPromptLocale(locale), prepareProseGenerationLocale(locale),
    prepareNarrativeBriefLocaleV1(locale), prepareNodeContextLocaleV1(locale), prepareMasterGenerationLocale(locale), prepareHistoryGenerationLocale(locale)])
  const resolved = selected.map(row => structuredClone(usePromptStore.getState().resolveTemplate(row, locale)))
  if (await hashCanonicalValue(templateContent(templates('zh-CN'))) !== original) throw new ProseInstructionErrorV1('errorChanged', locale)
  const { getAgentSkillV1 } = await import('../lib/agent/skill-registry')
  const { inputHeader, inputSources, inputDegraded, inputSeparator, inputNone } = MASTER_GENERATION_CATALOGS[locale]
  const { masterPlannerHeader, masterAuthorHeader, masterTaskHeader, masterTaskBoundary } = HISTORY_GENERATION_CATALOGS[locale]
  return {
    templates: resolved,
    resources: structuredClone({ format: 'prose-instructions-v1', messages: PROSE_AUTHORING_MESSAGES[locale],
      generation: PROSE_GENERATION_CATALOGS[locale], brief: NARRATIVE_BRIEF_CATALOGS[locale],
      context: captureNodeContextLanguageV1(locale), input: { inputHeader, inputSources, inputDegraded, inputSeparator, inputNone },
      policy: getAgentSkillV1('prose.write').inputPolicy, masterRequestContext: { masterPlannerHeader, masterAuthorHeader, masterTaskHeader, masterTaskBoundary },
      templates: templateContent(resolved), analysisProtocol: MULTILINGUAL_PROSE_BOUNDARY_V1,
      patterns: { motion: regex(PROSE_NATIVE_MOTION_V1), intent: Object.fromEntries(Object.entries(PROSE_NATIVE_INTENT_PATTERNS_V1).map(([key, value]) => [key, regex(value)])),
        boundary: Object.fromEntries(Object.entries(PROSE_BOUNDARY_NATIVE_RULES_V1).map(([key, value]) => [key, regex(value)])),
        locales: Object.fromEntries(Object.entries(PROSE_BOUNDARY_LOCALE_RULES_V1).map(([key, values]) => [key, Object.fromEntries(Object.entries(values).map(([name, value]) => [name, regex(value)]))])) },
    }),
  }
}
export type ProseInstructionResourcesV1 = Awaited<ReturnType<typeof captureProseInstructionResourcesV1>>
export async function captureProseInstructionLanguageV1(locale: LangCode): Promise<ProseInstructionLanguageV1> {
  return { version: 1, locale, resourceVersion: await hashCanonicalValue((await captureProseInstructionResourcesV1(locale)).resources) }
}
export async function restoreProseInstructionsV1(value: ProseInstructionLanguageV1): Promise<ProseInstructionResourcesV1> {
  const record = parseProseInstructionLanguageV1(value), resources = await captureProseInstructionResourcesV1(record.locale)
  if (await hashCanonicalValue(resources.resources) !== record.resourceVersion) throw new ProseInstructionErrorV1('errorChanged', record.locale)
  return resources
}
export async function assertCurrentProseInstructionLanguageV1(value: ProseInstructionLanguageV1): Promise<void> {
  await restoreProseInstructionsV1(value)
}
/** Only render the existing verified revision decision; never change counting,
 * acceptance bounds, output capacity or the number of paid rounds. */
export function proseLengthRevisionInstructionV1(locale: LangCode, plan: TaskLengthPlanV1, observation: AuthorLengthObservationV1): string {
  const legacy = authorLengthRevisionInstructionV1(plan, observation)
  if (locale === 'zh-CN') return legacy
  const t = proseAuthoringTranslatorV1(locale)
  return t('lengthRevision', { plan: describeProseLengthPlan(locale, plan), measured: observation.measuredWords,
    action: t(observation.status === 'short' ? 'lengthRevisionShort' : 'lengthRevisionLong') })
}
export function proseInputGuidanceV1(locale: LangCode, skill: AgentSkillDefinitionV1,
  state: Parameters<typeof buildAgentSkillInputGuidanceV1>[1], legacy: () => string, resources: ProseInstructionResourcesV1): string {
  const key = ({ empty: 'policyEmpty', partial: 'policyPartial', complete: 'policyComplete' } as const)[state.state], policy = skill.inputPolicy.states[state.state]
  if (!['prose.write', 'prose.generate', 'prose.continue', 'prose.generate.v2', 'prose.continue.v2'].includes(skill.id)
    || !policy || policy.handling !== state.handling || policy.instruction !== PROSE_AUTHORING_MESSAGES['zh-CN'][key]) throw new ProseInstructionErrorV1('errorChanged')
  if (locale === 'zh-CN') return legacy()
  const t = proseAuthoringTranslatorV1(locale), input = resources.resources.input
  const header = (key: keyof typeof input, params?: Record<string, string>) => formatMessage(locale, key, input[key], params)
  const list = (values: readonly string[]) => values.length ? values.join(input.inputSeparator) : input.inputNone
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [header('inputHeader', { state: state.state, handling: state.handling }), t(key),
    header('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [header('inputDegraded', { sources: list(degraded) })] : [])].join('\n')
}
