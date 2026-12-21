import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { commitAuthorFactDecision, listFacts, type FactDecisionAuthority } from '../fact-ledger/fact-ledger'
import { isCanonFactV1 } from '../fact-ledger/canon-eligibility'
import { checkSettingAssertionClashes } from '../fact-ledger/setting-assertions'
import { getFactPredicate } from '../registry/fact-predicate-registry'
import type { TemporalFact } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_fact_list']
type Read = Pick<McpToolArguments['storyforge_fact_read'], 'factId' | 'expectedRevision'>
type Decide = McpToolArguments['storyforge_fact_decide']

async function factMetadata(fact: TemporalFact) {
  return { factId: fact.id, subject: fact.subjectName, predicate: fact.predicate, kind: fact.factKind, status: fact.status, locked: fact.locked,
    sourceChapterId: fact.sourceChapterId, validFromChapterId: fact.validFromChapterId, validToChapterId: fact.validToChapterId,
    supersedesFactId: fact.supersedesFactId, expectedRevision: await hashCanonicalValue(fact) }
}

export async function listMcpFacts(owner: Owner, args: List) {
  const all = await listFacts(owner.scope, args.status)
  const rows = all.filter((fact): fact is TemporalFact & { id: number } => fact.id !== undefined)
    .sort((a, b) => a.id - b.id)
  if (args.afterFactId !== undefined && !rows.some(fact => fact.id === args.afterFactId)) throw mcpUnavailable()
  const matching = rows.filter(fact => args.afterFactId === undefined || fact.id > args.afterFactId)
  const current = matching.slice(0, 40)
  const nextAfterFactId = matching.length > current.length ? current[current.length - 1].id : null
  return { facts: await Promise.all(current.map(factMetadata)), nextAfterFactId }
}

export async function readMcpFact(owner: Owner, args: Read) {
  const fact = await db.temporalFacts.get(args.factId)
  if (!fact || !await assertRecordInScope(owner.scope, 'temporalFacts', fact, { owner: 'work' })) throw mcpUnavailable()
  const metadata = await factMetadata(fact)
  if (metadata.expectedRevision !== args.expectedRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_ddc9c8205b514e6ea78b8856', 'Read the saved revision of this native fact.'))
  return { fact, metadata }
}

export async function previewMcpFactDecision(owner: Owner, args: Decide) {
  const { fact, metadata } = await readMcpFact(owner, args)
  if (!['candidate', 'stale', 'source-missing', 'invalid-range'].includes(fact.status) || (args.decision === 'reject' && fact.locked)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_47c54a6a152bd41471fc654e', 'This native fact is settled or locked.'))
  }
  const constitution = getFactPredicate(fact.predicate)?.constitution
  if (args.decision === 'replace-constitution' && !constitution) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c6af67bf5ce3902390bbcbd9', 'Select a native constitution candidate for this action.'))
  const conflicts = constitution && args.decision !== 'reject'
    ? checkSettingAssertionClashes(fact, (await listFacts(owner.scope, 'confirmed')).filter(isCanonFactV1)).map(row => row.confirmed) : []
  if (args.decision === 'replace-constitution' && (!conflicts.length || conflicts.some(row => row.locked))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_700dd728cd4bde98d91b9e03', 'The native constitution has no replaceable conflict or includes a locked fact.'))
  }
  return { fact, metadata, conflicts, approvalHash: await hashCanonicalValue({ fact, conflicts }) }
}

export async function recoverMcpFactDecision(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const decision = proof?.receipt.factDecision
  if (!proof || !decision) return undefined
  const applied = ['confirmed', 'superseded', 'rejected'].includes(decision.savedStatus)
  return { state: applied ? 'committed' as const : 'conflict' as const, result: { ...decision, snapshotId: proof.snapshotId,
    postStateHash: proof.receipt.postStateHash } }
}

export async function decideMcpFact(owner: Owner, auth: McpAuthorization, args: Decide, operationId: string, approvalHash: string) {
  const reviewed = await previewMcpFactDecision(owner, args)
  if (reviewed.approvalHash !== approvalHash) throw new McpActionError('conflict', new ProjectCopyText('/source_0da7c9711577cb5fccc510df', 'The approved fact or constitution conflicts changed.'))
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_f07e6e391d4c0a22041e6cff'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  const authority: FactDecisionAuthority = { scope: owner.scope, original: reviewed.fact, expectedConflicts: reviewed.conflicts,
    assertCommitAuthority, recordDecision: async (fact, affectedFactIds) => {
      const savedRevision = await Dexie.waitFor(hashCanonicalValue(fact))
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: affectedFactIds.length, changeCount: 1, postStateHash: savedRevision,
        factDecision: { factId: args.factId, decision: args.decision, savedStatus: fact.status, savedRevision, affectedFactIds },
      })
    } }
  const answer = await commitAuthorFactDecision(args.factId, args.decision, authority)
  if (answer && !answer.confirmed) {
    const saved = await recoverMcpFactDecision(owner, operationId)
    if (saved) return saved
    return { state: 'conflict' as const, result: { factId: args.factId, reason: answer.reason ?? 'constitution-clash',
      conflicts: await Promise.all(answer.clashes.map(clash => factMetadata(clash.confirmed))) } }
  }
  const proof = await recoverMcpFactDecision(owner, operationId)
  if (!proof || proof.result.snapshotId !== snapshotId) throw new McpActionError('conflict', new ProjectCopyText('/source_aa88b272d16b6c3e7e5f64e1', 'The native fact was not changed at the approved revision.'))
  return proof
}
