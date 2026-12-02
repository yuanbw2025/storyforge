import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { createWorkspace } from '../workspace/create-workspace'
import { workPath } from '../home/catalog'
import { assertMcpAuthorization, type McpAuthorization } from './authorization'
import { readMcpWorkspaceByUid } from './backup'

export async function createMcpWorkspace(
  auth: McpAuthorization,
  workspaceUid: string,
  args: McpToolArguments['storyforge_workspace_create'],
) {
  const short = args.product === 'short-novel'
  const created = await createWorkspace({
    workspaceUid,
    name: args.title,
    description: args.description ?? '',
    genres: [],
    status: 'drafting',
    targetWordCount: args.targetWordCount ?? (short ? 8_000 : 300_000),
  }, {
    purpose: args.product === 'world-engine' ? 'world-engine' : 'independent-work',
    kind: 'novel',
    novelProfile: short ? 'short' : 'long',
  }, () => assertMcpAuthorization(auth))
  const workspace = await readMcpWorkspaceByUid(workspaceUid)
  if (workspace?.projectId !== created.scope.projectId) throw Error('Created workspace readback could not be verified.')
  return { workspace, path: workPath(created) }
}
