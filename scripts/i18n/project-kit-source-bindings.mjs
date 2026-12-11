import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const locales=['zh-CN','en','fr','de','it','es']
const prefixes=[
  'public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/',
  'website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/',
]
const builder='tools/plugin-sdk/build-developer-kit.mjs'
const projector='tools/plugin-sdk/kit-localization.mjs'
const docs='scripts/i18n/project-documents.mjs'
const markdown='website-docs/.vitepress/project-doc-markdown.mjs'
const docsManifest='website-docs/.vitepress/i18n-source-manifest.json'
const metadata='public/workshop/developer-kit.json'
const sha=value=>createHash('sha256').update(value).digest('hex')
const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
const safe=value=>typeof value==='string'&&value&&!path.posix.isAbsolute(value)
  &&!value.includes('\\')&&!value.split('/').includes('..')
const fail=()=>{throw Error('I18N_KIT_SOURCE_BINDING_INVALID')}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const locator=value=>value.pointer===undefined?'span:'+value.start+':'+value.end:'pointer:'+value.pointer
function validLocation(value){
  return value.pointer===undefined
    ?Number.isSafeInteger(value.start)&&Number.isSafeInteger(value.end)&&value.start>=0&&value.end>value.start
    :typeof value.pointer==='string'&&/^\/(?:[^~]|~[01])+$/.test(value.pointer)
}
function validReferences(references){
  return Array.isArray(references)&&references.length>0&&references.every(ref=>Array.isArray(ref)
    &&ref.length===2&&ref.every(value=>typeof value==='string'&&value)&&ref[1].startsWith('/'))
}

/** Native editions already record exact original offsets/pointers. The
 * original kit stays immutable; this links only its verified leaves to them. */
export function bindCheckedKitSources(indexed,plans,manifestHash){
  if(!Array.isArray(plans)||!plans.length||!hash(manifestHash))fail()
  const selected=new Map();let verifiedOrigins=0,retainedOrigins=0
  for(const plan of plans){
    if(!prefixes.some(prefix=>plan.path?.startsWith(prefix))||!safe(plan.path)||!hash(plan.sha256)||selected.has(plan.path)
      ||!Array.isArray(plan.bindings)||!Array.isArray(plan.retained)
      ||!same(Object.keys(plan.localeHashes??{}).sort(),[...locales].sort())
      ||Object.values(plan.localeHashes).some(value=>!hash(value)))fail()
    const bindings=new Map(),retained=new Map()
    for(const item of plan.bindings){
      if(!validLocation(item)||!validReferences(item.references)||bindings.has(locator(item)))fail()
      bindings.set(locator(item),item);verifiedOrigins++
    }
    for(const item of plan.retained){
      if(!validLocation(item)||item.pointer!==undefined||item.reason!=='protocol-url-template'
        ||typeof item.source!=='string'||!/^`https?:\/\/[^`]+`$/.test(item.source)
        ||item.source.length!==item.end-item.start
        ||retained.has(locator(item))||bindings.has(locator(item)))fail()
      retained.set(locator(item),item);retainedOrigins++
    }
    selected.set(plan.path,{plan,bindings,retained})
  }
  if(!verifiedOrigins&&!retainedOrigins)fail()
  let canonicalBindings=0,retainedBindings=0,canonicalFiles=0
  for(const file of indexed){
    const entry=selected.get(file.path);if(!entry)continue
    if(file.sha256!==entry.plan.sha256)fail()
    let matched=0
    for(const occurrence of file.occurrences??[]){
      const id=locator(occurrence),binding=entry.bindings.get(id),retained=entry.retained.get(id)
      const existing=occurrence.canonicalProjection?.profile==='developerKit'
        &&['bound-native-metadata-projection','retained-protocol-template'].includes(occurrence.binding)
      if(!binding&&!retained||!/^requires-/.test(occurrence.binding)&&!existing)continue
      if(existing&&(occurrence.canonicalProjection.manifest!==metadata
        ||occurrence.canonicalProjection.runtime!==builder
        ||occurrence.canonicalProjection.role!==(binding?'canonical-native-presentation':'canonical-protocol-identity')))fail()
      if(binding&&!same(binding.references,occurrence.references))fail()
      if(binding){occurrence.binding='bound-native-metadata-projection';canonicalBindings++}
      else{occurrence.binding='retained-protocol-template';retainedBindings++}
      occurrence.canonicalProjection={manifest:metadata,manifestHash,runtime:builder,profile:'developerKit',
        role:binding?'canonical-native-presentation':'canonical-protocol-identity',localeValueHashes:entry.plan.localeHashes}
      matched++
    }
    if(matched)canonicalFiles++
  }
  return{manifest:metadata,manifestHash,runtime:{path:builder},locales:[...locales],verifiedOrigins,retainedOrigins,
    canonicalFiles,canonicalBindings,retainedBindings,validation:{script:builder,args:['--check']},
    scope:{exactOrigins:true,unrelatedSourcesAccepted:false,canonicalIdentitiesRetained:true,wholeProjectAccepted:false}}
}

function kitPlans(root,source,editions,documents){
  const plans=[]
  for(const[name,original]of Object.entries(source.sources)){
    const first=editions['zh-CN'].sources[name]
    if(!first||!safe(name)||!safe(original.source)||!hash(original.sha256))fail()
    if(!first.derivedGuide&&!first.bindings?.length&&!first.retained?.length)continue
    const bytes=fs.readFileSync(path.join(root,original.source)),text=bytes.toString('utf8')
    if(sha(bytes)!==original.sha256)fail()
    let bindings=first.bindings,retained=first.retained??[]
    if(first.derivedGuide){
      const doc=documents.sources.find(item=>item.source===original.source)
      if(!doc||doc.sourceHash!==original.sha256||doc.historicalOriginal)fail()
      bindings=doc.bindings;retained=[]
    }
    const localeHashes={}
    for(const locale of locales){
      const value=editions[locale].sources[name]
      if(!value||!hash(value.sha256))fail()
      if(first.derivedGuide){
        const target=locale==='zh-CN'?{target:original.source,targetHash:original.sha256}
          :documents.targets.find(item=>item.source===original.source&&item.locale===locale)
        if(!target||!value.derivedGuide||value.source!==target.target||value.sourceSha256!==target.targetHash)fail()
      }else if(value.source!==original.source||value.sourceSha256!==original.sha256
        ||!same(value.bindings,bindings)||!same(value.retained??[],retained))fail()
      localeHashes[locale]=value.sha256
    }
    for(const prefix of prefixes)plans.push({path:prefix+name,sha256:original.sha256,bindings,localeHashes,
      retained:retained.map(item=>({...item,source:text.slice(item.start,item.end)}))})
  }
  return plans
}

export function reconcileKitSourceBindings(root,indexed){
  // These checks verify current table controls, exact native bytes and link
  // routing. They do not execute the sample plugins or production models.
  for(const script of [docs,builder])execFileSync(process.execPath,[path.join(root,script),'--check'],{
    cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024,
  })
  const read=file=>JSON.parse(fs.readFileSync(path.join(root,file)))
  const source=read(metadata),documents=read(docsManifest),editions={}
  if(source.format!==1||source.generator!==builder||source.generatorSha256!==sha(fs.readFileSync(path.join(root,builder)))
    ||documents.generatorHash!==sha(fs.readFileSync(path.join(root,docs)))||!same(documents.locales,locales))fail()
  const readers=[{path:docs,sha256:documents.generatorHash},
    {path:markdown,sha256:'2c40bde391a4cc018852b6f8905ecf213a2a51fb0785f2cafe91ec8d5f275b89'},
    {path:projector,sha256:sha(fs.readFileSync(path.join(root,projector)))}]
  if(sha(fs.readFileSync(path.join(root,markdown)))!==readers[1].sha256)throw Error('I18N_KIT_LINK_READER_REVIEW_REQUIRED')
  for(const locale of locales){
    const edition=read('public/workshop/'+locale+'/developer-kit.json')
    if(edition.locale!==locale||edition.generatorSha256!==source.generatorSha256
      ||edition.translationProjection.projectorSha256!==readers[2].sha256)fail()
    editions[locale]=edition
  }
  const projectionHash=sha(JSON.stringify([source,documents,...locales.map(locale=>editions[locale])]))
  return{...bindCheckedKitSources(indexed,kitPlans(root,source,editions,documents),sha(fs.readFileSync(path.join(root,metadata)))),
    projectionHash,documentManifest:{path:docsManifest,sha256:sha(fs.readFileSync(path.join(root,docsManifest)))},
    editionManifests:locales.map(locale=>({locale,path:'public/workshop/'+locale+'/developer-kit.json',
      sha256:sha(fs.readFileSync(path.join(root,'public/workshop/'+locale+'/developer-kit.json')))})),reviewedConsumers:readers}
}
