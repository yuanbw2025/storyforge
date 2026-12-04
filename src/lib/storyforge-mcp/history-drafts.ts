import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { createHistoryKeywordsFromDraftsV1, historyKeywordDraftNameKeyV1 } from '../history/keyword-draft-creation'
import {
  createHistoryKeywordDraftV1, deleteHistoryKeywordDraftV1, HistoryKeywordDraftConflictV1, readHistoryKeywordDraftOperationV1, readHistoryKeywordDraftsV1,
  saveHistoryKeywordDraftsV1, selectHistoryKeywordDraftV1, type HistoryKeywordDraftAuthorityV1, type HistoryKeywordDraftScopeV1,
  type HistoryKeywordDraftV1,
} from '../history/keyword-drafts'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { HistoricalKeyword } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_history_drafts_read']
type Change = McpToolArguments['storyforge_history_drafts_change']
const changed = () => new McpActionError('conflict', 'The saved history drafts or formal keywords changed. Review the original partition again.')
const invalid = (message: string) => new McpActionError('invalid_input', message)
const keywordIdentity = REGISTRY_BY_NAME.get('historicalKeywords')!.resourceIdentity!.field
const fingerprint = (operationId: string) => hashCanonicalValue({ historyKeywordDraftOperation: operationId })

function draftWriteError(error: unknown): never {
  if (!(error instanceof HistoryKeywordDraftConflictV1)) throw error
  if (error.reason === 'revision') throw changed()
  if (error.reason === 'same-name') throw new McpActionError('conflict', 'Confirm that keywords with the same name should remain separate.')
  if (error.reason === 'identity') throw mcpUnavailable()
  throw new McpActionError('conflict', 'Review this keyword in the formal history editor.')
}

export interface HistoryDraftReview {
  action: 'read' | Change['change']['kind']
  worldGroupId: number | null
  group?: string
  rows: Array<Partial<HistoryKeywordDraftV1>>
  allowSameNames?: boolean
  existingNames?: string[]
}

async function historyDraftOrigin(owner: Owner, worldGroupId: number | null) {
  const isWorld = owner.project.workspacePurpose === 'world-engine'
  if (!isWorld) assertMcpOriginalAppendOwner(owner)
  const project = await db.projects.get(owner.scope.projectId)
  if (!project || Boolean(project.enableMultiWorld) !== (worldGroupId !== null)) throw mcpUnavailable()
  const group = worldGroupId === null ? null : await db.worldGroups.get(worldGroupId)
  if (worldGroupId !== null && (!group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' }))) throw mcpUnavailable()
  const { projectId, worldId } = owner.scope
  const scope = isWorld ? { projectId, worldId } : owner.scope
  return { scope, worldGroupId, groupName: group?.name } satisfies HistoryKeywordDraftScopeV1 & { groupName?: string }
}

async function formalKeywords(origin: HistoryKeywordDraftScopeV1) {
  return (await readOwnedRows<HistoricalKeyword>(origin.scope, 'historicalKeywords', { owner: 'world' }))
    .filter(row => (row.worldGroupId ?? null) === origin.worldGroupId)
}

function describeDrafts(draft: Awaited<ReturnType<typeof readHistoryKeywordDraftsV1>>, origin: HistoryKeywordDraftScopeV1) {
  return { revision: draft.revision, worldGroupId: origin.worldGroupId, drafts: draft.value.drafts.map(({ draftId, keyword, category, selected, deleted }) =>
    ({ draftId, keyword, category, selected, deleted })) }
}

export async function listMcpHistoryDrafts(owner: Owner, worldGroupId?: number) {
  const origin = await historyDraftOrigin(owner, worldGroupId ?? null)
  const [current, keywords] = await Promise.all([readHistoryKeywordDraftsV1(origin), formalKeywords(origin)])
  const result = describeDrafts(current, origin)
  const byIdentity = new Map(keywords.map(row => [Reflect.get(row, keywordIdentity), row.id]))
  return { ...result, drafts: result.drafts.map(row => ({ ...row, keywordId: byIdentity.get(row.draftId) ?? null })) }
}

export async function readMcpHistoryDrafts(owner: Owner, input: Read) {
  const origin = await historyDraftOrigin(owner, input.worldGroupId ?? null)
  const current = await readHistoryKeywordDraftsV1(origin)
  if (current.revision !== input.expectedRevision) throw changed()
  const review: HistoryDraftReview = { action: 'read', worldGroupId: origin.worldGroupId, group: origin.groupName, rows: current.value.drafts }
  return { current, review }
}

function formalRevision(keywords: readonly HistoricalKeyword[]) {
  return hashCanonicalValue([...keywords].sort((a, b) => a.id! - b.id!))
}

export async function prepareMcpHistoryDraftChange(owner: Owner, input: Change) {
  const origin = await historyDraftOrigin(owner, input.worldGroupId ?? null)
  const current = await readHistoryKeywordDraftsV1(origin)
  if (current.revision !== input.expectedRevision) throw changed()
  const edit = input.change
  let value = current.value
  const review: HistoryDraftReview = { action: edit.kind, worldGroupId: origin.worldGroupId, group: origin.groupName, rows: [] }
  let expectedKeywords: string | undefined
  if (edit.kind === 'add') review.rows = [edit.values]
  else if (edit.kind === 'create-keywords') {
    const selected = value.drafts.filter(row => row.selected && !row.deleted)
    if (current.revision === null || !selected.length || selected.some(row => !row.keyword.trim())) throw invalid('Select and name the drafts to create.')
    const keywords = await formalKeywords(origin)
    const names = new Set(selected.map(row => historyKeywordDraftNameKeyV1(row.keyword)))
    review.existingNames = keywords.filter(row => names.has(historyKeywordDraftNameKeyV1(row.keyword))).map(row => row.keyword)
    review.allowSameNames = edit.allowSameNames === true
    review.rows = selected
    expectedKeywords = await formalRevision(keywords)
  } else if (edit.kind === 'clear-selection') {
    review.rows = value.drafts.filter(row => row.selected)
    value = { ...value, drafts: value.drafts.map(row => ({ ...row, selected: false })) }
  } else {
    const row = value.drafts.find(item => item.draftId === edit.draftId)
    if (!row) throw mcpUnavailable()
    if (edit.kind === 'restore') {
      if (!row.deleted) throw invalid('Choose an author-deleted draft.')
      value = deleteHistoryKeywordDraftV1(value, row.draftId, false)
    } else {
      if (row.deleted || (await formalKeywords(origin)).some(keyword => Reflect.get(keyword, keywordIdentity) === row.draftId)) {
        throw invalid('Choose an active draft that has yet to become a formal keyword.')
      }
      if (edit.kind === 'delete') value = deleteHistoryKeywordDraftV1(value, row.draftId, true)
      else if (edit.kind === 'select') value = selectHistoryKeywordDraftV1(value, row.draftId, edit.selected)
      else if (edit.kind === 'edit') value = { ...value, drafts: value.drafts.map(item => item === row ? { ...item, ...edit.values } : item) }
    }
    review.rows = [value.drafts.find(item => item.draftId === row.draftId)!]
  }
  if (edit.kind !== 'add' && edit.kind !== 'create-keywords' && JSON.stringify(value) === JSON.stringify(current.value)) {
    throw invalid('The saved drafts already have this state.')
  }
  return { origin, value, review, expectedKeywords }
}

export async function recoverMcpHistoryDraftChange(owner: Owner, operationId: string, worldGroupId: number | null) {
  const origin = await historyDraftOrigin(owner, worldGroupId)
  const receipt = await readHistoryKeywordDraftOperationV1(origin, await fingerprint(operationId))
  if (!receipt) return
  return { ...describeDrafts(receipt, origin), createdKeywordIds: receipt.created }
}

export async function applyMcpHistoryDraftChange(owner: Owner, auth: McpAuthorization, input: Change, operationId: string,
  reviewed: Awaited<ReturnType<typeof prepareMcpHistoryDraftChange>>) {
  const current = await prepareMcpHistoryDraftChange(owner, input)
  if (current.expectedKeywords !== reviewed.expectedKeywords || JSON.stringify(current.review) !== JSON.stringify(reviewed.review)) throw changed()
  const guarded = new WeakSet<Transaction>()
  const authority: HistoryKeywordDraftAuthorityV1 = { operationFingerprint: await fingerprint(operationId),
    async assertCommitAuthority(transaction) {
      if (!guarded.has(transaction)) {
        guardMcpTransaction(auth, transaction)
        guarded.add(transaction)
      }
      await assertWorkspaceCommitAuthority(auth, transaction)
    } }
  if (input.change.kind === 'create-keywords') {
    if (input.expectedRevision === null) throw changed()
    await createHistoryKeywordsFromDraftsV1({ ...current.origin, expectedRevision: input.expectedRevision, allowSameNames: input.change.allowSameNames,
      authority, async assertExpectedKeywords(rows) {
        if (await Dexie.waitFor(formalRevision(rows)) !== reviewed.expectedKeywords) throw changed()
      } }).catch(draftWriteError)
  } else {
    const value = input.change.kind === 'add'
      ? { ...current.value, drafts: [...current.value.drafts, { ...createHistoryKeywordDraftV1(), ...input.change.values }] } : current.value
    await saveHistoryKeywordDraftsV1({ ...current.origin, expectedRevision: input.expectedRevision, value, authority }).catch(draftWriteError)
  }
  const result = await recoverMcpHistoryDraftChange(owner, operationId, current.origin.worldGroupId)
  if (!result) throw Error('The native history draft receipt is unavailable.')
  return result
}
