import type { LangCode } from './catalog'
import { createMessageDomainLocaleService } from './message-domain'
import manifest from './catalog-source-hashes.json'
import { OUTLINE_RULES_CONTENT_CATALOGS } from './outline-rules-content-source'
export * from './outline-rules-content-source'

const DOMAIN = 'domain:outline-rules-content'
const service = createMessageDomainLocaleService(DOMAIN, OUTLINE_RULES_CONTENT_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => OUTLINE_RULES_CONTENT_CATALOGS)
export const prepareOutlineRulesContentLocaleV1 = (locale: LangCode): Promise<void> => service.prepare(locale)
