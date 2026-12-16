import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {createMarkdownRenderer} from 'vitepress'
import {parse as parseYaml} from 'yaml'
import {collectRepositorySource} from '../../scripts/i18n/collect-source-text.mjs'
import {parseReviews} from '../../scripts/i18n/check-changed-source.mjs'
import {findHan} from '../../scripts/i18n/inventory.mjs'
import {stabilizeDocument, localizeDocumentLink, DOCUMENT_LOCALES} from '../../scripts/i18n/project-documents.mjs'
import {formatMessage,formatMessageParts,messageParameters} from '../../src/i18n/message-contract.mjs'
import {validateSourceTranslation} from '../../scripts/i18n/translation-controls.mjs'

/** @typedef {import('../../scripts/i18n/translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('../../scripts/i18n/translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('../../scripts/i18n/collect-source-text.mjs').IndexedOccurrence} IndexedOccurrence */
/** @typedef {import('../../scripts/i18n/collect-source-text.mjs').SourceInventoryItem} SourceInventoryItem */
/** @typedef {import('../../scripts/i18n/check-changed-source.mjs').Review} Review */
/** @typedef {import('../../src/i18n/message-contract.mjs').MessagePart} MessagePart */
/** @typedef {Awaited<ReturnType<typeof createMarkdownRenderer>>} MarkdownRenderer */
/** @typedef {Pick<IndexedOccurrence, 'references' | 'textHash' | 'params' | 'line' | 'sourceLanguage'>} MessageOccurrence */

/** @param {string | Buffer} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const prefix = 'public/workshop/storyforge-plugin-author.zip!/storyforge-plugin-author/'
/** @param {Record<string, unknown>} o @param {string} k */
const owns = (o,k) => Object.prototype.hasOwnProperty.call(o,k)
/** @param {string} code @param {string} [detail] @returns {never} */
function fail(code, detail='') { throw Error(code + (detail ? ':'+detail : '')) }
/** @param {unknown} value @param {{value: string; keys: string[]}[]} [result] @param {string[]} [keys] */
function strings(value, result=[], keys=[]) {
 if(typeof value==='string')result.push({value,keys})
 else if(value && typeof value==='object')for(const [key,child] of Object.entries(value))strings(child,result,[...keys,key])
 return result
}
/** @param {unknown} value @returns {value is Record<string, unknown>} */
function object(value) { return Boolean(value && typeof value === 'object') }

/** @param {unknown} value @param {string[]} keys */
function at(value, keys) {
 for (const key of keys) {
  if (!object(value)) return undefined
  value = value[key]
 }
 return value
}

/** Bind the original decoded source frame, with parameter identity and
 * multiplicity preserved.
 * @param {ReadonlyMap<string, TranslationRow>} tableRows @param {MessageOccurrence} occurrence @param {string} locale */
export function resolveKitMessage(tableRows, occurrence, locale) {
 const slots=Object.fromEntries((occurrence.params??[]).map((_,i)=>['p'+i,'{p'+i+'}']))
 const sourceLocale=occurrence.sourceLanguage??'zh-CN',sourceColumn=DOCUMENT_LOCALES.indexOf(sourceLocale)+2
 const candidates=[]
 for(const ref of occurrence.references??[]) {
  const row=tableRows.get(ref.join('\0'));if(!row)continue
  for(const field of strings(row[sourceColumn])) {
   let source
   try {source=formatMessage(sourceLocale,ref[1],field.value,slots)} catch {continue}
   if(sha(source)!==occurrence.textHash)continue
   const columns=row.slice(2).map((cell,i)=>{
    const value=at(cell,field.keys);if(typeof value!=='string'||!value.trim())fail('KIT_TRANSLATION_MISSING',ref[1])
    if(JSON.stringify(messageParameters(value))!==JSON.stringify(Object.keys(slots).sort()))fail('KIT_PARAMETERS_CHANGED',ref[1])
    const parts=formatMessageParts(DOCUMENT_LOCALES[i],ref[1],value,slots)
    for(const name of Object.keys(slots))if(parts.filter(p=>p.kind==='parameter'&&p.name===name).length!==1)fail('KIT_PARAMETER_MULTIPLICITY_CHANGED',ref[1])
    if(i!==sourceColumn-2 && !validateSourceTranslation(field.value,value,{targetLocale:DOCUMENT_LOCALES[i]}).valid)fail('KIT_TRANSLATION_CONTROLS_CHANGED',ref[1]+':'+DOCUMENT_LOCALES[i])
    return parts
   })
   candidates.push({reference:ref,columns})
  }
 }
 if(!candidates.length||new Set(candidates.map(c=>JSON.stringify(c.columns))).size!==1)fail('KIT_RESOURCE_AMBIGUOUS_OR_MISSING',String(occurrence.line))
 const selected=candidates[0], parts=selected.columns[DOCUMENT_LOCALES.indexOf(locale)]
 if (!parts) fail('KIT_LOCALE_UNAVAILABLE', locale)
 return {...selected, parts}
}
/** @param {readonly MessagePart[]} parts */
const plain = parts => parts.map(p=>p.text).join('')
/** @param {string} source @param {IndexedOccurrence} o */
const protocolTemplate = (source,o) => o.kind==='template' && /^`https?:\/\/[^`]+`$/.test(source.slice(o.start,o.end))

/** Compile a native edition of example source. Captures preserve original
 * expression order, template coercion, React nodes and nested fixed fallbacks.
 * @param {string} source @param {readonly IndexedOccurrence[]} records
 * @param {ReadonlyMap<string, TranslationRow>} lookup @param {string} locale */
export function localizeKitCode(source,records,lookup,locale) {
 const candidates=records.filter(o=>!protocolTemplate(source,o)).map(o=>{
  if (typeof o.start !== 'number' || typeof o.end !== 'number') fail('KIT_SOURCE_POSITION_MISSING', o.kind)
  return {...o, start:o.start, end:o.end}
 })
 /** @param {number} start @param {number} end @param {typeof candidates[number]} [exclude] @returns {string} */
 function range(start,end,exclude) {
  let result='',cursor=start
  const inside=candidates.filter(o=>o!==exclude&&o.start>=start&&o.end<=end).sort((a,b)=>a.start-b.start||b.end-a.end)
  for(const o of inside){if(o.start<cursor)continue;result+=source.slice(cursor,o.start)+render(o);cursor=o.end}
  return result+source.slice(cursor,end)
 }
 /** @param {typeof candidates[number]} o @returns {string} */
 function render(o) {
  const {parts}=resolveKitMessage(lookup,o,locale)
  if(o.kind==='string')return JSON.stringify(plain(parts))
  if(o.kind==='jsx-text'||o.kind==='jsx-attribute')return '{'+JSON.stringify(plain(parts))+'}'
  const { params, paramLocations } = o
  if(!['template','jsx-message'].includes(o.kind)||!params||!paramLocations||paramLocations.length!==params.length)fail('KIT_CODE_KIND_UNSUPPORTED',o.kind)
  const names=params.map((_,i)=>'p'+i)
  const expressions=paramLocations.map(p=>range(p.start,p.end,o))
  if(o.kind==='template') {
   const body=parts.map(p=>p.kind==='literal'?JSON.stringify(p.text):p.name).join('+')||'""'
   const args=expressions.map(text=>'`'+ '${'+text+'}'+'`')
   return '(('+names.join(',')+')=>'+body+')('+args.join(',')+')'
  }
  const body=parts.map(p=>'{'+(p.kind==='literal'?JSON.stringify(p.text):p.name)+'}').join('')
  return '{(('+names.join(',')+')=><>'+body+'</>)('+expressions.join(',')+')}'
 }
 const result=range(0,source.length)
 const tree=ts.createSourceFile('example.tsx',result,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
 if(!('parseDiagnostics' in tree) || !Array.isArray(tree.parseDiagnostics) || tree.parseDiagnostics.length) fail('KIT_CODE_SYNTAX_INVALID')
 return result
}

/** @param {unknown} input @param {string} location @param {string} value */
function pointer(input,location,value) {
 const keys=location.split('/').slice(1).map(k=>k.replaceAll('~1','/').replaceAll('~0','~'))
 let parent=input
 for(const key of keys.slice(0,-1)){
  if(!object(parent)||!owns(parent,key))fail('KIT_JSON_POINTER_INVALID')
  parent=parent[key]
 }
 const key=keys.at(-1)
 if(key === undefined || !object(parent) || !owns(parent,key) || typeof parent[key]!=='string')fail('KIT_JSON_POINTER_INVALID')
 parent[key]=value
}
/** @param {string} source */
function skillName(source) {
 const match = source.match(/^---\n([\s\S]*?)\n---/)
 const front = match ? parseYaml(match[1]) : null
 return object(front) ? front.name : undefined
}

/** Packaged guides open official web routes.
 * @param {string} source @param {string} locale @param {MarkdownRenderer} md */
function guideLinks(source,locale,md) {
 const protectedLines=new Set()
 for(const token of md.parse(source,{})){
  if(!token.map||!['fence','code_block'].includes(token.type))continue
  for(let line=token.map[0];line<token.map[1];line++)protectedLines.add(line)
 }
 return source.split('\n').map((line,index)=>{
  if(protectedLines.has(index))return line
  const code=[...line.matchAll(/(`+)(.*?)\1/g)].map(m=>[m.index,m.index+m[0].length])
  return line.replace(/(\]\(|\bhref=["'])(\/(?!\/)[^\s)"']+)/g,(match,before,href,offset)=>{
   if(code.some(([a,b])=>offset>=a&&offset<b))return match
   return before+'https://docs.storyforge-lab.com'+localizeDocumentLink(href,'website-docs/workshop/index.md',locale,new Set())
  })
 }).join('\n')
}

/** @param {ReadonlyMap<string, Buffer>} files @param {string} name */
function kitBytes(files, name) {
 const bytes = files.get(name)
 if(!bytes) fail('KIT_SOURCE_MISSING', name)
 return bytes
}

/** @param {string} root @param {ReadonlyMap<string, Buffer>} files
 * @param {Readonly<Record<string, {source: string; sha256: string}>>} sources */
export async function projectKitLocales(root,files,sources) {
 const table=/** @type {TranslationTable} */ (JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8')))
 const lookup=new Map(table.rows.map(r=>[r[0]+'\0'+r[1],r]))
 /** @type {Map<string, string>} */
 const texts=new Map()
 /** @type {SourceInventoryItem[]} */
 const inputs=[]
 for(const [name,bytes] of files) {
  if(name.startsWith('guides/')||bytes.includes(0))continue
  const file=prefix+name,text=bytes.toString('utf8');texts.set(file,text)
  inputs.push({path:file,status:'text-scanned',area:'plugin-authoring-kit',sha256:sha(bytes),han:findHan(text)})
 }
 /** @type {Map<string, Review[]>} */
 const reviews=new Map()
 for(const r of parseReviews(JSON.parse(fs.readFileSync(path.join(root,'scripts/i18n/source-reviews.json'),'utf8')))) {
  const text=texts.get(r.file)
  if(text===undefined||sha(text)!==r.contentHash)continue
  if(!r.evidence.every(e=>sha(fs.readFileSync(path.join(root,e.path)))===e.sha256))fail('KIT_SOURCE_REVIEW_CHANGED',r.file)
  const fileReviews=reviews.get(r.file)??[]
  fileReviews.push(r)
  reviews.set(r.file,fileReviews)
 }
 const audit=collectRepositorySource({table,files:inputs,reviews,includeEnglish:true,readFile:f=>texts.get(f)})
 const md=await createMarkdownRenderer(path.join(root,'website-docs'))
 const versions=[],issues=[]
 for(const locale of DOCUMENT_LOCALES) {
  const native=new Map(files)
  /** @type {Record<string, unknown>} */
  const projections={}
  /** @type {Map<string, TranslationRow>} */
  const used=new Map()
  for(const file of audit.indexed) {
   const name=file.path.slice(prefix.length),source=texts.get(file.path)
   try {
    if(source===undefined||file.parseErrors||file.uncollectedHanSpans.length)fail('KIT_SOURCE_COVERAGE_INCOMPLETE',name)
    let result=source
    for(const o of file.occurrences)if(!protocolTemplate(source,o)){
     const key=resolveKitMessage(lookup,o,locale).reference.join('\0')
     const row=lookup.get(key)
     if(!row)fail('KIT_SOURCE_ROW_MISSING', key)
     used.set(key,row)
    }
    if(/\.[cm]?[jt]sx?$/.test(name))result=localizeKitCode(source,file.occurrences,lookup,locale)
    else if(name.endsWith('.json')){
     const data=JSON.parse(source)
     for(const o of file.occurrences){
      if(o.kind!=='json-value'||o.pointer===undefined)fail('KIT_JSON_KIND_UNSUPPORTED',name)
      pointer(data,o.pointer,plain(resolveKitMessage(lookup,o,locale).parts))
     }
     result=JSON.stringify(data,null,2)+'\n'
    }else{
     const positioned=file.occurrences.map(o=>{
      if(typeof o.start!=='number'||typeof o.end!=='number')fail('KIT_SOURCE_POSITION_MISSING',name)
      return {...o,start:o.start,end:o.end}
     })
     for(const o of positioned.sort((a,b)=>b.start-a.start))result=result.slice(0,o.start)+plain(resolveKitMessage(lookup,o,locale).parts)+result.slice(o.end)
     if(name.endsWith('.md')){
      if(name==='SKILL.md'&&skillName(source)!==skillName(result))fail('KIT_SKILL_ID_CHANGED')
      result=stabilizeDocument(source,result,file.path,locale,new Set(),md)
     }
    }
    native.set(name,Buffer.from(result))
    projections[name]={source:sources[name].source,sourceSha256:sha(kitBytes(files,name)),sha256:sha(result),bindings:file.occurrences.filter(o=>!protocolTemplate(source,o)).map(({start,end,pointer,references})=>({...(pointer?{pointer}:{start,end}),references})),retained:file.occurrences.filter(o=>protocolTemplate(source,o)).map(o=>({start:o.start,end:o.end,reason:'protocol-url-template'}))}
   }catch(e){
    issues.push({locale,file:name,error:e instanceof Error ? e.message : String(e),
      details:e instanceof Error && 'details' in e ? e.details : undefined})
   }
  }
  for(const [name] of files)if(name.startsWith('guides/')&&!/^guides\/(?:en|fr|de|it|es)\//.test(name)){
   const selected=locale==='zh-CN'?name:'guides/'+locale+'/'+name.slice('guides/'.length)
   if(!files.has(selected))fail('KIT_NATIVE_GUIDE_MISSING',selected)
   const input=kitBytes(files,selected)
   const localized=Buffer.from(guideLinks(input.toString('utf8'),locale,md))
   native.set(name,localized)
   projections[name]={...sources[selected],sourceSha256:sha(input),sha256:sha(localized),bindings:[],derivedGuide:true}
  }
  versions.push({locale,files:native,sources:projections,resourceHash:sha(JSON.stringify([...used].sort(([a],[b])=>a.localeCompare(b)).map(([,v])=>v)))})
 }
 if(issues.length)throw Object.assign(Error('KIT_NATIVE_PROJECTION_FAILED'),{issues})
 return versions
}
