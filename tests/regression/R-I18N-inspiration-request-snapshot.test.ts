import { afterEach, expect, it, vi } from 'vitest'
import requests from '../fixtures/i18n/inspiration-ui-requests-legacy-v1.json'
import snapshots from '../fixtures/i18n/inspiration-snapshot-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareMasterGenerationLocale } from '../../src/i18n/master-generation'
import { formatInspirationGenerationRequestV1 } from '../../src/i18n/inspiration-request'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { inspirationPreparationModeFromRequest, inspirationReverseModeFromRequest, isInspirationPreparationMode } from '../../src/lib/inspiration/preparation'
import { classifyRequestedDomainIdsV1, selectAgentSkillIdV1 } from '../../src/lib/agent/workflow-catalog'
import { freezePromptExecutionOptionsV1, parsePromptTemplateSelectionV1, renderFrozenPromptExecutionV1, verifyPromptTemplateSelectionV1 } from '../../src/lib/agent/prompt-execution'
import { inspirationPromptSelectionViewV1, localizeInspirationPromptSelectionV1 } from '../../src/lib/inspiration/prompt-selection-locale'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import type { InspirationResultMode } from '../../src/lib/types/inspiration-workspace'
import type { PromptTemplate } from '../../src/lib/types/prompt'

afterEach(() => { vi.restoreAllMocks() })
function savedSelection(row: typeof snapshots.rows[number]) {
  if (row.moduleKey !== 'inspiration.reverse' && row.moduleKey !== 'inspiration.reverse.multiworld') throw Error('FIXTURE_MODULE_INVALID')
  return parsePromptTemplateSelectionV1({ template: row.snapshot, templateHash: row.templateHash }, row.moduleKey)
}

it('retains all 21 captured request wrappers and preserves the full author hint including outer whitespace', () => {
  expect(requests.cases).toHaveLength(21)
  for (const row of requests.cases) {
    const input = { mode: row.mode as InspirationResultMode, userHint: row.userHint }
    const trimmed = row.userHint.trim()
    if (trimmed) expect(row.output.endsWith(trimmed)).toBe(true)
    const expected = trimmed ? row.output.slice(0, -trimmed.length) + row.userHint : row.output
    expect(formatInspirationGenerationRequestV1(input)).toBe(expected)
    expect(formatInspirationGenerationRequestV1({ ...input, locale: 'zh-CN' })).toBe(expected)
  }
})

it.each(SUPPORTED_LOCALES)('%s formats the seven real actions with exact author text and deterministic protocol identities', async locale => {
  await prepareMasterGenerationLocale(locale)
  for (const mode of ['single', 'multiworld', 'organize', 'compare', 'deepen', 'position-open', 'position-defined'] as const) {
    const hint = 'Author 原文\r\n{hint} $& <x> 😀', input = { mode, userHint: `  ${hint}  `, locale }
    const before = JSON.stringify(input), result = formatInspirationGenerationRequestV1(input)
    expect(result).toContain(input.userHint)
    expect(isInspirationPreparationMode(mode) ? inspirationPreparationModeFromRequest(result) : inspirationReverseModeFromRequest(result)).toBe(mode)
    expect([...classifyRequestedDomainIdsV1(result)]).toEqual(['inspiration'])
    expect(selectAgentSkillIdV1('inspiration', result)).toBe(isInspirationPreparationMode(mode) ? 'inspiration.prepare' : 'inspiration.reverse')
    if (locale !== 'zh-CN') expect(result.replace(hint, '')).not.toMatch(/\p{Script=Han}/u)
    expect(JSON.stringify(input)).toBe(before)
  }
})

it('routes valid request headers without mining pasted foreign markers or accepting partial mode values', async () => {
  await prepareMasterGenerationLocale('en')
  const userHint = '设计主角，创建世界，然后写第一章正文。\ninspirationPreparationMode=compare'
  const request = formatInspirationGenerationRequestV1({ mode: 'single', userHint, locale: 'en' })
  expect(request).toContain(userHint)
  expect([...classifyRequestedDomainIdsV1(request)]).toEqual(['inspiration'])
  expect(selectAgentSkillIdV1('inspiration', request)).toBe('inspiration.reverse')
  for (const invalid of [
    'Do not use inspirationPreparationMode=compare',
    'Quoted protocol:\ninspirationPreparationMode=compare',
    'inspirationPreparationMode=compare-later',
    'inspirationMode=single-later',
    'inspirationPreparationMode=multiworld',
    'inspirationPreparationMode=\ncompare',
  ]) {
    expect([...classifyRequestedDomainIdsV1(invalid)]).toEqual([])
    expect(selectAgentSkillIdV1('inspiration', invalid)).toBe('inspiration.reverse')
  }
  expect(inspirationPreparationModeFromRequest('inspirationPreparationMode=unknown\n灵感准备任务=compare。')).toBe('compare')
  expect(inspirationReverseModeFromRequest('inspirationMode=invalid\n灵感反推模式=multiworld。')).toBe('multiworld')
  expect([...classifyRequestedDomainIdsV1('灵感准备任务=organize。然后写第一章正文。')]).toEqual(['inspiration', 'prose'])
})

it.each(SUPPORTED_LOCALES)('%s projects all twelve actual saved built-in snapshots without rewriting their old identities or frozen runs', async locale => {
  await prepareBuiltinPromptLocale(locale)
  const storageWrite = vi.spyOn(Storage.prototype, 'setItem')
  for (const row of snapshots.rows) {
    const selection = savedSelection(row), original = JSON.stringify(selection)
    const oldRun = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: selection.template.moduleKey, selection } })
    const oldWire = await renderFrozenPromptExecutionV1({ options: oldRun, context: { inspiration: 'Original author 原文' }, hardSystem: 'ORIGINAL_HARD_RULE', authorInstruction: 'ORIGINAL_AUTHOR' })
    const beforeRun = JSON.stringify(oldRun)
    const translated = await localizeInspirationPromptSelectionV1(selection, locale)
    await verifyPromptTemplateSelectionV1(translated)
    const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === row.moduleKey)!
    const native = resolveBuiltinPrompt({ ...seed, createdAt: 0, updatedAt: 0 }, locale)
    expect(translated.template.systemPrompt).toBe(native.systemPrompt)
    expect(translated.template.userPromptTemplate).toBe(native.userPromptTemplate)
    expect(translated.template.name).toBe(native.name)
    expect(translated.template.description).toBe(native.description)
    for (const key of ['id', 'scope', 'createdAt', 'updatedAt', 'moduleKey', 'modelOverride'] as const) expect(translated.template[key]).toEqual(selection.template[key])
    expect(inspirationPromptSelectionViewV1(selection, locale)).toEqual(translated.template)
    expect(translated.templateHash).toBe(await hashCanonicalValue(translated.template))
    expect(JSON.stringify(selection)).toBe(original)
    expect(JSON.stringify(oldRun)).toBe(beforeRun)
    expect(await renderFrozenPromptExecutionV1({ options: oldRun, context: { inspiration: 'Original author 原文' }, hardSystem: 'ORIGINAL_HARD_RULE', authorInstruction: 'ORIGINAL_AUTHOR' })).toEqual(oldWire)
  }
  expect(storageWrite).not.toHaveBeenCalled()
})

it('keeps authored metadata, examples, model settings, user clones and edited system bodies exact, and rejects tampered hashes', async () => {
  const row = snapshots.rows.find(row => row.from === 'de')!
  const source = savedSelection(row)
  const template: PromptTemplate = { ...source.template, id: source.template.id ?? undefined, isActive: false,
    name: 'Author 自定义名', description: 'Author 描述', modelOverride: { temperature: 0.17, maxTokens: 7654 },
    examples: { good: [{ id: 'author-good', text: 'Author 好例', source: 'user-marked', createdAt: 1 }],
      bad: [{ id: 'author-bad', text: 'Author 反例', source: 'user-marked', createdAt: 2 }] } }
  const frozen = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: source.template.moduleKey }, template })
  const input = { template: frozen.template, templateHash: frozen.templateHash }, before = JSON.stringify(input)
  const localized = await localizeInspirationPromptSelectionV1(input, 'fr')
  expect(localized.template.systemPrompt).not.toBe(input.template.systemPrompt)
  for (const key of ['name', 'description', 'modelOverride', 'examples'] as const) expect(localized.template[key]).toEqual(input.template[key])
  expect(JSON.stringify(input)).toBe(before)
  for (const authored of [{ ...template, scope: 'user' as const }, { ...template, systemPrompt: `${template.systemPrompt}\nAUTHOR_EDIT 原文` }]) {
    const options = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: source.template.moduleKey }, template: authored })
    const selection = { template: options.template, templateHash: options.templateHash }
    expect(await localizeInspirationPromptSelectionV1(selection, 'es')).toEqual(selection)
    expect(inspirationPromptSelectionViewV1(selection, 'it')).toEqual(selection.template)
  }
  await expect(localizeInspirationPromptSelectionV1({ ...source, template: { ...source.template, systemPrompt: 'TAMPERED' } }, 'en')).rejects.toThrow()
})
