import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useStateCardStore, type StateCardWriteAuthority } from '../../stores/state-card'
import { hashExtractionValueV1 as hashRevision } from '../agent/run/extraction-adoption'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Character, StateCard } from '../types'
import { formatStateCardContext, inspectStateFields, prepareAuthoredStateFields, stateFieldsOriginalText, stringifyFields } from '../types/state-card'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'

type Owner = WorkspaceOwnershipResolution
type Read = Pick<McpToolArguments['storyforge_work_state_read'], 'cardId' | 'expectedRevision' | 'view'>
type Write = McpToolArguments['storyforge_work_state_write']
export type StateCardReview = { action: Write['change']['action'] | 'read' | 'export'; entity?: string;
  original?: string; proposed?: string; problem?: string; count?: number }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_f09ddec9580a8158a36c74d5', 'The original state card, character, or export revision changed. Read its current state.'))

function stateCards(owner: Owner) {
  return readOwnedRows<StateCard>(owner.scope, 'stateCards', { owner: 'work' })
}

async function stateMeta(card: StateCard) {
  const parsed = inspectStateFields(card.fields)
  return { cardId: card.id, category: card.category, entityName: card.entityName, lastChapterId: card.lastChapterId ?? null,
    fieldsValid: parsed.ok, fieldCount: parsed.ok ? parsed.fields.length : null, expectedRevision: await hashRevision(card) }
}

export async function listMcpStateCards(owner: Owner, afterCardId?: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const rows = (await stateCards(owner)).filter((row): row is StateCard & { id: number } => row.id !== undefined).sort((a, b) => a.id - b.id)
  if (afterCardId !== undefined && !rows.some(row => row.id === afterCardId)) throw mcpUnavailable()
  const matching = rows.filter(row => afterCardId === undefined || row.id > afterCardId)
  const page = matching.slice(0, 40)
  return { cards: await Promise.all(page.map(stateMeta)), nextAfterCardId: matching.length > page.length ? page[page.length - 1].id : null,
    path: workPath(owner, 'state-table') }
}

export async function readMcpStateCard(owner: Owner, input: Read) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const row = await db.stateCards.get(input.cardId)
  if (!row || !await assertRecordInScope(owner.scope, 'stateCards', row, { owner: 'work' })) throw mcpUnavailable()
  const meta = await stateMeta(row)
  if (meta.expectedRevision !== input.expectedRevision) throw changed()
  const original = stateFieldsOriginalText(row.fields)
  return { row, meta, original, review: { action: 'read', entity: row.entityName, original } satisfies StateCardReview }
}

export async function previewMcpStateChange(owner: Owner, input: Write) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const { change } = input
  let entity: string, fields: string
  let current: StateCard | undefined
  if (change.action === 'create') {
    const characters = await readOwnedRows<Character>(owner.scope, 'characters', { owner: 'world' })
    const character = characters.find(row => row.id === change.characterId)
    if (!character) throw mcpUnavailable()
    entity = character.name
    if (characters.some(row => row.id !== change.characterId && row.name === entity) ||
      (await stateCards(owner)).some(row => row.category === 'character' && row.entityName === entity)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_5557f23a2f74022385e25918', 'The character name is ambiguous or already has a native state card.'))
    }
  } else {
    current = (await readMcpStateCard(owner, change)).row
    entity = current.entityName
  }
  const parsed = current ? inspectStateFields(current.fields) : undefined
  if (change.action === 'repair') {
    if (!parsed || parsed.ok) throw changed()
    const repaired = inspectStateFields(change.fieldsJson)
    if (!repaired.ok) throw new McpActionError('invalid_input', repaired.error)
    fields = change.fieldsJson
  } else {
    if (parsed && !parsed.ok) throw new McpActionError('conflict', new ProjectCopyText('/source_59bb394ad116137a6604a8d9', 'Approve an explicit repair for this damaged state card.'))
    if (current && current.category !== 'character') throw mcpUnavailable()
    const authored = prepareAuthoredStateFields(change.fields)
    if (!authored) throw new McpActionError('invalid_input', new ProjectCopyText('/source_9c40420d53451db86b6dd9d7', 'Provide a field name for each state value.'))
    fields = stringifyFields(authored)
  }
  return { current, entity, fields, approvalHash: await hashRevision({ change, entity, fields, current }),
    review: { action: change.action, entity, original: current ? stateFieldsOriginalText(current.fields) : undefined,
      proposed: fields, problem: parsed && !parsed.ok ? parsed.error : undefined } satisfies StateCardReview }
}

export async function recoverMcpStateChange(owner: Owner, operationId: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const saved = proof?.receipt.stateCardChange
  return saved && proof ? { changed: true, ...saved, expectedRevision: proof.receipt.postStateHash,
    snapshotId: proof.snapshotId, path: workPath(owner, 'state-table') } : undefined
}

export async function writeMcpStateCard(owner: Owner, auth: McpAuthorization, input: Write, operationId: string, approvalHash: string) {
  const plan = await previewMcpStateChange(owner, input)
  if (plan.approvalHash !== approvalHash) throw changed()
  const { change } = input
  if (change.action === 'edit' && plan.current?.fields === plan.fields) return { changed: false, cardId: change.cardId,
    expectedRevision: change.expectedRevision, path: workPath(owner, 'state-table') }
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_9f4efbcf1774a45f95f056fa'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: StateCardWriteAuthority = { scope: owner.scope, assertCurrent: async () => {
    await assertWorkspaceCommitAuthority(auth)
    if ((await previewMcpStateChange(owner, input)).approvalHash !== approvalHash) throw changed()
  }, record: async card => {
    if (card.entityName !== plan.entity || card.fields !== plan.fields || !await assertRecordInScope(owner.scope, 'stateCards', card, { owner: 'work' }))
      throw new ProjectCopyError('/source_876aa3781d6cccb82a4c3ffd', 'The original state card could not be verified.')
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1, postStateHash: await hashRevision(card),
      stateCardChange: { cardId: card.id, action: change.action } })
  } }
  const store = useStateCardStore.getState()
  if (change.action === 'create') await store.addCard({ projectId: owner.scope.projectId, category: 'character', entityName: plan.entity,
    fields: plan.fields }, { scope: owner.scope, authority })
  else await store.updateCard(change.cardId, { fields: plan.fields }, { authority })
  const result = await recoverMcpStateChange(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_262b945a52e685d67de334fc', 'The original state card receipt could not be verified.')
  return result
}

export async function previewMcpStateExport(owner: Owner, expectedRevision?: string) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const cards = await stateCards(owner)
  const damagedCardIds = cards.filter(card => !inspectStateFields(card.fields).ok).map(card => card.id!)
  const ready = cards.some(card => card.category === 'character') && damagedCardIds.length === 0
  const summary = { count: cards.length, ready, damagedCardIds, expectedRevision: await hashRevision(cards), path: workPath(owner, 'state-table') }
  if (expectedRevision !== undefined && (summary.expectedRevision !== expectedRevision || !summary.ready)) throw changed()
  return { cards, summary, review: { action: 'export', count: cards.length } satisfies StateCardReview }
}

export async function exportMcpStateCards(owner: Owner, expectedRevision: string) {
  const { cards, summary } = await previewMcpStateExport(owner, expectedRevision)
  return { summary, text: formatStateCardContext(cards), filename: getProjectCopy().text('/source_6b73ec273990074b6bf91c8e', { p0: owner.work.title }) }
}
