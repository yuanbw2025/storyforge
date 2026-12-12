import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgHash, avgKey, avgNumber, avgProtocolBody, avgRecord } from './protocol-validation'
import { parseAvgVoiceRecoveryV1, type AvgVoiceRecoveryV1 } from './voice-recovery-contract'
import type { AvgVoiceProductionBatchV1 } from './voice-production-contract'

/** Explicit single-line, zero-request successor of an adopted frozen voice.
 * The original producer Build and the current preview parent can differ. */
export interface AvgVoiceLocalRepairV2 extends Omit<AvgVoiceRecoveryV1, 'version' | 'rerunRequirementKeys'> {
  version: 2
  sourceProductionKey: string
  targetVoiceHash: string
  parentBuildNumber: number
  parentPreviewHash: string
  parentManifestHash: string
  adoptedChoice: { payloadVersion: 1 | 2; artifactKey: string; version: number; contentHash: string; authorReceiptHash: string }
  rerunRequirementKeys: []
}
export type AvgVoiceRecovery = AvgVoiceRecoveryV1 | AvgVoiceLocalRepairV2

/** Strict successor codec. V1 itself still rejects new fields and versions. */
export function parseAvgVoiceLocalRepairV2(value: unknown, batch: AvgVoiceProductionBatchV1): AvgVoiceLocalRepairV2 {
  const r = avgRecord(avgProtocolBody(value), ['schema', 'version', 'sourceBuildNumber', 'sourceBuildRevision', 'sourceBriefHash',
    'sourcePlanHash', 'sourceControlEpoch', 'sourceVoiceHash', 'retained', 'rerunRequirementKeys', 'declaration',
    'sourceProductionKey', 'targetVoiceHash', 'parentBuildNumber', 'parentPreviewHash', 'parentManifestHash', 'adoptedChoice'], new SfForwardedCopy("/source_e50e26a81377e0c7f952b128",'local voice repair'))
  if (r.schema !== 'storyforge.avg.voice-recovery' || r.version !== 2) throw new SfProjectCopyError("/source_c1d84dea025058294c4a093c", '[avg-voice-repair] 局部返修方案版本无效')
  const { sourceProductionKey, targetVoiceHash, parentBuildNumber, parentPreviewHash, parentManifestHash, adoptedChoice, ...base } = r
  const common = parseAvgVoiceRecoveryV1({ ...base, version: 1 }, batch)
  if (batch.requirements.length !== 1 || common.retained.length !== 1 || common.rerunRequirementKeys.length) {
    throw new SfProjectCopyError("/source_a6b92da14293415e3e026e05", '[avg-voice-repair] 本地返修只处理明确的一句已生成配音，不能夹带新请求')
  }
  const choice = avgRecord(adoptedChoice, ['payloadVersion', 'artifactKey', 'version', 'contentHash', 'authorReceiptHash'], new SfForwardedCopy("/source_b3fd5c059fe3fdbb8ac83948",'local repair adopted choice'))
  if (choice.artifactKey !== `avg.voice.choice.${batch.requirements[0].requirementKey}`) throw new SfProjectCopyError("/source_fcd41eb1aa6d3eb47df01e8e", '[avg-voice-repair] 返修缺少准确原采用版本')
  return { ...common, version: 2, sourceProductionKey: avgKey(sourceProductionKey, new SfForwardedCopy("/source_d3390b39b45b67201fa1dc30",'local repair source production')),
    targetVoiceHash: avgHash(targetVoiceHash, new SfForwardedCopy("/source_b11875e503b3716d618d8e99",'local repair target voice')),
    parentBuildNumber: avgNumber(parentBuildNumber, new SfForwardedCopy("/source_24047e8aa522c227aeefeb12",'local repair parent build'), 1, 1e9),
    parentPreviewHash: avgHash(parentPreviewHash, new SfForwardedCopy("/source_b1c9cfa715a5a2024ba2c58f",'local repair parent preview')), parentManifestHash: avgHash(parentManifestHash, new SfForwardedCopy("/source_afeea2f14f984485c15d4ec8",'local repair parent manifest')),
    adoptedChoice: { payloadVersion: avgNumber(choice.payloadVersion, new SfForwardedCopy("/source_e81633d05345508a799ad252",'local repair choice version'), 1, 2) as 1 | 2,
      artifactKey: choice.artifactKey, version: avgNumber(choice.version, new SfForwardedCopy("/source_51cd1940d8ef4c5c4b581c86",'local repair adopted version'), 1, 1e9),
      contentHash: avgHash(choice.contentHash, new SfForwardedCopy("/source_421fcbc30210b99d69635963",'local repair adopted hash')), authorReceiptHash: avgHash(choice.authorReceiptHash, new SfForwardedCopy("/source_f890f97ce1c42ea676d281f1",'local repair author receipt')) },
    rerunRequirementKeys: [] }
}

export function parseAvgVoiceRecovery(value: unknown, batch: AvgVoiceProductionBatchV1): AvgVoiceRecovery {
  return (avgProtocolBody(value) as { version?: unknown } | null)?.version === 2
    ? parseAvgVoiceLocalRepairV2(value, batch) : parseAvgVoiceRecoveryV1(value, batch)
}
export const avgVoiceRecoveryParentNumber = (r: AvgVoiceRecovery) => r.version === 2 ? r.parentBuildNumber : r.sourceBuildNumber
