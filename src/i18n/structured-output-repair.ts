import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { STRUCTURED_OUTPUT_REPAIR_CATALOGS } from './structured-output-repair-source'
import type { LangCode } from './catalog'
const DOMAIN = 'domain:structured-output-repair'
const service = createMessageDomainLocaleService(DOMAIN, STRUCTURED_OUTPUT_REPAIR_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => STRUCTURED_OUTPUT_REPAIR_CATALOGS)
export async function prepareStructuredOutputRepairLocaleV1(locale: LangCode): Promise<void> { await service.prepare(locale) }
export { captureStructuredOutputRepairV1 } from './structured-output-repair-source'
