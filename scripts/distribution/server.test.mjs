import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { request, createServer } from 'node:http'
import { createPortableServer } from './server.mjs'
import { providerProxies } from './proxies.mjs'
import { spawnSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { once } from 'node:events'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'

test('embedding the server tolerates packaged-app debug and post-update arguments', () => {
  for (const flag of ['--inspect=0', '--updated', '--force-run']) {
    const script = `process.argv[1] = ${JSON.stringify(flag)}; await import(${JSON.stringify(new URL('./server.mjs', import.meta.url).href)})`
    const child = spawnSync(process.execPath, ['--input-type=module', '-e', script], { encoding: 'utf8', timeout: 10000 })
    assert.equal(child.status, 0, child.stderr)
    assert.equal(child.stdout, '')
  }
})

test('portable MCP uses the packaged standalone Node entry and authorized browser endpoint', async t => {
  const root = mkdtempSync(join(tmpdir(), 'StoryForge portable 工程 '))
  const runtime = join(root, 'scripts', 'storyforge-mcp')
  const webRoot = join(root, 'web')
  const client = new Client({ name: 'storyforge-portable-node', version: '1.0.0' })
  /** @type {ReturnType<typeof createPortableServer> | undefined} */
  let server
  // Windows holds the child's working directory until the stdio process exits.
  // Keep teardown in one hook so a failed assertion cannot strand either handle.
  t.after(async () => {
    try {
      await client.close()
    } finally {
      try {
        if (server?.listening) {
          const closed = once(server, 'close')
          server.close()
          server.closeAllConnections()
          await closed
        }
      } finally {
        rmSync(root, { recursive: true, force: true, maxRetries: 3, retryDelay: 100 })
      }
    }
  })
  mkdirSync(webRoot)
  writeFileSync(join(webRoot, 'index.html'), '<script type="module" src="/storyforge/assets/entry.js"></script>')
  const builder = fileURLToPath(new URL('../storyforge-mcp/build-portable.mjs', import.meta.url))
  const built = spawnSync(process.execPath, [builder, runtime], { encoding: 'utf8', timeout: 10_000 })
  assert.equal(built.status, 0, built.stderr)
  const launch = { command: process.execPath, args: [join(runtime, 'stdio.mjs')], env: {} }
  const { installStoryForgeBrowserMcp } = await import(pathToFileURL(join(runtime, 'browser-host.mjs')).href)
  const serviceOrigin = 'https://storyforge-accounts.fixture.invalid'
  server = createPortableServer({ webRoot, accountOptions: { directory: join(root, 'account'), serviceOrigin },
    browserMcp: httpServer => installStoryForgeBrowserMcp(httpServer, launch) })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  const html = await (await fetch(origin + '/storyforge/')).text()
  assert.match(html, /data-storyforge-local-account/)
  assert.match(html, /await import\('\/storyforge\/local-account\/v1\/bootstrap.js'\)/)
  const identity = await fetch(origin + '/storyforge/local-account/v1/session', { method: 'POST', body: JSON.stringify({ op: 'read' }),
    headers: { 'Content-Type': 'application/json', Origin: origin, 'Sec-Fetch-Site': 'same-origin', 'X-StoryForge-Account': '1' } })
  assert.equal(identity.status, 200)
  const cachedAccount = await identity.json()
  assert.equal(cachedAccount.serviceOrigin, serviceOrigin)
  assert.equal(cachedAccount.state.account, null)
  const endpoint = origin + '/storyforge/__storyforge_mcp/v1'
  /** @param {string} verb @param {object} body @param {string} [token] */
  const requestBrowser = (verb, body, token, sender = origin) => fetch(endpoint + '/browser/' + verb, {
    method: 'POST', body: JSON.stringify(body),
    headers: { 'Content-Type': 'application/json', Origin: sender, 'Sec-Fetch-Site': 'same-origin',
      ...(token ? { Authorization: 'Bearer ' + token } : {}) },
  })
  const denied = await requestBrowser('open', { scope: 'project-import' }, undefined, 'https://foreign.test')
  assert.equal(denied.status, 403)
  const response = await requestBrowser('open', { scope: 'project-import' })
  assert.equal(response.status, 200)
  const grant = await response.json()
  assert.deepEqual(grant.launch, launch)
  await client.connect(new StdioClientTransport({ ...launch, cwd: root, env: {
    STORYFORGE_MCP_ENDPOINT: grant.endpoint, STORYFORGE_MCP_TOKEN: grant.accessToken,
  } }))
  const { tools } = await client.listTools()
  assert.ok(tools.some(tool => tool.name === 'storyforge_project_import_original'))
  const call = client.callTool({ name: 'storyforge_project_import_backup', arguments: { requestKey: 'portable-original-native' } })
  const delivery = await (await requestBrowser('receive', {}, grant.browserToken)).json()
  assert.equal(delivery.name, 'storyforge_project_import_backup')
  const observed = { state: 'awaiting_author' }
  const reply = await requestBrowser('reply', { deliveryId: delivery.deliveryId, result: observed }, grant.browserToken)
  assert.equal(reply.status, 200)
  assert.deepEqual((await call).structuredContent, observed)
})

/** @param {number} port @param {string} path */
function get(port, path, headers = {}, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, path, method, headers }, res => {
      /** @type {Buffer[]} */
      const chunks = []; res.on('data', chunk => chunks.push(chunk)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks).toString() }))
    }); req.on('error', reject); req.end()
  })
}
test('portable package serves deep links/assets, preserves origin and rejects foreign hosts/origins/traversal', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'sf-distribution-')); const web = join(dir, 'web'); mkdirSync(web)
  writeFileSync(join(web, 'index.html'), '<html>current release</html>'); writeFileSync(join(web, 'app.js'), 'current app'); writeFileSync(join(web, 'worker.mjs'), 'module worker')
  writeFileSync(join(dir, 'private.txt'), 'private')
  const server = createPortableServer({ webRoot: web, readDiagnostics: () => ({ occurredAt: '2026-10-15T01:00:00.000Z', kind: 'error', code: 'EADDRINUSE', build: 'unknown' }) })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = listeningPort(server)
  try {
    assert.equal((await get(port, '/')).headers.location, '/storyforge/')
    assert.equal((await get(port, '/storyforge/home/settings')).body, '<html>current release</html>')
    assert.equal((await get(port, '/storyforge/app.js')).headers['content-type'], 'text/javascript; charset=utf-8')
    assert.equal((await get(port, '/storyforge/worker.mjs')).headers['content-type'], 'text/javascript; charset=utf-8')
    assert.equal((await get(port, '/storyforge/missing.js')).status, 404)
    assert.equal((await get(port, '/storyforge/', { host: 'attacker.example' })).status, 403)
    assert.equal((await get(port, '/deepseek-proxy/v1/models', { origin: 'https://attacker.example' })).status, 403)
    assert.equal((await get(port, '/deepseek-proxy/v1/models', { 'sec-fetch-site': 'cross-site' })).status, 403)
    assert.equal((await get(port, '/storyforge/%2e%2e%2fprivate.txt')).status, 403)
    assert.equal((await get(port, '/storyforge/%')).status, 400)
    assert.equal((await get(port, '/storyforge/', {}, 'POST')).status, 405)
    assert.equal((await get(port, '/deepseek-proxy/v1/models', {}, 'DELETE')).status, 405)
    assert.equal((await get(port, '/storyforge/local-codex/v1/status')).status, 403)
    const diagnostics = await get(port, '/storyforge/local-diagnostics/launcher')
    assert.equal(JSON.parse(diagnostics.body).code, 'EADDRINUSE')
    assert.equal(diagnostics.headers['cache-control'], 'no-store')
    assert.equal((await get(port, '/storyforge/local-diagnostics/launcher', { origin: 'https://attacker.example' })).status, 403)
    assert.equal((await get(port, '/storyforge/local-diagnostics/launcher', {}, 'POST')).status, 405)
    if (process.platform !== 'win32') {
      symlinkSync(join(dir, 'private.txt'), join(web, 'escape.txt'))
      assert.equal((await get(port, '/storyforge/escape.txt')).status, 403)
    }
    assert.ok(Object.values(providerProxies).every(route => new URL(route.target).protocol === 'https:'))
  } finally { await new Promise(resolve => server.close(resolve)); rmSync(dir, { recursive: true, force: true }) }
})

test('provider proxy streams to a fixed upstream without leaking browser cookies or accepting cross-origin calls', async () => {
  /** @type {{ path: string | undefined, headers: import('node:http').IncomingHttpHeaders, method?: string }[]} */
  const received = []
  const fixture = createServer((req, res) => {
    received.push({ path: req.url, headers: req.headers, method: req.method })
    req.resume(); req.on('end', () => { res.writeHead(200, { 'content-type': 'text/event-stream' }); res.write('data: first\n\n'); setTimeout(() => res.end('data: last\n\n'), 5) })
  })
  fixture.listen(0, '127.0.0.1')
  await once(fixture, 'listening')
  const server = createPortableServer({ requestProvider: (options, callback) => {
    assert.ok(typeof options === 'object' && !(options instanceof URL))
    assert.ok(typeof callback === 'function')
    assert.equal(options.hostname, 'api.deepseek.com'); assert.equal(options.port, 443)
    return request({ ...options, hostname: '127.0.0.1', port: listeningPort(fixture) }, callback)
  } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = listeningPort(server)
  try {
    const response = await get(port, '/deepseek-proxy/v1/chat/completions?stream=true', { authorization: 'Bearer fixture-only', cookie: 'browser-secret=fixture', 'content-type': 'application/json' }, 'POST')
    assert.equal(response.body, 'data: first\n\ndata: last\n\n')
    assert.equal(received[0].path, '/v1/chat/completions?stream=true')
    assert.equal(received[0].headers.authorization, 'Bearer fixture-only')
    assert.equal(received[0].headers.cookie, undefined)
    assert.equal((await get(port, '/deepseek-proxy/v1/chat/completions', { origin: 'https://attacker.example' }, 'POST')).status, 403)
    assert.equal(received.length, 1)
  } finally { await new Promise(resolve => server.close(resolve)); await new Promise(resolve => fixture.close(resolve)) }
})

test('only the registered Gemini Interactions POST forwards the registered API revision', async () => {
  /** @type {{ path: string | undefined, headers: import('node:http').IncomingHttpHeaders, method?: string }[]} */
  const received = []
  const fixture = createServer((req, res) => {
    received.push({ path: req.url, headers: req.headers })
    req.resume()
    res.end('ok')
  })
  fixture.listen(0, '127.0.0.1')
  await once(fixture, 'listening')
  const server = createPortableServer({ requestProvider: (options, callback) => {
    assert.ok(typeof options === 'object' && !(options instanceof URL))
    assert.ok(typeof callback === 'function')
    assert.equal(options.hostname, 'generativelanguage.googleapis.com')
    return request({ ...options, hostname: '127.0.0.1', port: listeningPort(fixture) }, callback)
  } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const port = listeningPort(server)
  const headers = { 'x-goog-api-key': 'fixture-only', 'api-revision': '2026-05-20', cookie: 'private' }
  try {
    for (const [path, method, revision] of [
      ['/v1beta/interactions', 'POST', '2026-05-20'],
      ['/v1beta/openai/chat/completions', 'POST', '2026-05-20'],
      ['/v1beta/interactions', 'GET', '2026-05-20'],
      ['/v1beta/interactions', 'POST', 'unapproved'],
    ]) {
      const result = await get(port, '/gemini-proxy' + path, { ...headers, 'api-revision': revision }, method)
      assert.equal(result.status, 200)
    }
    assert.equal(received[0].path, '/v1beta/interactions')
    assert.equal(received[0].headers['x-goog-api-key'], 'fixture-only')
    assert.deepEqual(received.map(row => row.headers['api-revision']), ['2026-05-20', undefined, undefined, undefined])
    assert.ok(received.every(row => !row.headers.cookie))
  } finally { await new Promise(resolve => server.close(resolve)); await new Promise(resolve => fixture.close(resolve)) }
})

/** @param {import('node:net').Server | null} server */
function listeningPort(server) {
  const address = server?.address()
  assert.ok(address && typeof address !== 'string')
  return address.port
}

test('Go proxy forwards the session to the fixed chat route only and sets its own identity', async () => {
  /** @type {import('node:http').IncomingHttpHeaders[]} */
  const received = []
  const fixture = createServer((req, res) => { received.push(req.headers); req.resume(); res.end('ok') })
  fixture.listen(0, '127.0.0.1')
  await once(fixture, 'listening')
  const server = createPortableServer({ requestProvider: (options, callback) => {
    assert.ok(typeof options === 'object' && !(options instanceof URL))
    assert.ok(typeof callback === 'function')
    return request({ ...options, hostname: '127.0.0.1', port: listeningPort(fixture) }, callback)
  } })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  try {
    const session = 'ses_' + 'a'.repeat(32)
    const path = '/opencode-proxy/v1/chat/completions'
    for (const [target, method, token] of [[path, 'POST', session], [path, 'GET', session],
      [path, 'POST', 'bad'], ['/opencode-proxy/v1/models', 'GET', session], ['/deepseek-proxy/v1/chat/completions', 'POST', session]]) {
      await get(listeningPort(server), target, { 'x-opencode-session': token, 'user-agent': 'untrusted', cookie: 'fixture' }, method)
    }
    assert.deepEqual(received.map(h => h['x-opencode-session']), [session, undefined, undefined, undefined, undefined])
    assert.deepEqual(received.map(h => h['user-agent']), ['StoryForge', undefined, undefined, undefined, undefined])
    assert.ok(received.every(h => !h.cookie))
  } finally { server.close(); fixture.close() }
})

test('Vite development proxy sends the same Go session upstream without browser cookies', async () => {
  const { createServer: viteServer } = await import('vite')
  /** @type {{ path: string | undefined, headers: import('node:http').IncomingHttpHeaders }[]} */
  const received = []
  const fixture = createServer((req, res) => { received.push({ path: req.url, headers: req.headers }); req.resume(); res.end('ok') })
  fixture.listen(0, '127.0.0.1')
  await once(fixture, 'listening')
  const proxy = { ...providerProxies['/opencode-proxy'], target: 'http://127.0.0.1:' + listeningPort(fixture) }
  const vite = await viteServer({ configFile: false, appType: 'custom', optimizeDeps: { noDiscovery: true },
    server: { host: '127.0.0.1', port: 0, watch: null, hmr: false, proxy: { '/opencode-proxy': proxy } } })
  try {
    await vite.listen()
    const session = 'ses_' + 'b'.repeat(32)
    for (const path of ['chat/completions', 'models']) {
      await get(listeningPort(vite.httpServer), '/opencode-proxy/v1/' + path,
        { 'x-opencode-session': session, cookie: 'never', 'user-agent': 'browser' }, 'POST')
    }
    assert.equal(received[0].path, '/zen/go/v1/chat/completions')
    assert.equal(received[0].headers['user-agent'], 'StoryForge')
    assert.deepEqual(received.map(r => r.headers['x-opencode-session']), [session, undefined])
    assert.ok(received.every(r => !r.headers.cookie))
  } finally { await vite.close(); fixture.close() }
})
