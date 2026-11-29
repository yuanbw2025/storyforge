import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/outline-rules-resources-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { parsePromptResource, assertPromptTranslation, promptControlShape } from '../../src/i18n/prompt-contract.mjs'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { promptParameterValue } from '../../src/lib/ai/prompt-parameter-labels'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { CREATIVE_RULES_CONTENT_GUIDANCE } from '../../src/lib/creation/preparation-content-skill'
import type { PromptTemplate } from '../../src/lib/types'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'
const resources = { en, fr, de, it: itLocale, es }
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
const author = {
  projectName: 'Original author work 原文 {title}', genres: 'Original genre 原文',
  worldContext: 'Original world 原文\r\n{{keep_literal}}', storyCore: 'Original story core 原文',
  existingOutline: 'Original outline 原文', characterArcs: 'Original arcs 原文',
  userHint: 'Original author requirement 原文 $& <x>', worldRulesContext: 'Original world rules 原文',
  revisionContext: 'Original revision context 原文 {{literal}}', dimension: 'Original dimension 原文',
}
beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => { throw Error('OUTLINE_RULES_RESOURCE_NETWORK_FORBIDDEN') })))
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals() })
function examples(system: string, driven: boolean): unknown {
  return JSON.parse(driven ? /\x60\x60\x60json\n([\s\S]*?)\n\x60\x60\x60/.exec(system)![1] : system.slice(system.indexOf('\n{') + 1))
}
function machineShape(value: unknown, key = ''): unknown {
  if (Array.isArray(value)) return value.map(item => machineShape(item, key))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, machineShape(item, key)]))
  if (typeof value !== 'string' || ['id', 'intensity', 'severity', 'recommendation'].includes(key)) return value
  return '#translated-text'
}
it('binds three whole resources to the independent original compiled templates and full creative method, retaining all prior entries', async () => {
  expect(gold.templates).toHaveLength(3); expect(CREATIVE_RULES_CONTENT_GUIDANCE).toBe(gold.creativeMethod)
  expect(gold.templates[2].seed.systemPrompt).toContain(gold.creativeMethod)
  for (const captured of gold.templates) {
    const source = SYSTEM_PROMPT_SEEDS.find(row => row.assetId === captured.seed.assetId)!
    expect(source).toEqual(captured.seed)
    expect(await builtinPromptContentHash(source)).toBe(captured.sourceHash)
    expect((catalog.entries as Record<string, { sourceHash: string }>)[source.assetId].sourceHash).toBe(captured.sourceHash)
    for (const [locale, resource] of Object.entries(resources)) {
      const entry = parsePromptResource(resource, catalog, locale).entries[source.assetId]
      expect(() => assertPromptTranslation(source, entry, captured.sourceHash)).not.toThrow()
      if (source.moduleKey !== 'rules.generate') expect(machineShape(examples(entry.template.systemPrompt!, source.moduleKey === 'plot.character-driven')))
        .toEqual(machineShape(examples(source.systemPrompt, source.moduleKey === 'plot.character-driven')))
    }
  }
  for (const [name, resource] of Object.entries({ catalog, ...resources })) {
    const prior = gold.previousResources[name as keyof typeof gold.previousResources]
    const retained = Object.entries(resource.entries).filter(([id]) => prior.assetIds.includes(id))
    expect(retained).toHaveLength(prior.count); expect(hash(retained)).toBe(prior.sha256)
    expect(Object.keys(resource.entries).length).toBeGreaterThanOrEqual(prior.count + 3)
  }
})
it.each(SUPPORTED_LOCALES)('%s renders full and minimal branches of all three resources without translating author data or leaking system Chinese', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const captured of gold.templates) {
    const source = { ...structuredClone(captured.seed), createdAt: 1, updatedAt: 1 } as PromptTemplate
    const before = structuredClone(source), native = resolveBuiltinPrompt(source, locale)
    expect(promptControlShape(native)).toEqual(promptControlShape(source))
    for (const rich of [false, true]) {
      const values = rich ? author : { characterArcs: author.characterArcs, revisionContext: author.revisionContext,
        projectName: author.projectName, genres: author.genres, dimension: author.dimension }
      const messages = renderPrompt(native, values, { locale }).messages
      let owned = messages.map(row => row.content).join('\n')
      const required = source.moduleKey === 'plot.character-driven'
        ? rich ? Object.entries(author).filter(([key]) => key !== 'revisionContext' && key !== 'dimension').map(([,value]) => value) : [author.characterArcs, author.projectName, author.genres]
        : source.moduleKey === 'plot.character-revision' ? [author.revisionContext]
          : rich ? [author.projectName, author.genres, author.dimension, author.worldContext, author.storyCore, author.userHint] : [author.projectName, author.genres, author.dimension]
      for (const raw of required) { expect(owned).toContain(raw); owned = owned.split(raw).join('') }
      expect(owned).not.toMatch(/{{[\s\S]*?}}/)
      if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
      if (source.moduleKey === 'plot.character-driven') for (const key of ['volumeTitle', 'characterArcs', 'keyCharacters', 'arcProgress']) expect(owned).toContain(key)
      if (source.moduleKey === 'plot.character-revision') for (const key of ['outlineNodeId', 'proposedTitle', 'proposedSummary', 'light', 'balanced', 'deep']) expect(owned).toContain(key)
      if (locale === 'zh-CN') expect(messages).toEqual(renderPrompt(source, values).messages)
    }
    expect(source).toEqual(before)
    const edited = { ...source, systemPrompt: source.systemPrompt + '\n原作者自定义规则', scope: 'user' as const }
    expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
  }
})
it.each(SUPPORTED_LOCALES)('%s preserves strictness choices/defaults while rendering every native option and retaining authored clones through exchange', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const seed = gold.templates[2].seed
  const source = { ...structuredClone(seed), createdAt: 1, updatedAt: 1 } as PromptTemplate, before = structuredClone(source)
  const native = resolveBuiltinPrompt(source, locale), parameter = native.parameters![0]
  expect(parameter.options).toEqual(seed.parameters![0].options); expect(parameter.default).toBe(seed.parameters![0].default)
  for (const option of parameter.options!) {
    const input = { strictness: option }, saved = structuredClone(input), label = String(promptParameterValue(parameter, option, locale))
    const system = renderPrompt(native, { ...author, dimension: 'writingStyle' }, { locale, parameterValues: input }).messages[0].content
    expect(system).toContain(label); expect(input).toEqual(saved)
    if (locale !== 'zh-CN') { expect(label).not.toMatch(/\p{Script=Han}/u); expect(system).not.toMatch(/\p{Script=Han}/u) }
  }
  const absent = renderPrompt(native, { ...author, dimension: 'atmosphere' }, { locale, parameterValues: {} }).messages[0].content
  expect(absent).not.toContain('{{'); if (locale !== 'zh-CN') expect(absent).not.toMatch(/\p{Script=Han}/u)
  const clone = { ...structuredClone(native), scope: 'user' as const, assetId: undefined, isActive: false, name: 'Original author clone 原文' }
  const exchanged = decodePromptTemplateExchange(encodePromptTemplateExchange([clone]))[0]
  expect(exchanged.parameters).toEqual(clone.parameters); expect(exchanged.systemPrompt).toBe(clone.systemPrompt)
  expect(resolveBuiltinPrompt(clone, locale)).toBe(clone)
  expect(source).toEqual(before)
})

