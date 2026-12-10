import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { parseProductProductionBriefV3 } from '../product-production/contracts'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { captureProductPlaythroughBrowserEnvironmentV1 } from '../product-production/playthrough-browser-environment'
import { listCompletedProductBuildPlaythroughsV1, readLatestProductBrowserPerformanceGateV1,
  readLatestProductBuildMainRouteGateV1, readLatestProductMediaRuntimeGateV1,
  readLatestTextAdventureHumanPlaytestGateV1, readLatestTextAdventureHumanVisualReviewGateV1,
  recordProductBuildMainRoutePlaythroughV1, recordTextAdventureHumanPlaytestV1 } from '../product-production/quality-receipts'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { requireMcpProduction } from './production'
import { isMcpProductPlaytestConfirmed, type McpProductPlaytestAttestation } from './production-playtest-attestation'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_product_production_quality']
type Read = McpToolArguments['storyforge_product_production_quality_read']
type Playtest = McpToolArguments['storyforge_product_production_playtest_confirm']

const commonGates = ['browser-performance', 'main-route', 'media-runtime'] as const
const adventureGates = [...commonGates, 'human-playtest', 'human-visual'] as const
const readers = {
  'browser-performance': readLatestProductBrowserPerformanceGateV1,
  'main-route': readLatestProductBuildMainRouteGateV1,
  'media-runtime': readLatestProductMediaRuntimeGateV1,
  'human-playtest': readLatestTextAdventureHumanPlaytestGateV1,
  'human-visual': readLatestTextAdventureHumanVisualReviewGateV1,
}
const changed = () => new McpActionError('conflict', 'Read the current verified receipt for this Build and quality gate.')
const changedPlaytest = () => new McpActionError('conflict', 'Review the current native preview playthrough and its receipts again.')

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
  const native = await readers[input.gate](address).catch(() => { throw changed() })
  if (!native || native.gateReceipt.receiptHash !== input.receiptHash) throw changed()
  const blob = new Blob([native.row.receiptJson], { type: 'application/json;charset=utf-8' })
  const review = { title: production.title, buildNumber: build.buildNumber, buildId: input.buildId, gate: input.gate,
    gateId: native.gateReceipt.gateId, status: native.gateReceipt.status, receiptHash: native.gateReceipt.receiptHash,
    contentHash: await hashMcpFile(blob, signal) }
  return { review, blob, filename: `storyforge-${input.gate}-receipt.json` }
}

async function currentPlaytest(owner: Owner, input: Playtest) {
  const { production, build, address } = await locateBuild(owner, input)
  if (production.status !== 'preview-ready' || production.currentBuildNumber !== build.buildNumber
    || !['preview-ready', 'release-ready'].includes(build.status) || build.releasedProductReleaseId != null
    || build.previewHash !== input.previewHash) throw changedPlaytest()
  const briefRow = await db.productProductionBriefs.where('[productionId+revision]').equals([input.productionId, build.briefRevision]).first()
  if (!briefRow || briefRow.briefHash !== build.briefHash
    || !await assertRecordInScope(owner.scope, 'productProductionBriefs', briefRow, { owner: 'work' })) throw changedPlaytest()
  const brief = parseProductProductionBriefV3(briefRow.briefJson)
  if (brief.intent.productType !== production.productType || await hashProductProductionValueV2(brief) !== briefRow.briefHash
    || brief.qualityProfile !== 'commercial-candidate') throw changedPlaytest()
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
  return { build, production, address, review: { title: production.title, buildNumber: build.buildNumber,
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
  const { build, production, review, address } = await currentPlaytest(owner, input)
  if (canonicalProductProductionJsonV2(review) !== canonicalProductProductionJsonV2(reviewed) ||
    !isMcpProductPlaytestConfirmed(review.review, attestation)) throw changedPlaytest()
  const authority = { operationId, assertMayCommit: async () => {
    await assertWorkspaceCommitAuthority(auth)
    const [latest, currentBuild] = await Promise.all([db.productProductions.get(input.productionId), db.productBuilds.get(input.buildId)])
    if (latest?.stateRevision !== production.stateRevision || latest.currentBuildNumber !== build.buildNumber
      || currentBuild?.stateRevision !== build.stateRevision || currentBuild.previewHash !== build.previewHash) throw changedPlaytest()
  } }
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
