import fs from 'node:fs'
import assert from 'node:assert/strict'
import {test} from 'node:test'
import {reconcileReferenceLineage} from './project-reference-lineage.mjs'

function inventory(){
  /** @type {import('./project-reference-lineage.mjs').PackageProof[]} */
  const items=JSON.parse(fs.readFileSync('tests/fixtures/i18n/reference-package-lineage-20261221.json','utf8')).items
  return items.map(({path,sha256,origins})=>({path,sha256,
    occurrences:origins.map(([start,end,textHash,references])=>({start,end,textHash,references,binding:'requires-review'}))}))
}
test('preserves exact published originals and search requests without covering adjacent labels',()=>{
  const samples=inventory()
  const extra={...samples[1].occurrences[0],start:0}
  samples[1].occurrences.push(extra)
  const proof=reconcileReferenceLineage(process.cwd(),samples)
  assert.equal(proof.retainedBindings,70)
  assert.equal(proof.canonicalBindings,0)
  const items=samples.flatMap(x=>x.occurrences)
  assert.equal(items.filter(x=>x.binding==='retained-historical-original').length,67)
  assert.equal(items.filter(x=>x.binding==='retained-protocol-template').length,3)
  assert.equal(extra.binding,'requires-review')
})
test('refuses missing, moved, duplicated or altered legacy records and replacement keys',()=>{
  for(const mode of ['missing','moved','duplicate','content','key','hash','used']){
    const files=inventory(),item=files[1],record=item.occurrences[0]
    if(mode==='missing')files.splice(1,1)
    if(mode==='moved')record.start++
    if(mode==='duplicate')item.occurrences.push({...record})
    if(mode==='content')item.sha256='0'.repeat(64)
    if(mode==='key')record.references[0][1]+='-other'
    if(mode==='hash')record.textHash='0'.repeat(64)
    if(mode==='used')record.binding='bound-table-lookup'
    assert.throws(()=>reconcileReferenceLineage(process.cwd(),files),/I18N_REFERENCE_PACKAGE_LINEAGE_CHANGED/)
  }
})

test('standalone canonical check recollects the TSX and archived modules',()=>{
  const result=reconcileReferenceLineage(process.cwd(),[])
  assert.equal(result.retainedBindings,70)
})
