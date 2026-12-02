import type { LangCode } from '../../i18n/catalog'
import { productProductionText, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
/** Format documentation from checked-in types; it contains no project data.
 * The closed artifact parsers and author adoption remain authoritative. */
import openTypes from './open-contract.ts?raw'
import productTypes from '../types/ttrpg-product.ts?raw'
import contextTypes from './open-context-policy.ts?raw'
import triggerTypes from './context-trigger-contract.ts?raw'
import consumerTypes from './open-model-purpose-contract.ts?raw'
import { TTRPG_OPEN_STORY_EFFECT_OPERATIONS_V1 } from './open-contract'
import type { TtrpgOpenProductionTaskKeyV2, TtrpgOpenProductionTaskKeyV3 } from './open-production-bindings'

/** Dedicated open task prompts; closed deterministic parsers and author adoption remain the authority. */
export function ttrpgOpenProductionSystemPromptV1(taskKey: string, locale: LangCode = 'zh-CN'): string | null {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const contracts: Record<string, string> = {
    'ttrpg.open.source-facts': pt('ttrpgOpen0'),
    'ttrpg.open.rule-system': pt('ttrpgOpen1'),
    'ttrpg.open.situation-layer': pt('ttrpgOpen2'),
  }
  const contract = contracts[taskKey]
  return contract ? [
    pt('ttrpgOpen3'),
    pt('ttrpgOpen4'),
    pt('ttrpgOpen5'),
    contract,
    ...(taskKey === 'ttrpg.open.rule-system' ? [pt('ttrpgOpen6')] : []),
    ...(taskKey === 'ttrpg.open.situation-layer' ? [pt('ttrpgOpen7')] : []),
  ].join('\n') : null
}

function block(source: string, from: string, to: string, locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const start = source.indexOf(from), end = source.indexOf(to, start + from.length)
  if (start < 0 || end <= start) throw new Error(pt('ttrpgOpen8'))
  return source.slice(start, end)
}

/** Top-level properties have exactly two spaces in the checked-in interface.
 * Nested properties stay in the extracted block, including nullable/array types.
 * Fail closed on a moved/missing boundary instead of shipping an incomplete schema. */
function campaignProperty(key: string, locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const campaign = block(productTypes, 'export interface TtrpgCampaignContentV1 {', 'export interface TtrpgSessionConsentPolicyV2', locale)
  const matches = [...campaign.matchAll(new RegExp(`^  ${key}: [\\s\\S]*?(?=^  [A-Za-z][A-Za-z0-9]*[?:]|^})`, 'gm'))]
  if (matches.length !== 1) throw new Error(pt('ttrpgOpen9', { p0: key }))
  return matches[0][0]
}

/** Compact static format documentation only. Keep quoted literals intact;
 * no project text, source read or required field passes through this formatter. */
function compactOutputTypeDocumentation(text: string): string {
  return text.replace(/("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\r\n]*/g,
    (_match, literal: string | undefined) => literal ?? ' ').replace(/[ \t]+/g, ' ').replace(/^ +| +$/gm, '').trim()
}

/** A self-contained TypeScript description of the JSON wire output. The root
 * JSON schema/version is still V1; V2 versions the request, not saved content. */
export function ttrpgOpenProductionOutputTypesV2(taskKey: TtrpgOpenProductionTaskKeyV2, locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const aliases = block(openTypes, 'export const OPEN_FACT_PREDICATES', 'export interface TtrpgOpenFactPolicyV1', locale)
  const facts = block(openTypes, 'export interface TtrpgOpenFrozenFactV1', 'export interface TtrpgFrozenWorldPredicateIndexV1', locale)
  if (taskKey === 'ttrpg.open.source-facts') return compactOutputTypeDocumentation([aliases, facts,
    'export interface TtrpgOpenProductionOutputV2 { schema: "storyforge.ttrpg-open-source-facts"; version: 1; factPolicy: Array<{ fact: TtrpgOpenFrozenFactV1; authorConfirmed: boolean }> }',
  ].join('\n\n'))
  if (taskKey === 'ttrpg.open.rule-system') return compactOutputTypeDocumentation([aliases,
    block(productTypes, 'export type TtrpgCharacterAuthoringModeV2', 'export interface TtrpgCharacterSheetDraftV2', locale),
    block(productTypes, 'export interface TtrpgCharacterTemplateV1', 'export interface TtrpgClueV1', locale),
    block(openTypes, 'export interface TtrpgCharacterTemplateV2', '/** Identity fields', locale),
    block(openTypes, 'export interface TtrpgOpenEntityBindingV1', 'export interface TtrpgOpenDynamicEntityTemplateV1', locale),
    'export interface TtrpgOpenProductionOutputV2 { schema: "storyforge.ttrpg-open-rule-system"; version: 1; characterTemplates: TtrpgCharacterTemplateV2[]; entityBindings: TtrpgOpenEntityBindingV1[]; gmMode: "human" | "ai" | "hybrid";',
    campaignProperty('sessionZero', locale), campaignProperty('informationPolicy', locale), '}',
  ].join('\n\n'))
  const metadata = ['title', 'pitch', 'estimatedMinutes', 'tags', 'difficulty', 'contentWarnings', 'bible',
    'handouts', 'advancementMilestones', 'secrets', 'tabletop', 'visualBible', 'mediaManifest']
  // The situation output omits factPolicy. Do not duplicate the entire fact
  // schema merely to document a field this task is prohibited from returning.
  const authoringTypes = block(openTypes, 'export interface TtrpgOpenStageClosurePolicyV1', 'export interface TtrpgOpenDesignProvenanceV1', locale)
  const factField = '  factPolicy: Array<{ fact: TtrpgOpenFrozenFactV1; authorConfirmed: boolean }>\n'
  if (authoringTypes.split(factField).length !== 2) throw new Error(pt('ttrpgOpen10'))
  return compactOutputTypeDocumentation([aliases,
    block(openTypes, 'export type TtrpgPredicateV1', 'export interface TtrpgOracleTableV1', locale),
    block(productTypes, 'export type TtrpgDegreeV2', 'export type TtrpgResolutionRequestV2', locale),
    block(productTypes, 'export type TtrpgEffectAudienceV2', 'export interface TtrpgEffectPlanV2', locale),
    block(productTypes, 'export interface TtrpgCampaignBibleV1', 'export interface TtrpgCampaignEndingV1', locale),
    block(productTypes, 'export interface TtrpgTabletopMapV1', 'export interface TtrpgCampaignContentV1', locale),
    block(openTypes, 'export interface TtrpgOpenDynamicEntityTemplateV1', '/** V2 alone admits hybrid controllers', locale),
    authoringTypes.replace(factField, '').replace('export interface TtrpgOpenAuthoringV1', 'export interface TtrpgOpenSituationAuthoringV2')
      .replace("import('./open-context-policy').TtrpgOpenContextPolicyV1", 'TtrpgOpenContextPolicyV1'),
    block(consumerTypes, 'export const TTRPG_OPEN_CONTEXT_CONSUMERS_V1', 'export const TTRPG_OPEN_GUIDANCE_SOURCE_KEYS_V1', locale),
    block(triggerTypes, 'export const TTRPG_CONTEXT_TEXT_NORMALIZATION_V1', 'export function normalizeTtrpgContextTextV1', locale),
    block(triggerTypes, 'export type TtrpgContextTriggerLogicV1', 'function parseTiming', locale),
    block(contextTypes, 'export interface TtrpgOpenContextPolicyV1', 'const sourcesFor', locale),
    'export interface TtrpgOpenProductionOutputV2 { schema: "storyforge.ttrpg-open-situation-layer"; version: 1; authoring: TtrpgOpenSituationAuthoringV2; metadata: {',
    ...metadata.map(key => campaignProperty(key, locale)), '} }',
  ].join('\n\n'))
}

export function ttrpgOpenProductionSystemPromptV2(taskKey: TtrpgOpenProductionTaskKeyV2, locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  if (!['ttrpg.open.source-facts', 'ttrpg.open.rule-system', 'ttrpg.open.situation-layer'].includes(taskKey)) {
    throw new Error(pt('ttrpgOpen11'))
  }
  return [
    pt('ttrpgOpen12'),
    pt('ttrpgOpen13'),
    pt('ttrpgOpen14'),
    pt('ttrpgOpen15'),
    ...(taskKey === 'ttrpg.open.source-facts' ? [
      pt('ttrpgOpen17'),
    ] : []),
    ...(taskKey === 'ttrpg.open.rule-system' ? [
      pt('ttrpgOpen19'),
      pt('ttrpgOpen20'),
      pt('ttrpgOpen21'),
    ] : []),
    ...(taskKey === 'ttrpg.open.situation-layer' ? [
      pt('ttrpgOpen23'),
      pt('ttrpgOpen24'),
      pt('ttrpgOpen25'),
      pt('ttrpgOpen26', { p0: TTRPG_OPEN_STORY_EFFECT_OPERATIONS_V1.join(', ') }),
      pt('ttrpgOpen28'),
      pt('ttrpgOpen29'),
      pt('ttrpgOpen30'),
    ] : []),
    pt('ttrpgOpen31'), ttrpgOpenProductionOutputTypesV2(taskKey, locale),
  ].join('\n\n')
}

/** New input generation; old complete output schema and parsers remain V1. */
export function ttrpgOpenProductionSystemPromptV3(taskKey: TtrpgOpenProductionTaskKeyV3, locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)
  const input = pt('ttrpgOpen32')
  if (taskKey === 'ttrpg.open.media-plan') return [input,
    pt('ttrpgOpen33'),
    pt('ttrpgOpen34'),
    pt('ttrpgOpen35'),
    pt('ttrpgOpen36'),
    pt('ttrpgOpen37'),
    pt('ttrpgOpen38'),
  ].join('\n\n')
  const old = ttrpgOpenProductionSystemPromptV2(taskKey, locale)
  return input + '\n\n' + old.replace(pt('ttrpgOpen39'), pt('ttrpgOpen40'))
    + pt('ttrpgOpen41')
}
