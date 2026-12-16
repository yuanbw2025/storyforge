import assert from 'node:assert/strict'
import test from 'node:test'
import { createHash } from 'node:crypto'
import fs from 'node:fs'
import { novelPromptProjection, novelPromptLiteralImporters, NOVEL_PROMPT_SOURCE_FILES, REVIEWED_NOVEL_PROMPT_CONSUMERS, assertReviewedNovelPromptConsumers } from './project-novel-prompt-projection.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'], id = 'SF.TEST.NOVEL', hash = 'a'.repeat(64)
/** @param {string} value */
const sha = value => createHash('sha256').update(value).digest('hex')
function fixture() {
  /** @satisfies {import('../../src/lib/ai/prompt-seed-type.js').PromptSeed} */
  const seed = { assetId: id, scope: 'system', moduleKey: 'outline.long-form', name: '内置模板', description: '项目说明',
    systemPrompt: '遵循固定规范', userPromptTemplate: '根据 {{content}} 创作', promptType: 'plan',
    variables: ['content'], isActive: true, variableBindings: [{ variable: 'content', label: '输入内容', manual: true, required: true }] }
  const { variableBindings, ...raw } = seed
  const sources = new Map([
    [NOVEL_PROMPT_SOURCE_FILES[0], `const NOVEL_CONTENT_PROMPT_SEEDS_RAW = ${JSON.stringify([raw])};\nconst unrelated = "尚未接入的文字";`],
    [NOVEL_PROMPT_SOURCE_FILES[1], `const NOVEL_PROMPT_SEED_BINDINGS = ${JSON.stringify({ [id]: { assetId: id, variableBindings } })};`],
  ])
  /** @satisfies {typeof seed} */
  const translated = { ...seed, name: 'Built-in template', description: 'Project description', systemPrompt: 'Follow the fixed contract',
    userPromptTemplate: 'Create using {{content}}', variableBindings: [{ ...seed.variableBindings[0], label: 'Input content' }] }
  const cells = locales.map((_, i) => structuredClone(i ? translated : seed))
  /** @type {[string, string, typeof seed, typeof seed, ...typeof seed[]]} */
  const row = ['prompts', '/' + id, cells[0], cells[1], ...cells.slice(2)]
  return { sources, templates: [{ seed, hash }], table: { rows: [row] },
    catalog: { version: 1, entries: { [id]: { sourceHash: hash, moduleKey: seed.moduleKey } } },
    resources: Object.fromEntries(locales.slice(1).map((locale, i) => [locale, { version: 1, locale,
      entries: { [id]: { sourceHash: hash, template: structuredClone(cells[i + 1]) } } }])) }
}

test('maps exact compiled origins to six atomic fields while unrelated literals stay pending', () => {
  const input = fixture(), result = novelPromptProjection(input)
  const name = result.sources[0].bindings.find(b => b.property === '/name')
  assert.ok(name)
  assert.equal(name.assetId, id)
  assert.equal(name.textHash, sha('内置模板'))
  assert.deepEqual(name.references, [['prompts', '/' + id]])
  assert.deepEqual(Object.keys(name.localeValueHashes), locales)
  assert.equal(name.localeValueHashes.en, sha('Built-in template'))
  assert.ok(result.sources[1].bindings.some(b => b.property === '/variableBindings/0/label'))
  assert.equal(result.sources[0].remaining.length, 1)
  assert.ok(!result.sources[0].bindings.some(b => b.textHash === sha('尚未接入的文字')))
})

test('rejects stale source, missing targets, table drift and changed prompt protocol or slots', () => {
  /** @type {((input: ReturnType<typeof fixture>) => void)[]} */
  const mutations = [
    f => {
      const file = NOVEL_PROMPT_SOURCE_FILES[0], source = f.sources.get(file)
      assert.ok(source)
      f.sources.set(file, source.replace('内置模板', '已改原文'))
    },
    f => { f.catalog.entries[id].sourceHash = 'b'.repeat(64) },
    f => { delete f.resources.fr },
    f => { f.table.rows[0][3].name = 'Unprojected translation' },
    f => { f.table.rows[0][3].variableBindings[0].variable = 'new-machine-key'; f.resources.en.entries[id].template.variableBindings[0].variable = 'new-machine-key' },
    f => { f.table.rows[0][3].userPromptTemplate = 'Create using {{other}}'; f.resources.en.entries[id].template.userPromptTemplate = 'Create using {{other}}' },
  ]
  for (const change of mutations) {
    const input = fixture(); change(input)
    assert.throws(() => novelPromptProjection(input), /I18N_.*(?:INVALID|IDENTITY|CHANGED)/)
  }
})

test('new static, dynamic and re-export consumers cannot silently bypass native resolution', () => {
  const sources = new Map([
    ['src/i18n/builtin-prompts.ts', "import {seeds} from '../lib/ai/prompt-seeds-novel'"],
    ['src/stores/prompt.ts', "const seeds = import('@/lib/ai/prompt-seeds-novel')"],
    [NOVEL_PROMPT_SOURCE_FILES[0], "import {bindings} from './prompt-seed-bindings-novel'"],
  ])
  assert.equal(novelPromptLiteralImporters(sources)[NOVEL_PROMPT_SOURCE_FILES[0]].length, 2)
  for (const extra of ["import {seeds} from '@/lib/ai/prompt-seeds-novel'", "export * from './lib/ai/prompt-seeds-novel'", "const raw = import('./lib/ai/prompt-seeds-novel')"]) {
    assert.throws(() => novelPromptLiteralImporters(new Map([...sources, ['src/new-consumer.ts', extra]])), /CONSUMER_REVIEW_REQUIRED/)
  }
})

test('regeneration cannot bless changed or missing native consumers without review', () => {
  const sources = new Map(Object.keys(REVIEWED_NOVEL_PROMPT_CONSUMERS).map(file => [file, fs.readFileSync(new URL('../../' + file, import.meta.url), 'utf8')]))
  assert.doesNotThrow(() => assertReviewedNovelPromptConsumers(sources))
  for (const file of sources.keys()) {
    const changed = new Map(sources); changed.set(file, changed.get(file) + '\nexport const unreviewed = true\n')
    assert.throws(() => assertReviewedNovelPromptConsumers(changed), /CONSUMER_REVIEW_REQUIRED/)
    changed.delete(file)
    assert.throws(() => assertReviewedNovelPromptConsumers(changed), /CONSUMER_REVIEW_REQUIRED/)
  }
})
