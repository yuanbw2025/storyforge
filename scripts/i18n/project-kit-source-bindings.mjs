import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'

const locales=['zh-CN','en','fr','de','it','es']
const prefixes=[
  'public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/',
  'website-docs/public/downloads/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/',
]
// These inputs are shipped through both localized archives. Only the exact
// source confirmed by the kit manifest can share the native editions' proof.
const originalDocuments=new Map([
  ['SKILL.md','tools/plugin-sdk/authoring/SKILL.md'],
  ['START-HERE.md','tools/plugin-sdk/authoring/START-HERE.md'],
  ['developer-prompt.txt','tools/plugin-sdk/authoring/developer-prompt.txt'],
  ['references/ACCEPTANCE.md','tools/plugin-sdk/authoring/ACCEPTANCE.md'],
  ['references/PLUGIN-DEVELOPMENT.md','docs/guides/PLUGIN-DEVELOPMENT.md'],
  ['references/MCP-BRIDGE.md','tools/mcp-bridge/README.md'],
])
// Older direct links point to the original file. The current client and
// documentation site serve the six editions from these same two roots.
const promptName='developer-prompt.txt'
const promptRoots=['public/workshop','website-docs/public/downloads/workshop']
const promptDownloads=promptRoots.map(folder=>folder+'/'+promptName)
const builder='tools/plugin-sdk/build-developer-kit.mjs'
const projector='tools/plugin-sdk/kit-localization.mjs'
const docs='scripts/i18n/project-documents.mjs'
const markdown='website-docs/.vitepress/project-doc-markdown.mjs'
const docsManifest='website-docs/.vitepress/i18n-source-manifest.json'
const metadata='public/workshop/developer-kit.json'
/** @typedef {import('./source-coverage.mjs').CoverageOccurrence} CoverageOccurrence */
/** @typedef {{start?: number; end?: number; pointer?: string}} SourceLocation */
/** @typedef {SourceLocation & {references: readonly (readonly [string, string])[]}} KitBinding */
/** @typedef {{start: number; end: number; pointer?: undefined; reason: string}} RetainedOrigin */
/** @typedef {RetainedOrigin & {source: string}} RetainedBinding */
/** @typedef {{path: string; sha256: string; bindings: KitBinding[];
 * retained: RetainedBinding[]; localeHashes: Record<string, string>}} KitSourcePlan */
/** @typedef {CoverageOccurrence & SourceLocation & {canonicalProjection?: import('./source-coverage.mjs').ManifestProof &
 * {runtime?: string; profile?: string; role?: string; localeValueHashes?: Readonly<Record<string, string>>}}} KitOccurrence */
/** @typedef {{path: string; sha256?: string; occurrences?: KitOccurrence[]}} IndexedKitSource */
/** @typedef {{source: string; sha256: string}} KitManifestSource */
/** @typedef {{format: number; generator: string; generatorSha256: string; sources: Record<string, KitManifestSource>}} KitManifest */
/** @typedef {KitManifestSource & {sourceSha256: string; bindings?: KitBinding[]; retained?: RetainedOrigin[]; derivedGuide?: boolean}} KitEditionSource */
/** @typedef {{locale: string; generatorSha256: string; translationProjection: {projectorSha256: string};
 * sources: Record<string, KitEditionSource>}} KitEdition */
/** @typedef {{generatorHash: string; locales: string[];
 * sources: {source: string; sourceHash: string; bindings: KitBinding[]; historicalOriginal?: boolean}[];
 * targets: {source: string; locale: string; target: string; targetHash: string}[]}} KitDocumentManifest */
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')
/** @param {unknown} value @returns {value is string} */
const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
/** @param {unknown} value @returns {value is string} */
const safe=value=>typeof value==='string'&&!!value&&!path.posix.isAbsolute(value)
  &&!value.includes('\\')&&!value.split('/').includes('..')
/** @returns {never} */
const fail=()=>{throw Error('I18N_KIT_SOURCE_BINDING_INVALID')}
/** @param {unknown} a @param {unknown} b */
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
/** @param {SourceLocation} value */
const locator=value=>value.pointer===undefined?'span:'+value.start+':'+value.end:'pointer:'+value.pointer
/** @param {SourceLocation} value */
function validLocation(value){
  const {pointer,start,end}=value
  return pointer===undefined
    ?typeof start==='number'&&typeof end==='number'&&Number.isSafeInteger(start)&&Number.isSafeInteger(end)&&start>=0&&end>start
    :typeof pointer==='string'&&/^\/(?:[^~]|~[01])+$/.test(pointer)
}
/** @param {unknown} references */
function validReferences(references){
  return Array.isArray(references)&&references.length>0&&references.every(ref=>Array.isArray(ref)
    &&ref.length===2&&typeof ref[0]==='string'&&!!ref[0]&&typeof ref[1]==='string'&&ref[1].startsWith('/'))
}

/** Native editions already record exact original offsets/pointers. The
 * original kit stays immutable; this links only its verified leaves to them.
 * @param {readonly IndexedKitSource[]} indexed @param {readonly KitSourcePlan[]} plans @param {string} manifestHash
 */
export function bindCheckedKitSources(indexed,plans,manifestHash){
  if(!Array.isArray(plans)||!plans.length||!hash(manifestHash))fail()
  /** @type {Map<string, {plan: KitSourcePlan; bindings: Map<string, KitBinding>; retained: Map<string, RetainedBinding>}>} */
  const selected=new Map();let verifiedOrigins=0,retainedOrigins=0
  for(const plan of plans){
    const archive=prefixes.some(prefix=>plan.path?.startsWith(prefix))
    const standalone=promptDownloads.includes(plan.path)
    const document=[...originalDocuments].find(([name,source])=>standalone?name===promptName:source===plan.path)
    if(standalone){
      const source=selected.get(originalDocuments.get(promptName)??'')?.plan
      if(!source||source.sha256!==plan.sha256||!same(source.bindings,plan.bindings)
        ||!same(source.retained,plan.retained)||!same(source.localeHashes,plan.localeHashes))fail()
    }
    if(!archive&&(!document||prefixes.some(prefix=>{
      const witness=selected.get(prefix+document[0])?.plan
      return !witness||witness.sha256!==plan.sha256||!same(witness.bindings,plan.bindings)
        ||!same(witness.retained,plan.retained)||!same(witness.localeHashes,plan.localeHashes)
    })))fail()
    if(!safe(plan.path)||!hash(plan.sha256)||selected.has(plan.path)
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
      const projection=occurrence.canonicalProjection,status=occurrence.binding??''
      const existing=projection?.profile==='developerKit'
        &&['bound-native-metadata-projection','retained-protocol-template'].includes(status)
      if(!binding&&!retained||!/^requires-/.test(status)&&!existing)continue
      if(existing&&(projection.manifest!==metadata||projection.runtime!==builder
        ||projection.role!==(binding?'canonical-native-presentation':'canonical-protocol-identity')))fail()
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

/** @param {string} root @param {KitManifest} source @param {Readonly<Record<string, KitEdition>>} editions
 * @param {KitDocumentManifest} documents @returns {KitSourcePlan[]} */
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
    if(!bindings)fail()
    /** @type {Record<string, string>} */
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
    const origins=prefixes.map(prefix=>prefix+name)
    if(originalDocuments.get(name)===original.source&&!first.derivedGuide)origins.push(original.source)
    if(name===promptName&&originalDocuments.get(name)===original.source&&!first.derivedGuide){
      for(const folder of promptRoots){
        if(sha(fs.readFileSync(path.join(root,folder,name)))!==original.sha256)fail()
        for(const locale of locales){
          if(sha(fs.readFileSync(path.join(root,folder,locale,name)))!==localeHashes[locale])fail()
        }
      }
      origins.push(...promptDownloads)
    }
    for(const origin of origins)plans.push({path:origin,sha256:original.sha256,bindings,localeHashes,
      retained:retained.map(item=>({...item,source:text.slice(item.start,item.end)}))})
  }
  return plans
}

/** @param {string} root @param {readonly IndexedKitSource[]} indexed */
export function reconcileKitSourceBindings(root,indexed){
  // These checks verify current table controls, exact native bytes and link
  // routing. They do not execute the sample plugins or production models.
  for(const script of [docs,builder])execFileSync(process.execPath,[path.join(root,script),'--check'],{
    cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024,
  })
  /** @param {string} file */
  const read=file=>JSON.parse(fs.readFileSync(path.join(root,file),'utf8'))
  /** @type {KitManifest} */
  const source=read(metadata)
  /** @type {KitDocumentManifest} */
  const documents=read(docsManifest)
  /** @type {Record<string, KitEdition>} */
  const editions={}
  if(source.format!==1||source.generator!==builder||source.generatorSha256!==sha(fs.readFileSync(path.join(root,builder)))
    ||documents.generatorHash!==sha(fs.readFileSync(path.join(root,docs)))||!same(documents.locales,locales))fail()
  const readers=[{path:docs,sha256:documents.generatorHash},
    {path:markdown,sha256:'c1d42e8306e88f5b5a3c799474e38807cf87a1c91f96d557f058727c9c11add2'},
    {path:projector,sha256:sha(fs.readFileSync(path.join(root,projector)))}]
  if(sha(fs.readFileSync(path.join(root,markdown)))!==readers[1].sha256)throw Error('I18N_KIT_LINK_READER_REVIEW_REQUIRED')
  for(const locale of locales){
    /** @type {KitEdition} */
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
