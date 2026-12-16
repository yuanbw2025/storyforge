import assert from 'node:assert/strict'
import test from 'node:test'
import {nodeCatalogCopyPlan} from './project-node-catalog-copy.mjs'
import {messageCatalogSourceHash} from '../../src/i18n/catalog-source-contract.mjs'
const source="const DATA={label:'标签',description:'说明',category:'类别',parameters:[{label:'模式',options:['审校'],defaultValue:'审校'}]}"
const templates=[{id:'known',label:'标签',description:'说明',category:'类别',inputs:[],outputs:[],parameters:[{key:'mode',label:'模式',options:['审校'],defaultValue:'审校'}]}]
const bindings={version:1,sourceHash:messageCatalogSourceHash(templates),templates:{known:{label:'label',description:'description',category:'category',inputs:{},outputs:{},parameters:{mode:{label:'mode',options:['review']}}}}}
const locales=['zh-CN','en','fr','de','it','es'],pairs=[['label','标签'],['description','说明'],['category','类别'],['mode','模式'],['review','审校']]
const catalogs=Object.fromEntries(locales.map((locale,i)=>[locale,Object.fromEntries(pairs.map(([key,value])=>[key,i?locale+' '+key:value]))]))
/** @type {import('./translation-table.mjs').TranslationTable} */
const table={version:1,columns:['catalog','key',...locales],rows:pairs.map(([key])=>['domain:node-catalog','/'+key,...locales.map(l=>catalogs[l][key])])}
test('verifies all fixed native fields and stable select values against the same six master columns',()=>{
 const original=JSON.stringify(templates),plan=nodeCatalogCopyPlan(source,templates,bindings,catalogs,table)
 assert.equal(plan.entries.length,6)
 assert.equal(plan.uses,5)
 assert.equal(plan.entries.filter(e=>e.role==='stable-option-with-native-caption').length,2)
 assert.equal(JSON.stringify(templates),original)
})
test('refuses stale executable identity, mismatched native columns and unbound source text',()=>{
 const stale={...bindings,sourceHash:'0'.repeat(64)}
 assert.throws(()=>nodeCatalogCopyPlan(source,templates,stale,catalogs,table),/PROJECTION_INVALID/)
 const changed=structuredClone(catalogs);changed.fr.label='Changed'
 assert.throws(()=>nodeCatalogCopyPlan(source,templates,bindings,changed,table),/PROJECTION_INVALID/)
 assert.throws(()=>nodeCatalogCopyPlan(source+"; const extra={label:'遗漏的文字'}",templates,bindings,catalogs,table),/COPY_UNMAPPED/)
 assert.throws(()=>nodeCatalogCopyPlan(source+'; const incomplete = {',templates,bindings,catalogs,table),/PROJECTION_INVALID/)
})
