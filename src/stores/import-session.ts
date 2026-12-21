import { ProjectCopyText as SfForwardedCopy, ProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../i18n/project-copy-value"
/**
 * 导入会话 CRUD store。
 *
 * 薄薄地封一层 Dexie 访问，让 pipeline.ts 和 UI 都不用直接摸 db。
 */
import { create } from 'zustand'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import type { ImportSession, ImportLog, ChunkState, NonTextImportDiagnosticsV1 } from '../lib/types/import-session'
import type { ImportFileBlob } from '../lib/types/import-file'
import type { WorkspaceScope } from '../lib/types/world-ownership'
import { resolveScope, scopeTransactionTables } from '../lib/workspace/scope'
import { sha256BinaryV1 } from '../lib/media/blob-store'
import { hashNarrativeBlobV1 } from '../lib/narrative-domain/sha256'
import { detachDocumentImportOriginV1 } from '../lib/import/document-parse-backup-privacy'

interface ImportSessionStore {
  /** 当前激活的 session（null = 没跑任何任务） */
  current: ImportSession | null

  /** 加载某 session 到内存；不存在返回 null */
  load: (sessionId: number) => Promise<ImportSession | null>
  /** 扫描项目里的未完成 session（用于断点续跑提示） */
  findUnfinished: (projectId: number) => Promise<ImportSession | null>
  /** 扫描项目里"已完成、可复用解析"的最新 session（解析一次·多次落地） */
  findReusableCompleted: (projectId: number) => Promise<ImportSession | null>
  /** 清除内存中的 current（不删除 DB） */
  clear: () => void
  /** 创建新 session 并持久化 */
  create: (data: Omit<ImportSession, 'id' | 'createdAt' | 'updatedAt'>, options?: {
    original: File
    signal?: AbortSignal
    authorityTables?: readonly Table[]
    assertCommitAuthority: (transaction: Transaction) => Promise<void>
  }) => Promise<number>
  /** 覆盖更新（部分字段） */
  patch: (sessionId: number, partial: Partial<ImportSession>) => Promise<void>
  /** 更新某个 chunk 的状态 */
  patchChunk: (sessionId: number, chunkIndex: number, partial: Partial<ChunkState>) => Promise<void>
  /** 追加日志到 DB */
  log: (sessionId: number, chunkIndex: number, level: ImportLog['level'], message: string) => Promise<void>
  /** 原子删除 session、全部日志与原文（用户明确放弃任务时） */
  deleteSession: (sessionId: number, approved?: ImportSessionRemovalApprovalV1) => Promise<void>
  /** 取 session 的日志（给 Activity Log 回放） */
  listLogs: (sessionId: number, limit?: number) => Promise<ImportLog[]>

  // ── Phase 18 方案 A：Blob 持久化 ────────────────────────────
  /** 把上传的 File / Blob 作为原文存档（免得浏览器关了要重传） */
  saveBlob: (sessionId: number, filename: string, blob: Blob, fileHash: string, approved?: ImportOriginalRestoreApprovalV1) => Promise<void>
  /** 读取 Blob 存档 */
  loadBlob: (sessionId: number) => Promise<ImportFileBlob | null>
  /** 显式删除 Blob 存档；关闭报告或开始另一任务不等于删除原件。 */
  deleteBlob: (sessionId: number) => Promise<void>
}


/** A deleted Session/Project is a terminal interruption, not a retryable
 * Blob-storage failure. Consumers must stop without recreating its records. */
export class ImportSessionUnavailableError extends SfNativeDiagnosticError {
  constructor() {
    super(new SfForwardedCopy('/source_7f4f395f047a1481bbb6e510', '导入会话或所属项目已删除，无法继续本次导入。'))
    this.name = 'ImportSessionUnavailableError'
  }
}

// These checks only run inside the caller's write transaction. Persisted roots,
// rather than the current store cache or active Work, authorize this local write.
async function requireImportProject(projectId: number): Promise<void> {
  if (typeof projectId !== 'number' || !await db.projects.get(projectId)) {
    throw new ImportSessionUnavailableError()
  }
}
async function requireImportSession(sessionId: number): Promise<ImportSession> {
  const session = await db.importSessions.get(sessionId)
  if (!session) throw new ImportSessionUnavailableError()
  await requireImportProject(session.projectId)
  return session
}

export class ImportSessionAuthorityError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment) {
    super(message)
    this.name = 'ImportSessionAuthorityError'
  }
}

const SHA256 = /^[a-f0-9]{64}$/

function importFileRecord(sessionId: number, filename: string, blob: Blob, fileHash: string): ImportFileBlob {
  return { sessionId, filename, fileSize: blob.size, fileHash, blob, createdAt: now() }
}

export async function hashImportChunkTextV1(text: string): Promise<string> {
  return sha256BinaryV1(new TextEncoder().encode(text).buffer)
}

function sameScope(left: WorkspaceScope | undefined, right: WorkspaceScope | undefined): boolean {
  return left?.projectId === right?.projectId && left?.worldId === right?.worldId && left?.workId === right?.workId
}

async function assertImportTarget(
  row: Pick<ImportSession, 'projectId' | 'importTarget' | 'targetWorldGroupId'>,
  scope: WorkspaceScope,
): Promise<void> {
  if (row.projectId !== scope.projectId) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_eea4e7bbc4828af9391ea158",'导入目标不属于原工作区。'))
  const project = await db.projects.get(scope.projectId)
  if (!project) throw new ImportSessionUnavailableError()
  const groupId = row.targetWorldGroupId ?? null
  if (row.importTarget === 'reference') {
    if (groupId !== null) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_62ca6f61401bf5d9f70c3265",'项目参考不能绑定写入世界组。'))
    return
  }
  if (row.importTarget !== 'project' || (project.enableMultiWorld && groupId === null))
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_c8e09f64f6eea3c09a1449cb",'请确认本次导入的原目标世界组。'))
  if (groupId !== null) {
    const group = await db.worldGroups.get(groupId)
    if (!group || group.projectId !== scope.projectId || group.worldId !== scope.worldId)
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_b6360955a9164a6fe24db1d5",'导入目标世界组已删除或不属于原世界。'))
  }
}

export async function verifyImportProjectTargetGroupV1(scope: WorkspaceScope, worldGroupId: number | null): Promise<void> {
  await assertImportTarget({ projectId: scope.projectId, importTarget: 'project', targetWorldGroupId: worldGroupId }, scope)
}

function sameChunkIdentity(left: ChunkState, right: ChunkState): boolean {
  return left.index === right.index && left.startChar === right.startChar && left.endChar === right.endChar &&
    left.charCount === right.charCount && left.label === right.label && left.sourceTextHash === right.sourceTextHash
}

function sameImportIdentity(left: ImportSession, right: ImportSession): boolean {
  return left.id === right.id && left.projectId === right.projectId && sameScope(left.targetScope, right.targetScope) &&
    left.admissionUid === right.admissionUid && left.originalSha256 === right.originalSha256 && left.sourceInput === right.sourceInput &&
    (left.status === 'archived') === (right.status === 'archived') && JSON.stringify(left.archivedSource) === JSON.stringify(right.archivedSource) &&
    left.fileHash === right.fileHash && left.totalChars === right.totalChars &&
    left.totalChunks === right.totalChunks && left.chunkSize === right.chunkSize && left.importTarget === right.importTarget &&
    left.targetWorldGroupId === right.targetWorldGroupId && left.analysisDepth === right.analysisDepth &&
    left.chunks.length === right.chunks.length && left.chunks.every((chunk, i) => sameChunkIdentity(chunk, right.chunks[i]))
}

export function hasFrozenImportIdentityV1(session: ImportSession): boolean {
  return session.targetScope != null && session.status !== 'archived' && session.chunks.length === session.totalChunks &&
    session.chunks.every(chunk => typeof chunk.sourceTextHash === 'string' && SHA256.test(chunk.sourceTextHash))
}

export function hasArchivedImportOriginalV1(session: ImportSession): boolean {
  return session.status === 'archived' && session.targetScope != null && session.archivedSource != null &&
    session.sourceInput === undefined && session.totalChars === 0 && session.totalChunks === 0 &&
    session.chunks.length === 0 && session.chunkSize === 0 &&
    typeof session.originalSha256 === 'string' && SHA256.test(session.originalSha256) && session.fileHash === session.originalSha256
}

async function readScopedImportAuthorityInTransaction(
  sessionId: number,
  projectId: number,
  expected?: ImportSession,
  originalOnly = false,
): Promise<ImportSession & { targetScope: WorkspaceScope }> {
  const row = await requireImportSession(sessionId)
  if (row.projectId !== projectId || (expected && !sameImportIdentity(row, expected)))
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_a3b6555a25a5cd511389883f",'导入会话、原文或目标已经变化；请返回原会话重新确认。'))
  if (!row.targetScope || (!hasFrozenImportIdentityV1(row) && !(originalOnly && hasArchivedImportOriginalV1(row))))
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_a344ba306618dc42981dcc6b",'这份旧导入没有保存准确的原文和落点；可查看原报告，请重新选择原文件和目标开始新任务。'))
  const scope = await resolveScope({ scope: row.targetScope, projectId })
  const project = await db.projects.get(projectId)
  if (project?.activeWorldId !== scope.worldId || project?.activeWorkId !== scope.workId)
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_f4e9db9d59ee0839b73b7e94",'当前世界或作品已切换。请回到原导入目标后继续。'))
  await assertImportTarget(row, scope)
  return { ...row, targetScope: scope }
}

/** Caller must include the scoped importSessions and worldGroups tables. */
export function readImportSessionAuthorityInTransactionV1(sessionId: number, projectId: number, expected?: ImportSession) {
  return readScopedImportAuthorityInTransaction(sessionId, projectId, expected)
}

/** Freeze the exact local source and destination before reading or dispatching anything. */
export function readImportSessionAuthorityV1(sessionId: number, projectId: number, expected?: ImportSession) {
  return db.transaction('r', scopeTransactionTables(db.importSessions, db.worldGroups), async () =>
    Dexie.waitFor(readImportSessionAuthorityInTransactionV1(sessionId, projectId, expected)))
}

export function readImportOriginalAuthorityV1(sessionId: number, projectId: number, expected: ImportSession) {
  return db.transaction('r', scopeTransactionTables(db.importSessions, db.worldGroups), async () =>
    Dexie.waitFor(readScopedImportAuthorityInTransaction(sessionId, projectId, expected, true)))
}

/** An archive has the same local owner and lifecycle as a parsed original. */
export async function archiveNonTextImportSourceV1(input: {
  scope: WorkspaceScope
  original: File
  diagnostics: NonTextImportDiagnosticsV1
  destination: Pick<ImportSession, 'importTarget' | 'targetWorldGroupId' | 'analysisDepth'>
  signal: AbortSignal
  admissionUid?: string
  sourceSha256?: string
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
}) {
  const { original, diagnostics, signal, scope, destination } = input
  const { textLayerReportLineV1 } = await import('../lib/doc-parser')
  const originalSha256 = input.sourceSha256 ?? await hashNarrativeBlobV1(original, signal)
  signal.throwIfAborted()
  return useImportSessionStore.getState().create({
    ...destination, projectId: scope.projectId, targetScope: scope, admissionUid: input.admissionUid ?? crypto.randomUUID(),
    filename: original.name, fileHash: originalSha256, originalSha256, archivedSource: diagnostics,
    totalChars: 0, totalChunks: 0, chunkSize: 0, chunks: [], status: 'archived',
    merged: { worldview: {}, characters: [], outline: [], codexCandidates: [] }, rollingContext: '',
    finalReport: textLayerReportLineV1({ filename: original.name, sizeBytes: original.size, pageCount: diagnostics.pageCount, status: 'empty' }),
  }, { original, signal, assertCommitAuthority: input.assertCommitAuthority })
}

export async function listArchivedImportSourcesV1(scope: WorkspaceScope) {
  return db.importSessions.where('projectId').equals(scope.projectId)
    .filter(row => row.status === 'archived' && sameScope(row.targetScope, scope))
    .reverse().sortBy('updatedAt')
}

function sameDurableParse(left: ChunkState['durableParse'], right: ChunkState['durableParse']): boolean {
  return left?.claimKey === right?.claimKey && left?.runId === right?.runId &&
    JSON.stringify(left?.confirmation) === JSON.stringify(right?.confirmation)
}

export async function reserveImportChunkParseV1(session: ImportSession & { id: number }, index: number,
  claimKey: string = crypto.randomUUID()): Promise<string> {
  return db.transaction('rw', scopeTransactionTables(db.importSessions, db.worldGroups), async () => {
    const row = await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(session.id, session.projectId, session))
    if (row.status === 'cancelled' || row.status === 'done') throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_f7715cf53696047c7d268e7d",'已结束的导入不能创建新候选。'))
    const chunk = row.chunks[index]
    if (!chunk || chunk.index !== index || row.chunks.find(item => item.status !== 'done')?.index !== index)
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_00d5b4597a921efa822b6ced",'请先完成前面的分块确认。'))
    if (chunk.durableParse)
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_efe59495340c6e59b3416f0a",'原分块已有候选或尝试记录；请核对原记录，不能再次发送。'))
    const chunks = row.chunks.map(item => item.index === index ? { ...item, durableParse: { claimKey, runId: null } } : item)
    await db.importSessions.update(session.id, { chunks, updatedAt: Date.now() })
    return claimKey
  })
}

export async function bindImportChunkParseRunV1(
  session: ImportSession & { id: number }, index: number, claimKey: string, runId: number,
): Promise<void> {
  await db.transaction('rw', scopeTransactionTables(db.importSessions, db.worldGroups, db.agentRuns), async () => {
    const row = await requireImportSession(session.id)
    if (!row.targetScope || !sameImportIdentity(row, session)) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_255710d8ff8e5f5e9c70b11b",'原导入会话已变化。'))
    const scope = await resolveScope({ scope: row.targetScope })
    const chunk = row.chunks[index], run = await db.agentRuns.get(runId)
    if (!chunk?.durableParse || chunk.durableParse.claimKey !== claimKey || chunk.durableParse.runId !== null ||
      !run || run.projectId !== scope.projectId || run.workId !== scope.workId)
      throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_5f656d4b5e9f60b27c2d39bf",'不能替换或跨作品绑定原分块候选运行。'))
    const chunks = row.chunks.map(item => item.index === index ? { ...item, durableParse: { claimKey, runId } } : item)
    await db.importSessions.update(session.id, { chunks, updatedAt: Date.now() })
  })
}

export async function cancelImportSessionInScopeV1(input: { sessionId: number; projectId: number }, options?: {
  expectedUpdatedAt: number
  assertCommitAuthority: () => Promise<void>
}): Promise<void> {
  return db.transaction('rw', scopeTransactionTables(db.importSessions, db.worldGroups), async () => {
    const row = await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(input.sessionId, input.projectId))
    if (options && row.updatedAt !== options.expectedUpdatedAt)
      throw new ImportSessionAuthorityError(new SfForwardedCopy('/source_720588b22761782550897d41', '导入已经变化；请重新查看原任务。'))
    if (row.status === 'cancelled' || row.status === 'done') return
    await db.importSessions.update(input.sessionId, { status: 'cancelled', updatedAt: Date.now() })
    if (options) await Dexie.waitFor(options.assertCommitAuthority())
  })
}

export function importedReferenceAnalysisStartTablesV1() {
  return scopeTransactionTables(db.importSessions, db.worldGroups, db.references)
}

/** Called inside the first ReferenceAnalysis Run/source write. No model has
 * started yet; if creation aborts, the whole claim rolls back naturally. */
export async function claimImportedReferenceAnalysisInTransactionV1(session: ImportSession & { id: number }, approved?: {
  claimKey: string; runId: number; assertCommitAuthority: (transaction: Transaction) => Promise<void>
}): Promise<void> {
  const transaction = Dexie.currentTransaction
  if (!transaction || transaction.db !== db || transaction.mode !== 'readwrite' || !transaction.active ||
    importedReferenceAnalysisStartTablesV1().some(table => !transaction.storeNames.includes(table.name)))
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_b2046b954f3b15289c2e3543",'缺少原项目参考分析写入事务。'))
  const original = await Dexie.waitFor(readImportSessionAuthorityInTransactionV1(session.id, session.projectId, session))
  const refId = original.publishedReferenceId
  if (original.importTarget !== 'reference' || original.status !== 'done' || refId == null ||
    refId !== session.publishedReferenceId || !original.chunks.every(chunk => chunk.durableParse?.confirmation))
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_9390b8b06daad0da1531d058",'未找到已确认的原项目参考。'))
  const ref = await transaction.table(db.references.name).get(refId)
  if (!ref || ref.projectId !== original.projectId || ref.workId !== original.targetScope.workId || ref.importSessionId !== original.id)
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_48d9a0435f41719c73574ae9",'原项目参考已删除或不属于当前作品。'))
  if (original.referenceAnalysisStartedAt != null)
    throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_b1357a08e4f626939820878b",'原分析已开始过。请在项目参考中查看或恢复。'))
  const sessions = transaction.table<ImportSession, number>(db.importSessions.name)
  if (approved) await Dexie.waitFor(approved.assertCommitAuthority(transaction))
  if (!await sessions.update(session.id, {
    referenceAnalysisStartedAt: Date.now(),
    ...(approved && { referenceAnalysisStart: { claimKey: approved.claimKey, runId: approved.runId } }),
  }))
    throw new ImportSessionUnavailableError()
}

const now = () => Date.now()

interface ImportSessionRemovalApprovalV1 {
  transactionTables: readonly Table[]
  assertBeforeRemoval: (transaction: Transaction) => Promise<void>
  recordRemoval: (transaction: Transaction) => Promise<void>
}

interface ImportOriginalRestoreApprovalV1 {
  session: ImportSession & { id: number }
  sourceSha256: string
  signal: AbortSignal
  transactionTables: readonly Table[]
  assertBeforeSave: (transaction: Transaction) => Promise<void>
  recordSave: (saved: ImportFileBlob, transaction: Transaction) => Promise<void>
}

export function importSessionRemovalTablesV1() {
  return scopeTransactionTables(db.importSessions, db.importLogs, db.importFiles, db.agentRuns)
}

export async function inspectImportSessionRemovalV1(sessionId: number, transaction: Transaction) {
  const logs = transaction.table<ImportLog, number>(db.importLogs.name)
  const originals = transaction.table<ImportFileBlob, number>(db.importFiles.name)
  const [logCount, original] = await Promise.all([logs.where('sessionId').equals(sessionId).count(), originals.get(sessionId)])
  return { logCount, original: original ? { size: original.fileSize, hash: original.fileHash, savedAt: original.createdAt } : null }
}

async function preserveDetachedImportOrigins(session: ImportSession, transaction: Transaction) {
  const runs = transaction.table(db.agentRuns.name)
  for (const [index, chunk] of session.chunks.entries()) {
    const runId = chunk.durableParse?.runId
    if (runId == null) continue
    const run = await runs.get(runId)
    if (!run) continue
    const proof = await Dexie.waitFor(detachDocumentImportOriginV1(run, session, index))
    if (proof && await runs.update(runId, proof) !== 1) throw new ImportSessionUnavailableError()
  }
}

export const useImportSessionStore = create<ImportSessionStore>((set, get) => ({
  current: null,

  load: async (sessionId) => {
    const s = (await db.importSessions.get(sessionId)) || null
    if (s?.status !== 'archived') set({ current: s })
    return s
  },

  findUnfinished: async (projectId) => {
    const project = await db.projects.get(projectId)
    if (!project) return null
    const all = await db.importSessions.where('projectId').equals(projectId).reverse().sortBy('updatedAt')
    return all.find(row => row.status !== 'done' && row.status !== 'cancelled' && row.status !== 'archived' &&
      (!row.targetScope || (row.targetScope.worldId === project.activeWorldId && row.targetScope.workId === project.activeWorkId))) ?? null
  },

  findReusableCompleted: async (projectId) => {
    const project = await db.projects.get(projectId)
    if (!project) return null
    const all = await db.importSessions.where('projectId').equals(projectId).reverse().sortBy('updatedAt')
    return all.find(row => {
      if (row.status !== 'done' || !hasFrozenImportIdentityV1(row) ||
        row.targetScope?.worldId !== project.activeWorldId || row.targetScope?.workId !== project.activeWorkId) return false
      const result = row.merged
      return Boolean(row.publishedReferenceId || (result?.worldview && Object.keys(result.worldview).length > 0) ||
        (Array.isArray(result?.characters) && result.characters.length > 0) ||
        (Array.isArray(result?.outline) && result.outline.length > 0) ||
        (result?.writingTechniques && Object.values(result.writingTechniques).some(v => typeof v === 'string' && v.trim())))
    }) ?? null
  },

  clear: () => set({ current: null }),

  create: async (input, options) => {
    const data = structuredClone(input)
    const original = options?.original
    if (data.admissionUid !== undefined || data.originalSha256 !== undefined || options) {
      if (!original || data.filename !== original.name ||
        !data.admissionUid || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(data.admissionUid) ||
        !data.originalSha256 || await hashNarrativeBlobV1(original, options?.signal) !== data.originalSha256) {
        throw new ImportSessionAuthorityError(new SfForwardedCopy('/source_d476be0673c9a8dc335adba9', '导入缺少可验证的本机原件。'))
      }
    }
    const tables = scopeTransactionTables(db.importSessions, db.worldGroups, ...(original ? [db.importFiles] : []), ...(options?.authorityTables ?? []))
    const row = await db.transaction('rw', tables, async transaction => {
      await requireImportProject(data.projectId)
      const current = await resolveScope({ projectId: data.projectId })
      if (data.targetScope && !sameScope(current, data.targetScope))
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_547739d609adca7f46104c6b",'当前世界或作品已切换；请重新确认导入目标。'))
      const candidate: ImportSession = { ...data, targetScope: current, createdAt: now(), updatedAt: now() }
      const validSource = candidate.status === 'archived' ? original != null && hasArchivedImportOriginalV1(candidate)
        : candidate.archivedSource === undefined && hasFrozenImportIdentityV1(candidate) &&
          candidate.chunks.every((chunk, i) => chunk.index === i && chunk.durableParse === undefined)
      if (candidate.publishedReferenceId != null || candidate.referenceAnalysisStartedAt != null || candidate.referenceAnalysisStart != null || !validSource)
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_e7e62ea60cfe6ca85c15b2d8",'导入缺少冻结的分块原文证据。'))
      await assertImportTarget(candidate, current)
      const id = await db.importSessions.add(candidate) as number
      if (original && options) {
        await db.importFiles.add(importFileRecord(id, original.name, original, candidate.fileHash))
        await Dexie.waitFor(options.assertCommitAuthority(transaction))
      }
      return { ...candidate, id }
    })
    if (row.status !== 'archived') set({ current: row })
    return row.id
  },

  patch: async (sessionId, partial) => {
    const next = { ...structuredClone(partial), updatedAt: now() }
    const updated = await db.transaction('rw', db.projects, db.importSessions, async () => {
      const session = await requireImportSession(sessionId)
      if (!sameImportIdentity(session, { ...session, ...next }) ||
        (Object.prototype.hasOwnProperty.call(next, 'publishedReferenceId') && next.publishedReferenceId !== session.publishedReferenceId) ||
        (Object.prototype.hasOwnProperty.call(next, 'referenceAnalysisStartedAt') && next.referenceAnalysisStartedAt !== session.referenceAnalysisStartedAt) ||
        (Object.prototype.hasOwnProperty.call(next, 'referenceAnalysisStart') &&
          (next.referenceAnalysisStart?.claimKey !== session.referenceAnalysisStart?.claimKey ||
            next.referenceAnalysisStart?.runId !== session.referenceAnalysisStart?.runId)) ||
        (next.chunks && next.chunks.some((chunk, i) => !sameDurableParse(chunk.durableParse, session.chunks[i].durableParse))))
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_e42d3df3f4626bb5dcbc0b3f",'导入会话身份、原文和目标不能更改。'))
      if (!await db.importSessions.update(sessionId, next)) throw new ImportSessionUnavailableError()
      return { ...session, ...next }
    })
    if (get().current?.id === sessionId) set({ current: updated })
  },

  patchChunk: async (sessionId, chunkIndex, partial) => {
    const updated = await db.transaction('rw', db.projects, db.importSessions, async () => {
      const session = await requireImportSession(sessionId)
      const chunks = session.chunks.map(c => {
        if (c.index !== chunkIndex) return c
        const next = { ...c, ...partial }
        if (!sameChunkIdentity(c, next) || !sameDurableParse(c.durableParse, next.durableParse)) throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_c8ea8eeaaec1ded034990a02",'导入分块原文身份不能更改。'))
        return next
      })
      const next = { chunks, updatedAt: now() }
      if (!await db.importSessions.update(sessionId, next)) throw new ImportSessionUnavailableError()
      return { ...session, ...next }
    })
    if (get().current?.id === sessionId) set({ current: updated })
  },

  log: async (sessionId, chunkIndex, level, message) => {
    await db.transaction('rw', db.projects, db.importSessions, db.importLogs, async () => {
      await requireImportSession(sessionId)
      await db.importLogs.add({ sessionId, chunkIndex, level, message, createdAt: now() })
    })
  },

  deleteSession: async (sessionId, approved) => {
    // Explicit abandonment is idempotent even when the root is already gone.
    await db.transaction('rw', scopeTransactionTables(...importSessionRemovalTablesV1(), ...approved?.transactionTables ?? []), async transaction => {
      const sessions = transaction.table<ImportSession, number>(db.importSessions.name)
      const current = await sessions.get(sessionId)
      if (approved) await Dexie.waitFor(approved.assertBeforeRemoval(transaction))
      if (current) await Dexie.Promise.resolve(preserveDetachedImportOrigins(current, transaction))
      await db.importLogs.where('sessionId').equals(sessionId).delete()
      await db.importFiles.delete(sessionId)
      await db.importSessions.delete(sessionId)
      if (approved) await Dexie.waitFor(approved.recordRemoval(transaction))
    })
    if (get().current?.id === sessionId) set({ current: null })
  },

  listLogs: async (sessionId, limit = 500) => {
    const rows = await db.importLogs
      .where('sessionId').equals(sessionId)
      .reverse().sortBy('createdAt')
    return rows.slice(0, limit)
  },

  saveBlob: async (sessionId, filename, blob, fileHash, approved) => {
    const row = importFileRecord(sessionId, filename, blob, fileHash)
    const expected = await db.importSessions.get(sessionId)
    const originalSha256 = expected?.originalSha256 || approved ? await hashNarrativeBlobV1(blob, approved?.signal) : undefined
    const tables = approved ? scopeTransactionTables(db.importSessions, db.importFiles, db.worldGroups, ...approved.transactionTables)
      : [db.projects, db.importSessions, db.importFiles]
    await db.transaction('rw', tables, async transaction => {
      const session = approved
        ? await Dexie.waitFor(readScopedImportAuthorityInTransaction(sessionId, approved.session.projectId, approved.session, true))
        : await requireImportSession(sessionId)
      if (row.fileHash !== session.fileHash || (session.originalSha256 &&
        (session.originalSha256 !== originalSha256 || session.filename !== filename))) {
        throw new ImportSessionAuthorityError(new SfForwardedCopy("/source_331a057d727f4668f9b3b4b6",'原文档案与原导入文件不一致。'))
      }
      if (approved) {
        approved.signal.throwIfAborted()
        if (session.updatedAt !== approved.session.updatedAt || session.filename !== approved.session.filename ||
          originalSha256 !== approved.sourceSha256) throw new ImportSessionAuthorityError(new SfForwardedCopy('/source_53d3f71401efd844e14a9d72', '导入报告或所选原件已经变化，请重新确认。'))
        await Dexie.waitFor(approved.assertBeforeSave(transaction))
      }
      const originals = approved ? transaction.table<ImportFileBlob, number>(db.importFiles.name) : db.importFiles
      await originals.put(row)
      if (approved) {
        const saved = await originals.get(sessionId)
        if (!saved || saved.fileHash !== row.fileHash || saved.filename !== row.filename ||
          saved.fileSize !== row.fileSize || saved.blob.size !== row.fileSize) throw new ProjectCopyError('/source_105ce982dc42ed765df95ea0', '无法核对刚恢复的原件。')
        await Dexie.waitFor(approved.recordSave(saved, transaction))
      }
    })
  },

  loadBlob: async (sessionId) => {
    const row = (await db.importFiles.get(sessionId)) || null
    return row
  },

  deleteBlob: async (sessionId) => {
    await db.importFiles.delete(sessionId)
  },
}))
