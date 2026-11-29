import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { useHistoryStore } from '../../src/stores/project-singletons'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { prepareHistoryTextCopilotV1, assertHistoryTextCandidateReadyV1, adoptRestoredHistoryTextCandidateV1 } from '../../src/lib/agent/history-text-copilot'
import { HistoryGuardErrorV1 } from '../../src/lib/history/guard-errors'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { HISTORY_ERROR_CATALOGS } from '../../src/i18n/history-errors'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { usePromptStore } from '../../src/stores/prompt'

beforeEach(async () => {
  await db.delete(); await db.open(); usePromptStore.setState({ templates: [], loaded: false })
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('TEXT_ADOPTION_ERRORS_FORBID_NETWORK') }))
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); vi.unstubAllGlobals(); usePromptStore.setState({ templates: [], loaded: false }); db.close() })
async function snapshot() { return Promise.all(db.tables.map(async table => [table.name, await table.toArray()])) }
it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner keeps stale original/candidate bytes and has native errors through readiness and atomic adoption', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Author 原文 workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const world = { projectId: f.scope.projectId, worldId: f.scope.worldId }
  if (owner === 'world') { await db.projects.update(world.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
  const origin = owner === 'world' ? { version: 1 as const, kind: 'world' as const, scope: world } : { version: 1 as const, kind: 'work' as const, scope: f.scope }
  const selection = { kind: 'partition' as const, worldGroupId: null }
  await useHistoryStore.getState().saveForHistoryAuthorV1({ origin, selection, patch: { overview: 'Author 原文 overview\r\n  ', eraSystem: 'Author 原文 calendar $&' } })
  const runAI = vi.fn(async () => { throw Error('NO_MODEL_DISPATCH') })
  const prepared = await prepareHistoryTextCopilotV1({ projectId: world.projectId, scope: origin.scope, worldGroupId: null, request: { field: 'joint', mode: 'rewrite' }, authorRequest: 'Keep author text 原文', locale }, { runAI })
  const draft = JSON.stringify({ version: 1, values: { overview: 'Candidate 原文 👩🏽‍🚀\r\n  ', eraSystem: 'Candidate calendar $&' }, selectedFields: ['overview'] })
  const input = { scope: origin.scope, worldGroupId: null, snapshot: prepared.snapshot, draft }, originalInput = structuredClone(input)
  await useHistoryStore.getState().saveForHistoryAuthorV1({ origin, selection, patch: { overview: 'Author 后续 edit 👩🏽‍🚀\r\n  ' } })
  const before = await snapshot()
  for (const action of [() => assertHistoryTextCandidateReadyV1(input), () => adoptRestoredHistoryTextCandidateV1(input)]) {
    let caught: unknown
    try { await action() } catch (cause) { caught = cause }
    expect(caught).toBeInstanceOf(HistoryGuardErrorV1)
    const error = caught as HistoryGuardErrorV1
    expect(error.kind).toBe('textOriginalChanged')
    expect(error.message).toBe('[HistoryText] 原历史内容已变化，候选保留，请重新对照。')
    expect(historyUIFailureText(locale, { cause: error, fallback: 'agentAdoptionFailed' })).toBe(HISTORY_ERROR_CATALOGS[locale].textOriginalChanged)
    expect(historyUIOriginalDiagnostic({ cause: error, fallback: 'agentAdoptionFailed' })).toBeUndefined()
    expect(input).toEqual(originalInput); expect(await snapshot()).toEqual(before)
  }
  expect((await db.histories.toArray())[0]).toMatchObject({ overview: 'Author 后续 edit 👩🏽‍🚀\r\n  ', eraSystem: 'Author 原文 calendar $&' })
  expect(await db.histories.count()).toBe(1); expect(await db.agentRuns.count()).toBe(0); expect(runAI).not.toHaveBeenCalled()
  if (owner === 'world') expect(await db.works.count()).toBe(0)
})
