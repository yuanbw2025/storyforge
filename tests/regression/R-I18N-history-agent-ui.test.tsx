import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import HistoryAgentWorkspace from '../../src/components/history/HistoryAgentWorkspace'
import type { ComponentProps } from 'react'
import type { HistoryAgentLaneState } from '../../src/components/history/useHistoryAI'
import type { HistoryAgentCandidateV1 } from '../../src/lib/agent/run/history-agent-durable'
import { historyAgentNotice } from '../../src/i18n/history-agent-ui'
import { displayHistoryUI as t } from '../../src/i18n/history-ui'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'

// Display-only result fixtures. No synthetic object is passed to adoption.
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement, root: ReturnType<typeof createRoot>
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('AGENT_UI_FORBIDS_MODEL_AND_NETWORK') }))
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN')
  window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})
const original = { consult: 'Original 考据结果 {instruction} $&\n👩🏽‍🚀', storm: 'Original 风暴结果 <literal> e\u0301\n' }
const empty = (): HistoryAgentLaneState => ({ candidate: null, runId: null, busy: false, message: null, unsafeRunId: null, adoptionPending: false })
for (const state of ['idle', 'candidates', 'adoption-pending', 'busy', 'saved', 'failure'] as const) {
  it.each(SUPPORTED_LOCALES)(`%s displays ${state} research and brainstorming controls natively, preserving original results and callback authority`, async locale => {
    await changeLanguage(locale)
    const lane = (mode: 'consult' | 'storm'): HistoryAgentLaneState => state === 'idle' || state === 'saved' ? empty() : {
      ...empty(), candidate: { result: original[mode], request: { mode, targetKind: 'event', targetId: 7 } } as HistoryAgentCandidateV1,
      runId: mode === 'consult' ? 41 : 42, busy: state === 'busy', adoptionPending: state === 'adoption-pending',
      ...historyAgentNotice(state === 'adoption-pending' ? 'laneAdoptionFrozen' : state === 'busy' ? 'laneAdopting' : 'laneRecovered'),
      ...(state === 'failure' ? { failure: { cause: new Error('Original 原始拒绝诊断 $&\n'), fallback: 'agentRejectionFailed' as const } } : {}),
    }
    const consult = lane('consult'), storm = lane('storm')
    const props: ComponentProps<typeof HistoryAgentWorkspace> = {
      canEdit: true, consultActive: state !== 'idle' && state !== 'saved', stormActive: state !== 'idle' && state !== 'saved', consultAI: consult, stormAI: storm,
      savedConsult: state === 'saved' ? original.consult : undefined, savedStorm: state === 'saved' ? original.storm : undefined,
      savedStormLabel: t(locale, 'savedBrainstormResult'), deleteLabel: t(locale, 'deleteEvent'),
      onConsult: vi.fn(), onStorm: vi.fn(), onDelete: vi.fn(), onAcceptConsult: vi.fn(), onAcceptStorm: vi.fn(), onRejectConsult: vi.fn(), onRejectStorm: vi.fn(), onRetryConsult: vi.fn(), onRetryStorm: vi.fn(), onClearConsult: vi.fn(), onClearStorm: vi.fn(),
    }
    const before = structuredClone({ consult, storm })
    // Match the actual parent contract: labels are projections from the same
    // single language; no author data is rewritten on the parent rerender.
    function Parent() {
      return <HistoryAgentWorkspace {...props}/>
    }
    await act(async () => root.render(<Parent/>))
    expect([...host.querySelectorAll('button')].slice(0, 3).map(node => node.textContent?.trim())).toEqual([t(locale, 'aiHistoryResearch'), t(locale, 'aiBrainstorm'), t(locale, 'deleteEvent')])
    const originalNodes = [...host.querySelectorAll<HTMLElement>('[data-i18n-original-text]')]
    if (state !== 'idle') expect(originalNodes.map(node => node.textContent)).toEqual([original.consult, original.storm])
    else expect(originalNodes).toHaveLength(0)
    const clone = host.cloneNode(true) as HTMLElement
    for (const node of clone.querySelectorAll<HTMLElement>('[data-i18n-original-text]')) {
      expect([original.consult, original.storm]).toContain(node.textContent); expect(node.children).toHaveLength(0); node.remove()
    }
    for (const node of clone.querySelectorAll('[data-i18n-original-diagnostic=history]')) { expect(node.textContent).toBe('Original 原始拒绝诊断 $&\n'); expect(node.closest('details')!.open).toBe(false); node.remove() }
    if (locale !== 'zh-CN') expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
    if (state === 'failure') expect([...host.querySelectorAll('[role=alert] p')].map(node => node.textContent)).toEqual([t(locale, 'agentRejectionFailed'), t(locale, 'agentRejectionFailed')])
    const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % 6]
    await act(async () => { await changeLanguage(next); props.savedStormLabel = t(next, 'savedBrainstormResult'); props.deleteLabel = t(next, 'deleteEvent'); root.render(<Parent/>) })
    expect([...host.querySelectorAll('[data-i18n-original-text]')]).toEqual(originalNodes); expect({ consult, storm }).toEqual(before)
    for (const [name, value] of Object.entries(props)) if (name.startsWith('on')) expect(value).not.toHaveBeenCalled()
    if (state === 'candidates' || state === 'adoption-pending') {
      const label = t(next, state === 'adoption-pending' ? 'continueFinalAdoption' : 'confirmResultWrite')
      const button = [...host.querySelectorAll('button')].find(node => node.textContent?.trim() === label)!
      expect(button.disabled).toBe(false); await act(async () => button.click()); expect(props.onAcceptConsult).toHaveBeenCalledOnce(); expect(props.onAcceptStorm).not.toHaveBeenCalled()
      if (state === 'adoption-pending') expect([...host.querySelectorAll('button')].some(node => node.textContent?.trim() === t(next, 'rejectAndRetry'))).toBe(false)
    }
    if (state === 'busy') for (const button of [...host.querySelectorAll('button')].filter(node => node.textContent?.trim() === t(next, 'processing'))) expect(button.disabled).toBe(true)
  })
}
