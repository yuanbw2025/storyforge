import { isLangCode, type LangCode } from '../../i18n/catalog'

/** Optional witness on the original task and snapshot. Missing legacy fields
 * keep their original meaning; reading them never writes a language back. */
export interface CharacterInstructionLanguageV1 {
  readonly version: 1
  readonly locale: LangCode
  readonly resourceVersion: string
}
export function parseCharacterInstructionLanguageV1(value: unknown): CharacterInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null)
    || Reflect.ownKeys(value).some(key => typeof key !== 'string')
    || Reflect.ownKeys(value).sort().join('|') !== 'locale|resourceVersion|version'
    || Object.values(Object.getOwnPropertyDescriptors(value)).some(descriptor => !('value' in descriptor))) throw new Error('CHARACTER_INSTRUCTION_LANGUAGE_INVALID')
  const row = value as CharacterInstructionLanguageV1
  if (row.version !== 1 || !isLangCode(row.locale) || typeof row.resourceVersion !== 'string'
    || !/^[a-f0-9]{64}$/.test(row.resourceVersion) || row.resourceVersion.trim() !== row.resourceVersion) throw new Error('CHARACTER_INSTRUCTION_LANGUAGE_INVALID')
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
