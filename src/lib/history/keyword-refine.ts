import { HistoryGuardErrorV1, historyTaggedGuardErrorV1 } from './guard-errors'
import { copyHistoryAuthorScopeV1, historyAuthorOriginForScopeV1 } from '../types/history'
import type { HistoryAuthorScopeV1 } from '../types/history'
import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { historyAuthorRecordV1, copyHistoryAuthorSelectionV1, type HistoricalKeyword } from '../types/history'
import { hashCanonicalValue } from '../agent/run/hash'
import { scopeTransactionTables } from '../workspace/scope'
import { assertHistoryAuthorScopeV1 } from './authoring-scope'
import { resolveHistoryWorkAuthorScopeV1 } from '../workspace/ownership'
import { HISTORY_KEYWORD_CONTENT_FIELDS_V1, type HistoryKeywordContentFieldV1 } from './keyword-content'

import type { AdoptResult } from '../registry/types'

export interface HistoryKeywordRefineRequestV1 { keywordId: number; fields: HistoryKeywordContentFieldV1[]; mode: 'expand' | 'rewrite' | 'polish' }
type OwnedHistoricalKeywordV1 = HistoricalKeyword & { worldId: number; workId?: number }
export interface HistoryKeywordRefineSnapshotV1 { version: 1; scope: HistoryAuthorScopeV1; worldGroupId: number | null; request: HistoryKeywordRefineRequestV1; baseline: OwnedHistoricalKeywordV1; baselineHash: string }
export interface HistoryKeywordRefineCandidateV1 { version: 1; values: Partial<Record<HistoryKeywordContentFieldV1, string>>; selectedFields?: HistoryKeywordContentFieldV1[] }
export interface AdoptHistoryKeywordRefineInputV1 { target: 'historicalKeywords'; mode: 'replace'; historyKeywordRefine: HistoryKeywordRefineSnapshotV1; data: HistoryKeywordRefineCandidateV1 }
export const historyKeywordRefineTransactionTablesV1 = () => scopeTransactionTables(db.worldGroups, db.historicalKeywords)
function fields(value: unknown): HistoryKeywordContentFieldV1[] {
  if (!Array.isArray(value) || !value.length || new Set(value).size !== value.length || value.some(field => typeof field !== 'string' || !Object.prototype.hasOwnProperty.call(HISTORY_KEYWORD_CONTENT_FIELDS_V1, field))) throw new HistoryGuardErrorV1('refineFieldsRequired')
  return [...value] as HistoryKeywordContentFieldV1[]
}
export function parseHistoryKeywordRefineRequestV1(value: unknown): HistoryKeywordRefineRequestV1 {
  const row = historyAuthorRecordV1(value, ['keywordId', 'fields', 'mode'], { key: 'savedKeywordRefineRequest' })
  if (!Number.isSafeInteger(row.keywordId) || Number(row.keywordId) < 1 || !['expand', 'rewrite', 'polish'].includes(String(row.mode))) throw new HistoryGuardErrorV1('refineOriginalRequest')
  return { keywordId: Number(row.keywordId), fields: fields(row.fields), mode: row.mode as HistoryKeywordRefineRequestV1['mode'] }
}
export function parseHistoryKeywordRefineSnapshotV1(value: unknown): HistoryKeywordRefineSnapshotV1 {
  const row = historyAuthorRecordV1(value, ['version', 'scope', 'worldGroupId', 'request', 'baseline', 'baselineHash'], { key: 'savedKeywordSnapshot' })
  const origin = historyAuthorOriginForScopeV1(copyHistoryAuthorScopeV1(row.scope)), selection = copyHistoryAuthorSelectionV1({ kind: 'partition', worldGroupId: row.worldGroupId })
  const request = parseHistoryKeywordRefineRequestV1(row.request)
  if (selection.kind !== 'partition' || row.version !== 1 || typeof row.baselineHash !== 'string' || !/^[a-f0-9]{64}$/.test(row.baselineHash)
    || !row.baseline || typeof row.baseline !== 'object' || Array.isArray(row.baseline)) throw new HistoryGuardErrorV1('refineSnapshotInvalid')
  const baseline = structuredClone(row.baseline) as OwnedHistoricalKeywordV1
  if (baseline.id !== request.keywordId || baseline.projectId !== origin.scope.projectId || baseline.worldId !== origin.scope.worldId || baseline.workId != null
    || (baseline.worldGroupId ?? null) !== selection.worldGroupId || typeof baseline.keyword !== 'string'
    || request.fields.some(field => baseline[field] !== undefined && typeof baseline[field] !== 'string')) throw new HistoryGuardErrorV1('refineSnapshotOwner')
  return { version: 1, scope: origin.scope, worldGroupId: selection.worldGroupId, request, baseline, baselineHash: row.baselineHash }
}
export function parseHistoryKeywordRefineCandidateV1(raw: string, request: HistoryKeywordRefineRequestV1, authorEdit = true): HistoryKeywordRefineCandidateV1 {
  request = parseHistoryKeywordRefineRequestV1(request)
  let value: unknown
  try { value = JSON.parse(raw) } catch { throw new HistoryGuardErrorV1('refineCandidateJSON') }
  const row = historyAuthorRecordV1(value, ['version', 'values', ...(authorEdit ? ['selectedFields'] : [])], { key: 'savedKeywordCandidate' })
  const values = historyAuthorRecordV1(row.values, request.fields, { key: 'selectedFieldCandidate' })
  if (row.version !== 1 || !Object.keys(values).length || Object.values(values).some(value => typeof value !== 'string' || !authorEdit && !value.trim())) throw new HistoryGuardErrorV1('refineCandidateFields')
  const selected = row.selectedFields === undefined ? undefined : Array.isArray(row.selectedFields) && !row.selectedFields.length ? [] : fields(row.selectedFields)
  if (selected?.some(field => !Object.prototype.hasOwnProperty.call(values, field))) throw new HistoryGuardErrorV1('refineSelectedReturned')
  return { version: 1, values: { ...values } as HistoryKeywordRefineCandidateV1['values'], ...(selected === undefined ? {} : { selectedFields: selected }) }
}
export async function readHistoryKeywordRefineSourceV1(scope: HistoryAuthorScopeV1, worldGroupId: number | null, keywordId: number, transaction?: Transaction) {
  if (scope.workId !== undefined) await resolveHistoryWorkAuthorScopeV1({ ...scope, workId: scope.workId }, transaction)
  await assertHistoryAuthorScopeV1(scope, worldGroupId, transaction)
  if (worldGroupId !== null) {
    const group = await (transaction?.table(db.worldGroups.name) ?? db.worldGroups).get(worldGroupId)
    if (group?.projectId !== scope.projectId || group.worldId !== scope.worldId) throw new HistoryGuardErrorV1('refinePartitionChanged')
  }
  const row = await (transaction?.table(db.historicalKeywords.name) ?? db.historicalKeywords).get(keywordId) as OwnedHistoricalKeywordV1 | undefined
  if (!row || row.projectId !== scope.projectId || row.worldId !== scope.worldId || row.workId != null || (row.worldGroupId ?? null) !== worldGroupId) throw new HistoryGuardErrorV1('refineOriginalMissing')
  return row
}
export async function readHistoryKeywordRefineSnapshotV1(input: { scope: HistoryAuthorScopeV1; worldGroupId: number | null }, request: HistoryKeywordRefineRequestV1) {
  input = { ...input, scope: { ...input.scope } }; request = parseHistoryKeywordRefineRequestV1(request)
  const baseline = await readHistoryKeywordRefineSourceV1(input.scope, input.worldGroupId, request.keywordId)
  return parseHistoryKeywordRefineSnapshotV1({ version: 1, ...input, request, baseline, baselineHash: await hashCanonicalValue(baseline) })
}
export async function assertHistoryKeywordRefineFreshV1(value: HistoryKeywordRefineSnapshotV1, transaction?: Transaction) {
  const snapshot = parseHistoryKeywordRefineSnapshotV1(value)
  const current = await readHistoryKeywordRefineSourceV1(snapshot.scope, snapshot.worldGroupId, snapshot.request.keywordId, transaction)
  // Complete native reads before hashing; callers bridge crypto in the original transaction.
  if (await hashCanonicalValue(snapshot.baseline) !== snapshot.baselineHash || await hashCanonicalValue(current) !== snapshot.baselineHash) throw historyTaggedGuardErrorV1('refineOriginalChanged', 'HistoryKeywordRefine')
}
export function assertHistoryKeywordRefineSelectedV1(candidate: HistoryKeywordRefineCandidateV1) {
  if (!candidate.selectedFields?.length) throw new HistoryGuardErrorV1('refineSelectionRequired')
}
export async function adoptHistoryKeywordRefineV1(input: AdoptHistoryKeywordRefineInputV1, owner?: { transaction: Transaction }): Promise<AdoptResult> {
  historyAuthorRecordV1(input, ['target', 'mode', 'historyKeywordRefine', 'data'], { key: 'savedKeywordAdoption' })
  if (input.target !== 'historicalKeywords' || input.mode !== 'replace') throw new HistoryGuardErrorV1('refineAdoptionTarget')
  const snapshot = parseHistoryKeywordRefineSnapshotV1(input.historyKeywordRefine), candidate = parseHistoryKeywordRefineCandidateV1(JSON.stringify(input.data), snapshot.request)
  assertHistoryKeywordRefineSelectedV1(candidate)
  const tables = historyKeywordRefineTransactionTablesV1()
  if (owner && (Dexie.currentTransaction !== owner.transaction || owner.transaction.db !== db || !owner.transaction.active || owner.transaction.mode !== 'readwrite' || tables.some(table => !owner.transaction.storeNames.includes(table.name)))) throw new HistoryGuardErrorV1('refineWriteTransaction')
  const write = async () => {
    const transaction = owner?.transaction ?? Dexie.currentTransaction!
    await Dexie.waitFor(assertHistoryKeywordRefineFreshV1(snapshot, transaction))
    const patch = Object.fromEntries(candidate.selectedFields!.map(field => [field, candidate.values[field]]))
    await transaction.table(db.historicalKeywords.name).update(snapshot.request.keywordId, { ...patch, updatedAt: Date.now() })
    return { written: [{ id: snapshot.request.keywordId, fields: candidate.selectedFields! }], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }
  }
  return owner ? write() : db.transaction('rw', tables, write)
}
export async function historyKeywordRefineMatchesBusinessV1(snapshot: HistoryKeywordRefineSnapshotV1, candidate: HistoryKeywordRefineCandidateV1) {
  snapshot = parseHistoryKeywordRefineSnapshotV1(snapshot)
  candidate = parseHistoryKeywordRefineCandidateV1(JSON.stringify(candidate), snapshot.request)
  const current = await readHistoryKeywordRefineSourceV1(snapshot.scope, snapshot.worldGroupId, snapshot.request.keywordId)
  return !!candidate.selectedFields?.length && candidate.selectedFields.every(field => current[field] === candidate.values[field])
}
