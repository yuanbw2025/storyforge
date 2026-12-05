import type { Transaction } from 'dexie'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { hashAdoptFieldValueV1 } from '../registry/adopt'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import type { CreativeRules, Project, Reference, Work, WorkspaceScope } from '../types'
import { LOCAL_SAVE_CREATIVE_RULE_FIELDS_V1, type LocalSaveCreativeRuleFieldV1, type LocalSaveIntentV1, type LocalSaveWitnessV1 } from './local-save-evidence'
import { parseSystemFictionElementsV1 } from '../prose/system-fiction-contract'

const CREATIVE_RULE_POVS = new Set(['first-person', 'third-limited', 'third-omniscient', 'multi-pov'])
const editableFields = ['writingStyle', 'narrativePOV', 'atmosphere', 'prohibitions', 'consistencyRules',
  'specialRequirements', 'systemFictionElements', 'citedReferenceIds'] as const
type CreativeRulesFormField = typeof editableFields[number]

export interface CreativeRulesFormSaveV1 {
  kind: 'creative-rules-form-v1'
  expected: CreativeRules | null
  authority: {
    assertMayCommit: (transaction: Transaction) => Promise<void>
    record: (row: CreativeRules, fields: CreativeRulesFormField[], transaction: Transaction) => Promise<void>
  }
}

export function creativeRulesFormFieldsV1(data: Record<string, unknown>, scope: WorkspaceScope) {
  const fields = Object.keys(data).filter(field => field !== 'projectId') as CreativeRulesFormField[]
  if (data.projectId !== scope.projectId || !fields.length || fields.some(field => !editableFields.includes(field))) throw new Error('创作规则表单包含无效字段或作用域。')
  for (const field of fields) {
    const value = data[field]
    if (field === 'systemFictionElements') { parseSystemFictionElementsV1(value); continue }
    if (typeof value !== 'string') throw new Error('创作规则原文或列表格式无效。')
    if (field === 'narrativePOV' && !CREATIVE_RULE_POVS.has(value)) throw new Error('创作规则叙事视角无效。')
    if (field === 'prohibitions' || field === 'consistencyRules' || field === 'citedReferenceIds') {
      const entries: unknown = JSON.parse(value)
      if (!Array.isArray(entries) || (field === 'citedReferenceIds'
        ? entries.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(entries).size !== entries.length
        : entries.some(item => typeof item !== 'string'))) throw new Error('创作规则列表格式无效。')
    }
  }
  return fields
}

export async function assertCreativeRulesFormExpectedV1(scope: WorkspaceScope, data: Record<string, unknown>, current: CreativeRules | null,
  proof: CreativeRulesFormSaveV1, transaction: Transaction) {
  await proof.authority.assertMayCommit(transaction)
  if (canonicalStringify(current) !== canonicalStringify(proof.expected)) throw new Error('创作规则已有新版本，原输入已保留。')
  if (typeof data.citedReferenceIds !== 'string') return
  const ids = JSON.parse(data.citedReferenceIds) as number[]
  const rows = await transaction.table<Reference, number>(db.references.name).bulkGet(ids)
  const existing = priorCreativeRuleReferencesV1(current)
  for (const row of rows) {
    if (!row || !await assertRecordInScope(scope, 'references', row, { owner: 'work' })
      || (row.analysisStatus !== 'done' && !existing.has(row.id!))) throw new Error('所选参考资料不属于当前作品或尚未完成分析。')
  }
}

export function priorCreativeRuleReferencesV1(row: CreativeRules | null): Set<number> {
  try {
    const ids: unknown = JSON.parse(row?.citedReferenceIds ?? '[]')
    return new Set(Array.isArray(ids) ? ids.filter(id => Number.isSafeInteger(id)) : [])
  } catch { return new Set() }
}

export function assertCreativeRulesFormWrittenV1(row: CreativeRules | undefined, scope: WorkspaceScope, data: Record<string, unknown>,
  fields: CreativeRulesFormField[], expected: CreativeRules | null) {
  if (!row?.id || row.projectId !== scope.projectId || row.workId !== scope.workId || !isPortableResourceUidV1(row.ragDocumentId, 'creative-rules')
    || (expected && (row.id !== expected.id || row.ragDocumentId !== expected.ragDocumentId))
    || fields.some(field => canonicalStringify(row[field]) !== canonicalStringify(data[field]))) throw new Error('创作规则实际保存内容与所选字段不一致。')
  return row
}

/** Proof representation only; the original structured field remains an object in DB. */
export function creativeRuleProofValueV1(field: LocalSaveCreativeRuleFieldV1, value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (field === 'systemFictionElements') return JSON.stringify(parseSystemFictionElementsV1(value))
  if (typeof value !== 'string') throw new Error('创作规则字段格式异常，不能确认本机保存。')
  return value
}

export function creativeRuleSaveRequestV1(data: Record<string, unknown>, scope: WorkspaceScope, intent: LocalSaveIntentV1) {
  const expected = intent?.expected
  const identity = expected?.identity?.table === 'creativeRules' ? expected.identity : undefined
  const field = identity?.field
  if (intent?.kind !== 'natural-field-local-save-v1' || !identity || !field || ![...LOCAL_SAVE_CREATIVE_RULE_FIELDS_V1, 'systemFictionElements'].includes(field)
    || !intent.session || !Number.isSafeInteger(intent.generation) || intent.generation < 0 || expected.version !== 1
    || !['database-read', 'committed-write'].includes(expected.source) || identity.worldGroupId !== null
    || identity.projectId !== scope.projectId || identity.worldId !== scope.worldId || identity.workId !== scope.workId
    || data.projectId !== scope.projectId || Object.keys(data).some(key => !['projectId', field].includes(key))
    || data[field] === undefined) throw new Error('本机保存字段或作用域凭据无效。')
  return { expected, field, raw: creativeRuleProofValueV1(field, data[field])! }
}

export async function assertCreativeRuleSaveExpectedV1(row: CreativeRules | undefined, scope: WorkspaceScope, intent: LocalSaveIntentV1, transaction: Transaction) {
  const identity = intent.expected.identity
  if (identity.table !== 'creativeRules') throw new Error('本机保存字段或作用域凭据无效。')
  const [project, work] = await Promise.all([
    transaction.table<Project, number>('projects').get(scope.projectId),
    transaction.table<Work, number>('works').get(scope.workId),
  ])
  if (project?.workspacePurpose !== 'independent-work' || work?.kind !== 'novel' || work.novelProfile !== 'long') {
    throw new Error('本机保存确认仅开放独立长篇。')
  }
  const { field } = identity, expected = intent.expected, value = creativeRuleProofValueV1(field, row?.[field])
  if ((row?.id ?? null) !== expected.recordId || (row?.ragDocumentId ?? null) !== expected.resourceUid
    || (row != null && Object.prototype.hasOwnProperty.call(row, field)) !== expected.present
    || value !== expected.value) throw new Error('此字段已被修改或记录已变化，已保留草稿；请核对后重新读取。')
  if (await hashAdoptFieldValueV1(value) !== expected.valueHash) throw new Error('字段预像已变化，已保留草稿。')
}

export async function creativeRuleTextWitnessV1(row: CreativeRules | undefined, scope: WorkspaceScope,
  field: LocalSaveCreativeRuleFieldV1, source: LocalSaveWitnessV1['source']): Promise<LocalSaveWitnessV1> {
  const value = creativeRuleProofValueV1(field, row?.[field])
  if (row && (row.id == null || row.projectId !== scope.projectId || row.workId !== scope.workId
    || !isPortableResourceUidV1(row.ragDocumentId, 'creative-rules'))) throw new Error('创作规则记录身份不完整，不能确认本机保存。')
  return { version: 1, source, identity: { ...scope, table: 'creativeRules', field, worldGroupId: null },
    recordId: row?.id ?? null, resourceUid: row?.ragDocumentId ?? null,
    present: row != null && Object.prototype.hasOwnProperty.call(row, field), value,
    valueHash: await hashAdoptFieldValueV1(value), confirmedAt: Date.now() }
}

export async function readCreativeRuleSaveWitnessesV1(scope: WorkspaceScope) {
  const rows = await readOwnedRows<CreativeRules>(scope, 'creativeRules', { owner: 'work' })
  if (rows.length > 1) throw new Error('创作规则记录不唯一，不能确认本机保存。')
  const pairs = await Promise.all(([...LOCAL_SAVE_CREATIVE_RULE_FIELDS_V1, 'systemFictionElements'] as const).map(async field => {
    try { return [field, await creativeRuleTextWitnessV1(rows[0], scope, field, 'database-read')] }
    catch { return [field, undefined] }
  }))
  return Object.fromEntries(pairs) as Partial<Record<LocalSaveCreativeRuleFieldV1, LocalSaveWitnessV1>>
}
