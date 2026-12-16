import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {projectResourceRows} from './registered-project-copy.mjs'
import {formatMessage,messageParameters} from '../../src/i18n/message-contract.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
import {validateSourceTranslation} from './translation-controls.mjs'

const sourceFile='src/lib/open-world/creator-artifact-governance.ts'
const outputFile='src/i18n/creator-artifact-captions.generated.ts'
const manifestFile='docs/roadmap/internationalization-artifact-captions-manifest.json'
const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {import('./registered-project-copy.mjs').ProjectResourceRow} ProjectResourceRow */
/** @typedef {'artifact' | 'reference'} CaptionRole */
/** @typedef {{role: CaptionRole; id: string; key: string; sourceHash: string; reference: [string, string];
 * origin: {start: number; end: number; line: number; textHash: string}}} CaptionEntry */
/** @param {string | Buffer} s */
const sha=s=>createHash('sha256').update(s).digest('hex')
// Resolve already translated labels by their reviewed meaning in this product.
// These are row addresses; translations remain exclusively in the master table.
const contextualRows=new Map([
 ['ending\0结局',['domain:character-ui','/endingShort']],
 ['location\0地点',['domain:detail-ui','/fieldLocation']],
 ['storyline\0故事线',['domain:editor-ui','/RegisteredTextReplacePanel_51c22471']],
 ['quest\0任务',['domain:product-production','/production599']],
 ['quest-objective\0目标',['domain:short-novel','/cardGoal']],
 ['location\0常驻地点',['domain:canon-context','/field_characters_location']],
 ['item\0物品',['domain:state-card','/categoryItem']],
 ['faction\0势力',['domain:state-card','/categoryFaction']],
 ['character\0角色',['domain:canon-context','/table_characters']],
])

/** @param {string} source @param {TranslationTable} table */
export function artifactCaptionPlan(source,table) {
 const tree=ts.createSourceFile(sourceFile,source,ts.ScriptTarget.Latest,true)
 if(!('parseDiagnostics' in tree)||!Array.isArray(tree.parseDiagnostics)||tree.parseDiagnostics.length)throw Error('I18N_ARTIFACT_CAPTION_SYNTAX')
 const declarations=tree.statements.filter(ts.isVariableStatement).flatMap(s=>s.declarationList.declarations)
 /** @param {string} name */
 const object=name=>{
  const value=declarations.find(d=>ts.isIdentifier(d.name)&&d.name.text===name)?.initializer
  if(!value||!ts.isObjectLiteralExpression(value))throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
  return value
 }
 /** @type {Map<string, ProjectResourceRow[]>} */
 const byText=new Map()
 for(const row of projectResourceRows(table))try{
  if(messageParameters(row.source).length)continue
  const value=formatMessage('zh-CN',row.key,row.row[2],{})
  const matches=byText.get(value)??[]
  matches.push(row)
  byText.set(value,matches)
 }catch{ /* Structured messages are not scalar captions. */ }
 /** @type {CaptionEntry[]} */
 const entries=[]
 /** @param {CaptionRole} role @param {string} id @param {ts.Node | undefined} node */
 const add=(role,id,node)=>{
  if(!node||!ts.isStringLiteralLike(node))throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
  const text=node.text,choices=byText.get(text)??[],reference=contextualRows.get(id)
  const direct='/source_'+sha(text.replaceAll('{','{{').replaceAll('}','}}')).slice(0,24)
  const entry=(reference?choices.find(r=>JSON.stringify(r.reference)===JSON.stringify(reference)):undefined)
    ??choices.find(r=>r.key===direct)??(new Set(choices.map(r=>JSON.stringify(r.row.slice(2)))).size===1?choices[0]:undefined)
  if(!entry)throw Error('I18N_ARTIFACT_CAPTION_RESOURCE_AMBIGUOUS:'+role+':'+id)
  for(const [i,locale] of locales.entries()){
   const translated=entry.row[i+2]
   if(typeof translated!=='string'||!translated.trim()||messageParameters(translated).length
     ||i>0&&(!validateSourceTranslation(entry.source,translated,{targetLocale:locale}).valid||/\p{Script=Han}/u.test(translated)))throw Error('I18N_ARTIFACT_CAPTION_TRANSLATION:'+id)
  }
  entries.push({role,id,key:entry.key,sourceHash:messageCatalogSourceHash(text),reference:entry.reference??['domain:project-source',entry.key],origin:{start:node.getStart(tree),end:node.end,line:tree.getLineAndCharacterOfPosition(node.getStart(tree)).line+1,textHash:sha(text)}})
 }
 for(const p of object('ARTIFACT_PRESENTATION').properties){
  if(!ts.isPropertyAssignment(p)||!ts.isStringLiteralLike(p.name)||!ts.isObjectLiteralExpression(p.initializer))throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
  const labels=p.initializer.properties.filter(ts.isPropertyAssignment).filter(p=>p.name.getText(tree)==='label')
  if(labels.length!==1)throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
  add('artifact',p.name.text,labels[0].initializer)
 }
 const refs=object('ENTITY_COLLECTIONS')
 /** @param {ts.Node} n */
 function visit(n){
  if(ts.isCallExpression(n)&&ts.isIdentifier(n.expression)&&n.expression.text==='ref'){
   if(n.arguments.length<3||!ts.isStringLiteralLike(n.arguments[0])||!ts.isStringLiteralLike(n.arguments[1]))throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
   add('reference',n.arguments[1].text+'\0'+n.arguments[0].text,n.arguments[0])
  }
  ts.forEachChild(n,visit)
 }
 visit(refs)
 const presentation=tree.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='presentation')
 let fallbackLabels=0
 /** @param {ts.Node} n */
 function fallback(n){if(ts.isPropertyAssignment(n)&&n.name.getText(tree)==='label'&&ts.isConditionalExpression(n.initializer)){
   const c=n.initializer;if(c.condition.getText(tree)!=="kind === 'image'")throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
   add('artifact','image',c.whenTrue);add('artifact','audio',c.whenFalse);fallbackLabels++
  }ts.forEachChild(n,fallback)}
 if(!presentation)throw Error('I18N_ARTIFACT_CAPTION_SHAPE');fallback(presentation)
 if(fallbackLabels!==1)throw Error('I18N_ARTIFACT_CAPTION_SHAPE')
 /** @type {Map<string, CaptionEntry>} */
 const distinct=new Map()
 for(const e of entries){const id=e.role+'\0'+e.id,p=distinct.get(id);if(p&&(e.role==='artifact'||p.key!==e.key||p.sourceHash!==e.sourceHash))throw Error('I18N_ARTIFACT_CAPTION_DUPLICATE');distinct.set(id,e)}
 return {entries,distinct:[...distinct.values()]}
}

/** @param {ReturnType<typeof artifactCaptionPlan>} plan */
export function artifactCaptionModule(plan) {
 return `// Generated from fixed Creator metadata and i18n/translations.json. Do not edit.
import type { LangCode } from './catalog'
import { readPreparedProjectCopy } from './project-copy-value'
import { messageCatalogSourceHash } from './catalog-source-contract.mjs'
import { MessageContractError } from './message-contract.mjs'

const captions = new Map<string, { sourceHash: string; read: (locale: LangCode) => string }>([
${plan.distinct.map(e=>`  [${JSON.stringify(e.role+'\0'+(e.role==='reference'?e.id.split('\0')[0]+'\0'+e.sourceHash:e.id))}, { sourceHash: ${JSON.stringify(e.sourceHash)}, read: locale => readPreparedProjectCopy(locale).text(${JSON.stringify(e.key)}) }],`).join('\n')}
])
/** Receives fixed DTO captions only. Content, titles, IDs and evidence stay raw. */
function caption(locale: LangCode, role: string, id: string, original: string): string {
  if (locale === 'zh-CN') return original
  const entry = captions.get(role + '\\0' + id)
  if (!entry) return original
  if (entry.sourceHash !== messageCatalogSourceHash(original)) throw new MessageContractError('I18N_ARTIFACT_CAPTION_CHANGED', locale, id)
  return entry.read(locale)
}
export function creatorArtifactLabel(locale: LangCode, kind: string, original: string): string {
  return caption(locale, 'artifact', kind, original)
}
export function creatorReferenceFieldLabel(locale: LangCode, targetKind: string, original: string): string {
  return caption(locale, 'reference', targetKind + '\\0' + messageCatalogSourceHash(original), original)
}
`
}

/** @param {string} root */
export function projectArtifactCaptions(root,write=false) {
 const source=fs.readFileSync(path.join(root,sourceFile),'utf8'),table=JSON.parse(fs.readFileSync(path.join(root,'i18n/translations.json'),'utf8'))
 const plan=artifactCaptionPlan(source,table),module=artifactCaptionModule(plan)
 const proof={schema:'storyforge.i18n.artifact-captions.v1',source:{path:sourceFile,sha256:sha(source)},generatorHash:sha(fs.readFileSync(fileURLToPath(import.meta.url))),runtime:{path:outputFile,sha256:sha(module)},locales,entries:plan.entries,wholeProjectAccepted:false}
 const changed=[]
 for(const[file,text]of [[outputFile,module],[manifestFile,JSON.stringify(proof,null,2)+'\n']])if(!fs.existsSync(path.join(root,file))||fs.readFileSync(path.join(root,file),'utf8')!==text){changed.push(file);if(write)fs.writeFileSync(path.join(root,file),text)}
 return {origins:plan.entries.length,captions:plan.distinct.length,keys:new Set(plan.distinct.map(e=>e.key)).size,changed}
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 if(process.argv.length!==3||!['--write','--check'].includes(process.argv[2]))throw Error('I18N_ARTIFACT_CAPTION_MODE')
 const r=projectArtifactCaptions(path.resolve(import.meta.dirname,'../..'),process.argv[2]==='--write');console.log(JSON.stringify(r));if(process.argv[2]==='--check'&&r.changed.length)process.exitCode=1
}
