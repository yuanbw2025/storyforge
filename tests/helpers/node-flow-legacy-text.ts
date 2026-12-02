import gold from '../fixtures/i18n/node-flow-text-source-v1.json'
import { messageCatalogSourceHash } from '../../src/i18n/catalog-source-contract.mjs'
import type { LangCode } from '../../src/i18n/catalog'
import type { NodeFlowSystemTextV1 } from '../../src/lib/node-authoring/flow-text-contract'

/** Portable shape shipped before removal of automatic field projection. */
export function legacyOverviewFlowText(locale: LangCode = 'en', count = 1905) {
  const messages = gold.messages[locale], name = messages.overviewName
  const description = messages.overviewDescription.replace('{count}', new Intl.NumberFormat(locale).format(count))
  const ref = (key: 'overviewName' | 'overviewDescription', value: string) => ({ version: 1 as const, domain: 'node-workspace' as const,
    key, locale, sourceHash: messageCatalogSourceHash(gold.messages['zh-CN'][key]), valueHash: messageCatalogSourceHash(value),
    ...(key === 'overviewDescription' ? { params: { count } } : {}) })
  const systemTextV1: NodeFlowSystemTextV1 = { version: 1, name: ref('overviewName', name), description: ref('overviewDescription', description) }
  return { name, description, systemTextV1 }
}
