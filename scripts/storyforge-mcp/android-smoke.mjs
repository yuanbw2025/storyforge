import assert from 'node:assert/strict'
import { execFile, spawn } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { createServer } from 'node:https'
import { createServer as createSocket } from 'node:net'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { setTimeout as delay } from 'node:timers/promises'
import { promisify } from 'node:util'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'

const run = promisify(execFile)
const pwd = process.cwd()
const android = resolve(pwd, 'android')
const testMethod = 'com.storyforge.client.ClientStorageTest#remoteMcpPairingFromNativeLogin'
const debugApplication = 'com.storyforge.client.dev'
/** @typedef {{state: string, operationId?: string, result?: Record<string, unknown>}} ToolReply */

/** @param {string} executable @param {string[]} args @param {import('node:child_process').SpawnOptions} [options] */
async function runVisible(executable, args, options) {
  const child = spawn(executable, args, { ...options, stdio: 'inherit' })
  const [code] = await once(child, 'exit')
  assert.equal(code, 0, executable + ' failed')
}

/** @param {import('node:net').Server} server */
async function listen(server) {
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return address.port
}

/** @param {import('node:child_process').ChildProcess} child @param {string} marker */
async function waitForOutput(child, marker) {
  await new Promise((resolve, reject) => {
    let recent = ''
    const timer = setTimeout(() => fail(Error('Timed out starting the isolated MCP gateway.')), 10_000)
    const cleanup = () => {
      clearTimeout(timer)
      child.off('error', fail)
      child.off('exit', exited)
      child.stderr?.off('data', read)
    }
    /** @param {Error} error */
    const fail = error => { cleanup(); reject(error) }
    const exited = () => fail(Error('The isolated MCP gateway exited before listening.'))
    /** @param {Buffer} buffer */
    const read = buffer => {
      recent = (recent + buffer.toString()).slice(-4_096)
      if (recent.includes(marker)) { cleanup(); resolve(undefined) }
    }
    child.on('error', fail)
    child.on('exit', exited)
    child.stderr?.on('data', read)
  })
}

/** @param {() => Promise<boolean>} check @param {string} message */
async function waitFor(check, message) {
  const until = Date.now() + 80_000
  while (Date.now() < until) {
    if (await check()) return
    await delay(400)
  }
  throw Error(message)
}

/** @param {string} directory */
async function verifyAndroid(directory) {
  const listing = await run('adb', ['devices'], { timeout: 10_000 })
  const emulators = [...listing.stdout.matchAll(/^(emulator-\d+)\s+device\s*$/gm)]
  assert.equal(emulators.length, 1, 'Use one isolated Android emulator.')
  const serial = emulators[0][1]
  /** @param {string[]} args @param {number} [timeout] */
  const adb = (args, timeout = 15_000) => run('adb', ['-s', serial, ...args], { timeout, maxBuffer: 2_000_000 })
  assert.equal((await adb(['shell', 'getprop', 'ro.kernel.qemu'])).stdout.trim(), '1')
  const cert = join(directory, 'certificate.pem')
  const key = join(directory, 'key.pem')
  const pairingCode = randomBytes(32).toString('base64url')
  const pairingId = createHash('sha256').update(pairingCode).digest('hex').slice(0, 32)
  const sourceOrigin = 'https://localhost'
  const reservation = createSocket()
  const mcpPort = await listen(reservation)
  await new Promise(resolve => reservation.close(resolve))
  const url = 'https://127.0.0.1:' + mcpPort + '/mcp/' + pairingId
  const remoteCredential = randomBytes(32).toString('base64url')
  let settled = false
  let issuer = ''
  const authorizationService = createServer({ cert: await readFile(cert), key: await readFile(key) }, (request, response) => {
    if (request.method === 'GET' && request.url === '/android-mcp-test/status' && request.headers.origin === sourceOrigin) {
      response.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': sourceOrigin, 'cache-control': 'no-store' })
        .end(JSON.stringify({ settled }))
      return
    }
    if (request.method !== 'POST' || request.url !== '/introspect') { response.writeHead(404).end(); return }
    /** @type {Buffer[]} */
    const chunks = []
    request.on('data', chunk => chunks.push(chunk))
    request.on('end', () => {
      const body = new URLSearchParams(Buffer.concat(chunks).toString())
      const active = body.get('token') === remoteCredential &&
        request.headers.authorization === 'Basic ' + Buffer.from('android-fixture:fixture-only').toString('base64')
      response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify({
        active, iss: issuer, aud: url, sub: 'android-test-author', client_id: 'android-mcp-test',
        exp: Math.floor(Date.now() / 1000) + 300, scope: 'storyforge:connect',
      }))
    })
  })
  const issuerPort = await listen(authorizationService)
  issuer = 'https://127.0.0.1:' + issuerPort
  /** @type {string[]} */
  const generated = []
  /** @type {number[]} */
  const reversals = []
  /** @type {import('node:child_process').ChildProcess | undefined} */
  let gateway
  /** @type {Client | undefined} */
  let client
  /** @type {Promise<Awaited<ReturnType<typeof adb>>> | undefined} */
  let instrumentation
  /** @type {Error | undefined} */
  let deviceFailure
  const cancellation = new AbortController()

  /** @param {string} name @param {string | Uint8Array} contents */
  async function generate(name, contents) {
    const path = join(android, name)
    await mkdir(resolve(path, '..'), { recursive: true })
    await writeFile(path, contents, { flag: 'wx', mode: 0o600 })
    generated.push(path)
  }

  try {
    await generate('app/src/debug/AndroidManifest.xml',
      '<manifest xmlns:android="http://schemas.android.com/apk/res/android"><application android:networkSecurityConfig="@xml/storyforge_mcp_test_network" /></manifest>')
    await generate('app/src/debug/res/xml/storyforge_mcp_test_network.xml',
      '<network-security-config><domain-config cleartextTrafficPermitted="false"><domain>127.0.0.1</domain><trust-anchors><certificates src="@raw/mcp_test_ca" /></trust-anchors></domain-config></network-security-config>')
    await generate('app/src/debug/res/raw/mcp_test_ca.pem', await readFile(cert))
    await generate('app/src/androidTest/assets/mcp-relay-fixture.json', JSON.stringify({
      url, code: pairingCode, statusUrl: issuer + '/android-mcp-test/status',
    }))
    await runVisible('./gradlew', [':app:assembleDebug', ':app:assembleDebugAndroidTest', '--no-daemon'], { cwd: android })
    await adb(['install', '-r', join(android, 'app/build/outputs/apk/debug/app-debug.apk')], 60_000)
    await adb(['install', '-r', join(android, 'app/build/outputs/apk/androidTest/debug/app-debug-androidTest.apk')], 60_000)
    const registered = (await adb(['shell', 'pm', 'list', 'instrumentation', debugApplication])).stdout.trim()
    const runners = registered.split(/\r?\n/).flatMap(line => {
      const match = /^instrumentation:(\S+\/androidx\.test\.runner\.AndroidJUnitRunner) \(target=([^\s()]+)\)$/.exec(line)
      return match?.[2] === debugApplication ? [match[1]] : []
    })
    assert.equal(runners.length, 1, 'The installed StoryForge debug APK must have one AndroidJUnitRunner.')
    for (const port of [mcpPort, issuerPort]) {
      await adb(['reverse', 'tcp:' + port, 'tcp:' + port])
      reversals.push(port)
    }
    /** @type {NodeJS.ProcessEnv} */
    const env = { PATH: process.env.PATH, NODE_EXTRA_CA_CERTS: cert }
    for (const [name, value] of Object.entries({
      URL: url, ISSUER: issuer, INTROSPECTION_URL: issuer + '/introspect',
      INTROSPECTION_CLIENT: 'android-fixture', INTROSPECTION_SECRET: 'fixture-only',
      SUBJECT: 'android-test-author', CLIENT_ID: 'android-mcp-test', TLS_CERT: cert, TLS_KEY: key,
      BROWSER_ORIGIN: sourceOrigin, BROWSER_PAIRING_CODE: pairingCode, BROWSER_PAIRING_STATE_DIR: join(directory, 'pairings'),
    })) env['STORYFORGE_MCP_REMOTE_' + name] = value
    gateway = spawn(process.execPath, [resolve('scripts/storyforge-mcp/serve-remote.mjs')], { env, stdio: ['ignore', 'ignore', 'pipe'] })
    await waitForOutput(gateway, 'accepting authenticated HTTPS requests')

    instrumentation = run('adb', ['-s', serial, 'shell', 'am', 'instrument', '-w', '-e', 'class', testMethod,
      runners[0]], { signal: cancellation.signal, timeout: 130_000, maxBuffer: 2_000_000 })
    instrumentation.then(({ stdout }) => {
      if (!/OK \(1 test\)/.test(stdout)) deviceFailure = new Error(stdout)
    }, error => { deviceFailure = error })
    client = new Client({ name: 'storyforge-android-device-test', version: '1.0.0' })
    await client.connect(new StreamableHTTPClientTransport(new URL(url), {
      requestInit: { headers: { authorization: 'Bearer ' + remoteCredential } },
    }))
    const session = client
    await waitFor(async () => {
      if (deviceFailure) throw deviceFailure
      const list = await session.listTools().catch(() => null)
      return Boolean(list?.tools.some(tool => tool.name === 'storyforge_device_account_status'))
    }, 'The Android WebView did not authorize its account scope.')
    assert.equal((await session.listTools()).tools.some(tool => tool.name === 'storyforge_workspace_get'), false)
    /** @param {string} name @param {Record<string, unknown>} args */
    const call = async (name, args) => /** @type {ToolReply | undefined} */ ((await session.callTool({ name, arguments: args })).structuredContent)
    const status = await call('storyforge_device_account_status', {})
    assert.equal(status?.state, 'available')
    const account = status?.result
    assert.ok(account)
    assert.equal(account.phase, 'sign-in-required')
    assert.equal(account.loginVisible, true)
    const action = await call('storyforge_device_account_control', { action: 'open-login', requestKey: 'android-native-account-approval',
      expectedRevision: account.revision })
    assert.equal(action?.state, 'awaiting_author')
    const operationId = action?.operationId
    assert.ok(operationId)
    await waitFor(async () => {
      if (deviceFailure) throw deviceFailure
      const completed = await call('storyforge_operation_get', { operationId })
      return completed?.state === 'completed' && completed.result?.loginVisible === true
    }, 'The authorized Android WebView did not confirm the native login action.')
    settled = true
    await waitFor(async () => (await call('storyforge_device_account_status', {}))?.state === 'application_unavailable',
      'The Android WebView did not revoke the connection.')
    const { stdout } = await instrumentation
    assert.match(stdout, /OK \(1 test\)/)
    const evidence = { nativeAndroidApk: true, origin: sourceOrigin, oauthFixture: true, tls: true,
      standardMcpClient: true, authorApproval: true, workspaceToolsDenied: true, revoked: true,
      sourceCommit: process.env.GITHUB_SHA ?? null }
    if (process.env.STORYFORGE_ANDROID_MCP_EVIDENCE) {
      await writeFile(process.env.STORYFORGE_ANDROID_MCP_EVIDENCE, JSON.stringify(evidence) + '\n')
    }
    process.stdout.write(JSON.stringify(evidence) + '\n')
  } finally {
    cancellation.abort()
    await instrumentation?.catch(() => {})
    await client?.close()
    if (gateway && gateway.exitCode == null && gateway.signalCode == null) {
      const ended = once(gateway, 'exit')
      gateway.kill('SIGTERM')
      await ended
    }
    authorizationService.closeAllConnections()
    await new Promise(resolve => authorizationService.close(resolve))
    await Promise.all(reversals.map(port => adb(['reverse', '--remove', 'tcp:' + port]).catch(() => {})))
    await Promise.all(generated.map(path => rm(path, { force: true })))
  }
}

if (process.env.STORYFORGE_MCP_ANDROID_RELAY_TMP) {
  await verifyAndroid(process.env.STORYFORGE_MCP_ANDROID_RELAY_TMP)
} else {
  const directory = await mkdtemp(join(tmpdir(), 'storyforge-android-mcp-'))
  try {
    const config = join(directory, 'certificate.cnf')
    await writeFile(config, '[req]\ndistinguished_name = name\nx509_extensions = extensions\nprompt = no\n[name]\nCN = StoryForge Android test\n[extensions]\nbasicConstraints = critical,CA:TRUE\nsubjectAltName = IP:127.0.0.1\nkeyUsage = digitalSignature,keyCertSign,keyEncipherment\n')
    await run('openssl', ['req', '-newkey', 'rsa:2048', '-x509', '-nodes', '-days', '1', '-config', config,
      '-keyout', join(directory, 'key.pem'), '-out', join(directory, 'certificate.pem')])
    await runVisible(process.execPath, [process.argv[1]], { env: { ...process.env, STORYFORGE_MCP_ANDROID_RELAY_TMP: directory,
      NODE_EXTRA_CA_CERTS: join(directory, 'certificate.pem') } })
  } finally {
    await rm(directory, { recursive: true, force: true })
  }
}
