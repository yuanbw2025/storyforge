import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { hashNarrativeBlobV1 } from '../narrative-domain/sha256'
import type { WorkspaceScope } from '../types'
import { resolveScopeLike, scopeTransactionTables } from '../workspace/scope'

/** Read the original binary asset, without decoding it or invoking a parser.
 * Ownership comes from the persisted session; never follow active pointers. */
export async function readOwnedImportOriginalV1(input: { scope: WorkspaceScope; sessionId: number; signal?: AbortSignal }) {
  const scope = { ...input.scope }, sessionId = input.sessionId
  const { original, expectedSha256 } = await db.transaction('r', scopeTransactionTables(db.importSessions, db.importFiles), async () => {
    await resolveScopeLike(scope)
    const session = await db.importSessions.get(sessionId)
    if (!session || session.projectId !== scope.projectId || session.targetScope?.projectId !== scope.projectId
      || session.targetScope.worldId !== scope.worldId || session.targetScope.workId !== scope.workId) throw new SfProjectCopyError("/source_5d8f17fc6503ad225aeec01f", '原件不属于打开时的作品；未下载其他作品文件。')
    const original = await db.importFiles.get(sessionId)
    if (!original) throw new SfProjectCopyError("/source_88cf7a6bb7db34c466489667", '这份导入没有本机原件存档，可能已被旧版或手动清理；会话与已入库内容仍保留。')
    if (original.sessionId !== session.id || !session.fileHash || original.fileHash !== session.fileHash || !original.filename.trim()
      || !original.blob || original.fileSize !== original.blob.size || typeof original.blob.slice !== 'function') throw new SfProjectCopyError("/source_4e4dc536f07828e0c57c4ef5", '本机原件与导入记录不一致；未下载不明文件。')
    return { original, expectedSha256: session.originalSha256 }
  })
  if (expectedSha256 && await hashNarrativeBlobV1(original.blob, input.signal) !== expectedSha256)
    throw new SfProjectCopyError('/source_44361abd8d1fc688c64117cd', '本机原件字节已变化；请重新提供原始文件。')
  return original
}
