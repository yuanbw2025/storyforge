import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { verifyProductRuntimeSource } from '../product-production/preview-source'
import { evaluateCurrentProductEntryV1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import { readProductRuntimeStateVersion } from '../product/runtime-core'
import { assertInstanceBinding, createProductRuntimeInstanceFromSource, readBoundInstances } from '../product/runtime-instances'
import type { ProductRuntimeSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type RuntimeCreate = McpToolArguments['storyforge_product_runtime_create']
const PAGE_SIZE = 25

function runtimeSummary(session: ProductRuntimeSession & { id: number }) {
  return {
    sessionId: session.id, title: session.title, kind: session.kind, status: session.status,
    source: session.productReleaseId != null ? { releaseId: session.productReleaseId } : { buildId: session.productBuildId },
    runtimeSourceHash: session.runtimeSourceHash, worldGroupId: session.worldGroupId,
    parentSessionId: session.parentSessionId, updatedAt: session.updatedAt,
  }
}

export async function listMcpRuntimes(owner: Owner, beforeSessionId?: number) {
  const sessions = (await readBoundInstances(owner.scope))
    .filter((session): session is ProductRuntimeSession & { id: number } =>
      session.id != null && (beforeSessionId === undefined || session.id < beforeSessionId))
    .sort((left, right) => right.id - left.id)
  const page = sessions.slice(0, PAGE_SIZE)
  return { sessions: page.map(runtimeSummary), nextBeforeSessionId: sessions.length > page.length ? page[page.length - 1]?.id ?? null : null }
}

export async function readMcpRuntime(owner: Owner, sessionId: number) {
  const session = await assertInstanceBinding(sessionId, owner.scope).catch(() => { throw mcpUnavailable() })
  const head = await readProductRuntimeStateVersion(sessionId)
  return { ...runtimeSummary({ ...session, id: sessionId }), ...head }
}

export async function checkMcpRuntimeCreation(owner: Owner, args: RuntimeCreate) {
  const release = await db.productReleases.get(args.releaseId)
  if (!release || !await assertRecordInScope(owner.scope, 'productReleases', release, { owner: 'work' })
    || !evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(release.productType)).enterable) throw mcpUnavailable()
  if (release.contentHash !== args.releaseHash) throw new McpActionError('conflict', 'Select the exact immutable ProductRelease hash.')
  if (args.worldGroupId != null && !await assertRecordInScope(owner.scope, 'worldGroups', await db.worldGroups.get(args.worldGroupId), { owner: 'world' })) {
    throw mcpUnavailable()
  }
  const source = { kind: 'release' as const, productReleaseId: args.releaseId }
  const verified = await verifyProductRuntimeSource({ scope: owner.scope, source, ttrpgProtocol: 2 }).catch(() => { throw mcpUnavailable() })
  return { release, source, runtimeSourceHash: verified.runtimeSourceHash }
}

function runtimeSeed(operationId: string) {
  return 'mcp.runtime.' + operationId
}

export async function recoverMcpRuntimeCreation(owner: Owner, operationId: string) {
  const sessions = (await readBoundInstances(owner.scope)).filter(session => session.seed === runtimeSeed(operationId))
  if (sessions.length !== 1 || sessions[0].id == null || sessions[0].productReleaseId == null) return undefined
  return readMcpRuntime(owner, sessions[0].id)
}

export async function createMcpRuntime(owner: Owner, auth: McpAuthorization, args: RuntimeCreate, operationId: string) {
  const before = await checkMcpRuntimeCreation(owner, args)
  const session = await createProductRuntimeInstanceFromSource({
    scope: owner.scope, source: before.source, title: args.title, worldGroupId: args.worldGroupId, seed: runtimeSeed(operationId),
  }, () => assertWorkspaceCommitAuthority(auth))
  await readAuthorizedWorkspace(auth)
  const saved = await recoverMcpRuntimeCreation(owner, operationId)
  if (saved?.sessionId !== session.id || saved?.runtimeSourceHash !== before.runtimeSourceHash) {
    throw new Error('The exact native player instance could not be verified.')
  }
  return saved
}
