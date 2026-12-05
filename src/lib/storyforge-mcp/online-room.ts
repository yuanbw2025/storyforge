import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { db } from '../db/schema'
import { readMountedOnlineRoom, type MountedOnlineRoom, type OnlineRoomPanelRead, type OnlineRoomSetupReview } from '../online/mounted-room'
import { assertOnlineRoomCommandRoleV1, type OnlineRoomCommandReceiptV1 } from '../online/room-authority'
import { OnlineRoomCommandRejectedErrorV1 } from '../online/room-client'
import { parseOnlineTtrpgRoomProjectionV1 } from '../online/ttrpg-projection'
import type { WorkspaceScope } from '../types'
import { resolveScope } from '../workspace/scope'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'

type Target = { sessionId: number; roomId: string }
type Command = McpToolArguments['storyforge_ttrpg_online_room_command']
type Connect = McpToolArguments['storyforge_ttrpg_online_room_connect']
type Connection = McpToolArguments['storyforge_ttrpg_online_room_connection']

export interface McpOnlineRoomGrant extends Target {
  bindingKey: string
  seatKey: string
  scope: WorkspaceScope
  workspaceUid: string
  releaseHash: string
  memberId: string | null
  workTitle: string
}

export type McpOnlineRoomOperation =
  | { kind: 'setup'; requestId: string; mode: Connect['mode']; target: Target }
  | { kind: 'command'; requestId: string; command: Command['kind']; memberId: string; target: Target }

const changed = () => new McpActionError('conflict', 'The native room, seat or cursor changed. Review its current state in StoryForge.')
const unsafeRoomName = (roomId: string) => !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(roomId)
const roomSeats = new WeakMap<MountedOnlineRoom, { signature: string; key: string }>()

function seatSignature(port: MountedOnlineRoom, current: OnlineRoomPanelRead) {
  return current.member ? `member:${current.member.memberId}` : `draft:${port.reviewSetup('resume').revision}`
}

async function roomOwner(port: MountedOnlineRoom, workspaceUid?: string) {
  const scope = await resolveScope({ scope: port.scope }).catch(() => { throw mcpUnavailable() })
  const [project, work, session] = await Promise.all([
    db.projects.get(scope.projectId), db.works.get(scope.workId), db.productRuntimeSessions.get(port.sessionId),
  ])
  if (!project || workspaceUid !== undefined && project.workspaceUid !== workspaceUid || work?.kind !== 'ttrpg' || !session || session.kind !== 'ttrpg'
    || session.projectId !== scope.projectId || session.worldId !== scope.worldId || session.workId !== scope.workId
    || session.status === 'archived' || session.productReleaseId == null) throw mcpUnavailable()
  const release = await db.productReleases.get(session.productReleaseId)
  if (release?.contentHash !== port.releaseHash || release.projectId !== scope.projectId || release.worldId !== scope.worldId
    || release.workId !== scope.workId || release.productType !== 'ttrpg') throw mcpUnavailable()
  return { workspaceUid: project.workspaceUid, workTitle: work.title }
}

export async function prepareMcpOnlineRoomGrant(bindingKey: string, accountId: string) {
  const port = readMountedOnlineRoom(bindingKey)
  if (!port) throw mcpUnavailable()
  const { workspaceUid, workTitle } = await roomOwner(port)
  const current = port.read()
  const { roomId, member } = current
  if (unsafeRoomName(roomId) || readMountedOnlineRoom(bindingKey) !== port) throw mcpUnavailable()
  const signature = seatSignature(port, current)
  const previous = roomSeats.get(port)
  const seatKey = previous?.signature === signature ? previous.key : crypto.randomUUID()
  roomSeats.set(port, { signature, key: seatKey })
  const onlineRoom: McpOnlineRoomGrant = { bindingKey, seatKey, roomId, sessionId: port.sessionId, scope: port.scope, workspaceUid,
    releaseHash: port.releaseHash, memberId: member?.memberId ?? null, workTitle }
  return { product: 'upper.ttrpg' as const,
    scopeKey: ['workspace-ttrpg-online', accountId, workspaceUid, port.sessionId, seatKey, roomId].join(':'), onlineRoom }
}

function assertRoom(auth: McpAuthorization, target: Target) {
  assertMcpAuthorization(auth)
  const grant = auth.onlineRoom
  if (auth.capability !== 'workspace-ttrpg-online' || !grant || grant.sessionId !== target.sessionId || grant.roomId !== target.roomId) throw mcpUnavailable()
  const port = readMountedOnlineRoom(grant.bindingKey)
  const { scope } = grant
  if (!port || port.sessionId !== grant.sessionId || port.releaseHash !== grant.releaseHash || scope.projectId !== port.scope.projectId
    || scope.worldId !== port.scope.worldId || scope.workId !== port.scope.workId) throw mcpUnavailable()
  const current = port.read()
  const seat = roomSeats.get(port)
  if (current.roomId !== grant.roomId || (current.member?.memberId ?? null) !== grant.memberId || !seat || seat.key !== grant.seatKey
    || seat.signature !== seatSignature(port, current)) throw mcpUnavailable()
  return { grant, port, current }
}

async function authorizedRoom(auth: McpAuthorization, target: Target) {
  const binding = assertRoom(auth, target)
  await roomOwner(binding.port, binding.grant.workspaceUid)
  return assertRoom(auth, target)
}

function describeRoom(port: MountedOnlineRoom, current: OnlineRoomPanelRead) {
  const { snapshot } = current
  return { sessionId: port.sessionId, roomId: current.roomId, releaseHash: port.releaseHash, connection: snapshot?.connection ?? 'offline',
    member: current.member, cursor: snapshot?.cursor ?? null, pendingRequestIds: snapshot?.pendingRequestIds ?? [],
    lastErrorCode: snapshot?.lastErrorCode ?? null }
}

export async function readMcpOnlineRoom(auth: McpAuthorization, args: Partial<Target>) {
  const grant = auth.onlineRoom
  if (!grant) throw mcpUnavailable()
  const target = { sessionId: args.sessionId ?? grant.sessionId, roomId: args.roomId ?? grant.roomId }
  const { port, current } = await authorizedRoom(auth, target)
  const projection = current.snapshot?.projection == null ? null : parseOnlineTtrpgRoomProjectionV1(current.snapshot.projection)
  return { ...describeRoom(port, current), projection,
    ...(current.member ? {} : { setup: (['create', 'join', 'resume'] as const).filter(mode => port.reviewSetup(mode).ready) }) }
}

export async function readMcpOnlineRoomEvents(auth: McpAuthorization, args: McpToolArguments['storyforge_ttrpg_online_room_events']) {
  const { current } = await authorizedRoom(auth, args)
  if (!current.member || !current.snapshot) throw mcpUnavailable()
  const events = current.snapshot.events.filter(event => event.sequence > (args.afterSequence ?? 0))
  const limit = args.limit ?? 16
  return { cursor: current.snapshot.cursor, events: events.slice(0, limit), nextAfterSequence: events.length > limit ? events[limit - 1].sequence : null }
}

export async function prepareMcpOnlineSetup(auth: McpAuthorization, args: Connect) {
  const { port, grant, current } = await authorizedRoom(auth, args)
  const review = port.reviewSetup(args.mode)
  if (current.member || !review.ready || review.roomId !== grant.roomId || review.releaseHash !== grant.releaseHash) throw mcpUnavailable()
  return { ...review, workTitle: grant.workTitle }
}

export type McpOnlineSetupReview = Awaited<ReturnType<typeof prepareMcpOnlineSetup>>

export async function connectMcpOnlineRoom(auth: McpAuthorization, args: Connect, review: OnlineRoomSetupReview,
  record: (receipt: McpOnlineRoomOperation) => Promise<void>): Promise<McpResult> {
  const current = await prepareMcpOnlineSetup(auth, args)
  if (current.revision !== review.revision || current.requestId !== review.requestId) throw changed()
  const { port, grant } = assertRoom(auth, args)
  const target = { sessionId: args.sessionId, roomId: args.roomId }
  await record({ kind: 'setup', requestId: review.requestId, mode: args.mode, target })
  await port.connect(review, () => { assertRoom(auth, args) }).catch(error => {
    const confirmed = port.read().member
    if (!confirmed || readMountedOnlineRoom(grant.bindingKey) !== port) throw error
    // The native hosted service gave the panel this member even if the initial projection failed.
  })
  const opened = port.read()
  if (!opened.member || opened.roomId !== grant.roomId) throw new Error('Verify the original room connection before retrying.')
  grant.memberId = opened.member.memberId
  const seat = roomSeats.get(port)
  if (seat?.key === grant.seatKey) seat.signature = seatSignature(port, opened)
  assertRoom(auth, args)
  return { state: 'committed', result: { requestId: review.requestId, ...describeRoom(port, opened) } }
}

export async function prepareMcpOnlineCommand(auth: McpAuthorization, args: Command) {
  const { port, current } = await authorizedRoom(auth, args)
  const { member, snapshot } = current
  if (!member || !snapshot || snapshot.connection !== 'online' || snapshot.cursor !== args.expectedCursor || snapshot.pendingRequestIds.length) throw changed()
  const actorKey = args.actorKey === undefined ? member.actorKey : args.actorKey
  if (member.role !== 'gm' && actorKey !== member.actorKey) throw mcpUnavailable()
  try { assertOnlineRoomCommandRoleV1(member, { kind: args.kind, actorKey }) }
  catch { throw mcpUnavailable() }
  if (JSON.stringify(args.payload).length > 64_000) throw new McpActionError('invalid_input', 'The native tabletop command exceeds 64 KB.')
  return { room: describeRoom(port, current), kind: args.kind, actorKey, payload: args.payload, cursor: snapshot.cursor }
}

export type McpOnlineCommandReview = Awaited<ReturnType<typeof prepareMcpOnlineCommand>>

function showReceipt(receipt: OnlineRoomCommandReceiptV1, current: OnlineRoomPanelRead) {
  return { roomId: current.roomId, requestId: receipt.requestId, acceptedSequence: receipt.acceptedSequence,
    eventType: receipt.event.eventType, resultingStateHash: receipt.event.resultingStateHash,
    visibleCursor: current.snapshot?.cursor ?? null, connection: current.snapshot?.connection ?? 'offline' }
}

export async function sendMcpOnlineCommand(auth: McpAuthorization, args: Command, approved: McpOnlineCommandReview, requestId: string,
  record: (receipt: McpOnlineRoomOperation) => Promise<void>): Promise<McpResult> {
  const current = await prepareMcpOnlineCommand(auth, args)
  if (current.cursor !== approved.cursor || current.actorKey !== approved.actorKey || current.room.member?.role !== approved.room.member?.role) throw changed()
  const { port, grant } = assertRoom(auth, args)
  if (!grant.memberId) throw mcpUnavailable()
  await record({ kind: 'command', requestId, command: args.kind, memberId: grant.memberId,
    target: { roomId: args.roomId, sessionId: args.sessionId } })
  const native = await port.submit({ kind: args.kind, payload: args.payload, actorKey: current.actorKey, requestId,
    expectedSequence: args.expectedCursor, assertMaySend: () => { assertRoom(auth, args) } }).catch(error => {
    if (!(error instanceof OnlineRoomCommandRejectedErrorV1)) throw error
    if (error.code === 'stale_cursor') throw changed()
    throw new McpActionError(error.code === 'forbidden' ? 'not_available' : 'invalid_input', 'The native online room refused this command.')
  })
  assertRoom(auth, args)
  const receipt = port.readReceipt(requestId)
  if (receipt) return { state: 'committed', result: showReceipt(receipt, native) }
  return { state: 'needs_verification', result: { requestId, ...describeRoom(port, native) }, message: 'Recover the original pending room command.' }
}

export async function prepareMcpOnlineConnection(auth: McpAuthorization, args: Connection) {
  const { port, current } = await authorizedRoom(auth, args)
  if (!current.member) throw mcpUnavailable()
  return { action: args.action, ...describeRoom(port, current) }
}

export type McpOnlineConnectionReview = Awaited<ReturnType<typeof prepareMcpOnlineConnection>>

export async function changeMcpOnlineConnection(auth: McpAuthorization, args: Connection, review: McpOnlineConnectionReview): Promise<McpResult> {
  const { port, current } = await authorizedRoom(auth, args)
  const actualPending = current.snapshot?.pendingRequestIds ?? []
  if (!current.member || current.member.memberId !== review.member?.memberId ||
    JSON.stringify(actualPending) !== JSON.stringify(review.pendingRequestIds)) throw changed()
  const authorize = () => { assertRoom(auth, args) }
  if (args.action === 'leave') {
    await port.disconnect(authorize)
    return { state: 'completed', result: { roomId: args.roomId, state: 'left' } }
  }
  const recovered = await port.resume(authorize)
  assertRoom(auth, args)
  const receipts = actualPending.flatMap(requestId => {
    const receipt = port.readReceipt(requestId)
    return receipt ? [showReceipt(receipt, recovered)] : []
  })
  return { state: recovered.snapshot?.pendingRequestIds.length ? 'needs_verification' : 'completed',
    result: { ...describeRoom(port, recovered), receipts } }
}

export async function recoverMcpOnlineOperation(auth: McpAuthorization, operation: McpOnlineRoomOperation) {
  const { port, current } = await authorizedRoom(auth, operation.target)
  if (operation.kind === 'setup' && current.member) return { requestId: operation.requestId, ...describeRoom(port, current) }
  if (operation.kind === 'command' && current.member?.memberId === operation.memberId) {
    const receipt = port.readReceipt(operation.requestId)
    if (receipt) return showReceipt(receipt, current)
  }
}
