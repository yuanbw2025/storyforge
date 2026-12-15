import { prepareProjectCopyLocale } from './project-copy'
import type { LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { OUTLINE_REQUEST_CATALOGS } from './outline-request-source'
import { prepareProseGenerationLocale } from './prose-generation'
import { prepareRegisteredContextLocale } from './registered-context'
import { prepareBuiltinPromptLocale } from './builtin-prompts'
import { prepareWorkIntentLocale } from './work-intent'

const DOMAIN = 'domain:outline-request'
const service = createMessageDomainLocaleService(DOMAIN, OUTLINE_REQUEST_CATALOGS['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => OUTLINE_REQUEST_CATALOGS)
export async function prepareOutlineRequestLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([prepareProjectCopyLocale(locale), service.prepare(locale), prepareProseGenerationLocale(locale), prepareRegisteredContextLocale(locale), prepareBuiltinPromptLocale(locale), prepareWorkIntentLocale(locale)])
}
