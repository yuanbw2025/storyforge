import type { LangCode } from './catalog'
import { displayTranslation, resolveCatalogMessage } from './core'
import { formatMessageParts, type MessagePart } from './message-contract.mjs'
import type { ConsistencyFindingMessageKey, ConsistencyFindingMessageRef } from '../lib/consistency/finding-messages'
import zhCN from './domains/consistency-findings/zh-CN.json'
import en from './domains/consistency-findings/en.json'
import fr from './domains/consistency-findings/fr.json'
import de from './domains/consistency-findings/de.json'
import it from './domains/consistency-findings/it.json'
import es from './domains/consistency-findings/es.json'

export const CONSISTENCY_FINDING_CATALOGS = { 'zh-CN': zhCN, en, fr, de, it, es }
export function translateConsistencyFinding(locale: LangCode, key: ConsistencyFindingMessageKey, params?: Record<string, string>): string {
  return resolveCatalogMessage(CONSISTENCY_FINDING_CATALOGS, locale, key, params)
}
export function displayConsistencyFinding(locale: LangCode, key: ConsistencyFindingMessageKey): string {
  return displayTranslation(locale, () => translateConsistencyFinding(locale, key), { strict: import.meta.env.DEV })
}
export type ConsistencyFindingDisplayPart = MessagePart & { original: boolean }
export function consistencyFindingMessageParts(locale: LangCode, ref: ConsistencyFindingMessageRef): ConsistencyFindingDisplayPart[] {
  const params = Object.fromEntries(Object.entries(ref.params ?? {}).map(([key, value]) =>
    [key, typeof value === 'string' ? value : translateConsistencyFinding(locale, value.key)]))
  // The common resolver validates locale/catalog availability; the same parser
  // retains only exact parameter boundaries for React's ordinary text escaping.
  translateConsistencyFinding(locale, ref.key, params)
  return formatMessageParts(locale, ref.key, CONSISTENCY_FINDING_CATALOGS[locale][ref.key], params).map(part => ({
    ...part, original: part.kind === 'parameter' && typeof ref.params?.[part.name] === 'string',
  }))
}
export function displayConsistencyFindingParts(locale: LangCode, ref: ConsistencyFindingMessageRef): ConsistencyFindingDisplayPart[] {
  try { return consistencyFindingMessageParts(locale, ref) }
  catch (cause) {
    return [{ kind: 'literal', original: false, text: displayTranslation(locale, () => { throw cause }, { strict: import.meta.env.DEV }) }]
  }
}
