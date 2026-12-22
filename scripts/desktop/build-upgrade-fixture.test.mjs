import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import vm from 'node:vm'

const script = fileURLToPath(new URL('./build-upgrade-fixture.mjs', import.meta.url))
/**
 * @param {string} parent
 * @param {string} name
 * @param {string} version
 * @param {number} schema
 */
function source(parent, name, version, schema) {
  const root = path.join(parent, name)
  mkdirSync(path.join(root, 'tests/helpers'), { recursive: true })
  writeFileSync(path.join(root, 'package.json'), JSON.stringify({ version }))
  const fixtures = path.join(root, 'tests/helpers')
  writeFileSync(path.join(fixtures, 'mountains.png'), Buffer.from([137, 80, 78, 71, schema]))
  writeFileSync(path.join(fixtures, 'watercolor.webp'), Buffer.from([82, 73, 70, 70, schema]))
  writeFileSync(path.join(fixtures, 'copy.json'), JSON.stringify({ schema }))
  writeFileSync(path.join(fixtures, 'probe.worker.ts'), 'self.postMessage(' + schema + ')')
  const entry = `import mountains from './mountains.png?url'
import watercolor from './watercolor.webp?url'
const resources = import.meta.glob('./*.json', { import: 'default', query: '?raw' })
globalThis.__nativeUpgrade = {
  schema: ${schema}, mountains, watercolor, readCopy: resources['./copy.json'],
  makeWorker: () => new Worker(new URL('./probe.worker.ts', import.meta.url), { type: 'module' }),
}\n`
  writeFileSync(path.join(root, 'tests/helpers/native-upgrade-fixture.ts'), entry)
  return { root, entry }
}
test('separate previous/current producers bind their own source version and bytes, regardless of cwd', async () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'storyforge-fixture-sources-'))
  try {
    const previous = source(directory, 'previous', '4.0.4', 11)
    const current = source(directory, 'current', '4.0.5', 13)
    for (const { selected, version, schema } of [
      { selected: previous, version: '4.0.4', schema: 11 },
      { selected: current, version: '4.0.5', schema: 13 },
    ]) {
      const output = path.join(directory, version + '.js')
      const result = spawnSync(process.execPath, [script, selected.root, output, version], { cwd: current.root, encoding: 'utf8' })
      assert.equal(result.status, 0, result.stdout + result.stderr)
      const context = vm.createContext({
        document: { currentScript: null, baseURI: 'https://fixture.invalid/' }, URL,
        Worker: class {
          /** @param {URL} url */
          constructor(url) { this.url = url }
        },
      })
      vm.runInContext(readFileSync(output, 'utf8'), context)
      assert.equal(context.__nativeUpgrade.schema, schema)
      assert.equal(await context.__nativeUpgrade.readCopy(), JSON.stringify({ schema }))
      const worker = context.__nativeUpgrade.makeWorker()
      assert.equal(worker.url.protocol, 'data:')
      /** @type {number[]} */
      const messages = []
      const workerCode = await (await fetch(worker.url)).text()
      vm.runInNewContext(workerCode, { self: { postMessage: (/** @type {number} */ n) => messages.push(n) } })
      assert.deepEqual(messages, [schema])
      for (const [name, extension] of [['mountains', 'png'], ['watercolor', 'webp']]) {
        const bytes = readFileSync(path.join(selected.root, 'tests/helpers', name + '.' + extension))
        const url = context.__nativeUpgrade[name]
        assert.ok(url.startsWith('data:image/' + extension))
        assert.deepEqual(Buffer.from(await (await fetch(url)).arrayBuffer()), bytes)
      }
      assert.equal(context.__nativeUpgradeSource.version, version)
      assert.equal(context.__nativeUpgradeSource.entrySha256, createHash('sha256').update(selected.entry).digest('hex'))
    }
  } finally { rmSync(directory, { recursive: true, force: true }) }
})
test('a mismatched expected source version fails before an output can be used', () => {
  const directory = mkdtempSync(path.join(tmpdir(), 'storyforge-fixture-version-'))
  try {
    const previous = source(directory, 'previous', '4.0.4', 11)
    const output = path.join(directory, 'wrong.js')
    const result = spawnSync(process.execPath, [script, previous.root, output, '4.0.5'], { cwd: previous.root, encoding: 'utf8' })
    assert.notEqual(result.status, 0)
    assert.match(result.stdout + result.stderr, /source version/i)
    assert.throws(() => readFileSync(output))
  } finally { rmSync(directory, { recursive: true, force: true }) }
})
