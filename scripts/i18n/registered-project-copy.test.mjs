import assert from 'node:assert/strict'
import test from 'node:test'
import { projectResourceRows, registeredProjectCopies, registeredCopyForOccurrence, translatableSourceOccurrences } from './registered-project-copy.mjs'
import { bindProjectJsx } from './bind-project-jsx.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { projectSourceResources } from './project-source-projection.mjs'
import { createProjectCopyService } from '../../src/i18n/project-copy-core.mjs'
import { findHan } from './inventory.mjs'

/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @type {TranslationRow} */
const row = ['core', '/common.save', '保存', 'Save', 'Enregistrer', 'Speichern', 'Salva', 'Guardar']
/** @param {TranslationRow[]} rows @returns {TranslationTable} */
const table = rows => ({ version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows })

test('a binding run can use a complete alias while missing and partial translations remain in the source', () => {
  const path = 'src/pages/Test.tsx'
  const code = 'export function Panel(){return <><button>保存</button><p>尚未翻译</p><p>部分翻译</p></>}'
  /** @param {TranslationTable} master */
  const collect = master => collectRepositorySource({ table: master, includeEnglish: true,
    files: [{ path, area: 'application', status: 'text-scanned', han: findHan(code) }], readFile: () => code })
  const initial = table([row])
  const partial = collect(initial).rows.find(line => line[2] === '部分翻译')
  assert.ok(partial)
  const master = table([row, [partial[0], partial[1], partial[2], 'Partial translation', null, null, null, null]])
  const resources = new Map(projectResourceRows(master).map(item => [item.key, item]))
  const occurrences = collect(master).indexed[0].occurrences
  const candidates = translatableSourceOccurrences(occurrences, resources)
  const result = bindProjectJsx(path, code, candidates)
  assert.equal(result.bindings.length, 1)
  assert.equal(result.bindings[0].key, registeredProjectCopies(master)[0].key)
  assert.match(result.source, /<p>尚未翻译<\/p><p>部分翻译<\/p>/)
})

test('registered copies use the same master row through projection, collection and the real shared reader', async () => {
  const master = table([row]), alias = registeredProjectCopies(master)[0]
  const source = 'export function Panel(){return <button>保存</button>}'
  /** @param {string} text */
  const collect = text => collectRepositorySource({ table: master, includeEnglish: true,
    files: [{ path: 'src/pages/Test.tsx', area: 'application', status: 'text-scanned', han: findHan(text) }], readFile: () => text })
  const original = JSON.stringify(master), result = collect(source)
  assert.equal(result.indexed[0].occurrences[0].lookupKey, alias.key)
  assert.deepEqual(result.rows, [])
  const bound = collect(`import {ProjectCopyMessage as Copy} from '../i18n/project-copy-react'; export function Panel(){return <button><Copy id="${alias.key}"/></button>}`)
  assert.deepEqual(bound.rows, [])
  assert.deepEqual(bound.indexed[0].occurrences[0].references, [['core', '/common.save']])
  assert.equal(bound.indexed[0].occurrences[0].binding, 'bound-table-lookup')
  const { manifest, resources } = projectSourceResources(master, [alias.key])
  const service = createProjectCopyService(manifest, async (locale, bucket) => resources[locale][bucket])
  await service.prepare('en')
  assert.equal(service.translator('en').text(alias.key), 'Save')
  await service.prepare('de')
  assert.equal(service.translator('de').text(alias.key), 'Speichern')
  assert.equal(JSON.stringify(master), original)
})

test('ambiguous, structured and differently formatted registered candidates remain pending', () => {
  /** @type {TranslationRow} */
  const other = ['domain:other', '/save', ...row.slice(2)]
  /** @param {TranslationRow[]} rows */
  const inspect = rows => new Map(registeredProjectCopies(table(rows)).map(entry => [entry.reference.join('\0'), entry]))
  /** @type {[string, string][]} */
  const references = [['core', '/common.save'], ['domain:other', '/save']]
  const record = { text: '保存', params: [] }
  assert.ok(registeredCopyForOccurrence(record, references, inspect([row, other])))
  /** @type {TranslationRow} */
  const changed = [...other]; changed[4] = 'Sauvegarder'
  assert.equal(registeredCopyForOccurrence(record, references, inspect([row, changed])), undefined)
  assert.equal(registeredCopyForOccurrence(record, references, inspect([row, ['domain:other', '/save', { title: '保存' }, {}, {}, {}, {}, {}]])), undefined)
  /** @type {TranslationRow} */
  const braces = ['core', '/example', '{{name}}', '{{name}}', '{{name}}', '{{name}}', '{{name}}', '{{name}}']
  const entry = registeredProjectCopies(table([braces]))[0], map = inspect([braces])
  assert.equal(registeredCopyForOccurrence({ text: '{{name}}', params: [] }, [entry.reference], map), undefined)
  assert.ok(registeredCopyForOccurrence({ text: '{name}', params: [] }, [entry.reference], map))
})

test('only actual UI action copy uses the declared common core vocabulary over product-specific variants', () => {
  /** @type {TranslationRow} */
  const core = ['core', '/common/cancel', '取消', 'Cancel', 'Annuler', 'Abbrechen', 'Annulla', 'Cancelar']
  /** @type {TranslationRow} */
  const product = ['domain:other', '/cancel', '取消', 'Cancel operation', 'Annuler cette opération', 'Vorgang abbrechen', 'Annulla operazione', 'Cancelar operación']
  const entries = new Map(registeredProjectCopies(table([core, product])).map(entry => [entry.reference.join('\0'), entry]))
  /** @type {[string, string][]} */
  const references = [[product[0], product[1]], [core[0], core[1]]]
  assert.deepEqual(registeredCopyForOccurrence({ text: '取消', params: [], purpose: 'ui-text' }, references, entries)?.reference, core.slice(0, 2))
  assert.equal(registeredCopyForOccurrence({ text: '取消', params: [], purpose: 'project-fixed-text' }, references, entries), undefined)
})
