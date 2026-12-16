import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { buildAiManualEditions } from './project-ai-manual.mjs'
import { isAiManualEdition, reconcileAiManualSource } from './project-ai-manual-source.mjs'
import { DOCUMENT_LOCALES } from './project-documents.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./project-ai-manual-source.mjs').IndexedManualFile} IndexedManualFile */
/** @typedef {import('./project-ai-manual-source.mjs').ManualManifest} ManualManifest */
const root = path.resolve(import.meta.dirname, '../..')
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')

test('generated count blocks require complete translations but retain the actual source count values', () => {
  const source = '共 3 个唯一 moduleKey，14 条内置模板定义。'
  const template = '共 {modules} 个唯一 moduleKey，{templates} 条内置模板定义。'
  const key = '/source_' + sha(template).slice(0, 24)
  /** @type {TranslationTable} */
  const table = { version: 1, columns: ['catalog', 'key', ...DOCUMENT_LOCALES], rows: [
    ['domain:project-source', key, template, ...DOCUMENT_LOCALES.slice(1).map(locale => locale + ' {templates}/{modules}')],
  ] }
  const occurrence = { start: 0, end: source.length, textHash: sha(source), binding: 'requires-owner-review', references: [] }
  const result = buildAiManualEditions(source, table, [occurrence])
  assert.deepEqual(result.editions.map(edition => edition.text), DOCUMENT_LOCALES.slice(1).map(locale => locale + ' 14/3'))
  assert.deepEqual(result.bindings[0].reference, ['domain:project-source', key])
  assert.throws(() => buildAiManualEditions(source, table, [{ ...occurrence, textHash: sha('different') }]), /SOURCE_TEXT_CHANGED/)
  table.rows[0][4] = null
  assert.throws(() => buildAiManualEditions(source, table, [occurrence]), /RESOURCE_MISSING/)
  table.rows[0][4] = 'fr {templates}'
  assert.throws(() => buildAiManualEditions(source, table, [occurrence]), /RESOURCE_PARAMETERS_CHANGED/)
})

test('the real six-language manual binds every source position and rejects a stale indexed target before mutation', () => {
  const manifest = 'docs/roadmap/internationalization-ai-manual-manifest.json'
  /** @type {ManualManifest} */
  const plan = JSON.parse(fs.readFileSync(path.join(root, manifest), 'utf8'))
  /** @type {NonNullable<IndexedManualFile['occurrences']>} */
  const occurrences = plan.bindings.map(item => ({ start: item.start, end: item.end, textHash: item.textHash,
    binding: 'requires-owner-review', references: [] }))
  const files = [{ ...plan.source, occurrences }, ...plan.targets]
  assert.ok(plan.targets.every(file => isAiManualEdition(file.path)))
  assert.ok(!isAiManualEdition('docs/other.generated.en.md'))
  assert.throws(() => reconcileAiManualSource(root, [files[0], { ...files[1], sha256: sha('changed') }, ...files.slice(2)]), /WITNESS_CHANGED/)
  assert.ok(occurrences.every(item => item.binding === 'requires-owner-review'))
  const result = reconcileAiManualSource(root, files)
  assert.equal(result.editions, 5)
  assert.equal(result.bindings, plan.bindings.length)
  assert.ok(occurrences.every(item => item.binding === 'bound-document-projection' && item.references?.length === 1))
})
