import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { createHash } from 'node:crypto'
import { builtinPromptProjection, builtinPromptLiteralImporters, REVIEWED_BUILTIN_PROMPT_CONSUMERS, assertReviewedBuiltinPromptConsumers } from './project-builtin-prompt-projection.mjs'

const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'], id = 'SF.TEST.BUILTIN', hash = 'a'.repeat(64)
const file = 'src/lib/ai/prompt-seeds-core.ts', sha = /** @param {string | Buffer} value */ value => createHash('sha256').update(value).digest('hex')
function fixture() {
  /** @type {import('../../src/lib/ai/prompt-seed-type.js').PromptSeed} */
  const seed = { assetId: id, scope: 'system', moduleKey: 'story.generate', name: '内置模板', description: '项目说明',
    systemPrompt: '遵循固定规范', userPromptTemplate: '根据 {{content}} 创作', promptType: 'creative',
    variables: ['content'], isActive: true }
  /** @type {import('../../src/lib/types/prompt.js').PromptParameter} */
  const tone = { key: 'tone', label: '文风', type: 'select', options: ['克制'], default: '克制' }
  seed.parameters = [tone]
  const translated = { ...seed, name: 'Built-in template', description: 'Project description', systemPrompt: 'Follow the fixed contract',
    userPromptTemplate: 'Create using {{content}}', parameters: [{ ...tone, label: 'Tone', optionLabels: { '克制': 'Restrained' } }] }
  const cells = locales.map((_, i) => structuredClone(i ? translated : seed))
  /** @type {import('./translation-table.mjs').TranslationRow[]} */
  const rows = [['prompts', '/' + id, ...cells]]
  return { roots: { [file]: ['CORE_PROMPT_BASE_SEEDS'] }, sources: new Map([[file,
    `import {withPreparationContentMethods} from './prompt-seeds-content-methods';
const CORE_PROMPT_BASE_SEEDS = ${JSON.stringify([seed])};
export const CORE_PROMPT_SEEDS = CORE_PROMPT_BASE_SEEDS.map(withPreparationContentMethods);
const unrelated = "内置模板";`]]), templates: [{ seed, hash }], table: { rows }, cells,
    catalog: { version: 1, entries: { [id]: { sourceHash: hash, moduleKey: seed.moduleKey } } },
    resources: Object.fromEntries(locales.slice(1).map((locale, i) => [locale, { version: 1, locale,
      entries: { [id]: { sourceHash: hash, template: structuredClone(cells[i + 1]) } } }])) }
}

test('binds exact seed origins and native select labels, leaving equal unrelated text pending', () => {
  const result = builtinPromptProjection(fixture()), bindings = result.sources[0].bindings
  const name = bindings.find(b => b.projections.some(p => p.property === '/name'))
  assert.ok(name)
  assert.equal(name.textHash, sha('内置模板'))
  assert.deepEqual(name.references, [['prompts', '/' + id]])
  assert.equal(name.projections[0].localeValueHashes.en, sha('Built-in template'))
  const option = bindings.flatMap(b => b.projections).find(p => p.property === '/parameters/0/options/0')
  assert.ok(option?.displayValueHashes)
  assert.equal(option.valueRole, 'stable-select-identity')
  assert.equal(option.localeValueHashes.en, sha('克制'))
  assert.equal(option.displayValueHashes.en, sha('Restrained'))
  assert.equal(result.sources[0].remaining.length, 1)
})

test('private constants require every symbol read to be an accepted native field', () => {
  for (const extra of ['', '\nconsole.log(SHARED)', '\nexport {SHARED}']) {
    const input = fixture(), original = input.sources.get(file)
    assert.ok(original)
    const source = original.replace('"systemPrompt":"遵循固定规范"', '"systemPrompt":SHARED')
    input.sources.set(file, `const SHARED = "遵循固定规范";\n${source}${extra}`)
    const bindings = builtinPromptProjection(input).sources[0].bindings
    assert.equal(bindings.some(b => b.textHash === sha('遵循固定规范')), extra === '')
  }
})

test('changed tables, missing locales, prompt slots and raw export bypasses fail closed', () => {
  /** @type {((input: ReturnType<typeof fixture>) => void)[]} */
  const changes = [
    f => { f.catalog.entries[id].sourceHash = 'b'.repeat(64) },
    f => { delete f.resources.fr },
    f => { f.cells[1].name = 'Unprojected translation' },
    f => { f.cells[1].userPromptTemplate = 'Use {{other}}'; f.resources.en.entries[id].template.userPromptTemplate = 'Use {{other}}' },
    f => { const source = f.sources.get(file); assert.ok(source); f.sources.set(file, source.replace('.map(withPreparationContentMethods)', '.map(unreviewed)')) },
    f => { const source = f.sources.get(file); assert.ok(source); f.sources.set(file, source.replace('const CORE_PROMPT_BASE_SEEDS', 'let CORE_PROMPT_BASE_SEEDS')) },
  ]
  for (const change of changes) {
    const input = fixture(); change(input)
    assert.throws(() => builtinPromptProjection(input), /I18N_.*(?:INVALID|IDENTITY|CHANGED)/)
  }
  const input = fixture(), source = input.sources.get(file)
  assert.ok(source)
  input.sources.set(file, source.replace('"description":"项目说明"', '"description":"覆盖前说明"'))
  assert.ok(!builtinPromptProjection(input).sources[0].bindings.some(b => b.textHash === sha('覆盖前说明')))
})

test('new raw importers and changed reviewed consumers require a fresh review', () => {
  for (const source of ["import {raw} from '@/lib/ai/prompt-seeds-core'", "export * from './lib/ai/prompt-seeds-core'", "const raw=import('./lib/ai/prompt-seeds-core')"])
    assert.throws(() => builtinPromptLiteralImporters(new Map([['src/new-consumer.ts', source]])), /CONSUMER_REVIEW_REQUIRED/)
  const sources = new Map(Object.keys(REVIEWED_BUILTIN_PROMPT_CONSUMERS).map(p => [p, fs.readFileSync(new URL('../../' + p, import.meta.url), 'utf8')]))
  assert.doesNotThrow(() => assertReviewedBuiltinPromptConsumers(sources))
  for (const p of sources.keys()) {
    const changed = new Map(sources); changed.set(p, changed.get(p) + '\n// unreviewed\n')
    assert.throws(() => assertReviewedBuiltinPromptConsumers(changed), /CONSUMER_REVIEW_REQUIRED/)
  }
})
