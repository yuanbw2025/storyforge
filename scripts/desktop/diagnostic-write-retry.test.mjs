import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { desktopDiagnostics } from './diagnostics.mjs'

/** @param {import('node:test').TestContext} t */
function fixture(t) {
  const directory = fs.mkdtempSync(join(tmpdir(), 'sf-native-write-retry-'))
  const file = join(directory, 'native-diagnostics.json')
  const diagnostics = desktopDiagnostics(directory, 'v4.0.11+local')
  diagnostics.start()
  t.after(() => { t.mock.restoreAll(); syncBuiltinESMExports(); fs.rmSync(directory, { recursive: true }) })
  return { diagnostics, file, read: () => JSON.parse(fs.readFileSync(file, 'utf8')) }
}
/** @param {import('node:test').TestContext} t @param {string} file @param {number} failures @param {string} [code] */
function lockDestination(t, file, failures, code = 'EPERM') {
  const rename = fs.renameSync
  let attempts = 0
  t.mock.method(fs, 'renameSync', (/** @type {import('node:fs').PathLike} */ from, /** @type {import('node:fs').PathLike} */ to) => {
    if (to === file && ++attempts <= failures) throw Object.assign(new Error('Synthetic destination lock'), { code })
    return rename(from, to)
  })
  syncBuiltinESMExports()
  return () => attempts
}
/** @param {string} [action] */
const context = (action = 'save') => ({ enabled: true, trail: [{ at: new Date().toISOString(), area: 'home', action }] })

for (const code of ['EPERM', 'EACCES', 'EBUSY']) {
  test(`retries transient ${code} without changing the original event or blocking the caller`, async t => {
    const f = fixture(t), value = context(), attempts = lockDestination(t, f.file, 1, code)
    const pending = f.diagnostics.setContext(value)
    assert.equal(attempts(), 1)
    assert.equal(f.read().context.enabled, false)
    await pending
    assert.equal(attempts(), 2)
    assert.deepEqual(f.read().context, value)
    assert.equal(fs.existsSync(f.file + '.tmp'), false)
  })
}
test('permanent destination locks stop after the bounded five attempts and preserve the committed file', async t => {
  const f = fixture(t), before = f.read(), attempts = lockDestination(t, f.file, Infinity)
  await f.diagnostics.setContext(context())
  assert.equal(attempts(), 5)
  assert.deepEqual(f.read(), before)
})
test('unclassified filesystem errors are not retried', async t => {
  const f = fixture(t), attempts = lockDestination(t, f.file, Infinity, 'EIO')
  await f.diagnostics.setContext(context())
  assert.equal(attempts(), 1)
})
test('a newer context supersedes a pending locked write', async t => {
  const f = fixture(t), attempts = lockDestination(t, f.file, 1), latest = context('export')
  const pending = f.diagnostics.setContext(context())
  await f.diagnostics.setContext(latest)
  await pending
  assert.equal(attempts(), 2)
  assert.deepEqual(f.read().context, latest)
})
test('revocation scrubs prior error details and cannot be undone by a pending write', async t => {
  const f = fixture(t)
  await f.diagnostics.setContext(context())
  f.diagnostics.record('NativeCrash', { process: 'renderer', reason: 'crashed' })
  const attempts = lockDestination(t, f.file, 1)
  const pending = f.diagnostics.setContext(context('export'))
  await f.diagnostics.setContext({ enabled: false })
  await pending
  assert.equal(attempts(), 2)
  assert.deepEqual(f.read().context, { enabled: false, trail: [] })
  assert.ok(f.diagnostics.read().every(row => !row.details))
})
for (const action of ['cleanExit', 'start']) {
  test(`${action} invalidates a pending context write`, async t => {
    const f = fixture(t), attempts = lockDestination(t, f.file, 1)
    const pending = f.diagnostics.setContext(context())
    if (action === 'cleanExit') f.diagnostics.cleanExit()
    else f.diagnostics.start()
    await pending
    assert.deepEqual(f.read().context, { enabled: false, trail: [] })
    assert.equal(f.read().running, action === 'start')
    assert.ok(attempts() <= 3)
  })
}
test('a retry preserves errors recorded while the context write was pending', async t => {
  const f = fixture(t), value = context()
  lockDestination(t, f.file, 1)
  const pending = f.diagnostics.setContext(value)
  f.diagnostics.record('NativeCrash', { process: 'renderer', reason: 'crashed' })
  await pending
  assert.deepEqual(f.read().context, value)
  assert.equal(f.diagnostics.read().at(-1)?.name, 'NativeCrash')
})
