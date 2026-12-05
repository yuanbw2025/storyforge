import type { OnlineRoomMemberV1, OnlineRoomReviewedInviteReceiptV1, OnlineRoomVisibleEventV1 } from './room-authority'

export type OnlineRoomInvitationAction = { kind: 'invite'; role: 'player' | 'spectator'; actorKey?: string }

export type OnlineRoomManagementAction =
  | OnlineRoomInvitationAction
  | { kind: 'propose-transfer'; targetMemberId: string }
  | { kind: 'accept-transfer' | 'cancel-transfer'; transferId: string }

export type OnlineRoomInvitationResult = Omit<OnlineRoomReviewedInviteReceiptV1, 'inviteToken'> & { action: 'invite' }

export type OnlineRoomManagementResult =
  | OnlineRoomInvitationResult
  | { action: 'propose-transfer'; transferId: string; target: OnlineRoomMemberV1; expiresAt: number; acceptedSequence: number }
  | { action: 'accept-transfer'; transferId: string; formerGm: OnlineRoomMemberV1; gm: OnlineRoomMemberV1; acceptedSequence: number }
  | { action: 'cancel-transfer'; transferId: string; cancelled: true; acceptedSequence: number }

export function readRoomEventPayload(event: OnlineRoomVisibleEventV1) {
  const { publicPayload } = event
  return publicPayload && typeof publicPayload === 'object' && !Array.isArray(publicPayload)
    ? publicPayload as Record<string, unknown> : undefined
}

export function readPendingGmTransfer(events: readonly OnlineRoomVisibleEventV1[]) {
  type Pending = { transferId: string; fromDisplayName: string | null; targetMemberId: string; targetDisplayName: string | null; expiresAt: number }
  let pending: Pending | null = null
  for (const event of events) {
    const payload = readRoomEventPayload(event)
    if (!payload || typeof payload.transferId !== 'string') continue
    if (event.eventType === 'room.gm-transfer.proposed' && typeof payload.targetMemberId === 'string' &&
      typeof payload.expiresAt === 'number' && Number.isSafeInteger(payload.expiresAt)) {
      pending = { transferId: payload.transferId, fromDisplayName: typeof payload.fromDisplayName === 'string' ? payload.fromDisplayName : null,
        targetMemberId: payload.targetMemberId, targetDisplayName: typeof payload.targetDisplayName === 'string' ? payload.targetDisplayName : null,
        expiresAt: payload.expiresAt }
    } else if (pending?.transferId === payload.transferId &&
      (event.eventType === 'room.gm-transfer.cancelled' || event.eventType === 'room.gm-transferred')) {
      pending = null
    }
  }
  return pending
}
