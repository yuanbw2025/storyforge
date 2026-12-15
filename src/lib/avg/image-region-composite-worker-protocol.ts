import { avgWorkerFailureKeys, parseAvgWorkerFailureV1, type AvgWorkerFailureV1 } from './worker-diagnostics'
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { avgBoolean, avgEnum, avgKey, avgRecord, avgText } from './protocol-validation'
import { parseAvgRegionCompositeByteMetadataV1, type AvgRegionCompositeByteInputV1 } from './image-region-composite-pixels'
import { parseAvgImageRegionCompositeReceiptV3, type AvgImageRegionCompositeReceiptV3 } from './image-region-composite-receipt'
import { AVG_REGION_COMPOSITE_PIXEL_LIMIT_V1 } from './image-region-composite-contract'

export const AVG_REGION_COMPOSITE_WORKER_TIMEOUT_MS_V1 = 45_000
export type AvgRegionCompositeWorkerRequestV1 = { schema: 'storyforge.avg.region-worker-request'; version: 1; jobId: string; input: AvgRegionCompositeByteInputV1 } & (
  { operation: 'process' } | { operation: 'verify'; data: ArrayBuffer; receipt: AvgImageRegionCompositeReceiptV3 })
export type AvgRegionCompositeWorkerReplyV1 = { schema: 'storyforge.avg.region-worker-reply'; version: 1; jobId: string } & (
  { ok: false } & AvgWorkerFailureV1 | { ok: true; operation: 'process'; data: ArrayBuffer; receipt: AvgImageRegionCompositeReceiptV3 }
  | { ok: true; operation: 'verify'; receipt: AvgImageRegionCompositeReceiptV3 })

export function assertAvgRegionCompositeByteInputV1(value: unknown): AvgRegionCompositeByteInputV1 {
  const r = avgRecord(value, ['recipe', 'source', 'sourceData', 'base', 'baseData', 'inputProof'], new SfForwardedCopy("/source_101c815caae66f68bbf453f8",'region worker input'))
  const metadata = parseAvgRegionCompositeByteMetadataV1({ recipe: r.recipe, source: r.source, base: r.base, inputProof: r.inputProof } as Omit<AvgRegionCompositeByteInputV1, 'sourceData' | 'baseData'>)
  if (!(r.sourceData instanceof ArrayBuffer) || !(r.baseData instanceof ArrayBuffer)
    || r.sourceData.byteLength !== metadata.source.byteSize || r.baseData.byteLength !== metadata.base.byteSize
    || metadata.source.width * metadata.source.height + metadata.base.width * metadata.base.height > AVG_REGION_COMPOSITE_PIXEL_LIMIT_V1) {
    throw new SfProjectCopyError("/source_2fe687a9dc7a4c4ffe246d23", '[avg-composite] Worker 两输入字节或合计像素超过预算')
  }
  return { ...metadata, sourceData: r.sourceData, baseData: r.baseData }
}
export function parseAvgRegionCompositeWorkerRequestV1(value: unknown): AvgRegionCompositeWorkerRequestV1 {
  const operation = value && typeof value === 'object' && 'operation' in value ? value.operation : null
  const r = avgRecord(value, ['schema', 'version', 'jobId', 'operation', 'input', ...(operation === 'verify' ? ['data', 'receipt'] : [])], new SfForwardedCopy("/source_5794d1317586d432c974c1a0",'region worker request'))
  if (r.schema !== 'storyforge.avg.region-worker-request' || r.version !== 1) throw new SfProjectCopyError("/source_627b0edf48f47ad6e634bf0f", '[avg-composite] Worker 请求版本无效')
  const base = { schema: 'storyforge.avg.region-worker-request' as const, version: 1 as const, jobId: avgKey(r.jobId, new SfForwardedCopy("/source_5c39ff8fa7923fcb9d8f0030",'region worker jobId')), input: assertAvgRegionCompositeByteInputV1(r.input) }
  if (avgEnum(r.operation, ['process', 'verify'], new SfForwardedCopy("/source_8d9c1b338e327d76c7170716",'region worker operation')) === 'process') return { ...base, operation: 'process' }
  const receipt = parseAvgImageRegionCompositeReceiptV3(r.receipt)
  if (!(r.data instanceof ArrayBuffer) || r.data.byteLength !== receipt.output.byteSize) throw new SfProjectCopyError("/source_9483cae63fed88bbbc50896f", '[avg-composite] Worker 成品字节不符')
  return { ...base, operation: 'verify', data: r.data, receipt }
}
export function parseAvgRegionCompositeWorkerReplyV1(value: unknown): AvgRegionCompositeWorkerReplyV1 {
  const invalidReply = () => new SfProjectCopyError("/source_56e083529710f5547b2bf87c", '[avg-composite] Worker 回应版本无效')
  const ok = value && typeof value === 'object' && 'ok' in value ? value.ok : null
  const operation = value && typeof value === 'object' && 'operation' in value ? value.operation : null
  const r = avgRecord(value, ['schema', 'version', 'jobId', 'ok', ...(ok === true ? ['operation', 'receipt', ...(operation === 'process' ? ['data'] : [])] : avgWorkerFailureKeys(value))], new SfForwardedCopy("/source_00e77c15da3692d21598b48c",'region worker reply'))
  if (r.schema !== 'storyforge.avg.region-worker-reply' || r.version !== 1) throw invalidReply()
  const base = { schema: 'storyforge.avg.region-worker-reply' as const, version: 1 as const, jobId: avgKey(r.jobId, new SfForwardedCopy("/source_c0a59b2cab6793941ab861cd",'region reply jobId')) }
  if (!avgBoolean(r.ok, new SfForwardedCopy("/source_4c46799b21be163e4176b1b6",'region reply ok'))) return { ...base, ok: false,
      ...parseAvgWorkerFailureV1(r, avgText(r.message, new SfForwardedCopy("/source_031bf1665b76fd4e3ca9530d",'region reply message'), 1000),
        invalidReply) }
  const receipt = parseAvgImageRegionCompositeReceiptV3(r.receipt)
  if (avgEnum(r.operation, ['process', 'verify'], new SfForwardedCopy("/source_0d01248be43c18f32486ecc1",'region reply operation')) === 'verify') return { ...base, ok: true, operation: 'verify', receipt }
  if (!(r.data instanceof ArrayBuffer) || r.data.byteLength !== receipt.output.byteSize) throw new SfProjectCopyError("/source_2d86b1eb059cd972eb7c8050", '[avg-composite] Worker 结果字节不符')
  return { ...base, ok: true, operation: 'process', data: r.data, receipt }
}
