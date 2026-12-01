import { readFileSync, writeFileSync, renameSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { formatMessage } from '../../src/i18n/message-contract.mjs'

// Generated from the same master table as the application dictionaries.
export const CLIENT_LOCALES = JSON.parse(readFileSync(new URL('./locales.json', import.meta.url), 'utf8'))
/** @param {string} locale @param {string} key @param {Record<string,string|number>} [params] */
export function nativeClientText(locale, key, params) {
  return formatMessage(locale, key, CLIENT_LOCALES.messages[locale]?.[key], params)
}
/** @param {{app:{isPackaged:boolean,getPath:(name:'userData')=>string,getLocale:()=>string}}} options */
export function createDesktopLanguage({ app }) {
  const directory = app.getPath('userData'), file = join(directory, 'client-language.json')
  const supported = Object.keys(CLIENT_LOCALES.catalog)
  /** @param {unknown} value @param {boolean} [preview] */
  const allowed = (value, preview = false) => typeof value === 'string' && supported.includes(value)
    && (CLIENT_LOCALES.catalog[value].ready || preview && !app.isPackaged)
  let locale = 'zh-CN'
  try {
    const code = Intl.getCanonicalLocales(app.getLocale().replaceAll('_', '-'))[0].split('-')[0]
    const matched = code === 'zh' ? 'zh-CN' : code
    locale = allowed(matched) ? matched : CLIENT_LOCALES.catalog.en.ready ? 'en' : 'zh-CN'
  } catch { /* The source locale remains available before OS locale discovery. */ }
  try {
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    if (saved.version === 1 && allowed(saved.locale, !app.isPackaged)) locale = saved.locale
  } catch { /* A missing or damaged preference cannot block author data. */ }
  return {
    getLocale: () => locale,
    /** @param {string} next @param {boolean} [preview] */
    setLocale(next, preview = false) {
      if (!allowed(next, preview)) throw new Error('SF_NATIVE_LOCALE_UNSUPPORTED')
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
  ipcMain.handle('client-language:set', (event, value) => {
    const frame = window.webContents.mainFrame
    const url = new URL(frame.url)
    if (window.isDestroyed() || event.sender !== window.webContents || event.senderFrame !== frame
      || url.origin !== origin || !url.pathname.startsWith('/storyforge/')) throw new Error('SF_NATIVE_LOCALE_UNTRUSTED_CALLER')
    if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 1 || !('locale' in value) || !Object.hasOwn(value, 'locale') || typeof value.locale !== 'string') throw new Error('SF_NATIVE_LOCALE_INVALID')
    language.setLocale(value.locale, !app.isPackaged && url.searchParams.get('i18nPreview') === '1')
  })
}
