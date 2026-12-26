import { isLangCode, type LangCode } from './catalog'
import { MessageContractError } from './core'

/** Independent of React and product data; tasks receive an explicit frozen locale. */
export function createLanguageController(options: {
  initialLocale: LangCode
  preparedLocales?: readonly LangCode[]
  prepare: (locale: LangCode) => Promise<void>
  beforeCommit?: (locale: LangCode, isCurrent: () => boolean) => Promise<void>
  persist?: (locale: LangCode) => void
  onCommit?: (locale: LangCode) => void
}) {
  let current = options.initialLocale
  let revision = 0
  const prepared = new Set([current, ...(options.preparedLocales ?? [])])
  const listeners = new Set<() => void>()

  const commit = (locale: LangCode, persist: boolean) => {
    if (persist) {
      try { options.persist?.(locale) } catch { /* Private/storage-limited sessions remain usable. */ }
    }
    options.onCommit?.(locale)
    if (locale === current) return
    current = locale
    for (const listener of listeners) listener()
  }

  return {
    getLang: () => current,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener) } },
    setLang: (locale: LangCode) => {
      if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), '')
      if (!prepared.has(locale)) throw new MessageContractError('I18N_LOCALE_NOT_PREPARED', locale, '')
      revision++
      commit(locale, true)
    },
    changeLanguage: async (locale: LangCode, persist = true, canCommit?: () => boolean): Promise<boolean> => {
      if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), '')
      const requestedRevision = ++revision
      const isCurrent = () => requestedRevision === revision && (canCommit?.() ?? true)
      try {
        await options.prepare(locale)
        if (!isCurrent()) return false
        if (options.beforeCommit) await options.beforeCommit(locale, isCurrent)
      } catch (error) {
        if (!isCurrent()) return false
        throw error
      }
      if (!isCurrent()) return false
      prepared.add(locale)
      commit(locale, persist)
      return true
    },
  }
}
