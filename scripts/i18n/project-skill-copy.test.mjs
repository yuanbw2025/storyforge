import assert from 'node:assert/strict'
import test from 'node:test'
import {skillCopyPlan,skillCopyModule} from './project-skill-copy.mjs'

const source="const skills=[{label:'资料',inputPolicy:{states:{empty:{instruction:'保持原文。'}}}},{label:'资料'}]"
/** @param {string} key @param {string} text @returns {import('./translation-table.mjs').TranslationRow} */
const row=(key,text)=>['domain:fixture',key,text,'Fixed text','Texte fixe','Fester Text','Testo fisso','Texto fijo']
/** @param {import('./translation-table.mjs').TranslationRow[]} rows */
const table=rows=>({version:1,columns:['catalog','key','zh-CN','en','fr','de','it','es'],rows})
const rows=[row('/label','资料'),row('/instruction','保持原文。')]

test('preserves every fixed source position while emitting addresses without a second translation table',()=>{
 const plan=skillCopyPlan(source,table(rows))
 assert.equal(plan.entries.length,3)
 assert.equal(plan.distinct.length,2)
 assert.deepEqual(plan.entries.map(e=>e.role),['label','instruction','label'])
 assert.ok(plan.entries.every(e=>e.origin.end>e.origin.start&&e.origin.textHash.length===64))
 const module=skillCopyModule(plan)
 assert.ok(module.includes('readPreparedProjectCopy(locale).text('))
 assert.ok(!module.includes('保持原文'));assert.ok(!module.includes('Texte fixe'))
 assert.ok(module.includes('I18N_SKILL_COPY_CHANGED'))
})
test('rejects dynamic copy, missing columns and ambiguous meanings before publishing resources',()=>{
 assert.throws(()=>skillCopyPlan(source.replace("label:'资料'",'label:dynamic'),table(rows)),/DYNAMIC_METADATA/)
 const incomplete=structuredClone(rows);incomplete[0][4]=null
 assert.throws(()=>skillCopyPlan(source,table(incomplete)),/RESOURCE_AMBIGUOUS/)
 const other=row('/different','资料');other[3]='Another meaning'
 assert.throws(()=>skillCopyPlan(source,table([...rows,other])),/RESOURCE_AMBIGUOUS/)
})
