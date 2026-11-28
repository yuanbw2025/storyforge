import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import type { DossierPresentationV1, DossierFindingMessageV1, DossierFindingPresentationV1 } from './consistency-dossier-text'
export { formatLongTermConsistencyDossierV1 } from './consistency-dossier-text'
import { keepIntegrityReadAlive } from '../db/transaction-integrity'
import { estimateTokens } from '../ai/context-budget'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { isCanonFactV1 } from '../fact-ledger/canon-eligibility'
import { isWorkspaceUid, isWorkCode } from './identity'
import type {
  ConsistencyDossierFindingV1,
  ConsistencyDossierSourceRefV1,
  LongTermConsistencyDossierV1,
} from '../types/memory-engineering'
import type { TemporalFact } from '../types/temporal-fact'
import { aggregateInventory, type ItemLedgerEntry } from '../types/item-ledger'
import { readStateCardFields, type StateCard } from '../types/state-card'
import type { KnowledgeLedgerEntry } from '../types/knowledge-ledger'
import type { RetrievalChunk } from '../types/retrieval-chunk'
import type { StoryTimelineEvent } from '../types/story-timeline'
import type { Chapter, OutlineNode } from '../types'
import type { RagDocumentMetadata } from '../types/rag-library'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  type WorkspaceScopeLike,
} from '../workspace/scope'

const DEFAULT_DOSSIER_TOKEN_LIMIT = 6_000
const STALE_STATUSES = new Set(['stale', 'source-missing', 'invalid-range'])

export interface ConsistencyDossierSourcePolicyV1 {
  table: string
  row: { id?: number; projectId: number } & RagDocumentMetadata
  fields: readonly string[]
  required: boolean
}

function termsFrom(text: string): string[] {
  return [...new Set(text
    .toLocaleLowerCase()
    .split(/[^\p{L}\p{N}_-]+/u)
    .map(term => term.trim())
    .filter(term => term.length >= 2))]
    .slice(0, 32)
}

function beforeOrAt(orderOf: ReadonlyMap<number, number>, rowChapterId: unknown, boundaryOrder: number): boolean {
  if (typeof rowChapterId !== 'number') return true
  const rowOrder = orderOf.get(rowChapterId)
  return rowOrder != null && rowOrder <= boundaryOrder
}

async function sourceRef(
  table: string,
  row: { id?: number; status?: string },
  authority: ConsistencyDossierSourceRefV1['authority'],
): Promise<ConsistencyDossierSourceRefV1 | null> {
  if (row.id == null) return null
  const status = STALE_STATUSES.has(row.status ?? '')
    ? 'stale'
    : ['rejected', 'candidate'].includes(row.status ?? '')
      ? 'invalid'
      : 'current'
  return {
    table,
    recordId: row.id,
    exportId: `${table}:${row.id}`,
    contentHash: await hashCanonicalValue(row),
    authority,
    status,
  }
}

function finding(input: Omit<ConsistencyDossierFindingV1, 'findingId'>): ConsistencyDossierFindingV1 {
  return {
    ...input,
    findingId: [input.level, input.code, ...input.sourceExportIds].join(':'),
  }
}

function capLines(
  groups: Array<{ key: keyof Pick<LongTermConsistencyDossierV1, 'structuredFacts' | 'characterKnowledge' | 'currentStates' | 'inventory' | 'timeline' | 'keywordEvidence'>; lines: string[] }>,
  maxTokens: number,
): { values: Record<string, string[]>; estimatedTokens: number; truncated: boolean; selectedIndexes: Record<string, number[]> } {
  const values: Record<string, string[]> = Object.fromEntries(groups.map(group => [group.key, []]))
  const selectedIndexes: Record<string, number[]> = Object.fromEntries(groups.map(group => [group.key, []]))
  let estimatedTokens = 0
  let truncated = false
  for (const group of groups) {
    for (const [index, line] of group.lines.entries()) {
      const tokens = estimateTokens(line)
      if (estimatedTokens + tokens > maxTokens) {
        truncated = true
        continue
      }
      values[group.key].push(line)
      selectedIndexes[group.key].push(index)
      estimatedTokens += tokens
    }
  }
  return { values, estimatedTokens, truncated, selectedIndexes }
}

/**
 * Builds the deterministic half of long-term consistency. No provider,
 * embedding endpoint, or model is consulted. L2 is exposed as an author
 * review queue and L3 can only be authorized by the caller for a later,
 * separately budgeted Harness run.
 */
export async function buildLongTermConsistencyDossierV1(input: {
  scope: WorkspaceScopeLike
  /** Ephemeral rendering only; excluded from canonical data and dossierHash. */
  capturePresentation?: (presentation: DossierPresentationV1) => void
  translate?: RegisteredContextTranslator
  boundaryChapterId: number
  query?: string
  maxTokens?: number
  /** undefined 为作者审计全体；null 不读角色私有认知；数字只读该视角。 */
  perspectiveCharacterId?: number | null
  authorizeGenerativeReview?: boolean
  /** The automatic caller records every actual policy dependency. False can
   * exclude optional keyword evidence; required state is never pruned here. */
  inspectSourcePolicy?: (source: ConsistencyDossierSourcePolicyV1) => boolean
}): Promise<LongTermConsistencyDossierV1> {
  const t = input.translate ?? translateRegisteredContextSource
  const scope = await resolveReadScopeLike(input.scope)
  const [project, world, work, boundary] = await Promise.all([
    db.projects.get(scope.projectId),
    db.worlds.get(scope.worldId),
    db.works.get(scope.workId),
    db.chapters.get(input.boundaryChapterId),
  ])
  if (!project || !world || !work || !boundary
    || !await assertRecordInScope(scope, 'chapters', boundary, { owner: 'work' })) {
    throw new Error(t('dossierBoundaryMissing'))
  }
  if (!isWorkspaceUid(project.workspaceUid) || !isWorkCode(work.code) || !world.code.trim()) {
    throw new Error(t('dossierIdentityMissing'))
  }
  const workspaceUid = project.workspaceUid
  const workCode = work.code
  const worldCode = world.code

  const [facts, knowledge, states, items, timeline, chunks, outlines, chapters] = await Promise.all([
    readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' }),
    readOwnedRows<KnowledgeLedgerEntry>(scope, 'knowledgeLedger', { owner: 'work' }),
    readOwnedRows<StateCard>(scope, 'stateCards', { owner: 'work' }),
    readOwnedRows<ItemLedgerEntry>(scope, 'itemLedger', { owner: 'work' }),
    readOwnedRows<StoryTimelineEvent>(scope, 'storyTimelineEvents', { owner: 'work' }),
    readOwnedRows<RetrievalChunk>(scope, 'retrievalChunks', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  const { sequence } = resolveCanonicalChapterSequence(outlines, chapters)
  const orderOf = new Map<number, number>()
  sequence.forEach((entry, index) => { if (entry.chapter.id != null) orderOf.set(entry.chapter.id, index) })
  const boundaryOrder = orderOf.get(input.boundaryChapterId)
  if (boundaryOrder == null) throw new Error(t('dossierChapterMissing'))

  const boundaryOutline = outlines.find(row => row.id === boundary.outlineNodeId)
  const boundaryWorldGroupId = boundaryOutline?.worldGroupId ?? null
  const relevantFacts = facts.filter(row => {
    if ((row.worldGroupId ?? null) !== boundaryWorldGroupId) return false
    if (!isCanonFactV1(row) && !STALE_STATUSES.has(row.status)) return false
    const from = row.validFromChapterId == null ? -1 : orderOf.get(row.validFromChapterId)
    if (from == null || from > boundaryOrder) return false
    if (!beforeOrAt(orderOf, row.sourceChapterId, boundaryOrder)) return false
    const to = row.validToChapterId == null ? null : orderOf.get(row.validToChapterId)
    if (row.validToChapterId != null && to == null) return false
    return to == null || to > boundaryOrder || STALE_STATUSES.has(row.status)
  })
  const relevantKnowledge = knowledge.filter(row => (
    ['confirmed', 'source-missing', 'invalid-range'].includes(row.status)
    && (row.worldGroupId ?? null) === boundaryWorldGroupId
    && (input.perspectiveCharacterId === undefined || row.characterId === input.perspectiveCharacterId)
    && beforeOrAt(orderOf, row.sourceChapterId, boundaryOrder)
  ))
  const relevantStates = states.filter(row => beforeOrAt(orderOf, row.lastChapterId, boundaryOrder))
  const relevantItems = items.filter(row => beforeOrAt(orderOf, row.chapterId, boundaryOrder))
  const relevantTimeline = timeline
    .filter(row => beforeOrAt(orderOf, row.chapterId, boundaryOrder))
    .sort((a, b) => a.order - b.order)

  const boundaryTitleAllowed = input.inspectSourcePolicy?.({ table: 'chapters', row: boundary, fields: ['title'], required: false }) !== false
  const outlineSummaryAllowed = !boundaryOutline || input.inspectSourcePolicy?.({ table: 'outlineNodes', row: boundaryOutline, fields: ['summary'], required: false }) !== false
  const query = [input.query, boundaryTitleAllowed ? boundary.title : '', outlineSummaryAllowed ? boundaryOutline?.summary : '']
    .filter(Boolean).join(' ')
  const queryTerms = termsFrom(query)
  const historicalChapterIds = new Set(sequence.slice(0, boundaryOrder).map(entry => entry.chapter.id).filter((id): id is number => id != null))
  const currentChapterById = new Map(chapters.filter(row => row.id != null).map(row => [row.id!, row]))
  const keywordChunks: RetrievalChunk[] = []
  for (const chunk of chunks) {
    if (!historicalChapterIds.has(chunk.sourceChapterId)) continue
    const lowerText = chunk.text.toLocaleLowerCase()
    const keywords = chunk.keywords.map(value => value.toLocaleLowerCase())
    if (queryTerms.length && !queryTerms.some(term => lowerText.includes(term) || keywords.some(keyword => keyword.includes(term)))) continue
    const chapter = currentChapterById.get(chunk.sourceChapterId)
    if (!chapter || chunk.sourceTextHash !== await keepIntegrityReadAlive(hashChapterText(chapter.content ?? ''))) continue
    const chunkAllowed = input.inspectSourcePolicy?.({ table: 'retrievalChunks', row: chunk, fields: ['text', 'keywords'], required: false }) !== false
    const chapterAllowed = input.inspectSourcePolicy?.({ table: 'chapters', row: chapter, fields: ['content'], required: false }) !== false
    if (!chunkAllowed || !chapterAllowed) continue
    keywordChunks.push(chunk)
    if (keywordChunks.length >= 12) break
  }

  const structuredFacts = relevantFacts
    .filter(isCanonFactV1)
    .map(row => `${row.subjectName}｜${row.predicate}=${row.value}`)
  const characterKnowledge = relevantKnowledge
    .filter(row => row.status === 'confirmed')
    .map(row => `${row.characterName}｜${row.action}｜${row.knowledgeKey}：${row.belief || row.statement}`)
  const stateRows = relevantStates.map(row => ({ category: row.category, entity: row.entityName, fields: readStateCardFields(row) }))
  const currentStates = stateRows.map(row => `${row.category}/${row.entity}｜${row.fields.map(field => `${field.key}=${field.value}`).join('；')}`)
  const inventoryRows = aggregateInventory(relevantItems).filter(row => row.quantity !== 0)
  const inventory = inventoryRows.map(row => `${row.heldByName}｜${row.itemName}=${row.quantity}`)
  const timelineLines = relevantTimeline.map(row => `${row.storyTime || `序号${row.order}`}｜${row.title}`)
  const keywordEvidence = keywordChunks.map(row => `章节#${row.sourceChapterId}｜${row.text.slice(0, 360)}`)

  // These sections are the required deterministic consistency contract. A
  // closed dependency must block the aggregate at its caller, not erase a fact,
  // state or warning and certify the remaining fragment as sufficient.
  for (const row of relevantFacts) input.inspectSourcePolicy?.({ table: 'temporalFacts', row, fields: STALE_STATUSES.has(row.status) ? ['status'] : ['subjectName', 'predicate', 'value', 'status'], required: true })
  for (const row of relevantKnowledge) input.inspectSourcePolicy?.({ table: 'knowledgeLedger', row, fields: row.status === 'confirmed' ? ['characterName', 'action', 'knowledgeKey', row.belief ? 'belief' : 'statement', 'status'] : ['status'], required: true })
  for (const row of relevantStates) input.inspectSourcePolicy?.({ table: 'stateCards', row, fields: ['category', 'entityName', 'fields'], required: true })
  for (const row of relevantItems) input.inspectSourcePolicy?.({ table: 'itemLedger', row, fields: ['heldByName', 'itemName', 'quantity', 'action'], required: true })
  for (const row of relevantTimeline) input.inspectSourcePolicy?.({ table: 'storyTimelineEvents', row, fields: [row.storyTime ? 'storyTime' : 'order', 'title'], required: true })

  const sourceRows: Array<[string, Array<{ id?: number; status?: string }>, ConsistencyDossierSourceRefV1['authority']]> = [
    ['temporalFacts', relevantFacts, 'author-confirmed'],
    ['knowledgeLedger', relevantKnowledge, 'author-confirmed'],
    ['stateCards', relevantStates, 'accepted-evidence'],
    ['itemLedger', relevantItems, 'accepted-evidence'],
    ['storyTimelineEvents', relevantTimeline, 'accepted-evidence'],
    ['retrievalChunks', keywordChunks, 'derived-cache'],
  ]
  const sourceRefs = (await keepIntegrityReadAlive(Promise.all(sourceRows.flatMap(([table, rows, authority]) => (
    rows.map(row => sourceRef(table, row, authority))
  ))))).filter((ref): ref is ConsistencyDossierSourceRefV1 => ref != null)

  const findings: ConsistencyDossierFindingV1[] = []
  const findingDisplay: DossierFindingPresentationV1[] = []
  const addFinding = (value: Omit<ConsistencyDossierFindingV1, 'findingId'>, display: DossierFindingMessageV1) => {
    const row = finding(value)
    findings.push(row)
    findingDisplay.push({ ...display, findingId: row.findingId })
  }
  for (const ref of sourceRefs.filter(row => row.status !== 'current')) {
    addFinding({
      level: 'L0-structural', severity: ref.status === 'invalid' ? 'blocking' : 'warning',
      code: `source-${ref.status}`, message: `${ref.exportId} 不能作为当前权威上下文，需作者复核。`,
      sourceExportIds: [ref.exportId], execution: 'deterministic',
    }, { kind: 'source-review', exportId: ref.exportId })
  }
  const valuesByFactKey = new Map<string, TemporalFact[]>()
  for (const row of relevantFacts.filter(item => item.status === 'confirmed')) {
    const key = `${row.subjectName}\u0000${row.predicate}`
    valuesByFactKey.set(key, [...(valuesByFactKey.get(key) ?? []), row])
  }
  for (const rows of valuesByFactKey.values()) {
    if (new Set(rows.map(row => row.value)).size < 2) continue
    addFinding({
      level: 'L1-state', severity: 'blocking', code: 'simultaneous-canon-values',
      message: `${rows[0].subjectName} 的 ${rows[0].predicate} 同时存在多个已确认值。`,
      sourceExportIds: rows.map(row => `temporalFacts:${row.id}`), execution: 'deterministic',
    }, { kind: 'simultaneous-canon-values', subject: rows[0].subjectName, predicate: rows[0].predicate })
  }
  if (keywordEvidence.length) {
    addFinding({
      level: 'L2-semantic', severity: 'info', code: 'keyword-evidence-review',
      message: `有 ${keywordEvidence.length} 条历史正文证据与本章边界相关，语义关系交由作者复核。`,
      sourceExportIds: keywordChunks.map(row => `retrievalChunks:${row.id}`), execution: 'author-review',
    }, { kind: 'keyword-evidence-review', count: String(keywordEvidence.length) })
  }
  if (input.authorizeGenerativeReview) {
    addFinding({
      level: 'L3-generative', severity: 'info', code: 'model-review-authorized',
      message: '作者已允许后续 Harness 运行创建生成式复核候选；本次档案构建仍未调用模型。',
      sourceExportIds: [], execution: 'optional-model',
    }, { kind: 'model-review-authorized' })
  }

  const maxTokens = Math.max(256, Math.floor(input.maxTokens ?? DEFAULT_DOSSIER_TOKEN_LIMIT))
  const capped = capLines([
    { key: 'structuredFacts', lines: structuredFacts },
    { key: 'characterKnowledge', lines: characterKnowledge },
    { key: 'currentStates', lines: currentStates },
    { key: 'inventory', lines: inventory },
    { key: 'timeline', lines: timelineLines },
    { key: 'keywordEvidence', lines: keywordEvidence },
  ], maxTokens)
  const base = {
    version: 1 as const,
    projectId: scope.projectId,
    workspaceUid,
    worldCode,
    workCode,
    boundaryChapterId: input.boundaryChapterId,
    structuredFacts: capped.values.structuredFacts,
    characterKnowledge: capped.values.characterKnowledge,
    currentStates: capped.values.currentStates,
    inventory: capped.values.inventory,
    timeline: capped.values.timeline,
    keywordEvidence: capped.values.keywordEvidence,
    sourceRefs,
    findings,
    retrievalPolicy: {
      structuredExact: true as const,
      dependencyGraph: true as const,
      fullTextKeyword: true as const,
      embedding: {
        enabled: false as const,
        authoritative: false as const,
        reason: '向量相似度只表达近似相关性，不能确认 Canon、时序或作者意图。',
      },
    },
    checks: {
      L0: 'completed' as const,
      L1: 'completed' as const,
      L2: 'author-review-only' as const,
      L3: input.authorizeGenerativeReview ? 'author-authorized' as const : 'disabled' as const,
    },
    tokenBudget: {
      estimatedTokens: capped.estimatedTokens,
      maxTokens,
      truncated: capped.truncated,
      modelCalls: 0 as const,
    },
  }
  const dossier = { ...base, dossierHash: await keepIntegrityReadAlive(hashCanonicalValue(base)) }
  if (input.capturePresentation) {
    const selected = <T>(key: string, rows: T[]) => capped.selectedIndexes[key].map(index => rows[index])
    // Use the exact original selection indexes and selected rows, never a new
    // language-dependent read or token selection. Canonical bytes stay intact.
    input.capturePresentation(structuredClone({
      version: 1, dossierHash: dossier.dossierHash,
      origin: { projectId: dossier.projectId, workspaceUid, worldCode, workCode, boundaryChapterId: dossier.boundaryChapterId },
      structuredFacts: selected('structuredFacts', relevantFacts.filter(isCanonFactV1).map(row => ({ subject: row.subjectName, predicate: row.predicate, value: row.value }))),
      characterKnowledge: selected('characterKnowledge', relevantKnowledge.filter(row => row.status === 'confirmed').map(row => ({ character: row.characterName, action: row.action, key: row.knowledgeKey, text: row.belief || row.statement }))),
      currentStates: selected('currentStates', stateRows),
      inventory: selected('inventory', inventoryRows.map(row => ({ holder: row.heldByName, item: row.itemName, quantity: String(row.quantity) }))),
      timeline: selected('timeline', relevantTimeline.map(row => ({ time: row.storyTime || '', order: String(row.order), title: row.title }))),
      keywordEvidence: selected('keywordEvidence', keywordChunks.map(row => ({ chapterId: String(row.sourceChapterId), text: row.text.slice(0, 360) }))),
      findings: findingDisplay,
    }))
  }
  return dossier
}

