import { isLangCode, type LangCode } from '../../../i18n/catalog'

/** Instruction identity belongs to the original run, independently of the
 * current display preference. Omitted legacy metadata must remain omitted. */
export interface CodexInstructionLanguageV1 {
  readonly version: 1
  readonly locale: LangCode
  readonly resourceVersion: string
}

export function parseCodexInstructionLanguageV1(value: unknown): CodexInstructionLanguageV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)
    || Object.keys(value).sort().join('|') !== 'locale|resourceVersion|version') {
    throw new Error('CODEX_INSTRUCTION_LANGUAGE_INVALID')
  }
  const row = value as CodexInstructionLanguageV1
  if (row.version !== 1 || !isLangCode(row.locale)
    || typeof row.resourceVersion !== 'string' || !/^[a-f0-9]{64}$/.test(row.resourceVersion)
    || row.resourceVersion.trim() !== row.resourceVersion) {
    throw new Error('CODEX_INSTRUCTION_LANGUAGE_INVALID')
  }
  return { version: 1, locale: row.locale, resourceVersion: row.resourceVersion }
}
