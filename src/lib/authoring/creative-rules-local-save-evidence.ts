import { OutlineRulesGuardErrorV1 } from './outline-rules-errors'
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
  if (data.projectId !== scope.projectId || !fields.length || fields.some(field => !editableFields.includes(field))) throw new OutlineRulesGuardErrorV1('ruleFormScope')
  for (const field of fields) {
    const value = data[field]
    if (field === 'systemFictionElements') { parseSystemFictionElementsV1(value); continue }
    if (typeof value !== 'string') throw new OutlineRulesGuardErrorV1('ruleFormFormat')
    if (field === 'narrativePOV' && !CREATIVE_RULE_POVS.has(value)) throw new OutlineRulesGuardErrorV1('ruleFormPerspective')
    if (field === 'prohibitions' || field === 'consistencyRules' || field === 'citedReferenceIds') {
      let entries: unknown
      try { entries = JSON.parse(value) } catch { throw new OutlineRulesGuardErrorV1('ruleFormList') }
      if (!Array.isArray(entries) || (field === 'citedReferenceIds'
        ? entries.some(id => !Number.isSafeInteger(id) || id <= 0) || new Set(entries).size !== entries.length
        : entries.some(item => typeof item !== 'string'))) throw new OutlineRulesGuardErrorV1('ruleFormList')
    }
  }
  return fields
}

export async function assertCreativeRulesFormExpectedV1(scope: WorkspaceScope, data: Record<string, unknown>, current: CreativeRules | null,
  proof: CreativeRulesFormSaveV1, transaction: Transaction) {
  await proof.authority.assertMayCommit(transaction)
  if (canonicalStringify(current) !== canonicalStringify(proof.expected)) throw new OutlineRulesGuardErrorV1('ruleFormChanged')
  if (typeof data.citedReferenceIds !== 'string') return
  const ids = JSON.parse(data.citedReferenceIds) as number[]
  const rows = await transaction.table<Reference, number>(db.references.name).bulkGet(ids)
  const existing = priorCreativeRuleReferencesV1(current)
  for (const row of rows) {
    if (!row || !await assertRecordInScope(scope, 'references', row, { owner: 'work' })
      || (row.analysisStatus !== 'done' && !existing.has(row.id!))) throw new OutlineRulesGuardErrorV1('ruleFormReference')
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
    || fields.some(field => canonicalStringify(row[field]) !== canonicalStringify(data[field]))) throw new OutlineRulesGuardErrorV1('ruleFormReadback')
  return row
}

/** Proof representation only; the original structured field remains an object in DB. */
export function creativeRuleProofValueV1(field: LocalSaveCreativeRuleFieldV1, value: unknown): string | undefined {
  if (value === undefined) return undefined
  if (field === 'systemFictionElements') return JSON.stringify(parseSystemFictionElementsV1(value))
  if (typeof value !== 'string') throw new OutlineRulesGuardErrorV1('ruleFieldFormat')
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
    || data[field] === undefined) throw new OutlineRulesGuardErrorV1('ruleSaveIdentity')
  return { expected, field, raw: creativeRuleProofValueV1(field, data[field])! }
}

export async function assertCreativeRuleSaveExpectedV1(row: CreativeRules | undefined, scope: WorkspaceScope, intent: LocalSaveIntentV1, transaction: Transaction) {
  const identity = intent.expected.identity
  if (identity.table !== 'creativeRules') throw new OutlineRulesGuardErrorV1('ruleSaveIdentity')
  const [project, work] = await Promise.all([
    transaction.table<Project, number>('projects').get(scope.projectId),
    transaction.table<Work, number>('works').get(scope.workId),
  ])
  if (project?.workspacePurpose !== 'independent-work' || work?.kind !== 'novel' || work.novelProfile !== 'long') {
    throw new OutlineRulesGuardErrorV1('ruleSaveProduct')
  }
  const { field } = identity, expected = intent.expected, value = creativeRuleProofValueV1(field, row?.[field])
  if ((row?.id ?? null) !== expected.recordId || (row?.ragDocumentId ?? null) !== expected.resourceUid
    || (row != null && Object.prototype.hasOwnProperty.call(row, field)) !== expected.present
    || value !== expected.value) throw new OutlineRulesGuardErrorV1('ruleChanged')
  if (await hashAdoptFieldValueV1(value) !== expected.valueHash) throw new OutlineRulesGuardErrorV1('rulePreimage')
}

export async function creativeRuleTextWitnessV1(row: CreativeRules | undefined, scope: WorkspaceScope,
  field: LocalSaveCreativeRuleFieldV1, source: LocalSaveWitnessV1['source']): Promise<LocalSaveWitnessV1> {
  const value = creativeRuleProofValueV1(field, row?.[field])
  if (row && (row.id == null || row.projectId !== scope.projectId || row.workId !== scope.workId
    || !isPortableResourceUidV1(row.ragDocumentId, 'creative-rules'))) throw new OutlineRulesGuardErrorV1('ruleRecordIdentity')
  return { version: 1, source, identity: { ...scope, table: 'creativeRules', field, worldGroupId: null },
    recordId: row?.id ?? null, resourceUid: row?.ragDocumentId ?? null,
    present: row != null && Object.prototype.hasOwnProperty.call(row, field), value,
    valueHash: await hashAdoptFieldValueV1(value), confirmedAt: Date.now() }
}

export async function readCreativeRuleSaveWitnessesV1(scope: WorkspaceScope) {
  const rows = await readOwnedRows<CreativeRules>(scope, 'creativeRules', { owner: 'work' })
  if (rows.length > 1) throw new OutlineRulesGuardErrorV1('ruleRecordUnique')
  const pairs = await Promise.all(([...LOCAL_SAVE_CREATIVE_RULE_FIELDS_V1, 'systemFictionElements'] as const).map(async field => {
    try { return [field, await creativeRuleTextWitnessV1(rows[0], scope, field, 'database-read')] }
    catch { return [field, undefined] }
  }))
  return Object.fromEntries(pairs) as Partial<Record<LocalSaveCreativeRuleFieldV1, LocalSaveWitnessV1>>
}
