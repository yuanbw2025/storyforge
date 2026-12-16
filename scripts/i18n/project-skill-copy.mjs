import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {projectResourceRows} from './registered-project-copy.mjs'
import {formatMessage,messageParameters} from '../../src/i18n/message-contract.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'

const sourceFile='src/lib/agent/skill-registry.ts'
const outputFile='src/i18n/registered-skill-copy.generated.ts'
const manifestFile='docs/roadmap/internationalization-skill-copy-manifest.json'
const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {{role: string; key: string; sourceHash: string; reference: [string, string];
 * origin: {start: number; end: number; line: number; textHash: string}}} SkillCopyEntry */
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')
const contextualRows=new Map([
 ['完善已有历史事件',['domain:history-generation','/labelEventRefine']],
 ['历史关键词推荐',['domain:prompt-library','/moduleHistoryKeywordSuggestions']],
 ['灵感反推',['domain:master-ui','/domainInspiration']],
])

/** Only fixed Skill captions and input-policy instructions. Definitions remain
 * canonical run identities; translations are read from the one master table.
 * @param {string} source @param {TranslationTable} table */
export function skillCopyPlan(source,table) {
 const tree=ts.createSourceFile(sourceFile,source,ts.ScriptTarget.Latest,true)
 if(!('parseDiagnostics' in tree)||!Array.isArray(tree.parseDiagnostics)||tree.parseDiagnostics.length)throw Error('I18N_SKILL_COPY_SYNTAX')
 /** @type {Map<string, ProjectResourceRow[]>} */
 const byText=new Map()
 for(const row of projectResourceRows(table))try{
  if(messageParameters(row.source).length)continue
  const text=formatMessage('zh-CN',row.key,row.row[2],{})
  const matches=byText.get(text)??[]
  matches.push(row)
  byText.set(text,matches)
 }catch{/* Structured messages are not fixed scalar metadata. */}
 /** @type {SkillCopyEntry[]} */
 const entries=[]
 /** @param {ts.Node} node */
 function visit(node){
  if(ts.isPropertyAssignment(node)&&['label','instruction'].includes(node.name.getText(tree))){
   if(!ts.isStringLiteralLike(node.initializer))throw Error('I18N_SKILL_COPY_DYNAMIC_METADATA')
   const literal=node.initializer,text=literal.text,choices=byText.get(text)??[]
   const direct='/source_'+sha(text.replaceAll('{','{{').replaceAll('}','}}')).slice(0,24)
   const reference=contextualRows.get(text)
   const row=(reference?choices.find(r=>JSON.stringify(r.reference)===JSON.stringify(reference)):undefined)??choices.find(r=>r.key===direct)
    ??(new Set(choices.map(r=>JSON.stringify(r.row.slice(2)))).size===1?choices[0]:undefined)
   if(!row)throw Error('I18N_SKILL_COPY_RESOURCE_AMBIGUOUS:'+tree.getLineAndCharacterOfPosition(literal.getStart(tree)).line+':'+text)
   for(let i=0;i<locales.length;i++){
    const value=row.row[i+2]
    if(typeof value!=='string'||!value.trim()||messageParameters(value).length
     ||i>0&&/\p{Script=Han}/u.test(value))throw Error('I18N_SKILL_COPY_TRANSLATION:'+row.key)
   }
   entries.push({role:node.name.getText(tree),key:row.key,sourceHash:messageCatalogSourceHash(text),reference:row.reference??['domain:project-source',row.key],
    origin:{start:literal.getStart(tree),end:literal.end,line:tree.getLineAndCharacterOfPosition(literal.getStart(tree)).line+1,textHash:sha(text)}})
  }
  ts.forEachChild(node,visit)
 }
 visit(tree)
 if(!entries.length)throw Error('I18N_SKILL_COPY_EMPTY')
 /** @type {Map<string, SkillCopyEntry>} */
 const distinct=new Map()
 for(const entry of entries){
  const id=entry.role+'\0'+entry.sourceHash,previous=distinct.get(id)
  if(previous&&previous.key!==entry.key)throw Error('I18N_SKILL_COPY_DUPLICATE')
  distinct.set(id,entry)
 }
 return {entries,distinct:[...distinct.values()]}
}

/** @param {ReturnType<typeof skillCopyPlan>} plan */
export function skillCopyModule(plan){
 return `// Generated from fixed Skill metadata and i18n/translations.json. Do not edit.
import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

const copies = new Map<string, (locale: LangCode) => string>([
${plan.distinct.map(e=>`  [${JSON.stringify(e.role+'\0'+e.sourceHash)}, locale => readPreparedProjectCopy(locale).text(${JSON.stringify(e.key)})],`).join('\n')}
])

/** Call only for registered software definitions, never author input. */
function read(locale: LangCode, role: 'label' | 'instruction', original: string): string {
  const copy = copies.get(role + '\\0' + messageCatalogSourceHash(original))
  if (!copy) throw new MessageContractError('I18N_SKILL_COPY_CHANGED', locale, role)
  return copy(locale)
}
export function registeredSkillLabelV1(locale: LangCode, original: string): string {
  return read(locale, 'label', original)
}
export function registeredSkillInstructionV1(locale: LangCode, original: string): string {
  return read(locale, 'instruction', original)
}
`
}

/** @param {string} root @param {boolean} write */
export function projectSkillCopy(root,write=false){
 const source=fs.readFileSync(path.join(root,sourceFile),'utf8'),table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
 const plan=skillCopyPlan(source,table),module=skillCopyModule(plan)
 const proof={schema:'storyforge.i18n.skill-copy.v1',source:{path:sourceFile,sha256:sha(source)},generatorHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),
  runtime:{path:outputFile,sha256:sha(module)},locales,entries:plan.entries,wholeProjectAccepted:false}
 const changed=[]
 for(const[file,text]of[[outputFile,module],[manifestFile,JSON.stringify(proof,null,2)+'\n']]){
  if(fs.existsSync(path.join(root,file))&&fs.readFileSync(path.join(root,file),'utf8')===text)continue
  changed.push(file);if(write)fs.writeFileSync(path.join(root,file),text)
 }
 return{origins:plan.entries.length,labels:plan.entries.filter(e=>e.role==='label').length,instructions:plan.entries.filter(e=>e.role==='instruction').length,
  keys:new Set(plan.distinct.map(e=>e.key)).size,changed}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||!['--write','--check'].includes(process.argv[2]))throw Error('I18N_SKILL_COPY_MODE')
 const result=projectSkillCopy(path.resolve(import.meta.dirname,'../..'),process.argv[2]==='--write')
 console.log(JSON.stringify(result));if(process.argv[2]==='--check'&&result.changed.length)process.exitCode=1
}
