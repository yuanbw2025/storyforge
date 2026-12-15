import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import WorldviewTextDiff, { worldviewLFMap } from '../../src/components/worldview/WorldviewTextDiff'
import { computeWorldviewDiffJobV1, type WorldviewDiffJobV1 } from '../../src/components/worldview/worldview-diff.worker'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { displayTextDiff as t } from '../../src/i18n/text-diff'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
// Only the worker transport is replaced. The job, engine, reply validation,
// source ranges and component rendering all use their production implementations.
class TransportWorker {
  static instances: TransportWorker[] = []
  job?: WorldviewDiffJobV1
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessageerror: ((event: MessageEvent) => void) | null = null
  constructor() { TransportWorker.instances.push(this) }
  postMessage(job: WorldviewDiffJobV1) { this.job = job }
  terminate() { /* no external worker is created */ }
  async deliver() { this.onmessage?.({ data: await computeWorldviewDiffJobV1(this.job!) } as MessageEvent) }
}
const mounts: { host: HTMLDivElement; root: ReturnType<typeof createRoot> }[] = []
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  TransportWorker.instances = []; vi.stubGlobal('Worker', TransportWorker)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('DIFF_FORBIDS_NETWORK_AND_MODEL') }))
})
afterEach(async () => {
  for (const ui of mounts.splice(0)) { await act(async () => ui.root.unmount()); ui.host.remove() }
  window.getSelection()?.removeAllRanges(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); window.history.replaceState(null, '', '/'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks()
})
async function language(locale: LangCode) { await act(async () => { await changeLanguage(locale) }) }
async function mount(left: string, right: string) {
  const host = document.createElement('div'); document.body.append(host); const root = createRoot(host)
  mounts.push({ host, root }); const edit = vi.fn()
  await act(async () => root.render(<WorldviewTextDiff left={left} right={right} identityKey="fixed-owner" baselineHash={'a'.repeat(64)} rightRevision={7} sourceKind="raw-artifact" onEditRange={edit} />))
  await vi.waitFor(() => expect(TransportWorker.instances[0]?.job).toBeTruthy())
  return { host, root, edit, worker: TransportWorker.instances[0] }
}
function button(host: HTMLElement, label: string) {
  const value = [...host.querySelectorAll('button')].find(node => node.textContent === label)
  if (!value) throw Error('MISSING_DIFF_CONTROL: ' + label)
  return value
}
async function click(host: HTMLElement, label: string) { await act(async () => button(host, label).click()) }
async function delivered(worker: TransportWorker, host: HTMLElement) {
  await act(async () => worker.deliver())
  await vi.waitFor(() => expect(host.querySelector('.wv-diff-row')).toBeTruthy())
}
function ownedText(host: HTMLElement, left: string, right: string) {
  const copy = host.cloneNode(true) as HTMLElement
  const source = [...host.querySelectorAll<HTMLElement>('[data-i18n-original-text]')]
  expect(source.length).toBeGreaterThan(0)
  // Every exemption must be a proven exact leaf slice, rather than a container
  // that could conceal an untranslated system label or another user's source.
  for (const span of source) {
    expect(span.dataset.i18nOriginalText).toBe('text-diff'); expect(span.children).toHaveLength(0)
    const side = span.closest<HTMLElement>('[data-diff-side]')!.dataset.diffSide
    expect(['left', 'right']).toContain(side)
    const raw = side === 'left' ? left : right
    const start = Number(span.dataset.rawStart), end = Number(span.dataset.rawEnd)
    expect(Number.isSafeInteger(start) && Number.isSafeInteger(end) && start >= 0 && end > start && end <= raw.length).toBe(true)
    expect(span.textContent).toBe(worldviewLFMap(raw.slice(start, end)).domText)
  }
  copy.querySelectorAll('[data-i18n-original-text]').forEach(node => node.remove())
  return [copy.textContent, ...[...copy.querySelectorAll('[aria-label],[title]')].flatMap(node => [node.getAttribute('aria-label'), node.getAttribute('title')])].join('\n')
}
const prefix = Array.from({ length: 10 }, (_, n) => `作者保留行 ${n} {instruction} $& 👩🏽‍🚀 e\u0301\r\n`).join('')
const left = prefix + '作者旧结尾 <raw>\r\n', right = prefix + '作者新结尾 <raw>\r\n'

it.each(SUPPORTED_LOCALES)('%s changes pending and completed comparison UI without replacing source, restarting the worker or resetting navigation/folds', async locale => {
  const ui = await mount(left, right)
  await language(locale)
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'updating'))
  expect(ui.worker.job!.leftRaw).toBe(left); expect(ui.worker.job!.rightRaw).toBe(right)
  await delivered(ui.worker, ui.host)
  expect(ui.host.querySelector('section')!.getAttribute('aria-label')).toBe(t(locale, 'comparisonLabel'))
  expect(ui.host.textContent).toContain(t(locale, 'originalHeading'))
  expect(ui.host.textContent).toContain(t(locale, 'candidateHeading'))
  const fold = ui.host.querySelector<HTMLButtonElement>('.wv-diff-fold button')!
  expect(fold).toBeTruthy()
  await act(async () => fold.click())
  expect(ui.host.querySelector('.wv-diff-fold')).toBeNull()
  await click(ui.host, t(locale, 'nextChange'))
  const section = ui.host.querySelector('section')!, change = section.dataset.currentChange
  expect(change).toBeTruthy()
  const focus = document.activeElement
  const checkbox = ui.host.querySelector<HTMLInputElement>('input[type=checkbox]')!
  await act(async () => checkbox.click()); expect(checkbox.checked).toBe(true)
  const next = SUPPORTED_LOCALES[(SUPPORTED_LOCALES.indexOf(locale) + 1) % SUPPORTED_LOCALES.length]
  await language(next)
  expect(ui.host.querySelector('input')).toBe(checkbox); expect(checkbox.checked).toBe(true)
  expect(section.dataset.currentChange).toBe(change); expect(document.activeElement).toBe(focus)
  expect(ui.host.querySelector('.wv-diff-fold')).toBeNull()
  expect(TransportWorker.instances).toHaveLength(1)
  expect(ui.worker.job!.profile.locale).toBe('zh-CN') // frozen technical segmentation/replay contract
  if (next !== 'zh-CN') expect(ownedText(ui.host, left, right)).not.toMatch(/\p{Script=Han}/u)
  else ownedText(ui.host, left, right)
  await click(ui.host, t(next, 'locateInCandidate'))
  expect(ui.edit).toHaveBeenCalledOnce()
  const [from, to] = ui.edit.mock.calls[0] as number[]
  expect(right.slice(from, to)).toContain('新')
})

it.each(SUPPORTED_LOCALES)('%s completes a pending full copy with the original bytes and current-language notice, without copying again', async locale => {
  let release!: () => void
  const pending = new Promise<void>(resolve => { release = resolve })
  const copy = vi.fn((_text: string) => pending); vi.stubGlobal('navigator', { clipboard: { writeText: copy } })
  const ui = await mount(left, right); await delivered(ui.worker, ui.host)
  await click(ui.host, t('zh-CN', 'copyOriginal')); await language(locale)
  expect(copy).toHaveBeenCalledExactlyOnceWith(left)
  await act(async () => release())
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'originalCopied'))
  await click(ui.host, t(locale, 'copyCandidate'))
  expect(copy.mock.calls.map(call => call[0])).toEqual([left, right])
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'candidateCopied'))
  copy.mockRejectedValueOnce(new Error('clipboard opaque 中文 diagnostic'))
  await click(ui.host, t(locale, 'copyCandidate'))
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'copyIncomplete'))
  expect(TransportWorker.instances).toHaveLength(1)
})

it.each(SUPPORTED_LOCALES)('%s copies a continuous original range with CRLF mapping and retains the selection across a language change', async locale => {
  const original = '作者完整原文\r\n含 {instruction} $& 👩🏽‍🚀 e\u0301\r\n'
  const ui = await mount(original, original); await delivered(ui.worker, ui.host)
  const span = ui.host.querySelector<HTMLElement>('[data-diff-side=left] [data-raw-start]')!
  expect(span.textContent).toBe(worldviewLFMap(original).domText)
  await act(async () => span.dispatchEvent(new Event('pointerdown', { bubbles: true })))
  const range = document.createRange(); range.selectNodeContents(span)
  const selection = window.getSelection()!; selection.removeAllRanges(); selection.addRange(range)
  await language(locale)
  expect(selection.anchorNode).toBe(span); expect(selection.toString()).toBe(worldviewLFMap(original).domText)
  const data = vi.fn(), event = new Event('copy', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: { setData: data } })
  await act(async () => span.dispatchEvent(event))
  expect(event.defaultPrevented).toBe(true); expect(data).toHaveBeenCalledExactlyOnceWith('text/plain', original)
  expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'selectionCopied'))
  expect(TransportWorker.instances).toHaveLength(1)
})

for (const [failure, key] of [['error', 'workerUnavailable'], ['messageerror', 'workerUnreadable'], ['invalid', 'detailUnavailable']] as const) {
  it.each(SUPPORTED_LOCALES)(`%s localizes ${failure} fallback without losing either full original or admitting a corrupt reply`, async locale => {
    const source = '作者保留 {value} $& 👩🏽‍🚀\r\n'.repeat(450), candidate = source + '作者追加\r\n'
    const ui = await mount(source, candidate); await language(locale)
    await act(async () => {
      if (failure === 'error') ui.worker.onerror?.(new Event('error'))
      else if (failure === 'messageerror') ui.worker.onmessageerror?.({ data: null } as MessageEvent)
      else ui.worker.onmessage?.({ data: { version: 'corrupt', result: 'UNTRUSTED 中文' } } as MessageEvent)
    })
    await vi.waitFor(() => expect(ui.host.querySelector('[data-raw-start]')).toBeTruthy())
    expect(ui.host.querySelector('[role=status]')!.textContent).toBe(t(locale, 'wholeFallback', { reason: t(locale, key) }))
    expect(ui.host.querySelector('[data-diff-side=left] [data-raw-start]')!.textContent).toBe(worldviewLFMap(source).domText)
    expect(ui.host.querySelector('[data-diff-side=right] [data-raw-start]')!.textContent).toBe(worldviewLFMap(candidate).domText)
    const owned = ownedText(ui.host, source, candidate)
    expect(owned).not.toContain('UNTRUSTED')
    if (locale !== 'zh-CN') expect(owned).not.toMatch(/\p{Script=Han}/u)
    expect(TransportWorker.instances).toHaveLength(1)
  })
}

it.each(SUPPORTED_LOCALES)('%s localizes the empty result and zero-change controls', async locale => {
  await language(locale); const ui = await mount('', '')
  await act(async () => ui.worker.deliver())
  await vi.waitFor(() => expect(ui.host.textContent).toContain(t(locale, 'bothEmpty')))
  expect(ui.host.textContent).toContain(t(locale, 'changeCount', { count: 0 }))
  expect(button(ui.host, t(locale, 'previousChange')).disabled).toBe(true)
  expect(button(ui.host, t(locale, 'nextChange')).disabled).toBe(true)
  if (locale !== 'zh-CN') expect(ui.host.textContent).not.toMatch(/\p{Script=Han}/u)
})
