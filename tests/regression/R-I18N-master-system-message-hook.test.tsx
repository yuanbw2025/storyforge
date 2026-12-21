import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMasterCopilot, type MasterCopilotController } from '../../src/components/agent/useMasterCopilot'
import { useTranslation, changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { masterMessageViewV1 } from '../../src/i18n/master-message-presentation'
import { displayMasterUI } from '../../src/i18n/master-ui'
import { MasterUIErrorV1 } from '../../src/i18n/master-ui-errors'
import MasterFailure from '../../src/components/agent/MasterFailure'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import * as conversations from '../../src/lib/agent/conversations'
import { ensureAgentWelcomeV1, WORLD_HISTORY_MASTER_PURPOSE_V1, MASTER_AUTHOR_CONVERSATION_PURPOSE } from '../../src/lib/agent/conversation-channel'
import * as orchestrator from '../../src/lib/agent/orchestrator'
import type { Project } from '../../src/lib/types'
import legacy from '../fixtures/i18n/master-system-messages-legacy-v1.json'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>, current: MasterCopilotController | undefined
function Harness({ project }: { project: Project }) {
  current = useMasterCopilot({ project, worldGroupId: null, historyAuthoring: project.workspacePurpose === 'world-engine' })
  const { lang } = useTranslation(), message = current.events.filter(event => event.kind === 'message' && event.role === 'assistant').slice(-1)[0]
  return <>{message && <p data-system-text>{masterMessageViewV1(lang, message).body}</p>}{current.error && <MasterFailure error={current.error} cause={current.errorCause} />}</>
}
async function settled(check: () => void) {
  let last: unknown
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
    try { check(); return } catch (cause) { last = cause }
  }
  throw last
}
async function snapshot() { return JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))) }
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open(); current = undefined
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('SYSTEM_MESSAGE_HOOK_FORBIDS_NETWORK') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
it.each(['world', 'work'] as const)('serializes concurrent %s welcomes without replacing an existing message', async owner => {
  const f = await seedCurrentWorkspace('Concurrent panels', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  const { projectId, worldId } = f.scope
  if (owner === 'world') { await db.projects.update(projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
  const scope = owner === 'world' ? { projectId, worldId } : f.scope
  const purpose = owner === 'world' ? WORLD_HISTORY_MASTER_PURPOSE_V1 : MASTER_AUTHOR_CONVERSATION_PURPOSE
  const conversation = await conversations.getOrCreateAgentConversation({ projectId, scope, purpose, worldGroupId: null })
  const input = { projectId, scope, conversationId: conversation.id! }
  await Promise.all(['first', 'second'].map(content => ensureAgentWelcomeV1({ ...input, content })))
  const rows = await conversations.readAgentEvents(input.conversationId, scope)
  expect(rows).toHaveLength(1)
  expect(rows[0]).toMatchObject({ kind: 'message', role: 'assistant', sequence: 1 })
  expect(['first', 'second']).toContain(rows[0].content)
  await conversations.appendAgentEvent({ ...input, role: 'user', kind: 'message', content: 'original' })
  const before = await snapshot()
  await ensureAgentWelcomeV1({ ...input, content: 'late' })
  expect(await snapshot()).toBe(before)
  expect(await db.agentRuns.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner persists a native welcome through the real Hook and re-renders without reading or mutating saved records', async ({ locale, owner }) => {
  const f = await seedCurrentWorkspace('Original 原文', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
  if (owner === 'world') { await db.projects.update(f.scope.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
  const project = (await db.projects.get(f.scope.projectId))!, read = vi.spyOn(conversations, 'readAgentEvents')
  await act(async () => { await changeLanguage(locale); root.render(<Harness project={project} />) })
  await settled(() => { expect(current?.loading).toBe(false); expect(host.querySelector('[data-system-text]')?.textContent).toBe(displayMasterUI(locale, 'systemWelcome')) })
  expect(current!.events).toHaveLength(1)
  const event = current!.events[0], before = await snapshot(), reads = read.mock.calls.length
  expect(event.content).toBe(displayMasterUI(locale, 'systemWelcome'))
  expect(JSON.parse(event.payload).ownedText).toMatchObject({ version: 1, locale })
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('[data-system-text]')?.textContent).toBe(displayMasterUI(next, 'systemWelcome'))
  expect(current!.events[0]).toBe(event); expect(read).toHaveBeenCalledTimes(reads); expect(await snapshot()).toBe(before)
  expect(await db.agentRuns.count()).toBe(0); if (owner === 'world') expect(await db.works.count()).toBe(0)
})
it.each(SUPPORTED_LOCALES)('%s captures stop/timeout event language while displaying current-language recovery and preserving original requests without retry', async locale => {
  const f = await seedCurrentWorkspace('Request 原文'), project = (await db.projects.get(f.scope.projectId))!
  const complete = vi.spyOn(orchestrator, 'createMasterAgentPlan').mockImplementation(input => new Promise((_, reject) => input.signal!.addEventListener('abort', () => reject(new DOMException('Synthetic abort', 'AbortError')), { once: true })))
  const timers = vi.spyOn(globalThis, 'setTimeout'), read = vi.spyOn(conversations, 'readAgentEvents')
  await act(async () => { await changeLanguage(locale); root.render(<Harness project={project} />) })
  await settled(() => expect(current?.loading).toBe(false))
  for (const mode of ['stop', 'timeout'] as const) {
    await act(async () => { await changeLanguage(locale) })
    const timerStart = timers.mock.calls.length, callCount = complete.mock.calls.length
    let running!: Promise<void>
    await act(async () => { running = current!.submitRequest('Exact author 原文 {request}', { planningOnly: true }) })
    await settled(() => expect(complete).toHaveBeenCalledTimes(callCount + 1))
    expect(complete.mock.lastCall?.[0].instructionLocale).toBe(locale)
    const before = await snapshot(), reads = read.mock.calls.length
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    await act(async () => { await changeLanguage(next) })
    expect(await snapshot()).toBe(before); expect(read).toHaveBeenCalledTimes(reads); expect(complete).toHaveBeenCalledTimes(callCount + 1)
    if (mode === 'stop') await act(async () => current!.stop())
    else {
      const timeout = timers.mock.calls.slice(timerStart).find(call => call[1] === 90_000)?.[0]
      if (typeof timeout !== 'function') throw Error('Planning timeout was not scheduled')
      await act(async () => timeout())
    }
    await act(async () => { await running })
    await settled(() => expect(current?.busy).toBe(false))
    const key = mode === 'stop' ? 'systemStopped' : 'systemPlanningTimeout'
    expect(host.querySelector('[data-system-text]')?.textContent).toBe(displayMasterUI(next, key))
    const message = current!.events.filter(event => event.kind === 'message' && event.role === 'assistant').slice(-1)[0]!
    expect(message.content).toBe(displayMasterUI(locale, key)); expect(JSON.parse(message.payload).ownedText.locale).toBe(locale)
    expect(current!.events.filter(event => event.role === 'user').slice(-1)[0]?.content).toBe('Exact author 原文 {request}')
    if (mode === 'timeout') {
      expect(current!.error).toBe(legacy.messages.systemPlanningTimeout.text); expect(current!.errorCause).toBeInstanceOf(MasterUIErrorV1)
      expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayMasterUI(next, key))
    }
    expect(complete).toHaveBeenCalledTimes(callCount + 1)
  }
  expect(await db.agentRuns.count()).toBe(0); expect(await db.chapters.count()).toBe(0)
})
