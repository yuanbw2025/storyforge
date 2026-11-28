import { createMessageDomainLocaleService } from './message-domain'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import source from './domains/history-generation/zh-CN.json'
import manifest from './catalog-source-hashes.json'

const DOMAIN = 'domain:history-generation'
export type HistoryGenerationKey = keyof typeof source
export type HistoryGenerationTranslator = (key: HistoryGenerationKey, params?: MessageParams) => string
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./history-generation-catalogs')).HISTORY_GENERATION_CATALOGS)
export const prepareHistoryGenerationLocale = service.prepare
export const historyGenerationTranslator: (locale: LangCode) => HistoryGenerationTranslator = service.translator

/** Finite owned refusal; the original Skill registry remains canonical. */
export class HistoryGenerationError extends Error {
  constructor(readonly locale: LangCode, readonly key: Extract<HistoryGenerationKey, `error${string}`>) {
    super(historyGenerationTranslator(locale)(key))
  }
}
