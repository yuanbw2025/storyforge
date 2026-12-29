import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import FloatingToolbar from '../../src/components/editor/FloatingToolbar'
import SelectionEditFailure from '../../src/components/editor/SelectionEditFailure'
import { db } from '../../src/lib/db/schema'
import { usePromptStore } from '../../src/stores/prompt'
import { SYSTEM_PROMPT_SEEDS } from '../../src/lib/ai/prompt-seeds'
import { generateSelectionEditCandidateV1, readPendingSelectionEditCandidateV1 } from '../../src/lib/agent/run/selection-edit-durable'
import * as selectionRuntime from '../../src/lib/agent/run/selection-edit-durable'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { finalizeCurrentFixtureV1 } from '../helpers/current-resource-identity'
import { changeLanguage, setLang, translate } from '../../src/i18n'
import { SUPPORTED_LOCALES, type LangCode } from '../../src/i18n/catalog'
import { SelectionEditError } from '../../src/i18n/selection-edit-error'
import { SELECTION_EDIT_CATALOGS, translateSelectionEdit, displaySelectionEditFailure } from '../../src/i18n/selection-edit'
import { MessageContractError } from '../../src/i18n/core'
import emergency from '../../src/i18n/emergency.json'
import type { AIConfig } from '../../src/lib/types'

const transport=vi.hoisted(()=>({chat:vi.fn()}))
vi.mock('../../src/lib/ai/client',async importOriginal=>({...await importOriginal<typeof import('../../src/lib/ai/client')>(),chat:transport.chat}))
const SOURCE='<p>Rain covered the square. The bell rang behind Mira. She kept walking.</p>'
const SELECTED='The bell rang behind Mira.'
const OUTPUT='Behind Mira, the old bronze bell rang again.'
const EXPECTED=SOURCE.replace(SELECTED,OUTPUT)
const config:AIConfig={provider:'custom',baseUrl:'http://127.0.0.1:33333/v1',apiKey:'',model:'synthetic-only',temperature:0.7,maxTokens:0}
let host:HTMLDivElement,root:Root
async function fixture(){
 const made=await seedCurrentWorkspace('I18N_TOOLBAR_WORK'),{projectId,worldId,workId}=made.scope,now=Date.now()
 const worldGroupId=await db.worldGroups.add({projectId,worldId,name:'AUTHOR_WORLD',description:'',type:'primary',order:0,createdAt:now,updatedAt:now}) as number
 const outlineNodeId=await db.outlineNodes.add({projectId,workId,worldGroupId,parentId:null,type:'chapter',title:'AUTHOR_CHAPTER',summary:'',order:0,createdAt:now,updatedAt:now}) as number
 const chapterId=await db.chapters.add({projectId,outlineNodeId,title:'AUTHOR_CHAPTER',content:SOURCE,wordCount:13,status:'draft',order:0,notes:'',createdAt:now,updatedAt:now}) as number
 await finalizeCurrentFixtureV1(projectId)
 return {scope:made.scope,projectId,chapterId,worldGroupId,aiConfig:config,
  getSelectionSnapshot:()=>({from:26,to:51,text:SELECTED,sourceHtml:SOURCE}),getSelectionRect:()=>new DOMRect(1,2,100,30),getCurrentHtml:()=>SOURCE,
  previewRangeReplacement:(_from:number,_to:number,text:string)=>SOURCE.replace(SELECTED,text),persistBeforeGenerate:vi.fn(async()=>({html:SOURCE})),onContentAdopted:vi.fn()}
}
const mount=(element:ReactElement)=>act(async()=>root.render(element))
const button=(text:string)=>{const element=[...host.querySelectorAll('button')].find(node=>node.textContent?.trim()===text);expect(element,text).toBeTruthy();return element!}
const flush=async()=>act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))})
const waitForButton=async(text:string)=>vi.waitFor(async()=>{await flush();expect([...host.querySelectorAll('button')].some(node=>node.textContent?.trim()===text),host.textContent??'').toBe(true)})
const visibleText=()=>{const clone=host.cloneNode(true) as HTMLElement;clone.querySelectorAll('[data-i18n-original-diagnostic],[data-i18n-original-text]').forEach(node=>node.remove());return clone.textContent+[...clone.querySelectorAll('[title],[aria-label],[placeholder]')].flatMap(node=>['title','aria-label','placeholder'].map(name=>node.getAttribute(name)??'')).join(' ')}
beforeEach(async()=>{
 vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubGlobal('fetch',vi.fn(()=>{throw new Error('NO_EXTERNAL_CALLS')}));vi.stubEnv('DEV',true)
 window.history.replaceState(null,'','/?i18nPreview=1');setLang('zh-CN');await db.delete();await db.open()
 const templates=SYSTEM_PROMPT_SEEDS.filter(seed=>['chapter.polish','chapter.expand','chapter.condense','chapter.rewrite','chapter.check'].includes(seed.moduleKey)).map((seed,index)=>({...structuredClone(seed),id:index+1,createdAt:1,updatedAt:1}))
 await db.promptTemplates.bulkAdd(templates);usePromptStore.setState({templates,loaded:true,initializationIssue:null});transport.chat.mockReset();transport.chat.mockResolvedValue(OUTPUT)
 host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();expect(fetch).not.toHaveBeenCalled();db.close();setLang('zh-CN');window.history.replaceState(null,'','/');vi.unstubAllGlobals();vi.unstubAllEnvs();vi.restoreAllMocks()})

it.each(SUPPORTED_LOCALES)('retains %s at the click across save/model waits, translates current controls and adopts exactly once',async locale=>{
 await changeLanguage(locale);const props=await fixture();let save!:()=>void,finish!:()=>void
 const saveGate=new Promise<void>(resolve=>{save=resolve}),modelGate=new Promise<void>(resolve=>{finish=resolve})
 props.persistBeforeGenerate.mockImplementation(async()=>{await saveGate;return {html:SOURCE}})
 transport.chat.mockImplementation(async(messages:{content:string}[])=>{const text=messages.map(row=>row.content).join('\n');expect(text).toContain(SELECTED);expect(text).not.toContain('Rain covered');if(locale!=='zh-CN')expect(text).not.toMatch(/\p{Script=Han}/u);await modelGate;return OUTPUT})
 await mount(<FloatingToolbar {...props}/>);await waitForButton(translate(locale,'selectionEdit.actions.rewrite'))
 if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
 await act(async()=>button(translate(locale,'selectionEdit.actions.rewrite')).click())
 const other:LangCode=locale==='fr'?'es':'fr'
 await act(async()=>{await changeLanguage(other)})
 expect(host.textContent).toContain(translateSelectionEdit(other,'recordingRun'));expect(transport.chat).not.toHaveBeenCalled()
 await act(async()=>{save();await Promise.resolve()});await vi.waitFor(async()=>{await flush();expect(transport.chat).toHaveBeenCalledOnce()})
 await act(async()=>{await changeLanguage('de');finish();await Promise.resolve()})
 await waitForButton(translateSelectionEdit('de','confirmReplace'))
 expect(host.querySelector('[data-i18n-original-text="selection-candidate"]')?.textContent).toBe(OUTPUT)
 const pending=await readPendingSelectionEditCandidateV1(props);expect(pending?.candidate.promptLocale).toBe(locale)
 await act(async()=>button(translateSelectionEdit('de','confirmReplace')).click())
 await vi.waitFor(async()=>{await flush();expect(props.onContentAdopted).toHaveBeenCalledOnce()})
 expect(props.onContentAdopted.mock.calls[0][0]).toBe(EXPECTED);expect((await db.chapters.get(props.chapterId))!.content).toBe(EXPECTED);expect(transport.chat).toHaveBeenCalledOnce()
})

it('keeps a known save failure visible across selection-listener reattachment and all display changes, without fabricated diagnostics',async()=>{
 const props=await fixture();props.persistBeforeGenerate.mockResolvedValue(null as never)
 await mount(<FloatingToolbar {...props}/>);await waitForButton(translate('zh-CN','selectionEdit.actions.polish'))
 await act(async()=>button(translate('zh-CN','selectionEdit.actions.polish')).click())
 await vi.waitFor(async()=>{await flush();expect(host.textContent).toContain(translateSelectionEdit('zh-CN','saveFailed'))})
 for(const locale of SUPPORTED_LOCALES){await act(async()=>{await changeLanguage(locale)});await flush();expect(host.textContent).toContain(translateSelectionEdit(locale,'saveFailed'));expect(host.querySelector('pre')).toBeNull();if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)}
 expect(transport.chat).not.toHaveBeenCalled();expect(await db.agentRuns.count()).toBe(0)
})

it('attributes an exact native diagnostic to a collapsed leaf while translating the surrounding failure',async()=>{
 const props=await fixture(),source='NATIVE_SAVE_FAILED 原始证据';props.persistBeforeGenerate.mockRejectedValue(new Error(source))
 await mount(<FloatingToolbar {...props}/>);await waitForButton(translate('zh-CN','selectionEdit.actions.polish'))
 await act(async()=>button(translate('zh-CN','selectionEdit.actions.polish')).click())
 await vi.waitFor(async()=>{await flush();expect(host.querySelector('pre')?.textContent).toBe(source)})
 await act(async()=>{await changeLanguage('es')});expect(host.textContent).toContain(translateSelectionEdit('es','operationFailed'))
 const diagnostic=host.querySelector('pre[data-i18n-original-diagnostic="selection-edit"]')!;expect(diagnostic.textContent).toBe(source);expect(diagnostic.closest('details')!.open).toBe(false);expect(visibleText()).not.toMatch(/\p{Script=Han}/u)
 expect(transport.chat).not.toHaveBeenCalled()
})

it('restores an unknown model outcome in the selected display language and only abandons it on an explicit click',async()=>{
 await changeLanguage('en');const props=await fixture();const run=vi.fn(async()=>{throw new Error('MODEL_OUTCOME_UNKNOWN')})
 await expect(generateSelectionEditCandidateV1({...props,action:'rewrite',selection:props.getSelectionSnapshot(),previewReplacement:({outputText})=>SOURCE.replace(SELECTED,outputText),runAI:run})).rejects.toThrow('MODEL_OUTCOME_UNKNOWN')
 await mount(<FloatingToolbar {...props}/>);await waitForButton(translateSelectionEdit('en','abandonUnknown'))
 const original=(await db.agentRuns.toArray())[0];expect(original.status).toBe('paused')
 for(const locale of SUPPORTED_LOCALES){await act(async()=>{await changeLanguage(locale)});expect(host.textContent).toContain(translateSelectionEdit(locale,'unknownOutcome'));expect(host.querySelector('pre')).toBeNull()}
 expect((await db.agentRuns.get(original.id!))?.status).toBe('paused');expect(run).toHaveBeenCalledOnce();expect(transport.chat).not.toHaveBeenCalled()
 await act(async()=>button(translateSelectionEdit('es','abandonUnknown')).click());await vi.waitFor(async()=>{await flush();expect((await db.agentRuns.get(original.id!))?.status).toBe('cancelled')})
 expect((await db.chapters.get(props.chapterId))?.content).toBe(SOURCE);expect(run).toHaveBeenCalledOnce()
})

it('makes restoration failures visible, blocks new model actions and retries only the status read',async()=>{
 await changeLanguage('fr');const props=await fixture(),read=vi.spyOn(db.agentRuns,'where').mockImplementationOnce(()=>{throw new Error('NATIVE_HISTORY_READ 原文')})
 await mount(<FloatingToolbar {...props}/>);await waitForButton(translate('fr','common.retry'))
 expect(host.textContent).toContain(translateSelectionEdit('fr','recoveryReadFailed'));expect(host.querySelector('pre')?.textContent).toBe('NATIVE_HISTORY_READ 原文')
 expect([...host.querySelectorAll('button')].some(node=>node.textContent===translate('fr','selectionEdit.actions.rewrite'))).toBe(false)
 read.mockRestore();await act(async()=>button(translate('fr','common.retry')).click());await waitForButton(translate('fr','selectionEdit.actions.rewrite'))
 expect(transport.chat).not.toHaveBeenCalled();expect(await db.agentRuns.count()).toBe(0)
})

it('refuses a changed selection source before dispatch and translates the refusal without retrying',async()=>{
 await changeLanguage('en')
 const props=await fixture()
 props.persistBeforeGenerate.mockResolvedValue({html:SOURCE.replace(SELECTED,'Changed text')})
 await mount(<FloatingToolbar {...props}/>)
 await waitForButton(translate('en','selectionEdit.actions.rewrite'))
 await act(async()=>button(translate('en','selectionEdit.actions.rewrite')).click())
 await vi.waitFor(async()=>{await flush();expect(host.textContent).toContain(translateSelectionEdit('en','sourceStale'))})
 await act(async()=>{await changeLanguage('fr')})
 expect(host.textContent).toContain(translateSelectionEdit('fr','sourceStale'))
 expect(host.querySelector('pre')).toBeNull()
 expect(props.persistBeforeGenerate).toHaveBeenCalledOnce()
 expect(transport.chat).not.toHaveBeenCalled()
 expect(await db.agentRuns.count()).toBe(0)
})

it('does not dispatch a late saved selection after its owner changes',async()=>{
 await changeLanguage('en');const first=await fixture(),second=await fixture();let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve})
 first.persistBeforeGenerate.mockImplementation(async()=>{await gate;return {html:SOURCE}})
 await mount(<FloatingToolbar {...first}/>);await waitForButton(translate('en','selectionEdit.actions.rewrite'));await act(async()=>button(translate('en','selectionEdit.actions.rewrite')).click())
 await mount(<FloatingToolbar {...second}/>);await waitForButton(translate('en','selectionEdit.actions.rewrite'));await act(async()=>{release();await Promise.resolve()});await flush()
 expect(transport.chat).not.toHaveBeenCalled();expect(first.onContentAdopted).not.toHaveBeenCalled();expect(second.onContentAdopted).not.toHaveBeenCalled();expect(await db.agentRuns.count()).toBe(0)
})

it('finishes an already authorized adoption for its original owner without refreshing a different editor',async()=>{
 await changeLanguage('en');const first=await fixture(),second=await fixture()
 await mount(<FloatingToolbar {...first}/>);await waitForButton(translate('en','selectionEdit.actions.rewrite'))
 await act(async()=>button(translate('en','selectionEdit.actions.rewrite')).click());await waitForButton(translateSelectionEdit('en','confirmReplace'))
 const original=selectionRuntime.adoptSelectionEditCandidateV1;let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve})
 const adoption=vi.spyOn(selectionRuntime,'adoptSelectionEditCandidateV1').mockImplementation(async input=>{await gate;return original(input)})
 await act(async()=>button(translateSelectionEdit('en','confirmReplace')).click());await vi.waitFor(()=>expect(adoption).toHaveBeenCalledOnce())
 await mount(<FloatingToolbar {...second}/>);await waitForButton(translate('en','selectionEdit.actions.rewrite'));await act(async()=>{release();await Promise.resolve()})
 await vi.waitFor(async()=>{await flush();expect((await db.chapters.get(first.chapterId))?.content).toBe(EXPECTED)})
 expect((await db.chapters.get(second.chapterId))?.content).toBe(SOURCE);expect(first.onContentAdopted).not.toHaveBeenCalled();expect(second.onContentAdopted).not.toHaveBeenCalled();expect(transport.chat).toHaveBeenCalledOnce()
 expect(host.textContent).toContain(translate('en','selectionEdit.actions.rewrite'))
})

it('retains the exact original report leaf while translating its status and explicit close action',async()=>{
 const props=await fixture(),report='作者原始报告，待本人审阅。'
 await generateSelectionEditCandidateV1({...props,action:'check',selection:props.getSelectionSnapshot(),runAI:async()=>report})
 await mount(<FloatingToolbar {...props}/>);await waitForButton(translateSelectionEdit('zh-CN','close'))
 const leaf=host.querySelector('[data-i18n-original-text="selection-candidate"]')!
 for(const locale of SUPPORTED_LOCALES){await act(async()=>{await changeLanguage(locale)});expect(host.contains(leaf)).toBe(true);expect(leaf.textContent).toBe(report);expect(host.textContent).toContain(translateSelectionEdit(locale,'readOnlyReport'));if(locale!=='zh-CN')expect(visibleText()).not.toMatch(/\p{Script=Han}/u)}
 await act(async()=>button(translateSelectionEdit('es','close')).click());await vi.waitFor(async()=>{await flush();expect(host.textContent).not.toContain(report)})
 expect((await db.chapters.get(props.chapterId))?.content).toBe(SOURCE);expect(props.onContentAdopted).not.toHaveBeenCalled();expect(transport.chat).not.toHaveBeenCalled()
})

it.each(SUPPORTED_LOCALES)('uses independent %s display recovery for a missing failure resource and still fails strict development checks',locale=>{
 const original=SELECTION_EDIT_CATALOGS[locale].saveFailed
 try{SELECTION_EDIT_CATALOGS[locale].saveFailed='';vi.stubEnv('DEV',false);expect(displaySelectionEditFailure(locale,new SelectionEditError('saveFailed'))).toBe(emergency[locale].unavailable);vi.stubEnv('DEV',true);expect(()=>displaySelectionEditFailure(locale,new SelectionEditError('saveFailed'))).toThrow(MessageContractError)}finally{SELECTION_EDIT_CATALOGS[locale].saveFailed=original}
})

it('retranslates an already-retained typed failure without depending on the failure-time language',async()=>{
 await mount(<SelectionEditFailure cause={new SelectionEditError('sourceStale')}/>);
 for(const locale of SUPPORTED_LOCALES){await act(async()=>{await changeLanguage(locale)});expect(host.textContent).toBe(translateSelectionEdit(locale,'sourceStale'));expect(host.querySelector('pre')).toBeNull()}
})

async function withAndroidReview(run: () => Promise<void>) {
  // jsdom does not implement the browser's native dialog top layer.
  const proto = HTMLDialogElement.prototype
  const modal = Object.getOwnPropertyDescriptor(proto, 'showModal')
  const close = Object.getOwnPropertyDescriptor(proto, 'close')
  Object.defineProperties(proto, {
    showModal: { configurable: true, value(this: HTMLDialogElement) { this.open = true } },
    close: { configurable: true, value(this: HTMLDialogElement) { this.open = false } },
  })
  try { await run() } finally {
    await mount(<></>)
    if (modal) Object.defineProperty(proto, 'showModal', modal)
    else Reflect.deleteProperty(proto, 'showModal')
    if (close) Object.defineProperty(proto, 'close', close)
    else Reflect.deleteProperty(proto, 'close')
  }
}

it('Android Back leaves an empty selection unchanged and sends no model request', () => withAndroidReview(async () => {
  const props = await fixture()
  const onClose = vi.fn()
  await mount(<FloatingToolbar {...props} request={{ chapterId: props.chapterId, action: 'polish',
    snapshot: null, instruction: '', markdown: true }} onCloseRequest={onClose} />)
  expect(host.querySelector('dialog[open] [role="alert"]')).toBeTruthy()
  expect(button(translate('zh-CN', 'selectionEdit.actions.polish')).disabled).toBe(true)
  const back = new Event('storyforge-novel-back', { cancelable: true })
  await act(async () => { window.dispatchEvent(back) })
  expect(back.defaultPrevented).toBe(true)
  expect(onClose).toHaveBeenCalledOnce()
  expect(transport.chat).not.toHaveBeenCalled()
  expect((await db.chapters.get(props.chapterId))!.content).toBe(SOURCE)
}))

it('Android previews a frozen paragraph and instruction before sending and applies only the confirmed range', () => withAndroidReview(async () => {
  const props = await fixture()
  const onClose = vi.fn()
  const instruction = 'Preserve the station name.'
  const action = translate('zh-CN', 'selectionEdit.actions.expand')
  const request = { chapterId: props.chapterId, action: 'expand' as const, snapshot: props.getSelectionSnapshot(), instruction, markdown: false }
  await mount(<FloatingToolbar {...props} request={request} onCloseRequest={onClose} />)
  await vi.waitFor(async () => { await flush(); expect(button(action).disabled).toBe(false) })
  expect(host.querySelector('dialog[open] p')?.textContent).toBe(SELECTED)
  expect(host.querySelector('blockquote')?.textContent).toBe(instruction)
  expect(transport.chat).not.toHaveBeenCalled()
  await act(async () => { button(action).click() })
  await mount(<FloatingToolbar {...props} onCloseRequest={onClose} />)
  const accept = translateSelectionEdit('zh-CN', 'confirmReplace')
  await waitForButton(accept)
  expect((await readPendingSelectionEditCandidateV1(props))?.candidate.instruction).toBe(instruction)
  expect((await db.chapters.get(props.chapterId))!.content).toBe(SOURCE)
  await act(async () => { button(accept).click() })
  await vi.waitFor(async () => { await flush(); expect(props.onContentAdopted).toHaveBeenCalledOnce() })
  expect((await db.chapters.get(props.chapterId))!.content).toBe(EXPECTED)
  expect(transport.chat).toHaveBeenCalledOnce()
}))
