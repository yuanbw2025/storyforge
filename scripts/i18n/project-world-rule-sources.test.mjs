import assert from 'node:assert/strict'
import fs from 'node:fs'
import test from 'node:test'
import {worldRuleSourcePlan} from './project-world-rule-sources.mjs'
import {collectCodeText} from './collect-source-text.mjs'

const file='src/lib/types/world-rules.ts',source=fs.readFileSync(file,'utf8')
const mapping=fs.readFileSync('src/lib/ai/world-rules-context-text.ts','utf8')
/** @typedef {import('./translation-table.mjs').TranslationTable} TranslationTable */
/** @type {TranslationTable} */
const table=JSON.parse(fs.readFileSync('i18n/translations.json','utf8'))

test('world-rule proof covers every actual fixed taxonomy source span with an existing single-table address',()=>{
 const entries=worldRuleSourcePlan(source,mapping,table)
 const records=collectCodeText(file,source).records.filter(o=>o.binding==='requires-review')
 assert.deepEqual(entries.map(e=>[e.origin.start,e.origin.end]),records.map(o=>[o.start,o.end]))
 assert.equal(new Set(entries.map(e=>e.reference.join('\0'))).size,entries.length)
 assert.ok(entries.every(e=>/^\/source_[a-f0-9]{24}$/.test(e.resourceKey)))
 assert.equal(source,fs.readFileSync(file,'utf8'))
})

test('world-rule proof rejects stale labels, added/removed hints, duplicate identities and unregistered source shapes',()=>{
 for(const changed of[
  source.replace("label: '时代背景'","label: 'Unreviewed title'"),
  source.replace("['朝代', '纪年', '年号']","['朝代', '纪年', '年号', '新提示']"),
  source.replace("['朝代', '纪年', '年号']","['朝代', '纪年']"),
  source.replace("id: 'era.period'","id: 'era'"),
  source.replace("id: 'era', label:","id: 'era', extra: 'unregistered prose', label:"),
  source.replace("['朝代', '纪年', '年号']","externalHints"),
 ]){
  assert.notEqual(changed,source)
  assert.throws(()=>worldRuleSourcePlan(changed,mapping,table),/WORLD_RULE_SOURCE_PROOF_INVALID/)
 }
 assert.throws(()=>worldRuleSourcePlan(source,mapping.replace('"era": "ruleNode_era"','"era": "unregisteredRule"'),table),/WORLD_RULE_SOURCE_PROOF_INVALID/)
})

test('world-rule proof rejects missing translations, hardcoded Chinese in a foreign column and missing native resource rows',()=>{
 /** @type {((table: TranslationTable) => void)[]} */
 const mutations=[
  t=>{
   const row=t.rows.find(r=>r[0]==='domain:registered-context'&&r[1]==='/ruleNode_era')
   assert.ok(row)
   row[4]=null
  },
  t=>{
   const row=t.rows.find(r=>r[0]==='domain:registered-context'&&r[1]==='/ruleNode_era')
   assert.ok(row)
   row[5]='时代背景'
  },
  t=>{t.rows=t.rows.filter(r=>!(r[0]==='domain:world-rules-ui'&&r[1]==='/hint_era_period_0'))},
 ]
 for(const mutate of mutations){
  const changed=structuredClone(table);mutate(changed)
  assert.throws(()=>worldRuleSourcePlan(source,mapping,changed),/WORLD_RULE_SOURCE_PROOF_INVALID/)
 }
})
