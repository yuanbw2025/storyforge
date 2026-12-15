import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/master-core-template-resources-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'

const resources = { en, fr, de, it: itLocale, es }
const ids = gold.templates.map(row => row.template.assetId)
const sources = SYSTEM_PROMPT_SEEDS.filter(seed => ids.includes(seed.assetId))
const originals: PromptTemplate[] = sources.map((seed, index) => ({ ...structuredClone(seed), id: index + 1, createdAt: 1, updatedAt: 1 }))
const material = {
  projectName: 'Author title 原文 {title}', genres: 'Author genre 原文', worldContext: 'Author world 原文',
  existingCharacters: 'Author cast 原文', userHint: 'Author request 原文 $& 😀', inspiration: 'Author fragment 原文',
  dimension: 'Author field 原文', currentValue: 'Author existing draft 原文', generationMode: 'Author operation 原文',
}
function owned(text: string) {
  for (const value of Object.values(material).sort((a, b) => b.length - a.length)) text = text.split(value).join('')
  return text
}
function exampleShape(value: unknown, source: unknown = value): unknown {
  if (typeof value === 'string') return typeof source === 'string' && /\p{Script=Han}/u.test(source) ? '[translated string]' : value
  if (Array.isArray(value)) return value.map((child, index) => exampleShape(child, Array.isArray(source) ? source[index] : undefined))
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, exampleShape(child, source && typeof source === 'object' ? (source as Record<string, unknown>)[key] : undefined)]))
  return value
}
function exampleJSON(system: string) {
  const start = system.indexOf('{'), end = system.lastIndexOf('}')
  return JSON.parse(system.slice(start, end + 1)) as unknown
}
beforeEach(() => { vi.stubGlobal('fetch', vi.fn(() => { throw Error('TEMPLATE_RESOURCE_NETWORK_FORBIDDEN') })) })
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals() })

it('binds all four complete assets to independently captured compiled source and preserves every prior entry', async () => {
  expect(sources).toHaveLength(4)
  for (const source of sources) {
    const captured = gold.templates.find(row => row.template.assetId === source.assetId)!
    expect(source).toEqual(captured.template)
    expect(await builtinPromptContentHash(source)).toBe(captured.sourceHash)
    expect((catalog.entries as Record<string, { sourceHash: string }>)[source.assetId].sourceHash).toBe(captured.sourceHash)
    for (const [locale, resource] of Object.entries(resources)) {
      const entry = parsePromptResource(resource, catalog, locale).entries[source.assetId]
      expect(() => assertPromptTranslation(source, entry, captured.sourceHash)).not.toThrow()
    }
  }
  for (const [name, resource] of Object.entries({ catalog, ...resources })) {
    const previous = gold.previousEntryArrays[name as keyof typeof gold.previousEntryArrays]
    const old = Object.entries(resource.entries).filter(([id]) => previous.assetIds.includes(id))
    expect(old).toHaveLength(previous.count)
    expect(createHash('sha256').update(JSON.stringify(old)).digest('hex')).toBe(previous.sha256)
    expect(Object.keys(resource.entries).length).toBeGreaterThanOrEqual(previous.count + 4)
  }
})

it.each(SUPPORTED_LOCALES)('%s renders every story field/operation and select option without translating author material or protocol values', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const original of originals) {
    const before = JSON.stringify(original), native = resolveBuiltinPrompt(original, locale)
    const contexts: Record<string, string>[] = original.moduleKey === 'story.generate'
      ? ['logline', 'concept', 'theme', 'centralConflict', 'plotPattern', 'mainPlot', 'subPlots'].flatMap(field =>
        ['create', 'expand', 'rewrite', 'polish'].map(mode => ({ ...material, [`field_${field}`]: '1', [`mode_${mode}`]: '1' })))
      : [{ ...material }]
    for (const context of contexts) {
      const messages = renderPrompt(native, context, { locale }).messages, text = messages.map(row => row.content).join('\n')
      expect(text).not.toContain('{{')
      expect(text).toContain(material.userHint)
      if (locale !== 'zh-CN') expect(owned(text)).not.toMatch(/\p{Script=Han}/u)
    }
    for (const parameter of native.parameters ?? []) {
      for (const option of parameter.options ?? []) {
        const text = renderPrompt(native, material, { locale, parameterValues: { [parameter.key]: option } }).messages.map(row => row.content).join('\n')
        expect(text).toContain(locale === 'zh-CN' ? option : parameter.optionLabels![option])
        if (locale !== 'zh-CN') expect(owned(text)).not.toMatch(/\p{Script=Han}/u)
      }
    }
    expect(JSON.stringify(original)).toBe(before)
    if (locale === 'zh-CN') expect(native).toBe(original)
    else expect(native.variables).toEqual(original.variables)
    if (original.moduleKey.startsWith('inspiration.')) {
      const sourceExample = exampleJSON(original.systemPrompt), translatedExample = exampleJSON(native.systemPrompt)
      // All keys, enum strings, arrays and booleans retain their actual schema.
      expect(exampleShape(translatedExample, sourceExample)).toEqual(exampleShape(sourceExample))
      const sourceShape = JSON.stringify(exampleShape(sourceExample))
      for (const token of ['main/secondary/npc/extra', 'good/neutral/evil', 'lawful/neutral/chaotic']) {
        expect(sourceShape).toContain(token); expect(JSON.stringify(translatedExample)).toContain(token)
      }
    }
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves author edits and exported originals while allowing a native copy to survive later language changes', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const exchange = encodePromptTemplateExchange(originals)
  for (const original of originals) {
    const edited = { ...original, systemPrompt: original.systemPrompt + '\nAuthor addition 原文' }
    expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
    const native = resolveBuiltinPrompt(original, locale), copy: PromptTemplate = { ...native, scope: 'user', isActive: false, parentId: original.id, name: 'Author copy 原文' }
    const decoded = decodePromptTemplateExchange(encodePromptTemplateExchange([copy]))[0]
    expect(decoded.systemPrompt).toBe(copy.systemPrompt); expect(decoded.parameters).toEqual(copy.parameters)
    expect(resolveBuiltinPrompt(copy, locale === 'fr' ? 'de' : 'fr')).toBe(copy)
  }
  expect(encodePromptTemplateExchange(originals)).toBe(exchange)
})
