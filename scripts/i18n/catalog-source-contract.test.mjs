import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { canonicalContentSignature } from '../../src/i18n/content-signature.mjs'
import { messageCatalogSourceHash, validateCatalogSourceHashes } from '../../src/i18n/catalog-source-contract.mjs'

const codes = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']
/** @typedef {Record<string, Record<string, {title:string}>>} Catalogs */
/** @returns {Catalogs} */
const resources = () => ({ core: Object.fromEntries(codes.map(locale => [locale, { title: locale === 'zh-CN' ? '源文 {name}' : 'Source {name}' }])) })
/** @param {Catalogs} catalogs
 * @returns {{version:number,catalogs:Record<string,{sourceHash:string,translationSourceHashes:Record<string,string>,extra?:boolean}>,extra?:boolean}} */
const manifest = catalogs => ({ version: 1, catalogs: Object.fromEntries(Object.entries(catalogs).map(([id, translations]) => {
  const sourceHash = messageCatalogSourceHash(translations['zh-CN'])
  return [id, { sourceHash, translationSourceHashes: Object.fromEntries(codes.filter(code => code !== 'zh-CN').map(code => [code, sourceHash])) }]
})) })

test('canonical bytes retain existing nested keys, array order, omitted undefined and exact text', () => {
  const value = { z: undefined, b: [{ z: 2, a: 'A' }, null, 1], a: { z: false, a: ' {name}\n' } }
  const expected = '{"a":{"a":" {name}\\n","z":false},"b":[{"a":"A","z":2},null,1]}'
  assert.equal(canonicalContentSignature(value), expected)
  assert.equal(messageCatalogSourceHash(value), createHash('sha256').update(expected).digest('hex'))
  assert.throws(() => canonicalContentSignature(undefined), /I18N_CONTENT_NOT_SERIALIZABLE/)
  assert.notEqual(messageCatalogSourceHash({ a: ['x', 'y'] }), messageCatalogSourceHash({ a: ['y', 'x'] }))
})

test('all five target versions match actual Chinese source while display key order is immaterial', () => {
  const catalogs = resources(), evidence = manifest(catalogs)
  assert.doesNotThrow(() => validateCatalogSourceHashes(evidence, catalogs, codes))
  assert.equal(messageCatalogSourceHash({ b: 'B', a: 'A' }), messageCatalogSourceHash({ a: 'A', b: 'B' }))
})

test('same-key source edits invalidate original source evidence', () => {
  const catalogs = resources(), evidence = manifest(catalogs)
  catalogs.core['zh-CN'].title = '修改含义但保留 {name}'
  assert.throws(() => validateCatalogSourceHashes(evidence, catalogs, codes), /I18N_CATALOG_SOURCE_STALE/)
})

test('declared version tags cannot make an absent or malformed target dictionary ready', () => {
  for (const invalid of [undefined, null, 'not-a-catalog', []]) {
    const catalogs = resources(), evidence = manifest(catalogs)
    const malformed = { ...catalogs, core: { ...catalogs.core, en: invalid } }
    assert.throws(() => validateCatalogSourceHashes(evidence, malformed, codes), /I18N_CATALOG_SOURCE_MANIFEST_INVALID/)
  }
})

test('updating only source or English cannot silently carry four stale target versions', () => {
  const catalogs = resources(), evidence = manifest(catalogs)
  catalogs.core['zh-CN'].title = '新的源文 {name}'
  const current = messageCatalogSourceHash(catalogs.core['zh-CN'])
  evidence.catalogs.core.sourceHash = current
  assert.throws(() => validateCatalogSourceHashes(evidence, catalogs, codes), /I18N_CATALOG_TRANSLATION_SOURCE_STALE/)
  evidence.catalogs.core.translationSourceHashes.en = current
  assert.throws(() => validateCatalogSourceHashes(evidence, catalogs, codes), /I18N_CATALOG_TRANSLATION_SOURCE_STALE/)
  for (const locale of codes.filter(code => code !== 'zh-CN')) evidence.catalogs.core.translationSourceHashes[locale] = current
  assert.doesNotThrow(() => validateCatalogSourceHashes(evidence, catalogs, codes))
})

test('new, removed and renamed catalogs require exact version coverage', () => {
  for (const kind of ['new', 'removed', 'renamed']) {
    const catalogs = resources(), evidence = manifest(catalogs)
    if (kind === 'new') catalogs['domain:new'] = catalogs.core
    if (kind === 'removed') evidence.catalogs['domain:old'] = evidence.catalogs.core
    if (kind === 'renamed') { catalogs['domain:renamed'] = catalogs.core; delete catalogs.core }
    assert.throws(() => validateCatalogSourceHashes(evidence, catalogs, codes), /I18N_CATALOG_SOURCE_COVERAGE_INVALID/, kind)
  }
})

test('unknown versions, metadata fields, locales and malformed hashes fail closed', () => {
  for (const kind of ['version', 'unknown-root', 'unknown-entry', 'missing-locale', 'extra-locale', 'bad-source', 'bad-target']) {
    const catalogs = resources(), evidence = manifest(catalogs)
    if (kind === 'version') evidence.version = 2
    if (kind === 'unknown-root') evidence.extra = true
    if (kind === 'unknown-entry') evidence.catalogs.core.extra = true
    if (kind === 'missing-locale') delete evidence.catalogs.core.translationSourceHashes.fr
    if (kind === 'extra-locale') evidence.catalogs.core.translationSourceHashes.pt = '0'.repeat(64)
    if (kind === 'bad-source') evidence.catalogs.core.sourceHash = 'not-a-hash'
    if (kind === 'bad-target') evidence.catalogs.core.translationSourceHashes.it = 'not-a-hash'
    assert.throws(() => validateCatalogSourceHashes(evidence, catalogs, codes), /I18N_CATALOG_/, kind)
  }
})
