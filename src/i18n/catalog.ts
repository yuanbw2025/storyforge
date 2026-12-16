import directory from './catalog.json' with { type: 'json' }

/** One locale directory for the application and its independently built surfaces. */
export type LangCode = keyof typeof directory
export const LOCALE_CATALOG = Object.freeze(Object.entries(directory).map(([code, metadata]) => Object.freeze({
  code: code as LangCode, ...metadata,
})))
export const SUPPORTED_LOCALES: readonly LangCode[] = Object.freeze(LOCALE_CATALOG.map(locale => locale.code))
export const LANGUAGE_STORAGE_KEY = 'sf_lang'

export function isLangCode(value: unknown): value is LangCode {
  return typeof value === 'string' && SUPPORTED_LOCALES.some(code => code === value)
}

export function selectableLocales(includeDevelopment = false) {
  return LOCALE_CATALOG.filter(locale => locale.ready || includeDevelopment)
}

/** Region variants match the supported language, never a different language. */
export function matchLocale(value: unknown, available: readonly LangCode[] = SUPPORTED_LOCALES): LangCode | null {
  if (typeof value !== 'string' || !value.trim()) return null
  let canonical: string
  try {
    canonical = Intl.getCanonicalLocales(value.trim().replace(/_/g, '-'))[0]
  } catch {
    return null
  }
  const base = canonical.split('-')[0].toLowerCase()
  const matched = base === 'zh' ? 'zh-CN' : base
  return available.find(locale => locale === matched) ?? null
}

export function resolveInitialLocale(input: {
  saved?: unknown
  browserLanguages?: readonly string[]
  available?: readonly LangCode[]
}): LangCode {
  const available = input.available ?? selectableLocales().map(locale => locale.code)
  if (available.length === 0) throw new Error('[I18N_NO_AVAILABLE_LOCALE]')
  const saved = matchLocale(input.saved, available)
  if (saved) return saved
  for (const language of input.browserLanguages ?? []) {
    const matched = matchLocale(language, available)
    if (matched) return matched
  }
  return available.includes('en') ? 'en' : available.includes('zh-CN') ? 'zh-CN' : available[0]
}
