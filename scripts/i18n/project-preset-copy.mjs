import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
import {projectResourceRows} from './registered-project-copy.mjs'
import {formatMessage,messageParameters} from '../../src/i18n/message-contract.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'

const profiles=[
 {kind:'genre',path:'src/lib/ai/genre-metadata.ts',name:'GENRE_METADATA',fields:['label','description','antiPatterns','pacingStrategy','typicalStructure']},
 {kind:'style',path:'src/lib/ai/writing-styles.ts',name:'WRITING_STYLES',fields:['name','author','description','promptInjection','vocabulary','avoidPatterns','dialogueStyle','narrativeDistance']},
]
const outputFile='src/i18n/preset-copy.generated.ts',manifestFile='docs/roadmap/internationalization-preset-copy-manifest.json'
const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {{path: string; kind: string; id: string; field: string; key: string; reference: [string, string];
 * sourceHash: string; origin: {start: number; end: number; line: number; textHash: string}}} PresetCopyEntry */
/** @param {string | Buffer} x */
const sha=x=>createHash('sha256').update(x).digest('hex')
const contextualRows=new Map([
 ['结局',['domain:character-ui','/endingShort']],
 ['系统',['domain:prompt-library','/system']],
])

/** @param {Record<string, string>} sources @param {TranslationTable} table */
export function presetCopyPlan(sources,table){
 /** @type {Map<string, ProjectResourceRow[]>} */
 const byText=new Map()
 for(const row of projectResourceRows(table))try{
  if(messageParameters(row.source).length)continue
  const text=formatMessage('zh-CN',row.key,row.row[2],{})
  const matches=byText.get(text)??[]
  matches.push(row)
  byText.set(text,matches)
 }catch{/* Only scalar preset copy is selected. */}
 /** @type {PresetCopyEntry[]} */
 const entries=[]
 for(const profile of profiles){
  const source=sources[profile.path],tree=ts.createSourceFile(profile.path,source,ts.ScriptTarget.Latest,true)
  if(!('parseDiagnostics' in tree)||!Array.isArray(tree.parseDiagnostics)||tree.parseDiagnostics.length)throw Error('I18N_PRESET_COPY_SYNTAX')
  const declaration=tree.statements.filter(ts.isVariableStatement).flatMap(s=>s.declarationList.declarations).find(d=>ts.isIdentifier(d.name)&&d.name.text===profile.name)
  if(!declaration?.initializer||!ts.isArrayLiteralExpression(declaration.initializer))throw Error('I18N_PRESET_COPY_SHAPE')
  const ids=new Set()
  for(const item of declaration.initializer.elements){
   if(!ts.isObjectLiteralExpression(item))throw Error('I18N_PRESET_COPY_SHAPE')
   const idProperty=item.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(tree)==='id')
   if(!idProperty||!ts.isPropertyAssignment(idProperty)||!ts.isStringLiteralLike(idProperty.initializer)||ids.has(idProperty.initializer.text))throw Error('I18N_PRESET_COPY_ID')
   const id=idProperty.initializer.text;ids.add(id)
   /** @param {ts.Expression} node @param {string} field */
   function add(node,field){
    if(ts.isArrayLiteralExpression(node)){node.elements.forEach((v,i)=>add(v,field+'.'+i));return}
    if(ts.isObjectLiteralExpression(node)){for(const p of node.properties){if(!ts.isPropertyAssignment(p)||!['title','description'].includes(p.name.getText(tree)))throw Error('I18N_PRESET_COPY_SHAPE');add(p.initializer,field+'.'+p.name.getText(tree))}return}
    if(!ts.isStringLiteralLike(node))throw Error('I18N_PRESET_COPY_DYNAMIC')
    const text=node.text,choices=byText.get(text)??[],direct='/source_'+sha(text.replaceAll('{','{{').replaceAll('}','}}')).slice(0,24)
    const preferred=profile.kind==='genre'&&field==='label'?['domain:work-intent','/genreLabel_'+id]
     :profile.kind==='style'&&field==='name'?['domain:work-intent','/styleLabel_'+id]
     :profile.kind==='style'&&field==='promptInjection'?['domain:work-intent','/style_'+id]:contextualRows.get(text)
    const row=(preferred?choices.find(r=>JSON.stringify(r.reference)===JSON.stringify(preferred)):undefined)
     ??choices.find(r=>r.key===direct)??(new Set(choices.map(r=>JSON.stringify(r.row.slice(2)))).size===1?choices[0]:undefined)
    if(!row)throw Error('I18N_PRESET_COPY_AMBIGUOUS:'+profile.kind+':'+id+':'+field+':'+text)
    for(let i=0;i<locales.length;i++){
     const value=row.row[i+2]
     if(typeof value!=='string'||!value.trim()||messageParameters(value).length
      ||i>0&&/\p{Script=Han}/u.test(value))throw Error('I18N_PRESET_COPY_TRANSLATION:'+row.key)
    }
    entries.push({path:profile.path,kind:profile.kind,id,field,key:row.key,reference:row.reference??['domain:project-source',row.key],sourceHash:messageCatalogSourceHash(text),origin:{start:node.getStart(tree),end:node.end,line:tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1,textHash:sha(text)}})
   }
   for(const p of item.properties){
    if(!ts.isPropertyAssignment(p))throw Error('I18N_PRESET_COPY_SHAPE')
    const field=p.name.getText(tree)
    if(['id','emoji'].includes(field))continue
    if(!profile.fields.includes(field))throw Error('I18N_PRESET_COPY_UNKNOWN_FIELD:'+field)
    add(p.initializer,field)
   }
  }
 }
 return{entries}
}

/** @param {ReturnType<typeof presetCopyPlan>} plan */
export function presetCopyModule(plan){
 return `// Generated from fixed genre/style definitions and i18n/translations.json. Do not edit.
import type { GenreMetadata } from '../lib/ai/genre-metadata'
import type { WritingStyle } from '../lib/ai/writing-styles'
import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

const copies = new Map<string, { sourceHash: string; read: (locale: LangCode) => string }>([
${plan.entries.map(e=>`  [${JSON.stringify(e.kind+'\0'+e.id+'\0'+e.field)}, { sourceHash: ${JSON.stringify(e.sourceHash)}, read: locale => readPreparedProjectCopy(locale).text(${JSON.stringify(e.key)}) }],`).join('\n')}
])
function copy(locale: LangCode, kind: string, id: string, field: string, original: string): string {
  const entry = copies.get(kind + '\\0' + id + '\\0' + field)
  if (!entry || entry.sourceHash !== messageCatalogSourceHash(original)) throw new MessageContractError('I18N_PRESET_COPY_CHANGED', locale, id + '.' + field)
  return entry.read(locale)
}
/** Only canonical built-in presets enter these views. Work fields stay raw. */
export function presentGenreMetadataV1(locale: LangCode, original: GenreMetadata): GenreMetadata {
  const text = (field: string, value: string) => copy(locale, 'genre', original.id, field, value)
  return { ...original, label: text('label', original.label), description: text('description', original.description),
    antiPatterns: original.antiPatterns.map((value, i) => text('antiPatterns.' + i, value)), pacingStrategy: text('pacingStrategy', original.pacingStrategy),
    typicalStructure: original.typicalStructure.map((value, i) => ({ title: text('typicalStructure.' + i + '.title', value.title), description: text('typicalStructure.' + i + '.description', value.description) })) }
}
export function presentWritingStyleV1(locale: LangCode, original: WritingStyle): WritingStyle {
  const text = (field: string, value: string) => copy(locale, 'style', original.id, field, value)
  return { ...original, name: text('name', original.name), ...(original.author === undefined ? {} : { author: text('author', original.author) }),
    description: text('description', original.description), promptInjection: text('promptInjection', original.promptInjection),
    vocabulary: original.vocabulary.map((value, i) => text('vocabulary.' + i, value)), avoidPatterns: original.avoidPatterns.map((value, i) => text('avoidPatterns.' + i, value)),
    dialogueStyle: text('dialogueStyle', original.dialogueStyle), narrativeDistance: text('narrativeDistance', original.narrativeDistance) }
}
`
}

/** @param {string} root @param {boolean} write */
export function projectPresetCopy(root,write=false){
 const sources=Object.fromEntries(profiles.map(p=>[p.path,fs.readFileSync(path.join(root,p.path),'utf8')])),table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
 const plan=presetCopyPlan(sources,table),module=presetCopyModule(plan)
 const manifest={schema:'storyforge.i18n.preset-copy.v1',sources:profiles.map(p=>({path:p.path,sha256:sha(sources[p.path])})),generatorHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),runtime:{path:outputFile,sha256:sha(module)},locales,entries:plan.entries,wholeProjectAccepted:false}
 const content=JSON.stringify({...manifest,entries:undefined},null,2).replace(/\n}$/,',\n  "entries":[\n'+manifest.entries.map(e=>JSON.stringify(e)).join(',\n')+'\n]\n}')+'\n'
 const changed=[]
 for(const[file,text]of[[outputFile,module],[manifestFile,content]])if(!fs.existsSync(path.join(root,file))||fs.readFileSync(path.join(root,file),'utf8')!==text){changed.push(file);if(write)fs.writeFileSync(path.join(root,file),text)}
 return{origins:plan.entries.length,genre:plan.entries.filter(e=>e.kind==='genre').length,style:plan.entries.filter(e=>e.kind==='style').length,keys:new Set(plan.entries.map(e=>e.key)).size,changed}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||!['--write','--check'].includes(process.argv[2]))throw Error('I18N_PRESET_COPY_MODE')
 const result=projectPresetCopy(path.resolve(import.meta.dirname,'../..'),process.argv[2]==='--write');console.log(JSON.stringify(result));if(process.argv[2]==='--check'&&result.changed.length)process.exitCode=1
}
