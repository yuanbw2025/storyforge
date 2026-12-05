import type { McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { WORKSHOP_TOOL_CHUNK_SIZE, type WorkshopTool } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import type { CommunityGalleryRequest } from './community-gallery'

interface StdioLaunch {
  command: string
  args: string[]
  env: Record<string, string>
}

export interface McpWindowConnection {
  browserToken: string
  accessToken: string
  expiresAt: number
  endpoint: string
  launch: StdioLaunch
}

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

async function hostRequest(message: McpWindowMessage, signal?: AbortSignal): Promise<unknown> {
  if (window.storyforgeClient?.mcp) return window.storyforgeClient.mcp(message)
  const headers: Record<string, string> = { 'Content-Type': 'application/json' }
  if (message.browserToken) headers.Authorization = 'Bearer ' + message.browserToken
  const response = await fetch(import.meta.env.BASE_URL + '__storyforge_mcp/v1/browser/' + message.operation, {
    method: 'POST', mode: 'same-origin', credentials: 'omit', cache: 'no-store', redirect: 'error',
    keepalive: message.operation === 'revoke',
    headers, body: JSON.stringify(message.input), signal,
  })
  const value: unknown = await response.json()
  if (!response.ok) throw Error('StoryForge MCP connection is unavailable.')
  return value
}

export async function openMcpWindow(scope: McpGrantScope, product?: string): Promise<McpWindowConnection> {
  if (!canConnectStoryForgeMcp()) throw Error('StoryForge MCP connection is unavailable.')
  return await hostRequest({ operation: 'open', input: { scope, product } }) as McpWindowConnection
}

export async function receiveMcpDelivery(browserToken: string, signal: AbortSignal): Promise<McpDelivery | null> {
  return await hostRequest({ operation: 'receive', browserToken, input: {} }, signal) as McpDelivery | null
}

export async function replyToMcpDelivery(browserToken: string, deliveryId: string, result: object): Promise<void> {
  await hostRequest({ operation: 'reply', browserToken, input: { deliveryId, result } })
}

export function readMcpPublicCommunity(browserToken: string, input: CommunityGalleryRequest, signal: AbortSignal): Promise<unknown> {
  return hostRequest({ operation: 'public-community-read', browserToken, input }, signal)
}

export async function publishMcpWorkshopTools(
  browserToken: string, sequence: number, tools: WorkshopTool[], signal: AbortSignal,
): Promise<void> {
  for (let offset = 0; offset < Math.max(tools.length, 1) && !signal.aborted; offset += WORKSHOP_TOOL_CHUNK_SIZE) {
    const accepted = await hostRequest({
      operation: 'workshop-catalog', browserToken,
      input: { sequence, offset, done: offset + WORKSHOP_TOOL_CHUNK_SIZE >= tools.length, tools: tools.slice(offset, offset + WORKSHOP_TOOL_CHUNK_SIZE) },
    }, signal)
    if (accepted !== true) return
  }
}

export async function revokeMcpWindow(browserToken: string): Promise<void> {
  await hostRequest({ operation: 'revoke', browserToken, input: {} })
}

export function mcpStdioConfiguration(connection: McpWindowConnection): StdioLaunch {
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
