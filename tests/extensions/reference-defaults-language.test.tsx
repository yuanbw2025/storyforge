import fs from 'node:fs'
import path from 'node:path'
import {afterEach, beforeEach, expect, it, vi} from 'vitest'
import {act, createElement, type ComponentType} from 'react'
import {createRoot} from 'react-dom/client'
import {changeLanguage, getLang, setLang, subscribeLanguage} from '../../src/i18n'
import {projectCopyTranslator} from '../../src/i18n/project-copy'
import {createExtensionLanguageBridgeV1} from '../../src/lib/extensions/language'
import {localizeReferenceManifest} from '../../src/lib/extensions/reference-copy'
import {createWorkshopExample} from '../../src/lib/extensions/examples'
import {activePackages, disablePackage, enablePackage, extensionScope, installPackage, listExtensionRecords, putExtensionRecord, upgradePackage} from '../../src/lib/extensions/store'
import {listHistory} from '../../src/lib/extensions/domain'
import type {ExtensionContext, Json} from '../../src/lib/extensions/types'
import {db} from '../../src/lib/db/schema'
import {seedCurrentWorkspace} from '../helpers/current-workspace'
import calendar from '../../examples/plugins/calendar-service/src/index'
import timeline from '../../examples/plugins/world-timeline/src/index'

const author='Author français 中文 {keep} 😀'
const bytes=(id:string,version:string)=>Uint8Array.from(fs.readFileSync(path.resolve(`public/workshop/packages/storyforge.${id}-${version}.sfplugin`))).buffer
let localFetch=false
beforeEach(async()=>{localFetch=false;vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT',true);vi.stubEnv('DEV',true);window.history.replaceState(null,'','/?i18nPreview=1');vi.stubGlobal('fetch',vi.fn(()=>{throw Error('NO_EXTERNAL_NETWORK_OR_MODEL')}));await db.delete();await db.open();await changeLanguage('en')})
afterEach(()=>{if(!localFetch)expect(fetch).not.toHaveBeenCalled();setLang('zh-CN');vi.unstubAllGlobals();vi.unstubAllEnvs();window.history.replaceState(null,'','/');db.close()})

it('initializes project seeds once and retains author changes through another locale, re-enabling and the existing upgrade path',async()=>{
  const work=await seedCurrentWorkspace(author),world=await seedCurrentWorkspace(author,{purpose:'world-engine'})
  const owners=JSON.stringify({works:await db.works.toArray(),worlds:await db.worlds.toArray()})
  const cards=await installPackage(bytes('prompt-cards','1.0.0')),festival=await installPackage(bytes('world-festivals','1.0.0'))
  const workScope=await extensionScope(work.project.id!,'work'),worldScope=await extensionScope(world.project.id!,'world')
  await enablePackage(cards,workScope);await enablePackage(festival,worldScope)
  const [{profile:cardProfile}]=await activePackages(workScope),[{profile:festivalProfile}]=await activePackages(worldScope)
  const cardRows=await listExtensionRecords(cardProfile),festivalRows=await listExtensionRecords(festivalProfile)
  expect(cardRows.map(row=>row.payload)).toEqual(localizeReferenceManifest(cards.manifest,projectCopyTranslator('en')).content!.map(item=>item.payload))
  expect(festivalRows[0].payload).toEqual(localizeReferenceManifest(festival.manifest,projectCopyTranslator('en')).content![0].payload)
  const edited={...(festivalRows[0].payload as Record<string,Json>),name:author,customs:author}
  await putExtensionRecord(festivalProfile,festival.manifest,{key:festivalRows[0].key,schemaId:'festival',payload:edited,expectedRevision:festivalRows[0].revision})
  const retained=JSON.stringify(await db.extensionRecords.toArray())
  await changeLanguage('de');expect(JSON.stringify(await db.extensionRecords.toArray())).toBe(retained)
  await disablePackage(festivalProfile);await enablePackage(festival,worldScope)
  expect(JSON.stringify(await db.extensionRecords.toArray())).toBe(retained)
  const current=(await db.extensionProfiles.get(festivalProfile.id!))!
  await disablePackage(current)
  const disabled=(await db.extensionProfiles.get(current.id!))!,next=await installPackage(bytes('world-festivals','1.0.1'))
  await upgradePackage(disabled,next,{activate(){}})
  const upgraded=(await db.extensionProfiles.get(current.id!))!
  expect(upgraded.enabled).toBe(false)
  expect((await db.extensionRecords.filter(row=>row.profileId===upgraded.id&&row.generation===upgraded.generation).toArray()).map(row=>row.payload)).toEqual([edited])
  expect((await db.extensionRecords.filter(row=>row.profileId===cardProfile.id).toArray()).map(row=>row.payload)).toEqual(cardRows.map(row=>row.payload))
  expect(JSON.stringify({works:await db.works.toArray(),worlds:await db.worlds.toArray()})).toBe(owners)
  for(const contract of await db.extensionContracts.toArray())expect(contract.manifest.content).toEqual(contract.manifest.id===cards.pluginId?cards.manifest.content:festival.manifest.content)
})

it('creates both explicit workshop examples in the captured language using only local package fixtures',async()=>{
  localFetch=true
  let first=true
  vi.stubGlobal('fetch',vi.fn(async(input:URL|string)=>{
    const url=new URL(String(input),location.href)
    expect(url.origin).toBe(location.origin)
    expect(url.pathname).toMatch(/^\/workshop\/(?:catalog\.json|packages\/[a-zA-Z0-9.-]+\.sfplugin)$/)
    if(first){first=false;await changeLanguage('de')}
    return new Response(Uint8Array.from(fs.readFileSync(path.resolve('public'+url.pathname))),{status:200})
  }))
  const workId=await createWorkshopExample('work'),workProject=(await db.projects.get(workId))!
  expect(getLang()).toBe('de')
  expect((await db.works.get(workProject.activeWorkId!))!.title).toBe(projectCopyTranslator('en').text('/source_f153b36958f6c9d31c9e24c4'))
  const workPackages=await activePackages(await extensionScope(workId,'work'))
  const notes=workPackages.find(item=>item.pkg.pluginId==='storyforge.writing-notes')!
  expect((await listExtensionRecords(notes.profile))[0].payload).toEqual({text:projectCopyTranslator('en').text('/source_b61fd1a0dc10a5d3f70e26c5')})
  const board=workPackages.find(item=>item.pkg.pluginId==='storyforge.story-board')!
  expect((await listHistory(board.profile)).map(row=>({title:row.title,time:row.time,description:row.description}))).toEqual([{title:projectCopyTranslator('en').text('/source_754e72893230839d3a357312'),time:projectCopyTranslator('en').text('/source_1f3e6000d301b7813cbf7615'),description:projectCopyTranslator('en').text('/source_63e1eca49fb90ef98eaf65ad')}])
  await changeLanguage('en')
  const worldId=await createWorkshopExample('world'),worldPackages=await activePackages(await extensionScope(worldId,'world'))
  const worldTimeline=worldPackages.find(item=>item.pkg.pluginId==='storyforge.world-timeline')!
  expect(worldTimeline.pkg.version).toBe('1.0.2')
  expect((await listHistory(worldTimeline.profile)).map(row=>({title:row.title,time:row.time,description:row.description}))).toEqual([
    {title:projectCopyTranslator('en').text('/source_23d812cc636cfc904341a7a2'),time:'1',description:projectCopyTranslator('en').text('/source_6d2774084ab481e8e8a91c7f')},
    {title:projectCopyTranslator('en').text('/source_dd4c76d881352b6eee6c726f'),time:'125',description:projectCopyTranslator('en').text('/source_adcecfea70c29532a31ed324')},
  ])
})

it('refreshes calendar display in place and ignores a stale formatter without reloading or rewriting history',async()=>{
  const raw=[{id:1,title:author,description:author,time:'125',revision:1},{id:2,title:author,description:author,time:'-3',revision:1},{id:3,title:author,description:author,time:author,revision:1}],before=JSON.stringify(raw)
  const history=vi.fn(async()=>raw),create=vi.fn(),cleanups:Array<()=>void>=[],methods=new Map<string,Record<string,(input:Json)=>Json|Promise<Json>>>()
  let View:ComponentType|undefined,release:(()=>void)|undefined,entered:(()=>void)|undefined
  const wait=new Promise<void>(resolve=>{release=resolve}),started=new Promise<void>(resolve=>{entered=resolve})
  const i18n=createExtensionLanguageBridgeV1({getLocale:getLang,subscribe:subscribeLanguage,getTranslator:projectCopyTranslator,assertLive(){},onDispose:cleanup=>{cleanups.push(cleanup)}})
  const call=vi.fn(async(id:string,method:string,input:Json)=>{
    const locale=getLang(),result=await methods.get(id)![method](input)
    if(locale==='en'&&input==='125'){entered!();await wait}
    return result
  })
  const ctx={i18n,services:{provide:(id:string,value:Record<string,(input:Json)=>Json|Promise<Json>>)=>{methods.set(id,value)},call},domain:{history:{list:history,create}},ui:{registerView:(_id:string,view:ComponentType)=>{View=view}},ai:{openReview:vi.fn()}} as unknown as ExtensionContext
  calendar.activate(ctx);timeline.activate(ctx)
  expect(await methods.get('storyforge.calendar.format')!.format('0001')).toBe(projectCopyTranslator('en').text('/source_c8cdd1f08975f75fd064989c',{p0:'0001'}))
  expect(await methods.get('storyforge.calendar.format')!.format(125)).toBe('125')
  const host=document.createElement('div'),root=createRoot(host);document.body.append(host)
  try{
    await act(async()=>root.render(createElement(View!)));await started
    const title=host.querySelector('details input')!
    await act(async()=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value')!.set!.call(title,author);title.dispatchEvent(new Event('input',{bubbles:true}))})
    await act(async()=>{await changeLanguage('de')})
    const expected=projectCopyTranslator('de').text('/source_c8cdd1f08975f75fd064989c',{p0:'125'})
    expect(host.querySelector('article small')!.textContent).toBe(expected)
    expect(host.querySelectorAll('article small')[1].textContent).toBe(projectCopyTranslator('de').text('/source_e376f950c3127341ce619389',{p0:3}))
    expect(host.querySelectorAll('article small')[2].textContent).toBe(author)
    await act(async()=>{release!();await wait})
    expect(host.querySelector('article small')!.textContent).toBe(expected)
    expect(host.querySelector('details input')).toBe(title);expect((title as HTMLInputElement).value).toBe(author)
    expect(history).toHaveBeenCalledTimes(1);expect(create).not.toHaveBeenCalled();expect(JSON.stringify(raw)).toBe(before)
  }finally{release!();await act(async()=>root.unmount());host.remove();for(const cleanup of cleanups)cleanup()}
})
