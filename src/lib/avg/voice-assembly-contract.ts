import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { ProviderCapabilityRequirementV1 } from '../types'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { AVG_ASSEMBLY_GATE_IDS_V1, avgMediaAssemblyGateIdsV2, parseAvgAssemblyBriefV1, parseAvgAssemblyBriefV2,
  type AvgAssemblyBriefV1, type AvgAssemblyBriefV2 } from './assembly-contract'
import { avgHash, avgKey, avgProtocolBody, avgRecord } from './protocol-validation'
import { parseAvgVoiceProductionBatchV1, type AvgVoiceProductionBatchV1 } from './voice-production-contract'
import { compileAvgVoiceSpeechRequestV1, parseAvgSpeechProtocolV1, type AvgSpeechProtocolV1 } from './voice-request-contract'
import { parseAvgVoiceRecovery, type AvgVoiceRecovery } from './voice-local-repair-contract'

export const AVG_VOICE_CAPABILITY_REQUIREMENT_KEY_V1 = 'avg.media.voice' as const

export type AvgAssemblyImageProductionV2 = Pick<AvgAssemblyBriefV2,
  'mediaBatch' | 'imageBinding' | 'imageRecovery' | 'imageProcessing'>

/** Operational V3 shape, read from an exact stored packet. New production
 * stays closed until shared execution and author adoption are wired together.
 * Speech catalog/options are declarations, not account or rights acceptance.
 */
export interface AvgAssemblyBriefV3 extends Omit<AvgAssemblyBriefV1, 'version'> {
  version: 3
  image: AvgAssemblyImageProductionV2 | null
  voice: {
    batch: AvgVoiceProductionBatchV1
    protocol: AvgSpeechProtocolV1
    binding: { requirementKey: typeof AVG_VOICE_CAPABILITY_REQUIREMENT_KEY_V1
      adapterId: 'storyforge.avg.compatible-speech.v1'; bindingHash: string; endpointRouteHash: string }
    recovery?: AvgVoiceRecovery
  }
}

export type AvgVoiceProductionDeclarationV1 = Omit<AvgAssemblyBriefV3['voice'], 'recovery'>

/** The same declaration is edited in an inert Work draft and then frozen in
 * its complete production Brief. Neither representation asserts Work/start,
 * account capability, generated audio or an accepted author choice.
 */
export function parseAvgVoiceProductionDeclarationV1(value: unknown): AvgVoiceProductionDeclarationV1 {
  const v = avgRecord(avgProtocolBody(value), ['batch', 'protocol', 'binding'], new SfForwardedCopy("/source_874f8c6476467dfdf52420db",'AVG voice production'))
  const batch = parseAvgVoiceProductionBatchV1(v.batch), protocol = parseAvgSpeechProtocolV1(v.protocol)
  const binding = avgRecord(v.binding, ['requirementKey', 'adapterId', 'bindingHash', 'endpointRouteHash'], new SfForwardedCopy("/source_9511a0012d95fdb902885bb2",'AVG voice binding'))
  if (binding.requirementKey !== AVG_VOICE_CAPABILITY_REQUIREMENT_KEY_V1 || binding.adapterId !== protocol.adapterId
    || binding.endpointRouteHash !== protocol.endpointRouteHash
    || batch.presets.some(p => p.adapterId !== protocol.adapterId || p.provider !== protocol.provider || p.model !== protocol.model
      || p.endpointRouteHash !== protocol.endpointRouteHash)) throw new SfProjectCopyError("/source_fae2f67f16e507d793a345b2", '[avg-voice] 配音预设与准确服务路由不一致')
  return { batch, protocol, binding: { requirementKey: AVG_VOICE_CAPABILITY_REQUIREMENT_KEY_V1,
    adapterId: protocol.adapterId, bindingHash: avgHash(binding.bindingHash, new SfForwardedCopy("/source_9f5f16e2601fa0281941cdc0",'voice binding hash')),
    endpointRouteHash: protocol.endpointRouteHash } }
}

export async function assertAvgVoiceDeclarationRequestsV1(value: unknown) {
  const voice = parseAvgVoiceProductionDeclarationV1(value)
  const requests = await Promise.all(voice.batch.requirements.map(r =>
    compileAvgVoiceSpeechRequestV1(voice.batch, r.requirementKey, voice.protocol)))
  const binding = voice.binding
  if (binding.bindingHash !== await avgVoiceRouteBindingHashV1({ requirementKey: binding.requirementKey,
    adapterId: binding.adapterId, capabilityHash: requests[0]!.capabilityHash, endpointRouteHash: binding.endpointRouteHash })) {
    throw new SfProjectCopyError("/source_e44abd99ee9a560820a32e06", '[avg-voice] 配音组装缺少准确的能力和路由绑定 hash')
  }
  return { voice, requests }
}

export function avgRawVoiceArtifactKeyV1(key: string) { return avgKey(`avg.voice.raw.${avgKey(key, new SfForwardedCopy("/source_23deebf4ecb593038033a3fe",'voice requirement'))}`, new SfForwardedCopy("/source_2038d6aedf10851d49e3958a",'voice raw artifact')) }
export function avgVoiceReviewArtifactKeyV1(key: string) { return avgKey(`avg.review.audio.${avgKey(key, new SfForwardedCopy("/source_23deebf4ecb593038033a3fe",'voice requirement'))}`, new SfForwardedCopy("/source_fc65053b036a5f017d43e24e",'voice review artifact')) }
export function avgVoiceChoiceArtifactKeyV1(key: string) { return avgKey(`avg.voice.choice.${avgKey(key, new SfForwardedCopy("/source_23deebf4ecb593038033a3fe",'voice requirement'))}`, new SfForwardedCopy("/source_4d1bef31444f1f26c6a3beff",'voice choice artifact')) }

export function avgVoiceAssemblyGateIdsV3(assembly: AvgAssemblyBriefV3): string[] {
  return [...(assembly.image ? avgMediaAssemblyGateIdsV2(assembly.image.mediaBatch, assembly.image.imageProcessing) : AVG_ASSEMBLY_GATE_IDS_V1),
    ...assembly.voice.batch.requirements.flatMap(r => [
      `avg.voice.raw.received.${r.requirementKey}`, `avg.voice.review.recorded.${r.requirementKey}`, `avg.voice.choice.confirmed.${r.requirementKey}`,
    ])].map(id => avgKey(id, new SfForwardedCopy("/source_699b420766ee173b24cb0993",'voice acceptance gate')))
}

export function parseAvgAssemblyBriefV3(value: unknown): AvgAssemblyBriefV3 {
  const row = avgRecord(avgProtocolBody(value), ['schema', 'version', 'title', 'sceneKeys', 'mediaAssetKeys',
    'basePackageHash', 'image', 'voice'], new SfForwardedCopy("/source_c3e8631f372516235dfa2f16",'AVG voice assembly'))
  if (row.version !== 3) throw new SfProjectCopyError("/source_acf10b2e13b18ba30ecfa25a", '[avg-voice] 配音组装 Brief 版本无效')
  const { image: imageInput, voice: voiceInput, ...baseInput } = row
  const base = parseAvgAssemblyBriefV1({ ...baseInput, version: 1 })
  for (const sceneKey of base.sceneKeys) avgKey(`avg.content.scene-script.${sceneKey}`, new SfForwardedCopy("/source_24c53e7a6933f29a22b018c1",'voice scene input artifact'))
  let image: AvgAssemblyImageProductionV2 | null = null
  if (imageInput !== null) {
    const raw = imageInput && typeof imageInput === 'object' ? imageInput as Record<string, unknown> : {}
    const hasRecovery = Object.prototype.hasOwnProperty.call(raw, 'imageRecovery')
    const hasProcessing = Object.prototype.hasOwnProperty.call(raw, 'imageProcessing')
    const declaration = avgRecord(imageInput, ['mediaBatch', 'imageBinding', ...(hasRecovery ? ['imageRecovery'] : []),
      ...(hasProcessing ? ['imageProcessing'] : [])], new SfForwardedCopy("/source_5038a8e1fd6ce196cf36b247",'AVG V3 image production'))
    const parsed = parseAvgAssemblyBriefV2({ ...base, version: 2, ...declaration })
    image = { mediaBatch: parsed.mediaBatch, imageBinding: parsed.imageBinding,
      ...(parsed.imageRecovery ? { imageRecovery: parsed.imageRecovery } : {}),
      ...(parsed.imageProcessing ? { imageProcessing: parsed.imageProcessing } : {}) }
  }
  const rawVoice = voiceInput && typeof voiceInput === 'object' ? voiceInput as Record<string, unknown> : {}
  const hasRecovery = Object.prototype.hasOwnProperty.call(rawVoice, 'recovery')
  const { recovery: recoveryInput, ...voiceDeclaration } = avgRecord(voiceInput,
    ['batch', 'protocol', 'binding', ...(hasRecovery ? ['recovery'] : [])], new SfForwardedCopy("/source_6d0c043702c71b5d47a2a038",'AVG assembly voice'))
  const declaration = parseAvgVoiceProductionDeclarationV1(voiceDeclaration), batch = declaration.batch
  const voice = { ...declaration, ...(hasRecovery ? { recovery: parseAvgVoiceRecovery(recoveryInput, batch) } : {}) }
  for (const r of batch.requirements) {
    avgRawVoiceArtifactKeyV1(r.requirementKey); avgVoiceReviewArtifactKeyV1(r.requirementKey); avgVoiceChoiceArtifactKeyV1(r.requirementKey)
    avgKey(`avg.author.voice-review.${r.requirementKey}`, new SfForwardedCopy("/source_cf80ce9f7e15429a4035fd27",'voice review task'))
    avgKey(`avg.author.voice-choice.${r.requirementKey}`, new SfForwardedCopy("/source_f5e967ec3bc8b9492e9cf9c0",'voice choice task'))
    avgKey(`voice.${r.presetKey}`, new SfForwardedCopy("/source_d1011cc771b4bffdc2f076d6",'voice subject lock'))
    avgKey(r.script.artifactKey, new SfForwardedCopy("/source_7cfccc557a30f6a2522c702c",'voice script artifact'))
    if (!base.sceneKeys.includes(r.sceneKey) || !base.mediaAssetKeys.includes(r.assetKey)) throw new SfProjectCopyError("/source_0ed60aaf3a7a6306612779fc", '[avg-voice] 配音句或音频不在冻结场景/消费目录中')
    if (image?.mediaBatch.requirements.some(i => i.assetKey === r.assetKey)) throw new SfProjectCopyError("/source_c42b26bcd2b27f0bfb1aeffe", '[avg-voice] 图片与配音不能占用同一媒资身份')
  }
  const imageTaskCount = image ? (image.mediaBatch.visualReviewPolicy ? 3 : 2) * image.mediaBatch.requirements.length
    + (image.imageProcessing?.entries.length ?? 0) : 0
  if (base.sceneKeys.length + 4 + imageTaskCount + 3 * batch.requirements.length > 100) {
    throw new SfProjectCopyError("/source_b1ebbce7615859ea13fa9cfd", '[avg-voice] 图片、配音、审听、选择及组装超过共享 100 任务上限')
  }
  const parsed: AvgAssemblyBriefV3 = { ...base, version: 3, image, voice }
  avgVoiceAssemblyGateIdsV3(parsed)
  return parsed
}

/** Async identity/options checks are mandatory in addition to the inert
 * parser. Still no Work/source authority, dispatch, DB or author adoption. */
export async function assertAvgVoiceAssemblyRequestsV3(value: unknown) {
  const assembly = parseAvgAssemblyBriefV3(value)
  const { recovery: _recovery, ...voice } = assembly.voice
  const { requests } = await assertAvgVoiceDeclarationRequestsV1(voice)
  return { assembly, requests }
}

export async function avgVoiceRouteBindingHashV1(input: {
  requirementKey: string; adapterId: string; capabilityHash: string; endpointRouteHash: string
}) {
  return hashProductProductionValueV2({ schema: 'storyforge.avg.voice-route-binding', version: 1, ...input })
}

/** A route declaration alone must not let a malformed capability gain a
 * provider reservation. Full Brief policy adds budgets, external data/gates. */
export function assertAvgVoiceCapabilityDeclarationV1(assembly: AvgAssemblyBriefV3, capability: ProviderCapabilityRequirementV1) {
  const { protocol, binding, batch } = assembly.voice
  avgKey(capability.rightsPolicyVersion, new SfForwardedCopy("/source_14da940b5845cff0c4f416f4",'voice rights policy version'))
  avgHash(capability.capabilityHash, new SfForwardedCopy("/source_04d0935dd10cb5ad69280985",'voice capability hash'))
  if (capability.requirementKey !== binding.requirementKey || capability.mediaClass !== 'voice' || capability.operation !== 'speech'
    || capability.adapterFamily !== protocol.adapterId || capability.minimumCapabilityVersion !== '1' || !capability.required
    || capability.allowedDataClasses.length !== 1 || capability.allowedDataClasses[0] !== 'voice-script'
    || batch.presets.some(p => p.capabilityHash !== capability.capabilityHash) || !capability.rightsPolicyVersion.trim()) {
    throw new SfProjectCopyError("/source_4adeb0d563b47e2299cd1db2", '[avg-voice] 配音能力、外发类别或权利版本与冻结预设不一致')
  }
}
