import { createMcpHandler, getOAuthProtectedResourceMetadataUrl, OAuthError, OAuthErrorCode, requireBearerAuth } from '@modelcontextprotocol/server'
import { createStoryForgeMcpServer } from './server.mjs'

const REMOTE_SCOPE = 'storyforge:connect'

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

/** @param {{resource: URL, issuer: string, verifier: import('@modelcontextprotocol/server').OAuthTokenVerifier,
 * gateway: import('./server.mjs').Gateway }} options */
export function createStoryForgeRemoteMcp({ resource, issuer, verifier, gateway }) {
  requireHttpsUrl(resource.href)
  if (resource.search || requireHttpsUrl(issuer).search) throw new Error('The StoryForge MCP resource and issuer must be canonical URLs.')
  const metadata = getOAuthProtectedResourceMetadataUrl(resource)
  const authorize = requireBearerAuth({ verifier, resourceMetadataUrl: metadata, expectedResource: resource,
    requiredScopes: [REMOTE_SCOPE] })
  const handler = createMcpHandler(() => createStoryForgeMcpServer(gateway), {
    responseMode: 'sse', maxRequestBodySize: 256 * 1024, maxSubscriptions: 1,
  })

  return {
    close: handler.close.bind(handler),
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
      return handler.fetch(request, { authInfo: auth })
    },
  }
}
