import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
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
import { requireMcpProduction } from './production'

type Owner = WorkspaceOwnershipResolution
type RuntimeCreate = McpToolArguments['storyforge_product_runtime_create']
type PreviewOpen = McpToolArguments['storyforge_product_production_preview_open']
type PreviewTarget = Pick<PreviewOpen, 'productionId' | 'buildId'>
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
  if (release.contentHash !== args.releaseHash) throw new McpActionError('conflict', new ProjectCopyText('/source_fb227f0a8e8c74635ef1b252', 'Select the exact immutable ProductRelease hash.'))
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
    throw new ProjectCopyError('/source_4cd8303387280b1dabab801a', 'The exact native player instance could not be verified.')
  }
  return saved
}

const previewChanged = () => new McpActionError('conflict', new ProjectCopyText('/source_1308ab4edfee2f479d0b8916', 'Select the current Build and its verified preview and package hashes.'))
const previewSeed = (operationId: string) => `mcp.product.preview.${operationId}`

async function requireOwnedSharedPreview(owner: Owner, input: PreviewTarget) {
  const [production, build] = await Promise.all([requireMcpProduction(owner, input.productionId), db.productBuilds.get(input.buildId)])
  if (production.productType === 'text-open-world' || production.productType === 'avg' || build?.productionId !== production.id
    || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return { production, build }
}

export async function checkMcpProductPreview(owner: Owner, input: PreviewOpen) {
  const { production, build } = await requireOwnedSharedPreview(owner, input)
  if (build.buildNumber !== production.currentBuildNumber || !['preview-ready', 'release-ready', 'released'].includes(build.status)
    || build.previewHash !== input.previewHash || build.packageHash !== input.packageHash) throw previewChanged()
  if (input.worldGroupId !== undefined && !await assertRecordInScope(owner.scope, 'worldGroups',
    await db.worldGroups.get(input.worldGroupId), { owner: 'world' })) throw mcpUnavailable()
  const source = { kind: 'build' as const, productBuildId: input.buildId, expectedPreviewHash: input.previewHash }
  const verified = await verifyProductRuntimeSource({ scope: owner.scope, source, ttrpgProtocol: 2 }).catch(() => { throw previewChanged() })
  if (verified.runtimePackage.productType !== production.productType || verified.runtimeSourceHash !== input.packageHash) throw previewChanged()
  return { title: production.title, buildNumber: build.buildNumber, productType: production.productType,
    previewHash: build.previewHash, packageHash: verified.runtimeSourceHash, worldGroupId: input.worldGroupId ?? null }
}

export async function recoverMcpProductPreview(owner: Owner, input: PreviewTarget, operationId: string) {
  const { production, build } = await requireOwnedSharedPreview(owner, input)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([input.productionId, operationId]).first()
  if (!command || command.type !== 'request-preview' || command.status !== 'succeeded'
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  const result = JSON.parse(command.resultJson)
  if (result.buildNumber !== build.buildNumber || result.previewHash !== build.previewHash || result.packageHash !== build.packageHash) return undefined
  const sessions = (await readBoundInstances(owner.scope)).filter(session => session.seed === previewSeed(operationId)
    && session.productBuildId === input.buildId && session.productReleaseId == null && session.kind === production.productType)
  if (sessions.length !== 1 || sessions[0].id == null) return undefined
  const session = sessions[0]
  if (session.kind === 'ai-town') {
    const { aiTownPreviewSceneCommandId } = await import('../ai-town/launch')
    const scene = await db.productRuntimeEvents.where('[sessionId+commandId]')
      .equals([session.id!, aiTownPreviewSceneCommandId(session.id!)]).first()
    if (scene?.type !== 'interaction.scene.started' || scene.projectId !== session.projectId
      || (scene.worldGroupId ?? null) !== (session.worldGroupId ?? null)) return undefined
  }
  const native = await readMcpRuntime(owner, session.id!)
  return native.runtimeSourceHash === build.packageHash ? { ...native, productionId: input.productionId, buildId: input.buildId,
    previewHash: build.previewHash, buildNumber: build.buildNumber } : undefined
}

export async function openMcpProductPreview(owner: Owner, auth: McpAuthorization, input: PreviewOpen, operationId: string) {
  const reviewed = await checkMcpProductPreview(owner, input)
  const { startProductProductionPreviewV1 } = await import('../product-production/service')
  const opened = await startProductProductionPreviewV1({ scope: owner.scope, productionId: input.productionId,
    expectedBuildId: input.buildId, expectedPreviewHash: reviewed.previewHash, worldGroupId: reviewed.worldGroupId }, {
    commandId: operationId, seed: previewSeed(operationId), assertMayCommit: async () => {
      await assertWorkspaceCommitAuthority(auth)
      const [production, build] = await Promise.all([db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId)])
      if (production?.currentBuildNumber !== reviewed.buildNumber || build?.previewHash !== reviewed.previewHash
        || build.packageHash !== reviewed.packageHash) throw previewChanged()
    },
  })
  const actual = await recoverMcpProductPreview(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.sessionId !== opened.sessionId || actual.worldGroupId !== reviewed.worldGroupId
    || actual.runtimeSourceHash !== reviewed.packageHash) throw new ProjectCopyError('/source_a68f28ca8d8f2d8883348976', 'The original native preview save could not be verified.')
  return actual
}
