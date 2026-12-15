import { createHash } from 'node:crypto'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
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
import PromptTemplateEditor from '../../src/components/settings/prompt/PromptTemplateEditor'
import { ToastProvider } from '../../src/components/shared/Toast'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { PROMPT_MODULE_LABELS } from '../../src/i18n/prompt-library-labels'
import { displayPromptUi } from '../../src/i18n/prompt-library'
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
let ui: { host: HTMLDivElement; root: ReturnType<typeof createRoot> } | undefined
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_TEMPLATE_RESOURCE_TEST') }))
  await db.delete(); await db.open()
  originals = sources.map((seed, n) => ({ ...structuredClone(seed), id: n + 1, createdAt: 1, updatedAt: 1 }))
  await db.promptTemplates.bulkAdd(originals)
  usePromptStore.setState({ templates: originals, loaded: true, initializationIssue: null })
})
afterEach(async () => {
  if (ui) { await act(async () => ui!.root.unmount()); ui.host.remove(); ui = undefined }
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})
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
it('preserves the exact original 37 localized assets and mappings while allowing separately verified later additions', () => {
  for (const [locale, resource] of Object.entries({ catalog, ...resources })) {
    const old = Object.entries(resource.entries).filter(([id]) => gold.previousAssetIds.includes(id))
    const expected = gold.previousEntryArrays[locale as keyof typeof gold.previousEntryArrays]
    expect(old).toHaveLength(expected.count)
    expect(createHash('sha256').update(JSON.stringify(old)).digest('hex')).toBe(expected.sha256)
    expect(Object.keys(resource.entries).length).toBeGreaterThanOrEqual(expected.count + ids.length)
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
    for (const edited of [{ ...original, scope: 'user' as const, systemPrompt: 'Author rules 原文' }, { ...original, systemPrompt: original.systemPrompt + '\nAuthor revision 原文' }]) expect(resolveBuiltinPrompt(edited, locale)).toBe(edited)
    const renamed = { ...original, name: 'Author title 原文' }, renamedNative = resolveBuiltinPrompt(renamed, locale)
    expect(renamedNative.name).toBe(renamed.name)
    expect(renamedNative.systemPrompt).toBe(resolveBuiltinPrompt(original, locale).systemPrompt)
    expect(renamedNative.userPromptTemplate).toBe(resolveBuiltinPrompt(original, locale).userPromptTemplate)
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
it('provides exactly one presentation choice for every already registered history asset module', () => {
  for (const source of sources) expect(PROMPT_MODULE_LABELS.filter(option => option.value === source.moduleKey)).toHaveLength(1)
})
it.each(SUPPORTED_LOCALES)('%s keeps the existing keyword-refinement module selected and named natively when editing a saved clone', async locale => {
  await act(async () => { await changeLanguage(locale) })
  const original = originals.find(row => row.moduleKey === 'history.keyword-refine')!, id = await usePromptStore.getState().cloneTemplate(original.id!, 'Original author copy 原文'), copy = (await db.promptTemplates.get(id))!, before = await db.promptTemplates.toArray(), changed = vi.fn()
  const host = document.createElement('div'); document.body.append(host); ui = { host, root: createRoot(host) }
  await act(async () => ui!.root.render(createElement(ToastProvider, null, createElement(DialogProvider, null, createElement(PromptTemplateEditor, { template: copy, onChanged: changed, onDeleted: changed })))))
  const select = host.querySelector('select[aria-label]') as HTMLSelectElement
  expect(select.value).toBe(original.moduleKey)
  expect(select.getAttribute('aria-label')).toBe(displayPromptUi(locale, 'module'))
  expect(select.selectedOptions[0].text).toBe(displayPromptUi(locale, 'moduleHistoryKeywordRefine'))
  const areas = host.querySelectorAll('textarea')
  expect(areas[0].getAttribute('aria-label')).toBe(displayPromptUi(locale, 'systemPrompt'))
  expect(areas[1].getAttribute('aria-label')).toBe(displayPromptUi(locale, 'userPrompt'))
  select.focus()
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('select[aria-label]')).toBe(select); expect(document.activeElement).toBe(select)
  expect(select.value).toBe(original.moduleKey); expect(select.selectedOptions[0].text).toBe(displayPromptUi(next, 'moduleHistoryKeywordRefine'))
  expect(areas[0].value).toBe(copy.systemPrompt); expect(areas[1].value).toBe(copy.userPromptTemplate)
  expect(await db.promptTemplates.toArray()).toEqual(before); expect(changed).not.toHaveBeenCalled()
})
