import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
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
} from '../ttrpg/open-table-service'
import { TtrpgOpenReadConflictV1 } from '../ttrpg/open-read-conflict'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import type { ProductRuntimeSession } from '../types'
import { canonicalStringify } from '../agent/run/hash'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type TableRead = McpToolArguments['storyforge_ttrpg_open_table_read']
type SeatClaim = McpToolArguments['storyforge_ttrpg_open_seat_claim']
type TableStart = McpToolArguments['storyforge_ttrpg_open_start']
type DiscussionRead = McpToolArguments['storyforge_ttrpg_open_discussion_read']
type DiscussionSend = McpToolArguments['storyforge_ttrpg_open_discussion_send']
type ManualCatalog = McpToolArguments['storyforge_ttrpg_open_manual_catalog']
type ManualPropose = McpToolArguments['storyforge_ttrpg_open_manual_propose']
type ManualResume = McpToolArguments['storyforge_ttrpg_open_manual_resume']
type RiskDecision = McpToolArguments['storyforge_ttrpg_open_risk_decide']
type Settle = McpToolArguments['storyforge_ttrpg_open_settle']
type Narrate = McpToolArguments['storyforge_ttrpg_open_host_narrate']
type Finish = McpToolArguments['storyforge_ttrpg_open_finish_turn']
type Safety = McpToolArguments['storyforge_ttrpg_open_safety_change']
type RiskIdentity = Pick<RiskDecision, 'operationKey' | 'actorKey' | 'riskHash' | 'decision'>
type SeatIdentity = Pick<TableRead, 'viewerKey' | 'role'>
const changed = () => new McpActionError('conflict', 'The open table changed. Read its current seat catalog before requesting a view.')

export type TtrpgOpenReview = {
  title: string
  role: TableRead['role']
  name: string
  viewerKey: string
  baseSequence: number
  part: 'table' | 'claim-seat' | 'start' | 'discussion' | 'send' | 'manual-catalog' | 'manual-propose' | 'manual-resume' | 'risk-decision' | 'settle' | 'host-narration' | 'finish-turn' | 'safety'
  count?: number
  text?: string
  audience?: string
  question?: string
  action?: { label: string; target: string; bindings: object }
  risk?: { name: string; rule: string; decision: RiskDecision['decision']; lines: string[] }
  nextStep?: string | null
  listeners?: string[]
  unknownCalls?: number
  safetyStatus?: Safety['status']
  agreement?: Awaited<ReturnType<typeof readTtrpgOpenTableSeatConsentV1>>['agreement']
  aiAdviceAllowed?: boolean
  pendingOpenings?: number
  openingResume?: boolean
  humanSeatRevisions?: Awaited<ReturnType<typeof readTtrpgOpenTableStartV1>>['humanSeatRevisions']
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

async function readSeat(owner: Owner, input: TableRead) {
  const lobby = await listMcpTtrpgOpenSeats(owner, input.sessionId)
  if (lobby.baseSequence !== input.baseSequence || lobby.baseStateHash !== input.baseStateHash) throw changed()
  const seat = lobby.seats.find(item => item.viewerKey === input.viewerKey && item.role === input.role && item.claimed && item.human)
  if (!seat) throw mcpUnavailable()
  return { lobby, seat, nativeInput: { scope: owner.scope, sessionId: input.sessionId, viewerKey: seat.viewerKey } }
}

async function assertOpenViewCurrent(input: TableRead, sequence: number) {
  const head = await readProductRuntimeStateVersion(input.sessionId)
  if (sequence !== input.baseSequence || head.sequence !== input.baseSequence || head.stateHash !== input.baseStateHash) throw changed()
}

function tabletopCommitAuthority(owner: Owner, auth: McpAuthorization, sessionId: number) {
  return async (session: ProductRuntimeSession) => {
    await assertWorkspaceCommitAuthority(auth)
    if (!readTtrpgOpenPreviewEnabledV1() || session.id !== sessionId || session.projectId !== owner.scope.projectId ||
      session.worldId !== owner.scope.worldId || session.workId !== owner.scope.workId || session.kind !== 'ttrpg') throw mcpUnavailable()
  }
}

export async function previewMcpTtrpgSeatClaim(owner: Owner, input: SeatClaim) {
  if (input.role === 'host' && input.aiAdviceAllowed) throw new McpActionError('invalid_input', 'AI advice can only be enabled for a player seat.')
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
    throw Error('The original tabletop seat consent could not be verified.')
  }
  return result
}

export async function previewMcpTtrpgTableStart(owner: Owner, input: TableStart) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const native = await nativeRead(() => readTtrpgOpenTableStartV1(nativeInput))
  if (!native.canContinue) throw mcpUnavailable()
  if (native.head.sequence !== input.baseSequence || native.head.stateHash !== input.baseStateHash || native.complete || !native.allHumansReady) throw changed()
  if (canonicalStringify([...native.requiredItemKeys].sort()) !== canonicalStringify([...input.acceptedItemKeys].sort()))
    throw new McpActionError('invalid_input', 'Confirm every item from the frozen tabletop agreement.')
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
  if (!result) throw Error('The original tabletop opening could not be verified.')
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
    throw Error('The original tabletop discussion message could not be verified.')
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
    throw Error('The original tabletop action proposal could not be verified.')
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
    throw Error('The saved tabletop action could not be verified in its original window.')
  }
  return result
}

export async function previewMcpTtrpgRiskDecision(owner: Owner, input: RiskDecision) {
  const { review: base, operation } = await readMcpTtrpgOpenTable(owner, input)
  const approver = operation?.approvals.find(item => item.actorKey === input.actorKey)
  if (!operation || operation.operationKey !== input.operationKey || !approver) throw mcpUnavailable()
  if (operation.riskHash !== input.riskHash || operation.status !== 'awaiting-approval') throw changed()
  if (input.decision === 'approve' && !operation.risk.reviewable)
    throw new McpActionError('conflict', 'The native table still requires review of the undisclosed consequences.')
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
  if (!result || result.eventSequence !== event.sequence) throw Error('The original tabletop risk decision could not be verified.')
  return result
}

export async function previewMcpTtrpgOpenSettlement(owner: Owner, input: Settle) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const operation = await nativeRead(() => readTtrpgOpenTableSettlementV1({ ...nativeInput, operationKey: input.operationKey,
    frozenPlanHash: input.frozenPlanHash }))
  if (operation.baseSequence !== input.baseSequence || operation.baseStateHash !== input.baseStateHash) throw changed()
  if (operation.status !== 'executing' || operation.safetyStatus !== 'active')
    throw new McpActionError('conflict', 'The native tabletop action still needs approvals or the table is paused.')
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
  if (prepared.hasPreviousRequests) throw new McpActionError('conflict', 'Resolve the original model narration in the native host table.')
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
    throw Error('The original native host narration could not be verified.')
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
  if (!result || result.eventSequence <= input.baseSequence) throw Error('The original tabletop authorization could not be verified as closed.')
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
    throw Error('The original tabletop safety event could not be verified.')
  }
  return result
}
