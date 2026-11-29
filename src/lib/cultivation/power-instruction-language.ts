import { isLangCode, type LangCode } from '../../i18n/catalog'

export interface PowerInstructionLanguageV1 {
  readonly version: 1
  readonly locale: LangCode
  readonly resourceVersion: string
}
export function parsePowerInstructionLanguageV1(value: unknown): PowerInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join('|') !== 'locale|resourceVersion|version') throw new Error('POWER_INSTRUCTION_LANGUAGE_INVALID')
  const row = value as PowerInstructionLanguageV1
  if (row.version !== 1 || !isLangCode(row.locale) || typeof row.resourceVersion !== 'string'
    || !/^[a-f0-9]{64}$/.test(row.resourceVersion) || row.resourceVersion.trim() !== row.resourceVersion) throw new Error('POWER_INSTRUCTION_LANGUAGE_INVALID')
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
