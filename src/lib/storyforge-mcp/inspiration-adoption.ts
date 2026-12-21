import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { readInspirationWorkspaceV1 } from '../../stores/inspiration-workspace'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { parseReverseMultiWorldOutput, parseReverseOutput } from '../ai/inspiration-reverse'
import { db } from '../db/schema'
import { commitInspirationAdoptionV1, validateInspirationAdoptionV1 } from '../inspiration/adopt-result'
import { parseInspirationVersions } from '../inspiration/workspace'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkContentRevisionRowInTransactionV1, readOwnedRows, readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpInspirationOwner, inspirationMcpPath, type McpInspirationApproval } from './inspiration'

type Owner = WorkspaceOwnershipResolution
type Apply = McpToolArguments['storyforge_work_inspiration_version_apply']
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_8ef52190d9e9705d52e6156c', 'The original accepted version, native targets or active Work changed.'))

async function readTargets(owner: Owner, selection: Apply['selection'], transaction?: Transaction) {
  const scoped = <T = Record<string, unknown>>(table: string, domain: 'work' | 'world') => transaction
    ? readWorkContentRevisionRowsInTransactionV1<T>(transaction, owner.scope, table, { owner: domain })
    : readOwnedRows<T>(owner.scope, table, { owner: domain })
  const multiWorld = selection.kind === 'multiworld'
  const [groups, worldviews, histories, storyCores, characters] = await Promise.all([
    multiWorld ? scoped('worldGroups', 'world') : [],
    multiWorld || selection.worldview ? scoped('worldviews', 'world') : [],
    multiWorld || selection.worldview ? scoped('histories', 'world') : [],
    multiWorld || selection.storyCore ? scoped('storyCores', 'work') : [],
    multiWorld || selection.characterIndexes.length ? scoped('characters', 'world') : [],
  ])
  return { groups, worldviews, histories, storyCores, characters }
}

async function adoptionPlan(owner: Owner, input: Apply, transaction?: Transaction) {
  assertMcpInspirationOwner(owner)
  const [workspace, targets] = await Promise.all([readInspirationWorkspaceV1(owner.scope, transaction), readTargets(owner, input.selection, transaction)])
  const version = parseInspirationVersions(workspace?.versions).find(item => item.id === input.versionId)
  if (!version) throw mcpUnavailable()
  const { selection } = input
  if (hash(version) !== input.versionHash || version.mode !== selection.kind || (selection.kind === 'multiworld') !== Boolean(owner.project.enableMultiWorld)) throw changed()
  const multi = selection.kind === 'multiworld' ? parseReverseMultiWorldOutput(version.resultJson) : null
  const single = selection.kind === 'single' ? parseReverseOutput(version.resultJson) : null
  const adoption = selection.kind === 'multiworld' && multi ? { ...selection, result: multi }
    : selection.kind === 'single' && single ? { ...selection, result: single } : undefined
  if (!adoption) throw mcpUnavailable()
  try { validateInspirationAdoptionV1(adoption) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_1baaf494525f9f039c23db0e', 'The selected reverse-generation material is invalid.')) }
  return { adoption, version, targets, approvalHash: hash({ scope: owner.scope, version, selection, targets }) }
}

export async function previewMcpInspirationAdoption(owner: Owner, input: Apply) {
  const plan = await adoptionPlan(owner, input)
  const { adoption } = plan
  const proposal = adoption.kind === 'multiworld' ? adoption.result : {
    ...(adoption.worldview && { worldview: adoption.result.worldview, history: adoption.result.history }),
    ...(adoption.storyCore && { storyCore: adoption.result.storyCore }),
    characters: adoption.characterIndexes.map(index => adoption.result.characters[index]),
  }
  const review: McpInspirationApproval = { title: owner.work.title, action: 'apply', mode: adoption.kind,
    originalText: JSON.stringify(plan.targets, null, 2), proposedText: JSON.stringify(proposal, null, 2) }
  return { ...plan, review }
}

export async function recoverMcpInspirationAdoption(owner: Owner, operationId: string) {
  assertMcpInspirationOwner(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const version = proof?.receipt.inspirationVersionAdoption
  return version && { ...version, postStateHash: proof.receipt.postStateHash, path: inspirationMcpPath(owner) }
}

export async function applyMcpInspirationVersion(owner: Owner, auth: McpAuthorization, input: Apply, operationId: string, approved: string | undefined) {
  const plan = await adoptionPlan(owner, input)
  if (plan.approvalHash !== approved) throw changed()
  const { scope } = owner
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_85b43a89b018b6135f49d27b'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await commitInspirationAdoptionV1(scope, plan.adoption, {
    tables: [db.snapshots, db.inspirationWorkspaces],
    async assertBeforeWrite(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await adoptionPlan(owner, input, transaction)).approvalHash !== approved) throw changed()
    },
    async recordWrite(records, transaction) {
      const actual = await Promise.all(records.map(async record => {
        const row = await transaction.table(record.table).get(record.id)
        if (!row || !await assertWorkContentRevisionRowInTransactionV1(transaction, scope, record.table, row,
          { owner: record.table === 'storyCores' ? 'work' : 'world' })) throw new ProjectCopyError('/source_3d61704e9c2c502d3b6db6c3', 'The native inspiration adoption could not be read back in its original scope.')
        return { ...record, row }
      }))
      const proof = { versionId: input.versionId, versionHash: input.versionHash, mode: plan.adoption.kind, records }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: records.length, changeCount: records.length,
        postStateHash: hash({ ...proof, actual }), inspirationVersionAdoption: proof }, transaction)
    },
  })
  const result = await recoverMcpInspirationAdoption(owner, operationId)
  if (!result) throw new ProjectCopyError('/source_bcb6be664bd74d3d0376a567', 'The native inspiration adoption receipt could not be verified.')
  return result
}
