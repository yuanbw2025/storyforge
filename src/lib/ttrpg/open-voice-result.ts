import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as LocalizedFailure, ProjectCopyText as FailureMessage } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Browser-side original-output adapter. No inference, storage or adoption.
 * The supported V2 physical contract is frozen independently of today's pin. */
import wireProfile from '../../../scripts/ttrpg-local-tts/product-profile-v2.json'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { sha256MediaData } from '../product-production/media-blob-store'
import type { TtrpgOpenVoiceRequestV1 } from './open-voice-request-contract'
import { verifyTtrpgOpenVoiceSampleClockV1, verifyTtrpgOpenVoiceSampleClockV2 } from './open-voice-timeline-contract'
import * as p from './open-contract-parse'
import { parseTtrpgOpenOriginalVoiceProfileV1 } from './open-voice-product-profile'

export interface TtrpgOpenVoiceResultIdentityV1 {
  jobKey: string; inputArtifactHash: string; profileHash: string; profile: unknown
  sourceTextHash: string; originalPart: TtrpgOpenVoiceRequestV1['part']
  normalizedText: string; normalizedTextSha256: string; previewHash: string
}
export class TtrpgOpenVoiceResultErrorV1 extends LocalizedFailure {
  constructor() { super(new FailureMessage('/source_a41db21315e929eea094db78', '原语音返回未通过准确输入、物理文件或片段证据校验；保留原始响应。')); this.name = 'TtrpgOpenVoiceResultErrorV1' }
}
function invalid(): never { throw new TtrpgOpenVoiceResultErrorV1() }
const integer = (v: unknown, label: string | SfProjectCopyFragment, maximum = Number.MAX_SAFE_INTEGER, minimum = 0) => p.integer(v,label,minimum,maximum)
function decodeOriginalBase64(value: unknown): ArrayBuffer {
  if (typeof value !== 'string' || !value.length || value.length % 4 || value.length > Math.ceil(wireProfile.maxAudioBytes / 3) * 4
    || /[^A-Za-z0-9+/=]/.test(value)) invalid()
  const padding = value.endsWith('==') ? 2 : value.endsWith('=') ? 1 : 0, equals = value.indexOf('=')
  if (equals >= 0 && equals !== value.length - padding) invalid()
  const size = value.length / 4 * 3 - padding
  if (size < 46 || size > wireProfile.maxAudioBytes) invalid()
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  if (padding && (alphabet.indexOf(value[value.length - padding - 1]) & (padding === 2 ? 15 : 3))) invalid()
  let binary: string
  try { binary = atob(value) } catch { return invalid() }
  if (binary.length !== size) invalid()
  const buffer = new ArrayBuffer(size), bytes = new Uint8Array(buffer)
  for (let i = 0; i < size; i++) bytes[i] = binary.charCodeAt(i)
  return buffer
}
async function verify(raw: string, expected: TtrpgOpenVoiceResultIdentityV1) {
  if (typeof raw !== 'string' || new TextEncoder().encode(raw).byteLength > Math.ceil(wireProfile.maxAudioBytes / 3) * 4 + 1048576) invalid()
  p.hash(expected.inputArtifactHash,new SfForwardedCopy("/source_c9943588b3b32cb6caa243d9",'original input hash')); p.hash(expected.profileHash,new SfForwardedCopy("/source_7ca5de5d95c495a580128880",'original profile hash')); p.hash(expected.previewHash,new SfForwardedCopy("/source_0a2df3753b054f0c22e10a16",'original preview hash'))
  integer(expected.originalPart.textLength,new SfProjectCopyText("/source_c6a217c7ca78a9fa1cdfdf80",'original source length'),wireProfile.maxSourceUtf16,1)
  integer(expected.originalPart.textOffset,new SfProjectCopyText("/source_4dd60a5c8bcde7d8b60cd631",'original source offset'))
  if (!new RegExp('^ttrpg\\.voice\\.[1-9][0-9]*\\.' + expected.inputArtifactHash + '$').test(expected.jobKey)
    || !expected.normalizedText.length || expected.normalizedText.length > wireProfile.maxReadingUtf16) invalid()
  const profile = parseTtrpgOpenOriginalVoiceProfileV1(expected.profile), impl = profile.implementation
  const qwen = 'nativeAssetProfileSha256' in profile
  if (await hashCanonicalValue(profile) !== expected.profileHash || await sha256Text(expected.normalizedText) !== expected.normalizedTextSha256
    || expected.originalPart.textHash !== expected.sourceTextHash) invalid()
  const envelope = p.record(p.json(raw),['schema','version','result','workerExecutionKind','completionEvidence','cancellationRequested','audio','candidateAccepted','adoptionAllowed'],new SfForwardedCopy("/source_caf00307602b54ad9548d1a6",'original audio envelope'))
  if (envelope.schema !== 'storyforge.ttrpg-local-tts-product-raw-response' || envelope.version !== 1 || envelope.workerExecutionKind !== 'pinned-offline-worker'
    || !['observed-child-close','verified-result-worker-absent'].includes(String(envelope.completionEvidence))
    || envelope.candidateAccepted !== false || envelope.adoptionAllowed !== false) invalid()
  const cancellationRequested = p.bool(envelope.cancellationRequested,new SfForwardedCopy("/source_d3f9b0300b8873c03de943a6",'first-delivery cancellation'))
  const transport = p.record(envelope.audio,['encoding','data'],new SfForwardedCopy("/source_65ef9399e69bb351938b941f",'original audio bytes'))
  p.literal(transport.encoding,'base64',new SfForwardedCopy("/source_54a05ec25fbe916f44d5ad19",'original audio encoding'))
  const bytes = decodeOriginalBase64(transport.data), view = new DataView(bytes)
  const r = p.record(envelope.result,['schema','version','status','jobKey','inputArtifactHash','profileHash','implementationHash','sourceTextHash',
    'normalizedTextSha256','previewHash','audio','alignment','usage','metrics','network','candidateAccepted','adoptionAllowed','humanListening',...(qwen?['native']:[])],new SfForwardedCopy("/source_f619954536f23a619bd9fc6e",'original speech result'))
  if (r.schema !== 'storyforge.ttrpg-local-tts-product-result' || r.version !== (qwen ? 2 : 1) || r.status !== 'generated' || r.jobKey !== expected.jobKey
    || r.inputArtifactHash !== expected.inputArtifactHash || r.profileHash !== expected.profileHash || r.implementationHash !== await hashCanonicalValue(impl)
    || r.sourceTextHash !== expected.sourceTextHash || r.normalizedTextSha256 !== expected.normalizedTextSha256 || r.previewHash !== expected.previewHash
    || r.network !== 'disabled' || r.candidateAccepted !== false || r.adoptionAllowed !== false || r.humanListening !== 'unproven') invalid()
  const a = p.record(r.audio,['mimeType','byteSize','sha256','sampleRate','channels','sampleFormat','samples','durationMs'],new SfForwardedCopy("/source_95168a390e5af4ef754c10c7",'actual PCM descriptor'))
  const samples = integer(a.samples,new SfProjectCopyText("/source_0d4faa9e07c0643da5569422",'PCM samples'),profile.sampleRate * profile.maxAudioSeconds,1)
  const audioHash = await sha256MediaData(bytes), durationMs = Math.round(samples * 1000 / profile.sampleRate)
  const ascii = (offset: number,length: number) => String.fromCharCode(...new Uint8Array(bytes,offset,length))
  if (a.mimeType !== 'audio/wav' || a.byteSize !== bytes.byteLength || a.sha256 !== audioHash || a.sampleRate !== profile.sampleRate
    || a.channels !== 1 || a.sampleFormat !== 's16le' || a.durationMs !== durationMs || samples * 2 !== bytes.byteLength - 44
    || ascii(0,4) !== 'RIFF' || view.getUint32(4,true) + 8 !== bytes.byteLength || ascii(8,8) !== 'WAVEfmt '
    || view.getUint32(16,true) !== 16 || view.getUint16(20,true) !== 1 || view.getUint16(22,true) !== 1 || view.getUint32(24,true) !== profile.sampleRate
    || view.getUint32(28,true) !== profile.sampleRate * 2 || view.getUint16(32,true) !== 2 || view.getUint16(34,true) !== 16
    || ascii(36,4) !== 'data' || view.getUint32(40,true) !== bytes.byteLength - 44) invalid()
  const alignment = p.record(r.alignment,['kind','wordAlignmentProvided','originalPart','segments'],new SfForwardedCopy("/source_b68d25aade1e54af51ff8a9b",'actual segment clock'))
  if (alignment.kind !== 'normalized-reading-segments' || alignment.wordAlignmentProvided !== false || canonicalStringify(alignment.originalPart) !== canonicalStringify(expected.originalPart)) invalid()
  const timeline = await (qwen ? verifyTtrpgOpenVoiceSampleClockV2 : verifyTtrpgOpenVoiceSampleClockV1)({ ...alignment, sampleRate: profile.sampleRate, samples }, expected.normalizedText)
  const { segments } = timeline
  const u = p.record(r.usage,['textEncoderCallsStarted','textEncoderCallsCompleted','speechCallsStarted','speechCallsCompleted'],new SfForwardedCopy("/source_fd5287cae687db1b2556a566",'actual physical model usage'))
  if (u.textEncoderCallsStarted !== (qwen ? 0 : segments.length) || u.textEncoderCallsCompleted !== (qwen ? 0 : segments.length)
    || u.speechCallsStarted !== segments.length || u.speechCallsCompleted !== segments.length
    || segments.length > profile.maxSpeechInferenceCalls || (!qwen && segments.length > profile.maxTextEncoderCalls)) invalid()
  if (qwen) {
    const n = p.record(r.native,['kind','speaker','assetProfileSha256','memoryGuidelineBytes','peakMetalBytes','memoryChecks','segments'],new SfForwardedCopy("/source_5173ca9fbbe62ba4fc8935ed",'native voice evidence'))
    if (n.kind !== 'qwen3-tts-native-v1' || n.speaker !== profile.speaker || n.assetProfileSha256 !== profile.nativeAssetProfileSha256
      || n.memoryGuidelineBytes !== profile.gpuMemoryLimitBytes) invalid()
    integer(n.peakMetalBytes,new SfProjectCopyText("/source_2a82f908a247344c5ec7078c",'observed Metal peak'),profile.gpuMemoryLimitBytes,1)
    let tokens = 0, tokensIndex = 0
    p.list(n.segments,new SfForwardedCopy2("/source_42698085d4ccaa4387735df6",'native codec segments'),(value,label) => {
      const row = p.record(value,['index','codecTokens','eosObserved'],label)
      const index = integer(row.index,new SfProjectCopyText("/source_3863a9b9bb7470f0c8b9e57f",'native segment index'),segments.length-1)
      const count = integer(row.codecTokens,new SfProjectCopyText("/source_371b48bf465c5197f933b63e",'actual codec tokens'),profile.maxCodecTokensPerSegment-1,1)
      if (index !== tokensIndex++ || row.eosObserved !== true || segments[index].sampleCount !== count * profile.decodeUpsampleRate) invalid()
      tokens += count; return row
    },segments.length,segments.length)
    integer(n.memoryChecks,new SfProjectCopyText("/source_99a7bc52155183e123787a58",'actual memory observations'),Number.MAX_SAFE_INTEGER,tokens+2)
  }
  let energy = 0, peak = 0
  for (let i = 44; i < bytes.byteLength; i += 2) { const value = view.getInt16(i,true) / 32767; energy += value * value; peak = Math.max(peak,Math.abs(value)) }
  const rms = Math.sqrt(energy / samples), m = p.record(r.metrics,['wallMs','cpuMs','maxRssBytes','rms','peak'],new SfForwardedCopy("/source_665c87a3f7063ee7d9beecbd",'actual PCM metrics'))
  const wallMs = integer(m.wallMs,new SfProjectCopyText("/source_8b62f7b1431c2ddf8b2084a2",'actual wall time')), cpuMs = integer(m.cpuMs,new SfProjectCopyText("/source_6dd16f579d1c87d3487c029d",'actual CPU time')), maxRssBytes = integer(m.maxRssBytes,new SfProjectCopyText("/source_6f967230fcf79539a7fee201",'actual RSS'))
  const reportedRms = p.number(m.rms,new SfForwardedCopy("/source_6449afea94b4765873459a72",'actual RMS'),0,2), reportedPeak = p.number(m.peak,new SfForwardedCopy("/source_8f2b9f66b1257ee3a510e501",'actual peak'),0,2)
  if (Math.abs(reportedRms - rms) > 1e-7 || Math.abs(reportedPeak - peak) > 1e-7 || rms < .00001 || peak > .9901) invalid()
  return { bytes, resultHash: await hashCanonicalValue(r), audio: { mimeType: 'audio/wav' as const, contentHash: audioHash, byteLength: bytes.byteLength, durationMs },
    timeline,
    usage: { textEncoderCallsStarted: qwen ? 0 : segments.length, textEncoderCallsCompleted: qwen ? 0 : segments.length, speechCallsStarted: segments.length, speechCallsCompleted: segments.length },
    metrics: { wallMs,cpuMs,maxRssBytes,rms: reportedRms,peak: reportedPeak }, completionEvidence: p.oneOf(envelope.completionEvidence,['observed-child-close','verified-result-worker-absent'],new SfForwardedCopy("/source_4f9e24326ac58a7a054ad62b",'completion evidence')), cancellationRequested }
}
export async function verifyTtrpgOpenVoiceRawResultForKernelV1(raw: string, identity: TtrpgOpenVoiceResultIdentityV1) {
  try { return await verify(raw,structuredClone(identity)) }
  catch (error) {
    if (error instanceof Error && error.message.startsWith('[ttrpg-open]')) invalid()
    throw error
  }
}
