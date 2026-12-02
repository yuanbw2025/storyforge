export type McpGrantScope = 'project-import' | 'workspace-read' | 'workspace-author'

type RequestKey = { requestKey: string }
type WorldNode = { worldNodeId: number }
type Candidate = WorldNode & { runId: number; candidateHash: string }
type ExpectedRevision = { expectedRevision: string }

export interface McpToolArguments {
  storyforge_workspace_get: Record<string, never>
  storyforge_project_import_backup: RequestKey
  storyforge_project_export_backup: RequestKey
  storyforge_world_map_get: { worldNodeId?: number; afterNodeId?: number }
  storyforge_world_map_generate: RequestKey & WorldNode & ExpectedRevision & { mode: 'voronoi' | 'atlas' }
  storyforge_world_map_adopt: RequestKey & Candidate
  storyforge_world_map_reject: RequestKey & Candidate
  storyforge_world_map_export_native: RequestKey & WorldNode & ExpectedRevision & { format: 'png' | 'json' }
  storyforge_operation_get: { operationId: string }
  storyforge_operation_cancel: { operationId: string }
  storyforge_attachment_read: { attachmentId: string; offset: number; length: number }
}
export type ParsedMcpTool = {
  [Name in keyof McpToolArguments]: { ok: true; name: Name; args: McpToolArguments[Name] }
}[keyof McpToolArguments]
export type McpToolIssue = { ok: false; state: 'not_available' | 'invalid_input'; message: string }

export function parseMcpTool(scope: McpGrantScope, name: string, input: unknown): ParsedMcpTool | McpToolIssue
export function listMcpTools(scope: McpGrantScope): { name: keyof McpToolArguments; title: string; description: string }[]
