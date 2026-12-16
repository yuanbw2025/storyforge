import assert from 'node:assert/strict'
import test from 'node:test'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { splitPromptResourceEntries, promptResourceChunkName, promptResourceChunksPlugin } from './prompt-resource-chunks.mjs'
import { parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { BUNDLE_BUDGETS } from '../check-bundle-size.mjs'
import ts from 'typescript'
const catalog = JSON.parse(readFileSync(new URL('../../src/i18n/prompts/catalog.json', import.meta.url), 'utf8'))
/** @param {string} code */
const dataModule = code => 'data:text/javascript;base64,' + Buffer.from(code).toString('base64')

for (const locale of ['en', 'fr', 'de', 'it', 'es']) test(locale + ' production modules round-trip the actual full resource with bounded pure-data chunks', async () => {
  const original = JSON.parse(readFileSync(new URL('../../src/i18n/prompts/' + locale + '.json', import.meta.url), 'utf8'))
  const before = JSON.stringify(original), plugin = promptResourceChunksPlugin()
  assert.equal(plugin.apply, 'build')
  const source = new URL('../../src/i18n/prompts/' + locale + '.json', import.meta.url).pathname
  /** @type {string[]} */
  const watched = []
  const context = { addWatchFile: (/** @type {string} */ file) => { watched.push(file) } }
  const transformed = plugin.transform.call(context, 'VITE_COMPILED_JSON_PLACEHOLDER', source)
  assert.ok(transformed)
  assert.deepEqual(watched, [source])
  const parts = [...transformed.code.matchAll(/import (part\d+) from ("[^"]*");/g)]
  assert.ok(parts.length > 1)
  let facade = transformed.code
  const names = new Set()
  for (const part of parts) {
    const id = JSON.parse(part[2]), code = plugin.load(id)
    assert.ok(typeof code === 'string')
    assert.equal(plugin.resolveId(id), id); assert.ok(promptResourceChunkName(id)); names.add(promptResourceChunkName(id))
    assert.ok(Buffer.byteLength(code, 'utf8') < BUNDLE_BUDGETS.scriptChunk.raw)
    const ast = ts.createSourceFile(id, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS)
    assert.ok(ast.statements.every(node => !ts.isImportDeclaration(node) && !(ts.isExportDeclaration(node) && node.moduleSpecifier)))
    facade = facade.replace(part[0], 'const ' + part[1] + '=(await import(' + JSON.stringify(dataModule(code)) + ')).default;')
  }
  assert.equal(names.size, parts.length)
  const module = await import(dataModule(facade))
  assert.equal(JSON.stringify(module.default), before)
  assert.equal(module.version, original.version); assert.equal(module.locale, locale)
  assert.deepEqual(module.entries, original.entries)
  assert.deepEqual(parsePromptResource(module.default, catalog, locale), original)
  assert.equal(JSON.stringify(original), before)
  assert.equal(plugin.transform.call(context, '', source + '?raw'), null)
  assert.equal(plugin.transform.call(context, '', source.replace('/prompts/', '/domains/')), null)
  assert.deepEqual(watched, [source])
})

test('preserves special own keys, exact Unicode and inert author strings in the production JSON modules', async () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-prompt-chunks-'))
  try {
    const folder = join(root, 'src/i18n/prompts'); mkdirSync(folder, { recursive: true })
    const path = join(folder, 'en.json')
    const resource = JSON.parse('{"version":1,"locale":"en","entries":{"__proto__":{"original":"原作者 é 😀 {{literal}} $&","choices":{"__proto__":"Original choice","constructor":"Original constructor"},"body":"\\u2028\\u2029; globalThis.SHOULD_NOT_EXECUTE = true;"}}}')
    writeFileSync(path, JSON.stringify(resource))
    const plugin = promptResourceChunksPlugin(), facade = plugin.transform.call({ addWatchFile() {} }, '', path)
    assert.ok(facade)
    const match = /import part0 from ("[^"]*");/.exec(facade.code)
    assert.ok(match)
    const code = plugin.load(JSON.parse(match[1]))
    assert.ok(typeof code === 'string')
    const actual = (await import(dataModule(code))).default
    assert.deepEqual(actual, resource.entries)
    assert.equal(Object.getPrototypeOf(actual), Object.prototype)
    assert.ok(Object.prototype.hasOwnProperty.call(actual, '__proto__'))
    assert.equal(Object.hasOwn(globalThis, 'SHOULD_NOT_EXECUTE'), false)
  } finally { rmSync(root, { recursive: true, force: true }) }
})

test('retains asset order and content while rejecting a single oversized asset or invalid budget', () => {
  const original = { version: 1, locale: 'en', entries: { A: { text: 'a'.repeat(40) }, B: { text: 'b'.repeat(40) }, C: { text: 'c'.repeat(40) } } }
  const split = splitPromptResourceEntries(original, 65)
  assert.equal(split.length, 3)
  assert.deepEqual(Object.fromEntries(split.flatMap(chunk => Object.entries(chunk))), original.entries)
  for (const chunk of split) assert.ok(Buffer.byteLength(JSON.stringify(chunk), 'utf8') <= 65)
  assert.throws(() => splitPromptResourceEntries(original, 10), /I18N_PROMPT_ASSET_EXCEEDS_RESOURCE_CHUNK: A/)
  for (const value of [0, -1, NaN, Infinity, 1.5]) assert.throws(() => splitPromptResourceEntries(original, value), /I18N_PROMPT_CHUNK_BUDGET_INVALID/)
  assert.equal(promptResourceChunkName('ordinary-module'), undefined)
})

test('content-addressed modules are stable across rebuilds and change when their real resource text changes', () => {
  const root = mkdtempSync(join(tmpdir(), 'storyforge-prompt-chunks-'))
  try {
    const folder = join(root, 'src/i18n/prompts'); mkdirSync(folder, { recursive: true })
    const path = join(folder, 'fr.json'), plugin = promptResourceChunksPlugin(), context = { addWatchFile() {} }
    writeFileSync(path, JSON.stringify({ version: 1, locale: 'fr', entries: { A: { text: 'Original text' } } }))
    const first = plugin.transform.call(context, '', path)
    assert.ok(first)
    assert.equal(plugin.transform.call(context, '', path)?.code, first.code)
    writeFileSync(path, JSON.stringify({ version: 1, locale: 'fr', entries: { A: { text: 'Revised text' } } }))
    const revised = plugin.transform.call(context, '', path)
    assert.ok(revised)
    assert.notEqual(revised.code, first.code)
    writeFileSync(path, JSON.stringify({ version: 1, locale: 'en', entries: {} }))
    assert.throws(() => plugin.transform.call(context, '', path), /I18N_PROMPT_RESOURCE_CHUNK_IDENTITY_INVALID/)
  } finally { rmSync(root, { recursive: true, force: true }) }
})
