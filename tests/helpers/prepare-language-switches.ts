import { beforeAll } from 'vitest'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import { LANGUAGE_STORAGE_KEY, SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'

// Some tests deliberately switch synchronously inside a DB hook or a model
// callback. Load their real bundles before the race, without adding an await
// inside the callback or changing the initial preference of the fixture.
export function prepareLanguageSwitches(locales: readonly LangCode[] = SUPPORTED_LOCALES) {
  beforeAll(async () => {
    const initial = getLang()
    const saved = localStorage.getItem(LANGUAGE_STORAGE_KEY)
    try {
      for (const locale of locales) {
        if (locale !== initial && !await changeLanguage(locale)) throw new Error('Language preparation superseded')
      }
    } finally {
      setLang(initial)
      if (saved === null) localStorage.removeItem(LANGUAGE_STORAGE_KEY)
      else localStorage.setItem(LANGUAGE_STORAGE_KEY, saved)
    }
  }, 30_000)
}
