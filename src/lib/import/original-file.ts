import { db } from '../db/schema'
import type { WorkspaceScope } from '../types'
import { resolveScopeLike, scopeTransactionTables } from '../workspace/scope'

/** Read the original binary asset, without decoding it or invoking a parser.
 * Ownership comes from the persisted session; never follow active pointers. */
export async function readOwnedImportOriginalV1(input: { scope: WorkspaceScope; sessionId: number }) {
  const scope = { ...input.scope }, sessionId = input.sessionId
  return db.transaction('r', scopeTransactionTables(db.importSessions, db.importFiles), async () => {
    await resolveScopeLike(scope)
    const session = await db.importSessions.get(sessionId)
    if (!session || session.projectId !== scope.projectId || session.targetScope?.projectId !== scope.projectId
      || session.targetScope.worldId !== scope.worldId || session.targetScope.workId !== scope.workId) throw new Error('原件不属于打开时的作品；未下载其他作品文件。')
    const original = await db.importFiles.get(sessionId)
    if (!original) throw new Error('这份导入没有本机原件存档，可能已被旧版或手动清理；会话与已入库内容仍保留。')
    if (original.sessionId !== session.id || !session.fileHash || original.fileHash !== session.fileHash || !original.filename.trim()
      || !original.blob || original.fileSize !== original.blob.size || typeof original.blob.slice !== 'function') throw new Error('本机原件与导入记录不一致；未下载不明文件。')
    return original
  })
}
