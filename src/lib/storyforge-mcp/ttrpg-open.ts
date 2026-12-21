import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { db } from '../db/schema'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { readProductRuntimeStateVersion } from '../product/runtime-core'
import {
  changeTtrpgOpenTableSafetyV1, confirmTtrpgOpenHostRiskV1, confirmTtrpgOpenTableRiskV1, readTtrpgOpenTableSafetyReceiptV1,
  consentTtrpgOpenHostSeatV1, consentTtrpgOpenTableSeatV1, readTtrpgOpenTableSeatConsentV1, readTtrpgOpenTableSeatConsentReceiptV1,
  finishTtrpgOpenTableWindowV1, readTtrpgOpenTableWindowV1,
  previewTtrpgOpenTableMessageV1, readTtrpgOpenHostTableV1, readTtrpgOpenTableConversationV1,
  previewTtrpgOpenManualActionV1, proposeTtrpgOpenManualActionV1, readTtrpgOpenManualActionCatalogV1, readTtrpgOpenManualSubmissionV1,
  previewTtrpgOpenTableHumanNarrationV1, readTtrpgOpenTableHumanNarrationReceiptV1, recordTtrpgOpenTableHumanNarrationV1,
  readTtrpgOpenTableMessageReceiptV1, readTtrpgOpenTableRiskDecisionV1, readTtrpgOpenTableSettlementV1, readTtrpgOpenTableV1,
  readTtrpgOpenManualResumeV1, readTtrpgOpenTableStartV1, resumeTtrpgOpenManualActionV1, resumeTtrpgOpenTableV1, sendTtrpgOpenTableMessageV1, startTtrpgOpenTableV1,
  acceptTtrpgOpenTableCandidateV1, readTtrpgOpenTableHistoricalResponseV1, readTtrpgOpenTableKpReceiptV1, requestTtrpgOpenTableCandidateV1,
  delegateTtrpgOpenTableHostingV1, readTtrpgOpenTableHostingV1, resumeTtrpgOpenTableHostingV1, stopTtrpgOpenTableHostingV1,
  confirmTtrpgOpenTableContinuationV1, prepareTtrpgOpenTableContinuationV1, readTtrpgOpenTableContinuationChoicesV1,
  readTtrpgOpenTableContinuationReceiptV1, readTtrpgOpenTableContinuationTargetsV1,
  closeTtrpgOpenTableStageV1, confirmTtrpgOpenTableStageOpeningV1, prepareTtrpgOpenTableStageOpeningV1, readTtrpgOpenTableStageClosureV1,
  readTtrpgOpenTableStageOpeningV1, readTtrpgOpenTableStageReceiptV1, type TtrpgOpenTableStageProofV1,
  readTtrpgOpenTableIntentAdmissionV1, readTtrpgOpenTableIntentAdoptionV1, readTtrpgOpenTableIntentOriginV1, readTtrpgOpenTableIntentReviewV2,
  clarifyTtrpgOpenTableCandidateV2, previewTtrpgOpenTableClarificationV1, readTtrpgOpenTableClarificationReceiptV1,
  type TtrpgOpenTableIntentOriginV1, type TtrpgOpenTableClarificationProofV1,
  chooseTtrpgOpenTableConsequenceV1, discloseTtrpgOpenTablePrivateChoiceV1, prepareTtrpgOpenTablePrivateChoiceV1,
  readTtrpgOpenTableConsequenceReceiptV1, readTtrpgOpenTablePrivateChoiceReceiptV1,
  readTtrpgOpenTableIntentDispositionV1, rejectTtrpgOpenTableIntentV1,
  readTtrpgOpenTablePreparedCancellationV1,
  confirmTtrpgOpenTableConsequenceV1, prepareTtrpgOpenTableConsequenceV1, proposeTtrpgOpenTableConsequenceV1,
  readTtrpgOpenTableConsequenceDecisionV1, readTtrpgOpenTableHostConsequenceV1,
} from '../ttrpg/open-table-service'
import { cancelTtrpgOpenPreparedRequestV1 } from '../ttrpg/open-request-cancellation'
import { readTtrpgOpenIntentCandidateV1 } from '../ttrpg/open-intent-candidate'
import { TtrpgOpenReadConflictV1 } from '../ttrpg/open-read-conflict'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import type { ProductRuntimeSession } from '../types'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type TableRead = McpToolArguments['storyforge_ttrpg_open_table_read']
type SeatClaim = McpToolArguments['storyforge_ttrpg_open_seat_claim']
type TableStart = McpToolArguments['storyforge_ttrpg_open_start']
type ContinuationOptions = McpToolArguments['storyforge_ttrpg_open_continuation_options']
type ContinuationStart = McpToolArguments['storyforge_ttrpg_open_continuation_start']
type ContinuationRelease = NonNullable<Awaited<ReturnType<typeof readTtrpgOpenTableContinuationTargetsV1>>>[number]
type ContinuationChoices = Awaited<ReturnType<typeof readTtrpgOpenTableContinuationChoicesV1>>
type StageOptions = McpToolArguments['storyforge_ttrpg_open_stage_options']
type StageChange = McpToolArguments['storyforge_ttrpg_open_stage_change']
type StageOpening = NonNullable<Awaited<ReturnType<typeof readTtrpgOpenTableStageOpeningV1>>>
type StageClosure = Awaited<ReturnType<typeof readTtrpgOpenTableStageClosureV1>>
type DiscussionRead = McpToolArguments['storyforge_ttrpg_open_discussion_read']
type DiscussionSend = McpToolArguments['storyforge_ttrpg_open_discussion_send']
type ManualCatalog = McpToolArguments['storyforge_ttrpg_open_manual_catalog']
type ManualPropose = McpToolArguments['storyforge_ttrpg_open_manual_propose']
type ManualResume = McpToolArguments['storyforge_ttrpg_open_manual_resume']
type IntentGenerate = McpToolArguments['storyforge_ttrpg_open_intent_generate']
type IntentReview = McpToolArguments['storyforge_ttrpg_open_intent_review']
type IntentAdopt = McpToolArguments['storyforge_ttrpg_open_intent_adopt']
type IntentClarify = McpToolArguments['storyforge_ttrpg_open_intent_clarify']
type IntentReject = McpToolArguments['storyforge_ttrpg_open_intent_reject']
type ModelCancel = McpToolArguments['storyforge_ttrpg_open_model_cancel']
type RiskDecision = McpToolArguments['storyforge_ttrpg_open_risk_decide']
type PrivateChoicePreview = McpToolArguments['storyforge_ttrpg_open_private_choice_preview']
type PrivateChoiceDisclose = McpToolArguments['storyforge_ttrpg_open_private_choice_disclose']
type ConsequenceSelection = McpToolArguments['storyforge_ttrpg_open_consequence_choose']
type EffectReview = McpToolArguments['storyforge_ttrpg_open_effect_review']
type EffectPropose = McpToolArguments['storyforge_ttrpg_open_effect_propose']
type EffectDecide = McpToolArguments['storyforge_ttrpg_open_effect_decide']
type Settle = McpToolArguments['storyforge_ttrpg_open_settle']
type Narrate = McpToolArguments['storyforge_ttrpg_open_host_narrate']
type KpGenerate = McpToolArguments['storyforge_ttrpg_open_kp_generate']
type KpAdopt = McpToolArguments['storyforge_ttrpg_open_kp_adopt']
type KpResponse = McpToolArguments['storyforge_ttrpg_open_kp_response_read']
type Hosting = McpToolArguments['storyforge_ttrpg_open_hosting_change']
type Finish = McpToolArguments['storyforge_ttrpg_open_finish_turn']
type Safety = McpToolArguments['storyforge_ttrpg_open_safety_change']
type RiskIdentity = Pick<RiskDecision, 'operationKey' | 'actorKey' | 'riskHash' | 'decision'>
type SeatIdentity = Pick<TableRead, 'viewerKey' | 'role'>
type ChoiceBinding = Pick<PrivateChoicePreview, 'operationKey' | 'kind' | 'templateKey' | 'baseSequence' | 'baseStateHash'>
export type McpTtrpgChoiceProof = (ChoiceBinding & { action: 'disclose'; reviewHash: string })
  | (ChoiceBinding & { action: 'choose'; alternativeKey: string; riskHash: string; disclosureHash?: string })
type EffectBinding = Pick<EffectPropose, 'owner' | 'operationKey' | 'cycleKey' | 'workKey' | 'reviewKey' | 'riskHash' | 'baseSequence' | 'baseStateHash'>
export type McpTtrpgEffectProof = EffectBinding & (Pick<EffectPropose, 'request'> | Pick<EffectDecide, 'actorKey' | 'decision'>)
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_d5ec674fcf2b20cc2fc8a311', 'The open table changed. Read its current seat catalog before requesting a view.'))

export type TtrpgOpenReview = {
  title: string
  role: TableRead['role']
  name: string
  viewerKey: string
  baseSequence: number
  worldPatch?: {
    includePrivate: boolean
    includeGmOnly: boolean
    pendingCount: number
    facts: Array<Pick<import('../ttrpg/session-facts').TtrpgSessionFactV1,
      'factKey' | 'detail' | 'audience' | 'subjectRef' | 'predicateKey' | 'objectRef' | 'canonicalValue'>>
  }
  deskHash?: string
  audio?: 'listen-accept' | 'listen-reject' | 'upload' | 'usage-rights' | 'audition' | 'listen-track'
  part: 'table' | 'claim-seat' | 'start' | 'continuation-options' | 'continuation-start' | 'stage-options' | 'stage-change' | 'discussion' | 'send' | 'manual-catalog' | 'manual-propose' | 'manual-resume' | 'intent-generate' | 'intent-review' | 'intent-clarify' | 'intent-adopt' | 'intent-reject' | 'intent-reject-receipt' | 'model-cancel' | 'risk-decision' | 'private-choice-preview' | 'private-choice-disclose' | 'consequence-choose' | 'effect-review' | 'effect-propose' | 'effect-decide' | 'settle' | 'host-narration' | 'kp-generate' | 'kp-adopt' | 'kp-response' | 'hosting' | 'finish-turn' | 'safety'
  count?: number
  text?: string
  audience?: string
  question?: string
  action?: { label: string; target: string; bindings: object }
  risk?: { name: string; rule: string; decision: RiskDecision['decision']; lines: string[] }
  consequenceChoice?: {
    actorName: string; templateKey: string; alternatives: Array<{ alternativeKey: string; title: string; lines: string[] }>
    selectedAlternativeKey?: string; reviewHash?: string; riskHash?: string
  }
  modelCancellation?: Awaited<ReturnType<typeof readTtrpgOpenTablePreparedCancellationV1>>
  effect?: {
    title?: string
    options?: Pick<Awaited<ReturnType<typeof readTtrpgOpenTableHostConsequenceV1>>, 'parameters' | 'alternatives' | 'canPropose'>
    draft?: Awaited<ReturnType<typeof prepareTtrpgOpenTableConsequenceV1>>
    decision?: { actorName: string; reviewKey: string; riskHash: string; decision: EffectDecide['decision']; lines: string[] }
  }
  nextStep?: string | null
  listeners?: string[]
  unknownCalls?: number
  safetyStatus?: Safety['status']
  agreement?: Awaited<ReturnType<typeof readTtrpgOpenTableSeatConsentV1>>['agreement']
  aiAdviceAllowed?: boolean
  pendingOpenings?: number
  openingResume?: boolean
  humanSeatRevisions?: Awaited<ReturnType<typeof readTtrpgOpenTableStartV1>>['humanSeatRevisions']
  kp?: { operationKey: string; maximumCostUsd?: number; candidateHash?: string; rawResponseHash?: string }
  hosting?: { kind: Hosting['change']['kind']; epochKey: string; delegationSequence?: number; maximumCostUsdPerCall: number;
    remainingCalls: number; maximumCostUsd: number; models?: Array<Omit<McpCapturedModel, 'hash'>> }
  continuationOptions?: { releases: ContinuationRelease[]; choices?: ContinuationChoices }
  continuation?: { release: ContinuationRelease; openings: ContinuationChoices['choices']; planHash: string;
    worldTurn: number; interruptedCount: number; unknownCallCount: number }
  stage?: (StageOpening & { kind: 'open'; planHash?: string; checkedHumans?: number }) |
    (StageClosure & { kind: 'close'; operationKey: string })
  intent?: { maximumCostUsd?: number; candidateHash?: string; routingHash?: string; clarificationHash?: string;
    method?: string | null; targets?: string[]; attempt?: number; requestedOutcome?: string | null; rawResponseHash?: string; rejectionSequence?: number }
}

export type McpTtrpgKpOperation = { runId: number; requestKey: string; operationKey: string; frozenPlanHash: string; adoptingHash?: string }
export type McpTtrpgHostingOperation = { kind: Hosting['change']['kind']; epochKey: string; baseSequence: number; delegationSequence?: number }
export type McpTtrpgHostingModels = Record<'kp' | 'companion', McpCapturedModel>
export type McpTtrpgContinuation = Pick<Parameters<typeof readTtrpgOpenTableContinuationReceiptV1>[0],
  'planHash' | 'transitionKey' | 'childSessionKey' | 'targetProductReleaseId'>
export type McpTtrpgIntentAdoption = Pick<IntentAdopt, 'runId' | 'nativeRequestKey' | 'candidateHash' | 'clarificationHash' | 'baseSequence' | 'baseStateHash'>
export type McpTtrpgIntentRejection = Pick<IntentReject, 'runId' | 'nativeRequestKey' | 'candidateHash' | 'baseSequence' | 'baseStateHash'>
export type McpTtrpgModelCancellation = Pick<ModelCancel, 'nativeRequestKey' | 'baseSequence' | 'baseStateHash'> & {
  runId: number; requestHash: string
}

async function nativeRead<T>(read: () => Promise<T>) {
  try {
    return await read()
  } catch (error) {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw mcpUnavailable()
  }
}

export async function listMcpTtrpgOpenSeats(owner: Owner, sessionId: number) {
  if (!evaluateCurrentProductEntryV1('upper.ttrpg').enterable || !readTtrpgOpenPreviewEnabledV1()) throw mcpUnavailable()
  const table = await nativeRead(() => readTtrpgOpenTableV1({ scope: owner.scope, sessionId }))
  const head = await readProductRuntimeStateVersion(sessionId)
  if (table.sequence !== head.sequence) throw changed()
  const seats = table.seats.map(({ seatKey, viewerKey, actorKey, controller, name, claimed, revision }) => ({
    role: 'player' as const, seatKey, viewerKey, actorKey, name, claimed, revision, human: ['human', 'hybrid'].includes(controller),
  }))
  const hostSeats = table.hostSeats.map(({ seatKey, viewerKey, claimed, revision }) => ({
    role: 'host' as const, seatKey, viewerKey, name: seatKey, claimed, revision, human: true,
  }))
  return { sessionId, title: table.title, seats: [...seats, ...hostSeats], started: table.started, sessionZeroComplete: table.sessionZeroComplete,
    safetyStatus: table.safetyStatus, requiredItemKeys: table.requiredItemKeys, baseSequence: head.sequence, baseStateHash: head.stateHash }
}

export async function readSeat(owner: Owner, input: TableRead) {
  const lobby = await listMcpTtrpgOpenSeats(owner, input.sessionId)
  if (lobby.baseSequence !== input.baseSequence || lobby.baseStateHash !== input.baseStateHash) throw changed()
  const seat = lobby.seats.find(item => item.viewerKey === input.viewerKey && item.role === input.role && item.claimed && item.human)
  if (!seat) throw mcpUnavailable()
  return { lobby, seat, nativeInput: { scope: owner.scope, sessionId: input.sessionId, viewerKey: seat.viewerKey } }
}

export async function assertOpenViewCurrent(input: Pick<TableRead, 'sessionId' | 'baseSequence' | 'baseStateHash'>, sequence: number) {
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (sequence !== input.baseSequence || head.sequence !== input.baseSequence || head.stateHash !== input.baseStateHash) throw changed()
}

export function tabletopCommitAuthority(owner: Owner, auth: McpAuthorization, sessionId: number) {
  return async (session: ProductRuntimeSession, transaction?: Transaction) => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    if (!readTtrpgOpenPreviewEnabledV1() || session.id !== sessionId || session.projectId !== owner.scope.projectId ||
      session.worldId !== owner.scope.worldId || session.workId !== owner.scope.workId || session.kind !== 'ttrpg') throw mcpUnavailable()
  }
}

export function tabletopRunCommitAuthority(owner: Owner, auth: McpAuthorization, sessionId: number) {
  const assertCurrent = tabletopCommitAuthority(owner, auth, sessionId)
  return {
    assertCurrent,
    assertRunCommit: async (transaction?: Transaction) => {
      const sessions = transaction ? transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name) : db.productRuntimeSessions
      const session = await sessions.get(sessionId)
      if (!session) throw mcpUnavailable()
      await assertCurrent(session, transaction)
    },
  }
}

export async function previewMcpTtrpgIntentRejection(owner: Owner, input: IntentReject) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const { runId, nativeRequestKey, candidateHash, change } = input
  const native = { ...nativeInput, runId, requestKey: nativeRequestKey, candidateHash }
  const { candidate, rejection } = await nativeRead(() => readTtrpgOpenTableIntentDispositionV1(native))
  await assertOpenViewCurrent(input, input.baseSequence)
  if (change.kind === 'reject' ? !!rejection : !rejection || rejection.reconciled || rejection.eventSequence !== change.rejectionSequence) throw changed()
  if (change.kind === 'reject') {
    const { player } = await nativeRead(() => readTtrpgOpenTableV1(nativeInput))
    if (!player?.candidates.some(value => value.runId === runId && value.requestKey === nativeRequestKey && value.candidateHash === candidateHash)) throw changed()
    await assertOpenViewCurrent(input, input.baseSequence)
  }
  const binding = { runId, nativeRequestKey, candidateHash, baseSequence: rejection?.rejectionBaseSequence ?? input.baseSequence,
    baseStateHash: rejection?.rejectionBaseStateHash ?? input.baseStateHash }
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: change.kind === 'reject' ? 'intent-reject' : 'intent-reject-receipt', text: candidate.intent?.goal,
    intent: { candidateHash, rawResponseHash: candidate.rawResponseHash, rejectionSequence: rejection?.eventSequence } }
  return { review, native, binding }
}

export async function recoverMcpTtrpgIntentRejection(owner: Owner, sessionId: number, viewerKey: string, binding: McpTtrpgIntentRejection) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  const { runId, nativeRequestKey, candidateHash, baseSequence, baseStateHash } = binding
  const { rejection } = await nativeRead(() => readTtrpgOpenTableIntentDispositionV1({
    scope: owner.scope, sessionId, viewerKey, runId, requestKey: nativeRequestKey, candidateHash,
  }))
  if (!rejection || rejection.rejectionBaseSequence !== baseSequence || rejection.rejectionBaseStateHash !== baseStateHash) return undefined
  return rejection
}

export async function rejectMcpTtrpgIntent(owner: Owner, auth: McpAuthorization, input: IntentReject, approved: TtrpgOpenReview,
  bind: (binding: McpTtrpgIntentRejection) => Promise<void>): Promise<McpResult> {
  const { review, native, binding } = await previewMcpTtrpgIntentRejection(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await bind(binding)
  const { sessionId, viewerKey, baseSequence, baseStateHash } = input
  const readReceipt = async () => recoverMcpTtrpgIntentRejection(await readAuthorizedWorkspace(auth), sessionId, viewerKey, binding)
  try {
    await rejectTtrpgOpenTableIntentV1(native, {
      expectedHead: { sequence: baseSequence, stateHash: baseStateHash }, ...tabletopRunCommitAuthority(owner, auth, sessionId),
    })
  } catch (cause) {
    const saved = await readReceipt()
    if (saved) return { state: saved.reconciled ? 'committed' : 'needs_verification', result: saved }
    if (cause instanceof TtrpgOpenReadConflictV1) throw changed()
    throw cause
  }
  const saved = await readReceipt()
  if (!saved) throw changed()
  return { state: saved.reconciled ? 'committed' : 'needs_verification', result: saved }
}

export async function previewMcpTtrpgModelCancellation(owner: Owner, input: ModelCancel) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const native = { ...nativeInput, requestKey: input.nativeRequestKey }
  const cancellation = await nativeRead(() => readTtrpgOpenTablePreparedCancellationV1(native))
  if (input.change === 'cancel' ? !cancellation.canCancel : !cancellation.receipt || cancellation.receipt.reconciled) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_9cac1607da3d95a65a26d0a9', 'Select an original unsent request or its incomplete native cancellation receipt.'))
  }
  await assertOpenViewCurrent(input, input.baseSequence)
  const { runId, requestHash, receipt } = cancellation
  const binding = { runId, requestHash, nativeRequestKey: input.nativeRequestKey,
    baseSequence: receipt?.baseSequence ?? input.baseSequence, baseStateHash: receipt?.baseStateHash ?? input.baseStateHash }
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'model-cancel', modelCancellation: cancellation }
  return { review, native, binding }
}

export async function recoverMcpTtrpgModelCancellation(owner: Owner, sessionId: number, viewerKey: string, binding: McpTtrpgModelCancellation) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  const saved = await nativeRead(() => readTtrpgOpenTablePreparedCancellationV1({
    scope: owner.scope, sessionId, viewerKey, requestKey: binding.nativeRequestKey,
  }))
  if (!saved.receipt || saved.runId !== binding.runId || saved.requestHash !== binding.requestHash
    || saved.receipt.baseSequence !== binding.baseSequence || saved.receipt.baseStateHash !== binding.baseStateHash) return undefined
  return { sessionId, runId: saved.runId, nativeRequestKey: saved.requestKey, requestHash: saved.requestHash,
    eventSequence: saved.receipt.eventSequence, usage: saved.receipt.usage, reconciled: saved.receipt.reconciled }
}

export async function cancelMcpTtrpgModelRequest(owner: Owner, auth: McpAuthorization, input: ModelCancel, approved: TtrpgOpenReview,
  bind: (binding: McpTtrpgModelCancellation) => Promise<void>): Promise<McpResult> {
  const { review, native, binding } = await previewMcpTtrpgModelCancellation(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await bind(binding)
  const { sessionId, viewerKey, baseSequence, baseStateHash } = input
  const { assertCurrent, assertRunCommit } = tabletopRunCommitAuthority(owner, auth, sessionId)
  const readReceipt = async () => recoverMcpTtrpgModelCancellation(await readAuthorizedWorkspace(auth), sessionId, viewerKey, binding)
  try {
    await cancelTtrpgOpenPreparedRequestV1({ ...native, runId: binding.runId, expectedHead: { sequence: baseSequence, stateHash: baseStateHash },
      assertCurrentCommit: assertCurrent, assertRunCommit })
  } catch (cause) {
    const saved = await readReceipt()
    if (saved) return { state: saved.reconciled ? 'committed' : 'needs_verification', result: saved }
    if (cause instanceof TtrpgOpenReadConflictV1) throw changed()
    throw cause
  }
  const saved = await readReceipt()
  if (!saved) throw changed()
  return { state: saved.reconciled ? 'committed' : 'needs_verification', result: saved }
}

export async function previewMcpTtrpgSeatClaim(owner: Owner, input: SeatClaim) {
  if (input.role === 'host' && input.aiAdviceAllowed) throw new McpActionError('invalid_input', new ProjectCopyText('/source_52792fdf65992e80169b4703', 'AI advice can only be enabled for a player seat.'))
  const lobby = await listMcpTtrpgOpenSeats(owner, input.sessionId)
  const seat = lobby.seats.find(item => item.viewerKey === input.viewerKey && item.role === input.role && item.human)
  if (!seat) throw mcpUnavailable()
  const nativeInput = { scope: owner.scope, sessionId: input.sessionId, viewerKey: seat.viewerKey, role: seat.role }
  const prepared = await nativeRead(() => readTtrpgOpenTableSeatConsentV1(nativeInput))
  if (seat.revision !== input.seatRevision || prepared.seatRevision !== input.seatRevision ||
    prepared.head.sequence !== input.baseSequence || prepared.head.stateHash !== input.baseStateHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'claim-seat', agreement: prepared.agreement, aiAdviceAllowed: input.aiAdviceAllowed }
  return { nativeInput, review }
}

export async function recoverMcpTtrpgSeatClaim(owner: Owner, sessionId: number, seat: SeatIdentity, submissionKey: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.human && item.claimed)) return undefined
  const result = await nativeRead(() => readTtrpgOpenTableSeatConsentReceiptV1({ scope: owner.scope, sessionId, ...seat, submissionKey }))
  return result && { sessionId, ...result }
}

export async function claimMcpTtrpgSeat(owner: Owner, auth: McpAuthorization, input: SeatClaim, submissionKey: string, approved: TtrpgOpenReview) {
  const { nativeInput, review } = await previewMcpTtrpgSeatClaim(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const authority = { submissionKey, seatRevision: input.seatRevision,
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash }, assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId) }
  const saved = await (input.role === 'player'
    ? consentTtrpgOpenTableSeatV1({ ...nativeInput, aiAdviceAllowed: input.aiAdviceAllowed }, authority)
    : consentTtrpgOpenHostSeatV1(nativeInput, authority)).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgSeatClaim(await readAuthorizedWorkspace(auth), input.sessionId, input, submissionKey)
  if (!result || result.revision !== saved.revision || result.seatKey !== saved.seatKey || result.aiAdviceAllowed !== input.aiAdviceAllowed) {
    throw new ProjectCopyError('/source_7d333c26b19725e76bc18a64', 'The original tabletop seat consent could not be verified.')
  }
  return result
}

export async function previewMcpTtrpgTableStart(owner: Owner, input: TableStart) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const native = await nativeRead(() => readTtrpgOpenTableStartV1(nativeInput))
  if (!native.canContinue) throw mcpUnavailable()
  if (native.head.sequence !== input.baseSequence || native.head.stateHash !== input.baseStateHash || native.complete || !native.allHumansReady) throw changed()
  if (canonicalStringify([...native.requiredItemKeys].sort()) !== canonicalStringify([...input.acceptedItemKeys].sort()))
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_e28c9ddf1627578d6ec7489f', 'Confirm every item from the frozen tabletop agreement.'))
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'start', agreement: native.agreement, pendingOpenings: native.result.pendingOpenings,
    openingResume: native.result.sessionZeroSequence !== null, humanSeatRevisions: native.humanSeatRevisions }
  return { nativeInput, review, humanSeatRevisions: native.humanSeatRevisions }
}

export async function recoverMcpTtrpgTableStart(owner: Owner, sessionId: number, seat: SeatIdentity, proof: { submissionKey: string; baseSequence: number }) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.human && item.claimed)) throw mcpUnavailable()
  const native = await nativeRead(() => readTtrpgOpenTableStartV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, proof }))
  if (!native.matchesSubmission) return undefined
  return { state: native.complete ? 'committed' as const : 'needs_verification' as const, result: { sessionId, ...native.result } }
}

export async function startMcpTtrpgTable(owner: Owner, auth: McpAuthorization, input: TableStart, submissionKey: string, approved: TtrpgOpenReview) {
  const { nativeInput, review, humanSeatRevisions } = await previewMcpTtrpgTableStart(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await startTtrpgOpenTableV1({ ...nativeInput, acceptedItemKeys: input.acceptedItemKeys }, { submissionKey, humanSeatRevisions,
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash }, assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId) }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgTableStart(await readAuthorizedWorkspace(auth), input.sessionId, input, { submissionKey, baseSequence: input.baseSequence })
  if (!result) throw new ProjectCopyError('/source_10e7b7dc8535e88843dc5113', 'The original tabletop opening could not be verified.')
  return result
}

async function readMcpTtrpgContinuation(owner: Owner, input: ContinuationOptions) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const releases = await nativeRead(() => readTtrpgOpenTableContinuationTargetsV1(nativeInput))
  if (!releases) throw mcpUnavailable()
  const base = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey, baseSequence: input.baseSequence }
  const { target } = input
  if (!target) {
    await assertOpenViewCurrent(input, lobby.baseSequence)
    return { base, nativeInput, releases }
  }
  const release = releases.find(row => row.id === target.productReleaseId)
  if (!release) throw mcpUnavailable()
  if (release.contentHash !== target.releaseHash) throw changed()
  const choices = await nativeRead(() => readTtrpgOpenTableContinuationChoicesV1({ ...nativeInput, targetProductReleaseId: release.id }))
  await assertOpenViewCurrent(input, lobby.baseSequence)
  return { base, nativeInput, releases: [release], choices }
}

export async function readMcpTtrpgContinuationOptions(owner: Owner, input: ContinuationOptions) {
  const { base, releases, choices } = await readMcpTtrpgContinuation(owner, input)
  const result = { releases, ...(choices && { choices }) }
  const review: TtrpgOpenReview = { ...base, part: 'continuation-options', continuationOptions: result }
  return { result, review }
}

export async function previewMcpTtrpgContinuation(owner: Owner, input: ContinuationStart) {
  const { base, nativeInput, releases, choices } = await readMcpTtrpgContinuation(owner, input)
  if (!choices || !releases[0]) throw mcpUnavailable()
  const openings = input.openingTemplateKeys.map(key => {
    const choice = choices.choices.find(choice => choice.templateKey === key)
    if (!choice) throw mcpUnavailable()
    return choice
  })
  const targetProductReleaseId = releases[0].id
  const transitionKey = `continue.mcp.${await hashCanonicalValue({ workspaceUid: owner.project.workspaceUid, ...input })}`
  const preview = await nativeRead(() => prepareTtrpgOpenTableContinuationV1({ ...nativeInput, targetProductReleaseId,
    transitionKey, openingTemplateKeys: input.openingTemplateKeys, reason: input.reason }))
  await assertOpenViewCurrent(input, preview.plan.parentSequence)
  if (preview.parentStateHash !== input.baseStateHash) throw changed()
  const { planHash, childSessionKey, worldTurn, interrupted, unknownCalls } = preview.plan
  const binding: McpTtrpgContinuation = { planHash, transitionKey, childSessionKey, targetProductReleaseId }
  const review: TtrpgOpenReview = { ...base, part: 'continuation-start', text: preview.plan.reason,
    continuation: { release: releases[0], openings, planHash, worldTurn,
      interruptedCount: interrupted.length, unknownCallCount: unknownCalls.length } }
  return { nativeInput, preview, binding, review }
}

export async function recoverMcpTtrpgContinuation(owner: Owner, sessionId: number, seat: SeatIdentity, binding: McpTtrpgContinuation) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.human && item.claimed)) throw mcpUnavailable()
  return nativeRead(() => readTtrpgOpenTableContinuationReceiptV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, ...binding }))
}

export async function startMcpTtrpgContinuation(owner: Owner, auth: McpAuthorization, input: ContinuationStart, approved: TtrpgOpenReview,
  bind: (binding: McpTtrpgContinuation) => Promise<void>) {
  const { nativeInput, preview, binding, review } = await previewMcpTtrpgContinuation(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await bind(binding)
  const saved = await confirmTtrpgOpenTableContinuationV1({ ...nativeInput, preview }, async () => {
    if (!readTtrpgOpenPreviewEnabledV1()) throw mcpUnavailable()
    await assertWorkspaceCommitAuthority(auth)
  })
  const result = await recoverMcpTtrpgContinuation(await readAuthorizedWorkspace(auth), input.sessionId, input, binding)
  if (!result || result.sessionId !== saved.id) throw new ProjectCopyError('/source_79842407d39db744593cd734', 'The original tabletop continuation could not be verified.')
  return result
}

export async function readMcpTtrpgStageOptions(owner: Owner, input: StageOptions) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const { target } = input
  const result = target.kind === 'close'
    ? { ...target, ...await nativeRead(() => readTtrpgOpenTableStageClosureV1({ ...nativeInput, operationKey: target.operationKey })) }
    : { ...target, ...await nativeRead(async () => {
      const opening = await readTtrpgOpenTableStageOpeningV1(nativeInput)
      if (!opening) throw mcpUnavailable()
      return opening
    }) }
  await assertOpenViewCurrent(input, result.sequence)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'stage-options', stage: result }
  return { result, review, nativeInput }
}

export async function previewMcpTtrpgStageChange(owner: Owner, input: StageChange) {
  const { change, baseSequence, baseStateHash } = input
  const target = change.kind === 'close' ? { kind: change.kind, operationKey: change.operationKey } : { kind: change.kind }
  const { result, review, nativeInput } = await readMcpTtrpgStageOptions(owner, { ...input, target })
  const base = { ...review, part: 'stage-change' as const }
  if (change.kind === 'close' && result.kind === 'close') {
    if (!result.eligible || result.stageClosed || change.frozenPlanHash !== result.frozenPlanHash) throw changed()
    const binding: TtrpgOpenTableStageProofV1 = { kind: 'close', operationKey: change.operationKey, frozenPlanHash: change.frozenPlanHash,
      summaryHash: await hashProductProductionValueV2(change.summary), baseSequence, baseStateHash }
    return { nativeInput, binding, review: { ...base, text: change.summary } }
  }
  if (change.kind !== 'open' || result.kind !== 'open' || result.worldTurn >= result.maximumWorldTurns) throw changed()
  const choices = change.templateKeys.map(key => {
    const choice = result.choices.find(choice => choice.templateKey === key)
    if (!choice) throw mcpUnavailable()
    return choice
  })
  const commandId = `open.table.stage.mcp.${await hashCanonicalValue({ workspaceUid: owner.project.workspaceUid, ...input })}`
  const preview = await nativeRead(() => prepareTtrpgOpenTableStageOpeningV1({ ...nativeInput, commandId, templateKeys: change.templateKeys }))
  await assertOpenViewCurrent(input, preview.command.baseSequence)
  if (preview.command.baseStateHash !== baseStateHash) throw changed()
  const binding: TtrpgOpenTableStageProofV1 = { kind: 'open', commandId, planHash: preview.plan.planHash, baseSequence, baseStateHash }
  return { nativeInput, binding, preview,
    review: { ...base, stage: { ...result, choices, planHash: preview.plan.planHash, checkedHumans: preview.plan.humanChecks.length } } }
}

export async function recoverMcpTtrpgStageChange(owner: Owner, sessionId: number, seat: SeatIdentity, proof: TtrpgOpenTableStageProofV1) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.human && item.claimed)) throw mcpUnavailable()
  return nativeRead(() => readTtrpgOpenTableStageReceiptV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, proof }))
}

export async function changeMcpTtrpgStage(owner: Owner, auth: McpAuthorization, input: StageChange, approved: TtrpgOpenReview,
  bind: (proof: TtrpgOpenTableStageProofV1) => Promise<void>) {
  const { nativeInput, binding, preview, review } = await previewMcpTtrpgStageChange(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await bind(binding)
  const authority = { expectedHead: { sequence: binding.baseSequence, stateHash: binding.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId) }
  const { change } = input
  const saved = await (change.kind === 'close' ? closeTtrpgOpenTableStageV1({ ...nativeInput, operationKey: change.operationKey, summary: change.summary }, authority)
    : confirmTtrpgOpenTableStageOpeningV1({ ...nativeInput, preview: preview! }, authority)).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgStageChange(await readAuthorizedWorkspace(auth), input.sessionId, input, binding)
  if (!result || result.eventSequence !== saved.sequence) throw new ProjectCopyError('/source_b42f199bfbe1cc191b02ab80', 'The original tabletop stage event could not be verified.')
  return result
}

export async function readMcpTtrpgOpenTable(owner: Owner, input: TableRead) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'table' }
  if (input.role === 'host') {
    const projection = await nativeRead(() => readTtrpgOpenHostTableV1(nativeInput))
    await assertOpenViewCurrent(input, projection.sequence)
    return { review, projection, operation: projection.host?.operation }
  }
  const projection = await nativeRead(() => readTtrpgOpenTableV1(nativeInput))
  await assertOpenViewCurrent(input, projection.sequence)
  return { review, projection, operation: projection.player?.operation }
}

export async function previewMcpTtrpgIntentGenerate(owner: Owner, input: IntentGenerate) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const native = await nativeRead(() => readTtrpgOpenTableIntentAdmissionV1(nativeInput))
  if (!native.enabled || native.head.stateHash !== input.baseStateHash || native.head.sequence !== input.baseSequence
    || input.maximumCostUsd > native.maximumCostUsd) throw changed()
  const category = 'runtime.ttrpg-open.intent'
  const model = await captureMcpModel(category, owner.scope.projectId)
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_e31ee3276fe69f9db491f722', 'Configure the native tabletop action model in StoryForge.'))
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'intent-generate', text: input.rawInput, intent: { maximumCostUsd: input.maximumCostUsd } }
  return { nativeInput, review, model, config }
}

export async function recoverMcpTtrpgIntentGeneration(owner: Owner, sessionId: number, viewerKey: string,
  origin: TtrpgOpenTableIntentOriginV1): Promise<McpResult | undefined> {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  const native = await nativeRead(() => readTtrpgOpenTableIntentOriginV1({ scope: owner.scope, sessionId, viewerKey, origin }))
  if (!native) return undefined
  const original = { sessionId, epochKey: native.epochKey, authorizedSequence: native.authorizedSequence,
    ...(origin.locator && { runId: origin.locator.runId, nativeRequestKey: origin.locator.requestKey }) }
  if (!native.candidate) return { state: native.status === 'failed' ? 'failed' : 'needs_verification',
    result: { ...original, nativeStatus: native.status, reason: native.terminalReason } }
  const { candidateHash, rawResponseHash, intent, artifact } = native.candidate
  return { state: 'committed', result: { ...original, candidate: { candidateHash, rawResponseHash, status: artifact.status, intent } } }
}

export async function generateMcpTtrpgIntent(owner: Owner, auth: McpAuthorization, input: IntentGenerate, approved: TtrpgOpenReview,
  model: McpCapturedModel | undefined, submissionKey: string, bind: (origin: TtrpgOpenTableIntentOriginV1) => Promise<void>): Promise<McpResult> {
  const prepared = await previewMcpTtrpgIntentGenerate(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved) || prepared.model.hash !== model?.hash) throw changed()
  const { baseSequence, baseStateHash, sessionId, viewerKey } = input
  const rawInput = input.rawInput.normalize('NFC')
  let origin: TtrpgOpenTableIntentOriginV1 = { submissionKey, baseSequence, baseStateHash, rawInputHash: await hashProductProductionValueV2(rawInput) }
  await bind(origin)
  const assertTableAuthority = tabletopCommitAuthority(owner, auth, sessionId)
  const assertDispatch = async () => { await readAuthorizedWorkspace(auth); await assertMcpModelUnchanged(model) }
  try {
    await requestTtrpgOpenTableCandidateV1({ ...prepared.nativeInput, purpose: 'intent', rawInput, aiConfig: prepared.config,
      maximumCostUsd: input.maximumCostUsd, signal: auth.signal }, {
      intentSubmissionKey: submissionKey, expectedHead: { sequence: baseSequence, stateHash: baseStateHash }, assertDispatch,
      assertCurrent: async session => { await assertTableAuthority(session); await assertMcpModelUnchanged(model) },
      onPrepared: async locator => {
        const request = { ...origin, locator }
        await bind(request)
        origin = request
      },
    })
  } catch (error) {
    const recovered = await recoverMcpTtrpgIntentGeneration(await readAuthorizedWorkspace(auth), sessionId, viewerKey, origin)
    if (recovered) return recovered
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  }
  const result = await recoverMcpTtrpgIntentGeneration(await readAuthorizedWorkspace(auth), sessionId, viewerKey, origin)
  if (!result) throw new ProjectCopyError('/source_3ff76d40a188f779f8bdd3bc', 'The original native tabletop action suggestion could not be verified.')
  return result
}

export async function readMcpTtrpgIntentReview(owner: Owner, input: IntentReview) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const source = { ...nativeInput, runId: input.runId, requestKey: input.nativeRequestKey, candidateHash: input.candidateHash }
  const routing = await nativeRead(() => readTtrpgOpenTableIntentReviewV2(source))
  const candidate = await nativeRead(() => readTtrpgOpenIntentCandidateV1(source))
  if (!candidate?.intent || candidate.candidateHash !== input.candidateHash) throw changed()
  const { goal, method, targetRefs } = candidate.intent
  const result = { ...routing, original: { goal, method, targetRefs } }
  await assertOpenViewCurrent(input, lobby.baseSequence)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'intent-review', text: goal, intent: { candidateHash: input.candidateHash,
      routingHash: await hashCanonicalValue(result), method, targets: targetRefs } }
  return { result, review, source }
}

export async function previewMcpTtrpgIntentClarification(owner: Owner, input: IntentClarify) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const { runId, nativeRequestKey: requestKey, candidateHash, expectedCount, effectBindings = {}, discovery, baseSequence, baseStateHash } = input
  const source = { ...nativeInput, runId, requestKey, candidateHash, expectedCount, effectBindings, discovery, selection: input.selection }
  const preview = await nativeRead(() => previewTtrpgOpenTableClarificationV1(source))
  if (preview.head.sequence !== baseSequence || preview.head.stateHash !== baseStateHash) throw changed()
  const { selection, request, attempt } = preview
  const inputHash = await hashProductProductionValueV2({ selection, effectBindings, discovery: discovery ?? null })
  const proof: TtrpgOpenTableClarificationProofV1 = { runId, requestKey, candidateHash, attempt, baseSequence, baseStateHash, inputHash }
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence, part: 'intent-clarify', text: selection.goal, intent: { candidateHash, routingHash: await hashCanonicalValue({ preview, inputHash }),
      attempt, method: selection.method, targets: selection.targetRefs, requestedOutcome: selection.requestedOutcome },
    ...(request && { action: { label: request.interactionKey ?? request.ruleKey, target: request.targetKey ?? '',
      bindings: request.discovery ? { ...request.effectBindings, discovery: request.discovery } : request.effectBindings } }) }
  return { review, source: { ...source, selection }, proof }
}

export async function recoverMcpTtrpgIntentClarification(owner: Owner, sessionId: number, viewerKey: string, proof: TtrpgOpenTableClarificationProofV1) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  return nativeRead(() => readTtrpgOpenTableClarificationReceiptV1({ scope: owner.scope, sessionId, viewerKey, proof }))
}

export async function clarifyMcpTtrpgIntent(owner: Owner, auth: McpAuthorization, input: IntentClarify, approved: TtrpgOpenReview,
  bind: (proof: TtrpgOpenTableClarificationProofV1) => Promise<void>) {
  const { source, proof, review } = await previewMcpTtrpgIntentClarification(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const { baseSequence, baseStateHash, sessionId, viewerKey } = input
  await bind(proof)
  const saved = await clarifyTtrpgOpenTableCandidateV2(source, { expectedHead: { sequence: baseSequence, stateHash: baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, sessionId) }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgIntentClarification(await readAuthorizedWorkspace(auth), sessionId, viewerKey, proof)
  if (!result || result.eventSequence !== saved.sequence) throw new ProjectCopyError('/source_37b7d6efc2e2151374ff3fda', 'The original tabletop clarification could not be verified.')
  return result
}

export async function previewMcpTtrpgIntentAdoption(owner: Owner, input: IntentAdopt) {
  const { result, review, source } = await readMcpTtrpgIntentReview(owner, input)
  if (!result.canConfirm || (input.clarificationHash ?? null) !== result.clarificationHash) throw changed()
  const approved: TtrpgOpenReview = { ...review, part: 'intent-adopt', text: result.selection?.goal ?? review.text,
    intent: { ...review.intent, clarificationHash: input.clarificationHash,
      method: result.selection ? result.selection.method : review.intent?.method,
      targets: result.selection ? result.selection.targetRefs : review.intent?.targets } }
  return { review: approved, source }
}

export async function recoverMcpTtrpgIntentAdoption(owner: Owner, sessionId: number, viewerKey: string,
  proof: McpTtrpgIntentAdoption): Promise<McpResult | undefined> {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  const native = await nativeRead(() => readTtrpgOpenTableIntentAdoptionV1({ ...proof, scope: owner.scope, sessionId,
    viewerKey, requestKey: proof.nativeRequestKey }))
  if (native) return { state: native.reconciled ? 'committed' : 'needs_verification', result: native }
}

export async function adoptMcpTtrpgIntent(owner: Owner, auth: McpAuthorization, input: IntentAdopt, approved: TtrpgOpenReview,
  bind: (proof: McpTtrpgIntentAdoption) => Promise<void>): Promise<McpResult> {
  const { source, review } = await previewMcpTtrpgIntentAdoption(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const { sessionId, viewerKey, runId, nativeRequestKey, candidateHash, clarificationHash, baseSequence, baseStateHash } = input
  const proof: McpTtrpgIntentAdoption = { runId, nativeRequestKey, candidateHash, clarificationHash, baseSequence, baseStateHash }
  await bind(proof)
  try {
    await acceptTtrpgOpenTableCandidateV1({ ...source, kind: 'intent', clarificationHash }, {
      expectedHead: { sequence: baseSequence, stateHash: baseStateHash }, assertCurrent: tabletopCommitAuthority(owner, auth, sessionId) })
  } catch (error) {
    const recovered = await recoverMcpTtrpgIntentAdoption(await readAuthorizedWorkspace(auth), sessionId, viewerKey, proof)
    if (recovered) return recovered
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  }
  const result = await recoverMcpTtrpgIntentAdoption(await readAuthorizedWorkspace(auth), sessionId, viewerKey, proof)
  if (!result) throw new ProjectCopyError('/source_7d8b4eadbec9cefad170b4a3', 'The original native tabletop action proposal could not be verified.')
  return result
}

async function readMcpTtrpgKpTarget(owner: Owner, input: KpGenerate | KpAdopt) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const table = await nativeRead(() => readTtrpgOpenTableV1(nativeInput))
  await assertOpenViewCurrent(input, table.sequence)
  const player = table.player
  if (table.safetyStatus !== 'active' || !player?.canRequestKp || !player.hostingAllowed) throw mcpUnavailable()
  const op = player.operation
  if (!op || op.operationKey !== input.operationKey || op.frozenPlanHash !== input.frozenPlanHash
    || op.nextStepKey !== 'narration' || op.narrationRecorded) throw changed()
  const review = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey, baseSequence: input.baseSequence }
  return { nativeInput, review, player }
}

export async function previewMcpTtrpgKpGenerate(owner: Owner, input: KpGenerate) {
  const { nativeInput, review: base, player } = await readMcpTtrpgKpTarget(owner, input)
  if (player.blockedByModel || player.remainingCalls <= 0 || player.candidates.some(candidate =>
    candidate.schema === 'storyforge.ttrpg-open-kp-candidate' && candidate.binding.operationKey === input.operationKey)) throw changed()
  const model = await captureMcpModel('runtime.ttrpg-open.kp', owner.scope.projectId)
  if (model.provider === 'poe') throw mcpUnavailable()
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_6e170e327c8136e3c8d7d977', 'Configure the native tabletop KP model in StoryForge.'))
  const review: TtrpgOpenReview = { ...base, part: 'kp-generate', kp: { operationKey: input.operationKey, maximumCostUsd: input.maximumCostUsd } }
  return { model, config, nativeInput, review }
}

export async function previewMcpTtrpgKpAdopt(owner: Owner, input: KpAdopt) {
  const { nativeInput, review: base, player } = await readMcpTtrpgKpTarget(owner, input)
  const original = await nativeRead(() => readTtrpgOpenTableKpReceiptV1({ ...nativeInput, runId: input.runId, requestKey: input.nativeRequestKey }))
  if (!original) throw changed()
  const candidate = original.candidate
  if (!candidate?.narration || !['ready', 'usable-with-warnings'].includes(candidate.artifact.status) || original.adopted
    || original.operationKey !== input.operationKey || original.frozenPlanHash !== input.frozenPlanHash
    || candidate.candidateHash !== input.candidateHash || !player.candidates.some(row => row.candidateHash === candidate.candidateHash)) throw changed()
  const review: TtrpgOpenReview = { ...base, part: 'kp-adopt', text: candidate.narration.paragraphs.map(row => row.text).join('\n\n'),
    kp: { operationKey: input.operationKey, candidateHash: input.candidateHash } }
  return { nativeInput, review }
}

export async function readMcpTtrpgKpOriginal(owner: Owner, input: KpResponse) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const { operationKey, frozenPlanHash, rawResponseHash } = input
  const { text, ...proof } = await nativeRead(() => readTtrpgOpenTableHistoricalResponseV1({ ...nativeInput, runId: input.runId,
    requestKey: input.nativeRequestKey, expectedNarration: { operationKey, frozenPlanHash, rawResponseHash } }))
  await assertOpenViewCurrent(input, lobby.baseSequence)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'kp-response', kp: { operationKey, rawResponseHash }, text }
  return { report: { ...proof, operationKey, frozenPlanHash, sessionId: input.sessionId, runId: input.runId }, review, text }
}

export async function previewMcpTtrpgHosting(owner: Owner, input: Hosting) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const { change, epochKey } = input
  const native = await nativeRead(() => readTtrpgOpenTableHostingV1({ ...nativeInput, epochKey }))
  if (!native || !native.active || native.head.sequence !== input.baseSequence || native.head.stateHash !== input.baseStateHash) throw changed()
  if (change.kind === 'delegate') {
    const table = await nativeRead(() => readTtrpgOpenTableV1(nativeInput))
    await assertOpenViewCurrent(input, table.sequence)
    if (!table.player?.hosting?.canDelegate || !native.policyEnabled || native.safetyStatus !== 'active' || native.permission
      || native.blocked || native.remainingCalls <= 0 || change.maximumCostUsdPerCall > native.maximumCostUsd) throw changed()
  } else if (!native.permission || native.permission.sourceRef.sequence !== change.delegationSequence || native.permission.stoppedRef
    || change.kind === 'resume' && (!native.policyEnabled || native.safetyStatus !== 'active')) throw changed()
  const models: McpTtrpgHostingModels | undefined = change.kind === 'resume' ? {
    kp: await captureMcpModel('runtime.ttrpg-open.kp', owner.scope.projectId),
    companion: await captureMcpModel('runtime.ttrpg-open.companion', owner.scope.projectId),
  } : undefined
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'hosting', hosting: { kind: change.kind, epochKey,
      ...(native.permission && { delegationSequence: native.permission.sourceRef.sequence }),
      maximumCostUsdPerCall: change.kind === 'delegate' ? change.maximumCostUsdPerCall : native.permission!.maximumCostUsdPerCall,
      remainingCalls: native.remainingCalls, maximumCostUsd: native.maximumCostUsd,
      ...(models && { models: Object.values(models).map(({ hash: _hash, ...publicModel }) => publicModel) }) } }
  return { nativeInput, native, review, models }
}

export async function recoverMcpTtrpgHosting(owner: Owner, sessionId: number, viewerKey: string,
  operationId: string, binding: McpTtrpgHostingOperation): Promise<McpResult | undefined> {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  const native = await nativeRead(() => readTtrpgOpenTableHostingV1({ scope: owner.scope, sessionId, viewerKey, epochKey: binding.epochKey,
    ...(binding.kind !== 'resume' && { submission: { kind: binding.kind, key: operationId } }) }))
  if (!native?.permission || binding.delegationSequence !== undefined && native.permission.sourceRef.sequence !== binding.delegationSequence) return undefined
  const result = { sessionId, ...native }
  if (binding.kind === 'resume') return { state: 'needs_verification', result }
  if (native.confirmedSequence === null || native.confirmedSequence <= binding.baseSequence) return undefined
  return { state: 'committed', result }
}

export async function changeMcpTtrpgHosting(owner: Owner, auth: McpAuthorization, input: Hosting, approved: TtrpgOpenReview,
  approvedModels: McpTtrpgHostingModels | undefined, operationId: string): Promise<McpResult> {
  const prepared = await previewMcpTtrpgHosting(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved) || prepared.models?.kp.hash !== approvedModels?.kp.hash
    || prepared.models?.companion.hash !== approvedModels?.companion.hash) throw changed()
  const { change } = input
  const options = { submissionKey: operationId, expectedHead: prepared.native.head, assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId) }
  const binding: McpTtrpgHostingOperation = { kind: change.kind, epochKey: input.epochKey, baseSequence: input.baseSequence,
    ...(change.kind !== 'delegate' && { delegationSequence: change.delegationSequence }) }
  try {
    if (change.kind === 'delegate') await delegateTtrpgOpenTableHostingV1({ ...prepared.nativeInput, decision: 'delegate-this-epoch',
      maximumCostUsdPerCall: change.maximumCostUsdPerCall }, options)
    else if (change.kind === 'stop') await stopTtrpgOpenTableHostingV1({ ...prepared.nativeInput, epochKey: input.epochKey,
      hostingDelegationRef: prepared.native.permission!.sourceRef }, undefined, options)
    else {
      const outcome = await resumeTtrpgOpenTableHostingV1({ ...prepared.nativeInput, aiConfig: useAIConfigStore.getState().config,
        signal: auth.signal, authority: { ...options, assertDispatch: async purpose => {
          await readAuthorizedWorkspace(auth)
          await readMcpConfirmedModelConfig([approvedModels?.[purpose]], new ProjectCopyText('/source_7e455c524a02df4fe6b29328', 'Configure the reviewed native tabletop model in StoryForge.'))
        } } })
      const native = await recoverMcpTtrpgHosting(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, operationId, binding)
      if (!native?.result) throw new ProjectCopyError('/source_acfdd2d4dcb7d5a90735b542', 'The original hosting window could not be verified.')
      return { state: 'completed', result: { ...native.result, handoff: outcome } }
    }
  } catch (error) {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    if (error instanceof McpActionError) throw error
    const native = await recoverMcpTtrpgHosting(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, operationId, binding)
    if (native) return native
    throw error
  }
  const native = await recoverMcpTtrpgHosting(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, operationId, binding)
  if (!native) throw new ProjectCopyError('/source_9e599084992237250abdab07', 'The original tabletop hosting decision could not be verified.')
  return native
}

export async function recoverMcpTtrpgKp(owner: Owner, sessionId: number, viewerKey: string, binding: McpTtrpgKpOperation): Promise<McpResult | undefined> {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.human && seat.claimed && seat.viewerKey === viewerKey)) throw mcpUnavailable()
  const native = await nativeRead(() => readTtrpgOpenTableKpReceiptV1({ scope: owner.scope, sessionId, viewerKey,
    runId: binding.runId, requestKey: binding.requestKey }))
  if (!native || native.operationKey !== binding.operationKey || native.frozenPlanHash !== binding.frozenPlanHash) return undefined
  const original = { sessionId, runId: binding.runId, nativeRequestKey: binding.requestKey, operationKey: native.operationKey, frozenPlanHash: native.frozenPlanHash }
  if (binding.adoptingHash) {
    if (native.adopted?.candidateHash !== binding.adoptingHash) return undefined
    return { state: native.adopted.reconciled ? 'committed' : 'needs_verification', result: { ...original, ...native.adopted } }
  }
  const candidate = native.candidate && { candidateHash: native.candidate.candidateHash, rawResponseHash: native.candidate.rawResponseHash,
    status: native.candidate.artifact.status, paragraphs: native.candidate.narration?.paragraphs.map(row => row.text) ?? [] }
  if (candidate || native.adopted) return { state: 'committed', result: { ...original, candidate, adopted: native.adopted } }
  return { state: native.status === 'failed' ? 'failed' : 'needs_verification', result: { ...original, nativeStatus: native.status, reason: native.terminalReason } }
}

export async function generateMcpTtrpgKp(owner: Owner, auth: McpAuthorization, input: KpGenerate, approved: TtrpgOpenReview,
  model: McpCapturedModel | undefined, bind: (proof: McpTtrpgKpOperation) => Promise<void>): Promise<McpResult> {
  const prepared = await previewMcpTtrpgKpGenerate(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved) || prepared.model.hash !== model?.hash) throw changed()
  const assertDispatch = async () => { await readAuthorizedWorkspace(auth); await assertMcpModelUnchanged(model) }
  const assertTableAuthority = tabletopCommitAuthority(owner, auth, input.sessionId)
  let binding: McpTtrpgKpOperation | undefined
  try {
    await requestTtrpgOpenTableCandidateV1({ ...prepared.nativeInput, purpose: 'kp', rawInput: getProjectCopy().text('/source_f60d3dde5655ce726d252a1b'),
      aiConfig: prepared.config, maximumCostUsd: input.maximumCostUsd, signal: auth.signal }, {
      expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash }, assertDispatch,
      assertCurrent: async session => { await assertTableAuthority(session); await assertMcpModelUnchanged(model) },
      onPrepared: async locator => {
        const original = { ...locator, operationKey: input.operationKey, frozenPlanHash: input.frozenPlanHash }
        await bind(original)
        binding = original
      },
    })
  } catch (error) {
    if (binding) {
      const recovered = await recoverMcpTtrpgKp(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, binding)
      if (recovered) return recovered
    }
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  }
  const recovered = binding && await recoverMcpTtrpgKp(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, binding)
  if (!recovered) throw new ProjectCopyError('/source_d10cd2ee781d750d1f48ccbe', 'The original KP narration request could not be verified.')
  return recovered
}

export async function adoptMcpTtrpgKp(owner: Owner, auth: McpAuthorization, input: KpAdopt, approved: TtrpgOpenReview,
  bind: (proof: McpTtrpgKpOperation) => Promise<void>): Promise<McpResult> {
  const prepared = await previewMcpTtrpgKpAdopt(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved)) throw changed()
  const binding = { runId: input.runId, requestKey: input.nativeRequestKey, operationKey: input.operationKey,
    frozenPlanHash: input.frozenPlanHash, adoptingHash: input.candidateHash }
  await bind(binding)
  try {
    await acceptTtrpgOpenTableCandidateV1({ ...prepared.nativeInput, kind: 'kp', runId: input.runId, requestKey: input.nativeRequestKey,
      candidateHash: input.candidateHash }, { expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
      assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId) })
  } catch (error) {
    const recovered = await recoverMcpTtrpgKp(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, binding)
    if (recovered) return recovered
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  }
  const recovered = await recoverMcpTtrpgKp(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, binding)
  if (!recovered) throw new ProjectCopyError('/source_7f4dccc2c1c3dc73498ecc0e', 'The adopted KP narration could not be verified.')
  return recovered
}

export async function readMcpTtrpgOpenDiscussion(owner: Owner, input: DiscussionRead) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const projection = await nativeRead(() => readTtrpgOpenTableConversationV1({ ...nativeInput, beforeMessageKey: input.beforeMessageKey }))
  await assertOpenViewCurrent(input, projection.sequence)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'discussion', count: projection.messages.length }
  return { review, projection }
}

export async function previewMcpTtrpgOpenMessage(owner: Owner, input: DiscussionSend) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const prepared = await nativeRead(() => previewTtrpgOpenTableMessageV1({ ...nativeInput, request: input.message }))
  if (prepared.head.sequence !== input.baseSequence || prepared.head.stateHash !== input.baseStateHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'send', text: prepared.message.text, audience: prepared.message.audience, question: prepared.question?.text }
  return { review, nativeInput, message: prepared.message }
}

export async function recoverMcpTtrpgOpenMessage(owner: Owner, sessionId: number, seat: SeatIdentity, operationId: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.claimed && item.human)) throw mcpUnavailable()
  const record = await nativeRead(() => readTtrpgOpenTableMessageReceiptV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, submissionKey: operationId }))
  return record && { sessionId, ...record }
}

export async function sendMcpTtrpgOpenMessage(owner: Owner, auth: McpAuthorization, input: DiscussionSend,
  operationId: string, approved: TtrpgOpenReview) {
  const { review, nativeInput, message } = await previewMcpTtrpgOpenMessage(owner, input)
  if (review.name !== approved.name || review.title !== approved.title || review.audience !== approved.audience ||
    review.text !== approved.text || review.question !== approved.question) throw changed()
  const sent = await sendTtrpgOpenTableMessageV1({ ...nativeInput, request: input.message, submissionKey: operationId }, {
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const record = await recoverMcpTtrpgOpenMessage(await readAuthorizedWorkspace(auth), input.sessionId, input, operationId)
  if (!record || record.messageKey !== sent.messageKey || record.text !== message.text || record.audience !== message.audience) {
    throw new ProjectCopyError('/source_21b5403a8ada3f3b37a1149f', 'The original tabletop discussion message could not be verified.')
  }
  return record
}

export async function readMcpTtrpgManualCatalog(owner: Owner, input: ManualCatalog) {
  const requested = { ...input, role: 'player' as const }
  const { lobby, seat, nativeInput } = await readSeat(owner, requested)
  const catalog = await nativeRead(() => readTtrpgOpenManualActionCatalogV1(nativeInput))
  if (catalog.sequence !== input.baseSequence || catalog.stateHash !== input.baseStateHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: 'player', name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'manual-catalog', count: catalog.rules.length }
  return { review, catalog }
}

export async function previewMcpTtrpgManualAction(owner: Owner, input: ManualPropose) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  if (!('actorKey' in seat)) throw mcpUnavailable()
  const request = { ...input.rule, actorKey: seat.actorKey, controllerMode: 'human' as const }
  const args = { ...nativeInput, request, rawInput: input.rawInput, basisHash: input.basisHash }
  const { catalog, rule } = await nativeRead(() => previewTtrpgOpenManualActionV1(args))
  if (catalog.sequence !== input.baseSequence || catalog.stateHash !== input.baseStateHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: 'player', name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'manual-propose', text: input.rawInput,
    action: { label: rule.label, target: rule.targets.find(target => target.key === request.targetKey)?.name ?? '—', bindings: input.rule } }
  return { review, args }
}

export async function recoverMcpTtrpgManualAction(owner: Owner, sessionId: number, viewerKey: string, operationId: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.viewerKey === viewerKey && seat.human && seat.claimed)) throw mcpUnavailable()
  return nativeRead(() => readTtrpgOpenManualSubmissionV1({ scope: owner.scope, sessionId, viewerKey, submissionKey: operationId }))
}

export async function proposeMcpTtrpgManualAction(owner: Owner, auth: McpAuthorization, input: ManualPropose,
  operationId: string, approved: TtrpgOpenReview) {
  const { review, args } = await previewMcpTtrpgManualAction(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const result = await proposeTtrpgOpenManualActionV1({ ...args, submissionKey: operationId }, tabletopCommitAuthority(owner, auth, input.sessionId))
  const actual = await recoverMcpTtrpgManualAction(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, operationId)
  if (!actual || actual.operationKey !== result.operationKey || actual.operationStatus !== result.status) {
    throw new ProjectCopyError('/source_2a5ab7c6f74455f4253d3dfc', 'The original tabletop action proposal could not be verified.')
  }
  return actual
}

export async function previewMcpTtrpgManualResume(owner: Owner, input: ManualResume) {
  const { lobby, seat, nativeInput } = await readSeat(owner, { ...input, role: 'player' })
  const args = { ...nativeInput, epochKey: input.epochKey }
  const pending = await nativeRead(() => readTtrpgOpenManualResumeV1(args))
  if (!pending.canResume || pending.head.sequence !== input.baseSequence || pending.head.stateHash !== input.baseStateHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: 'player', name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'manual-resume', text: pending.text,
    action: { label: pending.request.ruleKey, target: pending.request.targetKey ?? '—', bindings: pending.request } }
  return { args, review }
}

export async function recoverMcpTtrpgManualResume(owner: Owner, sessionId: number, viewerKey: string, epochKey: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === 'player' && seat.viewerKey === viewerKey && seat.human && seat.claimed)) throw mcpUnavailable()
  const original = await nativeRead(() => readTtrpgOpenManualResumeV1({ scope: owner.scope, sessionId, viewerKey, epochKey }))
  return original.result
}

export async function resumeMcpTtrpgManualAction(owner: Owner, auth: McpAuthorization, input: ManualResume, approved: TtrpgOpenReview) {
  const { args, review } = await previewMcpTtrpgManualResume(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const resumed = await resumeTtrpgOpenManualActionV1(args, {
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgManualResume(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, input.epochKey)
  if (!result || result.operationKey !== resumed.operationKey || result.proposalSequence <= input.baseSequence) {
    throw new ProjectCopyError('/source_655af25ccdf8e9133c9cd4f8', 'The saved tabletop action could not be verified in its original window.')
  }
  return result
}

export async function previewMcpTtrpgRiskDecision(owner: Owner, input: RiskDecision) {
  const { review: base, operation } = await readMcpTtrpgOpenTable(owner, input)
  const approver = operation?.approvals.find(item => item.actorKey === input.actorKey)
  if (!operation || operation.operationKey !== input.operationKey || !approver) throw mcpUnavailable()
  if (operation.riskHash !== input.riskHash || operation.status !== 'awaiting-approval') throw changed()
  if (input.decision === 'approve' && !operation.risk.reviewable)
    throw new McpActionError('conflict', new ProjectCopyText('/source_a3858bb9d5fee831aec95028', 'The native table still requires review of the undisclosed consequences.'))
  const review: TtrpgOpenReview = { ...base, part: 'risk-decision', risk: { name: approver.name, rule: operation.ruleLabel ?? '',
    decision: input.decision, lines: [...operation.risk.lines, ...operation.risk.templates.flatMap(template =>
      [template.degree, ...template.lines, ...template.alternatives.flatMap(item => [item.title, ...item.lines])])] } }
  return review
}

export async function recoverMcpTtrpgRiskDecision(owner: Owner, sessionId: number, seat: SeatIdentity, risk: RiskIdentity) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.claimed && item.human)) throw mcpUnavailable()
  return nativeRead(() => readTtrpgOpenTableRiskDecisionV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, ...risk }))
}

export async function decideMcpTtrpgRisk(owner: Owner, auth: McpAuthorization, input: RiskDecision, approved: TtrpgOpenReview) {
  const review = await previewMcpTtrpgRiskDecision(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const { sessionId, role, viewerKey, operationKey, actorKey, decision, riskHash } = input
  const identity = { operationKey, actorKey, decision, riskHash }
  const decide = role === 'host' ? confirmTtrpgOpenHostRiskV1 : confirmTtrpgOpenTableRiskV1
  const event = await decide({ scope: owner.scope, sessionId, viewerKey, ...identity }, {
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgRiskDecision(await readAuthorizedWorkspace(auth), sessionId, input, identity)
  if (!result || result.eventSequence !== event.sequence) throw new ProjectCopyError('/source_f22f2206554133e73a08ee7f', 'The original tabletop risk decision could not be verified.')
  return result
}

export async function previewMcpTtrpgPrivateChoice(owner: Owner, input: PrivateChoicePreview | PrivateChoiceDisclose) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const { operationKey, kind, templateKey } = input
  const projection = await nativeRead(() => prepareTtrpgOpenTablePrivateChoiceV1({ ...nativeInput, operationKey, kind, templateKey }))
  await assertOpenViewCurrent(input, input.baseSequence)
  const disclosing = 'reviewHash' in input
  if (disclosing && projection.reviewHash !== input.reviewHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: disclosing ? 'private-choice-disclose' : 'private-choice-preview',
    consequenceChoice: projection }
  return { review, projection }
}

export async function previewMcpTtrpgConsequenceChoice(owner: Owner, input: ConsequenceSelection) {
  const { review: base, operation } = await readMcpTtrpgOpenTable(owner, input)
  const choice = operation?.risk.choices.find(item => item.kind === input.kind && item.templateKey === input.templateKey)
  if (!operation || operation.operationKey !== input.operationKey || operation.riskHash !== input.riskHash
    || !choice?.canChoose || choice.disclosureHash !== input.disclosureHash
    || !choice.alternatives.some(item => item.alternativeKey === input.alternativeKey)) throw changed()
  const review: TtrpgOpenReview = { ...base, part: 'consequence-choose', consequenceChoice: {
    actorName: operation.actorName, templateKey: choice.templateKey, alternatives: choice.alternatives,
    selectedAlternativeKey: input.alternativeKey, reviewHash: choice.disclosureHash, riskHash: input.riskHash,
  } }
  return { review }
}

export function mcpTtrpgChoiceProof(input: PrivateChoiceDisclose | ConsequenceSelection): McpTtrpgChoiceProof {
  const { operationKey, kind, templateKey, baseSequence, baseStateHash } = input
  const binding = { operationKey, kind, templateKey, baseSequence, baseStateHash }
  if ('reviewHash' in input) return { ...binding, action: 'disclose', reviewHash: input.reviewHash }
  return { ...binding, action: 'choose', alternativeKey: input.alternativeKey, riskHash: input.riskHash,
    ...(input.disclosureHash && { disclosureHash: input.disclosureHash }) }
}

export async function recoverMcpTtrpgChoice(owner: Owner, sessionId: number, seat: SeatIdentity, proof: McpTtrpgChoiceProof) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(row => row.role === seat.role && row.viewerKey === seat.viewerKey && row.human && row.claimed)) throw mcpUnavailable()
  const base = { scope: owner.scope, sessionId, viewerKey: seat.viewerKey }
  return proof.action === 'disclose'
    ? nativeRead(() => readTtrpgOpenTablePrivateChoiceReceiptV1({ ...base, ...proof }))
    : nativeRead(() => readTtrpgOpenTableConsequenceReceiptV1({ ...base, ...proof }))
}

export async function saveMcpTtrpgChoice(owner: Owner, auth: McpAuthorization, input: PrivateChoiceDisclose | ConsequenceSelection, approved: TtrpgOpenReview) {
  const { sessionId, viewerKey, baseSequence, baseStateHash } = input
  const disclosing = 'reviewHash' in input
  const { review } = disclosing ? await previewMcpTtrpgPrivateChoice(owner, input) : await previewMcpTtrpgConsequenceChoice(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const authority = { expectedHead: { sequence: baseSequence, stateHash: baseStateHash }, assertCurrent: tabletopCommitAuthority(owner, auth, sessionId) }
  const eventSequence = await nativeRead(async () => {
    if (disclosing) return (await discloseTtrpgOpenTablePrivateChoiceV1({ scope: owner.scope, ...input }, authority)).eventSequence
    return (await chooseTtrpgOpenTableConsequenceV1({ scope: owner.scope, ...input }, authority)).sequence
  })
  const result = await recoverMcpTtrpgChoice(await readAuthorizedWorkspace(auth), sessionId,
    { viewerKey, role: input.role }, mcpTtrpgChoiceProof(input))
  if (!result || result.eventSequence !== eventSequence) throw new ProjectCopyError('/source_b66bec9d1b44383959ff63ca', 'The original tabletop choice event could not be verified.')
  return result
}

export async function previewMcpTtrpgEffect(owner: Owner, input: EffectReview | EffectPropose) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const location = { scope: owner.scope, sessionId: input.sessionId, viewerKey: nativeInput.viewerKey,
    owner: input.owner, operationKey: input.operationKey, cycleKey: input.cycleKey, workKey: input.workKey }
  const { scope: _scope, ...options } = await nativeRead(() => readTtrpgOpenTableHostConsequenceV1(location))
  const { request } = input
  const draft = request ? await nativeRead(() => prepareTtrpgOpenTableConsequenceV1({ ...location, request })) : undefined
  await assertOpenViewCurrent(input, options.sequence)
  const proposing = 'reviewKey' in input
  if (proposing && (!draft || !draft.reviewable || draft.reviewKey !== input.reviewKey || draft.riskHash !== input.riskHash)) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey, baseSequence: input.baseSequence,
    part: proposing ? 'effect-propose' : 'effect-review', effect: draft ? { title: options.title, draft } : { title: options.title, options } }
  return { review, result: draft ? { ...draft, frozenPlanHash: options.frozenPlanHash } : options }
}

export async function previewMcpTtrpgEffectDecision(owner: Owner, input: EffectDecide) {
  const { review: base, projection } = await readMcpTtrpgOpenTable(owner, { ...input, role: 'player' })
  const location = projection.player?.consequence
  const selected = projection.player?.consequenceApprovals.find(row => row.actorKey === input.actorKey
    && row.reviewKey === input.reviewKey && row.riskHash === input.riskHash)
  if (!location || location.owner !== input.owner || location.operationKey !== input.operationKey
    || location.cycleKey !== input.cycleKey || location.workKey !== input.workKey
    || !selected?.canApprove || (input.decision === 'approve' && !selected.reviewable)) throw changed()
  const review: TtrpgOpenReview = { ...base, part: 'effect-decide', effect: { decision: {
    actorName: selected.actorName, reviewKey: selected.reviewKey, riskHash: selected.riskHash,
    decision: input.decision, lines: selected.lines,
  } } }
  return { review }
}

export function mcpTtrpgEffectProof(input: EffectPropose | EffectDecide): McpTtrpgEffectProof {
  const { owner, operationKey, cycleKey, workKey, reviewKey, riskHash, baseSequence, baseStateHash } = input
  const proof = { owner, operationKey, cycleKey, workKey, reviewKey, riskHash, baseSequence, baseStateHash }
  return 'request' in input ? { ...proof, request: input.request } : { ...proof, actorKey: input.actorKey, decision: input.decision }
}

export async function recoverMcpTtrpgEffect(owner: Owner, sessionId: number, seat: SeatIdentity, proof: McpTtrpgEffectProof) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(row => row.role === seat.role && row.viewerKey === seat.viewerKey && row.human && row.claimed)) throw mcpUnavailable()
  return nativeRead(() => readTtrpgOpenTableConsequenceDecisionV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, ...proof }))
}

export async function saveMcpTtrpgEffect(owner: Owner, auth: McpAuthorization, input: EffectPropose | EffectDecide, approved: TtrpgOpenReview) {
  const { sessionId, viewerKey, baseSequence, baseStateHash } = input
  const proposal = 'request' in input
  const { review } = proposal ? await previewMcpTtrpgEffect(owner, input) : await previewMcpTtrpgEffectDecision(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const authority = { expectedHead: { sequence: baseSequence, stateHash: baseStateHash }, assertCurrent: tabletopCommitAuthority(owner, auth, sessionId) }
  const event = await nativeRead(() => proposal
    ? proposeTtrpgOpenTableConsequenceV1({ ...input, scope: owner.scope }, authority)
    : confirmTtrpgOpenTableConsequenceV1({ ...input, scope: owner.scope }, authority))
  const result = await recoverMcpTtrpgEffect(await readAuthorizedWorkspace(auth), sessionId,
    { role: proposal ? input.role : 'player', viewerKey }, mcpTtrpgEffectProof(input))
  if (!result || result.eventSequence !== event.sequence) throw new ProjectCopyError('/source_59af207b564f9893aec79f85', 'The original tabletop effect event could not be verified.')
  return result
}

export async function previewMcpTtrpgOpenSettlement(owner: Owner, input: Settle) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const operation = await nativeRead(() => readTtrpgOpenTableSettlementV1({ ...nativeInput, operationKey: input.operationKey,
    frozenPlanHash: input.frozenPlanHash }))
  if (operation.baseSequence !== input.baseSequence || operation.baseStateHash !== input.baseStateHash) throw changed()
  if (operation.status !== 'executing' || operation.safetyStatus !== 'active')
    throw new McpActionError('conflict', new ProjectCopyText('/source_a3d82d4586e35d2a5e67fd41', 'The native tabletop action still needs approvals or the table is paused.'))
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'settle', nextStep: operation.nextStepKey }
  return { review, nativeInput }
}

type SettlementIdentity = SeatIdentity & Pick<Settle, 'operationKey' | 'frozenPlanHash' | 'baseSequence'>
export async function recoverMcpTtrpgOpenSettlement(owner: Owner, sessionId: number, input: SettlementIdentity) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(seat => seat.role === input.role && seat.viewerKey === input.viewerKey && seat.human && seat.claimed)) throw mcpUnavailable()
  const progress = await nativeRead(() => readTtrpgOpenTableSettlementV1({ scope: owner.scope, sessionId, viewerKey: input.viewerKey,
    operationKey: input.operationKey, frozenPlanHash: input.frozenPlanHash }))
  return { ...progress, advanced: progress.latestSettlementSequence > input.baseSequence }
}

export async function settleMcpTtrpgOpenAction(owner: Owner, auth: McpAuthorization, input: Settle, approved: TtrpgOpenReview) {
  const { review, nativeInput } = await previewMcpTtrpgOpenSettlement(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await resumeTtrpgOpenTableV1({ ...nativeInput, operationKey: input.operationKey }, {
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  return recoverMcpTtrpgOpenSettlement(await readAuthorizedWorkspace(auth), input.sessionId, input)
}

export async function previewMcpTtrpgHostNarration(owner: Owner, input: Narrate) {
  const selection = { ...input, role: 'host' as const }
  const { review: base, operation } = await readMcpTtrpgOpenTable(owner, selection)
  if (operation?.operationKey !== input.operationKey || operation.nextStepKey !== 'narration' || operation.narrationRecorded)
    throw changed()
  const nativeInput = { scope: owner.scope, sessionId: input.sessionId, viewerKey: input.viewerKey, operationKey: input.operationKey,
    text: input.text, reason: 'host-authored' as const }
  const prepared = await nativeRead(() => previewTtrpgOpenTableHumanNarrationV1(nativeInput))
  if (prepared.head.sequence !== input.baseSequence || prepared.head.stateHash !== input.baseStateHash ||
    prepared.frozenPlanHash !== input.frozenPlanHash) throw changed()
  if (prepared.hasPreviousRequests) throw new McpActionError('conflict', new ProjectCopyText('/source_4bedd36739779cd7aa272fac', 'Resolve the original model narration in the native host table.'))
  const review: TtrpgOpenReview = { ...base, part: 'host-narration', text: prepared.paragraphs.join('\n\n'), listeners: prepared.audience }
  return { review, nativeInput, paragraphs: prepared.paragraphs }
}

export async function recoverMcpTtrpgHostNarration(owner: Owner, sessionId: number, viewerKey: string, operationKey: string, frozenPlanHash: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === viewerKey && item.role === 'host' && item.human && item.claimed)) throw mcpUnavailable()
  const record = await nativeRead(() => readTtrpgOpenTableHumanNarrationReceiptV1({ scope: owner.scope, sessionId, viewerKey, operationKey }))
  return record?.frozenPlanHash === frozenPlanHash ? record : undefined
}

export async function narrateMcpTtrpgOpenAction(owner: Owner, auth: McpAuthorization, input: Narrate, approved: TtrpgOpenReview) {
  const { review, nativeInput, paragraphs } = await previewMcpTtrpgHostNarration(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const committed = await recordTtrpgOpenTableHumanNarrationV1(nativeInput, {
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgHostNarration(await readAuthorizedWorkspace(auth), input.sessionId, input.viewerKey, input.operationKey, input.frozenPlanHash)
  if (!result || result.eventSequence !== committed.sequence || canonicalStringify(result.paragraphs) !== canonicalStringify(paragraphs)) {
    throw new ProjectCopyError('/source_ea814c22f625fbfccf16301a', 'The original native host narration could not be verified.')
  }
  return result
}

export async function previewMcpTtrpgFinishTurn(owner: Owner, input: Finish) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const round = await nativeRead(() => readTtrpgOpenTableWindowV1({ ...nativeInput, epochKey: input.epochKey }))
  if (!round.canClose || round.head.sequence !== input.baseSequence || round.head.stateHash !== input.baseStateHash) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'finish-turn', unknownCalls: round.unknownCalls }
  return { nativeInput, review }
}

export async function recoverMcpTtrpgFinishTurn(owner: Owner, sessionId: number, seat: SeatIdentity, epochKey: string, submissionKey: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.human && item.claimed)) throw mcpUnavailable()
  const round = await nativeRead(() => readTtrpgOpenTableWindowV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, epochKey, submissionKey }))
  if (round.status !== 'closed' || round.closedSequence === null) return undefined
  return { sessionId, epochKey, status: round.status, eventSequence: round.closedSequence, unknownCalls: round.unknownCalls }
}

export async function finishMcpTtrpgTurn(owner: Owner, auth: McpAuthorization, input: Finish, submissionKey: string, approved: TtrpgOpenReview) {
  const { nativeInput, review } = await previewMcpTtrpgFinishTurn(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await finishTtrpgOpenTableWindowV1(nativeInput, { epochKey: input.epochKey, submissionKey,
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgFinishTurn(await readAuthorizedWorkspace(auth), input.sessionId, input, input.epochKey, submissionKey)
  if (!result || result.eventSequence <= input.baseSequence) throw new ProjectCopyError('/source_57a4769e96cf18279d41fad9', 'The original tabletop authorization could not be verified as closed.')
  return result
}

export async function previewMcpTtrpgSafety(owner: Owner, input: Safety) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  if (!lobby.started || !lobby.sessionZeroComplete || lobby.safetyStatus === input.status) throw changed()
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'safety', text: input.reason, safetyStatus: input.status }
  return { nativeInput, review }
}

export async function recoverMcpTtrpgSafety(owner: Owner, sessionId: number, seat: SeatIdentity, submissionKey: string) {
  const lobby = await listMcpTtrpgOpenSeats(owner, sessionId)
  if (!lobby.seats.some(item => item.viewerKey === seat.viewerKey && item.role === seat.role && item.human && item.claimed)) throw mcpUnavailable()
  const result = await nativeRead(() => readTtrpgOpenTableSafetyReceiptV1({ scope: owner.scope, sessionId, viewerKey: seat.viewerKey, submissionKey }))
  return result && { sessionId, ...result }
}

export async function changeMcpTtrpgSafety(owner: Owner, auth: McpAuthorization, input: Safety, submissionKey: string, approved: TtrpgOpenReview) {
  const { nativeInput, review } = await previewMcpTtrpgSafety(owner, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  const event = await changeTtrpgOpenTableSafetyV1({ ...nativeInput, status: input.status, reason: input.reason }, { submissionKey,
    expectedHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
    assertCurrent: tabletopCommitAuthority(owner, auth, input.sessionId),
  }).catch(error => {
    if (error instanceof TtrpgOpenReadConflictV1) throw changed()
    throw error
  })
  const result = await recoverMcpTtrpgSafety(await readAuthorizedWorkspace(auth), input.sessionId, input, submissionKey)
  if (!result || result.status !== input.status || result.reason !== input.reason || result.eventSequence !== event.sequence) {
    throw new ProjectCopyError('/source_705778d6f5dd2de521902785', 'The original tabletop safety event could not be verified.')
  }
  return result
}
