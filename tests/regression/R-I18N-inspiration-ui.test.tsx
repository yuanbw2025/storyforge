import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import exportGold from '../fixtures/i18n/inspiration-export-legacy-v1.json'
import InspirationPanel from '../../src/components/project/InspirationPanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { setLang } from '../../src/i18n'
import { inspirationUITranslator } from '../../src/i18n/inspiration-ui'
import { InspirationUIErrorV1 } from '../../src/i18n/inspiration-errors'
import { prepareBuiltinPromptLocale } from '../../src/i18n/builtin-prompts'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { usePromptStore } from '../../src/stores/prompt'
import { useInspirationWorkspaceStore } from '../../src/stores/inspiration-workspace'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import type { Project } from '../../src/lib/types'
import type { useIncrementalInspiration } from '../../src/hooks/useIncrementalInspiration'

prepareLanguageSwitches()

const model = vi.hoisted(() => ({ fusion: {} as ReturnType<typeof useIncrementalInspiration>, enable: vi.fn(async () => false) }))
vi.mock('../../src/hooks/useIncrementalInspiration', () => ({ useIncrementalInspiration: () => model.fusion }))
vi.mock('../../src/stores/world-group', () => ({ useWorldGroupStore: Object.assign(() => ({ enableMultiWorld: model.enable }), { getState: () => ({ groups: [] }) }) }))
let root: Root, host: HTMLDivElement, project: Project
async function render() {
  await act(async () => root.render(<DialogProvider><ToastProvider><InspirationPanel project={project} /></ToastProvider></DialogProvider>))
}
function uiText() {
  const copy = host.cloneNode(true) as HTMLElement
  for (const element of copy.querySelectorAll('[data-i18n-origin], [data-i18n-original-diagnostic]')) element.remove()
  return copy.textContent ?? ''
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK_IN_NATIVE_INSPIRATION_UI') }))
  await db.delete(); await db.open(); localStorage.clear(); resetPendingEditCoordinatorForTestsV1()
  const { scope } = await createWorkspace({ name: 'Original work title 原文', description: '', genres: [], status: 'drafting', targetWordCount: 1000 }, { kind: 'novel', novelProfile: 'long' })
  project = (await db.projects.get(scope.projectId))!
  await useInspirationWorkspaceStore.getState().load(scope)
  usePromptStore.setState({ templates: SYSTEM_PROMPT_SEEDS.filter(seed => seed.moduleKey.startsWith('inspiration.')).map((seed, index) => ({ ...seed, id: index + 101, createdAt: 1, updatedAt: 1 })), loaded: true })
  await prepareBuiltinPromptLocale('en')
  const fragment = { id: 'selected', text: 'Original fragment 原文', label: 'Original label 原文', sourceKind: 'author', createdAt: 1 }
  model.enable.mockClear()
  model.fusion = {
    ai: { isStreaming: false, output: '', error: null, errorCause: undefined, tokenUsage: undefined, stop: vi.fn() },
    copilot: { pendingCandidates: [], busy: false, loading: false, recoveryAvailable: false },
    action: 'full', mode: 'single', isMultiWorld: false, workspace: { fragments: [fragment], versions: [], loading: false },
    inspiration: 'Original inspiration 原文', setInspiration: vi.fn(), userHint: 'Original requirements 原文', setUserHint: vi.fn(),
    directionChoice: null, selectDirectionChoice: vi.fn(), clearDirectionChoice: vi.fn(),
    result: null, preparationResult: null, mwResult: null, mwAdopted: false, setMwAdopted: vi.fn(),
    selectedChars: new Set([0]), setSelectedChars: vi.fn(), fragmentLabel: 'Original label 原文', setFragmentLabel: vi.fn(),
    sourceKind: 'author', setSourceKind: vi.fn(), selectedFragmentIds: new Set(['selected']), setSelectedFragmentIds: vi.fn(),
    pendingDiff: null, confirmingFusion: false, fusionError: '', fusionFailure: undefined,
    addCurrentFragment: vi.fn(), generate: vi.fn(), confirmFusion: vi.fn(), discardFusion: vi.fn(async () => undefined),
    removeFragment: vi.fn(), pendingCandidate: null,
  } as unknown as ReturnType<typeof useIncrementalInspiration>
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); resetPendingEditCoordinatorForTestsV1(); usePromptStore.setState({ templates: [], loaded: false })
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); db.close()
})

it.each(['single', 'multiworld', 'compare'] as const)('%s renders the whole input/material/result page in all six languages and retains original fields, controls and focus without writes', async mode => {
  const old = exportGold.rows.find(row => row.input.mode === mode)!
  Object.assign(model.fusion, { mode, action: mode === 'compare' ? 'compare' : 'full', isMultiWorld: mode === 'multiworld',
    result: old.input.result, mwResult: old.input.mwResult, preparationResult: old.input.preparationResult })
  await render()
  await vi.waitFor(async () => {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(host.textContent).not.toContain('正在读取当前作品的模板配置')
  })
  const input = host.querySelector('textarea')!
  input.focus(); input.setSelectionRange(3, 9)
  const before = await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))
  for (const locale of SUPPORTED_LOCALES) {
    act(() => setLang(locale))
    const t = inspirationUITranslator(locale)
    expect(host.querySelector('h2')?.textContent).toBe(t('title'))
    expect(host.querySelector('textarea')).toBe(input); expect(input.value).toBe('Original inspiration 原文')
    expect(document.activeElement).toBe(input); expect([input.selectionStart, input.selectionEnd]).toEqual([3, 9])
    const source = host.querySelector<HTMLSelectElement>(`[aria-label="${t('sourceKind')}"]`)!
    expect([...source.options].map(option => option.value)).toEqual(['author', 'reference', 'research', 'other'])
    if (locale !== 'zh-CN') {
      expect(uiText().match(/.{0,30}\p{Script=Han}.{0,30}/gu) ?? []).toEqual([])
      for (const node of host.querySelectorAll<HTMLElement>('[placeholder], [title]')) for (const attr of ['placeholder', 'title']) expect(node.getAttribute(attr) ?? '').not.toMatch(/\p{Script=Han}/u)
    }
  }
  expect(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()]))).toEqual(before)
  expect(model.fusion.generate).not.toHaveBeenCalled(); expect(model.enable).not.toHaveBeenCalled()
  expect(model.fusion.userHint).toBe('Original requirements 原文')
})

it('keeps owned and low-level failure messages native on language changes, with exact original diagnostics only in closed details', async () => {
  const error = new InspirationUIErrorV1('errorLibraryFull', { limit: 24 })
  Object.assign(model.fusion, { fusionError: error.message, fusionFailure: error })
  await render()
  for (const locale of ['fr', 'de', 'it', 'es', 'en'] as const) {
    act(() => setLang(locale))
    expect(host.querySelector('[role="alert"]')?.textContent).toBe(error.formatNative(locale))
    expect(host.querySelector('[data-i18n-original-diagnostic]')).toBeNull()
  }
  Object.assign(model.fusion, { fusionError: 'ORIGINAL_STORAGE_ERROR 原文', fusionFailure: new Error('ORIGINAL_STORAGE_ERROR 原文'), fusionFailureContext: 'saveFailed' })
  await render()
  const diagnostic = host.querySelector('[data-i18n-original-diagnostic="master"]')!
  expect(diagnostic.textContent).toBe('ORIGINAL_STORAGE_ERROR 原文')
  expect(diagnostic.closest('details')?.open).toBe(false)
  expect(uiText()).not.toMatch(/\p{Script=Han}/u)
})
