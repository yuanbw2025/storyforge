import { createHash } from 'node:crypto'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import test from 'node:test'
import { listMcpTools, MCP_GRANT_SCOPES } from '../storyforge-mcp/catalog.mjs'
import { parseReviews } from './check-changed-source.mjs'
import { collectCodeText } from './collect-source-text.mjs'

/** @param {string} file */
const read = file => fs.readFileSync(file, 'utf8')
/** @param {string} text */
const sha = text => createHash('sha256').update(text).digest('hex')
const proof = 'tests/fixtures/i18n/mcp-tool-discovery-20261221.json'
const catalog = 'scripts/storyforge-mcp/catalog.mjs'
const approvals = 'src/components/settings/mcp-approval/titles.ts'

test('external discovery evidence keeps every native approval title in the source scan', () => {
  const audit = JSON.parse(read(proof))
  assert.equal(audit.source.path, catalog)
  const source = read(catalog)
  assert.equal(audit.source.sha256, sha(source))
  for (const consumer of audit.consumers) assert.equal(sha(read(consumer.path)), consumer.sha256)
  const nativeNames = new Set([...read(approvals).matchAll(/^\s*(storyforge_\w+): locale => readPreparedProjectCopy\(locale\)\.text\('/gm)].map(m => m[1]))
  const tools = new Map()
  for (const scope of MCP_GRANT_SCOPES) {
    for (const product of [undefined, 'independent.longform', 'world-engine', 'platform.marketplace']) {
      for (const tool of listMcpTools(scope, product, true)) {
        if (tools.has(tool.name)) assert.deepEqual(tools.get(tool.name), tool)
        tools.set(tool.name, tool)
      }
    }
  }
  const native = new Set()
  const discovery = []
  const descriptions = new Set()
  const external = new Set()
  for (const tool of tools.values()) {
    const requested = tool.inputSchema.required?.includes('requestKey') ?? false
    assert.equal(nativeNames.has(tool.name), requested, tool.name)
    descriptions.add(tool.description)
    if (requested) native.add(tool.title)
    else {
      discovery.push(tool.name)
      external.add(tool.title)
    }
  }
  assert.deepEqual(discovery.sort(), audit.discoveryOnlyTitles)
  assert.equal(native.size, audit.requestTitlesKeptInNativeScan)
  assert.equal(native.size + 1, nativeNames.size)
  assert(nativeNames.has('storyforge_extension_workflow_copy'))
  const entries = parseReviews(JSON.parse(read('scripts/i18n/source-reviews.json'))).filter(row => row.file === catalog)
  const proofHash = sha(read(proof))
  for (const entry of entries) {
    assert.equal(entry.contentHash, audit.source.sha256)
    assert.equal(entry.category, 'machine-contract')
    assert.deepEqual(entry.evidence, [{ path: proof, sha256: proofHash }])
  }
  const counts = new Map(entries.map(row => [row.literalHash, row.count]))
  const actual = { resultTitle: 0, toolDescription: 0, feedbackEnum: 0, jsonSchema: 0, validation: 0, reply: 0 }
  const scan = collectCodeText(catalog, source, { includeEnglish: true })
  const remaining = []
  for (const row of scan.records) {
    const key = sha(row.text.trim())
    if (row.context === 'tool' && row.argument === 1 && native.has(row.text)) {
      assert(!counts.has(key))
      remaining.push(row.text)
      continue
    }
    if (row.context === 'tool' && row.argument === 1 && external.has(row.text)) actual.resultTitle++
    else if (row.context === 'tool' && row.argument === 2 && descriptions.has(row.text)) actual.toolDescription++
    else if (row.context === 'ArrayLiteralExpression' && row.line === 129) actual.feedbackEnum++
    else if (row.context?.endsWith('.describe') && row.argument === 0) actual.jsonSchema++
    else if (row.context?.endsWith('.refine') && row.argument === 1) actual.validation++
    else if (row.context === 'message' && [5975, 5979].includes(row.line)) actual.reply++
    else assert.fail('Unreviewed catalog role at line ' + row.line)
    const count = counts.get(key)
    assert(count)
    if (count === 1) counts.delete(key)
    else counts.set(key, count - 1)
  }
  assert.equal(counts.size, 0)
  assert.deepEqual(actual, audit.roles)
  assert.equal(remaining.length, native.size)
  assert.deepEqual(new Set(remaining), native)
})
