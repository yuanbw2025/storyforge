/** Browser/React adapter. Pure consumers use core.ts and an explicit locale. */
import { useSyncExternalStore } from 'react'
import {
  LANGUAGE_STORAGE_KEY, LOCALE_CATALOG, SUPPORTED_LOCALES,
  isLangCode, matchLocale, resolveInitialLocale, selectableLocales, type LangCode,
} from './catalog'
import { MessageContractError, translateForDisplay, validateMessageCatalogs } from './core'
import { CORE_CATALOGS } from './resources'
import { createLanguageController } from './state'
import type { MessageKey, MessageParams } from './types'

export type { LangCode } from './catalog'
export type { MessageKey, MessageParams } from './types'
export { translate } from './core'

export function isLanguagePreviewEnabled(): boolean {
  return import.meta.env.DEV && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('i18nPreview') === '1'
}

function availableLocales(): LangCode[] {
  return selectableLocales(isLanguagePreviewEnabled()).map(locale => locale.code)
}

function initialLocale(): LangCode {
  let saved: string | null = null
  try { saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) } catch { /* Unavailable browser storage. */ }
  return resolveInitialLocale({
    saved,
    browserLanguages: typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language],
    available: availableLocales(),
  })
}

function updateDocument(locale: LangCode) {
  if (typeof document === 'undefined') return
  document.documentElement.lang = LOCALE_CATALOG.find(item => item.code === locale)!.htmlLang
}

/** All currently implemented core dictionaries are bundled; domain loading follows this boundary. */
export async function prepareLocale(locale: LangCode): Promise<void> {
  if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), '')
  const issues = validateMessageCatalogs(CORE_CATALOGS, SUPPORTED_LOCALES)
  const issue = issues.find(item => item.locale === locale || item.locale === 'zh-CN')
  if (issue) throw new MessageContractError(issue.code, issue.locale, issue.key)
  const [{ prepareBuiltinPromptLocale }, { prepareBuiltinWorkflowLocale }, { prepareProseGenerationLocale }, { prepareWorldFieldGenerationLocale }, { prepareWorldFieldUiLocale }] = await Promise.all([
    import('./builtin-prompts'), import('./builtin-workflows'), import('./prose-generation'), import('./world-field-generation'), import('./world-field-ui'),
  ])
  await Promise.all([prepareBuiltinPromptLocale(locale), prepareBuiltinWorkflowLocale(locale), prepareProseGenerationLocale(locale), prepareWorldFieldGenerationLocale(locale), prepareWorldFieldUiLocale(locale)])
}

const controller = createLanguageController({
  initialLocale: initialLocale(),
  preparedLocales: SUPPORTED_LOCALES,
  prepare: prepareLocale,
  persist: locale => localStorage.setItem(LANGUAGE_STORAGE_KEY, locale),
  onCommit: updateDocument,
})

export const getLang = controller.getLang
export const subscribeLanguage = controller.subscribe

function assertAvailable(locale: LangCode) {
  if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), '')
  if (!availableLocales().includes(locale)) throw new MessageContractError('I18N_LOCALE_NOT_AVAILABLE', locale, '')
}

export function setLang(locale: LangCode) {
  assertAvailable(locale)
  controller.setLang(locale)
}

export async function changeLanguage(locale: LangCode): Promise<boolean> {
  assertAvailable(locale)
  return controller.changeLanguage(locale)
}

let initialized = false
export function initializeLanguage() {
  updateDocument(getLang())
  if (typeof document !== 'undefined') document.title = 'StoryForge'
  if (initialized || typeof window === 'undefined') return
  initialized = true
  window.addEventListener('storage', event => {
    if (event.key !== LANGUAGE_STORAGE_KEY) return
    let storage: Storage
    try { storage = window.localStorage } catch { return }
    if (event.storageArea !== storage) return
    const locale = matchLocale(event.newValue, availableLocales())
    if (locale) void controller.changeLanguage(locale, false).catch(reportIssue)
  })
}

const issueListeners = new Set<(error: MessageContractError) => void>()
function reportIssue(error: unknown) {
  if (!(error instanceof MessageContractError)) return
  for (const listener of issueListeners) {
    try { listener(error) } catch { /* An observer cannot prevent the localized recovery message. */ }
  }
}

export function subscribeTranslationIssues(listener: (error: MessageContractError) => void) {
  issueListeners.add(listener)
  return () => { issueListeners.delete(listener) }
}

export function t(key: MessageKey, params?: MessageParams): string {
  return translateForDisplay(getLang(), key, params, { strict: import.meta.env.DEV, onIssue: reportIssue })
}

export function useTranslation() {
  const lang = useSyncExternalStore(subscribeLanguage, getLang, getLang)
  return {
    lang, setLang, changeLanguage,
    t: (key: MessageKey, params?: MessageParams) => translateForDisplay(lang, key, params, {
      strict: import.meta.env.DEV, onIssue: reportIssue,
    }),
  }
}
