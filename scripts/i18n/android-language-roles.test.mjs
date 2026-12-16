import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import test from 'node:test'
import { collectNativeText } from './collect-native-text.mjs'
import { applyLocaleRuleReviews } from './collect-source-text.mjs'

const root = new URL('../../', import.meta.url)
const fixturePath = 'tests/fixtures/i18n/android-machine-contracts-20261216-v1.json'
const fixture = fs.readFileSync(new URL(fixturePath, root), 'utf8')
const registry = fs.readFileSync(new URL('scripts/i18n/source-reviews.json', root), 'utf8')

/** @typedef {{path: string, sha256: string, reason: string, values: Array<{source: string, count: number}>}} ReviewedFile */
/** @typedef {{file: string, category: string, contentHash: string, literalHash: string, count: number, reason: string, evidence: Array<{path: string, sha256: string}>}} RuleReview */
/** @typedef {{kind: string, start: number, end: number}} SourceToken */

/** @param {string} input */
const hash = input => createHash('sha256').update(input).digest('hex')

test('Android protocol controls are retained through exact source evidence and display messages stay scanned', () => {
  /** @type {{schema: string, files: ReviewedFile[]}} */
  const review = JSON.parse(fixture)
  /** @type {{entries: RuleReview[]}} */
  const allReviews = JSON.parse(registry)
  assert.equal(review.schema, 'storyforge.i18n.android-machine-contracts.v1')
  let covered = 0
  const displayMessages = []
  for (const file of review.files) {
    const source = fs.readFileSync(new URL(file.path, root), 'utf8')
    assert.equal(hash(source), file.sha256)
    const native = collectNativeText(file.path, source, { includeEnglish: true })
    assert.equal(native.parseErrors, 0)
    displayMessages.push(...native.records.map(record => record.text))

    const literalReviews = allReviews.entries.filter(entry => entry.file === file.path && entry.category === 'locale-rule')
    const expected = new Map(file.values.map(value => [value.source, value.count]))
    assert.deepEqual(literalReviews, file.values.map(value => ({
      file: file.path, contentHash: file.sha256, literalHash: hash(value.source),
      count: value.count, category: 'locale-rule', reason: file.reason,
      evidence: [{ path: fixturePath, sha256: hash(fixture) }],
    })))
    /** @type {SourceToken[]} */
    const classified = applyLocaleRuleReviews(source, native.retained, literalReviews, file.sha256)
    const found = new Map()
    for (const token of classified.filter(token => token.kind === 'reviewed-locale-rule')) {
      const literal = source.slice(token.start, token.end)
      found.set(literal, (found.get(literal) ?? 0) + 1)
      covered++
    }
    assert.deepEqual(found, expected, file.path)

    const staleSource = applyLocaleRuleReviews(source, native.retained, literalReviews, hash(source + '\n'))
    assert.deepEqual(staleSource, native.retained)
    const wrongCounts = literalReviews.map(entry => ({ ...entry, count: entry.count + 1 }))
    assert.deepEqual(applyLocaleRuleReviews(source, native.retained, wrongCounts, file.sha256), native.retained)
  }
  assert.equal(covered, 34)
  for (const message of ['Unsupported client locale', 'Invalid stable version', 'Missing client message parameter']) {
    assert.ok(displayMessages.includes(message), message)
  }
})
