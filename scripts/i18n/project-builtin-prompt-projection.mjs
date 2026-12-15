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
const locales=['zh-CN','en','fr','de','it','es'],sha=value=>createHash('sha256').update(value).digest('hex')
const fail=()=>{throw Error('I18N_BUILTIN_PROMPT_ORIGIN_INVALID')}
const pointer=parts=>'/'+parts.map(p=>String(p).replaceAll('~','~0').replaceAll('/','~1')).join('/')
function at(value,parts){for(const part of parts){if(!value||!Object.hasOwn(value,part))return undefined;value=value[part]}return value}
function assertRootExport(tree,file,declarations,names,checker){
 for(const name of names){const d=declarations.get(name);if(!d||!(d.parent.flags&ts.NodeFlags.Const)||d.parent.parent.parent!==tree)fail()}
 const exported=file.endsWith('core.ts')?'CORE_PROMPT_SEEDS':file.endsWith('tools.ts')?'TOOL_PROMPT_SEEDS':file.endsWith('extended.ts')?'EXTENDED_GENRE_PACK_SEEDS':file.endsWith('genre-packs.ts')?'GENRE_PACK_SEEDS':'INSPIRATION_PREPARATION_PROMPT_SEEDS'
 const declaration=declarations.get(exported);if(!declaration?.initializer||!declaration.parent.parent.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))fail()
 const expression=declaration.initializer
 if(exported==='CORE_PROMPT_SEEDS'||exported==='TOOL_PROMPT_SEEDS'){
  if(!ts.isCallExpression(expression)||!ts.isPropertyAccessExpression(expression.expression)||expression.expression.name.text!=='map'||!ts.isIdentifier(expression.expression.expression)||expression.expression.expression.text!==names[0]||expression.arguments.length!==1||!ts.isIdentifier(expression.arguments[0]))fail()
  const importer=checker.getSymbolAtLocation(expression.arguments[0])?.declarations?.[0]
  if(!importer||!ts.isImportSpecifier(importer)||(importer.propertyName??importer.name).text!=='withPreparationContentMethods'||importer.parent.parent.parent.moduleSpecifier.text!=='./prompt-seeds-content-methods')fail()
 }else if(exported==='INSPIRATION_PREPARATION_PROMPT_SEEDS'){
  if(names.length!==1||declaration!==declarations.get(names[0]))fail()
 }else{
  if(!ts.isArrayLiteralExpression(expression))fail()
  const spreads=expression.elements.map(n=>ts.isSpreadElement(n)&&ts.isIdentifier(n.expression)?n.expression.text:null)
  if(!same(spreads,[...names,...(exported==='GENRE_PACK_SEEDS'?['EXTENDED_GENRE_PACK_SEEDS']:[])]))fail()
 }
}
export const REVIEWED_BUILTIN_PROMPT_CONSUMERS={
  "src/lib/storyforge-mcp/prompt-library.ts": "d9bf97b95ec7736204a12b6642a6bcf4d68cf66ff2c7c1acd8e7f0b3c80d7c37",
  "src/i18n/prompt-library-labels.ts": "596601b9b87e4e4cc80bf2a034146aece0eef993af72c3d6129f91b93e9271f2",
  "src/i18n/builtin-prompts.ts": "47383ff529032f126e040a59ec7da7639d37e4bd7d15a6ff4e46ff1e3054f520",
  "src/stores/prompt.ts": "ead079e40cc3e3718d4e33d4a9999337c149a95d7415228283aa53337e011592",
  "src/lib/ai/prompt-seeds.ts": "4ed897b40258f7c9297678c245e54f5cb7d7785be2ad14d72247ba00b92723c3",
  "src/lib/ai/prompt-seeds-content-methods.ts": "911a7574e68fcb6e162f88f74b47aa60985fab4ce3f9026d6ae56ad19d66ed5f",
  "src/lib/inspiration/prompt-selection-locale.ts": "e767944f22a4c26bf0003ef4339744006aa1620d5a7ffd9d481e729acc5849a6",
  "src/lib/agent/world-field-template.ts": "472985ab90a1c3c3d47766384d635da07491c1273c54ed7ebb4e7b17194a2b0a",
  "src/lib/ai/prompt-engine.ts": "02d3502716857b56bc6ac0c799205e4c2be29c3e3a59516ff1840124bfe80c95",
  "src/lib/ai/prompt-parameter-labels.ts": "275d855d42b86126e7173022deafdfa854d729bfc651c250324a1dab87dbc6a0",
  "src/components/settings/prompt/PromptManagerPanel.tsx": "ca3d69c8c9443b96e2cd4107a3cc86cd60a5277a4685c0483aa4e20cbd42d9d3"
}

export function assertReviewedBuiltinPromptConsumers(sources){
 for(const[file,hash]of Object.entries(REVIEWED_BUILTIN_PROMPT_CONSUMERS))if(typeof sources.get(file)!=='string'||sha(sources.get(file))!==hash)throw Error('I18N_BUILTIN_PROMPT_CONSUMER_REVIEW_REQUIRED')
}

/** Only an explicit seed object in a declared array, or its closed private
 * string constant, can own an origin. Equal text elsewhere is never matched. */
export function builtinPromptProjection({sources,templates,table,catalog,resources,roots=BUILTIN_PROMPT_SOURCE_ROOTS}){
 const originals=new Map(templates.map(entry=>[entry.seed.assetId,entry])),rows=new Map(table.rows.filter(r=>r[0]==='prompts').map(r=>[r[1].slice(1),r]))
 if(!originals.size||originals.size!==templates.length||!same([...originals.keys()].sort(),Object.keys(catalog.entries).sort()))fail()
 for(const locale of locales.slice(1))parsePromptResource(resources[locale],catalog,locale)
 for(const[id,{seed,hash}]of originals){const row=rows.get(id);if(seed.scope!=='system'||!row||!same(row[2],JSON.parse(JSON.stringify(seed)))||catalog.entries[id]?.sourceHash!==hash)fail();for(const[i,locale]of locales.slice(1).entries()){const entry=resources[locale].entries[id];if(!same(row[i+3],entry.template))fail();assertPromptTranslation(seed,entry,hash)}}
 const output=[],selectedAssets=new Set()
 for(const[file,names]of Object.entries(roots)){
  const source=sources.get(file);if(typeof source!=='string')fail();const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);if(tree.parseDiagnostics.length)fail()
  const checker=createSourceSymbolChecker(tree),declarations=new Map(),references=new Map(),origins=new Map(),acceptedReads=new Set()
  function inventory(n){if(ts.isVariableDeclaration(n)&&ts.isIdentifier(n.name)&&n.parent.parent.parent===tree){if(declarations.has(n.name.text))fail();declarations.set(n.name.text,n)}if(ts.isIdentifier(n)){const symbol=ts.isExportSpecifier(n.parent)?checker.getExportSpecifierLocalTargetSymbol(n.parent):checker.getSymbolAtLocation(n);if(symbol){if(!references.has(symbol))references.set(symbol,[]);references.get(symbol).push(n)}}ts.forEachChild(n,inventory)}inventory(tree)
  assertRootExport(tree,file,declarations,names,checker)
  function leaf(n,assetId,parts,constant){
   if(ts.isStringLiteralLike(n)){
    if(!n.text.trim())return
    const row=rows.get(assetId),original=at(row[2],parts)
    if(original!==n.text)return // A transformed/overwritten source needs a separate proof.
    const values=locales.map((_,i)=>at(row[i+2],parts));if(values.some(v=>typeof v!=='string'||!v.trim()))fail()
    const id=n.getStart(tree)+':'+n.end,record=origins.get(id)??{node:n,projections:[],constant}
    const parameter=parts[0]==='parameters'?row[2].parameters?.[parts[1]]:undefined
    const canonicalSelect=parameter?.type==='select'&&(parts[2]==='options'||parts[2]==='default')&&parameter.options.includes(original)
    const displayValues=canonicalSelect?locales.map((locale,i)=>i?row[i+2].parameters[parts[1]].optionLabels[original]:original):values
    if(displayValues.some(v=>typeof v!=='string'||!v.trim()))fail()
    record.projections.push({assetId,property:pointer(parts),valueRole:canonicalSelect?'stable-select-identity':'native-field',
      localeValueHashes:Object.fromEntries(locales.map((locale,i)=>[locale,sha(values[i])])),
      ...(canonicalSelect?{displayProperty:pointer(['parameters',parts[1],'optionLabels',original]),displayValueHashes:Object.fromEntries(locales.map((locale,i)=>[locale,sha(displayValues[i])]))}:{})});origins.set(id,record)
   }else if(ts.isArrayLiteralExpression(n))n.elements.forEach((item,i)=>leaf(item,assetId,[...parts,i],constant))
   else if(ts.isObjectLiteralExpression(n))for(const p of n.properties){if(ts.isPropertyAssignment(p)&&(ts.isIdentifier(p.name)||ts.isStringLiteral(p.name)))leaf(p.initializer,assetId,[...parts,p.name.text],constant)}
   else if(ts.isIdentifier(n)){
    const symbol=checker.getSymbolAtLocation(n),decls=symbol?.declarations
    if(decls?.length!==1||!ts.isVariableDeclaration(decls[0])||!(decls[0].parent.flags&ts.NodeFlags.Const)||!decls[0].initializer||!ts.isStringLiteralLike(decls[0].initializer))return
    const declaration=decls[0],statement=declaration.parent.parent
    if(statement.modifiers?.some(m=>m.kind===ts.SyntaxKind.ExportKeyword))return
    if(at(rows.get(assetId)[2],parts)!==declaration.initializer.text)return
    acceptedReads.add(n.getStart(tree));leaf(declaration.initializer,assetId,parts,{symbol,declaration})
   }
  }
  for(const name of names){const declaration=declarations.get(name);if(!declaration?.initializer||!ts.isArrayLiteralExpression(declaration.initializer))fail();for(const item of declaration.initializer.elements){if(!ts.isObjectLiteralExpression(item))fail();const id=item.properties.find(p=>ts.isPropertyAssignment(p)&&p.name.getText(tree).replace(/^["']|["']$/g,'')==='assetId')?.initializer;if(!id||!ts.isStringLiteral(id)||!originals.has(id.text))fail();selectedAssets.add(id.text);leaf(item,id.text,[])}}
  const found=collectCodeText(file,source,{includeEnglish:true});if(found.parseErrors)fail();const bindings=[],remaining=[]
  for(const record of found.records){const origin=origins.get(record.start+':'+record.end);const closed=origin?.constant?(references.get(origin.constant.symbol)??[]).every(n=>n===origin.constant.declaration.name||acceptedReads.has(n.getStart(tree))):true
   if(!origin||origin.node.text!==record.text||!closed){remaining.push({start:record.start,end:record.end,kind:record.kind});continue}
   const projections=[...new Map(origin.projections.map(p=>[p.assetId+'\0'+p.property,p])).values()]
   bindings.push({start:record.start,end:record.end,textHash:sha(record.text),references:[...new Set(projections.map(p=>p.assetId))].sort().map(id=>['prompts','/'+id]),projections})
  }
  output.push({source:file,sourceHash:sha(source),bindings,remaining})
 }
 return{schema:'storyforge.i18n.builtin-prompt-origins.v1',locales,assets:[...selectedAssets].sort(),verifiedTemplates:originals.size,sources:output,maintenance:'i18n/translations.json',consumer:'src/i18n/builtin-prompts.ts:resolveBuiltinPrompt',boundary:'Exact static seed origins only;composed/overwritten/unrelated/author text stays outside this proof.'}
}

const importerTargets={
 ...Object.fromEntries(Object.keys(BUILTIN_PROMPT_SOURCE_ROOTS).map(file=>[file,[]])),
 'src/lib/ai/prompt-seeds-craft.ts':[], 'src/lib/ai/prompt-seeds.ts':[],
}
const expectedImporters={
 'src/lib/ai/prompt-seeds-core.ts':['src/lib/ai/prompt-seeds.ts'],
 'src/lib/ai/prompt-seeds-tools.ts':['src/lib/ai/prompt-seeds.ts'],
 'src/lib/ai/prompt-seeds-genre-packs.ts':['src/components/settings/prompt/PromptManagerPanel.tsx','src/lib/ai/prompt-seeds.ts','src/lib/storyforge-mcp/prompt-library.ts','src/stores/prompt.ts'],
 'src/lib/ai/prompt-seeds-genre-packs-extended.ts':['src/lib/ai/prompt-seeds-genre-packs.ts'],
 'src/lib/ai/prompt-seeds-preparation.ts':['src/lib/ai/prompt-seeds.ts'],
 'src/lib/ai/prompt-seeds-craft.ts':['src/i18n/builtin-prompts.ts','src/stores/prompt.ts'],
 'src/lib/ai/prompt-seeds.ts':['src/i18n/builtin-prompts.ts','src/lib/agent/world-field-template.ts','src/lib/inspiration/prompt-selection-locale.ts','src/stores/prompt.ts'],
}
export function builtinPromptLiteralImporters(sources){
 const found=Object.fromEntries(Object.keys(importerTargets).map(file=>[file,new Set()]))
 for(const[file,source]of sources){if(!source.includes('prompt-seeds'))continue;const tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);function visit(n){const spec=ts.isImportDeclaration(n)||ts.isExportDeclaration(n)?n.moduleSpecifier:ts.isCallExpression(n)&&n.expression.kind===ts.SyntaxKind.ImportKeyword?n.arguments[0]:undefined;if(spec&&ts.isStringLiteral(spec)){const resolved=spec.text.startsWith('@/')?'src/'+spec.text.slice(2):spec.text.startsWith('.')?path.posix.normalize(path.posix.join(path.posix.dirname(file),spec.text)):'';const target=/\.[cm]?[jt]sx?$/.test(resolved)?resolved:resolved+'.ts';if(found[target])found[target].add(file)}ts.forEachChild(n,visit)}visit(tree)}
 const result=Object.fromEntries(Object.entries(found).map(([file,files])=>[file,[...files].sort()]));if(!same(result,expectedImporters))throw Error('I18N_BUILTIN_PROMPT_CONSUMER_REVIEW_REQUIRED');return result
}
async function main(){
 const mode=process.argv[2];if(!['--check','--write'].includes(mode))fail();const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),read=file=>fs.readFileSync(path.join(root,file),'utf8')
 assertReviewedBuiltinPromptConsumers(new Map(Object.keys(REVIEWED_BUILTIN_PROMPT_CONSUMERS).map(file=>[file,read(file)])))
 const bundled=await build({stdin:{resolveDir:root,contents:`import{SYSTEM_PROMPT_SEEDS}from'./src/lib/ai/prompt-seeds';import{NOVEL_CONTENT_PROMPT_SEEDS}from'./src/lib/ai/prompt-seeds-novel';import{CRAFT_PROMPT_SEEDS}from'./src/lib/ai/prompt-seeds-craft';import{builtinPromptContentHash}from'./src/lib/ai/builtin-prompt-content';export const load=()=>Promise.all([...SYSTEM_PROMPT_SEEDS,...NOVEL_CONTENT_PROMPT_SEEDS,...CRAFT_PROMPT_SEEDS].map(async seed=>({seed,hash:await builtinPromptContentHash(seed)})));`},bundle:true,platform:'node',format:'esm',write:false,logLevel:'silent'})
 const templates=await(await import('data:text/javascript;base64,'+Buffer.from(bundled.outputFiles[0].text).toString('base64'))).load(),sources=new Map(Object.keys(BUILTIN_PROMPT_SOURCE_ROOTS).map(file=>[file,read(file)])),table=JSON.parse(read('i18n/translations.json')),catalog=JSON.parse(read('src/i18n/prompts/catalog.json')),resources=Object.fromEntries(locales.slice(1).map(locale=>[locale,JSON.parse(read(`src/i18n/prompts/${locale}.json`))]))
 const result=builtinPromptProjection({sources,templates,table,catalog,resources})
 const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z','--','src/*.ts','src/*.tsx'],{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024}).split('\0').filter(Boolean)
 result.literalImporters=builtinPromptLiteralImporters(new Map(files.map(file=>[file,read(file)])))
 const assembly=await completeBuiltinAssemblyOrigins({root,result,sources,templates,table,roots:BUILTIN_PROMPT_SOURCE_ROOTS});result.assemblyTrace=assembly.compilerTrace
 const craft=await craftedPromptOrigins({root,source:read(CRAFT_PROMPT_SOURCE),templates,rows:new Map(table.rows.filter(r=>r[0]==='prompts').map(r=>[r[1].slice(1),r]))})
 result.sources.push(craft);result.assets=[...new Set([...result.assets,...templates.filter(t=>t.seed.assetId.startsWith('CRAFT-')).map(t=>t.seed.assetId)])].sort()
 result.boundary+='Closed static craft factory origins are traced through compiled fields with exact full-content restoration.'
 const evidence=[...new Set([...assembly.inputs,...assembly.captionInputs,'scripts/i18n/project-builtin-assembled-origins.mjs','scripts/i18n/project-builtin-prompt-source-bindings.mjs',...Object.keys(BUILTIN_PROMPT_SOURCE_ROOTS),...Object.keys(REVIEWED_BUILTIN_PROMPT_CONSUMERS),'src/lib/ai/prompt-seeds-craft.ts','scripts/i18n/project-crafted-prompt-origins.mjs','src/lib/ai/builtin-prompt-content.ts','src/lib/ai/builtin-prompt-signature.ts','src/i18n/content-signature.mjs','src/i18n/prompt-contract.mjs','src/i18n/prompts/catalog.json',...locales.slice(1).map(locale=>`src/i18n/prompts/${locale}.json`),'i18n/translations.json'])]
 result.evidence=evidence.map(file=>({path:file,sha256:sha(read(file))}));result.generatorHash=sha(read('scripts/i18n/project-builtin-prompt-projection.mjs'));const content=JSON.stringify(result,null,2)+'\n',target=path.join(root,BUILTIN_PROMPT_PROJECTION_MANIFEST)
 if(mode==='--write')fs.writeFileSync(target,content);else if(!fs.existsSync(target)||fs.readFileSync(target,'utf8')!==content)throw Error('I18N_BUILTIN_PROMPT_ORIGIN_STALE')
 process.stdout.write(JSON.stringify({assets:result.assets.length,verifiedTemplates:result.verifiedTemplates,sources:result.sources.length,bindings:result.sources.reduce((n,f)=>n+f.bindings.length,0),remaining:result.sources.reduce((n,f)=>n+f.remaining.length,0)})+'\n')
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url))await main()
