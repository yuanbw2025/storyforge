import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryTextAuthoring from '../../src/components/history/HistoryTextAuthoring'
import type { MasterCopilotController, PendingMasterCandidate } from '../../src/components/agent/useMasterCopilot'
import { parseHistoryTextSnapshotV1, parseHistoryJointTextCandidateV1 } from '../../src/lib/agent/history-text-copilot'
import { worldviewLFMap } from '../../src/components/worldview/WorldviewTextDiff'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { displayHistoryUI as t, historyTextLabel } from '../../src/i18n/history-ui'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import gold from '../fixtures/i18n/history-generation-legacy-v1.json'
import type { Project } from '../../src/lib/types'

// Explicit display fixtures only: no fabricated durable/save proof and no
// adoption execution. The real UI/hook/plan boundary is covered separately.
const mock = vi.hoisted(() => ({ current: null as MasterCopilotController | null }))
vi.mock('../../src/components/agent/useMasterCopilot', () => ({ useMasterCopilot: () => mock.current }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('DISPLAY_FIXTURE_FORBIDS_NETWORK_AND_MODEL') })); resetPendingEditCoordinatorForTestsV1()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); mock.current = null; vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
const row = gold.rows.find(item => item.moduleKey === 'history.overview-calendar')!
const snapshot = parseHistoryTextSnapshotV1(row.snapshot)
const values = { overview: '作者原始总述 {instruction} $& 👩🏽‍🚀\r\n', eraSystem: '作者原始纪年 <script> {calendar} e\u0301\r\n' }
const body = JSON.stringify({ version: 1, values, selectedFields: [] })
for (const state of ['valid', 'invalid-baseline', 'invalid-content'] as const) {
  it.each(SUPPORTED_LOCALES)(`%s renders ${state} joint candidate with native system labels, exact original leaves and safe disabled adoption for invalid data`, async locale => {
    await changeLanguage(locale)
    const candidate = { event: { id: 77, conversationId: 88, createdAt: 1, content: state === 'invalid-content' ? '原始模型响应 {incomplete $& 👩🏽‍🚀' : body }, payload: {
      skillId: 'world-origin.history-text', historyTextRequest: { field: 'joint', mode: 'expand' }, label: '旧系统中文标签不可冒充作者原文', baseSnapshot: state === 'invalid-baseline' ? { invalid: true } : structuredClone(snapshot),
    } } as unknown as PendingMasterCandidate
    const original = structuredClone(candidate), update = vi.fn(async (_id: number, _raw: string) => undefined), adopt = vi.fn(async () => false)
    mock.current = { loading: false, busy: false, error: null, pendingCandidates: [candidate], events: [], recoveryAvailable: false,
      updateCandidate: update, adoptCandidate: adopt, rejectCandidate: vi.fn(async () => false), flushCandidateDraft: vi.fn(async () => undefined), readCandidateLocalDraftState: () => undefined, readVisibleCandidateDraft: () => undefined,
    } as unknown as MasterCopilotController
    await act(async () => root.render(<HistoryTextAuthoring project={{ id: snapshot.scope.projectId } as Project} worldGroupId={null} onAdopted={async () => undefined}>fixture</HistoryTextAuthoring>))
    const open = [...host.querySelectorAll('button')].find(node => node.textContent === t(locale, 'continueEditing', { label: historyTextLabel(locale, 'joint') }))!
    expect(open).toBeTruthy(); await act(async () => open.click())
    await settled(() => expect(host.querySelector('[role=dialog]')).toBeTruthy())
    const dialog = host.querySelector<HTMLElement>('[role=dialog]')!
    expect(dialog.textContent).not.toContain(candidate.payload.label)
    expect(dialog.querySelector('h2')!.textContent).toBe(t(locale, 'candidateHeading', { label: historyTextLabel(locale, 'joint') }))
    const confirm = [...dialog.querySelectorAll('button')].find(node => node.textContent === t(locale, 'confirmAdopt'))!
    expect(confirm.disabled).toBe(true)
    if (state !== 'valid') {
      // A valid joint body with an invalid baseline used to throw during JSX,
      // outside the parser catch. It must now retain the raw response safely.
      expect(dialog.querySelector<HTMLTextAreaElement>('textarea')!.value).toBe(candidate.event.content)
      expect(dialog.querySelector('.worldview-exact-diff')).toBeNull()
      expect(dialog.querySelector('[role=alert] p')!.textContent).toBe(t(locale, 'candidateParseFailed'))
      const diagnostic = dialog.querySelector('[data-i18n-original-diagnostic=history]')!
      let originalError: unknown
      try { if (state === 'invalid-baseline') parseHistoryTextSnapshotV1(candidate.payload.baseSnapshot); else parseHistoryJointTextCandidateV1(candidate.event.content) } catch (cause) { originalError = cause }
      expect(originalError).toBeInstanceOf(Error); expect(diagnostic.textContent).toBe((originalError as Error).message); expect(diagnostic.closest('details')!.open).toBe(false)
    } else {
      await settled(() => expect(dialog.querySelector('[data-i18n-original-text=text-diff]')).toBeTruthy())
      // Real textarea APIs expose LF; the test DOM may retain CRLF. The saved
      // raw candidate below must still match the original byte-for-byte.
      expect([...dialog.querySelectorAll('textarea')].map(node => worldviewLFMap(node.value).domText)).toEqual(Object.values(values).map(value => worldviewLFMap(value).domText))
      for (const [index, target] of (['overview', 'eraSystem'] as const).entries()) {
        const fieldset = dialog.querySelectorAll('fieldset')[index]
        for (const span of fieldset.querySelectorAll<HTMLElement>('[data-i18n-original-text=text-diff]')) {
          const side = span.closest<HTMLElement>('[data-diff-side]')!.dataset.diffSide
          expect(['left', 'right']).toContain(side)
          const source = side === 'left' ? snapshot.baseline[target] : values[target]
          const start = Number(span.dataset.rawStart), end = Number(span.dataset.rawEnd)
          expect(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= source.length).toBe(true)
          expect(span.textContent).toBe(worldviewLFMap(source.slice(start, end)).domText)
        }
      }
    }
    expect(candidate).toEqual(original); expect(update).not.toHaveBeenCalled(); expect(adopt).not.toHaveBeenCalled()
    if (locale !== 'zh-CN') {
      const clone = dialog.cloneNode(true) as HTMLElement
      clone.querySelectorAll('textarea,[data-i18n-original-text=text-diff],[data-i18n-original-diagnostic=history]').forEach(node => node.remove())
      expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
      for (const node of clone.querySelectorAll('[aria-label],[title]')) expect((node.getAttribute('aria-label') ?? '') + (node.getAttribute('title') ?? '')).not.toMatch(/\p{Script=Han}/u)
    }
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
    const areas = [...dialog.querySelectorAll('textarea')]
    await act(async () => { await changeLanguage(next) })
    expect([...dialog.querySelectorAll('textarea')]).toEqual(areas); expect(candidate).toEqual(original); expect(update).not.toHaveBeenCalled()
    if (state === 'valid') {
      await act(async () => dialog.querySelector<HTMLInputElement>('input[type=checkbox]')!.click())
      expect(update).toHaveBeenCalledOnce()
      expect(JSON.parse(update.mock.calls[0][1] as string)).toEqual({ version: 1, values, selectedFields: ['overview'] })
      expect(candidate).toEqual(original); expect(adopt).not.toHaveBeenCalled()
    }
  })
}
