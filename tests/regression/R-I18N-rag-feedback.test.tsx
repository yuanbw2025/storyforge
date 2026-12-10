import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest'
import {changeLanguage} from '../../src/i18n'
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
beforeAll(()=>{Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true);history.replaceState(null,'','/?i18nPreview=1');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))})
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

it('keeps real rebuild feedback, direct failures and nested failures native without changing data or authored query',async()=>{
  const owned=await seedCurrentWorkspace('Author workspace'),entry:RagLibraryEntry={
    key:'character.1.background',documentId:'character.1',tableName:'characters',recordId:1,sourceKey:'characters',sourceLabel:'Characters',
    title:'Title / 作者 e\u0301 {keep}',fieldKey:'background',fieldLabel:'Background',content:'Original author / 原稿',updatedAt:1,
    tokenEstimate:42,documentEnabled:true,documentWeight:1,documentTokenCap:1000,enabled:true,weight:1,tokenCap:500,priority:'normal',chunkCount:3,vectorState:'none',
  }
  library.mockResolvedValue([entry]);const original=JSON.stringify(entry),before=await snapshot()
  await act(async()=>root.render(<ToastProvider><DialogProvider><RagLibraryPanel project={owned.project}/></DialogProvider></ToastProvider>))
  const query=host.querySelector<HTMLInputElement>('input[type="text"],input:not([type])')!
  const statCards=[...host.querySelectorAll('section.grid > div')]
  expect(statCards).toHaveLength(4);expect(statCards.map(n=>n.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(query,'作者');query.dispatchEvent(new Event('input',{bubbles:true}))})
  const rebuild=host.querySelector<HTMLButtonElement>('header button')!
  await act(async()=>rebuild.click())
  const success=lastToast()!,english=success.textContent
  expect(success.textContent).toContain('12');expect(success.textContent).toContain('6');expect(success.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{await changeLanguage('de')})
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
  expect(nested.textContent).toContain(known.formatNative('en'));expect(known.message).toBe(diagnostic)
  expect(library).toHaveBeenCalledTimes(2);expect(rebuildChunks).toHaveBeenCalledTimes(2);expect(rebuildSummaries).toHaveBeenCalledOnce();expect(clear).not.toHaveBeenCalled()
  expect(JSON.stringify(entry)).toBe(original);expect(await snapshot()).toEqual(before)
})
