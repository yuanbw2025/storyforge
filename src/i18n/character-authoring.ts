import type { CharacterNarrativeStatus } from '../lib/types/character'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { createMessageDomainLocaleService } from './message-domain'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import { prepareProseGenerationLocale, translateProseGeneration } from './prose-generation'
import { prepareRegisteredContextLocale } from './registered-context'
import { CHARACTER_DIMENSIONS, dimensionsByGroup, type CharacterDimensionKey } from '../lib/character/character-dimensions'
import { parseCharacterInstructionLanguageV1, type CharacterInstructionLanguageV1 } from '../lib/character/instruction-language'
import type { buildAgentSkillInputGuidanceV1 } from '../lib/agent/skill-registry'
import manifest from './catalog-source-hashes.json'
import zh from './domains/character-authoring/zh-CN.json'
import en from './domains/character-authoring/en.json'
import fr from './domains/character-authoring/fr.json'
import de from './domains/character-authoring/de.json'
import it from './domains/character-authoring/it.json'
import es from './domains/character-authoring/es.json'

export const CHARACTER_AUTHORING_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type CharacterAuthoringKey = keyof typeof zh
const DOMAIN = 'domain:character-authoring'
const service = createMessageDomainLocaleService(DOMAIN, zh, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => CHARACTER_AUTHORING_CATALOGS)
export const characterAuthoringTranslator = (locale: LangCode) => (key: CharacterAuthoringKey, params?: MessageParams) =>
  resolveCatalogMessage(CHARACTER_AUTHORING_CATALOGS, locale, key, params)
const STATUS_KEYS = { planned: 'status_planned', active: 'status_active', inactive: 'status_inactive', retired: 'status_retired', deceased: 'status_deceased' } as const
export function characterStatusLabel(locale: LangCode, status: CharacterNarrativeStatus): string {
  return characterAuthoringTranslator(locale)(STATUS_KEYS[status])
}
export async function prepareCharacterAuthoringLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProseGenerationLocale(locale), prepareRegisteredContextLocale(locale)])
}
export class CharacterAuthoringErrorV1 extends LocalizedDomainError {
  constructor(readonly key: CharacterAuthoringKey, diagnostic?: unknown) { super(characterAuthoringTranslator('zh-CN')(key), diagnostic) }
  formatNative(locale: LangCode): string { return characterAuthoringTranslator(locale)(this.key) }
}
export function characterAuthoringFailureText(locale: LangCode, cause: unknown, fallback: CharacterAuthoringKey = 'errorOperation'): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : characterAuthoringTranslator(locale)(fallback)
}
/** Compiled presentation only. IDs, defaults, row counts and author values
 * continue to come from the original single source of truth. */
export function characterDimensionsPresentation(locale: LangCode) {
  const t = characterAuthoringTranslator(locale), seen = new Set<string>(), groups = dimensionsByGroup()
  if (groups.length !== Object.keys(zh).filter(key => key.startsWith('group_')).length) throw new Error('I18N_CHARACTER_GROUP_SOURCE_CHANGED')
  const groupKeys = new Map(groups.map(group => {
    const key = ('group_' + group.dims[0].key) as CharacterAuthoringKey
    if (zh[key] !== group.group) throw new Error('I18N_CHARACTER_GROUP_SOURCE_CHANGED')
    return [group.group, key]
  }))
  const result = CHARACTER_DIMENSIONS.map(dimension => {
    const key = ('dim_' + dimension.key) as CharacterAuthoringKey
    if (zh[key] !== dimension.label || seen.has(key)) throw new Error('I18N_CHARACTER_DIMENSION_SOURCE_CHANGED')
    seen.add(key)
    return { ...dimension, label: t(key), group: t(groupKeys.get(dimension.group)!), defaultFor: [...dimension.defaultFor] }
  })
  if (seen.size !== Object.keys(zh).filter(key => key.startsWith('dim_')).length) throw new Error('I18N_CHARACTER_DIMENSION_SOURCE_CHANGED')
  return result
}
export function characterDimensionLabel(locale: LangCode, key: CharacterDimensionKey): string {
  const dimension = characterDimensionsPresentation(locale).find(row => row.key === key)
  if (!dimension) throw new Error('I18N_CHARACTER_DIMENSION_SOURCE_CHANGED')
  return dimension.label
}
export function characterDimensionGroupsPresentation(locale: LangCode) {
  const t = characterAuthoringTranslator(locale), dimensions = characterDimensionsPresentation(locale), groups = dimensionsByGroup()
  if (groups.length !== Object.keys(zh).filter(key => key.startsWith('group_')).length) throw new Error('I18N_CHARACTER_GROUP_SOURCE_CHANGED')
  return groups.map(group => {
    const key = ('group_' + group.dims[0].key) as CharacterAuthoringKey
    if (zh[key] !== group.group) throw new Error('I18N_CHARACTER_GROUP_SOURCE_CHANGED')
    return { key: group.group, group: t(key), dims: group.dims.map(row => dimensions.find(item => item.key === row.key)!) }
  })
}
export async function captureCharacterInstructionLanguageV1(locale: LangCode): Promise<CharacterInstructionLanguageV1> {
  await prepareCharacterAuthoringLocale(locale)
  const { hashCanonicalValue } = await import('../lib/agent/run/hash')
  return { version: 1, locale, resourceVersion: await hashCanonicalValue({
    format: 'character-authoring-instructions-v1',
    messages: Object.fromEntries(Object.entries(CHARACTER_AUTHORING_CATALOGS[locale]).filter(([key]) => /^(?:generation_|dim_)/.test(key))),
    languageConstraint: translateProseGeneration(locale, 'languageOutputConstraint'),
  }) }
}
export async function assertCurrentCharacterInstructionLanguageV1(value: CharacterInstructionLanguageV1): Promise<void> {
  const original = parseCharacterInstructionLanguageV1(value)
  if ((await captureCharacterInstructionLanguageV1(original.locale)).resourceVersion !== original.resourceVersion) throw new CharacterAuthoringErrorV1('errorInstructionChanged')
}
export function characterInputGuidance(locale: LangCode,
  skill: Parameters<typeof buildAgentSkillInputGuidanceV1>[0],
  state: Parameters<typeof buildAgentSkillInputGuidanceV1>[1],
): string {
  const t = characterAuthoringTranslator(locale)
  const key = state.state === 'empty' ? 'generation_policyEmpty' : state.state === 'partial' ? 'generation_policyPartial' : 'generation_policyComplete'
  const registered = skill.inputPolicy.states[state.state]
  if (registered.handling !== state.handling || registered.instruction !== zh[key]) throw new CharacterAuthoringErrorV1('errorInstructionChanged')
  const list = (values: readonly string[]) => values.length ? values.join(', ') : t('generation_none')
  const degraded = [...new Set([...state.truncatedSourceKeys, ...state.trimmedSourceKeys])]
  return [t('generation_inputHeader', { state: state.state, handling: state.handling }), t(key),
    t('generation_inputSources', { available: list(state.availableSourceKeys), missing: list(state.missingSourceKeys) }),
    ...(degraded.length ? [t('generation_inputDegraded', { sources: list(degraded) })] : [])].join('\n')
}
