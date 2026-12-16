import assert from 'node:assert/strict'
import test from 'node:test'
import { artifactCaptionPlan, artifactCaptionModule } from './project-artifact-captions.mjs'

/** @typedef {import('./translation-table.mjs').TranslationRow} TranslationRow */
const source = `const ARTIFACT_PRESENTATION={'fixed.kind':{label:'资料',group:'source'}};
const ENTITY_COLLECTIONS={'fixed.kind':[{references:[ref('附属','item',[]),ref('附属','item',[])]}]};
function presentation(kind){return {label:kind === 'image' ? '资料' : '资料'}}`
/** @param {string} key @param {string} text @returns {TranslationRow} */
const row = (key,text) => ['domain:fixture',key,text,'Material','Documents','Material','Materiale','Material']
/** @param {TranslationRow[]} rows */
const table = rows => ({version:1,columns:['catalog','key','zh-CN','en','fr','de','it','es'],rows})
const rows = [row('/one','资料'),row('/two','附属')]

test('binds exact fixed metadata positions and deduplicates reference captions without copying translations', () => {
  const plan = artifactCaptionPlan(source,table(rows))
  assert.equal(plan.entries.length,5); assert.equal(plan.distinct.length,4)
  assert.equal(plan.entries.filter(e => e.role==='reference').length,2)
  const module = artifactCaptionModule(plan)
  assert.ok(module.includes('readPreparedProjectCopy(locale).text('))
  assert.ok(!module.includes('资料')); assert.ok(!module.includes('Materiale'))
})
test('rejects ambiguous or incomplete translations and dynamic metadata shapes', () => {
  const other = row('/other','资料'); other[3]='Unrelated meaning'
  assert.throws(() => artifactCaptionPlan(source,table([...rows,other])),/RESOURCE_AMBIGUOUS/)
  const incomplete=structuredClone(rows); incomplete[0][4]=null
  assert.throws(() => artifactCaptionPlan(source,table(incomplete)),/RESOURCE_AMBIGUOUS/)
  assert.throws(() => artifactCaptionPlan(source.replace("label:'资料'",'label:dynamic'),table(rows)),/SHAPE/)
  assert.throws(() => artifactCaptionPlan(source.replace("'fixed.kind':{label:'资料',group:'source'}","'fixed.kind':{label:'资料'},'fixed.kind':{label:'资料'}"),table(rows)),/DUPLICATE/)
})
