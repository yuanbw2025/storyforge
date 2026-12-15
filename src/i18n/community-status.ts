import type { LangCode } from './catalog'
import { displayCommunitySharing, type CommunitySharingKey } from './community-sharing'
import { ProjectCopyFragment } from './project-copy-value'
import type { CommercialListingStatusV1 } from '../lib/commercial/authority'
import type {
  CommercialIncidentV1, CommercialPayoutAccountV1, CommercialSupportTicketV1,
  CommercialPayoutV1, CommercialDeletionRequestV1,
} from '../lib/commercial/operations-authority'
import type { CommunityLfgApplicationV1, CommunityLfgAttendanceV1, CommunityReportViewV1 } from '../lib/community/authority'

type Status = CommercialListingStatusV1 | NonNullable<CommunityReportViewV1['action']>
  | (CommercialIncidentV1 | CommercialPayoutAccountV1 | CommercialSupportTicketV1
    | CommercialPayoutV1 | CommercialDeletionRequestV1 | CommunityLfgApplicationV1
    | CommunityLfgAttendanceV1 | CommunityReportViewV1)['status']

const keys = {
  'draft': 'state_draft',
  'suspended': 'state_suspended',
  'pending': 'state_pending',
  'accepted': 'state_accepted',
  'waitlisted': 'state_waitlisted',
  'declined': 'state_declined',
  'confirmed': 'state_confirmed',
  'no-show': 'state_no_show',
  'replaced': 'state_replaced',
  'open': 'state_open',
  'dismissed': 'state_dismissed',
  'actioned': 'state_actioned',
  'appealed': 'state_appealed',
  'resolved': 'state_resolved',
  'none': 'state_none',
  'warning': 'state_warning',
  'suspend': 'state_suspend',
  'remove': 'state_remove',
  'pending-verification': 'state_pending_verification',
  'verified': 'state_verified',
  'restricted': 'state_restricted',
  'requested': 'state_requested',
  'submitted': 'state_submitted',
  'paid': 'state_paid',
  'failed': 'state_failed',
  'waiting-requester': 'state_waiting_requester',
  'waiting-support': 'state_waiting_support',
  'closed': 'state_closed',
  'executing': 'state_executing',
  'completed': 'state_completed',
  'legal-hold': 'state_legal_hold',
  'investigating': 'state_investigating',
  'identified': 'state_identified',
  'monitoring': 'state_monitoring',
  approved: 'status_approved',
  rejected: 'status_rejected',
  withdrawn: 'status_withdrawn',
  published: 'status_published',
  'changes-requested': 'status_needs_changes',
} as const satisfies Record<Status, CommunitySharingKey>

export function communityStateLabel(locale: LangCode, status: Status) {
  return displayCommunitySharing(locale, Object.prototype.hasOwnProperty.call(keys, status) ? keys[status] : 'unknownStatus')
}

export class CommunityStateCaption extends ProjectCopyFragment {
  constructor(private readonly status: Status) { super(status) }
  formatNative(locale: LangCode) { return communityStateLabel(locale, this.status) }
}
