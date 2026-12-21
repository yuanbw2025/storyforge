import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { test } from 'node:test'
import { reconcileRegisteredReaders } from './project-reader-bindings.mjs'

const root = process.cwd()
/** @param {string} text */
const hash = text => createHash('sha256').update(text).digest('hex')
/** @typedef {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile} File */
/** @typedef {{path:string;sha256:string}} Pin */
/** @typedef {{reader:string;file:string;key:string;start?:number;end?:number;pointer?:string}} Origin */
/** @type {{sources:Pin[];origins:Origin[]}} */
const proof = JSON.parse(fs.readFileSync('scripts/i18n/project-reader-origins.json', 'utf8'))
/** @type {import('./translation-table.mjs').TranslationTable} */
const table = JSON.parse(fs.readFileSync('i18n/translations.json', 'utf8'))
const rows = new Map(table.rows.filter(row => row[0] === 'domain:project-source').map(row => [row[1], row]))

/** @returns {File[]} */
function pending() {
  return proof.sources.map(pin => {
    const occurrences = proof.origins.filter(origin => origin.file === pin.path).map(origin => {
      const row = rows.get(origin.key)
      assert.ok(row)
      const english = String(row[3])
      const source = !origin.pointer && origin.key === '/source_' + hash(english).slice(0, 24) ? english : String(row[2])
      const suggestion = '/source_' + hash(origin.pointer ? source + '\0' + english : source).slice(0, 24)
      /** @type {[string, string][]} */
      const references = [['domain:project-source', suggestion]]
      return { start: origin.start, end: origin.end, pointer: origin.pointer, references,
        binding: origin.pointer ? 'requires-owner-review' : 'requires-review', textHash: hash(source) }
    })
    return { ...pin, occurrences }
  })
}

test('attaches registered readers idempotently and leaves unrelated proposals open', () => {
  const files = pending()
  const other = { start: -1, end: 0, binding: 'requires-review' }
  files[0].occurrences?.push(other)
  for (let i = 0; i < 2; i++) {
    const result = reconcileRegisteredReaders(root, files)
    assert.equal(result.canonicalBindings, proof.origins.length)
    assert.equal(other.binding, 'requires-review')
    assert.ok(files.find(f => f.path.endsWith('/instructions.json'))?.occurrences?.every(o =>
      o.binding === 'bound-native-metadata-projection' && rows.has(o.references?.[0][1] ?? '')))
  }
})

test('rejects a changed producer, reference, source, duplicate location or missing policy', () => {
  const files = pending()
  const first = files.find(f => f.path.endsWith('/instructions.json'))
  assert.ok(first?.occurrences?.length)
  const [entry] = first.occurrences
  for (const wrong of [
    { ...first, sha256: '0'.repeat(64) },
    { ...first, occurrences: first.occurrences.slice(1) },
    { ...first, occurrences: [entry, ...first.occurrences] },
    { ...first, occurrences: [{ ...entry, textHash: '1'.repeat(64) }, ...first.occurrences.slice(1)] },
    { ...first, occurrences: [{ ...entry, references: [] }, ...first.occurrences.slice(1)] },
  ]) assert.throws(() => reconcileRegisteredReaders(root, [wrong]), /I18N_REGISTERED_READER_REVIEW_REQUIRED/)
})
