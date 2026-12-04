import { createServer } from 'node:https'
import { readFile } from 'node:fs/promises'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { createStoryForgeLocalClient } from './local-client.mjs'
import { createStoryForgeMcpTokenVerifier, createStoryForgeRemoteMcp, requireHttpsUrl } from './remote-http.mjs'

/** @param {string} name */
function setting(name) {
  const value = process.env[`STORYFORGE_MCP_REMOTE_${name}`]
  if (!value) throw new Error('A remote StoryForge setting is missing.')
  return value
}

async function main() {
  const resource = requireHttpsUrl(setting('URL'))
  const issuer = setting('ISSUER')
  const verifier = createStoryForgeMcpTokenVerifier({ resource, issuer,
    introspectionUrl: requireHttpsUrl(setting('INTROSPECTION_URL')), introspectionClient: setting('INTROSPECTION_CLIENT'),
    introspectionSecret: setting('INTROSPECTION_SECRET'), subject: setting('SUBJECT'), clientId: setting('CLIENT_ID') })
  const gateway = createStoryForgeLocalClient(process.env.STORYFORGE_MCP_ENDPOINT ?? '', process.env.STORYFORGE_MCP_TOKEN)
  const remote = createStoryForgeRemoteMcp({ resource, issuer, verifier, gateway })
  const [key, cert] = await Promise.all([readFile(setting('TLS_KEY')), readFile(setting('TLS_CERT'))])
  const port = Number(process.env.STORYFORGE_MCP_REMOTE_PORT ?? (resource.port || 443))
  if (!Number.isSafeInteger(port) || port < 1 || port > 65_535) throw new Error('The remote StoryForge port is invalid.')
  const server = createServer({ key, cert, minVersion: 'TLSv1.2', requestTimeout: 30_000, headersTimeout: 10_000 }, (incoming, outgoing) => {
    const method = incoming.method ?? 'GET'
    const path = incoming.url ?? ''
    if (incoming.headers.host?.toLowerCase() !== resource.host || !path.startsWith('/') || path.startsWith('//')) {
      outgoing.writeHead(403).end()
      incoming.resume()
      return
    }
    const abort = new AbortController()
    outgoing.once('close', () => abort.abort())
    void (async () => {
      const headers = new Headers()
      for (const [name, value] of Object.entries(incoming.headers)) {
        if (Array.isArray(value)) for (const item of value) headers.append(name, item)
        else if (value !== undefined) headers.set(name, value)
      }
      const init = { method, headers, signal: abort.signal,
        ...(method === 'POST' && { body: Readable.toWeb(incoming), duplex: /** @type {const} */ ('half') }) }
      const result = await remote.fetch(new Request(new URL(path, resource.origin), init))
      if (abort.signal.aborted) return
      outgoing.writeHead(result.status, { ...Object.fromEntries(result.headers), 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' })
      if (!result.body) outgoing.end()
      else await pipeline(Readable.fromWeb(result.body), outgoing, { signal: abort.signal })
    })().catch(() => {
      if (outgoing.destroyed) return
      if (outgoing.headersSent) outgoing.destroy()
      else outgoing.writeHead(500).end()
    }).finally(() => { if (!incoming.complete) incoming.resume() })
  })
  server.on('error', () => {
    process.stderr.write('The StoryForge remote MCP HTTPS listener could not start.\n')
    process.exitCode = 1
  })
  server.once('close', () => { void remote.close() })
  server.listen(port, process.env.STORYFORGE_MCP_REMOTE_BIND ?? '127.0.0.1', () => {
    process.stderr.write('StoryForge remote MCP is accepting authenticated HTTPS requests.\n')
  })
}

main().catch(() => {
  process.stderr.write('StoryForge remote MCP requires explicit HTTPS, OAuth and local StoryForge connection settings.\n')
  process.exitCode = 1
})
