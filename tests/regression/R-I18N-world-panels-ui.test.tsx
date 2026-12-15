import { act, createElement, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Project, Worldview } from '../../src/lib/types'
import type { MasterCopilotController } from '../../src/components/agent/useMasterCopilot'
import { changeLanguage, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { worldFieldUiTranslator } from '../../src/i18n/world-field-ui'
import { worldOriginPanelFields, worldNaturalPanelFields, worldHumanityPanelFields } from '../../src/i18n/world-panel-presentation'
import { WorldSettingsLayoutProvider } from '../../src/components/longform/WorldSettingsLayout'
import WorldviewOriginPanel from '../../src/components/worldview/WorldviewOriginPanel'
import WorldviewNaturalPanel from '../../src/components/worldview/WorldviewNaturalPanel'
import WorldviewHumanityPanel from '../../src/components/worldview/WorldviewHumanityPanel'

// Actual parent panels, sidebar, search, inline editor, mode/length controls and
// owner/read fences. Codex bodies and specialist power production remain pending
// their own full i18n closure; these empty boundaries make no claim about them.
const shared=vi.hoisted(()=>({
  world:{worldview:null as Worldview|null,loadedScope:{projectId:1,worldId:11,workId:12},activeWorldGroupId:null,
    loading:false,loadError:null,localSaveWitnesses:{},loadAll:vi.fn(async()=>undefined),
    saveWorldview:vi.fn<(...args:unknown[])=>Promise<void>>(async()=>undefined)},
  codex:{categories:[],entries:[],loadedScope:{projectId:1,worldId:11,workId:12}},
  copilot:{} as MasterCopilotController,
}))
vi.mock('../../src/stores/worldview',()=>({useWorldviewStore:()=>shared.world}))
vi.mock('../../src/stores/world-group',()=>({useWorldGroupStore:<T,>(selector:(state:{activeGroupId:null})=>T)=>selector({activeGroupId:null})}))
vi.mock('../../src/stores/codex',()=>({useCodexStore:()=>shared.codex}))
vi.mock('../../src/components/agent/useMasterCopilot',()=>({useMasterCopilot:()=>shared.copilot}))
vi.mock('../../src/components/codex/CodexPanel',()=>({default:()=>null}))
vi.mock('../../src/components/worldview/PowerSystemDetails',()=>({default:()=>null}))
vi.mock('../../src/components/worldview/CultivationSystemsPanel',()=>({default:()=>null}))
vi.mock('../../src/components/worldview/PowerAuthoringControls',()=>({PowerAuthoringWorkspaceV1:({children}:{children:ReactNode})=>children}))
vi.mock('../../src/components/shared/PromptRunPanel',()=>({default:()=>null}))
vi.mock('../../src/components/agent/HarnessEvidencePanel',()=>({default:()=>null}))
vi.mock('../../src/components/agent/CopilotGenerationStatus',()=>({default:()=>null}))
const reactActGlobal:typeof globalThis&{IS_REACT_ACT_ENVIRONMENT?:boolean}=globalThis;reactActGlobal.IS_REACT_ACT_ENVIRONMENT=true
const project={id:1,workspaceUid:'WS-00000000-0000-4000-8000-000000000001',workspacePurpose:'independent-work',activeWorldId:11,activeWorkId:12,enableMultiWorld:false,createdAt:1,updatedAt:1} as Project
let host:HTMLDivElement,root:ReturnType<typeof createRoot>
beforeEach(()=>{
  vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1')
  shared.world.worldview={id:4,projectId:1,worldGroupId:null,worldOrigin:'',powerHierarchy:'',divineDesign:{hasDivinity:true,divineRank:'',divineNames:'',divineRules:''},
    worldStructure:'',worldDimensions:'',continentLayout:'',regionDimensions:'',mountainsRivers:'',climateByRegion:'',
    naturalResourceOverview:'',naturalResources:{rareCreatures:'',herbs:'',minerals:'',others:''},races:'',factionLayout:'',politicsOverview:'',economyOverview:'',cultureOverview:'',internalConflicts:'',itemDesign:'',createdAt:1,updatedAt:1}
  shared.world.saveWorldview.mockReset().mockResolvedValue(undefined);shared.world.loadAll.mockClear()
  shared.copilot={pendingCandidates:[],loading:false,busy:false,error:null,activeTaskLengthPlan:null,activeLengthProgress:null,
    readVisibleCandidateDraft:()=>undefined,submitTargetedRequest:vi.fn(async()=>undefined),stop:vi.fn()} as unknown as MasterCopilotController
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await act(async()=>setLang('zh-CN'));window.history.replaceState(null,'','/');vi.unstubAllEnvs();vi.unstubAllGlobals()})
function native(locale:typeof SUPPORTED_LOCALES[number],originalDraft:string){
  if(locale==='zh-CN')return
  const copy=host.cloneNode(true) as HTMLElement
  copy.querySelectorAll('[data-i18n-original-diagnostic]').forEach(node=>node.remove())
  copy.querySelectorAll('textarea').forEach(node=>{if(node.value===originalDraft)node.textContent=''})
  expect(copy.textContent).not.toMatch(/\p{Script=Han}/u)
  for(const node of host.querySelectorAll('[aria-label],[placeholder],[title]'))for(const attr of ['aria-label','placeholder','title'])expect(node.getAttribute(attr)??'').not.toMatch(/\p{Script=Han}/u)
}
const cases=SUPPORTED_LOCALES.flatMap(locale=>(['origin','natural','humanity'] as const).flatMap(panel=>[false,true].map(compact=>({locale,panel,compact}))))
it.each(cases)('$locale $panel compact=$compact preserves actual editor composition, scope and draft through a language switch',async({locale,panel,compact})=>{
  const fetchGuard=vi.fn(()=>{throw Error('NO_NETWORK_IN_WORLD_PANEL_UI')});vi.stubGlobal('fetch',fetchGuard)
  await changeLanguage(locale)
  const Component={origin:WorldviewOriginPanel,natural:WorldviewNaturalPanel,humanity:WorldviewHumanityPanel}[panel]
  await act(async()=>{
    const node=createElement(Component,{project})
    root.render(compact?<WorldSettingsLayoutProvider value={{tools:null}}>{node}</WorldSettingsLayoutProvider>:node)
  })
  const before=JSON.stringify(shared.world.worldview),draft='作者尚未提交的编辑'
  native(locale,draft)
  const description=panel==='origin'?worldOriginPanelFields(locale)[0].desc:panel==='natural'?worldNaturalPanelFields(locale)[0].desc:worldHumanityPanelFields(locale)[0].description
  const read=Array.from(host.querySelectorAll<HTMLDivElement>('div.cursor-text')).find(node=>node.textContent===description)!
  expect(read).toBeDefined();await act(async()=>read.click())
  const editor=Array.from(host.querySelectorAll<HTMLTextAreaElement>('textarea')).find(node=>node.placeholder===description)!
  expect(editor).toBeDefined()
  await act(async()=>{
    editor.dispatchEvent(new CompositionEvent('compositionstart',{bubbles:true,data:'作者'}))
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(editor,draft)
    editor.dispatchEvent(new Event('input',{bubbles:true}))
  })
  editor.focus();editor.setSelectionRange(1,5)
  const next=locale==='fr'?'de':'fr'
  await act(async()=>{await changeLanguage(next)})
  expect(Array.from(host.querySelectorAll('textarea'))).toContain(editor)
  expect(editor.value).toBe(draft);expect(document.activeElement).toBe(editor);expect([editor.selectionStart,editor.selectionEnd]).toEqual([1,5])
  expect(shared.world.saveWorldview).not.toHaveBeenCalled();expect(shared.copilot.submitTargetedRequest).not.toHaveBeenCalled()
  expect(JSON.stringify(shared.world.worldview)).toBe(before)
  native(next,draft)
  await act(async()=>{editor.dispatchEvent(new CompositionEvent('compositionend',{bubbles:true,data:draft}));editor.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true}))})
  expect(shared.world.saveWorldview).not.toHaveBeenCalled()
  if(panel==='origin'){
    const tab=Array.from(host.querySelectorAll('button')).find(button=>button.getAttribute('aria-label')===worldOriginPanelFields(next)[2].label)!
    await act(async()=>tab.click())
    shared.world.saveWorldview.mockRejectedValueOnce(Error('原始保存错误'))
    const toggle=Array.from(host.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')).find(input=>input.parentElement?.textContent?.includes(worldFieldUiTranslator(next)('divinityToggle')))!
    await act(async()=>toggle.click())
    expect(shared.world.saveWorldview).toHaveBeenCalledOnce()
    expect(shared.world.saveWorldview).toHaveBeenLastCalledWith({projectId:1,worldGroupId:null,divineDesign:{hasDivinity:false}},{projectId:1,worldId:11,workId:12})
    expect(host.textContent).toContain(worldFieldUiTranslator(next)('divinitySaveFailed'))
    const last=next==='fr'?'de':'fr'
    await act(async()=>{await changeLanguage(last)})
    expect(shared.world.saveWorldview).toHaveBeenCalledOnce();expect(toggle.checked).toBe(false)
    expect(host.textContent).toContain(worldFieldUiTranslator(last)('divinitySaveFailed'))
    native(last,draft)
    const retry=Array.from(host.querySelectorAll('button')).find(button=>button.textContent===worldFieldUiTranslator(last)('retrySave'))!
    await act(async()=>retry.click())
    expect(shared.world.saveWorldview).toHaveBeenCalledTimes(2)
  }
  expect(fetchGuard).not.toHaveBeenCalled()
})
