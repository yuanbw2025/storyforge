/// <reference lib="es2024.promise" />

import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { EventEmitter, once } from 'node:events'
import { test } from 'node:test'
import { fileURLToPath } from 'node:url'
import { Client, SUBSCRIPTION_ID_META_KEY } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { createStoryForgeMcpBroker } from './broker.mjs'
import { listMcpTools, MCP_GRANT_SCOPES, parseMcpTool } from './catalog.mjs'
import { createStoryForgeMcpHttpHandler, SOURCE_MCP_PATH } from './http.mjs'
import { WORKSHOP_TOOL_CHUNK_SIZE } from './workshop-tools.mjs'

test('community creator submission is isolated from project, group and device permissions', t => {
  const broker = createStoryForgeMcpBroker()
  t.after(() => broker.close())
  const capability = 'community-creator'
  const product = 'platform.marketplace'
  const owner = 'creator-panel-test'
  assert.throws(() => broker.open(owner, capability))
  assert.throws(() => broker.open(owner, capability, 'world-engine'))
  assert.ok(broker.open(owner, capability, product).accessToken)
  const own = listMcpTools(capability, product).filter(item => item.name.startsWith('storyforge_community_')).map(item => item.name)
  assert.deepEqual(own, ['status', 'preview', 'submit', 'withdraw'].map(action => 'storyforge_community_creator_' + action))
  for (const scope of MCP_GRANT_SCOPES.filter(item => item !== capability)) {
    for (const name of own) assert.partialDeepStrictEqual(parseMcpTool(scope, name, {}, product), { ok: false, state: 'not_available' })
  }
  assert.partialDeepStrictEqual(parseMcpTool(capability, own[0], { accessToken: 'must-not-be-accepted' }, product), { ok: false, state: 'invalid_input' })
  assert.partialDeepStrictEqual(parseMcpTool(capability, own[0], {}), { ok: false, state: 'not_available' })
})

test('community and mounted tabletop grants expose only their exact authorized scopes', t => {
  const broker = createStoryForgeMcpBroker()
  t.after(() => broker.close())
  const owner = 'community-test-window'
  assert.throws(() => broker.open(owner, 'community-lfg-discovery', 'upper.ttrpg'))
  assert.throws(() => broker.open(owner, 'community-lfg-account', 'upper.avg'))
  assert.throws(() => broker.open(owner, 'community-lfg-account'))
  const publicGrant = broker.open(owner, 'community-lfg-discovery', 'platform.marketplace')
  assert.ok(publicGrant.accessToken)
  const account = broker.open(owner, 'community-lfg-account', 'platform.marketplace')
  const selected = broker.open(owner, 'community-lfg-account', 'upper.ttrpg')
  assert.ok(account.accessToken && selected.accessToken)
  /** @param {import('./catalog.mjs').McpGrantScope} scope @param {string} product */
  const names = (scope, product) => listMcpTools(scope, product).filter(tool => tool.name.startsWith('storyforge_community_lfg_')).map(tool => tool.name)
  assert.deepEqual(names('community-lfg-discovery', 'platform.marketplace'), ['storyforge_community_lfg_discover'])
  assert.ok(!names('community-lfg-account', 'platform.marketplace').includes('storyforge_community_lfg_prepare_room'))
  assert.ok(names('community-lfg-account', 'upper.ttrpg').includes('storyforge_community_lfg_prepare_room'))
  assert.deepEqual(names('workspace-author', 'upper.ttrpg'), [])
  assert.throws(() => broker.open(owner, 'workspace-ttrpg-online', 'platform.marketplace'))
  assert.throws(() => broker.open(owner, 'workspace-ttrpg-online'))
  assert.ok(broker.open(owner, 'workspace-ttrpg-online', 'upper.ttrpg').accessToken)
  const mounted = listMcpTools('workspace-ttrpg-online', 'upper.ttrpg').map(tool => tool.name)
  assert.equal(mounted.filter(name => name.startsWith('storyforge_ttrpg_online_room_')).length, 7)
  assert.ok(!mounted.includes('storyforge_community_lfg_change'))
})

test('public community relay uses its native catalog without account credentials and gates both sides of the request', { timeout: 10_000 }, async t => {
  const broker = createStoryForgeMcpBroker()
  const galleryOrigin = 'https://public-community.example.invalid'
  const browserLaunch = { command: process.execPath, args: [], env: {} }
  const handler = createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH, browserLaunch, galleryOrigin })
  const server = createServer((req, res) => handler(req, res, () => res.writeHead(404).end()))
  t.after(() => { broker.close(); server.closeAllConnections(); server.close() })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const localOrigin = 'http://127.0.0.1:' + address.port
  const entered = /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers())
  const finish = /** @type {PromiseWithResolvers<void>} */ (Promise.withResolvers())
  const localFetch = fetch
  /** @type {typeof fetch} */
  const respondToUpstream = async (url, options) => {
    assert.ok(url instanceof URL && options)
    assert.equal(url.origin, galleryOrigin)
    assert.equal(options.method, 'GET')
    assert.equal(options.credentials, 'omit')
    assert.equal(options.redirect, 'error')
    assert.deepEqual(options.headers, { Accept: 'application/json' })
    if (url.pathname.endsWith('/unpublished')) return Response.json({ private: 'not public' }, { status: 404 })
    if (url.pathname.endsWith('/login-required')) return Response.json({ private: 'account required' }, { status: 401 })
    assert.equal(url.pathname, '/api/community/v1/publications')
    assert.deepEqual([...url.searchParams], [['kind', 'novel'], ['q', '海 雾?'], ['offset', '1']])
    entered.resolve()
    await finish.promise
    return Response.json({ items: [], nextOffset: null })
  }
  const upstream = t.mock.method(globalThis, 'fetch', respondToUpstream)
  /** @param {string} operation @param {object} body @param {string} [credential] @param {string} [sender] */
  const post = (operation, body, credential, sender = localOrigin) => localFetch(localOrigin + SOURCE_MCP_PATH + '/browser/' + operation, {
    method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Origin: sender,
      'Sec-Fetch-Site': 'same-origin', ...(credential ? { Authorization: 'Bearer ' + credential } : {}) },
  })
  const grant = await (await post('open', { scope: 'community-works-discovery' })).json()
  const submissions = await (await post('open', { scope: 'device-community-works' })).json()
  const list = { operation: 'list', kind: 'novel', q: '海 雾?', offset: 1 }
  assert.equal((await post('public-community-read', list, grant.accessToken)).status, 403)
  assert.equal((await post('public-community-read', list, submissions.browserToken)).status, 403)
  assert.equal((await post('public-community-read', list, grant.browserToken, 'https://foreign.example')).status, 403)
  assert.equal((await post('public-community-read', { ...list, url: 'https://other.example' }, grant.browserToken)).status, 400)
  assert.equal(upstream.mock.callCount(), 0)
  for (const slug of ['unpublished', 'login-required']) {
    const result = await (await post('public-community-read', { operation: 'detail', slug }, grant.browserToken)).json()
    assert.equal(result.state, 'not_available')
    assert.equal(result.body, undefined)
  }
  const inFlight = post('public-community-read', list, grant.browserToken)
  await entered.promise
  try { assert.equal((await post('revoke', {}, grant.browserToken)).status, 200) }
  finally { finish.resolve() }
  assert.equal((await inFlight).status, 403)
  assert.equal(upstream.mock.callCount(), 3)
  const galleryTools = listMcpTools('community-works-discovery').filter(tool => tool.name.startsWith('storyforge_community_'))
  assert.equal(galleryTools.length, 4)
  assert.ok(galleryTools.every(tool => tool.annotations?.readOnlyHint === true && tool.annotations.openWorldHint === true))
  assert.ok(!listMcpTools('device-community-works').some(tool => galleryTools.some(publicTool => publicTool.name === tool.name)))
})

test('native settings, authoring and project grants stay separate from built-in games', t => {
  const broker = createStoryForgeMcpBroker()
  t.after(() => broker.close())
  const owner = 'author-window'
  for (const scope of ['workspace-author', 'workspace-read', 'workspace-lifecycle']) {
    assert.throws(() => broker.open(owner, scope))
    assert.throws(() => broker.open(owner, scope, 'platform.marketplace'))
    for (const product of ['upper.avg', 'upper.ttrpg', 'upper.character-interaction', 'upper.ai-town']) {
      assert.ok(broker.open(owner, scope, product).accessToken)
    }
  }
  assert.throws(() => Reflect.apply(broker.open, broker, [owner, 'device-example-play']))
  assert.throws(() => broker.open(owner, 'device-model-config', 'independent.longform'))
  assert.deepEqual(Reflect.apply(listMcpTools, undefined, ['device-example-play']), [])
  for (const scope of MCP_GRANT_SCOPES) {
    assert.ok(!listMcpTools(scope).some(tool => tool.name.startsWith('storyforge_device_example')))
    assert.partialDeepStrictEqual(parseMcpTool(scope, 'storyforge_device_example_start', {}), { ok: false, state: 'not_available' })
  }
  assert.ok(listMcpTools('device-model-config').some(tool => tool.name === 'storyforge_device_model_config_get'))
  assert.ok(listMcpTools('device-workshop').some(tool => tool.name === 'storyforge_workshop_catalog'))
  assert.ok(listMcpTools('device-prompt-assets').some(tool => tool.name === 'storyforge_device_prompt_asset_list'))
})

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
  assert.ok(!tools.some(tool => tool.name === 'storyforge_avg_player_view'))
  const playerCall = await client.callTool({ name: 'storyforge_avg_player_view', arguments: { sessionId: 1 } })
  assert.partialDeepStrictEqual(playerCall.structuredContent, { state: 'not_available' })
  assert.ok(!tools.some(tool => tool.name === 'storyforge_comic_status'))
  assert.ok(!tools.some(tool => tool.name === 'storyforge_short_novel_get'))
  assert.partialDeepStrictEqual((await client.callTool({ name: 'storyforge_comic_status', arguments: {} })).structuredContent, { state: 'not_available' })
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
  assert.partialDeepStrictEqual((await workflowCall).structuredContent, { state: 'awaiting_author' })
  assert.equal(await (await publish(empty)).json(), true)
  assert.equal(await (await publish(partial)).json(), false)
  assert.partialDeepStrictEqual((await client.callTool({ name: workflow.name, arguments: { requestKey: 'stale-copy' } })).structuredContent, { state: 'not_available' })
  await post('browser', 'revoke', {}, authorizeBrowser)
  const revoked = await client.callTool({ name: 'storyforge_workspace_get', arguments: {} })
  const structured = revoked.structuredContent
  assert.ok(structured && typeof structured === 'object' && 'state' in structured)
  assert.equal(structured.state, 'application_unavailable')
})

test('native creation and authoring tools follow the selected project and permission', () => {
  const create = 'storyforge_workspace_create'
  for (const product of ['longform', 'short-novel', 'world-engine', 'character-interaction', 'ai-town', 'avg', 'ttrpg']) {
    const args = { requestKey: 'create-fixture-project', title: 'Example project', product }
    assert.equal(parseMcpTool('project-create', create, args).ok, true, product)
    assert.partialDeepStrictEqual(parseMcpTool('library', create, args), { ok: false, state: 'not_available' })
    const kind = product === 'world-engine' ? 'world' : product
    assert.equal(parseMcpTool('library', 'storyforge_library_list', { kind }).ok, true, kind)
  }
  assert.equal(parseMcpTool('library', 'storyforge_library_list', { kind: 'ttrpg' }).ok, true)
  const authoring = [
    ['upper.avg', 'storyforge_avg_authoring_save'],
    ['upper.character-interaction', 'storyforge_chat_authoring_save'],
    ['upper.ai-town', 'storyforge_town_authoring_save'],
    ['upper.ttrpg', 'storyforge_ttrpg_production_revision_apply'],
    ['world-engine', 'storyforge_open_world_creator_brief_confirm'],
  ]
  for (const [product, name] of authoring) {
    assert.ok(listMcpTools('workspace-author', product).some(tool => tool.name === name), name)
    assert.partialDeepStrictEqual(parseMcpTool('workspace-read', name, {}, product), { ok: false, state: 'not_available' }, name)
    assert.partialDeepStrictEqual(parseMcpTool('workspace-author', name, {}, 'independent.longform'), { ok: false, state: 'not_available' }, name)
  }
  for (const product of ['world-engine', 'independent.longform']) {
    const tools = new Set(listMcpTools('workspace-author', product).map(tool => tool.name))
    assert.ok(tools.has('storyforge_world_map_generate'))
    assert.ok(tools.has('storyforge_community_work_preview'))
    assert.ok(!tools.has('storyforge_device_model_config_change'))
  }
})

test('modern and legacy stdio clients receive the authorized Workshop tool changes', { timeout: 12_000 }, async t => {
  const broker = createStoryForgeMcpBroker()
  const handle = createStoryForgeMcpHttpHandler({ broker, path: SOURCE_MCP_PATH })
  const server = createServer((req, res) => handle(req, res, () => res.writeHead(404).end()))
  t.after(() => { broker.close(); server.closeAllConnections(); server.close() })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  const endpoint = `http://127.0.0.1:${address.port}${SOURCE_MCP_PATH}`
  const owner = 'authorized-window'
  const grant = broker.open(owner, 'workspace-author', 'independent.longform')
  const other = broker.open('different-window', 'workspace-author', 'independent.longform')
  const clients = await Promise.all([true, false].map(async modern => {
    const client = new Client({ name: 'workshop-live-test', version: '1.0.0' },
      modern ? { versionNegotiation: { mode: { pin: '2026-07-28' } } } : {})
    t.after(() => client.close())
    const events = new EventEmitter()
    client.setNotificationHandler('notifications/tools/list_changed', note => { events.emit('change', note) })
    await client.connect(new StdioClientTransport({ command: process.execPath, args: [fileURLToPath(new URL('./stdio.mjs', import.meta.url))],
      env: { STORYFORGE_MCP_ENDPOINT: endpoint, STORYFORGE_MCP_TOKEN: grant.accessToken }, stderr: 'pipe' }),
    modern ? undefined : { prior: { kind: 'legacy' } })
    assert.equal(client.getServerCapabilities()?.tools?.listChanged, true)
    if (modern) assert.equal((await client.listen({ toolsListChanged: true })).honoredFilter.toolsListChanged, true)
    return { client, events, modern }
  }))
  const workflow = { name: 'storyforge_ext_flow_' + 'a'.repeat(32), pluginId: 'storyforge.plot-flow', flowId: 'conflict-to-plot' }
  const changed = () => Promise.all(clients.map(async ({ events, modern }) => {
    const [notification] = await once(events, 'change', { signal: AbortSignal.timeout(3500) })
    assert.equal(notification.method, 'notifications/tools/list_changed')
    assert.equal(notification.params?._meta?.[SUBSCRIPTION_ID_META_KEY] !== undefined, modern)
  }))
  const added = changed()
  broker.publishWorkshopTools(grant.browserToken, owner, { sequence: 1, offset: 0, done: true, tools: [workflow] })
  await added
  for (const { client } of clients) assert.ok((await client.listTools()).tools.some(tool => tool.name === workflow.name))

  const watcher = new AbortController()
  const unchanged = broker.watchWorkshop(grant.accessToken, 1, watcher.signal)
  broker.publishWorkshopTools(other.browserToken, 'different-window', { sequence: 1, offset: 0, done: true, tools: [workflow] })
  broker.publishWorkshopTools(grant.browserToken, owner, { sequence: 2, offset: 0, done: true, tools: [workflow] })
  watcher.abort()
  assert.deepEqual(await unchanged, { state: 'not_available' })

  const removed = changed()
  broker.publishWorkshopTools(grant.browserToken, owner, { sequence: 3, offset: 0, done: true, tools: [] })
  await removed
  for (const { client } of clients) assert.ok(!(await client.listTools()).tools.some(tool => tool.name === workflow.name))

  const revocation = broker.watchWorkshop(grant.accessToken, 2)
  broker.revoke(grant.browserToken, owner)
  assert.deepEqual(await revocation, { state: 'not_available' })
  assert.throws(() => broker.watchWorkshop(grant.accessToken, 2), { status: 403 })
})

test('the same live window grant carries a map request across one hour and remains revocable', async t => {
  let now = 0
  const broker = createStoryForgeMcpBroker({ now: () => now })
  t.after(() => broker.close())
  const owner = 'author-window'
  const grant = broker.open(owner, 'workspace-author', 'independent.longform')
  assert.equal(grant.expiresAt, null)
  const hour = 60 * 60_000
  // Advance the broker clock while only the window reports its presence.
  function keepWindowAlive(/** @type {number} */ through) {
    while (now < through) {
      now = Math.min(now + 30_000, through)
      broker.assertBrowserScope(grant.browserToken, owner, 'workspace-author')
    }
  }
  keepWindowAlive(hour - 1_000)
  const call = broker.invoke(grant.accessToken, 'storyforge_world_map_get', {})
  const delivery = await broker.receive(grant.browserToken, owner)
  assert.ok(delivery)
  now += 2_000
  const result = { state: 'available', result: { nodes: [] } }
  assert.equal(broker.reply(grant.browserToken, owner, { deliveryId: delivery.deliveryId, result }), true)
  assert.deepEqual(await call, result)
  keepWindowAlive(24 * hour)
  assert.equal(broker.discover(grant.accessToken).scope, 'workspace-author')
  const waiting = broker.watchWorkshop(grant.accessToken, 0)
  broker.revoke(grant.browserToken, owner)
  assert.deepEqual(await waiting, { state: 'not_available' })
  assert.throws(() => broker.getScope(grant.accessToken), { status: 403 })
})

test('client traffic cannot keep a lost window alive or move its operation to another owner', async () => {
  let now = 1234
  const broker = createStoryForgeMcpBroker({ now: () => now })
  const grant = broker.open('author-origin', 'project-import')
  const call = broker.invoke(grant.accessToken, 'storyforge_project_import_backup', { requestKey: 'import-once' })
  assert.throws(() => broker.receive(grant.browserToken, 'another-origin'), { status: 403 })
  const owned = await broker.receive(grant.browserToken, 'author-origin')
  assert.ok(owned)
  assert.equal(owned.name, 'storyforge_project_import_backup')
  now += 30_000
  assert.equal(broker.getScope(grant.accessToken), 'project-import')
  now += 16_000
  assert.throws(() => broker.getScope(grant.accessToken), { status: 403 })
  const revoked = await call
  assert.ok('state' in revoked)
  assert.equal(revoked.state, 'application_unavailable')
})
