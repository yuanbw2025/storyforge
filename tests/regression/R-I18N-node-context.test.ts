import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { NODE_CONTEXT_MESSAGES, NodeContextLanguageErrorV1, nodeContextTranslatorV1 } from '../../src/i18n/node-context-source'
import { buildRagLibrary, readRagSelectionContext, updateRagFieldPolicy } from '../../src/lib/retrieval/rag-library'
import { createRagSelectionTrace } from '../../src/lib/types/rag-library'
import { assembleContext } from '../../src/lib/registry/assemble-context'
import { registeredContextTranslator } from '../../src/i18n/registered-context'
import { estimateTokens } from '../../src/lib/ai/context-budget'
import * as canon from '../../src/lib/context-gateway/canon-provider'
import gold from '../fixtures/i18n/story-arc-legacy-v1.json'
import legacy from '../fixtures/i18n/node-context-legacy-v1.json'

const oldUrl = location.href, input = { projectId: gold.scope.projectId, scope: gold.scope, worldGroupId: null }
const snapshot = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
beforeEach(async () => {
  vi.stubEnv('DEV', true); history.replaceState(null, '', '/?i18nPreview=1'); await changeLanguage('fr')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('UNEXPECTED_NODE_CONTEXT_NETWORK') }))
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(gold.tables)) if (rows.length) await db.table(name).bulkPut(structuredClone(rows))
})
afterEach(() => {
  db.close(); vi.restoreAllMocks(); vi.unstubAllGlobals(); setLang('zh-CN'); history.replaceState(null, '', oldUrl); vi.unstubAllEnvs()
})

it.each(legacy.captures)('preserves the $id selection and reports the complete read while the UI is French', async row => {
  const entries = await buildRagLibrary(input)
  expect(entries).toEqual(legacy.entries)
  const character = entries.find(entry => entry.tableName === 'characters' && entry.fieldKey === 'background')!
  if (row.id !== 'full') await updateRagFieldPolicy({ ...input, tableName: character.tableName, recordId: character.recordId, fieldKey: character.fieldKey, patch: { enabled: false } })
  if (row.id === 'truncated') {
    const chapter = entries.find(entry => entry.tableName === 'chapters' && entry.fieldKey === 'content')!
    await db.chapters.update(chapter.recordId, { content: 'Boundary 😀 '.repeat(2000) })
    await updateRagFieldPolicy({ ...input, tableName: chapter.tableName, recordId: chapter.recordId, fieldKey: chapter.fieldKey, patch: { tokenCap: 100 } })
  }
  const trace = createRagSelectionTrace(), text = await readRagSelectionContext({ ...input, entryKeys: row.keys, inputBudgetTokens: row.budget, trace })
  if (row.id === 'truncated') {
    const label = '章节 / The gate falls silent / content'
    const full = `【${label}｜权重 1.0】\n${'Boundary 😀 '.repeat(2000)}`
    expect(text).toBe(full)
    expect(JSON.parse(JSON.stringify(trace))).toEqual({
      included: [`${label}（${estimateTokens(full)} tokens，权重 1.0）`], omitted: [], trimmed: [],
    })
  } else {
    expect(text).toBe(row.text)
    expect(JSON.parse(JSON.stringify(trace))).toEqual(row.trace)
  }
})

it.each(SUPPORTED_LOCALES)('%s uses verified native RAG field presentation with the same canonical keys, content, scope and policies', async locale => {
  const canonical = await buildRagLibrary(input), before = await snapshot()
  const native = await buildRagLibrary({ ...input, locale })
  expect(native.map(({ presentation: _presentation, ...entry }) => entry)).toEqual(canonical)
  const entry = native.find(entry => entry.tableName === 'chapters' && entry.fieldKey === 'content')!
  const trace = createRagSelectionTrace(), text = await readRagSelectionContext({ ...input, locale, entryKeys: [entry.key], trace })
  expect(text).toContain('Keeper closes the gate, then falls unconscious.')
  expect(trace.included).toHaveLength(1)
  if (locale !== 'zh-CN') {
    expect(entry.presentation?.locale).toBe(locale)
    expect(text).toContain(entry.presentation!.label)
    expect(text + JSON.stringify(trace)).not.toMatch(/\p{Script=Han}/u)
  } else expect(entry.presentation).toBeUndefined()
  expect(await snapshot()).toEqual(before)
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s reaches the registered ragSelection source through assembleContext with its captured locale', async locale => {
  const entries = await buildRagLibrary(input), key = entries.find(entry => entry.tableName === 'characters' && entry.fieldKey === 'background')!.key
  const direct = await readRagSelectionContext({ ...input, locale, entryKeys: [key] })
  const assembled = await assembleContext({ ...input, locale, sourceKeys: ['ragSelection'], ragEntryKeys: [key], inputBudgetTokens: 4000 })
  expect(assembled.segments).toHaveLength(1)
  expect(assembled.segments[0].label).toBe(registeredContextTranslator(locale)('labelRagSelection'))
  expect(assembled.segments[0].content).toBe(direct)
  expect(assembled.included).toEqual(['ragSelection'])
  if (locale !== 'zh-CN') expect(assembled.text).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s reports missing and disabled fields without changing their key or enabling them', async locale => {
  const entry = (await buildRagLibrary(input)).find(entry => entry.tableName === 'chapters' && entry.fieldKey === 'content')!
  await updateRagFieldPolicy({ ...input, tableName: entry.tableName, recordId: entry.recordId, fieldKey: entry.fieldKey, patch: { enabled: false } })
  const before = await snapshot(), trace = createRagSelectionTrace(), t = nodeContextTranslatorV1(locale)
  expect(await readRagSelectionContext({ ...input, locale, entryKeys: ['missing-rag-field', entry.key], trace })).toBe('')
  expect(trace.omitted).toHaveLength(2)
  expect(trace.omitted[0]).toBe(t('traceMissing', { key: 'missing-rag-field' }))
  expect(trace.included).toEqual([])
  if (locale !== 'zh-CN') expect(JSON.stringify(trace)).not.toMatch(/\p{Script=Han}/u)
  expect(await snapshot()).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('%s keeps pure presentation digests alive inside the real authoritative read transaction', async locale => {
  const entries = await buildRagLibrary({ ...input, locale })
  const key = entries.find(entry => entry.tableName === 'chapters' && entry.fieldKey === 'content')!.key
  const expected = await readRagSelectionContext({ ...input, locale, entryKeys: [key] })
  const before = await snapshot()
  const actual = await db.transaction('r', db.tables, async () => await readRagSelectionContext({ ...input, locale, entryKeys: [key] }))
  expect(actual).toBe(expected)
  expect(await snapshot()).toEqual(before)
})

it.each(SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN'))('%s keeps the full selected field and its native heading past legacy token hints', async locale => {
  const entry = (await buildRagLibrary(input)).find(entry => entry.tableName === 'chapters' && entry.fieldKey === 'content')!
  await db.chapters.update(entry.recordId, { content: 'Boundary 😀 '.repeat(2000) })
  await updateRagFieldPolicy({ ...input, tableName: entry.tableName, recordId: entry.recordId, fieldKey: entry.fieldKey, patch: { tokenCap: 100 } })
  const trace = createRagSelectionTrace(), text = await readRagSelectionContext({ ...input, locale, entryKeys: [entry.key], inputBudgetTokens: 200, trace })
  expect(estimateTokens(text)).toBeGreaterThan(200)
  expect(text).toContain('Boundary 😀 '.repeat(2000))
  expect(text).not.toContain(NODE_CONTEXT_MESSAGES[locale].truncationMarker)
  expect(text).not.toMatch(/\p{Script=Han}|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/u)
  expect(trace.trimmed).toEqual([])
})

it('keeps authored text in the existing Canon projection and leaves the original Chinese, braces, HTML and emoji unchanged', async () => {
  const original = '作者正文 {literal} <p>😀 &amp; 原文</p>'
  await db.chapters.update(1, { content: original })
  const entry = (await buildRagLibrary(input)).find(entry => entry.tableName === 'chapters' && entry.fieldKey === 'content')!
  expect(entry.content).toContain('作者正文 {literal}')
  expect(entry.content).toContain('😀')
  for (const locale of SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN')) {
    const body = await readRagSelectionContext({ ...input, locale, entryKeys: [entry.key] })
    expect(body).toContain(entry.content)
    expect((await db.chapters.get(1))?.content).toBe(original)
  }
})

it('rejects a corrupted native provider presentation before returning a field and retains the integrity diagnostic', async () => {
  const actual = canon.readCanonicalDescriptorV1
  vi.spyOn(canon, 'readCanonicalDescriptorV1').mockImplementation(async input => {
    const result = await actual(input)
    return result.presentation ? { ...result, presentation: { ...result.presentation, content: result.presentation.content + ' CORRUPTED' } } : result
  })
  const before = await snapshot()
  let failure: unknown
  try { await buildRagLibrary({ ...input, locale: 'de' }) } catch (error) { failure = error }
  expect(failure).toBeInstanceOf(NodeContextLanguageErrorV1)
  expect((failure as NodeContextLanguageErrorV1).key).toBe('errorPresentation')
  expect((failure as NodeContextLanguageErrorV1).diagnostic).toBeInstanceOf(Error)
  expect((failure as NodeContextLanguageErrorV1).formatNative('de')).toBe(NODE_CONTEXT_MESSAGES.de.errorPresentation)
  expect(await snapshot()).toEqual(before)
})
