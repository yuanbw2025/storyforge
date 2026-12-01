import {act} from 'react'
import {createRoot,type Root} from 'react-dom/client'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {afterEach,beforeEach,expect,it,vi} from 'vitest'
import MotionDramaShowcase,{MOTION_DRAMA_SHOWCASE} from '../../src/components/motion-drama/MotionDramaShowcase'
import * as editions from '../../src/lib/motion-drama/showcase-editions'
import {setLang} from '../../src/i18n'
import {motionUiTextV1} from '../../src/i18n/motion-ui-text'

Object.assign(globalThis,{IS_REACT_ACT_ENVIRONMENT:true})
const originalUrl=location.href
let host:HTMLDivElement,root:Root
beforeEach(()=>{
  vi.stubEnv('DEV',true);history.replaceState(null,'','/?i18nPreview=1');setLang('en')
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{
  await act(async()=>root.unmount());host.remove();setLang('zh-CN');history.replaceState(null,'',originalUrl);vi.unstubAllEnvs();vi.restoreAllMocks()
})
async function until(check:()=>void){
  const deadline=Date.now()+3000
  for(;;){try{check();return}catch(error){if(Date.now()>deadline)throw error}await act(async()=>new Promise(resolve=>setTimeout(resolve,5)))}
}
async function open(){
  await act(async()=>root.render(<MotionDramaShowcase/>))
  await act(async()=>host.querySelector<HTMLButtonElement>('.motion-showcase-copy button')!.click())
}

it('all language columns contain the complete two-shot edition and retain the exact Chinese source',()=>{
  const original=readFileSync('showcase/motion-drama/last-train-echo/seedance-execution-pack.md','utf8')
  expect(MOTION_DRAMA_SHOWCASE.pack).toBe(original)
  expect(createHash('sha256').update(original).digest('hex')).toBe('6785852922f17b5d90071a7f3da3d444dd8194006e5bd6e8daf516b57a3fef4c')
  for(const locale of ['en','fr','de','it','es'] as const){
    const body=readFileSync(`showcase/motion-drama/last-train-echo/locales/${locale}.md`,'utf8')
    expect(body).not.toMatch(/\p{Script=Han}/u)
    expect(body).toContain(motionUiTextV1(locale,'msg_37d04cf739'))
    expect(body.match(/^## /gm)).toHaveLength(6)
    expect(body.match(/^```text/gm)).toHaveLength(2)
    expect(body.match(/^```$/gm)).toHaveLength(2)
    expect(body.match(/^### SHOT 0[12]/gm)).toHaveLength(2)
    expect(body.match(/^@Image [1-4]:|^@Image [1-4] :/gm)).toHaveLength(8)
    expect(body.match(/^@Audio [12]:|^@Audio [12] :/gm)).toHaveLength(3)
    for(const interval of ['[0.0s-2.0s]','[2.0s-7.5s]','[7.5s-10.0s]'])expect(body.split(interval)).toHaveLength(3)
    expect(body).toContain('8.6');expect(body).toContain('match-cut')
    expect(body.match(/^\d\. /gm)).toHaveLength(5)
    expect(body.trim().split(/\n\s*\n/)).toHaveLength(original.trim().split(/\n\s*\n/).length)
  }
})
it('the English reader downloads exactly the visible full edition and restores keyboard focus',async()=>{
  const body=readFileSync('showcase/motion-drama/last-train-echo/locales/en.md','utf8')
  let captured:Blob|undefined,filename=''
  vi.spyOn(URL,'createObjectURL').mockImplementation(value=>{captured=value as Blob;return'blob:test-motion'})
  vi.spyOn(HTMLAnchorElement.prototype,'click').mockImplementation(function(this:HTMLAnchorElement){filename=this.download})
  await act(async()=>root.render(<MotionDramaShowcase/>))
  const trigger=host.querySelector<HTMLButtonElement>('.motion-showcase-copy button')!;trigger.focus()
  await act(async()=>trigger.click())
  await until(()=>expect(host.querySelector('pre')?.textContent).toBe(body))
  expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>host.querySelector<HTMLButtonElement>('.motion-showcase-modal header button')!.click())
  expect(await captured!.text()).toBe(body)
  expect(filename).toBe(motionUiTextV1('en','msg_ab7d746452',{p0:motionUiTextV1('en','msg_37d04cf739')}))
  await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})))
  expect(host.querySelector('[role="dialog"]')).toBeNull();expect(document.activeElement).toBe(trigger)
})
it('failed loading stays native and retry uses the same shared reader path',async()=>{
  vi.spyOn(editions,'loadMotionShowcaseEdition').mockRejectedValueOnce(null)
  await open();await until(()=>expect(host.querySelector('[role="alert"]')).not.toBeNull())
  expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector('[role="alert"]')?.textContent).toContain('complete execution pack')
  expect(host.querySelector<HTMLButtonElement>('.motion-showcase-modal header button')!.disabled).toBe(true)
  await act(async()=>host.querySelector<HTMLButtonElement>('[role="alert"] button')!.click())
  await until(()=>expect(host.querySelector('pre')?.textContent).toContain('## 6. Operating order'))
})
it('a late previous-locale result cannot replace the selected edition',async()=>{
  let resolveOld!:(value:string)=>void
  vi.spyOn(editions,'loadMotionShowcaseEdition').mockImplementationOnce(()=>new Promise(resolve=>{resolveOld=resolve}))
  await open()
  await act(async()=>setLang('fr'))
  const french=readFileSync('showcase/motion-drama/last-train-echo/locales/fr.md','utf8')
  await until(()=>expect(host.querySelector('pre')?.textContent).toBe(french))
  await act(async()=>resolveOld('stale old edition'))
  expect(host.querySelector('pre')?.textContent).toBe(french)
  expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
})
