import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { factPredicateCaptionOrigins, factPredicateCopyProof, assertFactPredicateConsumers, FACT_PREDICATE_SOURCE, FACT_PREDICATE_RUNTIME, FACT_PREDICATE_MANIFEST } from './project-fact-predicate-copy.mjs'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
/** @param {string} file */
const read = file => fs.readFileSync(path.join(root, file), 'utf8')
const source = read(FACT_PREDICATE_SOURCE), runtime = read(FACT_PREDICATE_RUNTIME), table = JSON.parse(read('i18n/translations.json'))

test('all actual predicate captions use the exact canonical table addresses and current approved consumers', () => {
  const proof = factPredicateCopyProof(root)
  assert.deepEqual(proof, JSON.parse(read(FACT_PREDICATE_MANIFEST)))
  assert.equal(proof.entries.length, 16)
  const spans = new Set(proof.entries.map(entry => entry.origin.start + ':' + entry.origin.end))
  assert.equal(spans.size, 16)
  assert.ok(proof.entries.every(entry => !source.slice(entry.origin.start, entry.origin.end).includes('aliases:')))
})

test('rejects changed source captions, wrong same-text addresses and missing or computed native readers', () => {
  assert.throws(() => factPredicateCaptionOrigins(source.replace("label: '所在地点'", "label: 'new caption'"), runtime, table), /RESOURCE_IDENTITY/)
  assert.throws(() => factPredicateCaptionOrigins(source, runtime.replace('/source_64e718504949539c3a39e24c', '/source_8f36bf090cc0f54f533f123d'), table), /RESOURCE_IDENTITY/)
  assert.throws(() => factPredicateCaptionOrigins(source, runtime.replace('getProjectCopy(locale).text("/source_64e718504949539c3a39e24c")', 'getProjectCopy(locale).text(address)'), table), /READER/)
})

test('never approves a newly introduced direct or re-exported caption consumer', () => {
  for (const text of ["import {factPredicateLabel} from '../../i18n/fact-predicate-copy'", "export * from '../../i18n/fact-predicate-copy'", "import * as captions from '../../i18n/fact-predicate-copy.js'", "const captions = import('@/i18n/fact-predicate-copy')"]) {
    assert.throws(() => assertFactPredicateConsumers(new Map([['src/components/example/Extra.tsx', text]]), []), /NEW_CONSUMER/)
  }
})
