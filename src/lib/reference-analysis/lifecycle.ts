import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { parseLegacyIdArray } from '../utils/legacy-id-array'
import { db } from '../db/schema'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { adopt } from '../registry/adopt'
import type {
  AnalysisDimension,
  CreativeRules,
  Reference,
  ReferenceAnalysisDepth,
  ReferenceAnalysisRun,
  ReferenceAnalysisSource,
  ReferenceChunkAnalysis,
  ReferenceSourceKind,
  ReferenceUsageScope,
} from '../types'
import { ANALYSIS_DIMENSIONS } from '../types/reference'
import type { ChunkPlan } from '../import/chunker'
import type { WorkspaceScope } from '../types/world-ownership'
import { resolveHistoryWorkAuthorScopeV1 } from '../workspace/ownership'
import { encodeReferenceSourceReaderV1, readReferenceSourceChunkV1, referenceSourcePlanV1, type ReferenceSourceReaderV1 } from './source-storage'
import {
  assertRecordInScope,
  readOwnedRows,
  readOwnedRowsInTransactionV1,
  resolveReadScopeLike,
  resolveScopeLike,
  scopeTransactionTables,
  stampNewRecord,
} from '../workspace/scope'


export const REFERENCE_ANALYSIS_RUN_POLICY = Object.freeze({
  sourceKinds: ['own-work', 'authorized', 'public-domain', 'research', 'unknown'] as const,
  usageScopes: ['analysis-only', 'creative-reference', 'continuation-authorized'] as const,
})

export interface CreateReferenceAnalysisRunInput {
  referenceId: number
  depth: ReferenceAnalysisDepth
  sourceFilename: string
  fileHash: string
  totalChars: number
  expectedChunks: number
  sourceKind: ReferenceSourceKind
  usageScope: ReferenceUsageScope
  rightsNote?: string
  rightsConfirmed: boolean
  sourceText?: string
  sourceChunks?: ChunkPlan[]
  sourceReader?: ReferenceSourceReaderV1
  signal?: AbortSignal
  sourceAdmission?: { uid: string; sha256: string; assertCurrent: (transaction: Transaction) => Promise<void> }
}

function constrainUsageScope(
  sourceKind: ReferenceSourceKind,
  usageScope: ReferenceUsageScope,
): ReferenceUsageScope {
  if (sourceKind === 'research' || sourceKind === 'unknown') return 'analysis-only'
  return usageScope
}

async function resolveAnalysisWorkScope(projectId: number, transaction?: Transaction) {
  if (!transaction) return resolveScopeLike(projectId)
  const project = await transaction.table(db.projects.name).get(projectId)
  return resolveHistoryWorkAuthorScopeV1({ projectId, worldId: project?.activeWorldId, workId: project?.activeWorkId }, transaction)
}

async function requireReference(referenceId: number, transaction?: Transaction): Promise<{ ref: Reference; scope: WorkspaceScope }> {
  const references = transaction?.table<Reference, number>(db.references.name) ?? db.references
  const existingRecord = await references.get(referenceId)
  if (!existingRecord?.id) throw new SfProjectCopyError("/source_b6cd119836489bb448f92405", '参考资料不存在')
  const scope = await resolveAnalysisWorkScope(existingRecord.projectId, transaction)
  const ref = await references.get(referenceId)
  if (!ref?.id || !await assertRecordInScope(scope, 'references', ref, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_1dd74abdaf44d209faa1ae1a", '参考资料不存在或不属于当前作品')
  }
  return { ref, scope }
}

async function requireRun(runId: number, transaction?: Transaction): Promise<{
  run: ReferenceAnalysisRun
  ref: Reference
  scope: WorkspaceScope
}> {
  const runs = transaction?.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name) ?? db.referenceAnalysisRuns
  const references = transaction?.table<Reference, number>(db.references.name) ?? db.references
  const existingRecord = await runs.get(runId)
  if (!existingRecord?.id) throw new SfProjectCopyError("/source_32e4c08ec59fd29347145a46", '分析版本不存在')
  const scope = await resolveAnalysisWorkScope(existingRecord.projectId, transaction)
  const run = await runs.get(runId)
  if (!run?.id || !await assertRecordInScope(scope, 'referenceAnalysisRuns', run, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_749203be831a19bc47da4cc1", '分析版本不存在或不属于当前作品')
  }
  const ref = await references.get(run.referenceId)
  if (!ref?.id || !await assertRecordInScope(scope, 'references', ref, { owner: 'work' })) {
    throw new SfProjectCopyError("/source_881f8f2bdaaefd4bd6311b70", '分析版本引用的参考资料不存在或越过当前作品')
  }
  return { run, ref, scope }
}

function readAnalysisRows<T>(scope: WorkspaceScope, table: 'referenceAnalysisRuns' | 'referenceChunkAnalysis', transaction?: Transaction) {
  return transaction ? readOwnedRowsInTransactionV1<T>(transaction, scope, table, { owner: 'work' })
    : readOwnedRows<T>(scope, table, { owner: 'work' })
}

export interface ReferenceAnalysisFirstStartGuardV1 {
  /** Tables needed to validate and record the original author's first-start claim. */
  transactionTables: readonly Table[]
  reusedProjectImport?: true
  claimInTransaction: (runId: number) => Promise<void>
  finalizeInTransaction?: (runId: number, scope: WorkspaceScope, transaction: Transaction) => Promise<void>
}

export async function createReferenceAnalysisRun(
  input: CreateReferenceAnalysisRunInput,
  firstStart?: ReferenceAnalysisFirstStartGuardV1,
): Promise<ReferenceAnalysisRun> {
  const reader = input.sourceReader
  input = { ...input, ...(reader ? { sourceReader: {
    chunks: reader.chunks.map(({ index, startChar, endChar, charCount, label }) => ({ index, startChar, endChar, charCount, label })),
    read: reader.read.bind(reader),
  } } : {}) }
  input.signal?.throwIfAborted()
  const { ref, scope } = await requireReference(input.referenceId)
  if (!input.sourceFilename.trim()) throw new SfProjectCopyError("/source_d6604b0e5b1f6fa691c8702f", '来源文件名不能为空')
  if (!input.fileHash.trim()) throw new SfProjectCopyError("/source_63a1d8d9d46334e046e34af5", '来源文件哈希不能为空')
  if (input.totalChars <= 0 || input.expectedChunks <= 0) throw new SfProjectCopyError("/source_73522a39090f1cdc82af568e", '来源文本或分块计划为空')
  if (input.sourceReader && (input.sourceText != null || input.sourceChunks != null
    || input.sourceReader.chunks.length !== input.expectedChunks)) throw new SfProjectCopyError("/source_c75e4c2a8c7ac27561f1b3af", '逐块来源必须匹配原分析计划。')
  const encoded = input.sourceReader ? await encodeReferenceSourceReaderV1(input.sourceReader, input.signal) : undefined
  if (input.sourceAdmission && (!encoded || !input.rightsConfirmed)) throw new SfProjectCopyError('/source_6a40b0ff1f752b4c92bc4f07', '原文保存凭据需要作者确认的分块来源。')
  if (encoded?.chunks.some(chunk => chunk.index >= input.expectedChunks || chunk.endChar > input.totalChars))
    throw new SfProjectCopyError("/source_1cdbab83f634444cac35ace2", '逐块来源超出原分析计划。')
  input.signal?.throwIfAborted()

  const now = Date.now()
  const row = stampNewRecord(scope, 'referenceAnalysisRuns', {
    projectId: ref.projectId,
    referenceId: ref.id,
    version: 1,
    status: 'analyzing',
    depth: input.depth,
    sourceFilename: input.sourceFilename.trim(),
    fileHash: input.fileHash.trim(),
    totalChars: input.totalChars,
    sourceKind: input.sourceKind,
    usageScope: constrainUsageScope(input.sourceKind, input.usageScope),
    rightsNote: (input.rightsNote ?? '').trim(),
    rightsConfirmed: input.rightsConfirmed,
    rightsDeclaredAt: now,
    expectedChunks: input.expectedChunks,
    completedChunks: 0,
    progress: 0,
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' }) as ReferenceAnalysisRun

  const runId = await db.transaction(
    'rw',
    [...new Set([...(encoded ? scopeTransactionTables(db.references, db.referenceAnalysisRuns, db.referenceAnalysisSources)
      : [db.referenceAnalysisRuns, db.referenceAnalysisSources]), ...(firstStart?.transactionTables ?? [])])],
    async () => {
      const transaction = Dexie.currentTransaction!
      if (encoded) {
        input.signal?.throwIfAborted()
        await resolveHistoryWorkAuthorScopeV1(scope, transaction)
        const project = await transaction.table(db.projects.name).get(scope.projectId)
        const current = await transaction.table<Reference, number>(db.references.name).get(input.referenceId)
        if (project?.activeWorldId !== scope.worldId || project?.activeWorkId !== scope.workId || !current
          || !await assertRecordInScope(scope, 'references', current, { owner: 'work' }))
          throw new SfProjectCopyError("/source_a4b438ee980fd81703e1dd52", '来源读取期间已切换作品，未创建分析版本。')
      }
      const admission = input.sourceAdmission
      await admission?.assertCurrent(transaction)
      if (firstStart && await db.referenceAnalysisRuns.where('referenceId').equals(ref.id!).count() !== 0)
        throw new SfProjectCopyError('/source_3b700e6e5dfcac63df4f9878', '原参考已有分析版本，请在项目参考查看。')
      const runs = firstStart ? transaction.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name) : db.referenceAnalysisRuns
      if (!firstStart) {
        const existing = (await readOwnedRows<ReferenceAnalysisRun>(scope, 'referenceAnalysisRuns', { owner: 'work' }))
          .filter(run => run.referenceId === ref.id)
        if (admission) {
          const priorSources = await db.referenceAnalysisSources.bulkGet(existing.flatMap(run => run.id ? [run.id] : []))
          if (priorSources.some(source => source?.admission?.uid === admission.uid)) throw new SfProjectCopyError('/source_804bc0aa240786c63ec4b766', '本次原文保存已创建分析版本。')
        }
        row.version = existing.reduce((maximum, run) => Math.max(maximum, run.version), 0) + 1
      }
      const id = await runs.add(row) as number
      let claimedImport = false
      let reusedProjectImport = false
      if (firstStart) {
        const sessionId = ref.importSessionId
        const checksImport = sessionId != null && transaction.storeNames.includes(db.importSessions.name)
        const original = checksImport ? await db.importSessions.get(sessionId) : undefined
        await Dexie.Promise.resolve(firstStart.claimInTransaction(id))
        if (firstStart.reusedProjectImport) {
          const boundRef = await transaction.table<Reference, number>(db.references.name).get(input.referenceId)
          if (!original || original.importTarget !== 'project' || original.status !== 'done' ||
            original.projectId !== scope.projectId || original.targetScope?.workId !== scope.workId || original.targetScope.worldId !== scope.worldId ||
            !boundRef || boundRef.importSessionId !== original.id || boundRef.fileHash !== original.fileHash || row.fileHash !== original.fileHash) {
            throw new SfProjectCopyError('/source_9be0551d7d7a4f657912237a', '复用参考必须保留原已确认导入与作品归属。')
          }
          reusedProjectImport = true
        }
        if (original && original.publishedReferenceId === ref.id && original.referenceAnalysisStartedAt == null) {
          const claimed = await db.importSessions.get(original.id!)
          claimedImport = claimed?.publishedReferenceId === ref.id && claimed?.referenceAnalysisStartedAt != null
        }
      }
      if (encoded || input.sourceText != null || input.sourceChunks?.length) {
        const chunks = encoded?.chunks ?? (input.sourceChunks?.length
          ? input.sourceChunks
          : [{
              index: 0,
              startChar: 0,
              endChar: input.sourceText!.length,
              charCount: input.sourceText!.length,
              label: getProjectCopy().text('/source_dfa682163b6370edafb3aa99'),
              text: input.sourceText!,
            }])
        const source = stampNewRecord(scope, 'referenceAnalysisSources', {
          analysisRunId: id,
          filename: row.sourceFilename,
          fileHash: row.fileHash,
          ...(admission ? { admission: { uid: admission.uid, sha256: admission.sha256 } } : {}),
          chunks,
          ...(encoded ? { sourceStorageV1: encoded.sourceStorageV1 } : {}),
          ...(input.rightsConfirmed || (input.depth === 'deep' && (claimedImport || reusedProjectImport)) ? {
            referencePrivateExecutionV1: input.rightsConfirmed ? 'rights-confirmed' as const
              : reusedProjectImport ? 'reused-project-analysis-only' as const : 'import-analysis-only' as const,
          } : {}),
          createdAt: now,
        }, { owner: 'work' }) as ReferenceAnalysisSource
        const sources = firstStart ? transaction.table<ReferenceAnalysisSource, number>(db.referenceAnalysisSources.name) : db.referenceAnalysisSources
        await sources.put(source)
      }
      await admission?.assertCurrent(transaction)
      await firstStart?.finalizeInTransaction?.(id, scope, transaction)
      return id
    },
  )
  return { ...row, id: runId }
}

export async function listReferenceAnalysisRuns(referenceId: number, transaction?: Transaction): Promise<ReferenceAnalysisRun[]> {
  const { scope } = await requireReference(referenceId, transaction)
  const runs = (await readAnalysisRows<ReferenceAnalysisRun>(scope, 'referenceAnalysisRuns', transaction))
    .filter(run => run.referenceId === referenceId)
  return runs.sort((a, b) => b.version - a.version)
}

export async function getActiveReferenceAnalysisRun(
  referenceId: number,
  transaction?: Transaction,
): Promise<ReferenceAnalysisRun | undefined> {
  const { scope } = await requireReference(referenceId, transaction)
  return (await readAnalysisRows<ReferenceAnalysisRun>(scope, 'referenceAnalysisRuns', transaction))
    .filter(run => run.referenceId === referenceId)
    .find(run => run.status === 'active')
}

export async function getReferenceAnalysisRunChunks(
  referenceId: number,
  analysisRunId?: number,
  transaction?: Transaction,
): Promise<ReferenceChunkAnalysis[]> {
  const { scope } = await requireReference(referenceId, transaction)
  const run = analysisRunId
    ? (await requireRun(analysisRunId, transaction)).run
    : await getActiveReferenceAnalysisRun(referenceId, transaction)
  if (run && run.referenceId !== referenceId) return []
  const chunks = await readAnalysisRows<ReferenceChunkAnalysis>(scope, 'referenceChunkAnalysis', transaction)
  return chunks
    .filter(chunk => run?.id != null && chunk.analysisRunId === run.id)
    .sort((left, right) => left.chunkIndex - right.chunkIndex)
}

export async function readReferenceAnalysisSource(runId: number): Promise<string | undefined> {
  const chunks = await readReferenceAnalysisChunks(runId)
  return chunks?.map(chunk => chunk.text).join('\n\n')
}

async function readOwnedReferenceSourceV1(runId: number) {
  const run = await db.referenceAnalysisRuns.get(runId)
  if (!run) return undefined
  const scope = await resolveReadScopeLike(run.projectId)
  if (!await assertRecordInScope(scope, 'referenceAnalysisRuns', run, { owner: 'work' })) return undefined
  const source = await db.referenceAnalysisSources.get(runId)
  return source && await assertRecordInScope(scope, 'referenceAnalysisSources', source, { owner: 'work' })
    ? source
    : undefined
}

export async function readReferenceAnalysisChunks(runId: number): Promise<ChunkPlan[] | undefined> {
  const source = await readOwnedReferenceSourceV1(runId)
  if (!source) return undefined
  const chunks: ChunkPlan[] = []
  for (const plan of source.chunks) chunks.push((await readReferenceSourceChunkV1(source, plan.index))!)
  return chunks
}

/** Runtime plans contain metadata only; decode the selected source on demand. */
export async function readReferenceAnalysisChunkPlanV1(runId: number) {
  const source = await readOwnedReferenceSourceV1(runId)
  return source ? referenceSourcePlanV1(source) : undefined
}

export async function readReferenceAnalysisChunkV1(runId: number, index: number) {
  const source = await readOwnedReferenceSourceV1(runId)
  return source ? readReferenceSourceChunkV1(source, index) : undefined
}

export interface ReferenceChunkRunLinkV1 {
  chunkIndex: number
  ordinal: number
  claimKey: string
  agentRunId: number | null
}

type LocalReferenceSource = ReferenceAnalysisSource & {
  referencePrivateExecutionV1?: 'rights-confirmed' | 'import-analysis-only' | 'reused-project-analysis-only'
  durableChunkRunsV1?: ReferenceChunkRunLinkV1[]
}

function localSourceTable() {
  return db.table<LocalReferenceSource, number>(db.referenceAnalysisSources.name)
}

/** The last unresolved chunk stays linked to its original provider attempt. */
export async function readReferenceAnalysisWaitingRequestV1(scope: WorkspaceScope, runId: number, fileHash: string) {
  const source: LocalReferenceSource | undefined = await readOwnedReferenceSourceV1(runId)
  if (!source || source.fileHash !== fileHash || source.projectId !== scope.projectId || source.workId !== scope.workId) return
  const links = source.durableChunkRunsV1
  const link = links && links[links.length - 1]
  if (link?.agentRunId == null) return
  const { readAgentRunV1 } = await import('../agent/run/event-store')
  const attempt = await readAgentRunV1(scope, link.agentRunId)
  if (attempt.projection.state !== 'paused' || !attempt.events.some(event => event.type === 'run.paused'
    && event.generation === attempt.projection.generation && event.payload.reason === 'reference-model-outcome-unknown')) return
  return { modelRunId: link.agentRunId, chunkIndex: link.chunkIndex }
}

async function hasConfirmedImportChunk(scope: WorkspaceScope, ref: Reference, run: ReferenceAnalysisRun, chunk: ChunkPlan,
  reusedProjectImport: boolean, transaction?: Transaction) {
  if (ref.importSessionId == null || run.sourceKind !== 'unknown' || run.usageScope !== 'analysis-only') return false
  const session = await (transaction?.table(db.importSessions.name) ?? db.importSessions).get(ref.importSessionId)
  if (!session || session.status !== 'done' || session.fileHash !== run.fileHash ||
    session.projectId !== scope.projectId || session.targetScope?.projectId !== scope.projectId ||
    session.targetScope.worldId !== scope.worldId || session.targetScope.workId !== scope.workId ||
    session.totalChunks !== run.expectedChunks || session.chunks.length !== session.totalChunks) return false
  if (reusedProjectImport ? session.importTarget !== 'project' || ref.fileHash !== session.fileHash || ref.analysisDepth !== 'deep'
    : session.importTarget !== 'reference' || session.analysisDepth !== 'deep' ||
      session.referenceAnalysisStartedAt == null || session.publishedReferenceId !== ref.id) return false
  const original = session.chunks[chunk.index]
  const link = original?.durableParse
  const receipt = link?.confirmation?.receipt
  if (!original || original.status !== 'done' || original.index !== chunk.index ||
    original.startChar !== chunk.startChar || original.endChar !== chunk.endChar || original.charCount !== chunk.charCount ||
    link?.runId == null || !receipt || receipt.runId !== link.runId || receipt.verifierSetVersion !== 'document-import-terminal-v1') return false
  const parser = await (transaction?.table(db.agentRuns.name) ?? db.agentRuns).get(link.runId)
  if (!parser || parser.projectId !== scope.projectId || parser.workId !== scope.workId ||
    (parser.worldGroupId ?? null) !== (session.targetWorldGroupId ?? null) ||
    parser.terminalReceiptHash !== receipt.receiptHash || parser.contractHash !== receipt.contractHash) return false
  const [sourceHash, validReceipt] = await Promise.all([
    sha256Text(chunk.text),
    import('../agent/run/verification-receipt').then(module => module.verifyVerificationReceiptIntegrityV1(receipt)),
  ])
  return validReceipt && original.sourceTextHash === sourceHash
}

/** Only the physical Harness link lives on the existing private source.
 * Attempt state, exact response and usage remain in the Harness event ledger. */
export function readReferenceChunkAuthorityV1(scope: WorkspaceScope, runId: number, chunkIndex: number) {
  const transaction = Dexie.currentTransaction
  const reading = readReferenceChunkAuthorityInScopeV1(scope, runId, chunkIndex, transaction)
  // Keep the entire authority operation alive, not just the Blob read. Native
  // Blob/crypto continuations must not let the caller's write commit early.
  return transaction ? Dexie.waitFor(reading) : reading
}

async function readReferenceChunkAuthorityInScopeV1(scope: WorkspaceScope, runId: number, chunkIndex: number, transaction?: Transaction) {
  const { run, ref, scope: actual } = await requireRun(runId, transaction)
  if (scope.projectId !== actual.projectId || scope.worldId !== actual.worldId || scope.workId !== actual.workId)
    throw new SfProjectCopyError("/source_8e77bcd9fb63e4dde11e8960", '参考分析不属于当前作品。')
  const source = await (transaction?.table<LocalReferenceSource, number>(db.referenceAnalysisSources.name) ?? localSourceTable()).get(runId)
  if (!source || source.fileHash !== run.fileHash
    || !await assertRecordInScope(actual, 'referenceAnalysisSources', source, { owner: 'work' }))
    throw new SfProjectCopyError("/source_15adc62850776923322e3744", '参考分析原文已变化、丢失或切换作品。')
  const chunk = await readReferenceSourceChunkV1(source, chunkIndex, false)
  if (!chunk) throw new SfProjectCopyError("/source_4bf8ba6e50a8694cb03533eb", '参考分析原文分块已丢失。')
  const confirmed = source.referencePrivateExecutionV1 === 'rights-confirmed' && run.rightsConfirmed
  const importedAnalysisOnly = (source.referencePrivateExecutionV1 === 'import-analysis-only' ||
    source.referencePrivateExecutionV1 === 'reused-project-analysis-only') &&
    await hasConfirmedImportChunk(actual, ref, run, chunk, source.referencePrivateExecutionV1 === 'reused-project-analysis-only', transaction)
  if (!confirmed && !importedAnalysisOnly)
    throw new SfProjectCopyError("/source_33e02d45b1b4c9cf157119dd", '旧版本没有可核实的请求授权，不能续发。请核对后新建分析版本。')
  const latest = [...(source.durableChunkRunsV1 ?? [])].reverse().find(row => row.chunkIndex === chunkIndex)
  return { run, ref, scope: actual, source, chunk, latest }
}

export async function writeReferenceChunkRunLinkV1(
  scope: WorkspaceScope, runId: number, chunk: ChunkPlan,
  expected: ReferenceChunkRunLinkV1 | undefined, next: ReferenceChunkRunLinkV1,
): Promise<void> {
  const sources = localSourceTable()
  await db.transaction('rw', scopeTransactionTables(db.referenceAnalysisRuns, db.references, db.importSessions, db.agentRuns, sources), async transaction => {
    const current = await readReferenceChunkAuthorityV1(scope, runId, chunk.index)
    const latest = current.latest
    if (current.chunk.text !== chunk.text || current.chunk.startChar !== chunk.startChar ||
      current.chunk.endChar !== chunk.endChar || current.run.status !== 'analyzing' ||
      latest?.claimKey !== expected?.claimKey || latest?.agentRunId !== expected?.agentRunId || next.chunkIndex !== chunk.index)
      throw new SfProjectCopyError("/source_30aff36baa528e0f5d6fa9ba", '参考分析来源或请求状态已变化，未重复发送。')
    const links = [...(current.source.durableChunkRunsV1 ?? [])]
    if (next.agentRunId === null) {
      if (next.ordinal !== (latest?.ordinal ?? 0) + 1) throw new SfProjectCopyError("/source_4821d1eb26eaecb410ff4890", '参考分析尝试顺序不符。')
      links.push(next)
    } else {
      if (!latest || latest.agentRunId !== null || latest.claimKey !== next.claimKey || latest.ordinal !== next.ordinal)
        throw new SfProjectCopyError("/source_f541483fe57061ef398b210c", '参考分析 Harness 与原请求凭据不匹配。')
      links[links.findIndex(row => row.claimKey === latest.claimKey)] = next
    }
    if (await sources.update.bind(transaction.table<LocalReferenceSource, number>(sources.name))(runId, { durableChunkRunsV1: links }) !== 1) throw new SfProjectCopyError("/source_b782a5b1474eabcb209b99a8", '参考分析原文已删除。')
  })
}

export async function patchReferenceAnalysisRun(
  runId: number,
  changes: Partial<ReferenceAnalysisRun>,
  transaction?: Transaction,
): Promise<void> {
  const { run, scope } = await requireRun(runId, transaction)
  const result = await adopt({
    projectId: run.projectId,
    scope,
    target: 'referenceAnalysisRuns',
    recordId: runId,
    mode: 'replace',
    data: changes as Record<string, unknown>,
  }, transaction && { transaction, bindReferenceAnalysisTransaction: true })
  if (!result.written.length) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_fc7739e181f4e1f7b2eafe0d", `分析版本写回被拒绝：${sfErrorP0}`, {p0: sfErrorP0}))(`${(result.skipped[0]?.reason ?? result.typeErrors[0]?.field ?? 'unknown')}`)
  }
}

export async function completeReferenceAnalysisRun(
  runId: number,
  _reportedCompletedChunks: number,
  error?: string,
  transaction?: Transaction,
): Promise<'active' | 'ready' | 'failed'> {
  const { run, scope } = await requireRun(runId, transaction)
  const completedChunks = (await readAnalysisRows<ReferenceChunkAnalysis>(scope, 'referenceChunkAnalysis', transaction))
    .filter(chunk => chunk.analysisRunId === runId).length
  const hasResults = completedChunks > 0
  if (!hasResults) {
    await patchReferenceAnalysisRun(runId, {
      status: 'failed',
      completedChunks: 0,
      progress: 0,
      error: error || getProjectCopy().text('/source_9fa824fa671fa12367a8675e'),
      completedAt: Date.now(),
    }, transaction)
    const active = await getActiveReferenceAnalysisRun(run.referenceId, transaction)
    if (!active) await patchReferenceActiveProjection(run.referenceId, {
      analysisStatus: 'failed',
      analysisError: error || getProjectCopy().text('/source_9fa824fa671fa12367a8675e'),
      analysisProgress: 0,
    }, transaction)
    return 'failed'
  }

  const active = await getActiveReferenceAnalysisRun(run.referenceId, transaction)
  // The original free import projects already-reviewed techniques. Uploaded model results await activation.
  const sources = transaction?.table<LocalReferenceSource, number>(db.referenceAnalysisSources.name) ?? localSourceTable()
  const activate = !active && run.depth === 'quick' && !(await sources.get(runId))?.referencePrivateExecutionV1
  await patchReferenceAnalysisRun(runId, {
    status: 'ready',
    completedChunks,
    progress: Math.min(100, Math.round((completedChunks / run.expectedChunks) * 100)),
    error: error ?? null,
    completedAt: Date.now(),
  }, transaction)
  if (!activate) return 'ready'
  if (transaction) await activateReferenceInTransaction(runId, transaction)
  else await activateReferenceAnalysisRun(runId)
  return 'active'
}

export interface ReferenceAnalysisActivationGuardV1 {
  transactionTables: readonly Table[]
  assertCurrent: (transaction: Transaction) => Promise<void>
  record: (saved: ReferenceAnalysisRun, reference: Reference, transaction: Transaction) => Promise<void>
}

export async function activateReferenceAnalysisRun(runId: number, guard?: ReferenceAnalysisActivationGuardV1): Promise<void> {
  const tables = scopeTransactionTables(db.references, db.referenceAnalysisRuns, ...(guard?.transactionTables ?? []))
  await db.transaction('rw', tables, transaction => activateReferenceInTransaction(runId, transaction, guard))
}

async function activateReferenceInTransaction(runId: number, transaction: Transaction, guard?: ReferenceAnalysisActivationGuardV1) {
  await guard?.assertCurrent(transaction)
  const { run: target, ref, scope } = await requireRun(runId, transaction)
  if (!['ready', 'active', 'superseded'].includes(target.status)) {
    throw new SfProjectCopyError("/source_e1d653cebdf21c78cdabd586", '只有已完成版本可以激活')
  }
  const now = Math.max(Date.now(), target.updatedAt + 1, ref.updatedAt + 1)
  const runTable = transaction.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name)
  const references = transaction.table<Reference, number>(db.references.name)
  const runs = (await readAnalysisRows<ReferenceAnalysisRun>(scope, 'referenceAnalysisRuns', transaction))
    .filter(run => run.referenceId === target.referenceId)
  for (const run of runs) {
    if (!run.id || run.id === runId || run.status !== 'active') continue
    await runTable.update(run.id, { status: 'superseded', updatedAt: now })
  }
  await runTable.update(runId, {
    status: 'active',
    activatedAt: now,
    updatedAt: now,
  })
  await references.update(ref.id!, {
    totalChars: target.totalChars,
    fileHash: target.fileHash,
    analysisDepth: target.depth,
    analysisStatus: 'done',
    analysisProgress: target.progress,
    analysisError: target.error,
    analysisSummary: target.analysisSummary,
    mergedCharacters: target.mergedCharacters,
    updatedAt: now,
  })
  if (guard) {
    const saved = await runTable.get(runId)
    const reference = await references.get(ref.id!)
    if (saved?.status !== 'active' || reference?.updatedAt !== now) throw new SfProjectCopyError('/source_2434d3ca60e350e5b0765d39', '分析版本或书架记录未完成保存。')
    await guard.record(saved, reference, transaction)
  }
}

export async function updateReferenceAnalysisDerived(
  runId: number,
  changes: Pick<ReferenceAnalysisRun, 'analysisSummary'> | Pick<ReferenceAnalysisRun, 'mergedCharacters'>,
): Promise<void> {
  await patchReferenceAnalysisRun(runId, changes)
  const run = await db.referenceAnalysisRuns.get(runId)
  if (!run || run.status !== 'active') return
  await patchReferenceActiveProjection(run.referenceId, changes as Partial<Reference>)
}

interface ReferenceRemovalReviewV1 {
  scope: WorkspaceScope
  tables?: Table[]
  assertBeforeRemoval?: (transaction: Transaction) => Promise<void>
  recordRemoval?: (transaction: Transaction) => Promise<void>
}

export function referenceRemovalTransactionTablesV1() {
  return scopeTransactionTables(db.references, db.referenceAnalysisRuns, db.referenceAnalysisSources, db.referenceChunkAnalysis, db.creativeRules)
}

export async function inspectReferenceRemovalV1(scope: WorkspaceScope, referenceId: number, transaction: Transaction,
  analysisRunId?: number) {
  const reference = await transaction.table<Reference, number>(db.references.name).get(referenceId)
  if (!reference?.id || !await assertRecordInScope(scope, 'references', reference, { owner: 'work' })) throw new SfProjectCopyError2("/source_1dd74abdaf44d209faa1ae1a", '参考资料不存在或不属于当前作品')
  const versions = await transaction.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name).where('referenceId').equals(referenceId)
    .filter(run => analysisRunId == null || run.id === analysisRunId).sortBy('version')
  const ownership = await Promise.all(versions.map(row => assertRecordInScope(scope, 'referenceAnalysisRuns', row, { owner: 'work' })))
  if (ownership.some(valid => !valid)) throw new SfProjectCopyError('/source_ec495caf83d5cc3e23599712', '参考关联了不属于当前作品的版本')
  if (analysisRunId != null && !versions.length) throw new SfProjectCopyError('/source_cfa5d5bf192d5f9897158eb7', '当前参考没有该分析版本')
  const runIds = versions.flatMap(row => row.id == null ? [] : [row.id])
  const chunks = transaction.table<ReferenceChunkAnalysis, number>(db.referenceChunkAnalysis.name)
  const [chunkIds, sourceRunIds, rules] = await Promise.all([
    (analysisRunId == null ? chunks.where('referenceId').equals(referenceId) : chunks.where('analysisRunId').equals(analysisRunId)).primaryKeys(),
    runIds.length ? transaction.table<ReferenceAnalysisSource, number>(db.referenceAnalysisSources.name).where('analysisRunId').anyOf(runIds).primaryKeys() : [],
    analysisRunId == null ? readOwnedRowsInTransactionV1<CreativeRules>(transaction, scope, 'creativeRules', { owner: 'work' }) : [],
  ])
  const affectedRules = rules.flatMap(rule => {
    const cited = parseLegacyIdArray(rule.citedReferenceIds)
    return rule.id != null && cited.includes(referenceId) ? [{ id: rule.id, updatedAt: rule.updatedAt, cited }] : []
  })
  return { reference, versions, runIds, chunkIds, sourceRunIds, affectedRules }
}

async function removeReferenceRecords(scope: WorkspaceScope, referenceId: number, review?: ReferenceRemovalReviewV1, analysisRunId?: number) {
  return db.transaction('rw', scopeTransactionTables(...referenceRemovalTransactionTablesV1(), ...review?.tables ?? []), async transaction => {
    const impact = await Dexie.waitFor(inspectReferenceRemovalV1(scope, referenceId, transaction, analysisRunId))
    if (analysisRunId != null && impact.versions[0].status === 'active') throw new SfProjectCopyError('/source_45a37d5ee4d2ce7e475ef12f', '不能删除当前激活版本，请先激活另一版本')
    if (review?.assertBeforeRemoval) await Dexie.waitFor(review.assertBeforeRemoval(transaction))
    const rules = transaction.table<CreativeRules, number>(db.creativeRules.name)
    for (const rule of impact.affectedRules) await rules.update(rule.id, {
      citedReferenceIds: JSON.stringify(rule.cited.filter(id => id !== referenceId)), updatedAt: Math.max(Date.now(), rule.updatedAt + 1),
    })
    await transaction.table<ReferenceChunkAnalysis, number>(db.referenceChunkAnalysis.name).bulkDelete(impact.chunkIds)
    await transaction.table<ReferenceAnalysisSource, number>(db.referenceAnalysisSources.name).bulkDelete(impact.sourceRunIds)
    await transaction.table<ReferenceAnalysisRun, number>(db.referenceAnalysisRuns.name).bulkDelete(impact.runIds)
    if (analysisRunId == null) await transaction.table<Reference, number>(db.references.name).delete(referenceId)
    if (review?.recordRemoval) await Dexie.waitFor(review.recordRemoval(transaction))
    return impact.reference.projectId
  })
}

export async function discardReferenceAnalysisRun(runId: number, review?: ReferenceRemovalReviewV1): Promise<void> {
  const existing = await db.referenceAnalysisRuns.get(runId)
  if (!existing) return
  const scope = review?.scope ?? (await requireRun(runId)).scope
  await removeReferenceRecords(scope, existing.referenceId, review, runId)
}

export async function deleteReferenceWithAnalysis(referenceId: number, review?: ReferenceRemovalReviewV1): Promise<number | undefined> {
  const existing = await db.references.get(referenceId)
  if (!existing?.id) return undefined
  const scope = review?.scope ?? (await requireReference(referenceId)).scope
  return removeReferenceRecords(scope, referenceId, review)
}

async function patchReferenceActiveProjection(referenceId: number, changes: Partial<Reference>, transaction?: Transaction): Promise<void> {
  const references = transaction?.table<Reference, number>(db.references.name) ?? db.references
  const existing = await references.get(referenceId)
  if (!existing) return
  const { ref, scope } = await requireReference(referenceId, transaction)
  const result = await adopt({
    projectId: ref.projectId,
    scope,
    target: 'references',
    recordId: referenceId,
    mode: 'replace',
    data: changes as Record<string, unknown>,
  }, transaction && { transaction, bindReferenceAnalysisTransaction: true })
  if (!result.written.length) throw new SfProjectCopyError("/source_5cdfdc23038482b4f332ca15", '参考资料激活投影写回失败')
}

export interface ReferenceAnalysisDiff {
  added: AnalysisDimension[]
  changed: AnalysisDimension[]
  removed: AnalysisDimension[]
  unchanged: AnalysisDimension[]
}

export function diffReferenceAnalysisChunks(
  active: ReferenceChunkAnalysis[],
  candidate: ReferenceChunkAnalysis[],
): ReferenceAnalysisDiff {
  const result: ReferenceAnalysisDiff = { added: [], changed: [], removed: [], unchanged: [] }
  for (const dimension of ANALYSIS_DIMENSIONS) {
    const before = normalizedDimension(active, dimension)
    const after = normalizedDimension(candidate, dimension)
    if (!before && after) result.added.push(dimension)
    else if (before && !after) result.removed.push(dimension)
    else if (before === after) result.unchanged.push(dimension)
    else result.changed.push(dimension)
  }
  return result
}

function normalizedDimension(
  chunks: ReferenceChunkAnalysis[],
  dimension: AnalysisDimension,
): string {
  return chunks
    .map(chunk => chunk[dimension])
    .filter((value): value is string => typeof value === 'string' && value !== '本块未涉及')
    .map(value => value.replace(/\s+/g, ' ').trim())
    .filter(Boolean)
    .join('\n')
}
