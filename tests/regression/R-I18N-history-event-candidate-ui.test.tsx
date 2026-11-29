import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryEventAuthoring, { HistoryEventRefineButtonV1 } from '../../src/components/history/HistoryEventAuthoring'
import type { MasterCopilotController, PendingMasterCandidate } from '../../src/components/agent/useMasterCopilot'
import { parseHistoryEventCreationSnapshotV1 } from '../../src/lib/history/event-creation-adoption'
import { HISTORY_EVENT_CREATION_FIELDS_V1, parseHistoryEventCandidatesV1 } from '../../src/lib/history/event-creation-contract'
import { HistoryUIGuardErrorV1, type HistoryUIGuardKindV1 } from '../../src/lib/history/ui-errors'
import { PendingEditFlushErrorV1 } from '../../src/lib/authoring/save-errors'
import { historyUIFailureText, historyUIOriginalDiagnostic } from '../../src/i18n/history-ui-failure'
import { displayLocalSave } from '../../src/i18n/local-save'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t } from '../../src/i18n/history-ui'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import type { Project } from '../../src/lib/types'

// Display fixtures: actual parsers and widgets, no fabricated durable receipt.
const mock = vi.hoisted(() => ({ current: null as MasterCopilotController | null }))
vi.mock('../../src/components/agent/useMasterCopilot', () => ({ useMasterCopilot: () => mock.current }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('EVENT_DISPLAY_FORBIDS_MODEL_AND_NETWORK') })); resetPendingEditCoordinatorForTestsV1()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); mock.current = null; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
for (const state of ['new', 'refine', 'invalid-baseline', 'invalid-content'] as const) {
  it.each(SUPPORTED_LOCALES)(`%s displays ${state} event candidates with native controls and exact original authority`, async locale => {
    await changeLanguage(locale)
    const snapshot = parseHistoryEventCreationSnapshotV1(gold.rows.find(row => row.moduleKey === (state === 'refine' ? 'history.event-refine' : 'history.timeline'))!.snapshot)
    const values = { title: 'Original 标题 {title} $&', era: 'Original 时期 Ω', date: 'Original 日期 <literal>', description: 'Original 过程 e\u0301 👩🏽‍🚀\n', impact: 'Original 影响 {impact}' }
    const body = JSON.stringify({ version: 1, events: [{ draftId: snapshot.request.draftIds[0], ...values }], selectedIds: [] })
    const candidate = { event: { id: 77, conversationId: 88, createdAt: 1, content: state === 'invalid-content' ? '原始事件响应 {incomplete' : body }, payload: {
      skillId: state === 'refine' ? 'world-origin.history-event-refine' : 'world-origin.history-events', label: '旧系统中文标签', baseSnapshot: state === 'invalid-baseline' ? { invalid: true } : structuredClone(snapshot),
    } } as unknown as PendingMasterCandidate
    const original = structuredClone(candidate), update = vi.fn(async (_id: number, _raw: string) => undefined), adopt = vi.fn(async () => false)
    mock.current = { loading: false, busy: false, error: null, pendingCandidates: [candidate], events: [], recoveryAvailable: false,
      updateCandidate: update, adoptCandidate: adopt, rejectCandidate: vi.fn(async () => false), flushCandidateDraft: vi.fn(async () => undefined), readCandidateLocalDraftState: () => undefined, readVisibleCandidateDraft: () => undefined,
    } as unknown as MasterCopilotController
    await act(async () => root.render(<HistoryEventAuthoring project={{ id: snapshot.scope.projectId } as Project} worldGroupId={null} hasEvents onAdopted={async () => undefined}>fixture</HistoryEventAuthoring>))
    const open = [...host.querySelectorAll('button')].find(node => node.textContent === t(locale, 'continueEditing', { label: t(locale, state === 'refine' ? 'refineExistingEvent' : 'eventCandidates') }))!
    expect(open).toBeTruthy(); await act(async () => open.click())
    await settled(() => expect(host.querySelector('[role=dialog]')).toBeTruthy())
    const dialog = host.querySelector<HTMLElement>('[role=dialog]')!
    expect(dialog.getAttribute('aria-label')).toBe(t(locale, 'eventCandidates')); expect(dialog.textContent).not.toContain(candidate.payload.label)
    const confirmLabel = state === 'refine' ? t(locale, 'adoptEventRefinements') : t(locale, 'addSelectedEvents', { count: '0' })
    const confirm = [...dialog.querySelectorAll('button')].find(node => node.textContent === confirmLabel)!
    expect(confirm.disabled).toBe(true)
    const title = state === 'refine' ? String(snapshot.baseline.events.find(row => row.id === snapshot.request.targetId)!.title) : values.title
    if (state === 'invalid-baseline' || state === 'invalid-content') {
      expect(dialog.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe(candidate.event.content)
      expect(dialog.querySelector('fieldset')).toBeNull()
      expect(dialog.querySelector('[role=alert] p')!.textContent).toBe(t(locale, 'candidateParseFailed'))
      let cause: unknown
      try { if (state === 'invalid-baseline') parseHistoryEventCreationSnapshotV1(candidate.payload.baseSnapshot); else parseHistoryEventCandidatesV1(candidate.event.content, snapshot.request) } catch (error) { cause = error }
      const diagnostic = dialog.querySelector('[data-i18n-original-diagnostic=history]')!
      expect(diagnostic.textContent).toBe((cause as Error).message); expect(diagnostic.closest('details')!.open).toBe(false)
    } else {
      const controls = [...dialog.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>('input:not([type=checkbox]),textarea')]
      expect(controls).toHaveLength(5)
      for (const [index, field] of HISTORY_EVENT_CREATION_FIELDS_V1.entries()) {
        const editable = state !== 'refine' || snapshot.request.fields!.includes(field)
        const expected = editable ? values[field] : String(snapshot.baseline.events.find(row => row.id === snapshot.request.targetId)![field] ?? '')
        expect(controls[index].value).toBe(expected); expect(controls[index].disabled).toBe(!editable)
      }
      const checkbox = dialog.querySelector<HTMLInputElement>('input[type=checkbox]')!
      expect(checkbox.getAttribute('aria-label')).toBe(t(locale, state === 'refine' ? 'selectRefinedEventAria' : 'selectNewEventAria', { title }))
    }
    if (locale !== 'zh-CN') {
      const clone = dialog.cloneNode(true) as HTMLElement
      clone.querySelectorAll('input,textarea,[data-i18n-original-diagnostic=history]').forEach(node => node.remove())
      // The sole non-control author title is checked against its frozen source.
      if (state === 'new' || state === 'refine') {
        const label = clone.querySelector('fieldset > label')!
        expect(label.textContent).toBe(title); label.textContent = ''
      }
      expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
      for (const node of clone.querySelectorAll('[aria-label],[title]')) expect((node.getAttribute('aria-label') ?? '') + (node.getAttribute('title') ?? '')).not.toMatch(/\p{Script=Han}/u)
    }
    const controls = [...dialog.querySelectorAll('input,textarea')]
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    await act(async () => { await changeLanguage(next) })
    expect([...dialog.querySelectorAll('input,textarea')]).toEqual(controls); expect(candidate).toEqual(original); expect(update).not.toHaveBeenCalled(); expect(adopt).not.toHaveBeenCalled()
    if (state === 'new' || state === 'refine') {
      await act(async () => dialog.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
      expect(update).toHaveBeenCalledOnce()
      const parsed = parseHistoryEventCandidatesV1(body, snapshot.request)
      expect(JSON.parse(update.mock.calls[0][1] as string)).toEqual({ ...parsed, selectedIds: [snapshot.request.draftIds[0]] })
      expect(candidate).toEqual(original); expect(adopt).not.toHaveBeenCalled()
    }
  })
}
it.each(SUPPORTED_LOCALES)('%s translates finite history guard identities, retaining exact unknown diagnostics and legacy contracts', async locale => {
  await changeLanguage(locale)
  const guards: Array<[HistoryUIGuardKindV1, string]> = [
    ['agentScopeChanged', '历史 Agent 的当前世界或作品已切换，请返回对应作用域后操作'], ['agentUnsavedTarget', '历史 Agent 目标尚未保存。'], ['contentInvalidTargets', '请选择有效草稿和字段；补全模式只生成空白字段。'], ['eventOutsideScope', '该事件不属于当前历史分区。'], ['draftComposingSave', '请先完成当前中文输入，草稿仍保留在此页。'],
    ['draftNotLoaded', '草稿尚未读取，请稍后再操作。'], ['draftComposingSwitch', '请先完成当前中文输入，再切换草稿。'],
    ['draftComposingAdd', '请先完成当前中文输入，再添加草稿。'], ['draftComposingDelete', '请先完成当前中文输入，再删除草稿。'], ['draftSaveFirst', '请先保存关键词草稿。'],
  ]
  for (const [kind, legacy] of guards) {
    const guard = new HistoryUIGuardErrorV1(kind)
    expect(guard.message).toBe(legacy); expect(guard.name).toBe('Error'); expect(Object.keys(guard)).toEqual([])
    const text = historyUIFailureText(locale, { cause: guard, fallback: 'operationFailed' })
    if (locale === 'zh-CN') expect(text).toBe(legacy); else expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(historyUIOriginalDiagnostic({ cause: guard, fallback: 'operationFailed' })).toBeUndefined()
    const unknown = new Error(legacy), failure = { cause: new PendingEditFlushErrorV1([guard, unknown]), fallback: 'operationFailed' as const }
    expect(historyUIFailureText(locale, failure)).toBe(displayLocalSave(locale, 'saveBarrierFailed', { reasons: [text, t(locale, 'operationFailed')].join(displayLocalSave(locale, 'saveReasonSeparator')) }))
    expect(historyUIOriginalDiagnostic(failure)).toBe(legacy)
  }
  mock.current = { loading: false, busy: false, error: null, pendingCandidates: [], events: [] } as unknown as MasterCopilotController
  await act(async () => root.render(<HistoryEventAuthoring project={{ id: 1 } as Project} worldGroupId={null} hasEvents events={[]} onAdopted={async () => undefined}><HistoryEventRefineButtonV1 id={999} title="Original 作者标题" /></HistoryEventAuthoring>))
  await act(async () => host.querySelector<HTMLButtonElement>('button')!.click())
  await settled(() => expect(host.querySelector('[role=alert] p')?.textContent).toBe(t(locale, 'errorEventOutsideScope')))
  expect(host.querySelector('[role=dialog]')).toBeNull(); expect(host.querySelector('details')).toBeNull()
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await act(async () => { await changeLanguage(next) })
  expect(host.querySelector('[role=alert] p')!.textContent).toBe(t(next, 'errorEventOutsideScope'))
})
