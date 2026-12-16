/// <reference lib="es2024.promise" />

import {
  bearerAuthChallengeResponse, classifyInboundRequest, createMcpHandler, getOAuthProtectedResourceMetadataUrl, InMemoryServerEventBus,
  isJsonContentType, OAuthError, OAuthErrorCode, ProtocolErrorCode, readRequestBody, requireBearerAuth,
} from '@modelcontextprotocol/server'
import { createStoryForgeMcpServer, watchStoryForgeToolList, workshopRevisionOfGrant } from './server.mjs'

const REMOTE_SCOPE = 'storyforge:connect'
const MAX_BODY_BYTES = 256 * 1024
const HTTP_OPTIONS = /** @type {const} */ ({ responseMode: 'sse', maxRequestBodySize: MAX_BODY_BYTES, maxSubscriptions: 1 })

/** @param {number} expiresAt */
function tokenDeadline(expiresAt) {
  const remaining = Math.ceil(expiresAt * 1000 - Date.now())
  return remaining > 0 ? AbortSignal.timeout(Math.min(remaining, 2_147_483_647)) : AbortSignal.abort()
}

/** @param {import('./server.mjs').Gateway} gateway @param {AbortSignal} deadline
 * @returns {import('./server.mjs').Gateway} */
function limitGatewayToTokenLifetime(gateway, deadline) {
  // Resolve the client exchange even when the authoring window has not replied yet.
  const expired = { state: 'delivery_unverified',
    message: 'The remote token expired before StoryForge replied. Reauthorize, then query the original operation or use its original request key.' }
  return async (operation, input, signal) => {
    if (deadline.aborted) return expired
    const lifetime = signal ? AbortSignal.any([signal, deadline]) : deadline
    const timeout = Promise.withResolvers()
    const onExpiry = () => timeout.resolve(expired)
    deadline.addEventListener('abort', onExpiry, { once: true })
    try {
      const result = await Promise.race([gateway(operation, input, lifetime), timeout.promise])
      return deadline.aborted ? expired : result
    } finally { deadline.removeEventListener('abort', onExpiry) }
  }
}

/** @param {string} value */
export function requireHttpsUrl(value) {
  const url = new URL(value)
  if (url.protocol !== 'https:' || url.username || url.password || url.hash) throw new Error('Configure an HTTPS URL for remote StoryForge MCP.')
  return url
}

/** @param {{issuer: string, resource: URL, introspectionUrl: URL, introspectionClient: string, introspectionSecret: string,
 * subject: string, clientId: string, fetchImpl?: typeof fetch}} config */
export function createStoryForgeMcpTokenVerifier({ issuer, resource, introspectionUrl, introspectionClient, introspectionSecret,
  subject, clientId, fetchImpl = fetch }) {
  for (const url of [issuer, resource.href, introspectionUrl.href]) requireHttpsUrl(url)
  if (!subject || !clientId || !introspectionClient || !introspectionSecret) throw new Error('Configure the remote StoryForge subject and client.')
  /** @param {string} value */
  const encode = value => new URLSearchParams({ value }).toString().slice('value='.length)
  const basic = Buffer.from(`${encode(introspectionClient)}:${encode(introspectionSecret)}`).toString('base64')
  return {
    /** @param {string} token */
    async verifyAccessToken(token) {
      let value
      try {
        const response = await fetchImpl(introspectionUrl, {
          method: 'POST', redirect: 'error', cache: 'no-store',
          headers: { authorization: `Basic ${basic}`, accept: 'application/json' },
          body: new URLSearchParams({ token, token_type_hint: 'access_token' }),
          signal: AbortSignal.timeout(4_000),
        })
        if (!response.ok) throw new Error('Introspection failed.')
        value = await response.json()
      } catch {
        throw new OAuthError(OAuthErrorCode.ServerError, 'StoryForge could not verify the remote authorization.')
      }
      const audience = Array.isArray(value?.aud) ? value.aud : [value?.aud]
      if (value?.active !== true || value.iss !== issuer || value.sub !== subject || value.client_id !== clientId
        || !audience.includes(resource.href) || !Number.isSafeInteger(value.exp)) {
        throw new OAuthError(OAuthErrorCode.InvalidToken, 'This token cannot access the selected StoryForge connection.')
      }
      const scopes = typeof value.scope === 'string' ? value.scope.trim().split(/\s+/).filter(Boolean) : []
      return { token, clientId, scopes, expiresAt: value.exp, resource }
    },
  }
}

/** Inspect a potential subscription before choosing its dedicated, authenticated event bus.
 * The SDK still validates the complete request and writes the SSE protocol.
 * @param {Request} request */
async function readListenMessage(request) {
  const mcpMethodHeader = request.headers.get('mcp-method') ?? undefined
  if ((mcpMethodHeader && mcpMethodHeader !== 'subscriptions/listen') || !isJsonContentType(request.headers.get('content-type'))) return
  try {
    const input = await readRequestBody(request.clone(), MAX_BODY_BYTES)
    if (input.tooLarge) return
    const body = JSON.parse(input.text)
    const route = classifyInboundRequest({ httpMethod: request.method, mcpMethodHeader, body,
      protocolVersionHeader: request.headers.get('mcp-protocol-version') ?? undefined,
      mcpNameHeader: request.headers.get('mcp-name') ?? undefined })
    if (route.kind === 'modern' && route.messageKind === 'request' && route.message.method === 'subscriptions/listen') return route.message
  } catch { /* The SDK returns its normal parsing and validation errors. */ }
}

/** @param {{resource: URL, issuer: string, verifier: import('@modelcontextprotocol/server').OAuthTokenVerifier,
 * gateway: import('./server.mjs').Gateway }} options */
export function createStoryForgeRemoteMcp({ resource, issuer, verifier, gateway }) {
  requireHttpsUrl(resource.href)
  if (resource.search || requireHttpsUrl(issuer).search) throw new Error('The StoryForge MCP resource and issuer must be canonical URLs.')
  const metadata = getOAuthProtectedResourceMetadataUrl(resource)
  const challenge = { resourceMetadataUrl: metadata, requiredScopes: [REMOTE_SCOPE] }
  const authorize = requireBearerAuth({ verifier, expectedResource: resource, ...challenge })
  const expiredGrant = () => bearerAuthChallengeResponse(new OAuthError(OAuthErrorCode.InvalidToken, 'Token has expired'), challenge)
  const handler = createMcpHandler(async ({ era, requestInfo, authInfo }) => {
    const authorizedGateway = limitGatewayToTokenLifetime(gateway, tokenDeadline(Number(authInfo?.expiresAt)))
    const discovery = era === 'modern' && requestInfo?.headers.get('mcp-method') === 'server/discover'
    const toolListChanged = discovery ? workshopRevisionOfGrant(await authorizedGateway('scope', {}, requestInfo.signal)) !== null : era === 'modern'
    return createStoryForgeMcpServer(authorizedGateway, { toolListChanged })
  }, HTTP_OPTIONS)
  /** @type {{close: () => Promise<void>} | undefined} */
  let subscription
  let closed = false

  /** @param {Request} request @param {import('@modelcontextprotocol/server').AuthInfo} auth @param {AbortSignal} deadline
   * @param {NonNullable<Awaited<ReturnType<typeof readListenMessage>>>} message */
  async function listen(request, auth, deadline, message) {
    if (closed) return new Response(null, { status: 503 })
    if (subscription) return Response.json({ jsonrpc: '2.0', id: message.id,
      error: { code: ProtocolErrorCode.InternalError, message: 'Subscription limit reached' } })
    const controller = new AbortController()
    const signal = AbortSignal.any([request.signal, deadline, controller.signal])
    /** @type {ReturnType<typeof createMcpHandler> | undefined} */
    let bound
    let subscribed = false
    const release = () => {
      controller.abort()
      if (subscription === active) subscription = undefined
    }
    const active = { async close() { release(); await bound?.close() } }
    subscription = active
    try {
      const revision = workshopRevisionOfGrant(await gateway('scope', {}, signal))
      if (signal.aborted) return new Response(null, { status: 408 })
      const bus = new InMemoryServerEventBus()
      bound = createMcpHandler(() => createStoryForgeMcpServer(gateway, { toolListChanged: revision !== null }), {
        ...HTTP_OPTIONS, legacy: 'reject',
        bus: {
          publish: bus.publish.bind(bus),
          subscribe(listener) {
            subscribed = true
            const unsubscribe = bus.subscribe(listener)
            if (revision !== null) void watchStoryForgeToolList(gateway, revision, signal, async changed => {
              if (signal.aborted || await authorize(request) instanceof Response || signal.aborted) return false
              if (changed) {
                const current = await gateway('scope', {}, signal)
                if (signal.aborted || workshopRevisionOfGrant(current) === null) return false
                bound?.notify.toolsChanged()
              }
              return true
            }).then(active.close, active.close).catch(() => {})
            return () => { unsubscribe(); release() }
          },
        },
      })
      return await bound.fetch(request, { authInfo: auth, parsedBody: message })
    } finally {
      if (!subscribed) await active.close()
    }
  }

  return {
    async close() {
      closed = true
      await Promise.all([handler.close(), subscription?.close()])
    },
    /** @param {Request} request */
    async fetch(request) {
      const url = new URL(request.url)
      if (url.origin !== resource.origin) return new Response(null, { status: 403 })
      const origin = request.headers.get('origin')
      if (origin !== null && origin !== resource.origin) return new Response(null, { status: 403 })
      if (url.href === metadata && request.method === 'GET') {
        return Response.json({ resource: resource.href, authorization_servers: [issuer],
          scopes_supported: [REMOTE_SCOPE], bearer_methods_supported: ['header'], resource_name: 'StoryForge' },
        { headers: { 'cache-control': 'no-store' } })
      }
      if (url.href !== resource.href) return new Response(null, { status: 404 })
      if (request.method !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } })
      const auth = await authorize(request)
      if (auth instanceof Response) return auth
      if (request.signal.aborted) return new Response(null, { status: 408 })
      const deadline = tokenDeadline(Number(auth.expiresAt))
      if (deadline.aborted) return expiredGrant()
      const message = await readListenMessage(request)
      if (request.signal.aborted) return new Response(null, { status: 408 })
      if (deadline.aborted) return expiredGrant()
      if (message) return listen(request, auth, deadline, message)
      return handler.fetch(request, { authInfo: auth })
    },
  }
}
