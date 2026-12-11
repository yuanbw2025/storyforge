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

const output = 'src/i18n/reference-plugin-copy.json'
const manifestPath = 'docs/roadmap/internationalization-reference-plugin-manifest.json'
const locales = ['zh-CN','en','fr','de','it','es']
const sha = value => createHash('sha256').update(value).digest('hex')
const schemaSource=path.resolve(import.meta.dirname,'../../src/lib/extensions/schema.ts')
let schemaModule
async function originalSchemaValidator() {
  if (!schemaModule) {
    const result=await build({entryPoints:[schemaSource],bundle:true,write:false,platform:'node',format:'esm'})
    schemaModule=import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))
  }
  return schemaModule
}
const displayField = pointer => /^\/(?:name|description)$/.test(pointer)
  || /^\/(?:views\/\d+\/title|aiTasks\/\d+\/(?:title|instruction)|flows\/\d+\/name|worldSemantics\/\d+\/title|rulePacks\/\d+\/title|connectors\/\d+\/title)$/.test(pointer)
  || /^\/schemas\/[^/]+\/schema\/(?:.*\/)?description$/.test(pointer)

export function referencePluginCopyKeys(root) {
  const file = path.join(root, output)
  if (!fs.existsSync(file)) return []
  const data = JSON.parse(fs.readFileSync(file,'utf8'))
  if (data.schema !== 'storyforge.i18n.reference-plugin-copy.v1') throw Error('I18N_REFERENCE_PLUGIN_PROJECTION_INVALID')
  return data.resourceKeys ?? [...new Set(data.manifests.flatMap(entry => [...Object.values(entry.fields),...Object.values(entry.defaults??{})]))].sort()
}

/** Exact project-shipped manifests only. No installed/user data is inspected,
 * and raw manifests, package bytes, schemas and author values are never changed. */
export async function projectReferencePlugins(root, write = false) {
  const table = JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
  const resources = new Map(projectResourceRows(table).map(entry => [entry.key,entry]))
  const catalog = JSON.parse(fs.readFileSync(path.join(root,'public/workshop/catalog.json'),'utf8'))
  const sources = [], inputs = [], texts = new Map(), knownIds = new Set()
  for (const folder of fs.readdirSync(path.join(root,'examples/plugins'),{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name,'en'))) {
    if (folder.isSymbolicLink()) throw Error('I18N_REFERENCE_PLUGIN_SOURCE_UNSAFE')
    if (!folder.isDirectory()) continue
    const file = `examples/plugins/${folder.name}/manifest.json`, text = fs.readFileSync(path.join(root,file),'utf8')
    const manifest = JSON.parse(text)
    knownIds.add(manifest.id); texts.set(file,text); sources.push({path:file,sha256:sha(text)})
  }
  const packages = [], bundleKeys = new Set()
  for (const entry of catalog.entries.filter(entry=>knownIds.has(entry.id))) {
    if (!/^packages\/[a-zA-Z0-9.-]+\.sfplugin$/.test(entry.url)) throw Error('I18N_REFERENCE_PLUGIN_PACKAGE_UNSAFE')
    const file = 'public/workshop/'+entry.url, bytes = fs.readFileSync(path.join(root,file))
    if (sha(bytes)!==entry.digest) throw Error('I18N_REFERENCE_PLUGIN_PACKAGE_CHANGED')
    const zip = await JSZip.loadAsync(bytes), text = await zip.file('manifest.json').async('string'), manifest = JSON.parse(text)
    if (manifest.id!==entry.id || manifest.version!==entry.version || manifest.name!==entry.name || manifest.description!==entry.description
      || messageCatalogSourceHash(manifest.dependencies)!==messageCatalogSourceHash(entry.dependencies)) throw Error('I18N_REFERENCE_PLUGIN_CATALOG_CHANGED')
    texts.set(file+'!/manifest.json',text)
    sources.push({path:file,sha256:sha(bytes),member:'manifest.json',memberSha256:sha(text)})
    packages.push({entry,manifest})
    if (manifest.entry) {
      const code = await zip.file(manifest.entry).async('string')
      const tree = ts.createSourceFile(manifest.entry,code,ts.ScriptTarget.Latest,true,ts.ScriptKind.JS)
      if (tree.parseDiagnostics.length) throw Error('I18N_REFERENCE_PLUGIN_BUNDLE_SYNTAX')
      const visit = node => {if(ts.isStringLiteralLike(node) && /^\/source_[a-f0-9]{24}$/.test(node.text)) bundleKeys.add(node.text);ts.forEachChild(node,visit)}
      visit(tree)
    }
  }
  for (const [file,text] of texts) inputs.push({path:file,status:'text-scanned',area:'reference-plugins',sha256:sha(text),han:findHan(text)})
  const audit = collectRepositorySource({table,files:inputs,includeEnglish:true,readFile:file=>texts.get(file)})
  const manifests = new Map(), originals = new Map(), origins = [], keys = new Set()
  for (const file of audit.indexed) {
    if (file.parseErrors || file.uncollectedHanSpans.length) throw Error('I18N_REFERENCE_PLUGIN_SOURCE_INCOMPLETE')
    const original = JSON.parse(texts.get(file.path)), fields = {}, defaults = {}
    for (const occurrence of file.occurrences.filter(occurrence=>displayField(occurrence.pointer??'') || /^\/content\/\d+\/payload\//.test(occurrence.pointer??''))) {
      const key = occurrence.lookupKey ?? occurrence.references.find(([catalog])=>catalog==='domain:project-source')?.[1]
      const entry = resources.get(key)
      if (!entry || messageParameters(entry.source).length || sha(formatMessage('zh-CN',key,entry.source,{}))!==occurrence.textHash) throw Error('I18N_REFERENCE_PLUGIN_RESOURCE_MISSING:'+file.path+':'+occurrence.pointer)
      for (const [index,locale] of locales.entries()) {
        if (messageParameters(entry.row[index+2]).length || index && !validateSourceTranslation(entry.source,entry.row[index+2],{targetLocale:locale}).valid) throw Error('I18N_REFERENCE_PLUGIN_TRANSLATION_CHANGED')
      }
      const target=displayField(occurrence.pointer) ? fields : defaults
      target[occurrence.pointer]=key; keys.add(key)
      origins.push({path:file.path,pointer:occurrence.pointer,textHash:occurrence.textHash,key})
    }
    const manifestHash = messageCatalogSourceHash(original)
    const connectorTitles = Object.fromEntries((original.connectors??[]).flatMap((connector,index)=>
      fields[`/connectors/${index}/title`] ? [[messageCatalogSourceHash(connector),fields[`/connectors/${index}/title`]]] : []))
    const value = {id:original.id,version:original.version,manifestHash,fields,defaults,connectorTitles}
    if (manifests.has(manifestHash) && JSON.stringify(manifests.get(manifestHash))!==JSON.stringify(value)) throw Error('I18N_REFERENCE_PLUGIN_ORIGIN_AMBIGUOUS')
    manifests.set(manifestHash,value)
    originals.set(manifestHash,original)
  }
  const entries = packages.map(({entry,manifest})=>({pluginId:entry.id,digest:entry.digest,identityHash:messageCatalogSourceHash({...entry,url:undefined}),
    manifestHash:messageCatalogSourceHash(manifest)})).sort((a,b)=>a.identityHash.localeCompare(b.identityHash,'en'))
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
  const data = {schema:'storyforge.i18n.reference-plugin-copy.v1',manifests:[...manifests.values()].sort((a,b)=>a.manifestHash.localeCompare(b.manifestHash,'en')),catalogEntries:entries,resourceKeys}
  const {validateData}=await originalSchemaValidator()
  let seedPayloadChecks=0
  for (const source of data.manifests) for (const [index,locale] of locales.entries()) {
    if (!Object.keys(source.defaults).length) continue
    const original=originals.get(source.manifestHash), native=structuredClone(original)
    for (const [pointer,key] of Object.entries(source.defaults)) {
      const names=pointer.split('/').slice(1).map(name=>name.replace(/~1/g,'/').replace(/~0/g,'~'))
      let parent=native;for(const name of names.slice(0,-1))parent=parent[name]
      parent[names[names.length-1]]=formatMessage(locale,key,resources.get(key).row[index+2],{})
    }
    for (const content of native.content??[]) {validateData(original.schemas[content.schemaId].schema,content.payload);seedPayloadChecks++}
  }
  const proof = {schema:'storyforge.i18n.reference-plugin-origins.v1',generator:'scripts/i18n/project-reference-plugins.mjs',
    generatorSha256:sha(fs.readFileSync(fileURLToPath(import.meta.url))),sources,origins,
    resourceHash:messageCatalogSourceHash(resourceKeys.map(key=>resources.get(key).row)),
    keys:[...keys].sort(),bundleResourceKeys:[...bundleKeys].sort(),allLocalesValidated:true,authorContentInspected:false,
    seedPayloadValidation:{source:'src/lib/extensions/schema.ts',sha256:sha(fs.readFileSync(schemaSource)),checks:seedPayloadChecks},
    excluded:['Existing authored records and rule assets;machine fields,ids,permissions,URLs and enum values.'],wholeProjectAccepted:false}
  const changes = []
  for (const [file,value] of [[output,data],[manifestPath,proof]]) {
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
