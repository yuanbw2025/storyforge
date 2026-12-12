import {act} from 'react'
import {createRoot,type Root} from 'react-dom/client'
import {MemoryRouter} from 'react-router'
import {beforeEach,afterEach,expect,it,vi} from 'vitest'
import {setLang,changeLanguage} from '../../src/i18n'
import {db} from '../../src/lib/db/schema'
import {createWorkspace} from '../../src/lib/workspace/create-workspace'
import {readOwnedRows} from '../../src/lib/workspace/scope'
import type {Chapter} from '../../src/lib/types'
import {createAdaptation} from '../../src/lib/adaptation/source-manifest'
import MotionMaterialsPage,{defaultMotionTargetSpec} from '../../src/pages/MotionMaterialsPage'
import {motionUiTextV1} from '../../src/i18n/motion-ui-text'
import MotionDramaStudio from '../../src/components/motion-drama/MotionDramaStudio'
import {DialogProvider} from '../../src/components/shared/Dialog'
import * as prompts from '../../src/lib/motion-drama/prompts'

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
const originalUrl=location.href
let host:HTMLDivElement,root:Root
beforeEach(async()=>{
  vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN')
  await db.delete();await db.open();host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{
  await act(async()=>root.unmount());host.remove();db.close();setLang('zh-CN');history.replaceState(null,'',originalUrl);vi.restoreAllMocks();vi.unstubAllEnvs()
})
async function until(check:()=>void){
  const deadline=Date.now()+3000
  for(;;){try{check();return}catch(error){if(Date.now()>deadline)throw error}await act(async()=>new Promise(resolve=>setTimeout(resolve,5)))}
}
it('keeps prompt input unchanged across language switches and initializes another stage in the current language',async()=>{
  await act(async()=>changeLanguage('en'))
  const source=await createWorkspace({name:'Inspector',description:'A ticket returns.',genres:[],status:'drafting',targetWordCount:5000},{kind:'novel',novelProfile:'short',locale:'en'})
  const chapter=(await readOwnedRows<Chapter>(source.scope,'chapters'))[0]
  await db.chapters.update(chapter.id!,{content:'<p>An inspector finds a ticket. A train arrives.</p>'})
  const item=await createAdaptation({sourceScope:source.scope,sourceWorkId:source.scope.workId,title:'Inspector motion',sourceSelection:{mode:'entire-work'},medium:'motion-drama',targetSpec:defaultMotionTargetSpec()})
  const project=(await db.projects.get(item.scope.projectId))!
  await act(async()=>root.render(<MemoryRouter><DialogProvider><MotionDramaStudio scope={item.scope} project={project} page="prompts"/></DialogProvider></MemoryRouter>))
  await until(()=>expect(host.querySelector('.motion-library-button')).not.toBeNull())
  await act(async()=>host.querySelector<HTMLButtonElement>('.motion-library-button')!.click())
  const field=()=>host.querySelector<HTMLTextAreaElement>('.motion-prompt-library>textarea')!
  await until(()=>{expect(field()?.disabled).toBe(false);expect(field().value.length).toBeGreaterThan(300);expect(field().value).not.toMatch(/\p{Script=Han}/u)})
  const builtin=field().value, resolve=vi.spyOn(prompts,'resolveMotionDramaPromptV1')
  await act(async()=>changeLanguage('zh-CN'))
  expect(field().disabled).toBe(false);expect(field().value).toBe(builtin)
  expect(resolve).not.toHaveBeenCalled()
  const input=async(value:string)=>act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(field(),value)
    field().dispatchEvent(new Event('input',{bubbles:true}))
  })
  await input('AUTHOR PROMPT 原文 {p0}');await act(async()=>changeLanguage('en'))
  expect(field().value).toBe('AUTHOR PROMPT 原文 {p0}')
  expect(resolve).not.toHaveBeenCalled()
  const stage=host.querySelector<HTMLSelectElement>('.motion-prompt-controls>select')!
  await act(async()=>{stage.value='asset-bible';stage.dispatchEvent(new Event('change',{bubbles:true}))})
  await until(()=>{expect(resolve).toHaveBeenCalled();expect(field().value.length).toBeGreaterThan(300);expect(field().value).not.toMatch(/\p{Script=Han}/u)})
  expect(resolve.mock.calls[resolve.mock.calls.length - 1]?.[3]).toBe('en')
})

it('initializes a new form from the setting and never replaces its fields after a switch',async()=>{
  const source=await createWorkspace({name:'Source 作者',description:'Original source',genres:[],status:'drafting',targetWordCount:5000},{kind:'novel',novelProfile:'short'})
  const sourceChapter=(await readOwnedRows<Chapter>(source.scope,'chapters'))[0]
  await db.chapters.update(sourceChapter.id!,{content:'<p>Original source body 原文.</p>',wordCount:6})
  const sourceWork=await db.works.get(source.scope.workId),sourceChapters=await db.chapters.where('projectId').equals(source.scope.projectId).toArray()
  const mount=(key:string)=>root.render(<MemoryRouter key={key} initialEntries={['/motion/library?create=1']}><DialogProvider><MotionMaterialsPage/></DialogProvider></MemoryRouter>)
  await act(async()=>mount('original'))
  const input=(locale:'zh-CN'|'en'|'fr',key:'msg_4dce8cc9e8'|'msg_1ca8a12b23')=>[...host.querySelectorAll('form label')].find(label=>label.textContent?.startsWith(motionUiTextV1(locale,key)))!.querySelector<HTMLInputElement|HTMLTextAreaElement>('input,textarea')!
  const audience=input('zh-CN','msg_4dce8cc9e8'),art=input('zh-CN','msg_1ca8a12b23'),initial=defaultMotionTargetSpec()
  expect(audience.value).toBe(initial.audience);expect(art.value).toBe(initial.artDirection)
  await act(async()=>changeLanguage('en'))
  expect(input('en','msg_4dce8cc9e8').value).toBe(initial.audience);expect(art.value).toBe(initial.artDirection)
  const change=async(element:HTMLInputElement|HTMLTextAreaElement,value:string)=>act(async()=>{
    const prototype=element instanceof HTMLInputElement?HTMLInputElement.prototype:HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(prototype,'value')!.set!.call(element,value);element.dispatchEvent(new Event('input',{bubbles:true}))
  })
  const authorAudience='Auteur 原文 {p0}',authorArt='My art style 原文 {p1}',authorTitle='Foreign title 原文'
  await change(audience,authorAudience);await change(art,authorArt)
  await act(async()=>changeLanguage('fr'))
  expect(input('fr','msg_4dce8cc9e8').value).toBe(authorAudience);expect(input('fr','msg_1ca8a12b23').value).toBe(authorArt)
  const sourceSelect=()=>[...host.querySelectorAll<HTMLSelectElement>('form select')].find(select=>[...select.options].some(option=>option.value===String(source.scope.workId)))!
  await until(()=>expect(sourceSelect()).toBeTruthy())
  await change(host.querySelector<HTMLInputElement>('form input[aria-label="'+motionUiTextV1('fr','msg_ec24b0eb80')+'"]')!,authorTitle)
  await act(async()=>{sourceSelect().value=String(source.scope.workId);sourceSelect().dispatchEvent(new Event('change',{bubbles:true}))})
  await act(async()=>{host.querySelector('form')!.dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}))})
  await until(()=>{expect(host.querySelector('[role=alert]')?.textContent??'').toBe('');expect(host.querySelector('form')).toBeNull()})
  const target=(await db.adaptationProjects.toArray()).find(row=>row.medium==='motion-drama')!
  expect(target.targetSpec).toMatchObject({language:'fr',audience:authorAudience,artDirection:authorArt})
  expect((await db.works.get(target.workId))?.title).toBe(authorTitle)
  expect(await db.works.get(source.scope.workId)).toEqual(sourceWork);expect(await db.chapters.where('projectId').equals(source.scope.projectId).toArray()).toEqual(sourceChapters)
  await act(async()=>mount('fresh'))
  expect(input('fr','msg_4dce8cc9e8').value).toBe(defaultMotionTargetSpec('fr').audience)
  expect(input('fr','msg_1ca8a12b23').value).toBe(defaultMotionTargetSpec('fr').artDirection)
})
