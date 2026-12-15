import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import snapshots from '../fixtures/i18n/inspiration-snapshot-legacy-v1.json'
import { useInspirationPromptConfig } from '../../src/hooks/useInspirationPromptConfig'
import PromptRunPanel from '../../src/components/shared/PromptRunPanel'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { prepareBuiltinPromptLocale, resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { db } from '../../src/lib/db/schema'
import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { useInspirationWorkspaceStore as workspaces } from '../../src/stores/inspiration-workspace'
import { usePromptStore } from '../../src/stores/prompt'
import { freezePromptExecutionOptionsV1, parsePromptTemplateSelectionV1 } from '../../src/lib/agent/prompt-execution'
import { resetPendingEditCoordinatorForTestsV1, flushPendingEditsV1 } from '../../src/lib/authoring/pending-edit-coordinator'
import { parseInspirationPromptConfigV1, type InspirationPromptConfigModuleV1 } from '../../src/lib/inspiration/prompt-config'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import type { Project } from '../../src/lib/types'

prepareLanguageSwitches(['es'])

let root: Root, host: HTMLDivElement, controller: ReturnType<typeof useInspirationPromptConfig>
let project: Project, moduleKey: InspirationPromptConfigModuleV1
function Harness() {
  controller = useInspirationPromptConfig(project, moduleKey)
  return <PromptRunPanel defaultOpen moduleKey={moduleKey} configuration={controller.configuration}
    parameterValues={controller.parameters} onParamChange={controller.onParamChange}
    systemOverride={controller.system} onSystemOverrideChange={text => controller.editText('system', text)}
    userOverride={controller.user} onUserOverrideChange={text => controller.editText('user', text)} />
}
async function mount(from: string) {
  const row = snapshots.rows.find(row => row.moduleKey === moduleKey && row.from === from)!
  const selection = parsePromptTemplateSelectionV1({ template: row.snapshot, templateHash: row.templateHash }, moduleKey)
  const { scope } = await createWorkspace({ name: 'Original author 原文', description: '', genres: [], status: 'drafting', targetWordCount: 1000 }, { kind: 'novel', novelProfile: 'long' })
  project = (await db.projects.get(scope.projectId))!
  await workspaces.getState().load(scope)
  await workspaces.getState().savePromptConfig(scope, { expected: null, modes: { [moduleKey]: { kind: 'bound', ...selection } } })
  usePromptStore.setState({ templates: [{ ...SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === moduleKey)!, id: 601, createdAt: 1, updatedAt: 1 }], loaded: true })
  await act(async () => root.render(<DialogProvider><ToastProvider><Harness /></ToastProvider></DialogProvider>))
  await vi.waitFor(async () => {
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 0)) })
    expect({ ready: controller.ready, error: controller.error }).toEqual({ ready: true, error: '' })
  })
  act(() => {
    const details = host.querySelector('details')!
    details.open = true; details.dispatchEvent(new Event('toggle', { bubbles: true }))
  })
}
beforeEach(async () => {
  vi.stubEnv('DEV', true); window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN')
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_INSPIRATION_CONFIG_TEST') }))
  await db.delete(); await db.open(); localStorage.clear(); resetPendingEditCoordinatorForTestsV1()
  workspaces.setState({ scope: null, workspace: null, fragments: [], versions: [], loading: false })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove(); expect(fetch).not.toHaveBeenCalled()
  setLang('zh-CN'); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs(); resetPendingEditCoordinatorForTestsV1()
  usePromptStore.setState({ templates: [], loaded: false }); db.close()
})

it.each(['inspiration.reverse', 'inspiration.reverse.multiworld'] as const)('%s switches the actual saved native template editor in place, without Work or draft writes', async module => {
  moduleKey = module; await mount('de')
  const rowsBefore = await db.inspirationWorkspaces.toArray(), draftsBefore = localStorage.getItem(`sf-inspiration-draft-v2-${project.id}-${project.activeWorldId}:${project.activeWorkId}`)
  const editor = host.querySelector('textarea')!; editor.focus(); editor.setSelectionRange(7, 15)
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { expect(await changeLanguage(locale)).toBe(true) })
    expect(controller.ready).toBe(true); expect(controller.error).toBe('')
    const seed = SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === moduleKey)!
    const native = resolveBuiltinPrompt({ ...seed, createdAt: 0, updatedAt: 0 }, locale)
    expect(controller.configuration.template?.systemPrompt).toBe(native.systemPrompt)
    expect(editor.value).toBe(native.systemPrompt)
    expect(host.querySelector('textarea')).toBe(editor); expect(document.activeElement).toBe(editor)
    expect(await db.inspirationWorkspaces.toArray()).toEqual(rowsBefore)
    expect(localStorage.getItem(`sf-inspiration-draft-v2-${project.id}-${project.activeWorldId}:${project.activeWorkId}`)).toBe(draftsBefore)
  }
  const request = await controller.prepareRequest('fr')
  expect(request.selection?.template.systemPrompt).toBe(resolveBuiltinPrompt({ ...SYSTEM_PROMPT_SEEDS.find(seed => seed.moduleKey === moduleKey)!, createdAt: 0, updatedAt: 0 }, 'fr').systemPrompt)
  expect(await db.inspirationWorkspaces.toArray()).toEqual(rowsBefore)
})

it('preserves authored overrides through switching and saves a new inactive clone from the visible native base', async () => {
  moduleKey = 'inspiration.reverse'; await mount('en')
  const author = 'AUTHOR 原文 {{inspiration}} 😀'
  await act(async () => { controller.editText('user', author); await flushPendingEditsV1() })
  const draftKey = `sf-inspiration-draft-v2-${project.id}-${project.activeWorldId}:${project.activeWorkId}`
  const beforeDraft = localStorage.getItem(draftKey), rows = await db.inspirationWorkspaces.toArray()
  const user = host.querySelectorAll('textarea')[1]; user.focus(); user.setSelectionRange(3, 9)
  for (const locale of ['fr', 'it', 'de'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(controller.user).toBe(author); expect(user.value).toBe(author)
    expect(host.querySelectorAll('textarea')[1]).toBe(user); expect(document.activeElement).toBe(user)
    expect(user.selectionStart).toBe(3); expect(user.selectionEnd).toBe(9)
    expect(localStorage.getItem(draftKey)).toBe(beforeDraft); expect(await db.inspirationWorkspaces.toArray()).toEqual(rows)
  }
  const nativeSystem = controller.configuration.template!.systemPrompt
  let saving!: Promise<void>
  await act(async () => { saving = controller.configuration.onSaveAs('Author 新版本'); await changeLanguage('es'); await saving })
  const created = (await db.promptTemplates.toArray()).find(template => template.name === 'Author 新版本')!
  expect(created.scope).toBe('user'); expect(created.isActive).toBe(false)
  expect(created.systemPrompt).toBe(nativeSystem); expect(created.userPromptTemplate).toBe(author)
  expect((await controller.prepareRequest('fr')).selection?.template.systemPrompt).toBe(nativeSystem)
})

it('captures the default template and requested language before the pending edit barrier', async () => {
  moduleKey = 'inspiration.reverse'; await mount('zh-CN')
  await act(async () => { await controller.configuration.onFollowDefault() })
  await prepareBuiltinPromptLocale('it')
  const old = usePromptStore.getState().templates[0]
  let pending!: Promise<Awaited<ReturnType<typeof controller.prepareRequest>>>
  act(() => {
    pending = controller.prepareRequest('it')
    usePromptStore.setState({ templates: [{ ...old, systemPrompt: 'LATE_SYSTEM_MUST_NOT_APPEAR' }] })
    setLang('es')
  })
  let request!: Awaited<typeof pending>
  await act(async () => { request = await pending })
  expect(request.selection?.template.systemPrompt).toBe(resolveBuiltinPrompt(old, 'it').systemPrompt)
  expect(JSON.stringify(request)).not.toContain('LATE_SYSTEM_MUST_NOT_APPEAR')
  const row = (await db.inspirationWorkspaces.toArray())[0]
  expect(parseInspirationPromptConfigV1(row.promptConfig)?.modes[moduleKey]).toEqual({ kind: 'follow-default' })
  await freezePromptExecutionOptionsV1({ request, instructionLocale: 'it' })
})

it('keeps the template visible when the real naming dialog opened even if language changes before confirmation', async () => {
  moduleKey = 'inspiration.reverse'; await mount('en')
  await act(async () => { await changeLanguage('fr') })
  const visibleSystem = controller.configuration.template!.systemPrompt
  act(() => { [...host.querySelectorAll('button')].slice(-1)[0].click() })
  const dialog = host.querySelector('[role="dialog"]')!
  expect(dialog).toBeTruthy()
  const input = dialog.querySelector('input')!, capturedName = input.value
  await act(async () => { await changeLanguage('es') })
  act(() => { [...dialog.querySelectorAll('button')].slice(-1)[0].click() })
  await vi.waitFor(async () => {
    await act(async () => { await flushPendingEditsV1() })
    expect(controller.configuration.template?.name).toBe(capturedName)
  })
  const saved = (await db.promptTemplates.toArray()).find(template => template.name === capturedName)!
  expect(saved.systemPrompt).toBe(visibleSystem); expect(saved.scope).toBe('user'); expect(saved.isActive).toBe(false)
})
