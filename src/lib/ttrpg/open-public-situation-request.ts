import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Closed request evidence, not a live permission. A domain event must verify the real seat,
 * original window and source before freezing it; parsing or hashing this object grants nothing. */
import * as p from './open-contract-parse'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { hashCanonicalValue } from '../agent/run/hash'
import { parseTtrpgOpenSituationRuntimeReferencePolicyV1 } from './open-runtime-entity-references'

export const TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1 = Object.freeze({
  purpose: 'public-situation-generation' as const,
  sharingDecision: 'share-this-request-with-current-party' as const,
  delegationDecisions: Object.freeze(['draft-only', 'adopt-this-one-candidate'] as const),
  maximumCandidates: 1 as const, maximumCalls: 1 as const, maximumAiActions: 0 as const,
  parsingThisEvidenceGrantsNoLiveAuthority: true,
})

export function parseTtrpgOpenPublicSituationRequestBasisV1(value: unknown) {
  const r = p.record(value, ['schema', 'version', 'purpose', 'scope', 'sessionKey', 'runtimeSourceHash', 'authorizationRevision',
    'requester', 'authorizationEpochKey', 'requestKey', 'readEvidence', 'recipientActorKeys', 'sourceVisibilityHash', 'sharedRequest', 'delegation',
    ...(value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'runtimeEntityReferencePolicy') ? ['runtimeEntityReferencePolicy'] : [])], new SfForwardedCopy2("/source_02238d13745b0a582620c598",'public situation request basis'))
  const scope = p.record(r.scope, ['projectId', 'worldId', 'workId', 'sessionId'], new SfForwardedCopy2("/source_dfcc2ef7415f5d0ed71233a3",'public request scope'))
  const requester = p.record(r.requester, ['viewerKey', 'seatKey', 'seatRevision'], new SfForwardedCopy2("/source_ce1f4b2795e325f21eab30cc",'public requester'))
  const read = p.record(r.readEvidence, ['sequence', 'stateHash'], new SfForwardedCopy2("/source_4edc619f0e2009148b16b8db",'public request read'))
  const shared = p.record(r.sharedRequest, ['text', 'inputHash', 'decision'], new SfForwardedCopy2("/source_5bb6d760054b45e257923cc5",'shared request'))
  const delegation = p.record(r.delegation, ['decision', 'maximumCandidates', 'maximumCalls', 'maximumAiActions'], new SfForwardedCopy2("/source_7a8a411dc8dcaec7ddfd205b",'public delegation'))
  const recipientActorKeys = p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_2922fbd3ebeadb1773400c96",'public recipients'), 1000, 1)
  if (recipientActorKeys.join('\n') !== [...recipientActorKeys].sort().join('\n')) p.fail(new SfForwardedCopy("/source_58dd0fb1617b1f13d9f85990",'public recipients: 必须按实际角色排序'))
  // Preserve the actual wire input, including whitespace; normalization must not bless different bytes.
  if (typeof shared.text !== 'string' || !shared.text.trim()) p.fail(new SfForwardedCopy("/source_f0061212d12a751a7fea9eb7",'shared request: 输入为空或过长'))
  const runtimeEntityReferencePolicy = Object.prototype.hasOwnProperty.call(r, 'runtimeEntityReferencePolicy') ? parseTtrpgOpenSituationRuntimeReferencePolicyV1(r.runtimeEntityReferencePolicy) : undefined
  if (runtimeEntityReferencePolicy && (runtimeEntityReferencePolicy.consumer !== 'common-party' || runtimeEntityReferencePolicy.references.runtimeSourceHash !== r.runtimeSourceHash)) p.fail(new SfForwardedCopy("/source_87e31f8b778d9d4cd8ee15bd",'共同局势实例策略不属于本次共同用途或冻结来源'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-public-situation-request-basis', new SfForwardedCopy2("/source_fa559ff0a69b571e972d437a",'public request schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_d8db29e9813a644db53a4d91",'public request version')),
    purpose: p.literal(r.purpose, TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1.purpose, new SfForwardedCopy2("/source_f218d257d0b08a2d015e5d16",'public request purpose')),
    scope: { projectId: p.integer(scope.projectId, 'project', 1), worldId: p.integer(scope.worldId, 'world', 1),
      workId: p.integer(scope.workId, 'work', 1), sessionId: p.integer(scope.sessionId, 'session', 1) },
    sessionKey: p.key(r.sessionKey, new SfForwardedCopy3("/source_a0094aca46a3e912c23008ee",'public request session')), runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_7ae35bdf05b78471ddb29140",'public request source')),
    authorizationRevision: p.integer(r.authorizationRevision, new SfForwardedCopy2("/source_785cb40bdd3f66104daada08",'public authorization revision'), 1),
    requester: { viewerKey: p.key(requester.viewerKey, new SfForwardedCopy3("/source_2224ed06aa1ad7e4d8f9a52f",'public requester viewer')), seatKey: p.key(requester.seatKey, new SfForwardedCopy3("/source_279c33aa98602784d72f0fb3",'public requester seat')),
      seatRevision: p.integer(requester.seatRevision, new SfForwardedCopy2("/source_d55c5e32cef20063a710c178",'public requester revision'), 1) },
    authorizationEpochKey: p.key(r.authorizationEpochKey, new SfForwardedCopy3("/source_cb799b9527b8919a94b29b53",'public request epoch')), requestKey: p.key(r.requestKey, new SfForwardedCopy3("/source_e089ac12341a338bc8c5aeef",'public request key')),
    readEvidence: { sequence: p.integer(read.sequence, new SfForwardedCopy2("/source_9f31241cdf8658f6aae84134",'public read sequence')), stateHash: p.hash(read.stateHash, new SfForwardedCopy2("/source_ec2b6f92de9b9b84bb974323",'public read state')) },
    recipientActorKeys, sourceVisibilityHash: p.hash(r.sourceVisibilityHash, new SfForwardedCopy2("/source_aeb63659efb93b9c08ddc4b5",'public source visibility')),
    sharedRequest: { text: shared.text, inputHash: p.hash(shared.inputHash, new SfForwardedCopy2("/source_61992cb4c551fb156332f4ad",'shared input hash')),
      decision: p.literal(shared.decision, TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1.sharingDecision, new SfForwardedCopy2("/source_96d972322debc39050cecce3",'shared input decision')) },
    delegation: { decision: p.oneOf(delegation.decision, TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1.delegationDecisions, new SfForwardedCopy2("/source_50c166afad0e2f766f5c74db",'public delegation decision')),
      maximumCandidates: p.literal(delegation.maximumCandidates, TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1.maximumCandidates, new SfForwardedCopy2("/source_ac0959b725ecaed7319b1305",'public candidate limit')),
      maximumCalls: p.literal(delegation.maximumCalls, TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1.maximumCalls, new SfForwardedCopy2("/source_d94ef293cf96d5cd163bc88e",'public call limit')),
      maximumAiActions: p.literal(delegation.maximumAiActions, TTRPG_OPEN_PUBLIC_SITUATION_REQUEST_POLICY_V1.maximumAiActions, new SfForwardedCopy2("/source_0294f3ba750416e95bd545cb",'public action limit')) },
    ...(runtimeEntityReferencePolicy ? { runtimeEntityReferencePolicy } : {}) }
}
export type TtrpgOpenPublicSituationRequestBasisV1 = ReturnType<typeof parseTtrpgOpenPublicSituationRequestBasisV1>
export async function hashTtrpgOpenPublicSituationRequestBasisV1(value: unknown): Promise<string> {
  const basis = parseTtrpgOpenPublicSituationRequestBasisV1(value)
  if (basis.sharedRequest.inputHash !== await sha256Text(basis.sharedRequest.text)) p.fail(new SfForwardedCopy("/source_22daf746bb67cbec1cf970f9",'shared request: 输入哈希不一致'))
  return hashCanonicalValue(basis)
}
