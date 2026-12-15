import { isLangCode, type LangCode } from './catalog'
import manifest from './catalog-source-hashes.json'
import { createMessageDomainLocaleService } from './message-domain'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { NODE_CONTEXT_MESSAGES, NodeContextLanguageErrorV1, parseNodeContextLanguageV1, type NodeContextLanguageV1 } from './node-context-source'
import { prepareCanonContextLocale } from './canon-context'
import { CANON_CONTEXT_CATALOGS } from './canon-context-catalogs'
import { REGISTERED_CONTEXT_CATALOGS } from './registered-context-catalogs'
import { prepareWorkIntentLocale, captureWorkGenrePresentationV1 } from './work-intent'
import { WORK_INTENT_CATALOGS } from './work-intent-catalogs'
import { CODEX_FIELD_CATALOGS } from './codex-fields'
import { CODEX_UI_CATALOGS } from './codex-ui'

const DOMAIN = 'domain:node-context'
const service = createMessageDomainLocaleService(DOMAIN, NODE_CONTEXT_MESSAGES['zh-CN'],
  { version: 1, catalogs: { [DOMAIN]: manifest.catalogs[DOMAIN] } }, async () => NODE_CONTEXT_MESSAGES)

/** Complete preparation happens before an authoritative DB snapshot. Checking
 * the captured bytes below is synchronous and performs no DB read or import. */
export async function prepareNodeContextLocaleV1(locale: LangCode): Promise<void> {
  await Promise.all([service.prepare(locale), prepareCanonContextLocale(locale), prepareWorkIntentLocale(locale)])
}

export function captureNodeContextLanguageV1(locale: LangCode): NodeContextLanguageV1 {
  if (!isLangCode(locale)) throw new NodeContextLanguageErrorV1('errorInvalid')
  const resources = {
    format: 'node-canon-context-v1', messages: NODE_CONTEXT_MESSAGES[locale],
    registered: REGISTERED_CONTEXT_CATALOGS[locale], canon: CANON_CONTEXT_CATALOGS[locale],
    codexFields: CODEX_FIELD_CATALOGS[locale],
    codexCategories: Object.fromEntries(Object.entries(CODEX_UI_CATALOGS[locale]).filter(([key]) => key.startsWith('category_') || key === 'schemaPresentation')),
    workIntent: WORK_INTENT_CATALOGS[locale], genrePresentation: captureWorkGenrePresentationV1(locale),
  }
  return { version: 1, locale, resourceVersion: messageCatalogSourceHash(resources) }
}

export function assertCurrentNodeContextLanguageV1(value: NodeContextLanguageV1): void {
  const captured = parseNodeContextLanguageV1(value)
  if (captureNodeContextLanguageV1(captured.locale).resourceVersion !== captured.resourceVersion) throw new NodeContextLanguageErrorV1('errorChanged')
}
