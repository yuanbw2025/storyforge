import { setTimeout as delay } from 'node:timers/promises'
import { McpServer, ProtocolError, ProtocolErrorCode } from '@modelcontextprotocol/server'
import { listMcpTools, MCP_GRANT_SCOPES } from './catalog.mjs'
import { allowsMcpWorkshopTools, listPublishedMcpWorkshopTools, parsePublishedMcpTool } from './workshop-tools.mjs'

const PAGE_SIZE = 32
const FAILED_STATES = new Set(['invalid_input', 'not_available', 'application_unavailable', 'failed', 'conflict'])

/** @typedef {Record<string, unknown> & {state?: string, message?: string}} GatewayResult */
/** @typedef {(operation: 'scope' | 'invoke' | 'workshop-revision', args: object, signal?: AbortSignal) => Promise<GatewayResult>} Gateway */

/** @param {GatewayResult} result */
function publishResult(result) {
  return {
    content: [{ type: /** @type {const} */ ('text'), text: JSON.stringify(result) }],
    structuredContent: result,
    ...(typeof result.state === 'string' && FAILED_STATES.has(result.state) ? { isError: true } : {}),
  }
}

/** @param {GatewayResult} grant */
export function workshopRevisionOfGrant(grant) {
  if (!allowsMcpWorkshopTools(grant.scope, grant.product)) return null
  return typeof grant.workshopRevision === 'number' ? grant.workshopRevision : 0
}

/** Watch the grant's catalogue without keeping the author's window alive.
 * @param {Gateway} request @param {number} revision @param {AbortSignal} signal
 * @param {(changed: boolean) => boolean | void | Promise<boolean | void>} update */
export async function watchStoryForgeToolList(request, revision, signal, update) {
  let failures = 0
  while (!signal.aborted) {
    const reply = await request('workshop-revision', { afterRevision: revision }, signal)
    if (signal.aborted || reply.state === 'not_available') return
    const latest = reply.workshopRevision
    if (typeof latest !== 'number' || !Number.isSafeInteger(latest) || latest < 0) {
      if (++failures === 3) return
      await delay(1000, undefined, { signal }).catch(() => {})
      continue
    }
    failures = 0
    const changed = latest !== revision
    revision = latest
    if (await update(changed) === false) return
  }
}

/** @param {Gateway} request @param {{ toolListChanged?: boolean }} [options] */
export function createStoryForgeMcpServer(request, { toolListChanged = false } = {}) {
  const mcp = new McpServer({ name: 'storyforge', version: '1.0.0' }, {
    capabilities: { tools: toolListChanged ? { listChanged: true } : {} },
    cacheHints: { 'tools/list': { ttlMs: 0, cacheScope: 'private' } },
  })
  mcp.server.setRequestHandler('tools/list', async ({ params }, { mcpReq }) => {
    const grant = await request('scope', {}, mcpReq.signal)
    const scope = MCP_GRANT_SCOPES.find(candidate => candidate === grant.scope)
    if (!scope) throw new ProtocolError(ProtocolErrorCode.InternalError, grant.message ?? 'StoryForge authorization is unavailable.')
    const tools = [...listPublishedMcpWorkshopTools({ scope, product: grant.product, workshopTools: grant.workshopTools }),
      ...listMcpTools(scope, typeof grant.product === 'string' ? grant.product : undefined, grant.narrativePreview === true)]
    const revision = typeof grant.workshopRevision === 'number' ? String(grant.workshopRevision) + ':' : ''
    const cursor = params?.cursor
    const offset = cursor?.startsWith(revision) ? cursor.slice(revision.length) : undefined
    const start = cursor == null ? 0 : Number(offset)
    if (cursor != null && (offset === undefined || !/^[1-9][0-9]*$/.test(offset) || !Number.isSafeInteger(start)
      || start % PAGE_SIZE !== 0 || start >= tools.length)) {
      throw new ProtocolError(ProtocolErrorCode.InvalidParams, 'Invalid StoryForge tool cursor.')
    }
    const next = start + PAGE_SIZE
    return { tools: tools.slice(start, next), ...(next < tools.length ? { nextCursor: revision + next } : {}) }
  })
  mcp.server.setRequestHandler('tools/call', async ({ params }, { mcpReq }) => {
    const grant = await request('scope', {}, mcpReq.signal)
    const scope = MCP_GRANT_SCOPES.find(candidate => candidate === grant.scope)
    if (!scope) return publishResult(grant)
    const parsed = parsePublishedMcpTool({ scope, product: grant.product, narrativePreview: grant.narrativePreview,
      workshopTools: grant.workshopTools }, params.name, params.arguments ?? {})
    if (!parsed.ok) return publishResult({ state: parsed.state, message: parsed.message })
    const result = await request('invoke', { name: parsed.name, args: parsed.args }, mcpReq.signal)
    return publishResult(result)
  })
  return mcp
}
