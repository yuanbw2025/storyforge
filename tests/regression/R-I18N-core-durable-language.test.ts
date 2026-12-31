import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import gold from '../fixtures/i18n/core-plan-legacy-v1.json'
import { db } from '../../src/lib/db/schema'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { masterUITranslator } from '../../src/i18n/master-ui'
import { createMasterAgentPlan, type PinnedMasterAgentTaskV1 } from '../../src/lib/agent/orchestrator'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1 } from '../../src/lib/agent/run/master-durable'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { CHARACTER_DIMENSIONS } from '../../src/lib/character/character-dimensions'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import type { AIConfig, ChatMessage, PromptTemplate } from '../../src/lib/types'

prepareLanguageSwitches(['de', 'fr', 'it'])

beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1')
  vi.spyOn(Date, 'now').mockReturnValue(gold.clock)
  useAIConfigStore.setState({ config: structuredClone(gold.config) as AIConfig, presets: [], taskRoutes: {} })
})
afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); usePromptStore.setState({ templates: [], loaded: false }); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })

it.each(SUPPORTED_LOCALES)('%s binds the real character/story durable request and restores its candidate without resending or adopting', async locale => {
  for (const row of gold.cases.filter(value => value.kind === 'character-selected' || value.kind === 'story-create')) {
    await db.delete(); await db.open()
    for (const [name, records] of Object.entries(row.tables)) if (records) await db.table(name).bulkAdd(structuredClone(records))
    const templates = (structuredClone(gold.templates) as PromptTemplate[]).map(item =>
      item.moduleKey === 'character.generate'
        ? { ...item, ...SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === item.assetId)! } : item)
    usePromptStore.setState({ templates, loaded: true })
    const names = ['works', 'worlds', 'worldviews', 'characters', 'storyCores']
    const snapshot = () => Promise.all(names.map(async name => [name, await db.table(name).toArray()]))
    const before = await snapshot(), isCharacter = row.kind === 'character-selected'
    const output = isCharacter ? { ...Object.fromEntries(CHARACTER_DIMENSIONS.map(dimension => [dimension.key, ''])),
      name: 'Mara', roleWeight: 'main', moralAxis: 'good', orderAxis: 'neutral', relationships: '',
      shortDescription: 'A mapmaker who follows migrating birds.' } : { field: 'concept', value: 'A station keeper follows migrating birds to recover a missing timetable.' }
    let observed: ChatMessage[] = []
    const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//)
      expect(init?.method).toBe('POST')
      const body = JSON.parse(String(init?.body)); observed = structuredClone(body.messages)
      return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }],
        usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 } })
    })
    vi.stubGlobal('fetch', transport)
    const plan = await createMasterAgentPlan({ ...structuredClone(row.input), instructionLocale: locale,
      pinnedTask: structuredClone(row.input.pinnedTask) as PinnedMasterAgentTaskV1 })
    plan.tasks[0].requestContext = { originalRequest: row.input.request, plannerInstruction: 'PLANNER_ORIGINAL {plan}' }
    const conversation = await getOrCreateAgentConversation({ projectId: row.input.projectId, scope: row.input.scope,
      worldGroupId: null, purpose: 'master-authoring' })
    setLang(locale === 'fr' ? 'de' : 'fr')
    const run = await runDurableMasterAgentPlanV1({ scope: row.input.scope, worldGroupId: null,
      conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
    const restored = await restoreMasterAgentCandidatesV1({ scope: row.input.scope, runId: run.runId })
    expect(restored.candidates).toHaveLength(1); expect(transport).toHaveBeenCalledOnce()
    const candidate = restored.candidates[0]
    expect(candidate.payload.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(observed))
    expect(candidate.payload.label).toBe(masterUITranslator(locale)(isCharacter ? 'characterCandidateLabel' : 'storyLabel_concept'))
    let own = observed.map(message => message.content).join('\n')
    for (const raw of [row.input.request, plan.tasks[0].instruction, 'PLANNER_ORIGINAL {plan}',
      'Author work 原文 {work}', 'Original author description 原文 {description}', 'Original world 原文 {world}'].sort((a, b) => b.length - a.length)) own = own.split(raw).join('')
    if (locale !== 'zh-CN') expect(own).not.toMatch(/\p{Script=Han}/u)
    expect(await snapshot()).toEqual(before)
    const frozen = JSON.stringify(candidate)
    setLang(locale === 'de' ? 'it' : 'de')
    const again = await restoreMasterAgentCandidatesV1({ scope: row.input.scope, runId: run.runId })
    expect(JSON.stringify(again.candidates[0])).toBe(frozen); expect(transport).toHaveBeenCalledOnce()
  }
})
