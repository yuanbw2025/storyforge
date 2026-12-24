import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMasterCopilot, type MasterCopilotController } from '../../src/components/agent/useMasterCopilot'
import MasterMessageText from '../../src/components/agent/MasterMessageText'
import MasterFailure from '../../src/components/agent/MasterFailure'
import { masterMessageViewV1 } from '../../src/i18n/master-message-presentation'
import { MasterUIErrorV1 } from '../../src/i18n/master-ui-errors'
import { useTranslation, changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { db } from '../../src/lib/db/schema'
import * as recovery from '../../src/lib/agent/run/master-worldview-v2'
import * as conversations from '../../src/lib/agent/conversations'
import type { AgentAuthorChannelScopeV1 } from '../../src/lib/agent/conversation-channel'
import type { MasterCandidatePayload } from '../../src/lib/agent/orchestrator'
import type { Project } from '../../src/lib/types'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot>, host: HTMLDivElement, current: MasterCopilotController | undefined
function Harness({ project }: { project: Project }) {
  const { lang } = useTranslation(); current = useMasterCopilot({ project, worldGroupId: null, historyAuthoring: project.workspacePurpose === 'world-engine' })
  return <>{current.events.filter(event => event.kind === 'message' && event.role === 'assistant').map(event => <MasterMessageText key={event.id} view={masterMessageViewV1(lang, event)} />)}{current.error && <MasterFailure error={current.error} cause={current.errorCause} />}</>
}
async function settled(check: () => void) {
  let last: unknown
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
    try { check(); return } catch (cause) { last = cause }
  }
  throw last
}
async function snapshot(audit = true) { return JSON.stringify(await Promise.all(db.tables.filter(table => audit || !['agentEvents', 'agentConversations'].includes(table.name)).map(async table => [table.name, await table.toArray()]))) }
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open(); current = undefined
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('RUNTIME_HOOK_FORBIDS_NETWORK') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner refuses missing/unbound candidates with native state and persisted message presentation while preserving formal content', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original 原文 workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  if (owner === 'world') { await db.projects.update(f.scope.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
  const project = (await db.projects.get(f.scope.projectId))!, scope: AgentAuthorChannelScopeV1 = owner === 'world' ? { projectId: f.scope.projectId, worldId: f.scope.worldId } : f.scope
  const read = vi.spyOn(conversations, 'readAgentEvents')
  await act(async () => { await changeLanguage(locale); root.render(<Harness project={project} />) })
  await settled(() => expect(current?.loading).toBe(false))
  const protectedBefore = await snapshot(false)
  const kinds = owner === 'world' ? ['candidateMissingAfterSync'] as const : ['candidateMissingAfterSync', 'candidateHarnessMissing'] as const
  for (const kind of kinds) {
    await act(async () => { await changeLanguage(locale) })
    const payload: MasterCandidatePayload = { version: 1, taskId: 'synthetic-guard', agentId: 'character', skillId: 'character.create', label: 'Original 原文 label', contextSources: [], baseSnapshot: {} }
    const input = { projectId: scope.projectId, conversationId: current!.events[0].conversationId, kind: 'candidate' as const, content: 'Exact original candidate 原文 {value}', payload, scope }
    // World history's writer already forbids a candidate without its original
    // Run. Preserve that refusal; do not create a Run or Work to bypass it.
    const beforeAdmission = await snapshot()
    if (owner === 'world') {
      await expect(conversations.appendAgentEvent(input)).rejects.toThrow('World 历史候选及确认必须绑定原 Run。')
      expect(await snapshot()).toBe(beforeAdmission)
    }
    const event = owner === 'world' ? { ...current!.events[0], id: 10000, kind: 'candidate' as const, content: input.content, payload: JSON.stringify(payload) } : await conversations.appendAgentEvent(input)
    if (owner === 'work' && kind === 'candidateMissingAfterSync') await db.agentEvents.delete(event.id!)
    let result: unknown
    await act(async () => { result = await current!.rejectCandidate({ event, payload }) })
    expect(result).toBe(false)
    await settled(() => expect(current?.errorCause).toBeInstanceOf(MasterUIErrorV1))
    const cause = current!.errorCause as MasterUIErrorV1
    expect(cause.kind).toBe(kind)
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(locale, kind))
    const message = current!.events.filter(row => row.kind === 'message' && row.role === 'assistant').slice(-1)[0]!
    expect(JSON.parse(message.payload)).toMatchObject({ ownedText: { version: 1, locale }, harnessFailure: expect.any(Object) })
    expect(masterMessageViewV1(locale, message).body).not.toContain(cause.message)
    const diagnostic = [...host.querySelectorAll('[data-i18n-original-diagnostic=master-event]')].slice(-1)[0]
    expect(diagnostic?.textContent).toContain(cause.message)
    expect(diagnostic?.closest('details')?.open).toBe(false)
    expect(await snapshot(false)).toBe(protectedBefore)
    const beforeSwitch = await snapshot(), reads = read.mock.calls.length
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    await act(async () => { await changeLanguage(next) })
    expect(current!.errorCause).toBe(cause); expect(read).toHaveBeenCalledTimes(reads); expect(await snapshot()).toBe(beforeSwitch)
    expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(next, kind))
    const copy = host.cloneNode(true) as HTMLElement; copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
    if (next !== 'zh-CN') expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await db.agentRuns.count()).toBe(0)
  if (owner === 'world') expect(await db.works.count()).toBe(0)
})

async function openWorkspace(label: string) {
  const f = await seedCurrentWorkspace(label)
  const project = (await db.projects.get(f.scope.projectId))!
  await act(async () => root.render(<Harness project={project} />))
  await settled(() => expect(current?.loading).toBe(false))
  return project
}

it('reports a rejected recovery lookup without dispatching or writing to the conversation', async () => {
  const lookup = vi.spyOn(recovery, 'findResumableMasterAgentRunV1').mockResolvedValue(42)
  const run = vi.spyOn(recovery, 'runMasterWithWorldviewV2')
  await openWorkspace('Lookup')
  expect(current?.recoveryAvailable).toBe(true)
  const before = await snapshot()
  const cause = new DOMException('Read transaction failed', 'AbortError')
  lookup.mockRejectedValueOnce(cause)
  await act(async () => { await current!.resume() })
  expect(current?.errorCause).toBe(cause)
  expect(current?.busy).toBe(false)
  expect(current?.recoveryAvailable).toBe(true)
  expect(run).not.toHaveBeenCalled()
  expect(await snapshot()).toBe(before)
})

it.each(['switch', 'leave', 'stop'])('drops late recovery lookup after %s before dispatch', async action => {
  const lookup = vi.spyOn(recovery, 'findResumableMasterAgentRunV1').mockResolvedValueOnce(42)
  const run = vi.spyOn(recovery, 'runMasterWithWorldviewV2').mockRejectedValue(new Error('Unexpected dispatch'))
  await openWorkspace('Original')
  expect(current?.recoveryAvailable).toBe(true)
  let finish!: (id: number) => void
  const pending = new Promise<number>(resolve => { finish = resolve })
  lookup.mockReturnValueOnce(pending)
  let resuming!: Promise<void>
  await act(async () => { resuming = current!.resume() })
  if (action === 'switch') await openWorkspace('Other')
  if (action === 'leave') await act(async () => root.render(null))
  if (action === 'stop') await act(async () => current!.stop())
  const before = await snapshot()
  await act(async () => { finish(42); await resuming })
  expect(run).not.toHaveBeenCalled()
  expect(await snapshot()).toBe(before)
  if (action !== 'leave') {
    expect(current?.busy).toBe(false)
    expect(current?.error).toBeNull()
    expect(current?.recoveryAvailable).toBe(action === 'stop')
  }
})

it('serializes repeated clicks and dispatches one verified run for the original owner', async () => {
  const lookup = vi.spyOn(recovery, 'findResumableMasterAgentRunV1').mockResolvedValueOnce(42)
  const run = vi.spyOn(recovery, 'runMasterWithWorldviewV2')
  vi.mocked(recovery.runMasterWithWorldviewV2, { partial: true }).mockResolvedValue({ candidates: [] })
  const project = await openWorkspace('Resume')
  const before = await snapshot(false)
  const resume = current!.resume
  lookup.mockResolvedValueOnce(42)
  await act(async () => { await Promise.all([resume(), resume()]) })
  await settled(() => expect(current?.events).toHaveLength(2))
  expect(lookup).toHaveBeenCalledTimes(3) // initial, one author action, final readback
  expect(run).toHaveBeenCalledTimes(1)
  expect(run.mock.calls[0][0]).toMatchObject({ runId: 42, scope: { projectId: project.id, workId: project.activeWorkId } })
  expect(current?.busy).toBe(false)
  expect(current?.error).toBeNull()
  expect(current?.recoveryAvailable).toBe(false)
  expect(await snapshot(false)).toBe(before)
})

it.each(['message', 'readback'])('handles a failed %s after completion without dispatching again or recording a false run failure', async failure => {
  const lookup = vi.spyOn(recovery, 'findResumableMasterAgentRunV1').mockResolvedValueOnce(42).mockResolvedValueOnce(42)
  const run = vi.spyOn(recovery, 'runMasterWithWorldviewV2')
  vi.mocked(recovery.runMasterWithWorldviewV2, { partial: true }).mockResolvedValue({ candidates: [] })
  await openWorkspace('Readback')
  const before = await snapshot(false)
  const cause = new Error('Local readback unavailable')
  const append = vi.spyOn(conversations, 'appendAgentEvent')
  if (failure === 'message') append.mockRejectedValueOnce(cause)
  else lookup.mockRejectedValueOnce(cause)
  await act(async () => { await current!.resume() })
  expect(run).toHaveBeenCalledTimes(1)
  expect(append).toHaveBeenCalledTimes(1)
  expect(current?.busy).toBe(false)
  expect(current?.errorCause).toBe(cause)
  expect(current?.recoveryAvailable).toBe(false)
  expect(await snapshot(false)).toBe(before)
})
