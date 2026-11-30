import fs from 'node:fs'
import ts from 'typescript'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import legacy from '../fixtures/i18n/detail-ui-errors-legacy-v1.json'
import configGold from '../fixtures/i18n/outline-copilot-legacy-v1.json'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { DETAIL_UI_CATALOGS, DetailUiErrorV1, detailUiTranslator, type DetailUiErrorKey } from '../../src/i18n/detail-ui-source'
import { detailUiFailureText, detailBatchProgressText, detailScenePacesPresentation, detailSceneTaskPresentation } from '../../src/i18n/detail-ui'
import { DetailGenerationChangedErrorV1 } from '../../src/i18n/detail-generation-source'
import { useDetailedOutlineStore } from '../../src/stores/detailed-outline'
import { useOutlineStore } from '../../src/stores/outline'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import * as pendingEdits from '../../src/lib/authoring/pending-edit-coordinator'
import * as batchRunner from '../../src/lib/ai/batch-detail-runner'
import { db } from '../../src/lib/db/schema'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import type { AIConfig, DetailedScene, Project } from '../../src/lib/types'
import DetailedSceneCard from '../../src/components/outline/DetailedSceneCard'
import DetailedOutlineSidebar from '../../src/components/outline/DetailedOutlineSidebar'
import DetailedOutlinePanel from '../../src/components/outline/DetailedOutlinePanel'
import ScenePanel from '../../src/components/outline/ScenePanel'
import { ToastProvider } from '../../src/components/shared/Toast'

const stream = vi.hoisted(() => ({ calls: 0, failure: undefined as unknown }))
vi.mock('../../src/hooks/useAIStream', async () => {
  const React = await import('react')
  return { useAIStream: () => {
    const start = React.useCallback(async (_messages: unknown, _config: unknown, _meta: unknown, _resolution?: unknown, result?: { beforeModelDispatch?: () => Promise<void> }) => {
      stream.calls++; await result?.beforeModelDispatch?.(); throw stream.failure
    }, [])
    const restore = React.useCallback(() => {}, []), reset = React.useCallback(() => {}, [])
    return { output: '', isStreaming: false, error: null, tokenUsage: null, start, restore, reset, stop: reset }
  } }
})
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
const mounts: { root: Root; host: HTMLDivElement }[] = []
const originalStoreLoad = useDetailedOutlineStore.getState().loadAll
const scene: DetailedScene = { sceneId: 'original-scene', title: 'Original scene', summary: 'A keeper opens the gate.', characterIds: [], location: 'The pier', conflict: '', pace: 'medium', estimatedWords: 1200, notes: 'Original notes', goal: 'Keep the original goal.' }
async function mount(element: ReturnType<typeof createElement>) {
  const host = document.createElement('div'), root = createRoot(host); document.body.append(host); mounts.push({ root, host })
  await act(async () => root.render(element)); return host
}
async function unmount() { const entry = mounts.pop(); if (entry) { await act(async () => entry.root.unmount()); entry.host.remove() } }
async function language(locale: LangCode) { await act(async () => setLang(locale)) }
async function settled(check: () => void) { await vi.waitFor(async () => { await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) }); check() }) }
async function seed() {
  const { scope } = await seedCurrentWorkspace('The tide')
  await db.worlds.update(scope.worldId, { name: 'The tide world' })
  const id = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', { projectId: scope.projectId, parentId: null, worldGroupId: null,
    type: 'chapter', title: 'The tide', summary: 'A keeper chooses to open the gate.', order: 0, createdAt: 1, updatedAt: 1 }, { owner: 'work' })) as number
  const detail = await useDetailedOutlineStore.getState().getOrCreate(scope, id)
  await db.detailedOutlines.update(detail.id!, { scenes: [structuredClone(scene)], openingHook: 'The tide returns.', endingCliffhanger: 'A bell answers.', emotionArc: 'rising', lastUsedSummary: 'An earlier outline.' })
  return { scope, id, project: (await db.projects.get(scope.projectId))! as Project }
}
function panel(f: Awaited<ReturnType<typeof seed>>, compact: boolean) {
  return createElement(ToastProvider, null, compact
    ? createElement(ScenePanel, { project: f.project, outlineNodeId: f.id, chapterTitle: 'The tide', chapterSummary: 'A keeper chooses to open the gate.' })
    : createElement(DetailedOutlinePanel, { project: f.project, initialNodeId: f.id, onOpenChapter: vi.fn(), onOpenOutline: vi.fn() }))
}
const snapshot = () => Promise.all(['projects', 'worlds', 'works', 'outlineNodes', 'detailedOutlines'].map(async name => [name, await db.table(name).toArray()]))
function primaryText(host: HTMLElement) {
  const clone = host.cloneNode(true) as HTMLElement
  clone.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node => node.remove())
  return clone.textContent ?? ''
}
function controlValue(input: HTMLInputElement, value: string) {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.spyOn(Date, 'now').mockReturnValue(configGold.clock)
  resetPendingEditCoordinatorForTestsV1(); await db.delete(); await db.open()
  useDetailedOutlineStore.setState({ detailedOutlines: [], loading: false, loadedScope: null, loadError: null, loadFailure: null, loadAll: originalStoreLoad })
  useOutlineStore.setState({ nodes: [], loading: false, loadError: null })
  useAIConfigStore.setState({ config: structuredClone(configGold.fixture.config) as AIConfig, presets: [], taskRoutes: {} })
  stream.calls = 0; stream.failure = new DetailGenerationChangedErrorV1()
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('DETAIL_UI_REAL_NETWORK_FORBIDDEN') }))
})
afterEach(async () => {
  while (mounts.length) await unmount()
  expect(fetch).not.toHaveBeenCalled(); resetPendingEditCoordinatorForTestsV1(); db.close()
  setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('preserves every captured owned Error diagnostic, name and enumerable/JSON shape in all six languages', () => {
  expect(legacy.entries).toHaveLength(35)
  const keys = Object.keys(DETAIL_UI_CATALOGS['zh-CN']).filter(key => /^(?:error|store)/.test(key)) as DetailUiErrorKey[]
  for (const row of legacy.entries) {
    const key = keys.find(key => { try { return new DetailUiErrorV1(key, 'params' in row ? row.params : undefined).message === row.message } catch { return false } })
    expect(key, row.file + ':' + row.line).toBeDefined()
    const error = new DetailUiErrorV1(key!, 'params' in row ? row.params : undefined)
    expect(error.message).toBe(row.message); expect(error.name).toBe('Error'); expect(Object.keys(error)).toEqual([]); expect(JSON.stringify(error)).toBe('{}')
    for (const locale of SUPPORTED_LOCALES) if (locale !== 'zh-CN') expect(detailUiFailureText(locale, error)).not.toMatch(/\p{Script=Han}/u)
  }
})

it('retains explicit error identity and parameter snapshots without guessing from matching diagnostic strings', () => {
  const params = { field: 'scenes' }, error = new DetailUiErrorV1('storeFieldFormat', params)
  params.field = 'Later field'
  expect(error.params?.field).toBe('scenes'); expect(Object.isFrozen(error.params)).toBe(true)
  expect(detailUiFailureText('fr', new Error(error.message))).toBe(detailUiTranslator('fr')('errorOperation'))
  expect(detailUiFailureText('fr', error)).not.toBe(detailUiTranslator('fr')('errorOperation'))
})

it.each(SUPPORTED_LOCALES)('%s translates the real scene card while retaining dirty input, IME, focus, field identity and source values', async locale => {
  const onUpdate = vi.fn(), registrations = vi.spyOn(pendingEdits, 'registerPendingDraftFlusherV1')
  const host = await mount(createElement(DetailedSceneCard, { scene, index: 0, onUpdate, onDelete: vi.fn() }))
  const input = host.querySelector<HTMLInputElement>('input[placeholder="场景标题..."]')!
  input.focus(); await act(async () => { input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })); controlValue(input, '作者草稿 {title} $& <script>') })
  const before = input.value, registered = registrations.mock.calls.length
  await language(locale)
  expect(host.querySelector('input')).toBe(input); expect(input.value).toBe(before); expect(document.activeElement).toBe(input)
  expect(input.placeholder).toBe(detailUiTranslator(locale)('titlePlaceholder'))
  expect(registrations).toHaveBeenCalledTimes(registered); expect(onUpdate).not.toHaveBeenCalled()
  expect([...host.querySelectorAll('option')].map(node => node.textContent)).toEqual(detailScenePacesPresentation(locale).map(item => item.label))
  expect(host.querySelector('select')!.value).toBe('medium')
  expect(host.querySelector('summary')!.textContent).toBe(detailUiTranslator(locale)('taskTitle'))
  if (locale !== 'zh-CN') expect(primaryText(host)).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('%s translates sidebar state and live batch phases without comparing translated strings or altering IDs', async locale => {
  await language(locale)
  const { id } = await seed(), chapter = (await db.outlineNodes.get(id))!, selected = vi.fn(), stopped = vi.fn()
  const host = await mount(createElement(DetailedOutlineSidebar, { chapters: [chapter], detailedOutlines: [], selectedNodeId: id,
    pendingNodeIds: new Set([id]), onSelect: selected, onBatchStart: vi.fn(), onBatchStop: stopped,
    batchProgress: { current: 1, completed: 0, total: 1, currentTitle: chapter.title, failures: [], stage: '原始阶段文字', stageKind: 'awaiting-confirmation' } }))
  const u = detailUiTranslator(locale)
  expect(host.querySelector('[aria-description]')!.getAttribute('aria-description')).toBe(u('statusPending'))
  expect(host.textContent).toContain(u('batchAwaiting', { title: chapter.title }))
  expect(host.querySelector('[title="'+u('statusPending')+'"]')!.className).toContain('text-warning')
  await act(async () => host.querySelector<HTMLButtonElement>('[aria-description]')!.click()); expect(selected).toHaveBeenCalledWith(id)
  await act(async () => host.querySelector<HTMLButtonElement>('[title="'+u('stop')+'"]')!.click()); expect(stopped).toHaveBeenCalledOnce()
  expect(await db.detailedOutlines.count()).toBe(1); expect(stream.calls).toBe(0)
})

it.each(SUPPORTED_LOCALES)('%s covers zero, one and two counts and preserves all six task and four pace identities', locale => {
  const u = detailUiTranslator(locale)
  for (const count of [0, 1, 2]) for (const key of ['sceneCount', 'characterCount', 'foreshadowCount', 'lengthApprox', 'lengthEstimated'] as const) {
    const value = u(key, { count }); expect(value).toContain(new Intl.NumberFormat(locale).format(count))
    if (locale !== 'zh-CN') expect(value).not.toMatch(/\p{Script=Han}/u)
  }
  expect(detailSceneTaskPresentation(locale).map(item => item.key)).toEqual(['entryState','goal','keyChoice','outcome','exitState','sceneFunction'])
  expect(detailScenePacesPresentation(locale).map(item => item.value)).toEqual(['slow','medium','fast','climax'])
  const progress = { current: 1, completed: 1, total: 1, currentTitle: 'Original title', failures: [], stage: '原始进度', stageKind: 'complete' as const, resultCounts: { generated: 1, skipped: 0, failed: 0 } }
  expect(detailBatchProgressText(locale, progress)).toBe(u('batchFinished', progress.resultCounts))
  expect(progress.stage).toBe('原始进度')
})

it.each(SUPPORTED_LOCALES)('%s renders both actual detail panels without fixed Chinese and without writing or generating', async locale => {
  const f = await seed(), before = await snapshot(); await language(locale)
  for (const compact of [true, false]) {
    const host = await mount(panel(f, compact)), u = detailUiTranslator(locale)
    await settled(() => expect(host.querySelector('[title="'+u('generateScenes')+'"]') ?? [...host.querySelectorAll('button')].find(node => node.textContent?.includes(u('generateScenes')))).toBeDefined())
    if (compact) await act(async () => host.querySelector<HTMLButtonElement>('button')!.click())
    expect(host.querySelector<HTMLInputElement>('input[placeholder="'+u('titlePlaceholder')+'"]')?.value).toBe('Original scene')
    if (locale !== 'zh-CN') expect(primaryText(host)).not.toMatch(/\p{Script=Han}/u)
    await unmount()
  }
  expect(await snapshot()).toEqual(before); expect(stream.calls).toBe(0)
})

it.each(SUPPORTED_LOCALES)('%s renders the actual instruction guard failure in both panels and retranslates the same notification without retrying', async locale => {
  const f = await seed(), before = await snapshot(); await language(locale)
  for (const compact of [true, false]) {
    const host = await mount(panel(f, compact)), u = detailUiTranslator(locale)
    const button = () => host.querySelector<HTMLElement>('[title="'+u('generateScenes')+'"]') ?? [...host.querySelectorAll('button')].find(node => node.textContent?.includes(u('generateScenes')))
    await settled(() => {
      expect(button()).toBeDefined()
      expect(button()!.className).not.toContain('pointer-events-none')
      expect((button() as HTMLButtonElement).disabled).not.toBe(true)
    })
    await act(async () => button()!.click())
    await settled(() => expect(host.textContent).toContain((stream.failure as DetailGenerationChangedErrorV1).formatNative(locale)))
    const calls = stream.calls, next = locale === 'fr' ? 'de' : 'fr'
    await language(next); expect(host.textContent).toContain((stream.failure as DetailGenerationChangedErrorV1).formatNative(next)); expect(stream.calls).toBe(calls)
    expect((stream.failure as Error).message).toBe('本次场景细纲指令或模板已变化，请重新准备后再生成。')
    await unmount(); await language(locale)
  }
  expect(await snapshot()).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('%s retains a real store load failure across language changes without rereading or rewriting data', async locale => {
  const f = await seed(), before = await snapshot(), error = new DetailUiErrorV1('storeDuplicateRead'); await language(locale)
  const loader = vi.spyOn(useDetailedOutlineStore.getState(), 'loadAll').mockImplementation(async () => { useDetailedOutlineStore.setState({ loading: false, loadError: error.message, loadFailure: error }) })
  const host = await mount(panel(f, false))
  await settled(() => expect(host.querySelector('[role="alert"]')!.textContent).toContain(error.formatNative(locale)))
  const count = loader.mock.calls.length, next = locale === 'fr' ? 'de' : 'fr'
  await language(next); expect(host.querySelector('[role="alert"]')!.textContent).toContain(error.formatNative(next)); expect(loader).toHaveBeenCalledTimes(count)
  expect(await snapshot()).toEqual(before); expect(stream.calls).toBe(0)
})

it.each(SUPPORTED_LOCALES)('%s shows an unknown storage diagnostic only in the original leaf while translating its primary notification', async locale => {
  const f = await seed(); await language(locale)
  stream.failure = new Error('底层原始诊断 {field} $& <script>')
  const host = await mount(panel(f, true)), u = detailUiTranslator(locale)
  await settled(() => {
    const button = host.querySelector<HTMLElement>('[title="'+u('generateScenes')+'"]')
    expect(button).not.toBeNull(); expect(button!.className).not.toContain('pointer-events-none')
  })
  await act(async () => host.querySelector<HTMLElement>('[title="'+u('generateScenes')+'"]')!.click())
  await settled(() => expect(host.querySelector('[data-i18n-original-diagnostic="toast"]')?.textContent).toBe((stream.failure as Error).message))
  expect(host.textContent).toContain(u('errorGenerateScenes'))
  expect(host.querySelector('[data-i18n-original-diagnostic="toast"]')!.closest('details')!.open).toBe(false)
  expect(host.querySelector('script')).toBeNull()
  if (locale !== 'zh-CN') expect(primaryText(host)).not.toMatch(/\p{Script=Han}/u)
  expect(stream.calls).toBe(1)
})

it.each(SUPPORTED_LOCALES)('%s freezes the batch language before the outer pending-save wait', async locale => {
  const f = await seed(), before = await snapshot(); await language(locale)
  const host = await mount(panel(f, false)), u = detailUiTranslator(locale)
  await settled(() => expect(host.querySelector('input[placeholder="'+u('titlePlaceholder')+'"]')).not.toBeNull())
  let release!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), originalFlush = pendingEdits.flushPendingEditsV1
  const flush = vi.spyOn(pendingEdits, 'flushPendingEditsV1').mockImplementation(async () => { await gate; return originalFlush() })
  const run = vi.spyOn(batchRunner, 'batchGenerateDetails').mockResolvedValue({ generated: 0, skipped: 0, failed: 0, cancelled: true, elapsed: 0, runIds: [] })
  const button = [...host.querySelectorAll('button')].find(node => node.textContent?.includes(u('batchGenerate')))!
  await act(async () => button.click()); expect(flush).toHaveBeenCalledOnce(); expect(run).not.toHaveBeenCalled()
  await language(locale === 'fr' ? 'de' : 'fr')
  await act(async () => release())
  await settled(() => expect(run).toHaveBeenCalledOnce())
  expect(run.mock.calls[0][0].locale).toBe(locale)
  expect(run.mock.calls[0][0].scope).toEqual(f.scope)
  expect(await snapshot()).toEqual(before); expect(stream.calls).toBe(0)
})

it('rejects new hard-coded visible text in any language and new owned literal Errors in the migrated display files', () => {
  const files = ['src/components/outline/ScenePanel.tsx','src/components/outline/DetailedOutlinePanel.tsx',
    'src/components/outline/DetailedOutlineSidebar.tsx','src/components/outline/DetailedSceneCard.tsx',
    'src/components/outline/useDetailedOutlineGenerationController.ts','src/stores/detailed-outline.ts']
  const failures: string[] = []
  function inspect(file: string, text: string) {
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.ES2020, true, file.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    function visit(node: ts.Node) {
      const human = (value: string) => /[\p{L}\p{N}]/u.test(value.trim())
      if (ts.isJsxText(node) && human(node.text)) failures.push(file + ': JSX text ' + node.text.trim())
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
        const parent = node.parent, value = node.text
        if (ts.isJsxAttribute(parent) && ['title','placeholder','label','aria-label','aria-description'].includes(parent.name.getText(source)) && human(value)) failures.push(file + ': visible attribute ' + value)
        if (ts.isPropertyAssignment(parent) && ['title','placeholder','label','message','loadError'].includes(parent.name.getText(source)) && human(value)) failures.push(file + ': visible property ' + value)
        if (ts.isNewExpression(parent) && parent.expression.getText(source) === 'Error' && human(value)) failures.push(file + ': literal Error ' + value)
        const legacyLog = file.endsWith('/ScenePanel.tsx') && value === '[ScenePanel] 采纳失败:'
          && ts.isCallExpression(parent) && parent.expression.getText(source) === 'console.error'
        const legacyDiagnostic = file === 'src/stores/detailed-outline.ts' && value === '细纲读取失败。'
          && ts.isConditionalExpression(parent) && parent.whenFalse === node
        if (/\p{Script=Han}/u.test(value) && !legacyLog && !legacyDiagnostic) failures.push(file + ': Han literal ' + value)
      }
      if (ts.isCallExpression(node) && node.expression.getText(source) === 'toast.error') {
        const arg = node.arguments[0]
        if (!arg || !ts.isCallExpression(arg) || arg.expression.getText(source) !== 'detailUiToastFailure') failures.push(file + ': unprojected toast error')
      }
      if (ts.isJsxExpression(node) && node.expression && ts.isPropertyAccessExpression(node.expression) && node.expression.name.text === 'message') failures.push(file + ': raw Error.message display')
      ts.forEachChild(node, visit)
    }
    visit(source)
  }
  for (const file of files) inspect(file, fs.readFileSync(file, 'utf8'))
  expect(failures).toEqual([])
  for (const text of ['const view = <p>Untranslated English</p>', 'const view = <input placeholder="New field" />',
    'toast.error(error.message)', 'const view = <span>{error.message}</span>', 'throw new Error("Untranslated failure")']) {
    const before = failures.length
    inspect('src/components/outline/Future.tsx', text)
    expect(failures.length).toBeGreaterThan(before)
  }
})
