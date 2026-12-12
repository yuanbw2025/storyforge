import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { test } from 'node:test'
import { createStoryForgeRemoteBrowserRelay, storyForgeBrowserPairingId } from './remote-browser-relay.mjs'

test('one HTTPS audience serves only its explicit StoryForge browser window', { timeout: 5_000 }, async t => {
  const pairingCode = randomBytes(32).toString('base64url')
  const id = storyForgeBrowserPairingId(pairingCode)
  const resource = new URL('https://relay.example.test/mcp/' + id)
  const browserOrigin = 'https://storyforge.example.test'
  const used = new Set()
  let now = 1_000_000
  const create = () => createStoryForgeRemoteBrowserRelay({
    resource, browserOrigin, pairingCode, now: () => now,
    async consumePairing(key) {
      if (used.has(key)) return false
      used.add(key)
      return true
    },
  })
  const relay = create()
  t.after(relay.close)
  /** @param {string} operation @param {object} body
   * @param {{token?: string, method?: string, origin?: string, transport?: ReturnType<typeof create>}} [options] */
  const route = async (operation, body, options = {}) => {
    const { token, method = 'POST', origin = browserOrigin, transport = relay } = options
    const response = await transport.fetch(new Request(`${resource.href}/device/${operation}`, {
      method, headers: { origin, 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) },
      ...(method === 'POST' && { body: JSON.stringify(body) }),
    }))
    assert.ok(response)
    return response
  }
  const open = { pairingCode, scope: 'workspace-author', product: 'independent.longform' }
  assert.equal(await relay.fetch(new Request(resource)), undefined)
  assert.equal((await relay.gateway('scope', {})).state, 'application_unavailable')
  const preflight = await route('open', {}, { method: 'OPTIONS' })
  assert.equal(preflight.status, 204)
  assert.equal(preflight.headers.get('access-control-allow-origin'), browserOrigin)
  const denied = await route('open', open, { origin: 'https://unbound.example.test' })
  assert.equal(denied.status, 403)
  assert.equal(denied.headers.get('access-control-allow-origin'), null)
  assert.equal((await route('open', { ...open, pairingCode: randomBytes(32).toString('base64url') })).status, 403)
  assert.equal((await route('open', { ...open, scope: 'unknown' })).status, 400)
  assert.equal((await route('open', { pairingCode, scope: 'device-account' })).status, 400)
  const [first, second] = await Promise.all([route('open', open), route('open', open)])
  const paired = [first, second].find(response => response.ok)
  assert.ok(paired)
  assert.deepEqual([first.status, second.status].sort(), [200, 403])
  const connection = await paired.json()
  assert.deepEqual(Object.keys(connection).sort(), ['browserToken', 'expiresAt', 'remoteUrl'])
  assert.equal(connection.remoteUrl, resource.href)
  assert.equal((await route('receive', {}, { token: pairingCode })).status, 403)
  assert.equal((await relay.gateway('scope', {})).product, 'independent.longform')
  const invoke = relay.gateway('invoke', { name: 'storyforge_workspace_get', args: {} })
  const browser = { token: connection.browserToken }
  const delivery = await (await route('receive', {}, browser)).json()
  assert.equal(delivery.name, 'storyforge_workspace_get')
  const result = { state: 'available', result: { projectId: 74 } }
  assert.equal((await route('reply', { deliveryId: delivery.deliveryId, result }, browser)).status, 200)
  assert.deepEqual(await invoke, result)
  assert.equal((await route('revoke', {}, browser)).status, 200)
  assert.equal((await relay.gateway('scope', {})).state, 'application_unavailable')
  assert.equal((await route('open', open)).status, 403)

  const restarted = create()
  t.after(restarted.close)
  assert.equal((await route('open', open, { transport: restarted })).status, 403)
  assert.equal((await restarted.gateway('scope', {})).state, 'application_unavailable')
  used.clear()
  const expired = create()
  t.after(expired.close)
  now += 16 * 60 * 1000
  assert.equal((await route('open', open, { transport: expired })).status, 403)
  assert.equal(used.size, 0)
  assert.throws(() => createStoryForgeRemoteBrowserRelay({
    resource, browserOrigin, pairingCode: randomBytes(32).toString('base64url'), consumePairing: async () => true,
  }), /distinct MCP URL/)
})
