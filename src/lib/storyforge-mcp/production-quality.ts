import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { avgRuntimeStage } from '../avg/executable-module'
import { db } from '../db/schema'
import { PRODUCT_BROWSER_PERFORMANCE_POLICY_V1 } from '../product-production/browser-performance'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import type { InAppBrowserPerformanceLabProgressV1 } from '../product-production/in-app-browser-performance-lab'
import { captureProductPlaythroughBrowserEnvironmentV1 } from '../product-production/playthrough-browser-environment'
import { verifyProductBuildPreviewManifest } from '../product-production/preview-manifest'
import { ProductMediaRuntimeReceiptChangedV1, listCompletedProductBuildPlaythroughsV1, readLatestProductBrowserPerformanceGateV1,
  readLatestProductBuildMainRouteGateV1, readLatestProductMediaRuntimeGateV1,
  readLatestTextAdventureHumanPlaytestGateV1, readLatestTextAdventureHumanVisualReviewGateV1,
  recordProductBrowserPerformanceMeasurementV1, recordProductBuildMainRoutePlaythroughV1,
  recordProductMediaRuntimeMeasurementV1, recordTextAdventureHumanPlaytestV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { requireMcpProduction } from './production'
import { isMcpProductPlaytestConfirmed, type McpProductPlaytestAttestation } from './production-playtest-attestation'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_product_production_quality']
type Read = McpToolArguments['storyforge_product_production_quality_read']
type Playtest = McpToolArguments['storyforge_product_production_playtest_confirm']
type Performance = McpToolArguments['storyforge_product_production_performance_start']
type Media = McpToolArguments['storyforge_product_production_media_verify']

const commonGates = ['browser-performance', 'main-route', 'media-runtime'] as const
const adventureGates = [...commonGates, 'human-playtest', 'human-visual'] as const
const readers = {
  'browser-performance': readLatestProductBrowserPerformanceGateV1,
  'main-route': readLatestProductBuildMainRouteGateV1,
  'media-runtime': readLatestProductMediaRuntimeGateV1,
  'human-playtest': readLatestTextAdventureHumanPlaytestGateV1,
  'human-visual': readLatestTextAdventureHumanVisualReviewGateV1,
}
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_467f6bb714afa62fcfd54732', 'Read the current verified receipt for this Build and quality gate.'))
const changedPlaytest = () => new McpActionError('conflict', new ProjectCopyText('/source_dd8385a199820987c9942be6', 'Review the current native preview playthrough and its receipts again.'))
const changedPerformance = () => new McpActionError('conflict', new ProjectCopyText('/source_98e839413b35b3da234f24eb', 'Review the current commercial preview and browser performance gate again.'))
const changedMedia = () => new McpActionError('conflict', new ProjectCopyText('/source_c501fb8289b758f096c57abf', 'Review the current frozen preview media and its technical quality receipt again.'))

async function locateBuild(owner: Owner, { productionId, buildId }: Target) {
  const [production, build] = await Promise.all([requireMcpProduction(owner, productionId), db.productBuilds.get(buildId)])
  if (build?.productionId !== productionId || !await assertRecordInScope(owner.scope, 'productBuilds', build, { owner: 'work' })) throw mcpUnavailable()
  return { production, build, address: { scope: owner.scope, productBuildId: buildId },
    gates: production.productType === 'text-adventure' ? adventureGates : commonGates }
}

export async function listMcpProductionQuality(owner: Owner, input: Target) {
  const { production, build, address, gates } = await locateBuild(owner, input)
  const [receipts, routes] = await Promise.all([
    Promise.allSettled(gates.map(gate => readers[gate](address))),
    listCompletedProductBuildPlaythroughsV1(address).catch(() => null),
  ])
  const offset = input.playthroughOffset ?? 0
  const playthroughs = routes?.filter(route => route.sessionKind === production.productType) ?? []
  const page = playthroughs.slice(offset, offset + 25)
  return { productionId: input.productionId, buildId: input.buildId, buildNumber: build.buildNumber, buildStatus: build.status,
    previewHash: build.previewHash, packageHash: build.packageHash, productType: production.productType,
    gates: receipts.map((result, index) => {
      const gate = gates[index]!
      if (result.status === 'rejected') return { gate, state: 'unverified' }
      const receipt = result.value?.gateReceipt
      return receipt ? { gate, state: receipt.status, gateId: receipt.gateId, receiptHash: receipt.receiptHash }
        : { gate, state: 'missing' }
    }),
    playthroughs: page, playthroughState: routes ? 'available' : 'unverified',
    nextPlaythroughOffset: offset + page.length < playthroughs.length ? offset + page.length : null }
}

export async function readMcpProductionQualityReceipt(owner: Owner, input: Read, signal: AbortSignal) {
  const { production, build, address, gates } = await locateBuild(owner, input)
  if (!gates.some(gate => gate === input.gate)) throw mcpUnavailable()
  const native = await (input.gate === 'media-runtime'
    ? readLatestProductMediaRuntimeGateV1({ ...address, receiptHash: input.receiptHash })
    : readers[input.gate](address)).catch(() => { throw changed() })
  if (!native || native.gateReceipt.receiptHash !== input.receiptHash) throw changed()
  const blob = new Blob([native.row.receiptJson], { type: 'application/json;charset=utf-8' })
  const review = { title: production.title, buildNumber: build.buildNumber, buildId: input.buildId, gate: input.gate,
    gateId: native.gateReceipt.gateId, status: native.gateReceipt.status, receiptHash: native.gateReceipt.receiptHash,
    contentHash: await hashMcpFile(blob, signal) }
  return { review, blob, filename: `storyforge-${input.gate}-receipt.json` }
}

async function currentCommercialPreview(owner: Owner, input: Target & { previewHash: string }, conflict: () => McpActionError) {
  const { production, build, address } = await locateBuild(owner, input)
  if (production.status !== 'preview-ready' || production.currentBuildNumber !== build.buildNumber
    || !['preview-ready', 'release-ready'].includes(build.status) || build.releasedProductReleaseId != null
    || build.previewHash !== input.previewHash) throw conflict()
  const briefRow = await db.productProductionBriefs.where('[productionId+revision]').equals([input.productionId, build.briefRevision]).first()
  if (!briefRow || briefRow.briefHash !== build.briefHash
    || !await assertRecordInScope(owner.scope, 'productProductionBriefs', briefRow, { owner: 'work' })) throw conflict()
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (brief.intent.productType !== production.productType || await hashProductProductionValueV2(brief) !== briefRow.briefHash
    || brief.qualityProfile !== 'commercial-candidate') throw conflict()
  return { production, build, address, brief }
}

async function currentMedia(owner: Owner, input: Media) {
  const { production, build, address } = await currentCommercialPreview(owner, input, changedMedia)
  if (production.productType !== 'text-adventure' && production.productType !== 'avg') throw mcpUnavailable()
  const preview = await verifyProductBuildPreviewManifest(build.previewManifestJson).catch(() => { throw changedMedia() })
  if (preview.runtimePackage.version !== 1 || preview.previewHash !== build.previewHash
    || preview.packageHash !== build.packageHash || preview.packageHash !== input.packageHash) throw changedMedia()
  const assetCount = avgRuntimeStage(preview.runtimePackage)?.assets.length ?? 0
  if (!assetCount) throw new McpActionError('not_available', new ProjectCopyText('/source_8e94e6f16788d14fb6561355', 'This Build has no frozen media catalog to verify.'))
  const prior = await readLatestProductMediaRuntimeGateV1(address)
  return { address, preview, review: { title: production.title, buildId: input.buildId, buildNumber: build.buildNumber,
    productionRevision: production.stateRevision, buildRevision: build.stateRevision, previewHash: preview.previewHash,
    packageHash: preview.packageHash, assetCount, previousReceiptHash: prior?.gateReceipt.receiptHash ?? null } }
}

export async function previewMcpProductionMedia(owner: Owner, input: Media) {
  return (await currentMedia(owner, input)).review
}

export type McpProductionMediaReview = Awaited<ReturnType<typeof previewMcpProductionMedia>>

export async function recoverMcpProductionMedia(owner: Owner, input: Target, operationId: string) {
  const { address } = await locateBuild(owner, input)
  const native = await readLatestProductMediaRuntimeGateV1({ ...address, authorOperationId: operationId })
  if (!native) return undefined
  const failingAssetCount = native.evidence.assets.filter(asset => asset.status === 'failed' || asset.policyFailures.length).length
  return { productionId: input.productionId, buildId: input.buildId, gate: 'media-runtime',
    receiptHash: native.gateReceipt.receiptHash, status: native.gateReceipt.status,
    assetCount: native.evidence.assets.length, failingAssetCount }
}

export async function verifyMcpProductionMedia(owner: Owner, auth: McpAuthorization, input: Media,
  reviewed: McpProductionMediaReview, operationId: string, onProgress: (completed: number, total: number) => void) {
  const { review, address, preview } = await currentMedia(owner, input)
  if (canonicalProductProductionJsonV2(review) !== canonicalProductProductionJsonV2(reviewed)) throw changedMedia()
  const { scanProductBuildMediaRuntimeV1 } = await import('../product-production/media-runtime-scan')
  const measurement = await scanProductBuildMediaRuntimeV1({ ...address, preview, signal: auth.signal, onProgress,
    environment: captureProductPlaythroughBrowserEnvironmentV1() })
  if (!measurement) throw changedMedia()
  const native = await recordProductMediaRuntimeMeasurementV1({ ...address, measurement, signal: auth.signal,
    expectedPriorReceiptHash: review.previousReceiptHash }, previewAuthority(auth, operationId, input, review, changedMedia))
    .catch(error => {
      if (error instanceof ProductMediaRuntimeReceiptChangedV1) throw changedMedia()
      throw error
    })
  const actual = await recoverMcpProductionMedia(await readAuthorizedWorkspace(auth), input, operationId)
  if (actual?.receiptHash !== native.gateReceipt.receiptHash) throw changedMedia()
  return actual
}

function previewAuthority(auth: McpAuthorization, operationId: string, input: Target,
  reviewed: { productionRevision: number; buildRevision: number; buildNumber: number; previewHash: string },
  conflict: () => McpActionError) {
  return { operationId, assertMayCommit: async () => {
    await assertWorkspaceCommitAuthority(auth)
    const [production, build] = await Promise.all([db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId)])
    if (production?.stateRevision !== reviewed.productionRevision || production.currentBuildNumber !== reviewed.buildNumber
      || build?.stateRevision !== reviewed.buildRevision || build.previewHash !== reviewed.previewHash) throw conflict()
  } }
}

async function currentPlaytest(owner: Owner, input: Playtest) {
  const { production, build, address, brief } = await currentCommercialPreview(owner, input, changedPlaytest)
  const isAdventure = production.productType === 'text-adventure'
  if (isAdventure !== (input.review.kind === 'adventure-human')) throw mcpUnavailable()
  const [routes, main, human] = await Promise.all([listCompletedProductBuildPlaythroughsV1(address),
    readLatestProductBuildMainRouteGateV1(address), isAdventure ? readLatestTextAdventureHumanPlaytestGateV1(address) : null])
  const route = routes.find(item => item.sessionId === input.sessionId && item.sessionKind === production.productType)
  if (!route || route.eventStreamHash !== input.eventStreamHash) throw changedPlaytest()
  const review = input.review
  if (review.kind === 'main-route' && main) throw changedPlaytest()
  if (review.kind === 'adventure-human' && human?.evidence.sessions.some(item =>
    item.eventStreamHash === input.eventStreamHash && item.participantRole !== review.participantRole)) throw changedPlaytest()
  return { address, review: { title: production.title, buildNumber: build.buildNumber,
    buildRevision: build.stateRevision, productionRevision: production.stateRevision,
    buildId: input.buildId, previewHash: build.previewHash, review, route, targetPlayMinutes: brief.scale.targetPlayMinutes,
    previousHumanReceiptHash: human?.gateReceipt.receiptHash ?? null, previousMainReceiptHash: main?.gateReceipt.receiptHash ?? null } }
}

export async function previewMcpProductionPlaytest(owner: Owner, input: Playtest) {
  return (await currentPlaytest(owner, input)).review
}

export type McpProductPlaytestReview = Awaited<ReturnType<typeof previewMcpProductionPlaytest>>

export async function recoverMcpProductionPlaytest(owner: Owner, input: Target, operationId: string) {
  const { production, address } = await locateBuild(owner, input)
  const exact = { ...address, authorOperationId: operationId }
  const main = await readLatestProductBuildMainRouteGateV1(exact)
  const identity = { productionId: input.productionId, buildId: input.buildId }
  if (production.productType === 'text-adventure') {
    const human = await readLatestTextAdventureHumanPlaytestGateV1(exact)
    if (!human) return undefined
    return { ...identity, gate: 'human-playtest', status: human.gateReceipt.status, receiptHash: human.gateReceipt.receiptHash,
      mainRouteReceiptHash: main?.gateReceipt.receiptHash ?? null,
      authorSessionEvidenceHash: human.evidence.authorSessionEvidenceHash, independentPlayerSessionEvidenceHash: human.evidence.independentPlayerSessionEvidenceHash }
  }
  return main ? { ...identity, gate: 'main-route', status: main.gateReceipt.status, receiptHash: main.gateReceipt.receiptHash,
    endingKey: main.evidence.endingKey, choiceCount: main.evidence.choiceCount } : undefined
}

export async function confirmMcpProductionPlaytest(owner: Owner, auth: McpAuthorization, input: Playtest,
  reviewed: McpProductPlaytestReview, attestation: McpProductPlaytestAttestation, operationId: string) {
  const { review, address } = await currentPlaytest(owner, input)
  if (canonicalProductProductionJsonV2(review) !== canonicalProductProductionJsonV2(reviewed) ||
    !isMcpProductPlaytestConfirmed(review.review, attestation)) throw changedPlaytest()
  const authority = previewAuthority(auth, operationId, input, review, changedPlaytest)
  const record = { ...address, productRuntimeSessionId: input.sessionId, expectedReviewedStreamHash: input.eventStreamHash,
    environment: captureProductPlaythroughBrowserEnvironmentV1() }
  const decision = review.review
  const native = decision.kind === 'main-route'
    ? await recordProductBuildMainRoutePlaythroughV1({ ...record, expectedPriorReceiptHash: review.previousMainReceiptHash,
      authorConfirmation: 'author-confirmed-main-route' }, authority)
    : await recordTextAdventureHumanPlaytestV1({ ...record, expectedPriorReceiptHash: review.previousHumanReceiptHash,
      confirmMainRoute: decision.participantRole === 'author', participantRole: decision.participantRole,
      participantDeclaration: decision.participantRole === 'author' ? 'author-self-attestation' : 'not-involved-in-production',
      participantLabel: attestation.participantLabel, assessment: attestation.assessment }, authority)
  const actual = await recoverMcpProductionPlaytest(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.receiptHash !== native.gateReceipt.receiptHash) throw changedPlaytest()
  return actual
}

async function currentPerformance(owner: Owner, input: Performance) {
  const { production, build, address } = await currentCommercialPreview(owner, input, changedPerformance)
  const prior = await readLatestProductBrowserPerformanceGateV1(address)
  if (build.status !== 'preview-ready' || prior?.gateReceipt.status === 'passed') throw changedPerformance()
  return { address, review: { title: production.title, buildNumber: build.buildNumber, buildId: input.buildId,
    productionRevision: production.stateRevision, buildRevision: build.stateRevision, previewHash: build.previewHash,
    previousReceiptHash: prior?.gateReceipt.receiptHash ?? null, durationMs: PRODUCT_BROWSER_PERFORMANCE_POLICY_V1.minimumLongRunDurationMs } }
}

export async function previewMcpProductionPerformance(owner: Owner, input: Performance) {
  return (await currentPerformance(owner, input)).review
}

export type McpProductionPerformanceReview = Awaited<ReturnType<typeof previewMcpProductionPerformance>>

export async function recoverMcpProductionPerformance(owner: Owner, input: Target, operationId: string) {
  const { address } = await locateBuild(owner, input)
  const native = await readLatestProductBrowserPerformanceGateV1({ ...address, authorOperationId: operationId })
  if (!native) return undefined
  return { productionId: input.productionId, buildId: input.buildId, receiptHash: native.gateReceipt.receiptHash,
    status: native.gateReceipt.status, summary: native.evidence.receipt }
}

export async function runMcpProductionPerformance(owner: Owner, auth: McpAuthorization, input: Performance,
  reviewed: McpProductionPerformanceReview, operationId: string, host: HTMLElement,
  onProgress: (progress: InAppBrowserPerformanceLabProgressV1) => void): Promise<McpResult> {
  const { review, address } = await currentPerformance(owner, input)
  if (!host.isConnected || canonicalProductProductionJsonV2(review) !== canonicalProductProductionJsonV2(reviewed)) throw changedPerformance()
  const { ProductBrowserPerformanceLabBusy, runInAppBrowserPerformanceLabV1 } = await import('../product-production/in-app-browser-performance-lab')
  const measurement = await runInAppBrowserPerformanceLabV1({ ...address, host, signal: auth.signal, onProgress }).catch(error => {
    if (auth.signal.aborted) throw error
    if (error instanceof ProductBrowserPerformanceLabBusy) throw new McpActionError('conflict', new ProjectCopyText('/source_2d4721428aa960167039d501', 'This Build already has an active browser performance lab.'))
    return undefined
  })
  if (!measurement) return { state: 'failed', message: 'The native browser measurement ended before a quality receipt was saved.' }
  const native = await recordProductBrowserPerformanceMeasurementV1({ ...address, measurement, expectedPriorReceiptHash: review.previousReceiptHash },
    previewAuthority(auth, operationId, input, review, changedPerformance))
  const actual = await recoverMcpProductionPerformance(await readAuthorizedWorkspace(auth), input, operationId)
  if (!actual || actual.receiptHash !== native.gateReceipt.receiptHash) throw changedPerformance()
  return { state: 'committed', result: actual }
}
