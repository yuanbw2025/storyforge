import { createMessageDomainLocaleService } from './message-domain'
import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import source from './domains/master-generation/zh-CN.json'
import manifest from './catalog-source-hashes.json'

const DOMAIN = 'domain:master-generation'
export type MasterGenerationKey = keyof typeof source
export type MasterGenerationTranslator = (key: MasterGenerationKey, params?: MessageParams) => string
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./master-generation-catalogs')).MASTER_GENERATION_CATALOGS)
export const prepareMasterGenerationLocale = service.prepare
export const masterGenerationTranslator: (locale: LangCode) => MasterGenerationTranslator = service.translator
