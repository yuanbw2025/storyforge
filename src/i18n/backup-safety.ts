import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/backup-safety/zh-CN.json'
import en from './domains/backup-safety/en.json'
import fr from './domains/backup-safety/fr.json'
import de from './domains/backup-safety/de.json'
import it from './domains/backup-safety/it.json'
import es from './domains/backup-safety/es.json'

export const BACKUP_SAFETY_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type BackupSafetyKey = keyof typeof zh
export function translateBackupSafety(locale: LangCode, key: BackupSafetyKey, params?: MessageParams): string {
  return resolveCatalogMessage(BACKUP_SAFETY_CATALOGS, locale, key, params)
}
export function displayBackupSafety(locale: LangCode, key: BackupSafetyKey, params?: MessageParams): string {
  return displayTranslation(locale, () => translateBackupSafety(locale, key, params), { strict: import.meta.env.DEV })
}
