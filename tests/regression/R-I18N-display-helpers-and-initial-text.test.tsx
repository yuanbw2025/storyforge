import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest'
import {changeLanguage} from '../../src/i18n'
import TtrpgOpenSavePanel from '../../src/components/ttrpg/TtrpgOpenSavePanel'
import OutlineGenerationRequestPanel from '../../src/components/outline/OutlineGenerationRequestPanel'
import {encodeGenerationOperation,type OutlineGenerationRequest,type PreparedGenerationContext} from '../../src/lib/outline/generation-request'
import type {ProductRuntimeSession} from '../../src/lib/types'

const priorActEnvironment=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
const originalUrl=window.location.href
let host:HTMLDivElement,root:ReturnType<typeof createRoot>
beforeAll(()=>{
  Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true)
  window.history.replaceState(null,'','/?i18nPreview=1')
  vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))
})
beforeEach(async()=>{
  await changeLanguage('en')
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{
  await act(async()=>root.unmount());host.remove()
  await changeLanguage('zh-CN')
})
afterAll(()=>{
  expect(fetch).not.toHaveBeenCalled()
  vi.unstubAllGlobals()
  window.history.replaceState(null,'',originalUrl)
  if(priorActEnvironment===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT')
  else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',priorActEnvironment)
})

it('initializes shipped form text in English and retains entered text and controls when switching language',async()=>{
  const checkpoint=vi.fn(async()=>{}),branch=vi.fn(async()=>1),restore=vi.fn(async()=>1)
  await act(async()=>root.render(<TtrpgOpenSavePanel session={{id:73} as ProductRuntimeSession} checkpoints={[]} busy={false}
    onBusyChange={vi.fn()} onCheckpoint={checkpoint} onBranch={branch} onRestoreCheckpoint={restore}/>))
  const inputs=[...host.querySelectorAll('input')]
  expect(inputs).toHaveLength(2)
  expect(inputs[0].value).toMatch(/checkpoint/i)
  expect(inputs[1].value).toMatch(/branch/i)
  expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  const authorText='Author original / 用户原文 / français {keep}'
  await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(inputs[0],authorText)
    inputs[0].dispatchEvent(new Event('input',{bubbles:true}))
  })
  await act(async()=>host.querySelectorAll('button')[0].click())
  expect(checkpoint).toHaveBeenCalledExactlyOnceWith(authorText)
  const notice=host.querySelector('[role="status"]')!
  expect(notice).toBeTruthy()
  expect(notice.textContent).not.toMatch(/\p{Script=Han}/u)
  const englishNotice=notice.textContent
  const branchText=inputs[1].value,caption=inputs[0].getAttribute('aria-label')
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelectorAll('input')[0]).toBe(inputs[0])
  expect(inputs[0].value).toBe(authorText)
  expect(inputs[1].value).toBe(branchText)
  expect(inputs[0].getAttribute('aria-label')).not.toBe(caption)
  expect(host.querySelector('[role="status"]')).toBe(notice)
  expect(notice.textContent).not.toBe(englishNotice)
  expect(notice.textContent).not.toMatch(/\p{Script=Han}/u)
  expect(checkpoint).toHaveBeenCalledOnce();expect(branch).not.toHaveBeenCalled();expect(restore).not.toHaveBeenCalled()
})

it('localizes the outline title and mode descriptions while keeping the original mode identity and confirmation',async()=>{
  const request:OutlineGenerationRequest={kind:'chapters',volumeId:7}
  const preparedContext:PreparedGenerationContext={operation:encodeGenerationOperation(request),contentRevision:{version:1,entries:[],vectorHash:'0'.repeat(64)},assembled:{
    text:'Original context / 原文',segments:[],included:[],omitted:[],trimmed:[],totalInputTokens:12,inputBudget:48000,
    overBudgetBeforeTrim:false,overBudgetAfterTrim:false,
  }}
  const original=JSON.stringify({request,preparedContext}),confirm=vi.fn()
  await act(async()=>root.render(<OutlineGenerationRequestPanel request={request} preparedContext={preparedContext} loading={false}
    error="" onRetry={vi.fn()} onCancel={vi.fn()} onConfirm={confirm}/>))
  expect(host.textContent).toContain('Generate all chapters in this volume')
  expect(host.textContent).toContain('Quick generation')
  const detailed=[...host.querySelectorAll('button')].find(b=>b.textContent?.includes('Detailed generation'))!
  expect(detailed).toBeTruthy()
  await act(async()=>detailed.click())
  expect(detailed.classList.contains('border-accent')).toBe(true)
  await act(async()=>[...host.querySelectorAll('button')].find(b=>b.textContent==='Confirm generation')!.click())
  expect(confirm).toHaveBeenCalledOnce()
  expect(confirm.mock.calls[0][0]).toBe('chunked')
  await act(async()=>{await changeLanguage('de')})
  expect(host.contains(detailed)).toBe(true)
  expect(detailed.classList.contains('border-accent')).toBe(true)
  expect(detailed.textContent).not.toContain('Detailed generation')
  expect(JSON.stringify({request,preparedContext})).toBe(original)
  expect(confirm).toHaveBeenCalledOnce()
})
