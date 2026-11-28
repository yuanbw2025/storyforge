import { LocalizedMessageError } from './message-error'
import { isLangCode, SUPPORTED_LOCALES, type LangCode } from './catalog'
import { formatMessage, MessageContractError, validateMessageCatalogs } from './message-contract.mjs'
import { validateCatalogSourceHashes } from './catalog-source-contract.mjs'
import type { MessageParams } from './types'
export type MessageDomainTranslator = (key: string, params?: MessageParams) => string
/** Validate all six resources before publishing any foreign renderer. Callers
 * pass a captured locale; this boundary never reads a mutable UI preference. */
export function createMessageDomainLocaleService(
  domain: string,
  chinese: unknown,
  sourceManifest: unknown,
  load: () => Promise<Record<LangCode, unknown>>,
) {
  let catalogs: Record<LangCode, unknown> = { 'zh-CN': chinese, en: undefined, fr: undefined, de: undefined, it: undefined, es: undefined }
  let ready = false
  let loading: Promise<void> | undefined
  function check(locale: LangCode) {
    if (!isLangCode(locale)) throw new MessageContractError('I18N_UNSUPPORTED_LOCALE', String(locale), domain)
  }
  return {
    async prepare(locale: LangCode): Promise<void> {
      check(locale)
      if (locale === 'zh-CN' || ready) return
      try {
        loading ??= load().then(resources => {
          validateCatalogSourceHashes(sourceManifest, { [domain]: resources }, SUPPORTED_LOCALES)
          const issues = validateMessageCatalogs(resources, SUPPORTED_LOCALES)
          if (issues.length) throw new MessageContractError(issues[0].code, issues[0].locale, issues[0].key)
          for (const code of SUPPORTED_LOCALES) {
            if (code !== 'zh-CN' && /\p{Script=Han}/u.test(JSON.stringify(resources[code]))) {
              throw new MessageContractError('I18N_UNTRANSLATED_RESOURCE', code, domain)
            }
          }
          catalogs = resources
          ready = true
        }).finally(() => { loading = undefined })
        await loading
      } catch (cause) {
        throw new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed', undefined, cause)
      }
    },
    translator(locale: LangCode): MessageDomainTranslator {
      check(locale)
      if (locale !== 'zh-CN' && !ready) throw new LocalizedMessageError(locale, 'promptLibrary.translationLoadFailed')
      // Retain the exact validated resource, independent of later global choices.
      const resource = catalogs[locale] as Record<string, unknown>
      return (key, params) => formatMessage(locale, key, resource[key], params)
    },
  }
}

