export interface WorkshopTool {
  name: string
  pluginId: string
  flowId: string
}

export const WORKSHOP_TOOL_CHUNK_SIZE: number
export const workshopToolInputSchema: Record<string, unknown> & { type: 'object' }
export function allowsMcpWorkshopTools(scope: unknown, product: unknown): boolean
export function isMcpWorkshopToolName(name: string): boolean
export function parseMcpWorkshopToolArgs(input: unknown): { requestKey: string } | undefined
import type { McpToolIssue, ParsedMcpTool } from './catalog.mjs'

export function parseMcpWorkshopToolChunk(input: unknown): WorkshopTool[] | undefined
type Grant = { scope: string; product?: unknown; narrativePreview?: unknown; workshopTools?: unknown }
export function listPublishedMcpWorkshopTools(grant: Grant): Array<{
  name: string; title: string; description: string; inputSchema: Record<string, unknown> & { type: 'object' }
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean }
}>
export function parsePublishedMcpTool(grant: Grant, name: string, input: unknown):
  ParsedMcpTool | McpToolIssue | { ok: true; name: string; args: { requestKey: string } }
