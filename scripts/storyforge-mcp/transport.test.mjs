import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { createStoryForgeMcpBroker } from './broker.mjs'
import { listMcpTools } from './catalog.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'
import { WORKSHOP_TOOL_CHUNK_SIZE } from './workshop-tools.mjs'

test('SDK stdio discovery and delivery use separate, scope-bound window and agent tokens', async t => {
  const broker = createStoryForgeMcpBroker()
  const handler = createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH,
    browserLaunch: { command: process.execPath, args: [], env: {} },
  })
  const server = createServer((req, res) => handler(req, res, () => res.writeHead(404).end()))
  t.after(() => { broker.close(); server.closeAllConnections(); server.close() })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const origin = 'http://127.0.0.1:' + address.port
  const endpoint = origin + SOURCE_MCP_PATH
  /** @param {string} peer @param {string} operation @param {object} body @param {Record<string, string>} [headers] */
  const post = (peer, operation, body, headers = {}) => fetch(endpoint + '/' + peer + '/' + operation, {
    method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body),
  })
  const browser = { Origin: origin, 'Sec-Fetch-Site': 'same-origin' }
  const foreign = await post('browser', 'open', { scope: 'workspace-author' }, { ...browser, Origin: 'https://foreign.test' })
  assert.equal(foreign.status, 403)
  const unauthenticated = await post('client', 'scope', {})
  assert.equal(unauthenticated.status, 403)
  const opener = await post('browser', 'open', { scope: 'workspace-author', product: 'independent.longform' }, browser)
  assert.equal(opener.status, 200)
  const grant = await opener.json()
  const authorizeBrowser = { ...browser, Authorization: 'Bearer ' + grant.browserToken }
  const asBrowser = await post('client', 'scope', {}, { Authorization: 'Bearer ' + grant.browserToken })
  assert.equal(asBrowser.status, 403)
  const asAgent = await post('browser', 'receive', {}, { ...browser, Authorization: 'Bearer ' + grant.accessToken })
  assert.equal(asAgent.status, 403)
  const webAgentToken = await post('client', 'scope', {}, { ...browser, Authorization: 'Bearer ' + grant.accessToken })
  assert.equal(webAgentToken.status, 403)
  const direct = { Authorization: 'Bearer ' + grant.accessToken }
  assert.deepEqual(await (await post('client', 'scope', {}, direct)).json(), { scope: 'workspace-author', product: 'independent.longform' })
  const excluded = await post('client', 'invoke', { name: 'storyforge_comic_status', args: {} }, direct)
  assert.equal((await excluded.json()).state, 'not_available')

  const client = new Client({ name: 'storyforge-test-sdk', version: '1.0.0' })
  t.after(() => client.close())
  const transport = new StdioClientTransport({
    command: process.execPath, args: [fileURLToPath(new URL('./stdio.mjs', import.meta.url))],
    env: { STORYFORGE_MCP_ENDPOINT: endpoint, STORYFORGE_MCP_TOKEN: grant.accessToken },
    stderr: 'pipe',
  })
  await client.connect(transport)
  const first = await client.request({ method: 'tools/list', params: {} })
  const tools = [...first.tools]
  let cursor = first.nextCursor
  while (cursor) {
    const page = await client.listTools({ cursor })
    tools.push(...page.tools)
    cursor = page.nextCursor
  }
  assert.ok(tools.some(tool => tool.name === 'storyforge_workspace_get'))
  assert.ok(tools.some(tool => tool.name === 'storyforge_attachment_read'))
  assert.ok(!tools.some(tool => tool.name === 'storyforge_project_import_backup'))
  assert.ok(tools.some(tool => tool.name === 'storyforge_story_core_generate'))
  assert.ok(tools.some(tool => tool.name === 'storyforge_world_map_get'))
  assert.ok(tools.some(tool => tool.name === 'storyforge_avg_player_view'))
  assert.ok(!tools.some(tool => tool.name === 'storyforge_comic_status'))
  assert.ok(!tools.some(tool => tool.name === 'storyforge_short_novel_get'))
  assert.equal((await client.callTool({ name: 'storyforge_comic_status', arguments: {} })).structuredContent?.state, 'not_available')
  const resultPromise = client.callTool({ name: 'storyforge_workspace_get', arguments: {} })
  const receiver = await post('browser', 'receive', {}, authorizeBrowser)
  const delivered = await receiver.json()
  assert.equal(delivered.name, 'storyforge_workspace_get')
  const observed = { state: 'available', result: { projectId: 72 } }
  await post('browser', 'reply', { deliveryId: delivered.deliveryId, result: observed }, authorizeBrowser)
  const result = await resultPromise
  assert.deepEqual(result.structuredContent, observed)

  const workflow = { name: 'storyforge_ext_flow_' + 'a'.repeat(32), pluginId: 'storyforge.plot-flow', flowId: 'conflict-to-plot' }
  const chunk = [workflow, ...Array.from({ length: WORKSHOP_TOOL_CHUNK_SIZE - 1 }, (_, index) => ({ ...workflow,
    name: 'storyforge_ext_flow_' + index.toString(16).padStart(32, '0'), flowId: 'test-' + index,
  }))]
  const partial = { sequence: 1, offset: 0, done: false, tools: chunk }
  const empty = { sequence: 2, offset: 0, done: true, tools: [] }
  /** @param {object} body @param {typeof authorizeBrowser} headers */
  const publish = (body, headers = authorizeBrowser) => post('browser', 'workshop-catalog', body, headers)
  assert.equal((await publish(partial, { ...browser, Authorization: direct.Authorization })).status, 403)
  const otherGrant = await (await post('browser', 'open', { scope: 'workspace-read', product: 'independent.longform' }, browser)).json()
  assert.equal((await publish(partial, { ...browser, Authorization: 'Bearer ' + otherGrant.browserToken })).status, 403)
  assert.equal(await (await publish(partial)).json(), true)
  assert.deepEqual((await client.request({ method: 'tools/list', params: {} })).tools.map(tool => tool.name), first.tools.map(tool => tool.name))
  assert.equal(await (await publish({ sequence: 1, offset: chunk.length, tools: [], done: true })).json(), true)
  assert.ok(first.nextCursor)
  await assert.rejects(() => client.listTools({ cursor: first.nextCursor }), /Invalid StoryForge tool cursor/)
  const expanded = await client.listTools()
  assert.equal(expanded.tools.length, tools.length + chunk.length)
  assert.equal((await (await post('client', 'invoke', { name: workflow.name, args: { requestKey: 'external-read-token' } },
    { Authorization: 'Bearer ' + otherGrant.accessToken })).json()).state, 'not_available')
  const workflowCall = client.callTool({ name: workflow.name, arguments: { requestKey: 'workshop-copy' } })
  const workflowDelivery = await (await post('browser', 'receive', {}, authorizeBrowser)).json()
  assert.equal(workflowDelivery.name, workflow.name)
  await post('browser', 'reply', { deliveryId: workflowDelivery.deliveryId, result: { state: 'awaiting_author' } }, authorizeBrowser)
  assert.equal((await workflowCall).structuredContent?.state, 'awaiting_author')
  assert.equal(await (await publish(empty)).json(), true)
  assert.equal(await (await publish(partial)).json(), false)
  assert.equal((await client.callTool({ name: workflow.name, arguments: { requestKey: 'stale-copy' } })).structuredContent?.state, 'not_available')
  await post('browser', 'revoke', {}, authorizeBrowser)
  const revoked = await client.callTool({ name: 'storyforge_workspace_get', arguments: {} })
  const structured = revoked.structuredContent
  assert.ok(structured && typeof structured === 'object' && 'state' in structured)
  assert.equal(structured.state, 'application_unavailable')
})

test('a World can expose playback of a native AVG session it owns', () => {
  const tools = new Set(listMcpTools('workspace-author', 'world-engine').map(tool => tool.name))
  assert.ok(tools.has('storyforge_avg_player_view'))
  assert.ok(tools.has('storyforge_avg_player_action'))
})

test('expired sessions and unrelated window owners cannot receive a pending operation', async () => {
  let now = 1234
  const broker = createStoryForgeMcpBroker({ now: () => now })
  const grant = broker.open('author-origin', 'project-import')
  const call = broker.invoke(grant.accessToken, 'storyforge_project_import_backup', { requestKey: 'import-once' })
  assert.throws(() => broker.receive(grant.browserToken, 'another-origin'), { status: 403 })
  const owned = await broker.receive(grant.browserToken, 'author-origin')
  assert.ok(owned)
  assert.equal(owned.name, 'storyforge_project_import_backup')
  now = grant.expiresAt
  assert.throws(() => broker.getScope(grant.accessToken), { status: 403 })
  const revoked = await call
  assert.ok('state' in revoked)
  assert.equal(revoked.state, 'application_unavailable')
})
