import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router'
import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest'
import {changeLanguage} from '../../src/i18n'
import {authorSaveOriginalDiagnostic} from '../../src/i18n/author-save'
import {contextPreviewOriginalDiagnostic} from '../../src/i18n/context-preview'
import {productProductionOriginalDiagnostic} from '../../src/i18n/product-production'
import DataManagementPanel from '../../src/components/data/DataManagementPanel'
import {DialogProvider} from '../../src/components/shared/Dialog'
import {ToastProvider} from '../../src/components/shared/Toast'
import {db} from '../../src/lib/db/schema'
import {useBackupStore} from '../../src/stores/backup'
import {resolveWorkspaceScope,WorkspaceOwnershipError} from '../../src/lib/workspace/ownership'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import type {Project,Snapshot} from '../../src/lib/types'

const {exportJSON,downloadJSON}=vi.hoisted(()=>({exportJSON:vi.fn(),downloadJSON:vi.fn()}))
vi.mock('../../src/lib/export/json-export',async original=>({...await original<typeof import('../../src/lib/export/json-export')>(),exportProjectJSON:exportJSON,downloadJSON}))
const oldUrl=location.href,priorActEnvironment=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
let host:HTMLDivElement,root:ReturnType<typeof createRoot>,backup:ReturnType<typeof useBackupStore.getState>
beforeAll(()=>{
  Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true);history.replaceState(null,'','/?i18nPreview=1')
  vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))
})
beforeEach(async()=>{
  await db.delete();await db.open();await changeLanguage('en');backup=useBackupStore.getState()
  exportJSON.mockReset();downloadJSON.mockReset()
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{
  await act(async()=>root.unmount());host.remove();useBackupStore.setState(backup)
  await changeLanguage('zh-CN');db.close();vi.restoreAllMocks()
})
afterAll(()=>{
  expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();history.replaceState(null,'',oldUrl)
  if(priorActEnvironment===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT')
  else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',priorActEnvironment)
})
async function mount(project:Project){await act(async()=>root.render(<MemoryRouter><ToastProvider><DialogProvider>
  <DataManagementPanel project={project} onImported={vi.fn()}/>
</DialogProvider></ToastProvider></MemoryRouter>))}
const snapshot=()=>Promise.all(db.tables.map(async table=>[table.name,await table.toArray()]))
const button=(text:RegExp)=>[...host.querySelectorAll<HTMLButtonElement>('button')].find(b=>text.test(b.textContent??''))!

it('localizes real export failure feedback after switching and preserves unknown author diagnostics and data',async()=>{
  const owned=await seedCurrentWorkspace('Author / 作者 {p0}'),before=await snapshot()
  let failure:unknown;try{await resolveWorkspaceScope(999999)}catch(cause){failure=cause}
  expect(failure).toBeInstanceOf(WorkspaceOwnershipError)
  const known=failure as WorkspaceOwnershipError,original=known.message
  expect(Object.keys(known).sort()).toEqual(['code','name'])
  expect(known.diagnostic).toBe(original)
  expect(authorSaveOriginalDiagnostic(known)).toBe(original)
  expect(contextPreviewOriginalDiagnostic(known)).toBe(original)
  expect(productProductionOriginalDiagnostic(known,'en')).toBe(original)
  expect(await resolveWorkspaceScope(owned.project.id!)).toEqual(owned.scope)
  exportJSON.mockRejectedValueOnce(known)
  await mount(owned.project)
  const action=button(/export JSON/i);expect(action).toBeTruthy()
  await act(async()=>action.click())
  let message=[...host.querySelectorAll('span')].find(s=>s.textContent?.includes(known.formatNative('en')))!
  expect(message).toBeTruthy();expect(message.textContent).not.toMatch(/\p{Script=Han}/u)
  const english=message.textContent
  await act(async()=>{await changeLanguage('de')})
  expect(message.isConnected).toBe(true);expect(message.textContent).not.toBe(english)
  expect(message.textContent).toContain(known.formatNative('de'));expect(known.message).toBe(original)
  const author='Unknown / 作者原文 e\u0301 {p0}'
  let reads=0
  const authoredFailure=new Error(author)
  Object.defineProperty(authoredFailure,'message',{get(){reads++;return author}})
  exportJSON.mockRejectedValueOnce(authoredFailure)
  await act(async()=>action.click())
  message=[...host.querySelectorAll('span')].find(s=>s.textContent?.includes(author))!
  expect(message.textContent).toContain(author)
  expect(reads).toBe(1)
  await act(async()=>{await changeLanguage('en')})
  expect(message.textContent).toContain(author);expect(reads).toBe(1)
  expect(exportJSON).toHaveBeenCalledTimes(2);expect(downloadJSON).not.toHaveBeenCalled()
  expect(await snapshot()).toEqual(before)
})

it('switches open restore questions and creation toasts while keeping names, typed input and cancellation unchanged',async()=>{
  const owned=await seedCurrentWorkspace('Original workspace'),label='Snapshot / 作者 e\u0301 {p0}'
  const saved:Snapshot={id:73,projectId:owned.project.id!,label,type:'manual',data:'{"author":"原稿"}',size:21,createdAt:1}
  const load=vi.fn(async()=>{}),create=vi.fn(async()=>74),restore=vi.fn(async()=>999)
  useBackupStore.setState({snapshots:[saved],snapshotsOwner:{projectId:owned.project.id!,workspaceUid:owned.project.workspaceUid},loading:false,
    loadSnapshots:load,createSnapshot:create,restoreSnapshot:restore})
  const before=await snapshot(),original=JSON.stringify(saved)
  await mount(owned.project)
  await act(async()=>button(/version history/i).click())
  expect(load).toHaveBeenCalledOnce()
  const restoreButton=host.querySelector<HTMLButtonElement>('button[title*="Restore"]')!
  expect(restoreButton).toBeTruthy();await act(async()=>restoreButton.click())
  const dialog=host.querySelector<HTMLElement>('[role="dialog"]')!,title=dialog.querySelector('h2')!
  expect(title.textContent).toContain(label);const english=dialog.textContent
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('[role="dialog"]')).toBe(dialog);expect(dialog.textContent).not.toBe(english)
  expect(title.textContent).toContain(label)
  await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true})))
  expect(restore).not.toHaveBeenCalled();expect(host.querySelector('[role="dialog"]')).toBeNull()
  await act(async()=>{await changeLanguage('en')})
  await act(async()=>button(/^\+ New$/).click())
  const input=host.querySelector<HTMLInputElement>('input:not([type="file"])')!,authored='My snapshot / 我的原文 {keep}'
  expect(input).toBeTruthy()
  await act(async()=>{
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,authored)
    input.dispatchEvent(new Event('input',{bubbles:true}))
  })
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('input:not([type="file"])')).toBe(input);expect(input.value).toBe(authored)
  const submit=input.parentElement!.querySelector<HTMLButtonElement>('button')!
  expect(submit.textContent?.trim()).toBe('Erstellen')
  await act(async()=>submit.click())
  expect(create).toHaveBeenCalledExactlyOnceWith(owned.project.id!,authored,'manual',owned.project.workspaceUid)
  const toast=host.querySelector<HTMLElement>('.pointer-events-auto span')!
  expect(toast).toBeTruthy();expect(toast.textContent).not.toMatch(/\p{Script=Han}/u);const german=toast.textContent
  await act(async()=>{await changeLanguage('en')})
  expect(toast.isConnected).toBe(true);expect(toast.textContent).not.toBe(german)
  expect(load).toHaveBeenCalledOnce();expect(JSON.stringify(saved)).toBe(original)
  expect(await snapshot()).toEqual(before)
})
