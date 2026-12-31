import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import gold from '../fixtures/i18n/core-plan-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { buildMasterAgentRunContractV1, assertMasterAgentRunContractExecutionBindingsV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { parseAgentRunContractV1 } from '../../src/lib/agent/run/contract'
import { AGENT_TOOL_SCHEMA_VERSION_V1, AGENT_TOOL_SCHEMA_HASH_V1 } from '../../src/lib/agent/execution-binding'
import { verifyPromptExecutionOptionsV1 } from '../../src/lib/agent/prompt-execution'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import type { AIConfig, PromptTemplate } from '../../src/lib/types'

prepareLanguageSwitches()

beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('CORE_PLAN_EXTERNAL_NETWORK_FORBIDDEN') }))
  useAIConfigStore.setState({ config: structuredClone(gold.config) as AIConfig })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); usePromptStore.setState({ templates: [], loaded: false }); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it.each(SUPPORTED_LOCALES)('%s freezes all four core module languages while preserving old plans and versioning the corrected inspiration contract', async locale => {
  for (const row of gold.cases) {
    await db.delete(); await db.open()
    for (const [name, records] of Object.entries(row.tables)) if (records) await db.table(name).bulkAdd(structuredClone(records))
    const templates = (structuredClone(gold.templates) as PromptTemplate[]).map(item =>
      locale !== 'zh-CN' && item.moduleKey === 'character.generate'
        ? { ...item, ...SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === item.assetId)! } : item)
    usePromptStore.setState({ templates, loaded: true })
    const snapshot = () => Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
    const before = await snapshot(), input = { ...structuredClone(row.input), pinnedTask: structuredClone(row.input.pinnedTask) as PinnedMasterAgentTaskV1 }
    // Capture the single UI preference at task start, then change it while the
    // resource loader yields. No Work language field is introduced.
    const { instructionLocale: _legacyExplicitLocale, ...fromPreference } = input
    setLang(locale)
    const pending = createMasterAgentPlan(fromPreference)
    setLang(locale === 'fr' ? 'de' : 'fr')
    const plan = await pending, options = plan.tasks[0].promptExecution!
    expect(options.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
    await verifyPromptExecutionOptionsV1(options)
    expect(parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan)))).toEqual(plan)
    const contract = parseAgentRunContractV1(buildMasterAgentRunContractV1({ scope: row.input.scope, worldGroupId: null,
      plan, budgetEvidence: new AgentTeamBudgetTracker('balanced').snapshot() }))
    expect(() => assertMasterAgentRunContractExecutionBindingsV1(contract, plan)).not.toThrow()
    if (locale === 'zh-CN') {
      expect(plan).toEqual(row.plan)
      const expected = structuredClone(row.contract)
      for (const binding of expected.executionBindings ?? []) {
        if (binding.skillId === 'inspiration.reverse') binding.promptVersion = 'inspiration-copilot-v4'
        if (binding.toolSchemaVersion === 'agent-read-tools-v24-task-policy-read-budget-v1') {
          binding.toolSchemaVersion = AGENT_TOOL_SCHEMA_VERSION_V1
          binding.toolSchemaHash = AGENT_TOOL_SCHEMA_HASH_V1
        }
      }
      expect(contract).toEqual(expected)
      if (row.kind.startsWith('inspiration')) expect(() => assertMasterAgentRunContractExecutionBindingsV1(parseAgentRunContractV1(row.contract), plan)).toThrow('版本不一致')
    }
    else expect(plan.summary).not.toMatch(/\p{Script=Han}/u)
    const changedOptions = structuredClone(options)
    changedOptions.instructionLocale = locale === 'fr' ? 'de' : 'fr'
    await expect(verifyPromptExecutionOptionsV1(changedOptions)).rejects.toThrow()
    if (row.kind === 'inspiration-single') {
      const worldTask = structuredClone(gold.cases.find(value => value.kind === 'story-create')!.plan.tasks[0])
      const reviewPlan = parseMasterAgentPlanV1({ ...plan,
        workflow: { version: 1, workflowId: 'multi-domain-fan-out', reasonCodes: ['explicit-independent-fan-out'] },
        tasks: [worldTask, plan.tasks[0]] })
      const withReview = parseAgentRunContractV1(buildMasterAgentRunContractV1({ scope: row.input.scope, worldGroupId: null,
        plan: reviewPlan, budgetEvidence: new AgentTeamBudgetTracker('balanced').snapshot(), includeCandidateSemanticReviewPolicy: true }))
      expect(() => assertMasterAgentRunContractExecutionBindingsV1(withReview, reviewPlan)).not.toThrow()
      const reviewIndex = withReview.executionBindings!.findIndex(binding => binding.promptExecution === undefined)
      expect(reviewIndex).toBeGreaterThanOrEqual(0)
      withReview.executionBindings![reviewIndex].instructionLocale = locale
      expect(() => assertMasterAgentRunContractExecutionBindingsV1(withReview, reviewPlan)).toThrow('I18N_MASTER_FROZEN_LOCALE_BINDING_MISMATCH')
    }
    const changed = structuredClone(contract)
    changed.executionBindings![0].instructionLocale = locale === 'fr' ? 'de' : 'fr'
    expect(() => assertMasterAgentRunContractExecutionBindingsV1(changed, plan)).toThrow('I18N_MASTER_FROZEN_LOCALE_BINDING_MISMATCH')
    if (locale !== 'zh-CN') {
      const missing = structuredClone(contract); delete missing.executionBindings![0].instructionLocale
      expect(() => assertMasterAgentRunContractExecutionBindingsV1(missing, plan)).toThrow('I18N_MASTER_FROZEN_LOCALE_BINDING_MISMATCH')
    }
    expect(await snapshot()).toEqual(before)
    expect(await db.agentRuns.count()).toBe(0)
  }
})
