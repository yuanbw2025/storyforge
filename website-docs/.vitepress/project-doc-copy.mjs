import { formatMessage } from '../../src/i18n/message-contract.mjs'
import catalog from '../../src/i18n/catalog.json' with { type: 'json' }

/** @typedef {keyof typeof catalog} DocLocale */
/** @typedef {import('../../src/i18n/types.js').MessageParams} MessageParams */
/** @typedef {{locale: string; messages: Readonly<Record<string, unknown>>}} ProjectDocBundle */

/** @param {unknown} value @returns {DocLocale} */
export function projectDocLocale(value) {
  if (typeof value !== 'string') throw Error('DOC_LOCALE_INVALID')
  const language = value.split('-')[0]
  const locale = language === 'zh' ? 'zh-CN' : language
  if (!Object.hasOwn(catalog, locale)) throw Error('DOC_LOCALE_INVALID')
  return /** @type {DocLocale} */ (locale)
}

/** The selected VitePress locale owns the prepared bundle. Author fields and
 * feedback content are never read, classified or translated by this reader.
 * @param {() => string} readLocale
 * @param {() => ProjectDocBundle | null | undefined} readBundle */
export function createProjectDocCopy(readLocale, readBundle) {
  return Object.freeze({
    /** @param {string} key @param {MessageParams} [params] @param {MessageParams} [englishParams] */
    text(key, params, englishParams) {
      return projectDocText(readLocale(), readBundle(), key, params, englishParams)
    },
  })
}

/** @param {unknown} language @param {ProjectDocBundle | null | undefined} bundle
 * @param {string} key @param {MessageParams} [params] @param {MessageParams} [englishParams] */
export function projectDocText(language, bundle, key, params, englishParams) {
  const locale = projectDocLocale(language)
  if (!bundle || bundle.locale !== locale || !bundle.messages || typeof bundle.messages !== 'object'
    || !/^\/source_[a-f0-9]{24}$/.test(key)) throw Error('DOC_RESOURCES_NOT_PREPARED')
  // Existing bilingual calls eagerly evaluated both argument lists. Keep
  // their original English parameter presentation without copying text.
  return formatMessage(locale, key, bundle.messages[key], locale === 'en' && englishParams ? englishParams : params)
}
