import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import ts from 'typescript'
import {registeredProjectCopies} from './registered-project-copy.mjs'
import {messageParameters} from '../../src/i18n/message-contract.mjs'

const sourceFile='src/lib/types/world-rules.ts'
const mappingFile='src/lib/ai/world-rules-context-text.ts'
const runtimeFile='src/i18n/world-rules-ui.ts'
const manifestFile='docs/roadmap/internationalization-world-rule-source-manifest.json'
const locales=['zh-CN','en','fr','de','it','es']
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @typedef {{kind: 'priority' | 'label'; id: string} | {kind: 'hint'; id: string; index: number}} SourceCoordinate */
/** @typedef {{coordinate: SourceCoordinate; origin: {start: number; end: number; line: number; textHash: string};
 * reference: readonly [string, string]; resourceKey: string}} WorldRuleBinding */
/** @param {string | Buffer} value */
const hash=value=>createHash('sha256').update(value).digest('hex')
/** @returns {never} */
const fail=()=>{throw Error('I18N_WORLD_RULE_SOURCE_PROOF_INVALID')}

/** @param {string} file @param {string} source */
function tree(file,source){
 const value=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
 if(!('parseDiagnostics' in value)||!Array.isArray(value.parseDiagnostics)||value.parseDiagnostics.length)fail()
 return value
}
/** @param {ts.SourceFile} ast @param {string} name */
function declaration(ast,name){
 const declarations=ast.statements.filter(ts.isVariableStatement)
  .filter(s=>s.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))
  .flatMap(s=>s.declarationList.declarations).filter(d=>ts.isIdentifier(d.name)&&d.name.text===name)
 if(declarations.length!==1||!declarations[0].initializer)fail()
 let value=declarations[0].initializer
 if(ts.isCallExpression(value)&&value.expression.getText(ast)==='Object.freeze'
  &&value.arguments.length===1)value=value.arguments[0]
 return value
}
/** @param {ts.Node | undefined} node */
function text(node){if(!node||!ts.isStringLiteralLike(node)||!node.text.trim())fail();return node.text}
/** @param {ts.Node | undefined} node */
function object(node){
 if(!node||!ts.isObjectLiteralExpression(node))fail()
 /** @type {Map<string, ts.Expression>} */
 const result=new Map()
 for(const p of node.properties){
  if(!ts.isPropertyAssignment(p)||!(ts.isIdentifier(p.name)||ts.isStringLiteral(p.name)))fail()
  const key=p.name.text
  if(result.has(key))fail()
  result.set(key,p.initializer)
 }
 return result
}
/** @param {ts.Node | undefined} node */
function array(node){if(!node||!ts.isArrayLiteralExpression(node)||node.elements.some(ts.isSpreadElement))fail();return node.elements}

/** A proof map for existing native readers, not another translation catalog.
 * Only exact owned taxonomy labels/hints/priorities are accepted. Runtime
 * values, schema identities and author-owned nodes are never rewritten.
 * @param {string} source @param {string} mappingSource @param {TranslationTable} table
 */
export function worldRuleSourcePlan(source,mappingSource,table){
 const ast=tree(sourceFile,source),mapping=tree(mappingFile,mappingSource)
 const nodes=object(declaration(mapping,'WORLD_RULE_NODE_MESSAGE_KEYS'))
 const priorities=object(declaration(mapping,'RULE_PRIORITY_MESSAGE_KEYS'))
 const aliases=new Map(registeredProjectCopies(table).map(e=>[e.reference.join('\0'),e]))
 /** @type {WorldRuleBinding[]} */
 const entries=[]
 const seenIds=new Set(),seenSpans=new Set()
 /** @param {ts.Node | undefined} node @param {string} catalog @param {string} key @param {SourceCoordinate} coordinate */
 function add(node,catalog,key,coordinate){
  if(!node)fail()
  const value=text(node),entry=aliases.get(catalog+'\0/'+key)
  if(!entry||entry.source!==value||entry.parameters.length
   ||entry.row.slice(2).some((v,i)=>typeof v!=='string'||!v.trim()||messageParameters(v).length
    ||i>0&&/\p{Script=Han}/u.test(v)))fail()
  const start=node.getStart(ast),end=node.end,span=start+':'+end
  if(seenSpans.has(span))fail()
  seenSpans.add(span)
  entries.push({coordinate,origin:{start,end,line:ast.getLineAndCharacterOfPosition(start).line+1,textHash:hash(value)},
   reference:entry.reference,resourceKey:entry.key})
 }
 const priorityValues=object(declaration(ast,'CONFLICT_PRIORITY_LABELS'))
 if(priorityValues.size!==priorities.size)fail()
 for(const[id,node]of priorityValues){
  if(!priorities.has(id))fail()
  add(node,'domain:registered-context',text(priorities.get(id)),{kind:'priority',id})
 }
 /** @param {ts.Node} value */
 function node(value){
  const fields=object(value)
  if([...fields.keys()].some(k=>!['id','label','icon','hints','children'].includes(k)))fail()
  const id=text(fields.get('id'))
  if(seenIds.has(id)||!nodes.has(id)||/\p{Script=Han}/u.test(text(fields.get('icon'))))fail()
  seenIds.add(id)
  add(fields.get('label'),'domain:registered-context',text(nodes.get(id)),{kind:'label',id})
  if(fields.has('hints'))array(fields.get('hints')).forEach((hint,index)=>add(hint,'domain:world-rules-ui','hint_'+id.replaceAll('.','_')+'_'+index,{kind:'hint',id,index}))
  if(fields.has('children'))for(const child of array(fields.get('children')))node(child)
 }
 for(const root of array(declaration(ast,'WORLD_RULE_TREE')))node(root)
 if(seenIds.size!==nodes.size||!entries.length)fail()
 const expected=table.rows.filter(r=>r[0]==='domain:registered-context'&&/^\/(?:ruleNode_|rulePriority_)/.test(r[1])
  ||r[0]==='domain:world-rules-ui'&&r[1].startsWith('/hint_')).map(r=>r[0]+'\0'+r[1]).sort()
 const actual=entries.map(e=>e.reference.join('\0')).sort()
 if(JSON.stringify(expected)!==JSON.stringify(actual))fail()
 return entries.sort((a,b)=>a.origin.start-b.origin.start)
}

/** @param {string} root */
export function worldRuleSourceProof(root){
 const tableFile=path.join(root,'i18n/translations.json')
 /** @type {TranslationTable} */
 const table=JSON.parse(fs.readFileSync(tableFile,'utf8'))
 const source=fs.readFileSync(path.join(root,sourceFile),'utf8'),mapping=fs.readFileSync(path.join(root,mappingFile),'utf8')
 const entries=worldRuleSourcePlan(source,mapping,table)
 for(const locale of locales){
  const catalogs=Object.fromEntries(['registered-context','world-rules-ui'].map(name=>['domain:'+name,JSON.parse(fs.readFileSync(path.join(root,'src/i18n/domains',name,locale+'.json'),'utf8'))]))
  const rows=new Map(table.rows.map(r=>[r[0]+'\0'+r[1],r]))
  for(const entry of entries){
   const [catalog,key]=entry.reference,row=rows.get(catalog+'\0'+key)
   if(!row||catalogs[catalog][key.slice(1)]!==row[locales.indexOf(locale)+2])fail()
  }
 }
 return {schema:'storyforge.i18n.world-rule-native-source.v1',locales:[...locales],
  source:{path:sourceFile,sha256:hash(source)},runtime:{path:runtimeFile,sha256:hash(fs.readFileSync(path.join(root,runtimeFile)))},
  sources:[{path:mappingFile,sha256:hash(mapping)},{path:'i18n/translations.json',sha256:hash(fs.readFileSync(tableFile))}],
  entries,generatorHash:hash(fs.readFileSync(new URL(import.meta.url)))}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const mode=process.argv[2]
 if(process.argv.length!==3||!['--write','--check'].includes(mode))throw Error('I18N_WORLD_RULE_SOURCE_PROOF_MODE')
 const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),proof=worldRuleSourceProof(root)
 const expected=JSON.stringify(proof,null,2)+'\n',file=path.join(root,manifestFile),unchanged=fs.existsSync(file)&&fs.readFileSync(file,'utf8')===expected
 if(mode==='--write'&&!unchanged)fs.writeFileSync(file,expected)
 if(mode==='--check'&&!unchanged)throw Error('I18N_WORLD_RULE_SOURCE_PROOF_STALE')
 console.log(JSON.stringify({origins:proof.entries.length,locales:locales.length,resourceChecks:proof.entries.length*locales.length,wholeProjectAccepted:false}))
}
