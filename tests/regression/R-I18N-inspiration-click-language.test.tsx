import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useIncrementalInspiration } from '../../src/hooks/useIncrementalInspiration'
import { setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { formatInspirationGenerationRequestV1 } from '../../src/i18n/inspiration-request'
import { inspirationDirectionIndexFromRequest } from '../../src/lib/inspiration/preparation'
import { parsePromptTemplateSelectionV1, verifyPromptTemplateSelectionV1 } from '../../src/lib/agent/prompt-execution'
import { isInspirationPreparationMode } from '../../src/lib/inspiration/preparation'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import { useInspirationWorkspaceStore as workspace } from '../../src/stores/inspiration-workspace'
import { INSPIRATION_I18N_MODES, restoreInspirationI18NFixtureV1 } from '../helpers/inspiration-i18n-fixture'
import type { Project } from '../../src/lib/types'

prepareLanguageSwitches()

const model = vi.hoisted(() => ({ submit: vi.fn(), stop: vi.fn() }))
vi.mock('../../src/components/agent/useMasterCopilot', () => ({ useMasterCopilot: () => ({
  pendingCandidates: [], busy: false, error: null, stop: model.stop, submitTargetedRequest: model.submit,
}) }))
let host: HTMLDivElement, root: Root | undefined, controller: ReturnType<typeof useIncrementalInspiration>
const gates: Array<() => void> = []
const actualAddFragment = workspace.getState().addFragment
function Harness({ project }: { project: Project }) { controller = useIncrementalInspiration(project, () => undefined); return null }
async function mount(mode: typeof INSPIRATION_I18N_MODES[number], history = false) {
  const fixture = await restoreInspirationI18NFixtureV1(mode, history)
  workspace.setState({ scope: null, workspace: null, fragments: [], versions: [], loading: false })
  const project = (await db.projects.get(fixture.row.input.projectId))!
  root = createRoot(host); await act(async () => root!.render(<Harness project={project} />))
  if (isInspirationPreparationMode(mode)) act(() => controller.setAction(mode))
  await vi.waitFor(async () => {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(controller.workspace.loading).toBe(false); expect(controller.mode).toBe(mode)
  })
  return project
}
function holdFragmentSave() {
  let release!: () => void, entered!: () => void
  const gate = new Promise<void>(resolve => { release = resolve }), ready = new Promise<void>(resolve => { entered = resolve })
  gates.push(release)
  const save = vi.fn(async (...args: Parameters<typeof actualAddFragment>) => { entered(); await gate; return actualAddFragment(...args) })
  // The real hook reads the Zustand action in its render, before the click.
  workspace.setState({ addFragment: save })
  return { save, release, ready }
}
beforeEach(() => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_MODEL_OR_NETWORK_IN_INSPIRATION_CLICK_TEST') }))
  localStorage.clear(); model.submit.mockReset(); model.stop.mockReset(); workspace.setState({ addFragment: actualAddFragment })
  host = document.createElement('div'); document.body.append(host)
})
afterEach(async () => {
  for (const release of gates.splice(0)) release()
  if (root) await act(async () => root!.unmount()); root = undefined; host.remove()
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); db.close()
  workspace.setState({ addFragment: actualAddFragment }); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); usePromptStore.setState({ templates: [], loaded: false })
})

it.each(SUPPORTED_LOCALES)('%s captures every action before actual fragment saving; later template/language/input changes and duplicate clicks do not replace the admitted request', async locale => {
  await prepareBuiltinPromptLocale(locale)
  for (const mode of INSPIRATION_I18N_MODES) {
    model.submit.mockClear(); await mount(mode)
    const moduleKey = isInspirationPreparationMode(mode) ? `inspiration.prepare.${mode}` : mode === 'multiworld' ? 'inspiration.reverse.multiworld' : 'inspiration.reverse'
    const template = structuredClone(usePromptStore.getState().templates.find(template => template.moduleKey === moduleKey)!)
    let held!: ReturnType<typeof holdFragmentSave>
    act(() => { held = holdFragmentSave(); controller.setInspiration('CLICK_AUTHOR 原文'); controller.setUserHint('CLICK_HINT 原文 {hint}') })
    setLang(locale)
    let pending!: Promise<void>
    await act(async () => { pending = controller.generate(); await held.ready })
    expect(controller.ai.isStreaming).toBe(true); expect(model.submit).not.toHaveBeenCalled()
    await act(async () => {
      await controller.generate()
      controller.setUserHint('LATE_HINT_MUST_NOT_APPEAR')
      usePromptStore.setState({ templates: usePromptStore.getState().templates.map(template => ({ ...template, systemPrompt: 'LATE_TEMPLATE_MUST_NOT_APPEAR' })) })
      setLang(locale === 'fr' ? 'es' : 'fr')
    })
    expect(held.save).toHaveBeenCalledOnce()
    await act(async () => { held.release(); await pending })
    expect(model.submit).toHaveBeenCalledOnce(); expect(controller.ai.isStreaming).toBe(false)
    const [request, task, capturedLocale] = model.submit.mock.calls[0]
    expect(capturedLocale).toBe(locale)
    expect(request).toBe(formatInspirationGenerationRequestV1({ mode, userHint: 'CLICK_HINT 原文 {hint}', locale }))
    expect(task.instruction).toBe(request)
    expect(task.skillId).toBe(isInspirationPreparationMode(mode) ? 'inspiration.prepare' : 'inspiration.reverse')
    const selection = parsePromptTemplateSelectionV1(task.promptExecution.selection, task.promptExecution.moduleKey)
    await verifyPromptTemplateSelectionV1(selection)
    expect(selection.template.systemPrompt).toBe(resolveBuiltinPrompt(template, locale).systemPrompt)
    expect(JSON.stringify(task)).not.toContain('LATE_')
    const fragment = workspace.getState().fragments.find(fragment => fragment.text === 'CLICK_AUTHOR 原文')!
    expect(fragment).toBeTruthy(); expect(task.inspirationFragmentIds).toContain(fragment.id)
    expect(await db.agentRuns.count()).toBe(0)
    await act(async () => { root!.unmount(); workspace.setState({ addFragment: actualAddFragment }) }); root = undefined
  }
})

it('stops the preparation barrier without submitting or retrying when the author cancels', async () => {
  await mount('single')
  let held!: ReturnType<typeof holdFragmentSave>
  act(() => { held = holdFragmentSave(); controller.setInspiration('CANCELLED_AUTHOR_INPUT') })
  let pending!: Promise<void>
  await act(async () => { pending = controller.generate(); await held.ready })
  act(() => controller.ai.stop())
  await act(async () => { held.release(); await pending })
  expect(model.submit).not.toHaveBeenCalled(); expect(model.stop).toHaveBeenCalledOnce()
  expect(controller.ai.isStreaming).toBe(false); expect(controller.inspiration).toBe('CANCELLED_AUTHOR_INPUT')
})

it('retains a rejected submission and never retries through a second request after the language changes', async () => {
  await mount('single')
  const failure = new Error('DISPATCH_RESULT_UNKNOWN')
  model.submit.mockImplementationOnce(async () => { setLang('fr'); throw failure })
  act(() => { setLang('en'); controller.setInspiration('AUTHOR_ORIGINAL') })
  await act(async () => { await controller.generate() })
  expect(model.submit).toHaveBeenCalledOnce()
  expect(model.submit.mock.calls[0][2]).toBe('en')
  expect(controller.ai.isStreaming).toBe(false)
  expect(controller.fusionFailure).toBe(failure)
  expect(controller.fusionFailureContext).toBe('generateFailed')
  expect(controller.inspiration).toBe('AUTHOR_ORIGINAL')
  expect(await db.agentRuns.count()).toBe(0)
})

it('appends an English direction once to the original hint without creating selection metadata', async () => {
  const project = await mount('compare', true)
  const draftKey = `sf-inspiration-draft-v2-${project.id}-${project.activeWorldId}:${project.activeWorkId}`
  const title = controller.preparationResult!.proposals[1].title
  const original = '  AUTHOR_REQUIREMENTS 原文 \r\n【准备方向选择】灵感方向选择=1。保留原有备注。  '
  act(() => { controller.setUserHint(original); setLang('en') })
  await act(async () => { await controller.selectDirectionChoice({ kind: 'compare', index: 2, title }) })
  const selected = controller.userHint
  expect(selected.startsWith(original + '\n')).toBe(true)
  expect(inspirationDirectionIndexFromRequest(selected)).toBe(2)
  expect(selected).toContain(title)
  await vi.waitFor(() => expect(JSON.parse(localStorage.getItem(draftKey)!).userHint).toBe(selected))
  const saved = JSON.parse(localStorage.getItem(draftKey)!)
  expect(saved.action).toBe('deepen'); expect(saved).not.toHaveProperty('inspirationDirectionChoiceV1')
  await act(async () => setLang('fr'))
  expect(controller.userHint).toBe(selected)
  await act(async () => setLang('en'))
  act(() => controller.setSelectedFragmentIds(new Set(['selected'])))
  await act(async () => { await controller.generate() })
  expect(model.submit).toHaveBeenCalledOnce(); expect(model.submit.mock.calls[0][2]).toBe('en')
  const request = model.submit.mock.calls[0][0]
  expect(request).toBe(formatInspirationGenerationRequestV1({ mode: 'deepen', userHint: selected, locale: 'en' }))
  expect(request).toContain(original); expect(inspirationDirectionIndexFromRequest(request)).toBe(2)
  expect(await db.agentRuns.count()).toBe(0)
})

it('restores the entire legacy hint and retains optional saved metadata without interpreting or rewriting it', async () => {
  const project = await mount('deepen', true)
  const key = `sf-inspiration-draft-v2-${project.id}-${project.activeWorldId}:${project.activeWorkId}`
  const raw = '  AUTHOR_ORIGINAL 原文\r\n【准备方向选择】灵感方向选择=2。从最近已确认方向比较中选择第2项“Original title 原文”，沿此方向深化；保留作者原有要求。  '
  const choice = { kind: 'compare', index: 2, title: 'Original title 原文' }
  localStorage.setItem(key, JSON.stringify({ action: 'deepen', userHint: raw, inspirationDirectionChoiceV1: choice, preservedUnknown: { original: '原文' } }))
  await act(async () => root!.unmount()); root = createRoot(host)
  await act(async () => root!.render(<Harness project={project} />))
  await vi.waitFor(async () => {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect(controller.userHint).toBe(raw)
  })
  await act(async () => setLang('en'))
  expect(controller.userHint).toBe(raw)
  act(() => controller.setUserHint(raw + '\nAUTHOR ADDED'))
  await vi.waitFor(() => expect(JSON.parse(localStorage.getItem(key)!).userHint).toBe(raw + '\nAUTHOR ADDED'))
  const saved = JSON.parse(localStorage.getItem(key)!)
  expect(saved.inspirationDirectionChoiceV1).toEqual(choice)
  expect(saved.preservedUnknown).toEqual({ original: '原文' })
  expect(model.submit).not.toHaveBeenCalled()
})
