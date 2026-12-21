import { ProjectCopyText } from '../../i18n/project-copy-value'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import { isMcpProjectProduct, MCP_GRANT_SCOPES, type McpGrantScope } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import type { Project, Work } from '../types'
import { db } from '../db/schema'
import { readClientAccount } from '../account/client-account'
import { resolveWorkspaceOwnership, type WorkspaceOwnershipResolution } from '../workspace/ownership'
import { productCatalogIdForWorkV1, type StoryForgeProductIdV1 } from '../product/product-catalog'
import { worldNarrativePreviewEnabled } from '../world-engine/narrative-preview'
import { McpActionError } from './action-error'

export { McpActionError } from './action-error'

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
  expiresAt: number | null
  workspace?: AuthorizedWorkspace
  product?: StoryForgeProductIdV1
  communityAccountId?: string
  communityCreator?: import('./community-creator').McpCreatorGrant
  communityRecruitment?: import('./community-recruitment').McpCommunityRecruitment
  onlineRoom?: import('./online-room').McpOnlineRoomGrant
  narrativePreview?: boolean
  signal: AbortSignal
}

export function readMcpAccount() {
  const account = readClientAccount()
  return { id: account?.userId ?? 'local-author', session: account ? account.userId + ':' + account.verifiedAt : 'local-author' }
}

export function mcpUnavailable(): McpActionError {
  return new McpActionError('not_available', new ProjectCopyText('/source_dc88aa84cdaeac9ee0b78ffa', 'The requested resource is unavailable to this StoryForge connection.'))
}

export function assertMcpAuthorization(auth: McpAuthorization): void {
  if (auth.signal.aborted || (auth.expiresAt !== null && auth.expiresAt <= Date.now()) || isBuiltinWorkspace(auth.workspace?.workspaceUid)
    || auth.accountSession !== readMcpAccount().session) {
    throw mcpUnavailable()
  }
}

export function onMcpAuthorizationEnd(auth: McpAuthorization, stop: () => void): () => void {
  const expiry = auth.expiresAt === null ? undefined : setTimeout(stop, Math.max(0, auth.expiresAt - Date.now()))
  auth.signal.addEventListener('abort', stop, { once: true })
  return () => {
    auth.signal.removeEventListener('abort', stop)
    clearTimeout(expiry)
  }
}

export function guardMcpTransaction(auth: McpAuthorization, transaction: Transaction): void {
  assertMcpAuthorization(auth)
  const release = onMcpAuthorizationEnd(auth, () => { if (transaction.active) transaction.abort() })
  transaction.on('complete', release)
  transaction.on('abort', release)
  transaction.on('error', release)
}

export function describeMcpWorkspace(owner: WorkspaceOwnershipResolution) {
  const { scope, project, world, work } = owner
  return {
    projectId: scope.projectId, workspaceUid: project.workspaceUid, purpose: project.workspacePurpose,
    work: { id: scope.workId, code: work.code, title: work.title, kind: work.kind, status: work.status, updatedAt: work.updatedAt },
    world: { id: scope.worldId, code: world.code, name: world.name, identityKind: world.identityKind, updatedAt: world.updatedAt },
  }
}

export function isMcpProjectWork(work: Pick<Work, 'kind' | 'novelProfile'>): boolean {
  return isMcpProjectProduct(productCatalogIdForWorkV1(work))
}

export function workspaceProduct(owner: WorkspaceOwnershipResolution): StoryForgeProductIdV1 {
  const product = productCatalogIdForWorkV1(owner.work)
  return owner.project.workspacePurpose === 'world-engine' && isMcpProjectProduct(product) ? 'world-engine' : product
}

export async function prepareMcpGrant(capability: McpGrantScope, projectId?: number) {
  if (!MCP_GRANT_SCOPES.includes(capability)) throw mcpUnavailable()
  const account = readMcpAccount()
  if (capability === 'device-community-works') {
    const { readMcpCommunitySession } = await import('./community-works')
    const { user } = await readMcpCommunitySession()
    return { capability, scopeKey: [capability, account.id, user.id].join(':'),
      accountSession: account.session, communityAccountId: user.id }
  }
  if (capability !== 'workspace-read' && capability !== 'workspace-author' && capability !== 'workspace-lifecycle') {
    return { capability, scopeKey: capability + ':' + account.id, accountSession: account.session }
  }
  if (!projectId) throw mcpUnavailable()
  const owner = await resolveWorkspaceOwnership(projectId)
  const product = workspaceProduct(owner)
  if (isBuiltinWorkspace(owner.project.workspaceUid) || !isMcpProjectProduct(product)) throw mcpUnavailable()
  const workspace: AuthorizedWorkspace = {
    ...owner.scope,
    workspaceUid: owner.project.workspaceUid,
    title: owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title,
  }
  if (capability === 'workspace-lifecycle') {
    return { capability, workspace, product, scopeKey: [capability, account.id, workspace.workspaceUid, workspace.projectId].join(':'), accountSession: account.session }
  }
  const narrativePreview = worldNarrativePreviewEnabled()
  return {
    capability, workspace, narrativePreview, product,
    scopeKey: [capability, account.id, workspace.workspaceUid, workspace.worldId, workspace.workId,
      ...(narrativePreview ? ['narrative-preview'] : [])].join(':'),
    accountSession: account.session,
  }
}

export async function readAuthorizedWorkspace(auth: McpAuthorization, access?: 'short-novel-expansion-receipt'): Promise<WorkspaceOwnershipResolution> {
  assertMcpAuthorization(auth)
  if (!auth.workspace) throw mcpUnavailable()
  const owner = await resolveWorkspaceOwnership(auth.workspace.projectId).catch(() => { throw mcpUnavailable() })
  assertMcpAuthorization(auth)
  const product = workspaceProduct(owner)
  const transitioned = access === 'short-novel-expansion-receipt' && auth.product === 'independent.shortform' && product === 'independent.longform'
  if (owner.project.workspaceUid !== auth.workspace.workspaceUid
    || owner.scope.worldId !== auth.workspace.worldId || owner.scope.workId !== auth.workspace.workId
    || !isMcpProjectProduct(product) || (auth.product && product !== auth.product && !transitioned)) throw mcpUnavailable()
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
