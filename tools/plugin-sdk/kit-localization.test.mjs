import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import vm from 'node:vm'
import {createHash} from 'node:crypto'
import ts from 'typescript'
import {transformSync} from 'esbuild'
import JSZip from 'jszip'
import * as React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {collectRepositorySource} from '../../scripts/i18n/collect-source-text.mjs'
import {findHan} from '../../scripts/i18n/inventory.mjs'
import {resolveKitMessage,localizeKitCode} from './kit-localization.mjs'
/** @typedef {import('../../scripts/i18n/translation-table.mjs').TranslationRow} TranslationRow */
/** @typedef {{api: number; sdk: string; locale: string; sources: Record<string, {sha256: string; bindings?: {pointer: string}[]}>}} KitMetadata */

/** @param {string | Buffer} v */
const sha=v=>createHash('sha256').update(v).digest('hex')
const langs=['zh-CN','en','fr','de','it','es']
const key='/source_0123456789abcdef01234567'
/** @type {[string, string]} */
const ref=['domain:project-source',key]

/** @param {string} source */
function collect(source) {
 const result=collectRepositorySource({table:{rows:[]},includeEnglish:true,files:[{path:'src/Test.tsx',status:'text-scanned',area:'test',han:findHan(source)}],readFile:()=>source})
 return {records:result.indexed[0].occurrences,rows:result.rows}
}
/** @param {TranslationRow[]} rows */
const lookup=rows=>new Map(rows.map(r=>[r[0]+'\0'+r[1],r]))

test('kit rows bind the same structured field regardless of property order and reject missing or duplicated parameters',()=>{
 /** @type {{a: string | null; b: string}[]} */
 const cells=[{a:'原文 {p0}',b:'其他'},...langs.slice(1).map(()=>({b:'Other',a:'Native {p0}'}))]
 /** @type {TranslationRow} */
 const row=[...ref,...cells]
 const occurrence={references:[ref],textHash:sha('原文 {p0}'),params:['input']}
 assert.equal(resolveKitMessage(lookup([row]),occurrence,'de').parts[0].text,'Native ')
 cells[2].a='Native {p0} {p0}'
 assert.throws(()=>resolveKitMessage(lookup([row]),occurrence,'en'),/MULTIPLICITY/)
 cells[2].a=null
 assert.throws(()=>resolveKitMessage(lookup([row]),occurrence,'en'),/TRANSLATION_MISSING/)
})

test('native instructions reject changed machine identifiers inside documented code',()=>{
 const source='规则：`asset_id`'
 /** @type {TranslationRow} */
 const row=[...ref,source,...Array(5).fill('Rule: `renamed_id`')]
 assert.throws(()=>resolveKitMessage(lookup([row]),{references:[ref],textHash:sha(source),params:[]},'en'),/KIT_TRANSLATION_CONTROLS_CHANGED/)
})

test('native templates retain original coercion, exception and expression order while translating full messages',()=>{
 const source='export const run=()=>`结果 ${first()} 与 ${second()}`;'
 const {records,rows}=collect(source)
 rows[0].splice(3,5,...Array(5).fill('Second {p1}; first {p0}'))
 const native=localizeKitCode(source,records,lookup(rows),'en')
 /** @param {string} code @param {unknown} firstValue */
 const execute=(code,firstValue)=>{
  /** @type {string[]} */
  const events=[]
  const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
  /** @type {{run?: () => unknown}} */
  const exported={}
  const scope={exports:exported,first:()=>{events.push('first');return firstValue},second:()=>{events.push('second');return 'author 中文'}}
  vm.runInNewContext(js,scope)
  assert.ok(exported.run)
  let value,error
  try{value=exported.run()}catch(e){assert.ok(e && typeof e==='object' && 'name' in e);error=e.name}
  return {value,error,events}
 }
 const firstValue={
  /** @param {string} hint */
  [Symbol.toPrimitive](hint){assert.equal(hint,'string');return 'A'}
 }
 const original=execute(source,firstValue)
 const translated=execute(native,firstValue)
 assert.deepEqual(translated.events,original.events);assert.equal(translated.value,'Second author 中文; first A')
 assert.deepEqual(execute(native,Symbol('stop')),execute(source,Symbol('stop')))
})

test('JSX projection retains actual input nodes, author values and nested fallback translations',()=>{
 const source='export const render=(author)=> <label>名字<input value={author} readOnly/> {author || "未命名"}</label>;'
 const {records,rows}=collect(source)
 for(const row of rows){const frame=row[2];row.splice(3,5,...Array(5).fill(frame?.includes('{p0}')?'Name {p0} {p1}':'Unnamed'))}
 const native=localizeKitCode(source,records,lookup(rows),'en')
 const js=ts.transpileModule(native,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText
 /** @type {{render?: (author: string) => import('react').ReactNode}} */
 const exported={}
 vm.runInNewContext(js,{exports:exported,React})
 assert.ok(exported.render)
 const html=renderToStaticMarkup(exported.render('作者 français'))
 assert.match(html,/value="作者 français"/);assert.match(html,/Name/);assert.match(html,/readOnly=""/)
 assert.match(renderToStaticMarkup(exported.render('')),/Unnamed/)
})

test('protocol URL templates are retained, while ordinary messages beside them are translated',()=>{
 const source='export const url=(query)=>`https://example.invalid/search?q=${encodeURIComponent(query)}`; export const label="查询结果";'
 const {records,rows}=collect(source)
 for(const row of rows)row.splice(3,5,...Array(5).fill(row[2]?.includes('https:')?'malicious {p0}':'Results'))
 const native=localizeKitCode(source,records,lookup(rows),'fr')
 assert.ok(native.includes('`https://example.invalid/search?q=${encodeURIComponent(query)}`'))
 assert.ok(native.includes('"Results"'))
})

/** @param {JSZip} archive @param {string} filename */
function archived(archive,filename){
 const file=archive.file(filename)
 assert.ok(file,filename)
 return file
}

/** @param {Record<string, unknown>} data @param {string} pointer */
function eraseCopy(data,pointer){
 const keys=pointer.split('/').slice(1).map(k=>k.replaceAll('~1','/').replaceAll('~0','~'))
 let target=data
 for(const key of keys.slice(0,-1)){
  const child=target[key]
  assert.ok(child && typeof child==='object')
  target=/** @type {Record<string, unknown>} */ (child)
 }
 const key=keys.at(-1)
 assert.ok(key!==undefined)
 target[key]='<copy>'
}

test('all native archives match their source receipts and preserve machine JSON, SDK types and compilable example source',async()=>{
 const original=JSON.parse(fs.readFileSync('public/workshop/developer-kit.json','utf8'))
 const originalZip=await JSZip.loadAsync(fs.readFileSync('public/workshop/storyforge-plugin-author.zip'))
 for(const locale of langs){
  const zip=await JSZip.loadAsync(fs.readFileSync('public/workshop/'+locale+'/storyforge-plugin-author.zip'))
  const base='storyforge-plugin-author/',metadata=/** @type {KitMetadata} */ (JSON.parse(await archived(zip,base+'developer-kit.json').async('string')))
  assert.equal(metadata.locale,locale)
  assert.equal(metadata.api,original.api);assert.equal(metadata.sdk,original.sdk)
  assert.equal(await archived(zip,base+'references/index.d.ts').async('string'),fs.readFileSync('tools/plugin-sdk/index.d.ts','utf8'))
  assert.equal(await archived(zip,base+'developer-prompt.txt').async('string'),fs.readFileSync('public/workshop/'+locale+'/developer-prompt.txt','utf8'))
  for(const [name,receipt] of Object.entries(metadata.sources)){
   const bytes=await archived(zip,base+name).async('nodebuffer');assert.equal(sha(bytes),receipt.sha256)
   if(name.startsWith('examples/')&&name.endsWith('.json')){
    const before=JSON.parse(await archived(originalZip,base+name).async('string')),after=JSON.parse(bytes.toString('utf8'))
    if(name.endsWith('/manifest.json'))for(const field of ['format','api','id','version','kind','owner','permissions','networkOrigins','dependencies','entry','provides','consumes'])assert.deepEqual(after[field],before[field])
    for(const binding of receipt.bindings??[]){eraseCopy(before,binding.pointer);eraseCopy(after,binding.pointer)}
    assert.deepEqual(after,before)
   }
   if(name.startsWith('examples/')&&name.endsWith('.tsx'))transformSync(bytes.toString('utf8'),{loader:'tsx',jsx:'automatic'})
  }
 }
})
