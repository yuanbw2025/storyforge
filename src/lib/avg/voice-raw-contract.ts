import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2, ProductBuildArtifactRecordV1, ProviderCapabilityRequirementV1 } from '../types'
import { canonicalStringify } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { avgEnum, avgHash, avgKey, avgNumber, avgRecord } from './protocol-validation'
import { assertExactRunArtifactBodySafeV1 } from '../memory/evidence-policy'
import { parseAvgExecutableStageV1 } from './stage-contract'
import { assertAvgVoiceAssemblyRequestsV3, assertAvgVoiceCapabilityDeclarationV1, avgRawVoiceArtifactKeyV1, type AvgAssemblyBriefV3 } from './voice-assembly-contract'
import { parseAvgVoiceProductionBatchV1, type AvgVoicePresetV1, type AvgVoiceRequirementV1 } from './voice-production-contract'
import type { AvgVoiceSpeechRequestV1 } from './voice-request-contract'
import { AVG_VOICE_DECODER_V1, type AvgVoiceByteMeasurementV1 } from './voice-wave'
import { decodeAvgVoiceExactStorageV1, encodeAvgVoiceExactStorageV1 } from './voice-exact-storage'

export interface AvgRawVoicePayloadV1 {
  schema: 'storyforge.avg.raw-voice'
  version: 1
  sourceInputHash: string
  requirement: AvgVoiceRequirementV1
  preset: AvgVoicePresetV1
  request: AvgVoiceSpeechRequestV1
  measurement: AvgVoiceByteMeasurementV1
  capabilityBindingHash: string
  provider: { providerRequestId: string | null; executionLocation: 'browser-direct'; costUsd: number | null; usage: unknown }
  rights: { origin: 'generated'; basis: 'provider-preset'; presetKey: string; presetRevision: number;
    declaration: string; reference: string; rightsPolicyVersion: string; requiresProviderTermsReview: true; commercialUse: null }
}

export type AvgVoiceRightsReceiptV1 = Omit<AvgRawVoicePayloadV1['rights'], 'declaration' | 'reference'> & {
  schema: 'storyforge.avg.voice-rights-receipt'
  version: 1
  declarationHash: string
  referenceHash: string
}

/** Exact declarations live once inside the voice packet. The ordinary
 * rights column carries portable hashes and unchanged review restrictions,
 * so its existing NFC serializer cannot rewrite a spoken/preset input. */
export async function avgVoiceRightsReceiptV1(rights: AvgRawVoicePayloadV1['rights']): Promise<AvgVoiceRightsReceiptV1> {
  const { declaration, reference, ...rest } = rights
  return { schema: 'storyforge.avg.voice-rights-receipt', version: 1, ...rest,
    declarationHash: await sha256Text(declaration), referenceHash: await sha256Text(reference) }
}

export function encodeAvgRawVoicePayloadV1(payload: AvgRawVoicePayloadV1) {
  return encodeAvgVoiceExactStorageV1('raw-voice', payload)
}

const same = (left: unknown, right: unknown) => canonicalStringify(left) === canonicalStringify(right)

export function parseAvgVoiceByteMeasurementV1(value: unknown): AvgVoiceByteMeasurementV1 {
  const r = avgRecord(value, ['decoder', 'contentHash', 'mimeType', 'byteSize', 'durationMs', 'channelCount',
    'sourceSampleRateHz', 'decodedSampleRateHz', 'sampleCount', 'integratedLufs', 'truePeakDbtp'], new SfForwardedCopy("/source_cc477fe5e2fbb746923c9788",'voice byte measurement'))
  const result: AvgVoiceByteMeasurementV1 = {
    decoder: avgEnum(r.decoder, [AVG_VOICE_DECODER_V1], new SfForwardedCopy("/source_efa50576ec402f167f0845e7",'voice decoder')),
    contentHash: avgHash(r.contentHash, new SfForwardedCopy("/source_bf4f3f1ad15f1f7ef60d3b9c",'voice measurement hash')), mimeType: avgEnum(r.mimeType, ['audio/wav'], new SfForwardedCopy("/source_326cbb8e2ffd2ad558c16e52",'voice measurement MIME')),
    byteSize: avgNumber(r.byteSize, new SfForwardedCopy("/source_1b6d66111e0cb20e765e71d5",'voice byte size'), 44, 32 * 1024 * 1024), durationMs: avgNumber(r.durationMs, new SfForwardedCopy("/source_7c390a6d2ac245c59f189cc6",'voice duration'), 1, 120_000),
    channelCount: avgNumber(r.channelCount, new SfForwardedCopy("/source_0e0b9a81953864d389a4a091",'voice channels'), 1, 2),
    sourceSampleRateHz: avgNumber(r.sourceSampleRateHz, new SfForwardedCopy("/source_d6b9b3316411e630aee4dd28",'voice source sample rate'), 8000, 48_000),
    decodedSampleRateHz: avgNumber(r.decodedSampleRateHz, new SfForwardedCopy("/source_951c3dcdfac5e726a83473ab",'voice decoded sample rate'), 8000, 384_000),
    sampleCount: avgNumber(r.sampleCount, new SfForwardedCopy("/source_4afb806a6d4e4ff1bb4d32ee",'voice PCM frames'), 2, 48_000 * 120),
    integratedLufs: avgNumber(r.integratedLufs, new SfForwardedCopy("/source_bfdfeb862255c14073e9a37e",'voice LUFS'), -300, 100, false),
    truePeakDbtp: avgNumber(r.truePeakDbtp, new SfForwardedCopy("/source_2bc0de4092cda80e94f12a8d",'voice true peak'), -300, 100, false),
  }
  if (result.byteSize < 44 + result.sampleCount * result.channelCount * 2 || result.truePeakDbtp <= -100
    || Math.abs(result.durationMs - Math.max(1, Math.round(result.sampleCount / result.sourceSampleRateHz * 1000))) > 1) {
    throw new SfProjectCopyError("/source_451199fe6dd09ac1f1568045", '[avg-voice] 配音测量的帧数、时长、字节或声音不一致')
  }
  return result
}

/** Structural/identity proof only. The sealed producer and downstream author
 * service must separately verify current Work/Build/epoch, actual response
 * evidence, Blob bytes and author audition/adoption. Never grants art/rights.
 */
export async function assertAvgRawVoiceArtifactV1(input: {
  assembly: AvgAssemblyBriefV3
  capability: ProviderCapabilityRequirementV1
  row: Pick<ProductBuildArtifactRecordV1,
    'artifactKey' | 'kind' | 'mediaKind' | 'payloadJson' | 'metadataJson' | 'rightsJson' | 'contentHash' | 'mimeType' | 'byteSize'>
}): Promise<{ payload: AvgRawVoicePayloadV1; asset: FrozenRuntimeMediaAssetV2 }> {
  const { assembly, requests } = await assertAvgVoiceAssemblyRequestsV3(input.assembly)
  const capability = input.capability, row = input.row
  assertAvgVoiceCapabilityDeclarationV1(assembly, capability)
  const decoded = await decodeAvgVoiceExactStorageV1(row.payloadJson, 'raw-voice')
  const r = avgRecord(decoded.payload, ['schema', 'version', 'sourceInputHash', 'requirement', 'preset',
    'request', 'measurement', 'capabilityBindingHash', 'provider', 'rights'], new SfForwardedCopy("/source_db1419a2ced239287573231f",'raw voice'))
  if (r.schema !== 'storyforge.avg.raw-voice' || r.version !== 1) throw new SfProjectCopyError("/source_54502ed377c865ab26644116", '[avg-voice] 原始配音版本无效')
  const single = parseAvgVoiceProductionBatchV1({ schema: 'storyforge.avg.voice-production-batch', version: 1,
    sourceInputHash: r.sourceInputHash, outputFormat: 'wav', presets: [r.preset], requirements: [r.requirement] })
  const requirement = single.requirements[0]!, preset = single.presets[0]!
  const frozen = assembly.voice.batch.requirements.find(item => item.requirementKey === requirement.requirementKey)
  const frozenPreset = assembly.voice.batch.presets.find(item => item.presetKey === preset.presetKey)
  if (single.sourceInputHash !== assembly.voice.batch.sourceInputHash || !same(requirement, frozen) || !same(preset, frozenPreset)
    || r.capabilityBindingHash !== assembly.voice.binding.bindingHash || row.artifactKey !== avgRawVoiceArtifactKeyV1(requirement.requirementKey)
    || row.kind !== 'audio' || row.mediaKind !== 'voice' || row.mimeType !== 'audio/wav') throw new SfProjectCopyError("/source_4e8f5d30a01de2288cb1966b", '[avg-voice] 配音候选与冻结需求、版本或输出域不一致')
  const request = requests.find(item => item.requirementKey === requirement.requirementKey)!
  if (!same(r.request, request)) throw new SfProjectCopyError("/source_6c2a3075890299a0a4ecb94a", '[avg-voice] 原始配音没有绑定准确台词、音色、演法与实际请求体')
  const measurement = parseAvgVoiceByteMeasurementV1(r.measurement)
  if (measurement.contentHash !== row.contentHash || measurement.byteSize !== row.byteSize
    || measurement.durationMs > requirement.maximumDurationMs
    || measurement.sampleCount * 1000 > requirement.maximumDurationMs * measurement.sourceSampleRateHz) throw new SfProjectCopyError("/source_675aa19ef66d6355707fd43a", '[avg-voice] 配音实际时长、字节或 hash 超出准确候选')
  const provider = avgRecord(r.provider, ['providerRequestId', 'executionLocation', 'costUsd', 'usage'], new SfForwardedCopy("/source_79fb72b1173b8e634c4871ab",'voice provider receipt'))
  assertExactRunArtifactBodySafeV1({ artifactKind: 'raw-response', body: provider })
  const costUsd = provider.costUsd === null ? null : avgNumber(provider.costUsd, new SfForwardedCopy("/source_a47172fcd6c389f5a7948772",'voice actual cost'), 0, Number.MAX_SAFE_INTEGER, false)
  const providerRequestId = provider.providerRequestId === null ? null : avgKey(provider.providerRequestId, new SfForwardedCopy("/source_4fdb48febdb3e1d726602134",'voice provider request ID'))
  if (provider.executionLocation !== 'browser-direct' || capability.maximumRequestCost !== null
    && (costUsd === null || costUsd > capability.maximumRequestCost)) {
    throw new SfProjectCopyError("/source_bf6706234a7898592beef495", '[avg-voice] 配音回执的实际执行位置或费用越界')
  }
  const rights: AvgRawVoicePayloadV1['rights'] = { origin: 'generated', basis: 'provider-preset', presetKey: preset.presetKey,
    presetRevision: preset.revision, declaration: preset.rights.declaration, reference: preset.rights.reference,
    rightsPolicyVersion: capability.rightsPolicyVersion, requiresProviderTermsReview: true, commercialUse: null }
  if (!same(r.rights, rights) || !same(JSON.parse(row.rightsJson), await avgVoiceRightsReceiptV1(rights))) throw new SfProjectCopyError("/source_ffcd85aee941e242bc376f8a", '[avg-voice] 配音权利声明不属于冻结预设，或擅自签发商用通过')
  const asset = parseAvgExecutableStageV1({ version: 1, cues: [], assets: [JSON.parse(row.metadataJson)] }).assets[0]!
  const expected: FrozenRuntimeMediaAssetV2 = { assetKey: requirement.assetKey, version: 1, kind: 'voice',
    name: `配音 · ${requirement.lineKey}`, altText: `配音 · ${requirement.lineKey}`, mimeType: 'audio/wav', byteSize: measurement.byteSize,
    contentHash: measurement.contentHash, blobContentHash: measurement.contentHash, width: null, height: null,
    durationMs: measurement.durationMs, source: request.provider + ':' + assembly.voice.protocol.adapterId,
    license: `rights-policy:${capability.rightsPolicyVersion}`, characterTag: requirement.speakerKey ?? '', sceneTag: requirement.sceneKey }
  if (!same(asset, expected)) throw new SfProjectCopyError("/source_f5a578762552d29c975ff4f4", '[avg-voice] 配音媒资元数据与准确说话人、场景或原始字节不一致')
  return { asset, payload: { schema: r.schema, version: 1, sourceInputHash: single.sourceInputHash, requirement, preset, request, measurement,
    capabilityBindingHash: avgHash(r.capabilityBindingHash, new SfForwardedCopy("/source_a900163ee6dacd4f166cfed1",'voice capability binding hash')), rights,
    provider: { providerRequestId, executionLocation: 'browser-direct', costUsd, usage: provider.usage } } }
}
