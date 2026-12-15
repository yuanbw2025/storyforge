import { createPromptExecutionRequestV1, freezePromptExecutionOptionsV1, renderFrozenPromptExecutionV1, verifyPromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PromptParameter, PromptTemplate } from '../../src/lib/types/prompt'
import type { PromptSeed } from '../../src/lib/ai/prompt-seed-type'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { assembleBoundPrompt } from '../../src/lib/ai/prompt-variable-bindings'
import { promptParameterValue } from '../../src/lib/ai/prompt-parameter-labels'
import { assertPromptTranslation, parsePromptResource } from '../../src/i18n/prompt-contract.mjs'
import { builtinPromptContentHash } from '../../src/lib/ai/builtin-prompt-content'
import { decodePromptTemplateExchange, encodePromptTemplateExchange, PromptTemplateExchangeError } from '../../src/lib/ai/prompt-template-exchange'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { changeLanguage, setLang, translate } from '../../src/i18n'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'

const words = {
  'zh-CN': ['慢', '中', '快'], en: ['Slow', 'Moderate', 'Fast'], fr: ['Lent', 'Modéré', 'Rapide'],
  de: ['Langsam', 'Moderat', 'Schnell'], it: ['Lento', 'Moderato', 'Rapido'], es: ['Lento', 'Moderado', 'Rápido'],
}
function parameter(locale?: LangCode): PromptParameter {
  return { key: 'pace', type: 'select', label: 'Pace', options: ['慢', '中', '快'], default: '中', optional: true,
    ...(locale === undefined ? {} : { optionLabels: Object.fromEntries(['慢', '中', '快'].map((value, index) => [value, words[locale][index]])) }) }
}
function template(locale?: LangCode): PromptTemplate {
  return { scope: 'user', moduleKey: 'outline.volume', promptType: 'generate', name: 'AUTHOR_TEMPLATE', description: 'AUTHOR_DESCRIPTION',
    systemPrompt: 'SYSTEM {{pace}}', userPromptTemplate: '{{#if usesPace}}ON:{{pace}}{{/if}}{{#if notUsesPace}}OFF{{/if}}',
    parameters: [parameter(locale)], variables: ['pace'], isActive: false, createdAt: 1, updatedAt: 1 }
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
})
afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it.each(SUPPORTED_LOCALES)('projects all %s parameter choices into the actual bound request while retaining canonical saved values', async locale => {
  const source = template(locale); const before = structuredClone(source)
  for (let index = 0; index < 3; index++) {
    const value = source.parameters![0].options![index]
    const overrides = { pace: value }; const original = structuredClone(overrides)
    const result = await assembleBoundPrompt({ template: source, locale, parameterValues: overrides })
    expect(result.messages.map(message => message.content)).toEqual([`SYSTEM ${words[locale][index]}`, `ON:${words[locale][index]}`])
    if (locale !== 'zh-CN') expect(JSON.stringify(result.messages)).not.toMatch(/\p{Script=Han}/u)
    expect(overrides).toEqual(original)
  }
  const defaults = renderPrompt(source, {}, { locale }).messages
  expect(defaults[0].content).toBe(`SYSTEM ${words[locale][1]}`)
  expect(source).toEqual(before)
})

it('retains legacy values, author overrides and optional branch behavior exactly', () => {
  const original = template()
  expect(renderPrompt(original, {}).messages.map(message => message.content)).toEqual(['SYSTEM 中', 'ON:中'])
  const labeled = template('en')
  for (const value of [undefined, null, '']) {
    expect(renderPrompt(labeled, {}, { locale: 'en', parameterValues: { pace: value } }).messages.map(message => message.content)).toEqual(['SYSTEM ', 'OFF'])
  }
  expect(promptParameterValue(labeled.parameters![0], '作者自由值 {literal}', 'en')).toBe('作者自由值 {literal}')
  expect(promptParameterValue({ key: 'count', type: 'number', label: 'Count', default: 0 }, 0, 'en')).toBe(0)
  expect(promptParameterValue({ key: 'flag', type: 'boolean', label: 'Flag', default: false }, false, 'en')).toBe(false)
  expect(renderPrompt(labeled, {}, { locale: 'en', parameterValues: { pace: '作者自由值 {literal}' } }).messages[0].content).toBe('SYSTEM 作者自由值 {literal}')
})

it('keeps option text in the actual snapshot when display language changes', async () => {
  const snapshot = structuredClone(template('en'))
  await changeLanguage('fr')
  expect(renderPrompt(snapshot, {}, { locale: 'en' }).messages[0].content).toBe('SYSTEM Moderate')
  expect(snapshot.parameters![0].optionLabels).toEqual(parameter('en').optionLabels)
  expect(snapshot.parameters![0].default).toBe('中')
})

it.each(SUPPORTED_LOCALES)('round-trips %s maps through store save, clone and strict exchange without rewriting the source', async locale => {
  await changeLanguage(locale)
  const source = template(locale); source.id = await usePromptStore.getState().saveTemplate(source)
  const saved = await db.promptTemplates.get(source.id); const before = structuredClone(saved!)
  const clonedId = await usePromptStore.getState().cloneTemplate(source.id, 'AUTHOR_COPY')
  const clone = (await db.promptTemplates.get(clonedId))!
  expect(clone.parameters).toEqual(source.parameters)
  const exported = encodePromptTemplateExchange([clone]); const decoded = decodePromptTemplateExchange(exported)
  expect(decoded[0].parameters).toEqual(source.parameters)
  expect(await usePromptStore.getState().importTemplates(exported)).toBe(1)
  const imported = (await db.promptTemplates.toArray()).find(row => row.id !== source.id && row.id !== clonedId)!
  expect(imported).toMatchObject({ scope: 'user', isActive: false, parameters: source.parameters })
  expect(renderPrompt(imported, {}, { locale }).messages[0].content).toBe(`SYSTEM ${words[locale][1]}`)
  decoded[0].parameters![0].optionLabels!['中'] = 'MUTATED_DRAFT'
  expect(await db.promptTemplates.get(source.id)).toEqual(before)
  expect(clone.parameters![0].optionLabels!['中']).toBe(words[locale][1])
})

const malformed = [null, [], { 中: 'Moderate' }, { 慢: 'Slow', 中: '', 快: 'Fast' }, { 慢: 'Slow', 中: 'Moderate', 快: 'Fast', extra: 'Unexpected' }, { 慢: 'Slow', 中: 42, 快: 'Fast' }]
it.each(malformed.map((map, index) => ({ map, index })))('rejects malformed map $index in render and strict import before writing', async ({ map }) => {
  const bad = template('en'); Object.assign(bad.parameters![0], { optionLabels: map })
  expect(() => renderPrompt(bad, {}, { locale: 'en' })).toThrow(LocalizedMessageError)
  let failure: unknown
  try { renderPrompt(bad, {}, { locale: 'de' }) } catch (error) { failure = error }
  expect(failure).toMatchObject({ key: 'promptLibrary.parameterLabelsInvalid', params: { key: 'pace' } })
  expect((failure as Error).message).toBe(translate('de', 'promptLibrary.parameterLabelsInvalid', { key: 'pace' }))
  const json = JSON.stringify([bad])
  await expect(usePromptStore.getState().importTemplates(json)).rejects.toBeInstanceOf(PromptTemplateExchangeError)
  expect(await db.promptTemplates.count()).toBe(0)
})

it('uses explicit own keys safely, including strings that look like prototype properties', () => {
  const p: PromptParameter = { key: 'choice', label: 'Choice', type: 'select', options: ['__proto__', 'toString'], default: '__proto__', optionLabels: JSON.parse('{"__proto__":"Prototype choice","toString":"String choice"}') }
  expect(promptParameterValue(p, '__proto__', 'en')).toBe('Prototype choice')
  expect(promptParameterValue(p, 'toString', 'en')).toBe('String choice')
  expect(Object.getPrototypeOf(p.optionLabels)).toBe(Object.prototype)
  expect({}).not.toHaveProperty('polluted')
})

it('allows canonical Chinese only at validated option/default paths while preserving every execution control', async () => {
  const base = { ...template(), scope: 'system' as const, assetId: 'I18N-PARAMETER-FIXTURE' }
  const { createdAt: _createdAt, updatedAt: _updatedAt, ...source } = base
  const seed: PromptSeed = source
  const hash = await builtinPromptContentHash(seed)
  const catalog = { version: 1, entries: { [seed.assetId!]: { sourceHash: hash, moduleKey: seed.moduleKey } } }
  const translated = { ...structuredClone(seed), parameters: [parameter('en')] }
  const entry = { sourceHash: hash, template: translated }
  const resource = { version: 1, locale: 'en', entries: { [seed.assetId!]: entry } }
  expect(parsePromptResource(resource, catalog, 'en')).toBe(resource)
  expect(() => assertPromptTranslation(seed, entry, hash)).not.toThrow()
  for (const mutate of [
    (row: typeof translated) => { row.systemPrompt = '系统正文不能借协议豁免' },
    (row: typeof translated) => { row.parameters[0].label = '显示名称也不能豁免' },
    (row: typeof translated) => { row.parameters[0].optionLabels!['中'] = '中文显示名' },
    (row: typeof translated) => { row.parameters[0].optionLabels!['中'] = '{{unregisteredVariable}}' },
    (row: typeof translated) => { delete row.parameters[0].optionLabels },
  ]) {
    const invalid = structuredClone(resource); mutate(invalid.entries[seed.assetId!].template)
    expect(() => parsePromptResource(invalid, catalog, 'en')).toThrow()
  }
  for (const mutate of [
    (row: typeof translated) => { row.parameters[0].default = '快' },
    (row: typeof translated) => { row.parameters[0].options!.reverse() },
    (row: typeof translated) => { row.parameters[0].optional = false },
  ]) {
    const invalid = structuredClone(entry); mutate(invalid.template)
    expect(() => assertPromptTranslation(seed, invalid, hash)).toThrow('I18N_PROMPT_CONTROL_CHANGED')
  }
})

it.each(SUPPORTED_LOCALES)('freezes %s maps in durable template hashes and rejects changed or incomplete mappings', async locale => {
  const selected = { ...template(locale), moduleKey: 'worldview.dimension' as const }
  const frozen = await freezePromptExecutionOptionsV1({ request: createPromptExecutionRequestV1({ moduleKey: 'worldview.dimension', parameterValues: { pace: '快' } }), template: selected })
  expect(frozen.template.parameters![0].optionLabels).toEqual(parameter(locale).optionLabels)
  selected.parameters![0].optionLabels!['快'] = 'LATE_TEMPLATE_CHANGE'
  await changeLanguage(locale === 'fr' ? 'en' : 'fr')
  const restored = JSON.parse(JSON.stringify(frozen))
  await expect(verifyPromptExecutionOptionsV1(restored)).resolves.toBeUndefined()
  const result = await renderFrozenPromptExecutionV1({ options: restored, context: {}, hardSystem: 'HARD_RULES', authorInstruction: 'AUTHOR_REQUEST' })
  expect(result.messages[0].content).toBe(`SYSTEM ${words[locale][2]}\n\nHARD_RULES`)
  expect(restored.parameterValues).toEqual({ pace: '快' })
  const tampered = structuredClone(restored); tampered.template.parameters[0].optionLabels['快'] = 'TAMPERED'
  await expect(verifyPromptExecutionOptionsV1(tampered)).rejects.toThrow()
  const incomplete = structuredClone(restored); delete incomplete.template.parameters[0].optionLabels['快']
  await expect(renderFrozenPromptExecutionV1({ options: incomplete, context: {}, hardSystem: 'HARD_RULES', authorInstruction: 'AUTHOR_REQUEST' })).rejects.toThrow()
})

it('keeps complete option-label text through snapshot and exchange without adding a new length cap', async () => {
  const label = 'COMPLETE_SEMANTIC_LABEL '.repeat(800) + 'FINAL_LABEL_TAIL'
  const selected = { ...template('en'), moduleKey: 'worldview.dimension' as const }
  selected.parameters![0].optionLabels!['中'] = label
  const imported = decodePromptTemplateExchange(encodePromptTemplateExchange([selected]))[0]
  expect(imported.parameters![0].optionLabels!['中']).toBe(label)
  const frozen = await freezePromptExecutionOptionsV1({ request: createPromptExecutionRequestV1({ moduleKey: 'worldview.dimension' }), template: selected })
  expect(frozen.template.parameters![0].optionLabels!['中']).toBe(label)
  const result = await renderFrozenPromptExecutionV1({ options: JSON.parse(JSON.stringify(frozen)), context: {}, hardSystem: 'HARD_RULES', authorInstruction: 'AUTHOR_REQUEST' })
  expect(result.messages[0].content).toContain(label)
})
