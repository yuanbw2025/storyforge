import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { changeLanguage, setLang } from '../../src/i18n'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { ProjectCopyDiagnosticError, ProjectCopyFragment, joinProjectCopyMessages, ProjectCopyText } from '../../src/i18n/project-copy-value'
import { projectCopyDiagnosticTransferV1 } from '../../src/i18n/project-copy-transfer'
import { preserveProjectUiMessage, renderProjectUiMessage } from '../../src/i18n/project-message-state'
import { db } from '../../src/lib/db/schema'
import { seedConfirmedNarrativeDomainV1 } from '../helpers/narrative-domain-fixture'
import { projectNarrativeDomainsV1, narrativeProjectionGapMessageV1 } from '../../src/lib/world-engine/narrative-domain-projection'
import { NarrativeContractErrorV1, objectV1, textV1 } from '../../src/lib/narrative-domain/json'
import { compileNarrativeReleaseInWorkerV1 } from '../../src/lib/world-engine/narrative-release-worker'
import { createNarrativeCompilationTaskV1, listNarrativeCompilationTasksV1, readNarrativeCompilationTaskV1 } from '../../src/lib/world-engine/narrative-compilation-task'
import { createAgentRunV1 } from '../../src/lib/agent/run/event-store'
import NarrativeCompilationPanel from '../../src/components/world-engine/NarrativeCompilationPanel'

const author = 'Author 原文 {keep} 😀', originalUrl = location.href, priorAct = Reflect.get(globalThis, 'IS_REACT_ACT_ENVIRONMENT')
let root: ReturnType<typeof createRoot> | undefined, host: HTMLDivElement | undefined
beforeEach(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(1_900_000_000_000)
  history.replaceState(null, '', '/?i18nPreview=1'); await db.delete(); await db.open(); await changeLanguage('en')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_OR_MODEL') }))
})
afterEach(async () => {
  if (root) await act(async () => root!.unmount()); host?.remove(); root = undefined; host = undefined
  if (priorAct === undefined) Reflect.deleteProperty(globalThis, 'IS_REACT_ACT_ENVIRONMENT'); else Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', priorAct)
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close(); vi.useRealTimers()
  setLang('zh-CN'); history.replaceState(null, '', originalUrl)
})

describe('native projection diagnostics', () => {
  const locales = ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const
  let input: Awaited<ReturnType<typeof seedConfirmedNarrativeDomainV1>>['input']

  beforeEach(async () => {
    input = (await seedConfirmedNarrativeDomainV1()).input
    await Promise.all(locales.map(prepareProjectCopyLocale))
  })

  it('retains native gap identities in memory while canonical projection JSON and author rows remain unchanged', async () => {
    const before = await db.characters.toArray()
    const projection = await projectNarrativeDomainsV1(input), raw = JSON.stringify(projection)
    const gap = projection.coverage.gaps.find(gap => gap.code === 'review-required')!
    expect(gap).toBeDefined(); expect(Object.keys(gap)).toEqual(['sourceKey', 'table', 'code', 'detail'])
    const message = narrativeProjectionGapMessageV1(gap)
    expect(message).toBeInstanceOf(ProjectCopyFragment); expect(String(message)).toBe(gap.detail)
    const joined = joinProjectCopyMessages([message, message], new ProjectCopyText('/source_a1ca30adcc8772803d4eeba8', '；'))
    const error = new ProjectCopyDiagnosticError(joined)
    for (const locale of locales) {
      const text = error.formatNative(locale)
      if (locale === 'zh-CN') expect(text).toBe(gap.detail + '；' + gap.detail)
      else expect(text).not.toMatch(/\p{Script=Han}/u)
    }
    expect(JSON.stringify(projection)).toBe(raw)
    expect(await db.characters.toArray()).toEqual(before)
  })
})

function transport(frame?: unknown) {
  const state = { posts: 0, terminated: 0, payload: undefined as unknown }
  class WireWorker {
    onmessage: ((event: MessageEvent) => void) | null = null
    onerror: (() => void) | null = null
    onmessageerror: (() => void) | null = null
    postMessage(value: unknown) { state.posts++; state.payload = structuredClone(value); if (frame) queueMicrotask(() => this.onmessage?.({ data: structuredClone(frame) } as MessageEvent)) }
    terminate() { state.terminated++ }
  }
  vi.stubGlobal('Worker', WireWorker)
  return state
}
async function capturedInput() {
  const source = await seedConfirmedNarrativeDomainV1(), fixture = { ...source, actorId: source.ids.a }
  const task = await createNarrativeCompilationTaskV1({ scope: fixture.scope, selectedTables: ['characters'], includeWorkSources: true })
  return { fixture, task, input: task.checkpoint.input }
}

it('restores a structured-cloned compiler failure through the real main-thread adapter and switches its UI text without redispatch', async () => {
  const { fixture, input } = await capturedInput(), before = await db.characters.get(fixture.actorId), rawInput = JSON.stringify(input)
  let typed: NarrativeContractErrorV1 | undefined
  try { objectV1({ value: textV1 })({ extra: author }, 'payload') } catch (error) { typed = error as NarrativeContractErrorV1 }
  const wire = transport({ status: 'failed', error: typed!.message, diagnostic: projectCopyDiagnosticTransferV1(typed) })
  const failure = await compileNarrativeReleaseInWorkerV1(input).catch(error => error as Error)
  expect(failure).toBeInstanceOf(ProjectCopyDiagnosticError)
  const error = failure as ProjectCopyDiagnosticError, raw = '[narrative-worker] ' + typed!.message
  expect(error.message).toBe(raw); expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  const display = renderProjectUiMessage(preserveProjectUiMessage(error, raw))
  const english = display(); await changeLanguage('fr'); expect(display()).not.toBe(english)
  expect(error.message).toBe(raw); expect(wire.posts).toBe(1); expect(wire.terminated).toBe(1)
  expect(JSON.stringify(input)).toBe(rawInput); expect((wire.payload as { input: unknown }).input).toEqual(input)
  expect(await db.characters.get(fixture.actorId)).toEqual(before)
})

it('rejects mismatched transfer metadata and retains old untagged worker diagnostics without retries', async () => {
  const { input } = await capturedInput()
  const tagged = new ProjectCopyDiagnosticError(new ProjectCopyText('/source_8623b40f1fbf6747910d5ced', '后台编译失败'))
  const bad = transport({ status: 'failed', error: 'different bytes', diagnostic: projectCopyDiagnosticTransferV1(tagged) })
  const rejected = await compileNarrativeReleaseInWorkerV1(input).catch(error => error as Error)
  expect(rejected).toHaveProperty('message', '[narrative-worker] 无法传输编译结果')
  expect((rejected as ProjectCopyDiagnosticError).formatNative('en')).not.toMatch(/\p{Script=Han}/u)
  expect(bad.posts).toBe(1); expect(bad.terminated).toBe(1)
  const old = transport({ status: 'failed', error: author })
  await expect(compileNarrativeReleaseInWorkerV1(input)).rejects.toThrow('[narrative-worker] ' + author)
  expect(old.posts).toBe(1); expect(old.terminated).toBe(1)
})

it('keeps DOMException cancellation behavior and a native message without a second worker call', async () => {
  const { input } = await capturedInput(), wire = transport(), controller = new AbortController()
  const pending = compileNarrativeReleaseInWorkerV1(input, { signal: controller.signal }).catch(error => error as Error)
  await vi.waitFor(() => expect(wire.posts).toBe(1)); controller.abort()
  const failure = await pending
  const legacy = new DOMException('叙事世界编译已取消，原封存保留', 'AbortError')
  expect(failure).toBeInstanceOf(DOMException); expect(failure).toHaveProperty('name', 'AbortError')
  expect((failure as DOMException).code).toBe(legacy.code)
  expect(String(failure)).toBe(String(legacy)); expect(JSON.stringify(failure)).toBe(JSON.stringify(legacy))
  const error = failure as Error & { formatNative(locale: 'en'): string }
  expect(error.message).toBe('叙事世界编译已取消，原封存保留')
  expect(renderProjectUiMessage(preserveProjectUiMessage(error, error.message))()).toBe(error.formatNative('en'))
  expect(error.formatNative('en')).not.toMatch(/\p{Script=Han}/u); expect(wire.terminated).toBe(1); expect(wire.posts).toBe(1)
})

it('lists task identity independently of its translated objective and renders stale reasons natively without rewriting saved runs', async () => {
  const { fixture, task } = await capturedInput(), runId = task.snapshot.run.id
  expect(task.snapshot.contract.objective).not.toMatch(/\p{Script=Han}/u)
  const unrelated = await createAgentRunV1({ scope: fixture.scope, contract: { ...task.snapshot.contract,
    objective: '编译并核验作者选定的叙事世界快照；完成只表示编译完成，未发布',
    acceptance: [{ id: 'other', kind: 'output-present', required: true }],
    verificationPlan: [{ id: 'other', kind: 'terminal', verifier: 'fixture', criterionIds: ['other'] }] } })
  expect((await listNarrativeCompilationTasksV1(fixture.scope)).map(row => row.id)).toContain(runId)
  expect((await listNarrativeCompilationTasksV1(fixture.scope)).map(row => row.id)).not.toContain(unrelated.run.id)
  await db.characters.update(fixture.actorId, { background: author })
  const loaded = await readNarrativeCompilationTaskV1(fixture.scope, runId), row = await db.agentRuns.get(runId), actor = await db.characters.get(fixture.actorId)
  expect(loaded.staleReason).toContain('来源、权限或审核已变化')
  expect(String(loaded.staleReasonCopy)).toBe(loaded.staleReason)
  const display = renderProjectUiMessage(loaded.staleReasonCopy!), sealed = vi.fn(async () => {})
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
  await act(async () => root!.render(<NarrativeCompilationPanel scope={fixture.scope} selectedTables={['characters']} label={author} parentRevisionId={null} revisions={[]} disabled={false} onSealed={sealed} />))
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 2)) }); expect(host!.querySelector('[role=alert]')?.textContent).toBe(display()) })
  expect(display()).not.toMatch(/\p{Script=Han}/u)
  await act(async () => { await changeLanguage('fr') })
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 2)) }); expect(host!.querySelector('[role=alert]')?.textContent).toBe(display()) })
  expect(await db.agentRuns.get(runId)).toEqual(row); expect(await db.characters.get(fixture.actorId)).toEqual(actor)
  expect(sealed).not.toHaveBeenCalled()
})
