import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { createWorkspace } from '../workspace/create-workspace'
import { workPath } from '../home/catalog'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpWorkspaceByUid } from './backup'
import { worldMapMcpPath } from './world-map'

export function mcpWorkspaceView(owner: WorkspaceOwnershipResolution, page: McpToolArguments['storyforge_workspace_open']['page']) {
  switch (page) {
    case 'workbench': return workPath(owner)
    case 'versions': return workPath(owner, 'versions')
    case 'settings': return '/home/settings?project=' + owner.scope.projectId
    case 'backups': return '/home/data?project=' + owner.scope.projectId
    case 'map': return worldMapMcpPath(owner)
    case 'geography': return worldMapMcpPath(owner, 'geography')
  }
}

export function assertMcpWorkspaceMetadataRevision(owner: WorkspaceOwnershipResolution, expectedUpdatedAt: number) {
  const current = owner.project.workspacePurpose === 'world-engine' ? owner.world.updatedAt : owner.work.updatedAt
  if (current !== expectedUpdatedAt) {
    throw new McpActionError('conflict', 'The work or world metadata changed. Read the current workspace before requesting the edit.')
  }
}

export async function updateMcpWorkspaceMetadata(
  auth: McpAuthorization,
  owner: WorkspaceOwnershipResolution,
  args: McpToolArguments['storyforge_workspace_update_metadata'],
) {
  assertMcpWorkspaceMetadataRevision(owner, args.expectedUpdatedAt)
  const { scope } = owner
  if (owner.project.workspacePurpose === 'world-engine') {
    const { updateWorldDraftMetadata } = await import('../world-engine/draft')
    await updateWorldDraftMetadata(scope, { name: args.title, description: args.description }, args.expectedUpdatedAt,
      async world => {
        await assertWorkspaceCommitAuthority(auth)
        assertMcpWorkspaceMetadataRevision({ ...owner, world }, args.expectedUpdatedAt)
      })
  } else {
    const { updateActiveWork } = await import('../workspace/works')
    await updateActiveWork(scope.projectId, { title: args.title, description: args.description }, scope, async work => {
      await assertWorkspaceCommitAuthority(auth)
      assertMcpWorkspaceMetadataRevision({ ...owner, work }, args.expectedUpdatedAt)
    })
  }
  const refreshed = await readAuthorizedWorkspace(auth)
  const actual = refreshed.project.workspacePurpose === 'world-engine' ? {
    title: refreshed.world.name, description: refreshed.world.description,
  } : { title: refreshed.work.title, description: refreshed.work.description }
  if (actual.title !== args.title || actual.description !== args.description) {
    throw new Error('The committed metadata could not be verified.')
  }
  return { workspace: describeMcpWorkspace(refreshed), path: workPath(refreshed) }
}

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
