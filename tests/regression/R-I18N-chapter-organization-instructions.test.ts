import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/chapter-organization-legacy-v4.json'
import { changeLanguage } from '../../src/i18n'
import { buildChapterOrganizationPrompt, runChapterOrganization } from '../../src/lib/agent/chapter-organization'
import { captureChapterOrganizationInstructionsV1, chapterOrganizationPromptBindingV1, restoreChapterOrganizationInstructionsV1, ChapterOrganizationInstructionErrorV1 } from '../../src/i18n/chapter-organization-instructions'
import { buildChapterOrganizationRunContractV1 } from '../../src/lib/agent/run/chapter-organization-durable'
import { stateContextPresentationV1 } from '../../src/i18n/state-context'
import { useStateCardStore } from '../../src/stores/state-card'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { classifyAgentRunFailureV1 } from '../../src/lib/agent/run/failure-policy'
import type { StateCard } from '../../src/lib/types'

type Input = Parameters<typeof buildChapterOrganizationPrompt>[0]
const oldUrl = location.href, initial = useStateCardStore.getState()
beforeAll(() => { history.replaceState(null, '', '/?i18nPreview=1'); vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') })) })
afterEach(async () => { useStateCardStore.setState(initial, true); await changeLanguage('zh-CN') })
afterAll(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); history.replaceState(null, '', oldUrl) })
function ascii(value: unknown): unknown { return typeof value === 'string' ? value.replace(/\p{Script=Han}/gu, char => 'U' + char.codePointAt(0)!.toString(16)) : Array.isArray(value) ? value.map(ascii) : value && typeof value === 'object' ? Object.fromEntries(Object.entries(value).map(([key, v]) => [key, ascii(v)])) : value }
function example(system: string): Record<string, any> {
  const start = system.indexOf('{'); let depth = 0, string = false, escaped = false
  for (let n = start; n < system.length; n++) { const c = system[n]; if (string) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') string = false } else if (c === '"') string = true; else if (c === '{') depth++; else if (c === '}' && --depth === 0) return JSON.parse(system.slice(start, n + 1)) }
  throw Error('ORGANIZATION_EXAMPLE_JSON_MISSING')
}

it('retains all six independently compiled old requests and explicit Chinese instructions byte for byte', async () => {
  const instructions = await captureChapterOrganizationInstructionsV1('zh-CN')
  await changeLanguage('de')
  for (const row of gold.cases) {
    const input = structuredClone(row.input) as unknown as Input
    expect(buildChapterOrganizationPrompt(input)).toEqual(row.messages)
    expect(buildChapterOrganizationPrompt({ ...input, instructions })).toEqual(row.messages)
  }
})

it('renders the complete six-language instructions and examples with exact machine fields, IDs and unchanged author values', async () => {
  const input = ascii(gold.cases[1].input) as Input
  for (const locale of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
    const instructions = await captureChapterOrganizationInstructionsV1(locale), messages = buildChapterOrganizationPrompt({ ...input, instructions })
    expect(messages).toHaveLength(2); expect(messages.map(row => row.role)).toEqual(['system', 'user'])
    expect(messages.map(row => row.content).join('')).not.toContain('__I18N_SLOT_')
    if (locale !== 'zh-CN') expect(messages.map(row => row.content).join('')).not.toMatch(/\p{Script=Han}/u)
    const json = example(messages[0].content)
    expect(Object.keys(json)).toEqual(['stateDiffs', 'facts', 'inventoryEvents', 'storyEvents', 'relations', 'foreshadowUpdates', 'storyline'])
    expect(json.stateDiffs[0]).toMatchObject({ entityName: input.characters[0].name, category: 'character', oldValue: null, anchorId: 'p1' })
    expect(json.facts[0].predicate).toBe('location'); expect(json.inventoryEvents[0].action).toBe('gain'); expect(json.relations[0].type).toBe('ally')
    expect(json.foreshadowUpdates[0]).toMatchObject({ foreshadowId: 31, toStatus: 'echoed', anchorId: 'p1' })
    expect(json.storyline.progress[0]).toMatchObject({ arcId: 21, currentStageId: 'original-stage', status: 'active', anchorId: 'p1' })
    const mixed = gold.cases[1].input as unknown as Input, raw = buildChapterOrganizationPrompt({ ...mixed, instructions })
    expect(raw[1].content).toContain(mixed.chapterTitle); expect(raw[1].content).toContain(mixed.stateContext); expect(raw[1].content).toContain(mixed.contextSnapshot)
    expect(example(raw[0].content).stateDiffs[0].entityName).toBe(mixed.characters[0].name)
  }
})

it('freezes native bindings and rejects changed resources before reserving or dispatching a model call', async () => {
  const instructions = await captureChapterOrganizationInstructionsV1('en'), promptExecution = chapterOrganizationPromptBindingV1(instructions)
  const args = { projectId: 1, worldGroupId: null, chapterId: 1, runtimeBindingHash: 'a'.repeat(64) }
  const native = buildChapterOrganizationRunContractV1({ ...args, organizationInstructions: instructions })
  const { executionBindings, ...unchanged } = native
  expect(unchanged).toEqual(buildChapterOrganizationRunContractV1(args)); expect(executionBindings![0]).toMatchObject({ instructionLocale: 'en', promptExecution })
  await changeLanguage('fr')
  expect(await restoreChapterOrganizationInstructionsV1(executionBindings![0])).toEqual(instructions)
  const bad = { ...instructions, resourceVersion: '0'.repeat(64) }, call = vi.fn(), budget = new AgentTeamBudgetTracker('economy'), before = budget.snapshot()
  let failure: unknown
  try { await runChapterOrganization({ ...gold.cases[0].input as unknown as Input, projectId: 1, chapterId: 1, worldGroupId: null, chapterContent: '<p>Author text.</p>', instructions: bad, budget, call }) } catch (cause) { failure = cause }
  expect(failure).toBeInstanceOf(ChapterOrganizationInstructionErrorV1); expect(await classifyAgentRunFailureV1(failure)).toMatchObject({ code: 'stale_input', retryable: false })
  expect(call).not.toHaveBeenCalled(); expect(budget.snapshot()).toEqual(before)
  expect(await restoreChapterOrganizationInstructionsV1({})).toBeUndefined()
  await expect(restoreChapterOrganizationInstructionsV1({ instructionLocale: 'en' })).rejects.toBeInstanceOf(ChapterOrganizationInstructionErrorV1)
})

it('keeps recall IDs, fallback and extra-card rules unchanged while formatting only project headings and categories', async () => {
  const raw = '作者 【当前状态表】 [角色] {keep}', cards: StateCard[] = [
    { id: 1, projectId: 1, category: 'character', entityName: 'Keeper', fields: JSON.stringify([{ key: '作者字段', value: raw }]), createdAt: 1, updatedAt: 1 },
    { id: 2, projectId: 1, category: 'location', entityName: 'Harbor', fields: JSON.stringify([{ key: '原字段', value: 'Island' }]), createdAt: 1, updatedAt: 1 },
  ]
  useStateCardStore.setState({ cards }); const store = useStateCardStore.getState(), before = JSON.stringify(cards), legacy = store.buildStateContext()
  await captureChapterOrganizationInstructionsV1('en'); const presentation = stateContextPresentationV1('en')
  for (const [reference, extra] of [['Keeper', []], ['Island', []], ['Nothing matched', []], ['Keeper', [2]]] as const) {
    const old = store.buildSelectiveStateContext(reference, [...extra]), current = store.buildSelectiveStateContext(reference, [...extra], presentation)
    expect(current.matchedIds).toEqual(old.matchedIds); expect(current.allIds).toEqual(old.allIds)
    expect(current.text).toContain(reference === 'Nothing matched' ? presentation.title : presentation.selectiveTitle)
    if (current.matchedIds.includes(1)) expect(current.text).toContain('作者字段：' + raw)
  }
  expect(store.buildStateContext()).toBe(legacy); expect(JSON.stringify(cards)).toBe(before)
})
