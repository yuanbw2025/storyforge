import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { resolveCatalogMessage } from './core'
import { createMessageDomainLocaleService } from './message-domain'
import { prepareBuiltinPromptLocale } from './builtin-prompts'
import { prepareRegisteredContextLocale } from './registered-context'
import { LocalizedDomainError } from './domain-error'
import manifest from './catalog-source-hashes.json'
import zh from './domains/codex-generation/zh-CN.json'
import en from './domains/codex-generation/en.json'
import fr from './domains/codex-generation/fr.json'
import de from './domains/codex-generation/de.json'
import it from './domains/codex-generation/it.json'
import es from './domains/codex-generation/es.json'

export const CODEX_GENERATION_CATALOGS = { 'zh-CN': zh, en, fr, de, it, es }
export type CodexGenerationKey = keyof typeof zh
export const CODEX_ENTRY_LIMITS_V1 = Object.freeze({ entries: 200, name: 120, icon: 16, summary: 1000, description: 8000, tags: 5, evidenceQuotes: 5, quote: 500, importance: 5, fieldValue: 2000, tag: 60 })
const domain = 'domain:codex-generation'
const service = createMessageDomainLocaleService(domain, zh, {
  version: 1, catalogs: { [domain]: manifest.catalogs[domain] },
}, async () => CODEX_GENERATION_CATALOGS)

/** Cold read-only metadata is synchronous. New paid runs must prepare the whole
 * registered instruction set before freezing its original language/version. */
export const codexGenerationTranslator = (locale: LangCode) => (key: CodexGenerationKey, params?: MessageParams) =>
  resolveCatalogMessage(CODEX_GENERATION_CATALOGS, locale, key, params)

export async function prepareCodexGenerationLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareBuiltinPromptLocale(locale), prepareRegisteredContextLocale(locale)])
}

export class CodexGenerationErrorV1 extends LocalizedDomainError {
  constructor(readonly key: 'errorRequestChanged' | 'errorRequestBudget', diagnostic?: unknown) {
    super(codexGenerationTranslator('zh-CN')(key), diagnostic)
    this.name = 'CodexGenerationErrorV1'
  }
  formatNative(locale: LangCode): string { return codexGenerationTranslator(locale)(this.key) }
}
