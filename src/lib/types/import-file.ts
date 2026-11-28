/**
 * 导入文件 Blob 持久化记录（Phase 18 方案 A）
 *
 * 2026-05-12 新增。
 *
 * 把用户上传的原文以 Blob 形式存到 IndexedDB，解决「浏览器关了就要重新上传」的糙点。
 * 每个 session 对应一个 blob；完成或关闭报告后保留，作者明确清理会话时删除。
 *
 * 存储配额由平台决定；申请持久存储不代替原件下载备份。
 */
export interface ImportFileBlob {
  /** 主键 = ImportSession.id */
  sessionId: number
  filename: string
  fileSize: number
  /** 原解析文本指纹，与 session.fileHash 同步；不冒充原始二进制 SHA256。 */
  fileHash: string
  /** 原始文件内容 */
  blob: Blob
  createdAt: number
}
