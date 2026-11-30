import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { NARRATIVE_BRIEF_CATALOGS } from './narrative-brief-source'
const DOMAIN = 'domain:narrative-brief'
const service = createMessageDomainLocaleService(DOMAIN, NARRATIVE_BRIEF_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => NARRATIVE_BRIEF_CATALOGS)
export async function prepareNarrativeBriefLocaleV1(locale: LangCode): Promise<void> { await service.prepare(locale) }
