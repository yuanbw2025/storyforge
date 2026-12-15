import { HistoryGuardErrorV1, historyTaggedGuardErrorV1 } from './guard-errors'
import { copyHistoryAuthorScopeV1, historyAuthorOriginForScopeV1 } from '../types/history'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { ADOPTION_EXTENSIONS } from '../registry/adoption-schema'
import { historyAuthorRecordV1, copyHistoryAuthorSelectionV1 } from '../types/history'
import { hashCanonicalValue } from '../agent/run/hash'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { AdoptResult } from '../registry/types'
import { copyHistoryKeywordDraftSetV1, readHistoryKeywordDraftsV1, saveHistoryKeywordDraftsV1, historyKeywordDraftTransactionTablesV1, type HistoryKeywordDraftScopeV1, type HistoryKeywordDraftReadV1 } from './keyword-drafts'

export const HISTORY_KEYWORD_CONTENT_FIELDS_V1 = { description: '条目内容', conceptNote: '创作方向建议', customTimeRange: '时间范围', location: '地点', aiBrainstorm: '风暴灵感' } as const
export type HistoryKeywordContentFieldV1 = keyof typeof HISTORY_KEYWORD_CONTENT_FIELDS_V1
export interface HistoryKeywordContentTargetV1 { draftId: string; fields: HistoryKeywordContentFieldV1[] }
export interface HistoryKeywordContentRequestV1 { mode: 'fill-empty' | 'rewrite'; targets: HistoryKeywordContentTargetV1[] }
export interface HistoryKeywordContentPatchV1 { draftId: string; values: Partial<Record<HistoryKeywordContentFieldV1, string>> }
export interface HistoryKeywordContentV1 { version: 1; patches: HistoryKeywordContentPatchV1[]; selectedTargets?: HistoryKeywordContentTargetV1[] }
export interface HistoryKeywordContentSnapshotV1 extends HistoryKeywordDraftScopeV1 { version: 1; request: HistoryKeywordContentRequestV1; baseline: HistoryKeywordDraftReadV1; baselineHash: string }
export interface AdoptHistoryKeywordContentInputV1 { target: 'agentEvents'; mode: 'add-many'; historyKeywordContent: HistoryKeywordContentSnapshotV1; data: HistoryKeywordContentV1 }
const resourceKind = () => REGISTRY_BY_NAME.get('historicalKeywords')!.resourceIdentity!.resourceKind
export const historyKeywordContentTransactionTablesV1 = () => [...historyKeywordDraftTransactionTablesV1(), db.historicalKeywords]
function target(value: unknown): HistoryKeywordContentTargetV1 {
  const row = historyAuthorRecordV1(value, ['draftId', 'fields'], { key: 'keywordContentTarget' })
  if (!isPortableResourceUidV1(row.draftId, resourceKind()) || row.draftId !== row.draftId.trim() || !Array.isArray(row.fields) || !row.fields.length
    || new Set(row.fields).size !== row.fields.length || row.fields.some(field => typeof field !== 'string' || !Object.prototype.hasOwnProperty.call(HISTORY_KEYWORD_CONTENT_FIELDS_V1, field))) throw new HistoryGuardErrorV1('contentTargetFields')
  return { draftId: row.draftId, fields: [...row.fields as HistoryKeywordContentFieldV1[]] }
}
export function parseHistoryKeywordContentRequestV1(value: unknown): HistoryKeywordContentRequestV1 {
  const row = historyAuthorRecordV1(value, ['mode', 'targets'], { key: 'keywordContentRequest' })
  if (!['fill-empty', 'rewrite'].includes(String(row.mode)) || !Array.isArray(row.targets) || !row.targets.length || row.targets.length > 1000) throw new HistoryGuardErrorV1('contentRequestTargets')
  const targets = row.targets.map(target)
  if (new Set(targets.map(row => row.draftId)).size !== targets.length) throw new HistoryGuardErrorV1('contentDuplicateTargets')
  return { mode: row.mode as HistoryKeywordContentRequestV1['mode'], targets }
}
export function copyHistoryKeywordContentV1(value: unknown, request: HistoryKeywordContentRequestV1, authorEdit = true): HistoryKeywordContentV1 {
  request = parseHistoryKeywordContentRequestV1(request)
  const root = historyAuthorRecordV1(value, ['version', 'patches', ...(authorEdit ? ['selectedTargets'] : [])], { key: 'keywordContentCandidate' })
  if (root.version !== 1 || !Array.isArray(root.patches) || !root.patches.length || root.patches.length > request.targets.length) throw new HistoryGuardErrorV1('contentCandidateVersion')
  const seen = new Set<string>()
  const patches = root.patches.map(value => {
    const row = historyAuthorRecordV1(value, ['draftId', 'values'], { key: 'singleKeywordCandidate' }), wanted = request.targets.find(item => item.draftId === row.draftId)
    if (!wanted || seen.has(wanted.draftId)) throw new HistoryGuardErrorV1('contentCandidateIdentity')
    const values = historyAuthorRecordV1(row.values, wanted.fields, { key: 'requestedFieldCandidate' }), fields = Object.keys(values)
    if (!fields.length || fields.some(field => typeof values[field] !== 'string' || !authorEdit && !(values[field] as string).trim())) throw new HistoryGuardErrorV1('contentCandidateFields')
    seen.add(wanted.draftId)
    return { draftId: wanted.draftId, values: { ...values } as HistoryKeywordContentPatchV1['values'] }
  })
  let selectedTargets: HistoryKeywordContentTargetV1[] | undefined
  if (root.selectedTargets !== undefined) {
    if (!Array.isArray(root.selectedTargets)) throw new HistoryGuardErrorV1('contentSelectionRequired')
    selectedTargets = root.selectedTargets.map(target)
    if (new Set(selectedTargets.map(row => row.draftId)).size !== selectedTargets.length || selectedTargets.some(row => { const patch = patches.find(item => item.draftId === row.draftId); return !patch || row.fields.some(field => !Object.prototype.hasOwnProperty.call(patch.values, field)) })) throw new HistoryGuardErrorV1('contentSelectedReturned')
  }
  return { version: 1, patches, ...(selectedTargets === undefined ? {} : { selectedTargets }) }
}
export function parseHistoryKeywordContentV1(raw: string, request: HistoryKeywordContentRequestV1, authorEdit = true) {
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new HistoryGuardErrorV1('contentCandidateJSON') }
  return copyHistoryKeywordContentV1(value, request, authorEdit)
}
export function parseHistoryKeywordContentSnapshotV1(value: unknown): HistoryKeywordContentSnapshotV1 {
  const row = historyAuthorRecordV1(value, ['version', 'scope', 'worldGroupId', 'request', 'baseline', 'baselineHash'], { key: 'keywordContentSnapshot' })
  const origin = historyAuthorOriginForScopeV1(copyHistoryAuthorScopeV1(row.scope)), selection = copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: row.worldGroupId })
  const baseline = historyAuthorRecordV1(row.baseline, ['revision', 'value'], { key: 'draftBaseline' })
  if (row.version !== 1 || selection.kind !== 'partition' || typeof row.baselineHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.baselineHash)
    || !Number.isSafeInteger(baseline.revision) || Number(baseline.revision) < 1) throw new HistoryGuardErrorV1('contentSnapshotBaseline')
  const request = parseHistoryKeywordContentRequestV1(row.request), drafts = copyHistoryKeywordDraftSetV1(baseline.value)
  for (const item of request.targets) {
    const draft = drafts.drafts.find(row => row.draftId === item.draftId)
    if (!draft || draft.deleted || !draft.keyword.trim() || request.mode === 'fill-empty' && item.fields.some(field => (draft[field] ?? '').trim())) throw new HistoryGuardErrorV1('contentFillEmptyProtection')
  }
  return { version: 1, scope: origin.scope, worldGroupId: selection.worldGroupId, request, baseline: { revision: Number(baseline.revision), value: drafts }, baselineHash: row.baselineHash }
}
async function assertNotFormal(snapshot: HistoryKeywordContentSnapshotV1) {
  const identity = REGISTRY_BY_NAME.get('historicalKeywords')!.resourceIdentity!.field
  const rows = await db.historicalKeywords.where('projectId').equals(snapshot.scope.projectId).toArray()
  if (rows.some(row => snapshot.request.targets.some(item => Reflect.get(row, identity) === item.draftId))) throw historyTaggedGuardErrorV1('contentDraftAlreadySaved', 'HistoryKeywordContent')
}
export async function readHistoryKeywordContentSnapshotV1(input: HistoryKeywordDraftScopeV1, request: HistoryKeywordContentRequestV1) {
  const baseline = await readHistoryKeywordDraftsV1(input)
  const snapshot = parseHistoryKeywordContentSnapshotV1({ version: 1, ...input, request, baseline, baselineHash: await hashCanonicalValue(baseline) })
  await assertNotFormal(snapshot)
  return snapshot
}
export async function assertHistoryKeywordContentFreshV1(value: HistoryKeywordContentSnapshotV1) {
  const snapshot = parseHistoryKeywordContentSnapshotV1(value), current = await readHistoryKeywordDraftsV1(snapshot)
  // Finish original IndexedDB reads before native crypto yields the Dexie zone.
  await assertNotFormal(snapshot)
  if (await hashCanonicalValue(snapshot.baseline) !== snapshot.baselineHash || await hashCanonicalValue(current) !== snapshot.baselineHash) throw historyTaggedGuardErrorV1('contentDraftChanged', 'HistoryKeywordContent')
}
export function assertHistoryKeywordContentSelectedV1(value: HistoryKeywordContentV1) {
  if (!value.selectedTargets?.length) throw new HistoryGuardErrorV1('contentDraftSelectionRequired')
}
export async function adoptHistoryKeywordContentV1(input: AdoptHistoryKeywordContentInputV1, owner?: { transaction: Transaction }): Promise<AdoptResult> {
  historyAuthorRecordV1(input, ['target', 'mode', 'historyKeywordContent', 'data'], { key: 'contentAdoption' })
  if (input.target !== 'agentEvents' || input.mode !== 'add-many' || !ADOPTION_EXTENSIONS.some(row => row.id === 'history-keyword-suggestions-v1' && row.target === 'agentEvents')) throw new HistoryGuardErrorV1('contentAdoptionTarget')
  const snapshot = parseHistoryKeywordContentSnapshotV1(input.historyKeywordContent), candidate = copyHistoryKeywordContentV1(input.data, snapshot.request)
  assertHistoryKeywordContentSelectedV1(candidate)
  const tables = historyKeywordContentTransactionTablesV1()
  const write = async () => {
    await Dexie.waitFor(assertHistoryKeywordContentFreshV1(snapshot))
    const value = copyHistoryKeywordDraftSetV1(snapshot.baseline.value)
    for (const selected of candidate.selectedTargets!) {
      const draft = value.drafts.find(row => row.draftId === selected.draftId)!, patch = candidate.patches.find(row => row.draftId === selected.draftId)!
      for (const field of selected.fields) draft[field] = patch.values[field]!
    }
    const saved = await saveHistoryKeywordDraftsV1({ ...snapshot, expectedRevision: snapshot.baseline.revision, value })
    return { written: [{ id: saved.revision!, fields: ['content'] }], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }
  }
  if (owner) {
    if (Dexie.currentTransaction !== owner.transaction || owner.transaction.db !== db || !owner.transaction.active || owner.transaction.mode !== 'readwrite' || tables.some(table => !owner.transaction.storeNames.includes(table.name))) throw new HistoryGuardErrorV1('contentWriteTransaction')
    return write()
  }
  return db.transaction('rw', tables, write)
}
export async function historyKeywordContentMatchesDraftsV1(value: HistoryKeywordContentSnapshotV1, data: HistoryKeywordContentV1) {
  const snapshot = parseHistoryKeywordContentSnapshotV1(value), candidate = copyHistoryKeywordContentV1(data, snapshot.request), current = await readHistoryKeywordDraftsV1(snapshot)
  if (!candidate.selectedTargets?.length) return false
  return candidate.selectedTargets.every(selected => { const draft = current.value.drafts.find(row => row.draftId === selected.draftId), patch = candidate.patches.find(row => row.draftId === selected.draftId)!; return draft && !draft.deleted && selected.fields.every(field => draft[field] === patch.values[field]) })
}
