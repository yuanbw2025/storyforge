import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgBoolean, avgEnum, avgHash, avgKey, avgList, avgNumber, avgRecord, avgText, avgUnique } from './protocol-validation'

export const AVG_VOICE_REVIEW_CRITERIA_V1 = ['text-match', 'pronunciation', 'delivery', 'clip-boundaries', 'noise'] as const
export type AvgVoiceReviewCriterionV1 = typeof AVG_VOICE_REVIEW_CRITERIA_V1[number]

/** Native playback observation plus author assessment; this cannot establish
 * listener identity, independent review, certified loudness or commercial QA.
 * The service still binds it to exact same-Work raw bytes and producer proof.
 */
export interface AvgAuthorVoiceEvidenceV1 {
  audioHash: string | null
  requestIdentityHash: string
  audition: {
    generation: string
    outcome: 'ended' | 'failed' | 'interrupted'
    durationMs: number
    playedMs: number
    muted: boolean
    volume: number
    playbackRate: number
    seeked: boolean
  } | null
  checks: Array<{ criterion: AvgVoiceReviewCriterionV1; result: 'pass' | 'fail' | 'unknown'; note: string }>
  note: string
}

export function parseAvgAuthorVoiceEvidenceV1(value: unknown): AvgAuthorVoiceEvidenceV1 {
  const r = avgRecord(value, ['audioHash', 'requestIdentityHash', 'audition', 'checks', 'note'], new SfForwardedCopy("/source_eaedc6e677e516dd167a6079",'voice evidence'))
  const a = r.audition === null ? null : avgRecord(r.audition, ['generation', 'outcome', 'durationMs', 'playedMs', 'muted',
    'volume', 'playbackRate', 'seeked'], new SfForwardedCopy("/source_727b0127863cf7483ccfda17",'voice audition'))
  const audition: AvgAuthorVoiceEvidenceV1['audition'] = a === null ? null : {
    generation: avgKey(a.generation, new SfForwardedCopy("/source_dc192f6848a0af623c62917b",'voice audition generation')),
    outcome: avgEnum(a.outcome, ['ended', 'failed', 'interrupted'], new SfForwardedCopy("/source_60cef7e46e5a9a32f75e53a9",'voice audition outcome')),
    durationMs: avgNumber(a.durationMs, new SfForwardedCopy("/source_c2d8ab4edeec5cb65686205c",'voice audition duration'), 1, 120_000), playedMs: avgNumber(a.playedMs, new SfForwardedCopy("/source_20db5f8e187df02aa04f1f6d",'voice audition position'), 0, 120_000),
    muted: avgBoolean(a.muted, new SfForwardedCopy("/source_60a690a62ac1ce5c4c76c7e3",'voice audition muted')), volume: avgNumber(a.volume, new SfForwardedCopy("/source_9780d14ed90891618140edf7",'voice audition volume'), 0, 1, false),
    playbackRate: avgNumber(a.playbackRate, new SfForwardedCopy("/source_5f8d7c6d8ea6e8901c29ad4c",'voice audition playback rate'), 0.25, 4, false), seeked: avgBoolean(a.seeked, new SfForwardedCopy("/source_c9c3b44973ba8d5e01abd697",'voice audition seeked')),
  }
  if (audition && (!audition.generation.startsWith('audition.') || audition.playedMs > audition.durationMs + 1)) {
    throw new SfProjectCopyError("/source_5b3a6c09ce64c6cbfa0110e3", '[avg-voice] 审听播放身份或实际位置无效')
  }
  const checks = avgUnique(avgList(r.checks, new SfForwardedCopy2("/source_5b20730981659ed83721115b",'voice checks'), value => {
    const c = avgRecord(value, ['criterion', 'result', 'note'], new SfForwardedCopy("/source_5c52e0375e0d977adfd5c3bd",'voice check'))
    return { criterion: avgEnum(c.criterion, AVG_VOICE_REVIEW_CRITERIA_V1, new SfForwardedCopy("/source_b005d4e65e23731b2a6dd42e",'voice criterion')),
      result: avgEnum(c.result, ['pass', 'fail', 'unknown'] as const, new SfForwardedCopy("/source_7879caade9d23d9a5ad6b4dd",'voice result')), note: avgText(c.note, new SfForwardedCopy("/source_17745ff5a83cb0339cd0bd09",'voice check note'), 2000, true) }
  }, AVG_VOICE_REVIEW_CRITERIA_V1.length), c => c.criterion, new SfForwardedCopy("/source_5b20730981659ed83721115b",'voice checks'))
  if (checks.length !== AVG_VOICE_REVIEW_CRITERIA_V1.length) throw new SfProjectCopyError("/source_62c7c1ea0a4b6c382badd876", '[avg-voice] 审听观察项不完整')
  return { audioHash: r.audioHash === null ? null : avgHash(r.audioHash, new SfForwardedCopy("/source_9b93e6951aacdb4b3b7bb39f",'voice observed audio hash')),
    requestIdentityHash: avgHash(r.requestIdentityHash, new SfForwardedCopy("/source_717fd721e7bf61914d922490",'voice observed request identity')), audition, checks, note: avgText(r.note, new SfForwardedCopy("/source_32067f517167f44d37166e4d",'voice observation note'), 4000) }
}
