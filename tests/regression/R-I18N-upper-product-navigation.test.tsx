import {act} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter,Route,Routes,useLocation} from 'react-router'
import {afterAll,afterEach,beforeAll,beforeEach,expect,it,vi} from 'vitest'
import {productProductionText} from '../../src/i18n/product-production'
import {changeLanguage} from '../../src/i18n'
import {db} from '../../src/lib/db/schema'
import {getUpperProductNavigation} from '../../src/i18n/upper-product-navigation'
import {getModuleContentTypeDefinition} from '../../src/i18n/module-content-type'
import {AVG_PAGES,AVG_PRIMARY_NAV} from '../../src/components/avg/navigation'
import {TTRPG_PAGES,TTRPG_PRIMARY} from '../../src/components/ttrpg/author-navigation'
import {TOWN_PAGES,TOWN_PRIMARY} from '../../src/components/ai-town/author-navigation'
import {MODULE_CONTENT_TYPE_DEFINITIONS,type ModuleContentType} from '../../src/components/layout/sidebar-tree'
import ContentTypeBadge from '../../src/components/layout/ContentTypeBadge'
import AvgPage from '../../src/pages/AvgPage'
import TtrpgPage from '../../src/pages/TtrpgPage'
import AiTownPage from '../../src/pages/AiTownPage'
import {DialogProvider} from '../../src/components/shared/Dialog'
import {ToastProvider} from '../../src/components/shared/Toast'

vi.mock('../../src/hooks/useAutoBackup',()=>({useAutoBackup:()=>undefined}))
vi.mock('../../src/hooks/useGistAutoBackup',()=>({useGistAutoBackup:()=>undefined}))
vi.mock('../../src/components/examples/ExampleLibrary',()=>({default:()=>null}))
vi.mock('../../src/components/community/CommunityPrototypeGallery',()=>({default:()=>null}))
vi.mock('../../src/pages/TtrpgCommunityPage',()=>({default:()=>null}))
const oldUrl=location.href,oldAct=Reflect.get(globalThis,'IS_REACT_ACT_ENVIRONMENT')
let host:HTMLDivElement,root:ReturnType<typeof createRoot>
beforeAll(()=>{Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',true);history.replaceState(null,'','/');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))})
beforeEach(async()=>{await db.delete();await db.open();await changeLanguage('en');host=document.createElement('div');document.body.append(host);root=createRoot(host)})
afterEach(async()=>{await act(async()=>root.unmount());host.remove();await changeLanguage('zh-CN');db.close()})
afterAll(()=>{expect(fetch).not.toHaveBeenCalled();vi.unstubAllGlobals();history.replaceState(null,'',oldUrl);if(oldAct===undefined)Reflect.deleteProperty(globalThis,'IS_REACT_ACT_ENVIRONMENT');else Reflect.set(globalThis,'IS_REACT_ACT_ENVIRONMENT',oldAct)})
const snapshot=()=>Promise.all(db.tables.map(async table=>[table.name,await table.toArray()]))
async function settle(check:()=>void){const deadline=performance.now()+3000;let failure:unknown;do{await act(async()=>{await new Promise(resolve=>setTimeout(resolve,10))});try{check();return}catch(cause){failure=cause}}while(performance.now()<deadline);throw failure}
function Probe(){const value=useLocation();return <output data-testid="route">{value.pathname}</output>}

it('retains all original Chinese navigation captions, canonical phase identities, primary targets and badge definitions',async()=>{
  await changeLanguage('zh-CN')
  for(const [product,pages,primary] of [['avg',AVG_PAGES,AVG_PRIMARY_NAV],['ttrpg',TTRPG_PAGES,TTRPG_PRIMARY],['ai-town',TOWN_PAGES,TOWN_PRIMARY]] as const){
    const original=JSON.stringify({pages,primary}),display=getUpperProductNavigation(product)
    expect(pages.map(([id])=>display.pageLabel(id))).toEqual(pages.map(p=>p[1]))
    expect(display.primary).toEqual(primary)
    expect(JSON.stringify({pages,primary})).toBe(original)
  }
  for(const type of Object.keys(MODULE_CONTENT_TYPE_DEFINITIONS) as ModuleContentType[])expect(getModuleContentTypeDefinition(type)).toEqual(MODULE_CONTENT_TYPE_DEFINITIONS[type])
})

it('localizes blank town controls, leaving the typed name and cleared home field unchanged', async () => {
  const before = await snapshot()
  await act(async () => root.render(<MemoryRouter initialEntries={['/town/vision']}>
    <DialogProvider><ToastProvider><Routes><Route path="/town/:pageId" element={<AiTownPage />} /></Routes></ToastProvider></DialogProvider>
  </MemoryRouter>))
  await settle(() => expect(host.querySelector('.town-name-field textarea')).not.toBeNull())
  const [name, home] = host.querySelectorAll<HTMLTextAreaElement>('.town-settings textarea')
  for (const locale of ['en', 'fr', 'de', 'it', 'es', 'zh-CN'] as const) {
    if (locale !== 'en') await act(async () => { await changeLanguage(locale) })
    expect(name.value).toBe(productProductionText(locale, 'direction45'))
    expect(home.value).toBe(productProductionText(locale, 'direction46'))
  }
  const input = (field: HTMLTextAreaElement, value: string) => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  }
  await act(async () => input(name, 'Auteur 原文 {p0}'))
  await act(async () => { await changeLanguage('fr') })
  expect(name.value).toBe('Auteur 原文 {p0}')
  expect(home.value).toBe(productProductionText('fr', 'direction46'))
  await act(async () => input(home, ''))
  await act(async () => { await changeLanguage('en') })
  expect(home.value).toBe('')
  expect(name.value).toBe('Auteur 原文 {p0}')
  expect(await snapshot()).toEqual(before)
}, 15000)

it.each([
  {name:'avg',base:'avg',Page:AvgPage,child:'routes',childIndex:1},
  {name:'ttrpg',base:'ttrpg',Page:TtrpgPage,child:'rules',childIndex:2},
  {name:'ai-town',base:'town',Page:AiTownPage,child:'residents',childIndex:1},
])('$name renders native navigation and keeps real query state, DOM and destinations across display-language changes',async({base,Page,child,childIndex})=>{
  const before=await snapshot()
  await act(async()=>root.render(<MemoryRouter initialEntries={[`/${base}/library`]}><DialogProvider><ToastProvider><Probe/><Routes><Route path={`/${base}/:pageId`} element={<Page/>}/></Routes></ToastProvider></DialogProvider></MemoryRouter>))
  await settle(()=>expect(host.querySelector('.lf-content input')).not.toBeNull())
  const input=host.querySelector<HTMLInputElement>('.lf-content input')!,primary=[...host.querySelectorAll<HTMLButtonElement>('.lf-sidebar nav button')]
  expect(input).not.toBeNull();expect(primary[2].textContent).toBe('Workbench')
  await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(input,'作者 {query}');input.dispatchEvent(new Event('input',{bubbles:true}))})
  await act(async()=>{await changeLanguage('de')})
  expect(host.querySelector('.lf-content input')).toBe(input);expect(input.value).toBe('作者 {query}')
  expect([...host.querySelectorAll('.lf-sidebar nav button')]).toEqual(primary)
  expect(host.querySelector('.lf-sidebar nav')?.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>{await changeLanguage('en');primary[2].click()})
  await settle(()=>expect(host.querySelector('[data-testid="route"]')?.textContent).toBe(`/${base}/vision`))
  expect(host.querySelector('.lf-heading h2')?.textContent).not.toMatch(/\p{Script=Han}/u)
  const groups=[...host.querySelectorAll('.avg-content-sidebar section')],children=[...host.querySelectorAll<HTMLButtonElement>('.avg-content-sidebar nav button')]
  expect(groups.length).toBeGreaterThan(0);expect(children[childIndex]).toBeDefined()
  expect(host.querySelector('.avg-content-sidebar nav')?.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>children[childIndex].click())
  await settle(()=>expect(host.querySelector('[data-testid="route"]')?.textContent).toBe(`/${base}/${child}`))
  await act(async()=>{await changeLanguage('de')})
  expect([...host.querySelectorAll('.avg-content-sidebar section')]).toEqual(groups)
  expect([...host.querySelectorAll('.avg-content-sidebar nav button')]).toEqual(children)
  expect(host.querySelector('.avg-content-sidebar nav')?.textContent).not.toMatch(/\p{Script=Han}/u)
  expect(host.querySelector('.lf-heading h2')?.textContent).not.toMatch(/\p{Script=Han}/u)
  await act(async()=>primary[0].click())
  await settle(()=>expect(host.querySelector<HTMLInputElement>('.lf-content input')?.value).toBe('作者 {query}'))
  expect(await snapshot()).toEqual(before)
})

it('updates all full and compact content badges and tooltips without changing type identities or replacing their DOM',async()=>{
  const types=Object.keys(MODULE_CONTENT_TYPE_DEFINITIONS) as ModuleContentType[]
  await act(async()=>root.render(<>{types.map(type=><div key={type}><ContentTypeBadge contentType={type} showDescription/><ContentTypeBadge contentType={type} compact/></div>)}</>))
  const badges=[...host.querySelectorAll<HTMLElement>('[data-content-type]')],english=badges.map(n=>n.title)
  expect(badges).toHaveLength(12);expect(badges.map(n=>n.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(english.every(t=>t.includes(': '))).toBe(true)
  await act(async()=>{await changeLanguage('de')})
  expect([...host.querySelectorAll('[data-content-type]')]).toEqual(badges)
  expect(badges.map(n=>n.title)).not.toEqual(english)
  expect(badges.map(n=>n.title+n.textContent).join('')).not.toMatch(/\p{Script=Han}/u)
  expect(badges.map(n=>n.dataset.contentType)).toEqual(types.flatMap(type=>[type,type]))
  expect(badges.filter(n=>n.getAttribute('aria-hidden')==='true')).toHaveLength(6)
})
