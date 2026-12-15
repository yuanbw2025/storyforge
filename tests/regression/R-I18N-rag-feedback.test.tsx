// Load the same skill registry as the app before importing the partially mocked retrieval graph.
import '../../src/lib/agent/skill-registry'
import { getProjectCopy } from '../../src/i18n/project-copy-browser'
import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest'
import {changeLanguage} from '../../src/i18n'
import {prepareCanonContextLocale,canonContextTranslator} from '../../src/i18n/canon-context'
import {nodeContextTranslatorV1} from '../../src/i18n/node-context-source'
import type {LangCode} from '../../src/i18n/catalog'
import RagEntrySelector from '../../src/components/retrieval/RagEntrySelector'
import NarrativeAnnotationPanel from '../../src/components/facts/NarrativeAnnotationPanel'
import gold from '../fixtures/i18n/story-arc-legacy-v1.json'
import {db} from '../../src/lib/db/schema'
import {resolveWorkspaceScope,WorkspaceOwnershipError} from '../../src/lib/workspace/ownership'
import {ToastProvider} from '../../src/components/shared/Toast'
import {DialogProvider} from '../../src/components/shared/Dialog'
import RagLibraryPanel from '../../src/components/retrieval/RagLibraryPanel'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import type {RagLibraryEntry} from '../../src/lib/types'

const {library,recent,policy,rebuildChunks,rebuildSummaries,clear}=vi.hoisted(()=>({library:vi.fn(),recent:vi.fn(),policy:vi.fn(),rebuildChunks:vi.fn(),rebuildSummaries:vi.fn(),clear:vi.fn()}))
vi.mock('../../src/lib/retrieval/rag-library',async original=>({...await original<typeof import('../../src/lib/retrieval/rag-library')>(),buildRagLibrary:library,readRecentRagRecalls:recent,updateRagDocumentPolicy:policy}))
vi.mock('../../src/lib/retrieval/retrieval',async original=>({...await original<typeof import('../../src/lib/retrieval/retrieval')>(),rebuildProjectRetrievalChunks:rebuildChunks,rebuildProjectNarrativeSummaries:rebuildSummaries,clearProjectRetrievalCache:clear}))
const oldUrl=location.href,priorAct=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
let host:HTMLDivElement,root:ReturnType<typeof createRoot>
beforeAll(()=>{Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true);history.replaceState(null,'','/');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))})
beforeEach(async()=>{
  await db.delete();await db.open();await changeLanguage('en')
  for(const mock of [library,recent,policy,rebuildChunks,rebuildSummaries,clear])mock.mockReset()
  recent.mockResolvedValue([]);rebuildChunks.mockResolvedValue({chunks:12});rebuildSummaries.mockResolvedValue({chapterNodes:1,volumeNodes:2,bookNodes:3})
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await changeLanguage('zh-CN');db.close()})
afterAll(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();history.replaceState(null,'',oldUrl);if(priorAct===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT');else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',priorAct)})
const snapshot=()=>Promise.all(db.tables.map(async table=>[table.name,await table.toArray()]))
const toasts=()=>[...host.querySelectorAll<HTMLElement>('.pointer-events-auto span')]
const lastToast=()=>{const list=toasts();return list[list.length-1]}

const settleLibrary=()=>act(async()=>{await Promise.all(library.mock.results.map(result=>result.value))})
const nativeEntry=async(entry:RagLibraryEntry,locale:LangCode):Promise<RagLibraryEntry>=>{
  if(locale==='zh-CN')return entry
  await prepareCanonContextLocale(locale);const t=canonContextTranslator(locale)
  const sourceLabel=t('table_characters'),fieldLabel=t('field_characters_background')
  return {...entry,presentation:{locale,sourceLabel,title:entry.title,fieldLabel,label:`${sourceLabel} / ${entry.title} · ${fieldLabel}`,content:entry.content,contentHash:'mock-only'}}
}

it('keeps real rebuild feedback, direct failures and nested failures native without changing data or authored query',async()=>{
  const owned=await seedCurrentWorkspace('Author workspace'),entry:RagLibraryEntry={
    key:'character.1.background',documentId:'character.1',tableName:'characters',recordId:1,sourceKey:'characters',sourceLabel:'Characters',
    title:'Title / 作者 e\u0301 {keep}',fieldKey:'background',fieldLabel:'Background',content:'Original author / 原稿',updatedAt:1,
    tokenEstimate:42,documentEnabled:true,documentWeight:1,documentTokenCap:1000,enabled:true,weight:1,tokenCap:500,priority:'normal',chunkCount:3,vectorState:'none',
  }
  library.mockImplementation(async({locale}:{locale:LangCode})=>[await nativeEntry(entry,locale)]);const original=JSON.stringify(entry),before=await snapshot()
  await act(async()=>root.render(<ToastProvider><DialogProvider><RagLibraryPanel project={owned.project}/></DialogProvider></ToastProvider>))
  await settleLibrary()
  const query=host.querySelector<HTMLInputElement>('input[type="text"],input:not([type])')!
  const statCards=[...host.querySelectorAll('section.grid > div')]
  expect(statCards).toHaveLength(4);expect(statCards.map(n=>n.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(query,'作者');query.dispatchEvent(new Event('input',{bubbles:true}))})
  const rebuild=host.querySelector<HTMLButtonElement>('header button')!
  await act(async()=>rebuild.click())
  const success=lastToast()!,english=success.textContent
  expect(success.textContent).toContain('12');expect(success.textContent).toContain('6');expect(success.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{await changeLanguage('de')})
  await settleLibrary()
  expect(success.isConnected).toBe(true);expect(success.textContent).not.toBe(english)
  expect([...host.querySelectorAll('section.grid > div')]).toEqual(statCards)
  expect(statCards.map(n=>n.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(query.value).toBe('作者');expect(host.querySelector('input:not([type])')).toBe(query)
  let failure:unknown;try{await resolveWorkspaceScope(999999)}catch(cause){failure=cause}
  expect(failure).toBeInstanceOf(WorkspaceOwnershipError)
  const known=failure as WorkspaceOwnershipError,diagnostic=known.message
  policy.mockRejectedValueOnce(known)
  await act(async()=>host.querySelector<HTMLInputElement>('input[type="checkbox"]')!.click())
  expect(policy).toHaveBeenCalledExactlyOnceWith({projectId:owned.project.id!,tableName:'characters',recordId:1,patch:{enabled:false}})
  expect(lastToast()?.textContent).toBe(known.formatNative('de'))
  rebuildChunks.mockRejectedValueOnce(known)
  await act(async()=>rebuild.click())
  const nested=lastToast()!
  expect(nested.textContent).toContain(known.formatNative('de'));expect(nested.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{await changeLanguage('en')})
  await settleLibrary()
  expect(nested.textContent).toContain(known.formatNative('en'));expect(known.message).toBe(diagnostic)
  expect(library.mock.calls.map(([input])=>input.locale)).toEqual(['en','en','de','en']);expect(rebuildChunks).toHaveBeenCalledTimes(2);expect(rebuildSummaries).toHaveBeenCalledOnce();expect(clear).not.toHaveBeenCalled()
  expect(JSON.stringify(entry)).toBe(original);expect(await snapshot()).toEqual(before)
})

it('uses actual verified Canon presentation in the library and selector while raw fields, queries and selected keys stay unchanged',async()=>{
  for(const [name,rows] of Object.entries(gold.tables))if(rows.length)await db.table(name).bulkPut(structuredClone(rows))
  const author='作者正文 {value} 😀'
  await db.chapters.update(1,{content:author})
  const actual=await vi.importActual<typeof import('../../src/lib/retrieval/rag-library')>('../../src/lib/retrieval/rag-library')
  const readings:Array<{locale:LangCode;raw:RagLibraryEntry[];original:string}>=[]
  library.mockImplementation(async(input:Parameters<typeof actual.buildRagLibrary>[0])=>{
    const raw=await actual.buildRagLibrary(input);readings.push({locale:input.locale!,raw,original:JSON.stringify(raw)});return raw
  })
  const project=await db.projects.get(gold.scope.projectId);expect(project).toBeDefined()
  const onChange=vi.fn(),selectedKeys:string[]=[],before=await snapshot()
  await act(async()=>root.render(<ToastProvider><DialogProvider><RagLibraryPanel project={project!}/><RagEntrySelector projectId={project!.id!} worldGroupId={null} selectedKeys={selectedKeys} onChange={onChange}/></DialogProvider></ToastProvider>))
  await settleLibrary()
  const inputs=[...host.querySelectorAll<HTMLInputElement>('input:not([type])')]
  expect(inputs).toHaveLength(2)
  await act(async()=>{for(const input of inputs){Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'作者');input.dispatchEvent(new Event('input',{bubbles:true}))}})
  const english=readings.find(r=>r.locale==='en')!,chapter=english.raw.find(e=>e.tableName==='chapters'&&e.fieldKey==='content')!
  expect(chapter.presentation?.content).toContain(author);expect(chapter.presentation?.sourceLabel).toBe(canonContextTranslator('en')('table_chapters'))
  expect(chapter.sourceLabel).toBe('章节');expect(chapter.content).toContain(author)
  expect(host.querySelector('pre')?.textContent).toContain(author)
  const chooser=host.querySelector(':scope > section')!.querySelector('details button') as HTMLButtonElement
  expect(chooser).not.toBeNull();await act(async()=>chooser.click());expect(onChange).toHaveBeenCalledExactlyOnceWith([chapter.key])
  expect(selectedKeys).toEqual([])
  await act(async()=>{await changeLanguage('de')})
  await settleLibrary()
  const german=readings.find(r=>r.locale==='de')!.raw.find(e=>e.key===chapter.key)!
  expect(german.presentation?.sourceLabel).not.toBe(chapter.presentation?.sourceLabel)
  expect(host.querySelector('summary')?.textContent).toContain(german.presentation!.sourceLabel)
  expect(host.querySelector('pre')?.textContent).toContain(author)
  const selector=host.querySelector(':scope > section')!
  expect(selector.querySelector('details button')?.textContent).toContain(german.presentation!.fieldLabel)
  expect([...host.querySelectorAll('input:not([type])')]).toEqual(inputs);expect(inputs.map(i=>i.value)).toEqual(['作者','作者'])
  await act(async()=>{await changeLanguage('zh-CN')});await settleLibrary()
  expect(host.querySelector(':scope > section details button')?.textContent).toContain('正文')
  expect(host.querySelector('pre')?.textContent).toContain(author)
  expect([...host.querySelectorAll('input:not([type])')]).toEqual(inputs)
  expect(library.mock.calls.map(([input])=>input.locale)).toEqual(['en','en','de','de','zh-CN','zh-CN'])
  for(const read of readings)expect(JSON.stringify(read.raw)).toBe(read.original)
  expect(await snapshot()).toEqual(before);expect(policy).not.toHaveBeenCalled();expect(rebuildChunks).not.toHaveBeenCalled();expect(clear).not.toHaveBeenCalled()
})

it('ignores a late old-language read and reports mismatched native presentation without falling back to Chinese',async()=>{
  const owned=await seedCurrentWorkspace('Author workspace'),entry:RagLibraryEntry={
    key:'character.1.background',documentId:'character.1',tableName:'characters',recordId:1,sourceKey:'characters',sourceLabel:'角色',title:'作者',fieldKey:'background',fieldLabel:'背景',content:'作者原文',updatedAt:1,
    tokenEstimate:42,documentEnabled:true,documentWeight:1,documentTokenCap:1000,enabled:true,weight:1,tokenCap:500,priority:'normal',chunkCount:0,vectorState:'none',
  }
  const en=await nativeEntry(entry,'en'),de=await nativeEntry(entry,'de');let finishEnglish!:(value:RagLibraryEntry[])=>void
  library.mockImplementation(({locale}:{locale:LangCode})=>locale==='en'?new Promise<RagLibraryEntry[]>(resolve=>{finishEnglish=resolve}):Promise.resolve([locale==='de'?de:en]))
  const before=await snapshot(),onChange=vi.fn()
  await act(async()=>root.render(<RagEntrySelector projectId={owned.project.id!} worldGroupId={null} selectedKeys={[entry.key]} onChange={onChange}/>))
  const input=host.querySelector<HTMLInputElement>('input:not([type])')!
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'作者');input.dispatchEvent(new Event('input',{bubbles:true}));await changeLanguage('de')})
  expect(host.querySelector('summary')?.textContent).toContain(de.presentation!.sourceLabel)
  await act(async()=>finishEnglish([en]))
  expect(host.querySelector('summary')?.textContent).toContain(de.presentation!.sourceLabel)
  expect(host.querySelector('details button')?.textContent).toContain(de.presentation!.fieldLabel)
  await act(async()=>{await changeLanguage('fr')})
  expect(host.querySelector('details')).toBeNull();expect(host.textContent).toContain(nodeContextTranslatorV1('fr')('errorPresentation'))
  expect(host.querySelector('input')).toBe(input);expect(input.value).toBe('作者');expect(onChange).not.toHaveBeenCalled();expect(await snapshot()).toEqual(before)
})

it('switches annotation source and field captions without reloading Canon, resetting the author instruction or changing selections',async()=>{
  for(const [name,rows] of Object.entries(gold.tables))if(rows.length)await db.table(name).bulkPut(structuredClone(rows))
  const actual=await vi.importActual<typeof import('../../src/lib/retrieval/rag-library')>('../../src/lib/retrieval/rag-library')
  library.mockImplementation(actual.buildRagLibrary)
  const project=await db.projects.get(gold.scope.projectId),before=await snapshot(),onBack=vi.fn()
  await act(async()=>root.render(<NarrativeAnnotationPanel project={project!} onBack={onBack}/>))
  await act(async()=>{await vi.waitFor(()=>expect(library).toHaveBeenCalledOnce());await Promise.all(library.mock.results.map(result=>result.value))})
  const choice=host.querySelector<HTMLSelectElement>('select')!,option=[...choice.options].find(o=>o.value.startsWith('chapters:'))!
  expect(option).toBeDefined();expect(option.textContent).toContain(canonContextTranslator('en')('table_chapters'))
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype,'value')!.set!.call(choice,option.value);choice.dispatchEvent(new Event('change',{bubbles:true}))})
  const instruction=host.querySelector<HTMLTextAreaElement>('textarea')!,original='Author instruction / 作者 {keep} 😀'
  for (const locale of ['fr', 'de', 'it', 'es', 'zh-CN', 'en'] as const) {
    await act(async () => { await changeLanguage(locale) })
    expect(instruction.value).toBe(getProjectCopy(locale).text('/source_ac67a6513a442c3b1864a0d8'))
    expect(host.querySelector('textarea')).toBe(instruction)
  }
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(instruction,original);instruction.dispatchEvent(new Event('input',{bubbles:true}))})
  const selected=[...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map(i=>i.checked),span=[...host.querySelectorAll('fieldset label span')].find(n=>n.textContent?.includes(canonContextTranslator('en')('field_chapters_content')))!
  expect(span).toBeDefined()
  await act(async()=>{await changeLanguage('de')})
  expect(option.textContent).toContain(canonContextTranslator('de')('table_chapters'))
  expect(span.textContent).toContain(canonContextTranslator('de')('field_chapters_content'))
  expect(choice.value).toBe(option.value);expect([...host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')].map(i=>i.checked)).toEqual(selected)
  expect(host.querySelector('textarea')).toBe(instruction);expect(instruction.value).toBe(original)
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(instruction, '')
    instruction.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await act(async () => { await changeLanguage('es') })
  expect(instruction.value).toBe('')
  expect(library).toHaveBeenCalledOnce();expect(await snapshot()).toEqual(before);expect(onBack).not.toHaveBeenCalled()
})
