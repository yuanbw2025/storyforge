import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { CHAPTER_MEMORY_CATALOGS } from './chapter-memory-source'
const DOMAIN = 'domain:chapter-memory'
const service = createMessageDomainLocaleService(DOMAIN, CHAPTER_MEMORY_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => CHAPTER_MEMORY_CATALOGS)
export async function prepareChapterMemoryLocaleV1(locale: LangCode): Promise<void> { await service.prepare(locale) }
