import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/inspiration-preparation-resources-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import type { PromptTemplate } from '../../src/lib/types'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'

const resources = { en, fr, de, it: itLocale, es }
const material = { inspiration: 'Author fragment 原文\r\n{inspiration}', userHint: 'Author request 原文 $& <x>' }
const hash = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex')
beforeEach(() => vi.stubGlobal('fetch', vi.fn(() => { throw Error('PREPARATION_RESOURCE_NETWORK_FORBIDDEN') })))
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals() })

it('binds five whole preparation assets to independently compiled source and keeps all prior 51 entries exact', async () => {
  expect(gold.templates).toHaveLength(5)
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
    const captured = gold.previousResources[name as keyof typeof gold.previousResources]
    const previous = Object.entries(resource.entries).filter(([id]) => captured.assetIds.includes(id))
    expect(previous).toHaveLength(captured.count)
    expect(hash(previous)).toBe(captured.sha256)
    expect(Object.keys(resource.entries).length).toBeGreaterThanOrEqual(captured.count + 5)
  }
})

it.each(SUPPORTED_LOCALES)('%s renders all eight complete instruction paragraphs and preserves JSON keys, original slots and authored clones', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const row of gold.templates) {
    const source = { ...structuredClone(row.template), id: 500, createdAt: 1, updatedAt: 1 } as PromptTemplate
    const before = JSON.stringify(source), native = resolveBuiltinPrompt(source, locale)
    const messages = renderPrompt(native, material, { locale }).messages
    let own = messages.map(message => message.content).join('\n')
    for (const raw of Object.values(material)) { expect(own).toContain(raw); own = own.split(raw).join('') }
    expect(own).not.toContain('{{')
    if (locale !== 'zh-CN') expect(own).not.toMatch(/\p{Script=Han}/u)
    expect(native.systemPrompt.split('\n')).toHaveLength(source.systemPrompt.split('\n').length)
    const example = JSON.parse(native.systemPrompt.slice(native.systemPrompt.indexOf('{'), native.systemPrompt.lastIndexOf('}') + 1))
    expect(Object.keys(example)).toEqual(['summary', 'authorMaterial', 'proposals', 'openQuestions'])
    expect(Object.keys(example.proposals[0])).toEqual(['title', 'content']); expect(example.openQuestions).toEqual([])
    expect(native.variables).toEqual(source.variables)
    const authored = { ...native, id: 900, scope: 'user' as const, systemPrompt: native.systemPrompt + '\nAuthor override 原文 {override}' }
    expect(resolveBuiltinPrompt(authored, locale === 'fr' ? 'de' : 'fr')).toBe(authored)
    const [roundtrip] = decodePromptTemplateExchange(encodePromptTemplateExchange([authored]))
    expect(roundtrip.systemPrompt).toBe(authored.systemPrompt); expect(roundtrip.userPromptTemplate).toBe(authored.userPromptTemplate)
    expect(JSON.stringify(source)).toBe(before)
  }
})
