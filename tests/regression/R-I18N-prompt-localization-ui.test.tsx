import { getLang as workflowDisplayLocale } from '../../src/i18n'
import { translateWorkflowUi } from '../../src/i18n/workflow-ui'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import WorkflowRunner from '../../src/components/settings/prompt/WorkflowRunner'
import PromptTemplateEditor from '../../src/components/settings/prompt/PromptTemplateEditor'
import PromptControlEditor from '../../src/components/node-authoring/PromptControlEditor'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { usePromptStore } from '../../src/stores/prompt'
import { db } from '../../src/lib/db/schema'
import { CRAFT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-craft'
import { getPromptPreviewVars } from '../../src/lib/ai/prompt-preview-vars'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { createLinearWorkflowGraph } from '../../src/lib/workflow/graph'
import { renderAuthoringPromptControl } from '../../src/lib/node-authoring/prompt-control'
import type { AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'
import type { ChatMessage, PromptWorkflow, PromptWorkflowStep, PromptTemplate } from '../../src/lib/types'
import { changeLanguage, setLang, translate, useTranslation } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import * as builtinPrompts from '../../src/i18n/builtin-prompts'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import * as contextAssembly from '../../src/lib/registry/assemble-context'

const transport = vi.hoisted(() => ({ start: vi.fn(async (_messages: ChatMessage[]) => 'SYNTHETIC_DRAFT') }))
vi.mock('../../src/hooks/useAIStream', () => ({ useAIStream: () => ({ start: transport.start, output: '', isStreaming: false, error: null, tokenUsage: null }) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let root: Root
let host: HTMLDivElement
const node = (config: Record<string, unknown>): AuthoringNodeInstance => ({ id: 'prompt', templateId: 'control.prompt', templateVersion: 1, title: 'Prompt', x: 0, y: 0, config, inputs: [], outputs: [] })
const find = (id = 'CRAFT-IDEA') => usePromptStore.getState().templates.find(row => row.assetId === id)!
const workflow = (template: PromptTemplate): PromptWorkflow => {
  const steps = [{ stepId: 'one', label: 'Candidate', promptModuleKey: template.moduleKey, templateId: template.id, inputValues: { text: 'A clockmaker keeps other people’s secrets.' }, userHint: 'Keep the same protagonist.' }]
  return { scope: 'user', name: 'Language path', description: '', steps, graph: createLinearWorkflowGraph(steps), createdAt: 1, updatedAt: 1 }
}
const mount = (element: ReactElement) => act(async () => root.render(<DialogProvider><ToastProvider>{element}</ToastProvider></DialogProvider>))
const start = async () => {
  const button = [...host.querySelectorAll('button')].find(button => button.textContent?.trim() === translateWorkflowUi(workflowDisplayLocale(), 'start'))!
  expect(button).toBeTruthy()
  await act(async () => button.click())
}
beforeEach(async () => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: false, initializationIssue: null })
  await usePromptStore.getState().init()
  transport.start.mockClear()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES)('sends the actual %s workflow template and binding wrappers to synthetic transport', async locale => {
  await changeLanguage(locale)
  for (const [index, seed] of CRAFT_PROMPT_SEEDS.entries()) {
    const original = structuredClone(find(seed.assetId))
    await mount(<WorkflowRunner key={original.id} workflow={workflow(original)} onClose={() => {}} />)
    await start()
    await vi.waitFor(() => expect(transport.start).toHaveBeenCalledTimes(index + 1))
    const messages = transport.start.mock.calls[index]![0]
    expect(messages[0]?.content).toBe(resolveBuiltinPrompt(original, locale).systemPrompt)
    const text = messages.map(message => message.content).join('\n')
    expect(text).toContain('A clockmaker keeps other people’s secrets.')
    expect(text).toContain('Keep the same protagonist.')
    expect(text).not.toContain('{{')
    if (locale !== 'zh-CN') expect(text).not.toMatch(/\p{Script=Han}/u)
    expect(await db.promptTemplates.get(original.id!)).toEqual(original)
  }
})

it('shows a localized missing-resource failure and sends no model request', async () => {
  await changeLanguage('fr')
  const missingId = SYSTEM_PROMPT_SEEDS.find(seed => seed.assetId === 'SF-CORE-character.dimension')!.assetId
  const resolve = builtinPrompts.resolveBuiltinPrompt
  vi.spyOn(builtinPrompts, 'resolveBuiltinPrompt').mockImplementation((row, locale) => {
    if (locale === 'fr' && row.assetId === missingId) throw new builtinPrompts.PromptTranslationError(locale, missingId)
    return resolve(row, locale)
  })
  await mount(<WorkflowRunner workflow={workflow(find(missingId))} onClose={() => {}} />)
  await start()
  await vi.waitFor(() => expect(host.textContent).toContain(translate('fr', 'promptLibrary.translationUnavailable', { id: missingId })))
  expect(transport.start).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('blocks missing required material with a %s message and no model request', async locale => {
  await changeLanguage(locale)
  const original = find('CRAFT-PROMISE')
  const flow = workflow(original)
  flow.steps[0]!.inputValues = {}
  await mount(<WorkflowRunner workflow={flow} onClose={() => {}} />)
  await start()
  const field = resolveBuiltinPrompt(original, locale).variableBindings![0]!.label
  await vi.waitFor(() => expect(host.textContent).toContain(translate(locale, 'promptBinding.requiredVariables', { fields: field })))
  expect(transport.start).not.toHaveBeenCalled()
  expect(await db.promptTemplates.get(original.id!)).toEqual(original)
})

it.each(SUPPORTED_LOCALES)('reports invalid and incomplete node templates in %s without changing saved data', async locale => {
  const workspace = await seedCurrentWorkspace()
  await changeLanguage(locale)
  const original = find('CRAFT-PROMISE')
  const before = await db.promptTemplates.toArray()
  await expect(renderAuthoringPromptControl({ node: node({}), projectId: workspace.project.id!, worldGroupId: null }))
    .rejects.toThrow(translate(locale, 'promptBinding.invalidTemplate'))
  const template = resolveBuiltinPrompt(original, locale)
  await expect(renderAuthoringPromptControl({ node: node({ promptSnapshot: template, promptLocale: locale }), projectId: workspace.project.id!, worldGroupId: null }))
    .rejects.toThrow(translate(locale, 'promptBinding.nodeMissing', { fields: template.variableBindings![0]!.label }))
  expect(await db.promptTemplates.toArray()).toEqual(before)
})

it.each(SUPPORTED_LOCALES)('localizes missing scope selection in %s before sending a workflow request', async locale => {
  await changeLanguage(locale)
  const source = resolveBuiltinPrompt(find('CRAFT-PROMISE'), locale)
  const customId = await usePromptStore.getState().saveTemplate({ ...source, id: undefined, scope: 'user',
    variableBindings: source.variableBindings!.map(binding => ({ ...binding, workField: 'title' as const, manual: false })) })
  const custom = usePromptStore.getState().templates.find(row => row.id === customId)!
  await mount(<WorkflowRunner workflow={workflow(custom)} onClose={() => {}} />)
  await start()
  await vi.waitFor(() => expect(host.textContent).toContain(translate(locale, 'promptBinding.requiredScopes', { scopes: translate(locale, 'promptBinding.scopes.work') })))
  expect(transport.start).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('keeps %s through upstream handoff, pause, UI switch and continuation', async locale => {
  await changeLanguage(locale)
  const first = find(), second = find('CRAFT-PROMISE')
  const steps: PromptWorkflowStep[] = [
    { stepId: 'opening', label: 'Opening', promptModuleKey: first.moduleKey, templateId: first.id,
      inputValues: { text: 'A librarian repairs a promise.' }, userConfirmRequired: true },
    { stepId: 'payoff', label: 'Payoff', promptModuleKey: second.moduleKey, templateId: second.id },
  ]
  const graph = createLinearWorkflowGraph(steps)
  graph.edges[0]!.targetVariable = 'text'
  await mount(<WorkflowRunner workflow={{ scope: 'user', name: 'Handoff', description: '', steps, graph, createdAt: 1, updatedAt: 1 }} onClose={() => {}} />)
  await start()
  await vi.waitFor(() => expect(transport.start).toHaveBeenCalledTimes(1))
  await act(async () => { await changeLanguage(locale === 'fr' ? 'en' : 'fr') })
  const resume = [...host.querySelectorAll('button')].find(button => button.textContent?.trim() === translateWorkflowUi(workflowDisplayLocale(), 'continue'))!
  expect(resume).toBeTruthy()
  await act(async () => resume.click())
  await vi.waitFor(() => expect(transport.start).toHaveBeenCalledTimes(2))
  const messages = transport.start.mock.calls[1]![0]
  expect(messages[0]!.content).toBe(resolveBuiltinPrompt(second, locale).systemPrompt)
  const sent = messages.map(message => message.content).join('\n')
  expect(sent).toContain(translate(locale, 'promptBinding.sourceNodeTitle', { label: 'Opening' }))
  if (locale !== 'zh-CN') expect(sent).not.toMatch(/\p{Script=Han}/u)
})

it('does not bypass initialization failure with an explicitly selected workflow template', async () => {
  await changeLanguage('de')
  usePromptStore.setState({ initializationIssue: 'identityConflict' })
  await mount(<WorkflowRunner workflow={workflow(find())} onClose={() => {}} />)
  await start()
  await vi.waitFor(() => expect(host.textContent).toContain(translate('de', 'promptLibrary.identityConflict')))
  expect(transport.start).not.toHaveBeenCalled()
})

function Editor({ template }: { template: PromptTemplate }) {
  const { lang } = useTranslation()
  return <PromptTemplateEditor template={resolveBuiltinPrompt(template, lang)} onChanged={() => {}} onDeleted={() => {}} />
}

it.each(SUPPORTED_LOCALES)('renders all 28 %s previews with localized system sample material', async locale => {
  await changeLanguage(locale)
  for (const seed of CRAFT_PROMPT_SEEDS) {
    const original = find(seed.assetId)
    await mount(<Editor key={original.id} template={original} />)
    const preview = [...host.querySelectorAll('pre')].map(element => element.textContent).join('\n')
    expect(preview, seed.assetId).toContain(String(getPromptPreviewVars(locale).text))
    expect(preview, seed.assetId).not.toContain('{{')
    if (locale !== 'zh-CN') expect(preview, seed.assetId).not.toMatch(/\p{Script=Han}/u)
    if (seed.examples?.good?.length) expect(preview).toContain(translate(locale, 'promptExamples.heading'))
  }
})

it('updates a clean preview on language change without replacing its DOM', async () => {
  await changeLanguage('en')
  const original = find()
  await mount(<Editor template={original} />)
  const system = host.querySelector('textarea')!
  expect(system.value).toBe(resolveBuiltinPrompt(original, 'en').systemPrompt)
  await act(async () => { await changeLanguage('it') })
  expect(host.querySelector('textarea')).toBe(system)
  expect(system.value).toBe(resolveBuiltinPrompt(original, 'it').systemPrompt)
})

it('keeps a dirty author draft during language changes and leaves the saved row unchanged', async () => {
  const original: PromptTemplate = { ...find(), id: 500, scope: 'user', systemPrompt: 'SAVED_AUTHOR_TEXT' }
  await mount(<Editor template={original} />)
  const system = host.querySelector('textarea')!
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(system, 'UNSAVED_AUTHOR_TEXT')
    system.dispatchEvent(new Event('input', { bubbles: true }))
    system.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await act(async () => { await changeLanguage('es') })
  expect(host.querySelector('textarea')).toBe(system)
  expect(system.value).toBe('UNSAVED_AUTHOR_TEXT')
  expect(original.systemPrompt).toBe('SAVED_AUTHOR_TEXT')
})

it('freezes the selected node body and language, then preserves old snapshots and rejects invalid metadata', async () => {
  const workspace = await seedCurrentWorkspace()
  await changeLanguage('en')
  let config: Record<string, unknown> = {}
  await mount(<PromptControlEditor node={node(config)} onChange={value => { config = value }} />)
  const select = host.querySelector('select')!
  await act(async () => { select.value = String(find().id); select.dispatchEvent(new Event('change', { bubbles: true })) })
  expect(config.promptLocale).toBe('en')
  expect((config.promptSnapshot as PromptTemplate).systemPrompt).toBe(resolveBuiltinPrompt(find(), 'en').systemPrompt)
  config = { ...config, manualValues: { text: 'AUTHOR_INPUT' }, supplement: 'AUTHOR_HINT' }
  await act(async () => { await changeLanguage('fr') })
  const result = await renderAuthoringPromptControl({ node: node(config), projectId: workspace.project.id!, worldGroupId: null })
  expect(result.output).toContain(translate('en', 'promptBinding.authorInputTitle'))
  expect(result.output).toContain(translate('en', 'promptBinding.supplementTitle'))
  expect(result.output).not.toMatch(/\p{Script=Han}/u)
  const old = await renderAuthoringPromptControl({ node: node({ ...config, promptLocale: undefined, promptSnapshot: find() }), projectId: workspace.project.id!, worldGroupId: null })
  expect(old.output).toContain(translate('zh-CN', 'promptBinding.authorInputTitle'))
  await expect(renderAuthoringPromptControl({ node: node({ ...config, promptLocale: 'invalid' }), projectId: workspace.project.id!, worldGroupId: null }))
    .rejects.toThrow(translate('fr', 'promptLibrary.frozenLocaleInvalid'))
})

it('retranslates a retained required-material failure using its captured original template, even after live templates change', async () => {
  await changeLanguage('en')
  const original = find('CRAFT-PROMISE')
  const snapshot = structuredClone(original)
  const flow = workflow(original); flow.steps[0].inputValues = {}
  await mount(<WorkflowRunner workflow={flow} onClose={() => {}} />); await start()
  expect(transport.start).not.toHaveBeenCalled()
  usePromptStore.setState({ templates: [] })
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const label = resolveBuiltinPrompt(snapshot, locale).variableBindings![0].label
    expect(host.textContent).toContain(translate(locale, 'promptBinding.requiredVariables', { fields: label }))
  }
  expect(await db.promptTemplates.get(original.id!)).toEqual(snapshot)
  expect(transport.start).not.toHaveBeenCalled()
})


it('keeps both unbound-template context reads in the captured workflow language after an intervening UI switch', async () => {
  const f = await seedCurrentWorkspace('Workflow context language')
  await changeLanguage('en')
  const author = 'Author 原文 {keep} 😀'
  const template: PromptTemplate = { ...structuredClone(find()), id: 99001, assetId: undefined, scope: 'user', isActive: false,
    name: author, systemPrompt: 'AUTHOR SYSTEM ' + author, userPromptTemplate: '{{worldContext}}\n{{userHint}}',
    variables: ['worldContext', 'userHint'], variableBindings: [] }
  usePromptStore.setState(state => ({ templates: [...state.templates, template] }))
  const work = await db.works.get(f.work.id!), project = await db.projects.get(f.project.id!)
  const read = vi.spyOn(contextAssembly, 'assembleContext').mockImplementation(async input => {
    if (read.mock.calls.length === 1) await changeLanguage('fr')
    return { text: author + ':' + input.sourceKeys!.join(',') } as Awaited<ReturnType<typeof contextAssembly.assembleContext>>
  })
  const flow = workflow(template)
  await mount(<WorkflowRunner workflow={flow} project={f.project} onClose={() => {}} />)
  await act(async () => {
    await start()
    await vi.waitFor(() => expect(transport.start).toHaveBeenCalledTimes(1))
    await db.works.get(f.work.id!)
  })
  expect(read).toHaveBeenCalledTimes(2)
  expect(read.mock.calls.map(([input]) => input.locale)).toEqual(['en', 'en'])
  expect(read.mock.calls[0][0].sourceKeys).toEqual(['canonAssertions', 'storyCore', 'worldview', 'powerSystem', 'cultivationProgress', 'characters', 'codex'])
  expect(read.mock.calls[1][0].sourceKeys).toEqual(['worldRules'])
  expect(transport.start.mock.calls[0][0][0].content).toBe('AUTHOR SYSTEM ' + author)
  expect(transport.start.mock.calls[0][0].map(message => message.content).join('\n')).toContain(author)
  expect(await db.works.get(f.work.id!)).toEqual(work); expect(await db.projects.get(f.project.id!)).toEqual(project)
})
