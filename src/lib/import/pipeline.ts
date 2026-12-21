import { ProjectCopyText as SfForwardedCopy, projectCopyErrorMessage } from "../../i18n/project-copy-value"
import { getProjectCopy } from '../../i18n/project-copy-browser'
/** File admission and explicit progress for the author-confirmed import. */
import Dexie, { type Table, type Transaction } from 'dexie'
import {
  cancelImportSessionInScopeV1, claimImportedReferenceAnalysisInTransactionV1, importedReferenceAnalysisStartTablesV1, hashImportChunkTextV1, ImportSessionAuthorityError, ImportSessionUnavailableError,
  readImportSessionAuthorityInTransactionV1, readImportSessionAuthorityV1, verifyImportProjectTargetGroupV1, useImportSessionStore,
} from '../../stores/import-session'
import { useImportStatusStore, type ImportStatusState } from '../../stores/import-status'
import type { ImportSession } from '../types'
import { db } from '../db/schema'
import { scopeTransactionTables } from '../workspace/scope'
import {
  registerChunkTexts as _registerChunkTexts,
  hasChunkTexts as _hasChunkTexts,
  clearChunkTexts as _clearChunkTexts,
  captureChunkTextReaderV1,
} from './chunk-text-registry'
import { applyChunkResult, importChunkAdoptionTablesV1, refreshImportedChunkStoresV1,
  type ApplyChunkCounts, type ConfirmedChunkWrites } from './chunk-writer'
import { createDocumentImportChunkCandidateV1, readDocumentImportChunkEvidenceV1, type DocumentImportParseAuthorityV1 } from './document-parse-durable'
import { addReferenceInTransactionV1, importedReferenceDataV1, referenceCreationTablesV1, useReferenceStore } from '../../stores/reference'
import { writeShallowAnalysisFromTechniques, registerRefChunks, runRefAnalysis, type ReferenceAnalysisExecutionGuardV1 } from '../reference-analysis/pipeline'
import { createReferenceAnalysisRun, listReferenceAnalysisRuns, type ReferenceAnalysisFirstStartGuardV1 } from '../reference-analysis/lifecycle'
import { runCharacterMerge } from './character-merge'

// 保留原有 API：UI / 其他模块一直从 pipeline 引入这三个函数。
export const registerChunkTexts = _registerChunkTexts
export const hasChunkTexts = _hasChunkTexts
export const clearChunkTexts = _clearChunkTexts

/** 控制器：用户暂停 / 取消时切给 pipeline */
let activeController: AbortController | null = null
let activePauseFlag = { paused: false, cancelled: false }

export function pausePipeline() {
  activePauseFlag.paused = true
  activeController?.abort()
  useImportStatusStore.getState().setPhase('paused')
  useImportStatusStore.getState().pushActivity('warn', new SfForwardedCopy('/source_2d8445bebbfcf5d30742ff8a', '⏸ 用户暂停'))
}

export function cancelPipeline() {
  activePauseFlag.paused = true
  activePauseFlag.cancelled = true
  activeController?.abort()
  useImportStatusStore.getState().setPhase('idle')
  useImportStatusStore.getState().pushActivity('warn', new SfForwardedCopy('/source_37139e3b124793a52c182e2b', '✕ 用户取消任务'))
}

export function isPipelineRunning() {
  return activeController !== null && !activePauseFlag.paused
}

/** Small legacy inputs are captured and checked in full. Immutable Blob readers
 * retain only the selected chunk; registration already checked the frozen source. */
async function captureImportSource(session: ImportSession) {
  const captured = captureChunkTextReaderV1(session.id!)
  if (!captured.lazy) {
    const seen = new Set<number>()
    for (const chunk of session.chunks) {
      const text = await captured.read(chunk.index)
      if (seen.has(chunk.index) || !text || await hashImportChunkTextV1(text) !== chunk.sourceTextHash)
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_71a2ab636b498fb6bed98560",'分块原文不完整或与已确认文件不一致；请重新上传原文件后继续。'))
      seen.add(chunk.index)
    }
  }
  return captured
}

export async function readPendingDocumentImportV1(input: { sessionId: number; projectId: number }) {
  const session = await readImportSessionAuthorityV1(input.sessionId, input.projectId)
  const first = session.chunks.find(chunk => chunk.status !== 'done')
  if (!first?.durableParse || session.status === 'cancelled') return null
  return readDocumentImportChunkEvidenceV1({ ...input, chunkIndex: first.index })
}

/** An explicit start/continue can submit at most one previously unsent chunk.
 * Pending/unknown/returned attempts are read-only and never replayed. */
export async function runSession(
  args: { sessionId: number; projectId: number; signal?: AbortSignal },
  options?: DocumentImportParseAuthorityV1 & { expectedChunkIndex: number },
): Promise<void> {
  args = { ...args }
  args.signal?.throwIfAborted()
  const { sessionId, projectId } = args
  const sessionStore = useImportSessionStore.getState()
  const status = useImportStatusStore.getState()
  if (activeController) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_03dbb91d410c93bd0b94a99a",'已有导入任务在处理，请稍后继续。'))
  const session = await readImportSessionAuthorityV1(sessionId, projectId)
  if (activeController) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_03dbb91d410c93bd0b94a99a",'已有导入任务在处理，请稍后继续。'))
  if (session.status === 'cancelled' || session.status === 'done')
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_0e37dcf9d90535c578b30202",'已结束的导入不能再次发送模型请求。'))
  const first = session.chunks.find(chunk => chunk.status !== 'done')
  if (options && first?.index !== options.expectedChunkIndex)
    throw new ImportSessionAuthorityError(new SfForwardedCopy('/source_be5f102980ebfb0b5ab463d5', '当前分块与已确认的下一块不一致；请重新查看导入。'))
  const attach = (phase: 'running' | 'paused' | 'failed' | 'done') => status.attachSession({
    sessionId, filename: session.filename, totalChunks: session.totalChunks, phase,
    finishedChunks: session.chunks.filter(chunk => chunk.status === 'done').length,
    failedChunks: session.chunks.filter(chunk => chunk.status === 'failed').length,
  })
  const controller = new AbortController()
  const abortFromCaller = () => controller.abort()
  args.signal?.addEventListener('abort', abortFromCaller, { once: true })
  if (args.signal?.aborted) controller.abort()
  const control = { paused: false, cancelled: false }
  activeController = controller
  activePauseFlag = control
  try {
    if (!first) {
      if (session.importTarget === 'reference') attach('paused')
      return
    }
    if (first.durableParse) {
      const evidence = await readPendingDocumentImportV1(args)
      attach(evidence?.candidate ? 'paused' : 'failed')
      if (!evidence?.candidate) status.setFatalError(new SfForwardedCopy('/source_6c54b4cf9d25d0df367b8609', '已有尝试记录。可查看原证据，继续操作不会再次发送本块。'))
      return
    }
    if (session.importTarget === 'reference' && session.chunks.some(chunk => chunk.status === 'done' && !chunk.durableParse?.confirmation))
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_82a298a42122097b82037923",'旧参考结果没有作者确认；原记录仍可查看，请明确新建导入。'))
    if (first.attempts !== 0 || first.status === 'running' || first.status === 'failed')
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_70c37cac9fe83ec1cebed80d",'旧会话的本块已有发送记录，无法证明结果。可查看历史，请明确新建导入以重新解析。'))
    const source = await captureImportSource(session)
    controller.signal.throwIfAborted()
    await readImportSessionAuthorityV1(sessionId, projectId, session)
    attach('running')
    status.setActiveChunk(first.index, 1)
    await createDocumentImportChunkCandidateV1({ ...args, chunkIndex: first.index,
      signal: controller.signal, sourceText: await source.read(first.index) }, options)
    status.setActiveChunk(null)
    status.setPhase('paused')
    status.pushActivity('success', new SfForwardedCopy('/source_ec0c9632e1168df529b795a0',
      `第 ${first.index + 1} 块解析完成，等待你审查并确认。`, { p0: first.index + 1 }), first.index)
    await sessionStore.load(sessionId)
  } catch (error) {
    if (controller.signal.aborted) {
      if (control.cancelled) await cancelImportSessionInScopeV1(args)
      else if (useImportStatusStore.getState().sessionId === sessionId) {
        status.setActiveChunk(null)
        status.setPhase('paused')
      }
      return
    }
    const message = projectCopyErrorMessage(error) ?? (error instanceof Error ? error.message : String(error))
    attach('failed')
    status.setFatalError(message)
    status.pushActivity('error', message)
  } finally {
    args.signal?.removeEventListener('abort', abortFromCaller)
    if (activeController === controller) activeController = null
  }
}

export const cancelPausedDocumentImportV1 = cancelImportSessionInScopeV1

export function referenceDocumentReuseTablesV1() {
  return scopeTransactionTables(db.importSessions, db.worldGroups, ...referenceCreationTablesV1())
}

interface ReferenceDocumentReuseApprovalV1 {
  referenceId?: number
  execution: ReferenceAnalysisExecutionGuardV1
  transactionTables: readonly Table[]
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
  recordReference: (referenceId: number, transaction: Transaction) => Promise<void>
  recordAnalysis: (referenceId: number, runId: number, transaction: Transaction) => Promise<void>
}

/** 从已确认的导入落地项目参考，再按原来源生成浅层或深层分析。 */
export async function applyReferenceFromSession(
  projectId: number,
  session: ImportSession,
  sessionId: number,
  statusStore?: Pick<ImportStatusState, 'pushActivity'>,
  depthOverride?: import('../types').ReferenceAnalysisDepth,
  approved?: ReferenceDocumentReuseApprovalV1,
): Promise<number> {
  const original = await readImportSessionAuthorityV1(sessionId, projectId, session)
  requireConfirmedImport(original)
  const depth = depthOverride ?? original.analysisDepth ?? 'quick'
  if (original.importTarget === 'reference') {
    if (original.publishedReferenceId == null || depth !== (original.analysisDepth ?? 'quick'))
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_0bd3ab2fe46f4d8d97415215",'请从原参考打开对应的分析版本。'))
    await runPublishedReferenceAnalysisV1({ projectId, sessionId }, statusStore)
    return original.publishedReferenceId
  }
  const chunks = depth === 'deep' ? await captureImportSource(original) : null
  await readImportSessionAuthorityV1(sessionId, projectId, original)
  const data = importedReferenceDataV1({ ...original, id: sessionId }, depth)
  const refId = approved
    ? await db.transaction('rw', scopeTransactionTables(...referenceDocumentReuseTablesV1(), ...approved.transactionTables), async transaction => {
      const live = await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(sessionId, projectId, original))
      requireConfirmedImport(live)
      await Dexie.waitFor(approved.assertCommitAuthority(transaction))
      const id = approved.referenceId ?? await Dexie.Promise.resolve(addReferenceInTransactionV1(data, { scope: live.targetScope, transaction }))
      const reference = await transaction.table(db.references.name).get(id)
      if (!reference || reference.projectId !== live.projectId || reference.workId !== live.targetScope.workId ||
        reference.importSessionId !== live.id || reference.fileHash !== live.fileHash || reference.analysisDepth !== depth)
        throw new ImportSessionAuthorityError(new SfForwardedCopy('/source_7ab7c576cbee8d3dcb4c3747', '该参考与已确认的原导入不一致。'))
      await Dexie.waitFor(approved.recordReference(id, transaction))
      return id
    })
    : await useReferenceStore.getState().addReference(data, original.targetScope)
  if (approved) await useReferenceStore.getState().loadAll(original.targetScope).catch(() => undefined)
  if ((await listReferenceAnalysisRuns(refId)).length) return refId
  await analyzeConfirmedReference(refId, { ...original, id: sessionId }, depth, chunks, statusStore, {
    transactionTables: [...referenceDocumentReuseTablesV1(), ...approved?.transactionTables ?? []],
    reusedProjectImport: true,
    async claimInTransaction(runId) {
      requireConfirmedImport(await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(sessionId, projectId, original)))
      const transaction = Dexie.currentTransaction!
      if (approved) {
        await Dexie.waitFor(approved.assertCommitAuthority(transaction))
        await Dexie.Promise.resolve(approved.recordAnalysis(refId, runId, transaction))
      }
    },
  }, approved?.execution)
  return refId
}

function requireConfirmedImport(session: ImportSession) {
  if (session.status !== 'done' || !session.chunks.every(chunk => chunk.status === 'done' && chunk.durableParse?.confirmation))
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_2f5908b8cf085eb42f5b678f",'原导入没有完整作者确认，历史结果仅可查看。'))
}

const analyzingReferences = new Set<number>()

export async function runPublishedReferenceAnalysisV1(
  input: { projectId: number; sessionId: number },
  statusStore?: Pick<ImportStatusState, 'pushActivity'>,
  approved?: { claimKey: string; execution: ReferenceAnalysisExecutionGuardV1; assertCommitAuthority: (transaction: Transaction) => Promise<void> },
): Promise<void> {
  approved?.execution.signal.throwIfAborted()
  const original = await readImportSessionAuthorityV1(input.sessionId, input.projectId)
  requireConfirmedImport(original)
  const refId = original.publishedReferenceId
  if (original.importTarget !== 'reference' || refId == null) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_66e5b25ab3320cf9b1a49384",'未找到原确认发布的项目参考。'))
  const depth = original.analysisDepth ?? 'quick'
  if (analyzingReferences.has(refId)) return
  analyzingReferences.add(refId)
  try {
    // Existing durable reference analysis owns resume/retry after its first start.
    if ((await listReferenceAnalysisRuns(refId)).length > 0) return
    const chunks = depth === 'deep' ? await captureImportSource(original) : null
    const session = { ...original, id: input.sessionId }
    const firstStart: ReferenceAnalysisFirstStartGuardV1 = {
      transactionTables: importedReferenceAnalysisStartTablesV1(),
      claimInTransaction: runId => claimImportedReferenceAnalysisInTransactionV1(session, approved && {
        runId, claimKey: approved.claimKey, assertCommitAuthority: approved.assertCommitAuthority,
      }),
    }
    await analyzeConfirmedReference(refId, session, depth, chunks, statusStore, firstStart, approved?.execution)
  } finally {
    analyzingReferences.delete(refId)
  }
}

async function analyzeConfirmedReference(
  refId: number, session: ImportSession & { id: number }, depth: 'quick' | 'deep',
  captured: Awaited<ReturnType<typeof captureImportSource>> | null,
  statusStore?: Pick<ImportStatusState, 'pushActivity'>,
  firstStart?: ReferenceAnalysisFirstStartGuardV1,
  authority?: ReferenceAnalysisExecutionGuardV1,
): Promise<void> {
  const verify = () => readImportSessionAuthorityV1(session.id, session.projectId, session)
  await verify()
  if (depth === 'deep') {
    if (!captured) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_a8605d4c0d6d2f94f2ae4053",'深层分析需要完整原文件。'))
    const plan = session.chunks.map(({ index, startChar, endChar, charCount, label }) => ({ index, startChar, endChar, charCount, label }))
    const sourceChunks = []
    for (const { index, startChar, endChar, charCount, label } of captured.lazy ? [] : plan) {
      authority?.signal.throwIfAborted()
      const text = await captured.read(index)
      if (!text) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_a8605d4c0d6d2f94f2ae4053",'深层分析需要完整原文件。'))
      sourceChunks.push({ index, startChar, endChar, charCount, label, text })
    }
    const run = await createReferenceAnalysisRun({
      referenceId: refId, depth, sourceFilename: session.filename, fileHash: session.fileHash,
      totalChars: session.totalChars, expectedChunks: plan.length,
      sourceKind: 'unknown', usageScope: 'analysis-only',
      rightsNote: getProjectCopy().text('/source_94ba1fc9562773665e8635fe'), rightsConfirmed: false,
      signal: authority?.signal,
      ...(captured.lazy ? { sourceReader: { chunks: plan, read: captured.read } } : { sourceChunks }),
    }, firstStart)
    if (!captured.lazy) registerRefChunks(run.id!, sourceChunks)
    statusStore?.pushActivity('info', new SfForwardedCopy('/source_e842cb140e3198f6a83d79bb', `开始深层分析（${plan.length} 块）`, { p0: plan.length }))
    await verify()
    await runRefAnalysis(refId, run.id, authority)
  } else {
    await writeShallowAnalysisFromTechniques(refId, session.merged.writingTechniques,
      { filename: session.filename, fileHash: session.fileHash, totalChars: session.totalChars }, firstStart)
    statusStore?.pushActivity('success', new SfForwardedCopy('/source_0aef97da740e752f43b93fea', '浅层作品分析已完成'))
  }
}

export function projectDocumentReuseTablesV1() {
  return scopeTransactionTables(db.importSessions, db.worldGroups, ...importChunkAdoptionTablesV1())
}

interface ProjectDocumentReuseApprovalV1 {
  transactionTables: readonly Table[]
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
  record: (transaction: Transaction, counts: ApplyChunkCounts, writes: ConfirmedChunkWrites) => Promise<void>
}

/** 把已确认会话的设定、人物与大纲落到目标作品，沿用原解析结果。 */
export async function applyProjectFromSession(
  projectId: number,
  session: ImportSession,
  worldGroupId: number | null = null,
  statusStore?: Pick<ImportStatusState, 'pushActivity'>,
  explicitReferenceReuse = false,
  approved?: ProjectDocumentReuseApprovalV1,
): Promise<ApplyChunkCounts> {
  if (session.id == null) throw new ImportSessionUnavailableError()
  const original = await readImportSessionAuthorityV1(session.id, projectId, session)
  requireConfirmedImport(original)
  if (original.importTarget === 'reference' && !explicitReferenceReuse)
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_a0ba972135813fc1d2cb0998",'仅参考的结果需要作者明确选择写入设定库。'))
  if (original.importTarget === 'project' && worldGroupId != null && worldGroupId !== original.targetWorldGroupId)
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_5c9757243073936ff5511145",'不能将导入结果静默改写到其他世界组。'))
  const group = original.importTarget === 'project' ? original.targetWorldGroupId ?? null : worldGroupId
  await verifyImportProjectTargetGroupV1(original.targetScope, group)
  const counts = approved
    ? await db.transaction('rw', scopeTransactionTables(...projectDocumentReuseTablesV1(), ...approved.transactionTables), async transaction => {
      const live = await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(session.id!, projectId, original))
      requireConfirmedImport(live)
      await Dexie.waitFor(verifyImportProjectTargetGroupV1(live.targetScope, group))
      await Dexie.waitFor(approved.assertCommitAuthority(transaction))
      const writes: ConfirmedChunkWrites = []
      const result = await Dexie.Promise.resolve(applyChunkResult(live.targetScope, live.merged, group, undefined, writes))
      await Dexie.waitFor(approved.record(transaction, result, writes))
      return result
    })
    : await applyChunkResult(original.targetScope, original.merged, group, async () => {
      await readImportSessionAuthorityV1(session.id!, projectId, original)
      await verifyImportProjectTargetGroupV1(original.targetScope, group)
    })
  if (approved) await Promise.allSettled([refreshImportedChunkStoresV1(original.targetScope, group)])
  await runCharacterMerge({ projectId, sessionId: original.id!, isFinal: true })
  statusStore?.pushActivity('success', new SfForwardedCopy('/source_b8a2d0e129b869a8ed96de04',
    `📥 已灌入设定库：世界观 +${counts.worldviewFields} 字段 · 角色 +${counts.characters} · 大纲 +${counts.outlineNodes}`,
    { p0: counts.worldviewFields, p1: counts.characters, p2: counts.outlineNodes }))
  return counts
}

/** 单独重试某个失败的块（用户在 ReportModal 里点的"重试失败块"） */
export async function retryFailedChunks(args: {
  sessionId: number
  projectId: number
}): Promise<void> {
  await runSession(args)
}
