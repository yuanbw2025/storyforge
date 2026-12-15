import { createHash, timingSafeEqual } from 'node:crypto'
import { isJsonContentType, readRequestBody } from '@modelcontextprotocol/server'
import { createStoryForgeMcpBroker, McpHostError } from './broker.mjs'
import { browserOperation, clientOperation, MCP_HOST_MESSAGE_LIMIT_BYTES } from './http.mjs'
import { requireHttpsUrl } from './remote-http.mjs'

const SECRET = /^[A-Za-z0-9_-]{43}$/
const browserOperations = new Set(['open', 'receive', 'reply', 'revoke', 'workshop-catalog', 'public-community-read'])
const unavailable = () => ({ state: 'application_unavailable', message: 'The authorized StoryForge data window is unavailable.' })
const PAIRING_TTL_MS = 15 * 60 * 1000

/** @param {string} code */
export function storyForgeBrowserPairingId(code) {
  if (!SECRET.test(code)) throw new Error('Configure a StoryForge pairing code generated from 32 random bytes.')
  return createHash('sha256').update(code).digest('hex').slice(0, 32)
}

/** @param {Request} request @returns {Promise<Record<string, unknown>>} */
async function readDeviceMessage(request) {
  if (!isJsonContentType(request.headers.get('content-type'))) throw new McpHostError(415, 'StoryForge expects application/json.')
  const body = await readRequestBody(request, MCP_HOST_MESSAGE_LIMIT_BYTES)
  if (body.tooLarge) throw new McpHostError(413, 'StoryForge message exceeds the transport limit.')
  try {
    const message = JSON.parse(body.text)
    if (!message || typeof message !== 'object' || Array.isArray(message)) throw Error()
    return /** @type {Record<string, unknown>} */ (message)
  } catch {
    throw new McpHostError(400, 'Invalid StoryForge message.')
  }
}

/** The relay serves a single author window for the lifetime of this exact MCP audience.
 * @param {{resource: URL, browserOrigin: string, pairingCode: string,
 * consumePairing: (id: string) => Promise<boolean>, galleryOrigin?: string | null, now?: () => number}} options */
export function createStoryForgeRemoteBrowserRelay({ resource, browserOrigin, pairingCode, consumePairing, galleryOrigin, now = Date.now }) {
  const origin = requireHttpsUrl(browserOrigin).origin
  const pairingId = storyForgeBrowserPairingId(pairingCode)
  if (origin !== browserOrigin || !resource.pathname.endsWith('/' + pairingId) || resource.search || resource.hash) {
    throw new Error('Use the exact HTTPS app origin and a distinct MCP URL ending with this pairing ID.')
  }
  const ownResource = requireHttpsUrl(resource.href)
  const prefix = ownResource.pathname + '/device/'
  const broker = createStoryForgeMcpBroker({ now })
  const owner = { origin }
  const secret = Buffer.from(pairingCode)
  const pairingExpiresAt = now() + PAIRING_TTL_MS
  let usable = true
  let closed = false
  /** @type {string | undefined} */
  let accessToken
  const sharedHeaders = { 'access-control-allow-origin': origin, vary: 'Origin', 'cache-control': 'no-store',
    'x-content-type-options': 'nosniff' }
  /** @type {import('./server.mjs').Gateway} */
  async function gateway(operation, input, signal) {
    if (!accessToken) return unavailable()
    try {
      return await clientOperation({ broker, clientToken: accessToken, operation, input: /** @type {Record<string, unknown>} */ (input), signal })
    } catch (error) {
      if (operation === 'workshop-revision' && error instanceof McpHostError && error.status === 403) return { state: 'not_available' }
      return unavailable()
    }
  }
  return {
    gateway,
    close() { closed = true; usable = false; accessToken = undefined; broker.close() },
    /** Return undefined for the ordinary OAuth MCP resource or discovery routes. @param {Request} request */
    async fetch(request) {
      const url = new URL(request.url)
      if (url.origin !== ownResource.origin || !url.pathname.startsWith(prefix)) return undefined
      if (url.search || url.hash || request.headers.get('origin') !== origin) return new Response(null, { status: 403 })
      const operation = url.pathname.slice(prefix.length)
      if (!browserOperations.has(operation)) return new Response(null, { status: 404, headers: sharedHeaders })
      if (request.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: { ...sharedHeaders,
          'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'authorization, content-type',
          'access-control-max-age': '300' } })
      }
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...sharedHeaders, allow: 'OPTIONS, POST' } })
      try {
        const input = await readDeviceMessage(request)
        if (operation === 'open') {
          const supplied = input.pairingCode
          if (typeof supplied !== 'string' || !SECRET.test(supplied) || !timingSafeEqual(secret, Buffer.from(supplied))
            || !usable || now() >= pairingExpiresAt) {
            throw new McpHostError(403, 'StoryForge pairing is unavailable.')
          }
          if (input.scope === 'community-works-discovery' && !galleryOrigin) throw new McpHostError(503, 'The community works collection is disabled.')
          const session = broker.open(owner, input.scope, input.product, input.narrativePreview)
          usable = false
          try {
            if (!await consumePairing(pairingId) || request.signal.aborted || closed) throw new McpHostError(403, 'StoryForge pairing is unavailable.')
          } catch (error) {
            broker.revokeOwner(owner)
            throw error
          }
          accessToken = session.accessToken
          return Response.json({ browserToken: session.browserToken, expiresAt: session.expiresAt, remoteUrl: ownResource.href }, { headers: sharedHeaders })
        }
        const browserToken = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.get('authorization') ?? '')?.[1]
        if (!browserToken) throw new McpHostError(403, 'StoryForge window authorization is unavailable.')
        const value = await browserOperation({ broker, owner, operation, browserToken, input, signal: request.signal, galleryOrigin })
        if (operation === 'revoke') accessToken = undefined
        return Response.json(value, { headers: sharedHeaders })
      } catch (error) {
        const status = error instanceof McpHostError ? error.status : 500
        return Response.json({ message: error instanceof McpHostError ? error.message : 'StoryForge could not complete the data window request.' },
          { status, headers: sharedHeaders })
      }
    },
  }
}
