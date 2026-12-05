import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,beforeAll,expect,it,vi} from 'vitest'
import {PreviewApp} from '../../ui-preview/src/PreviewApp'
import {Modal} from '../../ui-preview/src/modal'
import {renderView} from '../../ui-preview/src/views'
import {PlayerView} from '../../ui-preview/src/players'
import {products} from '../../ui-preview/src/catalog'
import {changeLanguage} from '../../src/i18n'
import {projectCopyTranslator} from '../../src/i18n/project-copy'

const priorActEnvironment=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
beforeAll(()=>{Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true);window.history.replaceState(null,'','/?i18nPreview=1')})
afterAll(async()=>{await changeLanguage('zh-CN');if(priorActEnvironment===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT');else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',priorActEnvironment)})
it('preview helper captions and complete node messages switch without altering callbacks or caller-owned titles',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 const close=vi.fn(),navigate=vi.fn(),setQuery=vi.fn(),fetch=vi.spyOn(globalThis,'fetch')
 const book='Author / 作者 {keep}',product={...products.find(p=>p.id==='long')!,book}
 const outline=product.pages.find(p=>p.kind==='outline')!,derive=product.pages.find(p=>p.id==='derive')!
 const original=JSON.stringify(product)
 try{
  await act(async()=>{await changeLanguage('en');root.render(<><Modal type="failure" product={product} page={outline} close={close} navigate={navigate} query="" setQuery={setQuery} hasWorld/>{renderView({product,page:outline,state:'常规',hasWorld:true})}{renderView({product,page:derive,state:'常规',hasWorld:true})}</>)})
  expect(host.textContent).toContain('Structure plan, 4 character snapshots, 8 scene cards')
  expect(host.textContent).toContain('Generate Outline candidate')
  expect(host.textContent).toContain(projectCopyTranslator('en').text('/source_8da65da0c2fba48d4a3615cf',{p0:book}))
  const dialog=host.querySelector('[role=dialog]')!
  await act(async()=>{(dialog.querySelector('.modal-header button') as HTMLButtonElement).click()})
  expect(close).toHaveBeenCalledTimes(1)
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('[role=dialog]')).toBe(dialog)
  expect(host.textContent).toContain('Strukturplan, 4 Figuren-Snapshots, 8 Szenenkarten')
  expect(host.textContent).toContain('Gliederungsvorschlag erstellen')
  expect(host.textContent).toContain(projectCopyTranslator('de').text('/source_8da65da0c2fba48d4a3615cf',{p0:book}))
  expect(JSON.stringify(product)).toBe(original)
  expect(close).toHaveBeenCalledTimes(1);expect(navigate).not.toHaveBeenCalled();expect(setQuery).not.toHaveBeenCalled();expect(fetch).not.toHaveBeenCalled()
 }finally{await act(async()=>root.unmount());host.remove();fetch.mockRestore()}
})

it('changing preview page kinds keeps language subscriptions inside their own React components',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 const navigate=vi.fn()
 try{
  await act(async()=>{await changeLanguage('en');root.render(<PreviewApp route={['long','outline']} onNavigate={navigate}/>)})
  expect(host.textContent).toContain('Generate Outline candidate')
  await act(async()=>root.render(<PreviewApp route={['avg','source']} onNavigate={navigate}/>))
  expect(host.querySelector('.source-choice')).not.toBeNull()
  await act(async()=>root.render(<PreviewApp route={['avg','production']} onNavigate={navigate}/>))
  expect(host.querySelector('.production-summary')).not.toBeNull()
  await act(async()=>root.render(<PreviewApp route={['long','outline']} onNavigate={navigate}/>))
  expect(host.textContent).toContain('Generate Outline candidate')
  expect(navigate).not.toHaveBeenCalled()
  // Player families have different subscriptions; switching in the same slot must keep a component boundary.
  for(const [id,selector] of [['ttrpg','.ttrpg-layout'],['chat','.character-chat'],['town','.town-layout'],['avg','.avg-stage'],['adventure','.adventure-layout'],['openworld','.openworld-layout']]){
   const product=products.find(p=>p.id===id)!
   await act(async()=>root.render(<PlayerView product={product} page={product.pages[0]} state="常规" hasWorld/>))
   expect(host.querySelector(selector),id).not.toBeNull()
  }
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('native catalog defaults change language while the existing uncontrolled form retains author edits',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 try{
  await act(async()=>{await changeLanguage('en');root.render(<PreviewApp route={['long','overview']}/>)})
  const input=host.querySelector<HTMLInputElement>('.fields input')!
  expect(input).not.toBeNull()
  input.value='Author / 作者 français {keep}'
  input.dispatchEvent(new Event('input',{bubbles:true}))
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.fields input')).toBe(input)
  expect(input.value).toBe('Author / 作者 français {keep}')
  expect(host.querySelector('.heading h1')?.textContent).not.toMatch(/\p{Script=Han}/u)
 }finally{await act(async()=>root.unmount());host.remove()}
})
