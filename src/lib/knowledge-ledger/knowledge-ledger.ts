import { ProjectCopyError } from '../../i18n/project-copy-value'
import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { createConsistencySystemFindingV1 } from '../consistency/finding-messages'
import type { Chapter, KnowledgeAction, KnowledgeLedgerEntry, OutlineNode } from '../types'
import Dexie, { type Transaction } from 'dexie'
import type { ConsistencyFinding } from '../ai/adapters/consistency-audit-adapter'
import { db } from '../db/schema'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  type WorkspaceScopeLike,
} from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'
import { adopt, adoptionTransactionTablesV1 } from '../registry/adopt'
import { resolveProjectionBoundary } from '../consistency/projection-boundary'

export const KNOWLEDGE_ACTIONS = ['learn', 'mislearn', 'forget', 'correct'] as const

export type KnowledgeProjectionState = 'known' | 'mistaken'

export interface ProjectedKnowledge {
  characterId: number | null
  characterName: string
  knowledgeKey: string
  statement: string
  state: KnowledgeProjectionState
  belief: string | null
  evidence: KnowledgeLedgerEntry[]
}

export interface ProjectKnowledgeInput {
  entries: KnowledgeLedgerEntry[]
  outlineNodes: OutlineNode[]
  chapters: Chapter[]
  chapterId?: number | null
  outlineNodeId?: number | null
  worldGroupId?: number | null
  characterId?: number | null
}

export interface CognitionReference {
  characterId: number
  characterName: string
  knowledgeKey: string
  quote: string
}

export interface CognitionCatalogEntry {
  characterId: number
  characterName: string
  knowledgeKey: string
  statement: string
}

export interface CognitionAuditSnapshot {
  catalog: CognitionCatalogEntry[]
  projected: ProjectedKnowledge[]
}

export type KnowledgeCandidateInput = Pick<
  KnowledgeLedgerEntry,
  'characterId' | 'characterName' | 'knowledgeKey' | 'statement' | 'action' | 'sourceType'
> & Partial<Pick<
  KnowledgeLedgerEntry,
  'worldGroupId' | 'factId' | 'belief' | 'sourceChapterId' | 'sourceQuote'
>>

export interface ManualKnowledgeCandidateInput {
  characterId: number
  knowledgeKey: string
  statement: string
  action: KnowledgeAction
  belief?: string
  sourceChapterId?: number
}

export interface KnowledgeWriteAuthority {
  assertCurrent: () => Promise<void>
  record: (event: KnowledgeLedgerEntry & { id: number }) => Promise<void>
}

async function appendKnowledgeCandidates(args: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId?: number | null
  candidates: KnowledgeCandidateInput[]
}, transaction?: Transaction) {
  return adopt({
    projectId: args.projectId,
    scope: args.scope,
    worldGroupId: args.worldGroupId,
    target: 'knowledgeLedger',
    mode: 'add-many',
    data: args.candidates.map(candidate => ({ ...candidate, status: 'candidate' })),
  }, transaction ? { transaction } : undefined)
}

export async function adoptKnowledgeCandidates(args: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId?: number | null
  candidates: KnowledgeCandidateInput[]
}): Promise<{ written: number; skipped: number }> {
  const result = await appendKnowledgeCandidates(args)
  return { written: result.written.length, skipped: result.skipped.length + result.fkErrors.length + result.typeErrors.length }
}

export async function prepareManualKnowledgeCandidate(scope: WorkspaceScope, input: ManualKnowledgeCandidateInput) {
  const knowledgeKey = input.knowledgeKey.trim(), statement = input.statement.trim(), belief = input.belief?.trim()
  if (!knowledgeKey || !statement || !KNOWLEDGE_ACTIONS.includes(input.action) || (input.action === 'mislearn' && !belief)) return null
  const character = await db.characters.get(input.characterId)
  if (!character || !await assertRecordInScope(scope, 'characters', character, { owner: 'world' })) return null
  if (character.homeWorldGroupId != null && !await assertRecordInScope(scope, 'worldGroups', await db.worldGroups.get(character.homeWorldGroupId), { owner: 'world' })) return null
  const chapter = input.sourceChapterId === undefined ? undefined : await db.chapters.get(input.sourceChapterId)
  if (input.sourceChapterId !== undefined && (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' }))) return null
  const candidate: KnowledgeCandidateInput = {
    characterId: input.characterId, characterName: character.name, worldGroupId: character.homeWorldGroupId ?? null,
    knowledgeKey, statement, action: input.action, belief: input.action === 'mislearn' ? belief! : null,
    sourceType: chapter ? 'chapter' : 'manual', sourceChapterId: input.sourceChapterId ?? null, sourceQuote: '',
  }
  return { candidate, chapter: chapter ? { id: chapter.id!, title: chapter.title } : null }
}

export async function createManualKnowledgeCandidate(scope: WorkspaceScope, input: ManualKnowledgeCandidateInput, authority?: KnowledgeWriteAuthority) {
  return db.transaction('rw', scopeTransactionTables(...adoptionTransactionTablesV1('knowledgeLedger'), db.worldGroups, ...(authority ? [db.snapshots] : [])), async () => {
    await authority?.assertCurrent()
    const prepared = await prepareManualKnowledgeCandidate(scope, input)
    if (!prepared) return null
    const result = await appendKnowledgeCandidates({ projectId: scope.projectId, scope, worldGroupId: prepared.candidate.worldGroupId,
      candidates: [prepared.candidate] }, Dexie.currentTransaction!)
    const row = result.written[0] ? await db.knowledgeLedger.get(result.written[0].id) : undefined
    if (!row?.id) return null
    const event = { ...row, id: row.id }
    await authority?.record(event)
    return event
  })
}

export async function listKnowledgeEvents(
  scopeInput: WorkspaceScopeLike,
  status?: KnowledgeLedgerEntry['status'],
): Promise<KnowledgeLedgerEntry[]> {
  const scope = await resolveReadScopeLike(scopeInput)
  const rows = await readOwnedRows<KnowledgeLedgerEntry>(scope, 'knowledgeLedger', { owner: 'work' })
  const selected = status ? rows.filter(row => row.status === status) : rows
  return selected.sort((a, b) => b.updatedAt - a.updatedAt || (b.id ?? 0) - (a.id ?? 0))
}

/** 人工确认是候选进入认知投影的唯一入口。 */
export async function confirmKnowledgeCandidate(
  eventId: number,
  scopeInput?: WorkspaceScopeLike,
  authority?: KnowledgeWriteAuthority,
): Promise<boolean> {
  return saveKnowledgeDecision('confirmed', eventId, scopeInput, authority)
}

export async function rejectKnowledgeCandidate(
  eventId: number,
  scopeInput?: WorkspaceScopeLike,
  authority?: KnowledgeWriteAuthority,
): Promise<boolean> {
  return saveKnowledgeDecision('rejected', eventId, scopeInput, authority)
}

export const REVIEWABLE_KNOWLEDGE_STATUSES: readonly KnowledgeLedgerEntry['status'][] = ['candidate', 'source-missing', 'invalid-range']

export async function canConfirmKnowledgeCandidate(scope: WorkspaceScope, entry: KnowledgeLedgerEntry) {
  if (!REVIEWABLE_KNOWLEDGE_STATUSES.includes(entry.status) || entry.characterId == null || !entry.knowledgeKey.trim() || !entry.statement.trim() ||
    (entry.action === 'mislearn' && !entry.belief?.trim())) return false
  const character = await db.characters.get(entry.characterId)
  if (!await assertRecordInScope(scope, 'characters', character, { owner: 'world' })) return false
  if (entry.factId != null && !await assertRecordInScope(scope, 'temporalFacts', await db.temporalFacts.get(entry.factId), { owner: 'work' })) return false
  return entry.sourceChapterId == null || await assertRecordInScope(scope, 'chapters', await db.chapters.get(entry.sourceChapterId), { owner: 'work' })
}

async function saveKnowledgeDecision(status: 'confirmed' | 'rejected', eventId: number, scopeInput?: WorkspaceScopeLike, authority?: KnowledgeWriteAuthority) {
  const existingRecord = await db.knowledgeLedger.get(eventId)
  if (!existingRecord) return false
  const scope = await resolveScopeLike(scopeInput ?? existingRecord.projectId)
  return db.transaction('rw', scopeTransactionTables(...adoptionTransactionTablesV1('knowledgeLedger'), ...(authority ? [db.snapshots] : [])), async () => {
    await authority?.assertCurrent()
    const entry = await db.knowledgeLedger.get(eventId)
    if (!entry?.id || !await assertRecordInScope(scope, 'knowledgeLedger', entry, { owner: 'work' })) return false
    if (status === 'confirmed' ? !await canConfirmKnowledgeCandidate(scope, entry) : entry.status === 'confirmed') return false
    if (await db.knowledgeLedger.update(entry.id, { status, updatedAt: Date.now() }) !== 1) return false
    if (authority) {
      const saved = await db.knowledgeLedger.get(entry.id)
      if (saved?.status !== status || !await assertRecordInScope(scope, 'knowledgeLedger', saved, { owner: 'work' })) throw new ProjectCopyError('/source_650f00064390c1ea4b634e1b', '认知事件状态回读失败。')
      await authority.record({ ...saved, id: entry.id })
    }
    return true
  })
}

function characterKey(entry: Pick<KnowledgeLedgerEntry, 'characterId' | 'characterName'>): string {
  return entry.characterId != null ? `id:${entry.characterId}` : `name:${entry.characterName.trim()}`
}

/**
 * CONSISTENCY-2 · 计算目标章开始前的角色认知。
 *
 * 只读取 confirmed 事件；目标章自身事件严格排除。无章节的 manual/import
 * 事件视为基线，先于所有章节事件。章节位置始终从规范大纲顺序实时解析。
 */
export function projectCharacterKnowledge(input: ProjectKnowledgeInput): ProjectedKnowledge[] {
  const {
    targetOrder,
    orderOfChapter: orderOf,
  } = resolveProjectionBoundary(input)
  if (targetOrder == null) return []

  const eligible = input.entries
    .filter(entry => entry.status === 'confirmed')
    .filter(entry => input.characterId == null || entry.characterId === input.characterId)
    .filter(entry => {
      const eventWorld = entry.worldGroupId ?? null
      const targetWorld = input.worldGroupId ?? null
      return eventWorld == null || eventWorld === targetWorld
    })
    .filter(entry => {
      if (entry.sourceChapterId == null) return true
      const order = orderOf.get(entry.sourceChapterId)
      return order != null && order < targetOrder
    })
    .sort((a, b) => {
      const aOrder = a.sourceChapterId == null ? -1 : orderOf.get(a.sourceChapterId) ?? Number.MAX_SAFE_INTEGER
      const bOrder = b.sourceChapterId == null ? -1 : orderOf.get(b.sourceChapterId) ?? Number.MAX_SAFE_INTEGER
      return aOrder - bOrder || a.createdAt - b.createdAt || (a.id ?? 0) - (b.id ?? 0)
    })

  const projected = new Map<string, ProjectedKnowledge>()
  for (const entry of eligible) {
    const key = JSON.stringify([characterKey(entry), entry.knowledgeKey])
    if (entry.action === 'forget') {
      projected.delete(key)
      continue
    }
    const previous = projected.get(key)
    projected.set(key, {
      characterId: entry.characterId ?? null,
      characterName: entry.characterName,
      knowledgeKey: entry.knowledgeKey,
      statement: entry.statement,
      state: entry.action === 'mislearn' ? 'mistaken' : 'known',
      belief: entry.action === 'mislearn' ? entry.belief?.trim() || null : null,
      evidence: [...(previous?.evidence ?? []), entry],
    })
  }
  return [...projected.values()].sort((a, b) =>
    a.characterName.localeCompare(b.characterName, 'zh-Hans-CN')
    || a.knowledgeKey.localeCompare(b.knowledgeKey))
}

async function readKnowledgeProjectionData(scope: WorkspaceScope) {
  const [entries, outlineNodes, chapters] = await Promise.all([
    readOwnedRows<KnowledgeLedgerEntry>(scope, 'knowledgeLedger', { owner: 'work' }),
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ])
  return { entries, outlineNodes, chapters }
}

export async function readChapterStartCharacterKnowledge(scope: WorkspaceScope, chapterId: number, characterId: number) {
  const data = await readKnowledgeProjectionData(scope)
  const boundary = resolveProjectionBoundary({ ...data, chapterId })
  if (boundary.targetOrder === null) return null
  const worldGroupId = boundary.worldOfChapter.get(chapterId) ?? null
  return { worldGroupId, items: projectCharacterKnowledge({ ...data, chapterId, worldGroupId, characterId }) }
}

export async function readProjectCharacterKnowledge(
  projectId: number,
  chapterId?: number | null,
  worldGroupId?: number | null,
  characterId?: number | null,
  outlineNodeId?: number | null,
  scope?: WorkspaceScope,
): Promise<ProjectedKnowledge[]> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  return projectCharacterKnowledge({
    ...await readKnowledgeProjectionData(resolved),
    chapterId,
    outlineNodeId,
    worldGroupId,
    characterId,
  })
}

export async function readCognitionAuditSnapshot(
  projectId: number,
  chapterId?: number | null,
  worldGroupId?: number | null,
  outlineNodeId?: number | null,
  scope?: WorkspaceScope,
): Promise<CognitionAuditSnapshot> {
  const resolved = scope ?? await resolveReadScopeLike(projectId)
  const [entries, outlineNodes, chapters] = await Promise.all([
    readOwnedRows<KnowledgeLedgerEntry>(resolved, 'knowledgeLedger', { owner: 'work' }),
    readOwnedRows<OutlineNode>(resolved, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(resolved, 'chapters', { owner: 'work' }),
  ])
  const worldEntries = entries.filter(entry =>
    entry.status === 'confirmed'
    && entry.characterId != null
    && (entry.worldGroupId == null || entry.worldGroupId === (worldGroupId ?? null)))
  const catalogByKey = new Map<string, CognitionCatalogEntry>()
  for (const entry of worldEntries) {
    const key = `${entry.characterId}:${entry.knowledgeKey}`
    if (!catalogByKey.has(key)) {
      catalogByKey.set(key, {
        characterId: entry.characterId!,
        characterName: entry.characterName,
        knowledgeKey: entry.knowledgeKey,
        statement: entry.statement,
      })
    }
  }
  return {
    catalog: [...catalogByKey.values()],
    projected: projectCharacterKnowledge({
      entries, outlineNodes, chapters, chapterId, outlineNodeId, worldGroupId,
    }),
  }
}

export function formatCognitionCatalog(catalog: CognitionCatalogEntry[], options: { heading?: string } = {}): string {
  if (!catalog.length) return ''
  return [
    options.heading ?? '【角色认知审计闭集】',
    ...catalog.slice(0, 160).map(item =>
      `- characterId=${item.characterId} | knowledgeKey=${item.knowledgeKey} | ${item.characterName} | ${item.statement}`),
  ].join('\n')
}

export function parseCognitionReferences(
  raw: string,
  generatedText: string,
  catalog: CognitionCatalogEntry[],
): CognitionReference[] {
  const start = raw.indexOf('{')
  const end = raw.lastIndexOf('}')
  if (start < 0 || end <= start) return []
  try {
    const parsed = JSON.parse(raw.slice(start, end + 1)) as { cognitionReferences?: unknown }
    if (!Array.isArray(parsed.cognitionReferences)) return []
    const allowed = new Map(catalog.map(item => [`${item.characterId}:${item.knowledgeKey}`, item]))
    return parsed.cognitionReferences.flatMap((value): CognitionReference[] => {
      if (!value || typeof value !== 'object' || Array.isArray(value)) return []
      const row = value as Record<string, unknown>
      const characterId = Number(row.characterId)
      const knowledgeKey = String(row.knowledgeKey ?? '').trim()
      const quote = String(row.quote ?? '').trim()
      const match = allowed.get(`${characterId}:${knowledgeKey}`)
      if (!match || !quote || !generatedText.includes(quote)) return []
      return [{ characterId, characterName: match.characterName, knowledgeKey, quote }]
    })
  } catch {
    return []
  }
}

export function formatCharacterKnowledgeContext(items: ProjectedKnowledge[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!items.length) return ''
  return [
    t('knowledgeHeading'),
    ...items.slice(0, 120).map(item => item.state === 'known'
      ? t('knowledgeKnown', { character: item.characterName, key: item.knowledgeKey, statement: item.statement })
      : t('knowledgeMistaken', { character: item.characterName, key: item.knowledgeKey, belief: item.belief || t('beliefMissing'), statement: item.statement })),
  ].join('\n')
}

/**
 * 对闭集结构化引用做确定性检查。调用方必须先把 AI 输出限制为已登记的
 * characterId + knowledgeKey，并提供正文逐字 quote；本函数不做模糊语义猜测。
 */
export function checkCognitionBoundary(
  generatedText: string,
  references: CognitionReference[],
  projected: ProjectedKnowledge[],
): ConsistencyFinding[] {
  const known = new Map(projected.map(item => [
    `${item.characterId ?? 'null'}:${item.knowledgeKey}`,
    item,
  ]))
  const findings: ConsistencyFinding[] = []
  const seen = new Set<string>()
  for (const reference of references) {
    const quote = reference.quote.trim()
    if (!quote || !generatedText.includes(quote)) continue
    const dedupe = `${reference.characterId}:${reference.knowledgeKey}:${quote}`
    if (seen.has(dedupe)) continue
    seen.add(dedupe)
    const state = known.get(`${reference.characterId}:${reference.knowledgeKey}`)
    if (state?.state === 'known') continue
    const evidenceEntry = state?.evidence[state.evidence.length - 1]
    findings.push(createConsistencySystemFindingV1({
      severity: 'hard', quote,
      evidence: evidenceEntry ? [{ sourceType: 'canon', sourceId: evidenceEntry.id ?? 0, quote: '' }] : [],
    }, state?.state === 'mistaken' ? { kind: 'knowledge-mistaken', params: {
      characterName: reference.characterName, statement: state.statement, evidenceCharacterName: state.characterName,
      belief: state.belief || null, hasEvidence: !!evidenceEntry,
    } } : { kind: 'knowledge-missing', params: { characterName: reference.characterName, knowledgeKey: reference.knowledgeKey } }))
  }
  return findings
}
