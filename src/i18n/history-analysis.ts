import { createMessageDomainLocaleService } from './message-domain'
import type { LangCode } from './catalog'
import type { HistoryAnalysisTranslator } from './history-analysis-source'
import source from './domains/history-analysis/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import { LocalizedMessageError } from './message-error'

const DOMAIN = 'domain:history-analysis'
export const HISTORY_ANALYSIS_SOURCE_HASH = manifest.catalogs[DOMAIN].sourceHash
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./history-analysis-catalogs')).HISTORY_ANALYSIS_CATALOGS)
export class HistoryAnalysisResourceError extends LocalizedMessageError {
  constructor(locale: LangCode, cause: unknown) { super(locale, 'common.unavailable', undefined, cause) }
}
export async function prepareHistoryAnalysisLocale(locale: LangCode): Promise<void> {
  try { await service.prepare(locale) }
  catch (cause) { throw new HistoryAnalysisResourceError(locale, cause) }
}
export const historyAnalysisTranslator: (locale: LangCode) => HistoryAnalysisTranslator = service.translator
