import type { LangCode } from './catalog'
import source from './domains/outline-workshop/zh-CN.json'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { LocalizedMessageError } from './message-error'
import { prepareRegisteredContextLocale } from './registered-context'
import type { OutlineWorkshopInstructionsV1 } from './outline-workshop-source'

const DOMAIN = 'domain:outline-workshop'
const load = async () => (await import('./outline-workshop-catalogs')).OUTLINE_WORKSHOP_CATALOGS
const service = createMessageDomainLocaleService(DOMAIN, source,
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, load)

/** Capture the entire five-node instruction resource, independent of later UI choices. */
export async function captureOutlineWorkshopInstructionsV1(locale: LangCode): Promise<OutlineWorkshopInstructionsV1> {
  await Promise.all([service.prepare(locale), prepareRegisteredContextLocale(locale)])
  const original = locale === 'zh-CN' ? source : (await load())[locale]
  const messages = Object.freeze({ ...original }), resourceVersion = messageCatalogSourceHash(messages)
  return Object.freeze({ locale, messages, resourceVersion, async assertCurrent() {
    const current = locale === 'zh-CN' ? source : (await load())[locale]
    if (messageCatalogSourceHash(messages) !== resourceVersion || messageCatalogSourceHash(current) !== resourceVersion) {
      throw new LocalizedMessageError(locale, 'common.unavailable')
    }
  } })
}
