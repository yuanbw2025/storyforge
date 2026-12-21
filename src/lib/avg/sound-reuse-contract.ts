import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgHash, avgKey, avgList, avgNumber, avgProtocolBody, avgRecord, avgUnique } from './protocol-validation'
import { parseAvgGeneratedSoundSource, type AvgGeneratedSoundSource } from './stage-processed-sound-source-contract'

export interface AvgSoundRevalidationInputRefV1 {
  artifactKey: string; version: number; contentHash: string
}
interface AvgSoundRevalidationEvidenceBaseV1 {
  version: 1
  noProviderRequest: true
  retainedOrigin: AvgGeneratedSoundSource
  sourceBuildRevision: number
  repairHash: string
  sourceContextHash: string
  inputs: AvgSoundRevalidationInputRefV1[]
  contentHashVerified: true
}
export interface AvgSoundRequirementsRevalidationEvidenceV1 extends AvgSoundRevalidationEvidenceBaseV1 {
  schema: 'storyforge.avg.sound-requirements-revalidation'
}
export interface AvgRawSoundRevalidationEvidenceV1 extends AvgSoundRevalidationEvidenceBaseV1 {
  schema: 'storyforge.avg.raw-sound-revalidation'
  decoderVerified: true
  hearing: 'unobserved'
  authorAdopted: false
}
export type AvgSoundRevalidationEvidenceV1 = AvgSoundRequirementsRevalidationEvidenceV1 | AvgRawSoundRevalidationEvidenceV1

/** Inert local-revalidation shape only. Exact current task inputs, completed
 * producer, original bytes/rights and author/parent proofs remain mandatory
 * at the existing sealed boundary; this codec creates none of that authority. */
export function parseAvgSoundRevalidationEvidenceV1(value: unknown): AvgSoundRevalidationEvidenceV1 {
  const body = avgProtocolBody(value), schema = (body as { schema?: unknown } | null)?.schema
  const raw = schema === 'storyforge.avg.raw-sound-revalidation'
  if (!raw && schema !== 'storyforge.avg.sound-requirements-revalidation') throw new SfProjectCopyError("/source_4f948345707025f8c36ec69f", '[avg-sound-reuse] 复验证据schema无效')
  const r = avgRecord(body, ['schema', 'version', 'noProviderRequest', 'retainedOrigin', 'sourceBuildRevision',
    'repairHash', 'sourceContextHash', 'inputs', 'contentHashVerified', ...(raw ? ['decoderVerified', 'hearing', 'authorAdopted'] : [])], new SfForwardedCopy("/source_005bddc9e03bd5d18f7f6ff8",'sound revalidation evidence'))
  if (r.version !== 1 || r.noProviderRequest !== true || r.contentHashVerified !== true) {
    throw new SfProjectCopyError("/source_bf9dc8759c74ee8a8ab3bcf0", '[avg-sound-reuse] 复验证据必须明确版本、零请求及字节核验')
  }
  const inputs = avgUnique(avgList(r.inputs, new SfForwardedCopy2("/source_b4662fc47373113f7ded50ff",'sound revalidation inputs'), (value, label) => {
    const ref = avgRecord(value, ['artifactKey', 'version', 'contentHash'], label)
    return { artifactKey: avgKey(ref.artifactKey, label), version: avgNumber(ref.version, label + ' version', 1, 1e9),
      contentHash: avgHash(ref.contentHash, label + ' hash') }
  }, 128), ref => ref.artifactKey, new SfForwardedCopy("/source_b4662fc47373113f7ded50ff",'sound revalidation inputs'))
  if (!inputs.length) throw new SfProjectCopyError("/source_cc10a7bcdc9807fed00b024d", '[avg-sound-reuse] 复验必须保留非空准确输入引用')
  const common: AvgSoundRevalidationEvidenceBaseV1 = { version: 1, noProviderRequest: true,
    retainedOrigin: parseAvgGeneratedSoundSource(r.retainedOrigin),
    sourceBuildRevision: avgNumber(r.sourceBuildRevision, new SfForwardedCopy("/source_da2742634a8654c556b394d4",'sound revalidation source revision'), 0, 1e9),
    repairHash: avgHash(r.repairHash, new SfForwardedCopy("/source_a92d077aa54c087b5c16857f",'sound revalidation repair')), sourceContextHash: avgHash(r.sourceContextHash, new SfForwardedCopy("/source_b4c507c91bfdf11430dcfe18",'sound revalidation context')),
    inputs, contentHashVerified: true }
  if (!raw) return { schema: 'storyforge.avg.sound-requirements-revalidation', ...common }
  if (r.decoderVerified !== true || r.hearing !== 'unobserved' || r.authorAdopted !== false) {
    throw new SfProjectCopyError("/source_53517a0500e92f5987a711ae", '[avg-sound-reuse] 原音频复验不能冒充未核验解码、审听或作者采用')
  }
  return { schema: 'storyforge.avg.raw-sound-revalidation', ...common, decoderVerified: true, hearing: 'unobserved', authorAdopted: false }
}
