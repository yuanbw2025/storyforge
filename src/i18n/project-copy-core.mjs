import { formatMessage, formatMessageParts, MessageContractError } from './message-contract.mjs'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'

/** @typedef {import('./project-copy-core.mjs').ProjectCopyManifest} ProjectCopyManifest */
/** @typedef {import('./project-copy-core.mjs').ProjectCopyParams} ProjectCopyParams */

const locales = /** @type {const} */ (['zh-CN', 'en', 'fr', 'de', 'it', 'es'])
/** @typedef {typeof locales[number]} LangCode */
// Route by the first five digest bits. Key identity stays independent of
// resource layout, including keys stored with historical receipts.
export const projectCopyBuckets = Object.freeze([...'0123456789abcdef'].flatMap(prefix => [prefix, prefix + 'h']))
const buckets = projectCopyBuckets
/** @param {string} key */
export function projectCopyBucket(key) {
  return key[8] + (/[89a-f]/.test(key[9]) ? 'h' : '')
}
/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
/** @param {unknown} value */
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
/** @param {unknown} value @param {readonly string[]} expected @returns {value is Record<string, unknown>} */
const sameKeys = (value, expected) => record(value) && Object.keys(value).sort().join('|') === [...expected].sort().join('|')

/** Project-owned fixed text only. Hosts supply the existing selected language;
 * consumers may retain a translator for an in-flight instruction. No author
 * record, browser preference, input language or model is read here.
 * @param {unknown} manifest
 * @param {(locale: LangCode, bucket: string) => Promise<unknown>} loadBucket */
export function createProjectCopyService(manifest, loadBucket) {
  /** @param {string} code @returns {never} */
  function fail(code, locale = '', key = '') { throw new MessageContractError(code, locale, key) }
  if (!sameKeys(manifest, ['schema', 'locales', 'buckets']) || manifest.schema !== 'storyforge.i18n.project-copy.v2'
    || JSON.stringify(manifest.locales) !== JSON.stringify(locales) || !sameKeys(manifest.buckets, buckets)
    || typeof loadBucket !== 'function') fail('I18N_PROJECT_MANIFEST_INVALID')
  for (const entry of Object.values(manifest.buckets)) {
    if (!sameKeys(entry, ['count', 'keyHash', 'sourceHash', 'resourceHashes'])
      || typeof entry.count !== 'number' || !Number.isSafeInteger(entry.count) || entry.count < 0
      || !hash(entry.keyHash) || !hash(entry.sourceHash) || !sameKeys(entry.resourceHashes, locales)
      || !Object.values(entry.resourceHashes).every(hash)) fail('I18N_PROJECT_MANIFEST_INVALID')
  }
  // Freeze our copy; mutation of a caller's imported object cannot change a
  // prepared resource or its source/translation alignment checks.
  const expected = /** @type {ProjectCopyManifest} */ (JSON.parse(JSON.stringify(manifest)))
  /** @type {Map<LangCode, Readonly<Record<string, string>>>} */
  const catalogs = new Map()
  /** @type {Map<LangCode, Promise<void>>} */
  const pending = new Map()
  /** @param {LangCode} locale */
  const check = locale => { if (!locales.includes(locale)) fail('I18N_UNSUPPORTED_LOCALE', String(locale)) }
  /** @param {LangCode} locale @param {string} bucket */
  async function readVerifiedBucket(locale, bucket) {
    const value = await loadBucket(locale, bucket), entry = expected.buckets[bucket]
    if (!record(value)) fail('I18N_PROJECT_RESOURCE_CHANGED', locale, bucket)
    const messages = Object.entries(value)
    if (messages.length !== entry.count
      || messages.some(([key, text]) => !/^\/source_[a-f0-9]{24}$/.test(key) || projectCopyBucket(key) !== bucket || typeof text !== 'string' || !text.trim())
      || messageCatalogSourceHash(Object.keys(value).sort()) !== entry.keyHash
      || messageCatalogSourceHash(value) !== entry.resourceHashes[locale]) fail('I18N_PROJECT_RESOURCE_CHANGED', locale, bucket)
    return /** @type {[string, string][]} */ (messages)
  }
  // Original template/concatenation values stay verbatim. In particular,
  // JSON numbers and indexes must not gain locale grouping or decimal marks.
  /** @param {ProjectCopyParams | undefined} params */
  const parameters = params => Object.fromEntries(Object.entries(params ?? {}).map(([key, item]) => [key, String(item)]))
  const service = {
    /** Reconstruct a previously saved message without selecting or preparing an entire UI language.
     * @param {LangCode} locale @param {string} key @param {ProjectCopyParams} params */
    async historicalParts(locale, key, params) {
      check(locale)
      if (!/^\/source_[a-f0-9]{24}$/.test(key)) fail('I18N_MISSING_MESSAGE', locale, key)
      if (catalogs.has(locale)) return service.translator(locale).parts(key, params)
      const messages = await readVerifiedBucket(locale, projectCopyBucket(key))
      const row = messages.find(([id]) => id === key)
      if (!row) fail('I18N_MISSING_MESSAGE', locale, key)
      return formatMessageParts(locale, key, row[1], parameters(params))
    },
    /** @param {LangCode} locale */
    isPrepared(locale) {
      check(locale)
      return catalogs.has(locale)
    },
    /** @param {LangCode} locale */
    async prepare(locale) {
      check(locale)
      if (catalogs.has(locale)) return
      const inFlight = pending.get(locale)
      if (inFlight) return inFlight
      const loading = Promise.all(buckets.filter(bucket => expected.buckets[bucket].count)
        .map(bucket => readVerifiedBucket(locale, bucket)))
        .then(parts => { catalogs.set(locale, Object.freeze(Object.fromEntries(parts.flat()))) })
        .finally(() => { pending.delete(locale) })
      pending.set(locale, loading)
      return loading
    },
    /** @param {LangCode} locale */
    translator(locale) {
      check(locale)
      const resource = catalogs.get(locale)
      if (!resource) fail('I18N_LOCALE_NOT_PREPARED', locale)
      /** @param {string} key */
      const value = key => {
        if (!Object.hasOwn(resource, key)) fail('I18N_MISSING_MESSAGE', locale, key)
        return resource[key]
      }
      return Object.freeze({
        /** @param {string} key @param {ProjectCopyParams} [params] */
        text: (key, params) => formatMessage(locale, key, value(key), parameters(params)),
        /** @param {string} key @param {ProjectCopyParams} [params] */
        parts: (key, params) => formatMessageParts(locale, key, value(key), parameters(params)),
      })
    },
  }
  return Object.freeze(service)
}
