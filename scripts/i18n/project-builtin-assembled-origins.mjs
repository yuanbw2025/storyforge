import {METHOD_SITES,methodProperty,methodStarts} from './project-builtin-method-sites.mjs'
import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {build} from 'esbuild'
import ts from 'typescript'
import {collectCodeText} from './collect-source-text.mjs'
import {createSourceSymbolChecker} from './project-copy-bindings.mjs'

/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {import('./collect-source-text.mjs').CodeOccurrence} CodeOccurrence */
/** @typedef {{start: number; end: number}} Position */
/** @typedef {readonly (string | number)[]} SourcePath */
/** @typedef {[string, string]} ResourceReference */
/** @typedef {{assetId: string; parts: SourcePath}} NativeUse */
/** @typedef {{assetId: string; property: string; valueRole: string; localeValueHashes: Record<string, string>}} FieldProjection */
/** @typedef {Position & {textHash: string; references: ResourceReference[]}} SourceBinding */
/** @typedef {{kind: 'seed-field'; assetId: string; moduleKey: string; property: string; direct: boolean}
 * | {kind: 'reviewed-method' | 'closed-constant' | 'closed-preparation-factory'} | {kind: 'genre-caption'; id: string; property: string}} SourceRole */
/** @typedef {{source: string; sourceHash: string; remaining: Position[]; bindings: (SourceBinding & {projections?: FieldProjection[]})[];
 * superseded?: (SourceBinding & {replacement: {assetId: string; property: string; localeValueHashes: Record<string, string>}})[];
 * captions?: (SourceBinding & {caption: {id: string; catalog: string; key: string; localeValueHashes: Record<string, string>}})[];
 * assemblyTrace?: unknown}} PromptSource */
/** @typedef {CodeOccurrence & {file: PromptSource; site: SourceRole; uses: NativeUse[]}} Origin */

const locales=['zh-CN','en','fr','de','it','es']
/** @param {string | Buffer} value */
const sha=value=>createHash('sha256').update(value).digest('hex')
/** @param {unknown} a @param {unknown} b */
const same=(a,b)=>isDeepStrictEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)))
/** @returns {never} */
const fail=()=>{throw Error('I18N_BUILTIN_ASSEMBLY_ORIGIN_INVALID')}
/** @param {unknown} value @param {SourcePath} parts */
const at=(value,parts)=>parts.reduce((current,key)=>current && typeof current === 'object'
 ? (/** @type {Record<string | number, unknown>} */ (current))[key] : undefined,value)
/** @param {SourcePath} parts */
const pointer=parts=>'/'+parts.map(p=>String(p).replaceAll('~','~0').replaceAll('/','~1')).join('/')
const fields=new Set(['description','systemPrompt','userPromptTemplate'])
/** @param {ts.Node} parent @param {ts.Node} node */
const contains=(parent,node)=>node.pos>=parent.pos&&node.end<=parent.end

/** Only closed seed fields, private constants and the existing bounded
 * preparation factory may own a compiled origin. A console/export read does
 * not become covered just because the same text also occurs in a template.
 * @param {string} file @param {string} source @param {readonly string[]} names */
export function createBuiltinAssemblyScope(file,source,names){
 const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
 if(!('parseDiagnostics' in tree)||!Array.isArray(tree.parseDiagnostics)||tree.parseDiagnostics.length)fail()
 const checker=createSourceSymbolChecker(tree)
 /** @type {Map<string, ts.Node>} */
 const nodes=new Map()
 /** @type {Map<string, ts.VariableDeclaration>} */
 const decls=new Map()
 /** @type {Map<ts.Symbol, ts.Identifier[]>} */
 const references=new Map()
 /** @param {ts.Node} node */
 function inventory(node){
  nodes.set(node.getStart(tree)+':'+node.end,node)
  if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&node.parent.parent.parent===tree)decls.set(node.name.text,node)
  if(ts.isIdentifier(node)){
   const symbol=ts.isExportSpecifier(node.parent)?checker.getExportSpecifierLocalTargetSymbol(node.parent):checker.getSymbolAtLocation(node)
   if(symbol){
    const seen=references.get(symbol)??[]
    seen.push(node)
    references.set(symbol,seen)
   }
  }
  ts.forEachChild(node,inventory)
 }
 inventory(tree)
 const roots=names.map(name=>{
  const declaration=decls.get(name), initializer=declaration?.initializer
  if(!declaration||!(declaration.parent.flags&ts.NodeFlags.Const)||!initializer||!ts.isArrayLiteralExpression(initializer))fail()
  return {declaration,initializer}
 })
 const exportName=file.endsWith('core.ts')?'CORE_PROMPT_SEEDS':file.endsWith('tools.ts')?'TOOL_PROMPT_SEEDS':file.endsWith('extended.ts')?'EXTENDED_GENRE_PACK_SEEDS':file.endsWith('genre-packs.ts')?'GENRE_PACK_SEEDS':'INSPIRATION_PREPARATION_PROMPT_SEEDS'
 const exported=decls.get(exportName)?.initializer
 /** @param {ts.Node} node */
 function referencesOf(node) {
  const symbol=checker.getSymbolAtLocation(node)
  return symbol ? references.get(symbol)??[] : []
 }
 const closedRoots=Boolean(exported&&roots.every(r=>referencesOf(r.declaration.name).every(n=>n===r.declaration.name||contains(exported,n))))
 /** @param {ts.Node} node */
 function seedOwner(node){
  let property
  for(let p=node;p;p=p.parent){
   if(!property&&ts.isPropertyAssignment(p))property=p
   if(ts.isObjectLiteralExpression(p)){
    const properties=p.properties.filter(ts.isPropertyAssignment)
    const id=properties.find(x=>x.name.getText(tree)==='assetId')?.initializer
    const module=properties.find(x=>x.name.getText(tree)==='moduleKey')?.initializer
    if(id&&ts.isStringLiteral(id)&&module&&ts.isStringLiteral(module)&&roots.some(r=>contains(r.initializer,p)))
     return {assetId:id.text,moduleKey:module.text,property:property?.name.getText(tree),direct:property?.initializer===node}
   }
  }
 }
 /** @param {ts.Node} node */
 function exportedDeclaration(node) {
  return ts.canHaveModifiers(node) && Boolean(ts.getModifiers(node)?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))
 }
 /** @param {ts.VariableDeclaration | ts.FunctionDeclaration} declaration @param {(node: ts.Identifier) => boolean} call */
 function closedDeclaration(declaration,call){
  if(!declaration.name||exportedDeclaration(declaration.parent)||exportedDeclaration(declaration))return false
  const refs=referencesOf(declaration.name)
  return refs.length>1&&refs.every(n=>n===declaration.name||call(n))
 }
 /** @param {ts.FunctionDeclaration} fn */
 function boundedPreparation(fn){
  if(fn.parameters.length!==1||fn.parameters[0].name.getText(tree)!=='mode'||fn.parameters[0].initializer||fn.parameters[0].dotDotDotToken||fn.body?.statements.length!==2)return false
  const statement=fn.body.statements[0],returned=fn.body.statements[1]
  if(!ts.isVariableStatement(statement)||!(statement.declarationList.flags&ts.NodeFlags.Const)||statement.declarationList.declarations.length!==1||!ts.isReturnStatement(returned)||!returned.expression||!ts.isTemplateExpression(returned.expression))return false
  const declaration=statement.declarationList.declarations[0],value=declaration.initializer
  if(declaration.name.getText(tree)!=='method'||!value||!ts.isElementAccessExpression(value)||value.argumentExpression.getText(tree)!=='mode'||!ts.isObjectLiteralExpression(value.expression))return false
  if(value.expression.properties.some(p=>!ts.isPropertyAssignment(p)||!ts.isStringLiteralLike(p.initializer)))return false
  const spans=returned.expression.templateSpans
  if(spans.length!==2||!ts.isElementAccessExpression(spans[0].expression)||spans[0].expression.expression.getText(tree)!=='INSPIRATION_PREPARATION_LABELS'||spans[0].expression.argumentExpression.getText(tree)!=='mode'||spans[1].expression.getText(tree)!=='method')return false
  const imported=checker.getSymbolAtLocation(spans[0].expression.expression)?.declarations?.[0]
  if(!imported||!ts.isImportSpecifier(imported)||(imported.propertyName??imported.name).text!=='INSPIRATION_PREPARATION_LABELS')return false
  const module=imported.parent.parent.parent.moduleSpecifier
  return ts.isStringLiteral(module)&&module.text==='../inspiration/preparation-contract'
 }
 return /** @param {Position} record @returns {SourceRole | undefined} */ record=>{
  const node=nodes.get(record.start+':'+record.end)
  if(!closedRoots||!node)return undefined
  const owner=seedOwner(node)
  if(owner?.property&&fields.has(owner.property))return {...owner,property:owner.property,kind:'seed-field'}
  if(ts.isVariableDeclaration(node.parent)&&node.parent.initializer===node&&ts.isStringLiteralLike(node)){
   const d=node.parent
   const statement=d.parent.parent
   if(!(d.parent.flags&ts.NodeFlags.Const)||!ts.isVariableStatement(statement)||statement.parent!==tree||statement.modifiers?.length)return undefined
   if(closedDeclaration(d,n=>seedOwner(n)?.property==='systemPrompt'&&'initializer' in n.parent&&n.parent.initializer===n))return {kind:'closed-constant'}
  }
  let fn=node.parent;while(fn&&!ts.isFunctionDeclaration(fn))fn=fn.parent
  if(fn&&ts.isFunctionDeclaration(fn)&&fn.name?.text==='preparationSystemPrompt'&&file==='src/lib/ai/prompt-seeds-preparation.ts'&&!fn.modifiers?.length
   &&boundedPreparation(fn)
   &&closedDeclaration(fn,n=>ts.isCallExpression(n.parent)&&n.parent.expression===n&&n.parent.arguments.length===1
    &&ts.isStringLiteral(n.parent.arguments[0])&&seedOwner(n)?.property==='systemPrompt'))return {kind:'closed-preparation-factory'}
  let p=node.parent
  while(p&&!ts.isVariableDeclaration(p))p=p.parent
  if(file==='src/lib/ai/prompt-seeds-genre-packs.ts'&&p&&ts.isVariableDeclaration(p)&&p.name.getText(tree)==='GENRE_PACKS'
   &&referencesOf(p.name).every(n=>n===p?.name)
   &&p.initializer&&ts.isArrayLiteralExpression(p.initializer)&&ts.isPropertyAssignment(node.parent)
   &&['label','description'].includes(node.parent.name.getText(tree))&&ts.isObjectLiteralExpression(node.parent.parent)){
   const id=node.parent.parent.properties.filter(ts.isPropertyAssignment).find(v=>v.name.getText(tree)==='id')?.initializer
   if(id&&ts.isStringLiteral(id))return {kind:'genre-caption',id:id.text,property:node.parent.name.getText(tree)}
  }
 }
}

/** @param {string} root @param {ReadonlyMap<string, string>} [markedSources] */
async function compile(root,markedSources){
 const result=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`import {SYSTEM_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds';import {NOVEL_CONTENT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-novel';import {CRAFT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-craft';export const seeds=[...SYSTEM_PROMPT_SEEDS,...NOVEL_CONTENT_PROMPT_SEEDS,...CRAFT_PROMPT_SEEDS];`},bundle:true,platform:'node',format:'esm',write:false,metafile:true,logLevel:'silent',plugins:[{name:'builtin-origin',setup(builder){builder.onLoad({filter:/(?:prompt-seeds-.*|[a-z-]+-content-skill)\.ts$/},args=>markedSources?.has(args.path)?{contents:markedSources.get(args.path),loader:'ts'}:undefined)}}]})
 const seeds=/** @type {{assetId: string}[]} */ ((await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))).seeds)
 return {seeds,inputs:Object.keys(result.metafile.inputs).filter(file=>file!=='<stdin>').sort()}
}

/** @param {string} source */
function captionKeys(source){
 const tree=ts.createSourceFile('src/i18n/prompt-library-labels.ts',source,ts.ScriptTarget.Latest,true)
 /** @type {Record<string, Record<string, string>>} */
 const result={}
 /** @param {ts.Node} node */
 function visit(node){if(ts.isVariableDeclaration(node)&&node.name.getText(tree)==='PROMPT_GENRE_LABELS'){
  if(!node.initializer||!ts.isObjectLiteralExpression(node.initializer))fail()
  for(const entry of node.initializer.properties){
   if(!ts.isPropertyAssignment(entry)||!ts.isStringLiteral(entry.name)||!ts.isObjectLiteralExpression(entry.initializer))fail()
   /** @type {Record<string, string>} */
   const values={}
   for(const p of entry.initializer.properties){
    if(!ts.isPropertyAssignment(p)||!ts.isStringLiteral(p.initializer))fail()
    values[p.name.getText(tree)]=p.initializer.text
   }
   result[entry.name.text]=values
  }
 }ts.forEachChild(node,visit)}visit(tree);return result
}

/** Trace only previously unresolved positions. Stripping markers must restore
 * all 251 (or current total) compiled templates exactly, including every
 * non-text field. All source/module/consumer inputs remain hash witnessed.
 * @param {{root: string; result: {sources: PromptSource[]}; sources: ReadonlyMap<string, string>;
 * templates: readonly {seed: {assetId: string}}[]; table: {rows: TranslationRow[]}; roots: Readonly<Record<string, readonly string[]>>}} input */
export async function completeBuiltinAssemblyOrigins({root,result,sources,templates,table,roots}){
 const rows=new Map(table.rows.filter(row=>row[0]==='prompts').map(row=>[row[1].slice(1),row]))
 const flat=new Map(table.rows.map(row=>[row[0]+'\0'+row[1],row]))
 /** @type {Origin[]} */
 const records=[]
 /** @type {Map<string, string>} */
 const markedSources=new Map()
 for(const file of result.sources){
  if(!file.remaining.length)continue
  const source=sources.get(file.source)
  if(source===undefined||sha(source)!==file.sourceHash||source.includes('__SF_BUILTIN_ASSEMBLY_'))fail()
  const method=METHOD_SITES[file.source]
  if(method&&(file.sourceHash!==method.hash||!same(file.remaining.map(r=>r.start),methodStarts(file.source))))fail()
  /** @type {(record:CodeOccurrence)=>SourceRole|undefined} */
  const scope=method?record=>methodProperty(file.source,record.start)?{kind:'reviewed-method'}:undefined
   :createBuiltinAssemblyScope(file.source,source,roots[file.source])
  const found=collectCodeText(file.source,source,{includeEnglish:true}),positions=new Map(found.records.map(r=>[r.start+':'+r.end,r])),edits=[]
  for(const loc of file.remaining){const record=positions.get(loc.start+':'+loc.end);if(!record||!['string','template'].includes(record.kind))fail();const site=scope(record);if(!site)continue;const id=records.length;records.push({...record,file,site,uses:[]});edits.push({at:record.start,text:'("__SF_BUILTIN_ASSEMBLY_'+id+'_BEGIN__"+('},{at:record.end,text:')+"__SF_BUILTIN_ASSEMBLY_'+id+'_END__")'})}
  let marked=source;for(const e of edits.sort((a,b)=>b.at-a.at))marked=marked.slice(0,e.at)+e.text+marked.slice(e.at);markedSources.set(path.join(root,file.source),marked)
 }
 const [original,marked]=await Promise.all([compile(root),compile(root,markedSources)])
 if(!same(original.seeds,templates.map(t=>t.seed))||!same(original.inputs,marked.inputs))fail()
 for(const seed of original.seeds)if(!same(seed,rows.get(seed.assetId)?.[2]))fail()
 /** @param {unknown} value @param {string} assetId @param {SourcePath} [parts] @returns {unknown} */
 function restore(value,assetId,parts=[]){
  if(typeof value==='string'){
   for(const match of value.matchAll(/__SF_BUILTIN_ASSEMBLY_(\d+)_BEGIN__/g)){
    const id=+match[1];if(!records[id]||!value.includes('__SF_BUILTIN_ASSEMBLY_'+id+'_END__'))fail()
    records[id].uses.push({assetId,parts})
   }
   return value.replace(/__SF_BUILTIN_ASSEMBLY_\d+_(?:BEGIN|END)__/g,'')
  }
  if(Array.isArray(value))return value.map((v,i)=>restore(v,assetId,[...parts,i]))
  if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([key,v])=>[key,restore(v,assetId,[...parts,key])]))
  return value
 }
 if(!same(original.seeds,marked.seeds.map(seed=>restore(seed,seed.assetId))))fail()
 const captions=captionKeys(fs.readFileSync(path.join(root,'src/i18n/prompt-library-labels.ts'),'utf8'))
 const captionResources=locales.map(locale=>
  /** @type {Record<string, unknown>} */ (JSON.parse(fs.readFileSync(path.join(root,'src/i18n/domains/prompt-library',locale+'.json'),'utf8'))))
 /** @param {unknown} value */
 function nonemptyTranslation(value) {
  if(typeof value!=='string'||!value.trim())fail()
  return value
 }
 let compiled=0,superseded=0,captionCount=0
 for(const record of records){
  const {file,site,uses}=record,base={start:record.start,end:record.end,textHash:sha(record.text)},remove=()=>{file.remaining=file.remaining.filter(r=>r.start!==record.start||r.end!==record.end)}
  if(uses.length){
   if(site.kind==='reviewed-method'){
    if(uses.some(use=>pointer(use.parts)!==methodProperty(file.source,record.start)))fail()
   }else if(uses.some(use=>pointer(use.parts)!=='/systemPrompt'))continue
   const projections=[...new Map(uses.map(({assetId,parts})=>{const row=rows.get(assetId),values=locales.map((_,i)=>nonemptyTranslation(at(row?.[i+2],parts)));return[assetId+pointer(parts),{assetId,property:pointer(parts),valueRole:'compiled-native-field',localeValueHashes:Object.fromEntries(locales.map((l,i)=>[l,sha(values[i])]))}]})).values()]
   const references=[...new Set(projections.map(p=>p.assetId))].sort().map(/** @returns {ResourceReference} */ id=>['prompts','/'+id])
   file.bindings.push({...base,references,projections});compiled++;remove()
  }else if(site.kind==='reviewed-method'){fail()
  }else if(site.kind==='seed-field'&&site.direct&&fields.has(site.property)&&['story.generate','scene.verify'].includes(site.moduleKey)){
   const row=rows.get(site.assetId),values=locales.map((_,i)=>nonemptyTranslation(at(row?.[i+2],[site.property])))
   ;(file.superseded??=[]).push({...base,references:[['prompts','/'+site.assetId]],replacement:{assetId:site.assetId,property:'/'+site.property,localeValueHashes:Object.fromEntries(locales.map((l,i)=>[l,sha(values[i])]))}});superseded++;remove()
  }else if(site.kind==='genre-caption'){
   const key=captions[site.id]?.[site.property==='label'?'name':'description'],row=flat.get('domain:prompt-library\0/'+key)
   if(!row||row[2]!==record.text)fail()
   const values=locales.map((_,i)=>{
    const value=nonemptyTranslation(row[i+2])
    if(captionResources[i][key]!==value||i>0&&/\p{Script=Han}/u.test(value))fail()
    return value
   })
   ;(file.captions??=[]).push({...base,references:[['domain:prompt-library','/'+key]],caption:{id:site.id,catalog:'domain:prompt-library',key:'/'+key,localeValueHashes:Object.fromEntries(locales.map((l,i)=>[l,sha(values[i])]))}});captionCount++;remove()
  }
 }
 const compilerTrace={kind:'reviewed-builtin-assembly.v1',templates:original.seeds.length,tracedOrigins:records.length,compiledOrigins:compiled,supersededOrigins:superseded,captionOrigins:captionCount,fullCompiledContentRestoredExactly:true,closedSourceReadsOnly:true}
 for(const file of result.sources)if(records.some(r=>r.file===file))file.assemblyTrace=compilerTrace
 return {compilerTrace,inputs:original.inputs,captionInputs:['src/i18n/prompt-library-labels.ts','src/i18n/prompt-library.ts',...locales.map(l=>'src/i18n/domains/prompt-library/'+l+'.json')]}
}
