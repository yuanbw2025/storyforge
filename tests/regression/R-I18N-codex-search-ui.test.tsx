import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CodexCategory, CodexEntry } from '../../src/lib/types/codex'
import { BUILTIN_CATEGORIES } from '../../src/lib/types/codex'
import type { WorkspaceScope } from '../../src/lib/types'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { codexUiTranslator } from '../../src/i18n/codex-ui'
import CodexSearchBar from '../../src/components/codex/CodexSearchBar'

const shared=vi.hoisted(()=>({
  data:{categories:[] as CodexCategory[],entries:[] as CodexEntry[],loadedScope:{projectId:1,worldId:1,workId:1}},
  flush:vi.fn<()=>Promise<void>>(async()=>undefined),
}))
vi.mock('../../src/stores/codex',()=>({useCodexStore:()=>shared.data}))
vi.mock('../../src/lib/authoring/pending-edit-coordinator',()=>({flushPendingEditsV1:shared.flush}))
const reactActGlobal: typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?:boolean }=globalThis
reactActGlobal.IS_REACT_ACT_ENVIRONMENT=true
let host:HTMLDivElement,root:ReturnType<typeof createRoot>
const scope:WorkspaceScope={projectId:1,worldId:1,workId:1}
beforeEach(()=>{
  vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');shared.flush.mockReset().mockResolvedValue(undefined)
  const seed=BUILTIN_CATEGORIES.find(seed=>seed.builtInKey==='originPower')!
  shared.data.categories=[{id:5,projectId:1,domain:seed.domain,parentId:null,name:seed.name,icon:seed.icon,builtInKey:seed.builtInKey,fieldSchema:JSON.stringify(seed.fields),order:0,createdAt:1,updatedAt:1}]
  shared.data.entries=[{id:7,projectId:1,categoryId:5,name:'Tidegate',summary:'Northern harbor',description:'Author content',fields:'{}',origin:'manual',sourceEvidenceQuotes:'[]',sourceContentHash:'',producerRunId:null,producerCandidateHash:null,order:0,worldGroupId:null,createdAt:1,updatedAt:1},
    {id:8,projectId:1,categoryId:5,name:'Tidegate other world',summary:'Other world',description:'Other world',fields:'{}',origin:'manual',sourceEvidenceQuotes:'[]',sourceContentHash:'',producerRunId:null,producerCandidateHash:null,order:0,worldGroupId:99,createdAt:1,updatedAt:1}]
  shared.data.loadedScope={...scope};host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await act(async()=>setLang('zh-CN'));window.history.replaceState(null,'','/');vi.unstubAllEnvs();vi.unstubAllGlobals()})
async function query(input:HTMLInputElement,value:string){
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,value);input.dispatchEvent(new Event('input',{bubbles:true}))})
}
function native(code:typeof SUPPORTED_LOCALES[number]){
  if(code==='zh-CN')return
  const copy=host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node=>node.remove())
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for(const node of host.querySelectorAll('[aria-label],[placeholder],[title]'))for(const attr of ['aria-label','placeholder','title'])expect(node.getAttribute(attr)??'').not.toMatch(/\p{Script=Han}/u)
}
it.each(SUPPORTED_LOCALES)('%s uses native search labels and built-in badges without changing query, author records or world scope',async locale=>{
  const fetchGuard=vi.fn(()=>{throw Error('NO_NETWORK_IN_CODEX_SEARCH_UI')});vi.stubGlobal('fetch',fetchGuard)
  await changeLanguage(locale)
  const jump=vi.fn(),render=()=>root.render(<CodexSearchBar categoryKeys={['originPower']} scope={scope} worldGroupId={null} onJump={jump}/>)
  await act(async()=>render())
  const input=host.querySelector<HTMLInputElement>('input')!
  await query(input,'Tide');input.focus();input.setSelectionRange(0,2)
  const saved=JSON.stringify(shared.data)
  expect(host.textContent).toContain('Tidegate')
  expect(host.textContent).not.toContain('other world')
  expect(host.textContent).toContain(codexUiTranslator(locale)('category_originPower'))
  native(locale)
  const next=locale==='fr'?'de':'fr'
  await act(async()=>{await changeLanguage(next)})
  expect(host.querySelector('input')).toBe(input);expect(document.activeElement).toBe(input)
  expect(input.value).toBe('Tide');expect([input.selectionStart,input.selectionEnd]).toEqual([0,2])
  expect(host.textContent).toContain(codexUiTranslator(next)('category_originPower'));native(next)
  shared.flush.mockRejectedValueOnce(Error('后端原始诊断'))
  const result=Array.from(host.querySelectorAll('button')).find(button=>button.textContent?.includes('Tidegate'))!
  await act(async()=>result.click())
  expect(jump).not.toHaveBeenCalled();expect(input.value).toBe('Tide')
  expect(host.textContent).toContain(codexUiTranslator(next)('searchJumpFailed'))
  expect(host.querySelector('details')!.open).toBe(false)
  expect(host.querySelector('[data-i18n-original-diagnostic]')?.textContent).toContain('后端原始诊断')
  native(next)
  expect(JSON.stringify(shared.data)).toBe(saved)
  await act(async()=>result.click())
  expect(shared.flush).toHaveBeenCalledTimes(2);expect(jump).toHaveBeenCalledWith('originPower');expect(input.value).toBe('')
  expect(fetchGuard).not.toHaveBeenCalled()
  await query(input,'Tide')
  await act(async()=>root.render(<CodexSearchBar categoryKeys={['originPower']} scope={{projectId:1,worldId:2,workId:9}} worldGroupId={null}/>))
  expect(host.textContent).not.toContain('Tidegate')
  expect(host.textContent).toContain(codexUiTranslator(next)('searchEmpty'))
})
