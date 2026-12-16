import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-group-requests-v1.json'
import * as api from '../../src/lib/ai/world-group-ai'
import { wholeJSONContainerTextV1 } from '../../src/lib/ai/whole-json-container'
import { TOOL_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-tools'
import { usePromptStore } from '../../src/stores/prompt'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { translateWorldGeneration as t, WorldGenerationError } from '../../src/i18n/world-generation'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { db } from '../../src/lib/db/schema'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import sourceMessages from '../../src/i18n/domains/world-generation/zh-CN.json'

let originals: PromptTemplate[]
beforeEach(async () => {
  window.history.replaceState(null, '', '/'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK_IN_WORLD_REQUEST_ADAPTER') }))
  await db.delete(); await db.open()
  originals = TOOL_PROMPT_SEEDS.filter(seed => ['world-group.suggest', 'world-group.expand'].includes(seed.moduleKey)).map((seed, index) => ({ ...structuredClone(seed), id: index + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(originals); usePromptStore.setState({ templates: originals, loaded: true, initializationIssue: null })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.restoreAllMocks() })
function request(item: typeof gold.requests[number], locale?: typeof SUPPORTED_LOCALES[number]) {
  if (item.mode === 'template-snapshot') return item.kind === 'suggest' ? api.readWorldSuggestPromptTemplateSnapshotV1(locale) : api.readWorldExpandPromptTemplateSnapshotV1(locale)
  if (item.mode.startsWith('registered-')) return item.kind === 'suggest' ? api.buildWorldSuggestPromptFromRegisteredContextV1(item.contextText!, locale) : api.buildWorldExpandPromptFromRegisteredContextV1(item.contextText!, locale)
  return item.kind === 'suggest' ? api.buildWorldSuggestPrompt(item.args!, locale) : api.buildWorldExpandPrompt(item.args!, locale)
}
function parse(item: typeof gold.errors[number], locale?: typeof SUPPORTED_LOCALES[number]) {
  if (item.kind === 'whole') return wholeJSONContainerTextV1(item.input as string, locale === undefined ? '世界候选' : t(locale, 'worldCandidateLabel'), locale === undefined ? undefined : (key, label) => t(locale, key, { label }))
  return item.kind === 'suggest' ? api.parseWorldSuggestOutputStrictV1(item.input!, locale) : api.parseWorldExpandOutputStrictV1(item.input!, locale)
}
it.each(gold.requests)('$kind/$mode keeps the exact independently executed original complete request and hash', item => {
  for (const messages of [request(item), request(item, 'zh-CN')]) { expect(messages).toEqual(item.messages); expect(createHash('sha256').update(JSON.stringify(messages)).digest('hex')).toBe(item.sha256) }
})
// eb9cd8abc removed the legacy upper bounds on these nine prose fields.
// Keep the original capture immutable and pin both sides of the message change.
const suggestionTextFields = [
  ['description', '描述', 2000, 'errorSuggestDescription'],
  ['entryCondition', '进入条件', 1000, 'errorSuggestEntry'],
  ['powerRestriction', '能力限制', 1000, 'errorSuggestPower'],
] as const
const minimumOnly = new Map<string, { original: string; current: string }>()
for (const [field, label, limit] of suggestionTextFields) {
  minimumOnly.set('suggest-empty-' + field, {
    original: '世界建议候选“Original world”的' + label + '必须为 2-' + limit + ' 字符。',
    current: '世界建议候选“Original world”的' + label + '必须至少为 2 字符。',
  })
}
for (const field of api.WORLDVIEW_EXPAND_FIELDS_V1) {
  minimumOnly.set('expand-empty-' + field, {
    original: '世界扩写候选 ' + field + ' 必须是 2-30000 字符的非空文本。',
    current: '世界扩写候选 ' + field + ' 必须是至少 2 字符的非空文本。',
  })
}
it.each(gold.errors)('$id retains parser rejection and the exact applicable Chinese message', item => {
  const change = minimumOnly.get(item.id)
  if (change) expect(item.message).toBe(change.original)
  const message = change?.current ?? item.message
  expect(() => parse(item)).toThrow(expect.objectContaining({ message }))
  expect(() => parse(item, 'zh-CN')).toThrow(expect.objectContaining({ message }))
})
it.each(SUPPORTED_LOCALES)('%s enforces the two-character minimum without truncating or rejecting longer world text', locale => {
  const other = { ...gold.validWorld, name: 'Another world' }
  for (const [field, , , key] of suggestionTextFields) {
    const short = [{ ...gold.validWorld, [field]: ' X ' }, other]
    expect(() => api.parseWorldSuggestOutputStrictV1(JSON.stringify(short), locale))
      .toThrow(new WorldGenerationError(locale, key, { name: gold.validWorld.name }))
  }
  for (const field of api.WORLDVIEW_EXPAND_FIELDS_V1) {
    const short = { ...gold.validExpand, [field]: ' X ' }
    expect(() => api.parseWorldExpandOutputStrictV1(JSON.stringify(short), locale))
      .toThrow(new WorldGenerationError(locale, 'errorExpandValue', { field }))
  }
  for (const text of ['XY', 'A'.repeat(30_001)]) {
    const suggestion = { ...gold.validWorld, description: text, entryCondition: text, powerRestriction: text }
    const expanded = Object.fromEntries(api.WORLDVIEW_EXPAND_FIELDS_V1.map(field => [field, text]))
    expect(api.parseWorldSuggestOutputStrictV1(JSON.stringify([suggestion, other]), locale)).toEqual([suggestion, other])
    expect(api.parseWorldExpandOutputStrictV1(JSON.stringify(expanded), locale)).toEqual(expanded)
  }
})
it.each(SUPPORTED_LOCALES)('%s builds full/empty/snapshot requests with one explicit language and exact original parameters', async locale => {
  await changeLanguage(locale)
  for (const item of gold.requests) {
    const before = JSON.stringify(item), messages = request(item, locale), body = messages.map(row => row.content).join('\n')
    if (locale !== 'zh-CN') {
      const original = item.mode === 'author-literal' ? '作者原文 {{literal}} {value} <tag> 😀' : ''
      expect(original ? body.split(original).join('') : body).not.toMatch(/\p{Script=Han}/u)
      if (original) expect(body).toContain(original)
    }
    if (item.mode.startsWith('registered-')) expect(body).toContain(t(locale, item.kind === 'suggest' ? 'suggestRegisteredInstruction' : 'expandRegisteredInstruction'))
    const different = locale === 'fr' ? 'de' : 'fr'; await changeLanguage(different)
    expect(request(item, locale)).toEqual(messages)
    await changeLanguage(locale); expect(request(item)).toEqual(messages)
    expect(JSON.stringify(item)).toBe(before)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s rejects every invalid case natively and preserves exact source IDs and source admission', locale => {
  for (const item of gold.errors) {
    let failure: Error | undefined
    try { parse(item, locale) } catch (error) { failure = error as Error }
    expect(failure).toBeInstanceOf(Error)
    if (locale !== 'zh-CN') expect(failure!.message).not.toMatch(/\p{Script=Han}/u)
    if (failure instanceof WorldGenerationError) { expect(failure.locale).toBe(locale); expect(Object.isFrozen(failure.params ?? {})).toBe(failure.params !== undefined) }
  }
  const worlds = [gold.validWorld, { ...gold.validWorld, name: 'Another world' }], expected = structuredClone(worlds)
  for (const input of [JSON.stringify(worlds), '```json\n' + JSON.stringify(worlds) + '\n```']) expect(api.parseWorldSuggestOutputStrictV1(input, locale)).toEqual(expected)
  expect(api.parseWorldExpandOutputStrictV1(JSON.stringify(gold.validExpand), locale)).toEqual(gold.validExpand)
  expect(worlds).toEqual(expected)
})
it.each(SUPPORTED_LOCALES)('%s localizes only actual loose-parser defaults without filtering authored native names', locale => {
  const unnamed = t(locale, 'unnamedWorld'), author = '作者自取名称 {{name}}', payload = [
    { description: 'Original description' }, { name: author }, { name: unnamed }, { name: '未命名世界' }, {},
  ], before = JSON.stringify(payload), worlds = api.parseWorldSuggestOutput(before, locale)
  expect(worlds.map(world => world.name)).toEqual(locale === 'zh-CN' ? [unnamed, author] : [unnamed, author, unnamed])
  expect(worlds[0].description).toBe('Original description'); expect(JSON.stringify(payload)).toBe(before)
  expect(api.parseWorldSuggestOutput('invalid', locale)).toEqual([])
})
it.each(SUPPORTED_LOCALES)('%s retains authored active templates, optional parameters and example text while localizing owned example wrappers', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const user: PromptTemplate = { ...original, id: original.id! + 10, scope: 'user', systemPrompt: 'AUTHOR_SYSTEM {{userHint}}', userPromptTemplate: '{{userHint}} {{parameter}}', parameters: [{ key: 'parameter', type: 'select', label: '作者选项', options: ['作者原值'], optionLabels: { 作者原值: 'Original option label' }, default: '作者原值' }], examples: { good: [{ id: 'author-example', source: 'user-marked', createdAt: 1, text: '作者示例 {{literal}}', note: '作者注释' }], bad: [] }, isActive: true }
    usePromptStore.setState({ templates: [original, user], loaded: true, initializationIssue: null })
    const values = { projectName: '', genres: '', concept: '', existingWorlds: '', worldName: '', worldType: '', draft: '', otherWorlds: '', userHint: '作者要求 {{literal}}' }
    const actual = original.moduleKey.endsWith('suggest') ? api.buildWorldSuggestPrompt(values, locale) : api.buildWorldExpandPrompt(values, locale)
    expect(actual).toEqual(renderPrompt(user, values, { locale }).messages)
    expect(actual.map(row => row.content).join('\n')).toContain('Original option label')
    expect(usePromptStore.getState().templates[1]).toBe(user)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it('keeps translated source wrappers out of protocol identity, rejects malformed whole containers identically and blocks new owned Han', () => {
  const protocolLiterals = new Set([...Object.keys(sourceMessages), '', 'zh-CN', 'primary', 'traversal', 'instance', 'parallel', 'ascension', 'custom',
    ...api.WORLD_SUGGEST_FIELDS_V1, ...api.WORLDVIEW_EXPAND_FIELDS_V1,
    'world-group.suggest', 'world-group.expand', 'world-suggest-v3', 'worldview-expand-v3', 'string', 'object', '{{REGISTERED_CONTEXT}}', '```'])
  for (const file of ['src/lib/ai/world-group-ai.ts', 'src/lib/ai/whole-json-container.ts']) {
    const ast = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true)
    const walk = (node: ts.Node) => {
      if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) {
        expect(node.text).not.toMatch(/\p{Script=Han}/u)
        if (!ts.isImportDeclaration(node.parent)) expect(protocolLiterals.has(node.text), node.text).toBe(true)
      }
      if (ts.isIdentifier(node)) expect(['db', 'readOwnedRows', 'chat', 'fetch', 'assembleContext'].includes(node.text)).toBe(false)
      ts.forEachChild(node, walk)
    }; walk(ast)
  }
  expect(api.WORLD_SUGGEST_FIELDS_V1).toEqual(['name', 'type', 'description', 'entryCondition', 'powerRestriction', 'plannedChapterCount'])
  expect(api.WORLDVIEW_EXPAND_FIELDS_V1).toEqual(['worldOrigin', 'powerHierarchy', 'continentLayout', 'climateByRegion', 'races', 'factionLayout'])
  expect(() => wholeJSONContainerTextV1(null as unknown as string)).toThrow('候选必须是文本。')
  expect(wholeJSONContainerTextV1('  {"a":1}  ')).toBe('{"a":1}')
  expect(() => wholeJSONContainerTextV1('```json\n{}\n```\nExtra')).toThrow('候选需要完整的 JSON 内容；代码块外不能附带说明。')
})
