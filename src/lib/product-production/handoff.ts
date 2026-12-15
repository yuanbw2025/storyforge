import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {
  isProductionProductKindV1,
  type ProductProductionHandoffV1,
} from '../types'

export function parseProductProductionHandoffV1(value: unknown): ProductProductionHandoffV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new SfProjectCopyError("/source_9fcbe4eeac607d749de10ca8", '[product-production-handoff] 交接必须是对象')
  }
  const row = value as Record<string, unknown>
  const expected = ['productType', 'schema', 'version', 'worldContentHash', 'worldReleaseId']
  if (Object.keys(row).sort().join(',') !== expected.sort().join(',')) {
    throw new SfProjectCopyError("/source_231b8868f15ce3b850845a79", '[product-production-handoff] 交接字段不精确')
  }
  if (row.schema !== 'storyforge.product-production-handoff' || row.version !== 1
    || !isProductionProductKindV1(row.productType)
    || !Number.isInteger(row.worldReleaseId) || Number(row.worldReleaseId) < 1
    || typeof row.worldContentHash !== 'string' || !/^[0-9a-f]{64}$/.test(row.worldContentHash)) {
    throw new SfProjectCopyError("/source_44b665365ed46e7085ef6b19", '[product-production-handoff] 交接身份、产品、release ID 或 hash 无效')
  }
  return {
    schema: 'storyforge.product-production-handoff', version: 1,
    productType: row.productType,
    worldReleaseId: Number(row.worldReleaseId), worldContentHash: row.worldContentHash,
  }
}

export function worldProductionHandoffPathV1(handoff: ProductProductionHandoffV1): string {
  const page = handoff.productType === 'ttrpg' ? 'ttrpg/source' : handoff.productType === 'avg' ? 'avg/source'
    : handoff.productType === 'text-open-world' ? 'openworld/runtime' : 'adventure/runtime'
  return `/${page}?worldHandoff=${encodeURIComponent(JSON.stringify(handoff))}`
}
