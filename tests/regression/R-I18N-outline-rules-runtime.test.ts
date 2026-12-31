import { installCapturedLongformTemplates } from '../helpers/longform-legacy-library'
import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/outline-rules-runtime-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { OUTLINE_RULES_GENERATION_CATALOGS, captureOutlineRulesInstructionVersionV1, outlineRulesGenerationTranslator, outlineRulesInputGuidance } from '../../src/i18n/outline-rules-generation'
import { getAgentSkillV1, buildAgentSkillInputGuidanceV1 } from '../../src/lib/agent/skill-registry'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { usePromptStore } from '../../src/stores/prompt'
import type { AIConfig, ChatMessage, PromptTemplate } from '../../src/lib/types'
import { prepareCharacterDrivenCopilotV1 } from '../../src/lib/agent/character-driven-copilot'
import { prepareCharacterRevisionCopilotV1, decideCharacterRevisionCandidateV1, parseCharacterRevisionCandidateDraftV1, serializeCharacterRevisionCandidateV1 } from '../../src/lib/agent/character-revision-copilot'
import { prepareCreativeRulesCopilotV1, formatCreativeRulesGenerationRequestV1, resolveCreativeRulesFieldV1 } from '../../src/lib/agent/creative-rules-copilot'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { parseMasterAgentPlanV1, restoreMasterAgentCandidatesV1, runDurableMasterAgentPlanV1, assertMasterAgentRunContractExecutionBindingsV1 } from '../../src/lib/agent/run/master-durable'
import { getOrCreateAgentConversation, updateAgentEventCandidate } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { freezePromptExecutionOptionsV1, parsePromptExecutionOptionsV1, verifyPromptExecutionOptionsV1, type PromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'

prepareLanguageSwitches()

type Capture = typeof gold.captures[number]
type Case = Capture['cases'][number]
const modules = { driven: 'plot.character-driven', revision: 'plot.character-revision', rules: 'rules.generate' } as const
const businessTables = ['projects', 'worlds', 'works', 'worldviews', 'storyCores', 'characters', 'creativeRules', 'characterDrivenPlans', 'outlineNodes', 'chapters']
const business = () => Promise.all(businessTables.map(async name => [name, await db.table(name).toArray()]))
async function restore(row: Capture) {
  await db.delete(); await db.open()
  for (const [name, rows] of Object.entries(row.tables)) await db.table(name).bulkAdd(structuredClone(rows))
  usePromptStore.setState({ templates: await db.promptTemplates.toArray(), loaded: true })
  useAIConfigStore.setState({ config: structuredClone(row.fixture.config) as AIConfig, presets: [], taskRoutes: {} })
}
async function prepare(row: Capture, value: Pick<Case, 'input'>, locale?: LangCode, promptExecution?: PromptExecutionOptionsV1) {
  const input = { ...structuredClone(value.input), configOverride: structuredClone(row.fixture.config) as AIConfig,
    ...(locale === undefined ? {} : { locale }), ...(promptExecution ? { promptExecution } : {}) }
  const runAI = vi.fn(async (_messages: ChatMessage[]) => JSON.stringify(row.output))
  if (row.kind === 'driven') {
    const p = await prepareCharacterDrivenCopilotV1(input as Parameters<typeof prepareCharacterDrivenCopilotV1>[0], { runAI })
    return { ...p, dispatch: () => p.node.run(p.prepared.messages), runAI }
  }
  if (row.kind === 'revision') {
    const p = await prepareCharacterRevisionCopilotV1(input as Parameters<typeof prepareCharacterRevisionCopilotV1>[0], { runAI })
    return { ...p, dispatch: () => p.node.run(p.prepared.messages), runAI }
  }
  const p = await prepareCreativeRulesCopilotV1(input, { runAI })
  return { ...p, dispatch: () => p.node.run(p.prepared.messages), runAI }
}
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('OUTLINE_RULES_REAL_NETWORK_FORBIDDEN') }))
})
afterEach(() => {
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  usePromptStore.setState(usePromptStore.getInitialState()); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})

it.each(SUPPORTED_LOCALES)('%s preserves six complete original requests and recovery snapshots when no language channel existed', async locale => {
  setLang(locale)
  for (const row of gold.captures) for (const value of row.cases) {
    await restore(row)
    installCapturedLongformTemplates('plot.character-driven', 'plot.character-revision')
    const before = await business(), p = await prepare(row, value)
    expect(p.prepared.messages).toEqual(value.messages)
    expect(p.snapshot).toEqual(value.snapshot)
    expect(p.label).toBe(value.label)
    expect(p.promptExecutionEvidence).toBeUndefined()
    expect(p.input.instructionResourceVersion).toBeUndefined()
    expect(await business()).toEqual(before)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s prepares all three modules and four rules fields with complete native instructions and immutable author inputs', async locale => {
  for (const row of gold.captures) for (const value of row.cases) {
    await restore(row)
    const before = await business(), inputCase = structuredClone(value)
    if (row.kind === 'rules') inputCase.input.authorRequest = formatCreativeRulesGenerationRequestV1({ field: value.field as 'writingStyle' }, locale)
    const p = await prepare(row, inputCase, locale)
    setLang(locale === 'fr' ? 'de' : 'fr')
    expect(p.input.instructionResourceVersion).toBe(await captureOutlineRulesInstructionVersionV1(modules[row.kind as keyof typeof modules], locale))
    expect(p.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(p.prepared.messages))
    expect(p.prepared.messages.filter(message => message.role === 'system')).toHaveLength(1)
    const text = p.prepared.messages.map(message => message.content).join('\n')
    expect(text).toContain(inputCase.input.authorRequest)
    if (locale !== 'zh-CN') expect(text.split('\n').filter(line => /\p{Script=Han}/u.test(line))).toEqual([])
    await p.dispatch(); expect(p.runAI).toHaveBeenCalledOnce()
    expect(await business()).toEqual(before)
    if (row.kind === 'rules') expect(resolveCreativeRulesFieldV1(inputCase.input.authorRequest)).toBe(value.field)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s stops the actual prepared dispatcher before any model call if its instruction resource changes', async locale => {
  for (const row of gold.captures) {
    await restore(row)
    const p = await prepare(row, row.cases[0], locale), catalog = OUTLINE_RULES_GENERATION_CATALOGS[locale], original = catalog.driven_hard
    try {
      catalog.driven_hard += ' CHANGED'
      await expect(p.dispatch()).rejects.toThrow(outlineRulesGenerationTranslator(locale)('errorInstructionChanged'))
      expect(p.runAI).not.toHaveBeenCalled()
    } finally { catalog.driven_hard = original }
  }
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s binds native execution in the actual durable run, restores without resend and adopts only the explicit candidate', async locale => {
  for (const row of gold.captures) {
    await restore(row)
    const before = await business(), input = structuredClone(row.planInput)
    if (row.kind === 'rules') input.request = input.pinnedTask.instruction = formatCreativeRulesGenerationRequestV1({ field: 'writingStyle' }, locale)
    const plan = await createMasterAgentPlan({ ...input, instructionLocale: locale, pinnedTask: input.pinnedTask as PinnedMasterAgentTaskV1 })
    const options = structuredClone(plan.tasks[0].promptExecution!)
    expect(options.instructionResourceVersion).toBe(await captureOutlineRulesInstructionVersionV1(modules[row.kind as keyof typeof modules], locale))
    await verifyPromptExecutionOptionsV1(options)
    expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
    const conversation = await getOrCreateAgentConversation({ projectId: input.projectId, scope: input.scope, worldGroupId: null, purpose: 'master-authoring' })
    let messages: ChatMessage[] = []
    const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//)
      expect(init?.method).toBe('POST')
      messages = structuredClone(JSON.parse(String(init?.body)).messages)
      setLang(locale === 'de' ? 'it' : 'de')
      return Response.json({ choices: [{ message: { content: JSON.stringify(row.output) }, finish_reason: 'stop' }], usage: { prompt_tokens: 900, completion_tokens: 300, total_tokens: 1200 } })
    })
    vi.stubGlobal('fetch', transport); setLang(locale === 'fr' ? 'de' : 'fr')
    const run = await runDurableMasterAgentPlanV1({ scope: input.scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
    expect(transport).toHaveBeenCalledOnce()
    expect(run.candidates).toHaveLength(1)
    const candidate = run.candidates[0]
    expect(candidate.payload.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(messages))
    if (locale !== 'zh-CN') expect(messages.flatMap(message => message.content.split('\n')).filter(line => /\p{Script=Han}/u.test(line))).toEqual([])
    const snapshot = await readAgentRunV1(input.scope, run.runId)
    if (snapshot.contract.version !== 1) throw Error('EXPECTED_EXISTING_V1_CONTRACT')
    expect(() => assertMasterAgentRunContractExecutionBindingsV1(snapshot.contract, plan)).not.toThrow()
    expect(snapshot.contract.executionBindings![0].promptExecution?.overridesHash).toBe(options.overridesHash)
    expect(await business()).toEqual(before)
    const restored = await restoreMasterAgentCandidatesV1({ scope: input.scope, runId: run.runId })
    expect(restored.candidates[0].draft).toBe(candidate.draft)
    expect(restored.candidates[0].payload.promptExecutionEvidence).toEqual(candidate.payload.promptExecutionEvidence)
    if (row.kind === 'revision') {
      const parsed = parseCharacterRevisionCandidateDraftV1(candidate.draft, candidate.payload.baseSnapshot as Parameters<typeof parseCharacterRevisionCandidateDraftV1>[1])
      const decided = decideCharacterRevisionCandidateV1(parsed, 'balanced', [row.fixture.nodeIds[1]])
      await updateAgentEventCandidate(candidate.event.id!, input.projectId, serializeCharacterRevisionCandidateV1(decided), input.scope)
    }
    await commitMasterAgentCandidateAdoptionV1({ scope: input.scope, worldGroupId: null, runId: run.runId, candidateEventId: candidate.event.id! })
    expect(transport).toHaveBeenCalledOnce()
    expect((await db.chapters.get(row.fixture.chapterIds[0]))?.content).toBe('<p>Keeper promised to protect the harbour.</p>')
    if (row.kind === 'driven') expect((await db.characterDrivenPlans.get(row.fixture.planId))?.status).toBe('generated')
    if (row.kind === 'revision') expect((await db.outlineNodes.get(row.fixture.nodeIds[1]))?.title).toBe('A witness at the gate')
    if (row.kind === 'rules') expect((await db.creativeRules.get(row.fixture.rulesId))?.writingStyle).toBe((row.output as { value: string }).value)
  }
})

it.each(SUPPORTED_LOCALES)('%s restores actual pre-internationalization candidates without inventing frozen language metadata', async locale => {
  for (const row of gold.captures) {
    await restore(row); setLang(locale)
    const before = await business(), runBefore = await readAgentRunV1(row.fixture.scope, row.runId)
    expect(runBefore).toEqual(row.runSnapshot)
    expect(parseMasterAgentPlanV1(row.plan).tasks[0].promptExecution).toBeUndefined()
    const restored = await restoreMasterAgentCandidatesV1({ scope: row.fixture.scope, runId: row.runId })
    expect(restored.candidates).toHaveLength(1)
    expect(restored.candidates[0].draft).toBe(row.candidate.draft)
    expect(restored.candidates[0].payload.promptExecutionEvidence).toBeUndefined()
    expect(await readAgentRunV1(row.fixture.scope, row.runId)).toEqual(runBefore)
    expect(await business()).toEqual(before)
    const candidate = restored.candidates[0]
    if (row.kind === 'revision') {
      const parsed = parseCharacterRevisionCandidateDraftV1(candidate.draft, candidate.payload.baseSnapshot as Parameters<typeof parseCharacterRevisionCandidateDraftV1>[1])
      const decided = decideCharacterRevisionCandidateV1(parsed, 'balanced', [row.fixture.nodeIds[1]])
      await updateAgentEventCandidate(candidate.event.id!, row.fixture.scope.projectId, serializeCharacterRevisionCandidateV1(decided), row.fixture.scope)
    }
    await commitMasterAgentCandidateAdoptionV1({ scope: row.fixture.scope, worldGroupId: null, runId: row.runId, candidateEventId: candidate.event.id! })
    expect((await db.chapters.get(row.fixture.chapterIds[0]))?.content).toBe('<p>Keeper promised to protect the harbour.</p>')
    if (row.kind === 'driven') expect((await db.characterDrivenPlans.get(row.fixture.planId))?.status).toBe('generated')
    if (row.kind === 'revision') expect((await db.outlineNodes.get(row.fixture.nodeIds[1]))?.title).toBe('A witness at the gate')
    if (row.kind === 'rules') expect((await db.creativeRules.get(row.fixture.rulesId))?.writingStyle).toBe((row.output as { value: string }).value)
  }
  expect(fetch).not.toHaveBeenCalled()
})

it('rejects malformed, missing, crossed or tampered instruction resource versions and preserves existing module contracts', async () => {
  const row = gold.captures[0]; await restore(row)
  const moduleKey = 'plot.character-driven' as const
  const template = usePromptStore.getState().getActive(moduleKey, 'zh-CN')
  const instructionResourceVersion = await captureOutlineRulesInstructionVersionV1(moduleKey, 'en')
  const options = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey }, template, instructionLocale: 'en', instructionResourceVersion })
  await verifyPromptExecutionOptionsV1(options)
  for (const invalid of [undefined, null, '', 'x'.repeat(64), instructionResourceVersion.toUpperCase()]) {
    expect(() => parsePromptExecutionOptionsV1({ ...options, instructionResourceVersion: invalid })).toThrow()
  }
  const absent = { ...options }; delete absent.instructionResourceVersion
  expect(() => parsePromptExecutionOptionsV1(absent)).toThrow()
  await expect(verifyPromptExecutionOptionsV1({ ...options, instructionResourceVersion: '0'.repeat(64) })).rejects.toThrow()
  await expect(verifyPromptExecutionOptionsV1({ ...options, instructionLocale: 'fr' })).rejects.toThrow()
  const wrongCurrent = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey }, template, instructionLocale: 'en', instructionResourceVersion: '0'.repeat(64) })
  await expect(prepare(row, row.cases[0], 'en', wrongCurrent)).rejects.toThrow(outlineRulesGenerationTranslator('en')('errorInstructionChanged'))
  const oldTemplate = usePromptStore.getState().getActive('worldview.dimension', 'zh-CN')
  await expect(freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: 'worldview.dimension' }, template: oldTemplate, instructionResourceVersion })).rejects.toThrow()
  const old = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey: 'worldview.dimension' }, template: oldTemplate })
  expect(old).not.toHaveProperty('instructionResourceVersion')
  await verifyPromptExecutionOptionsV1(old)
})

it.each(SUPPORTED_LOCALES)('%s preserves author template overrides, raw text, and captured language across awaits', async locale => {
  const raw = 'AUTHOR 原文 {value} $& $$ é 😀\r\nKeep trailing spaces  '
  for (const row of gold.captures) {
    await restore(row)
    const moduleKey = modules[row.kind as keyof typeof modules], original = usePromptStore.getState().getActive(moduleKey, 'zh-CN')
    const template: PromptTemplate = { ...original, scope: 'user', systemPrompt: 'AUTHOR SYSTEM ' + raw, userPromptTemplate: 'AUTHOR USER ' + raw }
    const options = await freezePromptExecutionOptionsV1({ request: { version: 1, moduleKey, userOverride: 'AUTHOR OVERRIDE ' + raw }, template, instructionLocale: locale,
      instructionResourceVersion: await captureOutlineRulesInstructionVersionV1(moduleKey, locale) })
    const promise = prepare(row, row.cases[0], locale, options)
    setLang(locale === 'fr' ? 'de' : 'fr')
    const p = await promise, text = p.prepared.messages.map(message => message.content).join('\n')
    expect(text).toContain('AUTHOR SYSTEM ' + raw)
    expect(text).toContain('AUTHOR OVERRIDE ' + raw)
    expect(p.input.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
    expect(p.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(p.prepared.messages))
  }
  expect(fetch).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('%s preserves all nine registered input policies and rejects source/handling drift', locale => {
  for (const id of ['outline.character-driven','outline.character-revision','world-origin.creative-rules'] as const) {
    const skill = getAgentSkillV1(id)!
    for (const state of ['empty','partial','complete'] as const) {
      const value = { version: 1 as const, state, handling: skill.inputPolicy.states[state].handling,
        consideredSourceKeys: [...skill.inputPolicy.sourceKeys], availableSourceKeys: state === 'empty' ? [] : ['workStatus'],
        missingSourceKeys: state === 'complete' ? [] : ['storyCore'], truncatedSourceKeys: ['workStatus'], trimmedSourceKeys: [] }
      const original = buildAgentSkillInputGuidanceV1(skill, value)
      const translated = outlineRulesInputGuidance(locale,skill,value,() => original)
      if (locale === 'zh-CN') expect(translated).toBe(original)
      else expect(translated).not.toMatch(/\p{Script=Han}/u)
      expect(translated).toContain(state); expect(translated).toContain(value.handling)
      const changed = structuredClone(skill); changed.inputPolicy.states[state].instruction += ' CHANGED'
      expect(() => outlineRulesInputGuidance(locale,changed,value,() => original)).toThrow(outlineRulesGenerationTranslator(locale)('errorInstructionChanged'))
    }
  }
})
it.each(SUPPORTED_LOCALES)('%s captures the active author template before resource/DB awaits and keeps explicit generation controls', async locale => {
  const raw = 'CUSTOM 原文 {unknown} $& $$\r\nend  '
  for (const row of gold.captures) {
    await restore(row)
    const moduleKey = modules[row.kind as keyof typeof modules], original = usePromptStore.getState().getActive(moduleKey,'zh-CN')
    const selected: PromptTemplate = { ...original, scope: 'user', isActive: true, systemPrompt: 'CAPTURED ' + raw, userPromptTemplate: 'CAPTURED USER ' + raw }
    usePromptStore.setState({ templates: [selected], loaded: true })
    const value = { ...row.cases[0], input: { ...row.cases[0].input, generationOverrides: { temperature: 0.17, maxTokens: 512 } } }
    const pending = prepare(row,value,locale)
    usePromptStore.setState({ templates: [{ ...selected, systemPrompt: 'LATER_TEMPLATE_MUST_NOT_REPLACE_CAPTURE' }], loaded: true })
    const p = await pending, text = p.prepared.messages.map(message=>message.content).join('\n')
    expect(text).toContain('CAPTURED ' + raw); expect(text).not.toContain('LATER_TEMPLATE_MUST_NOT_REPLACE_CAPTURE')
    expect(p.promptExecutionEvidence?.effectiveTemperature).toBe(0.17)
    expect(p.promptExecutionEvidence?.effectiveMaxTokens).toBe(512)
  }
  expect(fetch).not.toHaveBeenCalled()
})
