import {act} from 'react'
import {createRoot, type Root} from 'react-dom/client'
import {BrowserRouter, MemoryRouter, Route, Routes} from 'react-router'
import {afterEach, beforeAll, beforeEach, expect, it, vi} from 'vitest'
import WorkshopPage from '../../src/pages/WorkshopPage'
import {DialogProvider} from '../../src/components/shared/Dialog'
import {changeLanguage, translate} from '../../src/i18n'
import {projectCopyTranslator} from '../../src/i18n/project-copy'
import {ProjectCopyError} from '../../src/i18n/project-copy-value'
import type {ExtensionPackage, ExtensionProfile} from '../../src/lib/extensions/types'

const fixture = vi.hoisted(() => ({packages: [] as ExtensionPackage[], profiles: [] as ExtensionProfile[], failure: null as unknown,
  confirmEnable: vi.fn(), uninstall: vi.fn(), upgrade: vi.fn(), load: vi.fn(), install: vi.fn()}))
vi.mock('../../src/lib/db/schema', () => ({db: {
  extensionPackages: {each: async (visit: (pkg: ExtensionPackage) => void) => fixture.packages.forEach(visit),
    get: async (id: number) => fixture.packages.find(pkg => pkg.id === id)},
  extensionProfiles: {toArray: async () => fixture.profiles},
  projects: {toArray: async () => [{id:7, activeWorkId:9, name:'Auteur / 作者'}]},
  works: {toArray: async () => [{id:9, projectId:7, code:'author-code', title:'Auteur / 作者'}]},
  worlds: {toArray: async () => []}, extensionRecords: {where: () => ({equals: () => ({toArray: async () => []})})},
}}))
vi.mock('dexie', () => ({liveQuery: (read: () => Promise<unknown>) => ({subscribe: (observer: {next:(value:unknown)=>void}) => {
  let active=true;void read().then(value => {if(active)observer.next(value)});return {unsubscribe: () => {active=false}}
}})}))
vi.mock('../../src/lib/extensions/catalog', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/extensions/catalog')>(),
  defaultCatalogUrl: () => 'https://catalog.example.test/local.json',
  readCatalog: vi.fn(async () => {if(fixture.failure)throw fixture.failure;return {format:1,name:'fixture',entries:[]}}), installFromCatalog: fixture.install}))
vi.mock('../../src/lib/extensions/store', async importOriginal => ({
  ...await importOriginal<typeof import('../../src/lib/extensions/store')>(),
  disablePackage:vi.fn(), enablePackage:fixture.confirmEnable,
  extensionScope:async () => ({projectId:7,workId:9,worldId:null,ownerKey:'work:author-code'}), installPackage:vi.fn(),
  uninstallPackage:fixture.uninstall, upgradePackage:fixture.upgrade}))
vi.mock('../../src/lib/extensions/runtime', () => ({safeStartup: () => false, setSafeStartup:vi.fn(), loadDefinition:fixture.load}))
vi.mock('../../src/components/extensions/ExtensionSurface', () => ({default: () => null}))
vi.mock('../../src/components/extensions/PluginRecovery', () => ({default: () => null}))
vi.mock('../../src/components/extensions/WorkshopHelp', () => ({default: () => null}))

let root:Root, host:HTMLDivElement
const text = (key:Parameters<ReturnType<typeof projectCopyTranslator>['text']>[0], locale:'en'|'de'='en') => projectCopyTranslator(locale).text(key)
const button = (label:string, container:ParentNode=host) => [...container.querySelectorAll('button')].find(value => value.textContent===label)!
const pkg:ExtensionPackage = {id:1,installedAt:1, pluginId:'author.plugin',version:'2.0.0',digest:'a'.repeat(64),bytes:new ArrayBuffer(0),
  manifest:{format:1,api:1,version:'2.0.0',license:'MIT',networkOrigins:[],views:[],schemas:{},provides:[],consumes:[],id:'author.plugin',name:'Auteur / 作者',author:'Écrivain / 作者',description:'Author description / 原文',
    kind:'feature',owner:'work',permissions:['data','network'],dependencies:{'required.plugin':'1.0.0'}}}
async function mount(path='/workshop/installed?project=7&owner=work') {
  host=document.createElement('div');document.body.append(host);root=createRoot(host)
  await act(async () => root.render(<MemoryRouter initialEntries={[path]}><DialogProvider><Routes><Route path="/workshop/:pageId" element={<WorkshopPage/>}/></Routes></DialogProvider></MemoryRouter>))
}
beforeAll(() => {window.history.replaceState(null,'','/?i18nPreview=1')})
beforeEach(async () => {
  vi.clearAllMocks();fixture.packages=[];fixture.profiles=[];fixture.failure=null
  localStorage.setItem('storyforge.plugins.preview','1')
  await act(async () => {await changeLanguage('en')})
})
afterEach(async () => {if(root)await act(async () => root.unmount());host?.remove();localStorage.removeItem('storyforge.plugins.preview')})

async function mountBrowserWorkshop(search: string) {
  window.history.replaceState(null, '', '/storyforge/workshop/discover?' + search)
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  await act(async () => root.render(
    <BrowserRouter basename="/storyforge/">
      <DialogProvider><Routes><Route path="/workshop/:pageId" element={<WorkshopPage />} /></Routes></DialogProvider>
    </BrowserRouter>,
  ))
  return host.querySelectorAll<HTMLSelectElement>('.sf-workshop-filters select')
}

function choose(select: HTMLSelectElement, value: string) {
  select.value = value
  expect(select.value).toBe(value)
  select.dispatchEvent(new Event('change', { bubbles: true }))
}

it('keeps Installed and the latest filters when selecting a workspace before navigation commits', async () => {
  const previous = location.href
  try {
    fixture.packages = [pkg]
    const [project, owner] = await mountBrowserWorkshop('owner=work&work=9&safe-plugins=1')
    await act(async () => {
      host.querySelector<HTMLAnchorElement>('a[href*="/workshop/installed"]')!.click()
      expect(location.pathname).toBe('/storyforge/workshop/installed')
      choose(project, '7')
      choose(owner, 'world')
    })
    expect(location.pathname).toBe('/storyforge/workshop/installed')
    expect(Object.fromEntries(new URLSearchParams(location.search))).toEqual({ project: '7', owner: 'world', 'safe-plugins': '1' })
    expect(host.querySelector('.sf-workshop-card h3')?.textContent).toBe(pkg.manifest.name)
    expect(fixture.confirmEnable).not.toHaveBeenCalled()
  } finally {
    window.history.replaceState(null, '', previous)
  }
})

it('does not reuse the previous workspace’s work selection or navigate back from another page', async () => {
  const previous = location.href
  try {
    const [project, owner, work] = await mountBrowserWorkshop('project=7&work=9&owner=work')
    await act(async () => {
      choose(project, '')
      choose(work, '9')
    })
    expect(new URLSearchParams(location.search).get('project')).toBe('')
    expect(new URLSearchParams(location.search).has('work')).toBe(false)
    await act(async () => {
      window.history.pushState(null, '', '/storyforge/')
      choose(owner, 'world')
    })
    expect(location.pathname + location.search).toBe('/storyforge/')
    expect(fixture.confirmEnable).not.toHaveBeenCalled()
  } finally {
    window.history.replaceState(null, '', previous)
  }
})

it('all six languages render native frame labels and an open example confirmation follows the current language', async () => {
  await mount('/workshop/discover?project=7')
  const keys=['/source_b6e77060db53ade40c9cd7eb','/source_750c181305e38329c039df95','/source_0842b2ea455a3816296f9138','/source_c28fc3f4689d2e6aa79c1ac4','/source_a8b6c39dcabfc14bb136596e','/source_aaba06f0e768b8825c110628','/source_07c972ea20cacc3dc879dd2b'] as const
  for(const locale of ['zh-CN','en','fr','de','it','es'] as const){
    await act(async () => {await changeLanguage(locale)})
    expect([...host.querySelectorAll('.lf-sidebar nav a')].map(link=>link.textContent)).toEqual(keys.map(key=>projectCopyTranslator(locale).text(key)))
    expect(host.querySelector('.lf-heading h2')?.textContent).toBe(projectCopyTranslator(locale).text(keys[3]))
  }
  await act(async () => {await changeLanguage('en');button(text('/source_233cb06d1951d9369cc825c4')).click()})
  expect(host.querySelector('[role=dialog] h2')?.textContent).toBe(text('/source_f4ad912889c8c70dfeab559a'))
  await act(async () => {await changeLanguage('de')})
  expect(host.querySelector('[role=dialog] h2')?.textContent).toBe(text('/source_f4ad912889c8c70dfeab559a','de'))
  await act(async () => button(translate('de','common.cancel'),host.querySelector('[role=dialog]')!).click())
  expect(host.querySelector('[role=dialog]')).toBeNull()
  expect(fixture.install).not.toHaveBeenCalled()
})

it('enable consent keeps author metadata and permission identities while switching pending text and feedback', async () => {
  fixture.packages=[pkg];await mount()
  await act(async () => button(text('/source_f4f0ead1116b5b6262acd344')).click())
  expect(fixture.confirmEnable).not.toHaveBeenCalled()
  const dialog=host.querySelector('[role=dialog]')!
  expect(dialog.textContent).toContain(pkg.manifest.name)
  expect(dialog.textContent).toContain('data, network')
  expect(dialog.textContent).toContain('required.plugin')
  await act(async () => {await changeLanguage('de')})
  expect(dialog.querySelector('h2')?.textContent).toContain(pkg.manifest.name)
  expect(button(text('/source_ae3e9f542587ce805ed4752f','de'),dialog)).toBeDefined()
  await act(async () => button(translate('de','common.cancel'),dialog).click())
  expect(fixture.confirmEnable).not.toHaveBeenCalled()
  await act(async () => {await changeLanguage('en')})
  await act(async () => button(text('/source_f4f0ead1116b5b6262acd344')).click())
  await act(async () => button(text('/source_ae3e9f542587ce805ed4752f'),host.querySelector('[role=dialog]')!).click())
  expect(fixture.confirmEnable).toHaveBeenCalledExactlyOnceWith(pkg,{projectId:7,workId:9,worldId:null,ownerKey:'work:author-code'})
  await act(async () => {await changeLanguage('de')})
  expect(host.querySelector('.sf-workshop-status')?.textContent).toBe(text('/source_6239c0ebe6abd743df2f161b','de'))
  expect(host.querySelector('.sf-workshop-card h3')?.textContent).toBe('Auteur / 作者')
})

it('upgrade and uninstall retain their original confirmation gates and original package identity', async () => {
  fixture.packages=[pkg];fixture.profiles=[{id:3,projectId:7,ownerKey:'work:author-code',pluginId:pkg.pluginId,digest:'old-version',enabled:false} as ExtensionProfile]
  await mount()
  await act(async () => button(text('/source_33e9bf070974bbc13806fa11')).click())
  expect(host.querySelector('[role=dialog] h2')?.textContent).toBe(projectCopyTranslator('en').text('/source_fcbd01d7b9e3f7f79b9aedf7',{p0:pkg.version}))
  await act(async () => button(translate('en','common.cancel'),host.querySelector('[role=dialog]')!).click())
  expect(fixture.load).not.toHaveBeenCalled();expect(fixture.upgrade).not.toHaveBeenCalled()
  await act(async () => button(text('/source_06bc14b60f3598a3fde83334')).click())
  expect(fixture.uninstall).not.toHaveBeenCalled()
  expect(host.querySelector('[role=dialog] h2')?.textContent).toBe(text('/source_f96d1300ac98570b36ac80e7'))
  await act(async () => button(text('/source_06bc14b60f3598a3fde83334'),host.querySelector('[role=dialog]')!).click())
  expect(fixture.uninstall).toHaveBeenCalledExactlyOnceWith(pkg)
  expect(host.querySelector('.sf-workshop-status')?.textContent).toBe(text('/source_8ab6ab928e9b41752143a6cd'))
})

it('catalog failure retains native outer and nested diagnostics without retrying or translating unknown author values', async () => {
  fixture.failure=new ProjectCopyError('/source_23b40618512ec1fff5ea8c21','目录地址需要 HTTPS')
  await mount('/workshop/discover')
  expect(host.querySelector('[role=alert]')?.textContent).toBe(projectCopyTranslator('en').text('/source_9608ff02d9a43cee3f831a74',{p0:'Error: '+text('/source_23b40618512ec1fff5ea8c21')}))
  await act(async () => {await changeLanguage('de')})
  expect(host.querySelector('[role=alert]')?.textContent).toBe(projectCopyTranslator('de').text('/source_9608ff02d9a43cee3f831a74',{p0:'Error: '+text('/source_23b40618512ec1fff5ea8c21','de')}))
  const {readCatalog}=await import('../../src/lib/extensions/catalog');expect(readCatalog).toHaveBeenCalledTimes(1)
  expect((fixture.failure as Error).message).toBe('目录地址需要 HTTPS')
})
