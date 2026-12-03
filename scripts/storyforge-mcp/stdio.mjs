#!/usr/bin/env node
import process from 'node:process'
import { McpServer, ProtocolError, ProtocolErrorCode } from '@modelcontextprotocol/server'
import { StdioServerTransport, serveStdio } from '@modelcontextprotocol/server/stdio'
import { listMcpTools, MCP_GRANT_SCOPES, parseMcpTool } from './catalog.mjs'
import { DESKTOP_MCP_PATH, SOURCE_MCP_PATH } from './http.mjs'

const PAGE_SIZE = 8
const FAILED_STATES = new Set(['invalid_input', 'not_available', 'application_unavailable', 'failed', 'conflict'])

/** @typedef {{endpoint: string, token: string}} ConnectionConfig */
/** @typedef {Record<string, unknown> & {state?: string, message?: string}} GatewayResult */

/** @returns {ConnectionConfig} */
function readConfiguration() {
  const endpoint = new URL(process.env.STORYFORGE_MCP_ENDPOINT ?? '')
  const token = process.env.STORYFORGE_MCP_TOKEN
  if (endpoint.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)
    || ![DESKTOP_MCP_PATH, SOURCE_MCP_PATH].includes(endpoint.pathname)
    || endpoint.search || endpoint.hash || endpoint.username || endpoint.password
    || !token || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw Error()
  return { endpoint: endpoint.href, token }
}

/** @param {ConnectionConfig} config */
function createGateway({ endpoint, token }) {
  /** @param {'scope' | 'invoke'} operation @param {object} args @param {AbortSignal} [signal] @returns {Promise<GatewayResult>} */
  return async function request(operation, args, signal) {
    let response
    try {
      response = await fetch(endpoint + '/client/' + operation, {
        method: 'POST', redirect: 'error',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(args),
        signal: AbortSignal.any([...(signal ? [signal] : []), AbortSignal.timeout(operation === 'scope' ? 4_000 : 28_000)]),
      })
    } catch {
      return { state: 'application_unavailable', message: 'Open the authorized StoryForge application and check the local connection.' }
    }
    const value = await response.json().catch(() => null)
    if (response.ok && value && typeof value === 'object' && !Array.isArray(value)) return value
    return {
      state: 'application_unavailable',
      message: typeof value?.message === 'string' ? value.message : 'StoryForge MCP could not read the application response.',
    }
  }
}

/** @param {GatewayResult} result */
function publishResult(result) {
  return {
    content: [{ type: /** @type {const} */ ('text'), text: JSON.stringify(result) }],
    structuredContent: result,
    ...(typeof result.state === 'string' && FAILED_STATES.has(result.state) ? { isError: true } : {}),
  }
}

/** @param {ConnectionConfig} config */
function serve(config) {
  const request = createGateway(config)
  serveStdio(() => {
    const mcp = new McpServer({ name: 'storyforge', version: '1.0.0' }, { capabilities: { tools: {} } })
    mcp.server.setRequestHandler('tools/list', async ({ params }, { mcpReq }) => {
      const grant = await request('scope', {}, mcpReq.signal)
      const scope = MCP_GRANT_SCOPES.find(candidate => candidate === grant.scope)
      if (!scope) throw new ProtocolError(ProtocolErrorCode.InternalError, grant.message ?? 'StoryForge authorization is unavailable.')
      const tools = listMcpTools(scope, typeof grant.product === 'string' ? grant.product : undefined)
      const cursor = params?.cursor
      const start = cursor == null ? 0 : Number(cursor)
      if (cursor != null && (!/^[1-9][0-9]*$/.test(cursor) || !Number.isSafeInteger(start)
        || start % PAGE_SIZE !== 0 || start >= tools.length)) {
        throw new ProtocolError(ProtocolErrorCode.InvalidParams, 'Invalid StoryForge tool cursor.')
      }
      const next = start + PAGE_SIZE
      return { tools: tools.slice(start, next), ...(next < tools.length ? { nextCursor: String(next) } : {}) }
    })
    mcp.server.setRequestHandler('tools/call', async ({ params }, { mcpReq }) => {
      const grant = await request('scope', {}, mcpReq.signal)
      const scope = MCP_GRANT_SCOPES.find(candidate => candidate === grant.scope)
      if (!scope) return publishResult(grant)
      const parsed = parseMcpTool(scope, params.name, params.arguments ?? {}, typeof grant.product === 'string' ? grant.product : undefined)
      if (!parsed.ok) return publishResult({ state: parsed.state, message: parsed.message })
      const result = await request('invoke', { name: parsed.name, args: parsed.args }, mcpReq.signal)
      return publishResult(result)
    })
    return mcp
  }, {
    transport: new StdioServerTransport(process.stdin, process.stdout, { maxBufferSize: 256 * 1024 }),
    onerror: () => process.stderr.write('StoryForge MCP could not read an MCP message.\n'),
  })
}

try {
  serve(readConfiguration())
} catch {
  process.stderr.write('StoryForge MCP requires a local endpoint and authorization from StoryForge settings.\n')
  process.exitCode = 1
}
