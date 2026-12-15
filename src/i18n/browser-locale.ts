/** Shared by the pre-application failure screen and the React adapter.
 * Keep this module independent of React, stores and product resources. */
import { LANGUAGE_STORAGE_KEY, matchLocale, resolveInitialLocale, selectableLocales, type LangCode } from './catalog'

export function isLanguagePreviewEnabled(): boolean {
  return import.meta.env.DEV && typeof window !== 'undefined'
    && new URLSearchParams(window.location.search).get('i18nPreview') === '1'
}

export function availableBrowserLocales(): LangCode[] {
  return selectableLocales(isLanguagePreviewEnabled()).map(locale => locale.code)
}

function savedBrowserLocale() {
  try { return matchLocale(localStorage.getItem(LANGUAGE_STORAGE_KEY), availableBrowserLocales()) }
  catch { return null }
}

export function readInitialBrowserLocale(fallback?: unknown): LangCode {
  return resolveInitialLocale({
    saved: savedBrowserLocale() ?? fallback,
    browserLanguages: typeof navigator === 'undefined' ? [] : navigator.languages?.length ? navigator.languages : [navigator.language],
    available: availableBrowserLocales(),
  })
}

// Keep the resource loader, the initial React render and early errors on one choice.
let startupLocale: LangCode | undefined
export async function prepareStartupLocale(readNative?: () => Promise<unknown>): Promise<LangCode> {
  let saved: unknown
  if (readNative && !savedBrowserLocale()) {
    try { saved = await readNative() } catch { /* Older or unavailable native bridge. */ }
  }
  startupLocale = readInitialBrowserLocale(saved)
  return startupLocale
}

export function getStartupLocale(): LangCode {
  return startupLocale ?? readInitialBrowserLocale()
}
