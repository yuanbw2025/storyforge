import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMasterCopilot, type MasterCopilotController } from '../../src/components/agent/useMasterCopilot'
import HistoryFailure from '../../src/components/history/HistoryFailure'
import * as conversations from '../../src/lib/agent/conversations'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { HistoryGuardErrorV1 } from '../../src/lib/history/guard-errors'
import { HISTORY_ERROR_CATALOGS } from '../../src/i18n/history-errors'
import { displayHistoryUI } from '../../src/i18n/history-ui'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { changeLanguage, setLang } from '../../src/i18n'
import type { Project } from '../../src/lib/types'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: ReturnType<typeof createRoot>, host: HTMLDivElement, current: MasterCopilotController | null
function Harness({ project }: { project: Project }) {
  current = useMasterCopilot({ project, worldGroupId: null, historyAuthoring: true })
  return current.error ? <HistoryFailure failure={{ cause: current.errorCause ?? current.error, fallback: 'operationFailed' }} /> : null
}
async function settled(check: () => void) {
  let last: unknown
  for (let attempt = 0; attempt < 100; attempt++) {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)) })
    try { check(); return } catch (error) { last = error }
  }
  throw last
}
async function snapshot() { return JSON.stringify(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))) }
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  await db.delete(); await db.open(); current = null
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('ERROR_CAUSE_TEST_FORBIDS_NETWORK') }))
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  current = null; db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
it.each(SUPPORTED_LOCALES.flatMap(locale => (['world', 'work'] as const).map(owner => ({ locale, owner }))))('$locale/$owner keeps the real failure cause through language switching, preserves legacy messages, and clears it at a new owner', async ({ locale, owner }) => {
  const project = async () => {
    const f = await seedCurrentWorkspace('Author 原文 workspace', { purpose: owner === 'world' ? 'world-engine' : 'independent-work' })
    if (owner === 'world') { await db.projects.update(f.scope.projectId, { activeWorkId: null }); await db.works.delete(f.scope.workId) }
    return (await db.projects.get(f.scope.projectId))!
  }
  const first = await project(), cause = new HistoryGuardErrorV1('textOriginalChanged')
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
  const read = vi.spyOn(conversations, 'readAgentEvents').mockRejectedValueOnce(cause)
  await changeLanguage(locale)
  await act(async () => root.render(<Harness project={first} />))
  await settled(() => { expect(current?.loading).toBe(false); expect(current?.errorCause).toBe(cause) })
  expect(current?.error).toBe(cause.message)
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(HISTORY_ERROR_CATALOGS[locale].textOriginalChanged)
  expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  const before = await snapshot(), reads = read.mock.calls.length
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  expect(current?.errorCause).toBe(cause); expect(current?.error).toBe(cause.message)
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(HISTORY_ERROR_CATALOGS[next].textOriginalChanged)
  expect(read).toHaveBeenCalledTimes(reads); expect(await snapshot()).toBe(before)

  let second!: Project
  await act(async () => { second = await project() })
  const external = new Error(cause.message)
  read.mockRejectedValueOnce(external)
  await act(async () => root.render(<Harness project={second} />))
  await settled(() => { expect(current?.loading).toBe(false); expect(current?.errorCause).toBe(external) })
  expect(host.querySelector('[role=alert] p')?.textContent).toBe(displayHistoryUI(next, 'operationFailed'))
  expect(host.querySelector('[data-i18n-original-diagnostic=history]')?.textContent).toBe(external.message)
  expect(host.querySelector('details')?.open).toBe(false)

  let third!: Project
  await act(async () => { third = await project() })
  await act(async () => root.render(<Harness project={third} />))
  await settled(() => { expect(current?.loading).toBe(false); expect(current?.error).toBeNull() })
  expect(current?.errorCause).toBeUndefined(); expect(host.querySelector('[role=alert]')).toBeNull()
  expect(log.mock.calls).toEqual([['[master-copilot] load failed', cause], ['[master-copilot] load failed', external]])
  expect(await db.agentRuns.count()).toBe(0)
  if (owner === 'world') expect(await db.works.count()).toBe(0)
})
