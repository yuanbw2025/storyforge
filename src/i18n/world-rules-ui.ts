import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { resolveCatalogMessage } from './core'
import { LocalizedDomainError } from './domain-error'
import { authorSaveFailureText, isKnownAuthorSaveFailure } from './author-save'
import { WORLD_RULE_TREE, CONFLICT_PRIORITY_LABELS, type WorldRuleNodeDef } from '../lib/types/world-rules'
import { assertWorldRulesContextSources, worldRuleNodeLabel, RULE_PRIORITY_MESSAGE_KEYS } from '../lib/ai/world-rules-context-text'
import type { RegisteredContextTranslator } from './registered-context-source'
import zh from './domains/world-rules-ui/zh-CN.json'
import en from './domains/world-rules-ui/en.json'
import fr from './domains/world-rules-ui/fr.json'
import de from './domains/world-rules-ui/de.json'
import it from './domains/world-rules-ui/it.json'
import es from './domains/world-rules-ui/es.json'
// Reuse the original catalogs; no second copy of node names or priority text.
// UI metadata must also render before an AI request prepares its context.
import contextZh from './domains/registered-context/zh-CN.json'
import contextEn from './domains/registered-context/en.json'
import contextFr from './domains/registered-context/fr.json'
import contextDe from './domains/registered-context/de.json'
import contextIt from './domains/registered-context/it.json'
import contextEs from './domains/registered-context/es.json'

export const WORLD_RULE_UI_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
const contextCatalogs = { 'zh-CN': contextZh, en: contextEn, fr: contextFr, de: contextDe, it: contextIt, es: contextEs }
export type WorldRulesUiKey = keyof typeof zh
export type WorldRulesErrorKey = Extract<WorldRulesUiKey, `error${string}`>
export const worldRulesUiTranslator = (locale: LangCode) => (key: WorldRulesUiKey, params?: MessageParams) => resolveCatalogMessage(WORLD_RULE_UI_CATALOGS, locale, key, params)
export const worldRulesMessage = (key: WorldRulesUiKey, params?: MessageParams) => () => worldRulesUiTranslator(getLang())(key, params)
export const worldRulesDisplayContextTranslator = (locale: LangCode): RegisteredContextTranslator =>
  (key, params) => resolveCatalogMessage(contextCatalogs, locale, key, params)

export class WorldRulesGuardErrorV1 extends LocalizedDomainError {
  constructor(readonly key: WorldRulesErrorKey, diagnostic?: unknown) { super(worldRulesUiTranslator('zh-CN')(key), diagnostic) }
  formatNative(locale: LangCode): string { return worldRulesUiTranslator(locale)(this.key) }
}
export function worldRulesFailureText(locale: LangCode, cause: unknown, fallback: WorldRulesErrorKey = 'errorAction'): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : worldRulesUiTranslator(locale)(fallback)
}
/** Only the compiled taxonomy is translated. Custom node labels/hints are raw
 * author content; the caller keeps them separate from this pure projection. */
export function worldRuleTreePresentation(locale: LangCode): WorldRuleNodeDef[] {
  assertWorldRulesContextSources()
  const t = worldRulesUiTranslator(locale), context = worldRulesDisplayContextTranslator(locale)
  const seen = new Set<string>()
  const project = (node: WorldRuleNodeDef): WorldRuleNodeDef => ({
    ...node, label: worldRuleNodeLabel(node.id, context)!,
    ...(node.hints ? { hints: node.hints.map((hint, index) => {
      const key = ('hint_' + node.id.split('.').join('_') + '_' + index) as WorldRulesUiKey
      if (zh[key] !== hint || seen.has(key)) throw new Error('I18N_WORLD_RULE_HINT_SOURCE_CHANGED:' + node.id)
      seen.add(key); return t(key)
    }) } : {}),
    ...(node.children ? { children: node.children.map(project) } : {}),
  })
  const result = WORLD_RULE_TREE.map(project)
  if (seen.size !== Object.keys(zh).filter(key => key.startsWith('hint_')).length) throw new Error('I18N_WORLD_RULE_HINT_SOURCE_CHANGED')
  return result
}
export function worldRulePrioritiesPresentation(locale: LangCode) {
  assertWorldRulesContextSources()
  const t = worldRulesDisplayContextTranslator(locale)
  return (Object.keys(CONFLICT_PRIORITY_LABELS) as (keyof typeof CONFLICT_PRIORITY_LABELS)[]).map(value => ({ value, label: t(RULE_PRIORITY_MESSAGE_KEYS[value]!) }))
}
