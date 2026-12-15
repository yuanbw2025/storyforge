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

/** Hash the actual selected instruction resources and source-owned metadata.
 * The template body (including author overrides) has its own original hash. */
export async function captureCodexInstructionLanguageV1(locale: LangCode): Promise<CodexInstructionLanguageV1> {
  if (!isLangCode(locale)) throw new Error('CODEX_INSTRUCTION_LANGUAGE_INVALID')
  const [{ prepareCodexGenerationLocale, CODEX_GENERATION_CATALOGS, CODEX_ENTRY_LIMITS_V1 },
    { CODEX_FIELD_CATALOGS }, { CODEX_UI_CATALOGS }, { hashCanonicalValue }] = await Promise.all([
    import('../../../i18n/codex-generation'), import('../../../i18n/codex-fields'),
    import('../../../i18n/codex-ui'), import('./hash'),
  ])
  await prepareCodexGenerationLocale(locale)
  const categoryNames = Object.fromEntries(Object.entries(CODEX_UI_CATALOGS[locale]).filter(([key]) => key.startsWith('category_')))
  return { version: 1, locale, resourceVersion: await hashCanonicalValue({
    format: 'codex-instructions-v1', instructions: Object.fromEntries(Object.entries(CODEX_GENERATION_CATALOGS[locale]).filter(([key]) => !key.startsWith('error'))),
    fields: CODEX_FIELD_CATALOGS[locale], categoryNames, limits: CODEX_ENTRY_LIMITS_V1,
  }) }
}

export async function assertCurrentCodexInstructionLanguageV1(language: CodexInstructionLanguageV1): Promise<void> {
  const original = parseCodexInstructionLanguageV1(language)
  if ((await captureCodexInstructionLanguageV1(original.locale)).resourceVersion !== original.resourceVersion) {
    throw new Error('CODEX_INSTRUCTION_RESOURCES_CHANGED')
  }
}
