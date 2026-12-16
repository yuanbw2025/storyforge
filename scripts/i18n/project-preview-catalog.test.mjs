import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { projectPreviewCatalog } from './project-preview-catalog.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const source = fs.readFileSync(path.join(root, 'ui-preview/src/catalog.ts'), 'utf8')
/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @type {import('./translation-table.mjs').TranslationTable} */
const table = JSON.parse(fs.readFileSync(path.join(root, 'i18n/translations.json'), 'utf8'))

test('the native fixture is derived byte-for-byte from the canonical catalog and one master', () => {
  const result = projectPreviewCatalog(root, { source, table })
  assert.ok(result.occurrences > 700)
  assert.equal(fs.readFileSync(path.join(root, result.outputFile), 'utf8'), result.generated)
  assert.equal(fs.readFileSync(path.join(root, result.manifestFile), 'utf8'), result.manifest)
  const manifest = JSON.parse(result.manifest)
  assert.equal(manifest.sources.length, result.occurrences)
  assert.equal(manifest.runtime.readers, result.occurrences + 3)
  assert.doesNotMatch(result.generated, /\p{Script=Han}/u)
})

test('unregistered source text and new module behavior cannot enter the derived catalog silently', () => {
  assert.throws(() => projectPreviewCatalog(root, { table, source: source + '\nconst invalid = (\n' }), /SOURCE_INVALID/)
  assert.throws(() => projectPreviewCatalog(root, { table, source: source.replace('让故事，在此生长。', '一个尚未登记的预览说明。') }), /SOURCE_UNBOUND/)
  assert.throws(() => projectPreviewCatalog(root, { table, source: source + '\nexport const extra = 1\n' }), /EXPORT_CHANGED/)
  assert.throws(() => projectPreviewCatalog(root, { table, source: source + '\nrunUnexpectedCode()\n' }), /UNREVIEWED_STATEMENT/)
  assert.throws(() => projectPreviewCatalog(root, { table, source: source + '\nconst hidden = fetch("/api/write")\n' }), /UNREVIEWED_CALL/)
  assert.throws(() => projectPreviewCatalog(root, { table, source: source + '\nconst hidden = 1\n' }), /BINDINGS_CHANGED/)
})

test('translated compact field types and lifecycle markers retain their machine meaning', () => {
  /** @type {[(row: TranslationRow) => boolean, (value: string) => string][]} */
  const changes = [
    [row => row[0] === 'domain:project-source' && typeof row[2] === 'string' && row[2].endsWith('|area'), value => value.replace(/\|area$/, '|text')],
    [row => row[0] === 'domain:project-source' && row[2] === '制作台 · S2', value => value.replace('S2', 'S3')],
  ]
  for (const [matches, change] of changes) {
    // Choose a source used by this canonical module, not an unrelated table row.
    const index = table.rows.findIndex(row => matches(row) && typeof row[2] === 'string' && source.includes(row[2]))
    assert.ok(index >= 0)
    const rows = [...table.rows]
    /** @type {TranslationRow} */
    const row = [...rows[index]]
    const english = row[3]
    assert.ok(typeof english === 'string')
    row[3] = change(english)
    rows[index] = row
    assert.throws(() => projectPreviewCatalog(root, { source, table: { ...table, rows } }), /TRANSLATION_INVALID|FIELD_TYPE_CHANGED|STAGE_CHANGED/)
  }
})
