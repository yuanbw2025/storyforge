import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createAccountStore, validAccount } from './store.mjs'

const account = { token: 'a'.repeat(43), userId: '00000000-0000-4000-8000-000000000001', email: 'reader@example.test', verifiedAt: 1 }

/** @param {import('node:test').TestContext} t */
function fixture(t) {
  const directory = fs.mkdtempSync(join(tmpdir(), 'sf-account-store-correctness-'))
  t.after(() => {
    t.mock.restoreAll()
    syncBuiltinESMExports()
    fs.rmSync(directory, { recursive: true, force: true })
  })
  const store = createAccountStore({ directory })
  const file = () => {
    const name = fs.readdirSync(directory).find(value => value.endsWith('.json'))
    assert.ok(name)
    return join(directory, name)
  }
  return { directory, store, file }
}

test('identity fields reject coerced token arrays before writing any cache', t => {
  const f = fixture(t)
  assert.equal(validAccount(null), true)
  assert.equal(validAccount(account), true)
  const invalid = { ...account, token: [account.token] }
  assert.equal(validAccount(invalid), false)
  assert.throws(() => f.store.change(null, invalid), /Invalid local identity/)
  assert.deepEqual(fs.readdirSync(f.directory), [])
})

test('invalid v1 identity is rejected without rewriting or deleting its bytes', t => {
  const f = fixture(t)
  const { state } = f.store.change(null, account)
  assert.ok(state)
  fs.writeFileSync(f.file(), JSON.stringify({ ...state, account: { ...account, token: [account.token] } }))
  const before = fs.readFileSync(f.file())
  assert.throws(() => f.store.read(), /Invalid local identity/)
  assert.deepEqual(fs.readFileSync(f.file()), before)
})

test('valid v1 bytes, identity and CAS conflict are preserved', t => {
  const f = fixture(t)
  const { state } = f.store.change(null, account)
  assert.ok(state)
  const before = fs.readFileSync(f.file())
  assert.deepEqual(f.store.read(), state)
  assert.deepEqual(fs.readFileSync(f.file()), before)
  assert.deepEqual(f.store.change(null, null), { conflict: true, state })
  assert.deepEqual(fs.readFileSync(f.file()), before)
})

test('write failure preserves the prior canonical identity and original exception', t => {
  const f = fixture(t)
  const { state } = f.store.change(null, account)
  assert.ok(state)
  const before = fs.readFileSync(f.file())
  const primary = Object.assign(new Error('synthetic write failure'), { code: 'EPROBE_PRIMARY' })
  t.mock.method(fs, 'fsyncSync', () => { throw primary })
  syncBuiltinESMExports()
  assert.throws(() => f.store.change(state.revision, null), error => error === primary)
  assert.deepEqual(fs.readFileSync(f.file()), before)
})

test('failure to stamp the owned lock releases it without changing the identity', t => {
  const f = fixture(t)
  const { state } = f.store.change(null, account)
  assert.ok(state)
  const before = fs.readFileSync(f.file())
  const primary = Object.assign(new Error('synthetic owner stamp failure'), { code: 'EPROBE_OWNER' })
  const write = fs.writeFileSync
  /** @type {typeof fs.writeFileSync} */
  const failOwnerStamp = (file, data, options) => {
    if (typeof file === 'number' && String(data) === String(process.pid)) throw primary
    write(file, data, options)
  }
  t.mock.method(fs, 'writeFileSync', failOwnerStamp)
  syncBuiltinESMExports()
  assert.throws(() => f.store.change(state.revision, null), error => error === primary)
  assert.deepEqual(fs.readFileSync(f.file()), before)
  assert.equal(fs.readdirSync(f.directory).some(name => name.endsWith('.lock')), false)
})

test('simultaneous write and cleanup failure preserve both errors and canonical bytes', t => {
  const f = fixture(t)
  const { state } = f.store.change(null, account)
  assert.ok(state)
  const before = fs.readFileSync(f.file())
  const primary = Object.assign(new Error('synthetic write failure'), { code: 'EPROBE_PRIMARY' })
  const cleanup = Object.assign(new Error('synthetic cleanup failure'), { code: 'EPROBE_CLEANUP' })
  const unlink = fs.unlinkSync
  t.mock.method(fs, 'fsyncSync', () => { throw primary })
  /** @type {typeof fs.unlinkSync} */
  const failTemporaryCleanup = path => {
    if (String(path).startsWith(f.directory) && String(path).endsWith('.tmp')) throw cleanup
    unlink(path)
  }
  t.mock.method(fs, 'unlinkSync', failTemporaryCleanup)
  syncBuiltinESMExports()
  assert.throws(() => f.store.change(state.revision, null), error => {
    assert.ok(error instanceof AggregateError)
    assert.deepEqual(error.errors, [primary, cleanup])
    return true
  })
  assert.deepEqual(fs.readFileSync(f.file()), before)
})

test('postcommit cleanup failure remains unknown and does not acknowledge or retry the write', t => {
  const f = fixture(t)
  const { state } = f.store.change(null, account)
  assert.ok(state)
  const cleanup = Object.assign(new Error('synthetic lock cleanup failure'), { code: 'EPROBE_CLEANUP' })
  const unlink = fs.unlinkSync
  /** @type {typeof fs.unlinkSync} */
  const failLockCleanup = path => {
    if (String(path).startsWith(f.directory) && String(path).endsWith('.lock')) throw cleanup
    unlink(path)
  }
  t.mock.method(fs, 'unlinkSync', failLockCleanup)
  syncBuiltinESMExports()
  assert.throws(() => f.store.change(state.revision, null), error => error === cleanup)
  const persisted = f.store.read()
  assert.ok(persisted)
  assert.equal(persisted.account, null)
  assert.equal(persisted.deviceId, state.deviceId)
  assert.notEqual(persisted.revision, state.revision)
  t.mock.restoreAll()
  syncBuiltinESMExports()
  // Only the test's failed-cleanup lock is removed to simulate explicit recovery.
  const name = fs.readdirSync(f.directory).find(value => value.endsWith('.lock'))
  assert.ok(name)
  assert.equal(fs.readFileSync(join(f.directory, name), 'utf8'), String(process.pid))
  fs.unlinkSync(join(f.directory, name))
  assert.deepEqual(f.store.change(state.revision, account), { conflict: true, state: persisted })
  assert.deepEqual(f.store.read(), persisted)
})
