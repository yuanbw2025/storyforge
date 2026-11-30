import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { formatMessage } from './message-contract.mjs'
import { STORY_ARC_GENERATION_CATALOGS, STORY_ARC_NATIVE_KIND_PATTERNS_V1, StoryArcInstructionErrorV1, parseStoryArcInstructionLanguageV1, storyArcGenerationTranslatorV1, type StoryArcInstructionLanguageV1 } from './story-arc-generation-source'
import { prepareNarrativeBriefLocaleV1 } from './narrative-brief'
import { NARRATIVE_BRIEF_CATALOGS } from './narrative-brief-source'
import { prepareRegisteredContextLocale } from './registered-context'
import { REGISTERED_CONTEXT_CATALOGS } from './registered-context-catalogs'
import { prepareMasterGenerationLocale } from './master-generation'
import { MASTER_GENERATION_CATALOGS } from './master-generation-catalogs'
import { captureWorkGenrePresentationV1, prepareWorkIntentLocale } from './work-intent'
import { prepareHistoryGenerationLocale } from './history-generation'
import { HISTORY_GENERATION_CATALOGS } from './history-generation-catalogs'
import { hashCanonicalValue } from '../lib/agent/run/hash'
import { STORY_ARC_STAGE_EVENT_LIMITS_V1 } from '../lib/agent/story-arc-stage-events'
import type { AgentSkillDefinitionV1, buildAgentSkillInputGuidanceV1 } from '../lib/agent/skill-registry'

const DOMAIN = 'domain:story-arc-generation'
const service = createMessageDomainLocaleService(DOMAIN, STORY_ARC_GENERATION_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => STORY_ARC_GENERATION_CATALOGS)
export async function captureStoryArcInstructionResourcesV1(locale: LangCode) {
  await Promise.all([service.prepare(locale), prepareNarrativeBriefLocaleV1(locale), prepareRegisteredContextLocale(locale), prepareMasterGenerationLocale(locale), prepareHistoryGenerationLocale(locale), prepareWorkIntentLocale(locale)])
  const { getAgentSkillV1 } = await import('../lib/agent/skill-registry')
  const { inputHeader, inputSources, inputDegraded, inputSeparator, inputNone } = MASTER_GENERATION_CATALOGS[locale]
  const { masterPlannerHeader, masterAuthorHeader, masterTaskHeader, masterTaskBoundary } = HISTORY_GENERATION_CATALOGS[locale]
  return structuredClone({
    messages: STORY_ARC_GENERATION_CATALOGS[locale], brief: NARRATIVE_BRIEF_CATALOGS[locale], context: REGISTERED_CONTEXT_CATALOGS[locale],
    input: { inputHeader, inputSources, inputDegraded, inputSeparator, inputNone },
    policy: getAgentSkillV1('outline.story-arcs').inputPolicy,
    masterRequestContext: { masterPlannerHeader, masterAuthorHeader, masterTaskHeader, masterTaskBoundary },
    genrePresentation: captureWorkGenrePresentationV1(locale), limits: STORY_ARC_STAGE_EVENT_LIMITS_V1,
    kindPatterns: Object.fromEntries(Object.entries(STORY_ARC_NATIVE_KIND_PATTERNS_V1).map(([key, value]) => [key, { source: value.source, flags: value.flags }])),
  })
}
export type StoryArcInstructionResourcesV1 = Awaited<ReturnType<typeof captureStoryArcInstructionResourcesV1>>
export type StoryArcRenderedInstructionsV1 = Pick<StoryArcInstructionResourcesV1, 'messages' | 'brief' | 'input'>
export async function captureStoryArcInstructionLanguageV1(locale: LangCode): Promise<StoryArcInstructionLanguageV1> {
  return { version: 1, locale, resourceVersion: await hashCanonicalValue({ format: 'story-arc-instructions-v1', ...await captureStoryArcInstructionResourcesV1(locale) }) }
}
export async function assertCurrentStoryArcInstructionLanguageV1(value: StoryArcInstructionLanguageV1): Promise<void> {
  const original = parseStoryArcInstructionLanguageV1(value)
  if ((await captureStoryArcInstructionLanguageV1(original.locale)).resourceVersion !== original.resourceVersion) throw new StoryArcInstructionErrorV1('errorChanged')
}
export async function restoreStoryArcInstructionsV1(value: StoryArcInstructionLanguageV1): Promise<StoryArcRenderedInstructionsV1> {
  const original = parseStoryArcInstructionLanguageV1(value), resources = await captureStoryArcInstructionResourcesV1(original.locale)
  if (await hashCanonicalValue({ format: 'story-arc-instructions-v1', ...resources }) !== original.resourceVersion) throw new StoryArcInstructionErrorV1('errorChanged')
  return Object.freeze({ messages: Object.freeze(resources.messages), brief: Object.freeze(resources.brief), input: Object.freeze(resources.input) })
}
export function storyArcInputGuidanceV1(locale: LangCode, skill: AgentSkillDefinitionV1,
  state: Parameters<typeof buildAgentSkillInputGuidanceV1>[1], legacy: () => string, resources: StoryArcRenderedInstructionsV1): string {
  const key = ({ empty: 'policyEmpty', partial: 'policyPartial', complete: 'policyComplete' } as const)[state.state], policy = skill.inputPolicy.states[state.state]
  if (skill.id !== 'outline.story-arcs' || !policy || policy.handling !== state.handling
    || policy.instruction !== STORY_ARC_GENERATION_CATALOGS['zh-CN'][key]) throw new StoryArcInstructionErrorV1('errorChanged')
  if (locale === 'zh-CN') return legacy()
  const t = storyArcGenerationTranslatorV1(locale, resources.messages)
  const header = (key: keyof typeof resources.input, params?: Record<string, string>) => formatMessage(locale, key, resources.input[key], params)
  const list = (items: readonly string[]) => items.length ? items.join(resources.input.inputSeparator) : resources.input.inputNone
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [header('inputHeader', { state: state.state, handling: state.handling }), t(key),
    header('inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [header('inputDegraded', { sources: list(degraded) })] : []),
  ].join('\n')
}
