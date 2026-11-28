import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-template-resources-v1.json'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { encodePromptTemplateExchange, decodePromptTemplateExchange } from '../../src/lib/ai/prompt-template-exchange'
import { usePromptStore } from '../../src/stores/prompt'
import { db } from '../../src/lib/db/schema'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import catalog from '../../src/i18n/prompts/catalog.json'
import en from '../../src/i18n/prompts/en.json'
import fr from '../../src/i18n/prompts/fr.json'
import de from '../../src/i18n/prompts/de.json'
import itLocale from '../../src/i18n/prompts/it.json'
import es from '../../src/i18n/prompts/es.json'

// These are complete template assets. The registered history requests, Gateway,
// durable language capture and historical editing surfaces have their own closures.
const resources = { en, fr, de, it: itLocale, es }
const ids = gold.templates.map(row => row.template.assetId)
const sources = SYSTEM_PROMPT_SEEDS.filter(seed => ids.includes(seed.assetId))
const ctx = { generationMode: 'AUTHOR_MODE', userHint: 'Author requirements 原文 {hint} 😀', worldContext: 'Original world context 世界 {context}', dimension: 'AUTHOR_FIELD', currentValue: 'Original field 原文 {current}' }
let originals: PromptTemplate[]
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_TEMPLATE_RESOURCE_TEST') }))
  await db.delete(); await db.open()
  originals = sources.map((seed, n) => ({ ...structuredClone(seed), id: n + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(originals)
  usePromptStore.setState({ templates: originals, loaded: true, initializationIssue: null })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
it('keeps all eight exact compiled upstream assets, protocol fields and original source versions', async () => {
  expect(sources).toHaveLength(8)
  for (const source of sources) {
    const captured = gold.templates.find(row => row.template.assetId === source.assetId)!
    expect(source).toEqual(captured.template)
    expect(await builtinPromptContentHash(source)).toBe(captured.sourceHash)
    expect((catalog.entries as Record<string, { sourceHash: string }>)[source.assetId].sourceHash).toBe(captured.sourceHash)
    for (const [locale, resource] of Object.entries(resources)) {
      const entry = parsePromptResource(resource, catalog, locale).entries[source.assetId]
      expect(() => assertPromptTranslation(source, entry, captured.sourceHash)).not.toThrow()
      expect(entry.template.systemPrompt.match(/{{[\s\S]*?}}/g) ?? []).toEqual(source.systemPrompt.match(/{{[\s\S]*?}}/g) ?? [])
      expect(entry.template.userPromptTemplate.match(/{{[\s\S]*?}}/g) ?? []).toEqual(source.userPromptTemplate.match(/{{[\s\S]*?}}/g) ?? [])
    }
  }
})
it('preserves every previous37localized asset andcatalog mapping while adding only the eight captured identities', () => {
  for (const [locale, resource] of Object.entries({ catalog, ...resources })) {
    const old = Object.entries(resource.entries).filter(([id]) => !ids.includes(id))
    const expected = gold.previousEntryArrays[locale as keyof typeof gold.previousEntryArrays]
    expect(old).toHaveLength(expected.count)
    expect(createHash('sha256').update(JSON.stringify(old)).digest('hex')).toBe(expected.sha256)
    expect(Object.keys(resource.entries)).toHaveLength(expected.count + 8)
  }
})
it.each(SUPPORTED_LOCALES)('%s renders each complete request and preserves original author variable values', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const before = await db.promptTemplates.toArray()
  for (const row of originals) {
    const native = resolveBuiltinPrompt(row, locale), rendered = renderPrompt(native, ctx, { locale })
    expect(rendered.messages).toHaveLength(2)
    expect(rendered.messages[0]).toEqual({ role: 'system', content: native.systemPrompt })
    expect(native.variables).toEqual(row.variables)
    for (const name of row.variables) expect(rendered.messages[1].content).toContain(ctx[name as keyof typeof ctx])
    let owned = rendered.messages.map(m => m.content).join('\n')
    for (const value of Object.values(ctx).sort((a, b) => b.length - a.length)) owned = owned.split(value).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    if (locale === 'zh-CN') expect(native).toBe(row)
    else {
      const resource = resources[locale].entries as Record<string, { template: { name: string; description: string; systemPrompt: string; userPromptTemplate: string } }>
      for (const key of ['name', 'description', 'systemPrompt', 'userPromptTemplate'] as const) expect(native[key]).toBe(resource[row.assetId!].template[key])
    }
  }
  await changeLanguage(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length])
  expect(await db.promptTemplates.toArray()).toEqual(before)
  expect(usePromptStore.getState().templates).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s leaves authored edits, old versions, export bytes and active identities unchanged', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const before = encodePromptTemplateExchange(originals), hash = createHash('sha256').update(before).digest('hex')
  for (const original of originals) {
    for (const edited of [{ ...original, scope: 'user' as const, systemPrompt: 'Author rules 原文' }, { ...original, systemPrompt: original.systemPrompt + '\nAuthor revision 原文' }, { ...original, name: 'Author title 原文' }]) expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
    const resolved = resolveBuiltinPrompt(original, locale)
    expect([resolved.id, resolved.assetId, resolved.moduleKey, resolved.parentId, resolved.isActive, resolved.createdAt, resolved.updatedAt]).toEqual([original.id, original.assetId, original.moduleKey, original.parentId, original.isActive, original.createdAt, original.updatedAt])
  }
  expect(createHash('sha256').update(encodePromptTemplateExchange(originals)).digest('hex')).toBe(hash)
  // Exchange retains its own exact canonical serialization and validation contract.
  const decoded = decodePromptTemplateExchange(before)
  expect(decoded.map(row => ({ assetId: row.assetId, moduleKey: row.moduleKey, systemPrompt: row.systemPrompt, userPromptTemplate: row.userPromptTemplate }))).toEqual(originals.map(row => ({ assetId: row.assetId, moduleKey: row.moduleKey, systemPrompt: row.systemPrompt, userPromptTemplate: row.userPromptTemplate })))
})
it.each(SUPPORTED_LOCALES)('%s clones and activates each native complete asset without later retranslating its saved user copy', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const native = resolveBuiltinPrompt(original, locale), id = await usePromptStore.getState().cloneTemplate(original.id!, 'Original author copy 原文'), copy = (await db.promptTemplates.get(id))!
    expect(copy).toMatchObject({ scope: 'user', parentId: original.id, isActive: false, moduleKey: original.moduleKey, name: 'Original author copy 原文', systemPrompt: native.systemPrompt, userPromptTemplate: native.userPromptTemplate })
    await usePromptStore.getState().setActive(id, { expectedModuleKey: original.moduleKey })
    const activated = (await db.promptTemplates.get(id))!, next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    expect(activated.isActive).toBe(true)
    const before = renderPrompt(activated, ctx, { locale }).messages
    await changeLanguage(next)
    expect(usePromptStore.getState().getActive(original.moduleKey, next)).toEqual(activated)
    expect(resolveBuiltinPrompt(activated, next)).toBe(activated)
    expect(renderPrompt(activated, ctx, { locale }).messages).toEqual(before)
    expect(await db.promptTemplates.get(id)).toEqual(activated)
    const decoded = decodePromptTemplateExchange(encodePromptTemplateExchange([activated]))[0]
    expect(decoded).toMatchObject({ moduleKey: original.moduleKey, systemPrompt: native.systemPrompt, userPromptTemplate: native.userPromptTemplate })
    await changeLanguage(locale)
  }
  for (const original of originals) {
    const actual = (await db.promptTemplates.get(original.id!))!
    expect(actual).toEqual({ ...original, isActive: false, updatedAt: actual.updatedAt })
    expect(typeof actual.updatedAt).toBe('number')
    // Explicit activation changes only the existing module's active flag.
    expect(actual.isActive).toBe(false)
  }
})
