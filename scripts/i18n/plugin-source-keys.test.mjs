import { projectCopyBucket } from '../../src/i18n/project-copy-core.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import {createHash} from 'node:crypto'
import JSZip from 'jszip'
import {pluginSourceBindings, referencePluginSourceBindings} from './plugin-source-keys.mjs'
import {appProjectSourceKeys} from './project-source-projection.mjs'
import {projectResourceRows} from './registered-project-copy.mjs'
import {messageParameters} from '../../src/i18n/message-contract.mjs'

/** @typedef {{path: string; sha256: string; id: string; version: string; members: {name: string; sha256: string}[]}} ArchiveEdition */
/** @typedef {{id: string; version: string; name: string; description: string; entry?: string;
 * dependencies: Record<string, string>}} PluginManifest */
/** @typedef {{id: string; version: string; digest: string; name: string; description: string;
 * dependencies: Record<string, string>}} CatalogEntry */
/** @typedef {{wholeProjectAccepted: boolean; resources: {masterSha256: string; keys: string[]}; catalog: {path: string};
 * packages: ArchiveEdition[]; manifests: {path: string; sha256: string; previous: PluginManifest}[];
 * sourceFiles: {path: string; bindings: {key: string}[]}[]}} ReferenceEvidence */

const key = '/source_91c0c39dab4b1bd5a10816a4'
const source = `import type {ExtensionContext as Ctx} from '@storyforge/plugin-sdk'; export default {activate(ctx:Ctx) {function View(){return ctx.i18n.text('${key}')} ctx.ui.registerView('view',View)}}`

test('recognizes literal SDK reads through the declared activation context and excludes other .text APIs', () => {
  assert.deepEqual(pluginSourceBindings(source, 'index.tsx').map(({key,parameters})=>({key,parameters})), [{key,parameters:[]}])
  assert.deepEqual(pluginSourceBindings(source.replace('@storyforge/plugin-sdk', './unrelated-sdk'), 'index.tsx'), [])
  assert.deepEqual(pluginSourceBindings(source.replace('ctx.i18n.text', 'other.i18n.text'), 'index.tsx'), [])
  assert.throws(()=>pluginSourceBindings(source.replace(`'${key}'`, 'dynamicKey'), 'index.tsx'), /I18N_PLUGIN_KEY_NOT_LITERAL/)
  assert.throws(()=>pluginSourceBindings(source.replace('function View(){', 'function View(ctx){'), 'index.tsx'), /I18N_PLUGIN_CONTEXT_SHADOWED/)
})

test('projects dynamic reference-module dependencies into the App only, without executing module code', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'storyforge-plugin-copy-'))
  try {
    fs.mkdirSync(path.join(root, 'examples/plugins/test/src'), {recursive:true})
    fs.writeFileSync(path.join(root, 'examples/plugins/test/src/index.tsx'), source.replace('function View(){', 'throw Error("DO_NOT_EXECUTE"); function View(){'))
    fs.mkdirSync(path.join(root, 'docs/roadmap/internationalization-source-index'), {recursive:true})
    assert.deepEqual(appProjectSourceKeys(root), [key])
    assert.deepEqual(appProjectSourceKeys(root, new Set()), [])
  } finally {fs.rmSync(root, {recursive:true, force:true})}
})

test('every shipped reference read has all six master resources with its exact declared parameter contract', () => {
  const root = path.resolve(import.meta.dirname, '../..')
  const rows = new Map(projectResourceRows(JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'),'utf8'))).map(entry=>[entry.key,entry]))
  const files = referencePluginSourceBindings(root).filter(file=>file.bindings.length)
  assert.equal(files.length,10)
  const nodeTailKeys = new Set(['/source_9a6ee23aa591a9f54270c355', '/source_7ba8c1df82bdc7f8f48d5127',
    '/source_dd24a8026f06e73318b5dcde', '/source_251d61387112fbf6e70b73c4'])
  for (const file of files) for (const binding of file.bindings) {
    const entry = rows.get(binding.key)
    assert.ok(entry, file.file+':'+binding.key)
    for (const [index, locale] of ['zh-CN','en','fr','de','it','es'].entries()) {
      /** @type {string | null} */
      const cell = entry.row[index+2]
      assert.ok(typeof cell==='string',file.file+':'+binding.key)
      assert.deepEqual(messageParameters(cell).sort(), binding.parameters, file.file+':'+binding.key)
      const loaded = JSON.parse(fs.readFileSync(path.join(root, 'src/i18n/project-copy', locale, projectCopyBucket(binding.key)+'.json'),'utf8'))
      assert.equal(loaded[binding.key], cell, 'App resource: '+locale+':'+binding.key)
      // These labels keep their existing input element after the translated
      // text. A future translation cannot silently move or drop that node.
      if (nodeTailKeys.has(binding.key)) assert.ok(cell.endsWith('{p0}'), locale+':'+binding.key)
    }
  }
})

test('new reference packages retain exact metadata/data authority and bind their shipped code to the native source receipt', async () => {
  const root = path.resolve(import.meta.dirname, '../..')
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root,file))
  /** @param {string | Buffer} bytes */
  const sha = bytes => createHash('sha256').update(bytes).digest('hex')
  /** @type {ReferenceEvidence} */
  const proof = JSON.parse(read('tests/fixtures/i18n/reference-plugin-views-20261211.json').toString('utf8'))
  assert.equal(proof.wholeProjectAccepted,false)
  // The archived 1.0.1 receipt covers the table at 6633ec0e0. Compare its
  // exact six-language rows in receipt order as the rest of the table grows.
  assert.equal(proof.resources.masterSha256, '5016157e2cdcce10022c07073cb05507dcbb4a7b3107be20cf37ef1c94f1fb91')
  const rows = new Map(projectResourceRows(JSON.parse(read('i18n/translations.json').toString('utf8'))).map(entry => [entry.key, entry.row]))
  const archived = proof.resources.keys.map(key => {
    const row = rows.get(key)
    assert.ok(row, key)
    return row
  })
  assert.equal(archived.length, 65)
  assert.equal(sha(JSON.stringify(archived)), 'deb2b6c4f7906f49a38eabc1be6dcc4ad4ffd2bbbc29e5aac1e9cefc81c9762a')
  // These are immutable 1.0.1 archive receipts. Current editable examples can
  // advance; the tests above check their actual SDK calls/resources separately.
  /** @type {{entries: CatalogEntry[]}} */
  const catalog = JSON.parse(read(proof.catalog.path).toString('utf8'))
  // The catalog can append versions; each retained archive entry is checked
  // against its own digest, original manifest and dependency tuple below.
  for (const pkg of proof.packages) {
    const bytes = read(pkg.path)
    assert.equal(sha(bytes),pkg.sha256)
    const zip = await JSZip.loadAsync(bytes)
    const manifestEntry = zip.file('manifest.json')
    assert.ok(manifestEntry)
    /** @type {PluginManifest} */
    const manifest = JSON.parse(await manifestEntry.async('string'))
    const source = proof.manifests.find(source=>source.previous.id===pkg.id)
    assert.ok(source)
    const expected = structuredClone(source.previous)
    expected.version=pkg.version
    for (const id of Object.keys(expected.dependencies)) if (proof.packages.some(pkg=>pkg.id===id)) expected.dependencies[id]='1.0.1'
    assert.equal(sha(Buffer.from(JSON.stringify(expected,null,2)+'\n')),source.sha256)
    assert.deepEqual(manifest,expected)
    const entry = catalog.entries.find(entry=>entry.id===pkg.id&&entry.version===pkg.version)
    if(!entry){
      /** @type {Pick<CatalogEntry, 'id' | 'version' | 'digest'>[]} */
      const retired=JSON.parse(read('tools/plugin-sdk/reference-retirements.json').toString('utf8')).entries
      assert.ok(retired.some(item=>item.id===pkg.id&&item.version===pkg.version&&item.digest===pkg.sha256),'Unlisted archive must have an exact retirement record')
      continue
    }
    assert.equal(entry.digest,pkg.sha256); assert.equal(entry.name,manifest.name); assert.equal(entry.description,manifest.description)
    assert.deepEqual(entry.dependencies,manifest.dependencies)
    for (const member of pkg.members) {
      const file = zip.file(member.name)
      assert.ok(file,member.name)
      assert.equal(sha(await file.async('nodebuffer')),member.sha256)
    }
    if (manifest.entry) {
      const entry = zip.file(manifest.entry)
      assert.ok(entry)
      const code = await entry.async('string')
      const module = proof.sourceFiles.find(file=>file.path===path.posix.join(path.posix.dirname(source.path),'src/index.tsx'))
      assert.ok(module)
      for (const binding of module.bindings) assert.ok(code.includes(binding.key))
    }
  }
})

test('retired Harbor rules are preserved, never selected and share all 57 localized leaves with the corrected package', async () => {
  const root = path.resolve(import.meta.dirname, '../..')
  /** @param {string} file */
  const read = file => fs.readFileSync(path.join(root, file))
  /** @type {{entries: {id:string;version:string;digest:string;reasonCode:string}[]}} */
  const retirements = JSON.parse(read('tools/plugin-sdk/reference-retirements.json').toString())
  /** @type {{entries: CatalogEntry[]}} */
  const catalog = JSON.parse(read('public/workshop/catalog.json').toString())
  const id = 'storyforge.harbor-rules'
  const retired = retirements.entries.find(row => row.id === id && row.version === '1.0.1')
  assert.ok(retired)
  assert.equal(retired.reasonCode, 'PACKAGE_RULE_VERSION_MISMATCH')
  assert.ok(!catalog.entries.some(row => row.digest === retired.digest || (row.id === id && row.version === retired.version)))
  const live = catalog.entries.find(row => row.id === id && row.version === '1.0.2')
  assert.ok(live)
  /** @param {{version:string;digest:string}} identity */
  async function rules(identity) {
    const bytes = read('public/workshop/packages/' + id + '-' + identity.version + '.sfplugin')
    assert.equal(createHash('sha256').update(bytes).digest('hex'), identity.digest)
    const zip = await JSZip.loadAsync(bytes)
    const member = zip.file('assets/rules.json')
    assert.ok(member)
    return JSON.parse(await member.async('string'))
  }
  const [invalid, current] = await Promise.all([rules(retired), rules(live)])
  assert.equal(invalid.ruleSystemVersion, '1.0.0')
  assert.equal(current.ruleSystemVersion, live.version)
  assert.deepEqual({ ...invalid, ruleSystemVersion: current.ruleSystemVersion }, current)
  /** @type {{ruleAssets: {pluginId:string;digest:string;fields:Record<string,string>}[]}} */
  const projection = JSON.parse(read('src/i18n/reference-plugin-copy.json').toString())
  assert.ok(!projection.ruleAssets.some(row => row.digest === retired.digest))
  const binding = projection.ruleAssets.find(row => row.pluginId === id && row.digest === live.digest)
  assert.ok(binding)
  assert.equal(Object.keys(binding.fields).length, 57)
  const table = JSON.parse(read('i18n/translations.json').toString())
  const copies = new Map(projectResourceRows(table).map(item => [item.key, item]))
  for (const [pointer, key] of Object.entries(binding.fields)) {
    const original = pointer.split('/').slice(1).reduce((value, name) => value[name], invalid)
    const row = copies.get(key)
    assert.ok(row, pointer)
    assert.equal(original, row.source)
    assert.equal(row.row.slice(2).filter(text => typeof text === 'string' && text.trim()).length, 6)
  }
})
