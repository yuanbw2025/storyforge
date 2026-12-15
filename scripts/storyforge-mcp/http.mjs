import { McpHostError } from './broker.mjs'
import { parsePublishedMcpTool } from './workshop-tools.mjs'
import { readCommunityGallery } from './community-gallery.mjs'

export const SOURCE_MCP_PATH = '/storyforge/__storyforge_mcp/v1'
export const DESKTOP_MCP_PATH = '/storyforge-mcp/v1'
const LOOPBACK_ADDRESSES = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1'])
export const MCP_HOST_MESSAGE_LIMIT_BYTES = 256 * 1024
const BROWSER_OPERATIONS = new Set(['open', 'receive', 'reply', 'workshop-catalog', 'public-community-read', 'revoke'])
const CLIENT_OPERATIONS = new Set(['scope', 'invoke', 'workshop-revision'])

/** @typedef {{ command: string, args: string[], env: Record<string, string> }} BrowserLaunch */
/** @typedef {ReturnType<import('./broker.mjs').createStoryForgeMcpBroker>} Broker */
/** @typedef {import('node:http').IncomingMessage} IncomingMessage */
/** @typedef {import('node:http').ServerResponse} ServerResponse */
/** @typedef {(request: IncomingMessage, response: ServerResponse, next: () => void) => void} HttpHandler */

/** @param {IncomingMessage} request */
function requestOrigin(request) {
  if (!LOOPBACK_ADDRESSES.has(request.socket.remoteAddress ?? '')) return null
  const host = request.headers.host
  if (typeof host !== 'string') return null
  try {
    const url = new URL('http://' + host)
    if (url.host !== host || url.pathname !== '/' || url.search || url.hash || url.username || url.password) return null
    if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) return null
    if (Number(url.port || '80') !== request.socket.localPort) return null
    return url.origin
  } catch {
    return null
  }
}

/** @param {IncomingMessage} request */
function token(request) {
  const match = /^Bearer ([A-Za-z0-9_-]{43})$/.exec(request.headers.authorization ?? '')
  if (!match) throw new McpHostError(403, 'StoryForge authorization is unavailable.')
  return match[1]
}

/** @param {IncomingMessage} request @returns {Promise<Record<string, unknown>>} */
async function readObject(request) {
  const declaredLength = Number(request.headers['content-length'])
  if (declaredLength > MCP_HOST_MESSAGE_LIMIT_BYTES) throw new McpHostError(413, 'StoryForge message exceeds the transport limit.')
  if (request.headers['content-type'] !== 'application/json') throw new McpHostError(415, 'StoryForge expects application/json.')
  const chunks = []
  let size = 0
  for await (const chunk of request.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    if (size > MCP_HOST_MESSAGE_LIMIT_BYTES) throw new McpHostError(413, 'StoryForge message exceeds the transport limit.')
    chunks.push(chunk)
  }
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)))
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error()
    return value
  } catch {
    throw new McpHostError(400, 'Invalid StoryForge message.')
  }
}

/** @param {ServerResponse} response @param {number} status @param {unknown} value */
function send(response, status, value) {
  if (response.destroyed || response.writableEnded) return
  response.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  })
  response.end(JSON.stringify(value))
}

/** Electron uses the same browser-side protocol through verified IPC.
 * @param {{ broker: Broker, owner: string | object, operation: string, browserToken?: string,
 * input: Record<string, unknown>, endpoint?: string, launch?: BrowserLaunch, signal?: AbortSignal, galleryOrigin?: string | null }} request
 */
export function browserOperation({ broker, owner, operation, browserToken, input, endpoint, launch, signal, galleryOrigin }) {
  switch (operation) {
    case 'open': {
      if (input.scope === 'community-works-discovery' && !galleryOrigin) {
        throw new McpHostError(503, 'The community works collection is disabled in StoryForge.')
      }
      return { ...broker.open(owner, input.scope, input.product, input.narrativePreview), endpoint, launch }
    }
    case 'receive': return broker.receive(browserToken, owner, signal)
    case 'public-community-read': {
      broker.assertBrowserScope(browserToken, owner, 'community-works-discovery')
      return readCommunityGallery(galleryOrigin, input, signal).then(value => {
        broker.assertBrowserScope(browserToken, owner, 'community-works-discovery')
        return value
      })
    }
    case 'workshop-catalog': {
      if (!browserToken) throw new McpHostError(403, 'StoryForge window authorization is unavailable.')
      return broker.publishWorkshopTools(browserToken, owner, input)
    }
    case 'reply': {
      const { deliveryId, result } = input
      if (typeof deliveryId !== 'string' || !result || typeof result !== 'object' || Array.isArray(result)) {
        throw new McpHostError(400, 'Invalid StoryForge delivery result.')
      }
      return broker.reply(browserToken, owner, { deliveryId, result })
    }
    case 'revoke': return broker.revoke(browserToken, owner) ?? true
    default: throw new McpHostError(404, 'StoryForge operation is unavailable.')
  }
}

/** @param {{broker: Broker, clientToken: string, operation: string, input: Record<string, unknown>, signal?: AbortSignal}} request */
export function clientOperation({ broker, clientToken, operation, input, signal }) {
  if (!CLIENT_OPERATIONS.has(operation)) throw new McpHostError(404, 'StoryForge operation is unavailable.')
  if (operation === 'workshop-revision') return broker.watchWorkshop(clientToken, input.afterRevision, signal)
  const grant = broker.discover(clientToken)
  if (operation === 'scope') return grant
  if (typeof input.name !== 'string' || !input.args || typeof input.args !== 'object' || Array.isArray(input.args)) {
    throw new McpHostError(400, 'Invalid StoryForge tool call.')
  }
  const tool = parsePublishedMcpTool(grant, input.name, input.args)
  if (!tool.ok) return { state: tool.state, message: tool.message }
  return broker.invoke(clientToken, tool.name, tool.args, signal)
}

/** @param {{broker: Broker, path: string, browserLaunch?: BrowserLaunch, galleryOrigin?: string | null}} config @returns {HttpHandler} */
export function createStoryForgeMcpHttpHandler({ broker, path, browserLaunch, galleryOrigin }) {
  return function handle(request, response, next) {
    if (!request.url?.startsWith(path + '/')) return next()
    const [, peer, operation, extra] = request.url.slice(path.length).split('/')
    const origin = requestOrigin(request)
    if (!origin || request.method !== 'POST' || extra !== undefined) {
      return send(response, 403, { message: 'StoryForge MCP is available only on its local endpoint.' })
    }
    const signal = new AbortController()
    response.once('close', () => signal.abort())
    // Limit slow/partial inputs without imposing any cap on project files.
    request.setTimeout(30_000, () => request.destroy())
    void (async () => {
      try {
        if (peer === 'browser' && browserLaunch && BROWSER_OPERATIONS.has(operation)) {
          if (request.headers.origin !== origin || request.headers['sec-fetch-site'] !== 'same-origin') {
            throw new McpHostError(403, 'StoryForge requires its own application origin.')
          }
          const browserToken = operation === 'open' ? undefined : token(request)
          const input = await readObject(request)
          const value = await browserOperation({
            broker, owner: origin, operation, browserToken, input,
            endpoint: origin + path, launch: browserLaunch, signal: signal.signal, galleryOrigin,
          })
          send(response, 200, value)
          return
        }
        if (peer !== 'client' || !CLIENT_OPERATIONS.has(operation) || request.headers.origin !== undefined) {
          throw new McpHostError(403, 'StoryForge client authorization is unavailable.')
        }
        const clientToken = token(request)
        broker.getScope(clientToken)
        const input = await readObject(request)
        const value = await clientOperation({ broker, clientToken, operation, input, signal: signal.signal })
        send(response, 200, value)
      } catch (error) {
        const status = error instanceof McpHostError ? error.status : 500
        if (status === 413 || status === 415) request.resume()
        send(response, status, { message: error instanceof McpHostError ? error.message : 'StoryForge MCP host could not complete the request.' })
      }
    })()
  }
}
