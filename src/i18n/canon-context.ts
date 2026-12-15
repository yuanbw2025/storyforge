import { prepareRegisteredContextLocale } from './registered-context-service'
import type { LangCode } from './catalog'
import { createMessageDomainLocaleService } from './message-domain'
import source from './domains/canon-context/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { CODEX_FIELD_PRESENTATION_VERSION } from './codex-fields'

const DOMAIN = 'domain:canon-context'
export const CANON_CONTEXT_SOURCE_HASH = manifest.catalogs[DOMAIN].sourceHash
export const CANON_CONTEXT_PRESENTATION_VERSION = messageCatalogSourceHash({ canon: CANON_CONTEXT_SOURCE_HASH, registered: manifest.catalogs['domain:registered-context'].sourceHash, codex: CODEX_FIELD_PRESENTATION_VERSION })
const service = createMessageDomainLocaleService(DOMAIN, source, {
  version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] },
}, async () => (await import('./canon-context-catalogs')).CANON_CONTEXT_CATALOGS)
export async function prepareCanonContextLocale(locale: LangCode): Promise<void> {
  await prepareRegisteredContextLocale(locale)
  await service.prepare(locale)
}
export const canonContextTranslator = service.translator

/** Only registered, system-owned captions enter this lookup. Custom labels
 * and authored text bypass it. Registry drift fails before model delivery. */
export function canonContextSourceLabel(key: string, expected: string): void {
  if ((source as Record<string, string>)[key] !== expected) throw new Error(`I18N_CANON_LABEL_SOURCE_STALE:${key}`)
}
