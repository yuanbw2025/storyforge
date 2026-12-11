import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync, readdirSync, statSync, mkdirSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createServer, request } from 'node:http'
import { createAccountMiddleware, wrapAccountEntry, PREFIX } from './bridge.mjs'
import { createAccountStore } from './store.mjs'

const account = { token: 'a'.repeat(43), userId: '36c67826-fcbb-43c7-9ad1-3b52ab709aa3', email: 'reader@example.test', verifiedAt: 1 }
/** @param {import('node:test').TestContext} t */
function temp(t) { const root = mkdtempSync(join(tmpdir(), 'sf-account-')); t.after(() => rmSync(root, { recursive: true, force: true })); return root }
/** @param {import('node:test').TestContext} t */
async function fixture(t) {
  const directory = join(temp(t), 'identity'), middleware = createAccountMiddleware({ directory })
  const server = createServer((req, res) => { void middleware(req, res, () => { res.writeHead(404); res.end() }) })
  await new Promise(resolve => server.listen(0, '127.0.0.1', () => resolve(undefined)))
  t.after(() => new Promise(resolve => { server.close(resolve); server.closeAllConnections() }))
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = `http://127.0.0.1:${address.port}`
  // Use the low-level client: fetch normalizes Host, invalidating rebinding tests.
  /** @param {unknown} body @param {Record<string, string|undefined>} [headers] */
  const call = (body, headers = {}) => new Promise((resolve, reject) => {
    const req = request(origin + PREFIX + '/session', { method: 'POST', headers: { 'content-type': 'application/json', 'x-storyforge-account': '1', origin, ...headers } }, response => {
      let text = ''; response.on('data', chunk => { text += chunk }); response.on('end', () => {
        const headers = new Headers()
        for (const [name, value] of Object.entries(response.headers)) {
          if (value !== undefined) for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item)
        }
        resolve({ status: response.statusCode, headers, ...JSON.parse(text) })
      })
    })
    req.on('error', reject); req.end(JSON.stringify(body))
  })
  return { directory, origin, call }
}
test('two runtimes reuse a private machine identity across restarts and leave logout tombstones', t => {
  const directory = join(temp(t), 'identity'), first = createAccountStore({ directory }), second = createAccountStore({ directory })
  const blank = first.change(null, null).state
  assert.ok(blank)
  const logged = first.change(blank.revision, account).state
  assert.ok(logged)
  assert.deepEqual(second.read(), logged)
  assert.deepEqual(createAccountStore({ directory }).read(), logged)
  const cleared = second.change(logged.revision, null).state
  assert.ok(cleared)
  assert.equal(cleared.virgin, false)
  assert.equal(first.change(logged.revision, account).conflict, true)
  assert.equal(first.change(cleared.revision, account, blank.deviceId, true).conflict, true)
  assert.equal(first.read()?.account, null)
  const files = readdirSync(directory)
  assert.equal(files.length, 1)
  assert.equal(readFileSync(join(directory, files[0]), 'utf8').includes(account.token), false)
  if (process.platform !== 'win32') {
    assert.equal(statSync(directory).mode & 0o777, 0o700)
    assert.equal(statSync(join(directory, files[0])).mode & 0o777, 0o600)
  }
})
test('a current existing browser login can be adopted once and keeps its installation identity', t => {
  const store = createAccountStore({ directory: join(temp(t), 'identity') })
  const blank = store.change(null, null).state
  assert.ok(blank)
  const device = '46c67826-fcbb-43c7-9ad1-3b52ab709aa3'
  const adopted = store.change(blank.revision, account, device, true)
  assert.equal(adopted.conflict, false); assert.ok(adopted.state); assert.equal(adopted.state.deviceId, device)
  assert.equal(store.change(adopted.state.revision, account, device, true).conflict, true)
})
test('credentials are scoped to the configured account service', t => {
  const directory = join(temp(t), 'identity')
  const production = createAccountStore({ directory })
  const base = production.change(null, null).state; assert.ok(base); production.change(base.revision, account)
  assert.equal(createAccountStore({ directory, serviceOrigin: 'https://accounts.example.test' }).read(), null)
  assert.throws(() => createAccountStore({ directory, serviceOrigin: 'http://accounts.example.test' }))
})
test('API rejects hostile origins, DNS rebinding, simple CSRF, extra data and large payloads', async t => {
  const f = await fixture(t), initial = await f.call({ op: 'read' })
  assert.equal(initial.status, 200)
  assert.equal(initial.headers.get('access-control-allow-origin'), null)
  for (const headers of [{ origin: 'https://attacker.example' }, { host: 'attacker.example' }, { 'sec-fetch-site': 'cross-site' }, { 'sec-fetch-site': 'same-site' }, { 'x-storyforge-account': '' }, { 'content-type': 'text/plain' }]) {
    assert.equal((await f.call({ op: 'read' }, headers)).status, 403, JSON.stringify(headers))
  }
  assert.equal((await f.call({ op: 'write', revision: initial.state.revision, account, manuscript: 'must not be stored' })).status, 400)
  assert.equal((await f.call({ op: 'write', revision: initial.state.revision, account: { ...account, token: 'bad' } })).status, 400)
  assert.equal((await f.call({ op: 'write', body: 'x'.repeat(5000) })).status, 413)
  assert.equal((await fetch(f.origin + PREFIX + '/session')).status, 403)
  assert.equal((await fetch(f.origin + PREFIX + '/bootstrap.js', { headers: { origin: 'https://attacker.example' } })).status, 403)
  const script = await fetch(f.origin + PREFIX + '/bootstrap.js')
  assert.match(script.headers.get('cache-control') || '', /no-store/)
  assert.equal(script.headers.get('cross-origin-resource-policy'), 'same-origin')
})
test('CAS conflict returns the current identity rather than resurrecting an old login', async t => {
  const f = await fixture(t), initial = await f.call({ op: 'read' })
  const active = await f.call({ op: 'write', revision: initial.state.revision, account })
  assert.equal(active.status, 200)
  const logout = await f.call({ op: 'write', revision: active.state.revision, account: null })
  const stale = await f.call({ op: 'write', revision: active.state.revision, account })
  assert.equal(stale.status, 409); assert.deepEqual(stale.state, logout.state)
})
test('unreadable or unsafe storage fails closed without returning private diagnostics', async t => {
  if (process.platform === 'win32') return
  const f = await fixture(t)
  mkdirSync(f.directory, { mode: 0o755 })
  const result = await f.call({ op: 'read' })
  assert.equal(result.status, 503); assert.equal(result.error, 'LOCAL_ACCOUNT_STORAGE_UNAVAILABLE')
  const directory = join(temp(t), 'link'), target = join(temp(t), 'target')
  mkdirSync(target, { mode: 0o700 }); symlinkSync(target, directory)
  assert.throws(() => createAccountStore({ directory }).read())
})
test('bootstrap wraps only the app entry, once, and leaves original source/build paths intact', () => {
  for (const source of ['/src/entry.ts', '/src/main.tsx', '/storyforge/src/entry.ts', '/storyforge/assets/index-abcd.js']) {
    const html = `<div id="root"></div><script type="module" crossorigin src="${source}"></script>`
    const transformed = wrapAccountEntry(html)
    assert.match(transformed, /await import.*bootstrap.js/)
    assert.ok(transformed.includes(JSON.stringify(source)))
    assert.equal(wrapAccountEntry(transformed), transformed)
  }
  const thirdParty = '<script type="module" src="https://example.test/module.js"></script>'
  assert.equal(wrapAccountEntry(thirdParty), thirdParty)
})
