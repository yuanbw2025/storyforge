import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createAgentSkillExecutionBindingV1, assertAgentSkillExecutionBindingV1 } from '../../src/lib/agent/execution-binding'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import gold from '../fixtures/i18n/world-field-instructions-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { prepareWorldFieldGenerationLocale, worldFieldGenerationTranslator, worldFieldLabelV1 } from '../../src/i18n/world-field-generation'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { WORLDVIEW_AGENT_FIELDS, WORLDVIEW_AGENT_FIELD_CAPABILITIES, formatWorldviewFieldGenerationRequestV1, formatWorldviewFieldGenerationRequestV2,
  resolveWorldviewAgentFieldV1, resolveWorldviewFieldModeV1, worldviewFieldHardSystemV2,
  type WorldviewFieldCopilotSnapshot, type WorldviewAgentField, type WorldviewFieldOperationV1 } from '../../src/lib/agent/worldview-field-copilot'
import { freezeWorldviewFieldPromptV2, parseWorldviewFieldTaskV2, type WorldviewFieldRootV2 } from '../../src/lib/agent/worldview-field-v2-contract'
import { worldviewExpansionOutputContractV1 } from '../../src/lib/agent/worldview-expansion-runtime'
import { assertWorldFieldTemplateCurrentV1, worldFieldRenderingTemplateV1 } from '../../src/lib/agent/world-field-template'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { usePromptStore } from '../../src/stores/prompt'
import type { PromptTemplate } from '../../src/lib/types/prompt'
import type { PromptExecutionRequestV1 } from '../../src/lib/agent/prompt-execution'

prepareLanguageSwitches(['de', 'fr'])

const previous = usePromptStore.getState()
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_WORLD_FIELD_INSTRUCTION_TEST') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); usePromptStore.setState(previous, true); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs() })
const request = { version: 1, moduleKey: 'worldview.dimension' } as const
function hardInput(row: typeof gold.hard[number]) {
  return { targetField: row.input.field as WorldviewAgentField, mode: row.input.mode as WorldviewFieldOperationV1,
    projectName: row.input.projectName, snapshot: { foundationState: row.input.foundationState } as WorldviewFieldCopilotSnapshot }
}
function shape(value: unknown): unknown {
  if (typeof value === 'string') return '#text'
  if (Array.isArray(value)) return value.map(shape)
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, shape(item)]))
  return value
}
function lastJSON(text: string) { const lines = text.split('\n'); return JSON.parse(lines[lines.length - 1]) as unknown }

it('routes all six sets of displayed field labels, while retaining explicit IDs and legacy Chinese aliases', () => {
  const requestFrames = {
    'zh-CN': (label: string) => `请生成${label}。`,
    en: (label: string) => `Create the ${label.toLowerCase()}.`,
    fr: (label: string) => `Créer le champ « ${label.normalize('NFD')} ».`,
    de: (label: string) => `Bitte ${label} erstellen.`,
    it: (label: string) => `Crea il campo « ${label} ».`,
    es: (label: string) => `Crea el campo « ${label} ».`,
  }
  for (const field of WORLDVIEW_AGENT_FIELDS) {
    for (const locale of SUPPORTED_LOCALES) {
      const request = requestFrames[locale](worldFieldLabelV1(locale, field))
      expect(resolveWorldviewAgentFieldV1(request), request).toBe(field)
    }
  }
  const legacy = {
    divineDesign: '宗教', powerHierarchy: '修炼体系', worldStructure: '空间层级', worldDimensions: '疆域范围',
    continentLayout: '地形格局', mountainsRivers: '山脉', climateByRegion: '自然灾害', naturalResources: '物产分类明细',
    naturalResourceOverview: '物产分布', races: '民族', factionLayout: '阵营格局', regionDimensions: '核心城市',
    politicsOverview: '政体', economyOverview: '税赋', cultureOverview: '文化习俗', internalConflicts: '阶级冲突',
    itemDesign: '器物体系', worldOrigin: '创世起源',
  } satisfies Record<WorldviewAgentField, string>
  for (const [field, alias] of Object.entries(legacy)) expect(resolveWorldviewAgentFieldV1(`请补充${alias}。`)).toBe(field)
  expect(resolveWorldviewAgentFieldV1('目标字段=climateByRegion 宗教')).toBe('climateByRegion')
  expect(resolveWorldviewAgentFieldV1('targetField=climateByRegion. Create the Power system.')).toBe('climateByRegion')
  expect(resolveWorldviewAgentFieldV1('Create the World structure and the Power system.')).toBe('worldOrigin')
  expect(resolveWorldviewAgentFieldV1('Develop this otherpower system.')).toBe('worldOrigin')
})

it('retains all independently captured Chinese hard instructions, both request APIs, old carriers and anchored expansion contracts byte-for-byte', async () => {
  expect(gold.hard).toHaveLength(216); expect(gold.requests).toHaveLength(162)
  for (const row of gold.hard) expect(worldviewFieldHardSystemV2(hardInput(row))).toBe(row.output)
  for (const row of gold.requests) {
    const input = row.input as Parameters<typeof formatWorldviewFieldGenerationRequestV1>[0]
    expect(formatWorldviewFieldGenerationRequestV1(input)).toBe(row.v1)
    expect(formatWorldviewFieldGenerationRequestV2(input)).toBe(row.v2)
  }
  for (const row of gold.prompts) expect(await freezeWorldviewFieldPromptV2(row.template as PromptTemplate, row.request as PromptExecutionRequestV1)).toEqual(row.output)
  for (const row of gold.expansion) {
    const actual = await worldviewExpansionOutputContractV1(row.root as WorldviewFieldRootV2, row.snapshot as WorldviewFieldCopilotSnapshot)
    const actualChars = [...actual], index = [...row.output].findIndex((value, i) => value !== actualChars[i])
    expect(actual, JSON.stringify({ field: row.field, index, actual: actual.slice(index - 40, index + 140), expected: row.output.slice(index - 40, index + 140), lengths: [actual.length, row.output.length] })).toBe(row.output)
  }
})

it.each(SUPPORTED_LOCALES)('%s translates every field/mode/foundation combination and all fixed requests without changing JSON or raw author requirements', async locale => {
  await prepareWorldFieldGenerationLocale(locale)
  for (const row of gold.hard) {
    const input = hardInput(row), text = worldviewFieldHardSystemV2(input, undefined, locale)
    expect(text).toContain(input.projectName)
    const owned = text.split(input.projectName).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    expect(shape(lastJSON(text))).toEqual(shape(lastJSON(row.output)))
    expect(lastJSON(text)).toMatchObject({ field: row.input.field })
    for (const dependency of WORLDVIEW_AGENT_FIELD_CAPABILITIES.get(input.targetField)!.directDependencies) expect(text).toContain(dependency)
  }
  for (const row of gold.requests) {
    const input = { ...row.input, locale } as Parameters<typeof formatWorldviewFieldGenerationRequestV1>[0]
    const text = formatWorldviewFieldGenerationRequestV2(input)
    expect(formatWorldviewFieldGenerationRequestV1(input)).toBe(text)
    expect(resolveWorldviewAgentFieldV1(text)).toBe(input.field)
    expect(resolveWorldviewFieldModeV1(text)).toBe(input.mode)
    if (input.hint?.trim()) expect(text).toContain(input.hint.trim())
    if (locale !== 'zh-CN') expect(text.split(input.hint?.trim() || 'UNUSED_ORIGINAL').join('')).not.toMatch(/\p{Script=Han}/u)
  }
  for (const row of gold.expansion) {
    const root = structuredClone(row.root) as WorldviewFieldRootV2
    Object.assign(root.task, { worldviewFieldPromptV2: { instructionLanguage: { version: 1, locale, resourceVersion: 'a'.repeat(64) } } })
    const result = await worldviewExpansionOutputContractV1(root, row.snapshot as WorldviewFieldCopilotSnapshot)
    if (locale !== 'zh-CN') expect(result).not.toMatch(/\p{Script=Han}/u)
    const oldLines = row.output.split('\n'), newLines = result.split('\n')
    const oldAnchors = oldLines.find(line => line.startsWith('{"version"'))!
    expect(newLines.find(line => line.startsWith('{"version"'))).toBe(oldAnchors)
    const before = lastJSON(row.output) as { edits: { text: string }[] }, after = lastJSON(result) as typeof before
    expect({ ...after, edits: after.edits.map(edit => ({ ...edit, text: '#text' })) })
      .toEqual({ ...before, edits: before.edits.map(edit => ({ ...edit, text: '#text' })) })
  }
})

it.each(SUPPORTED_LOCALES)('%s binds actual resources to the immutable V2 carrier and preserves snapshot/author ownership across display changes', async locale => {
  await Promise.all([prepareWorldFieldGenerationLocale(locale), prepareBuiltinPromptLocale(locale)])
  const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === 'SF-CORE-worldview.dimension')!
  const raw: PromptTemplate = { ...structuredClone(seed), id: 71, createdAt: 1, updatedAt: 2 }
  const native = resolveBuiltinPrompt(raw, locale), before = structuredClone(native)
  usePromptStore.setState({ templates: [raw], loaded: true })
  const prompt = await freezeWorldviewFieldPromptV2(native, request, locale)
  const task = { id: 'field', agentId: 'world-origin', skillId: 'world-origin.worldview-field.v2',
    instruction: formatWorldviewFieldGenerationRequestV2({ field: 'worldOrigin', mode: 'rewrite', locale }),
    dependsOn: [], targetField: 'worldOrigin', authorLengthIntent: null, worldviewFieldPromptV2: prompt }
  expect(await parseWorldviewFieldTaskV2(task)).toEqual(task)
  expect(prompt.instructionLanguage).toMatchObject({ version: 1, locale, resourceVersion: expect.stringMatching(/^[a-f0-9]{64}$/) })
  const frozen = JSON.stringify(prompt)
  setLang(locale === 'fr' ? 'de' : 'fr')
  await assertWorldFieldTemplateCurrentV1(prompt)
  expect(JSON.stringify(prompt)).toBe(frozen)
  const legacy = await freezeWorldviewFieldPromptV2(native, request), oldBytes = JSON.stringify(legacy)
  await assertWorldFieldTemplateCurrentV1(legacy)
  expect(JSON.stringify(legacy)).toBe(oldBytes)
  expect(Object.prototype.hasOwnProperty.call(legacy, 'instructionLanguage')).toBe(false)
  const rendered = await worldFieldRenderingTemplateV1(prompt), t = worldFieldGenerationTranslator(locale)
  expect(rendered.systemPrompt).toContain(t('detail_replacement'))
  expect(rendered.systemPrompt).not.toContain(t('detail_band'))
  expect(native).toEqual(before)
  const editedPrompt = structuredClone(prompt); editedPrompt.template.systemPrompt += '\nAuthor edit 原文'
  expect((await worldFieldRenderingTemplateV1(editedPrompt)).systemPrompt).toBe(editedPrompt.template.systemPrompt)
  const userPrompt = structuredClone(prompt); userPrompt.template.scope = 'user'
  expect(await worldFieldRenderingTemplateV1(userPrompt)).toBe(userPrompt.template)
  usePromptStore.setState({ templates: [{ ...raw, systemPrompt: raw.systemPrompt + '\nAuthor new edit 原文' }] })
  await expect(assertWorldFieldTemplateCurrentV1(prompt)).rejects.toThrow()
  const historical = structuredClone(task); historical.worldviewFieldPromptV2.instructionLanguage!.resourceVersion = 'f'.repeat(64)
  // Reading old metadata must not require today's dictionaries to have the same version.
  expect(await parseWorldviewFieldTaskV2(historical)).toEqual(historical)
  for (const identity of [null, {}, { version: 1, locale: 'en-US', resourceVersion: 'a'.repeat(64) },
    { version: 1, locale, resourceVersion: 'bad' }, { ...prompt.instructionLanguage!, extra: true }]) {
    const invalid = structuredClone(task); Object.assign(invalid.worldviewFieldPromptV2, { instructionLanguage: identity })
    await expect(parseWorldviewFieldTaskV2(invalid)).rejects.toThrow()
  }
})

it('keeps the prior V1 binding readable and refuses to execute the new instructions under its v3 identity', () => {
  const current = getAgentSkillV1('world-origin.worldview-field')
  expect(current.promptVersion).toBe('worldview-field-copilot-v4')
  const previous = { ...current, promptVersion: 'worldview-field-copilot-v3' }
  const binding = createAgentSkillExecutionBindingV1(previous), saved = JSON.stringify(binding)
  expect(() => assertAgentSkillExecutionBindingV1(binding, previous)).not.toThrow()
  expect(() => assertAgentSkillExecutionBindingV1(binding, current)).toThrow()
  expect(JSON.stringify(binding)).toBe(saved)
  expect(() => assertAgentSkillExecutionBindingV1(createAgentSkillExecutionBindingV1(current), current)).not.toThrow()
})
