import { editorUiTextV1 } from '../../src/i18n/editor-ui'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, afterEach, expect, it, vi } from 'vitest'
import { MemoryRouter } from 'react-router'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import { changeLanguage, setLang, getLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { translateContextPreview as t, displayContextPreviewFailure, contextPreviewOriginalDiagnostic, ContextPreviewError } from '../../src/i18n/context-preview'
import { prepareCanonContextLocale } from '../../src/i18n/canon-context'
import * as canonLocale from '../../src/i18n/canon-context'
import { translate } from '../../src/i18n/core'
import { RegisteredContextError } from '../../src/i18n/registered-context-error'
import { registeredContextTranslator } from '../../src/i18n/registered-context'
import { canonContextError } from '../../src/i18n/canon-context-error'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { readStateCardFields } from '../../src/lib/types/state-card'
import { stateFieldsFailureText } from '../../src/i18n/state-card'
import { db } from '../../src/lib/db/schema'
import * as gateway from '../../src/lib/prose/gateway-context'
import ChapterContextPreview from '../../src/components/editor/ChapterContextPreview'
import ChapterEditor from '../../src/components/editor/ChapterEditor'
import { ToastProvider } from '../../src/components/shared/Toast'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { exportProjectJSON } from '../../src/lib/export/json-export'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { seedContextPreviewFixture } from '../fixtures/i18n/context-preview-fixture'

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounts: Array<{ host: HTMLDivElement; root: Root }> = []
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_NETWORK_OR_MODEL') }))
  await db.delete(); await db.open()
})
afterEach(async () => {
  for (const { host, root } of mounts.splice(0)) { await act(async () => root.unmount()); host.remove() }
  expect(fetch).not.toHaveBeenCalled(); vi.restoreAllMocks(); setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs(); db.close()
})
function mount() { const host = document.createElement('div'); document.body.append(host); const root = createRoot(host); mounts.push({ host, root }); return { host, root } }
async function settle(predicate: () => boolean) {
  const deadline = Date.now() + 5000
  while (Date.now() < deadline) { let ready = false; await act(async () => { await new Promise(resolve => setTimeout(resolve, 5)); ready = predicate() }); if (ready) return }
  throw new Error('CONTEXT_PREVIEW_DID_NOT_SETTLE')
}
const button = (host: HTMLElement, text: string) => { const found = [...host.querySelectorAll('button')].find(b => b.textContent?.trim() === text); if (!found) throw new Error(`MISSING_BUTTON:${text}`); return found }
const byAria = (host: HTMLElement, label: string) => [...host.querySelectorAll<HTMLButtonElement>('button')].find(b => b.getAttribute('aria-label') === label)!
async function projectHash(id: number) { const value = await exportProjectJSON(id); value.exportedAt = 0; return hashCanonicalValue(value) }
function renderEditor(root: Root, f: Awaited<ReturnType<typeof seedContextPreviewFixture>>) {
  root.render(createElement(MemoryRouter, null, createElement(ToastProvider, null, createElement(DialogProvider, null, createElement(ChapterEditor, { project: f.project, outlineNodeId: f.current.outlineNodeId })))))
}

it.each(SUPPORTED_LOCALES)('%s localizes preview controls, captions and aria while preserving the exact actual packet', async locale => {
  await changeLanguage(locale)
  const f = await seedContextPreviewFixture(), assembly = await gateway.prepareProseGatewayAssemblyV1({ locale, projectId: f.scope.projectId, scope: f.scope, worldGroupId: null, chapterId: f.current.chapterId, outlineNodeId: f.current.outlineNodeId, operation: 'generate', authorRequest: 'Original request', config: f.config })
  const { root, host } = mount(), operation = vi.fn(), refresh = vi.fn(), toggle = vi.fn()
  await act(async () => root.render(createElement(ChapterContextPreview, { operation: 'generate', assembly, onOperationChange: operation, onRefresh: refresh, stateCards: f.cards, matchedIds: [f.cards[0].id!], extraIds: [f.cards[1].id!], stateListExpanded: true, onToggleStateList() {}, onToggleStateCard: toggle })))
  expect(host.querySelector('section')!.getAttribute('aria-label')).toBe(t(locale, 'sectionTitle'))
  const select = host.querySelector('select')!
  expect(select.getAttribute('aria-label')).toBe(t(locale, 'purposeLabel')); expect([...select.options].map(o => o.value)).toEqual(['generate', 'continue', 'review'])
  expect(host.textContent).toContain(t(locale, 'packetSummary', { operation: t(locale, 'operationGenerate'), count: 2 }))
  expect(host.querySelector('[data-context-packet-content]')!.textContent).toBe(assembly.contextGatewayExecution.contextPacket.content)
  expect(byAria(host, t(locale, 'cardAria', { name: f.cards[0].entityName })).disabled).toBe(true)
  await act(async () => { button(host, t(locale, 'refresh')).click(); byAria(host, t(locale, 'cardAria', { name: f.cards[1].entityName })).click(); select.value = 'review'; select.dispatchEvent(new Event('change', { bubbles: true })) })
  expect(refresh).toHaveBeenCalledOnce(); expect(toggle).toHaveBeenCalledWith(f.cards[1].id); expect(operation).toHaveBeenCalledWith('review')
  if (locale !== 'zh-CN') {
    // This check is explicitly for controls. The frozen packet is separately
    // preserved above; Work intent has separate full native-path regressions,
    // while the remaining packet bodies still need their own semantic audit.
    const clone = host.cloneNode(true) as HTMLElement
    clone.querySelector('[data-context-packet-content]')!.remove(); clone.querySelectorAll('[data-i18n-origin="author"]').forEach(n => n.remove())
    expect(clone.textContent).not.toMatch(/\p{Script=Han}/u)
    for (const control of host.querySelectorAll('[aria-label]')) { let text = control.getAttribute('aria-label')!; for (const card of f.cards) text = text.split(card.entityName).join(''); expect(text).not.toMatch(/\p{Script=Han}/u) }
  }
})

it.each(SUPPORTED_LOCALES)('%s retains known failure identities, author values and opaque original diagnostics', async locale => {
  await changeLanguage(locale); await prepareCanonContextLocale(locale)
  let state: unknown; try { readStateCardFields({ entityName: '作者 {name} 😀', fields: '{private-broken' }) } catch (cause) { state = cause }
  const causes = [new RegisteredContextError(registeredContextTranslator('zh-CN'), 'errorFutureDetailWrittenTitle', { title: '作者 {title} 😀' }), canonContextError('not-found', 'errorNotFound', { resource: '作者 {resource} 😀' }), state, new ContextPreviewError('errorWorkChanged'), new LocalizedMessageError('zh-CN', 'common.unavailable'), new Error('opaque 原始 diagnostic')]
  const { root, host } = mount()
  for (const cause of causes) {
    await act(async () => root.render(createElement(ChapterContextPreview, { operation: 'review', error: { cause }, onOperationChange() {}, onRefresh() {}, stateCards: [], matchedIds: [], extraIds: [], stateListExpanded: false, onToggleStateList() {}, onToggleStateCard() {} })))
    expect(host.querySelector('[role="alert"]')!.textContent).toBe(t(locale, 'failed', { detail: displayContextPreviewFailure(locale, cause) }))
    expect(host.querySelector('[data-context-packet-content]')).toBeNull()
    const diagnostic = contextPreviewOriginalDiagnostic(cause)
    if (diagnostic) { expect(host.querySelector('[data-i18n-origin="original-diagnostic"]')!.textContent).toBe(diagnostic); expect(host.querySelector('details')!.open).toBe(false) }
    else expect(host.querySelector('[data-i18n-origin="original-diagnostic"]')).toBeNull()
    if (locale !== 'zh-CN') expect(host.querySelector('[role="alert"]')!.textContent!.split('作者 {name} 😀').join('').split('作者 {title} 😀').join('').split('作者 {resource} 😀').join('')).not.toMatch(/\p{Script=Han}/u)
  }
})

it.each(SUPPORTED_LOCALES.filter(l => l !== 'zh-CN'))('%s refreshes the real editor preview, drops stale language packets and keeps the manuscript and focus', async locale => {
  const f = await seedContextPreviewFixture(), actual = gateway.prepareProseGatewayAssemblyV1
  const seen: Array<Parameters<typeof actual>[0]> = []
  let held = false, release!: () => void, hold = true
  vi.spyOn(gateway, 'prepareProseGatewayAssemblyV1').mockImplementation(async input => {
    const value = await actual(input); seen.push(input)
    if (hold && input.scope && input.locale === locale) { held = true; await new Promise<void>(resolve => { release = resolve }) }
    return value
  })
  const { root, host } = mount(); await act(async () => renderEditor(root, f))
  await act(async () => button(host, editorUiTextV1(getLang(), 'ChapterEditorHeader_6fc38ef3')).click())
  await settle(() => !!host.querySelector('[data-testid="context-preview-packet"]'))
  await act(async () => button(host, t('zh-CN', 'expandFocus')).click())
  const extra = byAria(host, t('zh-CN', 'cardAria', { name: f.cards[1].entityName }))
  expect(extra.disabled).toBe(false); expect(extra.getAttribute('aria-pressed')).toBe('false')
  await act(async () => extra.click())
  expect(extra.getAttribute('aria-pressed')).toBe('true')
  const editor = host.querySelector('[contenteditable="true"]'), originalBody = (await db.chapters.get(f.current.chapterId))!.content, before = await projectHash(f.scope.projectId)
  expect(editor).not.toBeNull()
  await act(async () => { await changeLanguage(locale) })
  await settle(() => held)
  expect(host.querySelector('[data-testid="context-preview-packet"]')).toBeNull()
  hold = false; await act(async () => release())
  await settle(() => !!host.querySelector('[data-testid="context-preview-packet"]'))
  const section = host.querySelector('section')!
  expect(section.getAttribute('aria-label')).toBe(t(locale, 'sectionTitle'))
  expect(byAria(section, t(locale, 'cardAria', { name: f.cards[1].entityName })).getAttribute('aria-pressed')).toBe('true')
  expect(host.querySelector('[contenteditable="true"]')).toBe(editor)
  const select = section.querySelector('select')!
  await act(async () => { select.value = 'review'; select.dispatchEvent(new Event('change', { bubbles: true })) })
  await settle(() => !!host.querySelector('[data-testid="context-preview-packet"]') && section.querySelector('select')?.getAttribute('aria-label') === t(locale, 'purposeLabel') && section.querySelector('select')?.value === 'review')
  await settle(() => seen.some(i => i.scope && i.locale === locale && i.operation === 'review' && i.authorRequest === t(locale, 'reviewRequest')))
  expect((await db.chapters.get(f.current.chapterId))!.content).toBe(originalBody)
  expect(await projectHash(f.scope.projectId)).toBe(before)
}, 15_000)

it.each(SUPPORTED_LOCALES)('%s shows native damaged-card recovery in the real editor and retains raw storage', async locale => {
  await changeLanguage(locale)
  const f = await seedContextPreviewFixture(true), { root, host } = mount()
  await act(async () => renderEditor(root, f))
  const warning = host.querySelector('[data-testid="state-card-data-warning"]')!
  expect(warning).not.toBeNull(); expect(warning.textContent).toContain(t(locale, 'repairState'))
  expect(warning.textContent).toContain(stateFieldsFailureText(locale, (() => { try { readStateCardFields(f.cards[1]) } catch (error) { return error } })()))
  await act(async () => button(host, editorUiTextV1(getLang(), 'ChapterEditorHeader_6fc38ef3')).click())
  await settle(() => !!host.querySelector('section[aria-label] [role="alert"]'))
  if (locale !== 'zh-CN') expect(warning.textContent!.split(f.cards[1].entityName).join('')).not.toMatch(/\p{Script=Han}/u)
  expect((await db.stateCards.get(f.cards[1].id!))!.fields).toBe('{private-broken')
})

it('keeps preview rendering free of copied Chinese display literals', () => {
  const file = 'src/components/editor/ChapterContextPreview.tsx', source = readFileSync(file, 'utf8'), ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
  const walk = (node: ts.Node) => { if (ts.isStringLiteralLike(node) || ts.isJsxText(node)) expect(node.text).not.toMatch(/\p{Script=Han}/u); ts.forEachChild(node, walk) }
  walk(ast)
})

it('replaces a prior lazy-resource failure when a different retained error arrives', async () => {
  await changeLanguage('en'); await prepareCanonContextLocale('en')
  const prepare = vi.spyOn(canonLocale, 'prepareCanonContextLocale').mockRejectedValue(new LocalizedMessageError('en', 'common.unavailable', undefined, new Error('OLD_RESOURCE_DIAGNOSTIC')))
  const { root, host } = mount(), props = { operation: 'review' as const, onOperationChange() {}, onRefresh() {}, stateCards: [], matchedIds: [], extraIds: [], stateListExpanded: false, onToggleStateList() {}, onToggleStateCard() {} }
  await act(async () => root.render(createElement(ChapterContextPreview, { ...props, error: { cause: new RegisteredContextError(registeredContextTranslator('en'), 'errorFutureDetailTarget') } })))
  await settle(() => !!host.querySelector('[role="alert"]')?.textContent?.includes(translate('en', 'common.unavailable')))
  let cause: unknown
  try { readStateCardFields({ entityName: 'Exact author', fields: '{broken' }) } catch (error) { cause = error }
  await act(async () => root.render(createElement(ChapterContextPreview, { ...props, error: { cause } })))
  expect(host.querySelector('[role="alert"]')!.textContent).toBe(t('en', 'failed', { detail: stateFieldsFailureText('en', cause)! }))
  expect(host.textContent).not.toContain('OLD_RESOURCE_DIAGNOSTIC'); expect(prepare).toHaveBeenCalledOnce()
})
