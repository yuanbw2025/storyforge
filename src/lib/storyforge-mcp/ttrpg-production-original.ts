import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { executeProductProductionCommand } from '../product-production/commands'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import { captureProductProductionOriginalResponseV1, inspectProductProductionOriginalCaptureSourceV1,
  inspectProductProductionOriginalLocalRequestV1, readProductProductionOriginalLocalReceiptV1,
  supportsProductProductionLocalRequestV1 } from '../product-production/local-request'
import { readProductProductionCapturedResponseForAuthorV1, readProductProductionOriginalCaptureResultV1 } from '../product-production/local-response-capture'
import { prepareProductProductionOriginalResponseBookingV1 } from '../product-production/original-response-booking'
import { readProductProductionRecoveryTaskKeyV1 } from '../product-production/recovery-policy'
import { readProductProductionDetailsV1, readProductProductionProgressV1 } from '../product-production/service'
import { readTtrpgOpenOriginalResponseDraftV1, ttrpgOpenOriginalBookingSummaryV1,
  type TtrpgOpenOriginalResponseOwnerV1 } from '../ttrpg/open-original-response-review-service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpProductCommand, requireMcpProduction } from './production'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Target = McpToolArguments['storyforge_ttrpg_production_original_options']
type Retain = McpToolArguments['storyforge_ttrpg_production_original_retain']
type Book = McpToolArguments['storyforge_ttrpg_production_original_book']
type Read = McpToolArguments['storyforge_ttrpg_production_original_read']
type Query = McpToolArguments['storyforge_ttrpg_production_original_query']
type CaptureResult = Awaited<ReturnType<typeof captureProductProductionOriginalResponseV1>>
export type McpTtrpgOriginalCapture = Pick<TtrpgOpenOriginalResponseOwnerV1, 'taskKey' | 'runId' | 'attempt'>
export type McpTtrpgOriginalReview = McpTtrpgOriginalCapture & {
  kind: 'retain' | 'book' | 'query' | Read['view']; buildNumber: number; title: string; model: string; requestHash?: string;
  proof?: { runId: number; hash: string }; disposition?: Book['disposition']; usage?: unknown;
  authorizationBlocked?: boolean
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_2ac861148d2d276717a150a1', 'Read the current failed tabletop request and its exact retained evidence again.'))

export async function prepareMcpTtrpgOriginalQuery(owner: Owner, input: Query) {
  const production = await requireMcpProduction(owner, input.productionId)
  if (production.productType !== 'ttrpg' || !supportsProductProductionLocalRequestV1(input.taskKey)) throw mcpUnavailable()
  const progress = await readProductProductionProgressV1({ scope: owner.scope, productionId: input.productionId })
  const task = progress.tasks.find(task => task.taskKey === input.taskKey)
  if (progress.buildId !== input.buildId || task?.runId !== input.runId || task.attempt !== input.attempt) throw changed()
  const { taskKey, runId, attempt, productionId, buildId } = input
  const query = { scope: owner.scope, taskKey, runId, attempt, productionId, buildId }
  const binding = await inspectProductProductionOriginalLocalRequestV1(query)
  const review: McpTtrpgOriginalReview = { kind: 'query', taskKey, runId, attempt, title: production.title, buildNumber: progress.buildNumber,
    model: binding?.model ?? '', ...(binding ? { requestHash: binding.requestHash } : {}) }
  return { query, review }
}

export async function queryMcpTtrpgOriginal(owner: Owner, auth: McpAuthorization, input: Query, approved: McpTtrpgOriginalReview) {
  const { query, review } = await prepareMcpTtrpgOriginalQuery(owner, input)
  if (canonicalProductProductionJsonV2(approved) !== canonicalProductProductionJsonV2(review)) throw changed()
  await readAuthorizedWorkspace(auth)
  const result = await readProductProductionOriginalLocalReceiptV1({ ...query, expectedRequestHash: review.requestHash ?? null })
  await readAuthorizedWorkspace(auth)
  return result
}

async function readOriginalTarget(owner: Owner, input: Target) {
  const production = await requireMcpProduction(owner, input.productionId)
  if (production.productType !== 'ttrpg') throw mcpUnavailable()
  const details = await readProductProductionDetailsV1(owner.scope, input.productionId, ['ttrpg'])
  const { build } = details
  if (!build || build.id !== input.buildId || build.status !== 'recovery-required' || details.production.status !== 'producing') throw changed()
  const taskKey = readProductProductionRecoveryTaskKeyV1(build.failureJson)
  if (!taskKey || !supportsProductProductionLocalRequestV1(taskKey)) throw mcpUnavailable()
  const { failureProvenance } = JSON.parse(build.failureJson) as { failureProvenance?: { runId: number; attempt: number } }
  if (!failureProvenance || !Number.isSafeInteger(failureProvenance.runId) || failureProvenance.runId < 1
    || !Number.isSafeInteger(failureProvenance.attempt) || failureProvenance.attempt < 1) throw changed()
  const capture: McpTtrpgOriginalCapture = { taskKey, runId: failureProvenance.runId, attempt: failureProvenance.attempt }
  const nativeOwner = { scope: owner.scope, productionId: input.productionId, buildId: input.buildId,
    controlEpoch: build.controlEpoch, planHash: build.planHash, ...capture }
  const inspected = await inspectProductProductionOriginalCaptureSourceV1(nativeOwner).catch(() => { throw mcpUnavailable() })
  const recoveryHash = await hashProductProductionValueV2({ productionRevision: details.production.stateRevision, build,
    originalRequest: inspected.requestArtifactHash, originalProjection: inspected.originalProjectionHash })
  const identity = { ...capture, buildNumber: build.buildNumber, title: details.production.title, model: inspected.original.request.model }
  return { details, nativeOwner, identity, recoveryHash }
}

function captureSummary({ runId, receiptHash, originalRunId, rawResponseHash, usage, model, ackStatus, modelCalls }: CaptureResult) {
  return { captureRunId: runId, captureReceiptHash: receiptHash, originalRunId, rawResponseHash, usage, model, ackStatus, modelCalls }
}

export async function readMcpTtrpgOriginalOptions(owner: Owner, input: Target) {
  const { identity, recoveryHash, nativeOwner, details } = await readOriginalTarget(owner, input)
  const retained = await readProductProductionOriginalCaptureResultV1(nativeOwner)
  const booking = ttrpgOpenOriginalBookingSummaryV1(details, nativeOwner)
  return { productionId: input.productionId, buildId: input.buildId, ...identity, recoveryHash,
    retained: retained ? captureSummary(retained) : null, booking,
    authorRevisionAvailable: booking?.blocked === false }
}

export async function prepareMcpTtrpgOriginalRetain(owner: Owner, input: Retain) {
  const target = await readOriginalTarget(owner, input)
  if (target.recoveryHash !== input.recoveryHash) throw changed()
  const review: McpTtrpgOriginalReview = { ...target.identity, kind: 'retain' }
  return { ...target, review }
}

export async function retainMcpTtrpgOriginal(owner: Owner, auth: McpAuthorization, input: Retain, operationId: string) {
  const proof = await prepareMcpTtrpgOriginalRetain(owner, input)
  const native = await captureProductProductionOriginalResponseV1({ ...proof.nativeOwner,
    confirmation: 'retain-original-complete-response-without-inference-v1',
    assertCommitAuthority: transaction => {
      if (transaction) guardMcpTransaction(auth, transaction)
      return assertWorkspaceCommitAuthority(auth, transaction)
    } })
  await readAuthorizedWorkspace(auth)
  return { state: 'committed' as const, operationId, result: captureSummary(native) }
}

export async function recoverMcpTtrpgOriginalCapture(owner: Owner, input: Target, capture: McpTtrpgOriginalCapture, operationId: string): Promise<McpResult | undefined> {
  const production = await requireMcpProduction(owner, input.productionId)
  if (production.productType !== 'ttrpg') return undefined
  const result = await readProductProductionOriginalCaptureResultV1({ scope: owner.scope, ...input, ...capture })
  if (result) return { state: 'committed', operationId, result: captureSummary(result) }
  return undefined
}

export async function prepareMcpTtrpgOriginalBook(owner: Owner, input: Book, commandId = 'mcp-review') {
  const { nativeOwner, identity, details, recoveryHash } = await readOriginalTarget(owner, input)
  if (recoveryHash !== input.recoveryHash) throw changed()
  const retained = await readProductProductionOriginalCaptureResultV1(nativeOwner)
  if (!retained || retained.runId !== input.captureRunId || retained.receiptHash !== input.captureReceiptHash) throw changed()
  const command = { type: 'book-original-response' as const, commandId, expectedStateRevision: details.production.stateRevision,
    buildNumber: identity.buildNumber, controlEpoch: nativeOwner.controlEpoch, planHash: nativeOwner.planHash,
    taskKey: identity.taskKey, originalRunId: identity.runId, originalAttempt: identity.attempt,
    captureRunId: input.captureRunId, captureReceiptHash: input.captureReceiptHash, disposition: input.disposition }
  const before = await prepareProductProductionOriginalResponseBookingV1({ scope: owner.scope, productionId: input.productionId, command, now: Date.now() })
  const review: McpTtrpgOriginalReview = { ...identity, kind: 'book', proof: { runId: input.captureRunId, hash: input.captureReceiptHash },
    disposition: input.disposition, usage: before.booking.usage, authorizationBlocked: before.booking.blocked }
  return { command, review, approvedBuild: before.build }
}

export async function recoverMcpTtrpgOriginalBook(owner: Owner, productionId: number, operationId: string): Promise<McpResult | undefined> {
  const native = await readMcpProductCommand(owner, productionId, operationId)
  if (!native || native.row.productType !== 'ttrpg' || native.command.type !== 'book-original-response') return undefined
  if (native.command.status === 'failed') return { state: 'conflict', operationId,
    result: { nativeCommandId: native.command.commandId, errorCode: native.command.errorCode } }
  const { originalResponseBooking, status, newModelCalls } = JSON.parse(native.command.resultJson)
  if (status !== 'original-response-booked' || !originalResponseBooking || newModelCalls !== 0) return undefined
  return { state: 'committed', operationId, result: { nativeCommandId: native.command.commandId, originalResponseBooking, newModelCalls } }
}

export async function bookMcpTtrpgOriginal(owner: Owner, auth: McpAuthorization, input: Book, operationId: string, approved: McpTtrpgOriginalReview) {
  const prior = await recoverMcpTtrpgOriginalBook(owner, input.productionId, operationId)
  if (prior) return prior
  const { command, review, approvedBuild } = await prepareMcpTtrpgOriginalBook(owner, input, operationId)
  if (canonicalProductProductionJsonV2(review) !== canonicalProductProductionJsonV2(approved)) throw changed()
  await executeProductProductionCommand({ scope: owner.scope, productionId: input.productionId, command, approvedBlockerBuild: approvedBuild,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const receipt = await recoverMcpTtrpgOriginalBook(await readAuthorizedWorkspace(auth), input.productionId, operationId)
  if (!receipt) throw changed()
  return receipt
}

export async function readMcpTtrpgOriginal(owner: Owner, input: Read) {
  const { nativeOwner, identity, recoveryHash } = await readOriginalTarget(owner, input)
  if (recoveryHash !== input.recoveryHash) throw changed()
  const source = { captureRunId: input.captureRunId, captureReceiptHash: input.captureReceiptHash }
  const retained = await readProductProductionCapturedResponseForAuthorV1({ ...nativeOwner, ...source })
    .catch(() => { throw changed() })
  const draft = input.view === 'author-draft' ? await readTtrpgOpenOriginalResponseDraftV1({ owner: nativeOwner, source, existingDraft: '' }) : null
  if ((await readOriginalTarget(owner, input)).recoveryHash !== recoveryHash) throw changed()
  const review: McpTtrpgOriginalReview = { ...identity, kind: input.view, proof: { runId: source.captureRunId, hash: source.captureReceiptHash } }
  return { review, summary: captureSummary(retained), text: draft?.authorDraftJson ?? retained.text }
}
