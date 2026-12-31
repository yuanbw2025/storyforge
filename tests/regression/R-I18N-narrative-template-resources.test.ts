import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/narrative-template-resources-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { parsePromptResource, assertPromptTranslation, promptControlShape } from '../../src/i18n/prompt-contract.mjs'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { assembleBoundPrompt } from '../../src/lib/ai/prompt-variable-bindings'
import { promptParameterValue } from '../../src/lib/ai/prompt-parameter-labels'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { parseChapterMemoryOutput } from '../../src/lib/ai/adapters/chapter-memory-adapter'
import { parseEnhancedDetailResult } from '../../src/lib/ai/adapters/detail-scene-adapter'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import type { PromptTemplate } from '../../src/lib/types'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'
const resources = { en, fr, de, it: itLocale, es }
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
let originals: PromptTemplate[]
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NARRATIVE_TEMPLATE_REAL_NETWORK_FORBIDDEN') }))
  await db.delete(); await db.open()
  originals = gold.templates.map(({ seed }, index) => ({ ...structuredClone(seed), id: index + 1, createdAt: 1, updatedAt: 1 }) as PromptTemplate)
  await db.promptTemplates.bulkAdd(originals); usePromptStore.setState({ templates: originals, loaded: true, initializationIssue: null })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
const values = (template: PromptTemplate) => Object.fromEntries(template.variables.map(key => [key, `AUTHOR_${key} 原文 $& é\r\n{{literal}}  `]))
const fullParameters = { pace: '快', volumeCount: 4, wordsPerChapter: 1300, chaptersPerVolume: 17, sceneCount: 7, density: '密集', count: 8 }
function example(template: PromptTemplate): unknown {
  if (template.moduleKey.startsWith('outline.')) return JSON.parse(/```json\n([\s\S]*?)\n```/.exec(template.userPromptTemplate)![1])
  return JSON.parse(template.systemPrompt.slice(template.systemPrompt.indexOf('\n{') + 1, template.systemPrompt.lastIndexOf('\n}') + 2))
}
function machineShape(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map(item => machineShape(item, key))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, machineShape(item, key)]))
  return typeof value === 'string' && value && key !== 'pace' ? '#native-text' : value
}
it('binds five whole translations to independent compiled originals and preserves every previous resource entry', async () => {
  expect(gold.templates).toHaveLength(5); expect(gold.leaves).toHaveLength(49)
  for (const captured of gold.templates) {
    const source = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === captured.seed.assetId)!
    expect(source).toEqual(captured.seed); expect(await builtinPromptContentHash(source)).toBe(captured.sourceHash)
    for (const [locale, resource] of Object.entries(resources)) {
      const entry = parsePromptResource(resource, catalog, locale).entries[source.assetId]
      expect(() => assertPromptTranslation(source, entry, captured.sourceHash)).not.toThrow()
      if (source.moduleKey !== 'foreshadow.generate') expect(machineShape(example(entry.template as PromptTemplate))).toEqual(machineShape(example(source as PromptTemplate)))
    }
  }
  for (const [name, resource] of Object.entries({ catalog, ...resources })) {
    const previous = gold.previousResources[name as keyof typeof gold.previousResources]
    const retained = Object.entries(resource.entries).filter(([id]) => previous.assetIds.includes(id))
    expect(retained).toHaveLength(previous.count); expect(hash(retained)).toBe(previous.sha256)
    expect(Object.keys(resource.entries)).toEqual(expect.arrayContaining([...previous.assetIds, ...gold.templates.map(row => row.seed.assetId)]))
  }
})
it.each(SUPPORTED_LOCALES)('%s assembles full native template requests and all absent branches while preserving original author values and rows', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const native = usePromptStore.getState().getActive(original.moduleKey, locale), author = values(original)
    expect(promptControlShape(native)).toEqual(promptControlShape(original))
    const result = await assembleBoundPrompt({ template: native, locale, workflowValues: author, userHint: author.userHint, parameterValues: fullParameters })
    expect(result.missingScopes).toEqual([]); expect(result.missingVariables).toEqual([])
    let owned = result.messages.map(row => row.content).join('\n')
    for (const [key, raw] of Object.entries(author)) {
      if (!(original.systemPrompt + original.userPromptTemplate).includes('{{' + key + '}}')) continue
      expect(owned).toContain(raw); owned = owned.split(raw).join('')
    }
    expect(owned).not.toContain('{{'); if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    const bare = renderPrompt(native, Object.fromEntries(original.variables.map(key => [key, ''])), {
      locale, parameterValues: Object.fromEntries(original.parameters?.map(parameter => [parameter.key, '']) ?? []),
    }).messages.map(row => row.content).join('\n')
    expect(bare).not.toContain('{{'); expect(bare).not.toContain('AUTHOR_')
    if (locale !== 'zh-CN') expect(bare).not.toMatch(/\p{Script=Han}/u)
    else expect(result.messages).toEqual(renderPrompt(original, author, { parameterValues: fullParameters }).messages)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s renders all eleven pace/density choices and explicit or omitted counts without changing stored parameter values', async locale => {
  await changeLanguage(locale)
  let options = 0
  for (const original of originals) {
    const native = resolveBuiltinPrompt(original, locale)
    for (const parameter of native.parameters ?? []) {
      if (parameter.type !== 'select') continue
      const source = original.parameters!.find(row => row.key === parameter.key)!
      expect(parameter.options).toEqual(source.options); expect(parameter.default).toBe(source.default)
      for (const option of parameter.options!) {
        options++
        const input = { [parameter.key]: option }, saved = structuredClone(input)
        const text = renderPrompt(native, Object.fromEntries(original.variables.map(key => [key, 'AUTHOR_VALUE'])), { locale, parameterValues: input }).messages[0].content
        expect(text).toContain(String(promptParameterValue(parameter, option, locale))); expect(input).toEqual(saved)
        if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
      }
    }
    const explicit = renderPrompt(native, Object.fromEntries(original.variables.map(key => [key, 'AUTHOR_VALUE'])), { locale, parameterValues: fullParameters }).messages.map(row => row.content).join('\n')
    if (original.moduleKey === 'outline.volume') expect(explicit).toContain('4')
    if (original.moduleKey === 'outline.chapter') expect(explicit).toContain('17')
    if (original.moduleKey === 'detail.scene') {
      expect(explicit).toContain('7')
      const material = Object.fromEntries(original.variables.map(key => [key, 'AUTHOR_VALUE']))
      expect(renderPrompt(native, material, { locale }).messages)
        .toEqual(renderPrompt(native, material, { locale, parameterValues: { sceneCount: '' } }).messages)
      const single = renderPrompt(native, material, { locale, parameterValues: { sceneCount: 1 } })
      expect(single.messages[single.messages.length - 1].content).toContain('1')
      expect(native.parameters?.find(p => p.key === 'sceneCount')?.max).toBeUndefined()
    }
    if (original.moduleKey === 'foreshadow.generate') expect(explicit).toContain('8')
  }
  expect(options).toBe(11); expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s round-trips actual authored clones and edited source text through later language changes', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const native = resolveBuiltinPrompt(original, locale), id = await usePromptStore.getState().cloneTemplate(original.id!, 'AUTHOR_COPY 原文')
    const copy = (await db.promptTemplates.get(id))!
    expect(copy).toMatchObject({ scope: 'user', parentId: original.id, systemPrompt: native.systemPrompt, userPromptTemplate: native.userPromptTemplate })
    expect(copy.parameters).toEqual(native.parameters)
    const restored = decodePromptTemplateExchange(encodePromptTemplateExchange([copy]))[0]
    expect(restored.systemPrompt).toBe(copy.systemPrompt); expect(restored.userPromptTemplate).toBe(copy.userPromptTemplate); expect(restored.parameters).toEqual(copy.parameters)
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    expect(resolveBuiltinPrompt(copy, next)).toBe(copy)
    const edited = { ...original, systemPrompt: original.systemPrompt + '\nAUTHOR_RULE 原文' }
    expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
  }
  expect(await db.promptTemplates.where('scope').equals('system').toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s keeps native scene enum/number parsing and original quotation offsets in the real chapter-memory parser', async locale => {
  await changeLanguage(locale)
  const memory = resolveBuiltinPrompt(originals.find(row => row.moduleKey === 'chapter.memory')!, locale)
  const raw = example(memory) as { summary: string; handoff: { evidenceQuotes: Array<{ quote: string; prefix: string; suffix: string }> } }
  const quote = { 'zh-CN': '守门人打开了门。', en: 'Keeper opened the gate.', fr: 'La gardienne a ouvert la porte.', de: 'Die Wächterin öffnete das Tor.', it: 'La guardiana aprì il cancello.', es: 'La guardiana abrió la puerta.' }[locale]
  raw.summary = quote; raw.handoff.evidenceQuotes = [{ quote, prefix: '', suffix: '' }]
  const parsed = parseChapterMemoryOutput({ raw: JSON.stringify(raw), chapterId: 7, normalizedText: quote, sourceTextHash: 'a'.repeat(64), generatedAt: 123 })
  expect(parsed?.summary).toBe(quote); expect(parsed?.handoff.chapterId).toBe(7)
  expect(parsed?.handoff.evidenceQuotes).toEqual([{ quote, startOffset: 0, endOffset: quote.length }])
  raw.handoff.evidenceQuotes[0].quote = 'FABRICATED_QUOTE'; expect(parseChapterMemoryOutput({ raw: JSON.stringify(raw), chapterId: 7, normalizedText: quote, sourceTextHash: 'a'.repeat(64), generatedAt: 123 })?.handoff.evidenceQuotes).toEqual([])
  const scene = example(resolveBuiltinPrompt(originals.find(row => row.moduleKey === 'detail.scene')!, locale)) as { scenes: Array<{ pace: string; estimatedWords: number }> }
  scene.scenes[0].pace = 'medium'
  const result = parseEnhancedDetailResult(JSON.stringify(scene))
  expect(result?.scenes?.[0].pace).toBe('medium'); expect(result?.scenes?.[0].estimatedWords).toBe(2000)
})
