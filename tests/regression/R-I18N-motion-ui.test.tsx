import {act} from 'react'
import {createRoot,type Root} from 'react-dom/client'
import {MemoryRouter} from 'react-router'
import {beforeEach,afterEach,expect,it,vi} from 'vitest'
import {setLang} from '../../src/i18n'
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
it('switching an untouched builtin shows native loading, while an explicit author edit stays original even when it matches a builtin',async()=>{
  const source=await createWorkspace({name:'Inspector',description:'A ticket returns.',genres:[],status:'drafting',targetWordCount:5000},{kind:'novel',novelProfile:'short',locale:'en'})
  const chapter=(await readOwnedRows<Chapter>(source.scope,'chapters'))[0]
  await db.chapters.update(chapter.id!,{content:'<p>An inspector finds a ticket. A train arrives.</p>'})
  const item=await createAdaptation({sourceScope:source.scope,sourceWorkId:source.scope.workId,title:'Inspector motion',sourceSelection:{mode:'entire-work'},medium:'motion-drama',targetSpec:defaultMotionTargetSpec()})
  const project=(await db.projects.get(item.scope.projectId))!
  await act(async()=>root.render(<MemoryRouter><DialogProvider><MotionDramaStudio scope={item.scope} project={project} page="prompts"/></DialogProvider></MemoryRouter>))
  await until(()=>expect(host.querySelector('.motion-library-button')).not.toBeNull())
  await act(async()=>host.querySelector<HTMLButtonElement>('.motion-library-button')!.click())
  const field=()=>host.querySelector<HTMLTextAreaElement>('.motion-prompt-library>textarea')!
  await until(()=>{expect(field()?.disabled).toBe(false);expect(field().value).toMatch(/\p{Script=Han}/u)})
  const original=prompts.resolveMotionDramaPromptV1
  let release!:()=>void
  const barrier=new Promise<void>(resolve=>{release=resolve})
  const resolve=vi.spyOn(prompts,'resolveMotionDramaPromptV1').mockImplementation((...args)=>args[3]==='en'?barrier.then(()=>original(...args)):original(...args))
  await act(async()=>setLang('en'))
  expect(field().value).toBe('');expect(field().disabled).toBe(true)
  expect(host.querySelector('.motion-prompt-library [role="status"]')?.textContent).toContain('Loading')
  await act(async()=>release())
  await until(()=>{expect(field().disabled).toBe(false);expect(field().value.length).toBeGreaterThan(300);expect(field().value).not.toMatch(/\p{Script=Han}/u)})
  const builtin=field().value
  const input=async(value:string)=>act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(field(),value)
    field().dispatchEvent(new Event('input',{bubbles:true}))
  })
  await input(builtin+' Author change.');await input(builtin)
  await act(async()=>setLang('fr'))
  expect(field().disabled).toBe(false);expect(field().value).toBe(builtin)
  await act(async()=>{await Promise.all(resolve.mock.results.map(result=>result.value))})
  expect(field().value).toBe(builtin)
})

it('new-form defaults follow the locale and explicit edits keep authorship even when matching a compiled default',async()=>{
  await act(async()=>root.render(<MemoryRouter initialEntries={['/motion/library?create=1']}><DialogProvider><MotionMaterialsPage/></DialogProvider></MemoryRouter>))
  const input=(locale:'zh-CN'|'en'|'fr',key:'msg_4dce8cc9e8'|'msg_1ca8a12b23')=>[...host.querySelectorAll('form label')].find(label=>label.textContent?.startsWith(motionUiTextV1(locale,key)))!.querySelector<HTMLInputElement|HTMLTextAreaElement>('input,textarea')!
  const audience=input('zh-CN','msg_4dce8cc9e8'),art=input('zh-CN','msg_1ca8a12b23')
  expect(audience.value).toBe(defaultMotionTargetSpec().audience)
  await act(async()=>setLang('en'))
  expect(audience.value).toBe(defaultMotionTargetSpec('en').audience);expect(art.value).toBe(defaultMotionTargetSpec('en').artDirection)
  const change=async(value:string)=>act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(audience,value);audience.dispatchEvent(new Event('input',{bubbles:true}))})
  await change('Author audience');await change(defaultMotionTargetSpec('en').audience)
  await act(async()=>setLang('fr'))
  expect(audience.value).toBe(defaultMotionTargetSpec('en').audience)
  expect(art.value).toBe(defaultMotionTargetSpec('fr').artDirection)
})
