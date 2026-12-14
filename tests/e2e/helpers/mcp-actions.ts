import { test, type TestInfo } from '@playwright/test'
import type { Client } from '@modelcontextprotocol/client'
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio'
import { isMcpProjectProduct, MCP_GRANT_SCOPES } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { createStoryForgeLocalClient } from '../../../scripts/storyforge-mcp/local-client.mjs'

export interface ToolResponse {
  state: string
  message?: string
  operationId?: string
  result?: Record<string, unknown>
}

interface McpActionEvent {
  tool: string
  state: string
  grant?: string
  projectType?: string
  narrativePreview?: true
  operation?: number
  originTool?: string
}

export const mcpActionCoverage = process.env.STORYFORGE_MCP_CAPTURE_COVERAGE === '1'
export const actionGrants = new WeakMap<Client, Pick<McpActionEvent, 'grant' | 'projectType' | 'narrativePreview'>>()
const actionEvidence = new WeakMap<TestInfo, {
  events: McpActionEvent[]
  operations: Map<string, { ordinal: number; tool: string }>
}>()

export function registerMcpActionEvidence() {
  if (!mcpActionCoverage) return
  test.afterEach(async () => {
    const info = test.info()
    const coverage = actionEvidence.get(info)
    actionEvidence.delete(info)
    if (!coverage) return
    await info.attach('storyforge-mcp-action-events', {
      body: JSON.stringify(coverage.events), contentType: 'application/json',
    })
  })
}

function recordMcpAction(client: Client, tool: string, state: string, operationId?: string) {
  const info = test.info()
  let coverage = actionEvidence.get(info)
  if (!coverage) {
    coverage = { events: [], operations: new Map() }
    actionEvidence.set(info, coverage)
  }
  const event = { tool, state, ...actionGrants.get(client) }
  if (!operationId) {
    coverage.events.push(event)
    return
  }
  // Reports contain only per-test ordinals, never request arguments or native IDs.
  const isFollowUp = tool === 'storyforge_operation_get' || tool === 'storyforge_operation_find' || tool === 'storyforge_operation_cancel'
  let operation = coverage.operations.get(operationId)
  if (!operation && !isFollowUp) {
    operation = { ordinal: coverage.operations.size + 1, tool }
    coverage.operations.set(operationId, operation)
  }
  coverage.events.push({ ...event, operation: operation?.ordinal, originTool: isFollowUp ? operation?.tool : undefined })
}

export async function connectLocalStdio(client: Client, config: { command: string; args: string[]; env: Record<string, string> }) {
  if (mcpActionCoverage) {
    const request = createStoryForgeLocalClient(config.env.STORYFORGE_MCP_ENDPOINT, config.env.STORYFORGE_MCP_TOKEN)
    const { scope, product, narrativePreview } = await request('scope', {})
    const grant = MCP_GRANT_SCOPES.find(value => value === scope)
    const marketplace = product === 'platform.marketplace' &&
      (grant === 'community-lfg-discovery' || grant === 'community-lfg-account' || grant === 'community-creator')
    if (grant) actionGrants.set(client, {
      grant, ...(typeof product === 'string' && (marketplace || isMcpProjectProduct(product)) ? { projectType: product } : {}),
      ...(narrativePreview === true && { narrativePreview: true }),
    })
  }
  await client.connect(new StdioClientTransport({ ...config, stderr: 'pipe' }))
}

export async function invoke(client: Client, name: string, args: Record<string, unknown> = {}): Promise<ToolResponse> {
  const tool = 'storyforge_' + name
  const call = client.callTool({ name: tool, arguments: args })
  if (!mcpActionCoverage) return (await call).structuredContent as unknown as ToolResponse
  const response = await call.catch((error: unknown) => {
    recordMcpAction(client, tool, 'transport_error')
    throw error
  })
  const value = response.structuredContent as unknown as ToolResponse
  const operationId = value?.operationId ?? (typeof args.operationId === 'string' ? args.operationId : undefined)
  recordMcpAction(client, tool, value?.state ?? (response.isError ? 'protocol_error' : 'unstructured'), operationId)
  return value
}
