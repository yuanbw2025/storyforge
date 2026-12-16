import assert from 'node:assert/strict'
import test from 'node:test'
import {presetCopyPlan,presetCopyModule} from './project-preset-copy.mjs'
const sources={'src/lib/ai/genre-metadata.ts':"const GENRE_METADATA=[{id:'one',label:'题材',description:'说明',antiPatterns:['避免套路'],pacingStrategy:'节奏',typicalStructure:[{title:'开篇',description:'说明'}]}]",'src/lib/ai/writing-styles.ts':"const WRITING_STYLES=[{id:'one',name:'文风',description:'说明',promptInjection:'保留约束',vocabulary:['词汇'],avoidPatterns:['避免套路'],dialogueStyle:'对白',narrativeDistance:'距离'}]"}
const words=['题材','说明','避免套路','节奏','开篇','文风','保留约束','词汇','对白','距离']
/** @type {import('./translation-table.mjs').TranslationTable} */
const table={version:1,columns:['catalog','key','zh-CN','en','fr','de','it','es'],
 rows:words.map((word,i)=>['domain:fixture','/copy'+i,word,'English '+i,'Français '+i,'Deutsch '+i,'Italiano '+i,'Español '+i])}
test('binds exact nested preset fields and emits only source identities and master addresses',()=>{
 const plan=presetCopyPlan(sources,table),module=presetCopyModule(plan)
 assert.equal(plan.entries.length,13)
 assert.ok(plan.entries.some(e=>e.field==='typicalStructure.0.description'))
 assert.ok(!module.includes('避免套路'));assert.ok(!module.includes('Español'))
 assert.ok(module.includes('I18N_PRESET_COPY_CHANGED'))
})
test('rejects unknown fields, dynamic values and ambiguous or missing translations',()=>{
 /** @type {((value: typeof sources) => void)[]} */
 const mutations=[
  s=>s['src/lib/ai/genre-metadata.ts']=s['src/lib/ai/genre-metadata.ts'].replace("label:'题材'",'label:dynamic'),
  s=>s['src/lib/ai/genre-metadata.ts']=s['src/lib/ai/genre-metadata.ts'].replace("label:'题材'","unknown:'题材'"),
 ]
 for(const mutate of mutations){const copy={...sources};mutate(copy);assert.throws(()=>presetCopyPlan(copy,table),/I18N_PRESET_COPY_/)}
 const missing=structuredClone(table);missing.rows[0][4]=null
 assert.throws(()=>presetCopyPlan(sources,missing),/AMBIGUOUS/)
})
