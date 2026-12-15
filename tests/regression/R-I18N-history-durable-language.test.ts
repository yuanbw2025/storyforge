import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { historyGenerationTranslator } from '../../src/i18n/history-generation'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, assertMasterAgentRunContractExecutionBindingsV1 } from '../../src/lib/agent/run/master-durable'
import { commitMasterAgentCandidateAdoptionV1 } from '../../src/lib/agent/run/master-adoption'
import { getOrCreateAgentConversation, updateAgentEventCandidate } from '../../src/lib/agent/conversations'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import type { HistoryAuthorScopeV1 } from '../../src/lib/types/history'

prepareLanguageSwitches()

const authorRequest = 'Author original request 原文 {instruction} $& $$ é 😀\r\nKeep this line intact  \nEnd.'
const plannerInstruction = 'Original planner interpretation 原文 {example} $& $$'
const candidate = 'Original candidate 原文\r\nPreserve candidate end spaces  '
const cells = SUPPORTED_LOCALES.flatMap(locale => ['world', 'world-without-work', 'work'].map(owner => ({ locale, owner })))
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open(); usePromptStore.setState({ templates: [], loaded: false })
  useAIConfigStore.getState().setConfig({ provider: 'openai', apiKey: 'synthetic-local-only', model: 'gpt-4.1-mini', baseUrl: 'http://127.0.0.1/synthetic-history/v1', maxTokens: 0, temperature: 0.35 })
})
afterEach(() => { setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); usePromptStore.setState({ templates: [], loaded: false }); db.close() })

it.each(cells)('$locale/$owner keeps one language through actual generation, edits, restore and eligible full-workspace backup without another model request', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original author workspace', { purpose: owner === 'work' ? 'independent-work' : 'world-engine' })
  let scope: HistoryAuthorScopeV1 = f.scope
  if (owner !== 'work') {
    if (owner === 'world-without-work') {
      await db.works.delete(f.scope.workId); await db.projects.update(f.scope.projectId, { activeWorkId: null })
    }
    scope = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  }
  const workRead = owner === 'work' ? undefined : vi.spyOn(db.works, 'get').mockImplementation(() => { throw Error('WORLD_MUST_NOT_READ_A_WORK') })
  setLang(locale)
  const plan = await createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId: null, request: authorRequest,
    pinnedTask: { agentId: 'world-origin', skillId: 'world-origin.history-text', instruction: authorRequest, historyTextRequest: { field: 'overview', mode: 'expand' } } })
  plan.tasks[0].requestContext = { originalRequest: authorRequest, plannerInstruction }
  const options = structuredClone(plan.tasks[0].promptExecution!), t = historyGenerationTranslator(locale)
  const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose: owner === 'work' ? 'test-i18n-history-host' : 'world-history-master-v1', title: 'Original author conversation' })
  const sent: Array<Array<{ role: string; content: string }>> = []
  const fetch = vi.fn(async (_url: unknown, init?: RequestInit) => {
    if (init?.method !== 'POST') throw Error('ONLY_ONE_SYNTHETIC_MODEL_POST_ALLOWED')
    const body = JSON.parse(String(init.body)) as { messages: Array<{ role: string; content: string }> }
    sent.push(body.messages)
    return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ version: 1, value: candidate }) }, finish_reason: 'stop' }], usage: { prompt_tokens: 800, completion_tokens: 100, total_tokens: 900 } }), { status: 200 })
  })
  vi.stubGlobal('fetch', fetch)
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6])
  const result = await runDurableMasterAgentPlanV1({ scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
  expect(fetch).toHaveBeenCalledTimes(1); expect(sent).toHaveLength(1); expect(result.candidates).toHaveLength(1)
  expect(sent[0].filter(message => message.role === 'system')).toHaveLength(1)
  const text = sent[0].map(message => message.content).join('\n')
  for (const value of [authorRequest, plannerInstruction, t('masterPlannerHeader'), t('masterAuthorHeader'), t('masterTaskHeader'), t('masterTaskBoundary'), t('textIntro'), t('textScope'), t('textFantasy')]) expect(text).toContain(value)
  if (locale !== 'zh-CN') {
    let owned = text
    for (const value of [authorRequest, plannerInstruction]) owned = owned.split(value).join('ORIGINAL_AUTHOR_TEXT')
    expect(owned).not.toMatch(/\p{Script=Han}/u)
  }
  const generated = result.candidates[0]
  expect(generated.payload.label).toBe(t('labelOverview'))
  expect(generated.payload.promptExecutionEvidence!.renderedPromptHash).toBe(await hashCanonicalValue(sent[0]))
  const snapshot = await readAgentRunV1(scope, result.runId)
  if (snapshot.contract.version !== 1) throw Error('EXPECTED_EXISTING_V1_HISTORY_CONTRACT')
  expect(() => assertMasterAgentRunContractExecutionBindingsV1(snapshot.contract, plan)).not.toThrow()
  expect(snapshot.contract.executionBindings![0].instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  expect(await db.histories.count()).toBe(0)
  const edited = candidate + '\nOriginal author edit 原文  '
  await updateAgentEventCandidate(generated.event.id!, scope.projectId, JSON.stringify({ version: 1, value: edited }), scope)
  setLang(SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 2) % 6])
  const restored = await restoreMasterAgentCandidatesV1({ scope, runId: result.runId })
  expect(JSON.parse(restored.candidates[0].draft).value).toBe(edited)
  expect(restored.candidates[0].payload.promptExecutionEvidence).toEqual(generated.payload.promptExecutionEvidence)
  expect(plan.tasks[0].promptExecution).toEqual(options)
  await commitMasterAgentCandidateAdoptionV1({ scope, worldGroupId: null, runId: result.runId, candidateEventId: generated.event.id! })
  expect((await db.histories.where('projectId').equals(scope.projectId).first())!.overview).toBe(edited)
  expect(fetch).toHaveBeenCalledTimes(1)
  if (workRead) { expect(workRead).not.toHaveBeenCalled(); workRead.mockRestore() }
  if (owner === 'world-without-work') {
    // World authoring/run recovery does not need a Work. Whole-workspace export
    // still requires the current mainline catalogue roots; do not weaken that guard.
    expect(await db.works.where('projectId').equals(scope.projectId).count()).toBe(0)
    return
  }
  const imported = await importProjectJSON(await exportProjectJSON(scope.projectId)), project = (await db.projects.get(imported))!
  const importedScope: HistoryAuthorScopeV1 = owner === 'world'
    ? { projectId: imported, worldId: project.activeWorldId! }
    : { projectId: imported, worldId: project.activeWorldId!, workId: project.activeWorkId! }
  const row = (await db.agentRuns.where('projectId').equals(imported).toArray())[0], copy = await readAgentRunV1(importedScope, row.id!)
  if (copy.contract.version !== 1) throw Error('EXPECTED_EXISTING_V1_HISTORY_CONTRACT')
  expect(copy.contract.executionBindings![0].instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  expect(copy.contract.executionBindings![0].promptExecution!.overridesHash).toBe(options.overridesHash)
  expect(copy.projection.errors).toEqual([])
  expect((await db.histories.where('projectId').equals(imported).first())!.overview).toBe(edited)
  if (owner === 'world') expect(await db.works.where('projectId').equals(imported).count()).toBe(1)
  expect(fetch).toHaveBeenCalledTimes(1)
})
