import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,beforeAll,expect,it,vi} from 'vitest'
import SourceReview from '../../src/components/character-interaction/SourceReview'
import ImportActivityLog from '../../src/components/system/import/ImportActivityLog'
import {chatSourceReviewPresentation} from '../../src/i18n/chat-source-review'
import {changeLanguage,prepareLocale} from '../../src/i18n'
import {SUPPORTED_LOCALES} from '../../src/i18n/catalog'
import {FIELD_BY_TARGET} from '../../src/lib/registry/field-registry'
import {MORAL_AXIS_LABELS,ORDER_AXIS_LABELS,ROLE_WEIGHT_LABELS} from '../../src/lib/character/character-axes'
import {DEFAULT_CHAT_SETTINGS_V2,type ChatAuthoringDraftV1} from '../../src/lib/character-interaction/authoring-contract'
import type {ChatSourceProjectionDraftV1} from '../../src/lib/character-interaction/source-projection'
import {useImportStatusStore} from '../../src/stores/import-status'

const boundary=vi.hoisted(()=>({projection:null as ChatSourceProjectionDraftV1|null,load:vi.fn(),confirm:vi.fn(async()=>undefined)}))
vi.mock('../../src/lib/character-interaction/draft-service',()=>({
 loadChatSourceProjectionV1:async()=>{boundary.load();return boundary.projection},
 confirmChatSourceReviewV1:boundary.confirm,
}))
vi.mock('../../src/lib/character-interaction/source-projection',async importOriginal=>({
 ...await importOriginal<typeof import('../../src/lib/character-interaction/source-projection')>(),
 readPreparedChatSourceProjectionViewV1:()=>[],
}))
vi.mock('../../src/lib/product/product-catalog',async importOriginal=>({
 ...await importOriginal<typeof import('../../src/lib/product/product-catalog')>(),
 evaluateCurrentProductEntryV1:()=>({enterable:true}),
}))
vi.mock('../../src/components/character-interaction/SourceSuggestions',()=>({default:()=>null}))
vi.mock('../../src/components/character-interaction/RoleProfiles',()=>({default:()=>null}))
vi.mock('../../src/components/character-interaction/SourceUnits',()=>({default:()=>null}))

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

it('covers every registered character caption and all six metadata editions without altering registry values',async()=>{
 const registry=FIELD_BY_TARGET.get('characters')!,original=registry.map(f=>({field:f.field,labels:f.labels&&[...f.labels]}))
 let identities:string[]|undefined
 for(const locale of SUPPORTED_LOCALES){
  await prepareLocale(locale)
  const copy=chatSourceReviewPresentation(locale)
  if(!identities)identities=Object.keys(copy.fields)
  expect(Object.keys(copy.fields)).toEqual(identities)
  expect(Object.keys(copy.purposes)).toEqual(['identity','motivation','voice','knowledge'])
  expect(Object.keys(copy.visibility)).toEqual(['unclassified','public','participants','author-only','discoverable'])
  if(locale==='zh-CN'){
   for(const field of registry.filter(f=>f.labels?.length))expect(copy.fields[field.field]).toBe(field.labels![0])
   expect(copy.enums.moralAxis).toEqual(MORAL_AXIS_LABELS)
   expect(copy.enums.orderAxis).toEqual(ORDER_AXIS_LABELS)
   expect(copy.enums.roleWeight).toEqual(ROLE_WEIGHT_LABELS)
  }else expect(JSON.stringify(copy)).not.toMatch(/\p{Script=Han}/u)
  expect(copy.fragmentLabel('AUTHOR / 作者 {keep}',1,3)).toContain('AUTHOR / 作者 {keep}')
 }
 expect(registry.map(f=>({field:f.field,labels:f.labels&&[...f.labels]}))).toEqual(original)
})

it('switches source-review captions in place and submits the original decision identities',async()=>{
 const scope={projectId:1,worldId:2,workId:3},hash='a'.repeat(64),author='作者原文 / english / français {keep}'
 const fragments=[
  {fragmentKey:'personality.1',resourceKey:'character.1',pointer:'/personality',valueJson:JSON.stringify(author)},
  {fragmentKey:'moral.1',resourceKey:'character.1',pointer:'/moralAxis',valueJson:JSON.stringify('good')},
  {fragmentKey:'custom.1',resourceKey:'character.1',pointer:'/entityType',valueJson:JSON.stringify('Custom / 自定义')},
 ]
 const projection:ChatSourceProjectionDraftV1={schema:'storyforge.chat-source-projection',version:1,projectionHash:hash,
  worldReferenceHash:'b'.repeat(64),worldReleaseHash:'c'.repeat(64),characters:[{resourceKey:'character.1',sourceHash:'d'.repeat(64),label:'Original 名称 / français',fragments}]}
 boundary.projection=projection
 const draft:ChatAuthoringDraftV1={...scope,revision:5,settingsJson:JSON.stringify(DEFAULT_CHAT_SETTINGS_V2),worldReleaseId:4,productionId:null,conversationJson:'[]',createdAt:1,updatedAt:1}
 const original=JSON.stringify({projection,draft}),host=document.createElement('div');document.body.append(host);const root=createRoot(host),confirmed=vi.fn()
 try{
  await act(async()=>{
   await changeLanguage('en')
   root.render(<SourceReview scope={scope} draft={draft} settings={DEFAULT_CHAT_SETTINGS_V2} dirty={false} onConfirmed={confirmed}/>)
  })
  await act(async()=>host.querySelector<HTMLButtonElement>('.lf-action')!.click())
  const fragment=host.querySelector('[data-testid=chat-source-fragment]')!,selects=[...fragment.querySelectorAll<HTMLSelectElement>('select')]
  expect(selects).toHaveLength(2)
  expect([...selects[0].options].map(o=>o.value)).toEqual(['identity','motivation','voice','knowledge'])
  expect(selects.flatMap(s=>[...s.options].map(o=>o.text)).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector('pre')?.textContent).toBe(author)
  expect([...host.querySelectorAll('pre')].map(p=>p.textContent)).toContain('Custom / 自定义')
  await act(async()=>{
   selects[0].value='motivation';selects[0].dispatchEvent(new Event('change',{bubbles:true}))
   selects[1].value='author-only';selects[1].dispatchEvent(new Event('change',{bubbles:true}))
  })
  const priorLabel=selects[0].selectedOptions[0].text
  await act(async()=>{await changeLanguage('de')})
  expect(fragment.querySelector('select')).toBe(selects[0])
  expect(selects[0].value).toBe('motivation')
  expect(selects[1].value).toBe('author-only')
  expect(selects[0].selectedOptions[0].text).not.toBe(priorLabel)
  expect(host.querySelector('pre')?.textContent).toBe(author)
  expect(boundary.load).toHaveBeenCalledTimes(1)
  await act(async()=>host.querySelector<HTMLButtonElement>('.lf-action-primary')!.click())
  expect(boundary.confirm).toHaveBeenCalledExactlyOnceWith(scope,5,{projectionHash:hash,classifications:fragments.map((f,i)=>({
   projectionHash:hash,fragmentKey:f.fragmentKey,purpose:i===0?'motivation':'knowledge',visibility:i===0?'author-only':'unclassified',audienceKeys:[],
  }))})
  expect(confirmed).toHaveBeenCalledOnce()
  expect(JSON.stringify({projection,draft})).toBe(original)
 }finally{await act(async()=>root.unmount());host.remove()}
})

it('refreshes a native date consumer on language changes without changing its timestamp or log text',async()=>{
 const previous=useImportStatusStore.getState().activity,timestamp=1700000000000,message='Original log / 原文'
 const formatter=vi.spyOn(Date.prototype,'toLocaleTimeString').mockImplementation(function(this:Date,locale){return `${String(locale)}@${this.getTime()}`})
 const host=document.createElement('div');document.body.append(host);const root=createRoot(host)
 try{
  useImportStatusStore.setState({activity:[{id:'log.1',time:timestamp,level:'info',message}]})
  await act(async()=>{await changeLanguage('en');root.render(<ImportActivityLog/>)})
  expect(host.textContent).toContain(`en@${timestamp}`)
  const original=host.querySelector('.font-mono')
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.font-mono')).toBe(original)
  expect(host.textContent).toContain(`de@${timestamp}`)
  expect(host.textContent).toContain(message)
  expect(useImportStatusStore.getState().activity[0]).toEqual({id:'log.1',time:timestamp,level:'info',message})
 }finally{await act(async()=>root.unmount());host.remove();formatter.mockRestore();useImportStatusStore.setState({activity:previous})}
})
