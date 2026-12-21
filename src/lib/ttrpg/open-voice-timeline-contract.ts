import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Historical generated speech timing. Parsing verifies data only: it grants
 * no listening, media import, E16, model or candidate-adoption authority.
 * Keep the legacy char/word timeline and raw candidate bytes unchanged. */
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import * as p from './open-contract-parse'

// V1 wire limits are immutable, independent of the currently installed worker.
// The complete source bound is the original 16000-body/eight-paragraph contract.
export const TTRPG_OPEN_VOICE_TIMING_LIMITS_V1 = Object.freeze({
  maxOriginalUtf16: 16014, maxPartUtf16: 2000, maxReadingUtf16: 4000,
  maxSegmentUtf16: 200, maxSegments: 64, sampleRate: 44100,
  maxSamples: 44100 * 900, maxSegmentSamples: 44100 * 60,
})
export interface TtrpgOpenVoiceSampleClockV1 {
  kind: 'normalized-reading-segments'; wordAlignmentProvided: false
  originalPart: { textOffset: number; textLength: number; textHash: string }
  sampleRate: 44100; samples: number
  segments: { index: number; readingOffsetUtf16: number; readingLengthUtf16: number; textSha256: string;
    sampleOffset: number; sampleCount: number; gain: number }[]
}
export interface TtrpgOpenGeneratedVoiceTimelineV1 {
  schema: 'storyforge.ttrpg-open-generated-voice-timeline'; version: 1
  sourceTextHash: string; sourceTextLengthUtf16: number
  normalizedText: string; normalizedTextSha256: string
  clock: TtrpgOpenVoiceSampleClockV1
}
export const TTRPG_OPEN_VOICE_TIMING_LIMITS_V2 = Object.freeze({
  ...TTRPG_OPEN_VOICE_TIMING_LIMITS_V1, maxSegmentUtf16: 100, sampleRate: 24000,
  maxSamples: 24000 * 900, maxSegmentSamples: 24000 * 60,
})
export interface TtrpgOpenVoiceSampleClockV2 extends Omit<TtrpgOpenVoiceSampleClockV1, 'sampleRate'> { sampleRate: 24000 }
export interface TtrpgOpenGeneratedVoiceTimelineV2 extends Omit<TtrpgOpenGeneratedVoiceTimelineV1, 'version' | 'clock'> {
  version: 2; clock: TtrpgOpenVoiceSampleClockV2
}
export type TtrpgOpenGeneratedVoiceTimeline = TtrpgOpenGeneratedVoiceTimelineV1 | TtrpgOpenGeneratedVoiceTimelineV2
const limits = TTRPG_OPEN_VOICE_TIMING_LIMITS_V1
function exactText(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maximum || /[\uD800-\uDFFF]/u.test(value)) p.fail(((sfForwardedP0) => new SfForwardedCopy("/source_095ce7ff22cc2f3021229d06",`${sfForwardedP0}: 原文字节为空、超限或含不完整 UTF-16 字符`,{p0:sfForwardedP0}))(sfCopyParameter(label)))
  return value
}
function boundary(text: string, offset: number): boolean {
  return !(offset > 0 && offset < text.length && /[\uD800-\uDBFF]/.test(text[offset - 1]) && /[\uDC00-\uDFFF]/.test(text[offset]))
}
/** Same byte shape as the retained raw candidate's clock. No text normalization
 * or interpolation from original characters to spoken characters is allowed. */
function parseClock(value: unknown, readingText: string, version: 1 | 2): TtrpgOpenVoiceSampleClockV1 | TtrpgOpenVoiceSampleClockV2 {
  const limits = version === 1 ? TTRPG_OPEN_VOICE_TIMING_LIMITS_V1 : TTRPG_OPEN_VOICE_TIMING_LIMITS_V2
  const text = exactText(readingText, new SfProjectCopyText("/source_4ce301f56fc327629e557407",'actual normalized reading'), limits.maxReadingUtf16)
  const r = p.record(value, ['kind', 'wordAlignmentProvided', 'originalPart', 'sampleRate', 'samples', 'segments'], new SfForwardedCopy2("/source_edcfbe7ae797d6006c1781a7",'generated voice sample clock'))
  const part = p.record(r.originalPart, ['textOffset', 'textLength', 'textHash'], new SfForwardedCopy2("/source_b80c8c19c26c87ba50219b6f",'generated voice original part'))
  const originalPart = { textOffset: p.integer(part.textOffset, new SfForwardedCopy2("/source_5f0f069dfe39cc4d051b0b11",'original part offset'), 0, limits.maxOriginalUtf16),
    textLength: p.integer(part.textLength, new SfForwardedCopy2("/source_efba460f86f47706ddf5ae71",'original part length'), 1, limits.maxPartUtf16), textHash: p.hash(part.textHash, new SfForwardedCopy2("/source_847a22c08c9ce389b8133cfd",'original part hash')) }
  if (originalPart.textOffset + originalPart.textLength > limits.maxOriginalUtf16) p.fail(new SfForwardedCopy("/source_06d9abdbd4dae01b56c7f2e2",'原配音片段超出完整叙述的版本边界'))
  const samples = p.integer(r.samples, new SfForwardedCopy2("/source_a4c6009a35da1968969a7d45",'actual total samples'), 1, limits.maxSamples)
  let offset = 0, sample = 0
  const segments = p.list(r.segments, new SfForwardedCopy3("/source_35300e76f2995804ca00c636",'actual generated reading segments'), (value, label) => {
    const s = p.record(value, ['index', 'readingOffsetUtf16', 'readingLengthUtf16', 'textSha256', 'sampleOffset', 'sampleCount', 'gain'], label)
    const index = p.integer(s.index, new SfForwardedCopy2("/source_0afa4ce91b0b966fda1c60e6",'actual segment index'), 0, limits.maxSegments - 1)
    const readingLengthUtf16 = p.integer(s.readingLengthUtf16, new SfForwardedCopy2("/source_50fd378e054b4d7e71d1fa4b",'actual segment reading length'), 1, limits.maxSegmentUtf16)
    const sampleCount = p.integer(s.sampleCount, new SfForwardedCopy2("/source_59922e46e57b18650faced60",'actual segment sample count'), 1, limits.maxSegmentSamples)
    const readingOffsetUtf16 = p.integer(s.readingOffsetUtf16, new SfForwardedCopy2("/source_9d7559aeb86eabe609aa1204",'actual reading offset'), 0, text.length)
    const sampleOffset = p.integer(s.sampleOffset, new SfForwardedCopy2("/source_6e7376f9fccfcd5b5609036d",'actual sample offset'), 0, samples)
    if (readingOffsetUtf16 !== offset || sampleOffset !== sample || !boundary(text, offset + readingLengthUtf16)) p.fail(new SfForwardedCopy("/source_a9e1d21b048f883fbb762a38",'实际朗读片段必须按原样连续覆盖文字与样本，不能拆开 UTF-16 字符'))
    offset += readingLengthUtf16; sample += sampleCount
    if (offset > text.length || sample > samples) p.fail(new SfForwardedCopy("/source_44943d37c2219e5b85867b59",'实际朗读片段超出完整文字或物理样本'))
    return { index, readingOffsetUtf16, readingLengthUtf16, textSha256: p.hash(s.textSha256, new SfForwardedCopy2("/source_b571abc321a0f406c0b85602",'actual segment text hash')),
      sampleOffset, sampleCount, gain: p.number(s.gain, new SfForwardedCopy2("/source_fa8f5d987025436c9a6ed4e2",'actual segment gain'), Number.MIN_VALUE, 1) }
  }, limits.maxSegments, 1)
  if (offset !== text.length || sample !== samples || segments.some((s, index) => s.index !== index)) p.fail(new SfForwardedCopy("/source_12b3f17537ee73c088c46125",'实际朗读时钟未完整覆盖归一文字或物理样本'))
  return { kind: p.literal(r.kind, 'normalized-reading-segments', new SfForwardedCopy2("/source_463a0abb8ec100080fac23f7",'actual segment clock kind')),
    wordAlignmentProvided: p.literal(r.wordAlignmentProvided, false, new SfForwardedCopy2("/source_336cfe9e6083988273d8aea8",'no word alignment')), originalPart,
    sampleRate: p.literal(r.sampleRate, limits.sampleRate, new SfForwardedCopy2("/source_6b0b37ad6120bb722097dabe",'V1 sample rate')), samples, segments }
}
export function parseTtrpgOpenVoiceSampleClockV1(value: unknown, readingText: string): TtrpgOpenVoiceSampleClockV1 {
  return parseClock(value, readingText, 1) as TtrpgOpenVoiceSampleClockV1
}
export function parseTtrpgOpenVoiceSampleClockV2(value: unknown, readingText: string): TtrpgOpenVoiceSampleClockV2 {
  return parseClock(value, readingText, 2) as TtrpgOpenVoiceSampleClockV2
}
export async function verifyTtrpgOpenVoiceSampleClockV2(value: unknown, readingText: string): Promise<TtrpgOpenVoiceSampleClockV2> {
  const clock = parseTtrpgOpenVoiceSampleClockV2(value, readingText)
  for (const s of clock.segments) if (await sha256Text(readingText.slice(s.readingOffsetUtf16, s.readingOffsetUtf16 + s.readingLengthUtf16)) !== s.textSha256) p.fail(new SfForwardedCopy("/source_c5d755ff4449b4a9e78a5918",'实际朗读片段与原准确文字 hash 不一致'))
  return clock
}
export async function verifyTtrpgOpenVoiceSampleClockV1(value: unknown, readingText: string): Promise<TtrpgOpenVoiceSampleClockV1> {
  const clock = parseTtrpgOpenVoiceSampleClockV1(value, readingText)
  for (const s of clock.segments) if (await sha256Text(readingText.slice(s.readingOffsetUtf16, s.readingOffsetUtf16 + s.readingLengthUtf16)) !== s.textSha256) p.fail(new SfForwardedCopy("/source_c5d755ff4449b4a9e78a5918",'实际朗读片段与原准确文字 hash 不一致'))
  return clock
}

/** Self-contained timing for a future accepted receipt. The full original prose
 * remains the fallback; only originalPart is spoken, in normalizedText units. */
export function parseTtrpgOpenGeneratedVoiceTimelineV1(value: unknown): TtrpgOpenGeneratedVoiceTimelineV1 {
  const r = p.record(value, ['schema', 'version', 'sourceTextHash', 'sourceTextLengthUtf16', 'normalizedText', 'normalizedTextSha256', 'clock'], new SfForwardedCopy2("/source_acb8a4d2a0ed60fac069d0d2",'generated voice timeline'))
  const normalizedText = exactText(r.normalizedText, new SfProjectCopyText("/source_d619e395e7dba3dd82e61138",'exact normalized reading'), limits.maxReadingUtf16)
  const clock = parseTtrpgOpenVoiceSampleClockV1(r.clock, normalizedText)
  const sourceTextLengthUtf16 = p.integer(r.sourceTextLengthUtf16, new SfForwardedCopy2("/source_2a1ea6c3140b02fbb10ec19a",'complete source length'), 1, limits.maxOriginalUtf16)
  if (clock.originalPart.textOffset + clock.originalPart.textLength > sourceTextLengthUtf16) p.fail(new SfForwardedCopy("/source_dbb318b560690ffc31b9420f",'实际配音片段不能冒充或超出原完整叙述'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-generated-voice-timeline', new SfForwardedCopy2("/source_b392e857b095cbcd61b766d4",'generated timeline schema')),
    version: p.literal(r.version, 1, new SfForwardedCopy2("/source_9121afd24f9457cd75cc9413",'generated timeline version')), sourceTextHash: p.hash(r.sourceTextHash, new SfForwardedCopy2("/source_90c7628d9de016a009ac40b6",'complete original prose hash')), sourceTextLengthUtf16,
    normalizedText, normalizedTextSha256: p.hash(r.normalizedTextSha256, new SfForwardedCopy2("/source_57bb274e6487cd2507d3b1d8",'complete normalized reading hash')), clock }
}
export async function verifyTtrpgOpenGeneratedVoiceTimelineV1(value: unknown, originalText: string, media: {
  mimeType: string; byteSize: number; durationMs: number | null
}): Promise<TtrpgOpenGeneratedVoiceTimelineV1> {
  // Capture the closed data and physical declaration before the first await.
  const t = parseTtrpgOpenGeneratedVoiceTimelineV1(value), text = exactText(originalText, new SfProjectCopyText("/source_d3f2874134a032a251dab377",'complete original prose'), limits.maxOriginalUtf16)
  const { mimeType, byteSize, durationMs } = media, { originalPart, samples, sampleRate } = t.clock
  const end = originalPart.textOffset + originalPart.textLength
  if (t.sourceTextLengthUtf16 !== text.length || !boundary(text, originalPart.textOffset) || !boundary(text, end)
    || !text.slice(originalPart.textOffset, end).trim() || mimeType !== 'audio/wav' || byteSize !== 44 + samples * 2
    || durationMs !== Math.round(samples * 1000 / sampleRate)) p.fail(new SfForwardedCopy("/source_24812a1f5836d631477cc928",'配音时间轴与准确原文范围或物理 WAV 声明不一致'))
  if (await sha256Text(text) !== t.sourceTextHash || await sha256Text(text.slice(originalPart.textOffset, end)) !== originalPart.textHash
    || await sha256Text(t.normalizedText) !== t.normalizedTextSha256) p.fail(new SfForwardedCopy("/source_535f5493514847833ceb4c9e",'配音原文、片段或归一读法的准确 hash 不一致'))
  await verifyTtrpgOpenVoiceSampleClockV1(t.clock, t.normalizedText)
  return t
}

/** Explicit new physical version; never reinterpret a historical V1 clock. */
export function parseTtrpgOpenGeneratedVoiceTimeline(value: unknown): TtrpgOpenGeneratedVoiceTimeline {
  const r = p.object(value, new SfForwardedCopy2("/source_acb8a4d2a0ed60fac069d0d2",'generated voice timeline'))
  if (r.version === 1) return parseTtrpgOpenGeneratedVoiceTimelineV1(value)
  if (r.version !== 2) p.fail(new SfForwardedCopy("/source_e60a4840f2ccd2d263fdfc3a",'未知配音时间轴版本'))
  p.record(r, ['schema', 'version', 'sourceTextHash', 'sourceTextLengthUtf16', 'normalizedText', 'normalizedTextSha256', 'clock'], new SfForwardedCopy2("/source_cb5df6fb4fe18fd17d7072e2",'native generated voice timeline'))
  const normalizedText = exactText(r.normalizedText, new SfProjectCopyText("/source_d619e395e7dba3dd82e61138",'exact normalized reading'), limits.maxReadingUtf16)
  const clock = parseTtrpgOpenVoiceSampleClockV2(r.clock, normalizedText)
  const sourceTextLengthUtf16 = p.integer(r.sourceTextLengthUtf16, new SfForwardedCopy2("/source_2a1ea6c3140b02fbb10ec19a",'complete source length'), 1, limits.maxOriginalUtf16)
  if (clock.originalPart.textOffset + clock.originalPart.textLength > sourceTextLengthUtf16) p.fail(new SfForwardedCopy("/source_eca4e087a7d29a10d30829f6",'实际配音片段超出原完整叙述'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-generated-voice-timeline', new SfForwardedCopy2("/source_b392e857b095cbcd61b766d4",'generated timeline schema')), version: 2,
    sourceTextHash: p.hash(r.sourceTextHash, new SfForwardedCopy2("/source_90c7628d9de016a009ac40b6",'complete original prose hash')), sourceTextLengthUtf16, normalizedText,
    normalizedTextSha256: p.hash(r.normalizedTextSha256, new SfForwardedCopy2("/source_57bb274e6487cd2507d3b1d8",'complete normalized reading hash')), clock }
}
export async function verifyTtrpgOpenGeneratedVoiceTimeline(value: unknown, originalText: string, media: {
  mimeType: string; byteSize: number; durationMs: number | null
}): Promise<TtrpgOpenGeneratedVoiceTimeline> {
  const t = parseTtrpgOpenGeneratedVoiceTimeline(value)
  if (t.version === 1) return verifyTtrpgOpenGeneratedVoiceTimelineV1(t, originalText, media)
  const text = exactText(originalText, new SfProjectCopyText("/source_d3f2874134a032a251dab377",'complete original prose'), limits.maxOriginalUtf16)
  const { mimeType, byteSize, durationMs } = media, { originalPart, samples, sampleRate } = t.clock
  const end = originalPart.textOffset + originalPart.textLength
  if (t.sourceTextLengthUtf16 !== text.length || !boundary(text, originalPart.textOffset) || !boundary(text, end)
    || !text.slice(originalPart.textOffset, end).trim() || mimeType !== 'audio/wav' || byteSize !== 44 + samples * 2
    || durationMs !== Math.round(samples * 1000 / sampleRate)) p.fail(new SfForwardedCopy("/source_d1258cd5dc1eaaf27b8cf6a8",'配音时间轴与原文范围或物理 WAV 不一致'))
  if (await sha256Text(text) !== t.sourceTextHash || await sha256Text(text.slice(originalPart.textOffset, end)) !== originalPart.textHash
    || await sha256Text(t.normalizedText) !== t.normalizedTextSha256) p.fail(new SfForwardedCopy("/source_535f5493514847833ceb4c9e",'配音原文、片段或归一读法的准确 hash 不一致'))
  await verifyTtrpgOpenVoiceSampleClockV2(t.clock, t.normalizedText)
  return t
}

/** Positions in the actual sample clock, never rounded millisecond marks or
 * guessed original-text offsets. Ended/invalid playback has no active segment. */
export function ttrpgOpenVoiceReadingPositionV1(clock: TtrpgOpenVoiceSampleClockV1 | TtrpgOpenVoiceSampleClockV2, seconds: number) {
  const sample = seconds * clock.sampleRate
  if (!Number.isFinite(sample) || sample < 0) return { active: -1, previous: -1, next: 0 }
  const next = clock.segments.findIndex(s => s.sampleOffset > sample)
  const active = sample >= clock.samples ? -1 : clock.segments.findIndex(s => sample >= s.sampleOffset && sample < s.sampleOffset + s.sampleCount)
  return { active, previous: active >= 0 ? active - 1 : clock.segments.length - 1, next }
}
