import { buildCharacterDimensionPrompt } from '../../src/lib/ai/adapters/character-adapter'
import { buildChapterOutlinePrompt } from '../../src/lib/ai/adapters/outline-adapter'
import { buildChapterContentPrompt } from '../../src/lib/ai/adapters/chapter-adapter'
import { buildDetailSceneGeneratePrompt } from '../../src/lib/ai/adapters/detail-scene-adapter'
import { prepareChapterMemoryRequest } from '../../src/lib/ai/adapters/chapter-memory-adapter'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { db } from '../../src/lib/db/schema'
import { CRAFT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-craft'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { NOVEL_CONTENT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-novel'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { buildDeAIPrompt } from '../../src/lib/ai/adapters/chapter-adapter'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { getPromptPreviewVars, PREVIEW_VARS } from '../../src/lib/ai/prompt-preview-vars'
import { assembleBoundPrompt } from '../../src/lib/ai/prompt-variable-bindings'
import { decodePromptTemplateExchange, encodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { usePromptStore } from '../../src/stores/prompt'
import { prepareLocale, getLang, setLang, translate, changeLanguage } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { createBuiltinPromptLocalizer, prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import catalog from '../../src/i18n/prompts/catalog.json'
import type { PromptTemplate } from '../../src/lib/types/prompt'

const seeds = [...SYSTEM_PROMPT_SEEDS, ...NOVEL_CONTENT_PROMPT_SEEDS, ...CRAFT_PROMPT_SEEDS]
const source = CRAFT_PROMPT_SEEDS.find(seed => seed.assetId === 'CRAFT-IDEA')!
const row = (patch: Partial<PromptTemplate> = {}): PromptTemplate => ({ ...structuredClone(source), id: 17, createdAt: 4, updatedAt: 7, isActive: true, ...patch })
const resource = (locale = 'en') => JSON.parse(readFileSync(`src/i18n/prompts/${locale}.json`, 'utf8'))
const sourceRows = async () => Promise.all(seeds.map(async seed => ({ seed, hash: await builtinPromptContentHash(seed) })))

describe('actual source-bound prompt language resources', () => {
  it('uses one setting across character edits, chapter planning, prose, scenes, and chapter memory', async () => {
    const author = '保持原样·Río'
    try {
      await changeLanguage('en')
      const messages = [
        buildCharacterDimensionPrompt(author, 'Motivation', '', '', undefined, 'Existing detail'),
        buildChapterOutlinePrompt(author, 'Summary', '', ''),
        buildChapterContentPrompt(author, 'Summary', '', '', '', ''),
        buildDetailSceneGeneratePrompt(author, 'Summary', '', '', ''),
        (await prepareChapterMemoryRequest(author, 'Chapter text', 'Plan')).messages,
      ]
      for (const group of messages) {
        const wire = group.map(message => message.content).join('\n')
        expect(wire).toContain(author)
        expect(wire.split(author).join('')).not.toMatch(/\p{Script=Han}|\/source_[a-f\d]{24}|\{p\d+\}/u)
      }
      expect(messages[0].map(m => m.content).join('')).toContain('Existing detail')
    } finally { await changeLanguage('zh-CN') }
  }, 15_000)
  it.each(SUPPORTED_LOCALES)('covers every shipped asset and renders every %s system-owned body and select choice', async locale => {
    const ids = seeds.map(seed => seed.assetId)
    expect(new Set(ids).size).toBe(ids.length)
    expect(Object.keys(catalog.entries).sort()).toEqual([...ids].sort())
    await prepareBuiltinPromptLocale(locale)
    const before = structuredClone(seeds)
    for (const seed of seeds) {
      const template = resolveBuiltinPrompt({ ...structuredClone(seed), createdAt: 1, updatedAt: 1 }, locale)
      expect(template.variables).toEqual(seed.variables)
      expect(template.parameters?.map(({ optionLabels: _labels, label: _label, description: _description, ...controls }) => controls))
        .toEqual(seed.parameters?.map(({ optionLabels: _labels, label: _label, description: _description, ...controls }) => controls))
      const text = `${template.systemPrompt}\n${template.userPromptTemplate}`
      const context = Object.fromEntries([...text.matchAll(/{{\s*(?:#if\s+)?([A-Za-z0-9_]+)\s*}}/g)]
        .map(match => [match[1], `AUTHOR_${match[1]}`]))
      const requests = [renderPrompt(template, context, { locale })]
      for (const parameter of template.parameters ?? []) {
        if (parameter.type !== 'select') continue
        expect(template.parameters?.find(item => item.key === parameter.key)?.options).toEqual(parameter.options)
        if (locale !== 'zh-CN') expect(Object.keys(parameter.optionLabels ?? {}).sort()).toEqual([...(parameter.options ?? [])].sort())
        for (const option of parameter.options ?? []) {
          const result = renderPrompt(template, context, { locale, parameterValues: { [parameter.key]: option } })
          if (text.includes(`{{${parameter.key}}}`)) {
            const label = parameter.optionLabels?.[option] ?? option
            expect(result.messages.some(message => message.content.includes(label)), `${seed.assetId}:${parameter.key}:${option}`).toBe(true)
          }
          requests.push(result)
        }
      }
      for (const result of requests) {
        const sent = result.messages.map(message => message.content).join('\n')
        expect(sent, seed.assetId).not.toContain('{{')
        if (locale !== 'zh-CN') expect(sent, seed.assetId).not.toMatch(/\p{Script=Han}/u)
      }
    }
    expect(seeds).toEqual(before)
  })

  it.each(SUPPORTED_LOCALES)('preserves numeric, flag and protocol preview fields in %s', locale => {
    const preview = getPromptPreviewVars(locale)
    expect(Object.keys(preview).sort()).toEqual(Object.keys(PREVIEW_VARS).sort())
    for (const key of ['targetWordCount', 'estimatedVolumes', 'hasNoForeshadows', 'isSummary', 'locationTypes']) expect(preview[key]).toBe(PREVIEW_VARS[key])
    if (locale !== 'zh-CN') expect(JSON.stringify(preview)).not.toMatch(/\p{Script=Han}/u)
    preview.text = 'MUTATION'
    expect(getPromptPreviewVars(locale).text).not.toBe('MUTATION')
  })
  it.each(SUPPORTED_LOCALES)('resolves %s bodies without changing identity, activation or source bytes', async locale => {
    await prepareBuiltinPromptLocale(locale)
    const original = row({ parentId: 9 })
    const before = structuredClone(original)
    const result = resolveBuiltinPrompt(original, locale)
    expect(original).toEqual(before)
    expect([result.id, result.moduleKey, result.assetId, result.parentId, result.isActive, result.createdAt, result.updatedAt])
      .toEqual([17, source.moduleKey, source.assetId, 9, true, 4, 7])
    expect(result.variables).toEqual(source.variables)
    expect(result.variableBindings?.map(({ variable, manual, required }) => ({ variable, manual, required })))
      .toEqual(source.variableBindings?.map(({ variable, manual, required }) => ({ variable, manual, required })))
    if (locale === 'zh-CN') expect(result).toBe(original)
    else {
      expect(result.name).toBe(resource(locale).entries[source.assetId].template.name)
      expect(JSON.stringify(result)).not.toMatch(/\p{Script=Han}/u)
      result.variableBindings![0]!.label = 'MUTATION MUST NOT CORRUPT THE RESOURCE'
      expect(resolveBuiltinPrompt(original, locale).variableBindings?.[0]?.label).not.toContain('MUTATION')
    }
  })

  it.each(SUPPORTED_LOCALES)('assembles all 28 %s craft requests including bindings and examples', async locale => {
    await prepareBuiltinPromptLocale(locale)
    for (const seed of CRAFT_PROMPT_SEEDS) {
      const template = resolveBuiltinPrompt({ ...seed, createdAt: 1, updatedAt: 1 }, locale)
      const result = await assembleBoundPrompt({ template, locale, manualValues: { text: 'A clockmaker protects three letters.' }, userHint: 'Keep the three letters.', workflowValues: { text: 'The river crossing is closed.' } })
      expect(result.missingScopes).toEqual([])
      expect(result.missingVariables).toEqual([])
      const messages = result.messages.map(message => message.content).join('\n')
      expect(messages).toContain('A clockmaker protects three letters.')
      expect(messages).toContain('The river crossing is closed.')
      expect(messages).toContain('Keep the three letters.')
      expect(messages).toContain(translate(locale, 'promptBinding.authorInputTitle'))
      expect(messages).toContain(translate(locale, 'promptBinding.upstreamTitle'))
      expect(messages).not.toContain('{{')
      if (locale !== 'zh-CN') expect(messages).not.toMatch(/\p{Script=Han}/u)
    }
  })

  it('preserves custom/provenance templates and modified built-ins exactly in every language', async () => {
    for (const locale of SUPPORTED_LOCALES) {
      await prepareBuiltinPromptLocale(locale)
      for (const original of [row({ scope: 'user', systemPrompt: '作者原文，不得自动翻译' }), row({ systemPrompt: source.systemPrompt + '\n作者改动' })]) {
        expect(resolveBuiltinPrompt(original, locale)).toBe(original)
      }
    }
  })

  it.each(SUPPORTED_LOCALES)('keeps source-owned instructions native with author-owned display names, descriptions and model settings in %s', async locale => {
    await prepareBuiltinPromptLocale(locale)
    const metadata = { name: 'Author name 原文', description: 'Author description 原文', modelOverride: { temperature: 0.25 } }
    const original = row(metadata), before = structuredClone(original), native = resolveBuiltinPrompt(original, locale)
    const expected = locale === 'zh-CN' ? source.systemPrompt : resource(locale).entries[source.assetId].template.systemPrompt
    expect(native.systemPrompt).toBe(expected)
    expect(native).toMatchObject(metadata)
    expect(original).toEqual(before)
    const legacy = { ...original, assetId: undefined }
    expect(resolveBuiltinPrompt(legacy, locale)).toBe(legacy)
    const edited = { ...original, systemPrompt: original.systemPrompt + '\nAuthor instruction 原文' }
    expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
  })

  it.each(SUPPORTED_LOCALES)('keeps built-in instructions native after author example curation in %s', async locale => {
    await prepareBuiltinPromptLocale(locale)
    const seed = CRAFT_PROMPT_SEEDS.find(item => item.examples?.good?.length)!
    expect(seed).toBeDefined()
    const shipped = structuredClone(seed.examples!.good![0])
    const author = { id: 'author-added', source: 'user-marked' as const, createdAt: 83,
      text: '作者原始示例 AUTHOR_EXAMPLE', note: '作者原始备注', rating: 5 }
    const edited = { ...shipped, text: `${shipped.text}\nAUTHOR_EDIT` }
    const original: PromptTemplate = { ...structuredClone(seed), id: 97, parentId: 12,
      createdAt: 4, updatedAt: 8, examples: { good: [author, shipped, edited], bad: [] } }
    const before = structuredClone(original)
    const result = resolveBuiltinPrompt(original, locale)
    const native = resolveBuiltinPrompt({ ...structuredClone(seed), createdAt: 0, updatedAt: 0 }, locale)
    expect(result.systemPrompt).toBe(native.systemPrompt)
    expect(result.userPromptTemplate).toBe(native.userPromptTemplate)
    expect(result.examples?.good).toEqual([author, native.examples!.good![0], edited])
    expect(result.examples?.bad).toEqual([])
    expect([result.id, result.parentId, result.createdAt, result.updatedAt]).toEqual([97, 12, 4, 8])
    expect(original).toEqual(before)
    const removed = { ...original, examples: undefined }
    expect(resolveBuiltinPrompt(removed, locale).examples).toBeUndefined()
    const editedBody = { ...original, systemPrompt: `${original.systemPrompt}\nAUTHOR_INSTRUCTION` }
    expect(resolveBuiltinPrompt(editedBody, locale)).toBe(editedBody)
    const userCopy = { ...original, scope: 'user' as const }
    expect(resolveBuiltinPrompt(userCopy, locale)).toBe(userCopy)
    const withoutId = { ...original, assetId: undefined }
    expect(resolveBuiltinPrompt(withoutId, locale).systemPrompt).toBe(native.systemPrompt)
    if (locale !== 'zh-CN') {
      result.examples!.good![0].text = 'MUTATION'
      expect(original).toEqual(before)
      expect(resolveBuiltinPrompt(original, locale).examples?.good?.[0]).toEqual(author)
    }
  })

  it('rejects an incomplete locale atomically and recovers without changing another prepared language', async () => {
    const data = resource('fr')
    const missingId = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === 'SF-CORE-character.dimension')!.assetId
    delete data.entries[missingId]
    let broken = true
    const localizer = createBuiltinPromptLocalizer({ loadSources: sourceRows,
      loadLocale: async locale => locale === 'fr' && broken ? data : resource(locale) })
    await localizer.prepare('en')
    const english = localizer.resolve(row(), 'en')
    await expect(localizer.prepare('fr')).rejects.toThrow(translate('fr', 'promptLibrary.translationLoadFailed'))
    expect(() => localizer.resolve(row(), 'fr')).toThrow(translate('fr', 'promptLibrary.translationLoadFailed'))
    expect(localizer.resolve(row(), 'en')).toEqual(english)
    broken = false
    await localizer.prepare('fr')
    const original = { ...SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === missingId)!, createdAt: 1, updatedAt: 1 }
    expect(localizer.resolve(original, 'fr').systemPrompt).toBe(resource('fr').entries[missingId].template.systemPrompt)
  })

  it.each(SUPPORTED_LOCALES)('preserves example text and localizes both example wrappers in %s', locale => {
    const example = { id: 'example', source: 'user-marked' as const, createdAt: 1, text: 'AUTHOR_EXAMPLE_TEXT' }
    const template = row({ systemPrompt: 'SYSTEM', userPromptTemplate: '{{text}}', examples: { good: [example], bad: [{ ...example, id: 'bad', text: 'AUTHOR_COUNTEREXAMPLE' }] } })
    const rendered = renderPrompt(template, { text: 'AUTHOR_INPUT' }, { locale }).messages.map(x => x.content).join('\n')
    expect(rendered).toContain(translate(locale, 'promptExamples.heading'))
    expect(rendered).toContain(translate(locale, 'promptExamples.positiveTitle', { number: 1 }))
    expect(rendered).toContain(translate(locale, 'promptExamples.negativeTitle', { number: 1 }))
    expect(rendered).toContain(example.text)
    expect(rendered).toContain('AUTHOR_COUNTEREXAMPLE')
    expect(template.examples?.good?.[0]).toBe(example)
    if (locale !== 'zh-CN') expect(rendered).not.toMatch(/\p{Script=Han}/u)
    const legacy = renderPrompt(template, { text: 'X' }).messages
    expect(legacy[legacy.length - 1]?.content).toContain(translate('zh-CN', 'promptExamples.heading'))
  })

  it.each(SUPPORTED_LOCALES)('uses %s examples through every actual craft prose-editing adapter', async locale => {
    await prepareBuiltinPromptLocale(locale)
    const previous = usePromptStore.getState()
    try {
      for (const seed of CRAFT_PROMPT_SEEDS.filter(seed => seed.moduleKey === 'chapter.de-ai')) {
        const original = { ...structuredClone(seed), id: 31, isActive: true, createdAt: 1, updatedAt: 1 }
        usePromptStore.setState({ templates: [original], loaded: true, initializationIssue: null })
        const messages = buildDeAIPrompt('AUTHOR_ORIGINAL_TEXT', { locale })
        expect(messages[0]?.content).toBe(resolveBuiltinPrompt(original, locale).systemPrompt)
        const sent = messages.map(x => x.content).join('\n')
        expect(sent).toContain('AUTHOR_ORIGINAL_TEXT')
        expect(sent).toContain(translate(locale, 'promptExamples.heading'))
        if (locale !== 'zh-CN') expect(sent).not.toMatch(/\p{Script=Han}/u)
        expect(original.systemPrompt).toBe(seed.systemPrompt)
      }
    } finally { usePromptStore.setState(previous, true) }
  })

  it('validates actual source hashes and every control/placeholder, not translated names', async () => {
    const data = resource()
    const entry = data.entries[source.assetId]
    const hash = await builtinPromptContentHash(source)
    expect(() => assertPromptTranslation(source, entry, hash)).not.toThrow()
    for (const change of [
      (x: typeof entry) => { x.template.variableBindings[0].required = true },
      (x: typeof entry) => { x.template.variables.push('secret') },
      (x: typeof entry) => { x.template.isActive = true },
      (x: typeof entry) => { x.template.modelOverride = { temperature: 1 } },
      (x: typeof entry) => { x.template.userPromptTemplate = x.template.userPromptTemplate.replace('{{text}}', '{{authorText}}') },
    ]) {
      const invalid = structuredClone(entry)
      change(invalid)
      expect(() => assertPromptTranslation(source, invalid, hash)).toThrow(/I18N_PROMPT_(CONTROL|SLOTS)_CHANGED/)
    }
    expect(() => assertPromptTranslation(source, entry, '0'.repeat(64))).toThrow('I18N_PROMPT_SOURCE_STALE')
    data.entries[source.assetId].template.systemPrompt += '\u4e2d\u6587'
    expect(() => parsePromptResource(data, catalog, 'en')).toThrow('I18N_PROMPT_UNTRANSLATED_TEXT')
  })

  it('retains the shipped user-only prompt and rejects deleted or injected system instructions before installation', async () => {
    const userOnly = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === 'SF-CORE-geography.image-map-prompt')!
    expect(userOnly.systemPrompt).toBe('')
    const data = resource('en')
    expect(() => parsePromptResource(data, catalog, 'en')).not.toThrow()
    const native = data.entries[userOnly.assetId]
    const sourceHash = await builtinPromptContentHash(userOnly)
    expect(() => assertPromptTranslation(userOnly, native, sourceHash)).not.toThrow()
    const context = Object.fromEntries(userOnly.variables.map(key => [key, 'AUTHOR_MAP']))
    expect(renderPrompt(native.template, context, { locale: 'en' }).messages.every(message => message.role !== 'system')).toBe(true)
    const injected = structuredClone(native)
    injected.template.systemPrompt = 'UNAUTHORIZED_SYSTEM_INSTRUCTION'
    expect(() => assertPromptTranslation(userOnly, injected, sourceHash)).toThrow('I18N_PROMPT_CONTROL_CHANGED')

    data.entries[source.assetId].template.systemPrompt = ''
    const localizer = createBuiltinPromptLocalizer({ loadSources: sourceRows, loadLocale: async () => data })
    await expect(localizer.prepare('en')).rejects.toThrow(translate('en', 'promptLibrary.translationLoadFailed'))
    expect(() => localizer.resolve(row(), 'en')).toThrow(translate('en', 'promptLibrary.translationLoadFailed'))
  })

  it('prepares atomically, shares pending loads and can retry without poisoning earlier resources', async () => {
    let fail = true
    const loader = vi.fn(async (locale: Exclude<LangCode, 'zh-CN'>) => {
      if (locale === 'fr' && fail) throw Error('PRIVATE ORIGINAL DIAGNOSTIC')
      return resource(locale)
    })
    const localizer = createBuiltinPromptLocalizer({ loadSources: sourceRows, loadLocale: loader })
    expect(() => localizer.resolve(row(), 'en')).toThrow(translate('en', 'promptLibrary.translationLoadFailed'))
    await Promise.all([localizer.prepare('en'), localizer.prepare('en')])
    expect(loader).toHaveBeenCalledTimes(1)
    const english = localizer.resolve(row(), 'en')
    await expect(localizer.prepare('fr')).rejects.toThrow(translate('fr', 'promptLibrary.translationLoadFailed'))
    expect(localizer.resolve(row(), 'en')).toEqual(english)
    expect(() => localizer.resolve(row(), 'fr')).toThrow(translate('fr', 'promptLibrary.translationLoadFailed'))
    fail = false
    await localizer.prepare('fr')
    expect(localizer.resolve(row(), 'fr').name).not.toBe(english.name)
  })
})

describe('the active library, clones and exports use the same language view', () => {
  beforeEach(async () => {
    vi.stubEnv('DEV', true)
    window.history.replaceState(null, '', '/?i18nPreview=1')
    setLang('zh-CN')
    await db.delete(); await db.open()
    usePromptStore.setState({ templates: [], loaded: false, initializationIssue: null })
    await usePromptStore.getState().init()
  })
  afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs() })

  it('switches without rewriting rows, then clones and exports the current text as author-owned content', async () => {
    const original = usePromptStore.getState().templates.find(item => item.assetId === source.assetId)!
    await usePromptStore.getState().setActive(original.id!)
    const before = await db.promptTemplates.toArray()
    await changeLanguage('it')
    const active = usePromptStore.getState().getActive(source.moduleKey)
    expect(active.name).toBe(resource('it').entries[source.assetId].template.name)
    expect(active.id).toBe(original.id)
    expect(await db.promptTemplates.toArray()).toEqual(before)
    const id = await usePromptStore.getState().cloneTemplate(active.id!)
    const clone = (await db.promptTemplates.get(id))!
    expect(clone.scope).toBe('user')
    expect(clone.parentId).toBe(original.id)
    expect(clone.systemPrompt).toBe(active.systemPrompt)
    expect(clone.name).toBe(translate('it', 'promptLibrary.copyName', { name: active.name }))
    const [exported] = decodePromptTemplateExchange(encodePromptTemplateExchange([active]))
    expect(exported!.systemPrompt).toBe(clone.systemPrompt)
    expect((await db.promptTemplates.get(original.id!))!.systemPrompt).toBe(source.systemPrompt)
    await prepareLocale('es')
    setLang('es')
    expect(resolveBuiltinPrompt(clone, getLang())).toBe(clone)
  })
})
