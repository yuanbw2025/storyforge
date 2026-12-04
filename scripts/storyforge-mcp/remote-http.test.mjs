import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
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
      assert.equal(init.redirect, 'error')
      const token = init.body.get('token')
      assert.equal(init.headers.authorization, 'Basic ' + Buffer.from('resource:fixture').toString('base64'))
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
  const metadataAddress = /resource_metadata="([^"]+)"/.exec(noToken.headers.get('www-authenticate'))?.[1]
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
  assert.equal(forbidden.structuredContent?.state, 'not_available')

  const call = client.callTool({ name: 'storyforge_workspace_get', arguments: {} })
  const delivery = await broker.receive(grant.browserToken, owner)
  assert.equal(delivery.name, 'storyforge_workspace_get')
  const native = { state: 'available', result: { projectId: 72 } }
  broker.reply(grant.browserToken, owner, { deliveryId: delivery.deliveryId, result: native })
  assert.deepEqual((await call).structuredContent, native)
  broker.revoke(grant.browserToken, owner)
  assert.deepEqual(broker.discover(unrelated.accessToken), { scope: 'workspace-author', product: 'independent.longform' })
  assert.equal((await client.callTool({ name: 'storyforge_workspace_get', arguments: {} })).structuredContent?.state, 'application_unavailable')

  const beforeRevocation = introspections
  active = false
  const revoked = await remote.fetch(new Request(resource, { method: 'POST', headers: { authorization: 'Bearer valid' } }))
  assert.equal(revoked.status, 401)
  assert.equal(introspections, beforeRevocation + 1)
})
