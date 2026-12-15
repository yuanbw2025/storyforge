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
const sha=v=>createHash('sha256').update(v).digest('hex')
const langs=['zh-CN','en','fr','de','it','es']
const key='/source_0123456789abcdef01234567',ref=['domain:project-source',key]

function collect(source) {
 const result=collectRepositorySource({table:{rows:[]},includeEnglish:true,files:[{path:'src/Test.tsx',status:'text-scanned',area:'test',han:findHan(source)}],readFile:()=>source})
 return {records:result.indexed[0].occurrences,rows:result.rows}
}
const lookup=rows=>new Map(rows.map(r=>[r[0]+'\0'+r[1],r]))

test('kit rows bind the same structured field regardless of property order and reject missing or duplicated parameters',()=>{
 const row=[...ref,{a:'原文 {p0}',b:'其他'},...langs.slice(1).map(()=>({b:'Other',a:'Native {p0}'}))]
 const occurrence={references:[ref],textHash:sha('原文 {p0}'),params:['input']}
 assert.equal(resolveKitMessage(lookup([row]),occurrence,'de').parts[0].text,'Native ')
 row[4].a='Native {p0} {p0}'
 assert.throws(()=>resolveKitMessage(lookup([row]),occurrence,'en'),/MULTIPLICITY/)
 row[4].a=null
 assert.throws(()=>resolveKitMessage(lookup([row]),occurrence,'en'),/TRANSLATION_MISSING/)
})

test('native instructions reject changed machine identifiers inside documented code',()=>{
 const source='规则：`asset_id`',row=[...ref,source,...Array(5).fill('Rule: `renamed_id`')]
 assert.throws(()=>resolveKitMessage(lookup([row]),{references:[ref],textHash:sha(source),params:[]},'en'),/KIT_TRANSLATION_CONTROLS_CHANGED/)
})

test('native templates retain original coercion, exception and expression order while translating full messages',()=>{
 const source='export const run=()=>`结果 ${first()} 与 ${second()}`;'
 const {records,rows}=collect(source)
 rows[0].splice(3,5,...Array(5).fill('Second {p1}; first {p0}'))
 const native=localizeKitCode(source,records,lookup(rows),'en')
 const execute=(code,firstValue)=>{const events=[];const js=ts.transpileModule(code,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText
 const scope={exports:{},first:()=>{events.push('first');return firstValue},second:()=>{events.push('second');return 'author 中文'}}
 vm.runInNewContext(js,scope);let value,error;try{value=scope.exports.run()}catch(e){error=e.name}return {value,error,events}}
 const original=execute(source,{[Symbol.toPrimitive](hint){assert.equal(hint,'string');return 'A'}})
 const translated=execute(native,{[Symbol.toPrimitive](hint){assert.equal(hint,'string');return 'A'}})
 assert.deepEqual(translated.events,original.events);assert.equal(translated.value,'Second author 中文; first A')
 assert.deepEqual(execute(native,Symbol('stop')),execute(source,Symbol('stop')))
})

test('JSX projection retains actual input nodes, author values and nested fallback translations',()=>{
 const source='export const render=(author)=> <label>名字<input value={author} readOnly/> {author || "未命名"}</label>;'
 const {records,rows}=collect(source)
 for(const row of rows){const frame=row[2];row.splice(3,5,...Array(5).fill(frame.includes('{p0}')?'Name {p0} {p1}':'Unnamed'))}
 const native=localizeKitCode(source,records,lookup(rows),'en')
 const js=ts.transpileModule(native,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React}}).outputText
 const scope={exports:{},React};vm.runInNewContext(js,scope)
 const html=renderToStaticMarkup(scope.exports.render('作者 français'))
 assert.match(html,/value="作者 français"/);assert.match(html,/Name/);assert.match(html,/readOnly=""/)
 assert.match(renderToStaticMarkup(scope.exports.render('')),/Unnamed/)
})

test('protocol URL templates are retained, while ordinary messages beside them are translated',()=>{
 const source='export const url=(query)=>`https://example.invalid/search?q=${encodeURIComponent(query)}`; export const label="查询结果";'
 const {records,rows}=collect(source)
 for(const row of rows)row.splice(3,5,...Array(5).fill(row[2].includes('https:')?'malicious {p0}':'Results'))
 const native=localizeKitCode(source,records,lookup(rows),'fr')
 assert.ok(native.includes('`https://example.invalid/search?q=${encodeURIComponent(query)}`'))
 assert.ok(native.includes('"Results"'))
})

test('all native archives match their source receipts and preserve machine JSON, SDK types and compilable example source',async()=>{
 const original=JSON.parse(fs.readFileSync('public/workshop/developer-kit.json'))
 const originalZip=await JSZip.loadAsync(fs.readFileSync('public/workshop/storyforge-plugin-author.zip'))
 for(const locale of langs){
  const zip=await JSZip.loadAsync(fs.readFileSync('public/workshop/'+locale+'/storyforge-plugin-author.zip'))
  const base='storyforge-plugin-author/',metadata=JSON.parse(await zip.file(base+'developer-kit.json').async('string'))
  assert.equal(metadata.locale,locale)
  assert.equal(metadata.api,original.api);assert.equal(metadata.sdk,original.sdk)
  assert.equal(await zip.file(base+'references/index.d.ts').async('string'),fs.readFileSync('tools/plugin-sdk/index.d.ts','utf8'))
  assert.equal(await zip.file(base+'developer-prompt.txt').async('string'),fs.readFileSync('public/workshop/'+locale+'/developer-prompt.txt','utf8'))
  for(const [name,receipt] of Object.entries(metadata.sources)){
   const bytes=await zip.file(base+name).async('nodebuffer');assert.equal(sha(bytes),receipt.sha256)
   if(name.startsWith('examples/')&&name.endsWith('.json')){
    const before=JSON.parse(await originalZip.file(base+name).async('string')),after=JSON.parse(bytes)
    if(name.endsWith('/manifest.json'))for(const field of ['format','api','id','version','kind','owner','permissions','networkOrigins','dependencies','entry','provides','consumes'])assert.deepEqual(after[field],before[field])
    const erase=(data,p)=>{const keys=p.split('/').slice(1).map(k=>k.replaceAll('~1','/').replaceAll('~0','~'));let item=data;for(const key of keys.slice(0,-1))item=item[key];item[keys.at(-1)]='<copy>'}
    for(const binding of receipt.bindings??[]){erase(before,binding.pointer);erase(after,binding.pointer)}
    assert.deepEqual(after,before)
   }
   if(name.startsWith('examples/')&&name.endsWith('.tsx'))transformSync(bytes.toString('utf8'),{loader:'tsx',jsx:'automatic'})
  }
 }
})
