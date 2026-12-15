import { act, useState, type Dispatch, type ReactElement, type SetStateAction } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import ts from 'typescript'
import PromptRunPanel from '../../src/components/shared/PromptRunPanel'
import PromptParametersEditor from '../../src/components/settings/prompt/PromptParametersEditor'
import PromptControlEditor from '../../src/components/node-authoring/PromptControlEditor'
import PromptFailure from '../../src/components/shared/PromptFailure'
import { DialogProvider } from '../../src/components/shared/Dialog'
import { ToastProvider } from '../../src/components/shared/Toast'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { translatePromptUi, PROMPT_UI_CATALOGS } from '../../src/i18n/prompt-library'
import { PromptUiError, displayPromptFailure, promptFailureText, promptOriginalDiagnostic } from '../../src/i18n/prompt-failure'
import { MessageContractError } from '../../src/i18n/core'
import emergency from '../../src/i18n/emergency.json'
import { LocalizedMessageError } from '../../src/i18n/message-error'
import { resolveBuiltinPrompt } from '../../src/i18n/builtin-prompts'
import { CRAFT_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds-craft'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import esPromptResource from '../../src/i18n/prompts/es.json'
import { renderPrompt } from '../../src/lib/ai/prompt-engine'
import { parseInspirationPromptConfigV1 } from '../../src/lib/inspiration/prompt-config'
import { usePromptStore } from '../../src/stores/prompt'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { db } from '../../src/lib/db/schema'
import type { PromptParameter, PromptTemplate } from '../../src/lib/types/prompt'
import type { AuthoringNodeInstance } from '../../src/lib/node-authoring/contracts'

const canonical = ['慢', '中', '快']
const labels = { 'zh-CN': ['慢', '中', '快'], en: ['Slow', 'Moderate', 'Fast'], fr: ['Lent', 'Modéré', 'Rapide'], de: ['Langsam', 'Moderat', 'Schnell'], it: ['Lento', 'Moderato', 'Rapido'], es: ['Lento', 'Moderado', 'Rápido'] }
function parameter(locale: LangCode): PromptParameter {
  return { key: 'pace', type: 'select', label: 'AUTHOR_PACE', optional: true, default: '中', options: canonical.slice(), optionLabels: Object.fromEntries(canonical.map((value, index) => [value, labels[locale][index]])) }
}
function template(locale: LangCode): PromptTemplate {
  return { scope: 'user', moduleKey: 'chapter.content', promptType: 'generate', name: 'AUTHOR_NAME', description: 'AUTHOR_DESCRIPTION', systemPrompt: 'SYSTEM {{pace}}', userPromptTemplate: 'USER', variables: ['pace'], parameters: [parameter(locale)], isActive: true, createdAt: 1, updatedAt: 1 }
}
let root: Root, host: HTMLDivElement
const mount = (element: ReactElement) => act(async () => root.render(<DialogProvider><ToastProvider>{element}</ToastProvider></DialogProvider>))
const button = (text: string, parent: ParentNode = host) => {
  const found = [...parent.querySelectorAll('button')].find(element => element.textContent?.trim() === text)
  expect(found, text).toBeTruthy(); return found!
}
const inputValue = (input: HTMLInputElement | HTMLTextAreaElement, value: string) => act(async () => {
  Object.getOwnPropertyDescriptor(input instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype, 'value')!.set!.call(input, value)
  input.dispatchEvent(new Event('input', { bubbles: true }))
})
const selectValue = (input: HTMLSelectElement, value: string) => act(async () => { input.value = value; input.dispatchEvent(new Event('change', { bubbles: true })) })
const visibleText = () => host.textContent + [...host.querySelectorAll('[aria-label],[title],[placeholder]')].flatMap(element => ['aria-label','title','placeholder'].map(name => element.getAttribute(name) ?? '')).join(' ')
async function seed(source: PromptTemplate) {
  source.id = await db.promptTemplates.add(source) as number
  usePromptStore.setState({ templates: [source], loaded: true, initializationIssue: null })
  return source
}
let runtime: { values: Record<string, unknown>; system: string | null; user: string | null; setSystem: Dispatch<SetStateAction<string | null>> }
function Runner() {
  const [values, setValues] = useState<Record<string, unknown>>({})
  const [system, setSystem] = useState<string | null>(null)
  const [user, setUser] = useState<string | null>(null)
  runtime = { values, system, user, setSystem }
  return <PromptRunPanel moduleKey="chapter.content" parameterValues={values} onParamChange={setValues} systemOverride={system} onSystemOverrideChange={setSystem} userOverride={user} onUserOverrideChange={setUser} defaultOpen />
}
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true); vi.stubEnv('DEV', true)
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('NO_EXTERNAL_CALLS') }))
  window.history.replaceState(null, '', '/?i18nPreview=1'); setLang('zh-CN'); localStorage.clear()
  await db.delete(); await db.open()
  usePromptStore.setState({ templates: [], loaded: true, initializationIssue: null })
  useAIConfigStore.setState({ config: { provider: 'custom', apiKey: '', baseUrl: 'http://localhost:1234/v1', model: 'synthetic-only', temperature: 0.7, maxTokens: 0 }, presets: [], taskRoutes: {} })
  host = document.createElement('div'); document.body.append(host); root = createRoot(host)
})
afterEach(async () => {
  await act(async () => root.unmount()); host.remove()
  expect(fetch).not.toHaveBeenCalled()
  db.close(); setLang('zh-CN'); window.history.replaceState(null, '', '/')
  vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.unstubAllEnvs()
})

it('guards all migrated parameter controls, failure rendering and Work settings against direct/encoded Han literals', () => {
  for (const file of ['src/components/shared/PromptRunPanel.tsx', 'src/components/shared/PromptFailure.tsx', 'src/components/node-authoring/PromptControlEditor.tsx', 'src/components/settings/prompt/PromptParametersEditor.tsx', 'src/hooks/useInspirationPromptConfig.ts', 'src/lib/inspiration/prompt-config.ts', 'src/i18n/prompt-ui-error.ts']) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const hits: string[] = []
    const visit = (node: ts.Node) => {
      if ((ts.isStringLiteralLike(node) || ts.isJsxText(node) || ts.isTemplateHead(node) || ts.isTemplateMiddle(node) || ts.isTemplateTail(node)) && /\p{Script=Han}/u.test(node.text)) hits.push(`${file}:${source.getLineAndCharacterOfPosition(node.getStart()).line + 1}`)
      ts.forEachChild(node, visit)
    }
    visit(source); expect(hits).toEqual([])
  }
})

it.each(SUPPORTED_LOCALES)('runs %s select controls with literal labels and canonical values, retaining disabled values and raw author overrides', async locale => {
  await changeLanguage(locale)
  const source = await seed(template(locale)), original = structuredClone(source)
  await mount(<Runner />)
  if (locale !== 'zh-CN') expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  const picker = host.querySelector<HTMLSelectElement>('select[aria-label="AUTHOR_PACE"]')!
  expect(picker.value).toBe('中'); expect([...picker.options].map(item => [item.value,item.text])).toEqual(canonical.map((value,index) => [value,labels[locale][index]]))
  expect(runtime.values).toEqual({})
  await selectValue(picker,'快'); expect(runtime.values).toEqual({ pace: '快' })
  expect(renderPrompt(source, {}, { locale, parameterValues: runtime.values }).messages[0].content).toBe(`SYSTEM ${labels[locale][2]}`)
  const toggle = host.querySelector<HTMLInputElement>('input[type="checkbox"]')!
  await act(async () => toggle.click()); expect(runtime.values).toEqual({ pace: '' }); expect(picker.disabled).toBe(true)
  await act(async () => toggle.click()); expect(runtime.values).toEqual({ pace: '中' })
  await inputValue(host.querySelector('textarea')!, '作者未保存原文 {literal}')
  const advanced = host.querySelector<HTMLDetailsElement>('details')!
  await act(async () => { advanced.open = true; advanced.dispatchEvent(new Event('toggle')) })
  const values = runtime.values
  for (const next of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(next) })
    expect(host.querySelector('select')).toBe(picker); expect(picker.value).toBe('中'); expect(runtime.values).toBe(values)
    expect(runtime.system).toBe('作者未保存原文 {literal}')
    expect(host.querySelector<HTMLDetailsElement>('details')).toBe(advanced); expect(advanced.open).toBe(true)
  }
  expect(await db.promptTemplates.get(source.id!)).toEqual(original)
})

it('relabels numeric prompt ranges in place without changing their keys or values', async () => {
  const parameters: PromptParameter[] = [{ key: 'pace', label: 'Author 原文', type: 'number', default: 6, min: 2, max: 8, step: 2 }]
  const onChange = vi.fn()
  await mount(<PromptParametersEditor parameters={parameters} onChange={onChange} />)
  const fields = [...host.querySelectorAll<HTMLInputElement>('input[type="number"][placeholder][aria-label]')]
  expect(fields).toHaveLength(3)
  for (const locale of SUPPORTED_LOCALES) {
    await act(async () => { await changeLanguage(locale) })
    const expected = (['min', 'max', 'step'] as const).map(key => translatePromptUi(locale, key))
    if (locale === 'zh-CN') expect(expected).toEqual(['最小值', '最大值', '步长'])
    expect(fields.map(i => i.placeholder)).toEqual(expected)
    expect(fields.map(i => i.getAttribute('aria-label'))).toEqual(expected)
    expect(fields.every(i => i.isConnected)).toBe(true)
    expect(fields.map(i => i.value)).toEqual(['2', '8', '2'])
  }
  expect(onChange).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('edits %s option text without changing stored codes, defaults or unrelated parameter controls', async locale => {
  await changeLanguage(locale)
  let parameters: PromptParameter[] = [parameter(locale)]
  const source = structuredClone(parameters)
  function Editor() {
    const [value, setValue] = useState(parameters)
    return <PromptParametersEditor parameters={value} onChange={next => { parameters = next; setValue(next) }} />
  }
  await mount(<Editor />)
  if (locale !== 'zh-CN') expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  const picker = host.querySelector<HTMLSelectElement>(`select[aria-label="${translatePromptUi(locale,'parameterDefaultAria',{name:'AUTHOR_PACE'})}"]`)!
  expect([...picker.options].map(option => option.text)).toEqual(labels[locale])
  const field = host.querySelector<HTMLInputElement>(`input[aria-label="${translatePromptUi(locale,'optionLabel',{index:(2).toLocaleString(locale)})}"]`)!
  await inputValue(field,'AUTHOR_NEW_LABEL {literal}')
  expect(parameters[0].options).toEqual(canonical); expect(parameters[0].default).toBe('中'); expect(parameters[0].optionLabels!['中']).toBe('AUTHOR_NEW_LABEL {literal}')
  for (const next of SUPPORTED_LOCALES) { await act(async () => { await changeLanguage(next) }); expect(field.value).toBe('AUTHOR_NEW_LABEL {literal}'); expect(host.contains(field)).toBe(true) }
  expect(parameters[0].optional).toBe(source[0].optional)
  await act(async () => button(translatePromptUi('es','addOption')).click())
  expect(parameters[0].options).toEqual([...canonical,'option1']); expect(parameters[0].default).toBe('中')
  const remove = host.querySelector<HTMLButtonElement>(`[aria-label="${translatePromptUi('es','removeOption',{index:'2'})}"]`)!
  await act(async () => remove.click())
  expect(parameters[0].options).toEqual(['慢','快','option1']); expect(parameters[0].default).toBe('慢'); expect(parameters[0].optionLabels).not.toHaveProperty('中')
  expect(source[0].options).toEqual(canonical)
})

it.each(SUPPORTED_LOCALES)('keeps a %s graph snapshot and canonical selection intact across display languages', async locale => {
  await changeLanguage(locale)
  const source = await seed(template(locale))
  let config: Record<string,unknown> = { templateId: String(source.id), promptLocale:locale, promptSnapshot:structuredClone(source), parameterValues:{pace:'中'}, manualValues:{subject:'AUTHOR_MATERIAL'},supplement:'AUTHOR_HINT' }
  const before = structuredClone(config)
  const node = (value:Record<string,unknown>):AuthoringNodeInstance => ({id:'node',templateId:'control.prompt',templateVersion:1,title:'AUTHOR_NODE',x:10,y:20,inputs:[],outputs:[],config:value})
  function Editor() { const [value,setValue]=useState(config); return <PromptControlEditor node={node(value)} onChange={next=>{config=next;setValue(next)}} /> }
  await mount(<Editor />)
  if (locale !== 'zh-CN') expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  const picker = host.querySelector<HTMLSelectElement>('select[aria-label="AUTHOR_PACE"]')!
  await selectValue(picker,'快'); expect(config.parameterValues).toEqual({pace:'快'})
  expect([...picker.options].map(option=>option.text)).toEqual(labels[locale])
  const search=host.querySelector<HTMLInputElement>('input')!
  await inputValue(search,'AUTHOR_QUERY')
  for (const next of SUPPORTED_LOCALES) {
    await act(async()=>{await changeLanguage(next)})
    expect(host.contains(picker)).toBe(true); expect(picker.value).toBe('快'); expect(search.value).toBe('AUTHOR_QUERY')
    expect(config.promptSnapshot).toEqual(before.promptSnapshot); expect(config.promptLocale).toBe(locale)
  }
  expect(config.manualValues).toEqual(before.manualValues); expect(config.supplement).toBe(before.supplement)
  expect(await db.promptTemplates.get(source.id!)).toEqual(source)
})

it('retains an unknown authored selection instead of displaying the first built-in choice', async () => {
  await changeLanguage('en'); await seed(template('en'))
  const change=vi.fn()
  await mount(<PromptRunPanel moduleKey="chapter.content" parameterValues={{pace:'作者自定义值'}} onParamChange={change} systemOverride={null} onSystemOverrideChange={()=>{}} userOverride={null} onUserOverrideChange={()=>{}} defaultOpen />)
  const picker=host.querySelector('select')!
  expect(picker.value).toBe('作者自定义值');expect(picker.selectedOptions[0].textContent).toBe('作者自定义值')
  for(const locale of SUPPORTED_LOCALES){await act(async()=>{await changeLanguage(locale)});expect(picker.value).toBe('作者自定义值')}
  expect(change).not.toHaveBeenCalled()
})

it('shows a translated map error without rendering invalid controls or rewriting the malformed source', async () => {
  await changeLanguage('fr');const source=template('fr');source.parameters![0].optionLabels={中:'Modéré'}
  await seed(source);await mount(<Runner />)
  expect(host.querySelector('select')).toBeNull();expect(host.textContent).toContain('pace')
  expect(await db.promptTemplates.get(source.id!)).toEqual(source)
  await act(async()=>{await changeLanguage('es')})
  const diagnostics=[...host.querySelectorAll('pre[data-i18n-original-diagnostic]')];diagnostics.forEach(element=>element.remove())
  expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector('textarea')).toBeTruthy()
})

it('saves the captured translated template once, keeps a pending dialog and later draft intact, and never activates the copy', async () => {
  await changeLanguage('en')
  const craft = CRAFT_PROMPT_SEEDS.find(seed=>seed.assetId==='CRAFT-IDEA')!
  const actual=await seed({...craft,createdAt:1,updatedAt:1})
  function StockRunner() {
    const [system,setSystem]=useState<string|null>('CAPTURED_OVERRIDE')
    runtime={values:{},system,user:null,setSystem}
    return <PromptRunPanel moduleKey={craft.moduleKey} parameterValues={{}} onParamChange={()=>{}} systemOverride={system} onSystemOverrideChange={setSystem} userOverride={null} onUserOverrideChange={()=>{}} defaultOpen />
  }
  await mount(<StockRunner />)
  const original=await db.promptTemplates.get(actual.id!)
  const translated=resolveBuiltinPrompt(actual,'en')
  await act(async()=>button(translatePromptUi('en','saveMine')).click())
  const dialog=host.querySelector<HTMLElement>('[role="dialog"]')!, name=dialog.querySelector('input')!
  await inputValue(name,'AUTHOR_COPY_NAME')
  await act(async()=>{runtime.setSystem('LATER_AUTHOR_DRAFT');await changeLanguage('fr')})
  expect(host.querySelector('[role="dialog"]')).toBe(dialog); expect(name.value).toBe('AUTHOR_COPY_NAME')
  expect(dialog.textContent).toContain(translatePromptUi('fr','saveAsTitle'))
  await act(async()=>button('Confirmer',dialog).click())
  await vi.waitFor(async()=>expect(await db.promptTemplates.count()).toBe(2))
  const copy=(await db.promptTemplates.toArray()).find(row=>row.id!==actual.id)!
  expect(copy).toMatchObject({name:'AUTHOR_COPY_NAME',scope:'user',parentId:actual.id,isActive:false,systemPrompt:'CAPTURED_OVERRIDE',userPromptTemplate:translated.userPromptTemplate})
  expect(runtime.system).toBe('LATER_AUTHOR_DRAFT'); expect(await db.promptTemplates.get(actual.id!)).toEqual(original)
})

it('does not create an intermediate clone on a native save failure and retains the current overrides', async () => {
  await changeLanguage('de'); const source=await seed(template('de')); await mount(<Runner />)
  await inputValue(host.querySelector('textarea')!,'UNSAVED_OVERRIDE')
  const reject=()=>{throw new Error('NATIVE_SAVE_FAILURE 原始诊断')}
  db.promptTemplates.hook('creating',reject)
  try {
    await act(async()=>button(translatePromptUi('de','saveMine')).click())
    const dialog=host.querySelector('[role="dialog"]')!
    await act(async()=>button('Bestätigen',dialog).click())
    await vi.waitFor(()=>expect(host.textContent).toContain('NATIVE_SAVE_FAILURE 原始诊断'))
    expect(await db.promptTemplates.toArray()).toEqual([source]); expect(runtime.system).toBe('UNSAVED_OVERRIDE')
    const diagnostic=host.querySelector('pre[data-i18n-original-diagnostic="toast"]')!
    expect(diagnostic.textContent).toBe('NATIVE_SAVE_FAILURE 原始诊断'); expect(diagnostic.closest('details')!.open).toBe(false)
  } finally {db.promptTemplates.hook('creating').unsubscribe(reject)}
})

it('blocks missing built-in resources without showing source Chinese or replacing a missing controlled version', async () => {
  await changeLanguage('es')
  const stock=SYSTEM_PROMPT_SEEDS.find(seed=>seed.moduleKey==='chapter.content')!
  await seed({...stock,createdAt:1,updatedAt:1})
  // Inject a real missing entry instead of relying on permanent migration debt.
  // The prepared resolver holds this validated resource object; restore it even
  // if an assertion fails, so other tests never inherit the injected failure.
  const entries=esPromptResource.entries as Record<string,unknown>,original=entries[stock.assetId]
  delete entries[stock.assetId]
  try {
    expect(()=>resolveBuiltinPrompt({...stock,createdAt:1,updatedAt:1},'es')).toThrow()
    await mount(<Runner />)
    expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('textarea')).toBeNull()
  } finally { entries[stock.assetId]=original }
  const retry=vi.fn(async()=>{})
  await mount(<PromptRunPanel moduleKey="chapter.content" parameterValues={{}} onParamChange={()=>{}} systemOverride={null} onSystemOverrideChange={()=>{}} userOverride={null} onUserOverrideChange={()=>{}} configuration={{template:null,mode:'bound',choices:[],loading:false,saving:false,error:'',failure:new PromptUiError('defaultTemplateUnavailable'),onSelect:async()=>{},onFollowDefault:async()=>{},onSaveAs:async()=>{},onRetry:retry,onTemperatureChange:async()=>{}}} />)
  expect(host.textContent).toContain(translatePromptUi('es','defaultTemplateUnavailable')); expect(host.querySelector('textarea')).toBeNull()
  await act(async()=>button(translatePromptUi('es','retryRead')).click()); expect(retry).toHaveBeenCalledOnce()
})

it.each(SUPPORTED_LOCALES)('renders %s typed failures and strict malformed configuration reasons without fabricated raw diagnostics', async locale => {
  await changeLanguage(locale)
  let cause:unknown
  try{parseInspirationPromptConfigV1('{broken')}catch(error){cause=error}
  expect(cause).toMatchObject({key:'configJson'})
  await mount(<PromptFailure cause={cause} />)
  expect(host.textContent).toContain(translatePromptUi(locale,'configJson')); expect(host.querySelector('pre')).toBeNull()
  if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
  const native=new Error('NATIVE_EXACT 原文')
  expect(promptOriginalDiagnostic(new PromptUiError('savedUnbound',{name:'AUTHOR'},new LocalizedMessageError('zh-CN','promptLibrary.moduleChangedSave',undefined,native)))).toBe(native.message)
  expect(promptFailureText(locale,'saveFailed',new PromptUiError('savedUnbound',{name:'AUTHOR'}))).toBe(translatePromptUi(locale,'savedUnbound',{name:'AUTHOR'}))
})

it.each(SUPPORTED_LOCALES)('uses independent %s recovery text for a missing failure message in production and rejects it in strict mode', locale => {
  const original=PROMPT_UI_CATALOGS[locale].saveFailed
  try{
    PROMPT_UI_CATALOGS[locale].saveFailed='';vi.stubEnv('DEV',false)
    expect(displayPromptFailure(locale,'saveFailed',new Error('NATIVE'))).toBe(emergency[locale].unavailable)
    vi.stubEnv('DEV',true);expect(()=>displayPromptFailure(locale,'saveFailed',new Error('NATIVE'))).toThrow(MessageContractError)
  }finally{PROMPT_UI_CATALOGS[locale].saveFailed=original}
})
