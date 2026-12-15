import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgHash, avgKey, avgKeys, avgList, avgNumber, avgProtocolBody, avgRecord, avgText, avgUnique } from './protocol-validation'
import type { AvgVisualProductionBatchV1 } from './media-production-contract'

/** Portable historical proof. Local Build/Run/Blob IDs never enter a Brief. */
export interface AvgRetainedRawProofV1 {
  schema: 'storyforge.avg.retained-raw-image-proof'; version: 1
  buildNumber: number; briefHash: string; planHash: string; controlEpoch: number
  taskKey: string; artifactKey: string; artifactVersion: number; contentHash: string
  inputHash: string; producerReceiptHash: string; candidateHash: string; proofHash: string
}
export interface AvgImageRecoveryV1 {
  schema: 'storyforge.avg.image-recovery'; version: 1
  sourceBuildNumber: number; sourceBuildRevision: number; sourceBriefHash: string; sourcePlanHash: string
  sourceControlEpoch: number; sourceBatchHash: string
  retained: Array<{ requirementKey: string; proof: AvgRetainedRawProofV1 }>
  rerunRequirementKeys: string[]
  declaration: string
}
export function parseAvgRetainedRawProofV1(value: unknown): AvgRetainedRawProofV1 {
  const r = avgRecord(value, ['schema','version','buildNumber','briefHash','planHash','controlEpoch','taskKey','artifactKey','artifactVersion',
    'contentHash','inputHash','producerReceiptHash','candidateHash','proofHash'], new SfForwardedCopy("/source_90640bf42160f093602fb9eb",'retained raw proof'))
  if (r.schema !== 'storyforge.avg.retained-raw-image-proof' || r.version !== 1) throw new SfProjectCopyError("/source_1e5adf17ea76693a9bffe9e9", '[avg-media] 保留原图证明版本无效')
  return { schema:r.schema,version:1,buildNumber:avgNumber(r.buildNumber,'buildNumber',1,1e9),briefHash:avgHash(r.briefHash,'briefHash'),
    planHash:avgHash(r.planHash,'planHash'),controlEpoch:avgNumber(r.controlEpoch,'controlEpoch',0,1e9),taskKey:avgKey(r.taskKey,'taskKey'),
    artifactKey:avgKey(r.artifactKey,'artifactKey'),artifactVersion:avgNumber(r.artifactVersion,'artifactVersion',1,1e9),contentHash:avgHash(r.contentHash,'contentHash'),
    inputHash:avgHash(r.inputHash,'inputHash'),producerReceiptHash:avgHash(r.producerReceiptHash,'producerReceiptHash'),
    candidateHash:avgHash(r.candidateHash,'candidateHash'),proofHash:avgHash(r.proofHash,'proofHash') }
}
export function parseAvgImageRecoveryV1(value: unknown, batch: AvgVisualProductionBatchV1): AvgImageRecoveryV1 {
  const r = avgRecord(avgProtocolBody(value), ['schema','version','sourceBuildNumber','sourceBuildRevision','sourceBriefHash','sourcePlanHash',
    'sourceControlEpoch','sourceBatchHash','retained','rerunRequirementKeys','declaration'], new SfForwardedCopy("/source_545b9857f09b072656cd8095",'image recovery'))
  if (r.schema !== 'storyforge.avg.image-recovery' || r.version !== 1) throw new SfProjectCopyError("/source_5f942dbd38d6468a69b10f28", '[avg-media] 图片恢复版本无效')
  const sourceBuildNumber=avgNumber(r.sourceBuildNumber,'sourceBuildNumber',1,1e9),sourceControlEpoch=avgNumber(r.sourceControlEpoch,'sourceControlEpoch',0,1e9)
  const sourceBriefHash=avgHash(r.sourceBriefHash,'sourceBriefHash'),sourcePlanHash=avgHash(r.sourcePlanHash,'sourcePlanHash')
  const retained=avgUnique(avgList(r.retained,'retained',value=>{
    const row=avgRecord(value,['requirementKey','proof'],new SfForwardedCopy("/source_ba2fba676dbe93fb441a77d9",'retained image')),requirementKey=avgKey(row.requirementKey,'requirementKey'),proof=parseAvgRetainedRawProofV1(row.proof)
    if (proof.buildNumber!==sourceBuildNumber||proof.controlEpoch!==sourceControlEpoch||proof.briefHash!==sourceBriefHash||proof.planHash!==sourcePlanHash
      ||proof.artifactKey!==`avg.media.raw.${requirementKey}`) throw new SfProjectCopyError("/source_e9f3ba4b740a29f6525a81d9", '[avg-media] 保留原图证明与恢复来源不一致')
    return {requirementKey,proof}
  },8),row=>row.requirementKey,'retained')
  const rerunRequirementKeys=avgKeys(r.rerunRequirementKeys,'rerunRequirementKeys'),keys=[...retained.map(r=>r.requirementKey),...rerunRequirementKeys]
  if (!retained.length||keys.length!==batch.requirements.length||new Set(keys).size!==keys.length
    ||batch.requirements.some(r=>!keys.includes(r.requirementKey))) throw new SfProjectCopyError("/source_65aee0a05a911568837f5307", '[avg-media] 恢复必须明确覆盖每项需求，且至少保留一张原图')
  return {schema:r.schema,version:1,sourceBuildNumber,sourceBuildRevision:avgNumber(r.sourceBuildRevision,'sourceBuildRevision',0,1e9),sourceBriefHash,
    sourcePlanHash,sourceControlEpoch,sourceBatchHash:avgHash(r.sourceBatchHash,'sourceBatchHash'),retained,rerunRequirementKeys,declaration:avgText(r.declaration,'declaration',2000)}
}
