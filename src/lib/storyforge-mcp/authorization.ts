import type { McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import type { Project } from '../types'
import { db } from '../db/schema'
import { readClientAccount } from '../account/client-account'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productCatalogIdForWorkV1, type StoryForgeProductIdV1 } from '../product/product-catalog'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { worldNarrativePreviewEnabled } from '../world-engine/narrative-preview'

type AuthorizedWorkspace = {
  projectId: number
  workspaceUid: string
  worldId: number
  workId: number
  title: string
}

export interface McpAuthorization {
  capability: McpGrantScope
  scopeKey: string
  accountSession: string
  expiresAt: number
  workspace?: AuthorizedWorkspace
  product?: StoryForgeProductIdV1
  narrativePreview?: boolean
  signal: AbortSignal
}

export class McpActionError extends Error {
  constructor(readonly state: 'not_available' | 'conflict' | 'invalid_input', message: string) {
    super(message)
  }
}

export function readMcpAccount() {
  const account = readClientAccount()
  return { id: account?.userId ?? 'local-author', session: account ? account.userId + ':' + account.verifiedAt : 'local-author' }
}

export function mcpUnavailable(): McpActionError {
  return new McpActionError('not_available', 'The requested resource is unavailable to this StoryForge connection.')
}

export function assertMcpAuthorization(auth: McpAuthorization): void {
  if (auth.signal.aborted || auth.expiresAt <= Date.now() || auth.accountSession !== readMcpAccount().session) {
    throw mcpUnavailable()
  }
}

export function describeMcpWorkspace(owner: WorkspaceOwnershipResolution) {
  const { scope, project, world, work } = owner
  return {
    projectId: scope.projectId, workspaceUid: project.workspaceUid, purpose: project.workspacePurpose,
    work: { id: scope.workId, code: work.code, title: work.title, kind: work.kind, status: work.status, updatedAt: work.updatedAt },
    world: { id: scope.worldId, code: world.code, name: world.name, identityKind: world.identityKind, updatedAt: world.updatedAt },
  }
}

function workspaceProduct(owner: WorkspaceOwnershipResolution): StoryForgeProductIdV1 {
  if (owner.project.workspacePurpose === 'world-engine') return 'world-engine'
  const kind = effectiveWorkKind(owner.work)
  return productCatalogIdForWorkV1({ kind, novelProfile: kind === 'novel' ? effectiveNovelProfile(owner.work) : null })
}

export async function prepareMcpGrant(capability: McpGrantScope, projectId?: number) {
  const account = readMcpAccount()
  if (capability !== 'workspace-read' && capability !== 'workspace-author') {
    return { capability, scopeKey: capability + ':' + account.id, accountSession: account.session }
  }
  if (!projectId) throw mcpUnavailable()
  const owner = await resolveWorkspaceOwnership(projectId)
  const workspace: AuthorizedWorkspace = {
    ...owner.scope,
    workspaceUid: owner.project.workspaceUid,
    title: owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title,
  }
  const narrativePreview = worldNarrativePreviewEnabled()
  return {
    capability, workspace, narrativePreview, product: workspaceProduct(owner),
    scopeKey: [capability, account.id, workspace.workspaceUid, workspace.worldId, workspace.workId,
      ...(narrativePreview ? ['narrative-preview'] : [])].join(':'),
    accountSession: account.session,
  }
}

export async function readAuthorizedWorkspace(auth: McpAuthorization): Promise<WorkspaceOwnershipResolution> {
  assertMcpAuthorization(auth)
  if (!auth.workspace) throw mcpUnavailable()
  const owner = await resolveWorkspaceOwnership(auth.workspace.projectId).catch(() => { throw mcpUnavailable() })
  assertMcpAuthorization(auth)
  if (owner.project.workspaceUid !== auth.workspace.workspaceUid
    || owner.scope.worldId !== auth.workspace.worldId || owner.scope.workId !== auth.workspace.workId
    || (auth.product && workspaceProduct(owner) !== auth.product)) throw mcpUnavailable()
  return owner
}

/** Use the transaction's project read for guarded native writes, without a
 * cached or out-of-transaction ownership lookup. */
export async function assertWorkspaceCommitAuthority(auth: McpAuthorization, transaction?: Transaction): Promise<void> {
  assertMcpAuthorization(auth)
  if (!auth.workspace) throw mcpUnavailable()
  const projects = transaction ? transaction.table<Project, number>(db.projects.name) : db.projects
  const project = await projects.get(auth.workspace.projectId)
  if (project?.workspaceUid !== auth.workspace.workspaceUid
    || project.activeWorldId !== auth.workspace.worldId || project.activeWorkId !== auth.workspace.workId) throw mcpUnavailable()
  assertMcpAuthorization(auth)
}
