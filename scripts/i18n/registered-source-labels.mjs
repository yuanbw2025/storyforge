import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {projectResourceRows} from './registered-project-copy.mjs'
import {formatMessage, messageParameters} from '../../src/i18n/message-contract.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {validateSourceTranslation} from './translation-controls.mjs'

const registryFile='src/lib/registry/context-sources.ts'
const readerFile='src/i18n/registered-context.ts'
const outputFile='src/i18n/registered-source-labels.generated.ts'
const proofFile='docs/roadmap/internationalization-source-label-manifest.json'
const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {{sourceKey: string; sourceHash: string;
 * origin: {start: number; end: number; line: number; textHash: string};
 * reference?: [string, string]; existingReader?: true; resourceKey?: string; resourceSourceHash?: string; key?: string}} SourceLabel */
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')

/** Exact metadata only: no application imports, source reads, user records or models execute.
 * @param {string} source @param {string} reader @param {TranslationTable} table */
export function registeredSourceLabelPlan(source, reader, table) {
  const tree=ts.createSourceFile(registryFile,source,ts.ScriptTarget.Latest,true)
  const presentation=ts.createSourceFile(readerFile,reader,ts.ScriptTarget.Latest,true)
  if([tree,presentation].some(file=>!('parseDiagnostics' in file)||!Array.isArray(file.parseDiagnostics)
    ||file.parseDiagnostics.length))throw Error('I18N_SOURCE_LABEL_SYNTAX')
  const initializer=tree.statements.filter(ts.isVariableStatement).flatMap(s=>s.declarationList.declarations)
    .find(d=>ts.isIdentifier(d.name)&&d.name.text==='CONTEXT_SOURCES')?.initializer
  if(!initializer||!ts.isArrayLiteralExpression(initializer))throw Error('I18N_SOURCE_LABEL_REGISTRY_SHAPE')
  const render=presentation.statements.filter(ts.isFunctionDeclaration).find(s=>s.name?.text==='registeredContextSourceLabel')
  if(!render?.body)throw Error('I18N_SOURCE_LABEL_READER_MISSING')
  const switches=render.body.statements.filter(ts.isSwitchStatement)
  if(switches.length!==1)throw Error('I18N_SOURCE_LABEL_READER_SHAPE')
  /** @type {Map<string, {reference?: [string, string]; resourceKey?: string}>} */
  const handled=new Map()
  for(const clause of switches[0].caseBlock.clauses)if(ts.isCaseClause(clause)){
    if(!ts.isStringLiteralLike(clause.expression)||handled.has(clause.expression.text)
      ||clause.statements.length!==1||!ts.isReturnStatement(clause.statements[0]))throw Error('I18N_SOURCE_LABEL_READER_SHAPE')
    const value=clause.statements[0].expression
    /** @type {[string, string] | undefined} */
    let reference
    let resourceKey
    if(value&&ts.isCallExpression(value)&&value.arguments.length===1&&ts.isStringLiteralLike(value.arguments[0])){
      const name=value.arguments[0].text,callee=value.expression
      if(ts.isIdentifier(callee)&&callee.text==='t')reference=['domain:registered-context','/'+name]
      else if(ts.isCallExpression(callee)&&ts.isIdentifier(callee.expression)&&callee.expression.text==='outlineRulesGenerationTranslator')reference=['domain:outline-rules-generation','/'+name]
      else if(ts.isPropertyAccessExpression(callee)&&callee.name.text==='text'&&ts.isCallExpression(callee.expression)
        &&ts.isIdentifier(callee.expression.expression)&&callee.expression.expression.text==='projectCopyTranslator')resourceKey=name
    }
    if(!reference&&!resourceKey)throw Error('I18N_SOURCE_LABEL_READER_SHAPE')
    handled.set(clause.expression.text,{reference,resourceKey})
  }
  /** @type {Map<string, ProjectResourceRow[]>} */
  const rowsByText=new Map()
  /** @type {SourceLabel[]} */
  const entries=[]
  const ids=new Set()
  const resourceRows=projectResourceRows(table)
  /** @param {ProjectResourceRow | undefined} row @param {string} key */
  const assertTranslation=(row,key)=>{
    if(!row)throw Error('I18N_SOURCE_LABEL_READER_RESOURCE_MISSING:'+key)
    for(const[i,locale]of locales.entries()){
      const text=row.row[i+2]
      if(typeof text!=='string'||!text.trim()||messageParameters(text).length
        ||locale!=='zh-CN'&&(!validateSourceTranslation(row.source,text,{targetLocale:locale}).valid||/\p{Script=Han}/u.test(text)))throw Error('I18N_SOURCE_LABEL_TRANSLATION_INVALID:'+key)
    }
    return row
  }
  for(const row of resourceRows){
    try{
      if(messageParameters(row.source).length)continue
      const original=row.row[2]
      if(typeof original!=='string')continue
      const text=formatMessage('zh-CN',row.key,original,{})
      const matches=rowsByText.get(text)??[]
      matches.push(row)
      rowsByText.set(text,matches)
    }catch{ /* Structured templates are not metadata labels. */ }
  }
  for(const object of initializer.elements){
    if(!ts.isObjectLiteralExpression(object)||object.properties.some(ts.isSpreadAssignment))throw Error('I18N_SOURCE_LABEL_REGISTRY_SHAPE')
    /** @param {string} name */
    const property=name=>{
      const found=object.properties.filter(ts.isPropertyAssignment)
        .filter(p=>p.name.getText(tree).replace(/^["']|["']$/g,'')===name)
      if(found.length!==1||!ts.isStringLiteralLike(found[0].initializer)||!found[0].initializer.text.trim())throw Error('I18N_SOURCE_LABEL_REGISTRY_SHAPE')
      return found[0].initializer
    }
    const key=property('key'),label=property('label');if(ids.has(key.text))throw Error('I18N_SOURCE_LABEL_DUPLICATE');ids.add(key.text)
    /** @type {SourceLabel} */
    const entry={sourceKey:key.text,sourceHash:messageCatalogSourceHash(label.text),origin:{start:label.getStart(tree),end:label.end,line:tree.getLineAndCharacterOfPosition(label.getStart(tree)).line+1,textHash:sha(label.text)}}
    const current=handled.get(key.text)
    if(current){
      const row=assertTranslation(resourceRows.find(r=>current.reference?JSON.stringify(r.reference)===JSON.stringify(current.reference):r.key===current.resourceKey),key.text)
      entry.existingReader=true
      entry.resourceKey=row.key
      entry.reference=row.reference??['domain:project-source',row.key]
      entry.resourceSourceHash=messageCatalogSourceHash(row.source)
    }
    else{
      const choices=rowsByText.get(label.text)??[]
      const variants=new Set(choices.map(r=>JSON.stringify(r.row.slice(2))))
      const direct='/source_'+sha(label.text.replaceAll('{','{{').replaceAll('}','}}')).slice(0,24)
      const chosen=choices.find(r=>r.reference?.[0]==='domain:registered-context')
        ??choices.find(r=>r.reference?.[0]==='domain:node-workspace'&&r.reference[1]==='/source_'+key.text)
        ??choices.find(r=>r.key===direct)??(variants.size===1?choices[0]:undefined)
      if(!chosen)throw Error('I18N_SOURCE_LABEL_RESOURCE_AMBIGUOUS:'+key.text)
      assertTranslation(chosen,key.text)
      entry.key=chosen.key;entry.reference=chosen.reference??['domain:project-source',chosen.key]
    }
    entries.push(entry)
  }
  if([...handled.keys()].some(id=>!ids.has(id)))throw Error('I18N_SOURCE_LABEL_OBSOLETE_READER')
  return entries
}

/** @param {readonly SourceLabel[]} entries */
export function registeredSourceLabelModule(entries) {
  return `// Generated from CONTEXT_SOURCES and the one master translation table. Do not edit.
import { CONTEXT_SOURCE_BY_KEY } from '../lib/registry/context-sources'
import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

type Label = { sourceHash: string; read?: (locale: LangCode) => string }
const labels = new Map<string, Label>([
${entries.map(e=>`  [${JSON.stringify(e.sourceKey)}, { sourceHash: ${JSON.stringify(e.sourceHash)}${e.key?`, read: locale => readPreparedProjectCopy(locale).text(${JSON.stringify(e.key)})`:''} }],`).join('\n')}
])

/** Registry metadata only; no authored title or source body is passed here. */
export function hasRegisteredSourceLabelV1(key: string): boolean {
  const entry = labels.get(key)
  if (!entry) return false
  const current = CONTEXT_SOURCE_BY_KEY.get(key)
  if (!current || messageCatalogSourceHash(current.label) !== entry.sourceHash) throw new MessageContractError('I18N_REGISTERED_SOURCE_LABEL_CHANGED', '', key)
  return true
}
export function registeredSourceLabelTextV1(locale: LangCode, key: string): string {
  if (!hasRegisteredSourceLabelV1(key)) throw new MessageContractError('I18N_REGISTERED_SOURCE_LABEL_UNKNOWN', locale, key)
  const read = labels.get(key)!.read
  if (!read) throw new MessageContractError('I18N_REGISTERED_SOURCE_LABEL_READER_MISSING', locale, key)
  return read(locale)
}
`
}

/** @param {string} root */
export function projectRegisteredSourceLabels(root, write=false) {
  const source=fs.readFileSync(path.join(root,registryFile),'utf8'),reader=fs.readFileSync(path.join(root,readerFile),'utf8')
  const table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
  const entries=registeredSourceLabelPlan(source,reader,table),module=registeredSourceLabelModule(entries)
  const proof={schema:'storyforge.i18n.registered-source-labels.v1',sources:[{path:registryFile,sha256:sha(source)},{path:readerFile,sha256:sha(reader)}],generatorHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),runtime:{path:outputFile,sha256:sha(module)},entries,locales,wholeProjectAccepted:false}
  const changed=[]
  for(const[file,text]of [[outputFile,module],[proofFile,JSON.stringify(proof,null,2)+'\n']])if(!fs.existsSync(path.join(root,file))||fs.readFileSync(path.join(root,file),'utf8')!==text){changed.push(file);if(write)fs.writeFileSync(path.join(root,file),text)}
  return {labels:entries.length,existingReaders:entries.filter(e=>e.existingReader).length,newReaders:entries.filter(e=>e.key).length,keys:new Set(entries.filter(e=>e.key).map(e=>e.key)).size,changed}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.length!==3||!['--write','--check'].includes(process.argv[2]))throw Error('I18N_SOURCE_LABEL_MODE')
  const report=projectRegisteredSourceLabels(path.resolve(import.meta.dirname,'../..'),process.argv[2]==='--write');console.log(JSON.stringify(report));if(process.argv[2]==='--check'&&report.changed.length)process.exitCode=1
}
