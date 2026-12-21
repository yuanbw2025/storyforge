import fs from 'node:fs'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import test from 'node:test'
import { MCP_GRANT_SCOPES, listMcpTools } from '../storyforge-mcp/catalog.mjs'
import { collectCodeText } from './collect-source-text.mjs'
import { reconcileApprovalTitleBindings as bind } from './project-approval-title-bindings.mjs'

const path = 'scripts/storyforge-mcp/catalog.mjs'
const catalog = fs.readFileSync(path, 'utf8')
/** @param {string} value */
const sha = value => createHash('sha256').update(value).digest('hex')
const discovered = collectCodeText(path, catalog, { includeEnglish: true })
/** @returns {import('./project-canonical-source-bindings.mjs').CanonicalSourceFile &
 * {occurrences: import('./project-canonical-source-bindings.mjs').CanonicalOccurrence[]}} */
const fixture = () => ({
  path, sha256: sha(catalog),
  occurrences: discovered.records.map(record => ({
    start: record.start, end: record.end, binding: record.binding, textHash: sha(record.text),
    references: [['domain:project-source', '/source_' + sha(record.text).slice(0, 24)]],
  })),
})

test('only the exact native approval title can reuse a six-language key', () => {
  const file = fixture()
  const result = bind(process.cwd(), [file])
  assert.equal(result.manifestHash, sha(fs.readFileSync(result.manifest, 'utf8')))
  const requested = new Set()
  const tools = new Set()
  for (const scope of MCP_GRANT_SCOPES) {
    for (const product of [undefined, 'independent.longform', 'world-engine', 'platform.marketplace']) {
      for (const tool of listMcpTools(scope, product, true)) {
        tools.add(tool.name)
        const fields = tool.inputSchema.required
        if (Array.isArray(fields) && fields.includes('requestKey')) requested.add(tool.title)
      }
    }
  }
  assert.equal(tools.size, 1293)
  assert.equal(requested.size, 903)
  assert.equal(bind(process.cwd(), [file]).canonicalBindings, result.canonicalBindings)
  const keys = new Set()
  file.occurrences.forEach((occurrence, i) => {
    const record = discovered.records[i]
    if (occurrence.binding !== 'bound-native-metadata-projection') {
      assert.equal(occurrence.binding, record.binding)
      return
    }
    assert.equal(occurrence.canonicalProjection?.manifest, result.manifest)
    assert.equal(occurrence.canonicalProjection?.manifestHash, result.manifestHash)
    assert.equal(record.context, 'tool')
    assert.equal(record.argument, 1)
    assert(requested.has(record.text))
    assert.equal(occurrence.references?.[0][0], 'domain:project-source')
    const key = occurrence.references?.[0][1]
    assert(key && /^\/source_[a-f0-9]{24}$/.test(key))
    keys.add(key)
  })
  assert.equal(keys.size, result.verifiedOrigins)
  assert.equal(result.verifiedOrigins, result.canonicalBindings)
  assert.equal(result.verifiedOrigins, requested.size)
})

test('rejects missing or altered approval evidence, including a swapped key on a second reconciliation', () => {
  const example = fixture()
  bind(process.cwd(), [example])
  const index = example.occurrences.findIndex(row => !!row.canonicalProjection)
  assert(index >= 0)
  for (const fault of ['source', 'hash', 'span', 'duplicate', 'omitted', 'swapped']) {
    const file = structuredClone(example)
    const match = file.occurrences[index]
    if (fault === 'source') file.sha256 = sha('')
    if (fault === 'hash') match.textHash = sha('')
    if (fault === 'span') match.end = match.start
    if (fault === 'duplicate') file.occurrences.push(match)
    if (fault === 'omitted') file.occurrences.splice(index, 1)
    if (fault === 'swapped') match.references = [['domain:project-source', '/source_0123456789abcdef01234567']]
    assert.throws(() => bind(process.cwd(), [file]), /APPROVAL_TITLE_REVIEW_REQUIRED/)
  }
})
