import fs from 'node:fs'
import path from 'node:path'
import JSZip from 'jszip'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {act, createElement} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router'
import {changeLanguage, setLang} from '../../src/i18n'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../src/i18n/project-copy'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {localizeReferenceRuleAsset} from '../../src/lib/extensions/reference-copy'
import bindings from '../../src/i18n/reference-plugin-copy.json'
import {parseRulePackV1, runRulePackFixturesV1} from '../../src/lib/ttrpg/rule-pack'
import {db} from '../../src/lib/db/schema'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import {createWorldWork, switchActiveWork} from '../../src/lib/workspace/works'
import {activePackages, enablePackage, extensionScope, installPackage} from '../../src/lib/extensions/store'
import type {ExtensionReviewRequest} from '../../src/lib/extensions/types'
import * as publication from '../../src/lib/extensions/publication'
import PluginPublicationReview from '../../src/components/extensions/PluginPublicationReview'

const read=(file:string)=>fs.readFileSync(path.resolve(file))
const author='Auteur français 中文 {keep} 😀'
beforeEach(async()=>{vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_EXTERNAL_NETWORK_OR_MODEL')}));await db.delete();await db.open()})
afterEach(()=>{expect(fetch).not.toHaveBeenCalled();vi.restoreAllMocks();setLang('zh-CN');vi.unstubAllGlobals();vi.unstubAllEnvs();window.history.replaceState(null,'','/');db.close()})

it('localizes full reference rule text in six resources and preserves every machine value and fixture result',async()=>{
  for(const source of bindings.ruleAssets){
    const catalog=JSON.parse(read('public/workshop/catalog.json').toString())
    const entry=catalog.entries.find((entry:{digest:string})=>entry.digest===source.digest)!
    const zip=await JSZip.loadAsync(read('public/workshop/'+entry.url)),raw=JSON.parse(await zip.file(source.asset)!.async('string'))
    const before=JSON.stringify(raw)
    expect(messageCatalogSourceHash(raw)).toBe(source.sourceHash)
    for(const locale of ['zh-CN','en','fr','de','it','es'] as const){
      await prepareProjectCopyLocale(locale)
      const copy=projectCopyTranslator(locale),native=localizeReferenceRuleAsset(raw,source,copy)
      const restored=structuredClone(native)
      for(const[pointer,key]of Object.entries(source.fields)){
        const names=pointer.split('/').slice(1).map(name=>name.replace(/~1/g,'/').replace(/~0/g,'~'))
        let value=restored,original=raw
        for(const name of names.slice(0,-1)){value=value[name];original=original[name]}
        const last=names[names.length-1]
        expect(value[last]).toBe(copy.text(key as `/source_${string}`));value[last]=original[last]
      }
      expect(restored).toEqual(raw);expect(JSON.stringify(raw)).toBe(before)
      const rule=parseRulePackV1(native);runRulePackFixturesV1(rule)
      if(locale==='en')expect(JSON.stringify(rule)).not.toMatch(/\p{Script=Han}/u)
    }
    const changed={...raw,title:author}
    expect(localizeReferenceRuleAsset(changed,source,projectCopyTranslator('en'))).toBe(changed)
    expect(localizeReferenceRuleAsset(raw,{...source,digest:'0'.repeat(64)},projectCopyTranslator('en'))).toBe(raw)
  }
})

it('previews the latest package in the selected language, ignores an obsolete preview and imports once without rewriting saved work',async()=>{
  await changeLanguage('en')
  const world=await seedCurrentWorkspace(author,{purpose:'world-engine'}),work=await createWorldWork(world.scope.projectId,{title:author,kind:'ttrpg'})
  const scope=await switchActiveWork(world.scope.projectId,work.id!),extension=await extensionScope(scope.projectId,'work',scope.workId)
  const pkg=await installPackage(Uint8Array.from(read('public/workshop/packages/storyforge.harbor-rules-1.0.2.sfplugin')).buffer)
  await enablePackage(pkg,extension)
  const [{profile}]=await activePackages(extension)
  const request:ExtensionReviewRequest={scope:extension,pluginId:pkg.pluginId,digest:pkg.digest,profileId:profile.id,kind:'rule-pack',ruleId:'harbor',instruction:''}
  const works=JSON.stringify(await db.works.toArray()),contracts=JSON.stringify(await db.extensionContracts.toArray())
  let release:(()=>void)|undefined,entered:(()=>void)|undefined
  const wait=new Promise<void>(resolve=>{release=resolve}),started=new Promise<void>(resolve=>{entered=resolve})
  const original=publication.previewExtensionRulePack
  vi.spyOn(publication,'previewExtensionRulePack').mockImplementation(async(input,locale)=>{
    const result=await original(input,locale)
    if(locale==='en'){entered!();await wait}
    return result
  })
  const host=document.createElement('div'),root=createRoot(host);document.body.append(host)
  async function settled(check:()=>void){await vi.waitFor(async()=>{await act(async()=>{await new Promise(resolve=>setTimeout(resolve,0))});check()})}
  try{
    await act(async()=>root.render(createElement(MemoryRouter,{},createElement(PluginPublicationReview,{request}))));await started
    expect(await db.ttrpgRulePacks.count()).toBe(0)
    await act(async()=>{await changeLanguage('de')})
    const title=projectCopyTranslator('de').text('/source_740f2cb6b7203d275b5febbf')
    await settled(()=>expect(host.querySelector('h4')?.textContent).toBe(title))
    await act(async()=>{release!();await wait})
    expect(host.querySelector('h4')?.textContent).toBe(title)
    await act(async()=>host.querySelector('button')!.click())
    await settled(()=>expect(host.querySelector('[role="status"]')).not.toBeNull())
    expect(await db.ttrpgRulePacks.count()).toBe(1)
    const [saved]=await db.ttrpgRulePacks.toArray()
    expect(saved.title).toBe(title);expect(saved.ruleSystemVersion).toBe(pkg.version)
    expect(JSON.parse(saved.rulePackJson).ruleSystemId).toBe('storyforge.harbor-rules.harbor')
    const owned=JSON.stringify(saved)
    await act(async()=>{await changeLanguage('fr')})
    await settled(()=>expect(host.querySelector('h4')?.textContent).toBe(projectCopyTranslator('fr').text('/source_740f2cb6b7203d275b5febbf')))
    expect(JSON.stringify(await db.ttrpgRulePacks.get(saved.id!))).toBe(owned)
    expect(JSON.stringify(await db.works.toArray())).toBe(works)
    expect(JSON.stringify(await db.extensionContracts.toArray())).toBe(contracts)
  }finally{release!();await act(async()=>root.unmount());host.remove()}
})
