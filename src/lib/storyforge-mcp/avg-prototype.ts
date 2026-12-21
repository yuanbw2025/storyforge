import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { avgRuntimeStage } from '../avg/executable-module'
import { readAvgPrototypeBrowserEnvironmentV1, scanAvgPrototypeMediaV1 } from '../avg/prototype-media-scan'
import { classifyAvgAuthorPrototypeBriefV1 } from '../avg/prototype-contract'
import { assertAvgPrototypeBuildWriteEnabledV1 } from '../avg/prototype-write-guard'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { listCompletedProductBuildPlaythroughsV1, readLatestProductBuildMainRouteGateV1, readLatestProductMediaRuntimeGateV1,
  recordProductBuildMainRoutePlaythroughV1, type VerifiedProductMainRoutePlaythroughGateV1,
  type VerifiedProductMediaRuntimeGateV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { requireOwnedAvgBuild } from './avg-assembly-input'
import { readMcpAvgAssemblyPreview } from './avg-assembly-preview'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_avg_authoring_prototype_evidence']
type Route = McpToolArguments['storyforge_avg_authoring_prototype_route_confirm']

function routeReceipt(value: VerifiedProductMainRoutePlaythroughGateV1) {
  return { receiptHash: value.gateReceipt.receiptHash, status: value.gateReceipt.status, endingKey: value.evidence.endingKey,
    choiceCount: value.evidence.choiceCount, eventStreamHash: value.evidence.eventStreamHash }
}

function mediaReceipt(value: VerifiedProductMediaRuntimeGateV1) {
  return { receiptHash: value.gateReceipt.receiptHash, status: value.gateReceipt.status, assetCount: value.evidence.assets.length,
    failures: value.evidence.assets.filter(asset => asset.status !== 'decoded' || asset.policyFailures.length > 0)
      .map(asset => ({ assetKey: asset.assetKey, failureCode: asset.failureCode, policyFailures: asset.policyFailures })) }
}

async function readPrototype(owner: Owner, input: Preview, write = false) {
  const current = await readMcpAvgAssemblyPreview(owner, input)
  const { build } = current
  const row = await db.productProductionBriefs.where('[productionId+revision]').equals([build.productionId, build.briefRevision]).first()
  if (!row || row.briefHash !== build.briefHash || !await assertRecordInScope(owner.scope, 'productProductionBriefs', row, { owner: 'work' })) throw mcpUnavailable()
  const brief = parseProductProductionBriefV3(row.briefJson)
  if (!classifyAvgAuthorPrototypeBriefV1(brief)) throw mcpUnavailable()
  if (write) {
    if (!['preview-ready', 'release-ready'].includes(build.status)) throw new McpActionError('conflict', new ProjectCopyText('/source_9edfa7d493e589cae8fb0543', 'Select the current frozen AVG prototype awaiting review.'))
    await assertAvgPrototypeBuildWriteEnabledV1(owner.scope, input.buildId, brief)
  }
  const assetCount = avgRuntimeStage(current.verified.runtimePackage)?.assets.length ?? 0
  return { current, prototype: { buildNumber: build.buildNumber, previewHash: build.previewHash, assetCount } }
}

export async function readMcpAvgPrototypeEvidence(owner: Owner, input: Preview) {
  const { prototype } = await readPrototype(owner, input)
  const address = { scope: owner.scope, productBuildId: input.buildId }
  const [playthroughs, route, media] = await Promise.all([listCompletedProductBuildPlaythroughsV1(address),
    readLatestProductBuildMainRouteGateV1(address), readLatestProductMediaRuntimeGateV1(address)])
  return { buildId: input.buildId, ...prototype, playthroughs: playthroughs.filter(row => row.sessionKind === 'avg'),
    route: route ? routeReceipt(route) : null, media: media ? mediaReceipt(media) : null }
}

export async function previewMcpAvgPrototypeRoute(owner: Owner, input: Route) {
  const { current, prototype } = await readPrototype(owner, input, true)
  const sessions = await listCompletedProductBuildPlaythroughsV1({ scope: owner.scope, productBuildId: input.buildId })
  const route = sessions.find(session => session.sessionKind === 'avg' && session.sessionId === input.sessionId)
  if (!route || route.eventStreamHash !== input.eventStreamHash) throw new McpActionError('conflict', new ProjectCopyText('/source_d8ca76d8b7c108bd10341747', 'Select an exact completed native AVG playtest of this preview.'))
  return { review: { ...current.review, prototype: { ...prototype, route: { sessionId: route.sessionId, endingKey: route.endingKey, choiceCount: route.choiceCount } } } }
}

export async function previewMcpAvgPrototypeMedia(owner: Owner, input: Preview) {
  const { current, prototype } = await readPrototype(owner, input, true)
  return { review: { ...current.review, prototype } }
}

export async function recoverMcpAvgPrototypeRoute(owner: Owner, productionId: number, buildId: number, operationId: string) {
  await requireOwnedAvgBuild(owner, productionId, buildId)
  const current = await readLatestProductBuildMainRouteGateV1({ scope: owner.scope, productBuildId: buildId, authorOperationId: operationId })
  return current ? { buildId, ...routeReceipt(current) } : undefined
}

export async function recoverMcpAvgPrototypeMedia(owner: Owner, productionId: number, buildId: number, operationId: string) {
  await requireOwnedAvgBuild(owner, productionId, buildId)
  const current = await readLatestProductMediaRuntimeGateV1({ scope: owner.scope, productBuildId: buildId, authorOperationId: operationId })
  return current ? { buildId, ...mediaReceipt(current) } : undefined
}

export async function confirmMcpAvgPrototypeRoute(owner: Owner, auth: McpAuthorization, input: Route, operationId: string) {
  await previewMcpAvgPrototypeRoute(owner, input)
  const native = await recordProductBuildMainRoutePlaythroughV1({ scope: owner.scope, productBuildId: input.buildId,
    productRuntimeSessionId: input.sessionId, expectedReviewedStreamHash: input.eventStreamHash,
    authorConfirmation: 'author-confirmed-main-route', environment: readAvgPrototypeBrowserEnvironmentV1() },
  { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const actual = await recoverMcpAvgPrototypeRoute(await readAuthorizedWorkspace(auth), input.productionId, input.buildId, operationId)
  if (!actual || actual.receiptHash !== native.gateReceipt.receiptHash) throw new ProjectCopyError('/source_b7a750ee6cc821cc28fc46ff', 'The exact AVG playthrough review could not be verified.')
  return actual
}

export async function verifyMcpAvgPrototypeMedia(owner: Owner, auth: McpAuthorization, input: Preview, operationId: string) {
  const { review } = await previewMcpAvgPrototypeMedia(owner, input)
  const native = await scanAvgPrototypeMediaV1({ scope: owner.scope, buildId: input.buildId, expectedPreviewHash: input.previewHash,
    environment: readAvgPrototypeBrowserEnvironmentV1(), signal: auth.signal }, { operationId, assertMayCommit: () => assertWorkspaceCommitAuthority(auth) })
  const authorized = await readAuthorizedWorkspace(auth)
  if (!native && review.prototype.assetCount === 0) return { state: 'completed' as const, result: { buildId: input.buildId, assetCount: 0 } }
  const actual = await recoverMcpAvgPrototypeMedia(authorized, input.productionId, input.buildId, operationId)
  if (!native || !actual || actual.receiptHash !== native.gateReceipt.receiptHash) throw new ProjectCopyError('/source_53e90d55d6fb4ca5b9c7bf31', 'The exact AVG media verification could not be verified.')
  return { state: 'committed' as const, result: actual }
}
