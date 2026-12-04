import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { canonicalPowerModule } from '../workspace/module-alias'
import type {
  ImpactRemediationActionV1,
  ImpactRemediationItemV1,
  ImpactRemediationPlanV1,
} from './impact-remediation-plan'

export const IMPACT_HANDOFF_VERSION_V2 = 2 as const

/** Existing step-by-step workspace modules that can receive manual review. */
export type ImpactHandoffModuleV2 =
  | 'chapters-list'
  | 'fact-library'
  | 'state-table'
  | 'inventory'
  | 'story-arc'
  | 'story-timeline'
  | 'relations'
  | 'characters'
  | 'world-rules'
  | 'worldview-origin'
  | 'worldview-natural'
  | 'worldview-humanity'
  | 'power-system'
  | 'story-design'
  | 'outline'
  | 'detailed-outline'
  | 'rules'
  | 'references'

export interface ImpactHandoffV2 {
  version: typeof IMPACT_HANDOFF_VERSION_V2
  itemId: string
  action: ImpactRemediationActionV1
  table: string
  recordId: number | null
  targetModule: ImpactHandoffModuleV2
  targetRecordId: number | null
  sourceChapterId: number
  sourceOutlineNodeId: number | null
  planHash: string
  graphHash: string
  sourceTextHash: string
  reviewRunId: number
  reviewReceiptHash: string
  returnModule: 'chapters-list'
  returnNodeId: number | null
}

const HASH_RE = /^[a-f0-9]{64}$/
const MANUAL_ACTIONS: ReadonlySet<ImpactRemediationActionV1> = new Set([
  'review-source',
  'review-fact',
  'review-source-record',
  'review-derived-state',
  'review-outline',
  'review-downstream-chapter',
])

const MODULES: ReadonlySet<ImpactHandoffModuleV2> = new Set([
  'chapters-list', 'fact-library', 'state-table', 'inventory', 'story-arc',
  'story-timeline', 'relations', 'characters', 'world-rules', 'worldview-origin',
  'worldview-natural', 'worldview-humanity', 'power-system', 'story-design', 'outline',
  'detailed-outline', 'rules', 'references',
])

/** Map a governed impact item to an existing manual editing surface. */
export function resolveImpactHandoffModuleV2(
  item: Pick<ImpactRemediationItemV1, 'action' | 'table'>,
): ImpactHandoffModuleV2 {
  switch (item.action) {
    case 'review-source':
    case 'review-downstream-chapter':
      return 'chapters-list'
    case 'review-fact':
      return 'fact-library'
    case 'review-outline':
      return 'detailed-outline'
    case 'review-derived-state':
      if (item.table === 'stateCards') return 'state-table'
      if (item.table === 'itemLedger') return 'inventory'
      if (item.table === 'storyTimelineEvents') return 'story-timeline'
      if (item.table === 'characterRelations') return 'relations'
      if (item.table === 'storylineProgress' || item.table === 'storylineCrossings') return 'story-arc'
      return 'fact-library'
    case 'review-source-record':
      if (item.table === 'worldRules') return 'world-rules'
      if (item.table === 'worldviews') return 'worldview-origin'
      if (item.table === 'powerSystems' || item.table === 'cultivationSystems') return 'worldview-origin'
      if (item.table === 'storyCores') return 'story-design'
      if (item.table === 'characters') return 'characters'
      if (item.table === 'characterRelations') return 'relations'
      if (item.table === 'storyArcs' || item.table === 'storylineProgress' || item.table === 'storylineCrossings') return 'story-arc'
      if (item.table === 'outlineNodes') return 'outline'
      if (item.table === 'detailedOutlines') return 'detailed-outline'
      if (item.table === 'creativeRules') return 'rules'
      if (item.table === 'references') return 'references'
      return 'fact-library'
    default:
      throw ((sfErrorP0) => new SfProjectCopyError("/source_0795c30abdf80202a6726e35", `影响项动作无法交接：${sfErrorP0}`, {p0: sfErrorP0}))(`${(String(item.action))}`)
  }
}

function assertHandoff(value: unknown): asserts value is ImpactHandoffV2 {
  if (!value || typeof value !== 'object') throw new SfProjectCopyError("/source_3981e5f0ebd25e1b496d7b3f", '影响交接数据不是对象。')
  const row = value as Record<string, unknown>
  if (row.version !== IMPACT_HANDOFF_VERSION_V2) throw new SfProjectCopyError("/source_e1bf530b8ec70cd183f00713", '影响交接版本不受支持。')
  if (typeof row.itemId !== 'string' || row.itemId.trim() === '') throw new SfProjectCopyError("/source_a8100cda3726dc25433ab1e9", '影响交接缺少 itemId。')
  if (typeof row.action !== 'string' || !MANUAL_ACTIONS.has(row.action as ImpactRemediationActionV1)) throw new SfProjectCopyError("/source_ffba2a6e45fca21a29debca9", '影响交接动作无效。')
  if (typeof row.table !== 'string' || row.table.trim() === '') throw new SfProjectCopyError("/source_ade3304fe9ef84159ef5adc1", '影响交接缺少目标表。')
  if (row.recordId !== null && (!Number.isInteger(row.recordId) || (row.recordId as number) < 1)) throw new SfProjectCopyError("/source_88ca804bfc206f3bd108bdb3", '影响交接 recordId 无效。')
  if (typeof row.targetModule !== 'string' || !MODULES.has(row.targetModule as ImpactHandoffModuleV2)) throw new SfProjectCopyError("/source_dcd5cac85ab45d3251280ae6", '影响交接目标模块无效。')
  if (row.targetRecordId !== null && (!Number.isInteger(row.targetRecordId) || (row.targetRecordId as number) < 1)) throw new SfProjectCopyError("/source_f71a2fa877c83b7e1e57275d", '影响交接 targetRecordId 无效。')
  if (!Number.isInteger(row.sourceChapterId) || (row.sourceChapterId as number) < 1) throw new SfProjectCopyError("/source_789990f056fecafaa0743e3b", '影响交接来源章节无效。')
  if (row.sourceOutlineNodeId !== null && (!Number.isInteger(row.sourceOutlineNodeId) || (row.sourceOutlineNodeId as number) < 1)) throw new SfProjectCopyError("/source_69ceedf93ed02b9df24b38f7", '影响交接来源章纲无效。')
  if (typeof row.planHash !== 'string' || !HASH_RE.test(row.planHash)) throw new SfProjectCopyError("/source_279ce7fb2a448fead640119f", '影响交接 planHash 无效。')
  if (typeof row.graphHash !== 'string' || !HASH_RE.test(row.graphHash)) throw new SfProjectCopyError("/source_916826d01a9908ecc6c89a5b", '影响交接 graphHash 无效。')
  if (typeof row.sourceTextHash !== 'string' || !HASH_RE.test(row.sourceTextHash)) throw new SfProjectCopyError("/source_dda07d9799d1352a8feefea0", '影响交接 sourceTextHash 无效。')
  if (!Number.isInteger(row.reviewRunId) || (row.reviewRunId as number) < 1) throw new SfProjectCopyError("/source_27d6c61248cc349a62524fee", '影响交接 reviewRunId 无效。')
  if (typeof row.reviewReceiptHash !== 'string' || !HASH_RE.test(row.reviewReceiptHash)) throw new SfProjectCopyError("/source_eddf532cc3946d3d8b7f2d25", '影响交接 reviewReceiptHash 无效。')
  if (row.returnModule !== 'chapters-list') throw new SfProjectCopyError("/source_8d751d9607cb9987aaaca8cf", '影响交接返回模块无效。')
  if (row.returnNodeId !== null && (!Number.isInteger(row.returnNodeId) || (row.returnNodeId as number) < 1)) throw new SfProjectCopyError("/source_ad88662174459c33d104df04", '影响交接返回章节无效。')
  const expectedModule = resolveImpactHandoffModuleV2({
    action: row.action as ImpactRemediationActionV1,
    table: row.table,
  })
  if (row.targetModule !== expectedModule && !(row.targetModule === 'power-system' && ['powerSystems', 'cultivationSystems'].includes(String(row.table)) && expectedModule === 'worldview-origin')) throw new SfProjectCopyError("/source_312136914a6eac364279c451", '影响交接目标模块与影响项不匹配。')
  const expectedTargetRecordId = row.action === 'review-source' ? row.sourceOutlineNodeId : row.recordId
  if (row.targetRecordId !== expectedTargetRecordId) throw new SfProjectCopyError("/source_ea3b75abf01a465964457cc4", '影响交接目标记录与影响项不匹配。')
  if (row.returnNodeId !== row.sourceOutlineNodeId) throw new SfProjectCopyError("/source_81072a33cf26527abe3e7063", '影响交接返回章节与来源不匹配。')
}

export function buildImpactHandoffV2(input: {
  plan: ImpactRemediationPlanV1
  itemId: string
  decision: 'needs-manual-action'
  reviewRunId: number
  reviewReceiptHash: string
  sourceOutlineNodeId: number | null
}): ImpactHandoffV2 {
  if (input.decision !== 'needs-manual-action') throw new SfProjectCopyError("/source_0c820b3e5c5ee66158b43e73", '只有“需人工处理”的作者决定可以交接。')
  const item = input.plan.items.find(candidate => candidate.id === input.itemId)
  if (!item || item.mode !== 'author-confirmed') throw new SfProjectCopyError("/source_33c6eecfa34fa2040a4c9244", '只有当前计划中的作者确认项可以交接。')
  if (!input.plan.planHash || !input.plan.graphHash || !input.plan.source.sourceTextHash) throw new SfProjectCopyError("/source_e4bb779767a59a3b482ab2f8", '影响计划证据不完整，不能交接。')
  const targetModule = resolveImpactHandoffModuleV2(item)
  const targetRecordId = item.action === 'review-source'
    ? input.sourceOutlineNodeId
    : item.recordId
  const handoff: ImpactHandoffV2 = {
    version: IMPACT_HANDOFF_VERSION_V2,
    itemId: item.id,
    action: item.action,
    table: item.table,
    recordId: item.recordId,
    targetModule,
    targetRecordId,
    sourceChapterId: input.plan.source.recordId,
    sourceOutlineNodeId: input.sourceOutlineNodeId,
    planHash: input.plan.planHash,
    graphHash: input.plan.graphHash,
    sourceTextHash: input.plan.source.sourceTextHash,
    reviewRunId: input.reviewRunId,
    reviewReceiptHash: input.reviewReceiptHash,
    returnModule: 'chapters-list',
    returnNodeId: input.sourceOutlineNodeId,
  }
  assertHandoff(handoff)
  return handoff
}

export function serializeImpactHandoffV2(handoff: ImpactHandoffV2): string {
  assertHandoff(handoff)
  return encodeURIComponent(JSON.stringify(handoff))
}

export function parseImpactHandoffV2(raw: string | null | undefined): ImpactHandoffV2 | null {
  if (!raw) return null
  try {
    const value = JSON.parse(decodeURIComponent(raw)) as unknown
    assertHandoff(value)
    return value
  } catch {
    return null
  }
}

export function buildImpactHandoffUrlV2(projectId: number, handoff: ImpactHandoffV2): string {
  if (!Number.isInteger(projectId) || projectId < 1) throw new SfProjectCopyError("/source_aa34feaab6be7cedd1d56969", '项目 ID 无效，不能生成影响交接地址。')
  const params = new URLSearchParams({
    module: handoff.targetModule,
    impactHandoff: serializeImpactHandoffV2(handoff),
  })
  return `/workspace/${projectId}?${params.toString()}`
}

/** A valid receipt is only actionable on the module encoded by the handoff. */
export function isImpactHandoffRouteModuleV2(
  routeModule: string | null | undefined,
  handoff: Pick<ImpactHandoffV2, 'targetModule'>,
): boolean {
  return canonicalPowerModule(routeModule) === canonicalPowerModule(handoff.targetModule)
}
