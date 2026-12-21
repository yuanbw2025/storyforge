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

it('preview state labels switch language while original option values and the selected branch remain stable',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 try{
  await act(async()=>{await changeLanguage('en');root.render(<PreviewApp route={['long','outline']}/>)})
  const select=host.querySelector<HTMLSelectElement>('.preview-toolbar select')!
  expect([...select.options].map(o=>o.value)).toEqual(['常规','未选世界','已选世界','运行中','待确认','失败','版本过期','空白'])
  expect([...select.options].map(o=>o.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{select.value='空白';select.dispatchEvent(new Event('change',{bubbles:true}))})
  const empty=host.querySelector('.empty')
  expect(empty).not.toBeNull()
  const label=select.selectedOptions[0].textContent
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.preview-toolbar select')).toBe(select)
  expect(select.value).toBe('空白')
  expect(select.selectedOptions[0].textContent).not.toBe(label)
  expect(host.querySelector('.empty')).toBe(empty)
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('native modal titles and fixed checklist labels retain the existing checkbox nodes and user choices',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 const product=products.find(p=>p.id==='long')!,page=product.pages.find(p=>p.kind==='outline')!
 const close=vi.fn(),navigate=vi.fn(),setQuery=vi.fn()
 try{
  await act(async()=>{await changeLanguage('en');root.render(<Modal type="safety" product={product} page={page} close={close} navigate={navigate} query="" setQuery={setQuery} hasWorld/>)})
  const checkbox=host.querySelector<HTMLInputElement>('.check-list input')!
  expect(checkbox).not.toBeNull()
  checkbox.checked=!checkbox.checked
  const checked=checkbox.checked
  const title=host.querySelector('.modal-header h2')?.textContent
  expect(title).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector('.check-list')?.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.check-list input')).toBe(checkbox)
  expect(checkbox.checked).toBe(checked)
  expect(host.querySelector('.modal-header h2')?.textContent).not.toBe(title)
  expect(close).not.toHaveBeenCalled();expect(navigate).not.toHaveBeenCalled();expect(setQuery).not.toHaveBeenCalled()
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('the translated comic subject field keeps its select control instead of changing to a text input',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 try{
  await act(async()=>{await changeLanguage('en');root.render(<PreviewApp route={['comic','layout']}/>)})
  const field=[...host.querySelectorAll<HTMLLabelElement>('label.field')].find(e=>e.querySelector('span')?.textContent==='Visual subject')
  expect(field).toBeDefined()
  const select=field!.querySelector('select')
  expect(select).not.toBeNull()
  expect(select!.value).toBe('Gu Wanxi · Old Post Office')
  expect(field!.querySelector('input')).toBeNull()
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('localized stage labels retain their stage identity and navigation after a language change',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host),navigate=vi.fn()
 try{
  await act(async()=>{await changeLanguage('en');root.render(<PreviewApp route={['avg','source']} onNavigate={navigate}/>)})
  const stages=host.querySelector('.phase-path')!
  const buttons=[...stages.querySelectorAll<HTMLButtonElement>('button')]
  expect(buttons).toHaveLength(3)
  expect(buttons[0].classList.contains('active')).toBe(true)
  expect(stages.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{await changeLanguage('de')})
  expect([...stages.querySelectorAll('button')]).toEqual(buttons)
  expect(buttons[0].classList.contains('active')).toBe(true)
  await act(async()=>buttons[1].click())
  expect(navigate).toHaveBeenCalledExactlyOnceWith('avg/vision')
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('the native search example initializes once and preserves the original input behavior on language changes',async()=>{
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 try{
  await act(async()=>{await changeLanguage('en');root.render(<PreviewApp route={['home','search']}/>)})
  const input=host.querySelector<HTMLInputElement>('.big-search input')!
  expect(input.value).toBe(projectCopyTranslator('en').text('/source_f6b33bde28f758dbf058d7d3'))
  const authorQuery='Author / 作者 français {keep}'
  await act(async()=>{
   Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,authorQuery)
   input.dispatchEvent(new Event('input',{bubbles:true}))
  })
  expect(host.querySelector('mark')?.textContent).toBe(authorQuery)
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.big-search input')).toBe(input)
  expect(input.value).toBe(authorQuery)
  expect(host.querySelector('mark')?.textContent).toBe(authorQuery)
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('uses the current language for the empty world selection and keeps the selected branch separate', async () => {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  const product = products.find(item => item.pages.some(page => page.kind === 'confirm'))!
  const page = product.pages.find(item => item.kind === 'confirm')!
  const view = (hasWorld: boolean) => renderView({ product, page, state: '常规', hasWorld })
  const messages = new Set<string>()
  try {
    await act(async () => { root.render(view(false)) })
    for (const language of ['zh-CN', 'en', 'fr', 'de', 'it', 'es'] as const) {
      await act(async () => { await changeLanguage(language) })
      const prompt = projectCopyTranslator(language).text('/source_b88f9f269f48e56cbe92b5fe')
      expect(host.textContent).toContain(prompt)
      messages.add(prompt)
      await act(async () => { root.render(view(true)) })
      expect(host.textContent).not.toContain(prompt)
      await act(async () => { root.render(view(false)) })
    }
    expect(messages.size).toBe(6)
  } finally {
    await act(async () => { root.unmount() })
    host.remove()
  }
})
