import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { displayTranslation, resolveCatalogMessage } from './core'
import { BUILTIN_CATEGORIES, type CodexCategory, type CodexDomain } from '../lib/types/codex'
import zh from './domains/codex-ui/zh-CN.json'
import en from './domains/codex-ui/en.json'
import fr from './domains/codex-ui/fr.json'
import de from './domains/codex-ui/de.json'
import it from './domains/codex-ui/it.json'
import es from './domains/codex-ui/es.json'

export const CODEX_UI_CATALOGS = { 'zh-CN':zh,en,fr,de,it,es }
export type CodexUiKey = keyof typeof zh
export const codexUiTranslator = (locale:LangCode) => (key:CodexUiKey,params?:MessageParams) =>
  displayTranslation(locale,()=>resolveCatalogMessage(CODEX_UI_CATALOGS,locale,key,params),{strict:import.meta.env.DEV})

/** Only an unchanged built-in name is projected. Other category fields, keys,
 * IDs and authored names stay with their existing world owner. No data is written. */
export function codexCategoryDisplayName(locale:LangCode,category:Pick<CodexCategory,'name'|'builtInKey'>):string {
  const t=codexUiTranslator(locale)
  if(typeof category.name!=='string')return t('invalidCategoryName')
  const source=BUILTIN_CATEGORIES.find(seed=>seed.builtInKey===category.builtInKey)
  return source&&category.name===source.name
    ? t(('category_'+source.builtInKey) as CodexUiKey) : category.name
}
export function codexDomainDisplayName(locale:LangCode,domain:CodexDomain):string {
  return codexUiTranslator(locale)(('domain_'+domain) as CodexUiKey)
}
