import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { build } from 'esbuild'
import { sha256 as browserSha256 } from '../../src/i18n/catalog-sha256.browser.mjs'
import { sha256 as nodeSha256 } from '../../src/i18n/catalog-sha256.node.mjs'
import { canonicalContentSignature } from '../../src/i18n/content-signature.mjs'
import { messageCatalogSourceHash, validateCatalogSourceHashes } from '../../src/i18n/catalog-source-contract.mjs'

const codes = ['zh-CN', 'en', 'fr', 'de', 'it', 'es']

test('Node bootstrap and browser hash routes preserve exact bytes and all current source-catalogue identities', async () => {
  const root = new URL('../../src/i18n/', import.meta.url)
  const samples = [null, {}, { text: '原文 é 😀 {{literal}}\n\u2028\u2029' }, JSON.parse('{"__proto__":"own","constructor":"own","nested":[1,false,null]}')]
  for (const directory of fs.readdirSync(new URL('domains/', root), { withFileTypes: true }).filter(row => row.isDirectory())) samples.push(JSON.parse(fs.readFileSync(new URL('domains/' + directory.name + '/zh-CN.json', root), 'utf8')))
  for (const file of ['locales/zh-CN.json', 'preview/zh-CN.json']) samples.push(JSON.parse(fs.readFileSync(new URL(file, root), 'utf8')))
  samples.push(JSON.parse(fs.readFileSync(new URL('emergency.json', root), 'utf8'))['zh-CN'])
  const vectors = [new Uint8Array(), new Uint8Array(new Uint8Array([1, 2, 3, 4, 5]).buffer, 1, 3), ...samples.map(value => new TextEncoder().encode(canonicalContentSignature(value)))]
  for (const bytes of vectors) {
    const expected = createHash('sha256').update(bytes).digest('hex')
    assert.equal(Buffer.from(nodeSha256(bytes)).toString('hex'), expected)
    assert.equal(Buffer.from(browserSha256(bytes)).toString('hex'), expected)
  }
  const bundled = await build({ entryPoints: [fileURLToPath(new URL('../../src/i18n/catalog-source-contract.mjs', import.meta.url))],
    bundle: true, platform: 'browser', format: 'esm', target: 'es2020', write: false, metafile: true, logLevel: 'silent' })
  const inputs = Object.keys(bundled.metafile.inputs).map(file => file.replace(/\\/g, '/'))
  assert.ok(inputs.some(file => file.endsWith('/catalog-sha256.browser.mjs')))
  assert.equal(inputs.some(file => file.endsWith('/catalog-sha256.node.mjs')), false)
  const compiled = await import('data:text/javascript;base64,' + Buffer.from(bundled.outputFiles[0].text).toString('base64'))
  for (const sample of samples) assert.equal(compiled.messageCatalogSourceHash(sample), messageCatalogSourceHash(sample))
  assert.equal(Buffer.from(nodeSha256(new Uint8Array())).toString('hex'), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855')
})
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
