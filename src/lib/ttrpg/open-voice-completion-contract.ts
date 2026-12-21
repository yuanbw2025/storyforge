import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Portable data about an observed original terminal. The bounded canonical
 * event string keeps runtime parsing independent of the Harness replay code;
 * consumers must also verify the exact retained bodies and actual event log. */
import { canonicalStringify } from '../agent/run/hash'
import * as p from './open-contract-parse'

export function parseTtrpgOpenVoiceCompletionV1(value: unknown) {
  const r = p.record(value, ['schema','version','sourceEvidenceArtifactHash','candidateHash','reviewArtifactHash',
    'verificationArtifactHash','receiptHash','completionEventsJson'], new SfForwardedCopy2("/source_9a9343d92dcdd6d60e4c046a",'original voice completion'))
  if (typeof r.completionEventsJson !== 'string' || new TextEncoder().encode(r.completionEventsJson).length > 262144) p.fail(new SfForwardedCopy("/source_c153c674ec77803fe3f309d0",'原配音完成事件字节超限'))
  const events = p.list(p.json(r.completionEventsJson), new SfForwardedCopy3("/source_b34c549f785b005068d92d02",'original completion events'), e => p.object(e, new SfForwardedCopy2("/source_c90cbfaaf12a303a97141877",'original completion event')), 128, 1)
  if (canonicalStringify(events) !== r.completionEventsJson) p.fail(new SfForwardedCopy("/source_30d2eb2e9fb3181dde09ef81",'原配音完成事件不是规范 JSON'))
  return {
    schema: p.literal(r.schema, 'storyforge.ttrpg-open-voice-generation-completion', new SfForwardedCopy2("/source_d2c5b9e8434435b8e50cc6ab",'voice completion schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_f8fcb3917bf39ead4cdc21d3",'voice completion version')),
    sourceEvidenceArtifactHash: p.hash(r.sourceEvidenceArtifactHash, new SfForwardedCopy2("/source_466761b1b3dd00de8afd5549",'completed source capsule')),
    candidateHash: p.hash(r.candidateHash, new SfForwardedCopy2("/source_810032571b9844b896fa1a14",'completed original candidate')),
    reviewArtifactHash: p.hash(r.reviewArtifactHash, new SfForwardedCopy2("/source_cf8c08bb2437bb8eae3cec7b",'completed personal review')),
    verificationArtifactHash: p.hash(r.verificationArtifactHash, new SfForwardedCopy2("/source_0372e855215e90e4513afed6",'completed original verification')),
    receiptHash: p.hash(r.receiptHash, new SfForwardedCopy2("/source_38fb076963b97809ced80e14",'completed original receipt')),
    completionEventsJson: r.completionEventsJson,
  }
}
export type TtrpgOpenVoiceCompletionV1 = ReturnType<typeof parseTtrpgOpenVoiceCompletionV1>
