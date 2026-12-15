import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import { avgHash, avgKey, avgNumber, avgProtocolBody, avgRecord, avgText } from './protocol-validation'
import { parseAvgExecutableStageV1 } from './stage-contract'
import { parseAvgSoundChannelV1 } from './sound-plan-contract'
import { avgProcessedAudioArtifactKeyV1, type AvgAudioProcessingDomainV1 } from './audio-production-contract'

type Ref = { artifactKey: string; version: number; contentHash: string }
interface AvgProcessedAudioChoiceFieldsV2 {
  version: 2; requirementKey: string; requestIdentityHash: string
  raw: Ref; processed: Ref & { recipeHash: string; receiptHash: string }; review: Ref
  asset: FrozenRuntimeMediaAssetV2; declaration: string
}
export interface AvgAuthorVoiceChoiceV2 extends AvgProcessedAudioChoiceFieldsV2 { schema: 'storyforge.avg.voice-choice' }
export interface AvgAuthorSoundChoiceV2 extends AvgProcessedAudioChoiceFieldsV2 { schema: 'storyforge.avg.sound-choice' }

/** Inert explicit successor choices. They bind raw and derived versions
 * separately and grant no producer/adoption authority. An actual reader must
 * prove both producers, frozen recipe, owned bytes and an independent review
 * of the chosen derived hash. V1 codecs still reject these versions/fields. */
export function parseAvgAuthorVoiceChoiceV2(value: unknown): AvgAuthorVoiceChoiceV2 {
  return { schema: 'storyforge.avg.voice-choice', ...parse(value, 'voice') }
}
export function parseAvgAuthorSoundChoiceV2(value: unknown): AvgAuthorSoundChoiceV2 {
  return { schema: 'storyforge.avg.sound-choice', ...parse(value, 'sound') }
}

function parse(value: unknown, domain: AvgAudioProcessingDomainV1): AvgProcessedAudioChoiceFieldsV2 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'requirementKey', 'requestIdentityHash', 'raw', 'processed', 'review', 'asset', 'declaration'], new SfForwardedCopy("/source_822180a854ed9bb6e7d94362",'processed audio choice'))
  if (r.schema !== `storyforge.avg.${domain}-choice` || r.version !== 2) throw new SfProjectCopyError("/source_62b91d36cb8509b7f1529b6c", '[avg-audio-process] 加工音频选择须使用准确独立版本')
  const requirementKey = avgKey(r.requirementKey, new SfForwardedCopy("/source_496bb047501f082dec517224",'processed choice requirement'))
  const reference = (value: unknown, artifactKey: string): Ref => {
    const row = avgRecord(value, ['artifactKey', 'version', 'contentHash'], new SfForwardedCopy("/source_89184fe24bebb146cb165b47",'audio choice reference'))
    if (row.artifactKey !== artifactKey) throw new SfProjectCopyError("/source_041c71501517f30eb81e3233", '[avg-audio-process] 原音频、加工音频和独立评审须属于准确同一需求')
    return { artifactKey, version: avgNumber(row.version, new SfForwardedCopy("/source_2ddefef00bdaccd750213e41",'audio choice reference version'), 1, 1e6), contentHash: avgHash(row.contentHash, new SfForwardedCopy("/source_56a652990acb5e19ad666de4",'audio choice reference hash')) }
  }
  const raw = reference(r.raw, `avg.${domain}.raw.${requirementKey}`)
  const p = avgRecord(r.processed, ['artifactKey', 'version', 'contentHash', 'recipeHash', 'receiptHash'], new SfForwardedCopy("/source_955f41ba689c269899d8a80a",'processed choice reference'))
  const processed = { ...reference({ artifactKey: p.artifactKey, version: p.version, contentHash: p.contentHash }, avgProcessedAudioArtifactKeyV1(domain, requirementKey)),
    recipeHash: avgHash(p.recipeHash, new SfForwardedCopy("/source_6f5ba98e3f10ee771cb66d89",'chosen audio recipe')), receiptHash: avgHash(p.receiptHash, new SfForwardedCopy("/source_3de5152a845f9a39c83e4ceb",'chosen audio processing receipt')) }
  const review = reference(r.review, `avg.review.audio.${requirementKey}`)
  const asset = parseAvgExecutableStageV1({ version: 1, cues: [], assets: [r.asset] }).assets[0]!
  if (domain === 'sound') parseAvgSoundChannelV1(asset.kind)
  if (domain === 'voice' && asset.kind !== 'voice' || asset.mimeType !== 'audio/wav'
    || asset.contentHash !== processed.contentHash || asset.blobContentHash !== processed.contentHash
    || asset.width !== null || asset.height !== null || asset.durationMs === null || !Number.isSafeInteger(asset.durationMs)
    || asset.durationMs < 1 || asset.durationMs > 120_000 || asset.byteSize < 44 || asset.byteSize > 32 * 1024 * 1024) {
    throw new SfProjectCopyError("/source_aa4860934c8830a4548b93d2", '[avg-audio-process] 选用须绑定准确有界的加工WAV，原件不能冒充衍生版本')
  }
  return { version: 2, requirementKey, requestIdentityHash: avgHash(r.requestIdentityHash, new SfForwardedCopy("/source_1781720a74f1055b7ce0e7fd",'processed audio request')), raw, processed, review, asset,
    declaration: avgText(r.declaration, new SfForwardedCopy("/source_52370611e1e29c628a3df704",'processed audio author declaration'), 4000) }
}
