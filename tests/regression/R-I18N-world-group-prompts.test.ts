import { createHash } from 'node:crypto'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/world-group-prompts-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { TOOL_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-tools'
import { WORLD_SUGGEST_CONTENT_GUIDANCE, WORLD_EXPAND_CONTENT_GUIDANCE } from '../../src/lib/creation/world-entry-content-skill'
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

// Complete compiled templates only. Registered-context adapters and durable
// request-language capture are separate boundaries, not accepted by this suite.
const resources = { en, fr, de, it: itLocale, es }
const assets = gold.rows.map(row => row.seed.assetId)
const sources = TOOL_PROMPT_SEEDS.filter(seed => assets.includes(seed.assetId))
const context = {
  projectName: 'AUTHOR_WORK', genres: 'AUTHOR_GENRES', concept: 'AUTHOR_CONCEPT', existingWorlds: 'AUTHOR_EXISTING',
  worldName: 'AUTHOR_WORLD', worldType: 'AUTHOR_TYPE', draft: 'AUTHOR_DRAFT', otherWorlds: 'AUTHOR_OTHER',
  storyCore: 'AUTHOR_STORY', userHint: 'AUTHOR_REQUIREMENTS',
}
let originals: PromptTemplate[]
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_TEMPLATE_RESOURCE_TEST') }))
  await db.delete(); await db.open()
  originals = sources.map((seed, index) => ({ ...structuredClone(seed), id: index + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(originals)
  usePromptStore.setState({ templates: originals, loaded: true, initializationIssue: null })
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close()
  vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})
const text = (template: PromptTemplate, values: Record<string, string>, locale: typeof SUPPORTED_LOCALES[number]) => renderPrompt(template, values, { locale }).messages.map(row => row.content).join('\n')
const controls = (value: string) => value.match(/{{[\s\S]*?}}/g) ?? []
it('binds the immutable complete original seeds and appendices, not the untransformed base templates', async () => {
  expect(sources).toHaveLength(2)
  const hashes = catalog.entries as Record<string, { sourceHash: string }>
  for (const [index, source] of sources.entries()) {
    const baseline = gold.rows.find(row => row.seed.assetId === source.assetId)!
    expect(source).toEqual(baseline.seed)
    expect(await builtinPromptContentHash(source)).toBe(baseline.sourceHash)
    expect(hashes[source.assetId].sourceHash).toBe(baseline.sourceHash)
    expect(source.systemPrompt.endsWith(index === 0 ? WORLD_SUGGEST_CONTENT_GUIDANCE : WORLD_EXPAND_CONTENT_GUIDANCE)).toBe(true)
    for (const [locale, resource] of Object.entries(resources)) {
      const entry = parsePromptResource(resource, catalog, locale).entries[source.assetId]
      expect(() => assertPromptTranslation(source, entry, baseline.sourceHash)).not.toThrow()
      expect(controls(entry.template.systemPrompt)).toEqual(controls(source.systemPrompt))
      expect(controls(entry.template.userPromptTemplate)).toEqual(controls(source.userPromptTemplate))
      const [body, appendix, tail] = entry.template.systemPrompt.split(/\n\n(?=\[(?:Content method|Méthode de contenu|Inhaltsmethode|Metodo di contenuto|Método de contenido))/)
      expect(body).toBeTruthy(); expect(appendix.split('\n')).toHaveLength(4); expect(tail).toBeUndefined()
      expect(appendix.length).toBeGreaterThan(1_000)
    }
  }
})
it.each(SUPPORTED_LOCALES)('%s renders both full templates and every optional branch without changing stored originals', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const template = usePromptStore.getState().getActive(original.moduleKey, locale)
    expect(template).toMatchObject({ id: original.id, assetId: original.assetId, scope: 'system', variables: original.variables, isActive: original.isActive, createdAt: 1, updatedAt: 1 })
    const optional = original.moduleKey.endsWith('suggest') ? ['projectName', 'genres', 'existingWorlds', 'userHint'] : ['worldType', 'otherWorlds', 'storyCore', 'userHint']
    for (let mask = 0; mask < 16; mask++) {
      const values = { ...context }
      optional.forEach((key, index) => { if (!(mask & (1 << index))) values[key as keyof typeof values] = '' })
      const output = text(template, values, locale)
      for (const variable of original.variables) {
        const value = context[variable as keyof typeof context]
        if (values[variable as keyof typeof values]) expect(output).toContain(value)
        else expect(output).not.toContain(value)
      }
      expect(output).not.toContain('{{')
      if (locale !== 'zh-CN') expect(output).not.toMatch(/\p{Script=Han}/u)
      else expect(output).toBe(text(original, values, locale))
    }
    if (locale === 'zh-CN') expect(template).toEqual(original)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s retains exact author braces, names, markup and Han within the full messages', async locale => {
  await changeLanguage(locale)
  const author = '作者原文 {literal} {{not_a_variable}} <tag> 😀', values = Object.fromEntries(Object.keys(context).map(key => [key, author]))
  for (const original of originals) {
    const template = usePromptStore.getState().getActive(original.moduleKey, locale), output = text(template, values, locale)
    expect(output.split(author)).toHaveLength(original.variables.length + 1)
    if (locale !== 'zh-CN') expect(output.replaceAll(author, '')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s preserves authored system edits and active user templates without treating identity as translation authority', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const edited = { ...original, description: '作者说明', systemPrompt: original.systemPrompt + '\n作者限制 {{literal}}' }
    expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
    const user = { ...edited, id: 10 + original.id!, scope: 'user' as const, isActive: true, parentId: original.id }
    usePromptStore.setState({ templates: [original, user], loaded: true, initializationIssue: null })
    expect(usePromptStore.getState().getActive(original.moduleKey, locale)).toBe(user)
    expect(resolveBuiltinPrompt(user, locale)).toBe(user)
  }
  expect(await db.promptTemplates.toArray()).toEqual(originals)
})
it.each(SUPPORTED_LOCALES)('%s clone/exchange snapshots keep translated complete content and original parent identity after later language changes', async locale => {
  await changeLanguage(locale)
  for (const original of originals) {
    const translated = resolveBuiltinPrompt(original, locale), id = await usePromptStore.getState().cloneTemplate(original.id!, 'AUTHOR_COPY'), copy = (await db.promptTemplates.get(id))!
    expect(copy).toMatchObject({ scope: 'user', parentId: original.id, isActive: false, systemPrompt: translated.systemPrompt, userPromptTemplate: translated.userPromptTemplate })
    const decoded = decodePromptTemplateExchange(encodePromptTemplateExchange([copy]))[0]
    expect(decoded.systemPrompt).toBe(copy.systemPrompt); expect(decoded.userPromptTemplate).toBe(copy.userPromptTemplate)
    const before = text(copy, context, locale)
    await changeLanguage(locale === 'fr' ? 'de' : 'fr')
    expect(resolveBuiltinPrompt(copy, locale === 'fr' ? 'de' : 'fr')).toBe(copy)
    expect(text(copy, context, locale)).toBe(before); expect(await db.promptTemplates.get(id)).toEqual(copy)
    await changeLanguage(locale)
  }
  for (const original of originals) expect(await db.promptTemplates.get(original.id!)).toEqual(original)
})
it('rejects stale hashes, changed slots/controls and incomplete language coverage', async () => {
  for (const source of sources) {
    const resource = structuredClone(parsePromptResource(en, catalog, 'en')), entry = resource.entries[source.assetId], hash = await builtinPromptContentHash(source)
    entry.sourceHash = '0'.repeat(64)
    expect(() => assertPromptTranslation(source, entry, hash)).toThrow('I18N_PROMPT_SOURCE_STALE')
    entry.sourceHash = hash; entry.template.variables.pop()
    expect(() => assertPromptTranslation(source, entry, hash)).toThrow('I18N_PROMPT_CONTROL_CHANGED')
    entry.template.variables = [...source.variables]; entry.template.userPromptTemplate += '{{unknown}}'
    expect(() => assertPromptTranslation(source, entry, hash)).toThrow('I18N_PROMPT_SLOTS_CHANGED')
    delete resource.entries[source.assetId]
    expect(() => parsePromptResource(resource, catalog, 'en')).toThrow('I18N_PROMPT_RESOURCE_INVALID')
  }
  // Existing prepared resources must not mutate canonical template identity.
  await prepareBuiltinPromptLocale('en')
  const seed = originals[0], before = createHash('sha256').update(JSON.stringify(seed)).digest('hex')
  expect(resolveBuiltinPrompt(seed, 'en').assetId).toBe(seed.assetId)
  expect(createHash('sha256').update(JSON.stringify(seed)).digest('hex')).toBe(before)
})
