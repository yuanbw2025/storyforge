/** Shared by the pre-application failure screen and the React adapter.
 * Keep this module independent of React, stores and product resources. */
import { LANGUAGE_STORAGE_KEY, resolveInitialLocale, selectableLocales, type LangCode } from './catalog'

export function isLanguagePreviewEnabled(): boolean {
  return import.meta.env.DEV && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('i18nPreview') === '1'
}

export function availableBrowserLocales(): LangCode[] {
  return selectableLocales(isLanguagePreviewEnabled()).map(locale => locale.code)
}

export function readInitialBrowserLocale(): LangCode {
  let saved: string | null = null
  try { saved = localStorage.getItem(LANGUAGE_STORAGE_KEY) } catch { /* Unavailable browser storage. */ }
  return resolveInitialLocale({
    saved,
    browserLanguages: typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language],
    available: availableBrowserLocales(),
  })
}
