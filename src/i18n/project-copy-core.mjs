import { formatMessage, formatMessageParts, MessageContractError } from './message-contract.mjs'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
const buckets = [... '0123456789abcdef']
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
const sameKeys = (value, expected) => record(value) && Object.keys(value).sort().join('|') === [...expected].sort().join('|')

/** Project-owned fixed text only. Hosts supply the existing selected language;
 * consumers may retain a translator for an in-flight instruction. No author
 * record, browser preference, input language or model is read here. */
export function createProjectCopyService(manifest, loadBucket) {
  const fail = (code, locale = '', key = '') => { throw new MessageContractError(code, locale, key) }
  if (!sameKeys(manifest, ['schema', 'locales', 'buckets']) || manifest.schema !== 'storyforge.i18n.project-copy.v1'
    || JSON.stringify(manifest.locales) !== JSON.stringify(locales) || !sameKeys(manifest.buckets, buckets)
    || typeof loadBucket !== 'function') fail('I18N_PROJECT_MANIFEST_INVALID')
  for (const entry of Object.values(manifest.buckets)) {
    if (!sameKeys(entry, ['count', 'keyHash', 'sourceHash', 'resourceHashes']) || !Number.isSafeInteger(entry.count) || entry.count < 0
      || !hash(entry.keyHash) || !hash(entry.sourceHash) || !sameKeys(entry.resourceHashes, locales)
      || !Object.values(entry.resourceHashes).every(hash)) fail('I18N_PROJECT_MANIFEST_INVALID')
  }
  // Freeze our copy; mutation of a caller's imported object cannot change a
  // prepared resource or its source/translation alignment checks.
  const expected = JSON.parse(JSON.stringify(manifest))
  const catalogs = new Map(), pending = new Map()
  const check = locale => { if (!locales.includes(locale)) fail('I18N_UNSUPPORTED_LOCALE', String(locale)) }
  const service = {
    isPrepared(locale) {
      check(locale)
      return catalogs.has(locale)
    },
    async prepare(locale) {
      check(locale)
      if (catalogs.has(locale)) return
      if (pending.has(locale)) return pending.get(locale)
      const loading = Promise.all(buckets.filter(bucket => expected.buckets[bucket].count).map(async bucket => {
        const value = await loadBucket(locale, bucket), entry = expected.buckets[bucket]
        if (!record(value) || Object.keys(value).length !== entry.count
          || Object.keys(value).some(key => !/^\/source_[a-f0-9]{24}$/.test(key) || key[8] !== bucket || typeof value[key] !== 'string' || !value[key].trim())
          || messageCatalogSourceHash(Object.keys(value).sort()) !== entry.keyHash
          || messageCatalogSourceHash(value) !== entry.resourceHashes[locale]) fail('I18N_PROJECT_RESOURCE_CHANGED', locale, bucket)
        return Object.entries(value)
      })).then(parts => { catalogs.set(locale, Object.freeze(Object.fromEntries(parts.flat()))) })
        .finally(() => { pending.delete(locale) })
      pending.set(locale, loading)
      return loading
    },
    translator(locale) {
      check(locale)
      const resource = catalogs.get(locale)
      if (!resource) fail('I18N_LOCALE_NOT_PREPARED', locale)
      const value = key => {
        if (!Object.hasOwn(resource, key)) fail('I18N_MISSING_MESSAGE', locale, key)
        return resource[key]
      }
      // Original template/concatenation values stay verbatim. In particular,
      // JSON numbers and indexes must not gain locale grouping or decimal marks.
      const parameters = params => Object.fromEntries(Object.entries(params ?? {}).map(([key, item]) => [key, String(item)]))
      return Object.freeze({
        text: (key, params) => formatMessage(locale, key, value(key), parameters(params)),
        parts: (key, params) => formatMessageParts(locale, key, value(key), parameters(params)),
      })
    },
  }
  return Object.freeze(service)
}
