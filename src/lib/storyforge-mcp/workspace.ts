import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { createWorkspace } from '../workspace/create-workspace'
import { workPath } from '../home/catalog'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, guardMcpTransaction,
  isMcpProjectWork, McpActionError, mcpUnavailable, workspaceProduct, type McpAuthorization,
} from './authorization'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit } from './work-edit-receipts'
import { worldMapMcpPath } from './world-map'

type MetadataRequest = McpToolArguments['storyforge_workspace_update_metadata']
type MetadataPatch = Pick<MetadataRequest, 'title' | 'description'>

export type McpWorkspaceMetadataResult = {
  change: 'set-workspace-metadata'
  workspace: ReturnType<typeof describeMcpWorkspace>
  path: string
  written: MetadataPatch
}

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

function workspaceMetadata(owner: WorkspaceOwnershipResolution) {
  const { project, work, world } = owner
  return project.workspacePurpose === 'world-engine'
    ? { title: world.name, description: world.description, updatedAt: world.updatedAt }
    : { title: work.title, description: work.description, updatedAt: work.updatedAt }
}

function assertMetadataRevision(current: number, expectedUpdatedAt: number) {
  if (current !== expectedUpdatedAt) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_038c02092381282f13b242d6', 'The work or world metadata changed. Read the current workspace before requesting the edit.'))
  }
}

export function checkMcpWorkspaceMetadataChange(owner: WorkspaceOwnershipResolution, { expectedUpdatedAt, title, description }: MetadataRequest) {
  if (title === undefined && description === undefined) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_f24f632c7149460708d0e0f4', 'Choose at least one metadata field to change.'))
  }
  assertMetadataRevision(workspaceMetadata(owner).updatedAt, expectedUpdatedAt)
  return {
    ...(title !== undefined && { title }),
    ...(description !== undefined && { description }),
  }
}

export async function updateMcpWorkspaceMetadata(
  auth: McpAuthorization,
  owner: WorkspaceOwnershipResolution,
  args: MetadataRequest,
  operation: { id: string; expiresAt: number },
) {
  const { scope } = owner
  return applyMcpWorkEditWithReceipt(async () => {
    const result = await recoverMcpWorkEdit(auth, operation.id)
    return result?.change === 'set-workspace-metadata' ? result : undefined
  }, async () => {
    const patch = checkMcpWorkspaceMetadataChange(owner, args)
    const previous = workspaceMetadata(owner)
    const assertCurrent = async (row: { updatedAt: number }, transaction: Transaction) => {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      assertMetadataRevision(row.updatedAt, args.expectedUpdatedAt)
    }
    const record = async (transaction: Transaction) => {
      const refreshed = await resolveWorkspaceOwnership(scope.projectId, transaction)
      if (!isMcpProjectWork(refreshed.work) || workspaceProduct(refreshed) !== auth.product) throw mcpUnavailable()
      const actual = workspaceMetadata(refreshed)
      if (actual.title !== (patch.title ?? previous.title) || actual.description !== (patch.description ?? previous.description)
        || actual.updatedAt <= previous.updatedAt) throw new ProjectCopyError('/source_067dccf73a014d15f22b53bd', 'The committed metadata could not be verified.')
      await recordMcpWorkEdit(auth, transaction, operation, {
        change: 'set-workspace-metadata', workspace: describeMcpWorkspace(refreshed), path: workPath(refreshed),
        written: {
          ...(patch.title !== undefined && { title: actual.title }),
          ...(patch.description !== undefined && { description: actual.description }),
        },
      })
    }
    const tables = [db.workNoteOperationReceipts]
    if (owner.project.workspacePurpose === 'world-engine') {
      const { updateWorldDraftMetadata } = await import('../world-engine/draft')
      await updateWorldDraftMetadata(scope, { name: patch.title, description: patch.description }, args.expectedUpdatedAt,
        assertCurrent, { tables, record })
    } else {
      const { updateActiveWork } = await import('../workspace/works')
      await updateActiveWork(scope.projectId, patch, scope, assertCurrent, {
        tables, record: (_work, transaction) => record(transaction),
      })
    }
  })
}

export async function recoverMcpWorkspaceCreation(workspaceUid: string) {
  const project = await db.projects.where('workspaceUid').equals(workspaceUid).first()
  if (!project?.id || isBuiltinWorkspace(workspaceUid)) return
  const owner = await resolveWorkspaceOwnership(project.id)
  if (owner.project.workspaceUid !== workspaceUid || owner.work.kind !== 'novel' || !isMcpProjectWork(owner.work)) return
  return { workspace: describeMcpWorkspace(owner), path: workPath(owner) }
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
  const result = await recoverMcpWorkspaceCreation(workspaceUid)
  assertMcpAuthorization(auth)
  if (result?.workspace.projectId !== created.scope.projectId) throw new ProjectCopyError('/source_04bf75c98dfdf29903da17e2', 'Created workspace readback could not be verified.')
  return result
}
