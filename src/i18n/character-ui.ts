import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import { characterDimensionLabel } from './character-authoring'
import { CHARACTER_DIMENSIONS } from '../lib/character/character-dimensions'
import { ROLE_WEIGHT_LABELS, MORAL_AXIS_LABELS, ORDER_AXIS_LABELS } from '../lib/character/character-axes'
import type { Character } from '../lib/types/character'
import zh from './domains/character-ui/zh-CN.json'
import en from './domains/character-ui/en.json'
import fr from './domains/character-ui/fr.json'
import de from './domains/character-ui/de.json'
import it from './domains/character-ui/it.json'
import es from './domains/character-ui/es.json'

export const CHARACTER_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type CharacterUiKey = keyof typeof zh
export const characterUiTranslator = (locale: LangCode) => (key: CharacterUiKey, params?: MessageParams) =>
  resolveCatalogMessage(CHARACTER_UI_CATALOGS, locale, key, params)
export class CharacterUiGuardErrorV1 extends LocalizedDomainError {
  constructor(readonly key: Extract<CharacterUiKey, 'errorOperation' | 'errorAffiliationSave' | 'errorUnsaved' | 'errorScopeNotReady' | 'errorRecordChanged' | 'errorLoad' | 'errorReadChanged' | 'errorIndependentCommit' | 'errorDeleted' | 'errorNonAuthorField' | 'errorInvalidName' | 'errorInvalidField' | 'errorNativeCreateReadback' | 'errorNativeUpdateReadback' | 'errorOriginalWorld' | 'errorConcurrent' | 'errorStateRead' | 'errorLinkSources' | 'errorStateFields' | 'errorRosterChanged' | 'errorDuplicate'>,
    readonly params?: MessageParams, diagnostic?: unknown) { super(characterUiTranslator('zh-CN')(key, params), diagnostic) }
  formatNative(locale: LangCode): string {
    return characterUiTranslator(locale)(this.key, this.key === 'errorInvalidField' && typeof this.params?.field === 'string'
      ? { ...this.params, field: characterUiFieldLabel(locale, this.params.field) } : this.params)
  }
}
export function characterUiFailureText(locale: LangCode, cause: unknown, fallback: CharacterUiKey = 'errorOperation'): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : characterUiTranslator(locale)(fallback)
}
export function assertCharacterAxesUiSources(): void {
  for (const [prefix, labels] of [['role_', ROLE_WEIGHT_LABELS], ['moral_', MORAL_AXIS_LABELS], ['order_', ORDER_AXIS_LABELS]] as const) {
    if (Object.keys(labels).length !== Object.keys(zh).filter(key => key.startsWith(prefix)).length) throw new Error('I18N_CHARACTER_AXES_SOURCE_CHANGED')
    for (const [value, label] of Object.entries(labels)) {
      if (zh[(prefix + value) as CharacterUiKey] !== label) throw new Error('I18N_CHARACTER_AXES_SOURCE_CHANGED')
    }
  }
}
function axisLabel(locale: LangCode, prefix: 'role_' | 'moral_' | 'order_', value: unknown): string {
  assertCharacterAxesUiSources()
  const key = (prefix + String(value)) as CharacterUiKey
  return Object.prototype.hasOwnProperty.call(zh, key) ? characterUiTranslator(locale)(key) : characterUiTranslator(locale)('invalidAxes')
}
export const characterRoleLabel = (locale: LangCode, value: unknown) => axisLabel(locale, 'role_', value)
export const characterMoralLabel = (locale: LangCode, value: unknown) => axisLabel(locale, 'moral_', value)
export const characterOrderLabel = (locale: LangCode, value: unknown) => axisLabel(locale, 'order_', value)
export function characterAlignmentLabel(locale: LangCode, order: unknown, moral: unknown, grid = false): string {
  assertCharacterAxesUiSources()
  const key = ('alignment_' + String(order) + '_' + String(moral)) as CharacterUiKey
  if (!Object.prototype.hasOwnProperty.call(zh, key)) return characterUiTranslator(locale)('invalidAxes')
  // Preserve the established Chinese roster/detail spelling. Grid centre has
  // always had its own display name; neither spelling is a saved enum value.
  if (locale === 'zh-CN' && !grid) return ORDER_AXIS_LABELS[order as keyof typeof ORDER_AXIS_LABELS] + MORAL_AXIS_LABELS[moral as keyof typeof MORAL_AXIS_LABELS]
  return characterUiTranslator(locale)(key)
}
export function characterAxesSummary(locale: LangCode, character: Pick<Character, 'roleWeight' | 'moralAxis' | 'orderAxis'>): string {
  return characterUiTranslator(locale)('axesSummary', { role: characterRoleLabel(locale, character.roleWeight), alignment: characterAlignmentLabel(locale, character.orderAxis, character.moralAxis) })
}
export function characterUiFieldLabel(locale: LangCode, field: string): string {
  const dimension = CHARACTER_DIMENSIONS.find(row => row.key === field)
  if (dimension) return characterDimensionLabel(locale, dimension.key)
  if (field === 'name') return characterUiTranslator(locale)('name')
  if (field === 'relationships') return characterUiTranslator(locale)('relationships')
  if (field === 'firstAppearance') return characterUiTranslator(locale)('firstAppearance')
  return field
}
