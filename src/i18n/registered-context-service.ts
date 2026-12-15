// Load dictionaries before any application registry or store is evaluated.
import { createMessageDomainLocaleService } from './message-domain'
import type { LangCode } from './catalog'
import type { RegisteredContextTranslator } from './registered-context-source'
import source from './domains/registered-context/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import { prepareProjectCopyLocale } from './project-copy'

const DOMAIN = 'domain:registered-context'
export const REGISTERED_CONTEXT_SOURCE_HASH = manifest.catalogs[DOMAIN].sourceHash

/** Existing API retained for source-contract regression fixtures. */
export function createRegisteredContextLocaleService(chinese: unknown, sourceManifest: unknown, load: () => Promise<Record<LangCode, unknown>>): { prepare(locale: LangCode): Promise<void>; translator(locale: LangCode): RegisteredContextTranslator } {
  return createMessageDomainLocaleService(DOMAIN, chinese, sourceManifest, load)
}

const service = createRegisteredContextLocaleService(source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./registered-context-catalogs')).REGISTERED_CONTEXT_CATALOGS)
export async function prepareRegisteredContextLocale(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareProjectCopyLocale(locale)])
}
export const registeredContextTranslator: (locale: LangCode) => RegisteredContextTranslator = service.translator
