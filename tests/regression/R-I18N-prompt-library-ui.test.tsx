import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import PromptManagerPanel from '../../src/components/settings/prompt/PromptManagerPanel'
import PromptTemplateEditor from '../../src/components/settings/prompt/PromptTemplateEditor'
import PromptExamplesEditor from '../../src/components/settings/prompt/PromptExamplesEditor'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider, useToast } from '../../src/components/shared/Toast'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { translate } from '../../src/i18n/core'
import { translatePromptUi, PROMPT_UI_CATALOGS } from '../../src/i18n/prompt-library'
import { promptUiFailure } from '../../src/i18n/use-prompt-library'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import emergency from '../../src/i18n/emergency.json'
import { PromptTemplateExchangeError } from '../../src/lib/ai/prompt-template-exchange'
import { GENRE_PACKS } from '../../src/lib/ai/prompt-seeds-genre-packs'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { db } from '../../src/lib/db/schema'
import type { ChatMessage, PromptTemplate } from '../../src/lib/types'
import type { StreamResult } from '../../src/lib/ai/client'
import { readFileSync } from 'node:fs'
import ts from 'typescript'

const ai = vi.hoisted(() => ({
  start: vi.fn(async (_messages: ChatMessage[], _config?: unknown, _meta?: unknown, _resolution?: unknown, result?: StreamResult) => {
    if (result) result.completion = 'complete'
    return 'SYNTHETIC_EXAMPLE_A\n===EXAMPLE===\nSYNTHETIC_EXAMPLE_B'
  }),
  reset: vi.fn(), stop: vi.fn(),
}))
vi.mock('../../src/hooks/useAIStream', () => ({ useAIStream: () => ({ ...ai, isStreaming: false, output: '', error: null, tokenUsage: null }) }))
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true })
let host: HTMLDivElement
let root: Root
let template: PromptTemplate
const mount = (element: ReactElement) => act(async () => root.render(<DialogProvider><ToastProvider>{element}</ToastProvider></DialogProvider>))
const button = (label: string) => {
  const found = [...host.querySelectorAll('button')].find(element => element.textContent?.trim().replace(/\s+/g, ' ') === label.trim().replace(/\s+/g, ' '))
  expect(found, label).toBeTruthy()
  return found!
}
const inputValue = async (input: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
const editor = () => <PromptTemplateEditor template={template} onChanged={() => {}} onDeleted={() => {}} />

it('keeps migrated template surfaces free of runtime Han literals, including encoded strings', () => {
  for (const name of ['PromptManagerPanel', 'PromptTemplateEditor', 'PromptTemplateList', 'PromptParametersEditor', 'PromptExamplesEditor']) {
    const file = `../../src/components/settings/prompt/${name}.tsx`
    const source = readFileSync(new URL(file, import.meta.url), 'utf8')
    const ast = ts.createSourceFile(name, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
    const hits: string[] = []
    const visit = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) {
        hits.push(`${name}:${ast.getLineAndCharacterOfPosition(node.getStart()).line + 1}`)
      }
      ts.forEachChild(node, visit)
    }
    visit(ast)
    expect(hits).toEqual([])
  }
})
beforeEach(async () => {
  vi.stubEnv('DEV', true)
  window.history.replaceState(null, '', '/')
  setLang('zh-CN')
  await db.delete(); await db.open()
  template = { scope: 'user', moduleKey: 'chapter.content', promptType: 'generate', name: 'AUTHOR_NAME', description: 'AUTHOR_DESCRIPTION', systemPrompt: 'AUTHOR_SYSTEM {literal}', userPromptTemplate: 'AUTHOR_USER {{text}}', variables: ['text'], isActive: false, createdAt: 1, updatedAt: 1 }
  template.id = await db.promptTemplates.add(template) as number
  usePromptStore.setState({ loaded: true, initializationIssue: null, templates: [template] })
  useAIConfigStore.setState({ config: { provider: 'custom', apiKey: '', baseUrl: 'http://localhost:1234/v1', model: 'synthetic-only', temperature: 0.7, maxTokens: 0 }, presets: [], taskRoutes: {} })
  ai.start.mockClear(); ai.reset.mockClear(); ai.stop.mockClear()
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount())
  host.remove(); db.close(); setLang('zh-CN')
  window.history.replaceState(null, '', '/'); vi.restoreAllMocks(); vi.unstubAllEnvs()
})

it.each(SUPPORTED_LOCALES)('renders the %s template tab, all genres and module options without leaking system Chinese', async locale => {
  await changeLanguage(locale)
  const before = await db.promptTemplates.toArray()
  await mount(<PromptManagerPanel />)
  expect(host.textContent).toContain(translatePromptUi(locale, 'templates'))
  const genre = host.querySelector('select')!
  expect([...genre.options].map(option => option.value)).toEqual(GENRE_PACKS.map(pack => pack.id))
  const search = host.querySelector<HTMLInputElement>('input[type="search"]')!
  expect(search.placeholder).toBe(translatePromptUi(locale, 'searchPlaceholder'))
  await inputValue(search, 'AUTHOR_NAME')
  await act(async () => button('[' + translatePromptUi(locale, 'task_content') + ']AUTHOR_NAME').click())
  expect(host.textContent).toContain(translatePromptUi(locale, 'parameters'))
  expect(host.querySelector('textarea')?.value).toBe(template.systemPrompt)
  const allText = host.textContent + [...host.querySelectorAll('[placeholder],[title],[aria-label]')].flatMap(element => ['placeholder','title','aria-label'].map(name => element.getAttribute(name) ?? '')).join(' ')
  if (locale !== 'zh-CN') expect(allText).not.toMatch(/\p{Script=Han}/u)
  expect(await db.promptTemplates.toArray()).toEqual(before)
})

it('updates an open dialog and every editor label without remounting or rewriting an unsaved author draft', async () => {
  await mount(editor())
  const body = host.querySelector('textarea')!
  const original = await db.promptTemplates.get(template.id!)
  await inputValue(body, '作者原文 {literal} remains exactly as typed')
  const save = button(translatePromptUi('zh-CN', 'save') + '  *')
  expect(save.disabled).toBe(false)
  await act(async () => button(translatePromptUi('zh-CN', 'add')).click())
  const dialogInput = host.querySelector<HTMLInputElement>('[role="dialog"] input')!
  await inputValue(dialogInput, 'pending_variable')
  await act(async () => { await changeLanguage('fr') })
  expect(host.querySelector('[role="dialog"]')?.textContent).toContain(translatePromptUi('fr', 'variableRules'))
  expect(host.querySelector('[role="dialog"]')?.textContent).toContain(translate('fr', 'dialog.confirm'))
  expect(host.querySelector('textarea')).toBe(body)
  expect(body.value).toBe('作者原文 {literal} remains exactly as typed')
  expect(host.querySelector('[role="dialog"] input')).toBe(dialogInput)
  expect(dialogInput.value).toBe('pending_variable')
  expect(await db.promptTemplates.get(template.id!)).toEqual(original)
})

it.each(SUPPORTED_LOCALES)('sends both complete %s example instructions to synthetic transport without changing source or DB', async locale => {
  await changeLanguage(locale)
  await mount(<PromptExamplesEditor template={template} onChange={() => {}} />)
  for (const kind of ['good', 'bad'] as const) {
    const buttons = [...host.querySelectorAll('button')].filter(element => element.textContent?.trim() === translatePromptUi(locale, 'generate'))
    await act(async () => buttons[kind === 'good' ? 0 : 1]!.click())
    const [messages, , metadata] = ai.start.mock.calls[ai.start.mock.calls.length - 1]!
    expect(messages).toEqual([
      { role: 'system', content: translatePromptUi(locale, 'examplesSystem') },
      { role: 'user', content: translatePromptUi(locale, kind === 'good' ? 'examplesPositive' : 'examplesNegative', kind === 'good' ? { system: template.systemPrompt, user: template.userPromptTemplate } : { system: template.systemPrompt }) },
    ])
    expect(metadata).toMatchObject({ formalEntryId: 'prompt.examples.generate', category: 'prompt.examples' })
    expect(messages[1]!.content).toContain('===EXAMPLE===')
    expect(messages[1]!.content).toContain(template.systemPrompt)
    if (kind === 'good') expect(messages[1]!.content).toContain(template.userPromptTemplate)
    if (locale !== 'zh-CN') expect(messages.map(message => message.content).join('\n')).not.toMatch(/\p{Script=Han}/u)
  }
  expect(await db.promptTemplates.get(template.id!)).toEqual(template)
})

it('captures request language once while a later switch updates the completion notice and preserves the draft', async () => {
  await changeLanguage('en')
  let finish!: () => void
  ai.start.mockImplementationOnce(async (_messages, _config, _meta, _resolution, result) => {
    await new Promise<void>(resolve => { finish = resolve })
    if (result) result.completion = 'complete'
    return 'ENGLISH_SYNTHETIC_RESULT'
  })
  await mount(editor())
  await act(async () => button(translatePromptUi('en', 'generate')).click())
  const sent = structuredClone(ai.start.mock.calls[0]![0])
  await act(async () => { await changeLanguage('de') })
  const body = host.querySelector('textarea')!
  await inputValue(body, 'UNSAVED_ADDITIONAL_EDIT')
  await act(async () => { finish(); await Promise.resolve() })
  await vi.waitFor(() => expect(host.textContent).toContain(translatePromptUi('de', 'addedGood', { count: 1 })))
  expect(ai.start).toHaveBeenCalledTimes(1)
  expect(ai.start.mock.calls[0]![0]).toEqual(sent)
  expect(body.value).toBe('UNSAVED_ADDITIONAL_EDIT')
  expect(host.textContent).toContain('ENGLISH_SYNTHETIC_RESULT')
  expect(await db.promptTemplates.get(template.id!)).toEqual(template)
})

it('blocks a missing generation resource before transport and allows retry after repair', async () => {
  await changeLanguage('en')
  vi.stubEnv('DEV', false)
  await mount(<PromptExamplesEditor template={template} onChange={() => {}} />)
  const original = PROMPT_UI_CATALOGS.en.examplesSystem
  try {
    PROMPT_UI_CATALOGS.en.examplesSystem = ''
    await act(async () => button(translatePromptUi('en', 'generate')).click())
    expect(ai.start).not.toHaveBeenCalled()
    expect(host.textContent).toContain(emergency.en.unavailable)
    expect(await db.promptTemplates.get(template.id!)).toEqual(template)
  } finally { PROMPT_UI_CATALOGS.en.examplesSystem = original }
  await act(async () => button(translatePromptUi('en', 'generate')).click())
  expect(ai.start).toHaveBeenCalledTimes(1)
})

it('blocks a missing generation instruction before transport, then permits an explicit retry after repair', async () => {
  await changeLanguage('fr')
  vi.stubEnv('DEV', false)
  await mount(<PromptExamplesEditor template={template} onChange={() => {}} />)
  const original = PROMPT_UI_CATALOGS.fr.examplesPositive
  try {
    PROMPT_UI_CATALOGS.fr.examplesPositive = ''
    await act(async () => button(translatePromptUi('fr', 'generate')).click())
    expect(ai.start).not.toHaveBeenCalled()
    expect(ai.reset).toHaveBeenCalledOnce()
    expect(host.textContent).toContain(emergency.fr.unavailable)
  } finally { PROMPT_UI_CATALOGS.fr.examplesPositive = original }
  await act(async () => button(translatePromptUi('fr', 'generate')).click())
  expect(ai.start).toHaveBeenCalledOnce()
  expect(await db.promptTemplates.get(template.id!)).toEqual(template)
})

it('retranslates typed failures and keeps unknown original diagnostics collapsed and explicitly attributed', async () => {
  const sourceError = new LocalizedMessageError('zh-CN', 'promptLibrary.moduleChangedSave')
  const unknown = '原始底层错误：SOURCE_DIAGNOSTIC'
  function Notices() {
    const toast = useToast()
    return <><button onClick={() => toast.error(promptUiFailure('saveFailed', sourceError))}>known</button><button onClick={() => toast.error(promptUiFailure('importFailed', new Error(unknown)))}>unknown</button></>
  }
  await mount(<Notices />)
  await act(async () => { button('known').click(); button('unknown').click() })
  await act(async () => { await changeLanguage('es') })
  expect(host.textContent).toContain(translate('es', 'promptLibrary.moduleChangedSave'))
  expect(host.textContent).toContain(translatePromptUi('es', 'importFailed', { detail: translatePromptUi('es', 'unknownFailure') }))
  const diagnostics = [...host.querySelectorAll('pre[data-i18n-original-diagnostic="toast"]')]
  expect(diagnostics.map(element => element.textContent)).toEqual([unknown])
  expect([...host.querySelectorAll('details')].every(element => !element.open)).toBe(true)
  diagnostics.forEach(element => element.remove())
  expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
})

it.each(SUPPORTED_LOCALES)('localizes %s exchange reasons by code without repeating generated source-language diagnostics', async locale => {
  const error = new PromptTemplateExchangeError('模板文件.templates[0].parameters[0].default', 'primitive')
  expect(await changeLanguage(locale)).toBe(true)
  const notice = promptUiFailure('importFailed', error)
  expect(typeof notice).toBe('object')
  if (typeof notice === 'string') throw new Error('expected structured notice')
  expect(notice.render()).toContain(PROMPT_UI_CATALOGS[locale].exchange_primitive)
  expect(notice.render()).toContain('file.templates[0].parameters[0].default')
  if (locale !== 'zh-CN') expect(notice.render()).not.toMatch(/\p{Script=Han}/u)
  expect(notice.diagnostic).toBeUndefined()
})

it('retains an invalid authored field name in a diagnostic leaf without duplicating the generated error sentence', async () => {
  const notice = promptUiFailure('importFailed', new PromptTemplateExchangeError('模板文件.templates[0].作者字段', 'unknownField'))
  if (typeof notice === 'string') throw new Error('expected structured notice')
  expect(await changeLanguage('es')).toBe(true)
  expect(notice.render()).toContain(translatePromptUi('es', 'exchange_unknownField'))
  expect(notice.render()).not.toMatch(/\p{Script=Han}/u)
  expect(notice.diagnostic).toBe('.templates[0].作者字段')
})
