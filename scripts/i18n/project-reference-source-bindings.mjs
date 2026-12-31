import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {projectResourceRows} from './registered-project-copy.mjs'
import {formatMessage,messageParameters} from '../../src/i18n/message-contract.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'

const locales=['zh-CN','en','fr','de','it','es']
const manifestFile='docs/roadmap/internationalization-reference-plugin-manifest.json'
const generator='scripts/i18n/project-reference-plugins.mjs'
const runtime='src/lib/extensions/reference-copy.ts'
const resourceFile='src/i18n/reference-plugin-copy.json'
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {{path: string; sha256: string; member?: string; memberSha256?: string}} SourceFile */
/** @typedef {{path: string; pointer: string; key: string; textHash: string}} SourceOrigin */
/** @typedef {{schema: string; generator: string; generatorSha256: string; resourceHash: string;
 * allLocalesValidated: boolean; authorContentInspected: boolean; sources: SourceFile[];
 * origins: SourceOrigin[]; ruleOrigins: SourceOrigin[]; keys: string[]; bundleResourceKeys: string[]}} ReferenceManifest */
/** @typedef {{manifest: string; manifestHash: string; profile?: string; runtime?: string; role?: string}} ReferenceProjection */
/** @typedef {{binding?: string; pointer?: string; textHash?: string; references?: [string, string][];
 * canonicalProjection?: ReferenceProjection}} ReferenceOccurrence */
/** @typedef {{path: string; sha256?: string; occurrences?: ReferenceOccurrence[]}} IndexedReferenceFile */
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')
/** @param {unknown} value @returns {value is string} */
const hash=value=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value)
/** @returns {never} */
const fail=()=>{throw Error('I18N_REFERENCE_SOURCE_BINDING_INVALID')}
/** @param {unknown} value @returns {value is string} */
const safe=value=>typeof value==='string'&&value.length>0&&!path.posix.isAbsolute(value)
  &&!value.includes('\\')&&!value.split('/').includes('..')
const consumers=[
  runtime,'src/lib/extensions/ai-run.ts','src/lib/extensions/ai-registry.ts',
  'src/lib/extensions/flows.ts','src/lib/extensions/runtime.ts','src/lib/extensions/store.ts',
  'src/lib/extensions/publication.ts','src/pages/WorkshopPage.tsx',
  'src/components/extensions/ExtensionSurface.tsx','src/components/extensions/PluginAITasks.tsx',
  'src/components/extensions/PluginTools.tsx','src/components/extensions/PluginPublicationReview.tsx',
]
// These immutable earlier checks cover the actual native presenters, frozen
// AI/flow readers, defaults and rule publication. Reuse them only byte-for-byte.
const proofs=[
  ['reference-plugin-views-20261211.json','b4ff51359e27b71068ddef694cc87e28ce4f5bff79321b7a732f1bbfcbd7ec9b'],
  ['reference-plugin-manifests-integration-20261211.json','a7724f0f279348c62e75dabba437f9fc9b70fe4c314a104910b13fb2935149c6'],
  ['reference-plugin-defaults-20261211.json','afbfafcaa0264b6fcc15c3a990639e7a66d18f9c25b630b0448c5d83fa5313f8'],
  ['reference-plugin-rules-20261211.json','85e5cda427d09c049526612737be22f1ae51ba9936cfc6220a08a67bd1524ac3'],
  ['readiness-native-boundaries-20261213.json','211e4de5c647ec06fe5a6c29cd621655230cafa25eecf3a6f864d74c2d9b222e'],
  ['reference-flow-localization-20261215.json','08aa3b0baa85f25e48442febcbad9c946504bef601f75c1d9873388c57a24deb'],
  ['reference-plugin-main-991-20261215.json','8fcd058083ffaf6feaee5ad11a5c975fb1f96aef197c3fb437372db693d67cbe'],
  ['reference-plugin-loading-error-20261220.json','5d2ad87ea833331cd56d25d75fa078d977e4c9ddf8ed2999e64e9350c828e415'],
  ['reference-plugin-receipts-20261222.json','15a4967f94273c384ab7877f66390240495f4bb0edf6fcccee36aeb685f209b0'],
  ['reference-workshop-navigation-20261231.json','cae48dddf26c9fe664a0d3aef23bca2dc3e5d2b9e2e3637013eab004b5260ba5'],
]

/** @param {string} root @param {(file: string) => Buffer} read */
export function assertReviewedReferenceConsumers(root,read=file=>fs.readFileSync(file)) {
  /** @type {Map<string, {path: string; sha256: string}>} */
  const latest=new Map()
  for(const[name,digest]of proofs){
    const file=path.join(root,'tests/fixtures/i18n',name),bytes=read(file)
    if(sha(bytes)!==digest)throw Error('I18N_REFERENCE_CONSUMER_PROOF_CHANGED')
    for(const source of JSON.parse(bytes.toString('utf8')).sourceFiles??[])latest.set(source.path,source)
  }
  return consumers.map(file=>{
    const entry=latest.get(file)
    if(!entry||!hash(entry.sha256)||sha(read(path.join(root,file)))!==entry.sha256)
      throw Error('I18N_REFERENCE_CONSUMER_REVIEW_REQUIRED:'+file)
    return {...entry}
  })
}

/** Only exact shipped JSON leaves covered by the existing native projection.
 * All original package bytes, machine fields and unrelated sources remain.
 * @param {readonly IndexedReferenceFile[]} indexed @param {ReferenceManifest} manifest
 * @param {string} manifestHash @param {Map<string, ProjectResourceRow>} resources */
export function bindCheckedReferenceSources(indexed,manifest,manifestHash,resources) {
  if(manifest.schema!=='storyforge.i18n.reference-plugin-origins.v1'
    ||manifest.generator!==generator||!hash(manifest.generatorSha256)||!hash(manifestHash)
    ||!hash(manifest.resourceHash)||manifest.allLocalesValidated!==true||manifest.authorContentInspected!==false
    ||!Array.isArray(manifest.sources)||!manifest.sources.length
    ||!Array.isArray(manifest.origins)||!Array.isArray(manifest.ruleOrigins)
    ||!Array.isArray(manifest.keys)||!Array.isArray(manifest.bundleResourceKeys)||!(resources instanceof Map))fail()
  const resourceKeys=[...new Set([...manifest.keys,...manifest.bundleResourceKeys])].sort()
  const resourceRows=resourceKeys.map(key=>{
    const resource=resources.get(key)
    if(!resource)fail()
    return resource.row
  })
  if(!resourceKeys.length||manifest.resourceHash!==messageCatalogSourceHash(resourceRows))fail()
  /** @type {Map<string, string>} */
  const sources=new Map()
  /** @type {Map<string, SourceOrigin & {reference: [string, string]}>} */
  const origins=new Map()
  for(const source of manifest.sources){
    if(!safe(source.path)||!hash(source.sha256))fail()
    const member=source.member
    let sourceHash=source.sha256
    if(member!==undefined){
      if(!safe(member)||!hash(source.memberSha256)||!source.path.endsWith('.sfplugin'))fail()
      sourceHash=source.memberSha256
    }
    const file=member===undefined?source.path:source.path+'!/'+member
    if(sources.has(file))fail()
    sources.set(file,sourceHash)
  }
  for(const origin of [...manifest.origins,...manifest.ruleOrigins]){
    if(!sources.has(origin.path)||typeof origin.pointer!=='string'||!/^\/(?:[^~]|~[01])+$/.test(origin.pointer)
      ||!hash(origin.textHash)||!/^\/source_[a-f0-9]{24}$/.test(origin.key))fail()
    const resource=resources.get(origin.key)
    if(!resource||!Array.isArray(resource.row)||resource.row.length!==8
      ||resource.row.slice(2).some(value=>typeof value!=='string'||!value.trim()))fail()
    if(typeof resource.source!=='string'||messageParameters(resource.source).length
      ||sha(formatMessage(resource.sourceLocale??'zh-CN',origin.key,resource.source,{}))!==origin.textHash)fail()
    /** @type {[string, string]} */
    const reference=resource.reference??['domain:project-source',origin.key]
    if(reference.length!==2||reference.some(value=>typeof value!=='string'||!value))fail()
    const id=origin.path+'\0'+origin.pointer
    if(origins.has(id))fail()
    origins.set(id,{...origin,reference})
  }
  if(!origins.size)fail()
  let canonicalBindings=0,canonicalFiles=0
  for(const file of indexed){
    const source=sources.get(file.path)
    if(!source)continue
    if(file.sha256!==source)fail()
    let matched=0
    for(const occurrence of file.occurrences??[]){
      const origin=origins.get(file.path+'\0'+occurrence.pointer)
      const projection=occurrence.canonicalProjection
      const existing=occurrence.binding==='bound-native-metadata-projection'&&projection?.profile==='referencePlugins'
      if(!origin||!/^requires-/.test(occurrence.binding??'')&&!existing)continue
      if(occurrence.textHash!==origin.textHash||existing&&(projection.manifest!==manifestFile
        ||projection.runtime!==runtime||projection.role!=='canonical-native-presentation'))fail()
      occurrence.binding='bound-native-metadata-projection'
      occurrence.references=[origin.reference]
      occurrence.canonicalProjection={manifest:manifestFile,manifestHash,runtime,profile:'referencePlugins',role:'canonical-native-presentation'}
      canonicalBindings++;matched++
    }
    if(matched)canonicalFiles++
  }
  return {manifest:manifestFile,manifestHash,runtime:{path:runtime},locales:[...locales],
    verifiedOrigins:origins.size,canonicalFiles,canonicalBindings,
    validation:{script:generator,args:['--check']},
    scope:{exactOrigins:true,unrelatedSourcesAccepted:false,canonicalIdentitiesRetained:true,wholeProjectAccepted:false}}
}

/** @param {string} root @param {readonly IndexedReferenceFile[]} indexed */
export function reconcileReferenceSourceBindings(root,indexed) {
  const reviewedConsumers=assertReviewedReferenceConsumers(root)
  execFileSync(process.execPath,[path.join(root,generator),'--check'],{
    cwd:root,stdio:['ignore','pipe','pipe'],maxBuffer:2*1024*1024,
  })
  const bytes=fs.readFileSync(path.join(root,manifestFile))
  /** @type {ReferenceManifest} */
  const manifest=JSON.parse(bytes.toString('utf8'))
  if(manifest.generatorSha256!==sha(fs.readFileSync(path.join(root,generator))))fail()
  for(const source of manifest.sources)if(sha(fs.readFileSync(path.join(root,source.path)))!==source.sha256)fail()
  const table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
  const resources=new Map(projectResourceRows(table).map(row=>[row.key,row]))
  const bindings=JSON.parse(fs.readFileSync(path.join(root,resourceFile),'utf8'))
  if(bindings.schema!=='storyforge.i18n.reference-plugin-copy.v1'||!Array.isArray(bindings.resourceKeys)
    ||new Set(bindings.resourceKeys).size!==bindings.resourceKeys.length
    ||JSON.stringify(bindings.resourceKeys)!==JSON.stringify([...new Set([...manifest.keys,...manifest.bundleResourceKeys])].sort()))fail()
  return {...bindCheckedReferenceSources(indexed,manifest,sha(bytes),resources),reviewedConsumers}
}
