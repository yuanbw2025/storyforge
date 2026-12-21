import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import test from 'node:test'
import { reconcileNativeViews } from './project-native-views.mjs'

const root = fileURLToPath(new URL('../../', import.meta.url))
/** @type {{pins: {path: string; sha256: string}[]; entries: {file: string; start: number; end: number;
 * sourceHash: string; originalKey?: string; catalog: string; key: string}[]}} */
const data = JSON.parse(readFileSync(new URL('./native-views.json', import.meta.url), 'utf8'))
const file = 'src/i18n/master-ui-errors.ts'
const source = () => ({
  path: file,
  sha256: data.pins.find(pin => pin.path === file)?.sha256,
  occurrences: data.entries.filter(row => row.file === file).map(row => ({
    binding: 'requires-review', start: row.start, end: row.end, textHash: row.sourceHash,
    references: /** @type {[string, string][]} */ ([row.originalKey ? ['domain:project-source', row.originalKey] : [row.catalog, row.key]]),
  })),
})

test('the six master guards require the reviewed kind, exact original and complete input', () => {
  const input = source()
  for (let pass = 0; pass < 2; pass++) {
    assert.equal(reconcileNativeViews(root, [input]).canonicalBindings, 6)
  }
  const missing = source()
  missing.occurrences.pop()
  const changed = source()
  changed.occurrences[0].references[0][1] = changed.occurrences[1].references[0][1]
  const moved = source()
  moved.occurrences[0].start++
  const duplicate = source()
  duplicate.occurrences.push(duplicate.occurrences[0])
  for (const invalid of [missing, changed, moved, duplicate]) {
    assert.throws(() => reconcileNativeViews(root, [invalid]), /I18N_NATIVE_VIEW_CHANGED/)
  }
})
