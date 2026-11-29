import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-field-resources-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { FIELD_METHODS, worldviewContentTemplateVariablesV1 } from '../../src/lib/creation/worldview-content-skill'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { promptParameterValue } from '../../src/lib/ai/prompt-parameter-labels'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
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
  projectName: 'Author work 原文 {title}', genres: 'Author genre 原文',
  worldContext: 'Author setting 原文\r\n{{do_not_expand}}', worldRulesContext: 'Author world rules 原文',
  userHint: 'Author request 原文 $& <x>',
}
beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => { throw Error('WORLD_FIELD_RESOURCE_NETWORK_FORBIDDEN') })))
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals() })

it('binds all six complete world-dimension templates to compiled sources and preserves every prior resource', async () => {
  expect(gold.templates).toHaveLength(6)
  expect(Object.keys(FIELD_METHODS)).toHaveLength(18)
  for (const captured of gold.templates) {
    const source = SYSTEM_PROMPT_SEEDS.find(row => row.assetId === captured.template.assetId)!
    expect(source).toEqual(captured.template)
    expect(await builtinPromptContentHash(source)).toBe(captured.sourceHash)
    expect((catalog.entries as Record<string, { sourceHash: string }>)[source.assetId].sourceHash).toBe(captured.sourceHash)
    for (const [locale, resource] of Object.entries(resources)) {
      const translated = parsePromptResource(resource, catalog, locale).entries[source.assetId]
      expect(() => assertPromptTranslation(source, translated, captured.sourceHash)).not.toThrow()
    }
  }
  for (const [name, resource] of Object.entries({ catalog, ...resources })) {
    const previous = gold.previousResources[name as keyof typeof gold.previousResources]
    const entries = Object.entries(resource.entries).filter(([id]) => previous.assetIds.includes(id))
    expect(entries).toHaveLength(previous.count)
    expect(hash(entries)).toBe(previous.sha256)
    expect(Object.keys(resource.entries).length).toBeGreaterThanOrEqual(previous.count + 6)
  }
})

it.each(SUPPORTED_LOCALES)('%s renders every field of every template with complete native instructions and untouched original inputs', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const captured of gold.templates) {
    const source = { ...structuredClone(captured.template), id: 601, createdAt: 1, updatedAt: 1 } as PromptTemplate
    const before = structuredClone(source), native = resolveBuiltinPrompt(source, locale)
    for (const field of Object.keys(FIELD_METHODS)) {
      const values = { ...author, dimension: field, ...worldviewContentTemplateVariablesV1(field), isSummary: '1' }
      const rendered = renderPrompt(native, values, { locale })
      const text = rendered.messages.map(message => message.content).join('\n')
      let owned = text
      // Strip only the exact five authored values, never whole context blocks.
      const expected = source.assetId === 'SF-CORE-worldview.dimension' ? Object.values(author)
        : [author.projectName, author.worldContext, author.userHint]
      for (const raw of expected) {
        expect(owned).toContain(raw)
        owned = owned.split(raw).join('')
      }
      expect(owned).not.toContain('{{')
      if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
      expect(rendered.messages[0].role).toBe('system')
      expect(rendered.messages[0].content).toContain('temporaryAssumptions')
      if (field === 'divineDesign') {
        for (const key of ['hasDivinity', 'divineRank', 'divineNames', 'divineRules']) expect(rendered.messages[0].content).toContain(key)
      }
      if (field === 'naturalResources') for (const key of ['rareCreatures', 'herbs', 'minerals', 'others']) expect(rendered.messages[0].content).toContain(key)
      if (locale === 'zh-CN') expect(rendered.messages).toEqual(renderPrompt(source, values).messages)
    }
    expect(source).toEqual(before)
    expect(native.variables).toEqual(source.variables)
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves both select identities while rendering every author choice and round-tripping authored clones', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const seed = gold.templates.find(row => row.template.assetId === 'SF-CORE-worldview.dimension')!.template
  const source = { ...structuredClone(seed), id: 610, createdAt: 1, updatedAt: 1 } as PromptTemplate
  const native = resolveBuiltinPrompt(source, locale)
  for (const parameter of native.parameters ?? []) {
    const original = source.parameters!.find(row => row.key === parameter.key)!
    expect(parameter.options).toEqual(original.options)
    expect(parameter.default).toBe(original.default)
    for (const option of parameter.options ?? []) {
      const label = String(promptParameterValue(parameter, option, locale))
      const text = renderPrompt(native, { ...author, dimension: 'powerHierarchy', ...worldviewContentTemplateVariablesV1('powerHierarchy') },
        { locale, parameterValues: { [parameter.key]: option } }).messages.map(message => message.content).join('\n')
      expect(text).toContain(label)
      if (locale !== 'zh-CN') expect(label).not.toMatch(/\p{Script=Han}/u)
    }
  }
  const edited = { ...native, id: 901, scope: 'user' as const, systemPrompt: native.systemPrompt + '\nAuthor override 原文' }
  expect(resolveBuiltinPrompt(edited, locale === 'fr' ? 'de' : 'fr')).toBe(edited)
  const [roundtrip] = decodePromptTemplateExchange(encodePromptTemplateExchange([edited]))
  expect(roundtrip.systemPrompt).toBe(edited.systemPrompt)
  expect(roundtrip.userPromptTemplate).toBe(edited.userPromptTemplate)
  expect(roundtrip.parameters).toEqual(edited.parameters)
})
