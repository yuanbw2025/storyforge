import { sha256 } from '@noble/hashes/sha2.js'
import { canonicalContentSignature } from './content-signature.mjs'

/** @param {unknown} value @returns {value is Record<string, unknown>} */
const record = value => value !== null && typeof value === 'object' && !Array.isArray(value)
/** @param {unknown} value @returns {value is string} */
const hash = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value)
/** @param {Record<string, unknown>} value */
const keys = value => Object.keys(value).sort().join('|')
/** @param {string} code @returns {never} */
const fail = code => { throw new Error(code) }

/** @param {unknown} source */
export function messageCatalogSourceHash(source) {
  const bytes = new TextEncoder().encode(canonicalContentSignature(source))
  return Array.from(sha256(bytes), byte => byte.toString(16).padStart(2, '0')).join('')
}

/** Version alignment, not proof of semantic translation or human acceptance.
 * Every discovered catalog must be declared; source edits invalidate each
 * target's explicit source-version tag even when message keys stay unchanged.
 * @param {unknown} manifest @param {unknown} catalogs
 * @param {readonly string[]} localeCodes @param {string} sourceLocale */
export function validateCatalogSourceHashes(manifest, catalogs, localeCodes, sourceLocale = 'zh-CN') {
  if (!record(manifest) || manifest.version !== 1 || keys(manifest) !== 'catalogs|version'
    || !record(manifest.catalogs) || !record(catalogs) || !Object.keys(catalogs).length
    || keys(manifest.catalogs) !== keys(catalogs)
    || !Array.isArray(localeCodes) || new Set(localeCodes).size !== localeCodes.length
    || !localeCodes.includes(sourceLocale)) fail('I18N_CATALOG_SOURCE_COVERAGE_INVALID')
  const targets = localeCodes.filter(locale => locale !== sourceLocale).sort().join('|')
  for (const [id, resources] of Object.entries(catalogs)) {
    const entry = manifest.catalogs[id]
    if (!record(resources) || keys(resources) !== [...localeCodes].sort().join('|')
      || Object.values(resources).some(value => !record(value))
      || !record(entry) || keys(entry) !== 'sourceHash|translationSourceHashes'
      || !hash(entry.sourceHash) || !record(entry.translationSourceHashes)
      || keys(entry.translationSourceHashes) !== targets
      || Object.values(entry.translationSourceHashes).some(value => !hash(value))) fail('I18N_CATALOG_SOURCE_MANIFEST_INVALID')
    if (messageCatalogSourceHash(resources[sourceLocale]) !== entry.sourceHash) fail('I18N_CATALOG_SOURCE_STALE')
    if (Object.values(entry.translationSourceHashes).some(value => value !== entry.sourceHash)) fail('I18N_CATALOG_TRANSLATION_SOURCE_STALE')
  }
}
