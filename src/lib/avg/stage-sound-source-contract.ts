import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import { avgHash, avgKey, avgList, avgNumber, avgRecord, avgText, avgUnique } from './protocol-validation'

type Ref = { artifactKey: string; version: number; contentHash: string }
type AdoptedRef = Ref & { authorReceiptHash: string }

/** Portable original locators, not new production or author authority. */
export interface AvgGeneratedSoundSourceV1 {
  schema: 'storyforge.avg.generated-sound-source'; version: 1
  productionKey: string; buildNumber: number; controlEpoch: number; briefHash: string; planHash: string
  requirementKey: string; requestIdentityHash: string
  raw: Ref & { producerReceiptHash: string; responseEvidenceHash: string; requestSnapshotHash: string; rightsHash: string }
  compiled: Ref; review: AdoptedRef; choice: AdoptedRef
}
export interface AvgInheritedStageSoundV1 {
  assetKey: string; source: AvgGeneratedSoundSourceV1; declaration: string
}

export function parseAvgGeneratedSoundSourceV1(value: unknown): AvgGeneratedSoundSourceV1 {
  const r = avgRecord(value, ['schema', 'version', 'productionKey', 'buildNumber', 'controlEpoch', 'briefHash', 'planHash',
    'requirementKey', 'requestIdentityHash', 'raw', 'compiled', 'review', 'choice'], new SfForwardedCopy("/source_6bfe82a1b9dd7a7c3164c02e",'generated sound source'))
  if (r.schema !== 'storyforge.avg.generated-sound-source' || r.version !== 1) throw new SfProjectCopyError("/source_cca341a60f608a0e68d1862f", '[avg-sound] 已采用声音来源版本无效')
  const requirementKey = avgKey(r.requirementKey, new SfForwardedCopy("/source_a5d5bd61182c56ce12318fda",'sound source requirement'))
  const reference = (value: unknown, key: string, extra: string[] = []) => {
    const row = avgRecord(value, ['artifactKey', 'version', 'contentHash', ...extra], new SfForwardedCopy("/source_74838c05246a38edaa90fac6",'sound source reference'))
    if (row.artifactKey !== key) throw new SfProjectCopyError("/source_fafde39b6734375cba4e1128", '[avg-sound] 沿用必须绑定同一需求的准确原音频、编译、审听与选用')
    return { artifactKey: key, version: avgNumber(row.version, new SfForwardedCopy("/source_41cb82129f58a090061b66de",'sound source version'), 1, 1e6), contentHash: avgHash(row.contentHash, new SfForwardedCopy("/source_442d7eed8bee773f93424e12",'sound source hash')),
      ...Object.fromEntries(extra.map(k => [k, avgHash(row[k], ((sfForwardedP0) => new SfForwardedCopy("/source_e8b25c35af09cb4b073d930f",`sound source ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfForwardedParameter(k)))])) }
  }
  const raw = reference(r.raw, `avg.sound.raw.${requirementKey}`, ['producerReceiptHash', 'responseEvidenceHash', 'requestSnapshotHash', 'rightsHash']) as AvgGeneratedSoundSourceV1['raw']
  return { schema: r.schema, version: 1, productionKey: avgKey(r.productionKey, new SfForwardedCopy("/source_cab934cd19110bf1fd405895",'sound source production')),
    buildNumber: avgNumber(r.buildNumber, new SfForwardedCopy("/source_7342face32dc9e91254bd179",'sound source build'), 1, 1e9), controlEpoch: avgNumber(r.controlEpoch, new SfForwardedCopy("/source_a8cce7ec267ac3103dd12a9c",'sound source epoch'), 0, 1e9),
    briefHash: avgHash(r.briefHash, new SfForwardedCopy("/source_1c9d8546ccd23a132eefb455",'sound source brief')), planHash: avgHash(r.planHash, new SfForwardedCopy("/source_83c0e997c75a4019c8c3984d",'sound source plan')), requirementKey,
    requestIdentityHash: avgHash(r.requestIdentityHash, new SfForwardedCopy("/source_cb673e1818f75dc658beb12c",'sound source identity')), raw,
    compiled: reference(r.compiled, 'avg.media.compiled-sound-requirements'),
    review: reference(r.review, `avg.review.audio.${requirementKey}`, ['authorReceiptHash']) as AdoptedRef,
    choice: reference(r.choice, `avg.sound.choice.${requirementKey}`, ['authorReceiptHash']) as AdoptedRef }
}

/** Absent extension preserves every old stage payload/hash. */
export function parseAvgInheritedStageSoundsV1(value: unknown, assets: FrozenRuntimeMediaAssetV2[]): AvgInheritedStageSoundV1[] {
  return avgUnique(avgList(value, 'inheritedSounds', value => {
    const row = avgRecord(value, ['assetKey', 'source', 'declaration'], new SfForwardedCopy("/source_ce33a2cf7ee808f46fcd8ced",'inherited stage sound'))
    const assetKey = avgKey(row.assetKey, new SfForwardedCopy("/source_b7eb662e579905f5b003a4b1",'inherited sound asset')), source = parseAvgGeneratedSoundSourceV1(row.source)
    const asset = assets.find(a => a.assetKey === assetKey)
    if (!asset || !['bgm', 'ambience', 'sfx'].includes(asset.kind) || !['audio/wav', 'audio/ogg'].includes(asset.mimeType)
      || asset.contentHash !== source.raw.contentHash || asset.blobContentHash !== source.raw.contentHash) {
      throw new SfProjectCopyError("/source_7e4fd6cee88f7d03c5e2bf12", '[avg-sound] 沿用声音须绑定目录中准确的原始WAV/OGG')
    }
    return { assetKey, source, declaration: avgText(row.declaration, new SfForwardedCopy("/source_1eb50fc39084f83026edb81f",'inherited sound declaration'), 2000) }
  }, 128), row => row.assetKey, new SfForwardedCopy("/source_1fc6f25adf2d9db440f27a1c",'inherited stage sounds'))
}
