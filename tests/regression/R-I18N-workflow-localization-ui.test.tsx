import { getLang as workflowDisplayLocale } from '../../src/i18n'
import { translateWorkflowUi } from '../../src/i18n/workflow-ui'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import WorkflowRunner from '../../src/components/settings/prompt/WorkflowRunner'
import WorkflowInitializationNotice from '../../src/components/settings/prompt/WorkflowInitializationNotice'
import { changeLanguage, setLang, translate } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { resolveBuiltinWorkflow } from '../../src/i18n/builtin-workflows'
import { usePromptStore } from '../../src/stores/prompt'
import { useWorkflowStore } from '../../src/stores/workflow'
import { SYSTEM_WORKFLOW_SEEDS } from '../../src/lib/ai/workflow-seeds'
import { db } from '../../src/lib/db/schema'
import type { ChatMessage, PromptTemplate, PromptWorkflow } from '../../src/lib/types'
import { createLinearWorkflowGraph } from '../../src/lib/workflow/graph'
import * as generationAdapter from '../../src/lib/generation/workflow-generation-node'
import en from '../../src/i18n/workflows/en.json'
import fr from '../../src/i18n/workflows/fr.json'

const transport = vi.hoisted(() => ({ start: vi.fn(async (_messages: ChatMessage[]) => 'SYNTHETIC_WORKFLOW_RESULT'), stop: vi.fn() }))
vi.mock('../../src/hooks/useAIStream', () => ({ useAIStream: () => ({ ...transport, output: '', isStreaming: false, tokenUsage: null, error: null }) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement
let root: Root
const mount = (element: ReactElement) => act(async () => root.render(<DialogProvider><ToastProvider>{element}</ToastProvider></DialogProvider>))
const button = (text: string) => [...host.querySelectorAll('button')].find(element => element.textContent?.trim() === text)
const click = async (text: string) => {
  const target = button(text); expect(target, text).toBeTruthy()
  await act(async () => target!.click())
}
function userTemplates(): PromptTemplate[] {
  return [...new Set(SYSTEM_WORKFLOW_SEEDS.flatMap(seed => seed.steps.map(step => step.promptModuleKey)))].map((moduleKey, index) => ({
    id: 9000 + index, scope: 'user', moduleKey, promptType: 'generate', name: 'AUTHORED_ENGLISH_TEMPLATE', description: '',
    systemPrompt: 'AUTHOR_SYSTEM', userPromptTemplate: 'Step: {{dimension}}. {{#if userHint}}Hint: {{userHint}}{{/if}} {{#if worldContext}}{{worldContext}}{{/if}}',
    variables: [], isActive: true, createdAt: 1, updatedAt: 1,
  }))
}
beforeEach(async () => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/?i18nPreview=1')
  setLang('zh-CN')
  await db.delete(); await db.open()
  useWorkflowStore.setState({ workflows: [], loaded: false, initializationIssue: null })
  await useWorkflowStore.getState().init()
  usePromptStore.setState({ templates: userTemplates(), loaded: true, initializationIssue: null })
  transport.start.mockClear(); transport.stop.mockClear()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove(); db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES)('sends all 11 built-in %s step labels and task hints through actual Runner with authored synthetic templates', async locale => {
  await changeLanguage(locale)
  const before = await db.promptWorkflows.toArray()
  let count = 0
  for (const source of before) {
    const localized = resolveBuiltinWorkflow(source, locale)
    await mount(<WorkflowRunner key={source.id} workflow={source} onClose={() => {}} />)
    expect(host.textContent).toContain(localized.name)
    await click(translateWorkflowUi(workflowDisplayLocale(), 'start'))
    for (let guard = 0; guard < source.steps.length && button(translateWorkflowUi(workflowDisplayLocale(), 'continue')); guard++) await click(translateWorkflowUi(workflowDisplayLocale(), 'continue'))
    expect(transport.start).toHaveBeenCalledTimes(count + source.steps.length)
    localized.steps.forEach((step, index) => {
      const messages = transport.start.mock.calls[count + index]![0]
      const sent = messages.map(message => message.content).join('\n')
      expect(sent).toContain(step.label)
      if (step.userHint) expect(sent).toContain(step.userHint)
      if (locale !== 'zh-CN') expect(sent).not.toMatch(/\p{Script=Han}/u)
    })
    count += source.steps.length
  }
  expect(count).toBe(11)
  expect(await db.promptWorkflows.toArray()).toEqual(before)
  expect(usePromptStore.getState().templates).toEqual(userTemplates())
})

it('switches displayed built-in labels while pause/continue retains the captured task instructions and topology', async () => {
  await changeLanguage('en')
  const source = useWorkflowStore.getState().workflows[0]!
  await mount(<WorkflowRunner workflow={source} onClose={() => {}} />)
  await click(translateWorkflowUi(workflowDisplayLocale(), 'start'))
  expect(transport.start).toHaveBeenCalledTimes(2)
  await act(async () => { await changeLanguage('fr') })
  expect(host.textContent).toContain(fr.entries['WF-QUICKSTART'].name)
  expect(host.textContent).toContain(fr.entries['WF-QUICKSTART'].steps[2]!.label)
  const changed = structuredClone(source)
  changed.steps[2]!.userHint = 'LATE_PROP_EDIT_MUST_NOT_REPLACE_CAPTURED_TASK'
  changed.graph.edges = []
  await mount(<WorkflowRunner workflow={changed} onClose={() => {}} />)
  await click(translateWorkflowUi(workflowDisplayLocale(), 'continue'))
  expect(transport.start).toHaveBeenCalledTimes(3)
  const sent = transport.start.mock.calls[2]![0].map(message => message.content).join('\n')
  expect(sent).toContain(en.entries['WF-QUICKSTART'].steps[2]!.userHint)
  expect(sent).not.toContain(fr.entries['WF-QUICKSTART'].steps[2]!.userHint)
  expect(sent).not.toContain('LATE_PROP_EDIT')
  expect(sent).toContain('SYNTHETIC_WORKFLOW_RESULT')
  expect(await db.promptWorkflows.get(source.id!)).toEqual(source)
})

it('blocks a deleted explicit template before any active-template fallback or dispatch', async () => {
  await changeLanguage('fr')
  const source: PromptWorkflow = { ...structuredClone(useWorkflowStore.getState().workflows[1]!), scope: 'user' }
  source.steps[0]!.templateId = 999999
  const active = vi.spyOn(usePromptStore.getState(), 'getActive')
  await mount(<WorkflowRunner workflow={source} onClose={() => {}} />)
  await click(translateWorkflowUi(workflowDisplayLocale(), 'start'))
  expect(host.textContent).toContain(translate('fr', 'promptLibrary.notFound', { id: 999999 }))
  expect(active).not.toHaveBeenCalled()
  expect(transport.start).not.toHaveBeenCalled()
})

it('retains the original generation-node identity when a paused caller changes its workflow prop', async () => {
  await changeLanguage('en')
  const steps: PromptWorkflow['steps'] = [
    { stepId: 'first', label: 'First', promptModuleKey: 'story.generate', userConfirmRequired: true },
    { stepId: 'second', label: 'Second', promptModuleKey: 'worldview.dimension' },
  ]
  const source: PromptWorkflow = { scope: 'user', name: 'Original flow lineage', description: '', steps, graph: createLinearWorkflowGraph(steps), createdAt: 1, updatedAt: 1 }
  const adapter = vi.spyOn(generationAdapter, 'createWorkflowGenerationNode')
  await mount(<WorkflowRunner workflow={source} onClose={() => {}} />)
  await click(translateWorkflowUi(workflowDisplayLocale(), 'start'))
  await mount(<WorkflowRunner workflow={{ ...source, id: 12345, name: 'Changed caller identity' }} onClose={() => {}} />)
  await click(translateWorkflowUi(workflowDisplayLocale(), 'continue'))
  expect(adapter.mock.calls.map(([input]) => input.workflowId)).toEqual(['Original flow lineage', 'Original flow lineage'])
  expect(transport.start).toHaveBeenCalledTimes(2)
})

it('uses an unsaved built-in asset identity rather than its display name', async () => {
  await changeLanguage('en')
  const source = structuredClone(useWorkflowStore.getState().workflows[0]!)
  Reflect.deleteProperty(source, 'id')
  const adapter = vi.spyOn(generationAdapter, 'createWorkflowGenerationNode')
  await mount(<WorkflowRunner workflow={source} onClose={() => {}} />)
  await click(translateWorkflowUi(workflowDisplayLocale(), 'start'))
  expect(adapter.mock.calls.map(([input]) => input.workflowId)).toEqual(['WF-QUICKSTART', 'WF-QUICKSTART'])
})

it.each(SUPPORTED_LOCALES)('shows a %s initialization conflict without replacing originals and retries visibly', async locale => {
  await changeLanguage(locale)
  const source = useWorkflowStore.getState().workflows[0]!
  const { id: _drop, ...duplicate } = source; void _drop
  const duplicateId = await db.promptWorkflows.add(duplicate) as number
  useWorkflowStore.setState({ loaded: false })
  const before = await db.promptWorkflows.toArray()
  await expect(useWorkflowStore.getState().init()).rejects.toThrow()
  await mount(<WorkflowInitializationNotice />)
  expect(host.querySelector('[role="alert"]')?.textContent).toContain(translate(locale, 'workflowLibrary.identityConflict'))
  expect(host.querySelector('details')?.open).toBe(false)
  expect(host.querySelector('[data-i18n-original-diagnostic="workflow-initialization"]')?.textContent).toBe('I18N_WORKFLOW_IDENTITY_CONFLICT')
  expect(await db.promptWorkflows.toArray()).toEqual(before)
  await db.promptWorkflows.delete(duplicateId)
  await click(translate(locale, 'common.retry'))
  await vi.waitFor(() => expect(host.querySelector('[role="alert"]')).toBeNull())
  expect(await db.promptWorkflows.get(source.id!)).toEqual(source)
})
