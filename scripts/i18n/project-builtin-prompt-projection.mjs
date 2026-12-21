import {METHOD_SITES,methodProperty,methodStarts} from './project-builtin-method-sites.mjs'
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {execFileSync} from 'node:child_process'
import {isDeepStrictEqual as same} from 'node:util'
import {build} from 'esbuild'
import ts from 'typescript'
import {collectCodeText} from './collect-source-text.mjs'
import {createSourceSymbolChecker} from './project-copy-bindings.mjs'
import {completeBuiltinAssemblyOrigins} from './project-builtin-assembled-origins.mjs'
import {craftedPromptOrigins,CRAFT_PROMPT_SOURCE} from './project-crafted-prompt-origins.mjs'
import {parsePromptResource,assertPromptTranslation} from '../../src/i18n/prompt-contract.mjs'

export const BUILTIN_PROMPT_PROJECTION_MANIFEST='docs/roadmap/internationalization-builtin-prompt-manifest.json'
export const BUILTIN_PROMPT_SOURCE_ROOTS={
 'src/lib/ai/prompt-seeds-core.ts':['CORE_PROMPT_BASE_SEEDS'],
 'src/lib/ai/prompt-seeds-tools.ts':['TOOL_PROMPT_BASE_SEEDS'],
 'src/lib/ai/prompt-seeds-genre-packs.ts':['HISTORICAL','XIANXIA','YANQING','REALISM','SUSPENSE','CONTINUE_TEMPLATES'],
 'src/lib/ai/prompt-seeds-genre-packs-extended.ts':['XUANHUAN','WUXIA','DUSHI','LISHI','SCIFI','MOSHI','CHUANYUE','CHONGSHENG','XITONG','WUXIAN','CYBERPUNK','CTHULHU','ZHONGTIAN','ZHENGBA','XIFAN','YOUXI'],
 'src/lib/ai/prompt-seeds-preparation.ts':['INSPIRATION_PREPARATION_PROMPT_SEEDS'],
}
const locales=['zh-CN','en','fr','de','it','es'],sha=/** @param {string | Buffer} value */ value=>createHash('sha256').update(value).digest('hex')
/** @returns {never} */
const fail=()=>{throw Error('I18N_BUILTIN_PROMPT_ORIGIN_INVALID')}
/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {readonly (string | number)[]} SourcePath */
/** @typedef {{seed: import('../../src/lib/ai/prompt-seed-type.js').PromptSeed; hash: string}} TemplateVersion */
/** @typedef {{entries: Record<string, {sourceHash: string}>}} PromptCatalog */
/** @typedef {{assetId: string; property: string; valueRole: string;
 * localeValueHashes: Record<string, string>; displayProperty?: string; displayValueHashes?: Record<string, string>}} FieldProjection */
/** @typedef {{symbol: ts.Symbol; declaration: ts.VariableDeclaration}} ClosedConstant */
/** @typedef {{node: ts.StringLiteralLike; projections: FieldProjection[]; constant?: ClosedConstant}} Origin */
/** @param {SourcePath} parts */
const pointer=parts=>'/'+parts.map(p=>String(p).replaceAll('~','~0').replaceAll('/','~1')).join('/')
/** @param {unknown} value @param {SourcePath} parts */
function at(value,parts){
 for(const part of parts){
  if(value===null||typeof value!=='object'||!Object.hasOwn(value,part))return undefined
  value=(/** @type {Record<string | number, unknown>} */ (value))[part]
 }
 return value
}
/** @param {unknown} value @returns {value is string} */
const hasText=value=>typeof value==='string'&&value.trim().length>0
/** @param {ts.SourceFile} tree @param {string} file
 * @param {ReadonlyMap<string, ts.VariableDeclaration>} declarations
 * @param {readonly string[]} names @param {ts.TypeChecker} checker */
function assertRootExport(tree,file,declarations,names,checker){
 for(const name of names){const d=declarations.get(name);if(!d||!(d.parent.flags&ts.NodeFlags.Const)||d.parent.parent.parent!==tree)fail()}
 const exported=file.endsWith('core.ts')?'CORE_PROMPT_SEEDS':file.endsWith('tools.ts')?'TOOL_PROMPT_SEEDS':file.endsWith('extended.ts')?'EXTENDED_GENRE_PACK_SEEDS':file.endsWith('genre-packs.ts')?'GENRE_PACK_SEEDS':'INSPIRATION_PREPARATION_PROMPT_SEEDS'
 const declaration=declarations.get(exported)
 const statement=declaration?.parent.parent
 if(!declaration?.initializer||!statement||!ts.isVariableStatement(statement)||!statement.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))fail()
 const expression=declaration.initializer
 if(exported==='CORE_PROMPT_SEEDS'||exported==='TOOL_PROMPT_SEEDS'){
  if(!ts.isCallExpression(expression)||!ts.isPropertyAccessExpression(expression.expression)||expression.expression.name.text!=='map'||!ts.isIdentifier(expression.expression.expression)||expression.expression.expression.text!==names[0]||expression.arguments.length!==1||!ts.isIdentifier(expression.arguments[0]))fail()
  const importer=checker.getSymbolAtLocation(expression.arguments[0])?.declarations?.[0]
  if(!importer||!ts.isImportSpecifier(importer)||(importer.propertyName??importer.name).text!=='withPreparationContentMethods')fail()
  const importDeclaration=importer.parent.parent.parent
  if(!ts.isImportDeclaration(importDeclaration))fail()
  const specifier=importDeclaration.moduleSpecifier
  if(!ts.isStringLiteral(specifier)||specifier.text!=='./prompt-seeds-content-methods')fail()
 }else if(exported==='INSPIRATION_PREPARATION_PROMPT_SEEDS'){
  if(names.length!==1||declaration!==declarations.get(names[0]))fail()
 }else{
  if(!ts.isArrayLiteralExpression(expression))fail()
  const spreads=expression.elements.map(/** @param {ts.Node} n */ n=>ts.isSpreadElement(n)&&ts.isIdentifier(n.expression)?n.expression.text:null)
  if(!same(spreads,[...names,...(exported==='GENRE_PACK_SEEDS'?['EXTENDED_GENRE_PACK_SEEDS']:[])]))fail()
 }
}
export const REVIEWED_BUILTIN_PROMPT_CONSUMERS={
  "src/lib/storyforge-mcp/prompt-library.ts": "7cc43abc418a69fa0832387dde87faadec6f40fedfd96b7aa273af4b9995ff85",
  "src/i18n/prompt-library-labels.ts": "596601b9b87e4e4cc80bf2a034146aece0eef993af72c3d6129f91b93e9271f2",
  "src/i18n/builtin-prompts.ts": "47383ff529032f126e040a59ec7da7639d37e4bd7d15a6ff4e46ff1e3054f520",
  "src/stores/prompt.ts": "253f872d5d79725fbcd26c030dd4219c98f83326ebe7e9049bd52986d8e73428",
  "src/lib/ai/prompt-seeds.ts": "4ed897b40258f7c9297678c245e54f5cb7d7785be2ad14d72247ba00b92723c3",
  "src/components/settings/prompt/PromptTemplateEditor.tsx": "80cc67037e143c93046174416a5810e6138b1d2f586b7401fc309490a2f314ec",
 "src/lib/agent/run/worldview-field-v2-durable.ts": "3ebdae9ef7aefb06ec73bcc56996e1adbc9cdfee86d50ef84baa5355c7298968",
 "src/lib/agent/story-core-copilot.ts": "0f30d504a2f4bd55f174916175e013d40142c7885bc61e7702f657cc5f5102d0",
 "src/lib/agent/worldview-field-copilot.ts": "7f79e2d8df7ea4ff0a0b043ccb64fc774c4ad74a21d87cb6da4753153f2dd5f7",
 "src/lib/ai/adapters/structured-extract-adapter.ts": "fa1d9dc7ed753731bd95647736b55578915400c540af21cb04d76cd5607eb380",
 "src/lib/ai/prompt-seeds-content-methods.ts": "911a7574e68fcb6e162f88f74b47aa60985fab4ce3f9026d6ae56ad19d66ed5f",
  "src/lib/inspiration/prompt-selection-locale.ts": "e767944f22a4c26bf0003ef4339744006aa1620d5a7ffd9d481e729acc5849a6",
  "src/lib/agent/world-field-template.ts": "472985ab90a1c3c3d47766384d635da07491c1273c54ed7ebb4e7b17194a2b0a",
  "src/lib/ai/prompt-engine.ts": "02d3502716857b56bc6ac0c799205e4c2be29c3e3a59516ff1840124bfe80c95",
  "src/lib/ai/prompt-parameter-labels.ts": "275d855d42b86126e7173022deafdfa854d729bfc651c250324a1dab87dbc6a0",
  "src/components/settings/prompt/PromptManagerPanel.tsx": "8240e9f33efa0fd6dbb4d5b6e032cbb3fc6befc559728bba3643fae0cb61d05a"
}

/** @param {ReadonlyMap<string, string>} sources */
export function assertReviewedBuiltinPromptConsumers(sources){
 for(const[file,hash]of Object.entries(REVIEWED_BUILTIN_PROMPT_CONSUMERS)){
  const source=sources.get(file)
  if(typeof source!=='string'||sha(source)!==hash)throw Error('I18N_BUILTIN_PROMPT_CONSUMER_REVIEW_REQUIRED')
 }
}

/** Only an explicit seed object in a declared array, or its closed private
 * string constant, can own an origin. Equal text elsewhere is never matched.
 * @param {{sources: ReadonlyMap<string, string>; templates: readonly TemplateVersion[];
 * table: {rows: TranslationRow[]}; catalog: PromptCatalog; resources: Readonly<Record<string, unknown>>;
 * roots?: Readonly<Record<string, readonly string[]>>}} input */
export function builtinPromptProjection({sources,templates,table,catalog,resources,roots=BUILTIN_PROMPT_SOURCE_ROOTS}){
 const originals=new Map(templates.map(entry=>[entry.seed.assetId,entry])),rows=new Map(table.rows.filter(r=>r[0]==='prompts').map(r=>[r[1].slice(1),r]))
 if(!originals.size||originals.size!==templates.length||!same([...originals.keys()].sort(),Object.keys(catalog.entries).sort()))fail()
 const translations=locales.slice(1).map(locale=>parsePromptResource(resources[locale],catalog,locale))
 for(const[id,{seed,hash}]of originals){
  const row=rows.get(id)
  if(seed.scope!=='system'||!row||!same(row[2],JSON.parse(JSON.stringify(seed)))||catalog.entries[id]?.sourceHash!==hash)fail()
  for(const[i,resource]of translations.entries()){
   const entry=resource.entries[id]
   if(!entry||!same(row[i+3],entry.template))fail()
   assertPromptTranslation(seed,entry,hash)
  }
 }
 const output=[],selectedAssets=new Set()
 for(const[file,names]of Object.entries(roots)){
  const source=sources.get(file);if(typeof source!=='string')fail();const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
  if(!('parseDiagnostics' in tree)||!Array.isArray(tree.parseDiagnostics)||tree.parseDiagnostics.length)fail()
  const checker=createSourceSymbolChecker(tree),acceptedReads=new Set()
  /** @type {Map<string, ts.VariableDeclaration>} */
  const declarations=new Map()
  /** @type {Map<ts.Symbol, ts.Identifier[]>} */
  const references=new Map()
  /** @type {Map<string, Origin>} */
  const origins=new Map()
  /** @param {ts.Node} n */
  function inventory(n){if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.parent.parent.parent===tree){if(declarations.has(n.name.text))fail();declarations.set(n.name.text,n)}if(ts.isIdentifier(n)){const symbol=ts.isExportSpecifier(n.parent)?checker.getExportSpecifierLocalTargetSymbol(n.parent):checker.getSymbolAtLocation(n);if(symbol){const uses=references.get(symbol)??[];uses.push(n);references.set(symbol,uses)}}ts.forEachChild(n,inventory)}inventory(tree)
  assertRootExport(tree,file,declarations,names,checker)
  /** @param {ts.Node} n @param {string} assetId @param {SourcePath} parts @param {ClosedConstant} [constant] */
  function leaf(n,assetId,parts,constant){
   if(ts.isStringLiteralLike(n)){
    if(!n.text.trim())return
    const row=rows.get(assetId);if(!row)fail()
    const original=at(row[2],parts)
    if(original!==n.text)return // A transformed/overwritten source needs a separate proof.
    const values=locales.map((_,i)=>at(row[i+2],parts));if(!values.every(hasText))fail()
    const id=n.getStart(tree)+':'+n.end
    /** @type {Origin} */
    const record=origins.get(id)??{node:n,projections:[],constant}
    const parameter=parts[0]==='parameters'?at(row[2],['parameters',parts[1]]):undefined
    const options=at(parameter,['options'])
    const canonicalSelect=at(parameter,['type'])==='select'&&(parts[2]==='options'||parts[2]==='default')&&Array.isArray(options)&&options.includes(original)
    const displayValues=canonicalSelect?locales.map((_,i)=>i?at(row[i+2],['parameters',parts[1],'optionLabels',original]):original):values
    if(!displayValues.every(hasText))fail()
    record.projections.push({assetId,property:pointer(parts),valueRole:canonicalSelect?'stable-select-identity':'native-field',
      localeValueHashes:Object.fromEntries(locales.map((locale,i)=>[locale,sha(values[i])])),
      ...(canonicalSelect?{displayProperty:pointer(['parameters',parts[1],'optionLabels',original]),displayValueHashes:Object.fromEntries(locales.map((locale,i)=>[locale,sha(displayValues[i])]))}:{})});origins.set(id,record)
   }else if(ts.isArrayLiteralExpression(n))n.elements.forEach((item,i)=>leaf(item,assetId,[...parts,i],constant))
   else if(ts.isObjectLiteralExpression(n))for(const p of n.properties){if(ts.isPropertyAssignment(p)&&(ts.isIdentifier(p.name)||ts.isStringLiteral(p.name)))leaf(p.initializer,assetId,[...parts,p.name.text],constant)}
   else if(ts.isIdentifier(n)){
    const symbol=checker.getSymbolAtLocation(n),decls=symbol?.declarations
    if(!symbol||decls?.length!==1||!ts.isVariableDeclaration(decls[0])||!(decls[0].parent.flags&ts.NodeFlags.Const))return
    const declaration=decls[0],statement=declaration.parent.parent,initializer=declaration.initializer
    if(!initializer||!ts.isStringLiteralLike(initializer))return
    if(ts.isVariableStatement(statement)&&statement.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))return
    if(at(rows.get(assetId)?.[2],parts)!==initializer.text)return
    acceptedReads.add(n.getStart(tree));leaf(initializer,assetId,parts,{symbol,declaration})
   }
  }
  for(const name of names){
   const initializer=declarations.get(name)?.initializer
   if(!initializer||!ts.isArrayLiteralExpression(initializer))fail()
   for(const item of initializer.elements){
    if(!ts.isObjectLiteralExpression(item))fail()
    const property=item.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(tree).replace(/^["']|["']$/g,'')==='assetId')
    const id=property&&ts.isPropertyAssignment(property)?property.initializer:undefined
    if(!id||!ts.isStringLiteral(id)||!originals.has(id.text))fail()
    selectedAssets.add(id.text)
    leaf(item,id.text,[])
   }
  }
  const found=collectCodeText(file,source,{includeEnglish:true});if(found.parseErrors)fail();const bindings=[],remaining=[]
  for(const record of found.records){const origin=origins.get(record.start+':'+record.end);const constant=origin?.constant;const closed=constant?(references.get(constant.symbol)??[]).every(n=>n===constant.declaration.name||acceptedReads.has(n.getStart(tree))):true
   if(!origin||origin.node.text!==record.text||!closed){remaining.push({start:record.start,end:record.end,kind:record.kind});continue}
   const projections=[...new Map(origin.projections.map(p=>[p.assetId+'\0'+p.property,p])).values()]
   bindings.push({start:record.start,end:record.end,textHash:sha(record.text),references:[...new Set(projections.map(p=>p.assetId))].sort().map(/** @returns {[string, string]} */ id=>['prompts','/'+id]),projections})
  }
  output.push({source:file,sourceHash:sha(source),bindings,remaining})
 }
 return{schema:'storyforge.i18n.builtin-prompt-origins.v1',locales,assets:[...selectedAssets].sort(),verifiedTemplates:originals.size,sources:output,maintenance:'i18n/translations.json',consumer:'src/i18n/builtin-prompts.ts:resolveBuiltinPrompt',boundary:'Static seed origins and reviewed compiled native fields only. Author edits remain outside this proof. '}
}

const importerTargets={
 ...METHOD_SITES,
 ...Object.fromEntries(Object.keys(BUILTIN_PROMPT_SOURCE_ROOTS).map(file=>[file,[]])),
 'src/lib/ai/prompt-seeds-craft.ts':[], 'src/lib/ai/prompt-seeds.ts':[],
}
const expectedImporters={
 'src/lib/ai/prompt-seeds-content-methods.ts':['src/lib/ai/prompt-seeds-core.ts', 'src/lib/ai/prompt-seeds-tools.ts', 'src/lib/ai/prompt-seeds.ts'],
 'src/lib/creation/preparation-content-skill.ts':['src/lib/ai/prompt-seeds-content-methods.ts'],
 'src/lib/creation/story-core-content-skill.ts':['src/components/settings/prompt/PromptTemplateEditor.tsx', 'src/lib/agent/story-core-copilot.ts', 'src/lib/ai/prompt-seeds-content-methods.ts'],
 'src/lib/creation/world-entry-content-skill.ts':['src/lib/ai/adapters/structured-extract-adapter.ts', 'src/lib/ai/prompt-seeds-content-methods.ts'],
 'src/lib/creation/worldview-content-skill.ts':['src/lib/agent/run/worldview-field-v2-durable.ts', 'src/lib/agent/worldview-field-copilot.ts', 'src/lib/ai/prompt-seeds-content-methods.ts'],

 'src/lib/ai/prompt-seeds-core.ts':['src/lib/ai/prompt-seeds.ts'],
 'src/lib/ai/prompt-seeds-tools.ts':['src/lib/ai/prompt-seeds.ts'],
 'src/lib/ai/prompt-seeds-genre-packs.ts':['src/components/settings/prompt/PromptManagerPanel.tsx','src/lib/ai/prompt-seeds.ts','src/lib/storyforge-mcp/prompt-library.ts','src/stores/prompt.ts'],
 'src/lib/ai/prompt-seeds-genre-packs-extended.ts':['src/lib/ai/prompt-seeds-genre-packs.ts'],
 'src/lib/ai/prompt-seeds-preparation.ts':['src/lib/ai/prompt-seeds.ts'],
 'src/lib/ai/prompt-seeds-craft.ts':['src/i18n/builtin-prompts.ts','src/stores/prompt.ts'],
 'src/lib/ai/prompt-seeds.ts':['src/i18n/builtin-prompts.ts','src/lib/agent/world-field-template.ts','src/lib/inspiration/prompt-selection-locale.ts','src/stores/prompt.ts'],
}
/** @param {ReadonlyMap<string, string>} sources */
export function builtinPromptLiteralImporters(sources){
 /** @type {Record<string, Set<string>>} */
 const found=Object.fromEntries(Object.keys(importerTargets).map(file=>[file,new Set()]))
 for(const[file,source]of sources){
  if(!source.includes('prompt-seeds')&&!source.includes('-content-skill'))continue
  const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true)
  /** @param {ts.Node} n */
  function visit(n){
   const spec=ts.isImportDeclaration(n)||ts.isExportDeclaration(n)?n.moduleSpecifier:ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword?n.arguments[0]:undefined
   if(spec&&ts.isStringLiteral(spec)){
    const resolved=spec.text.startsWith('@/')?'src/'+spec.text.slice(2):spec.text.startsWith('.')?path.posix.normalize(path.posix.join(path.posix.dirname(file),spec.text)):''
    const target=/\.[cm]?[jt]sx?$/.test(resolved)?resolved:resolved+'.ts'
    found[target]?.add(file)
   }
   ts.forEachChild(n,visit)
  }
  visit(tree)
 }
 const result=Object.fromEntries(Object.entries(found).map(([file,files])=>[file,[...files].sort()]));if(!same(result,expectedImporters))throw Error('I18N_BUILTIN_PROMPT_CONSUMER_REVIEW_REQUIRED');return result
}
async function main(){
 const mode=process.argv[2];if(!['--check','--write'].includes(mode))fail();const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),read=/** @param {string} file */ file=>fs.readFileSync(path.join(root,file),'utf8')
 assertReviewedBuiltinPromptConsumers(new Map(Object.keys(REVIEWED_BUILTIN_PROMPT_CONSUMERS).map(file=>[file,read(file)])))
 const bundled=await build({stdin:{resolveDir:root,contents:`import{SYSTEM_PROMPT_SEEDS}from'./src/lib/ai/prompt-seeds';import{NOVEL_CONTENT_PROMPT_SEEDS}from'./src/lib/ai/prompt-seeds-novel';import{CRAFT_PROMPT_SEEDS}from'./src/lib/ai/prompt-seeds-craft';import{builtinPromptContentHash}from'./src/lib/ai/builtin-prompt-content';export const load=()=>Promise.all([...SYSTEM_PROMPT_SEEDS,...NOVEL_CONTENT_PROMPT_SEEDS,...CRAFT_PROMPT_SEEDS].map(async seed=>({seed,hash:await builtinPromptContentHash(seed)})));`},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'})
 /** @type {TemplateVersion[]} */
 const templates=await(await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'))).load()
 const sources=new Map(Object.keys(BUILTIN_PROMPT_SOURCE_ROOTS).map(file=>[file,read(file)])),catalog=JSON.parse(read('src/i18n/prompts/catalog.json')),resources=Object.fromEntries(locales.slice(1).map(locale=>[locale,JSON.parse(read(`src/i18n/prompts/${locale}.json`))]))
 /** @type {{rows: TranslationRow[]}} */
 const table=JSON.parse(read('i18n/translations.json'))
 const projection=builtinPromptProjection({sources,templates,table,catalog,resources})
 const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z','--','src/*.ts','src/*.tsx'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(Boolean)
 const literalImporters=builtinPromptLiteralImporters(new Map(files.map(file=>[file,read(file)])))
 for(const [file,site] of Object.entries(METHOD_SITES)){
  const source=read(file)
  if(sha(source)!==site.hash)fail()
  const inventory=collectCodeText(file,source,{includeEnglish:true})
  const remaining=inventory.records.filter(r=>methodProperty(file,r.start)).map(({start,end,kind})=>({start,end,kind}))
  if(inventory.parseErrors||!same(remaining.map(r=>r.start),methodStarts(file)))fail()
  sources.set(file,source)
  projection.sources.push({source:file,sourceHash:site.hash,bindings:[],remaining})
 }
 const assembly=await completeBuiltinAssemblyOrigins({root,result:projection,sources,templates,table,roots:BUILTIN_PROMPT_SOURCE_ROOTS})
 const craft=await craftedPromptOrigins({root,source:read(CRAFT_PROMPT_SOURCE),templates,rows:new Map(table.rows.filter(r=>r[0]==='prompts').map(r=>[r[1].slice(1),r]))})
 const evidence=[...new Set([...assembly.inputs,'scripts/i18n/project-builtin-method-sites.mjs',...assembly.captionInputs,'scripts/i18n/project-builtin-assembled-origins.mjs','scripts/i18n/project-builtin-prompt-source-bindings.mjs',...Object.keys(BUILTIN_PROMPT_SOURCE_ROOTS),...Object.keys(REVIEWED_BUILTIN_PROMPT_CONSUMERS),'src/lib/ai/prompt-seeds-craft.ts','scripts/i18n/project-crafted-prompt-origins.mjs','src/lib/ai/builtin-prompt-content.ts','src/lib/ai/builtin-prompt-signature.ts','src/i18n/content-signature.mjs','src/i18n/prompt-contract.mjs','src/i18n/prompts/catalog.json',...locales.slice(1).map(locale=>`src/i18n/prompts/${locale}.json`),'i18n/translations.json'])]
 const result={
  ...projection,
  assets:[...new Set([...projection.assets,...templates.filter(t=>t.seed.assetId.startsWith('CRAFT-')).map(t=>t.seed.assetId)])].sort(),
  sources:[...projection.sources,craft],
  boundary:projection.boundary+'Closed static craft factory origins are traced through compiled fields with exact full-content restoration.',
  literalImporters,
  assemblyTrace:assembly.compilerTrace,
  evidence:evidence.map(file=>({path:file,sha256:sha(read(file))})),
  generatorHash:sha(read('scripts/i18n/project-builtin-prompt-projection.mjs')),
 }
 const content=JSON.stringify(result,null,2)+'\n',target=path.join(root,BUILTIN_PROMPT_PROJECTION_MANIFEST)
 if(mode==='--write')fs.writeFileSync(target,content);else if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('I18N_BUILTIN_PROMPT_ORIGIN_STALE')
 process.stdout.write(JSON.stringify({assets:result.assets.length,verifiedTemplates:result.verifiedTemplates,sources:result.sources.length,bindings:result.sources.reduce((n,f)=>n+f.bindings.length,0),remaining:result.sources.reduce((n,f)=>n+f.remaining.length,0)})+'\n')
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main()
