import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashExtractionValueV1 as hashRevision } from '../agent/run/extraction-adoption'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import {
  canConfirmKnowledgeCandidate, confirmKnowledgeCandidate, createManualKnowledgeCandidate, listKnowledgeEvents,
  prepareManualKnowledgeCandidate, readChapterStartCharacterKnowledge, rejectKnowledgeCandidate, REVIEWABLE_KNOWLEDGE_STATUSES,
  type KnowledgeWriteAuthority,
} from '../knowledge-ledger/knowledge-ledger'
import type { KnowledgeLedgerEntry } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_work_knowledge_list']
type Read = McpToolArguments['storyforge_work_knowledge_read']
type Create = McpToolArguments['storyforge_work_knowledge_create']
type Decide = McpToolArguments['storyforge_work_knowledge_decide']
type Projection = McpToolArguments['storyforge_work_knowledge_projection_status']
export type KnowledgeReview = {
  action: 'read' | 'create' | 'confirm' | 'reject' | 'projection'
  character: string
  chapter?: string
  factId?: number
  count?: number
  details?: object
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_30fa378591e056ae7c2fc8b2', 'The saved knowledge event, source, or chapter projection changed. Read its current revision.'))

async function findKnowledgeCharacter(owner: Owner, id: number) {
  const row = await db.characters.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'characters', row, { owner: 'world' })) return null
  return { id, name: row.name, worldGroupId: row.homeWorldGroupId ?? null }
}

async function findKnowledgeChapter(owner: Owner, id: number) {
  const row = await db.chapters.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'chapters', row, { owner: 'work' })) return null
  return { id, title: row.title, updatedAt: row.updatedAt }
}

async function eventMetadata(event: KnowledgeLedgerEntry) {
  return { eventId: event.id, characterId: event.characterId ?? null, characterName: event.characterName, action: event.action,
    status: event.status, sourceChapterId: event.sourceChapterId ?? null, factId: event.factId ?? null,
    expectedRevision: await hashRevision(event) }
}

export async function listMcpKnowledge(owner: Owner, input: List) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if (input.characterId !== undefined && !await findKnowledgeCharacter(owner, input.characterId)) throw mcpUnavailable()
  const rows = (await listKnowledgeEvents(owner.scope, input.status)).filter((row): row is KnowledgeLedgerEntry & { id: number } =>
    row.id !== undefined && (input.characterId === undefined || row.characterId === input.characterId)).sort((a, b) => a.id - b.id)
  if (input.afterEventId !== undefined && !rows.some(row => row.id === input.afterEventId)) throw mcpUnavailable()
  const matching = rows.filter(row => input.afterEventId === undefined || row.id > input.afterEventId)
  const page = matching.slice(0, 40)
  return { events: await Promise.all(page.map(eventMetadata)), nextAfterEventId: matching.length > page.length ? page[page.length - 1].id : null,
    path: workPath(owner, 'fact-library') }
}

export async function readMcpKnowledge(owner: Owner, input: Read) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const event = await db.knowledgeLedger.get(input.eventId)
  if (!event || !await assertRecordInScope(owner.scope, 'knowledgeLedger', event, { owner: 'work' })) throw mcpUnavailable()
  const meta = await eventMetadata(event)
  if (meta.expectedRevision !== input.expectedRevision) throw changed()
  const review: KnowledgeReview = { action: 'read', character: event.characterName, factId: event.factId ?? undefined,
    details: { knowledgeKey: event.knowledgeKey, action: event.action, statement: event.statement,
      belief: event.belief ?? null, sourceChapterId: event.sourceChapterId ?? null, sourceQuote: event.sourceQuote ?? null, status: event.status } }
  return { event, meta, review }
}

export async function previewMcpKnowledgeWrite(owner: Owner, input: Create | Decide) {
  assertMcpNarrativeWorkbenchOwner(owner)
  if ('decision' in input) {
    const { event, review, meta } = await readMcpKnowledge(owner, input)
    if (!REVIEWABLE_KNOWLEDGE_STATUSES.includes(event.status) ||
      (input.decision === 'confirm' && !await canConfirmKnowledgeCandidate(owner.scope, event))) throw changed()
    const character = event.characterId == null ? null : await findKnowledgeCharacter(owner, event.characterId)
    const chapter = event.sourceChapterId == null ? null : await findKnowledgeChapter(owner, event.sourceChapterId)
    const referencedFact = event.factId == null ? null : await db.temporalFacts.get(event.factId)
    const fact = referencedFact && await assertRecordInScope(owner.scope, 'temporalFacts', referencedFact, { owner: 'work' }) ? referencedFact : null
    return { approvalHash: await hashRevision({ action: input.decision, revision: meta.expectedRevision, character, chapter, fact }),
      review: { ...review, action: input.decision, character: character?.name ?? event.characterName, chapter: chapter?.title } satisfies KnowledgeReview }
  }
  if (input.action === 'mislearn' && !input.belief?.trim()) throw new McpActionError('invalid_input', new ProjectCopyText('/source_78a3d058f04caa02bb490748', 'Provide the character’s actual false belief.'))
  const prepared = await prepareManualKnowledgeCandidate(owner.scope, input)
  if (!prepared) throw mcpUnavailable()
  return { approvalHash: await hashRevision(prepared), review: { action: 'create', character: prepared.candidate.characterName,
    chapter: prepared.chapter?.title, details: prepared.candidate } satisfies KnowledgeReview }
}

export async function recoverMcpKnowledgeWrite(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.knowledgeChange
  return saved && proof ? { ...saved, expectedRevision: proof.receipt.postStateHash, snapshotId: proof.snapshotId,
    path: workPath(owner, 'fact-library') } : undefined
}

export async function writeMcpKnowledge(owner: Owner, auth: McpAuthorization, input: Create | Decide, operationId: string, approvalHash: string) {
  const assertCurrent = async () => {
    await assertWorkspaceCommitAuthority(auth)
    if ((await previewMcpKnowledgeWrite(owner, input)).approvalHash !== approvalHash) throw changed()
  }
  await assertCurrent()
  const action = 'decision' in input ? input.decision : 'create'
  const status = action === 'create' ? 'candidate' : action === 'confirm' ? 'confirmed' : 'rejected'
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_a7a632e11b4ced3fa3619a66'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: KnowledgeWriteAuthority = { assertCurrent, record: async event => {
    if (event.status !== status || !await assertRecordInScope(owner.scope, 'knowledgeLedger', event, { owner: 'work' }))
      throw new ProjectCopyError('/source_25d0f788199d6c8e09e9e4b5', 'The original knowledge event could not be verified.')
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash: await hashRevision(event),
      knowledgeChange: { eventId: event.id, action, status } })
  } }
  const saved = 'decision' in input ? await (input.decision === 'confirm' ? confirmKnowledgeCandidate : rejectKnowledgeCandidate)(input.eventId, owner.scope, authority)
    : await createManualKnowledgeCandidate(owner.scope, input, authority)
  if (!saved) throw new McpActionError('conflict', new ProjectCopyText('/source_99bd503d3dc6bf232c69c4dd', 'The native knowledge event already exists or cannot be changed at this revision.'))
  const result = await recoverMcpKnowledgeWrite(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_865b770216a28bfa2711e30a', 'The original knowledge event receipt could not be verified.')
  return result
}

export async function projectMcpChapterKnowledge(owner: Owner, input: Projection, expectedRevision?: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const { character, chapter, projection } = await db.transaction('r', scopeTransactionTables(db.characters, db.chapters, db.knowledgeLedger, db.outlineNodes), async () => {
    const character = await findKnowledgeCharacter(owner, input.characterId)
    const chapter = await findKnowledgeChapter(owner, input.chapterId)
    if (!character || !chapter) throw mcpUnavailable()
    const projection = await readChapterStartCharacterKnowledge(owner.scope, input.chapterId, input.characterId)
    if (!projection) throw mcpUnavailable()
    return { character, chapter, projection }
  })
  const items = projection.items.map(item => ({ knowledgeKey: item.knowledgeKey, state: item.state,
    value: item.state === 'mistaken' ? item.belief : item.statement, evidenceEventIds: item.evidence.flatMap(event => event.id ? [event.id] : []) }))
  const value = { character, chapter, worldGroupId: projection.worldGroupId, items }
  const revision = await hashRevision(value)
  if (expectedRevision !== undefined && expectedRevision !== revision) throw changed()
  return { value, summary: { characterId: character.id, characterName: character.name, chapterId: chapter.id, chapterTitle: chapter.title,
    count: items.length, worldGroupId: projection.worldGroupId, expectedRevision: revision, path: workPath(owner, 'fact-library') } }
}
