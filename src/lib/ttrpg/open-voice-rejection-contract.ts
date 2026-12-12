import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** A closed negative quality declaration. Positive V1 remains byte/meaning
 * compatible; rejection is never a successful verification or media licence. */
import * as p from './open-contract-parse'
export const TTRPG_OPEN_VOICE_REJECTION_SCHEMA_V1='storyforge.ttrpg-open-voice-quality-rejection' as const
export const TTRPG_OPEN_VOICE_REJECTION_DECISION_V1='reject-this-original-voice-candidate-for-session-use' as const
export function parseTtrpgOpenVoiceQualityRejectionV1(value:unknown){
  const r=p.record(value,['schema','version','decision','candidateHash','sourceEvidenceArtifactHash','runId','contractHash','reviewer',
    'audioContentHash','sourceTextHash','normalizedTextSha256','listening','judgment','independentListening','runtimeReadEvidence','reviewedAt','reason'],new SfForwardedCopy("/source_a8c264b158db5d373324c922",'original voice quality rejection'))
  const reviewer=p.record(r.reviewer,['viewerKey','seatKey'],new SfForwardedCopy("/source_5849d099a23006341c9832a8",'original rejecting reviewer')),e=p.record(r.runtimeReadEvidence,['sessionKey','runtimeSourceHash','sequence','stateHash'],new SfForwardedCopy("/source_1ba8bef97d5015ce9651d7a3",'rejection runtime evidence'))
  return {schema:p.literal(r.schema,TTRPG_OPEN_VOICE_REJECTION_SCHEMA_V1,new SfForwardedCopy("/source_120ad7369ef7ccb81c7370d1",'negative voice review schema')),version:p.literal(r.version,1,new SfForwardedCopy("/source_151dee3841c7dc7a8fd7c903",'negative voice review version')),
    decision:p.literal(r.decision,TTRPG_OPEN_VOICE_REJECTION_DECISION_V1,new SfForwardedCopy("/source_736f5a75eb22b5d46caf09c9",'explicit original rejection')),
    candidateHash:p.hash(r.candidateHash,new SfForwardedCopy("/source_e4d6c03044118a9e45834b82",'rejected candidate')),sourceEvidenceArtifactHash:p.hash(r.sourceEvidenceArtifactHash,new SfForwardedCopy("/source_33ffb6c7a5d063896af28b98",'rejected original source')),
    runId:p.integer(r.runId,new SfForwardedCopy("/source_26ce608335ad5f3dafba78ad",'rejected original Run'),1,Number.MAX_SAFE_INTEGER),contractHash:p.hash(r.contractHash,new SfForwardedCopy("/source_efaf0f9b2ee6eab5f91a1c2e",'rejected original contract')),
    reviewer:{viewerKey:p.key(reviewer.viewerKey,new SfForwardedCopy2("/source_9a7ff4db36fdc7d365f9c26e",'rejecting viewer')),seatKey:p.key(reviewer.seatKey,new SfForwardedCopy2("/source_5eda2375f021a85bf6f398a1",'rejecting seat'))},
    audioContentHash:p.hash(r.audioContentHash,new SfForwardedCopy("/source_ee5bd7d411f4a5943911f926",'rejected actual audio')),sourceTextHash:p.hash(r.sourceTextHash,new SfForwardedCopy("/source_7d76487430ce4c3d654c64a5",'rejected source text')),normalizedTextSha256:p.hash(r.normalizedTextSha256,new SfForwardedCopy("/source_8ed0454f225b5c8918a21a47",'rejected exact reading')),
    listening:p.literal(r.listening,'self-reported-original-listening',new SfForwardedCopy("/source_01864d8cb458fedd52bcbdd3",'personal original listening')),judgment:p.literal(r.judgment,'not-acceptable-to-me',new SfForwardedCopy("/source_a712821bcc124d5a6728abc1",'negative personal quality judgment')),
    independentListening:p.literal(r.independentListening,'unproven',new SfForwardedCopy("/source_07b1d7d95f9ea40d738e8e74",'independent listening remains unproven')),
    runtimeReadEvidence:{sessionKey:p.key(e.sessionKey,new SfForwardedCopy2("/source_fe7a8e600ab4cafcdbe3949f",'rejection session')),runtimeSourceHash:p.hash(e.runtimeSourceHash,new SfForwardedCopy("/source_6033d46e9dc024eba1d07bff",'rejection frozen source')),sequence:p.integer(e.sequence,new SfForwardedCopy("/source_8655013e01e2e16e4d8233c9",'rejection runtime sequence'),0),stateHash:p.hash(e.stateHash,new SfForwardedCopy("/source_e5979bbdd83626f1a3447486",'rejection read-only state'))},
    reviewedAt:p.integer(r.reviewedAt,new SfForwardedCopy("/source_6192a03756ceaed71cb8d67f",'original rejection time'),0,Number.MAX_SAFE_INTEGER),reason:p.text(r.reason,new SfForwardedCopy("/source_46ec30678853b8c2502f4a6e",'personal rejection reason'),2000)}
}
export type TtrpgOpenVoiceQualityRejectionV1=ReturnType<typeof parseTtrpgOpenVoiceQualityRejectionV1>
