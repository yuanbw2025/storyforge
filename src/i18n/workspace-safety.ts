import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import zh from './domains/workspace-safety/zh-CN.json'
import en from './domains/workspace-safety/en.json'
import fr from './domains/workspace-safety/fr.json'
import de from './domains/workspace-safety/de.json'
import it from './domains/workspace-safety/it.json'
import es from './domains/workspace-safety/es.json'

export const WORKSPACE_SAFETY_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type WorkspaceSafetyKey = keyof typeof zh
export function translateWorkspaceSafety(locale: LangCode, key: WorkspaceSafetyKey): string {
  return resolveCatalogMessage(WORKSPACE_SAFETY_CATALOGS, locale, key)
}
export function displayWorkspaceSafety(locale: LangCode, key: WorkspaceSafetyKey): string {
  return displayTranslation(locale, () => translateWorkspaceSafety(locale, key), { strict: import.meta.env.DEV })
}
/** The legacy Chinese service message is stable; UI rendering uses the identity. */
export class WorkspaceSafetyError extends Error {
  constructor(readonly key: WorkspaceSafetyKey) { super(translateWorkspaceSafety('zh-CN', key)) }
}
