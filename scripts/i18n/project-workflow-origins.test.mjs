import fs from 'node:fs'
import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import test from 'node:test'
import { collectCodeText } from './collect-source-text.mjs'
import { reconcileWorkflowOrigins } from './project-workflow-origins.mjs'

/** @param {string} text */
const hash = text => createHash('sha256').update(text).digest('hex')
const root = process.cwd()
const path = 'src/lib/ai/workflow-seeds.ts'
const source = fs.readFileSync(path, 'utf8')
/** @returns {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile} */
function sample() {
  const found = collectCodeText(path, source, {includeEnglish: true})
  return { path, sha256: hash(source), occurrences: found.records.map(o => {
    const asset = [...source.slice(0, o.start).matchAll(/assetId: '(WF-[A-Z]+)'/g)].at(-1)?.[1]
    return { start: o.start, end: o.end, binding: 'requires-review', textHash: hash(o.text), references: [['workflows', '/' + asset]] }
  }) }
}

test('workflow fields and hints come from the rendered native workflow in all locales', () => {
  const row = sample()
  assert.equal(reconcileWorkflowOrigins(root, [row]).canonicalBindings, 26)
  assert.equal(reconcileWorkflowOrigins(root, [row]).canonicalBindings, 26)
  for (const key of ['textHash','start','references']) {
    const changed = sample()
    const origin = changed.occurrences?.[0]
    assert.ok(origin)
    if (key === 'start') origin.start = 0
    if (key === 'references') origin.references = [['workflows', '/OTHER']]
    if (key === 'textHash') origin.textHash = hash('edited')
    assert.throws(() => reconcileWorkflowOrigins(root, [changed]), /SOURCE_MISMATCH/)
  }
})
