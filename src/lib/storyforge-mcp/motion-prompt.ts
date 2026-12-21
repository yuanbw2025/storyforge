import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie, { type Transaction } from 'dexie'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { motionInstructionDraftKeyV1, motionPromptHistoryKeyV1, readMotionAuthorDraft,
  readMotionPromptHistoryV1, writeMotionAuthorDraftV1 } from '../motion-drama/author-drafts'
import { deleteMotionDramaPromptOverrideV1, listMotionDramaPromptOverridesV1, motionDramaPromptTransactionTablesV1,
  resolveMotionDramaPromptV1, saveMotionDramaPromptOverrideV1 } from '../motion-drama/prompts'
import { requireMotionDramaRootsV1 } from '../motion-drama/service'
import type { MotionDramaPromptPackV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpMotionRevision } from './motion'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_motion_prompt_read']
type Edit = McpToolArguments['storyforge_motion_prompt_edit']

const conflict = (message: string | ProjectCopyFragment) => new McpActionError('conflict', message)

function promptTables() {
  return scopeTransactionTables(...motionDramaPromptTransactionTablesV1(true), db.adaptationProjects, db.snapshots)
}

async function readNativePrompt(owner: Owner, args: Read, transaction: Transaction) {
  const roots = await requireMotionDramaRootsV1(owner.scope, false, transaction)
  assertMcpMotionRevision(roots, args)
  const { scope } = owner
  const { stage, overrideScope, episodeNumber } = args
  const instructionKey = motionInstructionDraftKeyV1(stage, episodeNumber)
  const [resolved, overrides, history, authorInstruction, packs] = await Promise.all([
    resolveMotionDramaPromptV1(scope, stage, episodeNumber, transaction), listMotionDramaPromptOverridesV1(scope, transaction),
    readMotionPromptHistoryV1(scope, motionPromptHistoryKeyV1(stage, overrideScope, episodeNumber), transaction),
    readMotionAuthorDraft(scope, instructionKey, transaction),
    transaction.table<MotionDramaPromptPackV1, number>(db.motionDramaPromptPacks.name).where('workId').equals(scope.workId)
      .filter(row => overrideScope === 'work' || row.episodeNumber === episodeNumber).toArray(),
  ])
  const override = overrides.find(row => row.stage === stage && row.scope === overrideScope
    && row.episodeNumber === (overrideScope === 'work' ? null : episodeNumber)) ?? null
  if (packs.some(row => row.projectId !== scope.projectId || row.adaptationProjectId !== roots.adaptation.id)) throw mcpUnavailable()
  const output = { stage, overrideScope, episodeNumber, resolved, override, history, authorInstruction, productionRevision: roots.production.revision,
    adaptationRevision: roots.adaptation.revision, manifestHash: roots.adaptation.activeSourceManifestHash, affectedPacks: packs.length }
  const promptHash = hashCanonicalValueInTransactionV1({ output, packs: packs.map(row => [row.id, row.contentHash]) })
  return { roots, instructionKey, output, promptHash }
}

export async function readMcpMotionPrompt(owner: Owner, args: Read) {
  await flushPendingEditsV1()
  return db.transaction('r', promptTables(), transaction => Dexie.waitFor(readNativePrompt(owner, args, transaction)))
}

async function inspectEdit(owner: Owner, args: Edit, transaction: Transaction) {
  const before = await readNativePrompt(owner, args, transaction)
  if (before.promptHash !== args.expectedPromptHash) throw conflict(new ProjectCopyText('/source_f33cf253a117b60af5b6c6ae', 'Read the current native prompt and saved author instruction before editing.'))
  const { change } = args
  if (change.kind === 'reset' && !before.output.override) throw conflict(new ProjectCopyText('/source_41c5fbad038de5958804685e', 'This scope already uses its native fallback prompt.'))
  const restored = change.kind === 'restore' ? before.output.history.find(row => row.key === change.historyKey) : undefined
  if (change.kind === 'restore' && !restored) throw mcpUnavailable()
  const proposed = 'instruction' in change ? change.instruction : restored?.text.trim() ?? null
  if (change.kind === 'restore' && !proposed) throw conflict(new ProjectCopyText('/source_b005d88493576e70ac4861de', 'The recorded version has no instruction to restore.'))
  return { ...before, proposed, reviewHash: hashCanonicalValueInTransactionV1({ promptHash: before.promptHash, change, proposed }) }
}

export async function prepareMcpMotionPromptEdit(owner: Owner, args: Edit) {
  await flushPendingEditsV1()
  return db.transaction('r', promptTables(), transaction => Dexie.waitFor(inspectEdit(owner, args, transaction)))
}

export async function recoverMcpMotionPrompt(owner: Owner, operationId: string) {
  const roots = await requireMotionDramaRootsV1(owner.scope)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const prompt = proof?.receipt.motionDramaPrompt
  if (!proof || prompt?.productionId !== roots.production.id || prompt.adaptationId !== roots.adaptation.id) return undefined
  return { ...prompt, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash }
}

export async function editMcpMotionPrompt(owner: Owner, auth: McpAuthorization, args: Edit, operationId: string, reviewHash: string) {
  const before = await prepareMcpMotionPromptEdit(owner, args)
  const stale = () => conflict(new ProjectCopyText('/source_4c5f6c9088dbb7d302feec97', 'The native stage prompt or author instruction changed during approval.'))
  if (before.reviewHash !== reviewHash) throw stale()
  const { scope } = owner
  const action = args.change.kind
  const snapshotId = await useBackupStore.getState().createSnapshot(scope.projectId, getProjectCopy().text('/source_cf2e831ecb6b8d1feb57bafc'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const check = async (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
    if ((await inspectEdit(owner, args, transaction)).reviewHash !== reviewHash) throw stale()
  }
  const record = async (transaction: Transaction) => {
    const productionRevision = args.productionRevision + (action === 'set-instruction' ? 0 : 1)
    const next = await readNativePrompt(owner, { ...args, productionRevision }, transaction)
    const { resolved, override, history, authorInstruction } = next.output
    if (action === 'set-instruction') {
      if (authorInstruction !== before.proposed || next.output.resolved.contentHash !== before.output.resolved.contentHash) throw stale()
    } else if (action === 'reset') {
      if (override !== null) throw stale()
    } else if (override?.instruction !== before.proposed || history.length !== before.output.history.length + 1
      || history[history.length - 1]?.text !== before.output.resolved.instruction) throw stale()
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, changedRecords: 1, changeCount: 1,
      postStateHash: next.promptHash, motionDramaPrompt: { productionId: next.roots.production.id, adaptationId: next.roots.adaptation.id,
        productionRevision, episodeNumber: args.episodeNumber, action, stage: args.stage, overrideScope: args.overrideScope,
        resolvedFrom: resolved.source, overrideRevision: override?.revision ?? null, historyCount: history.length, promptHash: next.promptHash,
        authorInstructionHash: authorInstruction === null ? null : hashCanonicalValueInTransactionV1(authorInstruction) },
    }, transaction)
  }
  const native = { scope, stage: args.stage, overrideScope: args.overrideScope, episodeNumber: args.episodeNumber,
    expectedProductionRevision: args.productionRevision, commitTables: promptTables(),
    assertBeforeChange: (transaction: Transaction) => Dexie.waitFor(check(transaction)), assertCommitAuthority: (transaction: Transaction) => Dexie.waitFor(record(transaction)) }
  if (args.change.kind === 'set-instruction') {
    const { instruction } = args.change
    await db.transaction('rw', promptTables(), transaction => Dexie.waitFor((async () => {
      await check(transaction)
      await writeMotionAuthorDraftV1(scope, before.instructionKey, instruction, transaction)
      await record(transaction)
    })()))
  } else if (action === 'reset') await deleteMotionDramaPromptOverrideV1(native)
  else await saveMotionDramaPromptOverrideV1({ ...native, instruction: before.proposed!, trackHistory: true })
  const proof = await recoverMcpMotionPrompt(owner, operationId)
  if (!proof || proof.snapshotId !== snapshotId) throw new ProjectCopyError('/source_61c6c791ff40b2c7dda39c7e', 'The native motion-drama prompt receipt could not be verified.')
  return proof
}
