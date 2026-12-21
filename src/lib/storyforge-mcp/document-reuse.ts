import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hasFrozenImportIdentityV1 } from '../../stores/import-session'
import { hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { db } from '../db/schema'
import type { ApplyChunkCounts, ConfirmedChunkWrites } from '../import/chunk-writer'
import { applyProjectFromSession, applyReferenceFromSession, projectDocumentReuseTablesV1, referenceDocumentReuseTablesV1 } from '../import/pipeline'
import { listReferenceAnalysisRuns } from '../reference-analysis/lifecycle'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { Character, ImportSession } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readWorkContentRevisionRowsInTransactionV1 } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace,
  type McpAuthorization } from './authorization'
import { readMcpDocumentRevision, restoreMcpOriginal } from './document-import'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { createMcpReferenceAnalysisExecution, readMcpReference, readMcpReferenceAnalysisOutcome } from './reference-analysis'
import type { McpResult } from './receipts'
import { applyMcpWorkEditWithReceipt, recordMcpWorkEdit, recoverMcpWorkEdit, type WorkEditOperationReceiptV1 } from './work-edit-receipts'

type Owner = WorkspaceOwnershipResolution
type ProjectReuse = McpToolArguments['storyforge_document_import_apply_to_project']
type ReferenceReuse = McpToolArguments['storyforge_document_import_apply_to_reference']
type Operation = { id: string; expiresAt: number }

export interface McpDocumentProjectReuseResult {
  change: 'reuse-document-in-project'
  sessionId: number
  worldGroupId: number | null
  counts: Omit<ApplyChunkCounts, 'codexCandidates'>
  postStateHash: string
}

export interface McpDocumentReferenceReuseResult {
  change: 'reuse-document-as-reference'
  sessionId: number
  sourceUpdatedAt: number
  depth: ReferenceReuse['depth']
  referenceId: number
  analysisRunId: number | null
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_c3457acb3ca0c24daa44cce3', 'The document or its native destination changed. Review the current content again.'))

function confirmed(session: ImportSession) {
  return session.status === 'done' && session.chunks.length > 0 && hasFrozenImportIdentityV1(session) &&
    session.chunks.every(chunk => chunk.status === 'done' && chunk.durableParse?.confirmation)
}

function mergeContent({ worldview, geography, history, characters, outline }: ImportSession['merged']) {
  return { worldview, geography: geography && { overview: geography.overview },
    history: history && { overview: history.overview }, characters, outline }
}

async function reviewProjectReuse(owner: Owner, input: ProjectReuse, transaction: Transaction) {
  const session = await readMcpDocumentRevision(owner, input, transaction)
  if (session.importTarget !== 'reference' || !confirmed(session)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_ef9cc56d388166c8208128d6', 'Only a fully approved reference import can be reused in the setting library.'))
  }
  const { scope } = owner
  const worldGroupId = input.worldGroupId ?? null
  const project = await transaction.table(db.projects.name).get(scope.projectId)
  if (!project || Boolean(project.enableMultiWorld) !== (worldGroupId !== null)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_0e5cc2fdfed1dc289722f053', 'Choose the destination world group for this workspace.'))
  }
  const group = worldGroupId === null ? undefined : await transaction.table(db.worldGroups.name).get(worldGroupId)
  if (worldGroupId !== null && (!group || group.projectId !== scope.projectId || group.worldId !== scope.worldId)) throw mcpUnavailable()
  const read = (table: string, domain: 'work' | 'world') =>
    readWorkContentRevisionRowsInTransactionV1(transaction, scope, table, { owner: domain })
  const native = await Promise.all([
    read('worldviews', 'world'),
    read('geographies', 'world'),
    read('histories', 'world'),
    read('outlineNodes', 'work'),
    readWorkContentRevisionRowsInTransactionV1<Character>(transaction, scope, 'characters', { owner: 'world' }),
  ])
  const [worldviews, geographies, histories, outlines, characters] = native
  const inGroup = (row: Record<string, unknown>) => (row.worldGroupId ?? null) === worldGroupId
  const targetCharacters = characters.filter(character => (character.homeWorldGroupId ?? null) === worldGroupId)
  const content = mergeContent(session.merged)
  const incomingNames = new Set(content.characters?.flatMap(character => typeof character.name === 'string' ? [character.name.trim()] : []))
  const characterMatches = targetCharacters.flatMap(character => character.id != null && incomingNames.has(character.name)
    ? [{ id: character.id, name: character.name }] : [])
  const reviewHash = hashCanonicalValueInTransactionV1({
    source: { fileHash: session.fileHash, updatedAt: session.updatedAt, content,
      receipts: session.chunks.map(chunk => chunk.durableParse?.confirmation?.receipt.receiptHash) },
    destination: { group, records: [worldviews, geographies, histories, outlines].map(rows => rows.filter(inGroup)), targetCharacters },
  })
  return { session, worldGroupId, reviewHash, consent: { target: 'project' as const, filename: session.filename,
    worldGroupName: group?.name as string | undefined, candidateResult: content, characterMatches } }
}

export function prepareMcpDocumentProjectReuse(owner: Owner, input: ProjectReuse) {
  return db.transaction('r', projectDocumentReuseTablesV1(),
    transaction => Dexie.waitFor(reviewProjectReuse(owner, input, transaction)))
}

export async function recoverMcpDocumentProjectReuse(auth: McpAuthorization, operationId: string) {
  const result = await recoverMcpWorkEdit(auth, operationId)
  return result?.change === 'reuse-document-in-project' ? result : undefined
}

async function hashNativeWrites(writes: ConfirmedChunkWrites, transaction: Transaction) {
  const records: unknown[] = []
  for (const write of writes) {
    const table = REGISTRY_BY_NAME.get(write.target)?.table
    if (!table) throw new ProjectCopyError('/source_689541a289c36b8900f06c93', 'The importer wrote an unregistered table.')
    for (const row of write.rows) {
      const actual = await transaction.table(table.name).get(row.id)
      if (!actual) throw new ProjectCopyError('/source_d2cd85972b83a99e557532ef', 'A native import record could not be read after writing.')
      records.push({ target: write.target, id: row.id, fields: Object.fromEntries(row.fields.map(key => [key, actual[key]])) })
    }
  }
  return hashCanonicalValueInTransactionV1(records)
}

export async function applyMcpDocumentToProject(owner: Owner, auth: McpAuthorization, input: ProjectReuse, operation: Operation, reviewHash: string) {
  return applyMcpWorkEditWithReceipt(() => recoverMcpDocumentProjectReuse(auth, operation.id), async () => {
    const reviewed = await prepareMcpDocumentProjectReuse(owner, input)
    if (reviewed.reviewHash !== reviewHash) throw changed()
    await applyProjectFromSession(owner.scope.projectId, reviewed.session, reviewed.worldGroupId, undefined, true, {
      transactionTables: [db.workNoteOperationReceipts],
      async assertCommitAuthority(transaction) {
        guardMcpTransaction(auth, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        if ((await reviewProjectReuse(owner, input, transaction)).reviewHash !== reviewHash) throw changed()
      },
      async record(transaction, { worldviewFields, characters, outlineNodes }, writes) {
        await recordMcpWorkEdit(auth, transaction, operation, {
          change: 'reuse-document-in-project', sessionId: input.sessionId, worldGroupId: reviewed.worldGroupId,
          counts: { worldviewFields, characters, outlineNodes }, postStateHash: await hashNativeWrites(writes, transaction),
        })
      },
    })
    await readAuthorizedWorkspace(auth)
  })
}

async function readReferenceReuse(auth: McpAuthorization, operationId: string) {
  const receipt = await recoverMcpWorkEdit(auth, operationId)
  return receipt?.change === 'reuse-document-as-reference' ? receipt : undefined
}

async function reviewReferenceReuse(owner: Owner, input: ReferenceReuse, prior: McpDocumentReferenceReuseResult | undefined, transaction: Transaction) {
  const session = await readMcpDocumentRevision(owner, input, transaction)
  if (session.importTarget !== 'project' || !confirmed(session)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e2980696bd727a6e1a00730c', 'Only a fully approved project import can create a reused bookshelf reference.'))
  }
  if (prior && (prior.sessionId !== session.id || prior.sourceUpdatedAt !== session.updatedAt || prior.depth !== input.depth)) throw changed()
  const reference = prior && await readMcpReference(owner, prior.referenceId, transaction)
  if (reference && (reference.importSessionId !== session.id || reference.analysisDepth !== input.depth || reference.fileHash !== session.fileHash)) throw changed()
  const reviewHash = hashCanonicalValueInTransactionV1({
    document: { fileHash: session.fileHash, updatedAt: session.updatedAt, merged: session.merged,
      receipts: session.chunks.map(chunk => chunk.durableParse?.confirmation?.receipt.receiptHash) },
    reference: reference && { id: reference.id, title: reference.title, updatedAt: reference.updatedAt },
    depth: input.depth,
  })
  return { session, reviewHash, consent: { target: 'reference' as const, filename: session.filename,
    depth: input.depth, candidateResult: session.merged } }
}

export async function prepareMcpDocumentReferenceReuse(owner: Owner, auth: McpAuthorization, input: ReferenceReuse) {
  const prior = input.recoverOperationId ? await readReferenceReuse(auth, input.recoverOperationId) : undefined
  if (input.recoverOperationId && !prior) throw mcpUnavailable()
  const review = await db.transaction('r', referenceDocumentReuseTablesV1(),
    transaction => Dexie.waitFor(reviewReferenceReuse(owner, input, prior, transaction)))
  if (prior && (prior.analysisRunId != null || (await listReferenceAnalysisRuns(prior.referenceId)).length)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_06cfa31d53516af0e28bc599', 'The reference already has an analysis version. Read its native status.'))
  }
  return { ...review, prior }
}

export async function recoverMcpDocumentReferenceReuse(owner: Owner, auth: McpAuthorization, operationId: string,
  stopped = false): Promise<McpResult | undefined> {
  const receipt = await readReferenceReuse(auth, operationId)
  if (!receipt) return
  const reference = await readMcpReference(owner, receipt.referenceId)
  if (reference.importSessionId !== receipt.sessionId || reference.analysisDepth !== receipt.depth) throw mcpUnavailable()
  if (receipt.analysisRunId == null) {
    return { state: 'needs_verification', result: receipt,
      message: 'The native reference was saved. Use its original operation to continue analysis.' }
  }
  const outcome = await readMcpReferenceAnalysisOutcome(owner, { referenceId: receipt.referenceId, runId: receipt.analysisRunId }, stopped)
  return { ...outcome, result: { ...receipt, analysis: outcome.result } }
}

export async function applyMcpDocumentToReference(owner: Owner, auth: McpAuthorization, input: ReferenceReuse, operation: Operation,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, reviewHash: string, stop: AbortSignal): Promise<McpResult> {
  const priorResult = await recoverMcpDocumentReferenceReuse(owner, auth, operation.id)
  if (priorResult) return priorResult
  const reviewed = await prepareMcpDocumentReferenceReuse(owner, auth, input)
  if (reviewed.reviewHash !== reviewHash) throw changed()
  const signal = AbortSignal.any([auth.signal, stop])
  let failure: unknown
  try {
    if (input.depth === 'deep') {
      await assertMcpModelUnchanged(model)
      await restoreMcpOriginal(owner, auth, reviewed.session, signal)
    }
    await applyReferenceFromSession(owner.scope.projectId, reviewed.session, input.sessionId, undefined, input.depth, {
      referenceId: reviewed.prior?.referenceId,
      execution: createMcpReferenceAnalysisExecution(auth, model, signal),
      transactionTables: [db.workNoteOperationReceipts],
      async assertCommitAuthority(transaction) {
        signal.throwIfAborted()
        guardMcpTransaction({ ...auth, signal }, transaction)
        await assertWorkspaceCommitAuthority(auth, transaction)
        if ((await reviewReferenceReuse(owner, input, reviewed.prior, transaction)).reviewHash !== reviewHash) throw changed()
      },
      recordReference: (referenceId, transaction) => recordMcpWorkEdit(auth, transaction, operation, {
        change: 'reuse-document-as-reference', sessionId: input.sessionId, sourceUpdatedAt: input.expectedUpdatedAt,
        depth: input.depth, referenceId, analysisRunId: null,
      }),
      async recordAnalysis(referenceId, runId, transaction) {
        const receipts = transaction.table<WorkEditOperationReceiptV1, string>(db.workNoteOperationReceipts.name)
        for (const id of [operation.id, ...(input.recoverOperationId ? [input.recoverOperationId] : [])]) {
          const entry = await receipts.get(id)
          if (entry?.scopeKey !== auth.scopeKey || entry.expiresAt <= Date.now() ||
            entry.result.change !== 'reuse-document-as-reference' || entry.result.referenceId !== referenceId ||
            entry.result.analysisRunId != null) throw changed()
          await receipts.update(id, { result: { ...entry.result, analysisRunId: runId } })
        }
      },
    })
  } catch (error) {
    failure = error
  }
  await readAuthorizedWorkspace(auth)
  const actual = await recoverMcpDocumentReferenceReuse(owner, auth, operation.id, stop.aborted)
  if (actual) return actual
  if (stop.aborted) return { state: 'cancelled' }
  if (failure) throw failure
  throw new ProjectCopyError('/source_3a210e8bd4023353db9d681c', 'The native reused reference could not be verified.')
}
