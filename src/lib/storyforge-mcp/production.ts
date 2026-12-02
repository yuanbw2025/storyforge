import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { readProductProductionDetailsV1 } from '../product-production/read-details'
import { evaluateCurrentProductEntryV1, PRODUCT_CATALOG_V1, productCatalogIdForProductionV1 } from '../product/product-catalog'
import type { ProductBuildRecordV1, ProductionProductKindV1, ProductProductionCommandV1, ProductProductionRecordV1, ProductRelease } from '../types'
import { PRODUCTION_PRODUCT_KINDS_V1 } from '../types/product-identity'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'

const PAGE_SIZE = 25

function productEnterable(productType: ProductionProductKindV1) {
  return evaluateCurrentProductEntryV1(productCatalogIdForProductionV1(productType)).enterable
}

export function listMcpProductCatalog() {
  return {
    products: PRODUCT_CATALOG_V1.map(({ id, label, family, status, sourcePolicy }) => ({
      id, label, family, status, sourcePolicy, enterable: evaluateCurrentProductEntryV1(id).enterable,
    })),
  }
}

function productionSummary(row: ProductProductionRecordV1 & { id: number }) {
  return {
    productionId: row.id, productType: row.productType, title: row.title, state: row.status, stateRevision: row.stateRevision,
    briefRevision: row.currentBriefRevision, buildNumber: row.currentBuildNumber,
    currentReleaseId: row.currentProductReleaseId, updatedAt: row.updatedAt,
  }
}

function buildSummary(row: ProductBuildRecordV1) {
  return {
    buildId: row.id, buildNumber: row.buildNumber, briefRevision: row.briefRevision, state: row.status,
    stateRevision: row.stateRevision, planHash: row.planHash || null, previewHash: row.previewHash || null,
    qualityReportHash: row.qualityReportHash || null, terminalReceiptHash: row.rootTerminalReceiptHash,
  }
}

export async function listMcpProductions(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_production_list']) {
  const { listProductProductionRecordsV1 } = await import('../product-production/service')
  const rows = await listProductProductionRecordsV1(owner.scope, args.productType ? [args.productType] : PRODUCTION_PRODUCT_KINDS_V1)
  const selected = rows.filter((row): row is ProductProductionRecordV1 & { id: number } =>
    row.id != null && row.worldId === owner.scope.worldId
    && (args.beforeProductionId === undefined || row.id < args.beforeProductionId) && productEnterable(row.productType))
    .sort((left, right) => right.id - left.id)
  const page = selected.slice(0, PAGE_SIZE)
  return {
    productions: page.map(productionSummary),
    nextBeforeProductionId: selected.length > page.length ? page[page.length - 1]?.id ?? null : null,
  }
}

async function requireMcpProduction(owner: WorkspaceOwnershipResolution, productionId: number) {
  const row = await db.productProductions.get(productionId)
  if (!row?.id || row.worldId !== owner.scope.worldId || !await assertRecordInScope(owner.scope, 'productProductions', row, { owner: 'work' })
    || !productEnterable(row.productType)) throw mcpUnavailable()
  return { ...row, id: row.id }
}

export async function readMcpProduction(owner: WorkspaceOwnershipResolution, productionId: number) {
  const row = await requireMcpProduction(owner, productionId)
  const { production, brief, build, artifactCount, recentCommands, buildHistory } =
    await readProductProductionDetailsV1(owner.scope, productionId, [row.productType])
  return {
    ...productionSummary({ ...production, id: productionId }),
    brief: brief ? { revision: brief.revision, state: brief.status, briefHash: brief.briefHash,
      sourcePlanHash: brief.sourcePlanHash || null, sourceWorldHash: brief.sourceWorldContentHash } : null,
    build: build ? buildSummary(build) : null,
    artifactCount,
    builds: buildHistory.slice(0, 10).map(buildSummary),
    recentCommands: recentCommands.map(command => ({
      commandId: command.commandId, type: command.type, state: command.status, errorCode: command.errorCode,
    })),
  }
}

export async function checkMcpProductionRevision(
  owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_production_control'],
) {
  const row = await requireMcpProduction(owner, args.productionId)
  if (row.stateRevision !== args.expectedStateRevision) {
    throw new McpActionError('conflict', 'Read the current production state before requesting this change.')
  }
  return row
}

export async function readMcpProductionControl(
  owner: WorkspaceOwnershipResolution, productionId: number, operationId: string,
): Promise<McpResult | undefined> {
  const row = await requireMcpProduction(owner, productionId)
  const command = await db.productProductionCommands.where('[productionId+commandId]').equals([productionId, operationId]).first()
  if (!command || command.worldId !== owner.scope.worldId
    || !await assertRecordInScope(owner.scope, 'productProductionCommands', command, { owner: 'work' })) return undefined
  if (command.status !== 'succeeded' && command.status !== 'failed') return undefined
  return {
    state: command.status === 'succeeded' ? 'committed' : 'conflict', operationId,
    result: { ...productionSummary(row), nativeCommandId: command.commandId, action: command.type, errorCode: command.errorCode },
  }
}

export async function controlMcpProduction(
  auth: McpAuthorization, owner: WorkspaceOwnershipResolution, operationId: string,
  args: McpToolArguments['storyforge_product_production_control'],
): Promise<McpResult> {
  await checkMcpProductionRevision(owner, args)
  const base = { commandId: operationId, expectedStateRevision: args.expectedStateRevision }
  let command: ProductProductionCommandV1
  switch (args.action) {
    case 'pause': command = { ...base, type: 'pause', reason: '作者确认 MCP 暂停制作' }; break
    case 'stop': command = { ...base, type: 'stop', retention: 'keep-build' }; break
    case 'archive': command = { ...base, type: 'archive', reason: '作者确认 MCP 归档制作，保留 Build、Release、回执与存档引用' }; break
    case 'restore': command = { ...base, type: 'restore' }; break
  }
  const { executeProductProductionCommand } = await import('../product-production/commands')
  await executeProductProductionCommand({
    scope: owner.scope, productionId: args.productionId, command, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
  })
  const result = await readMcpProductionControl(owner, args.productionId, operationId)
  if (!result) throw new Error('The native product command receipt could not be verified.')
  return result
}

function releaseSummary(release: ProductRelease & { id: number }) {
  return {
    releaseId: release.id, releaseHash: release.contentHash, productType: release.productType, label: release.label,
    version: release.version, releasedAt: release.createdAt, canExport: !release.distributionProvenance,
  }
}

export async function listMcpProductReleases(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_release_list']) {
  const rows = await readOwnedRows<ProductRelease>(owner.scope, 'productReleases', { owner: 'work' })
  const selected = rows.filter((release): release is ProductRelease & { id: number } =>
    release.id != null && release.worldId === owner.scope.worldId && (args.beforeReleaseId === undefined || release.id < args.beforeReleaseId)
    && (!args.productType || args.productType === release.productType) && productEnterable(release.productType))
    .sort((left, right) => right.id - left.id)
  const page = selected.slice(0, PAGE_SIZE)
  return {
    releases: page.map(releaseSummary),
    nextBeforeReleaseId: selected.length > page.length ? page[page.length - 1]?.id ?? null : null,
  }
}

export async function checkMcpProductRelease(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_release_export']) {
  const row = await db.productReleases.get(args.releaseId)
  if (!row?.id || row.worldId !== owner.scope.worldId || !await assertRecordInScope(owner.scope, 'productReleases', row, { owner: 'work' })
    || row.distributionProvenance || !productEnterable(row.productType)) throw mcpUnavailable()
  if (row.contentHash !== args.releaseHash) throw new McpActionError('conflict', 'The product release hash does not match the selected version.')
  return { ...row, id: row.id }
}

export async function exportMcpProductRelease(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_product_release_export']) {
  const release = await checkMcpProductRelease(owner, args)
  const { exportProductDistributionBundleV2 } = await import('../product-platform/distribution-bundle')
  const bundle = await exportProductDistributionBundleV2({ scope: owner.scope, productReleaseId: release.id })
  if (bundle.productRelease.contentHash !== release.contentHash) {
    throw new McpActionError('conflict', 'The native distribution bundle no longer matches the approved product version.')
  }
  return {
    release: releaseSummary(release), bundleHash: bundle.bundleHash, filename: release.productionKey + '.game.json',
    blob: new Blob([JSON.stringify(bundle)], { type: 'application/json' }),
  }
}
