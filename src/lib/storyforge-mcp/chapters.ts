import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import type { Chapter, OutlineNode } from '../types'
import { htmlToPlainText } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { effectiveWorkKind } from '../workspace/work-kind'
import { McpActionError, mcpUnavailable } from './authorization'

function assertNovel(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'independent-work' || effectiveWorkKind(owner.work) !== 'novel') throw mcpUnavailable()
}

function revisionHash(chapter: Chapter) {
  return hashCanonicalValue({
    id: chapter.id, outlineNodeId: chapter.outlineNodeId, title: chapter.title, content: chapter.content,
    notes: chapter.notes, order: chapter.order, status: chapter.status, wordCount: chapter.wordCount, updatedAt: chapter.updatedAt,
  })
}

export async function describeMcpChapter(chapter: Chapter) {
  return {
    chapterId: chapter.id, outlineNodeId: chapter.outlineNodeId, resourceUid: chapter.ragDocumentId,
    title: chapter.title, words: chapter.wordCount, status: chapter.status,
    updatedAt: chapter.updatedAt, expectedRevision: await revisionHash(chapter),
  }
}

export async function listMcpChapters(owner: WorkspaceOwnershipResolution, afterChapterId?: number) {
  assertNovel(owner)
  const { scope } = owner
  const [outlines, chapters] = await db.transaction('r', scopeTransactionTables(db.outlineNodes, db.chapters), () => Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
  ]))
  const canonical = resolveCanonicalChapterSequence(outlines, chapters).sequence
  const afterIndex = afterChapterId === undefined ? -1 : canonical.findIndex(item => item.chapter.id === afterChapterId)
  if (afterChapterId !== undefined && afterIndex === -1) throw mcpUnavailable()
  const page = canonical.slice(afterIndex + 1, afterIndex + 26)
  return {
    chapters: await Promise.all(page.map(item => describeMcpChapter(item.chapter))),
    nextAfterChapterId: afterIndex + 1 + page.length < canonical.length ? page[page.length - 1]?.chapter.id : null,
  }
}

export async function readMcpChapter(owner: WorkspaceOwnershipResolution,
  args: Pick<McpToolArguments['storyforge_work_chapter_read'], 'chapterId' | 'expectedRevision'>) {
  assertNovel(owner)
  const chapter = await db.chapters.get(args.chapterId)
  if (!chapter || !await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  const detail = await describeMcpChapter(chapter)
  if (detail.expectedRevision !== args.expectedRevision) {
    throw new McpActionError('conflict', 'The chapter changed. Read its current revision before requesting the manuscript.')
  }
  return { chapter, detail }
}

export async function exportMcpChapter(owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_work_chapter_read']) {
  const { chapter, detail } = await readMcpChapter(owner, args)
  const name = owner.work.code + '-chapter-' + args.chapterId
  if (args.format === 'html') {
    return { detail, filename: name + '.html', blob: new Blob([chapter.content], { type: 'text/html;charset=utf-8' }) }
  }
  if (args.format === 'text') {
    return { detail, filename: name + '.txt', blob: new Blob([htmlToPlainText(chapter.content)], { type: 'text/plain;charset=utf-8' }) }
  }
  const { serializeAuthoringMarkdownExportV1, MARKDOWN_HTML_FORMAT_BOUNDARY_V1 } = await import('../editor/authoring-markdown-export')
  const body = serializeAuthoringMarkdownExportV1(chapter.content)
  const content = body.containsHtml ? MARKDOWN_HTML_FORMAT_BOUNDARY_V1 + '\n\n' + body.markdown : body.markdown
  return { detail, filename: name + '.md', blob: new Blob([content], { type: 'text/markdown;charset=utf-8' }) }
}
