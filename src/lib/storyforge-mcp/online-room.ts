import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { isBuiltinWorkspace } from '../workspace/builtin-identity'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { OnlineRoomTransportErrorV1 } from '../online/http-transport'
import { readMountedOnlineRoom, type MountedOnlineRoom, type OnlineRoomPanelRead, type OnlineRoomSetupReview } from '../online/mounted-room'
import { assertOnlineRoomCommandRoleV1, type OnlineRoomCommandReceiptV1, type OnlineRoomMemberV1 } from '../online/room-authority'
import { OnlineRoomCommandRejectedErrorV1 } from '../online/room-client'
import { readPendingGmTransfer, readRoomEventPayload } from '../online/room-management'
import { parseOnlineTtrpgRoomProjectionV1 } from '../online/ttrpg-projection'
import type { WorkspaceScope } from '../types'
import { resolveScope } from '../workspace/scope'
import { assertMcpAuthorization, McpActionError, mcpUnavailable, readMcpAccount, type McpAuthorization } from './authorization'
import type { McpResult } from './receipts'

type Target = { sessionId: number; roomId: string }
type Command = McpToolArguments['storyforge_ttrpg_online_room_command']
type Connect = McpToolArguments['storyforge_ttrpg_online_room_connect']
type Connection = McpToolArguments['storyforge_ttrpg_online_room_connection']
type Manage = McpToolArguments['storyforge_ttrpg_online_room_manage']

export interface McpOnlineRoomGrant extends Target {
  bindingKey: string
  seatKey: string
  scope: WorkspaceScope
  workspaceUid: string
  releaseHash: string
  memberId: string | null
  memberRole: OnlineRoomMemberV1['role'] | null
  actorKey: string | null
  workTitle: string
}

export type McpOnlineRoomOperation =
  | { kind: 'setup'; requestId: string; mode: Connect['mode']; target: Target; setup?: { scopeKey: string; proof: string } }
  | { kind: 'command'; requestId: string; command: Command['kind']; memberId: string; target: Target }
  | { kind: 'management'; requestId: string; action: Manage['action']; cursor: number; memberId: string; target: Target }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_fdb05c91a09a6e381d878793', 'The native room, seat or cursor changed. Review its current state in StoryForge.'))
const unsafeRoomName = (roomId: string) => !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(roomId)
const roomSeats = new WeakMap<MountedOnlineRoom, { signature: string; key: string }>()

function seatSignature(port: MountedOnlineRoom, current: OnlineRoomPanelRead) {
  return current.member ? `member:${current.connectionKey}:${current.member.memberId}` : `draft:${port.reviewSetup('resume').revision}`
}

async function roomOwner(port: MountedOnlineRoom, workspaceUid?: string) {
  const scope = await resolveScope({ scope: port.scope }).catch(() => { throw mcpUnavailable() })
  const [project, work, session] = await Promise.all([
    db.projects.get(scope.projectId), db.works.get(scope.workId), db.productRuntimeSessions.get(port.sessionId),
  ])
  if (!project || isBuiltinWorkspace(project.workspaceUid) || workspaceUid !== undefined && project.workspaceUid !== workspaceUid || work?.kind !== 'ttrpg' || !session || session.kind !== 'ttrpg'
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
    releaseHash: port.releaseHash, memberId: member?.memberId ?? null, memberRole: member?.role ?? null,
    actorKey: member?.actorKey ?? null, workTitle }
  return { product: 'upper.ttrpg' as const,
    scopeKey: ['workspace-ttrpg-online', accountId, workspaceUid, port.sessionId, seatKey, roomId].join(':'), onlineRoom }
}

function assertRoom(auth: McpAuthorization, target: Target, allowChangedRole = false) {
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
  if (!allowChangedRole && ((current.member?.role ?? null) !== grant.memberRole || (current.member?.actorKey ?? null) !== grant.actorKey)) {
    throw new McpActionError('not_available', new ProjectCopyText('/source_c4553a55e39dbaf5e663d0e7', 'This seat changed roles. Authorize the current role in StoryForge.'))
  }
  return { grant, port, current }
}

async function authorizedRoom(auth: McpAuthorization, target: Target, allowChangedRole = false) {
  const binding = assertRoom(auth, target, allowChangedRole)
  await roomOwner(binding.port, binding.grant.workspaceUid)
  return assertRoom(auth, target, allowChangedRole)
}

function describeRoomOwner(grant: McpOnlineRoomGrant, port: MountedOnlineRoom) {
  return { accountId: readMcpAccount().id, workspaceUid: grant.workspaceUid, scope: grant.scope,
    releaseHash: grant.releaseHash, roomId: grant.roomId, sessionId: grant.sessionId, authority: port.authorityKey }
}

export async function readMcpOnlineRoomJournalScope(auth: McpAuthorization, target: Target | undefined = auth.onlineRoom, allowChangedRole = false) {
  if (!target) throw mcpUnavailable()
  const { grant, port, current } = await authorizedRoom(auth, target, allowChangedRole)
  if (!current.member || !port.authorityKey) return undefined
  const owner = { ...describeRoomOwner(grant, port), memberId: current.member.memberId }
  const key = 'online-room-seat:' + await hashCanonicalValue(owner)
  assertRoom(auth, target, allowChangedRole)
  return key
}

export async function readMcpOnlineRoomSetupScope(auth: McpAuthorization, target: Target | undefined = auth.onlineRoom) {
  if (!target) throw mcpUnavailable()
  const { grant, port } = await authorizedRoom(auth, target)
  if (!port.authorityKey) return undefined
  const owner = await hashCanonicalValue(describeRoomOwner(grant, port))
  assertRoom(auth, target)
  return owner
}

export function isMcpRoomAcceptance(operation?: McpOnlineRoomOperation) {
  return operation?.kind === 'management' && operation.action.kind === 'accept-transfer'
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
  const pending = readPendingGmTransfer(current.snapshot?.events ?? [])
  const member = current.member
  const pendingTransfer = member?.role === 'gm' || (member?.role === 'player' && pending?.targetMemberId === member.memberId &&
    pending.expiresAt > Date.now()) ? pending : null
  return { ...describeRoom(port, current), projection, pendingTransfer,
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
  const scopeKey = await readMcpOnlineRoomSetupScope(auth, target)
  const setup = scopeKey ? { scopeKey, proof: await hashCanonicalValue({ request: review.requestId, random: crypto.randomUUID() }) } : undefined
  await record({ kind: 'setup', requestId: review.requestId, mode: args.mode, target, setup })
  try {
    await port.connect(review, () => { assertRoom(auth, args) }, setup?.proof)
  } catch (error) {
    const confirmed = port.read().member
    if (!confirmed || readMountedOnlineRoom(grant.bindingKey) !== port) {
      if (!(error instanceof OnlineRoomTransportErrorV1)) throw error
      const status = error.status
      if (status === 401 || status === 403 || status === 404) throw mcpUnavailable()
      if (status === 409) throw new McpActionError('conflict', new ProjectCopyText('/source_cf8a00f63ac51c417a943c7b', 'The native service refused this room or seat request.'))
      if (status != null && status >= 400 && status < 500 && status !== 408) {
        throw new McpActionError('invalid_input', new ProjectCopyText('/source_bea6d1aa018ebd24b4705814', 'The native room gateway refused the reviewed connection.'))
      }
      return { state: 'needs_verification', result: { ...target, mode: args.mode },
        message: 'Restore your account seat in StoryForge, authorize it again, and check this original operation.' }
    }
  }
  const opened = port.read()
  if (!opened.member || opened.roomId !== grant.roomId) throw new ProjectCopyError('/source_8aec0d2424b41fd2a567583a', 'Verify the original room connection before retrying.')
  grant.memberId = opened.member.memberId
  grant.memberRole = opened.member.role
  grant.actorKey = opened.member.actorKey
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
  if (JSON.stringify(args.payload).length > 64_000) throw new McpActionError('invalid_input', new ProjectCopyText('/source_6c31cf1644864c1a1cf0dff9', 'The native tabletop command exceeds 64 KB.'))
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
    throw new McpActionError(error.code === 'forbidden' ? 'not_available' : 'invalid_input', new ProjectCopyText('/source_ad12730cb42ba6ea96f3ff8a', 'The native online room refused this command.'))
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

export async function readMcpOnlineMembers(auth: McpAuthorization, target: Target) {
  const { port, current } = await authorizedRoom(auth, target)
  if (current.member?.role !== 'gm') throw mcpUnavailable()
  const roster = await port.listMembers(() => { assertRoom(auth, target) })
  const latest = assertRoom(auth, target).current
  return { ...target, cursor: latest.snapshot?.cursor ?? null, ...roster }
}

function managementRoom(auth: McpAuthorization, input: Manage) {
  const binding = assertRoom(auth, input)
  const { member, snapshot } = binding.current
  if (!member || member.role !== (input.action.kind === 'accept-transfer' ? 'player' : 'gm')) throw mcpUnavailable()
  if (!snapshot || snapshot.connection !== 'online' || snapshot.cursor !== input.expectedCursor || snapshot.pendingRequestIds.length) throw changed()
  return { ...binding, member, snapshot }
}

export async function prepareMcpOnlineManagement(auth: McpAuthorization, input: Manage) {
  await authorizedRoom(auth, input)
  const { grant, port, current, member, snapshot } = managementRoom(auth, input)
  const pending = readPendingGmTransfer(snapshot.events)
  const { action } = input
  const readRoster = async () => {
    const roster = await port.listMembers(() => { managementRoom(auth, input) })
    managementRoom(auth, input)
    return roster
  }
  let targetMember: Pick<OnlineRoomMemberV1, 'memberId' | 'displayName' | 'actorKey'> | null = null
  if (action.kind === 'invite') {
    if (action.role === 'player' ? !action.actorKey || !(await readRoster()).playerCharacterKeys?.includes(action.actorKey) : action.actorKey !== undefined) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_df027da046b62fa6aebca994', 'Choose a player character from the mounted release or issue a spectator invitation.'))
    }
  } else if (action.kind === 'propose-transfer') {
    const { members } = await readRoster()
    const target = members.find(row => row.memberId === action.targetMemberId)
    if (target?.role !== 'player' || !target.connected || !target.actorKey) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_1999fb984647958940f5bbab', 'The new GM must be a connected player with an assigned character.'))
    }
    targetMember = { memberId: target.memberId, displayName: target.displayName, actorKey: target.actorKey }
  } else {
    if (!pending || pending.transferId !== action.transferId) throw changed()
    if (action.kind === 'accept-transfer') {
      if (pending.targetMemberId !== member.memberId) throw mcpUnavailable()
      if (pending.expiresAt <= Date.now()) throw changed()
    }
  }
  return { ...describeRoom(port, current), workTitle: grant.workTitle, action, pending, targetMember }
}

export type McpOnlineManagementReview = Awaited<ReturnType<typeof prepareMcpOnlineManagement>>

export async function manageMcpOnlineRoom(auth: McpAuthorization, input: Manage, approved: McpOnlineManagementReview, requestId: string,
  record: (receipt: McpOnlineRoomOperation) => Promise<void>): Promise<McpResult> {
  const reviewed = await prepareMcpOnlineManagement(auth, input)
  if (JSON.stringify([reviewed.pending, reviewed.targetMember]) !== JSON.stringify([approved.pending, approved.targetMember])) throw changed()
  const { port, member, snapshot } = managementRoom(auth, input)
  const { sessionId, roomId, action } = input
  await record({ kind: 'management', action, cursor: snapshot.cursor, memberId: member.memberId, requestId, target: { sessionId, roomId } })
  const authorize = () => { managementRoom(auth, input) }
  try {
    const result = await port.manage(action, { expectedSequence: snapshot.cursor, requestId }, authorize)
    const current = assertRoom(auth, input, action.kind === 'accept-transfer').current
    return { state: 'committed', result: { ...result, roomId, requestId, visibleCursor: current.snapshot?.cursor ?? null } }
  } catch (error) {
    if (!(error instanceof OnlineRoomTransportErrorV1)) throw error
    const status = error.status
    if (status === 401 || status === 403) throw mcpUnavailable()
    if (status === 409) throw changed()
    if (status != null && status >= 400 && status < 500 && status !== 408) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_7d052fc88dccb048e2d70d7c', 'The native room gateway refused the reviewed operation.'))
    }
    return { state: 'needs_verification', result: { roomId, requestId, action: action.kind }, message: action.kind === 'invite'
      ? 'Check this original operation to recover the native invitation receipt.'
      : 'Check this original operation after the native room has synchronized its events.' }
  }
}

export async function recoverMcpOnlineOperation(auth: McpAuthorization, operation: McpOnlineRoomOperation) {
  const accepting = isMcpRoomAcceptance(operation)
  const { port, current } = await authorizedRoom(auth, operation.target, accepting)
  if (operation.kind === 'setup') {
    if (!current.member) return
    if (!operation.setup) return { requestId: operation.requestId, ...describeRoom(port, current) }
    if (await readMcpOnlineRoomSetupScope(auth, operation.target) !== operation.setup.scopeKey) return
    const proof = await port.readSeatSetupEvidence({ requestId: operation.requestId, proof: operation.setup.proof }, () => { assertRoom(auth, operation.target) })
    const binding = assertRoom(auth, operation.target)
    if (proof?.mode !== operation.mode || proof.memberId !== binding.current.member?.memberId) return
    return { ...describeRoom(port, binding.current), ...proof }
  }
  if (operation.kind === 'command' && current.member?.memberId === operation.memberId) {
    const receipt = port.readReceipt(operation.requestId)
    if (receipt) return showReceipt(receipt, current)
    if (current.snapshot?.pendingRequestIds.includes(operation.requestId)) return
    const evidence = await port.readCommandEvidence(operation.requestId, () => { assertRoom(auth, operation.target) })
    if (!evidence) return
    const latest = assertRoom(auth, operation.target).current
    return { ...evidence, roomId: operation.target.roomId, visibleCursor: latest.snapshot?.cursor ?? null,
      connection: latest.snapshot?.connection ?? 'offline' }
  }
  if (operation.kind !== 'management' || current.member?.memberId !== operation.memberId) return
  if (operation.action.kind === 'invite') {
    const invitation = await port.readInvitation(operation.requestId, operation.action, () => { assertRoom(auth, operation.target) })
    if (!invitation) return
    const latest = assertRoom(auth, operation.target).current
    return { ...invitation, roomId: operation.target.roomId, requestId: operation.requestId, visibleCursor: latest.snapshot?.cursor ?? null }
  }
  const event = current.snapshot?.events.find(item => item.sequence === operation.cursor + 1)
  const types = { 'propose-transfer': 'room.gm-transfer.proposed', 'accept-transfer': 'room.gm-transferred',
    'cancel-transfer': 'room.gm-transfer.cancelled' }
  if (!event || event.eventType !== types[operation.action.kind]) return
  const payload = readRoomEventPayload(event)
  if (!payload || payload.operationRef !== await hashCanonicalValue(operation.requestId)) return
  assertRoom(auth, operation.target, accepting)
  const { operationRef: _operationRef, ...details } = payload
  return { ...details, action: operation.action.kind, requestId: operation.requestId, roomId: operation.target.roomId,
    acceptedSequence: event.sequence, resultingStateHash: event.resultingStateHash, visibleCursor: current.snapshot?.cursor ?? null }
}
