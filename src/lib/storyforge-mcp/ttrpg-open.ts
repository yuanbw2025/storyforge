import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { evaluateCurrentProductEntryV1 } from '../product/product-catalog'
import { readProductRuntimeStateVersion } from '../product/runtime-core'
import {
  readTtrpgOpenHostTableV1, readTtrpgOpenTableConversationV1, readTtrpgOpenTableV1,
} from '../ttrpg/open-table-service'
import { TtrpgOpenReadConflictV1 } from '../ttrpg/open-read-conflict'
import { readTtrpgOpenPreviewEnabledV1 } from '../ttrpg/open-preview-preferences'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { McpActionError, mcpUnavailable } from './authorization'

type Owner = WorkspaceOwnershipResolution
type TableRead = McpToolArguments['storyforge_ttrpg_open_table_read']
type DiscussionRead = McpToolArguments['storyforge_ttrpg_open_discussion_read']
const changed = () => new McpActionError('conflict', 'The open table changed. Read its current seat catalog before requesting a view.')

export type TtrpgOpenReview = {
  title: string
  role: TableRead['role']
  name: string
  viewerKey: string
  baseSequence: number
  part: 'table' | 'discussion'
  count?: number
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
