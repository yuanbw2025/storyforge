import { formatMessage } from '../../src/i18n/message-contract.mjs'

const locales = new Set(['zh-CN', 'en', 'fr', 'de', 'it', 'es'])

export function projectDocLocale(value) {
  if (typeof value !== 'string') throw Error('DOC_LOCALE_INVALID')
  const language = value.split('-')[0]
  const locale = language === 'zh' ? 'zh-CN' : language
  if (!locales.has(locale)) throw Error('DOC_LOCALE_INVALID')
  return locale
}

/** The selected VitePress locale owns the prepared bundle. Author fields and
 * feedback content are never read, classified or translated by this reader. */
export function createProjectDocCopy(readLocale, readBundle) {
  return Object.freeze({
    text(key, params, englishParams) {
      return projectDocText(readLocale(), readBundle(), key, params, englishParams)
    },
  })
}

export function projectDocText(language, bundle, key, params, englishParams) {
  const locale = projectDocLocale(language)
  if (!bundle || bundle.locale !== locale || !bundle.messages || typeof bundle.messages !== 'object'
    || !/^\/source_[a-f0-9]{24}$/.test(key)) throw Error('DOC_RESOURCES_NOT_PREPARED')
  // Existing bilingual calls eagerly evaluated both argument lists. Keep
  // their original English parameter presentation without copying text.
  return formatMessage(locale, key, bundle.messages[key], locale === 'en' && englishParams ? englishParams : params)
}
