import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router'
import {afterEach,beforeAll,expect,it,vi} from 'vitest'
import {readFileSync} from 'node:fs'
import WorkshopHelp from '../../src/components/extensions/WorkshopHelp'
import {documentationUrl} from '../../src/i18n/document-links'
import {developerPromptForLanguage} from '../../src/i18n/plugin-authoring'
import {prepareProjectCopyLocale,projectCopyTranslator} from '../../src/i18n/project-copy'
import {failureFeedbackLink,readFailureHandoff} from '../../src/lib/diagnostics/failure-summary'
import type {FailureSummary} from '../../src/lib/diagnostics/failure-summary'
import type {LangCode} from '../../src/i18n/catalog'
const selected=vi.hoisted(()=>({lang:'en' as 'zh-CN'|'en'|'fr'|'de'|'it'|'es'}))
vi.mock('../../src/i18n',()=>({useTranslation:()=>({lang:selected.lang})}))
const locales:LangCode[]=['zh-CN','en','fr','de','it','es']
beforeAll(async()=>{await Promise.all(locales.map(prepareProjectCopyLocale))})
afterEach(()=>{vi.unstubAllGlobals();selected.lang='en';localStorage.removeItem('author-input')})

it('six native help paths and the full displayed/clipboard/download prompt share the same selected-language resources',()=>{
 for(const locale of locales){
  const prefix=locale==='zh-CN'?'':'/'+locale
  expect(new URL(documentationUrl(locale,'workshop/ai')).pathname).toBe(prefix+'/workshop/ai')
  expect(new URL(documentationUrl(locale,'feedback/bug')).pathname).toBe(prefix+'/feedback/bug')
  expect(developerPromptForLanguage(locale)).toBe(readFileSync(new URL('../../public/workshop/'+locale+'/developer-prompt.txt',import.meta.url),'utf8'))
 }
 expect(()=>documentationUrl('not-a-language' as LangCode,'workshop/ai')).toThrow('I18N_DOCUMENT_LOCALE_INVALID')
 expect(()=>documentationUrl('en','//outside.invalid' as 'workshop/ai')).toThrow('I18N_DOCUMENT_PAGE_INVALID')
})

it('native feedback links retain the bounded sanitized handoff and explicit Chinese route',()=>{
 const report={format:'storyforge-failure-summary',version:1,application:'v4.0.0+local',platform:'Windows',browser:'Chrome 140',errors:[],launcher:null,privateText:'作者 français'} as FailureSummary & {privateText:string}
 const link=failureFeedbackLink(report,'en')
 expect(new URL(link).pathname).toBe('/en/feedback/bug')
 expect(readFailureHandoff(new URL(link).hash)).not.toHaveProperty('privateText')
 expect(failureFeedbackLink(report,'zh-CN')).toContain('.com/feedback/bug#')
 expect(new URL(failureFeedbackLink({} as FailureSummary,'de')).pathname).toBe('/de/feedback/bug')
 for(const locale of locales)expect(new URL(failureFeedbackLink(report,locale)).pathname).toBe((locale==='zh-CN'?'':'/'+locale)+'/feedback/bug')
})

it('English copy and failure paths keep their status through a display-language change without rewriting the clipboard or author data',async()=>{
 const clipboard=vi.fn().mockResolvedValue(undefined)
 vi.stubGlobal('navigator',{...navigator,clipboard:{writeText:clipboard}})
 const fetch=vi.spyOn(globalThis,'fetch')
 localStorage.setItem('author-input','作者 français {leave me}')
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 const render=()=>root.render(<MemoryRouter><WorkshopHelp develop query="?workId=7"/></MemoryRouter>)
 try{
  await act(async()=>render())
  expect(host.querySelector('textarea')?.value).toBe(developerPromptForLanguage('en'))
  const copy=[...host.querySelectorAll('button')].find(button=>button.textContent===projectCopyTranslator('en').text('/source_5df4f45718777bdeb8308f1f'))!
  await act(async()=>copy.click())
  expect(clipboard).toHaveBeenCalledExactlyOnceWith(developerPromptForLanguage('en'))
  expect(host.querySelector('[role=status]')?.textContent).toBe(projectCopyTranslator('en').text('/source_3e7ed8102c325550eba55da0'))
  selected.lang='de';await act(async()=>render())
  expect(host.querySelector('textarea')?.value).toBe(developerPromptForLanguage('de'))
  expect(host.querySelector('[role=status]')?.textContent).toBe(projectCopyTranslator('de').text('/source_3e7ed8102c325550eba55da0'))
  expect(host.querySelector('a[download]')?.getAttribute('href')).toContain('/workshop/de/storyforge-plugin-author.zip')
  expect(host.querySelector('a[href$="/workshop/ai"]')?.getAttribute('href')).toBe(documentationUrl('de','workshop/ai'))
  expect(clipboard).toHaveBeenCalledTimes(1)
  selected.lang='en';await act(async()=>render());clipboard.mockRejectedValueOnce(new Error('isolated clipboard denial'))
  await act(async()=>copy.click())
  expect(host.querySelector('[role=status]')?.textContent).toBe(projectCopyTranslator('en').text('/source_75b2f26fe5e527f2daf6031c'))
  expect(localStorage.getItem('author-input')).toBe('作者 français {leave me}')
  expect(fetch).not.toHaveBeenCalled()
 }finally{await act(async()=>root.unmount());host.remove();fetch.mockRestore()}
})
