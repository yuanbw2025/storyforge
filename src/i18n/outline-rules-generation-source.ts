import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import { CHARACTER_DIMENSIONS, type CharacterDimensionKey } from '../lib/character/character-dimensions'
import { ROLE_WEIGHT_LABELS, ORDER_AXIS_LABELS, MORAL_AXIS_LABELS } from '../lib/character/character-axes'
import type { Character } from '../lib/types/character'
import zh from './domains/outline-rules-generation/zh-CN.json'
import en from './domains/outline-rules-generation/en.json'
import fr from './domains/outline-rules-generation/fr.json'
import de from './domains/outline-rules-generation/de.json'
import it from './domains/outline-rules-generation/it.json'
import es from './domains/outline-rules-generation/es.json'
import charZh from './domains/character-authoring/zh-CN.json'
import charEn from './domains/character-authoring/en.json'
import charFr from './domains/character-authoring/fr.json'
import charDe from './domains/character-authoring/de.json'
import charIt from './domains/character-authoring/it.json'
import charEs from './domains/character-authoring/es.json'
import uiZh from './domains/character-ui/zh-CN.json'
import uiEn from './domains/character-ui/en.json'
import uiFr from './domains/character-ui/fr.json'
import uiDe from './domains/character-ui/de.json'
import uiIt from './domains/character-ui/it.json'
import uiEs from './domains/character-ui/es.json'

/** Passive data and renderers are also used in the existing IIFE release worker.
 * No stores, DB access, async preparation or runtime imports belong here. */
export const OUTLINE_RULES_GENERATION_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type OutlineRulesGenerationKey = keyof typeof zh
export const outlineRulesGenerationTranslator = (locale: LangCode) => (key: OutlineRulesGenerationKey, params?: MessageParams) =>
  resolveCatalogMessage(OUTLINE_RULES_GENERATION_CATALOGS, locale, key, params)
export class OutlineRulesInstructionErrorV1 extends LocalizedDomainError {
  constructor(locale: LangCode) { super(outlineRulesGenerationTranslator(locale)('errorInstructionChanged')) }
  formatNative(locale: LangCode): string { return outlineRulesGenerationTranslator(locale)('errorInstructionChanged') }
}
const CHARACTER_CATALOGS = { 'zh-CN': charZh, en: charEn, fr: charFr, de: charDe, it: charIt, es: charEs }
const AXES_CATALOGS = { 'zh-CN': uiZh, en: uiEn, fr: uiFr, de: uiDe, it: uiIt, es: uiEs }
export function outlineRulesCharacterDimensionLabel(locale: LangCode, key: CharacterDimensionKey): string {
  const dimension = CHARACTER_DIMENSIONS.find(row => row.key === key), message = ('dim_' + key) as keyof typeof charZh
  if (!dimension || charZh[message] !== dimension.label) throw new OutlineRulesInstructionErrorV1(locale)
  return resolveCatalogMessage(CHARACTER_CATALOGS, locale, message)
}
export function outlineRulesCharacterAxes(locale: LangCode, character: Pick<Character, 'roleWeight' | 'orderAxis' | 'moralAxis'>): string {
  for (const [prefix, labels] of [['role_', ROLE_WEIGHT_LABELS], ['order_', ORDER_AXIS_LABELS], ['moral_', MORAL_AXIS_LABELS]] as const) {
    for (const [key, label] of Object.entries(labels)) if (uiZh[(prefix + key) as keyof typeof uiZh] !== label) throw new OutlineRulesInstructionErrorV1(locale)
  }
  const role = resolveCatalogMessage(AXES_CATALOGS, locale, ('role_' + character.roleWeight) as keyof typeof uiZh)
  const alignment = locale === 'zh-CN' ? ORDER_AXIS_LABELS[character.orderAxis] + MORAL_AXIS_LABELS[character.moralAxis]
    : resolveCatalogMessage(AXES_CATALOGS, locale, ('alignment_' + character.orderAxis + '_' + character.moralAxis) as keyof typeof uiZh)
  return resolveCatalogMessage(AXES_CATALOGS, locale, 'axesSummary', { role, alignment })
}
export function outlineRulesCharacterMessageResources(locale: LangCode) {
  return {
    dimensions: Object.fromEntries(CHARACTER_DIMENSIONS.map(row => [row.key, outlineRulesCharacterDimensionLabel(locale, row.key)])),
    axes: Object.fromEntries(Object.entries(AXES_CATALOGS[locale]).filter(([key]) => /^(?:role_|moral_|order_|alignment_|axesSummary$)/.test(key))),
  }
}
export function outlineRulesPovLabel(locale: LangCode, value: string): string {
  const keys = { first: 'pov_first', 'first-person': 'pov_first', second: 'pov_second', 'third-limited': 'pov_third_limited', 'third-omniscient': 'pov_third_omniscient', 'multi-pov': 'pov_multi' } as const
  return Object.prototype.hasOwnProperty.call(keys, value) ? outlineRulesGenerationTranslator(locale)(keys[value as keyof typeof keys]) : value
}
