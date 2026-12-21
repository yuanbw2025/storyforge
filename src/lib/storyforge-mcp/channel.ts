import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { WORKSHOP_TOOL_CHUNK_SIZE, type WorkshopTool } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import type { CommunityGalleryRequest } from './community-gallery'

interface StdioLaunch {
  command: string
  args: string[]
  env: Record<string, string>
}

interface LocalMcpWindowConnection {
  browserToken: string
  accessToken: string
  expiresAt: number | null
  endpoint: string
  launch: StdioLaunch
}

interface RemoteMcpWindowConnection {
  browserToken: string
  expiresAt: number | null
  remoteUrl: string
}

export type McpWindowConnection = LocalMcpWindowConnection | RemoteMcpWindowConnection
export interface McpRemotePairing { url: string; code: string }

export interface McpDelivery {
  deliveryId: string
  name: string
  args: unknown
}

export interface McpWindowMessage {
  operation: 'open' | 'receive' | 'reply' | 'workshop-catalog' | 'public-community-read' | 'revoke'
  browserToken?: string
  input: object
}

export function canConnectStoryForgeMcp(): boolean {
  return Boolean(window.storyforgeClient?.mcp || (
    (import.meta.env.DEV || import.meta.env.MODE === 'portable') && location.protocol === 'http:'
    && ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)
  ))
}

export function canPairRemoteStoryForgeMcp(): boolean {
  return typeof window !== 'undefined' && window.isSecureContext && location.protocol === 'https:'
}

async function requestRemoteWindow(url: string, message: McpWindowMessage, signal?: AbortSignal): Promise<unknown> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (message.browserToken) headers.Authorization = 'Bearer ' + message.browserToken
  const timeout = AbortSignal.timeout(25_000)
  const response = await fetch(url + '/device/' + message.operation, {
    method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'error',
    referrerPolicy: 'no-referrer', keepalive: message.operation === 'revoke',
    headers, body: JSON.stringify(message.input), signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
  })
  if (!response.ok) throw new ProjectCopyError('/source_0658b3a6eafdf1697ee310fa', 'StoryForge MCP remote pairing or window authorization is unavailable.')
  return response.json()
}

async function hostRequest(message: McpWindowMessage, signal?: AbortSignal, connection?: McpWindowConnection): Promise<unknown> {
  if (connection && 'remoteUrl' in connection) return requestRemoteWindow(connection.remoteUrl, message, signal)
  if (window.storyforgeClient?.mcp) return window.storyforgeClient.mcp(message)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (message.browserToken) headers.Authorization = 'Bearer ' + message.browserToken
  const response = await fetch(import.meta.env.BASE_URL + '__storyforge_mcp/v1/browser/' + message.operation, {
    method: 'POST', mode: 'same-origin', credentials: 'omit', cache: 'no-store', redirect: 'error',
    keepalive: message.operation === 'revoke',
    headers, body: JSON.stringify(message.input), signal,
  })
  const value: unknown = await response.json()
  if (!response.ok) throw new ProjectCopyError('/source_87de6a84fc0108a3566a3bed', 'StoryForge MCP connection is unavailable.')
  return value
}

// New hosts explicitly bind the grant to the live window. Older hosts can
// still return a finite deadline. A missing field is never an unbounded grant.
function validGrantExpiry(value: unknown): value is number | null {
  return value === null || (typeof value === 'number' && Number.isSafeInteger(value) && value > Date.now())
}

export async function openMcpWindow(scope: McpGrantScope, product?: string, pairing?: McpRemotePairing, narrativePreview = false): Promise<McpWindowConnection> {
  const grant = { scope, product, ...(narrativePreview && { narrativePreview }) }
  if (pairing) {
    if (!canPairRemoteStoryForgeMcp() || !/^[A-Za-z0-9_-]{43}$/.test(pairing.code)) throw new ProjectCopyError('/source_2ffb6f3aa2854db9e607bcf2', 'Invalid StoryForge pairing code.')
    const resource = new URL(pairing.url.trim())
    if (resource.protocol !== 'https:' || resource.username || resource.password || resource.search || resource.hash) {
      throw new ProjectCopyError('/source_094ea1b46be71a80b53c7ea5', 'Use the exact HTTPS MCP URL.')
    }
    const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pairing.code)))
    const pairingId = Array.from(bytes.subarray(0, 16), byte => byte.toString(16).padStart(2, '0')).join('')
    if (!resource.pathname.endsWith('/' + pairingId)) throw new ProjectCopyError('/source_4ccdec8651ee689c3c34321d', 'The pairing code does not match this MCP URL.')
    const result = await requestRemoteWindow(resource.href, { operation: 'open', input: { ...grant, pairingCode: pairing.code } })
    const window = result as Partial<RemoteMcpWindowConnection> | null
    if (window?.remoteUrl !== resource.href || typeof window.browserToken !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(window.browserToken)
      || !validGrantExpiry(window.expiresAt)) {
      throw new ProjectCopyError('/source_68445c8141dedd051d972f90', 'Invalid StoryForge MCP pairing response.')
    }
    return { remoteUrl: resource.href, browserToken: window.browserToken, expiresAt: window.expiresAt }
  }
  if (!canConnectStoryForgeMcp()) throw new ProjectCopyError('/source_87de6a84fc0108a3566a3bed', 'StoryForge MCP connection is unavailable.')
  const connection = await hostRequest({ operation: 'open', input: grant }) as LocalMcpWindowConnection
  if (!validGrantExpiry(connection?.expiresAt)) throw new ProjectCopyError('/source_e479600cfd8e76e495591ded', 'Invalid StoryForge MCP window authorization.')
  return connection
}

export async function receiveMcpDelivery(connection: McpWindowConnection, signal: AbortSignal): Promise<McpDelivery | null> {
  return await hostRequest({ operation: 'receive', browserToken: connection.browserToken, input: {} }, signal, connection) as McpDelivery | null
}

export async function replyToMcpDelivery(connection: McpWindowConnection, deliveryId: string, result: object): Promise<void> {
  await hostRequest({ operation: 'reply', browserToken: connection.browserToken, input: { deliveryId, result } }, undefined, connection)
}

export function readMcpPublicCommunity(connection: McpWindowConnection, input: CommunityGalleryRequest, signal: AbortSignal): Promise<unknown> {
  return hostRequest({ operation: 'public-community-read', browserToken: connection.browserToken, input }, signal, connection)
}

export async function publishMcpWorkshopTools(
  connection: McpWindowConnection, sequence: number, tools: WorkshopTool[], signal: AbortSignal,
): Promise<void> {
  for (let offset = 0; offset < Math.max(tools.length, 1) && !signal.aborted; offset += WORKSHOP_TOOL_CHUNK_SIZE) {
    const accepted = await hostRequest({
      operation: 'workshop-catalog', browserToken: connection.browserToken,
      input: { sequence, offset, done: offset + WORKSHOP_TOOL_CHUNK_SIZE >= tools.length, tools: tools.slice(offset, offset + WORKSHOP_TOOL_CHUNK_SIZE) },
    }, signal, connection)
    if (accepted !== true) return
  }
}

export async function revokeMcpWindow(connection: McpWindowConnection): Promise<void> {
  await hostRequest({ operation: 'revoke', browserToken: connection.browserToken, input: {} }, undefined, connection)
}

export function mcpStdioConfiguration(connection: LocalMcpWindowConnection): StdioLaunch {
  return {
    command: connection.launch.command,
    args: connection.launch.args,
    env: {
      ...connection.launch.env,
      STORYFORGE_MCP_ENDPOINT: connection.endpoint,
      STORYFORGE_MCP_TOKEN: connection.accessToken,
    },
  }
}
