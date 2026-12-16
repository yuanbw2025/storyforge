/// <reference lib="es2024.promise" />

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { EventEmitter, once } from 'node:events'
import { test } from 'node:test'
import { setTimeout as delay } from 'node:timers/promises'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { createStoryForgeMcpBroker } from './broker.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'
import { createStoryForgeLocalClient } from './local-client.mjs'
import { createStoryForgeMcpTokenVerifier, createStoryForgeRemoteMcp } from './remote-http.mjs'

test('remote OAuth binds Streamable HTTP calls to one authorized StoryForge window', { timeout: 15_000 }, async t => {
  const resource = new URL('https://mcp.example.test/storyforge/mcp')
  const issuer = 'https://accounts.example.test'
  const introspectionUrl = new URL(issuer + '/introspect')
  let introspections = 0
  let active = true
  const verifier = createStoryForgeMcpTokenVerifier({ resource, issuer, introspectionUrl, subject: 'writer', clientId: 'editor',
    introspectionClient: 'resource', introspectionSecret: 'fixture', fetchImpl: async (requested, init) => {
      assert.equal(String(requested), introspectionUrl.href)
      assert.ok(init?.body instanceof URLSearchParams)
      assert.equal(init.redirect, 'error')
      const token = init.body.get('token')
      assert.equal(new Headers(init.headers).get('authorization'), 'Basic ' + Buffer.from('resource:fixture').toString('base64'))
      introspections++
      return Response.json({ active, iss: token === 'foreign-issuer' ? 'https://foreign.example.test' : issuer,
        sub: token === 'other-user' ? 'another-writer' : 'writer', client_id: token === 'other-client' ? 'other-editor' : 'editor',
        exp: Math.floor(Date.now() / 1000) + (token === 'expired' ? -1 : 300),
        aud: token === 'other-resource' ? 'https://mcp.example.test/other' : resource.href,
        scope: token === 'missing-scope' ? 'openid' : 'storyforge:connect' })
    } })
  const broker = createStoryForgeMcpBroker()
  const handleLocal = createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH })
  const localServer = createServer((req, res) => handleLocal(req, res, () => res.writeHead(404).end()))
  t.after(() => { broker.close(); localServer.closeAllConnections(); localServer.close() })
  localServer.listen(0, '127.0.0.1')
  await once(localServer, 'listening')
  const address = localServer.address()
  assert.ok(address && typeof address !== 'string')
  const endpoint = `http://127.0.0.1:${address.port}${SOURCE_MCP_PATH}`
  const owner = 'verified-author-window'
  const grant = broker.open(owner, 'workspace-read', 'independent.longform')
  const other = 'second-author-window'
  const unrelated = broker.open(other, 'workspace-author', 'independent.longform')
  const gateway = createStoryForgeLocalClient(endpoint, grant.accessToken)
  const remote = createStoryForgeRemoteMcp({ resource, issuer, verifier, gateway })
  t.after(() => remote.close())

  const noToken = await remote.fetch(new Request(resource, { method: 'POST' }))
  assert.equal(noToken.status, 401)
  const challenge = noToken.headers.get('www-authenticate')
  assert.ok(challenge)
  const metadataAddress = /resource_metadata="([^"]+)"/.exec(challenge)?.[1]
  assert.equal(metadataAddress, 'https://mcp.example.test/.well-known/oauth-protected-resource/storyforge/mcp')
  const metadata = await remote.fetch(new Request(metadataAddress))
  assert.deepEqual(await metadata.json(), { resource: resource.href, authorization_servers: [issuer],
    scopes_supported: ['storyforge:connect'], bearer_methods_supported: ['header'], resource_name: 'StoryForge' })
  for (const token of ['other-user', 'other-client', 'other-resource', 'expired', 'foreign-issuer', 'missing-scope']) {
    const denied = await remote.fetch(new Request(resource, { method: 'POST', headers: { authorization: 'Bearer ' + token } }))
    assert.equal(denied.status, token === 'missing-scope' ? 403 : 401, token)
  }
  const foreignOrigin = await remote.fetch(new Request(resource, { method: 'POST', headers: { origin: 'https://foreign.example.test' } }))
  assert.equal(foreignOrigin.status, 403)

  const client = new Client({ name: 'storyforge-remote-test', version: '1.0.0' })
  t.after(() => client.close())
  await client.connect(new StreamableHTTPClientTransport(resource, {
    fetch: (input, init) => remote.fetch(new Request(input, init)),
    requestInit: { headers: { authorization: 'Bearer valid' } },
  }))
  const first = await client.listTools()
  assert.ok(first.tools.some(tool => tool.name === 'storyforge_workspace_get'))
  const forbidden = await client.callTool({ name: 'storyforge_work_chapter_save', arguments: {} })
  assert.partialDeepStrictEqual(forbidden.structuredContent, { state: 'not_available' })

  const call = client.callTool({ name: 'storyforge_workspace_get', arguments: {} })
  const delivery = await broker.receive(grant.browserToken, owner)
  assert.ok(delivery)
  assert.equal(delivery.name, 'storyforge_workspace_get')
  const native = { state: 'available', result: { projectId: 72 } }
  broker.reply(grant.browserToken, owner, { deliveryId: delivery.deliveryId, result: native })
  assert.deepEqual((await call).structuredContent, native)
  broker.revoke(grant.browserToken, owner)
  assert.deepEqual(broker.discover(unrelated.accessToken), { scope: 'workspace-author', product: 'independent.longform' })
  assert.partialDeepStrictEqual((await client.callTool({ name: 'storyforge_workspace_get', arguments: {} })).structuredContent,
    { state: 'application_unavailable' })

  const beforeRevocation = introspections
  active = false
  const revoked = await remote.fetch(new Request(resource, { method: 'POST', headers: { authorization: 'Bearer valid' } }))
  assert.equal(revoked.status, 401)
  assert.equal(introspections, beforeRevocation + 1)
})

test('remote project results are not delivered after a short OAuth grant expires', { timeout: 8_000 }, async t => {
  const resource = new URL('https://mcp.example.test/storyforge/mcp')
  const issuer = 'https://accounts.example.test'
  let expiresAt = Math.floor(Date.now() / 1000) + 60
  const verifier = createStoryForgeMcpTokenVerifier({ resource, issuer, introspectionUrl: new URL(issuer + '/introspect'),
    subject: 'author', clientId: 'editor', introspectionClient: 'resource', introspectionSecret: 'fixture',
    fetchImpl: async () => Response.json({ active: true, iss: issuer, sub: 'author', client_id: 'editor', aud: resource.href,
      scope: 'storyforge:connect', exp: expiresAt }) })
  const afterDispatch = /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers())
  const authorResult = Promise.withResolvers()
  /** @type {(AbortSignal | undefined)[]} */
  const pending = []
  const modes = /** @type {const} */ (['legacy', { pin: '2026-07-28' }])
  const remote = createStoryForgeRemoteMcp({ resource, issuer, verifier, async gateway(operation, args, signal) {
    if (operation === 'scope') return { scope: 'workspace-read', product: 'independent.longform' }
    assert.equal(operation, 'invoke')
    assert.deepEqual(args, { name: 'storyforge_workspace_get', args: {} })
    pending.push(signal)
    if (pending.length === modes.length) afterDispatch.resolve()
    return authorResult.promise
  } })
  t.after(() => { authorResult.resolve({ state: 'application_unavailable' }); return remote.close() })
  const clients = await Promise.all(modes.map(async mode => {
    const client = new Client({ name: 'storyforge-expiration-test', version: '1.0.0' }, { versionNegotiation: { mode } })
    t.after(() => client.close())
    await client.connect(new StreamableHTTPClientTransport(resource, {
      fetch: (input, init) => remote.fetch(new Request(input, init)),
      requestInit: { headers: { authorization: 'Bearer isolated-short-grant' } },
    }))
    return client
  }))
  expiresAt = Math.floor(Date.now() / 1000) + 2
  const results = Promise.all(clients.map(client => client.callTool({ name: 'storyforge_workspace_get', arguments: {} })))
  await afterDispatch.promise
  assert.equal(pending.length, modes.length)
  for (const signal of pending) assert.equal(signal?.aborted, false)
  const keepAlive = delay(Math.max(0, expiresAt * 1000 - Date.now()) + 50)
  for (const result of await results) {
    const content = result.structuredContent
    assert.ok(content && typeof content === 'object' && 'state' in content)
    assert.equal(content.state, 'delivery_unverified')
    assert.equal('result' in content ? content.result : undefined, undefined)
  }
  await keepAlive
  assert.ok(pending.every(signal => signal?.aborted))
  authorResult.resolve({ state: 'available', result: { title: 'Delayed test project' } })
  const denied = await remote.fetch(new Request(resource, {
    method: 'POST', headers: { authorization: 'Bearer isolated-short-grant' },
  }))
  assert.equal(denied.status, 401)
})

test('remote tool-change streams close on OAuth and local window revocation', { timeout: 12_000 }, async t => {
  const resource = new URL('https://mcp.example.test/storyforge/mcp')
  const issuer = 'https://accounts.example.test'
  const revoked = new Set()
  const verifyingReplacement = /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers())
  const releaseVerification = /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers())
  let holdReplacement = false
  t.after(() => releaseVerification.resolve())
  const verifier = createStoryForgeMcpTokenVerifier({ resource, issuer, subject: 'writer', clientId: 'editor',
    introspectionUrl: new URL(issuer + '/introspect'), introspectionClient: 'resource', introspectionSecret: 'fixture',
    async fetchImpl(_, init) {
      assert.ok(init?.body instanceof URLSearchParams)
      const token = init.body.get('token')
      if (token === 'replacement-token' && holdReplacement) {
        verifyingReplacement.resolve()
        await releaseVerification.promise
      }
      return Response.json({ active: !revoked.has(token), iss: issuer, sub: 'writer',
        client_id: 'editor', exp: Math.floor(Date.now() / 1000) + 90, aud: resource.href, scope: 'storyforge:connect' })
    },
  })
  const broker = createStoryForgeMcpBroker()
  const route = createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH })
  const local = createServer((req, res) => route(req, res, () => res.writeHead(404).end()))
  t.after(() => { broker.close(); local.closeAllConnections(); local.close() })
  local.listen(0, '127.0.0.1')
  await once(local, 'listening')
  const address = local.address()
  assert.ok(address && typeof address !== 'string')
  const owner = 'authorized-author-window'
  const grant = broker.open(owner, 'workspace-author', 'independent.longform')
  const gateway = createStoryForgeLocalClient(`http://127.0.0.1:${address.port}${SOURCE_MCP_PATH}`, grant.accessToken)
  const remote = createStoryForgeRemoteMcp({ resource, issuer, verifier, gateway })
  t.after(() => remote.close())

  /** @param {string} token */
  const connect = async token => {
    const client = new Client({ name: 'storyforge-remote-listener', version: '1.0.0' }, { versionNegotiation: { mode: { pin: '2026-07-28' } } })
    t.after(() => client.close())
    const events = new EventEmitter()
    let changes = 0
    client.setNotificationHandler('notifications/tools/list_changed', () => { changes++; events.emit('change') })
    await client.connect(new StreamableHTTPClientTransport(resource, {
      fetch: (input, init) => remote.fetch(new Request(input, init)), requestInit: { headers: { authorization: 'Bearer ' + token } },
    }))
    assert.equal(client.getServerCapabilities()?.tools?.listChanged, true)
    return { client, events, changes: () => changes }
  }
  const first = await connect('original-token')
  const next = await connect('replacement-token')
  const listen = await first.client.listen({ toolsListChanged: true })
  assert.equal(listen.honoredFilter.toolsListChanged, true)
  await assert.rejects(() => next.client.listen({ toolsListChanged: true }), /Subscription limit reached/)

  const workflow = { name: 'storyforge_ext_flow_' + 'b'.repeat(32), pluginId: 'storyforge.plot-flow', flowId: 'conflict-to-plot' }
  const added = once(first.events, 'change', { signal: AbortSignal.timeout(3500) })
  broker.publishWorkshopTools(grant.browserToken, owner, { sequence: 1, offset: 0, done: true, tools: [workflow] })
  await added
  assert.equal(next.changes(), 0)
  assert.ok((await first.client.listTools()).tools.some(tool => tool.name === workflow.name))

  revoked.add('original-token')
  broker.publishWorkshopTools(grant.browserToken, owner, { sequence: 2, offset: 0, done: true, tools: [] })
  assert.equal(await listen.closed, 'graceful')
  assert.equal(first.changes(), 1)

  const surviving = await next.client.listen({ toolsListChanged: true })
  assert.equal(surviving.honoredFilter.toolsListChanged, true)
  holdReplacement = true
  broker.publishWorkshopTools(grant.browserToken, owner, { sequence: 3, offset: 0, done: true, tools: [workflow] })
  await verifyingReplacement.promise
  broker.revoke(grant.browserToken, owner)
  releaseVerification.resolve()
  assert.equal(await surviving.closed, 'graceful')
  assert.equal(next.changes(), 0)
})
