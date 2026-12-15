import assert from 'node:assert/strict'
import test from 'node:test'
import { registeredProjectCopies, registeredCopyForOccurrence } from './registered-project-copy.mjs'
import { collectRepositorySource } from './collect-source-text.mjs'
import { projectSourceResources } from './project-source-projection.mjs'
import { createProjectCopyService } from '../../src/i18n/project-copy-core.mjs'
import { findHan } from './inventory.mjs'

const row = ['core', '/common.save', '保存', 'Save', 'Enregistrer', 'Speichern', 'Salva', 'Guardar']
const table = rows => ({ version: 1, columns: ['catalog', 'key', 'zh-CN', 'en', 'fr', 'de', 'it', 'es'], rows })

test('registered copies use the same master row through projection, collection and the real shared reader', async () => {
  const master = table([row]), alias = registeredProjectCopies(master)[0]
  const source = 'export function Panel(){return <button>保存</button>}'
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
  const other = ['domain:other', '/save', ...row.slice(2)]
  const inspect = rows => new Map(registeredProjectCopies(table(rows)).map(entry => [entry.reference.join('\0'), entry]))
  const record = { text: '保存', params: [] }, references = [['core', '/common.save'], ['domain:other', '/save']]
  assert.ok(registeredCopyForOccurrence(record, references, inspect([row, other])))
  const changed = [...other]; changed[4] = 'Sauvegarder'
  assert.equal(registeredCopyForOccurrence(record, references, inspect([row, changed])), undefined)
  assert.equal(registeredCopyForOccurrence(record, references, inspect([row, ['domain:other', '/save', { title: '保存' }, {}, {}, {}, {}, {}]])), undefined)
  const braces = ['core', '/example', '{{name}}', '{{name}}', '{{name}}', '{{name}}', '{{name}}', '{{name}}']
  const entry = registeredProjectCopies(table([braces]))[0], map = inspect([braces])
  assert.equal(registeredCopyForOccurrence({ text: '{{name}}', params: [] }, [entry.reference], map), undefined)
  assert.ok(registeredCopyForOccurrence({ text: '{name}', params: [] }, [entry.reference], map))
})

test('only actual UI action copy uses the declared common core vocabulary over product-specific variants', () => {
  const core = ['core', '/common/cancel', '取消', 'Cancel', 'Annuler', 'Abbrechen', 'Annulla', 'Cancelar']
  const product = ['domain:other', '/cancel', '取消', 'Cancel operation', 'Annuler cette opération', 'Vorgang abbrechen', 'Annulla operazione', 'Cancelar operación']
  const entries = new Map(registeredProjectCopies(table([core, product])).map(entry => [entry.reference.join('\0'), entry]))
  const references = [product.slice(0, 2), core.slice(0, 2)]
  assert.deepEqual(registeredCopyForOccurrence({ text: '取消', params: [], purpose: 'ui-text' }, references, entries).reference, core.slice(0, 2))
  assert.equal(registeredCopyForOccurrence({ text: '取消', params: [], purpose: 'project-fixed-text' }, references, entries), undefined)
})
