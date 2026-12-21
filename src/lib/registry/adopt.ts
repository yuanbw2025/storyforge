import { ProjectCopyText as AdoptionCopy, projectCopyErrorMessage, type ProjectCopyFragment as AdoptionFragment } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { HistoryGuardErrorV1, historyTaggedGuardErrorV1 } from '../history/guard-errors'
import { adoptHistoryKeywordRefineV1, type AdoptHistoryKeywordRefineInputV1 } from '../history/keyword-refine'
import { adoptHistoryKeywordContentV1, type AdoptHistoryKeywordContentInputV1 } from '../history/keyword-content'
import { adoptHistoryKeywordSuggestionsV1, type AdoptHistoryKeywordSuggestionsInputV1 } from '../history/keyword-suggestions'
import { adoptHistoryEventCreationInTransactionV1, type AdoptHistoryEventCreationInputV1 } from '../history/event-creation-adoption'
/** 当前架构唯一的结构化采纳入口。只接受 FIELD_REGISTRY 的规范字段与规范类型。 */
import Dexie from 'dexie'
import type { Table, Transaction } from 'dexie'
import {assertChatPlanAdoptionV1} from '../character-interaction/consultation-plan'
import { db } from '../db/schema'
import {
  assertLifecycleRecordInTransactionV1,
  assertRecordInScope,
  assertWorkContentRevisionRowInTransactionV1,
  readOwnedRows,
  readOwnedRowsInTransactionV1,
  readWorkContentRevisionRowsInTransactionV1,
  resolveScope,
  scopeTransactionTables,
  stampNewRecord,
} from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'
import {
  copyHistoryAuthorOriginV1, copyHistoryAuthorSelectionV1, copyHistoryTextPatchV1,
  historyAuthorRecordV1, HISTORY_TEXT_DEFAULTS_V1,
  type History, type HistoryAuthorOriginV1, type HistoryAuthorPartitionV1, type HistoryTextPatchV1,
} from '../types/history'
import { resolveWorldAuthoringOwnershipV1 } from '../workspace/ownership'
import { hashChapterText, sha256Text, CHAPTER_TEXT_NORMALIZATION_VERSION } from '../ai/chapter-memory/text-normalization'
import { PROJECT_TABLES, REGISTRY_BY_NAME } from './project-tables'
import { FIELD_BY_TARGET } from './field-registry'
import { ADOPTION_BY_TARGET } from './adoption-schema'
import type { AdoptInput, AdoptResult, AdoptWorldHistoryTextInputV1, AdoptWorldHistoryAnalysisInputV1, CollectionAdoptionSpec, FieldSpec, TableSpec } from './types'
import { normalizeCharacterAxes } from '../character/character-axes'
import { CHARACTER_DIMENSIONS } from '../character/character-dimensions'
import {
  refreshSettingAssertionSourceStatus,
} from '../fact-ledger/setting-assertions'
import type { CanonAssertionSourceTable } from './canon-assertion-source-registry'
import { assertRegisteredTreeParentV1, RegisteredTreeRelationError } from './tree-relations'
import { adoptPowerAuthoringInTransactionV1, type AdoptPowerAuthoringInputV1 } from '../cultivation/power-authoring-adoption'

const CANON_SOURCE_TABLES = new Set<CanonAssertionSourceTable>([
  'worldviews',
  'powerSystems',
  'cultivationSystems',
  'storyCores',
  'characters',
])

/** Content adoption invalidates every narrative summary that depended on the
 * changed chapter. Keep this lifecycle rule at the single write boundary so
 * durable AI adoption cannot leave a fresh-looking summary cache behind. */
async function markChapterNarrativeSummariesStale(
  scope: WorkspaceScope,
  chapterId: number,
  transaction?: Transaction,
): Promise<void> {
  const rows = transaction
    ? await readOwnedRowsInTransactionV1<Record<string, unknown>>(transaction, scope, 'narrativeSummaryNodes', { owner: 'work' })
    : await readOwnedRows<Record<string, unknown>>(scope, 'narrativeSummaryNodes', { owner: 'work' })
  const summaries = transaction ? transaction.table(db.narrativeSummaryNodes.name) : db.narrativeSummaryNodes
  const now = Date.now()
  for (const row of rows) {
    if (typeof row.id !== 'number') continue
    if (row.level === 'book' || row.level === 'volume' || row.sourceChapterId === chapterId) {
      await summaries.update(row.id, { status: 'stale', updatedAt: now })
    }
  }
}

async function refreshCanonSourceAfterWrite(
  target: string,
  projectId: number,
  recordId: number,
  fields: readonly string[],
  transaction?: Transaction,
): Promise<void> {
  if (!CANON_SOURCE_TABLES.has(target as CanonAssertionSourceTable)) return
  await refreshSettingAssertionSourceStatus({
    projectId,
    table: target as CanonAssertionSourceTable,
    recordId,
    changedFields: fields,
  }, transaction)
}

function callerOwnedAdoptionEffectTablesV1(target: string): Table[] {
  return CANON_SOURCE_TABLES.has(target as CanonAssertionSourceTable) ? [db.temporalFacts] : []
}

const CALLER_OWNED_ADOPTION_TARGETS_V1 = new Set(['worldviews', 'storyCores', 'geographies', 'histories', 'characters', 'outlineNodes', 'codexEntries', 'importantLocations', 'knowledgeLedger', 'stateCards', 'emotionBeatCards'])

interface CallerOwnedAdoptionV1 {
  /** Strictly opt in to an already active caller-owned write transaction. */
  transaction: Transaction
  bindOutlineTransaction?: true
  bindImpactTimelineTransaction?: true
  bindCharacterRelationshipsTransaction?: true
  bindCharacterSupplementTransaction?: true
  bindNewCharacterTransaction?: true
  bindStoryArcCreationTransaction?: true
  bindChapterContentTransaction?: true
  bindProseCandidateTransaction?: true
  bindInspirationTransaction?: 'workspace' | 'adoption'
  bindCreativeRulesTransaction?: true
  bindChatPlanTransaction?: true
  bindChapterOrganizationTransaction?: true
  bindReferenceAnalysisTransaction?: true
  bindDocumentCodexTransaction?: true
}

const hasBoundRecordReads = (owner?: CallerOwnedAdoptionV1) => owner?.bindOutlineTransaction || owner?.bindImpactTimelineTransaction
  || owner?.bindCharacterRelationshipsTransaction || owner?.bindCharacterSupplementTransaction || owner?.bindNewCharacterTransaction || owner?.bindChapterContentTransaction
  || owner?.bindInspirationTransaction || owner?.bindCreativeRulesTransaction || owner?.bindChatPlanTransaction || owner?.bindStoryArcCreationTransaction
  || owner?.bindProseCandidateTransaction || owner?.bindChapterOrganizationTransaction || owner?.bindReferenceAnalysisTransaction
  || owner?.bindDocumentCodexTransaction

function assertCallerAdoptionTransaction(owner: CallerOwnedAdoptionV1 | undefined, tables: readonly Table[] = [], requireAmbient = true) {
  if (!owner) return
  const transaction = owner.transaction
  if (!transaction.active) throw new SfProjectCopyError('/source_276583f096063a06bf00b2a2', '[adopt] 调用方原写入事务已结束。')
  if (requireAmbient && !hasBoundRecordReads(owner) && Dexie.currentTransaction !== transaction) throw new SfProjectCopyError('/source_eac98ef6f17cf8c5e9a77e5c', '[adopt] 当前执行没有绑定调用方事务。')
  if (transaction.db !== db || transaction.mode !== 'readwrite' || tables.some(table => !transaction.storeNames.includes(table.name)))
    throw new SfProjectCopyError("/source_9ea5ff2d94fa147e04e1c788", '[adopt] 缺少调用方原写入事务或完整注册表闭包。')
}

function registeredAdoptionTable(owner: CallerOwnedAdoptionV1 | undefined, table: Table): Table {
  if (!owner) return table
  assertCallerAdoptionTransaction(owner, [table], false)
  return owner.transaction.table(table.name)
}

function awaitCallerAdoptionRead<T>(owner: CallerOwnedAdoptionV1 | undefined, read: () => Promise<T>): Promise<T> {
  if (!owner) return read()
  assertCallerAdoptionTransaction(owner)
  return hasBoundRecordReads(owner) ? Dexie.Promise.resolve(read()) : Dexie.waitFor(read())
}

function registeredAdoptionRecordInScope(owner: CallerOwnedAdoptionV1 | undefined, scope: WorkspaceScope,
  tableName: string, row: unknown, domainOwner: CollectionAdoptionSpec['ownerFrom'],
): Promise<boolean> {
  // Chat draft rows carry their Work locator directly. They are outside the content revision reader.
  if (owner?.bindChatPlanTransaction) return assertRecordInScope(scope, tableName, row, { owner: domainOwner })
  if (owner?.bindReferenceAnalysisTransaction) {
    return Dexie.Promise.resolve(assertLifecycleRecordInTransactionV1(owner.transaction, scope, tableName, row, { owner: domainOwner }))
  }
  return owner && hasBoundRecordReads(owner)
    ? Dexie.Promise.resolve(assertWorkContentRevisionRowInTransactionV1(owner.transaction, scope, tableName, row, { owner: domainOwner }))
    : assertRecordInScope(scope, tableName, row, { owner: domainOwner })
}

function runRegisteredAdoptionTransaction<T>(owner: CallerOwnedAdoptionV1 | undefined, tables: Table[], body: () => Promise<T>): Promise<T> {
  if (!owner) return db.transaction('rw', tables, body)
  assertCallerAdoptionTransaction(owner, tables)
  // A nested rw closes before the caller's next journal/receipt write on some
  // promise boundaries. Opted-in writers keep the original transaction active.
  return body()
}

export function adopt(input: AdoptHistoryKeywordRefineInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptHistoryKeywordContentInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptHistoryKeywordSuggestionsInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptHistoryEventCreationInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptWorldHistoryAnalysisInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptWorldHistoryTextInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptPowerAuthoringInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export function adopt(input: AdoptInput, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult>
export async function adopt(input: AdoptWorldHistoryAnalysisInputV1 | AdoptInput | AdoptWorldHistoryTextInputV1 | AdoptPowerAuthoringInputV1 | AdoptHistoryEventCreationInputV1 | AdoptHistoryKeywordSuggestionsInputV1 | AdoptHistoryKeywordContentInputV1 | AdoptHistoryKeywordRefineInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult> {
  if ('worldHistoryAnalysis' in input) return adoptWorldHistoryAnalysisV1(input, owner)
  if ('historyKeywordRefine' in input) return adoptHistoryKeywordRefineV1(input, owner)
  if (isHistoryKeywordContentAdoptionV1(input)) return adoptHistoryKeywordContentV1(input, owner)
  if (isHistoryKeywordSuggestionsAdoptionV1(input)) return adoptHistoryKeywordSuggestionsV1(input, owner)
  if (input.target === 'agentEvents') throw historyTaggedGuardErrorV1('adoptSuggestionOnly', 'adopt')
  if (isHistoryEventCreationAdoptionV1(input)) return adoptHistoryEventCreationInTransactionV1(input, owner)
  if (Object.prototype.hasOwnProperty.call(input, 'historyTextBaseline')) return adoptWorkHistoryTextV1(input as AdoptInput, owner)
  if (isPowerAuthoringAdoptionV1(input)) return adoptPowerAuthoringInTransactionV1(input, owner)
  if (isWorldHistoryAdoptionV1(input)) return adoptWorldHistoryTextV1(input, owner)
  assertCallerAdoptionTransaction(owner, owner ? callerOwnedAdoptionEffectTablesV1(input.target) : [])
  const boundDetailedOutline = owner?.bindOutlineTransaction && input.target === 'detailedOutlines'
  if (owner?.bindOutlineTransaction && (input.target !== 'outlineNodes' && !boundDetailedOutline || !input.scope)) {
    throw new SfProjectCopyError('/source_0daf15e941830639adf03063', '[adopt] 原事务的大纲写入需要已核对的作品作用域。')
  }
  const boundImpactTimeline = owner?.bindImpactTimelineTransaction && input.target === 'storyTimelineEvents' && input.scope
    && input.recordId != null && input.mode === 'merge-diffs' && !Array.isArray(input.data)
    && Object.keys(input.data).every(field => ['storyTime', 'importance', 'description'].includes(field))
  if (owner?.bindImpactTimelineTransaction && (!boundImpactTimeline || owner.bindOutlineTransaction)) {
    throw new SfProjectCopyError('/source_50294d494b331addc0d215b9', '[adopt] 原事务的年表重建只允许定点更新故事时间、重要度和说明。')
  }
  const boundCharacterRelationships = owner?.bindCharacterRelationshipsTransaction && input.scope
    && ((input.target === 'characterRelations' && input.recordId == null && input.mode === 'add-many' && Array.isArray(input.data))
      || (input.target === 'characters' && input.recordId != null && input.mode === 'merge-diffs' && !Array.isArray(input.data)
        && Object.keys(input.data).length === 1 && Object.prototype.hasOwnProperty.call(input.data, 'relationships')))
  if (owner?.bindCharacterRelationshipsTransaction && (!boundCharacterRelationships || owner.bindOutlineTransaction || owner.bindImpactTimelineTransaction)) {
    throw new SfProjectCopyError('/source_811c820f7324cacd65a25b78', '[adopt] 原事务的角色关系采纳只允许添加关系并同步原角色关系字段。')
  }
  if (owner?.bindCharacterSupplementTransaction && (input.target !== 'characters' || !input.scope || input.recordId == null
    || input.mode !== 'merge-diffs' || Array.isArray(input.data) || !Object.keys(input.data).length
    || Object.keys(input.data).some(field => !CHARACTER_DIMENSIONS.some(dimension => dimension.key === field))
    || owner.bindOutlineTransaction || owner.bindImpactTimelineTransaction || owner.bindCharacterRelationshipsTransaction
    || owner.bindNewCharacterTransaction || owner.bindChapterContentTransaction || owner.bindInspirationTransaction || owner.bindCreativeRulesTransaction
    || owner.bindChatPlanTransaction)) {
    throw new SfProjectCopyError('/source_348d88b30b6b531ac9b812cf', '[adopt] 原事务的角色补全只允许更新获准角色的登记维度。')
  }
  if (owner?.bindNewCharacterTransaction && (input.target !== 'characters' || !input.scope || input.recordId != null
    || input.mode !== 'add' || Array.isArray(input.data) || input.data.isCrossWorld !== false
    || owner.bindOutlineTransaction || owner.bindImpactTimelineTransaction || owner.bindCharacterRelationshipsTransaction || owner.bindCharacterSupplementTransaction
    || owner.bindChapterContentTransaction || owner.bindInspirationTransaction || owner.bindCreativeRulesTransaction || owner.bindChatPlanTransaction)) {
    throw new SfProjectCopyError('/source_7344ec05eb8f89e48b501b1d', '[adopt] 原事务只允许向已核对的 World 新增一条角色主档。')
  }
  const boundStoryArcCreation = owner?.bindStoryArcCreationTransaction && input.scope && input.target === 'storyArcs'
    && input.recordId == null && input.mode === 'add-many' && Array.isArray(input.data) && input.data.length > 0
    && input.data.every(row => row.origin === 'ai' && row.status === 'active' && typeof row.stages === 'string')
  if (owner?.bindStoryArcCreationTransaction && !boundStoryArcCreation) throw new SfProjectCopyError('/source_7b561d089512ca039c27aa3c', '[adopt] 原事务仅允许新增已登记的故事线候选。')
  const boundChapterContent = owner?.bindChapterContentTransaction && input.target === 'chapters' && input.scope
    && input.recordId != null && input.mode === 'replace' && input.compareAndSet?.kind === 'chapter-source-text-hash'
    && !Array.isArray(input.data) && typeof input.data.content === 'string' && typeof input.data.wordCount === 'number'
    && Object.keys(input.data).length === 2
  if (owner?.bindChapterContentTransaction && (!boundChapterContent || owner.bindOutlineTransaction
    || owner.bindImpactTimelineTransaction || owner.bindCharacterRelationshipsTransaction)) {
    throw new SfProjectCopyError('/source_cd06024e40cc02ab717fd188', '[adopt] 原事务的正文采纳需要冻结的正文与字数。')
  }
  const boundProseCandidate = owner?.bindProseCandidateTransaction && input.target === 'chapters' && input.scope && !input.compareAndSet
    && !Array.isArray(input.data) && typeof input.data.content === 'string' && typeof input.data.wordCount === 'number' && input.data.status === 'draft'
    && (input.recordId != null && input.mode === 'replace' && Object.keys(input.data).length === 3
      || input.recordId == null && input.mode === 'add' && typeof input.data.outlineNodeId === 'number' && typeof input.data.title === 'string'
        && Object.keys(input.data).every(field => ['content', 'wordCount', 'status', 'outlineNodeId', 'title', 'order', 'notes'].includes(field)))
  if (owner?.bindProseCandidateTransaction && !boundProseCandidate) throw new SfProjectCopyError('/source_4b715c323a667a74afd57287', '[adopt] 原事务只接受节点正文的已登记候选字段。')
  const boundInspirationWorkspace = owner?.bindInspirationTransaction === 'workspace' && input.target === 'inspirationWorkspaces'
    && input.mode === 'replace' && Object.keys(input.data).length === 1 && Object.keys(input.data).every(field => field === 'fragments' || field === 'versions')
  const boundInspirationAdoption = owner?.bindInspirationTransaction === 'adoption' && (input.target === 'characters'
    ? input.mode === 'add' : ['worldviews', 'histories', 'storyCores'].includes(input.target) && input.mode === 'replace')
  const boundInspiration = input.scope && input.recordId == null && !Array.isArray(input.data)
    && (boundInspirationWorkspace || boundInspirationAdoption)
  if (owner?.bindInspirationTransaction && (!boundInspiration || owner.bindOutlineTransaction || owner.bindImpactTimelineTransaction
    || owner.bindCharacterRelationshipsTransaction || owner.bindChapterContentTransaction)) {
    throw new SfProjectCopyError('/source_d7d5832e04c4a906985ae561', '[adopt] 原事务的灵感工作区或正式采纳需要明确的本机目标。')
  }
  const boundCreativeRules = owner?.bindCreativeRulesTransaction && input.target === 'creativeRules' && input.scope
    && input.recordId == null && input.mode === 'replace' && !Array.isArray(input.data) && Object.keys(input.data).length === 1
    && Object.keys(input.data).every(field => ['writingStyle', 'atmosphere', 'specialRequirements', 'systemFictionElements'].includes(field))
  if (owner?.bindCreativeRulesTransaction && (!boundCreativeRules || owner.bindOutlineTransaction || owner.bindImpactTimelineTransaction
    || owner.bindCharacterRelationshipsTransaction || owner.bindChapterContentTransaction || owner.bindInspirationTransaction)) {
    throw new SfProjectCopyError('/source_aade22be0b491bc1f51be0c2', '[adopt] 原事务的创作规则采纳只允许当前作品的一个原生模型字段。')
  }
  const boundChatPlan = owner?.bindChatPlanTransaction && input.target === 'chatAuthoringDrafts' && input.scope
    && input.recordId != null && input.mode === 'replace' && !Array.isArray(input.data) && Object.keys(input.data).length === 1
    && typeof input.data.settingsJson === 'string'
  if (owner?.bindChatPlanTransaction && (!boundChatPlan || owner.bindOutlineTransaction || owner.bindImpactTimelineTransaction
    || owner.bindCharacterRelationshipsTransaction || owner.bindChapterContentTransaction || owner.bindInspirationTransaction || owner.bindCreativeRulesTransaction)) {
    throw new SfProjectCopyError('/source_421d28512a4b7dacd513bc92', '[adopt] 原事务的角色聊天方案采纳需要当前作品的一项已登记设置。')
  }
  const chapterReconciliationWrite = input.target === 'chapters' && input.recordId != null && input.mode === 'replace' &&
    !Array.isArray(input.data) && Object.keys(input.data).length === 1 && Object.prototype.hasOwnProperty.call(input.data, 'planReconciliation')
  const cultivationProgressBatch = input.target === 'cultivationProgress' && input.recordId == null && input.mode === 'add-many' && Array.isArray(input.data)
  const boundChapterOrganization = owner?.bindChapterOrganizationTransaction && input.scope &&
    (['stateCards', 'itemLedger', 'storyTimelineEvents'].includes(input.target) && input.mode === 'add-many'
      && input.recordId == null && Array.isArray(input.data)
      || input.target === 'foreshadows' && input.recordId != null && input.mode === 'merge-diffs' && !Array.isArray(input.data)
      || input.target === 'storylineProgress' && (input.mode === 'add' && input.recordId == null || input.mode === 'replace' && input.recordId != null)
        && !Array.isArray(input.data)
      || ['storylineCrossings', 'storyArcs'].includes(input.target) && input.mode === 'add' && input.recordId == null && !Array.isArray(input.data))
  if (owner?.bindChapterOrganizationTransaction && !boundChapterOrganization) throw new SfProjectCopyError('/source_52a60b24879cc40a29d795fa', '[adopt] 整理本章只允许已登记的领域写入。')
  const boundReferenceAnalysis = owner?.bindReferenceAnalysisTransaction && input.scope && !Array.isArray(input.data) &&
    (input.target === 'referenceChunkAnalysis' && input.mode === 'add' && input.recordId == null ||
      (input.target === 'referenceAnalysisRuns' || input.target === 'references') && input.mode === 'replace' && input.recordId != null)
  if (owner?.bindReferenceAnalysisTransaction && !boundReferenceAnalysis) throw new SfProjectCopyError('/source_4f4066aa77401cd39613c7d8', '[adopt] 参考分析只允许当前作品的已登记分析记录。')
  if (owner?.bindDocumentCodexTransaction && (input.target !== 'codexEntries' || !input.scope || Array.isArray(input.data)
    || (input.recordId == null ? input.mode !== 'add' : input.mode !== 'replace'))) {
    throw new SfProjectCopyError('/source_cea357da4cc663412fc6852b', '[adopt] 文档词条只允许原事务中的单条词条新增或定点更新。')
  }
  if (owner && ((!CALLER_OWNED_ADOPTION_TARGETS_V1.has(input.target) && !boundDetailedOutline && !boundImpactTimeline && !boundCharacterRelationships && !boundChapterContent && !boundProseCandidate && !boundInspiration && !boundCreativeRules && !boundChatPlan && !boundStoryArcCreation && !chapterReconciliationWrite && !cultivationProgressBatch && !boundChapterOrganization && !boundReferenceAnalysis) || input.narrativeCandidate || (input.compareAndSet && !boundChapterContent) ||
    ADOPTION_BY_TARGET.get(input.target)?.writePolicy))
    throw new SfProjectCopyError("/source_0805b10457fbc047719fec4d", '[adopt] 当前采纳策略未开放调用方事务模式。')
  if (input.workCoverAdoption) {
    if (owner || input.target !== 'works' || input.recordId == null || input.mode !== 'replace' || input.narrativeCandidate || input.compareAndSet || Object.keys(input.data).length) throw new SfProjectCopyError("/source_05ffa1b5c66efeb2d01748cd", '[adopt] 封面只能采用已冻结的指定候选')
    const policy = await import('../work-cover/adoption')
    return policy.commitWorkCoverAdoptionV1(input)
  }
  if (input.target === 'works' && (Array.isArray(input.data) ? input.data : [input.data]).some(payload => Object.prototype.hasOwnProperty.call(payload, 'coverImage'))) throw new SfProjectCopyError("/source_31ba4e788b44857b497ac874", '[adopt] 封面须经过 work-cover-v1 候选确认与 CAS')
  const result = emptyResult()
  const fieldSpecs = FIELD_BY_TARGET.get(input.target) ?? []
  if (!fieldSpecs.length) {
    result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_afe45a4f309fe2110db9332c", `target ${p0} 未在 FIELD_REGISTRY 登记`, { p0: p0 }))(String(input.target))))
    return result
  }

  if (input.preserveAuthorText && (input.recordId == null || input.mode !== 'replace' || input.compareAndSet || Array.isArray(input.data)
    || Object.keys(input.data).some(key => !fieldSpecs.find(field => field.field === key)?.textReplacement))) {
    throw new SfProjectCopyError("/source_ab53d8efb75cd471f82a8810", '[adopt] 精确文字编辑仅限已登记字段的定点 replace')
  }

  const tableSpec = REGISTRY_BY_NAME.get(input.target)
  if (!tableSpec) throw ((sfErrorP011) => new SfProjectCopyError("/source_5ecc616cf72650508ec54298", `[adopt] target ${sfErrorP011} 不在 PROJECT_TABLES`, {p0: sfErrorP011}))(`${(input.target)}`)

  if (input.narrativeCandidate) {
    const scope = await resolveScope(input)
    const narrative = await Dexie.waitFor(import('../agent/run/narrative-annotation-durable'))
    return narrative.commitNarrativeAnnotationFromAdoptV1({ ...input, scope })
  }

  const payloads = Array.isArray(input.data) ? input.data : [input.data]
  if (payloads.some(payload => payload && (tableSpec.worldSemantic?.projector?.annotationFields ?? [])
    .some(field => Object.prototype.hasOwnProperty.call(payload, field)))) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_39f9b1576829dcc7620c932b", '叙事注释必须经过领域候选确认与来源 CAS；模型不能自行签发确认凭据')))
    return result
  }
  if (payloads.some(payload => payload && (Object.prototype.hasOwnProperty.call(payload, 'worldId')
    || Object.prototype.hasOwnProperty.call(payload, 'workId')))) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_848cc2bb885452b0d2eb7682", 'AI/结构化输入不得携带 World/Work owner ID；owner 由 WorkspaceScope 派生')))
    return result
  }

  if (input.target === 'chatAuthoringDrafts' && payloads.some(payload => payload && Object.prototype.hasOwnProperty.call(payload, 'settingsJson'))) {
    if (Array.isArray(input.data) || input.recordId == null || input.mode !== 'replace' || input.compareAndSet) throw new SfProjectCopyError("/source_b35e8982b583846f94ce02da", '角色聊天方案须通过同事务的指定记录确认写入')
    if (!owner && !Dexie.currentTransaction) return db.transaction('rw', scopeTransactionTables(db.chatAuthoringDrafts), () => adopt(input))
  }
  const scope = owner && hasBoundRecordReads(owner)
    ? await resolveScope(input, owner.transaction) : await awaitCallerAdoptionRead(owner, () => resolveScope(input))
  assertCallerAdoptionTransaction(owner)
  const scopedInput: AdoptInput = { ...input, projectId: scope.projectId, scope }
  if (input.compareAndSet && input.recordId == null) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_455dd14645a333a3f7571ce8", 'compareAndSet 必须指定 recordId')))
    return result
  }

  if (ADOPTION_BY_TARGET.get(input.target)?.writePolicy === 'extension-record-v1') {
    const extensionPolicy = await Dexie.waitFor(import('../extensions/ai-registry'))
    return extensionPolicy.adoptExtensionPayload(scopedInput)
  }
  if (ADOPTION_BY_TARGET.get(input.target)?.writePolicy === 'ttrpg-open-authoring-design-v1') {
    const policy = await Dexie.waitFor(import('../ttrpg/open-authoring-design-adoption'))
    return policy.adoptTtrpgOpenAuthoringDesignPayloadV1(scopedInput)
  }

  if (scopedInput.recordId != null) {
    return adoptCollectionRecord(scopedInput, fieldSpecs, tableSpec, result, owner)
  }

  const isCollection = scopedInput.mode === 'add' || scopedInput.mode === 'add-many' || scopedInput.mode === 'merge-diffs'
  if (isCollection) return adoptCollection(scopedInput, fieldSpecs, tableSpec, result, owner)
  return adoptSingleton(scopedInput, fieldSpecs, tableSpec, result, owner)
}

function isHistoryKeywordContentAdoptionV1(input: AdoptInput | AdoptWorldHistoryTextInputV1 | AdoptPowerAuthoringInputV1 | AdoptHistoryEventCreationInputV1 | AdoptHistoryKeywordSuggestionsInputV1 | AdoptHistoryKeywordContentInputV1): input is AdoptHistoryKeywordContentInputV1 {
  return Object.prototype.hasOwnProperty.call(input, 'historyKeywordContent')
}
function isHistoryKeywordSuggestionsAdoptionV1(input: AdoptInput | AdoptWorldHistoryTextInputV1 | AdoptPowerAuthoringInputV1 | AdoptHistoryEventCreationInputV1 | AdoptHistoryKeywordSuggestionsInputV1 | AdoptHistoryKeywordContentInputV1): input is AdoptHistoryKeywordSuggestionsInputV1 {
  return Object.prototype.hasOwnProperty.call(input, 'historyKeywordSuggestions')
}
function isHistoryEventCreationAdoptionV1(input: AdoptInput | AdoptWorldHistoryTextInputV1 | AdoptPowerAuthoringInputV1 | AdoptHistoryEventCreationInputV1): input is AdoptHistoryEventCreationInputV1 {
  return Object.prototype.hasOwnProperty.call(input, 'historyEventCreation')
}
function isPowerAuthoringAdoptionV1(input: AdoptInput | AdoptWorldHistoryTextInputV1 | AdoptPowerAuthoringInputV1): input is AdoptPowerAuthoringInputV1 {
  return Object.prototype.hasOwnProperty.call(input, 'powerAuthoring')
}
function isWorldHistoryAdoptionV1(input: AdoptInput | AdoptWorldHistoryTextInputV1): input is AdoptWorldHistoryTextInputV1 {
  // Either new-only key selects strict admission, including malformed hybrids.
  return Object.prototype.hasOwnProperty.call(input, 'ownerScope') || Object.prototype.hasOwnProperty.call(input, 'selection')
}

/** Explicit new World admission; generic Work transaction helpers are not a
 * substitute for the actual group/root reads made by this branch. */
export function worldHistoryAdoptionTransactionTablesV1(): Table[] {
  return [db.projects, db.worlds, db.worldGroups, REGISTRY_BY_NAME.get('histories')!.table]
}

async function adoptWorldHistoryTextV1(input: AdoptWorldHistoryTextInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult> {
  historyAuthorRecordV1(input, ['target', 'ownerScope', 'selection', 'mode', 'data', 'expectedBaseline'], { key: 'adoption' })
  if (input.target !== 'histories' || input.mode !== 'replace') throw historyTaggedGuardErrorV1('adoptWorldTextContract', 'adopt')
  const origin = copyHistoryAuthorOriginV1({ version: 1, kind: 'world', scope: input.ownerScope })
  const selection = copyHistoryAuthorSelectionV1(input.selection)
  if (selection.kind !== 'partition') throw historyTaggedGuardErrorV1('adoptOverviewReadOnly', 'adopt')
  return adoptHistoryTextInTransactionV1(origin, selection, copyHistoryTextPatchV1(input.data), input.expectedBaseline, owner)
}

async function adoptWorkHistoryTextV1(input: AdoptInput, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult> {
  historyAuthorRecordV1(input, ['target', 'projectId', 'scope', 'worldGroupId', 'mode', 'data', 'historyTextBaseline'], { key: 'workCandidateAdoption' })
  if (input.target !== 'histories' || input.mode !== 'replace' || !input.scope || input.scope.projectId !== input.projectId) throw historyTaggedGuardErrorV1('adoptWorkTextContract', 'adopt')
  const origin = copyHistoryAuthorOriginV1({ version: 1, kind: 'work', scope: input.scope })
  const selection = copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  if (selection.kind !== 'partition') throw historyTaggedGuardErrorV1('adoptOverviewReadOnly', 'adopt')
  const expected = { ...historyAuthorRecordV1(input.historyTextBaseline, ['recordId', 'overview', 'eraSystem'], { key: 'adoptionBaseline' }) }
  if ((expected.recordId !== null && (!Number.isSafeInteger(expected.recordId) || Number(expected.recordId) < 1))
    || typeof expected.overview !== 'string' || typeof expected.eraSystem !== 'string') throw historyTaggedGuardErrorV1('adoptTextBaseline', 'adopt')
  return adoptHistoryTextInTransactionV1(origin, selection, copyHistoryTextPatchV1(input.data), expected, owner)
}

/** One registered singleton writer shared by the existing real World entry and
 * the Work-bound AI entry. Neither changes the other's owner admission. */
async function adoptHistoryTextInTransactionV1(origin: HistoryAuthorOriginV1, selection: HistoryAuthorPartitionV1, data: HistoryTextPatchV1,
  expected: Record<string, unknown> | undefined, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult> {
  const tableSpec = REGISTRY_BY_NAME.get('histories')!
  const result = emptyResult()
  const patch = normalizeAndValidate(data, FIELD_BY_TARGET.get('histories') ?? [], result, { preserveEmptyStrings: true, preserveAuthorText: !!expected })
  if (!patch) return result
  if (expected && ((expected.recordId !== null && (!Number.isSafeInteger(expected.recordId) || Number(expected.recordId) < 1)) || typeof expected.overview !== 'string' || typeof expected.eraSystem !== 'string' || Object.keys(expected).some(key => !['recordId', 'overview', 'eraSystem'].includes(key)))) throw historyTaggedGuardErrorV1('adoptTextBaseline', 'adopt')
  const tables = [...worldHistoryAdoptionTransactionTablesV1(), ...(origin.kind === 'work' ? [db.works] : [])]
  assertCallerAdoptionTransaction(owner, tables)
  await runRegisteredAdoptionTransaction(owner, tables, async () => {
    const scope = await awaitCallerAdoptionRead(owner, async () => origin.kind === 'work'
      ? resolveScope({ projectId: origin.scope.projectId, scope: origin.scope }) : (await resolveWorldAuthoringOwnershipV1(origin.scope)).scope)
    const groupId = selection.worldGroupId
    if (groupId != null && !await awaitCallerAdoptionRead(owner, async () =>
      assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(groupId), { owner: 'world' }))) throw historyTaggedGuardErrorV1('adoptTextPartition', 'adopt')
    const matches = (await awaitCallerAdoptionRead(owner, () => readOwnedRows<History>(scope, 'histories', { owner: 'world' })))
      .filter(row => (row.worldGroupId ?? null) === groupId)
    if (matches.length > 1) throw historyTaggedGuardErrorV1('adoptOverviewNotUnique', 'adopt')
    if (expected && ((matches[0]?.id ?? null) !== expected.recordId || (matches[0]?.overview ?? '') !== expected.overview
      || (matches[0]?.eraSystem ?? '') !== expected.eraSystem)) throw historyTaggedGuardErrorV1('textOriginalChanged', 'HistoryText')
    await persistRegisteredSingletonPatchV1(tableSpec, matches[0], patch, result, owner, ts =>
      stampNewRecord(scope, 'histories', { ...HISTORY_TEXT_DEFAULTS_V1, ...patch,
        projectId: scope.projectId, worldGroupId: groupId, createdAt: ts, updatedAt: ts }, { owner: 'world' }), true)
  })
  return result
}

/**
 * 按 ADOPTION_SCHEMA.replaceScope 清理既有集合。
 * 用于“整批结果替换”场景，避免 AI pipeline 在 adopt() 之外裸删旧结果。
 */
export async function clearAdoptedCollection(input: {
  projectId: number
  workspaceScope?: WorkspaceScope
  target: string
  scope: Record<string, unknown>
}, transaction?: Transaction): Promise<number> {
  if (transaction && !['itemLedger', 'storyTimelineEvents'].includes(input.target)) {
    throw new SfProjectCopyError('/source_7e3db58f0c4cb2e8689d8446', '[adopt] 整理本章的原事务只允许替换本章的物品或年表。')
  }
  const workspaceScope = await resolveScope({ projectId: input.projectId, scope: input.workspaceScope }, transaction)
  const owner = transaction && { transaction, bindChapterOrganizationTransaction: true as const }
  const adoption = ADOPTION_BY_TARGET.get(input.target)
  const tableSpec = REGISTRY_BY_NAME.get(input.target)
  const fields = FIELD_BY_TARGET.get(input.target) ?? []
  if (!adoption || !tableSpec || !adoption.replaceScope?.length) {
    throw ((sfErrorP010) => new SfProjectCopyError("/source_ded24257d83b944c97ccf6aa", `[adopt] target ${sfErrorP010} 未登记 replaceScope`, {p0: sfErrorP010}))(`${(input.target)}`)
  }

  const result = emptyResult()
  const normalized = normalizeAndValidate(input.scope, fields, result)
  if (!normalized || result.unknown.length || result.typeErrors.length) {
    throw ((sfErrorP09) => new SfProjectCopyError("/source_1553ee50280d52a6c284f673", `[adopt] ${sfErrorP09} replaceScope 非法`, {p0: sfErrorP09}))(`${(input.target)}`)
  }
  for (const field of adoption.replaceScope) {
    if (normalized[field] == null) throw ((sfErrorP08, sfErrorP13) => new SfProjectCopyError("/source_372a45cb55f3e396e97f60b1", `[adopt] ${sfErrorP08} replaceScope 缺少 ${sfErrorP13}`, {p0: sfErrorP08, p1: sfErrorP13}))(`${(input.target)}`, `${(field)}`)
  }
  if (!await applyFkChecks(normalized, input.scope, adoption, result, workspaceScope, owner)) {
    throw ((sfErrorP07) => new SfProjectCopyError("/source_652e0cab2c842574fecf3cc5", `[adopt] ${sfErrorP07} replaceScope FK 不属于当前项目`, {p0: sfErrorP07}))(`${(input.target)}`)
  }

  const rows = transaction ? await readWorkContentRevisionRowsInTransactionV1<Record<string, unknown>>(transaction, workspaceScope,
    input.target, { owner: adoption.ownerFrom }) : await readOwnedRows<Record<string, unknown>>(workspaceScope, input.target, { owner: adoption.ownerFrom })
  const ids = rows
    .filter(row => adoption.replaceScope!.every(field => (row[field] ?? null) === (normalized[field] ?? null)))
    .map(row => row.id)
    .filter((id): id is number => typeof id === 'number')
  if (ids.length) await registeredAdoptionTable(owner, tableSpec.table).bulkDelete(ids)
  return ids.length
}

/**
 * 在同一 IndexedDB 事务中完成“按登记范围清理旧结果 → 写入整批新结果”。
 * 任一条未能写入都会抛错并回滚，避免提取结果解析/FK 异常时先删掉作者已有数据。
 */
export async function replaceAdoptedCollection(input: {
  projectId: number
  workspaceScope?: WorkspaceScope
  target: string
  scope: Record<string, unknown>
  data: Record<string, unknown>[]
}, transaction?: Transaction): Promise<AdoptResult> {
  const adoption = ADOPTION_BY_TARGET.get(input.target)
  const tableSpec = REGISTRY_BY_NAME.get(input.target)
  if (!adoption || !tableSpec || !adoption.replaceScope?.length) {
    throw ((sfErrorP06) => new SfProjectCopyError("/source_ded24257d83b944c97ccf6aa", `[adopt] target ${sfErrorP06} 未登记 replaceScope`, {p0: sfErrorP06}))(`${(input.target)}`)
  }
  const workspaceScope = await resolveScope({
    projectId: input.projectId,
    scope: input.workspaceScope,
  }, transaction)
  const write = async () => {
    await clearAdoptedCollection({
      projectId: input.projectId,
      workspaceScope,
      target: input.target,
      scope: input.scope,
    }, transaction)
    const result = await adopt({
      projectId: input.projectId,
      scope: workspaceScope,
      target: input.target,
      mode: 'add-many',
      data: input.data,
    }, transaction && { transaction, bindChapterOrganizationTransaction: true })
    if (result.written.length !== input.data.length) {
      throw ((sfErrorP05, sfErrorP12, sfErrorP2) => new SfProjectCopyError("/source_071f28efcf6f1ed4896a641f", `[adopt] ${sfErrorP05} 整批替换未完整写入（${sfErrorP12}/${sfErrorP2}），已回滚。`, {p0: sfErrorP05, p1: sfErrorP12, p2: sfErrorP2}))(`${(input.target)}`, `${(result.written.length)}`, `${(input.data.length)}`)
    }
    return result
  }
  return transaction ? write() : db.transaction('rw', adoptionTransactionTablesV1(input.target), write)
}

function emptyResult(): AdoptResult {
  return { written: [], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }
}

/** A caller-owned transaction can request the complete registered closure.
 * Patch writers include only references that need reads: omitted/null FKs and
 * empty member arrays never revalidate retained historical evidence. */
export function adoptionTransactionTablesV1(
  target: string, patch?: Readonly<Record<string, unknown>>, options?: { callerOwned?: boolean },
): Table[] {
  const adoption = ADOPTION_BY_TARGET.get(target)
  const tableSpec = REGISTRY_BY_NAME.get(target)
  if (!tableSpec) throw ((sfErrorP04) => new SfProjectCopyError("/source_96eaad006c039a7f30ae857f", `[adopt] target ${sfErrorP04} 未在 PROJECT_TABLES 登记`, {p0: sfErrorP04}))(`${(target)}`)
  const referenceNames = new Set([
    ...(adoption?.fkChecks ?? []).filter(ref => patch === undefined || patch[ref.field] != null).map(ref => ref.target),
    ...(adoption?.arrayMemberChecks ?? []).filter(ref => {
      const value = patch?.[ref.field]
      return patch === undefined || (Array.isArray(value) && value.some(id => typeof id === 'number' && Number.isFinite(id)))
    }).map(ref => ref.itemTarget),
  ])
  const pending = [target, ...referenceNames]
  const tables = new Set<Table>()
  for (const name of pending) {
    const spec = REGISTRY_BY_NAME.get(name)
    if (!spec) throw ((sfErrorP03) => new SfProjectCopyError("/source_7e9369645b30ba7dd5c0d105", `[adopt] 引用目标 ${sfErrorP03} 未在 PROJECT_TABLES 登记`, {p0: sfErrorP03}))(`${(name)}`)
    if (tables.has(spec.table)) continue
    tables.add(spec.table)
    const locator = spec.domainOwner?.locator
    if (locator?.kind === 'parent') pending.push(locator.table)
  }
  // Existing chapter writes also invalidate derived summaries atomically.
  return scopeTransactionTables(...tables,
    ...(options?.callerOwned ? callerOwnedAdoptionEffectTablesV1(target) : []),
    ...(target === 'chapters' && (patch === undefined || Object.prototype.hasOwnProperty.call(patch, 'content'))
      ? [db.narrativeSummaryNodes] : []))
}

async function validateReferencePatch(
  patch: Record<string, unknown>, input: AdoptInput, adoption: CollectionAdoptionSpec, result: AdoptResult,
  recordId: number | undefined = input.recordId,
  owner?: CallerOwnedAdoptionV1,
): Promise<boolean> {
  for (const fk of adoption.fkChecks ?? []) {
    if (Object.prototype.hasOwnProperty.call(patch, fk.field)
      && adoption.required.includes(fk.field) && patch[fk.field] == null) {
      result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_867a8cbcc4057bc39c8dd906", `必填字段 ${p0} 缺失`, { p0: p0 }))(String(fk.field))))
      return false
    }
  }
  if (!await applyFkChecks(patch, input.data, adoption, result, input.scope!, owner)) return false
  await applyArrayMemberChecks(patch, adoption, result, input.scope!, owner)
  return validateTreePatch(patch, input, result, recordId, input.data as Record<string, unknown>, owner)
}

async function validateTreePatch(
  patch: Record<string, unknown>, input: AdoptInput, result: AdoptResult,
  recordId?: number, raw: Record<string, unknown> = input.data as Record<string, unknown>,
  owner?: CallerOwnedAdoptionV1,
): Promise<boolean> {
  const spec = REGISTRY_BY_NAME.get(input.target)!
  const field = spec.tree?.parentField
  if (!field || !Object.prototype.hasOwnProperty.call(patch, field)) return true
  const current = recordId == null ? undefined : await registeredAdoptionTable(owner, spec.table).get(recordId)
  // Merge strategies can retain an old edge in their full patch. Unrelated
  // text edits do not silently repair or re-authorize that historical edge.
  if (current && !Object.prototype.hasOwnProperty.call(raw, field)
    && Object.is(current[field] ?? null, patch[field] ?? null)) return true
  try {
    await assertRegisteredTreeParentV1({ spec, scope: input.scope!, recordId, parentId: patch[field] },
      owner?.bindOutlineTransaction ? owner.transaction : undefined)
    return true
  } catch (error) {
    if (!(error instanceof RegisteredTreeRelationError)) throw error
    result.fkErrors.push({ field, refValue: patch[field] })
    result.skipped.push({ reason: error.message, data: raw })
    return false
  }
}

async function adoptCollectionRecord(
  input: AdoptInput,
  fieldSpecs: FieldSpec[],
  tableSpec: TableSpec,
  result: AdoptResult,
  owner?: CallerOwnedAdoptionV1,
): Promise<AdoptResult> {
  if (!ADOPTION_BY_TARGET.has(input.target)) {
    result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_f564a2a632a44e45d3293d01", `target ${p0} 不是已登记的集合写回目标`, { p0: p0 }))(String(input.target))))
    return result
  }
  if (Array.isArray(input.data)) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_eb6117e940bd3ddb7fd8570c", 'recordId 定点更新只接受单条 data')))
    return result
  }
  const data = input.data
  if (input.compareAndSet) {
    if (input.compareAndSet.kind === 'record-field-value-hash') {
      return adoptRegisteredRecordFieldWithCas(input, fieldSpecs, tableSpec, result)
    }
    if (input.compareAndSet.kind === 'record-fields-value-hash') {
      return adoptRegisteredRecordFieldsWithCas(input, fieldSpecs, tableSpec, result)
    }
    return adoptChapterMemoryRecordWithCas(input, fieldSpecs, tableSpec, result, owner)
  }
  const normalizedPatch = normalizeAndValidate(data, fieldSpecs, result, { preserveEmptyStrings: input.preserveAuthorText, preserveAuthorText: input.preserveAuthorText })
  await runRegisteredAdoptionTransaction(owner, adoptionTransactionTablesV1(input.target, normalizedPatch ?? {}), async () => {
    await awaitCallerAdoptionRead(owner, () => resolveScope(input, owner && hasBoundRecordReads(owner) ? owner.transaction : undefined))
    const adoption = ADOPTION_BY_TARGET.get(input.target)!
    const target = await registeredAdoptionTable(owner, tableSpec.table).get(input.recordId!)
    if (!target || !await awaitCallerAdoptionRead(owner, () => registeredAdoptionRecordInScope(owner, input.scope!, input.target, target, adoption.ownerFrom))) {
      result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_44c43e52fd0fe26e9b8ba897", `record ${p0} 不存在、不属于当前项目或不属于当前 scope`, { p0: p0 }))(String(input.recordId))))
      return
    }
    let patch = normalizedPatch
    if (!patch || Object.keys(patch).length === 0) return
    if (input.target === 'chatAuthoringDrafts' && Object.prototype.hasOwnProperty.call(patch, 'settingsJson')) assertChatPlanAdoptionV1(target.settingsJson, patch.settingsJson)
    if (input.target === 'characters') patch = normalizeCharacterAxes(patch, target)

    if (input.mode === 'append') {
      for (const [field, val] of Object.entries(patch)) {
        const spec = fieldSpecs.find(f => f.field === field)
        if (spec?.type === 'longtext') {
          const existing = target[field]
          patch[field] = existing ? `${String(existing)}\n\n${String(val)}` : val
        }
      }
    }
    if (!await awaitCallerAdoptionRead(owner, () => validateReferencePatch(patch, input, adoption, result, input.recordId, owner))) return
    patch.updatedAt = Date.now()
    await registeredAdoptionTable(owner, tableSpec.table).update(input.recordId!, patch as any)
    if (input.target === 'chapters' && Object.prototype.hasOwnProperty.call(patch, 'content')) {
      await markChapterNarrativeSummariesStale(input.scope!, input.recordId!, owner?.bindProseCandidateTransaction ? owner.transaction : undefined)
    }
    result.written.push({ id: input.recordId!, fields: Object.keys(patch) })
  })
  if (result.written.length) {
    await awaitCallerAdoptionRead(owner, () => refreshCanonSourceAfterWrite(input.target, input.projectId, input.recordId!, result.written[0].fields,
      owner?.bindCharacterRelationshipsTransaction || owner?.bindCharacterSupplementTransaction ? owner.transaction : undefined))
  }
  return result
}

/** Stable hash shared by durable candidates and the atomic writer. */
export async function hashAdoptFieldValueV1(value: unknown): Promise<string> {
  return sha256Text(JSON.stringify({
    present: value !== undefined,
    value: value === undefined ? null : value,
  }))
}

/**
 * Stable, order-independent snapshot hash for a closed set of registered fields.
 * Missing and explicit null remain distinct so a stale author candidate cannot
 * silently overwrite a field that was added after the self-check.
 */
export async function hashAdoptRecordFieldsV1(
  record: Record<string, unknown>,
  fields: readonly string[],
): Promise<string> {
  const canonicalFields = [...new Set(fields)].sort()
  return sha256Text(JSON.stringify(canonicalFields.map(field => ({
    field,
    present: record[field] !== undefined,
    value: record[field] === undefined ? null : record[field],
  }))))
}

// Keep the translation identity only for the original in-memory failure.
// Neither the serialized result nor the write conditions depend on locale.
type AdoptTypeFailure = AdoptResult['typeErrors'][number]
const typeFailureMessages = new WeakMap<AdoptTypeFailure, AdoptionFragment>()

function recordTypeFailure(result: AdoptResult, field: string, expected: string, error: unknown, fallback: AdoptionCopy) {
  const detail = error instanceof Error ? projectCopyErrorMessage(error) : fallback
  const failure = { field, expected, got: error instanceof Error ? error.message : String(fallback) }
  if (detail) typeFailureMessages.set(failure, detail)
  result.typeErrors.push(failure)
}

export function adoptionTypeFailure(failure: AdoptTypeFailure | undefined) {
  const detail = failure && typeFailureMessages.get(failure)
  return detail && String(detail) === failure?.got ? detail : failure?.got
}

type SkippedFieldUpdate = AdoptResult['skipped'][number]
const fieldUpdateMessages = new WeakMap<SkippedFieldUpdate, SfProjectCopyError>()

function skippedFieldUpdate(data: unknown, message: SfProjectCopyError): SkippedFieldUpdate {
  const skipped = { reason: message.message, data }
  fieldUpdateMessages.set(skipped, message)
  return skipped
}

export function adoptionSkipReason(skipped: SkippedFieldUpdate | undefined) {
  return skipped && (fieldUpdateFailure(skipped)?.projectCopyMessageV1() ?? skipped.reason)
}

export function fieldUpdateFailure(skipped: SkippedFieldUpdate): SfProjectCopyError | undefined {
  const message = fieldUpdateMessages.get(skipped)
  return message?.message === skipped.reason ? message : undefined
}

async function adoptRegisteredRecordFieldsWithCas(
  input: AdoptInput,
  fieldSpecs: FieldSpec[],
  tableSpec: TableSpec,
  result: AdoptResult,
): Promise<AdoptResult> {
  const cas = input.compareAndSet!
  const adoption = ADOPTION_BY_TARGET.get(input.target)
  if (
    cas.kind !== 'record-fields-value-hash'
    || input.mode !== 'replace'
    || Array.isArray(input.data)
    || !/^[a-f0-9]{64}$/.test(cas.expectedHash)
    || cas.fields.length === 0
    || new Set(cas.fields).size !== cas.fields.length
    || !adoption
  ) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_daa7ec11d0466db99bee81ef", '字段集合 compareAndSet 仅支持已登记集合目标的定点 replace')))
    return result
  }
  const registered = new Set(fieldSpecs.map(spec => spec.field))
  const unknownCasField = cas.fields.find(field => !registered.has(field))
  if (unknownCasField) {
    result.skipped.push(skippedFieldUpdate(input.data, ((p0, p1) => new SfProjectCopyError("/source_1d0397d56ecee941d6ad7437", `CAS 字段 ${p0}.${p1} 未在 FIELD_REGISTRY 登记`, { p0: p0, p1: p1 }))(String(input.target), String(unknownCasField))))
    return result
  }
  const patch = normalizeAndValidate(input.data, fieldSpecs, result, { preserveEmptyStrings: true })
  const patchKeys = Object.keys(patch ?? {})
  if (
    !patch
    || patchKeys.length === 0
    || result.unknown.length > 0
    || result.typeErrors.length > 0
    || patchKeys.some(field => !cas.fields.includes(field))
  ) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_d6fe657ef7e43bc5783adec6", '字段集合 compareAndSet 只能写入其声明的已登记字段')))
    return result
  }

  const transactionTables = adoptionTransactionTablesV1(input.target, patch)
  await db.transaction('rw', transactionTables, async () => {
    await resolveScope(input)
    if (cas.assertCommitAuthority) await cas.assertCommitAuthority()
    const target = await tableSpec.table.get(input.recordId!)
    if (!target || !await assertRecordInScope(input.scope!, input.target, target, { owner: adoption.ownerFrom })) {
      result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError('/source_a201adec10fdbe6facd46675',
        `record ${input.recordId} 不存在或不属于当前 scope`, { p0: input.recordId! })))
      return
    }
    const currentHash = await Dexie.waitFor(hashAdoptRecordFieldsV1(target, cas.fields))
    if (currentHash !== cas.expectedHash) {
      result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError('/source_c12d08a6cb298b81f63b452b',
        `CAS 失败：${input.target} 的工作区字段已变化`, { p0: input.target })))
      return
    }
    if (!await validateReferencePatch(patch, input, adoption, result)) return
    const changedFields = Object.keys(patch)
    patch.updatedAt = Date.now()
    await tableSpec.table.update(input.recordId!, patch as any)
    if (input.target === 'chapters' && Object.prototype.hasOwnProperty.call(patch, 'content')) {
      await markChapterNarrativeSummariesStale(input.scope!, input.recordId!)
    }
    if (cas.assertCommitAuthority) await cas.assertCommitAuthority()
    result.written.push({ id: input.recordId!, fields: changedFields })
  })
  if (result.written.length) {
    await refreshCanonSourceAfterWrite(input.target, input.projectId, input.recordId!, result.written[0].fields)
  }
  return result
}

/** Closed World analysis admission reuses the original registry/CAS writer. */
async function adoptWorldHistoryAnalysisV1(input: AdoptWorldHistoryAnalysisInputV1, owner?: CallerOwnedAdoptionV1): Promise<AdoptResult> {
  if (owner) throw new HistoryGuardErrorV1('adoptWorldAnalysisTransaction')
  historyAuthorRecordV1(input, ['projectId', 'scope', 'worldGroupId', 'target', 'recordId', 'mode', 'data', 'compareAndSet', 'worldHistoryAnalysis'], { key: 'analysisAdoption' })
  const origin = copyHistoryAuthorOriginV1({ version: 1, kind: 'world', scope: input.scope })
  const selection = copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: input.worldGroupId })
  const cas = historyAuthorRecordV1(input.compareAndSet, ['kind', 'field', 'expectedHash', 'assertCommitAuthority'], { key: 'analysisFieldCAS' })
  if (origin.scope.projectId !== input.projectId || selection.kind !== 'partition' || input.worldHistoryAnalysis !== true
    || !['historicalTimelineEvents', 'historicalKeywords'].includes(input.target) || input.mode !== 'replace'
    || !Number.isSafeInteger(input.recordId) || Number(input.recordId) < 1
    || (cas.assertCommitAuthority !== undefined && typeof cas.assertCommitAuthority !== 'function')
    || cas.kind !== 'record-field-value-hash' || !['aiConsult', 'aiBrainstorm'].includes(String(cas.field))) throw new HistoryGuardErrorV1('adoptWorldAnalysisFields')
  historyAuthorRecordV1(input.data, [String(cas.field)], { key: 'analysisResult' })
  const tableSpec = REGISTRY_BY_NAME.get(input.target)!, fields = FIELD_BY_TARGET.get(input.target) ?? []
  return adoptRegisteredRecordFieldWithCas({ ...input, scope: origin.scope }, fields, tableSpec, emptyResult())
}

async function adoptRegisteredRecordFieldWithCas(
  input: AdoptInput | AdoptWorldHistoryAnalysisInputV1,
  fieldSpecs: FieldSpec[],
  tableSpec: TableSpec,
  result: AdoptResult,
): Promise<AdoptResult> {
  const cas = input.compareAndSet!
  const adoption = ADOPTION_BY_TARGET.get(input.target)
  if (
    cas.kind !== 'record-field-value-hash'
    || input.mode !== 'replace'
    || !adoption?.recordOnly
    || Array.isArray(input.data)
    || !/^[a-f0-9]{64}$/.test(cas.expectedHash)
  ) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_d3af7dad34875b3281b5724e", '通用 compareAndSet 仅支持已登记 record-only 目标的定点 replace')))
    return result
  }
  const registered = fieldSpecs.find(spec => spec.field === cas.field)
  if (!registered) {
    result.skipped.push(skippedFieldUpdate(input.data, ((p0, p1) => new SfProjectCopyError("/source_1d0397d56ecee941d6ad7437", `CAS 字段 ${p0}.${p1} 未在 FIELD_REGISTRY 登记`, { p0: p0, p1: p1 }))(String(input.target), String(cas.field))))
    return result
  }
  const patch = normalizeAndValidate(input.data, fieldSpecs, result)
  if (
    !patch
    || result.unknown.length > 0
    || result.typeErrors.length > 0
    || Object.keys(patch).length !== 1
    || !Object.prototype.hasOwnProperty.call(patch, cas.field)
  ) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_f2be0bb0a68c925381aacbb1", '通用 compareAndSet 每次只允许替换其声明的单一字段')))
    return result
  }
  const historyGuard = cas.assertCommitAuthority && ['historicalTimelineEvents', 'historicalKeywords'].includes(input.target)
    && ['aiConsult', 'aiBrainstorm'].includes(cas.field) ? cas.assertCommitAuthority : undefined
  const referenceGuard = cas.assertCommitAuthority && ['referenceAnalysisRuns', 'references'].includes(input.target)
    && ['analysisSummary', 'mergedCharacters'].includes(cas.field) ? cas.assertCommitAuthority : undefined
  const historyTables = historyGuard ? [db.histories, db.worldviews, db.worldGroups] : []
  const referenceTables = referenceGuard ? [db.references, db.referenceAnalysisRuns, db.referenceChunkAnalysis] : []
  await db.transaction('rw', [...adoptionTransactionTablesV1(input.target, patch),
    ...('worldHistoryAnalysis' in input ? [db.worldGroups] : []), ...historyTables, ...referenceTables], async transaction => {
    if ('worldHistoryAnalysis' in input) {
      const { project } = await resolveWorldAuthoringOwnershipV1(input.scope, Dexie.currentTransaction!)
      if (project.enableMultiWorld && input.worldGroupId == null) throw new HistoryGuardErrorV1('adoptAnalysisPartitionRequired')
      if (input.worldGroupId != null && !await assertRecordInScope(input.scope, 'worldGroups', await db.worldGroups.get(input.worldGroupId), { owner: 'world' })) throw new HistoryGuardErrorV1('adoptAnalysisPartitionForeign')
    } else await resolveScope(input)
    const table = referenceGuard ? transaction.table(tableSpec.table.name) : tableSpec.table
    const target = await table.get(input.recordId!)
    if (!target || !('worldHistoryAnalysis' in input ? await assertRecordInScope(input.scope, input.target, target, { owner: 'world' }) && (target.worldGroupId ?? null) === (input.worldGroupId ?? null) : await assertRecordInScope(input.scope!, input.target, target, { owner: adoption.ownerFrom }))) {
      result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_a201adec10fdbe6facd46675", `record ${p0} 不存在或不属于当前 scope`, { p0: p0 }))(String(input.recordId))))
      return
    }
    if (await Dexie.waitFor(hashAdoptFieldValueV1(target[cas.field])) !== cas.expectedHash) {
      result.skipped.push(skippedFieldUpdate(input.data, ((p0, p1) => new SfProjectCopyError("/source_f01848a8b2a3b5beae56a3f8", `CAS 失败：${p0}.${p1} 已变化`, { p0: p0, p1: p1 }))(String(input.target), String(cas.field))))
      return
    }
    if (!('worldHistoryAnalysis' in input) && !await validateReferencePatch(patch, input, adoption, result)) return
    await historyGuard?.()
    if (referenceGuard) await Dexie.waitFor(referenceGuard(transaction))
    patch.updatedAt = Date.now()
    await table.update(input.recordId!, patch as any)
    if (historyGuard) await historyGuard()
    else if (referenceGuard) await Dexie.waitFor(referenceGuard(transaction))
    else if (cas.assertCommitAuthority) await Dexie.waitFor(cas.assertCommitAuthority())
    result.written.push({ id: input.recordId!, fields: [cas.field] })
  })
  return result
}

async function adoptChapterMemoryRecordWithCas(
  input: AdoptInput,
  fieldSpecs: FieldSpec[],
  tableSpec: TableSpec,
  result: AdoptResult,
  owner?: CallerOwnedAdoptionV1,
): Promise<AdoptResult> {
  const cas = input.compareAndSet!
  if (
    input.target !== 'chapters'
    || cas.kind !== 'chapter-source-text-hash'
    || input.mode !== 'replace'
  ) {
    result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_3e4bc298e4fcd3b95243ae33", 'compareAndSet 仅支持 chapters recordId replace')))
    return result
  }
  if (cas.textNormalizationVersion !== CHAPTER_TEXT_NORMALIZATION_VERSION) {
    result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_4925234818735870fcf33817", `不支持的正文标准化版本 ${p0}`, { p0: p0 }))(String(cas.textNormalizationVersion))))
    return result
  }

  const patch = normalizeAndValidate(input.data as Record<string, unknown>, fieldSpecs, result)
  if (!patch || Object.keys(patch).length === 0) return result
  if (!validateChapterMemoryProvenance(input.recordId!, patch, cas.expectedHash, cas.textNormalizationVersion, result, input.data)) {
    return result
  }

  const tables = [...new Set([...adoptionTransactionTablesV1(input.target, patch), ...(cas.authorityTables ?? [])])]
  const write = async (transaction: Transaction) => {
    if (cas.assertCommitAuthority) await Dexie.Promise.resolve(cas.assertCommitAuthority(transaction))
    await resolveScope(input, transaction)
    const table = transaction.table(tableSpec.table.name)
    const target = await table.get(input.recordId!)
    if (!target || !await assertWorkContentRevisionRowInTransactionV1(transaction, input.scope!, input.target, target, {
      owner: ADOPTION_BY_TARGET.get(input.target)?.ownerFrom,
    })) {
      result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_a201adec10fdbe6facd46675", `record ${p0} 不存在或不属于当前 scope`, { p0: p0 }))(String(input.recordId))))
      return
    }
    const currentHash = await Dexie.waitFor(hashChapterText(String(target.content ?? '')))
    if (currentHash !== cas.expectedHash) {
      result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_ddc3622b58da3faecdb79acf", 'CAS 失败：章节正文已变化，丢弃旧派生记忆')))
      return
    }
    if (
      cas.expectedContentHash
      && await Dexie.waitFor(sha256Text(String(target.content ?? ''))) !== cas.expectedContentHash
    ) {
      result.skipped.push(skippedFieldUpdate(input.data, new SfProjectCopyError("/source_2ce0e2ea2686b536c829961a", 'CAS 失败：章节正文 HTML 或格式已变化，丢弃旧局部编辑候选')))
      return
    }

    if (!await validateReferencePatch(patch, input, ADOPTION_BY_TARGET.get(input.target)!, result, input.recordId, owner)) return
    patch.updatedAt = Date.now()
    await table.update(input.recordId!, patch)
    if (Object.prototype.hasOwnProperty.call(patch, 'content')) {
      await markChapterNarrativeSummariesStale(input.scope!, input.recordId!, transaction)
    }
    result.written.push({ id: input.recordId!, fields: Object.keys(patch) })
  }
  if (owner) await runRegisteredAdoptionTransaction(owner, tables, () => write(owner.transaction))
  else await db.transaction('rw', tables, write)
  return result
}

function validateChapterMemoryProvenance(
  chapterId: number,
  patch: Record<string, unknown>,
  expectedHash: string,
  normalizationVersion: string,
  result: AdoptResult,
  raw: unknown,
): boolean {
  if (patch.summary != null) {
    if (
      patch.summarySourceTextHash !== expectedHash
      || patch.summaryTextNormalizationVersion !== normalizationVersion
    ) {
      result.skipped.push(skippedFieldUpdate(raw, new SfProjectCopyError("/source_f26a01903608368a0b96aa22", 'summary 来源 hash/version 与 CAS 条件不一致')))
      return false
    }
  }
  if (patch.continuityHandoff != null) {
    const handoff = patch.continuityHandoff as Record<string, unknown>
    if (
      handoff.chapterId !== chapterId
      || handoff.sourceTextHash !== expectedHash
      || handoff.textNormalizationVersion !== normalizationVersion
    ) {
      result.skipped.push(skippedFieldUpdate(raw, new SfProjectCopyError("/source_4b1f4932de436e3f36f4c11b", 'handoff 来源 chapter/hash/version 与 CAS 条件不一致')))
      return false
    }
  }
  if (patch.planReconciliation != null) {
    const reconciliation = patch.planReconciliation as Record<string, unknown>
    if (
      reconciliation.chapterId !== chapterId
      || reconciliation.sourceTextHash !== expectedHash
      || reconciliation.textNormalizationVersion !== normalizationVersion
    ) {
      result.skipped.push(skippedFieldUpdate(raw, new SfProjectCopyError("/source_535a71f3e4b3033add71af34", 'plan reconciliation 来源 chapter/hash/version 与 CAS 条件不一致')))
      return false
    }
  }
  return true
}

async function adoptSingleton(
  input: AdoptInput,
  fieldSpecs: FieldSpec[],
  tableSpec: TableSpec,
  result: AdoptResult,
  owner?: CallerOwnedAdoptionV1,
): Promise<AdoptResult> {
  const data = input.data as Record<string, unknown>
  const patch = normalizeAndValidate(data, fieldSpecs, result)
  if (!patch || Object.keys(patch).length === 0) return result

  let updated: { id: number; fields: string[] } | undefined
  await runRegisteredAdoptionTransaction(owner, adoptionTransactionTablesV1(input.target, patch), async () => {
    await awaitCallerAdoptionRead(owner, () => resolveScope(input, owner?.bindInspirationTransaction || owner?.bindCreativeRulesTransaction ? owner.transaction : undefined))
    const target = await awaitCallerAdoptionRead(owner, () => findSingleton(input, tableSpec, owner))
    const adoption = ADOPTION_BY_TARGET.get(input.target)
    if (adoption && !await awaitCallerAdoptionRead(owner, () => validateReferencePatch(patch, input, adoption, result, target?.id, owner))) return
    if (input.mode === 'append') {
      for (const [field, val] of Object.entries(patch)) {
        const spec = fieldSpecs.find(f => f.field === field)
        if (spec?.type === 'longtext') {
          const existing = target?.[field]
          patch[field] = existing ? `${String(existing)}\n\n${String(val)}` : val
        }
      }
    }

    updated = await persistRegisteredSingletonPatchV1(tableSpec, target, patch, result, owner, now => {
      const candidate = {
        ...defaultSingletonRow(input.target),
        projectId: input.projectId,
        ...(tableSpec.worldScoped ? { [tableSpec.worldGroupField ?? 'worldGroupId']: input.worldGroupId ?? null } : {}),
        ...patch,
        createdAt: now,
        updatedAt: now,
      }
      if (adoption && !applyRequired(candidate, input.data, adoption, result)) return null
      return stampNewRecord(input.scope!, input.target, candidate,
        { owner: tableSpec.domainOwner?.defaultOwner === 'world' ? 'world' : 'work' })
    })
  })
  const written = updated
  if (written) {
    await awaitCallerAdoptionRead(owner, () => refreshCanonSourceAfterWrite(input.target, input.projectId, written.id, written.fields,
      owner?.bindInspirationTransaction === 'adoption' ? owner.transaction : undefined))
  }
  return result
}

/** Shared singleton persistence after the caller has validated its exact scope,
 * references and native transaction. World authoring does not bypass adopt. */
function persistRegisteredSingletonPatchV1(
  tableSpec: TableSpec,
  target: { id?: number } | null | undefined,
  patch: Record<string, unknown>,
  result: AdoptResult,
  owner: CallerOwnedAdoptionV1 | undefined,
  createRow: (now: number) => Record<string, unknown> | null,
  requireExistingUpdate = false,
): Promise<{ id: number; fields: string[] } | undefined> {
  const now = Date.now()
  if (target?.id != null) {
    const id = target.id
    return registeredAdoptionTable(owner, tableSpec.table).update(id, { ...patch, updatedAt: now }).then(count => {
      if (requireExistingUpdate && !count) throw new SfProjectCopyError("/source_76723d26be3606198e0cd261", '[adopt] 单例目标已不存在')
      const written = { id, fields: Object.keys(patch) }
      result.written.push(written)
      return written
    })
  }
  const row = createRow(now)
  if (!row) return Dexie.Promise.resolve(undefined)
  return registeredAdoptionTable(owner, tableSpec.table).add(row).then(id => {
    result.written.push({ id: id as number, fields: Object.keys(patch) })
    return undefined
  })
}

async function adoptCollection(
  input: AdoptInput,
  fieldSpecs: FieldSpec[],
  tableSpec: TableSpec,
  result: AdoptResult,
  owner?: CallerOwnedAdoptionV1,
): Promise<AdoptResult> {
  const adoption = ADOPTION_BY_TARGET.get(input.target)
  if (!adoption) throw ((sfErrorP02) => new SfProjectCopyError("/source_9aadde9e1ab24fb659522676", `[adopt] target ${sfErrorP02} 是集合写回但未在 ADOPTION_SCHEMAS 登记`, {p0: sfErrorP02}))(`${(input.target)}`)
  if (adoption.recordOnly) {
    result.skipped.push(skippedFieldUpdate(input.data, ((p0) => new SfProjectCopyError("/source_595a0ad4f0e35740d5aa9381", `target ${p0} 仅允许 recordId 定点更新`, { p0: p0 }))(String(input.target))))
    return result
  }

  const items = Array.isArray(input.data) ? input.data : [input.data as Record<string, unknown>]
  for (const raw of items) {
    let item = normalizeAndValidate(raw, fieldSpecs, result)
    if (!item) continue
    item = applyTableDefaults(item, tableSpec)
    if (input.target === 'characters') item = normalizeCharacterAxes(item)
    if (input.target === 'itemLedger') {
      item = await resolveItemLedgerOwner(input.scope!, item)
    }
    // AI/结构化采纳只能生成待确认候选，不能借输入字段绕过人工确认。
    if (input.target === 'knowledgeLedger') item = { ...item, status: 'candidate' }
    if (!applyRequired(item, raw, adoption, result)) continue
    const prepared = item
    let updated: { id: number; fields: string[] } | undefined
    await runRegisteredAdoptionTransaction(owner, adoptionTransactionTablesV1(input.target, prepared), async () => {
      let item = prepared
      await awaitCallerAdoptionRead(owner, () => resolveScope(input, owner && hasBoundRecordReads(owner) ? owner.transaction : undefined))
      if (!await awaitCallerAdoptionRead(owner, () => applyFkChecks(item, raw, adoption, result, input.scope!, owner))) return
      await awaitCallerAdoptionRead(owner, () => applyArrayMemberChecks(item, adoption, result, input.scope!, owner))
      applyAutoStamps(item, input, tableSpec, adoption)
      item = stampNewRecord(input.scope!, input.target, item, { owner: adoption.ownerFrom })

      const existing = await awaitCallerAdoptionRead(owner, () => findExisting(input.scope!, tableSpec, item, adoption, owner))
      if (existing?.id != null) {
        if (adoption.duplicatePolicy === 'skip') {
          result.skipped.push(skippedFieldUpdate(raw, new SfProjectCopyError("/source_a430c432ae35355c7dc78748", '重复(skip)')))
        } else if (adoption.duplicatePolicy === 'update') {
          // Null keeps its existing collection-update meaning of "not supplied".
          const patch: Record<string, unknown> = { updatedAt: Date.now() }
          for (const [k, v] of Object.entries(item)) if (v !== null) patch[k] = v
          if (!await awaitCallerAdoptionRead(owner, () => validateTreePatch(patch, input, result, existing.id, raw, owner))) return
          await registeredAdoptionTable(owner, tableSpec.table).update(existing.id, patch as any)
          updated = { id: existing.id, fields: Object.keys(patch) }
          result.written.push(updated)
        } else if (adoption.duplicatePolicy === 'merge') {
          const patch = mergeByStrategy(existing, item, adoption.mergeStrategy ?? 'overwrite-non-empty')
          patch.updatedAt = Date.now()
          if (!await awaitCallerAdoptionRead(owner, () => validateTreePatch(patch, input, result, existing.id, raw, owner))) return
          await registeredAdoptionTable(owner, tableSpec.table).update(existing.id, patch as any)
          updated = { id: existing.id, fields: Object.keys(patch) }
          result.written.push(updated)
        } else {
          throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_8d3d576a49fb40b98127bdc7", `[adopt] 重复记录 ${sfErrorP0}.${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(`${(input.target)}`, `${(JSON.stringify(identityValue(item, adoption)))}`)
        }
      } else {
        // A partial candidate must not turn creation defaults into an overwrite
        // of an existing row's tags or manuscript.
        item = { ...adoption.createDefaults, ...item }
        if (!await awaitCallerAdoptionRead(owner, () => validateTreePatch(item, input, result, undefined, raw, owner))) return
        const id = await registeredAdoptionTable(owner, tableSpec.table).add(item as any) as number
        result.written.push({ id, fields: Object.keys(item) })
      }
    })
    const written = updated
    if (written) {
      await awaitCallerAdoptionRead(owner, () => refreshCanonSourceAfterWrite(input.target, input.projectId, written.id, written.fields,
        owner?.bindCharacterRelationshipsTransaction || owner?.bindNewCharacterTransaction || owner?.bindInspirationTransaction === 'adoption'
          ? owner.transaction : undefined))
    }
  }
  return result
}

async function resolveItemLedgerOwner(
  scope: WorkspaceScope,
  item: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  if (item.characterId != null || typeof item.heldByName !== 'string') return item
  const heldByName = item.heldByName.trim()
  if (!heldByName) return item
  const matches = (await readOwnedRows<any>(scope, 'characters', { owner: 'world' }))
    .filter(character => character.name.trim() === heldByName)
  return {
    ...item,
    characterId: matches.length === 1 ? matches[0].id ?? null : null,
  }
}

function applyTableDefaults(item: Record<string, unknown>, tableSpec: TableSpec): Record<string, unknown> {
  return tableSpec.defaults ? { ...tableSpec.defaults, ...item } : item
}

function normalizeAndValidate(
  raw: Record<string, unknown>,
  fieldSpecs: FieldSpec[],
  result: AdoptResult,
  options: { preserveEmptyStrings?: boolean; preserveAuthorText?: boolean } = {},
): Record<string, unknown> | null {
  const out: Record<string, unknown> = {}
  const byName = new Map(fieldSpecs.map(f => [f.field, f] as const))
  const unknownBefore = result.unknown.length
  const typeErrorsBefore = result.typeErrors.length

  for (const [key, val] of Object.entries(raw)) {
    const spec = byName.get(key)
    try { spec?.validate?.(val) }
    catch (error) {
      recordTypeFailure(result, key, spec!.type, error, new AdoptionCopy("/source_d9d2cd5b0226f30b0308c0ed", '字段结构无效'))
      continue
    }

    // 空字符串跳过;但 null 必须保留——如 outlineNodes 顶层卷的 parentId:null。
    // 旧实现 `val == null` 一并跳过,导致顶层卷写库时丢了 parentId(存成 undefined),
    // 而大纲面板用 `parentId === null` 严格过滤顶层卷 → 卷被藏起,表现为"采纳没反应"(FB-10b)。
    if (val === '' && !options.preserveEmptyStrings) continue
    if (!spec) {
      result.unknown.push(key)
      continue
    }

    // null 直接保留(不走类型转换,避免 String(null)→'null');是字段的合法显式值
    if (val == null) {
      out[key] = null
      continue
    }
    const cleaned = validateAndCoerce(spec, val, result, options.preserveAuthorText)
    if (cleaned !== undefined) out[key] = cleaned
  }

  // 一条候选只要包含未知字段或错误类型，就整条拒绝，禁止把部分字段悄悄写入。
  if (result.unknown.length > unknownBefore || result.typeErrors.length > typeErrorsBefore) return null
  return out
}

function validateAndCoerce(spec: FieldSpec, value: unknown, result: AdoptResult, preserveAuthorText = false): unknown {
  let raw: unknown
  try {
    raw = spec.sanitize && !preserveAuthorText ? spec.sanitize(value) : value
  } catch (error) {
    recordTypeFailure(result, spec.field, spec.type, error, new AdoptionCopy("/source_d9d2cd5b0226f30b0308c0ed", '字段结构无效'))
    return undefined
  }
  if (spec.type === 'string' || spec.type === 'longtext') {
    if (typeof raw === 'string') return raw
    result.typeErrors.push({ field: spec.field, expected: spec.type, got: typeof value })
    return undefined
  }
  if (spec.type === 'number') {
    if (typeof raw === 'number' && Number.isFinite(raw)) return raw
    result.typeErrors.push({ field: spec.field, expected: 'number', got: typeof value })
    return undefined
  }
  if (spec.type === 'boolean') {
    if (typeof raw === 'boolean') return raw
    result.typeErrors.push({ field: spec.field, expected: 'boolean', got: typeof value })
    return undefined
  }
  if (spec.type === 'enum') {
    if (typeof raw === 'string' && (!spec.enums || spec.enums.includes(raw))) return raw
    result.typeErrors.push({ field: spec.field, expected: `enum:${spec.enums?.join('|') ?? ''}`, got: String(value) })
    return undefined
  }
  if (spec.type === 'array') {
    if (Array.isArray(raw)) return raw
    result.typeErrors.push({ field: spec.field, expected: 'array', got: typeof value })
    return undefined
  }
  if (spec.type === 'json') {
    if (typeof raw === 'string') {
      // Historical power levels may be newline text. Only exact author edits
      // preserve this registered legacy format; model adoption keeps JSON validation.
      if (preserveAuthorText && spec.textReplacement?.codec === 'text-or-json') return raw
      try {
        JSON.parse(raw)
        return raw
      } catch {
        result.typeErrors.push({ field: spec.field, expected: 'json', got: 'string' })
        return undefined
      }
    }
    return JSON.stringify(raw)
  }
  if (spec.type === 'object') {
    if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw
    result.typeErrors.push({ field: spec.field, expected: 'object', got: typeof value })
    return undefined
  }
  return undefined
}

async function findSingleton(input: AdoptInput, tableSpec: TableSpec, authority?: CallerOwnedAdoptionV1): Promise<any | null> {
  const owner = tableSpec.domainOwner?.defaultOwner === 'world' ? 'world' : 'work'
  const rows = authority?.bindInspirationTransaction === 'workspace'
    ? await readOwnedRowsInTransactionV1<any>(authority.transaction, input.scope!, 'inspirationWorkspaces', { owner: 'work' })
    : authority?.bindInspirationTransaction === 'adoption' || authority?.bindCreativeRulesTransaction
      ? await readWorkContentRevisionRowsInTransactionV1<any>(authority.transaction, input.scope!, input.target, { owner })
      : await readOwnedRows<any>(input.scope!, input.target, { owner })
  if (tableSpec.worldScoped) {
    const wgField = tableSpec.worldGroupField ?? 'worldGroupId'
    return (rows as any[]).find(r => (r[wgField] ?? null) === (input.worldGroupId ?? null)) ?? null
  }
  return (rows as any[])[0] ?? null
}

function defaultSingletonRow(target: string): Record<string, unknown> {
  if (target === 'worldviews') {
    return { worldOrigin: '' }
  }
  if (target === 'storyCores') {
    return { theme: '', centralConflict: '', plotPattern: '', mainPlot: '' }
  }
  if (target === 'creativeRules') {
    return {
      writingStyle: '',
      narrativePOV: 'third-limited',
      atmosphere: '',
      prohibitions: '[]',
      consistencyRules: '[]',
      specialRequirements: '',
    }
  }
  return {}
}

function applyRequired(
  item: Record<string, unknown>,
  raw: unknown,
  adoption: CollectionAdoptionSpec,
  result: AdoptResult,
): boolean {
  for (const req of adoption.required) {
    if (item[req] == null || item[req] === '') {
      result.skipped.push(skippedFieldUpdate(raw, ((p0) => new SfProjectCopyError("/source_867a8cbcc4057bc39c8dd906", `必填字段 ${p0} 缺失`, { p0: p0 }))(String(req))))
      return false
    }
  }
  return true
}

async function applyFkChecks(
  item: Record<string, unknown>,
  raw: unknown,
  adoption: CollectionAdoptionSpec,
  result: AdoptResult,
  scope: WorkspaceScope,
  owner?: CallerOwnedAdoptionV1,
): Promise<boolean> {
  for (const fk of adoption.fkChecks ?? []) {
    const refValue = item[fk.field]
    if (refValue == null) continue
    const targetSpec = PROJECT_TABLES.find(s => s.name === fk.target)
    if (!targetSpec) continue
    const exists = await registeredAdoptionTable(owner, targetSpec.table).get(refValue as number)
    if (!exists || !await registeredAdoptionRecordInScope(owner, scope, fk.target, exists, adoption.ownerFrom)) {
      result.fkErrors.push({ field: fk.field, refValue })
      result.skipped.push(skippedFieldUpdate(raw, ((p0, p1) => new SfProjectCopyError("/source_1747a62b20d62dc437c2af4d", `FK 校验失败：${p0} -> ${p1}`, { p0: p0, p1: p1 }))(String(fk.field), String(fk.target))))
      return false
    }
  }
  return true
}

async function applyArrayMemberChecks(
  item: Record<string, unknown>,
  adoption: CollectionAdoptionSpec,
  result: AdoptResult,
  scope: WorkspaceScope,
  owner?: CallerOwnedAdoptionV1,
): Promise<void> {
  for (const arr of adoption.arrayMemberChecks ?? []) {
    const value = item[arr.field]
    if (!Array.isArray(value)) continue
    const targetSpec = PROJECT_TABLES.find(s => s.name === arr.itemTarget)
    if (!targetSpec) continue
    const filtered: unknown[] = []
    for (const v of value) {
      // Registered member IDs have the same numeric contract as scalar FKs.
      // Invalid ID shapes are rejected members, never IndexedDB query objects.
      const target = typeof v === 'number' && Number.isFinite(v)
        ? await registeredAdoptionTable(owner, targetSpec.table).get(v) : undefined
      if (target && await registeredAdoptionRecordInScope(owner, scope, arr.itemTarget, target, adoption.ownerFrom)) filtered.push(v)
      else result.fkErrors.push({ field: `${arr.field}[]`, refValue: v })
    }
    item[arr.field] = filtered
  }
}

function applyAutoStamps(
  item: Record<string, unknown>,
  input: AdoptInput,
  tableSpec: TableSpec,
  adoption: CollectionAdoptionSpec,
): void {
  const now = Date.now()
  for (const stamp of adoption.autoStamps) {
    if (stamp === 'projectId') item.projectId = input.projectId
    else if (stamp === 'worldId' && input.scope) item.worldId = input.scope.worldId
    else if (stamp === 'workId' && input.scope) item.workId = input.scope.workId
    else if (stamp === 'worldGroupId' && tableSpec.worldScoped) item[tableSpec.worldGroupField ?? 'worldGroupId'] = input.worldGroupId ?? null
    else if (stamp === 'homeWorldGroupId' && tableSpec.homeWorldScoped) item.homeWorldGroupId = input.worldGroupId ?? null
    else if (stamp === 'createdAt' && item.createdAt == null) item.createdAt = now
    else if (stamp === 'updatedAt') item.updatedAt = now
  }
}

async function findExisting(
  scope: WorkspaceScope,
  tableSpec: TableSpec,
  item: Record<string, unknown>,
  adoption: CollectionAdoptionSpec,
  owner?: CallerOwnedAdoptionV1,
): Promise<any | null> {
  if (adoption.identity === 'id' && item.id != null) {
    const candidate = await registeredAdoptionTable(owner, tableSpec.table).get(item.id as number)
    return candidate && await registeredAdoptionRecordInScope(owner, scope, tableSpec.name, candidate, adoption.ownerFrom)
      ? candidate
      : null
  }
  const candidates = await (owner?.bindReferenceAnalysisTransaction && tableSpec.name === 'referenceChunkAnalysis'
    ? readOwnedRowsInTransactionV1(owner.transaction, scope, tableSpec.name, { owner: 'work' })
    : owner && hasBoundRecordReads(owner)
      ? readWorkContentRevisionRowsInTransactionV1(owner.transaction, scope, tableSpec.name, { owner: adoption.ownerFrom })
      : readOwnedRows(scope, tableSpec.name, { owner: adoption.ownerFrom }))
  return (candidates as any[]).find(row => identityMatches(row, item, adoption)) ?? null
}

function identityMatches(row: Record<string, unknown>, item: Record<string, unknown>, adoption: CollectionAdoptionSpec): boolean {
  if (adoption.identity === 'id') return row.id === item.id
  if (adoption.identity === 'name') return row.name === item.name
  return adoption.identity.fields.every(f => (row[f] ?? null) === (item[f] ?? null))
}

function identityValue(item: Record<string, unknown>, adoption: CollectionAdoptionSpec): unknown {
  if (adoption.identity === 'id') return item.id
  if (adoption.identity === 'name') return item.name
  return Object.fromEntries(adoption.identity.fields.map(f => [f, item[f] ?? null]))
}

function mergeByStrategy(
  existing: Record<string, unknown>,
  item: Record<string, unknown>,
  strategy: CollectionAdoptionSpec['mergeStrategy'],
): Record<string, unknown> {
  const patch: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(item)) {
    if (key === 'id' || key === 'projectId' || key === 'createdAt') continue
    if (value == null || value === '') continue
    const current = existing[key]
    if (strategy === 'append-text' && typeof current === 'string' && typeof value === 'string') {
      patch[key] = current ? `${current}\n\n${value}` : value
    } else if (strategy === 'union-array' && Array.isArray(current) && Array.isArray(value)) {
      patch[key] = Array.from(new Set([...current, ...value]))
    } else {
      patch[key] = value
    }
  }
  return patch
}
