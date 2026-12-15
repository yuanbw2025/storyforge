import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import { avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgText, avgUnique } from './protocol-validation'
import { parseAvgGeneratedSoundSourceV1, parseAvgInheritedStageSoundsV1,
  type AvgGeneratedSoundSourceV1, type AvgInheritedStageSoundV1 } from './stage-sound-source-contract'

/** Actual portable proof emitted by the historical local-audio producer
 * reader. It identifies a completed producer, never a new execution grant. */
export interface AvgRetainedSoundProcessingProofV1 {
  schema: 'storyforge.avg.audio-processing-producer-proof'; version: 1; noProviderRequest: true
  buildNumber: number; briefHash: string; planHash: string; controlEpoch: number
  taskKey: string; artifactKey: string; artifactVersion: number; contentHash: string
  inputHash: string; producerReceiptHash: string; candidateHash: string; proofHash: string
  processingEvidenceHash: string
}
export interface AvgGeneratedSoundSourceV2 extends Omit<AvgGeneratedSoundSourceV1, 'version'> {
  version: 2
  processing: AvgRetainedSoundProcessingProofV1
}
export type AvgGeneratedSoundSource = AvgGeneratedSoundSourceV1 | AvgGeneratedSoundSourceV2
export interface AvgInheritedStageSound extends Omit<AvgInheritedStageSoundV1, 'source'> { source: AvgGeneratedSoundSource }

/** Explicit derivative locator. The original sound contract stays strict;
 * both real producers, rights, audition and adoption must be proved on read. */
export function parseAvgGeneratedSoundSourceV2(value: unknown): AvgGeneratedSoundSourceV2 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'productionKey', 'buildNumber', 'controlEpoch',
    'briefHash', 'planHash', 'requirementKey', 'requestIdentityHash', 'raw', 'compiled', 'review', 'choice', 'processing'], new SfForwardedCopy("/source_a4198a8232e32d9a744d72d2",'processed generated sound source'))
  if (r.version !== 2) throw new SfProjectCopyError("/source_4fae23d968c2048ce9188d4d", '[avg-sound-process] 加工声音沿用来源须为独立版本')
  const base = parseAvgGeneratedSoundSourceV1({ schema: r.schema, version: 1, productionKey: r.productionKey,
    buildNumber: r.buildNumber, controlEpoch: r.controlEpoch, briefHash: r.briefHash, planHash: r.planHash,
    requirementKey: r.requirementKey, requestIdentityHash: r.requestIdentityHash,
    raw: r.raw, compiled: r.compiled, review: r.review, choice: r.choice })
  const p = avgRecord(r.processing, ['schema', 'version', 'noProviderRequest', 'buildNumber', 'briefHash', 'planHash',
    'controlEpoch', 'taskKey', 'artifactKey', 'artifactVersion', 'contentHash', 'inputHash', 'producerReceiptHash',
    'candidateHash', 'proofHash', 'processingEvidenceHash'], new SfForwardedCopy("/source_bcdc2d2bcb3ee506afc62730",'retained sound processing proof'))
  if (p.schema !== 'storyforge.avg.audio-processing-producer-proof' || p.version !== 1 || p.noProviderRequest !== true) {
    throw new SfProjectCopyError("/source_de67abf1f3e998e13f01e8be", '[avg-sound-process] 加工声音须保留独立零请求producer证明')
  }
  const processing: AvgRetainedSoundProcessingProofV1 = { schema: p.schema, version: 1, noProviderRequest: true,
    buildNumber: avgNumber(p.buildNumber, new SfForwardedCopy("/source_7034bc3e2c1e41c505b8ba96",'sound processing build'), 1, 1e9),
    briefHash: avgHash(p.briefHash, new SfForwardedCopy("/source_28ec8793af229bbc6c224cfb",'sound processing brief')), planHash: avgHash(p.planHash, new SfForwardedCopy("/source_129bfe47f1bf2ae06399b952",'sound processing plan')),
    controlEpoch: avgNumber(p.controlEpoch, new SfForwardedCopy("/source_613eab836c6a5c76ac537781",'sound processing epoch'), 0, 1e9),
    taskKey: avgKey(p.taskKey, new SfForwardedCopy("/source_fe7372f2cd3da0c8f7008a55",'sound processing task')), artifactKey: avgKey(p.artifactKey, new SfForwardedCopy("/source_da2a2cc207a5dec7fe951d4f",'sound processing artifact')),
    artifactVersion: avgNumber(p.artifactVersion, new SfForwardedCopy("/source_b47dd195676c40c334978b9c",'sound processing artifact version'), 1, 1e9),
    contentHash: avgHash(p.contentHash, new SfForwardedCopy("/source_6f122b4fb9e7a5c4dfc3d326",'sound processing content')), inputHash: avgHash(p.inputHash, new SfForwardedCopy("/source_d508a6e39e2d21c68949fc03",'sound processing input')),
    producerReceiptHash: avgHash(p.producerReceiptHash, new SfForwardedCopy("/source_03164a4168865f248b3242ec",'sound processing producer')),
    candidateHash: avgHash(p.candidateHash, new SfForwardedCopy("/source_743c5b29135c1728a5ed3845",'sound processing candidate')), proofHash: avgHash(p.proofHash, new SfForwardedCopy("/source_2ef92b57fa9ad16344a8ba5f",'sound processing proof')),
    processingEvidenceHash: avgHash(p.processingEvidenceHash, new SfForwardedCopy("/source_906249c0a381aaf7215ccbaf",'sound processing evidence')) }
  if (processing.taskKey !== `avg.sound.process.${base.requirementKey}` || processing.artifactKey !== `avg.sound.processed.${base.requirementKey}`
    || processing.buildNumber !== base.buildNumber || processing.briefHash !== base.briefHash
    || processing.planHash !== base.planHash || processing.controlEpoch !== base.controlEpoch) {
    throw new SfProjectCopyError("/source_584e954a1b7481ab98475db6", '[avg-sound-process] 加工声音与原件的准确需求、版本或冻结生产图不一致')
  }
  return { ...base, version: 2, processing }
}

export function parseAvgGeneratedSoundSource(value: unknown): AvgGeneratedSoundSource {
  return (avgProtocolBody(value) as { version?: unknown } | null)?.version === 2
    ? parseAvgGeneratedSoundSourceV2(value) : parseAvgGeneratedSoundSourceV1(value)
}

/** V1 retains its original bytes/hash binding. V2 binds an explicit derived
 * WAV and never relabels a derivative as its licensed or generated original. */
export function parseAvgInheritedStageSounds(value: unknown, assets: FrozenRuntimeMediaAssetV2[]): AvgInheritedStageSound[] {
  return avgUnique(avgList(value, 'inheritedSounds', value => {
    const r = avgRecord(value, ['assetKey', 'source', 'declaration'], new SfForwardedCopy("/source_c6d8a38edf39895631da1610",'inherited sound'))
    if ((r.source as { version?: unknown } | null)?.version !== 2) return parseAvgInheritedStageSoundsV1([r], assets)[0]!
    const source = parseAvgGeneratedSoundSourceV2(r.source), assetKey = avgKey(r.assetKey, new SfForwardedCopy("/source_8a73b518d08521536c3dde03",'inherited processed sound asset'))
    const asset = assets.find(a => a.assetKey === assetKey)
    if (!asset || !['bgm', 'ambience', 'sfx'].includes(asset.kind) || asset.mimeType !== 'audio/wav'
      || asset.contentHash !== source.processing.contentHash || asset.blobContentHash !== source.processing.contentHash) {
      throw new SfProjectCopyError("/source_340dccfe713294aad1376e7b", '[avg-sound-process] 沿用须绑定准确加工声音WAV字节')
    }
    return { assetKey, source, declaration: avgText(r.declaration, new SfForwardedCopy("/source_242169ae7e27b8a120be7471",'inherited processed sound declaration'), 2000) }
  }, 128), e => e.assetKey, new SfForwardedCopy("/source_1fc6f25adf2d9db440f27a1c",'inherited stage sounds'))
}
