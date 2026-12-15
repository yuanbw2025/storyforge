import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/native-client/zh-CN.json'
import en from './domains/native-client/en.json'
import fr from './domains/native-client/fr.json'
import de from './domains/native-client/de.json'
import it from './domains/native-client/it.json'
import es from './domains/native-client/es.json'

export const NATIVE_CLIENT_MESSAGES = { 'zh-CN': zh, en, fr, de, it, es }
export type NativeClientKey = keyof typeof zh
export function nativeClientText(locale: LangCode, key: NativeClientKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(NATIVE_CLIENT_MESSAGES, locale, key, params), { strict: import.meta.env.DEV })
}

const errorKeys = ['actionFailed', 'updateNetwork', 'desktopOnly', 'openInstallerFailed', 'androidDebug', 'androidNetwork', 'androidDownloadFailed', 'androidInstallFailed'] as const
type ClientErrorKey = typeof errorKeys[number]
const legacyErrors = new Map<string, ClientErrorKey>()
for (const messages of Object.values(NATIVE_CLIENT_MESSAGES)) for (const key of errorKeys) legacyErrors.set(messages[key], key)
/** Older client versions return message text; new clients also return a stable key. */
export function clientErrorKey(error?: string, key?: string): ClientErrorKey | undefined {
  return errorKeys.find(value => value === key) ?? (error ? legacyErrors.get(error) : undefined)
}
