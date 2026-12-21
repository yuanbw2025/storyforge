import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { propagateChapterEditStaleInTransactionV1 } from '../consistency/impact-analysis'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import type { AuthorRecordTransactionV1 } from '../authoring/author-record-transaction'
import type { RetrievalChunk } from '../types/retrieval-chunk'
import type { NarrativeSummaryNode } from '../types/narrative-summary'
import type { Chapter } from '../types'
import { computeKnownCostUsd } from '../ai/usage-log'
import { estimateTokens } from '../ai/context-budget'
import { normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import type {
  PostAdoptionBudgetV1,
  PostAdoptionPolicyV1,
  PostAdoptionTaskTypeV1,
  Work,
  WorkspaceScope,
} from '../types/world-ownership'
import { assertRecordInScope, readOwnedRowsInTransactionV1, scopeTransactionTables } from '../workspace/scope'
import { updateWorkPostAdoptionPolicyV1 } from '../workspace/works'

export const DEFAULT_POST_ADOPTION_TASK_TYPES_V1 = Object.freeze([
  'organization',
  'memory',
  'retrieval',
  'consistency',
] as const satisfies readonly PostAdoptionTaskTypeV1[])

export const DEFAULT_POST_ADOPTION_BUDGET_V1: Readonly<PostAdoptionBudgetV1> = Object.freeze({
  maxModelCalls: 2,
  maxInputTokens: 48_000,
  maxOutputTokens: 16_000,
  maxCostUsd: 0.25,
  allowUnknownCost: false,
})

const TASK_TYPES = new Set<PostAdoptionTaskTypeV1>(DEFAULT_POST_ADOPTION_TASK_TYPES_V1)

export interface ResolvedPostAdoptionSettingsV1 {
  version: 1
  policy: PostAdoptionPolicyV1
  taskTypes: PostAdoptionTaskTypeV1[]
  budget: PostAdoptionBudgetV1
}

export interface PostAdoptionAuthorizationSnapshotV1 extends ResolvedPostAdoptionSettingsV1 {
  taskKey: string
  settingsHash: string
  chapterId: number
  sourceTextHash: string
  modelRoutes: Array<{
    taskType: 'organization' | 'memory'
    provider: string
    model: string
  }>
  estimate: {
    modelCalls: number
    inputTokens: { min: number; max: number }
    outputTokens: { min: number; max: number }
    costUsd: { min: number; max: number } | null
  }
}

export interface PostAdoptionAutoPreflightV1 {
  allowed: boolean
  reason: string | null
  snapshot: PostAdoptionAuthorizationSnapshotV1
}

export interface ChapterPostAdoptionPlanV1 {
  settings: ResolvedPostAdoptionSettingsV1
  settingsHash: string
  authorization: PostAdoptionAuthorizationSnapshotV1 | null
  reason: string | null
}

function positiveInt(value: unknown, fallback: number, maximum: number): number {
  return Number.isInteger(value) && Number(value) > 0
    ? Math.min(Number(value), maximum)
    : fallback
}

function positiveNumber(value: unknown, fallback: number, maximum: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? Math.min(value, maximum)
    : fallback
}

/** Normalize dependencies so a selected deterministic step never runs on stale inputs. */
export function normalizePostAdoptionTaskTypesV1(
  value: unknown,
): PostAdoptionTaskTypeV1[] {
  if (!Array.isArray(value)) return [...DEFAULT_POST_ADOPTION_TASK_TYPES_V1]
  const requested = new Set<PostAdoptionTaskTypeV1>(
    value.filter((item): item is PostAdoptionTaskTypeV1 => TASK_TYPES.has(item as PostAdoptionTaskTypeV1)),
  )
  if (requested.has('consistency')) requested.add('retrieval')
  if (requested.has('retrieval')) requested.add('memory')
  // `off` is the explicit zero-task policy. An enabled policy always keeps one
  // useful task instead of unexpectedly re-enabling the complete default set.
  if (requested.size === 0) return ['organization']
  return DEFAULT_POST_ADOPTION_TASK_TYPES_V1.filter(task => requested.has(task))
}

export function resolveWorkPostAdoptionSettingsV1(
  work: Pick<Work, 'postAdoptionPolicy' | 'postAdoptionTaskTypes' | 'postAdoptionBudget'> | null | undefined,
): ResolvedPostAdoptionSettingsV1 {
  const policy: PostAdoptionPolicyV1 = work?.postAdoptionPolicy === 'off'
    || work?.postAdoptionPolicy === 'auto-with-budget'
    || work?.postAdoptionPolicy === 'suggest'
    ? work.postAdoptionPolicy
    : 'suggest'
  const rawBudget = work?.postAdoptionBudget
  return {
    version: 1,
    policy,
    taskTypes: normalizePostAdoptionTaskTypesV1(work?.postAdoptionTaskTypes),
    budget: {
      maxModelCalls: positiveInt(rawBudget?.maxModelCalls, DEFAULT_POST_ADOPTION_BUDGET_V1.maxModelCalls, 8),
      maxInputTokens: positiveInt(rawBudget?.maxInputTokens, DEFAULT_POST_ADOPTION_BUDGET_V1.maxInputTokens, 1_000_000),
      maxOutputTokens: positiveInt(rawBudget?.maxOutputTokens, DEFAULT_POST_ADOPTION_BUDGET_V1.maxOutputTokens, 256_000),
      maxCostUsd: positiveNumber(rawBudget?.maxCostUsd, DEFAULT_POST_ADOPTION_BUDGET_V1.maxCostUsd, 1_000),
      allowUnknownCost: rawBudget?.allowUnknownCost === true,
    },
  }
}

export async function readWorkPostAdoptionSettingsV1(
  scope: WorkspaceScope,
): Promise<ResolvedPostAdoptionSettingsV1> {
  const work = await db.works.get(scope.workId)
  if (!work || work.projectId !== scope.projectId || work.worldId !== scope.worldId) {
    throw new SfProjectCopyError("/source_d3d9d4b44c1bd925a73c4b9e", '章后策略找不到当前 Work 根。')
  }
  return resolveWorkPostAdoptionSettingsV1(work)
}

export async function updateWorkPostAdoptionSettingsV1(input: {
  scope: WorkspaceScope
  settings: ResolvedPostAdoptionSettingsV1
  expected?: ResolvedPostAdoptionSettingsV1
}, authority?: AuthorRecordTransactionV1<Work>): Promise<ResolvedPostAdoptionSettingsV1> {
  const settings = normalizePostAdoptionSettingsV1(input.settings)
  const expected = input.expected && canonicalStringify(input.expected)
  const saved = await updateWorkPostAdoptionPolicyV1({
    scope: input.scope,
    policy: settings.policy,
    taskTypes: settings.taskTypes,
    budget: settings.budget,
  }, {
    tables: authority?.tables ?? [],
    async before(work, transaction) {
      if (expected && canonicalStringify(resolveWorkPostAdoptionSettingsV1(work)) !== expected) {
        throw new SfProjectCopyError('/source_6e7d5e17181204df14613450', '章后策略已变化，请核对当前设置后再保存。')
      }
      await authority?.before(work, transaction)
    },
    async record(work, transaction) {
      await authority?.record(work, transaction)
    },
  })
  return resolveWorkPostAdoptionSettingsV1(saved)
}

export function normalizePostAdoptionSettingsV1(settings: ResolvedPostAdoptionSettingsV1): ResolvedPostAdoptionSettingsV1 {
  return resolveWorkPostAdoptionSettingsV1({
    postAdoptionPolicy: settings.policy,
    postAdoptionTaskTypes: settings.taskTypes,
    postAdoptionBudget: settings.budget,
  })
}

/** Token envelope for the whole chapter post-adoption task, derived from the
 * actual material each selected step consumes. Fixed per-call defaults
 * (24k input / 8k output) are intentionally absent: the estimate follows the
 * manuscript, not a stale quota. Output forecasts describe the structured
 * evidence the steps are expected to emit; they never cap dispatch. */
async function postAdoptionMaterialFor(
  scope: WorkspaceScope,
  chapterId: number,
  modelRoutes: PostAdoptionAuthorizationSnapshotV1['modelRoutes'],
  reviewedContent?: string,
): Promise<{ chapterInputTokens: number; organizationOutputTokens: number; memoryOutputTokens: number }> {
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_68d4b46956a18faa55e20ed5", '章后预算测算找不到当前作品的来源章节。')
  }
  // Both model steps read the full chapter text once plus their own prompt
  // scaffold; the chapter dominates the envelope for real manuscripts.
  const chapterInputTokens = Math.max(1_000, estimateTokens(normalizeChapterText(reviewedContent ?? chapter.content ?? '')) + 2_000)
  const route = (taskType: 'organization' | 'memory') => modelRoutes.find(item => item.taskType === taskType)
  return {
    chapterInputTokens,
    // Seven-domain verbatim-evidence JSON scales with the chapter; the
    // forecast ceiling only keeps the authorization math finite.
    organizationOutputTokens: route('organization') ? Math.min(64_000, Math.max(2_000, Math.floor(chapterInputTokens / 2))) : 0,
    memoryOutputTokens: route('memory') ? Math.min(32_000, Math.max(2_000, Math.floor(chapterInputTokens / 4))) : 0,
  }
}

function estimateFor(
  settings: ResolvedPostAdoptionSettingsV1,
  modelRoutes: PostAdoptionAuthorizationSnapshotV1['modelRoutes'],
  material: { chapterInputTokens: number; organizationOutputTokens: number; memoryOutputTokens: number },
) {
  const modelCalls = Number(settings.taskTypes.includes('organization'))
    + Number(settings.taskTypes.includes('memory'))
  const inputMax = Number(settings.taskTypes.includes('organization')) * material.chapterInputTokens
    + Number(settings.taskTypes.includes('memory')) * material.chapterInputTokens
  const outputMax = Number(settings.taskTypes.includes('organization')) * material.organizationOutputTokens
    + Number(settings.taskTypes.includes('memory')) * material.memoryOutputTokens
  const inputMin = Math.min(inputMax, modelCalls * 1_000)
  const outputMin = Math.min(outputMax, modelCalls * 300)
  const selectedRoutes = modelRoutes.filter(route => settings.taskTypes.includes(route.taskType))
  const perCallInputMin = modelCalls > 0 ? Math.floor(inputMin / modelCalls) : 0
  const perCallInputMax = modelCalls > 0 ? Math.floor(inputMax / modelCalls) : 0
  const perCallOutputMin = modelCalls > 0 ? Math.floor(outputMin / modelCalls) : 0
  const perCallOutputMax = modelCalls > 0 ? Math.floor(outputMax / modelCalls) : 0
  const minimumCosts = selectedRoutes.map(route => computeKnownCostUsd(route.model, perCallInputMin, perCallOutputMin))
  const maximumCosts = selectedRoutes.map(route => computeKnownCostUsd(route.model, perCallInputMax, perCallOutputMax))
  const costKnown = minimumCosts.every(cost => cost != null) && maximumCosts.every(cost => cost != null)
  const costMin = costKnown ? minimumCosts.reduce<number>((sum, cost) => sum + Number(cost), 0) : null
  const costMax = costKnown ? maximumCosts.reduce<number>((sum, cost) => sum + Number(cost), 0) : null
  return {
    modelCalls,
    inputTokens: { min: inputMin, max: inputMax },
    outputTokens: { min: outputMin, max: outputMax },
    costUsd: costMin == null || costMax == null ? null : { min: costMin, max: costMax },
  }
}

export async function buildPostAdoptionAuthorizationSnapshotV1(input: {
  scope: WorkspaceScope
  chapterId: number
  sourceTextHash: string
  modelRoutes: Array<{
    taskType: 'organization' | 'memory'
    provider: string
    model: string
  }>
  settings: ResolvedPostAdoptionSettingsV1
  reviewedContent?: string
}): Promise<PostAdoptionAuthorizationSnapshotV1> {
  const normalized = normalizePostAdoptionSettingsV1(input.settings)
  if (new Set(input.modelRoutes.map(route => route.taskType)).size !== input.modelRoutes.length) {
    throw new SfProjectCopyError("/source_2deee76db91dfdb5cf785ba2", '章后授权的模型路由不得重复。')
  }
  const providedRoutes = new Map(input.modelRoutes.map(route => [route.taskType, route]))
  const modelRoutes = (['organization', 'memory'] as const)
    .filter(taskType => normalized.taskTypes.includes(taskType))
    .map(taskType => {
      const route = providedRoutes.get(taskType)
      if (!route?.provider.trim() || !route.model.trim()) {
        throw ((sfErrorP0) => new SfProjectCopyError("/source_30f7b27be085b47141f7ebdf", `章后授权缺少 ${sfErrorP0} 的冻结模型路由。`, {p0: sfErrorP0}))(`${(taskType)}`)
      }
      return {
        taskType,
        provider: route.provider.trim(),
        model: route.model.trim(),
      }
    })
  const settingsHash = await hashCanonicalValue(normalized)
  const material = await postAdoptionMaterialFor(input.scope, input.chapterId, modelRoutes, input.reviewedContent)
  const taskKey = await hashCanonicalValue({
    version: 1,
    workId: input.scope.workId,
    chapterId: input.chapterId,
    sourceTextHash: input.sourceTextHash,
    settingsHash,
    modelRoutes,
    material: {
      chapterInputTokens: material.chapterInputTokens,
      organizationOutputTokens: material.organizationOutputTokens,
      memoryOutputTokens: material.memoryOutputTokens,
    },
  })
  return {
    ...normalized,
    taskKey,
    settingsHash,
    chapterId: input.chapterId,
    sourceTextHash: input.sourceTextHash,
    modelRoutes,
    estimate: estimateFor(normalized, modelRoutes, material),
  }
}

export function preflightPostAdoptionAutoV1(
  snapshot: PostAdoptionAuthorizationSnapshotV1,
): PostAdoptionAutoPreflightV1 {
  if (snapshot.policy !== 'auto-with-budget') {
    return { allowed: false, reason: getProjectCopy().text('/source_65bd23ea88d9a24bc5d507b6'), snapshot }
  }
  if (snapshot.estimate.modelCalls > snapshot.budget.maxModelCalls) {
    return { allowed: false, reason: getProjectCopy().text('/source_5a50c5b86c2313a701c32e61'), snapshot }
  }


  if (snapshot.estimate.costUsd == null && !snapshot.budget.allowUnknownCost) {
    return { allowed: false, reason: getProjectCopy().text('/source_04c91861e0dda6d808378160'), snapshot }
  }
  if (snapshot.estimate.costUsd && snapshot.estimate.costUsd.max > snapshot.budget.maxCostUsd) {
    return { allowed: false, reason: getProjectCopy().text('/source_4a41b6fe243fcb7098d58dc0'), snapshot }
  }
  return { allowed: true, reason: null, snapshot }
}

/**
 * Zero-model, deterministic invalidation. It is safe in every policy mode and
 * never deletes Canon: retrieval chunks are rebuildable caches; summary nodes
 * are retained but marked stale; confirmed facts only demote when their exact
 * evidence quote disappeared.
 */
export const CHAPTER_POST_ADOPTION_INVALIDATION_TABLES_V1 = [db.chapters, db.retrievalChunks, db.narrativeSummaryNodes, db.temporalFacts] as const

export interface ChapterPostAdoptionInvalidationV1 {
  deletedChunks: number
  staleSummaries: number
  demotedFacts: number
}

export function invalidateChapterPostAdoptionDerivativesV1(input: {
  scope: WorkspaceScope
  chapterId: number
  transaction?: Transaction
}): Promise<ChapterPostAdoptionInvalidationV1> {
  const invalidate = async (transaction: Transaction) => {
    const chapter = await transaction.table<Chapter, number>(db.chapters.name).get(input.chapterId)
    if (!chapter || !await assertRecordInScope(input.scope, 'chapters', chapter, { owner: 'work' })) {
      throw new SfProjectCopyError("/source_196f7ac3f9350eb7d5c4d686", '章后失效处理找不到当前作品的来源章节。')
    }
    const [chunks, summaries] = await Promise.all([
      readOwnedRowsInTransactionV1<RetrievalChunk>(transaction, input.scope, 'retrievalChunks', { owner: 'work' }),
      readOwnedRowsInTransactionV1<NarrativeSummaryNode>(transaction, input.scope, 'narrativeSummaryNodes', { owner: 'work' }),
    ])
    const facts = await Dexie.Promise.resolve(propagateChapterEditStaleInTransactionV1(input.scope, input.chapterId, transaction))
    const chunkIds = chunks.filter(row => row.sourceChapterId === input.chapterId && row.id != null).map(row => row.id as number)
    if (chunkIds.length) await transaction.table(db.retrievalChunks.name).bulkDelete(chunkIds)
    const stale = summaries.filter(row => row.id != null && row.status !== 'stale'
      && (row.level === 'book' || row.level === 'volume' || row.sourceChapterId === input.chapterId))
    const summaryTable = transaction.table(db.narrativeSummaryNodes.name)
    for (const row of stale) await summaryTable.update(row.id!, { status: 'stale', updatedAt: Date.now() })
    return { deletedChunks: chunkIds.length, staleSummaries: stale.length, demotedFacts: facts.demotedFacts }
  }
  return input.transaction ? invalidate(input.transaction)
    : db.transaction('rw', scopeTransactionTables(...CHAPTER_POST_ADOPTION_INVALIDATION_TABLES_V1), invalidate)
}
