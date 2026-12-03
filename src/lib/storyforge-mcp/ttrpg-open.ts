import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { readProductRuntimeStateVersion } from '../product/runtime-core'
import {
  previewTtrpgOpenTableMessageV1, readTtrpgOpenHostTableV1, readTtrpgOpenTableConversationV1,
  previewTtrpgOpenManualActionV1, proposeTtrpgOpenManualActionV1, readTtrpgOpenManualActionCatalogV1, readTtrpgOpenManualSubmissionV1,
  readTtrpgOpenTableMessageReceiptV1, readTtrpgOpenTableV1, sendTtrpgOpenTableMessageV1,
} from '../ttrpg/open-table-service'
import { TtrpgOpenReadConflictV1 } from '../ttrpg/open-read-conflict'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import type { ProductRuntimeSession } from '../types'
import { canonicalStringify } from '../agent/run/hash'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type TableRead = McpToolArguments['storyforge_ttrpg_open_table_read']
type DiscussionRead = McpToolArguments['storyforge_ttrpg_open_discussion_read']
type DiscussionSend = McpToolArguments['storyforge_ttrpg_open_discussion_send']
type ManualCatalog = McpToolArguments['storyforge_ttrpg_open_manual_catalog']
type ManualPropose = McpToolArguments['storyforge_ttrpg_open_manual_propose']
type SeatIdentity = Pick<TableRead, 'viewerKey' | 'role'>
const changed = () => new McpActionError('conflict', 'The open table changed. Read its current seat catalog before requesting a view.')

export type TtrpgOpenReview = {
  title: string
  role: TableRead['role']
  name: string
  viewerKey: string
  baseSequence: number
  part: 'table' | 'discussion' | 'send' | 'manual-catalog' | 'manual-propose'
  count?: number
  text?: string
  audience?: string
  question?: string
  action?: { label: string; target: string; bindings: object }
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
  const seats = table.seats.map(({ seatKey, viewerKey, actorKey, controller, name, claimed }) => ({
    role: 'player' as const, seatKey, viewerKey, actorKey, name, claimed, human: ['human', 'hybrid'].includes(controller),
  }))
  const hostSeats = table.hostSeats.map(({ seatKey, viewerKey, claimed }) => ({
    role: 'host' as const, seatKey, viewerKey, name: seatKey, claimed, human: true,
  }))
  return { sessionId, title: table.title, seats: [...seats, ...hostSeats], started: table.started, sessionZeroComplete: table.sessionZeroComplete,
    safetyStatus: table.safetyStatus, baseSequence: head.sequence, baseStateHash: head.stateHash }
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

export async function readMcpTtrpgOpenTable(owner: Owner, input: TableRead) {
  const { lobby, seat, nativeInput } = await readSeat(owner, input)
  const projection = input.role === 'host'
    ? await nativeRead(() => readTtrpgOpenHostTableV1(nativeInput))
    : await nativeRead(() => readTtrpgOpenTableV1(nativeInput))
  await assertOpenViewCurrent(input, projection.sequence)
  const review: TtrpgOpenReview = { title: lobby.title, role: seat.role, name: seat.name, viewerKey: seat.viewerKey,
    baseSequence: input.baseSequence, part: 'table' }
  return { review, projection }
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
