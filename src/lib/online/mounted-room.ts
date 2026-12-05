import type { WorkspaceScope } from '../types'
import type { OnlineRoomRosterV1 } from './http-transport'
import type { OnlineRoomCommandEvidenceV1, OnlineRoomCommandKindV1, OnlineRoomCommandReceiptV1, OnlineRoomManagementReviewV1, OnlineRoomMemberV1, OnlineRoomSeatSetupEvidenceV1, OnlineRoomSeatSetupRequestV1 } from './room-authority'
import type { OnlineRoomClientProjectionV1 } from './room-client'
import type { OnlineRoomInvitationAction, OnlineRoomInvitationResult, OnlineRoomManagementAction, OnlineRoomManagementResult } from './room-management'

export type OnlineRoomSetupMode = 'create' | 'join' | 'resume'

export interface OnlineRoomSetupReview {
  mode: OnlineRoomSetupMode
  ready: boolean
  roomId: string
  displayName: string
  releaseHash: string
  revision: string
  requestId: string
  selectedCharacterKeys: readonly string[]
}

export interface OnlineRoomPanelRead {
  roomId: string
  connectionKey: string | null
  member: OnlineRoomMemberV1 | null
  snapshot: OnlineRoomClientProjectionV1 | null
}

export interface MountedOnlineRoom {
  scope: WorkspaceScope
  sessionId: number
  releaseHash: string
  authorityKey: string | null
  read(): OnlineRoomPanelRead
  listMembers(assertMaySend: () => void): Promise<OnlineRoomRosterV1>
  manage(action: OnlineRoomManagementAction, review: OnlineRoomManagementReviewV1, assertMaySend: () => void): Promise<OnlineRoomManagementResult>
  readInvitation(requestId: string, action: OnlineRoomInvitationAction, assertMaySend: () => void): Promise<OnlineRoomInvitationResult | null>
  reviewSetup(mode: OnlineRoomSetupMode): OnlineRoomSetupReview
  connect(review: OnlineRoomSetupReview, assertMaySend: () => void, setupProof?: string): Promise<OnlineRoomPanelRead>
  submit(input: { kind: OnlineRoomCommandKindV1; payload: object; actorKey: string | null; requestId: string;
    expectedSequence: number; assertMaySend: () => void }): Promise<OnlineRoomPanelRead>
  readReceipt(id: string): OnlineRoomCommandReceiptV1 | null
  readCommandEvidence(id: string, assertMaySend: () => void): Promise<OnlineRoomCommandEvidenceV1 | null>
  readSeatSetupEvidence(request: OnlineRoomSeatSetupRequestV1, assertMaySend: () => void): Promise<OnlineRoomSeatSetupEvidenceV1 | null>
  resume(assertMaySend: () => void): Promise<OnlineRoomPanelRead>
  disconnect(assertMaySend: () => void): Promise<void>
}

// A registered delegate belongs to its currently mounted tabletop. It never exposes connection credentials.
const mountedRooms = new Map<string, MountedOnlineRoom>()

export function registerMountedOnlineRoom(key: string, room: MountedOnlineRoom) {
  mountedRooms.set(key, room)
  return () => { if (mountedRooms.get(key) === room) mountedRooms.delete(key) }
}

export function readMountedOnlineRoom(key: string) {
  return mountedRooms.get(key)
}
