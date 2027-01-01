import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { createHash } from 'node:crypto'
import { buildAiManualEditions } from './project-ai-manual.mjs'
import { GENERATED_AI_MANUAL, NATIVE_REFERENCE_GUIDES, isNativeReferenceEdition, reconcileNativeReferenceSources } from './project-ai-manual-source.mjs'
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
  /** @type {IndexedManualFile[]} */
  const files = [GENERATED_AI_MANUAL, ...NATIVE_REFERENCE_GUIDES].flatMap(({ manifest }) => {
    /** @type {ManualManifest} */
    const plan = JSON.parse(fs.readFileSync(path.join(root, manifest), 'utf8'))
    assert.ok(plan.targets.every(file => isNativeReferenceEdition(file.path)))
    return [{ ...plan.source, occurrences: plan.bindings.map(item => ({ start: item.start, end: item.end, textHash: item.textHash,
      binding: 'requires-owner-review', references: [] })) }, ...plan.targets]
  })
  const occurrences = files.flatMap(file => file.occurrences ?? [])
  assert.ok(!isNativeReferenceEdition('docs/other.generated.en.md'))
  assert.throws(() => reconcileNativeReferenceSources(root, [...files.slice(0, -1), { ...files[files.length - 1], sha256: sha('changed') }]), /WITNESS_CHANGED/)
  assert.ok(occurrences.every(item => item.binding === 'requires-owner-review'))
  const results = reconcileNativeReferenceSources(root, files)
  assert.equal(results.length, 25)
  assert.ok(isNativeReferenceEdition('.github/release-notes/v4.0.15.en.md'))
  assert.ok(!isNativeReferenceEdition('.github/release-notes/v4.0.15.md'))
  assert.ok(isNativeReferenceEdition('.github/release-notes/v4.0.14.en.md'))
  assert.ok(!isNativeReferenceEdition('.github/release-notes/v4.0.14.md'))
  assert.ok(isNativeReferenceEdition('.github/release-notes/v4.0.13.en.md'))
  assert.ok(!isNativeReferenceEdition('.github/release-notes/v4.0.13.md'))
  assert.ok(results.every(result => result.editions === 5))
  assert.ok(isNativeReferenceEdition('scripts/avg-local-foreground/README.zh-CN.md'))
  assert.ok(!isNativeReferenceEdition('scripts/avg-local-foreground/README.en.md'))
  assert.ok(!isNativeReferenceEdition('scripts/avg-local-foreground/README.md'))
  for (const locale of DOCUMENT_LOCALES.slice(1)) {
    for (const [file, pattern] of /** @type {[string, RegExp][]} */ ([
      ['docs/MEMORY-WORKSPACE-GUIDE', /D:\\StoryForge\\[^\x60\n]+|^.+(?=\/\n├─ storyforge.workspace.json)/gm],
      ['scripts/ttrpg-local-tts/README', /(?:001|2d6\+3) → [^\x60\n]+/g],
    ])) {
      const original = fs.readFileSync(path.join(root, file + '.md'), 'utf8').match(pattern)
      const edition = fs.readFileSync(path.join(root, file + '.' + locale + '.md'), 'utf8').match(pattern)
      assert.equal(original?.length, 2)
      assert.deepEqual(edition, original)
    }
  }
  assert.equal(results.reduce((total, result) => total + result.bindings, 0), occurrences.length)
  assert.ok(occurrences.every(item => item.binding === 'bound-document-projection' && item.references?.length === 1))
})

test('the SRD attribution is reproduced verbatim in every translated guide', () => {
  const name = 'docs/ttrpg/licenses/SRD-5.2.1-CC-BY-4.0'
  const notice = fs.readFileSync(name + '.md', 'utf8').split('\n\n').find(block => block.startsWith('> This work includes'))
  assert.ok(notice)
  for (const locale of ['en', 'fr', 'de', 'it', 'es']) {
    const text = fs.readFileSync(name + '.' + locale + '.md', 'utf8')
    assert.equal(text.split(notice).length, 2)
    assert.deepEqual(text.split('\n').filter(line => line.startsWith('>')), notice.split('\n'))
  }
})
