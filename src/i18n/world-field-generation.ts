import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { createMessageDomainLocaleService } from './message-domain'
import { displayTranslation, resolveCatalogMessage } from './core'
import { WORLD_FIELD_GENERATION_CATALOGS } from './world-field-generation-catalogs'
import { LocalizedDomainError } from './domain-error'
import { describeProseLengthPlan, prepareProseGenerationLocale } from './prose-generation'
import type { WorldviewGeneratableField } from '../lib/registry/field-registry'
import type { TaskLengthPlanV1 } from '../lib/types/agent-run'
import type { AuthorLengthObservationV1 } from '../lib/ai/author-length-revision'
import { authorLengthRevisionInstructionV1 } from '../lib/ai/author-length-revision'
import source from './domains/world-field-generation/zh-CN.json'
import manifest from './catalog-source-hashes.json'

export type WorldFieldGenerationKey = keyof typeof source
const DOMAIN = 'domain:world-field-generation'
export const WORLD_FIELD_GENERATION_SOURCE_HASH = manifest.catalogs[DOMAIN].sourceHash
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./world-field-generation-catalogs')).WORLD_FIELD_GENERATION_CATALOGS)
export async function prepareWorldFieldGenerationLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProseGenerationLocale(locale)])
}
export function worldFieldGenerationTranslator(locale: LangCode) {
  const translate = service.translator(locale)
  return (key: WorldFieldGenerationKey, params?: MessageParams) => translate(key, params)
}
export class WorldFieldGenerationErrorV1 extends LocalizedDomainError {
  declare readonly key: Extract<WorldFieldGenerationKey, 'error_capability' | 'error_templateChanged'>
  declare readonly params: MessageParams
  constructor(key: WorldFieldGenerationErrorV1['key'], params: MessageParams = {}) {
    super(worldFieldGenerationTranslator('zh-CN')(key, params))
    Object.defineProperty(this, 'key', { value: key })
    Object.defineProperty(this, 'params', { value: structuredClone(params) })
  }
  formatNative(locale: LangCode): string { return worldFieldGenerationTranslator(locale)(this.key, this.params) }
}
export function worldFieldLabelV1(locale: LangCode, field: WorldviewGeneratableField): string {
  // Shared display labels must also work before the first generation prepares
  // its complete instructions. Paid requests still use the strict prepare gate.
  return displayTranslation(locale, () => resolveCatalogMessage(WORLD_FIELD_GENERATION_CATALOGS,
    locale, 'field_' + field), {strict:import.meta.env.DEV})
}
export function worldFieldOutputContractV1(locale: LangCode, field: WorldviewGeneratableField): string {
  const t = worldFieldGenerationTranslator(locale)
  if (field === 'divineDesign') return JSON.stringify({ field, value: {
    hasDivinity: true, divineRank: t('example_divineRank'), divineNames: t('example_divineNames'), divineRules: t('example_divineRules'),
  } })
  if (field === 'naturalResources') return JSON.stringify({ field, value: {
    rareCreatures: t('example_rareCreatures'), herbs: t('example_herbs'), minerals: t('example_minerals'), others: t('example_others'),
  }, temporaryAssumptions: [t('example_assumption')] })
  return JSON.stringify({ field, value: t('example_candidate'),
    temporaryAssumptions: [t(field === 'races' ? 'example_racesAssumption' : 'example_assumption')] })
}
export function worldFieldHardSystemV1(locale: LangCode, input: {
  field: WorldviewGeneratableField
  mode: 'create' | 'expand' | 'rewrite' | 'polish'
  foundationState: 'empty' | 'partial' | 'complete'
  projectName: string
  directDependencies: readonly string[]
  responseContract?: string
}): string {
  const t = worldFieldGenerationTranslator(locale)
  const dependencies = input.directDependencies.map(field => t('dependency_name', {
    field, label: Object.prototype.hasOwnProperty.call(source, 'field_' + field)
      ? worldFieldLabelV1(locale, field as WorldviewGeneratableField) : field,
  })).join(t('dependency_separator'))
  return t('hard_system', {
    field: input.field, label: worldFieldLabelV1(locale, input.field),
    operation: t(('operation_' + input.mode) as WorldFieldGenerationKey),
    foundation: t(('foundation_' + input.foundationState) as WorldFieldGenerationKey),
    projectName: input.projectName,
    dependencyRule: dependencies ? t('dependency_rule', { dependencies }) : t('dependency_none'),
    raceRule: input.field === 'races' ? t('race_rule', { context: t(input.foundationState === 'empty' ? 'race_empty' : 'race_existing') }) : '',
    number: input.field === 'races' ? '9' : '8',
    contract: input.responseContract ?? worldFieldOutputContractV1(locale, input.field),
  })
}
export function worldFieldRequestV1(input: {
  field: WorldviewGeneratableField; mode: 'expand' | 'rewrite' | 'polish'; hint?: string; locale?: LangCode
}): string {
  const t = worldFieldGenerationTranslator(input.locale ?? 'zh-CN')
  const parts = [t('default_request', { field: input.field, mode: input.mode })]
  const hint = (input.hint ?? '').trim()
  if (hint) parts.push(t('author_line', { hint }))
  return parts.join('\n')
}
/** Uses the existing verified counter and policy; this is instruction text only. */
export function worldFieldLengthRevisionV1(locale: LangCode, plan: TaskLengthPlanV1, observation: AuthorLengthObservationV1): string {
  const legacy = authorLengthRevisionInstructionV1(plan, observation)
  if (locale === 'zh-CN') return legacy
  const t = worldFieldGenerationTranslator(locale)
  return t('revision_instruction', {
    plan: describeProseLengthPlan(locale, plan), measured: String(observation.measuredWords),
    action: t(observation.status === 'short' ? 'revision_short' : 'revision_long'),
  })
}
