import {act} from 'react'
import {afterEach,expect,it,vi} from 'vitest'
import {translate} from '../../src/i18n/core'
import type {MessageKey} from '../../src/i18n/types'
const deferred=vi.hoisted(()=>{
 let reject!:(value:Error)=>void
 const promise=new Promise<void>((_resolve,rejectPromise)=>{reject=rejectPromise})
 return {promise,reject,prepare:vi.fn()}
})
vi.mock('../../src/i18n',()=>({getLang:()=> 'en',initializeLanguage:vi.fn(),t:(key:MessageKey)=>translate('en',key)}))
vi.mock('../../src/i18n/project-copy',()=>({prepareProjectCopyLocale:deferred.prepare.mockImplementation(()=>deferred.promise)}))
vi.mock('../../ui-preview/src/PreviewApp',()=>({PreviewApp:()=> <p>Rendered preview</p>}))
afterEach(()=>{document.getElementById('root')?.remove()})
it('cold preview waits for its selected-language resources and renders native recovery without exposing a failed response',async()=>{
 const host=document.createElement('div');host.id='root';document.body.append(host)
 const oldTheme=document.documentElement.getAttribute('data-theme')
 try{
  await act(async()=>{await import('../../ui-preview/src/main')})
  expect(deferred.prepare).toHaveBeenCalledExactlyOnceWith('en')
  expect(host.childNodes.length).toBe(0)
  await act(async()=>{deferred.reject(Error('Opaque resource payload / 私密内容'))})
  expect(host.textContent).toBe(translate('en','common.unavailable'))
  expect(host.textContent).not.toContain('Opaque resource payload')
 }finally{if(oldTheme===null)document.documentElement.removeAttribute('data-theme');else document.documentElement.setAttribute('data-theme',oldTheme)}
})
