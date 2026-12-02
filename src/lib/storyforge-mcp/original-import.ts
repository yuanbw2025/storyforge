import { isLargeImportTextFileV1, openImportBlobTextSourceV1 } from '../import/blob-text-source'
import { prepareOriginalNovelImportV1 } from '../import/novel-original-import'
import type { Chapter } from '../types'
import { createWorkspace } from '../workspace/create-workspace'
import { IMPORTED_NOVEL_MAX_CHARS_V1 } from '../workspace/novel-original-contract'
import { readOwnedRows } from '../workspace/scope'
import { assertMcpAuthorization, type McpAuthorization } from './authorization'
import { readMcpWorkspaceByUid } from './backup'

export async function prepareMcpOriginal(file: File, signal: AbortSignal) {
  if (!/\.(txt|md)$/i.test(file.name) || file.name.length > 512) throw new Error('请选择 TXT 或 Markdown 原文。')
  if (file.size > 3 * IMPORTED_NOVEL_MAX_CHARS_V1 + 3) throw new Error('原文落章目前最多 500 万字符；未创建作品。')
  const blobTextSource = isLargeImportTextFileV1(file) ? await openImportBlobTextSourceV1(file, { signal }) : null
  const rawText = blobTextSource ? '' : (await (await import('../doc-parser')).extractTextFromFile(file, { signal })).text
  const original = await prepareOriginalNovelImportV1({ filename: file.name, rawText, blobTextSource, signal })
  const hash = await crypto.subtle.digest('SHA-256', await file.arrayBuffer())
  signal.throwIfAborted()
  const digest = Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('')
  return {
    kind: 'original' as const, original, fileName: file.name, byteSize: file.size, digest,
    preview: { projectName: original.title, chapterCount: original.chapterCount, characters: original.text.length },
  }
}

export type PreparedMcpOriginal = Awaited<ReturnType<typeof prepareMcpOriginal>>

export async function readMcpOriginalImport(workspaceUid: string, chapterCount: number, sourceSha256: string) {
  const workspace = await readMcpWorkspaceByUid(workspaceUid)
  if (!workspace || workspace.purpose !== 'independent-work') return undefined
  const scope = { projectId: workspace.projectId, workId: workspace.work.id, worldId: workspace.world.id }
  const chapters = await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })
  if (chapters.length !== chapterCount) return undefined
  return { workspace, chapterCount, sourceSha256, path: '/workspace/' + scope.projectId + '?module=chapters-list' }
}

export async function importMcpOriginal(auth: McpAuthorization, file: PreparedMcpOriginal, workspaceUid: string) {
  const { original } = file
  assertMcpAuthorization(auth)
  const { scope } = await createWorkspace({
    workspaceUid, name: original.title, description: '作者从原文导入的独立长篇',
    genres: [], status: 'drafting', targetWordCount: Math.max(10_000, original.text.length),
  }, {
    purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
    importedNovelText: original.text, importedNovelFilename: original.filename,
  }, () => assertMcpAuthorization(auth))
  const actual = await readMcpOriginalImport(workspaceUid, original.chapterCount, file.digest)
  if (actual?.workspace.projectId !== scope.projectId) throw new Error('The original manuscript import could not be verified.')
  return actual
}
