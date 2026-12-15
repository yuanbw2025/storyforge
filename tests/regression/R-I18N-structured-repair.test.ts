import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import legacy from '../fixtures/i18n/structured-repair-legacy-v1.json'
import gold from '../fixtures/i18n/outline-rules-runtime-legacy-v1.json'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { STRUCTURED_OUTPUT_REPAIR_CATALOGS } from '../../src/i18n/structured-output-repair-source'
import { outlineRulesRepairIssueTextV1 } from '../../src/i18n/outline-rules-repair'
import { OUTLINE_RULES_COPILOT_ERROR_CATALOGS } from '../../src/i18n/outline-rules-copilot-errors'
import { captureOutlineRulesInstructionVersionV1 } from '../../src/i18n/outline-rules-generation'
import { buildStructuredOutputRepairMessagesV1, parseStructuredOutputV1, StructuredOutputPipelineErrorV1, StructuredOutputRepairFailedErrorV1, type StructuredOutputAttemptEvidenceV1 } from '../../src/lib/agent/structured-output-pipeline'
import { runBudgetedGenerationNode } from '../../src/lib/agent/team-execution'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { prepareGenerationNode, type GenerationNode } from '../../src/lib/generation/generation-node'
import { OutlineRulesCopilotErrorV1, outlineCopilotGateIssueV1 } from '../../src/lib/agent/outline-rules-errors'
import { outlineRulesCopilotErrorCasesV1 } from '../helpers/outline-rules-copilot-error-cases'
import { db } from '../../src/lib/db/schema'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import type { AIConfig, ChatMessage } from '../../src/lib/types'
import { validateDomainCandidateCanon } from '../../src/lib/agent/canon-validator'
import * as held from '../../src/lib/consistency/held-items'
import { prepareCreativeRulesCopilotV1 } from '../../src/lib/agent/creative-rules-copilot'

prepareLanguageSwitches()

beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('REPAIR_REAL_NETWORK_FORBIDDEN') }))
})
afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllEnvs(); vi.unstubAllGlobals() })
const next = (locale: typeof SUPPORTED_LOCALES[number]) => SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
it.each(SUPPORTED_LOCALES)('%s preserves independent original repair messages with no language channel and explicit Chinese', locale => {
  setLang(locale)
  for (const row of legacy.captures) {
    const input = { evidence: row.evidence as StructuredOutputAttemptEvidenceV1, extraIssues: row.extraIssues }
    expect(buildStructuredOutputRepairMessagesV1(input)).toEqual(row.messages)
    expect(buildStructuredOutputRepairMessagesV1({ ...input, language: 'zh-CN' })).toEqual(row.messages)
  }
})
it.each(SUPPORTED_LOCALES)('%s translates complete repair instructions and stable issue codes without changing raw output or evidence', locale => {
  for (const row of legacy.captures) {
    const evidence = structuredClone(row.evidence) as StructuredOutputAttemptEvidenceV1
    evidence.originalText = 'AUTHOR 原文 {value} $& é\r\n  '
    const before = JSON.stringify(evidence), messages = buildStructuredOutputRepairMessagesV1({ evidence, language: locale })
    expect(JSON.stringify(evidence)).toBe(before)
    expect(messages[1].content.endsWith(evidence.originalText)).toBe(true)
    const system = messages[0].content, own = messages[1].content.slice(0, -evidence.originalText.length)
    expect(system).toContain('schema=repair-independent.v1'); expect(system).toContain('target=work.value')
    expect(own).toContain('structured-output-invalid-type'); expect(own).toContain('$.value')
    if (locale !== 'zh-CN') { expect(system).not.toMatch(/\p{Script=Han}/u); expect(own).not.toMatch(/\p{Script=Han}/u) }
  }
})
it.each(SUPPORTED_LOCALES)('%s projects every owned parse failure from its identity and leaves diagnostic fingerprints unchanged', async locale => {
  let count = 0
  for (const row of outlineRulesCopilotErrorCasesV1()) {
    let error: unknown
    try { await row.run() } catch (cause) { error = cause }
    if (!(error instanceof StructuredOutputPipelineErrorV1)) continue
    count++
    const before = JSON.stringify(error), evidence = error.evidence
    const messages = buildStructuredOutputRepairMessagesV1({ evidence, language: locale, issueMessage: issue => outlineRulesRepairIssueTextV1(locale, issue, error as StructuredOutputPipelineErrorV1) })
    expect(JSON.stringify(error)).toBe(before)
    if (locale !== 'zh-CN') expect(messages[1].content.slice(0, -evidence.originalText.length)).not.toMatch(/\p{Script=Han}/u)
  }
  expect(count).toBeGreaterThan(30)
})
it.each(SUPPORTED_LOCALES)('%s preserves Canon issue identity, original quote, two-call budget and captured repair language', async locale => {
  const seen: ChatMessage[][] = [], budget = new AgentTeamBudgetTracker('balanced')
  const issue = outlineCopilotGateIssueV1('character-driven-unknown-character', new OutlineRulesCopilotErrorV1('drivenUnknownCharacters', { names: ['Keeper $& é'] }))
  let call = 0
  const node: GenerationNode<null, { value: string }> = {
    id: 'native-repair', kind: 'test', editableInput: true, assembleInput: () => [{ role: 'user', content: 'Original task and author facts.' }],
    run: async messages => { seen.push(structuredClone(messages)); setLang(next(locale)); return { value: String(++call) } },
    gate: () => call === 1 ? { status: 'blocked', issues: [issue] } : { status: 'pass', issues: [] },
  }
  const result = await runBudgetedGenerationNode({ node, prepared: prepareGenerationNode(node, null), budget, callLabel: 'Test', maxOutputTokens: 500,
    instructionLocale: locale, repairIssueMessage: item => outlineRulesRepairIssueTextV1(locale, item) })
  expect(result.output.value).toBe('2'); expect(seen).toHaveLength(2)
  const correction = seen[1][seen[1].length - 1].content
  expect(correction).toContain(STRUCTURED_OUTPUT_REPAIR_CATALOGS[locale].canonRejected); expect(correction).toContain('Keeper $& é')
  if (locale !== 'zh-CN') expect(correction).not.toMatch(/\p{Script=Han}/u)
  expect(budget.snapshot()).toMatchObject({ calls: 2, canonRetries: 1 }); expect(Object.keys(issue)).toEqual(['code', 'message'])
})
it.each(SUPPORTED_LOCALES)('%s freezes resource strings before the initial wait and never retries failed repair more than once', async locale => {
  const catalog = STRUCTURED_OUTPUT_REPAIR_CATALOGS[locale], original = catalog.systemRole, seen: ChatMessage[][] = []
  const node: GenerationNode<null, unknown> = {
    id: 'bounded-repair', kind: 'test', editableInput: true, assembleInput: () => [{ role: 'user', content: 'Original task.' }],
    run: async messages => { seen.push(structuredClone(messages)); catalog.systemRole = 'CHANGED_RESOURCE'; setLang(next(locale));
      return parseStructuredOutputV1({ raw: '{"value":', contract: { version: 1, schemaId: 'bounded.v1', target: 'value', root: 'object', maxChars: 100 }, parse: value => value }) },
  }
  const budget = new AgentTeamBudgetTracker('balanced')
  try {
    await expect(runBudgetedGenerationNode({ node, prepared: prepareGenerationNode(node, null), budget, callLabel: 'Test', maxOutputTokens: 500, instructionLocale: locale })).rejects.toBeInstanceOf(StructuredOutputRepairFailedErrorV1)
    expect(seen).toHaveLength(2); expect(seen[1][0].content).toContain(original); expect(seen[1][0].content).not.toContain('CHANGED_RESOURCE')
    expect(budget.snapshot()).toMatchObject({ calls: 2, canonRetries: 1 })
  } finally { catalog.systemRole = original }
})
it.each(SUPPORTED_LOCALES)('%s binds repair instructions and owned diagnostic resources to all three existing instruction versions', async locale => {
  for (const moduleKey of ['plot.character-driven', 'plot.character-revision', 'rules.generate'] as const) {
    const before = await captureOutlineRulesInstructionVersionV1(moduleKey, locale)
    for (const [catalog, key] of [[STRUCTURED_OUTPUT_REPAIR_CATALOGS[locale], 'systemRole'], [OUTLINE_RULES_COPILOT_ERROR_CATALOGS[locale], 'drivenInvalid']] as const) {
      const resources = catalog as Record<string, string>, original = resources[key]
      try { resources[key] = original + ' CHANGED'; expect(await captureOutlineRulesInstructionVersionV1(moduleKey, locale)).not.toBe(before) }
      finally { resources[key] = original }
    }
  }
})
it.each(SUPPORTED_LOCALES)('%s stops before the second transport when frozen repair resources change', async locale => {
  const row = gold.captures.find(value => value.kind === 'rules')!
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(row.tables)) await db.table(name).bulkAdd(structuredClone(rows))
  usePromptStore.setState({ templates: await db.promptTemplates.toArray(), loaded: true })
  const catalog = STRUCTURED_OUTPUT_REPAIR_CATALOGS[locale], original = catalog.systemPreserve
  const runAI = vi.fn(async () => { catalog.systemPreserve += ' CHANGED'; return '{"field":"writingStyle","value":7}' })
  const prepared = await prepareCreativeRulesCopilotV1({ ...row.cases[0].input, locale, configOverride: row.fixture.config as AIConfig }, { runAI })
  try {
    await expect(runBudgetedGenerationNode({ node: prepared.node, prepared: prepared.prepared, budget: new AgentTeamBudgetTracker('balanced'),
      callLabel: 'Test', maxOutputTokens: 500, instructionLocale: locale, repairIssueMessage: (issue, error) => outlineRulesRepairIssueTextV1(locale, issue, error) })).rejects.toThrow()
    expect(runAI).toHaveBeenCalledOnce()
  } finally { catalog.systemPreserve = original }
})
it.each(SUPPORTED_LOCALES)('%s never retries permission, scope, stale, length or provider failures', async locale => {
  for (const category of ['permission', 'scope', 'stale', 'length', 'provider'] as const) {
    const evidence = structuredClone(legacy.captures[0].evidence) as StructuredOutputAttemptEvidenceV1
    evidence.issues[0].category = category === 'provider' ? 'schema' : category
    const failure = category === 'provider' ? new Error('HTTP 429') : new StructuredOutputPipelineErrorV1(evidence)
    const run = vi.fn(async () => { throw failure })
    const node: GenerationNode<null, unknown> = { id: 'nonretryable', kind: 'test', editableInput: true, assembleInput: () => [{ role: 'user', content: 'Original task.' }], run }
    const budget = new AgentTeamBudgetTracker('balanced')
    await expect(runBudgetedGenerationNode({ node, prepared: prepareGenerationNode(node, null), budget, callLabel: 'Test', maxOutputTokens: 500, instructionLocale: locale })).rejects.toBe(failure)
    expect(run).toHaveBeenCalledOnce(); expect(budget.snapshot()).toMatchObject({ calls: 1, canonRetries: 0 })
  }
})
it.each(SUPPORTED_LOCALES)('%s retains the actual held-item finding and raw author quotation in native Canon feedback', async locale => {
  vi.spyOn(held, 'readProjectHeldItems').mockResolvedValue([{ itemName: 'Silver key', heldByName: 'Keeper', quantity: 1, characterId: 1, evidence: [] }])
  const quote = 'Keeper acquired the Silver key.'
  const issues = await validateDomainCandidateCanon({ agentId: 'outline', projectId: 1, worldGroupId: null, outputText: quote })
  expect(issues).toHaveLength(1); expect(issues[0].message).toContain('引文')
  const native = outlineRulesRepairIssueTextV1(locale, issues[0])
  expect(native).toContain(quote); expect(native).toContain('Silver key'); expect(native).toContain('Keeper')
  if (locale !== 'zh-CN') expect(native).not.toMatch(/\p{Script=Han}/u)
})
const runs = SUPPORTED_LOCALES.flatMap(locale => gold.captures.map(row => ({ locale, row, kind: row.kind })))
it.each(runs)('$locale $kind sends exactly one native repair through the actual durable transport and restores without resending', async ({ locale, row }) => {
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(row.tables)) await db.table(name).bulkAdd(structuredClone(rows))
  usePromptStore.setState({ templates: await db.promptTemplates.toArray(), loaded: true })
  useAIConfigStore.setState({ config: structuredClone(row.fixture.config) as AIConfig, presets: [], taskRoutes: {} })
  const input = structuredClone(row.planInput), plan = await createMasterAgentPlan({ ...input, instructionLocale: locale, pinnedTask: input.pinnedTask as PinnedMasterAgentTaskV1 })
  const conversation = await getOrCreateAgentConversation({ projectId: input.projectId, scope: input.scope, worldGroupId: null, purpose: 'master-authoring' })
  const business = () => Promise.all(['works', 'characters', 'characterDrivenPlans', 'creativeRules', 'outlineNodes', 'chapters'].map(name => db.table(name).toArray()))
  const before = await business(), requests: ChatMessage[][] = []
  const invalid = row.kind === 'driven' ? [{ ...(row.output as Array<Record<string, unknown>>)[0], chapters: 'NOT_AN_ARRAY' }]
    : row.kind === 'revision' ? { ...(row.output as Record<string, unknown>), changeSummary: 7 } : { ...(row.output as Record<string, unknown>), value: 7 }
  const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
    expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//); expect(init?.method).toBe('POST')
    requests.push(structuredClone(JSON.parse(String(init?.body)).messages)); setLang(next(locale))
    return Response.json({ choices: [{ message: { content: JSON.stringify(requests.length === 1 ? invalid : row.output) }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 300, total_tokens: 1200 } })
  })
  vi.stubGlobal('fetch', transport)
  const budget = new AgentTeamBudgetTracker('balanced'), run = await runDurableMasterAgentPlanV1({ scope: input.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget })
  expect(transport).toHaveBeenCalledTimes(2); expect(run.candidates).toHaveLength(1); expect(budget.snapshot()).toMatchObject({ calls: 2, canonRetries: 1 })
  const repair = requests[1]
  expect(repair[0].content).toContain(STRUCTURED_OUTPUT_REPAIR_CATALOGS[locale].systemRole)
  expect(repair[1].content.endsWith(JSON.stringify(invalid))).toBe(true)
  if (locale !== 'zh-CN') { expect(repair[0].content).not.toMatch(/\p{Script=Han}/u); expect(repair[1].content).not.toMatch(/\p{Script=Han}/u) }
  const evidence = run.candidates[0].payload.structuredOutputEvidence!
  expect(evidence.attempts).toHaveLength(2); expect(evidence.attempts[0].evidence.originalText).toBe(JSON.stringify(invalid))
  expect(evidence.attempts[0].evidence.issues[0].message).toMatch(/\p{Script=Han}/u)
  const stored = await readAgentRunV1(input.scope, run.runId), restored = await restoreMasterAgentCandidatesV1({ scope: input.scope, runId: run.runId })
  expect(restored.candidates[0].draft).toBe(run.candidates[0].draft); expect(await readAgentRunV1(input.scope, run.runId)).toEqual(stored)
  expect(await business()).toEqual(before); expect(transport).toHaveBeenCalledTimes(2)
})
