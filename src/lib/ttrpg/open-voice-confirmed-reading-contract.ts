import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Frozen human reading choice. Archive validation must not reinterpret an old
 * request with today's installed profile. This grants no execution authority. */
import { TTRPG_OPEN_VOICE_READING_LIMITS_V1, ttrpgOpenVoiceReadingTextV1, type TtrpgOpenVoicePronunciationV1, type TtrpgOpenVoiceReadingPreviewV1 } from './open-voice-reading-contract'
import { hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import * as p from './open-contract-parse'

export const TTRPG_OPEN_VOICE_CONFIRM_READING_DECISION_V1 = 'confirm-this-exact-local-voice-reading' as const
/** Keep the complete reading descriptor, not a hash that would depend on an
 * old checkout still being available. Never use an archived descriptor to pick
 * an executable path or grant model permission. */
function parseFrozenReadingProfileV1(value: unknown) {
  const r = p.record(value, ['schema', 'version', 'profileId', 'assetProfileId', 'assetProfileSha256', 'normalizerPath', 'normalizerSha256',
    'cn2anVersion', 'maxSourceUtf16', 'maxReadingUtf16', 'maxOverrides', 'maxReportedIssues', 'timeoutMs', 'maxPayloadBytes', 'modelInvocationAllowed', 'adoptionAllowed'], new SfForwardedCopy2("/source_d0b820b8dedb6c990dd56da8",'frozen reading profile'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-local-tts-reading-profile', new SfForwardedCopy2("/source_b64cc366de20bbb637ceb66e",'reading profile schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_dccefa72715c480d68f2099a",'reading profile version')),
    profileId: p.key(r.profileId, new SfForwardedCopy3("/source_917f4f204cf06fa73a1b1cd9",'reading profile id')), assetProfileId: p.key(r.assetProfileId, new SfForwardedCopy3("/source_d64c08b90bc9b3bc470729f8",'shared asset profile id')), assetProfileSha256: p.hash(r.assetProfileSha256, new SfForwardedCopy2("/source_22567f6b3515c44ab716346e",'shared asset profile hash')),
    normalizerPath: p.literal(r.normalizerPath, 'melo/text/chinese_mix.py', new SfForwardedCopy2("/source_ab2e1fad9b41f7edde6e33f7",'reading normalizer source')), normalizerSha256: p.hash(r.normalizerSha256, new SfForwardedCopy2("/source_9698662b8b114d9b5985d881",'reading normalizer hash')), cn2anVersion: p.key(r.cn2anVersion, new SfForwardedCopy3("/source_cf83e2720f0213984694f375",'number frontend version')),
    maxSourceUtf16: p.literal(r.maxSourceUtf16, TTRPG_OPEN_VOICE_READING_LIMITS_V1.maxSourceUtf16, new SfForwardedCopy2("/source_12ef7e339553ca0498e2fe04",'V1 source budget')), maxReadingUtf16: p.literal(r.maxReadingUtf16, TTRPG_OPEN_VOICE_READING_LIMITS_V1.maxReadingUtf16, new SfForwardedCopy2("/source_03d76049f83b1c399ca3c49a",'V1 reading budget')),
    maxOverrides: p.literal(r.maxOverrides, TTRPG_OPEN_VOICE_READING_LIMITS_V1.maxOverrides, new SfForwardedCopy2("/source_b4e99a56be0bf4156039ba89",'V1 reading choices')), maxReportedIssues: p.literal(r.maxReportedIssues, 64, new SfForwardedCopy2("/source_5ef8bb07f4d85401b1a6d839",'V1 reported issues')),
    timeoutMs: p.literal(r.timeoutMs, 10000, new SfForwardedCopy2("/source_e497bb7822093fde3d4ee357",'V1 reading time bound')), maxPayloadBytes: p.literal(r.maxPayloadBytes, 65536, new SfForwardedCopy2("/source_2141226d97110bb6113f61e1",'V1 reading byte bound')),
    modelInvocationAllowed: p.literal(r.modelInvocationAllowed, false, new SfForwardedCopy2("/source_cab282a6829c24f46b0c0dac",'no reading model authority')), adoptionAllowed: p.literal(r.adoptionAllowed, false, new SfForwardedCopy2("/source_22493fb33924d5e489f0931d",'no reading adoption authority')) }
}
export interface TtrpgOpenConfirmedVoiceReadingV1 {
  schema: 'storyforge.ttrpg-open-confirmed-voice-reading'; version: 1
  decision: typeof TTRPG_OPEN_VOICE_CONFIRM_READING_DECISION_V1
  sourceTextHash: string; profile: ReturnType<typeof parseFrozenReadingProfileV1>; profileHash: string; normalizerSha256: string
  overrides: TtrpgOpenVoicePronunciationV1[]
  normalizedText: string; normalizedTextSha256: string; previewHash: string
}

export function parseTtrpgOpenConfirmedVoiceReadingV1(value: unknown, text: string, textHash: string): TtrpgOpenConfirmedVoiceReadingV1 {
  const r = p.record(value, ['schema', 'version', 'decision', 'sourceTextHash', 'profile', 'profileHash', 'normalizerSha256', 'overrides',
    'normalizedText', 'normalizedTextSha256', 'previewHash'], new SfForwardedCopy2("/source_12b8d14f9fecc23c300a3c05",'frozen voice reading'))
  const { overrides } = ttrpgOpenVoiceReadingTextV1(text, r.overrides), profile = parseFrozenReadingProfileV1(r.profile)
  if (r.sourceTextHash !== textHash || typeof r.normalizedText !== 'string' || !r.normalizedText.trim()
    || r.normalizedText.length > TTRPG_OPEN_VOICE_READING_LIMITS_V1.maxReadingUtf16 || /[\uD800-\uDFFF]/u.test(r.normalizedText)
    || r.normalizerSha256 !== profile.normalizerSha256) p.fail(new SfForwardedCopy("/source_3de2e07250880ea1f8734e77",'已确认读法缺少准确原片段、前端描述或完整有限归一文字'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-confirmed-voice-reading', new SfForwardedCopy2("/source_02719c108c891baf0c12051c",'frozen reading schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_f6ea7036f4a094513f3f352a",'frozen reading version')),
    decision: p.literal(r.decision, TTRPG_OPEN_VOICE_CONFIRM_READING_DECISION_V1, new SfForwardedCopy2("/source_bfe1f117a7b674d63b37120a",'explicit reading confirmation')),
    sourceTextHash: p.hash(r.sourceTextHash, new SfForwardedCopy2("/source_97c953f9c86587f944d7fb20",'frozen reading source hash')), profile, profileHash: p.hash(r.profileHash, new SfForwardedCopy2("/source_d0b820b8dedb6c990dd56da8",'frozen reading profile')),
    normalizerSha256: p.hash(r.normalizerSha256, new SfForwardedCopy2("/source_e5520267cf83462a3b2b2467",'frozen reading normalizer')), overrides, normalizedText: r.normalizedText,
    normalizedTextSha256: p.hash(r.normalizedTextSha256, new SfForwardedCopy2("/source_2501d20825503f7812ba112d",'frozen normalized hash')), previewHash: p.hash(r.previewHash, new SfForwardedCopy2("/source_db3cf3e403263d00d999b829",'frozen preview hash')) }
}

/** Verify historical bytes independently of the current installed frontend.
 * Dispatch must additionally match a supported product profile and recompute. */
export async function verifyTtrpgOpenConfirmedVoiceReadingV1(value: unknown, text: string, textHash: string) {
  const reading = parseTtrpgOpenConfirmedVoiceReadingV1(structuredClone(value), text, textHash)
  const { readingText } = ttrpgOpenVoiceReadingTextV1(text, reading.overrides)
  const preview: TtrpgOpenVoiceReadingPreviewV1 = { schema: 'storyforge.ttrpg-local-tts-reading-preview', version: 1,
    profileHash: reading.profileHash, normalizerSha256: reading.normalizerSha256, status: 'ready-for-reading-review',
    sourceText: text, sourceTextSha256: reading.sourceTextHash, overrides: reading.overrides, readingText,
    normalizedText: reading.normalizedText, normalizedTextSha256: reading.normalizedTextSha256, issues: [], issueCount: 0,
    issueOffsetsReferTo: 'readingText-utf16', modelCalled: false, generationAllowed: false, adoptionAllowed: false, network: 'disabled' }
  if (await sha256Text(text) !== reading.sourceTextHash || await sha256Text(reading.normalizedText) !== reading.normalizedTextSha256
    || await hashCanonicalValue(reading.profile) !== reading.profileHash
    || await hashCanonicalValue(preview) !== reading.previewHash) p.fail(new SfForwardedCopy("/source_647c814e8faed755acbdd01e",'原已确认读法、归一字节或前端版本证明已变化'))
  return { reading, preview }
}
