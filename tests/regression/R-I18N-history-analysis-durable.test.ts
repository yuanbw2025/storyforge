import { beforeEach, afterEach, beforeAll, expect, it, vi } from 'vitest'
import gold from '../fixtures/i18n/history-analysis-legacy-v1.json'
import { AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1 } from '../../src/lib/agent/execution-binding'
import { db } from '../../src/lib/db/schema'
import { seedHistoryAnalysisI18n, nativeHistoryAnalysisResult } from '../helpers/history-analysis-i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { prepareHistoryAnalysisLocale, HISTORY_ANALYSIS_SOURCE_HASH } from '../../src/i18n/history-analysis'
import { changeLanguage, setLang } from '../../src/i18n'
import { usePromptStore } from '../../src/stores/prompt'
import { generateHistoryAgentCandidateV1, adoptHistoryAgentCandidateV1, readPendingHistoryAgentCandidateV1, readRecoverableHistoryAgentRunV1, rejectHistoryAgentCandidateV1, abandonHistoryAgentRunV1 } from '../../src/lib/agent/run/history-agent-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { canonicalStringify, hashCanonicalValue } from '../../src/lib/agent/run/hash'
import * as analysisLocale from '../../src/i18n/history-analysis'

beforeAll(async () => { await Promise.all([import('../../src/lib/export/runtime-export-integrity'), import('../../src/lib/world-engine/source-receipt'), import('../../src/lib/work-cover/backup')]) })
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_REAL_MODEL_IN_HISTORY_ANALYSIS_DURABLE') }))
  await db.delete(); await db.open(); usePromptStore.setState({ templates: [], loaded: false, initializationIssue: null })
})
afterEach(() => { expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close(); usePromptStore.setState({ templates: [], loaded: false }); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks() })
it('keeps all four actual independently captured legacy messages, candidates, hashes and contracts while current UI is foreign', async () => {
  const f = await seedHistoryAnalysisI18n()
  await changeLanguage('es')
  // The frozen fixture retains its original tool schema. Current runs use the
  // registered v25 pair, while every other field must match the legacy run.
  const current = AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1.find(pair => pair.version === 'agent-read-tools-v25-no-token-quotas-v1')!
  expect(current).toBeDefined()
  const generated = []
  for (const row of gold.durable) {
    const out = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: row.mode as 'consult' | 'storm', targetKind: row.kind as 'event' | 'keyword', targetId: row.kind === 'event' ? f.eventId : f.keywordId,
      runAI: async messages => { expect(messages).toEqual(row.messages); return row.raw } })
    expect(out.candidate).toEqual(row.candidate)
    for (const binding of row.contract.executionBindings) {
      expect(AGENT_TOOL_SCHEMA_BINDING_HISTORY_V1).toContainEqual({ version: binding.toolSchemaVersion, hash: binding.toolSchemaHash })
    }
    expect(out.snapshot.contract).toEqual({ ...row.contract, executionBindings: row.contract.executionBindings.map(binding => ({
      ...binding, toolSchemaVersion: current.version, toolSchemaHash: current.hash,
    })) })
    expect(Object.prototype.hasOwnProperty.call(out.candidate.request, 'instructionLocale')).toBe(false)
    expect(out.snapshot.contract.version).toBe(1)
    if (out.snapshot.contract.version === 1) expect(out.snapshot.contract.executionBindings![0].instructionLocale).toBeUndefined()
    generated.push(out)
  }
  await changeLanguage('de')
  for (const out of generated) {
    expect((await readPendingHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: out.candidate.request.mode, targetKind: out.candidate.request.targetKind, targetId: out.candidate.request.targetId }))!.candidate).toEqual(out.candidate)
    expect((await adoptHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id })).snapshot.projection.state).toBe('completed')
  }
})
const flows = SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).flatMap(owner => (['consult', 'storm'] as const).flatMap(mode => (['event', 'keyword'] as const).map(kind => ({ locale, owner, mode, kind })))))
it.each(flows)('$locale/$owner/$mode/$kind freezes complete native packets and strict titles through recovery, display switching and field-limited adoption', async ({ locale, owner, mode, kind }) => {
  const f = await seedHistoryAnalysisI18n(owner)
  await prepareHistoryAnalysisLocale(locale)
  const before = { histories: await db.histories.toArray(), events: await db.historicalTimelineEvents.toArray(), keywords: await db.historicalKeywords.toArray(), works: await db.works.toArray() }
  const raw = nativeHistoryAnalysisResult(mode, locale), targetId = kind === 'event' ? f.eventId : f.keywordId
  const request = { scope: f.scope, worldGroupId: null, mode, targetKind: kind, targetId, locale }
  let calls = 0
  const out = await generateHistoryAgentCandidateV1({ ...request, runAI: async messages => {
    calls++
    const text = messages.map(message => message.content).join('\n')
    const original = gold.rows.find(row => row.mode === mode && row.kind === kind && row.variant === 'full')!.baseline
    for (const value of [original.history!.overview, original.history!.eraSystem, original.target.item.description, original.target.item.conceptNote, original.target.item[mode === 'consult' ? 'consultPrompt' : 'stormPrompt']]) expect(text).toContain(value)
    expect(text).not.toContain(original.target.item[mode === 'consult' ? 'stormPrompt' : 'consultPrompt'])
    let owned = text
    const strings = (v: unknown): string[] => typeof v === 'string' ? [v] : Array.isArray(v) ? v.flatMap(strings) : v && typeof v === 'object' ? Object.values(v).flatMap(strings) : []
    for (const value of strings(original).sort((a,b) => b.length-a.length)) if (value) owned = owned.split(value).join('')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    expect(messages.filter(message => message.role === 'system')).toHaveLength(1)
    await changeLanguage(locale === 'es' ? 'fr' : 'es')
    return raw
  } })
  expect(calls).toBe(1); expect(out.candidate.result).toBe(raw)
  expect(out.candidate.request.instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  expect(out.candidate.request.instructionSourceHash).toBe(locale === 'zh-CN' ? undefined : HISTORY_ANALYSIS_SOURCE_HASH)
  if (out.snapshot.contract.version !== 1) throw new Error('Expected history V1 contract')
  expect(out.snapshot.contract.executionBindings![0].instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  expect(await db.histories.toArray()).toEqual(before.histories); expect(await db.historicalTimelineEvents.toArray()).toEqual(before.events); expect(await db.historicalKeywords.toArray()).toEqual(before.keywords)
  expect((await readPendingHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode }))!.candidate).toEqual(out.candidate)
  expect(await readPendingHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: 999, mode })).toBeNull()
  const accepted = await adoptHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id })
  expect(accepted.snapshot.projection.state).toBe('completed'); expect(calls).toBe(1)
  const target = kind === 'event' ? await db.historicalTimelineEvents.get(targetId) : await db.historicalKeywords.get(targetId)
  expect(target![mode === 'consult' ? 'aiConsult' : 'aiBrainstorm']).toBe(raw)
  const old = kind === 'event' ? before.events[0] : before.keywords[0]
  for (const key of Object.keys(old)) if (key !== 'updatedAt') expect((target as unknown as Record<string, unknown>)[key]).toEqual((old as unknown as Record<string, unknown>)[key])
  expect(await db.histories.toArray()).toEqual(before.histories); expect(await db.works.toArray()).toEqual(before.works)
  if (owner === 'world') expect(await db.works.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES)('%s preserves source/template freshness and unknown-outcome boundaries without widening permissions or retrying a model', async locale => {
  const f = await seedHistoryAnalysisI18n('world'); await prepareHistoryAnalysisLocale(locale)
  const input = { scope: f.scope, worldGroupId: null, mode: 'consult' as const, targetKind: 'event' as const, targetId: f.eventId, locale }
  const runAI = vi.fn(async () => nativeHistoryAnalysisResult('consult', locale)), out = await generateHistoryAgentCandidateV1({ ...input, runAI })
  await db.histories.update(f.historyId, { overview: 'Author deliberately changed original 历史' })
  await changeLanguage(locale === 'de' ? 'en' : 'de')
  await expect(adoptHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id })).rejects.toThrow()
  expect(runAI).toHaveBeenCalledOnce(); expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBeUndefined()
  const unknown = new Error('Original unknown transport outcome 原始诊断')
  await expect(generateHistoryAgentCandidateV1({ ...input, runAI: async () => { throw unknown } })).rejects.toBe(unknown)
  const recoverable = await readRecoverableHistoryAgentRunV1({ scope: f.scope, worldGroupId: null, mode: 'consult' })
  expect(recoverable?.safeToResume).toBe(false)
  expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBeUndefined()
})
it.each(SUPPORTED_LOCALES)('%s keeps locale metadata in backup while imported nonportable history candidates stay cancelled and cannot authorize writes', async locale => {
  const f = await seedHistoryAnalysisI18n(), mode = 'storm' as const
  await prepareHistoryAnalysisLocale(locale)
  const out = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode, targetKind: 'keyword', targetId: f.keywordId, locale, runAI: async () => nativeHistoryAnalysisResult(mode, locale) })
  const backup = await exportProjectJSON(f.scope.projectId), hash = await hashCanonicalValue(backup), id = await importProjectJSON(backup)
  expect(await hashCanonicalValue(backup)).toBe(hash)
  const imported = (await db.agentRuns.where('projectId').equals(id).toArray()).find(run => run.contractJson.includes('world-origin.history-storm'))!
  expect(imported.status).toBe('cancelled'); expect(JSON.parse(imported.contractJson).executionBindings[0].instructionLocale).toBe(locale === 'zh-CN' ? undefined : locale)
  const project = (await db.projects.get(id))!, scope = { projectId: id, worldId: project.activeWorldId!, workId: project.activeWorkId! }
  expect(await readPendingHistoryAgentCandidateV1({ scope, worldGroupId: null, mode })).toBeNull()
  await expect(adoptHistoryAgentCandidateV1({ scope, runId: imported.id! })).rejects.toThrow()
  expect((await readAgentRunV1(f.scope, out.snapshot.run.id)).run.contractHash).toBe(out.snapshot.run.contractHash)
  expect((await rejectHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id })).projection.state).toBe('cancelled')
})
it.each([null, '', 'en-US', 'unknown', 1, {}, []])('rejects unsupported explicit locale %j before reading sources or creating runs', async invalid => {
  const f = await seedHistoryAnalysisI18n(), runAI = vi.fn()
  await expect(generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: 'consult', targetKind: 'event', targetId: f.eventId, locale: invalid as LangCode, runAI })).rejects.toThrow()
  expect(runAI).not.toHaveBeenCalled(); expect(await db.agentRuns.count()).toBe(0)
})
it('rejects contract language tampering independently of candidate/receipt hashes', async () => {
  const f = await seedHistoryAnalysisI18n(); await prepareHistoryAnalysisLocale('fr')
  const out = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: 'consult', targetKind: 'event', targetId: f.eventId, locale: 'fr', runAI: async () => nativeHistoryAnalysisResult('consult', 'fr') })
  const changed = structuredClone(out.snapshot.contract)
  if (changed.version !== 1) throw new Error('Expected history V1 contract')
  changed.executionBindings![0].instructionLocale = 'de'
  await db.agentRuns.update(out.snapshot.run.id, { contractJson: canonicalStringify(changed) })
  await expect(readAgentRunV1(f.scope, out.snapshot.run.id)).rejects.toThrow()
  expect((await db.historicalTimelineEvents.get(f.eventId))?.aiConsult).toBeUndefined()
})
it.each(SUPPORTED_LOCALES)('%s stops before Run creation or model dispatch when complete instruction resources are unavailable', async locale => {
  const f = await seedHistoryAnalysisI18n(), runAI = vi.fn(), cause = new Error('Synthetic instruction resource read failure')
  vi.spyOn(analysisLocale, 'prepareHistoryAnalysisLocale').mockRejectedValueOnce(cause)
  await expect(generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: 'consult', targetKind: 'event', targetId: f.eventId, locale, runAI })).rejects.toBe(cause)
  expect(runAI).not.toHaveBeenCalled(); expect(await db.agentRuns.count()).toBe(0); expect(await db.agentRunEvents.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES)('%s preserves candidate/run/confirmation records when resources cannot be read during restore or adoption, then recovers without another model request', async locale => {
  const f = await seedHistoryAnalysisI18n(); await prepareHistoryAnalysisLocale(locale)
  const runAI = vi.fn(async () => nativeHistoryAnalysisResult('consult', locale))
  const out = await generateHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: 'consult', targetKind: 'event', targetId: f.eventId, locale, runAI })
  const before = await Promise.all([db.agentRuns.toArray(), db.agentRunEvents.toArray(), db.agentRunCheckpoints.toArray(), db.historicalTimelineEvents.toArray()])
  const cause = new analysisLocale.HistoryAnalysisResourceError(locale, new Error('Synthetic resource read failure'))
  for (const action of [
    () => readPendingHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: 'consult' }),
    () => readRecoverableHistoryAgentRunV1({ scope: f.scope, worldGroupId: null, mode: 'consult' }),
    () => adoptHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id }),
    () => abandonHistoryAgentRunV1({ scope: f.scope, runId: out.snapshot.run.id }),
  ]) {
    vi.spyOn(analysisLocale, 'prepareHistoryAnalysisLocale').mockRejectedValueOnce(cause)
    await expect(action()).rejects.toBe(cause)
    expect(await Promise.all([db.agentRuns.toArray(), db.agentRunEvents.toArray(), db.agentRunCheckpoints.toArray(), db.historicalTimelineEvents.toArray()])).toEqual(before)
    vi.restoreAllMocks()
  }
  // A later resource failure in freshness preparation must not create stale evidence.
  const actual = analysisLocale.prepareHistoryAnalysisLocale
  vi.spyOn(analysisLocale, 'prepareHistoryAnalysisLocale').mockImplementationOnce(actual).mockRejectedValueOnce(cause)
  await expect(adoptHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id })).rejects.toBe(cause)
  expect(await Promise.all([db.agentRuns.toArray(), db.agentRunEvents.toArray(), db.agentRunCheckpoints.toArray(), db.historicalTimelineEvents.toArray()])).toEqual(before)
  vi.restoreAllMocks()
  expect((await readPendingHistoryAgentCandidateV1({ scope: f.scope, worldGroupId: null, mode: 'consult' }))!.candidate).toEqual(out.candidate)
  expect((await adoptHistoryAgentCandidateV1({ scope: f.scope, runId: out.snapshot.run.id })).snapshot.projection.state).toBe('completed')
  expect(runAI).toHaveBeenCalledOnce()
})
