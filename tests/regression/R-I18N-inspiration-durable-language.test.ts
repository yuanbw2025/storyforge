import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { createMasterAgentPlan } from '../../src/lib/agent/orchestrator'
import { getOrCreateAgentConversation } from '../../src/lib/agent/conversations'
import { runDurableMasterAgentPlanV1, restoreMasterAgentCandidatesV1, parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { isInspirationPreparationMode } from '../../src/lib/inspiration/preparation'
import { INSPIRATION_PREPARATION_MODULES } from '../../src/lib/inspiration/preparation-contract'
import { usePromptStore } from '../../src/stores/prompt'
import { db } from '../../src/lib/db/schema'
import type { ChatMessage } from '../../src/lib/types'
import { INSPIRATION_I18N_MODES, inspirationFixtureResultV1, restoreInspirationI18NFixtureV1 } from '../helpers/inspiration-i18n-fixture'

prepareLanguageSwitches(['de', 'fr', 'it', 'es'])

beforeEach(() => { vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); vi.spyOn(Date, 'now').mockReturnValue(1900000000000) })
afterEach(() => { db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/'); usePromptStore.setState({ templates: [], loaded: false }); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs() })

it.each(SUPPORTED_LOCALES)('%s binds all seven real durable requests to their actual wire evidence and restores without resending or adopting', async locale => {
  for (const mode of INSPIRATION_I18N_MODES) {
    const fixture = await restoreInspirationI18NFixtureV1(mode), scope = fixture.row.input.scope
    const preparation = isInspirationPreparationMode(mode), request = preparation
      ? `inspirationPreparationMode=${mode}\nAuthor request 原文 {request} 😀` : 'Author request 原文 {request} 😀'
    const moduleKey = preparation ? INSPIRATION_PREPARATION_MODULES[mode] : mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
    const output = inspirationFixtureResultV1(mode), sourceTables = ['works', 'worlds', 'worldviews', 'characters', 'storyCores', 'inspirationWorkspaces']
    const snapshot = () => Promise.all(sourceTables.map(async name => [name, await db.table(name).toArray()]))
    const before = await snapshot()
    let observed: ChatMessage[] = []
    const transport = vi.fn(async (url: RequestInfo | URL, init?: RequestInit) => {
      expect(String(url)).toMatch(/^https:\/\/allocation\.invalid\/v1\//); expect(init?.method).toBe('POST')
      observed = structuredClone(JSON.parse(String(init?.body)).messages)
      return Response.json({ choices: [{ message: { content: JSON.stringify(output) } }], usage: { prompt_tokens: 1000, completion_tokens: 200, total_tokens: 1200 } })
    })
    vi.stubGlobal('fetch', transport)
    const plan = await createMasterAgentPlan({ projectId: scope.projectId, scope, worldGroupId: null, request, instructionLocale: locale,
      pinnedTask: { agentId: 'inspiration', skillId: preparation ? 'inspiration.prepare' : 'inspiration.reverse', instruction: request,
        inspirationFragmentIds: ['selected'], ...(preparation ? { promptExecution: { version: 1 as const, moduleKey } } : {}) } })
    expect(plan.tasks[0].promptExecution?.moduleKey).toBe(moduleKey)
    expect(parseMasterAgentPlanV1(plan)).toEqual(plan)
    if (!preparation && locale !== 'zh-CN') expect(plan.tasks[0].instruction.replace('Author request 原文 {request} 😀', '')).not.toMatch(/\p{Script=Han}/u)
    const wrong = structuredClone(plan); wrong.tasks[0].promptExecution!.moduleKey = moduleKey === 'inspiration.reverse' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
    expect(() => parseMasterAgentPlanV1(wrong)).toThrow()
    const conversation = await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, purpose: 'master-authoring' })
    setLang(locale === 'fr' ? 'de' : 'fr')
    const run = await runDurableMasterAgentPlanV1({ scope, worldGroupId: null, conversationId: conversation.id!, plan, budget: new AgentTeamBudgetTracker('balanced') })
    const restored = await restoreMasterAgentCandidatesV1({ scope, runId: run.runId })
    expect(transport).toHaveBeenCalledOnce(); expect(restored.candidates).toHaveLength(1)
    const candidate = restored.candidates[0], saved = JSON.stringify(candidate)
    expect(candidate.payload.mode).toBe(mode)
    expect(candidate.payload.label).toBe(displayMasterUI(locale, preparation ? 'inspirationPreparationCandidate' : 'inspirationReverseCandidate'))
    expect(candidate.payload.promptExecutionEvidence?.renderedPromptHash).toBe(await hashCanonicalValue(observed))
    let owned = observed.map(message => message.content).join('\n')
    for (const raw of fixture.rawAuthorLeaves) owned = owned.split(raw).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    expect(owned).not.toContain('primaryWorldIndex'); expect(await snapshot()).toEqual(before)
    setLang(locale === 'es' ? 'it' : 'es')
    const again = await restoreMasterAgentCandidatesV1({ scope, runId: run.runId })
    expect(JSON.stringify(again.candidates[0])).toBe(saved); expect(transport).toHaveBeenCalledOnce(); expect(await snapshot()).toEqual(before)
  }
})
