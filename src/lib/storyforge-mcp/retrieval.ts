import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { hashCanonicalValueInTransactionV1 as digest } from '../agent/run/hash'
import { db } from '../db/schema'
import { exportFactMemoryMarkdown, importFactCandidateDiff } from '../fact-ledger/human-readable-io'
import { buildRagLibrary, readRecentRagRecalls, updateRagDocumentPolicy, updateRagFieldPolicy } from '../retrieval/rag-library'
import {
  clearProjectRetrievalCache, readNarrativeIndexInputsV1, rebuildProjectNarrativeSummaries, rebuildProjectRetrievalChunks,
} from '../retrieval/retrieval'
import type { RagDocumentMetadata } from '../types/rag-library'
import type { SnapshotAuthorEditReceiptV1 } from '../types/snapshot'
import type { TemporalFact } from '../types/temporal-fact'
import type { WorkspaceOwnershipResolution as Owner } from '../workspace/ownership'
import { assertRecordInScope, getTableSpec, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

type Change = NonNullable<SnapshotAuthorEditReceiptV1['retrievalChange']>
type Policy = McpToolArguments['storyforge_work_retrieval_policy']
type Command = Extract<ParsedMcpTool, { name: 'storyforge_work_retrieval_read' | 'storyforge_work_retrieval_policy'
  | 'storyforge_work_retrieval_index' | 'storyforge_fact_memory_export' | 'storyforge_fact_candidate_import' }>

function stale(): never {
  throw new McpActionError('conflict', new ProjectCopyText('/source_e2ffc50cd74b561b84e8714a', 'The source fields, retrieval policy, or index changed. Inspect the current work again.'))
}

async function indexState({ scope }: Owner) {
  const [sources, chunks, summaries] = await Promise.all([
    readNarrativeIndexInputsV1(scope), readOwnedRows(scope, 'retrievalChunks', { owner: 'work' }),
    readOwnedRows(scope, 'narrativeSummaryNodes', { owner: 'work' }),
  ])
  return { chapters: sources[0].length, chunks: chunks.length, summaries: summaries.length,
    indexRevision: digest({ scope, sources, chunks, summaries }) }
}

async function factState({ scope }: Owner) {
  const [facts, characters, chapters, outline] = await Promise.all([
    readOwnedRows<TemporalFact>(scope, 'temporalFacts', { owner: 'work' }),
    readOwnedRows(scope, 'characters', { owner: 'world' }), readOwnedRows(scope, 'chapters', { owner: 'work' }),
    readOwnedRows(scope, 'outlineNodes', { owner: 'work' }),
  ])
  return { facts, factRevision: digest({ scope, facts, characters, chapters, outline }) }
}

export async function readMcpRetrievalStatus(owner: Owner) {
  const [index, facts] = await Promise.all([indexState(owner), factState(owner)])
  return { ...index, facts: facts.facts.length, factRevision: facts.factRevision, requiresWorldGroup: !!owner.project.enableMultiWorld }
}

export async function readMcpRetrievalLibrary(owner: Owner, worldGroupId?: number) {
  const { scope } = owner
  if (!!owner.project.enableMultiWorld !== (worldGroupId != null)) throw mcpUnavailable()
  if (worldGroupId != null) {
    const group = await db.worldGroups.get(worldGroupId)
    if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) throw mcpUnavailable()
  }
  const versions = new Map<string, string>()
  const entries = await buildRagLibrary({ projectId: scope.projectId, scope, worldGroupId, onSourceRead(id, row) {
    const stamp = digest(row)
    if (versions.has(id) && versions.get(id) !== stamp) stale()
    versions.set(id, stamp)
  } })
  return entries.map(entry => ({ ...entry, expectedRevision: versions.get(entry.documentId)! }))
}

async function disclosure(owner: Owner, input: McpToolArguments['storyforge_work_retrieval_read']) {
  if ((input.view === 'field') !== Boolean(input.fieldKey) || (input.view === 'recalls' && input.worldGroupId != null)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_1a2d16d347479b991ab2cfe8', 'Use the catalog key only for an exact field. Recent recalls belong to the current work.'))
  }
  if (input.view === 'recalls') return readRecentRagRecalls(owner.scope)
  const entries = await readMcpRetrievalLibrary(owner, input.worldGroupId)
  if (input.view === 'catalog') return entries.map(({ content: _text, ...metadata }) => metadata)
  const entry = entries.find(entry => entry.key === input.fieldKey)
  if (!entry) throw mcpUnavailable()
  return entry
}

async function policyTarget(owner: Owner, input: Policy) {
  const row = (await readMcpRetrievalLibrary(owner, input.worldGroupId)).find(entry => entry.key === input.fieldKey)
  if (!row || row.expectedRevision !== input.expectedRevision) stale()
  const { content: _content, ...target } = row
  return target
}

async function prepare(owner: Owner, command: Command) {
  const title = owner.work.title
  switch (command.name) {
    case 'storyforge_work_retrieval_read': {
      const data = await disclosure(owner, command.args)
      const review = { title, view: command.args.view, group: command.args.worldGroupId, digest: digest(data),
        selection: Array.isArray(data) ? { records: data.length } : { source: data.title, field: data.fieldLabel } }
      return { review, data }
    }
    case 'storyforge_work_retrieval_policy': {
      const target = await policyTarget(owner, command.args)
      return { review: { title, target, change: command.args.change }, target }
    }
    case 'storyforge_work_retrieval_index': {
      const current = await indexState(owner)
      if (current.indexRevision !== command.args.indexRevision) stale()
      return { review: { title, current, action: command.args.action } }
    }
    case 'storyforge_fact_memory_export': {
      const current = await readMcpRetrievalStatus(owner)
      return { review: { title, current, format: 'Markdown' } }
    }
    case 'storyforge_fact_candidate_import': {
      const before = await factState(owner)
      if (before.factRevision !== command.args.factRevision) stale()
      return { review: { title, factRevision: before.factRevision, candidates: command.args.facts } }
    }
  }
}

export async function reviewMcpRetrieval(owner: Owner, command: Command) {
  return (await prepare(owner, command)).review
}

export async function recoverMcpRetrievalChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const result = proof?.receipt.retrievalChange
  if (result && proof.receipt.postStateHash === digest(result)) return { ...result, snapshotId: proof.snapshotId }
}

async function savePolicy(owner: Owner, input: Policy, target: Awaited<ReturnType<typeof policyTarget>>, tx: Transaction): Promise<Change> {
  const { scope } = owner
  const { tableName, recordId, fieldKey, key } = target
  const table = tx.table<RagDocumentMetadata, number>(tableName)
  const source = await table.get(recordId)
  if (!source || digest(source) !== input.expectedRevision) stale()
  const base = { scope, tableName, recordId, projectId: scope.projectId }
  const patch = 'weight' in input.change ? { weight: input.change.weight } : { enabled: input.change.enabled }
  if (input.change.target === 'document') await updateRagDocumentPolicy({ ...base, patch })
  else await updateRagFieldPolicy({ ...base, fieldKey, patch })
  const saved = await table.get(recordId)
  const policy = input.change.target === 'document' ? saved?.ragPolicy : saved?.ragPolicy?.fields?.[fieldKey]
  if (!saved?.ragPolicyHash || !saved.ragPolicyRevision || saved.ragPolicyRevision !== (source.ragPolicyRevision ?? 0) + 1
    || !policy || ('weight' in input.change ? policy.weight !== input.change.weight : policy.enabled !== input.change.enabled)) stale()
  return { action: 'policy', key, enabled: policy.enabled, weight: policy.weight, revision: saved.ragPolicyRevision,
    policyHash: saved.ragPolicyHash, expectedRevision: digest(saved) }
}

export async function executeMcpRetrieval(owner: Owner, auth: McpAuthorization, command: Command, approved: string, operationId: string) {
  const prepared = await prepare(owner, command)
  const { scope } = owner
  const { projectId } = scope
  if (digest(prepared.review) !== approved) stale()
  await assertWorkspaceCommitAuthority(auth)
  if (command.name === 'storyforge_work_retrieval_read') {
    if (!prepared.data) throw mcpUnavailable()
    return { blob: new Blob([JSON.stringify(prepared.data)], { type: 'application/json' }), filename: 'storyforge-retrieval-' + command.args.view + '.json' }
  }
  if (command.name === 'storyforge_fact_memory_export') {
    const markdown = await exportFactMemoryMarkdown(projectId, scope)
    if (digest(await reviewMcpRetrieval(owner, command)) !== approved) stale()
    return { blob: new Blob([markdown], { type: 'text/markdown;charset=utf-8' }), filename: 'storyforge-fact-memory-' + projectId + '.md' }
  }
  const tables = prepared.target ? [getTableSpec(prepared.target.tableName).table, db.worldGroups]
    : command.name === 'storyforge_fact_candidate_import' ? [db.temporalFacts, db.chapters, db.outlineNodes, db.characters]
      : [db.retrievalChunks, db.narrativeSummaryNodes, db.chapters, db.outlineNodes, db.characters, db.importantLocations, db.codexEntries]
  const snapshotId = await useBackupStore.getState().createSnapshot(projectId, getProjectCopy().text('/source_c3b2c6c4d599a16f126e39f4'), 'manual',
    owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await db.transaction('rw', scopeTransactionTables(db.snapshots, ...tables), async tx => {
    guardMcpTransaction(auth, tx)
    await assertWorkspaceCommitAuthority(auth, tx)
    const project = await db.projects.get(projectId)
    if (!!project?.enableMultiWorld !== !!owner.project.enableMultiWorld) stale()
    let result: Change
    if (command.name === 'storyforge_work_retrieval_policy') {
      if (!prepared.target) throw mcpUnavailable()
      if (command.args.worldGroupId) {
        const group = await db.worldGroups.get(command.args.worldGroupId)
        if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) stale()
      }
      result = await savePolicy(owner, command.args, prepared.target, tx)
    } else if (command.name === 'storyforge_fact_candidate_import') {
      const before = await factState(owner)
      if (before.factRevision !== command.args.factRevision) stale()
      const ids = new Set(before.facts.map(row => row.id))
      const stats = await importFactCandidateDiff(projectId, command.args.facts, scope)
      const after = await factState(owner)
      const added = after.facts.filter(row => !ids.has(row.id))
      if (added.length !== stats.written || added.some(row => !row.id || row.status !== 'candidate' || row.sourceType !== 'import')) stale()
      result = { action: 'import', ...stats, candidateIds: added.map(row => row.id!), factRevision: after.factRevision }
    } else {
      if ((await indexState(owner)).indexRevision !== command.args.indexRevision) stale()
      if (command.args.action === 'clear') await clearProjectRetrievalCache(projectId, scope)
      else {
        await rebuildProjectRetrievalChunks({ projectId, scope })
        await rebuildProjectNarrativeSummaries({ projectId, scope })
      }
      result = { action: command.args.action, ...await indexState(owner) }
      if (result.action === 'clear' && (result.chunks || result.summaries)) stale()
    }
    const count = result.action === 'import' ? result.written : 1
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, postStateHash: digest(result),
      changedRecords: count, changeCount: count, retrievalChange: result }, tx)
  })
  const result = await recoverMcpRetrievalChange(owner, operationId)
  if (result?.snapshotId !== snapshotId) stale()
  return result
}
