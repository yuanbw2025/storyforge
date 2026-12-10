import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router'
import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest'
import {changeLanguage} from '../../src/i18n'
import LongformLayout from '../../src/components/longform/LongformLayout'
import LongformBrowsePage from '../../src/components/longform/LongformBrowsePage'
import {getLongformNavigation} from '../../src/i18n/longform-navigation'
import {LONGFORM_SECTIONS,LONGFORM_STEPS,type LongformSection,type LongformMode} from '../../src/components/longform/navigation'
import type {SidebarModule} from '../../src/components/layout/sidebar-tree'

const originalUrl=location.href,priorActEnvironment=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
let host:HTMLDivElement,root:ReturnType<typeof createRoot>
beforeAll(()=>{
  Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true)
  history.replaceState(null,'','/?i18nPreview=1')
  vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))
})
beforeEach(async()=>{await changeLanguage('en');host=document.createElement('div');document.body.append(host);root=createRoot(host)})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await changeLanguage('zh-CN')})
afterAll(()=>{
  expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();history.replaceState(null,'',originalUrl)
  if(priorActEnvironment===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT')
  else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',priorActEnvironment)
})

it('switches actual longform navigation and empty-state text while retaining IDs, DOM and authored title',async()=>{
  const authored='Author / 作者 e\u0301 {p0}',onSection=vi.fn(),onModule=vi.fn(),onRequireWork=vi.fn()
  const canonical=JSON.stringify({sections:LONGFORM_SECTIONS,steps:LONGFORM_STEPS})
  await act(async()=>root.render(<MemoryRouter><LongformLayout title={authored} section="workbench" module="info"
    onSection={onSection} onModule={onModule} onHome={vi.fn()}>
    <LongformBrowsePage section="workbench" mode="steps" module="info" onModule={onModule} onRequireWork={onRequireWork}/>
  </LongformLayout></MemoryRouter>))
  expect(host.textContent!.replace(authored,'')).not.toMatch(/\p{Script=Han}/u)
  expect(host.textContent).toContain('Work overview')
  const step=host.querySelector<HTMLButtonElement>('.lf-steps button[aria-current="page"]')!
  const heading=step.textContent,author=host.querySelector<HTMLButtonElement>('.lf-current')!
  await act(async()=>step.click());expect(onModule).toHaveBeenLastCalledWith('info')
  await act(async()=>host.querySelector<HTMLButtonElement>('.lf-action-primary')!.click())
  expect(onRequireWork).toHaveBeenCalledOnce()
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.lf-steps button[aria-current="page"]')).toBe(step)
  expect(step.textContent).not.toBe(heading)
  expect(host.querySelector('.lf-current')).toBe(author);expect(author.textContent).toBe(authored)
  expect(author.title).toBe(authored)
  expect(host.textContent!.replace(authored,'')).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>step.click());expect(onModule).toHaveBeenLastCalledWith('info')
  expect(JSON.stringify({sections:LONGFORM_SECTIONS,steps:LONGFORM_STEPS})).toBe(canonical)
  expect(getLongformNavigation().steps.map(s=>s.modules.map(([id])=>id)))
    .toEqual(LONGFORM_STEPS.map(s=>s.modules.map(([id])=>id)))
  expect(onSection).not.toHaveBeenCalled()
})

it('renders all non-settings browse branches in English with the original tab callbacks',async()=>{
  const onModule=vi.fn(),onRequireWork=vi.fn()
  const states:Array<[LongformSection,LongformMode,SidebarModule]>=[
    ['workbench','steps','style-learning'],['workbench','nodes','info'],['workbench','agent','info'],
    ['versions','steps','version-history'],['versions','steps','export'],['derive','steps','info'],
    ['import','steps','import-doc'],['community','steps','info'],
  ]
  for(const [section,mode,module] of states){
    await act(async()=>root.render(<LongformBrowsePage {...{section,mode,module,onModule,onRequireWork}}/>))
    expect(host.textContent).not.toMatch(/\p{Script=Han}/u)
    expect(host.querySelector('h3')?.textContent?.trim()).toBeTruthy()
    if(module==='version-history'){
      const tabs=host.querySelectorAll<HTMLButtonElement>('.lf-subtabs button')
      await act(async()=>tabs[1].click());expect(onModule).toHaveBeenLastCalledWith('export')
    }
  }
  expect(onRequireWork).not.toHaveBeenCalled()
})
