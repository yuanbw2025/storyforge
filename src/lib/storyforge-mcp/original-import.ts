import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError } from '../../i18n/project-copy-value'
import { isLargeImportTextFileV1, openImportBlobTextSourceV1 } from '../import/blob-text-source'
import { prepareOriginalNovelImportV1 } from '../import/novel-original-import'
import { createPastedImportFileV1 } from '../import/pasted-text-source'
import { appendOriginalNovelToWorkV1 } from '../../stores/original-novel-import'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Chapter, OutlineNode } from '../types'
import { createWorkspace } from '../workspace/create-workspace'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, mcpUnavailable, type McpAuthorization } from './authorization'
import { readMcpWorkspaceByUid } from './backup'
import { hashMcpFile } from './attachments'

export async function prepareMcpOriginal(source: File | string, signal: AbortSignal) {
  const pasted = typeof source === 'string'
  const file = pasted ? createPastedImportFileV1(source) : source
  if (!/\.(txt|md)$/i.test(file.name) || file.name.length > 512) throw new ProjectCopyError('/source_36a81a70b774d7d424bcdc02', '请选择 TXT 或 Markdown 原文。')
  const blobTextSource = !pasted && isLargeImportTextFileV1(file) ? await openImportBlobTextSourceV1(file, { signal }) : null
  const rawText = pasted ? source : blobTextSource ? '' : (await (await import('../doc-parser')).extractTextFromFile(file, { signal })).text
  const original = await prepareOriginalNovelImportV1({ filename: pasted ? '' : file.name, rawText, blobTextSource, signal })
  const digest = await hashMcpFile(file, signal)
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
    workspaceUid, name: original.title, description: getProjectCopy().text('/source_431aa55aca6d2aa67cb3360f'),
    genres: [], status: 'drafting', targetWordCount: Math.max(10_000, original.text.length),
  }, {
    purpose: 'independent-work', kind: 'novel', novelProfile: 'long',
    importedNovelText: original.text, importedNovelFilename: original.filename,
  }, () => assertMcpAuthorization(auth))
  const actual = await readMcpOriginalImport(workspaceUid, original.chapterCount, file.digest)
  if (actual?.workspace.projectId !== scope.projectId) throw new ProjectCopyError('/source_ac8910c1f875b93a4fb7911f', 'The original manuscript import could not be verified.')
  return actual
}

export function assertMcpOriginalAppendOwner(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'independent-work' || owner.work.kind !== 'novel' || owner.work.novelProfile !== 'long') {
    throw mcpUnavailable()
  }
}

export async function readMcpOriginalAppend(
  owner: WorkspaceOwnershipResolution, volumeUid: string, chapterCount: number, sourceSha256: string,
) {
  assertMcpOriginalAppendOwner(owner)
  const { scope } = owner
  const [nodes, chapters] = await db.transaction('r', scopeTransactionTables(db.outlineNodes, db.chapters), () => Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ]))
  const volume = nodes.find(node => node.type === 'volume' && node.ragDocumentId === volumeUid)
  if (!volume?.id) return undefined
  const chapterNodes = new Set(nodes.filter(node => node.parentId === volume.id && node.type === 'chapter').map(node => node.id))
  if (chapterNodes.size !== chapterCount || chapters.filter(chapter => chapterNodes.has(chapter.outlineNodeId)).length !== chapterCount) {
    return undefined
  }
  return {
    chapterCount, sourceSha256, volume: { id: volume.id, title: volume.title, uid: volumeUid }, path: workPath(owner, 'chapters-list'),
  }
}

export async function appendMcpOriginal(
  auth: McpAuthorization, owner: WorkspaceOwnershipResolution, file: PreparedMcpOriginal, volumeUid: string,
) {
  assertMcpOriginalAppendOwner(owner)
  const { original } = file
  const count = await appendOriginalNovelToWorkV1({ scope: owner.scope, text: original.text, filename: original.filename }, {
    volumeUid, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
  })
  const actual = await readMcpOriginalAppend(owner, volumeUid, original.chapterCount, file.digest)
  if (!actual || count !== original.chapterCount) throw new ProjectCopyError('/source_1acc6bcb39ff4f653f48fc54', 'The native appended manuscript could not be verified.')
  return actual
}
