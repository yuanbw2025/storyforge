import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import { avgHash, avgKey, avgNumber, avgProtocolBody, avgRecord, avgText } from './protocol-validation'
import { parseAvgExecutableStageV1 } from './stage-contract'
import { parseAvgSoundChannelV1 } from './sound-plan-contract'

export { parseAvgAuthorSoundChoiceV2, type AvgAuthorSoundChoiceV2 } from './processed-audio-choice-contract'

export interface AvgAuthorSoundChoiceV1 {
  schema: 'storyforge.avg.sound-choice'; version: 1; requirementKey: string; requestIdentityHash: string
  raw: { artifactKey: string; version: number; contentHash: string }
  review: { artifactKey: string; version: number; contentHash: string }
  asset: FrozenRuntimeMediaAssetV2; declaration: string
}

/** Inert proposal. Actual raw producer, review/adoption receipts and physical
 * Blob bytes must be read by the service before any formal consumption. */
export function parseAvgAuthorSoundChoiceV1(value: unknown): AvgAuthorSoundChoiceV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'requirementKey', 'requestIdentityHash', 'raw', 'review', 'asset', 'declaration'], new SfForwardedCopy("/source_58701cf1ca24593cee3d2069",'sound choice'))
  if (r.schema !== 'storyforge.avg.sound-choice' || r.version !== 1) throw new SfProjectCopyError("/source_bc7c79814ebcbdfa582e0b0f", '[avg-sound] 声音选择版本无效')
  const requirementKey = avgKey(r.requirementKey, new SfForwardedCopy("/source_3bb7f1e7d893a2238ae675b9",'sound choice requirement'))
  const reference = (input: unknown, prefix: string) => {
    const row = avgRecord(input, ['artifactKey', 'version', 'contentHash'], new SfForwardedCopy("/source_39809615e1f5195a4810af93",'sound evidence reference'))
    const key = avgKey(prefix + requirementKey, new SfForwardedCopy("/source_af7a5e3a9ea39b37218825dc",'sound evidence key'))
    if (row.artifactKey !== key) throw new SfProjectCopyError("/source_657ebb04d9643d6553c1eba2", '[avg-sound] 声音选择必须引用同一需求的原始音频与审听版本')
    return { artifactKey: key, version: avgNumber(row.version, new SfForwardedCopy("/source_d35ce72afc267ae7df45f852",'sound evidence version'), 1, 1e6), contentHash: avgHash(row.contentHash, new SfForwardedCopy("/source_d0639a34bf9793c3b044b9ce",'sound evidence hash')) }
  }
  const raw = reference(r.raw, 'avg.sound.raw.'), review = reference(r.review, 'avg.review.audio.')
  const asset = parseAvgExecutableStageV1({ version: 1, cues: [], assets: [r.asset] }).assets[0]!
  parseAvgSoundChannelV1(asset.kind)
  if (!['audio/wav', 'audio/ogg'].includes(asset.mimeType) || asset.contentHash !== raw.contentHash || asset.width !== null || asset.height !== null
    || asset.durationMs === null || !Number.isSafeInteger(asset.durationMs) || asset.durationMs < 1 || asset.durationMs > 120_000
    || asset.byteSize < (asset.mimeType === 'audio/wav' ? 44 : 27) || asset.byteSize > 32 * 1024 * 1024) throw new SfProjectCopyError("/source_de5b0eac5e2a25370568f6b6", '[avg-sound] 声音选择必须绑定准确有界的原始WAV/OGG')
  return { schema: r.schema, version: 1, requirementKey, requestIdentityHash: avgHash(r.requestIdentityHash, new SfForwardedCopy("/source_ff6655316e8abf01d16e6042",'sound request identity')),
    raw, review, asset, declaration: avgText(r.declaration, new SfForwardedCopy("/source_6ab7bbc33942d3df3e08fdad",'sound choice declaration'), 4000) }
}
