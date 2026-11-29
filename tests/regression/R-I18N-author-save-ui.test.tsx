import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import CandidateSaveFeedback from '../../src/components/agent/CandidateSaveFeedback'
import { CTextarea } from '../../src/components/shared/CompositionInput'
import { WorldSettingsLayoutProvider, WorldSettingsToolbar } from '../../src/components/longform/WorldSettingsLayout'
import * as evidence from '../../src/lib/authoring/candidate-local-save-evidence'
import * as pending from '../../src/lib/authoring/pending-edit-coordinator'
import { AuthorSaveGuardErrorV1, PendingEditFlushErrorV1, type AuthorSaveGuardKindV1 } from '../../src/lib/authoring/save-errors'
import { db } from '../../src/lib/db/schema'
import { seedCurrentMasterCandidate } from '../helpers/current-master-candidate'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { displayLocalSave as t } from '../../src/i18n/local-save'
import { authorSaveFailureText, authorSaveOriginalDiagnostic } from '../../src/i18n/author-save'
import { displayWorldEngine } from '../../src/i18n/world-engine'
import { MarkdownDraftError } from '../../src/i18n/markdown'
import type { AgentEvent } from '../../src/lib/types'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('SAVE_UI_FORBIDS_NETWORK_AND_MODEL') }))
  pending.resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  pending.resetPendingEditCoordinatorForTestsV1(); await db.delete()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function language(locale: LangCode) { await act(async () => { await changeLanguage(locale) }) }
async function settled(check: () => void) {
  await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() })
}
function status() { return host.querySelector<HTMLElement>('[data-candidate-local-save-status]')! }
function retryButton(locale: LangCode) { return [...host.querySelectorAll('button')].find(node => node.textContent === t(locale, 'candidateRetry'))! }
async function snapshot() { return Promise.all(db.tables.map(async table => [table.name, await table.toArray()])) }
const original = '# 作者原文\r\n\r\n保留 {instruction} $& <script> 👩🏽‍🚀 e\u0301　 '

it.each(SUPPORTED_LOCALES)('%s translates actual durable save proof, draft states and toolbar without rewriting stored content or disturbing IME/flusher identity', async locale => {
  const f = await seedCurrentMasterCandidate('native save UI', original), before = await snapshot()
  const reads = vi.spyOn(evidence, 'readCandidateLocalSaveWitnessV1'), registrations = vi.spyOn(pending, 'registerPendingDraftFlusherV1'), retry = vi.fn(async () => undefined)
  const render = async (draftState?: evidence.CandidateLocalDraftStateV1) => act(async () => root.render(<>
    <WorldSettingsLayoutProvider value={{ tools: <button>Original tool</button> }}><WorldSettingsToolbar title="作者原始标题" /></WorldSettingsLayoutProvider>
    <CandidateSaveFeedback event={f.candidate.event} scope={f.scope} draftState={draftState} busy={false} onRetry={retry}><CTextarea value={original} /></CandidateSaveFeedback>
  </>))
  await render(); await settled(() => expect(status().dataset.candidateLocalSaveStatus).toBe('saved'))
  const node = status(), area = host.querySelector('textarea')!, readCount = reads.mock.calls.length
  const inputBefore = area.value; expect(inputBefore.replace(/\r\n/g, '\n')).toBe(original.replace(/\r\n/g, '\n'))
  area.focus(); await language(locale)
  expect(status()).toBe(node); expect(status().textContent).toBe(t(locale, 'candidateSaved'))
  expect(status().title).toBe(t(locale, 'candidateHelp'))
  expect(host.querySelector('.lf-world-toolbar-heading p')!.textContent).toBe(displayWorldEngine(locale, 'settingsAuthoringBasis'))
  expect(host.querySelector('h3')!.textContent).toBe('作者原始标题')
  expect(host.querySelector('textarea')).toBe(area); expect(document.activeElement).toBe(area); expect(area.value).toBe(inputBefore)
  expect(reads).toHaveBeenCalledTimes(readCount); expect(registrations).toHaveBeenCalledTimes(1); expect(retry).not.toHaveBeenCalled()
  for (const [state, key] of [['saving', 'candidateSaving'], ['failed', 'candidateFailed'], ['blocked', 'candidateDirty'], ['discarding', 'candidateSaving']] as const) {
    await render({ revision: 1, status: state, error: 'opaque 原始保存诊断' })
    expect(status().textContent).toContain(t(locale, key)); expect(status().title).toBe(t(locale, 'candidateHelp'))
  }
  await render({ revision: 1, status: 'idle' }); await settled(() => expect(status().dataset.candidateLocalSaveStatus).toBe('saved'))
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })))
  expect(status().textContent).toBe(t(locale, 'candidateDirty'))
  let refusal: unknown
  await act(async () => { try { await pending.flushPendingEditsV1() } catch (error) { refusal = error } })
  expect(refusal).toBeInstanceOf(PendingEditFlushErrorV1)
  expect((refusal as Error).message).toBe('作者编辑保存失败，已阻止正式生成：候选输入法仍在组合文字，请完成输入后再保存或采纳。')
  expect(authorSaveFailureText(locale, refusal)).toBe(t(locale, 'saveBarrierFailed', { reasons: t(locale, 'candidateComposing') }))
  expect(authorSaveOriginalDiagnostic(refusal)).toBeUndefined()
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await language(next)
  expect(host.querySelector('textarea')).toBe(area); expect(document.activeElement).toBe(area)
  expect(status().textContent).toBe(t(next, 'candidateDirty')); expect(registrations).toHaveBeenCalledTimes(1)
  await act(async () => area.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })))
  await settled(() => expect(status().dataset.candidateLocalSaveStatus).toBe('saved'))
  expect(retry).not.toHaveBeenCalled(); expect(await snapshot()).toEqual(before)
})

// Omitted scope intentionally cannot prove a save, even when a callback resolves.
const memoryEvent = { id: 91, conversationId: 8, kind: 'candidate', content: original } as AgentEvent
it.each(SUPPORTED_LOCALES)('%s renders a delayed retry failure in the current language and isolates exact unknown diagnostics without an automatic retry', async locale => {
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve })
  const opaque = new Error('存储原始诊断 {reasons} $& <script> 👩🏽‍🚀\r\n  ')
  const causes = [new AuthorSaveGuardErrorV1('candidateComposing'), opaque]
  const failure = new PendingEditFlushErrorV1(causes)
  const retry = vi.fn(async () => { await gate; throw failure })
  await act(async () => root.render(<CandidateSaveFeedback event={memoryEvent} busy={false} onRetry={retry}><CTextarea value={original} /></CandidateSaveFeedback>))
  expect(status().textContent).toContain(t('zh-CN', 'candidateUnconfirmed'))
  await act(async () => retryButton('zh-CN').click()); expect(status().textContent).toBe(t('zh-CN', 'candidateSaving'))
  await language(locale); expect(retry).toHaveBeenCalledOnce(); expect(status().textContent).toBe(t(locale, 'candidateSaving'))
  await act(async () => release())
  expect(status().textContent).toContain(t(locale, 'candidateFailed'))
  expect(host.querySelector('[role=alert]')!.textContent).toBe(authorSaveFailureText(locale, failure))
  expect(host.querySelector('summary')!.textContent).toBe(t(locale, 'originalDiagnostic'))
  const details = host.querySelector('details')!, diagnostic = host.querySelector('[data-i18n-original-diagnostic=author-save]')!
  expect(details.open).toBe(false); expect(diagnostic.textContent).toBe(opaque.message)
  expect(host.querySelector('script')).toBeNull()
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await language(next)
  expect(host.querySelector('[role=alert]')!.textContent).toBe(authorSaveFailureText(next, failure))
  expect(host.querySelector('[data-i18n-original-diagnostic=author-save]')).toBe(diagnostic)
  expect(diagnostic.textContent).toBe(opaque.message); expect(retry).toHaveBeenCalledOnce()
  if (next !== 'zh-CN') {
    expect(status().textContent).not.toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('[role=alert]')!.textContent).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await db.agentEvents.count()).toBe(0); expect(await db.worldviews.count()).toBe(0)
})

const guards: [AuthorSaveGuardKindV1, string][] = [
  ['emptyKey', 'Pending edit key 不能为空'], ['invalidReceipt', '作者操作失败回执无效。'],
  ['stillSaving', '该保存仍在执行，不能结束失败回执。'], ['changedReceipt', '失败回执已变化，不能忽略新的保存错误。'],
  ['productionReset', '生产环境不能重置 PendingEditCoordinator'],
  ['candidateComposing', '候选输入法仍在组合文字，请完成输入后再保存或采纳。'],
  ['candidateUnsaved', '候选编辑尚未保存，请显式重试或核对输入。'],
  ['historyEventNotReady', '历史事件尚未就绪'], ['historyKeywordNotReady', '历史关键词尚未就绪'], ['invalidHistoricalYear', '请填写整数年份，或留空保留相对时间。'],
  ['inlineUnreadable', '原始字段格式异常，已保留输入；请先恢复字段后再保存。'],
  ['inlineComposing', '输入法仍在组合文字，请完成输入后再保存。'],
  ['inlineMissingWitness', '尚未取得当前字段的数据库凭据，已保留草稿；请重新读取。'],
  ['inlineMismatchedWitness', '没有匹配当前编辑的本机保存凭据，已保留草稿。'],
]
it.each(guards)('%s keeps its original Error contract and explicit native identity in every locale', (kind, legacy) => {
  const error = new AuthorSaveGuardErrorV1(kind)
  expect(error).toBeInstanceOf(Error); expect(error.name).toBe('Error'); expect(error.message).toBe(legacy)
  expect(Object.keys(error)).toEqual([]); expect(authorSaveOriginalDiagnostic(error)).toBeUndefined()
  for (const locale of SUPPORTED_LOCALES) {
    const value = authorSaveFailureText(locale, error)
    expect(value).not.toBe(''); if (locale !== 'zh-CN') expect(value).not.toMatch(/\p{Script=Han}/u)
  }
})
it('keeps raw causes and legacy aggregate ordering without serializing failure metadata or guessing identities from matching text', () => {
  const opaque = '作者操作失败回执无效。', input = [new AuthorSaveGuardErrorV1('candidateComposing'), opaque, new Error(''), null, 17]
  const error = new PendingEditFlushErrorV1(input); input.length = 0
  expect(error.message).toBe('作者编辑保存失败，已阻止正式生成：候选输入法仍在组合文字，请完成输入后再保存或采纳。；作者操作失败回执无效。；Error；null；17')
  expect(error.name).toBe('Error'); expect(Object.keys(error)).toEqual([]); expect(error.failures).toHaveLength(5); expect(Object.isFrozen(error.failures)).toBe(true)
  expect(authorSaveFailureText('fr', opaque)).toBe(t('fr', 'failedHelp'))
  expect(authorSaveOriginalDiagnostic(opaque)).toBe(opaque)
  const retained = new AuthorSaveGuardErrorV1('candidateUnsaved', opaque)
  expect(retained.message).toBe(opaque); expect(authorSaveFailureText('de', retained)).toBe(t('de', 'candidateUnsaved'))
  expect(authorSaveOriginalDiagnostic(retained)).toBe(opaque)
  const composing = new MarkdownDraftError({ kind: 'owned', key: 'candidate' })
  expect(authorSaveFailureText('es', new PendingEditFlushErrorV1([composing]))).not.toMatch(/\p{Script=Han}/u)
})
