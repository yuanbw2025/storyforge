import assert from 'node:assert/strict'
import test from 'node:test'
import {createHash} from 'node:crypto'
import {assertSharedCaptionConsumers,sharedCaptionConsumerPaths,sharedCaptionPlan} from './project-shared-captions.mjs'
/** @param {string} text */
const hash=text=>createHash('sha256').update(text).digest('hex')
const files=new Map([
 ['src/lib/types/codex.ts','const BUILTIN_CATEGORIES=[]'],
 ['src/lib/types/project.ts','const GENRE_OPTIONS=[]'],
 ['src/types.ts',"export * from './lib/types/codex';export * from './lib/types/project';"],
 ['src/read.ts',"import {BUILTIN_CATEGORIES as seeds} from './types'; seeds.map(v=>v.name)"],
 ['src/type.ts',"import type {GENRE_OPTIONS} from './types';"],
 ['src/namespace.ts',"import * as data from './types'; data.GENRE_OPTIONS;"],
])
test('requires review of new indirect readers and changed known consumers without accepting type-only imports',()=>{
 assert.deepEqual(sharedCaptionConsumerPaths(files),['src/namespace.ts','src/read.ts','src/types.ts'])
 const reviews={version:1,consumers:[...files].filter(([p])=>['src/read.ts','src/namespace.ts','src/types.ts'].includes(p)).map(([path,text])=>({path,sha256:hash(text),role:'reviewed-native-use'}))}
 assert.equal(assertSharedCaptionConsumers(files,reviews).length,3)
 assert.throws(()=>assertSharedCaptionConsumers(new Map([...files,['src/new.ts',"import {GENRE_OPTIONS} from './types'"]]),reviews),/NEW_CONSUMER/)
 assert.throws(()=>assertSharedCaptionConsumers(new Map([...files,['src/read.ts',files.get('src/read.ts')+'\n// changed']]),reviews),/CONSUMER_REVIEW_REQUIRED/)
 const alias=new Map([...files,['src/barrel.ts',"export {GENRE_OPTIONS as choices} from './types'"],['src/consumer.ts',"import {choices as values} from './barrel'; values.map(v=>v.label)"]])
 assert.ok(sharedCaptionConsumerPaths(alias).includes('src/consumer.ts'))
})

const sourceTexts={'src/lib/types/codex.ts':"const BUILTIN_CATEGORIES=[{name:'分类',fields:[{label:'字段',options:['选项']}]}]",'src/lib/types/project.ts':"const GENRE_OPTIONS=[{value:'one',label:'题材',group:'分组'}]"}
const data={CODEX_DOMAIN_LABELS:{},CODEX_COMMON_LABELS:{},WORK_STATUS_LABELS:{},BUILTIN_CATEGORIES:[{builtInKey:'one',name:'分类',fields:[{key:'field',label:'字段',options:['选项']}]}],GENRE_OPTIONS:[{value:'one',label:'题材',group:'分组'}]}
const originals={'codex-ui':{category_one:'分类'},'codex-fields':{field_one_field_label:'字段',field_one_field_option_0:'选项'},'work-info':{genre_one:'题材',group_one:'分组'},'work-intent':{workGenre_one:'题材'}}
const locales=['zh-CN','en','fr','de','it','es'],catalogs=Object.fromEntries(Object.entries(originals).map(([domain,values])=>[domain,Object.fromEntries(locales.map((l,i)=>[l,Object.fromEntries(Object.entries(values).map(([k,v])=>[k,i?l+' '+k:v]))]))]))
/** @type {import('./translation-table.mjs').TranslationTable} */
const table={version:1,columns:['catalog','key',...locales],rows:Object.entries(originals).flatMap(([d,v])=>
 Object.keys(v).map(/** @returns {import('./translation-table.mjs').TranslationRow} */ k=>['domain:'+d,'/'+k,...locales.map(l=>catalogs[d][l][k])]))}
test('checks native labels and stable option/group captions against all six columns without rewriting canonical metadata',()=>{
 const before=JSON.stringify(data),plan=sharedCaptionPlan(sourceTexts,data,catalogs,table)
 assert.equal(plan.entries.length,5);assert.equal(plan.uses,6)
 assert.equal(JSON.stringify(data),before)
 const changed=structuredClone(catalogs);changed['codex-ui'].fr.category_one='Wrong translation'
 assert.throws(()=>sharedCaptionPlan(sourceTexts,data,changed,table),/CONTRACT_INVALID/)
 assert.throws(()=>sharedCaptionPlan({...sourceTexts,'src/lib/types/codex.ts':sourceTexts['src/lib/types/codex.ts']+";const extra={label:'遗漏'}"},data,catalogs,table),/UNBOUND/)
 assert.throws(()=>sharedCaptionPlan({...sourceTexts,'src/lib/types/codex.ts':sourceTexts['src/lib/types/codex.ts']+";const extra={label:'字段'}"},data,catalogs,table),/UNBOUND/)
 assert.throws(()=>sharedCaptionPlan({...sourceTexts,'src/lib/types/codex.ts':sourceTexts['src/lib/types/codex.ts']+';const broken ='},data,catalogs,table),/CONTRACT_INVALID/)
})
