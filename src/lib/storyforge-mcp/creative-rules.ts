import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath } from '../../components/world-engine/navigation'
import { useBackupStore } from '../../stores/backup'
import { useCreativeRulesStore } from '../../stores/project-singletons'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { creativeRulesFormFieldsV1, priorCreativeRuleReferencesV1 } from '../authoring/creative-rules-local-save-evidence'
import { workPath } from '../home/catalog'
import { parseSystemFictionElementsV1 } from '../prose/system-fiction-contract'
import type { CreativeRules, Reference } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Write = McpToolArguments['storyforge_work_creative_rules_write']
type Read = McpToolArguments['storyforge_work_creative_rules_read']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8ae7d0ab8b0e138e1c960a5c', 'The current Work creative rules changed. Read the saved revision again.'))
export const creativeRulesMcpPath = (owner: Owner) => owner.project.workspacePurpose === 'world-engine' ? worldModulePath(owner.scope.projectId, 'rules') : workPath(owner, 'rules')

export function assertMcpCreativeRulesOwner(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

export interface McpCreativeRulesApproval {
  title: string
  action: 'read' | 'write' | 'generate' | 'candidate' | 'response' | 'revise' | 'adopt' | 'reject'
  before?: object
  after?: object
  recordId: number | null
  originalText?: string
  proposedText?: string
}

export async function readMcpCreativeRules(owner: Owner) {
  assertMcpCreativeRulesOwner(owner)
  const rows = await readOwnedRows<CreativeRules>(owner.scope, 'creativeRules', { owner: 'work' })
  if (rows.length > 1) throw new McpActionError('conflict', new ProjectCopyText('/source_29fbf3ad3e2970c89773228d', 'The active Work has multiple native creative rules records.'))
  const record = rows[0] ?? null
  return { record, expectedRevision: hash(record) }
}

async function ownedReferences(owner: Owner) {
  return readOwnedRows<Reference>(owner.scope, 'references', { owner: 'work' })
}

export async function describeMcpCreativeRules(owner: Owner) {
  const { record, expectedRevision } = await readMcpCreativeRules(owner)
  const references = await ownedReferences(owner)
  return { recordId: record?.id ?? null, expectedRevision, workId: owner.scope.workId, path: creativeRulesMcpPath(owner),
    references: references.filter(row => row.analysisStatus === 'done').map(({ id, title }) => ({ id, title })),
    ...(record?.systemFictionElements && { systemFictionEnabled: record.systemFictionElements.enabled }) }
}

export async function prepareMcpCreativeRulesRead(owner: Owner, input: Read) {
  const { record, expectedRevision } = await readMcpCreativeRules(owner)
  if (!record) throw mcpUnavailable()
  if (input.expectedRevision !== expectedRevision) throw changed()
  const review: McpCreativeRulesApproval = { title: owner.work.title, action: 'read', before: record, recordId: record.id ?? null }
  return { review, content: JSON.stringify(record, null, 2) }
}

export async function prepareMcpCreativeRulesWrite(owner: Owner, input: Write) {
  const { record, expectedRevision } = await readMcpCreativeRules(owner)
  if (input.expectedRevision !== expectedRevision) throw changed()
  const { prohibitions, consistencyRules, citedReferenceIds, systemFictionElements, ...text } = input.patch
  const patch = { ...text, ...(prohibitions !== undefined && { prohibitions: JSON.stringify(prohibitions) }),
    ...(consistencyRules !== undefined && { consistencyRules: JSON.stringify(consistencyRules) }),
    ...(citedReferenceIds !== undefined && { citedReferenceIds: JSON.stringify(citedReferenceIds) }),
    ...(systemFictionElements !== undefined && { systemFictionElements: parseSystemFictionElementsV1(systemFictionElements) }) }
  const data = { projectId: owner.scope.projectId, ...patch }
  let fields: ReturnType<typeof creativeRulesFormFieldsV1>
  try { fields = creativeRulesFormFieldsV1(data, owner.scope) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_30286927321958ebca4e868f', 'Select valid author text, rule fields and unique reference IDs.')) }
  if (citedReferenceIds?.length) {
    const existing = priorCreativeRuleReferencesV1(record)
    const valid = new Set((await ownedReferences(owner)).filter(reference => reference.analysisStatus === 'done' || existing.has(reference.id!)).map(reference => reference.id))
    if (citedReferenceIds.some(id => !valid.has(id))) throw mcpUnavailable()
  }
  const before = Object.fromEntries(fields.map(field => [field, record?.[field]]))
  const review: McpCreativeRulesApproval = { title: owner.work.title, action: 'write', before, after: input.patch, recordId: record?.id ?? null }
  return { review, data, record, fields, unchanged: fields.every(field => hash(record?.[field]) === hash(patch[field])) }
}

export async function recoverMcpCreativeRulesWrite(owner: Owner, operationId: string) {
  assertMcpCreativeRulesOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  return proof?.receipt.creativeRulesChange && { ...proof.receipt.creativeRulesChange, changed: true, path: creativeRulesMcpPath(owner) }
}

export async function writeMcpCreativeRules(owner: Owner, auth: McpAuthorization, input: Write, operationId: string) {
  const { record, data, fields, unchanged } = await prepareMcpCreativeRulesWrite(owner, input)
  if (unchanged) return { recordId: record?.id ?? null, fields, expectedRevision: input.expectedRevision, changed: false, path: creativeRulesMcpPath(owner) }
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_b5e0867e59e15e25bcf02574'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await useCreativeRulesStore.getState().save(data, scope, { kind: 'creative-rules-form-v1', expected: record, authority: {
    async assertMayCommit(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
    },
    async record(row, fields, transaction) {
      const expectedRevision = hash(row)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: fields.length,
        postStateHash: expectedRevision, creativeRulesChange: { recordId: row.id!, fields, expectedRevision } }, transaction)
    },
  } })
  const result = await recoverMcpCreativeRulesWrite(owner, operationId)
  if (!result) throw new ProjectCopyError('/source_92718416eb138ef288251c02', 'The native creative rules receipt could not be verified.')
  return result
}
