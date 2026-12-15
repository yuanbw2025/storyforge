import { createHash, randomBytes } from 'node:crypto'
import { Client, StreamableHTTPClientTransport, UnauthorizedError, type OAuthClientProvider, type OAuthDiscoveryState } from '@modelcontextprotocol/client'
import { expect } from '@playwright/test'

interface Grant {
  resource: string
  expiresAt: number
}

export function createStoryForgeOAuthFixture(issuer: string, clientId: string, subject: string) {
  const scope = 'storyforge:connect'
  const redirectUri = 'http://127.0.0.1:4183/oauth/callback'
  const authorizationEndpoint = new URL('/authorize', issuer)
  const tokenEndpoint = new URL('/token', issuer)
  const tokens = new Map<string, Grant>()
  const metadataRequests = new Set<string>()

  const introspect = async (_: URL, request: { body: URLSearchParams }) => {
    const grant = tokens.get(request.body.get('token') ?? '')
    if (!grant) return Response.json({ active: false })
    return Response.json({ active: true, iss: issuer, sub: subject, client_id: clientId,
      aud: grant.resource, scope, exp: grant.expiresAt })
  }

  function expireSoon(token: string) {
    const grant = tokens.get(token)
    expect(grant).toBeDefined()
    grant!.expiresAt = Math.floor(Date.now() / 1000) + 3
  }

  async function connect(resource: URL, forward: (request: Request) => Promise<Response>) {
    let authorizationUrl: URL | undefined
    let codeVerifier = ''
    let savedTokens: Awaited<ReturnType<OAuthClientProvider['tokens']>>
    let savedDiscovery: OAuthDiscoveryState | undefined
    let pendingCode: { code: string; challenge: string } | undefined
    const state = randomBytes(32).toString('base64url')
    const provider: OAuthClientProvider = {
      redirectUrl: redirectUri,
      clientMetadata: { client_name: 'StoryForge isolated test client', redirect_uris: [redirectUri], token_endpoint_auth_method: 'none' },
      clientInformation: () => ({ client_id: clientId }),
      state: () => state,
      tokens: () => savedTokens,
      saveTokens: value => { savedTokens = value },
      redirectToAuthorization: url => { authorizationUrl = url },
      saveCodeVerifier: value => { codeVerifier = value },
      codeVerifier: () => codeVerifier,
      saveDiscoveryState: value => { savedDiscovery = value },
      discoveryState: () => savedDiscovery,
    }
    const exchange = async (input: RequestInfo | URL, init?: RequestInit) => {
      const request = new Request(input, init)
      const url = new URL(request.url)
      if (url.origin === resource.origin) {
        if (url.pathname.startsWith('/.well-known/oauth-protected-resource') && request.method === 'GET') {
          metadataRequests.add(resource.href)
        }
        return forward(request)
      }
      if (url.origin !== issuer) throw Error('The MCP client contacted an unexpected OAuth issuer.')
      if (url.pathname === '/.well-known/oauth-authorization-server' && request.method === 'GET') {
        return Response.json({ issuer, authorization_endpoint: authorizationEndpoint.href, token_endpoint: tokenEndpoint.href,
          response_types_supported: ['code'], grant_types_supported: ['authorization_code'],
          token_endpoint_auth_methods_supported: ['none'], code_challenge_methods_supported: ['S256'],
          authorization_response_iss_parameter_supported: true, scopes_supported: [scope] })
      }
      if (url.pathname === authorizationEndpoint.pathname && request.method === 'GET') {
        expect(url.searchParams.get('client_id')).toBe(clientId)
        expect(url.searchParams.get('redirect_uri')).toBe(redirectUri)
        expect(url.searchParams.get('resource')).toBe(resource.href)
        expect(url.searchParams.get('response_type')).toBe('code')
        expect(url.searchParams.get('scope')).toBe(scope)
        expect(url.searchParams.get('state')).toBe(state)
        expect(url.searchParams.get('code_challenge_method')).toBe('S256')
        const challenge = url.searchParams.get('code_challenge')
        expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/)
        pendingCode = { code: randomBytes(24).toString('base64url'), challenge: challenge! }
        const redirect = new URL(redirectUri)
        redirect.search = new URLSearchParams({ code: pendingCode.code, state, iss: issuer }).toString()
        return new Response(null, { status: 302, headers: { location: redirect.href } })
      }
      if (url.pathname === tokenEndpoint.pathname && request.method === 'POST') {
        const form = new URLSearchParams(await request.text())
        const prepared = pendingCode
        pendingCode = undefined
        expect(prepared).toBeDefined()
        expect(form.get('code')).toBe(prepared?.code)
        expect(form.get('grant_type')).toBe('authorization_code')
        expect(form.get('resource')).toBe(resource.href)
        expect(form.get('redirect_uri')).toBe(redirectUri)
        const acceptedVerifier = form.get('code_verifier') ?? ''
        expect(acceptedVerifier).toMatch(/^[A-Za-z0-9._~-]{43,128}$/)
        expect(createHash('sha256').update(acceptedVerifier).digest('base64url')).toBe(prepared?.challenge)
        const accessToken = randomBytes(32).toString('base64url')
        tokens.set(accessToken, { resource: resource.href, expiresAt: Math.floor(Date.now() / 1000) + 180 })
        return Response.json({ token_type: 'Bearer', access_token: accessToken, expires_in: 180, scope })
      }
      return new Response(null, { status: 404 })
    }
    const transport = () => new StreamableHTTPClientTransport(resource, { authProvider: provider, fetch: exchange })
    const identify = { name: 'storyforge-remote-oauth-e2e', version: '1.0.0' }
    const discoveryClient = new Client(identify)
    const discoveryTransport = transport()
    try {
      await expect(discoveryClient.connect(discoveryTransport)).rejects.toBeInstanceOf(UnauthorizedError)
      expect(metadataRequests.has(resource.href)).toBe(true)
      expect(authorizationUrl).toBeDefined()
      const consent = await exchange(authorizationUrl!)
      expect(consent.status).toBe(302)
      const callback = new URL(consent.headers.get('location')!)
      expect(callback.searchParams.get('state')).toBe(state)
      await discoveryTransport.finishAuth(callback.searchParams)
    } finally { await discoveryClient.close() }
    const client = new Client(identify)
    try {
      await client.connect(transport())
      return { client, token: savedTokens!.access_token }
    } catch (error) {
      await client.close()
      throw error
    }
  }
  return { introspect, connect, expireSoon }
}
