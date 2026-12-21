import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import JSZip from 'jszip'
import ts from 'typescript'
import {build} from 'esbuild'
import {collectRepositorySource} from './collect-source-text.mjs'
import {findHan} from './inventory.mjs'
import {projectResourceRows} from './registered-project-copy.mjs'
import {formatMessage, messageParameters} from '../../src/i18n/message-contract.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {validateSourceTranslation} from './translation-controls.mjs'

/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./collect-source-text.mjs').IndexedOccurrence} IndexedOccurrence */
/** @typedef {import('./collect-source-text.mjs').SourceInventoryItem} SourceInventoryItem */
/** @typedef {import('../../src/lib/extensions/types.js').ExtensionManifest} ExtensionManifest */
/** @typedef {Pick<ExtensionManifest, 'id' | 'version'> & {digest?: string}} PackageIdentity */
/** @typedef {PackageIdentity & Pick<ExtensionManifest, 'name' | 'description' | 'dependencies'> & {url: string; digest: string; archived?: boolean}} CatalogEntry */
/** @typedef {SourceInventoryItem & {entry: PackageIdentity; rule: NonNullable<ExtensionManifest['rulePacks']>[number]}} RuleInput */
/** @typedef {Record<string, string>} CopyFields */
/** @typedef {{id: string; version: string; manifestHash: string; fields: CopyFields; defaults: CopyFields; connectorTitles: CopyFields}} ManifestCopy */

const output = 'src/i18n/reference-plugin-copy.json'
const manifestPath = 'docs/roadmap/internationalization-reference-plugin-manifest.json'
const locales = ['zh-CN','en','fr','de','it','es']
/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const schemaSource=path.resolve(import.meta.dirname,'../../src/lib/extensions/schema.ts')
/** @type {Promise<typeof import('../../src/lib/extensions/schema.js')> | undefined} */
let schemaModule
/** @type {Promise<typeof import('../../src/lib/ttrpg/rule-pack.js')> | undefined} */
let ruleModule
async function originalRuleValidator() {
  if (!ruleModule) {
    const result=await build({entryPoints:[path.resolve(import.meta.dirname,'../../src/lib/ttrpg/rule-pack.ts')],bundle:true,write:false,platform:'node',format:'esm'})
    ruleModule=import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))
  }
  return ruleModule
}
async function originalSchemaValidator() {
  if (!schemaModule) {
    const result=await build({entryPoints:[schemaSource],bundle:true,write:false,platform:'node',format:'esm'})
    schemaModule=import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))
  }
  return schemaModule
}
/** @param {string} pointer */
const displayField = pointer => /^\/(?:name|description)$/.test(pointer)
  || /^\/(?:views\/\d+\/title|aiTasks\/\d+\/(?:title|instruction)|flows\/\d+\/name|worldSemantics\/\d+\/title|rulePacks\/\d+\/title|connectors\/\d+\/title)$/.test(pointer)
  || /^\/schemas\/[^/]+\/schema\/(?:.*\/)?description$/.test(pointer)
/** @param {string} pointer */
const ruleTextField = pointer => /^\/(?:title|description|license\/(?:name|attribution)|advancement\/currencyName)$/.test(pointer)
  || /^\/(?:attributes|derivedStats|resources|conditions|actions|items)\/\d+\/(?:name|description)$/.test(pointer)
  || /^\/(?:diceModels|checks)\/\d+\/name$/.test(pointer)
  || /^\/characterSheetUi\/sections\/\d+\/title$/.test(pointer)
  || /^\/compendium\/\d+\/(?:title|body)$/.test(pointer)

/** @template T @param {T | null | undefined} value @param {string} message @returns {T} */
function required(value, message) {
  if (value === null || value === undefined) throw Error(message)
  return value
}

/** @param {JSZip} archive @param {string} name */
function zipFile(archive, name) {
  return required(archive.file(name), 'I18N_REFERENCE_PLUGIN_MEMBER_MISSING:' + name)
}

/** @param {unknown} value @param {string} pointer */
function property(value, pointer) {
  const names=pointer.split('/').slice(1).map(name=>name.replace(/~1/g,'/').replace(/~0/g,'~'))
  const key=names.pop()
  if (key === undefined) throw Error('I18N_REFERENCE_PLUGIN_POINTER_INVALID:' + pointer)
  function object(/** @type {unknown} */ candidate) {
    if (!candidate || typeof candidate !== 'object') throw Error('I18N_REFERENCE_PLUGIN_POINTER_INVALID:' + pointer)
    return /** @type {Record<string, unknown>} */ (candidate)
  }
  let parent=object(value)
  for(const name of names) parent=object(parent[name])
  return {parent,key}
}

/** @param {string} root */
export function referencePluginCopyKeys(root) {
  const file = path.join(root, output)
  if (!fs.existsSync(file)) return []
  const data = /** @type {{schema: string; resourceKeys?: string[]; manifests: ManifestCopy[]}} */ (JSON.parse(fs.readFileSync(file,'utf8')))
  if (data.schema !== 'storyforge.i18n.reference-plugin-copy.v1') throw Error('I18N_REFERENCE_PLUGIN_PROJECTION_INVALID')
  return data.resourceKeys ?? [...new Set(data.manifests.flatMap(entry => [...Object.values(entry.fields),...Object.values(entry.defaults??{})]))].sort()
}

/** Exact project-shipped manifests only. No installed/user data is inspected,
 * and raw manifests, package bytes, schemas and author values are never changed. @param {string} root */
export async function projectReferencePlugins(root, write = false) {
  const table = /** @type {TranslationTable} */ (JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8')))
  const resources = new Map(projectResourceRows(table).map(entry => [entry.key,entry]))
  /** @param {IndexedOccurrence} occurrence @param {unknown} original */
  function bind(occurrence, original) {
    const pointer=required(occurrence.pointer, 'I18N_REFERENCE_PLUGIN_POINTER_MISSING')
    const {parent,key:field}=property(original,pointer), text=parent[field]
    if (typeof text !== 'string') throw Error('I18N_REFERENCE_PLUGIN_SOURCE_TEXT_INVALID:' + pointer)
    const candidates=[occurrence.lookupKey,...occurrence.references.filter(([catalog])=>catalog==='domain:project-source').map(([,key])=>key),
      '/source_'+sha(text.replaceAll('{','{{').replaceAll('}','}}')).slice(0,24)]
    const sourceLocale=occurrence.sourceLanguage??'zh-CN',column=locales.indexOf(sourceLocale)+2
    for (const key of candidates) {
      if (!key) continue
      const entry=resources.get(key)
      if (!entry || messageParameters(entry.source).length || sha(formatMessage(sourceLocale,key,entry.row[column],{}))!==occurrence.textHash) continue
      for (const [index,locale] of locales.entries()) {
        const value=entry.row[index+2]
        if (typeof value !== 'string' || messageParameters(value).length || locale!==entry.sourceLocale
          && !validateSourceTranslation(entry.source,value,{targetLocale:locale}).valid) throw Error('I18N_REFERENCE_PLUGIN_TRANSLATION_CHANGED')
      }
      return key
    }
    throw Error('I18N_REFERENCE_PLUGIN_RESOURCE_MISSING:'+occurrence.pointer)
  }
  const catalogPath = 'public/workshop/catalog.json'
  const catalogBytes = fs.readFileSync(path.join(root,catalogPath))
  const catalog = /** @type {{entries: CatalogEntry[]}} */ (JSON.parse(catalogBytes.toString('utf8')))
  const retiredFile=path.join(root,'tools/plugin-sdk/reference-retirements.json')
  /** @type {Omit<CatalogEntry, 'url' | 'archived'>[]} */
  const retired=fs.existsSync(retiredFile)?JSON.parse(fs.readFileSync(retiredFile,'utf8')).entries:[]
  const archived=retired.map(entry=>({...entry,url:`packages/${entry.id}-${entry.version}.sfplugin`,archived:true}))
  const sources = [], inputs = [], texts = new Map(), knownIds = new Set()
  /** @type {RuleInput[]} */
  const assetInputs=[]
  /** @type {Map<string, string>} */
  const assetTexts=new Map()
  for (const folder of fs.readdirSync(path.join(root,'examples/plugins'),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    if (folder.isSymbolicLink()) throw Error('I18N_REFERENCE_PLUGIN_SOURCE_UNSAFE')
    if (!folder.isDirectory()) continue
    const file = `examples/plugins/${folder.name}/manifest.json`, text = fs.readFileSync(path.join(root,file),'utf8')
    const manifest = /** @type {ExtensionManifest} */ (JSON.parse(text))
    knownIds.add(manifest.id); texts.set(file,text); sources.push({path:file,sha256:sha(text)})
    for(const rule of manifest.rulePacks??[]){
      if(!/^assets\/[a-zA-Z0-9./_-]+\.json$/.test(rule.asset)||rule.asset.split('/').includes('..'))throw Error('I18N_REFERENCE_PLUGIN_PACKAGE_UNSAFE')
      const assetFile=`examples/plugins/${folder.name}/${rule.asset}`,assetText=fs.readFileSync(path.join(root,assetFile),'utf8')
      assetTexts.set(assetFile,assetText);assetInputs.push({path:assetFile,status:'text-scanned',area:'reference-rule-assets',sha256:sha(assetText),han:findHan(assetText),entry:{id:manifest.id,version:manifest.version},rule})
      sources.push({path:assetFile,sha256:sha(assetText)})
    }
  }
  const packages = [], bundleKeys = new Set()
  for (const entry of [...catalog.entries.filter(entry=>knownIds.has(entry.id)),...archived]) {
    if (!/^packages\/[a-zA-Z0-9.-]+\.sfplugin$/.test(entry.url)) throw Error('I18N_REFERENCE_PLUGIN_PACKAGE_UNSAFE')
    const file = 'public/workshop/'+entry.url, bytes = fs.readFileSync(path.join(root,file))
    if (sha(bytes)!==entry.digest) throw Error('I18N_REFERENCE_PLUGIN_PACKAGE_CHANGED')
    const zip = await JSZip.loadAsync(bytes), text = await zipFile(zip,'manifest.json').async('string')
    const manifest = /** @type {ExtensionManifest} */ (JSON.parse(text))
    if (manifest.id!==entry.id || manifest.version!==entry.version || !entry.archived && (manifest.name!==entry.name || manifest.description!==entry.description
      || messageCatalogSourceHash(manifest.dependencies)!==messageCatalogSourceHash(entry.dependencies))) throw Error('I18N_REFERENCE_PLUGIN_CATALOG_CHANGED')
    texts.set(file+'!/manifest.json',text)
    sources.push({path:file,sha256:sha(bytes),member:'manifest.json',memberSha256:sha(text)})
    packages.push({entry,manifest})
    if (!entry.archived) for (const rule of manifest.rulePacks??[]) {
      const text=await zipFile(zip,rule.asset).async('string'),file='public/workshop/'+entry.url+'!/'+rule.asset
      assetTexts.set(file,text);assetInputs.push({path:file,status:'text-scanned',area:'reference-rule-assets',sha256:sha(text),han:findHan(text),entry,rule})
      sources.push({path:'public/workshop/'+entry.url,sha256:entry.digest,member:rule.asset,memberSha256:sha(text)})
    }
    if (manifest.entry) {
      const code = await zipFile(zip,manifest.entry).async('string')
      const tree = ts.createSourceFile(manifest.entry,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS)
      if (!('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length) throw Error('I18N_REFERENCE_PLUGIN_BUNDLE_SYNTAX')
      /** @param {ts.Node} node */
      const visit = node => {if(ts.isStringLiteralLike(node) && /^\/source_[a-f0-9]{24}$/.test(node.text)) bundleKeys.add(node.text);ts.forEachChild(node,visit)}
      visit(tree)
    }
  }
  for (const [file,text] of texts) inputs.push({path:file,status:'text-scanned',area:'reference-plugins',sha256:sha(text),han:findHan(text)})
  const audit = collectRepositorySource({table,files:inputs,includeEnglish:true,readFile:file=>texts.get(file)})
  /** @type {Map<string, ManifestCopy>} */
  const manifests = new Map()
  /** @type {Map<string, ExtensionManifest>} */
  const originals = new Map()
  /** @type {{path:string;pointer:string;textHash:string;key:string}[]} */
  const origins = []
  /** @type {Set<string>} */
  const keys = new Set()
  for (const file of audit.indexed) {
    if (file.parseErrors || file.uncollectedHanSpans.length) throw Error('I18N_REFERENCE_PLUGIN_SOURCE_INCOMPLETE')
    const original = /** @type {ExtensionManifest} */ (JSON.parse(texts.get(file.path)))
    /** @type {CopyFields} */
    const fields = {}
    /** @type {CopyFields} */
    const defaults = {}
    for (const occurrence of file.occurrences.filter(occurrence=>displayField(occurrence.pointer??'') || /^\/content\/\d+\/payload\//.test(occurrence.pointer??''))) {
      const pointer=required(occurrence.pointer, 'I18N_REFERENCE_PLUGIN_POINTER_MISSING')
      const key = bind(occurrence,original)
      const target=displayField(pointer) ? fields : defaults
      target[pointer]=key; keys.add(key)
      origins.push({path:file.path,pointer,textHash:required(occurrence.textHash,'I18N_REFERENCE_PLUGIN_ORIGIN_MISSING'),key})
    }
    const manifestHash = messageCatalogSourceHash(original)
    const connectorTitles = Object.fromEntries((original.connectors??[]).flatMap((connector,index)=>
      fields[`/connectors/${index}/title`] ? [[messageCatalogSourceHash(connector),fields[`/connectors/${index}/title`]]] : []))
    const value = {id:original.id,version:original.version,manifestHash,fields,defaults,connectorTitles}
    if (manifests.has(manifestHash) && JSON.stringify(manifests.get(manifestHash))!==JSON.stringify(value)) throw Error('I18N_REFERENCE_PLUGIN_ORIGIN_AMBIGUOUS')
    manifests.set(manifestHash,value)
    originals.set(manifestHash,original)
  }
  /** @param {unknown} data @param {CopyFields} fields @param {string} locale @param {number} index */
  function paintFields(data,fields,locale,index) {
    for(const[pointer,key]of Object.entries(fields)){
      const {parent,key:field}=property(data,pointer)
      const row=required(resources.get(key),'I18N_REFERENCE_PLUGIN_RESOURCE_MISSING:' + key).row
      parent[field]=formatMessage(locale,key,row[index+2],{})
    }
  }
  const ruleAssets=[], ruleOrigins=[]
  if (assetInputs.length) {
    const audit=collectRepositorySource({table,files:assetInputs,includeEnglish:true,readFile:file=>assetTexts.get(file)})
    const {parseRulePackV1,runRulePackFixturesV1}=await originalRuleValidator()
    for (const file of audit.indexed) {
      if(file.parseErrors||file.uncollectedHanSpans.length)throw Error('I18N_REFERENCE_RULE_SOURCE_INCOMPLETE')
      const input=required(assetInputs.find(input=>input.path===file.path),'I18N_REFERENCE_RULE_SOURCE_INCOMPLETE')
      const raw=JSON.parse(required(assetTexts.get(file.path),'I18N_REFERENCE_RULE_SOURCE_INCOMPLETE')),rulePack=parseRulePackV1(raw)
      if(rulePack.ruleSystemId!==input.entry.id+'.'+input.rule.id||rulePack.ruleSystemVersion!==input.entry.version)throw Error('I18N_REFERENCE_RULE_VERSION_MISMATCH')
      /** @type {CopyFields} */
      const fields={}
      for(const occurrence of file.occurrences){
        const {pointer}=occurrence
        if(!pointer || !ruleTextField(pointer))throw Error('I18N_REFERENCE_RULE_TEXT_UNCLASSIFIED')
        const key=bind(occurrence,raw)
        fields[pointer]=key
        keys.add(key)
        ruleOrigins.push({path:file.path,pointer,textHash:occurrence.textHash,key})
      }
      for(const[index,locale]of locales.entries()){
        const native=structuredClone(raw)
        paintFields(native,fields,locale,index)
        runRulePackFixturesV1(parseRulePackV1(native))
      }
      if(input.entry.digest)ruleAssets.push({pluginId:input.entry.id,digest:input.entry.digest,asset:input.rule.asset,sourceHash:messageCatalogSourceHash(raw),fields})
    }
  }
  const entries = packages.filter(({entry})=>!entry.archived).map(({entry,manifest})=>({pluginId:entry.id,digest:entry.digest,identityHash:messageCatalogSourceHash({...entry,url:undefined}),
    manifestHash:messageCatalogSourceHash(manifest)})).sort((a,b)=>a.identityHash.localeCompare(b.identityHash,'en'))
  // WorkshopPage displays the localized manifest fields for an exact catalog
  // identity. Bind only the two leaves selected by localizeReferenceCatalogEntry.
  if (entries.length) sources.push({path:catalogPath,sha256:sha(catalogBytes)})
  for (const [index, entry] of catalog.entries.entries()) {
    if (!knownIds.has(entry.id)) continue
    const identity = messageCatalogSourceHash({...entry,url:undefined})
    const matches = entries.filter(link=>link.identityHash===identity)
    if (matches.length!==1 || matches[0].digest!==entry.digest || matches[0].pluginId!==entry.id) {
      throw Error('I18N_REFERENCE_PLUGIN_CATALOG_IDENTITY_INVALID')
    }
    const projected = required(manifests.get(matches[0].manifestHash),'I18N_REFERENCE_PLUGIN_ORIGIN_MISSING')
    for (const field of /** @type {const} */ (['name','description'])) {
      const key = projected.fields['/'+field]
      const origin = origins.find(item=>item.path==='public/workshop/'+entry.url+'!/manifest.json' && item.pointer==='/'+field)
      if (!key || !origin || origin.key!==key || typeof entry[field]!=='string' || sha(entry[field])!==origin.textHash) {
        throw Error('I18N_REFERENCE_PLUGIN_CATALOG_CHANGED')
      }
      origins.push({path:catalogPath,pointer:'/entries/'+index+'/'+field,textHash:origin.textHash,key})
    }
  }
  // Keep resource availability for retained reference versions even after a
  // current example changes its copy. This does not claim bundle source coverage.
  const resourceKeys=[...new Set([...keys,...bundleKeys])].sort()
  for (const key of resourceKeys) {
    const entry=resources.get(key)
    if (!entry) throw Error('I18N_REFERENCE_PLUGIN_BUNDLE_RESOURCE_MISSING')
    const parameters=JSON.stringify(messageParameters(entry.source))
    for (const [index,locale] of locales.entries()) {
      const value=entry.row[index+2]
      if (typeof value!=='string' || !value.trim() || JSON.stringify(messageParameters(value))!==parameters
        || index && !validateSourceTranslation(entry.source,value,{targetLocale:locale}).valid) throw Error('I18N_REFERENCE_PLUGIN_BUNDLE_TRANSLATION_CHANGED')
    }
  }
  const data = {schema:'storyforge.i18n.reference-plugin-copy.v1',manifests:[...manifests.values()].sort((a,b)=>a.manifestHash.localeCompare(b.manifestHash,'en')),catalogEntries:entries,ruleAssets,resourceKeys}
  /** @type {typeof import('../../src/lib/extensions/schema.js').validateData} */
  const validateData=(await originalSchemaValidator()).validateData
  let seedPayloadChecks=0
  for (const source of data.manifests) for (const [index,locale] of locales.entries()) {
    if (!Object.keys(source.defaults).length) continue
    const original=required(originals.get(source.manifestHash),'I18N_REFERENCE_PLUGIN_ORIGIN_MISSING')
    const native=structuredClone(original)
    paintFields(native,source.defaults,locale,index)
    for (const content of native.content??[]) {validateData(original.schemas[content.schemaId].schema,content.payload);seedPayloadChecks++}
  }
  const proof = {schema:'storyforge.i18n.reference-plugin-origins.v1',generator:'scripts/i18n/project-reference-plugins.mjs',
    generatorSha256:sha(fs.readFileSync(fileURLToPath(import.meta.url))),sources,origins,
    resourceHash:messageCatalogSourceHash(resourceKeys.map(key=>required(resources.get(key),'I18N_REFERENCE_PLUGIN_BUNDLE_RESOURCE_MISSING').row)),
    keys:[...keys].sort(),bundleResourceKeys:[...bundleKeys].sort(),allLocalesValidated:true,authorContentInspected:false,
    ruleOrigins,retiredReferenceVersions:retired,
    seedPayloadValidation:{source:'src/lib/extensions/schema.ts',sha256:sha(fs.readFileSync(schemaSource)),checks:seedPayloadChecks},
    excluded:['Existing authored records;machine fields,ids,permissions,URLs and enum values.'],wholeProjectAccepted:false}
  const changes = []
  for (const [file,value] of /** @type {const} */ ([[output,data],[manifestPath,proof]])) {
    const bytes = JSON.stringify(value,null,2)+'\n', absolute = path.join(root,file)
    if (!fs.existsSync(absolute) || fs.readFileSync(absolute,'utf8')!==bytes) {changes.push(file); if (write) fs.writeFileSync(absolute,bytes)}
  }
  return {manifests:data.manifests.length,catalogEntries:entries.length,origins:origins.length,keys:keys.size,changedFiles:changes}
}

if (process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  if (!['--write','--check'].includes(process.argv[2])) throw Error('I18N_REFERENCE_PLUGIN_MODE_INVALID')
  const report = await projectReferencePlugins(path.resolve(import.meta.dirname,'../..'),process.argv[2]==='--write')
  console.log(JSON.stringify(report))
  if (process.argv[2]==='--check' && report.changedFiles.length) process.exitCode=1
}
