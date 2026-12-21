import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import type { LangCode } from '../i18n/catalog'
import { translateWorkInfo } from '../i18n/work-info'
import Dexie from 'dexie'
import { db } from '../lib/db/schema'
import { splitDocumentChapters, quickHash } from '../lib/import/chunker'
import { countWords, importedNovelTextToHtmlV1 } from '../lib/utils/html'
import { assertRecordInScope, readOwnedRows, resolveScopeLike, scopeTransactionTables, stampNewRecord } from '../lib/workspace/scope'
import type { Chapter, OutlineNode, WorkspaceScope } from '../lib/types'

/** Shared deterministic writer for new-work creation and author-confirmed
 * append. The caller owns the native transaction; this never edits old rows. */
export async function writeOriginalNovelChaptersV1(input: {
  scope: WorkspaceScope; text: string; filename?: string; now: number
  parentId?: number; chapterOrder?: number; locale?: LangCode
}) {
  input = { ...input, scope: { ...input.scope } }
  if (!Dexie.currentTransaction || Dexie.currentTransaction.mode !== 'readwrite') throw new SfProjectCopyError("/source_44e0ff65cf2efe5f04122e94", '原文落章需要原生事务。')
  if (!input.text.trim()) throw new SfProjectCopyError("/source_c53538147c5f3e1f99856638", '导入原作需为非空长篇文本')
  const scope = await resolveScopeLike(input.scope), hash = input.filename ? quickHash(input.text) : undefined
  if (input.parentId != null) {
    const parent = await db.outlineNodes.get(input.parentId)
    if (!parent || parent.type !== 'volume' || !await assertRecordInScope(scope, 'outlineNodes', parent, { owner: 'work' })) throw new SfProjectCopyError("/source_2109aebf474fe591e9e25a30", '导入卷不属于目标作品。')
  }
  const locale=input.locale??'zh-CN'
  const chunks = splitDocumentChapters(input.text, {fullTextLabel:translateWorkInfo(locale,'originalEntire'),prefaceLabel:translateWorkInfo(locale,'originalPreface'),recognizeLatinHeadings:input.locale!==undefined})
  for (let index = 0; index < chunks.length; index++) {
    const start = index === 0 ? 0 : chunks[index].startChar
    const end = index + 1 < chunks.length ? chunks[index + 1].startChar : input.text.length
    const content = input.text.slice(start, end), title = chunks[index].label || translateWorkInfo(locale,'originalPart',{p0:String(index+1)})
    const outlineNodeId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
      projectId: scope.projectId, parentId: input.parentId ?? null, type: 'chapter', title, summary: '',
      order: index, createdAt: input.now, updatedAt: input.now,
    }, { owner: 'work' })) as number
    const notes = input.filename ? translateWorkInfo(locale,'originalNotes',{p0:input.filename,p1:String(start),p2:String(end),p3:hash!}) : ''
    await db.chapters.add(stampNewRecord(scope, 'chapters', { projectId: scope.projectId, outlineNodeId, title,
      content: importedNovelTextToHtmlV1(content), wordCount: countWords(content), status: 'draft',
      order: (input.chapterOrder ?? 0) + index, notes, createdAt: input.now, updatedAt: input.now,
    }, { owner: 'work' }))
  }
  return chunks.length
}

export async function appendOriginalNovelToWorkV1(
  input: { scope: WorkspaceScope; text: string; filename: string; locale?: LangCode },
  options: { volumeUid?: string; assertCommitAuthority?: () => Promise<void> } = {},
) {
  input = { ...input, scope: { ...input.scope } }
  const { volumeUid, assertCommitAuthority } = options
  if (!input.filename.trim() || input.filename.length > 512) throw new SfProjectCopyError("/source_f6a20998b7034c8b659486a6", '原作来源文件名无效')
  const scope = await resolveScopeLike(input.scope)
  return db.transaction('rw', scopeTransactionTables(db.outlineNodes, db.chapters), async () => {
    const project = await db.projects.get(scope.projectId), work = await db.works.get(scope.workId)
    if (project?.workspacePurpose !== 'independent-work' || project.activeWorldId !== scope.worldId || project.activeWorkId !== scope.workId
      || work?.kind !== 'novel' || work.novelProfile !== 'long') throw new SfProjectCopyError("/source_ae67fd95a346bf8b3107e710", '目标不是当前独立长篇作品；未导入正文。')
    if (assertCommitAuthority) await assertCommitAuthority()
    const nodes = await readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' })
    if (volumeUid && nodes.some(node => node.ragDocumentId === volumeUid)) throw new SfProjectCopyError('/source_e11cdc647428a46eaf272d11', '该导入卷的稳定身份已存在。')
    const chapters = await readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' })
    const now = Date.now()
    const parentId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
      projectId: scope.projectId, parentId: null, type: 'volume', title: translateWorkInfo(input.locale??'zh-CN','originalVolume',{p0:input.filename}),
      ...(volumeUid ? { ragDocumentId: volumeUid } : {}),
      summary: '', order: nodes.filter(row => row.parentId == null).reduce((max, row) => Math.max(max, row.order), -1) + 1,
      createdAt: now, updatedAt: now,
    }, { owner: 'work' })) as number
    const count = await writeOriginalNovelChaptersV1({ ...input, scope, now, parentId,
      chapterOrder: chapters.reduce((max, row) => Math.max(max, row.order), -1) + 1 })
    if (assertCommitAuthority) await assertCommitAuthority()
    return count
  })
}
