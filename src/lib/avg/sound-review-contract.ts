import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseAvgReviewFieldsV1, type AvgReviewIssuesV1 } from './artifact-contract'
import { avgBoolean, avgEnum, avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgText, avgUnique } from './protocol-validation'

export const AVG_SOUND_REVIEW_CRITERIA_V1 = ['purpose-fit', 'noise-distortion', 'clip-boundaries', 'instrumental-only', 'loop-seam'] as const
export type AvgSoundReviewCriterionV1 = typeof AVG_SOUND_REVIEW_CRITERIA_V1[number]
export interface AvgAuthorSoundEvidenceV1 {
  audioHash: string | null
  requestIdentityHash: string
  audition: {
    generation: string; outcome: 'ended' | 'failed' | 'interrupted'
    durationMs: number; playedMs: number; completedCycles: number; continuousLoops: number
    muted: boolean; volume: number; playbackRate: number; seeked: boolean
  } | null
  checks: Array<{ criterion: AvgSoundReviewCriterionV1; result: 'pass' | 'fail' | 'unknown'; note: string }>
  note: string
}

/** Explicit sound observation, not a voice transcript, model score, verified
 * listener identity, independent review or commercial quality certificate. */
export type AvgSoundReviewIssuesV3 = Pick<AvgReviewIssuesV1, 'targetKey' | 'observations' | 'unobserved' | 'issues'> & {
  schema: 'storyforge.avg.review-issues'; version: 3; soundEvidence: AvgAuthorSoundEvidenceV1
  audioEvidence?: never; visualEvidence?: never
}
export function parseAvgAuthorSoundReviewV3(value: unknown): AvgSoundReviewIssuesV3 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'targetKey', 'observations', 'unobserved', 'issues', 'soundEvidence'], new SfForwardedCopy("/source_d3eb33a6988ee81c9411a305",'sound review'))
  if (r.schema !== 'storyforge.avg.review-issues' || r.version !== 3) throw new SfProjectCopyError("/source_a8a3c9e279f54104ba14b79e", '[avg-sound-review] 需要独立的声音观察版本，不能借用配音或图像评审')
  const fields = parseAvgReviewFieldsV1(r)
  const e = avgRecord(r.soundEvidence, ['audioHash', 'requestIdentityHash', 'audition', 'checks', 'note'], new SfForwardedCopy("/source_52906f42e8f58ce53e57fd33",'sound observation'))
  const a = e.audition === null ? null : avgRecord(e.audition, ['generation', 'outcome', 'durationMs', 'playedMs', 'completedCycles',
    'continuousLoops', 'muted', 'volume', 'playbackRate', 'seeked'], new SfForwardedCopy("/source_6652f015d3db5ae71a273e18",'sound audition'))
  const audition: AvgAuthorSoundEvidenceV1['audition'] = a === null ? null : {
    generation: avgKey(a.generation, new SfForwardedCopy("/source_00cae9e2bceae009becf24e3",'sound playback generation')), outcome: avgEnum(a.outcome, ['ended', 'failed', 'interrupted'], new SfForwardedCopy("/source_bad59ebb0dc877e252eb6366",'sound playback outcome')),
    durationMs: avgNumber(a.durationMs, new SfForwardedCopy("/source_ffad98fa112386ab59dac2c0",'sound playback duration'), 1, 120_000), playedMs: avgNumber(a.playedMs, new SfForwardedCopy("/source_87501dab2d645861d251075f",'sound played duration'), 0, 960_001),
    completedCycles: avgNumber(a.completedCycles, new SfForwardedCopy("/source_52c17107b4deef290bb852d6",'sound complete cycles'), 0, 8), continuousLoops: avgNumber(a.continuousLoops, new SfForwardedCopy("/source_ff633825df772c8c1f613710",'sound continuous transitions'), 0, 7),
    muted: avgBoolean(a.muted, new SfForwardedCopy("/source_da7ea05f7a013e20483038a1",'sound muted')), volume: avgNumber(a.volume, new SfForwardedCopy("/source_3e70bd613f0d0f32ca35d0c5",'sound volume'), 0, 1, false),
    playbackRate: avgNumber(a.playbackRate, new SfForwardedCopy("/source_6225496cf1ffff36a864b0e6",'sound playback rate'), .25, 4, false), seeked: avgBoolean(a.seeked, new SfForwardedCopy("/source_6c3510b0d8a67faf245b9098",'sound seeked')),
  }
  if (audition && (!audition.generation.startsWith('audition.') || audition.continuousLoops > audition.completedCycles
    || audition.playedMs > audition.durationMs * Math.min(8, audition.completedCycles + 1) + 1)) throw new SfProjectCopyError("/source_9ffb4d68311db4acf7414caf", '[avg-sound-review] 播放代际、循环或实际播放时长无效')
  const checks = avgUnique(avgList(e.checks, new SfForwardedCopy2("/source_02ac0e0892d59289dac5aacc",'sound checks'), value => {
    const c = avgRecord(value, ['criterion', 'result', 'note'], new SfForwardedCopy("/source_0c886d4fc97c611115def31b",'sound check'))
    return { criterion: avgEnum(c.criterion, AVG_SOUND_REVIEW_CRITERIA_V1, new SfForwardedCopy("/source_328c1f2ef61f5e52cecb4833",'sound criterion')),
      result: avgEnum(c.result, ['pass', 'fail', 'unknown'] as const, new SfForwardedCopy("/source_a1918c5fe67c3271d7d0a17f",'sound check result')), note: avgText(c.note, new SfForwardedCopy("/source_6c9b16f0273495188617c59b",'sound check note'), 2000, true) }
  }, AVG_SOUND_REVIEW_CRITERIA_V1.length), c => c.criterion, new SfForwardedCopy("/source_02ac0e0892d59289dac5aacc",'sound checks'))
  const audioHash = e.audioHash === null ? null : avgHash(e.audioHash, new SfForwardedCopy("/source_ae124aef0240fca32eb08cfe",'observed sound hash'))
  if (!checks.length || fields.observations.some(o => o !== 'audio') || fields.observations.includes('audio') !== (audioHash !== null)
    || (audioHash !== null) !== (audition !== null) || !fields.observations.length && !fields.unobserved.length) throw new SfProjectCopyError("/source_6c199dfee35fbdac96c17a54", '[avg-sound-review] 准确记录已播放声音与未观察项，不能用波形或文字冒充审听')
  return { schema: r.schema, version: 3, ...fields, soundEvidence: { audioHash,
    requestIdentityHash: avgHash(e.requestIdentityHash, new SfForwardedCopy("/source_e83fd51bcb41becf5af8b9c5",'observed sound request')), audition, checks, note: avgText(e.note, new SfForwardedCopy("/source_ecc9acee8f6d336cc400336b",'sound observation note'), 4000) } }
}
