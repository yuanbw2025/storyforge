import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,beforeAll,expect,it,vi} from 'vitest'
import BackgroundSourceSelection from '../../src/components/character-interaction/BackgroundSourceSelection'
import {DEFAULT_CHAT_SETTINGS} from '../../src/lib/character-interaction/authoring-contract'
import {changeLanguage} from '../../src/i18n'

vi.mock('../../src/lib/character-interaction/background-source',()=>({
 loadChatBackgroundOptionsV1:vi.fn(async()=>[
  {resourceKey:'history.1',label:'作者地点 / lieu français',resourceKind:'history'},
 ]),
}))

const priorActEnvironment=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
beforeAll(()=>{
 Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true)
 window.history.replaceState(null,'','/?i18nPreview=1')
 vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))
})
afterAll(async()=>{
 await changeLanguage('zh-CN')
 expect(fetch).not.toHaveBeenCalled()
 vi.unstubAllGlobals()
 if(priorActEnvironment===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT')
 else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',priorActEnvironment)
})

it('searches native source categories and switches labels while retaining authored names and resource identities',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host),onChange=vi.fn()
 const settings={...structuredClone(DEFAULT_CHAT_SETTINGS),version:2 as const,sourceReview:null,backgroundResourceKeys:[]}
 const original=JSON.stringify(settings)
 const type=(input:HTMLInputElement,value:string)=>{
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value)
  input.dispatchEvent(new Event('input',{bubbles:true}))
 }
 try{
  await act(async()=>{
   await changeLanguage('en')
   root.render(<BackgroundSourceSelection scope={{projectId:5,worldId:6,workId:7}} worldReleaseId={9} settings={settings} disabled={false} onChange={onChange}/>)
  })
  const checkbox=host.querySelector<HTMLInputElement>('input[type=checkbox]')!
  const search=host.querySelector<HTMLInputElement>('input:not([type=checkbox])')!
  expect(checkbox).not.toBeNull()
  expect(host.textContent).toContain('作者地点 / lieu français')
  expect(host.querySelector('span.ml-2')?.textContent).toBe('History')
  await act(async()=>type(search,'History'))
  expect(host.querySelector('input[type=checkbox]')).toBe(checkbox)
  await act(async()=>type(search,'lieu'))
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('input[type=checkbox]')).toBe(checkbox)
  expect(search.value).toBe('lieu')
  expect(host.textContent).toContain('作者地点 / lieu français')
  expect(host.querySelector('span.ml-2')?.textContent).toBe('Geschichte')
  await act(async()=>checkbox.click())
  expect(onChange).toHaveBeenCalledExactlyOnceWith(['history.1'])
  expect(JSON.stringify(settings)).toBe(original)
 }finally{await act(async()=>root.unmount());host.remove()}
})
