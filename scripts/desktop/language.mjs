import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

// Generated from the same master table as the application dictionaries.
export const CLIENT_LOCALES = JSON.parse(readFileSync(new URL('./locales.json', import.meta.url), 'utf8'))
/** @param {string} locale @param {string} key @param {Record<string,string|number>} [params] */
export function nativeClientText(locale, key, params) {
  return formatMessage(locale, key, CLIENT_LOCALES.messages[locale]?.[key], params)
}
/** @typedef {{isPackaged:boolean,getPath:(name:'userData')=>string,getLocale:()=>string}} LanguageApp */

/** @param {unknown} value @param {boolean} [preview] */
function allowed(value, preview = false) {
  return typeof value === 'string' && Object.hasOwn(CLIENT_LOCALES.catalog, value)
    && (CLIENT_LOCALES.catalog[value].ready || preview)
}

/** @param {LanguageApp} app
 * @returns {string | null}
 */
function savedDesktopLocale(app) {
  try {
    const file = join(app.getPath('userData'), 'client-language.json')
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    if (saved.version === 1 && allowed(saved.locale, !app.isPackaged)) return saved.locale
  } catch { /* A missing or damaged preference cannot block startup. */ }
  return null
}

/** Startup can fail before the window or the OS locale service is ready.
 * @param {LanguageApp} app
 * @returns {string}
 */
export function readDesktopLocale(app) {
  const saved = savedDesktopLocale(app)
  if (saved) return saved
  try {
    const code = Intl.getCanonicalLocales(app.getLocale().replaceAll('_', '-'))[0].split('-')[0]
    const matched = code === 'zh' ? 'zh-CN' : code
    if (allowed(matched)) return matched
  } catch { /* Use the same default as the web client when OS discovery fails. */ }
  return 'en'
}

/** @param {{app:LanguageApp,onLocaleChange?:(locale:string)=>void}} options */
export function createDesktopLanguage({ app, onLocaleChange }) {
  const directory = app.getPath('userData'), file = join(directory, 'client-language.json')
  let locale = readDesktopLocale(app)
  onLocaleChange?.(locale)
  return {
    getLocale: () => locale,
    getSavedLocale: () => savedDesktopLocale(app),
    /** @param {string} next @param {boolean} [preview] */
    setLocale(next, preview = false) {
      if (!allowed(next, preview && !app.isPackaged)) throw new Error('SF_NATIVE_LOCALE_UNSUPPORTED')
      if (next !== locale) onLocaleChange?.(next)
      locale = next
      try {
        mkdirSync(directory, { recursive: true })
        writeFileSync(file + '.tmp', JSON.stringify({ version: 1, locale }) + '\n', { mode: 0o600 })
        renameSync(file + '.tmp', file)
      } catch { console.warn('[SF_NATIVE_LOCALE_NOT_PERSISTED]') }
    },
    /** @param {string} key @param {Record<string,string|number>} [params] */
    text: (key, params) => nativeClientText(locale, key, params),
  }
}

/** @param {{language:ReturnType<typeof createDesktopLanguage>,window:{isDestroyed:()=>boolean,webContents:{mainFrame:{url:string}}},ipcMain:{handle:(channel:string,handler:(event:{sender:unknown,senderFrame:unknown},value:unknown)=>void)=>void},origin:string,app:{isPackaged:boolean}}} options */
export function installLanguageBridge({ language, window, ipcMain, origin, app }) {
  /** @param {{sender:unknown,senderFrame:unknown}} event */
  function trustedFrameUrl(event) {
    const frame = window.webContents.mainFrame
    const url = new URL(frame.url)
    if (window.isDestroyed() || event.sender !== window.webContents || event.senderFrame !== frame
      || url.origin !== origin || !url.pathname.startsWith('/storyforge/')) throw new Error('SF_NATIVE_LOCALE_UNTRUSTED_CALLER')
    return url
  }
  ipcMain.handle('client-language:get', event => {
    trustedFrameUrl(event)
    return { locale: language.getSavedLocale() }
  })
  ipcMain.handle('client-language:set', (event, value) => {
    const url = trustedFrameUrl(event)
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 1 || !('locale' in value) || !Object.hasOwn(value, 'locale') || typeof value.locale !== 'string') throw new Error('SF_NATIVE_LOCALE_INVALID')
    language.setLocale(value.locale, !app.isPackaged && url.searchParams.get('i18nPreview') === '1')
  })
}
