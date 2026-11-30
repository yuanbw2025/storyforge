import { SUPPORTED_LOCALES, type LangCode } from './catalog'
import { resolveCatalogMessage } from './core'
import type { MessageParams } from './types'
import { validateCatalogSourceHashes } from './catalog-source-contract.mjs'
import { validateMessageCatalogs } from './message-contract.mjs'
import sourceManifest from './catalog-source-hashes.json'
import zh from './domains/theme-ui/zh-CN.json'
import en from './domains/theme-ui/en.json'
import fr from './domains/theme-ui/fr.json'
import de from './domains/theme-ui/de.json'
import it from './domains/theme-ui/it.json'
import es from './domains/theme-ui/es.json'

export const THEME_UI_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type ThemeMessageKey = keyof typeof zh
let validated = false

export function themeTranslator(locale: LangCode) {
  if (!validated) {
    const domain = 'domain:theme-ui'
    validateCatalogSourceHashes({ version: 1, catalogs: { [domain]: sourceManifest.catalogs[domain] } }, { [domain]: THEME_UI_MESSAGES }, SUPPORTED_LOCALES)
    if (validateMessageCatalogs(THEME_UI_MESSAGES, SUPPORTED_LOCALES).length
      || SUPPORTED_LOCALES.some(code => code !== 'zh-CN' && /\p{Script=Han}/u.test(JSON.stringify(THEME_UI_MESSAGES[code])))) throw new Error('I18N_THEME_RESOURCES_INVALID')
    validated = true
  }
  return (key: ThemeMessageKey, params?: MessageParams): string => resolveCatalogMessage(THEME_UI_MESSAGES, locale, key, params)
}
