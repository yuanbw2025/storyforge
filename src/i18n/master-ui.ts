import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import type { DomainAgentId } from '../lib/agent/skill-registry'
import { displayTranslation, resolveCatalogMessage } from './core'
import { formatMessageParts, type MessagePart } from './message-contract.mjs'
import zh from './domains/master-ui/zh-CN.json'
import en from './domains/master-ui/en.json'
import fr from './domains/master-ui/fr.json'
import de from './domains/master-ui/de.json'
import it from './domains/master-ui/it.json'
import es from './domains/master-ui/es.json'

export const MASTER_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type MasterUIKey = keyof typeof zh
export function displayMasterUI(locale: LangCode, key: MasterUIKey, params?: MessageParams): string {
  return displayTranslation(locale, () => resolveCatalogMessage(MASTER_UI_CATALOGS, locale, key, params), { strict: import.meta.env.DEV })
}
export const masterUITranslator = (locale: LangCode) => (key: MasterUIKey, params?: MessageParams) => displayMasterUI(locale, key, params)
export function displayMasterUIParts(locale: LangCode, key: MasterUIKey, params?: MessageParams): MessagePart[] {
  let parts: MessagePart[] | undefined
  const text = displayTranslation(locale, () => {
    const text = resolveCatalogMessage(MASTER_UI_CATALOGS, locale, key, params)
    parts = formatMessageParts(locale, key, MASTER_UI_CATALOGS[locale][key], params)
    return text
  }, { strict: import.meta.env.DEV })
  return parts ?? [{ kind: 'literal', text }]
}
export function masterDomainLabels(locale: LangCode): Record<DomainAgentId, string> {
  const t = masterUITranslator(locale)
  return { 'world-origin': t('domainWorld'), character: t('domainCharacter'), inspiration: t('domainInspiration'), outline: t('domainOutline'), prose: t('domainProse') }
}
