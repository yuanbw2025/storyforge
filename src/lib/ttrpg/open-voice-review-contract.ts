import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** A person's declaration about one original candidate. This is neither a
 * rights declaration, independent listening evidence nor a runtime adoption. */
import * as p from './open-contract-parse'

export const TTRPG_OPEN_VOICE_REVIEW_DECISION_V1 = 'accept-this-original-voice-candidate-for-review' as const
export const TTRPG_OPEN_VOICE_REVIEW_SCHEMA_V1 = 'storyforge.ttrpg-open-voice-quality-review' as const
export function parseTtrpgOpenVoiceQualityReviewV1(value: unknown) {
  const r = p.record(value, ['schema','version','decision','candidateHash','sourceEvidenceArtifactHash','runId','contractHash',
    'reviewer','audioContentHash','sourceTextHash','normalizedTextSha256','listening','judgment','independentListening',
    'runtimeReadEvidence','reviewedAt'], new SfForwardedCopy("/source_4232aee594692a915944b11f",'original voice quality review'))
  const reviewer = p.record(r.reviewer, ['viewerKey','seatKey'], new SfForwardedCopy("/source_1cb7e2e106fd1b6ad347683f",'original voice reviewer'))
  const e = p.record(r.runtimeReadEvidence, ['sessionKey','runtimeSourceHash','sequence','stateHash'], new SfForwardedCopy("/source_fb093a3ab8cb01dbc86db2de",'voice review runtime evidence'))
  return {
    schema: p.literal(r.schema, TTRPG_OPEN_VOICE_REVIEW_SCHEMA_V1, new SfForwardedCopy("/source_024d7789d435176536ea9e2d",'voice quality review schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy("/source_b0e737aebb5116465cec9c2d",'voice quality review version')),
    decision: p.literal(r.decision, TTRPG_OPEN_VOICE_REVIEW_DECISION_V1, new SfForwardedCopy("/source_b39feceee970c7b2ac35e28a",'explicit original voice quality review')),
    candidateHash: p.hash(r.candidateHash, new SfForwardedCopy("/source_b6ef19eb0fa87f3ac19963ae",'reviewed original candidate')),
    sourceEvidenceArtifactHash: p.hash(r.sourceEvidenceArtifactHash, new SfForwardedCopy("/source_4140366054dc5ac7f4312e89",'original source evidence')),
    runId: p.integer(r.runId, new SfForwardedCopy("/source_d6191591564d664cc57ac8ac",'original reviewed Run'), 1, Number.MAX_SAFE_INTEGER), contractHash: p.hash(r.contractHash, new SfForwardedCopy("/source_56ef36dbf07fbde1197a3377",'original reviewed contract')),
    reviewer: { viewerKey: p.key(reviewer.viewerKey, new SfForwardedCopy2("/source_703da5d575ccc60f0e4dccbd",'original reviewer')), seatKey: p.key(reviewer.seatKey, new SfForwardedCopy2("/source_a9c085fce88cb0584fb7d136",'original reviewer seat')) },
    audioContentHash: p.hash(r.audioContentHash, new SfForwardedCopy("/source_74081d179f5ed408d5572017",'reviewed original audio')), sourceTextHash: p.hash(r.sourceTextHash, new SfForwardedCopy("/source_563ea482f29f311251d7a738",'reviewed original source')),
    normalizedTextSha256: p.hash(r.normalizedTextSha256, new SfForwardedCopy("/source_ddeda970354d03e56fe032b7",'reviewed original reading')),
    listening: p.literal(r.listening, 'self-reported-original-listening', new SfForwardedCopy("/source_1002e04b2787d87f8d9bd555",'personal listening declaration')),
    judgment: p.literal(r.judgment, 'acceptable-to-me', new SfForwardedCopy("/source_d0c1d29dd586e8f850ad652b",'personal quality judgment')),
    independentListening: p.literal(r.independentListening, 'unproven', new SfForwardedCopy("/source_07b1d7d95f9ea40d738e8e74",'independent listening remains unproven')),
    runtimeReadEvidence: { sessionKey: p.key(e.sessionKey, new SfForwardedCopy2("/source_22a3934bea485aed753ecaab",'review runtime session')), runtimeSourceHash: p.hash(e.runtimeSourceHash, new SfForwardedCopy("/source_197f0700c92406a3d60ee41c",'review runtime source')),
      sequence: p.integer(e.sequence, new SfForwardedCopy("/source_96ae4f22be05ca127c407785",'review runtime sequence'), 0), stateHash: p.hash(e.stateHash, new SfForwardedCopy("/source_fb866d9898e7b02493112b01",'review read-only runtime hash')) },
    reviewedAt: p.integer(r.reviewedAt, new SfForwardedCopy("/source_95ad2486d9e652217bd97019",'personal review time'), 0, Number.MAX_SAFE_INTEGER),
  }
}
export type TtrpgOpenVoiceQualityReviewV1 = ReturnType<typeof parseTtrpgOpenVoiceQualityReviewV1>
