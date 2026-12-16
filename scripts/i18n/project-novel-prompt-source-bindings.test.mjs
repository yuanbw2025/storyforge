import assert from 'node:assert/strict'
import test from 'node:test'
import { bindCheckedNovelPromptSources } from './project-novel-prompt-source-bindings.mjs'

const files = ['src/lib/ai/prompt-seeds-novel.ts', 'src/lib/ai/prompt-seed-bindings-novel.ts']
const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'], hash = 'a'.repeat(64), textHash = 'b'.repeat(64), proofHash = 'c'.repeat(64)
/** @returns {import('./project-novel-prompt-source-bindings.mjs').PromptManifest} */
function fixture() {
  return { schema: 'storyforge.i18n.novel-prompt-projection.v1', locales, assets: ['SF.TEST'], generatorHash: 'd'.repeat(64),
    sources: files.map(source => ({ source, sourceHash: hash, bindings: [{ start: 4, end: 9, textHash, assetId: 'SF.TEST',
      property: '/name', references: [['prompts', '/SF.TEST']], localeValueHashes: Object.fromEntries(locales.map(locale => [locale, hash])) }] })) }
}
/** @returns {(import('./project-novel-prompt-source-bindings.mjs').IndexedPromptFile & {
 * occurrences: import('./project-novel-prompt-source-bindings.mjs').IndexedPromptOccurrence[]})[]} */
function input() {
  return [{ path: files[0], sha256: hash, occurrences: [
    { start: 4, end: 9, textHash, lookupKey: 'source_existing', binding: 'requires-owner-review', references: [['old', '/old']] },
    { start: 12, end: 20, textHash, binding: 'requires-owner-review', references: [] },
  ] }]
}

test('only exact hashed origins are covered; resource availability keys and unrelated occurrences remain', () => {
  const indexed = input(), result = bindCheckedNovelPromptSources(indexed, fixture(), proofHash)
  assert.equal(result.canonicalBindings, 1)
  assert.equal(result.canonicalFiles, 1)
  assert.equal(indexed[0].occurrences[0].binding, 'bound-native-prompt-projection')
  assert.equal(indexed[0].occurrences[0].lookupKey, 'source_existing')
  assert.deepEqual(indexed[0].occurrences[0].references, [['prompts', '/SF.TEST']])
  assert.equal(indexed[0].occurrences[1].binding, 'requires-owner-review')
  assert.equal(result.scope.wholeProjectAccepted, false)
})

test('stale source, duplicate spans, incomplete languages and wrong atomic references fail closed', () => {
  /** @type {((manifest: ReturnType<typeof fixture>) => void)[]} */
  const mutations = [
    m => { m.sources[0].sourceHash = 'e'.repeat(64) },
    m => { m.sources[0].bindings.push({ ...m.sources[0].bindings[0] }) },
    m => { delete m.sources[0].bindings[0].localeValueHashes.es },
    m => { m.sources[0].bindings[0].references = [['prompts', '/UNREVIEWED']] },
    m => { m.sources[0].bindings[0].property = '/invalid~escape' },
    m => { m.sources[1].source = 'src/unrelated.ts' },
  ]
  for (const change of mutations) {
    const manifest = fixture(); change(manifest)
    assert.throws(() => bindCheckedNovelPromptSources(input(), manifest, proofHash), /PROOF_INVALID/)
  }
  const changed = input(); changed[0].occurrences[0].textHash = 'f'.repeat(64)
  assert.throws(() => bindCheckedNovelPromptSources(changed, fixture(), proofHash), /PROOF_INVALID/)
})

test('existing direct readers and equal-text origins outside the two reviewed declarations are not reclassified', () => {
  const indexed = input(); indexed[0].occurrences[0].binding = 'bound-table-lookup'
  assert.equal(bindCheckedNovelPromptSources(indexed, fixture(), proofHash).canonicalBindings, 0)
  const unrelated = input(); unrelated[0].path = 'src/unrelated.ts'
  assert.equal(bindCheckedNovelPromptSources(unrelated, fixture(), proofHash).canonicalBindings, 0)
})
