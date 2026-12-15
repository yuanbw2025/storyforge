import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import type { AvgSceneScriptV1 } from './artifact-contract'
import type { AvgReadingPlanV1 } from './reading-contract'
import type { AvgVoiceRequirementV1 } from './voice-production-contract'
import { canonicalStringify } from '../agent/run/hash'
import { avgHash, avgKey, avgList, avgNumber, avgRecord, avgText, avgUnique } from './protocol-validation'
import { avgRawVoiceArtifactKeyV1, avgVoiceChoiceArtifactKeyV1, avgVoiceReviewArtifactKeyV1 } from './voice-assembly-contract'
import { parseAvgRetainedVoiceProofV1, type AvgRetainedVoiceProofV1 } from './voice-recovery-contract'

type AdoptedReference = { artifactKey: string; version: number; contentHash: string; authorReceiptHash: string }

/** Portable original producer and author locators. Parsing these fields grants
 * no adoption, playback, regeneration or historical execution authority. */
export interface AvgGeneratedVoiceSourceV1 {
  schema: 'storyforge.avg.generated-voice-source'
  version: 1
  productionKey: string
  requirementKey: string
  requestIdentityHash: string
  raw: AvgRetainedVoiceProofV1
  review: AdoptedReference
  choice: AdoptedReference
}

export interface AvgInheritedStageVoiceV1 {
  assetKey: string
  source: AvgGeneratedVoiceSourceV1
  declaration: string
}

export function parseAvgGeneratedVoiceSourceV1(value: unknown): AvgGeneratedVoiceSourceV1 {
  const r = avgRecord(value, ['schema', 'version', 'productionKey', 'requirementKey', 'requestIdentityHash', 'raw', 'review', 'choice'], new SfForwardedCopy("/source_40f5f98da2e33d1aa5640a67",'generated voice source'))
  if (r.schema !== 'storyforge.avg.generated-voice-source' || r.version !== 1) throw new SfProjectCopyError("/source_c91d7e2049639c1b0a26de24", '[avg-voice] 已采用配音来源版本无效')
  const requirementKey = avgKey(r.requirementKey, new SfForwardedCopy("/source_10bf98c15c2f936689851a75",'voice source requirement')), raw = parseAvgRetainedVoiceProofV1(r.raw)
  const adopted = (value: unknown, artifactKey: string): AdoptedReference => {
    const row = avgRecord(value, ['artifactKey', 'version', 'contentHash', 'authorReceiptHash'], new SfForwardedCopy("/source_ab79d6d7f607528e339948b3",'adopted voice reference'))
    if (row.artifactKey !== artifactKey) throw new SfProjectCopyError("/source_e6dd4fe2af1768c1917af774", '[avg-voice] 配音来源必须绑定同一需求的准确审听和采用任务')
    return { artifactKey, version: avgNumber(row.version, new SfForwardedCopy("/source_db982a6b641ae5e7e4715195",'voice source artifact version'), 1, 1e9),
      contentHash: avgHash(row.contentHash, new SfForwardedCopy("/source_012dcf08b317c1b63b65bb9d",'voice source artifact hash')), authorReceiptHash: avgHash(row.authorReceiptHash, new SfForwardedCopy("/source_97a40fe363f364d037dc25d6",'voice source author receipt')) }
  }
  if (raw.artifactKey !== avgRawVoiceArtifactKeyV1(requirementKey) || raw.taskKey !== `avg.voice.generate.${requirementKey}`) {
    throw new SfProjectCopyError("/source_b0b6b34d1c49e7bbdbec8a26", '[avg-voice] 配音来源的 producer 与需求不一致')
  }
  return { schema: r.schema, version: 1, productionKey: avgKey(r.productionKey, new SfForwardedCopy("/source_fc23c461bc36b5f349450edd",'voice source production')), requirementKey,
    requestIdentityHash: avgHash(r.requestIdentityHash, new SfForwardedCopy("/source_d43f99f51e52c4344e269646",'voice source request identity')), raw,
    review: adopted(r.review, avgVoiceReviewArtifactKeyV1(requirementKey)), choice: adopted(r.choice, avgVoiceChoiceArtifactKeyV1(requirementKey)) }
}

/** Optional stage extension. Absent fields preserve the old stage bytes/hash;
 * the real source reader must still prove every supplied receipt and Blob. */
export function parseAvgInheritedStageVoicesV1(value: unknown, assets: FrozenRuntimeMediaAssetV2[]): AvgInheritedStageVoiceV1[] {
  return avgUnique(avgList(value, 'inheritedVoices', value => {
    const row = avgRecord(value, ['assetKey', 'source', 'declaration'], new SfForwardedCopy("/source_e8a295309f3aa08e9d053378",'inherited stage voice'))
    const assetKey = avgKey(row.assetKey, new SfForwardedCopy("/source_ba1dd35a62442cd8e55aaea0",'inherited voice asset')), source = parseAvgGeneratedVoiceSourceV1(row.source)
    const asset = assets.find(asset => asset.assetKey === assetKey)
    if (asset?.kind !== 'voice' || asset.mimeType !== 'audio/wav' || asset.contentHash !== source.raw.contentHash
      || asset.blobContentHash !== source.raw.contentHash) throw new SfProjectCopyError("/source_b194a1516eef4f6e2ee02199", '[avg-voice] 配音沿用须绑定目录中准确的原音频字节')
    return { assetKey, source, declaration: avgText(row.declaration, new SfForwardedCopy("/source_46e40a68e9c693cd7ba961f2",'inherited voice declaration'), 2000) }
  }, 128), row => row.assetKey, new SfForwardedCopy("/source_2f8d9810c2b9c6cc56ffd99b",'inherited stage voices'))
}

/** Pure target check after historical authority has been proved. Unchanged
 * lines may survive unrelated script edits; words, speaker, scene, locale and
 * the one exact reading consumer cannot be silently retargeted. */
export function assertAvgInheritedVoiceBindingV1(input: {
  asset: FrozenRuntimeMediaAssetV2
  requirement: AvgVoiceRequirementV1
  scripts: AvgSceneScriptV1[]
  reading: AvgReadingPlanV1 | undefined
}) {
  const { asset, requirement: r, reading } = input
  const script = input.scripts.find(script => script.sceneKey === r.sceneKey)
  const matches = script?.lines.filter(line => line.lineKey === r.lineKey) ?? []
  const expected = { lineKey: r.lineKey, assetKey: r.assetKey, text: r.text, textRevision: r.textRevision, speakerKey: r.speakerKey, locale: r.locale }
  const bindings = reading?.voices.filter(voice => voice.lineKey === r.lineKey || voice.assetKey === asset.assetKey) ?? []
  if (asset.assetKey !== r.assetKey || asset.kind !== 'voice' || asset.mimeType !== 'audio/wav'
    || asset.characterTag !== (r.speakerKey ?? '') || asset.sceneTag !== r.sceneKey
    || matches.length !== 1 || matches[0].text !== r.text || matches[0].speakerKey !== r.speakerKey
    || !reading || asset.durationMs === null || asset.durationMs >= reading.maximumVoiceWaitMs
    || bindings.length !== 1 || canonicalStringify(bindings[0]) !== canonicalStringify(expected)) {
    throw new SfProjectCopyError("/source_181d9b3f0a247c5519ae1e6d", '[avg-voice] 旧配音的原句、说话人、场景或逐句阅读绑定已变化，请明确重配或移除旧绑定')
  }
}
