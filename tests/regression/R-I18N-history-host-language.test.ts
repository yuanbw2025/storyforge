import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import { mainMessages, mainPromptEvidence } from '../fixtures/i18n/main-context'
import legacyReplan from '../fixtures/i18n/history-replan-source-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { historyGenerationTranslator } from '../../src/i18n/history-generation'
import { usePromptStore } from '../../src/stores/prompt'
import { createMasterAgentPlan, createMasterAgentReplanV1, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { parsePromptExecutionOptionsV1, verifyPromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { prepareHistoryTextCopilotV1, parseHistoryTextRequestV1 } from '../../src/lib/agent/history-text-copilot'
import { prepareHistoryEventsCopilotV1 } from '../../src/lib/agent/history-events-copilot'
import { prepareHistoryKeywordSuggestionsCopilotV1 } from '../../src/lib/agent/history-keyword-suggestions-copilot'
import { prepareHistoryKeywordContentCopilotV1 } from '../../src/lib/agent/history-keyword-content-copilot'
import { prepareHistoryKeywordRefineCopilotV1 } from '../../src/lib/agent/history-keyword-refine-copilot'
import { parseHistoryEventCreationRequestV1 } from '../../src/lib/history/event-creation-contract'
import { parseHistoryKeywordSuggestionRequestV1 } from '../../src/lib/history/keyword-suggestions'
import { parseHistoryKeywordContentRequestV1 } from '../../src/lib/history/keyword-content'
import { parseHistoryKeywordRefineRequestV1 } from '../../src/lib/history/keyword-refine'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { buildMasterAgentRunContractV1, assertMasterAgentRunContractExecutionBindingsV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { parseAgentRunContractV1 } from '../../src/lib/agent/run/contract'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'

prepareLanguageSwitches()

type Row = typeof gold.rows[number]
const rows = [...new Map(gold.rows.filter(row => row.selected).map(row => [row.moduleKey, row])).values()]
const scope = gold.rows[0].input.scope
function pinnedFor(row: Row): PinnedMasterAgentTaskV1 {
  if (!('promptExecution' in row.input)) throw Error('SELECTED_FIXTURE_REQUIRED')
  const moduleKey = parsePromptExecutionOptionsV1(row.input.promptExecution).moduleKey
  const common = { agentId: 'world-origin' as const, instruction: row.input.authorRequest, promptExecution: { version: 1 as const, moduleKey } }
  switch (row.kind) {
    case 'text': return { ...common, skillId: 'world-origin.history-text', historyTextRequest: parseHistoryTextRequestV1(row.request) }
    case 'events': return { ...common, skillId: row.moduleKey === 'history.event-refine' ? 'world-origin.history-event-refine' : 'world-origin.history-events', historyEventRequest: parseHistoryEventCreationRequestV1(row.request) }
    case 'suggestions': return { ...common, skillId: 'world-origin.history-keyword-suggestions', historyKeywordSuggestionRequest: parseHistoryKeywordSuggestionRequestV1(row.request) }
    case 'content': return { ...common, skillId: 'world-origin.history-keyword-content', historyKeywordContentRequest: parseHistoryKeywordContentRequestV1(row.request) }
    case 'refine': return { ...common, skillId: 'world-origin.history-keyword-refine', historyKeywordRefineRequest: parseHistoryKeywordRefineRequestV1(row.request) }
    default: throw Error('UNKNOWN_FIXTURE_KIND')
  }
}
function planInput(row: Row, instructionLocale?: LangCode) {
  return { projectId: scope.projectId, scope: { ...scope }, worldGroupId: null, request: row.input.authorRequest,
    pinnedTask: pinnedFor(row), ...(instructionLocale === undefined ? {} : { instructionLocale }) }
}
function prepareRow(row: Row, promptExecution: ReturnType<typeof parsePromptExecutionOptionsV1>, locale?: LangCode) {
  const base = { projectId: scope.projectId, scope: { ...scope }, worldGroupId: null, authorRequest: row.input.authorRequest,
    configOverride: { ...row.input.configOverride, provider: 'openai' as const }, promptExecution, ...(locale === undefined ? {} : { locale }) }
  switch (row.kind) {
    case 'text': return prepareHistoryTextCopilotV1({ ...base, request: parseHistoryTextRequestV1(row.request) })
    case 'events': return prepareHistoryEventsCopilotV1({ ...base, request: parseHistoryEventCreationRequestV1(row.request) })
    case 'suggestions': return prepareHistoryKeywordSuggestionsCopilotV1({ ...base, request: parseHistoryKeywordSuggestionRequestV1(row.request) })
    case 'content': return prepareHistoryKeywordContentCopilotV1({ ...base, request: parseHistoryKeywordContentRequestV1(row.request) })
    case 'refine': return prepareHistoryKeywordRefineCopilotV1({ ...base, request: parseHistoryKeywordRefineRequestV1(row.request) })
    default: throw Error('UNKNOWN_FIXTURE_KIND')
  }
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL_IN_HISTORY_HOST_TEST') }))
  await db.delete(); await db.open()
  for (const [name, records] of Object.entries(gold.tables)) await db.table(name).bulkAdd(structuredClone(records))
  usePromptStore.setState({ templates: [], loaded: false })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); usePromptStore.setState({ templates: [], loaded: false }); db.close() })

it.each(SUPPORTED_LOCALES)('%s freezes all eight actual history templates and carries their language into complete requests without a leaf or Work language setting', async locale => {
  expect(rows).toHaveLength(8)
  const before = await Promise.all(Object.keys(gold.tables).map(async name => [name, await db.table(name).toArray()]))
  for (const row of rows) {
    const plan = await createMasterAgentPlan(planInput(row, locale)), options = plan.tasks[0].promptExecution!
    expect(options.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
    expect(Object.prototype.hasOwnProperty.call(plan, 'instructionLocale')).toBe(false)
    expect(options.moduleKey).toBe(row.moduleKey)
    expect(plan.summary).toBe(historyGenerationTranslator(locale)('masterPinnedSummary'))
    await verifyPromptExecutionOptionsV1(options)
    expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
    setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
    const implicit = await prepareRow(row, options), explicit = await prepareRow(row, options, locale === 'zh-CN' ? undefined : locale)
    expect(implicit.prepared.messages).toEqual(explicit.prepared.messages)
    expect(implicit.promptExecutionEvidence).toEqual(explicit.promptExecutionEvidence)
    expect(implicit.contextGatewayExecution.session.locale).toBe(locale)
    expect(implicit.snapshot).toEqual(row.snapshot)
    expect(implicit.prepared.messages.map(message => message.content).join('\n')).toContain(row.input.authorRequest)
    if (locale !== 'zh-CN') expect(implicit.promptExecutionEvidence!.renderedPromptHash).toBe(await hashCanonicalValue(implicit.prepared.messages))
  }
  expect(await Promise.all(Object.keys(gold.tables).map(async name => [name, await db.table(name).toArray()]))).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('%s captures the UI language, original task and scope before preparing resources or verifying selections', async locale => {
  setLang(locale)
  const input = planInput(rows[0]), expectedInput = structuredClone(input), pending = createMasterAgentPlan(input)
  input.pinnedTask.instruction = 'MUTATED_AUTHOR'; input.scope.worldId = 999999; input.request = 'MUTATED_REQUEST'
  if (input.pinnedTask.historyTextRequest) input.pinnedTask.historyTextRequest.field = 'eraSystem'
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
  const actual = await pending, expected = await createMasterAgentPlan({ ...expectedInput, instructionLocale: locale })
  expect(actual.tasks[0].instruction).toBe(expectedInput.pinnedTask.instruction.trim())
  expect(actual.tasks[0].historyTextRequest).toEqual(expectedInput.pinnedTask.historyTextRequest)
  expect(actual.tasks[0].promptExecution!.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  // Seed fallback timestamps belong to separate snapshots; compare complete body and language, then verify each actual hash.
  expect(actual.tasks[0].promptExecution!.template.systemPrompt).toBe(expected.tasks[0].promptExecution!.template.systemPrompt)
  expect(actual.tasks[0].promptExecution!.template.userPromptTemplate).toBe(expected.tasks[0].promptExecution!.template.userPromptTemplate)
  await verifyPromptExecutionOptionsV1(actual.tasks[0].promptExecution!)
})

it.each(SUPPORTED_LOCALES)('%s captures the active template before the initial resource await instead of using a later activation', async locale => {
  const row = rows[0]
  if (!('promptExecution' in row.input)) throw Error('SELECTED_FIXTURE_REQUIRED')
  const template = parsePromptExecutionOptionsV1(row.input.promptExecution).template
  const a = { ...template, id: 424241, scope: 'user' as const, isActive: true, name: 'Original author template A 原文', systemPrompt: 'Original author system A 原文' }
  const b = { ...a, id: 424242, isActive: false, name: 'Original author template B 原文', systemPrompt: 'Original author system B 原文' }
  usePromptStore.setState({ templates: [a, b], loaded: true })
  const pending = createMasterAgentPlan(planInput(row, locale))
  usePromptStore.setState({ templates: [{ ...a, isActive: false }, { ...b, isActive: true }] })
  const plan = await pending, options = plan.tasks[0].promptExecution!
  expect(options.template.id).toBe(a.id)
  expect(options.template.name).toBe(a.name); expect(options.template.systemPrompt).toBe(a.systemPrompt)
  expect(options.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  await verifyPromptExecutionOptionsV1(options)
})

it.each(SUPPORTED_LOCALES)('%s binds step language to the frozen plan while retaining strict Skill keys and rejecting add/remove/change conflicts', async locale => {
  const plan = await createMasterAgentPlan(planInput(rows[0], locale)), contract = parseAgentRunContractV1(buildMasterAgentRunContractV1({ scope, worldGroupId: null, plan, budgetEvidence: new AgentTeamBudgetTracker('balanced').snapshot() }))
  expect(() => assertMasterAgentRunContractExecutionBindingsV1(contract, plan)).not.toThrow()
  expect(contract.executionBindings![0].instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  const changed = structuredClone(contract)
  changed.executionBindings![0].instructionLocale = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
  expect(() => assertMasterAgentRunContractExecutionBindingsV1(changed, plan)).toThrow('I18N_MASTER_FROZEN_LOCALE_BINDING_MISMATCH')
  if (locale !== 'zh-CN') {
    const removed = structuredClone(contract); delete removed.executionBindings![0].instructionLocale
    expect(() => assertMasterAgentRunContractExecutionBindingsV1(removed, plan)).toThrow('I18N_MASTER_FROZEN_LOCALE_BINDING_MISMATCH')
  }
  const unknown = structuredClone(contract)
  Object.assign(unknown.executionBindings![0], { unknownSkillGrant: true })
  expect(() => assertMasterAgentRunContractExecutionBindingsV1(unknown, plan)).toThrow()
  expect(() => parseMasterAgentPlanV1({ ...plan, instructionLocale: locale })).toThrow()
})

it.each(SUPPORTED_LOCALES.filter(locale => locale !== 'zh-CN'))('%s rejects explicit leaf conflicts before reading another language context and keeps old untagged packets Chinese after UI switching', async locale => {
  for (const row of rows) {
    const plan = await createMasterAgentPlan(planInput(row, locale)), options = plan.tasks[0].promptExecution!
    await expect(prepareRow(row, options, 'zh-CN')).rejects.toThrow('I18N_PROMPT_FROZEN_LOCALE_MISMATCH')
    setLang(locale)
    if (!('promptExecution' in row.input)) throw Error('SELECTED_FIXTURE_REQUIRED')
    const legacy = await prepareRow(row, parsePromptExecutionOptionsV1(row.input.promptExecution))
    expect(legacy.prepared.messages).toEqual(mainMessages('history.' + row.kind, row.messages))
    expect(legacy.promptExecutionEvidence).toEqual(mainPromptEvidence('promptExecutionEvidence' in row ? row.promptExecutionEvidence : undefined))
    expect(legacy.contextGatewayExecution.session.locale).toBe('zh-CN')
  }
})

it.each(SUPPORTED_LOCALES)('%s preserves a selected author template and temporary instruction in the frozen request instead of replacing them with builtin translations', async locale => {
  const row = rows[0]
  if (!('promptExecution' in row.input)) throw Error('SELECTED_FIXTURE_REQUIRED')
  const template = { ...parsePromptExecutionOptionsV1(row.input.promptExecution).template, id: 98765, scope: 'user' as const,
    name: 'Author template 原文', systemPrompt: 'Author system 原文 {instruction} $& $$', userPromptTemplate: 'Author original template 原文 {{worldContext}} {{userHint}}' }
  const input = planInput(row, locale)
  input.pinnedTask.promptExecution = { version: 1, moduleKey: 'history.overview', selection: { template, templateHash: await hashCanonicalValue(template) }, systemOverride: 'Author temporary override 原文' }
  const plan = await createMasterAgentPlan(input), options = plan.tasks[0].promptExecution!
  expect(options.template).toEqual(template); expect(options.systemOverride).toBe('Author temporary override 原文')
  expect(options.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  const prepared = await prepareRow(row, options)
  const text = prepared.prepared.messages.map(message => message.content).join('\n')
  expect(text).toContain('Author temporary override 原文'); expect(text).toContain('Author original template 原文')
  expect(text).toContain(row.input.authorRequest)
  await verifyPromptExecutionOptionsV1(options)
})

it('refuses unsupported host languages without allowing model request extras to choose trusted metadata', async () => {
  await expect(createMasterAgentPlan({ ...planInput(rows[0]), instructionLocale: 'pt' as LangCode })).rejects.toThrow('I18N_UNSUPPORTED_LOCALE')
  const input = planInput(rows[0], 'fr')
  Object.assign(input.pinnedTask.promptExecution!, { instructionLocale: 'de' })
  expect((await createMasterAgentPlan(input)).tasks[0].promptExecution!.instructionLocale).toBe('fr')
})

it.each(SUPPORTED_LOCALES)('%s uses frozen task language for the full bounded replan request and keeps template hashes, Skill identity and authority unchanged', async locale => {
  const plan = await createMasterAgentPlan(planInput(rows[0], locale)), original = structuredClone(plan), task = plan.tasks[0]
  const failures = [{ taskId: task.id, code: 'fixture-failure', category: 'model-output', fingerprint: 'fixture-fingerprint' }]
  const input = { projectId: scope.projectId, plan, failures, budget: new AgentTeamBudgetTracker('balanced') }
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
  const complete = vi.fn(async (messages: Array<{ role: string; content: string }>) => {
    const t = historyGenerationTranslator(locale)
    if (locale === 'zh-CN') {
      expect(messages[0].content).toBe(legacyReplan.systemPrompt)
      expect(messages[1].content).toBe([legacyReplan.headers[0] + '\n' + JSON.stringify(original), legacyReplan.headers[1] + '\n' + JSON.stringify([task.id]), legacyReplan.headers[2] + '\n' + JSON.stringify(failures)].join('\n\n'))
      expect(t('masterReplanCall')).toBe(legacyReplan.callLabel)
    }
    expect(messages).toEqual([{ role: 'system', content: t('masterReplanSystem', { example: JSON.stringify({ summary: t('masterReplanReasonExample'), tasks: [{ id: t('masterReplanTaskExample'), instruction: t('masterReplanInstructionExample'), dependsOn: [] }] }) }) },
      { role: 'user', content: [t('masterReplanPlan', { plan: JSON.stringify(original) }), t('masterReplanAllowed', { tasks: JSON.stringify([task.id]) }), t('masterReplanFailures', { failures: JSON.stringify(failures) })].join('\n\n') }])
    if (locale !== 'zh-CN') {
      let owned = messages.map(message => message.content).join('\n')
      for (const value of [task.instruction, JSON.stringify(task.instruction).slice(1, -1)]) owned = owned.split(value).join('AUTHOR_ORIGINAL')
      expect(owned).not.toMatch(/\p{Script=Han}/u)
    }
    return JSON.stringify({ summary: 'Revised bounded task', tasks: [{ id: task.id, instruction: task.instruction + '\nPreserve constraints; use a different approach.', dependsOn: [] }] })
  })
  const result = await createMasterAgentReplanV1(input, { complete })
  expect(complete).toHaveBeenCalledTimes(1)
  expect(result.tasks[0].promptExecution).toEqual(original.tasks[0].promptExecution)
  expect(result.tasks[0].agentId).toBe(task.agentId); expect(result.tasks[0].skillId).toBe(task.skillId)
  expect(result.workflow).toEqual(original.workflow); expect(plan).toEqual(original)
  expect(result.tasks[0].instruction).toContain(task.instruction)
})

it('refuses mixed frozen languages in a replan instead of consulting the current UI or silently mixing instructions', async () => {
  const en = await createMasterAgentPlan(planInput(rows[0], 'en')), fr = await createMasterAgentPlan(planInput(rows[0], 'fr'))
  en.tasks[0].id = 'root'; fr.tasks[0].id = 'downstream'; fr.tasks[0].dependsOn = ['root']
  const plan = { ...en, tasks: [...en.tasks, ...fr.tasks] }, complete = vi.fn(async () => { throw Error('MUST_NOT_CALL_REPLANNER') })
  await expect(createMasterAgentReplanV1({ projectId: scope.projectId, plan, failures: [{ taskId: 'root', code: 'fixture', category: 'model-output', fingerprint: 'fixture' }], budget: new AgentTeamBudgetTracker('balanced') }, { complete })).rejects.toThrow('I18N_MASTER_MIXED_FROZEN_LOCALES')
  expect(complete).not.toHaveBeenCalled()
})
