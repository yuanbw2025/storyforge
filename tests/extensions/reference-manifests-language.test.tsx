import fs from 'node:fs'
import path from 'node:path'
import JSZip from 'jszip'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {act, createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {changeLanguage, setLang} from '../../src/i18n'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../src/i18n/project-copy'
import {useProjectCopy} from '../../src/i18n/project-copy-react'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {localizeReferenceManifest, localizeReferenceCatalogEntry, referenceManifestName, localizeReferenceConnectorTitle} from '../../src/lib/extensions/reference-copy'
import {ProjectCopyFragment} from '../../src/i18n/project-copy-value'
import type {ExtensionManifest} from '../../src/lib/extensions/types'
import type {ExtensionCatalog} from '../../src/lib/extensions/catalog'
import manifestBindings from '../../src/i18n/reference-plugin-copy.json'
import PluginCandidateEditor from '../../src/components/extensions/PluginCandidateEditor'
import {db} from '../../src/lib/db/schema'
import {validateData} from '../../src/lib/extensions/schema'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import {installPackage, enablePackage, extensionScope, activePackages, putExtensionRecord} from '../../src/lib/extensions/store'
import {domainScope} from '../../src/lib/extensions/domain'
import {adoptExtensionCandidate, generateExtensionCandidate, readExtensionCandidate} from '../../src/lib/extensions/ai-run'

const read = (file: string) => fs.readFileSync(path.resolve(file))
const catalog = JSON.parse(read('public/workshop/catalog.json').toString()) as ExtensionCatalog
const locales = ['zh-CN','en','fr','de','it','es'] as const
const author = 'Auteur 原文 {keep} 😀'
beforeEach(async () => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true); vi.stubEnv('DEV',true)
  window.history.replaceState(null,'','/?i18nPreview=1')
  vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_NETWORK_OR_MODEL')}))
  await db.delete(); await db.open()
})
afterEach(() => {
  expect(fetch).not.toHaveBeenCalled(); setLang('zh-CN'); vi.unstubAllGlobals(); vi.unstubAllEnvs()
  window.history.replaceState(null,'','/'); db.close()
})

it('projects all exact reference manifests and catalog entries through six native resources while preserving machine fields and authored variants', async () => {
  const packages = await Promise.all(catalog.entries.map(async entry=>({entry,manifest:JSON.parse(await (await JSZip.loadAsync(read('public/workshop/'+entry.url))).file('manifest.json')!.async('string')) as ExtensionManifest})))
  expect(packages).toHaveLength(24)
  for (const locale of locales) {
    await prepareProjectCopyLocale(locale)
    const copy = projectCopyTranslator(locale)
    for (const {entry,manifest} of packages) {
      const before = JSON.stringify(manifest), native = localizeReferenceManifest(manifest,copy)
      const binding = manifestBindings.manifests.find(item=>item.manifestHash===messageCatalogSourceHash(manifest))!
      const stripped = structuredClone(native) as unknown as Record<string,unknown>
      for (const [pointer,key] of Object.entries({...binding.fields,...binding.defaults})) {
        const names = pointer.split('/').slice(1).map(s=>s.replace(/~1/g,'/').replace(/~0/g,'~'))
        let original = manifest as unknown as Record<string,unknown>, value = stripped
        for (const name of names.slice(0,-1)) {original=original[name] as Record<string,unknown>; value=value[name] as Record<string,unknown>}
        const last = names[names.length-1]
        expect(value[last]).toBe(copy.text(key as `/source_${string}`))
        value[last]=original[last]
      }
      for (const content of native.content ?? []) validateData(manifest.schemas[content.schemaId].schema,content.payload)
      expect(stripped).toEqual(manifest)
      expect(JSON.stringify(manifest)).toBe(before)
      if (locale==='zh-CN') expect(native).toEqual(manifest)
      else expect(native.name).not.toMatch(/\p{Script=Han}/u)
      const display = localizeReferenceCatalogEntry({...entry,url:new URL(entry.url,'https://local.example/workshop/').href},copy)
      expect(display.name).toBe(native.name); expect(display.description).toBe(native.description)
      expect({...display,name:entry.name,description:entry.description}).toEqual({...entry,url:display.url})
    }
  }
  const {entry,manifest} = packages.find(item=>item.manifest.id==='storyforge.idea-cards')!, copy = projectCopyTranslator('en')
  for (const edited of [{...manifest,name:author},{...manifest,permissions:[]},{...manifest,aiTasks:manifest.aiTasks!.map(task=>({...task,instruction:author}))}]) expect(localizeReferenceManifest(edited,copy)).toBe(edited)
  for (const edited of [{...entry,name:author},{...entry,digest:'0'.repeat(64)}]) expect(localizeReferenceCatalogEntry(edited,copy)).toBe(edited)
})

it('refreshes candidate labels on the existing editor without replacing author JSON keys, values or input nodes', async () => {
  await changeLanguage('en')
  const manifest = JSON.parse(read('examples/plugins/idea-cards/manifest.json').toString()) as ExtensionManifest
  const original = JSON.stringify(manifest), onChange = vi.fn(), value = JSON.stringify({title:author,premise:author,turn:author})
  function View() {const copy=useProjectCopy(); return createElement(PluginCandidateEditor,{schema:localizeReferenceManifest(manifest,copy).schemas.idea.schema,value,disabled:false,onChange})}
  const host=document.createElement('div'),root=createRoot(host);document.body.append(host)
  try {
    await act(async()=>root.render(createElement(View)))
    const fields=[...host.querySelectorAll('textarea')]
    expect(fields.map(field=>field.value)).toEqual([author,author,author])
    const labels=fields.map(field=>field.getAttribute('aria-label'))
    await act(async()=>{await changeLanguage('de')})
    expect([...host.querySelectorAll('textarea')]).toEqual(fields)
    expect(fields.map(field=>field.value)).toEqual([author,author,author])
    expect(fields.map(field=>field.getAttribute('aria-label'))).not.toEqual(labels)
    expect(onChange).not.toHaveBeenCalled(); expect(JSON.stringify(manifest)).toBe(original)
    await act(async()=>{Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value')!.set!.call(fields[0],author+' edited');fields[0].dispatchEvent(new Event('input',{bubbles:true}))})
    expect(onChange).toHaveBeenCalledExactlyOnceWith(JSON.stringify({title:author+' edited',premise:author,turn:author},null,2))
  } finally {await act(async()=>root.unmount());host.remove()}
})

it('retains native name identities in queued feedback and localizes only exact shipped connector displays', async () => {
  await prepareProjectCopyLocale('en'); await prepareProjectCopyLocale('de')
  const manifest=JSON.parse(read('examples/plugins/tool-desk/manifest.json').toString()) as ExtensionManifest
  const name=referenceManifestName(manifest)
  expect(name).toBeInstanceOf(ProjectCopyFragment); expect(String(name)).toBe(manifest.name)
  expect((name as ProjectCopyFragment).formatNative('en')).toBe(localizeReferenceManifest(manifest,projectCopyTranslator('en')).name)
  expect((name as ProjectCopyFragment).formatNative('de')).toBe(localizeReferenceManifest(manifest,projectCopyTranslator('de')).name)
  expect(referenceManifestName({...manifest,name:author})).toBe(author)
  const entry=catalog.entries.find(entry=>entry.id===manifest.id&&entry.version===manifest.version)!
  const value={pluginId:entry.id,digest:entry.digest,connector:manifest.connectors![0]}
  expect(localizeReferenceConnectorTitle(value,projectCopyTranslator('en'))).toBe(localizeReferenceManifest(manifest,projectCopyTranslator('en')).connectors![0].title)
  expect(localizeReferenceConnectorTitle({...value,connector:{...value.connector,title:author}},projectCopyTranslator('de'))).toBe(author)
  expect(localizeReferenceConnectorTitle({...value,digest:'0'.repeat(64)},projectCopyTranslator('de'))).toBe(value.connector.title)
})

it('freezes English instructions and localized context once, then adopts after a language switch with raw registry and author content intact', async () => {
  await changeLanguage('en')
  const {scope:workScope}=await seedCurrentWorkspace(author)
  const pkg=await installPackage(Uint8Array.from(read('public/workshop/packages/storyforge.idea-cards-1.0.1.sfplugin')).buffer)
  await enablePackage(pkg,await extensionScope(workScope.projectId,'work'))
  const [{profile}]=await activePackages(await extensionScope(workScope.projectId,'work')), scope=await domainScope(profile)
  const payload={title:author,premise:author,turn:author}
  await putExtensionRecord(profile,pkg.manifest,{key:'source',schemaId:'idea',payload,expectedRevision:null})
  const rawContract=JSON.stringify(await db.extensionContracts.toArray()), rawWork=JSON.stringify(await db.works.toArray())
  let release: (()=>void) | undefined, entered: (()=>void) | undefined
  const wait=new Promise<void>(resolve=>{release=resolve}), started=new Promise<void>(resolve=>{entered=resolve})
  const runAI=vi.fn(async()=>{entered!();await wait;return JSON.stringify(payload)})
  const running=generateExtensionCandidate({profileId:profile.id!,taskId:'brainstorm',recordKey:'target',instruction:author,runAI})
  await started
  await changeLanguage('de'); release!()
  const result=await running
  expect(runAI).toHaveBeenCalledTimes(1)
  const messages=runAI.mock.calls[0] as unknown as [Array<{role:string;content:string}>]
  expect(messages[0][0].content).toContain(projectCopyTranslator('en').text('/source_59f1499dfe2a76629d8309c6'))
  expect(messages[0][0].content).not.toMatch(/\p{Script=Han}/u)
  expect(messages[0][1].content).toContain(author)
  expect(result.candidate.instruction).toBe(author); expect(result.candidate.instructionLocale).toBe('en')
  expect(result.candidate.registry.manifest).toEqual(pkg.manifest)
  expect(result.snapshot.contract.objective).not.toMatch(/\p{Script=Han}/u)
  expect((await readExtensionCandidate(scope,result.snapshot.run.id)).candidate.instructionLocale).toBe('en')
  const completed=await adoptExtensionCandidate(scope,result.snapshot.run.id,JSON.stringify(payload))
  expect(completed.projection.state).toBe('completed')
  expect((await db.extensionRecords.filter(row=>row.key==='target').first())?.payload).toEqual(payload)
  expect((await db.extensionRecords.filter(row=>row.key==='source').first())?.payload).toEqual(payload)
  expect(JSON.stringify(await db.extensionContracts.toArray())).toBe(rawContract)
  expect(JSON.stringify(await db.works.toArray())).toBe(rawWork)
  expect(await db.extensionRecords.count()).toBe(2)
})
