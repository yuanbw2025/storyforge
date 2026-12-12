import fs from 'node:fs'
import path from 'node:path'
import {createHash} from 'node:crypto'
import {isDeepStrictEqual} from 'node:util'
import {build} from 'esbuild'
import ts from 'typescript'
import {collectCodeText} from './collect-source-text.mjs'
import {createSourceSymbolChecker} from './project-copy-bindings.mjs'

const locales=['zh-CN','en','fr','de','it','es']
const sha=value=>createHash('sha256').update(value).digest('hex')
const same=(a,b)=>isDeepStrictEqual(JSON.parse(JSON.stringify(a)),JSON.parse(JSON.stringify(b)))
const fail=()=>{throw Error('I18N_BUILTIN_ASSEMBLY_ORIGIN_INVALID')}
const at=(value,parts)=>parts.reduce((current,key)=>current?.[key],value)
const pointer=parts=>'/'+parts.map(p=>String(p).replaceAll('~','~0').replaceAll('/','~1')).join('/')
const fields=new Set(['description','systemPrompt','userPromptTemplate'])
const contains=(parent,node)=>node.pos>=parent.pos&&node.end<=parent.end

/** Only closed seed fields, private constants and the existing bounded
 * preparation factory may own a compiled origin. A console/export read does
 * not become covered just because the same text also occurs in a template. */
export function createBuiltinAssemblyScope(file,source,names){
 const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
 if(tree.parseDiagnostics.length)fail()
 const checker=createSourceSymbolChecker(tree),nodes=new Map(),decls=new Map(),references=new Map()
 function inventory(node){
  nodes.set(node.getStart(tree)+':'+node.end,node)
  if(ts.isVariableDeclaration(node)&&ts.isIdentifier(node.name)&&node.parent.parent.parent===tree)decls.set(node.name.text,node)
  if(ts.isIdentifier(node)){
   const symbol=ts.isExportSpecifier(node.parent)?checker.getExportSpecifierLocalTargetSymbol(node.parent):checker.getSymbolAtLocation(node)
   if(symbol){if(!references.has(symbol))references.set(symbol,[]);references.get(symbol).push(node)}
  }
  ts.forEachChild(node,inventory)
 }
 inventory(tree)
 const roots=names.map(name=>decls.get(name))
 if(roots.some(d=>!d||!(d.parent.flags&ts.NodeFlags.Const)||!ts.isArrayLiteralExpression(d.initializer)))fail()
 const exportName=file.endsWith('core.ts')?'CORE_PROMPT_SEEDS':file.endsWith('tools.ts')?'TOOL_PROMPT_SEEDS':file.endsWith('extended.ts')?'EXTENDED_GENRE_PACK_SEEDS':file.endsWith('genre-packs.ts')?'GENRE_PACK_SEEDS':'INSPIRATION_PREPARATION_PROMPT_SEEDS'
 const exported=decls.get(exportName)
 const closedRoots=!!exported?.initializer&&roots.every(d=>(references.get(checker.getSymbolAtLocation(d.name))??[]).every(n=>n===d.name||contains(exported.initializer,n)))
 function seedOwner(node){
  let property
  for(let p=node;p;p=p.parent){
   if(!property&&ts.isPropertyAssignment(p))property=p
   if(ts.isObjectLiteralExpression(p)){
    const id=p.properties.find(x=>ts.isPropertyAssignment(x)&&x.name.getText(tree)==='assetId')?.initializer
    const module=p.properties.find(x=>ts.isPropertyAssignment(x)&&x.name.getText(tree)==='moduleKey')?.initializer
    if(id&&ts.isStringLiteral(id)&&module&&ts.isStringLiteral(module)&&roots.some(r=>contains(r.initializer,p)))
     return {assetId:id.text,moduleKey:module.text,property:property?.name.getText(tree),direct:property?.initializer===node}
   }
  }
 }
 function closedDeclaration(declaration,call){
  if(declaration.parent?.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword)||declaration.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))return false
  const refs=references.get(checker.getSymbolAtLocation(declaration.name))??[]
  return refs.length>1&&refs.every(n=>n===declaration.name||call(n))
 }
 function boundedPreparation(fn){
  if(fn.parameters.length!==1||fn.parameters[0].name.getText(tree)!=='mode'||fn.parameters[0].initializer||fn.parameters[0].dotDotDotToken||fn.body?.statements.length!==2)return false
  const statement=fn.body.statements[0],returned=fn.body.statements[1]
  if(!ts.isVariableStatement(statement)||!(statement.declarationList.flags&ts.NodeFlags.Const)||statement.declarationList.declarations.length!==1||!ts.isReturnStatement(returned)||!ts.isTemplateExpression(returned.expression))return false
  const declaration=statement.declarationList.declarations[0],value=declaration.initializer
  if(declaration.name.getText(tree)!=='method'||!value||!ts.isElementAccessExpression(value)||value.argumentExpression.getText(tree)!=='mode'||!ts.isObjectLiteralExpression(value.expression))return false
  if(value.expression.properties.some(p=>!ts.isPropertyAssignment(p)||!ts.isStringLiteralLike(p.initializer)))return false
  const spans=returned.expression.templateSpans
  if(spans.length!==2||!ts.isElementAccessExpression(spans[0].expression)||spans[0].expression.expression.getText(tree)!=='INSPIRATION_PREPARATION_LABELS'||spans[0].expression.argumentExpression.getText(tree)!=='mode'||spans[1].expression.getText(tree)!=='method')return false
  const imported=checker.getSymbolAtLocation(spans[0].expression.expression)?.declarations?.[0]
  return !!imported&&ts.isImportSpecifier(imported)&&(imported.propertyName??imported.name).text==='INSPIRATION_PREPARATION_LABELS'&&imported.parent.parent.parent.moduleSpecifier.text==='../inspiration/preparation-contract'
 }
 return record=>{
  const node=nodes.get(record.start+':'+record.end)
  if(!closedRoots||!node)return undefined
  const owner=seedOwner(node)
  if(owner&&fields.has(owner.property))return {...owner,kind:'seed-field'}
  if(ts.isVariableDeclaration(node.parent)&&node.parent.initializer===node&&ts.isStringLiteralLike(node)){
   const d=node.parent
   if(!(d.parent.flags&ts.NodeFlags.Const)||d.parent.parent.parent!==tree||d.parent.parent.modifiers?.length)return undefined
   if(closedDeclaration(d,n=>seedOwner(n)?.property==='systemPrompt'&&n.parent.initializer===n))return {kind:'closed-constant'}
  }
  let fn=node.parent;while(fn&&!ts.isFunctionDeclaration(fn))fn=fn.parent
  if(fn?.name?.text==='preparationSystemPrompt'&&file==='src/lib/ai/prompt-seeds-preparation.ts'&&!fn.modifiers?.length
   &&boundedPreparation(fn)
   &&closedDeclaration(fn,n=>ts.isCallExpression(n.parent)&&n.parent.expression===n&&n.parent.arguments.length===1
    &&ts.isStringLiteral(n.parent.arguments[0])&&seedOwner(n)?.property==='systemPrompt'))return {kind:'closed-preparation-factory'}
  let p=node.parent
  while(p&&!ts.isVariableDeclaration(p))p=p.parent
  if(file==='src/lib/ai/prompt-seeds-genre-packs.ts'&&p?.name.getText(tree)==='GENRE_PACKS'
   &&(references.get(checker.getSymbolAtLocation(p.name))??[]).every(n=>n===p.name)
   &&ts.isArrayLiteralExpression(p.initializer)&&ts.isPropertyAssignment(node.parent)
   &&['label','description'].includes(node.parent.name.getText(tree))&&ts.isObjectLiteralExpression(node.parent.parent)){
   const id=node.parent.parent.properties.find(v=>ts.isPropertyAssignment(v)&&v.name.getText(tree)==='id')?.initializer
   if(id&&ts.isStringLiteral(id))return {kind:'genre-caption',id:id.text,property:node.parent.name.getText(tree)}
  }
 }
}

async function compile(root,markedSources){
 const result=await build({absWorkingDir:root,stdin:{resolveDir:root,contents:`import {SYSTEM_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds';import {NOVEL_CONTENT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-novel';import {CRAFT_PROMPT_SEEDS} from './src/lib/ai/prompt-seeds-craft';export const seeds=[...SYSTEM_PROMPT_SEEDS,...NOVEL_CONTENT_PROMPT_SEEDS,...CRAFT_PROMPT_SEEDS];`},bundle:true,platform:'node',format:'esm',write:false,metafile:true,logLevel:'silent',plugins:[{name:'builtin-origin',setup(builder){builder.onLoad({filter:/prompt-seeds-.*\.ts$/},args=>markedSources?.has(args.path)?{contents:markedSources.get(args.path),loader:'ts'}:undefined)}}]})
 const seeds=(await import('data:text/javascript;base64,'+Buffer.from(result.outputFiles[0].text).toString('base64'))).seeds
 return {seeds,inputs:Object.keys(result.metafile.inputs).filter(file=>file!=='<stdin>').sort()}
}

function captionKeys(source){
 const tree=ts.createSourceFile('src/i18n/prompt-library-labels.ts',source,ts.ScriptTarget.Latest,true),result={}
 function visit(node){if(ts.isVariableDeclaration(node)&&node.name.getText(tree)==='PROMPT_GENRE_LABELS'){
  if(!ts.isObjectLiteralExpression(node.initializer))fail()
  for(const entry of node.initializer.properties){if(!ts.isPropertyAssignment(entry)||!ts.isStringLiteral(entry.name)||!ts.isObjectLiteralExpression(entry.initializer))fail();const values={};for(const p of entry.initializer.properties){if(!ts.isPropertyAssignment(p)||!ts.isStringLiteral(p.initializer))fail();values[p.name.getText(tree)]=p.initializer.text}result[entry.name.text]=values}
 }ts.forEachChild(node,visit)}visit(tree);return result
}

/** Trace only previously unresolved positions. Stripping markers must restore
 * all 251 (or current total) compiled templates exactly, including every
 * non-text field. All source/module/consumer inputs remain hash witnessed. */
export async function completeBuiltinAssemblyOrigins({root,result,sources,templates,table,roots}){
 const rows=new Map(table.rows.filter(row=>row[0]==='prompts').map(row=>[row[1].slice(1),row]))
 const flat=new Map(table.rows.map(row=>[row[0]+'\0'+row[1],row])),records=[],markedSources=new Map()
 for(const file of result.sources){
  if(!file.remaining.length)continue
  const source=sources.get(file.source),scope=createBuiltinAssemblyScope(file.source,source,roots[file.source])
  if(sha(source)!==file.sourceHash||source.includes('__SF_BUILTIN_ASSEMBLY_'))fail()
  const found=collectCodeText(file.source,source,{includeEnglish:true}),positions=new Map(found.records.map(r=>[r.start+':'+r.end,r])),edits=[]
  for(const loc of file.remaining){const record=positions.get(loc.start+':'+loc.end);if(!record||!['string','template'].includes(record.kind))fail();const site=scope(record);if(!site)continue;const id=records.length;records.push({...record,id,file,site,uses:[]});edits.push({at:record.start,text:'("__SF_BUILTIN_ASSEMBLY_'+id+'_BEGIN__"+('},{at:record.end,text:')+"__SF_BUILTIN_ASSEMBLY_'+id+'_END__")'})}
  let marked=source;for(const e of edits.sort((a,b)=>b.at-a.at))marked=marked.slice(0,e.at)+e.text+marked.slice(e.at);markedSources.set(path.join(root,file.source),marked)
 }
 const [original,marked]=await Promise.all([compile(root),compile(root,markedSources)])
 if(!same(original.seeds,templates.map(t=>t.seed))||!same(original.inputs,marked.inputs))fail()
 for(const seed of original.seeds)if(!same(seed,rows.get(seed.assetId)?.[2]))fail()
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
 const captionResources=locales.map(locale=>JSON.parse(fs.readFileSync(path.join(root,'src/i18n/domains/prompt-library',locale+'.json'),'utf8')))
 let compiled=0,superseded=0,captionCount=0
 for(const record of records){
  const {file,site,uses}=record,base={start:record.start,end:record.end,textHash:sha(record.text)},remove=()=>{file.remaining=file.remaining.filter(r=>r.start!==record.start||r.end!==record.end)}
  if(uses.length){
   if(uses.some(use=>pointer(use.parts)!=='/systemPrompt'))continue
   const projections=[...new Map(uses.map(({assetId,parts})=>{const row=rows.get(assetId),values=locales.map((_,i)=>at(row[i+2],parts));if(values.some(v=>typeof v!=='string'||!v.trim()))fail();return[assetId+pointer(parts),{assetId,property:pointer(parts),valueRole:'compiled-native-field',localeValueHashes:Object.fromEntries(locales.map((l,i)=>[l,sha(values[i])]))}]})).values()]
   file.bindings.push({...base,references:[...new Set(projections.map(p=>p.assetId))].sort().map(id=>['prompts','/'+id]),projections});compiled++;remove()
  }else if(site.kind==='seed-field'&&site.direct&&fields.has(site.property)&&['story.generate','scene.verify'].includes(site.moduleKey)){
   const row=rows.get(site.assetId),values=locales.map((_,i)=>row?.[i+2]?.[site.property]);if(values.some(v=>typeof v!=='string'||!v.trim()))fail()
   ;(file.superseded??=[]).push({...base,references:[['prompts','/'+site.assetId]],replacement:{assetId:site.assetId,property:'/'+site.property,localeValueHashes:Object.fromEntries(locales.map((l,i)=>[l,sha(values[i])]))}});superseded++;remove()
  }else if(site.kind==='genre-caption'){
   const key=captions[site.id]?.[site.property==='label'?'name':'description'],row=flat.get('domain:prompt-library\0/'+key)
   if(!row||row[2]!==record.text||locales.some((_,i)=>captionResources[i][key]!==row[i+2]||typeof row[i+2]!=='string'||!row[i+2].trim()||i>0&&/\p{Script=Han}/u.test(row[i+2])))fail()
   ;(file.captions??=[]).push({...base,references:[['domain:prompt-library','/'+key]],caption:{id:site.id,catalog:'domain:prompt-library',key:'/'+key,localeValueHashes:Object.fromEntries(locales.map((l,i)=>[l,sha(row[i+2])]))}});captionCount++;remove()
  }
 }
 const compilerTrace={kind:'reviewed-builtin-assembly.v1',templates:original.seeds.length,tracedOrigins:records.length,compiledOrigins:compiled,supersededOrigins:superseded,captionOrigins:captionCount,fullCompiledContentRestoredExactly:true,closedSourceReadsOnly:true}
 for(const file of result.sources)if(records.some(r=>r.file===file))file.assemblyTrace=compilerTrace
 return {compilerTrace,inputs:original.inputs,captionInputs:['src/i18n/prompt-library-labels.ts','src/i18n/prompt-library.ts',...locales.map(l=>'src/i18n/domains/prompt-library/'+l+'.json')]}
}
