import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { resolveCanonicalChapterSequence } from '../ai/chapter-memory/canonical-chapter-sequence'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import type { Chapter, OutlineNode, Work } from '../types'
import { readShortNovelProductionV1 } from '../short-novel/service'
import { htmlToPlainText } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, scopeTransactionTables } from '../workspace/scope'
import { effectiveNovelProfile, effectiveWorkKind } from '../workspace/work-kind'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'

export function assertMcpNovelOwner(owner: WorkspaceOwnershipResolution) {
  const purpose = owner.project.workspacePurpose
  if ((purpose !== 'independent-work' && purpose !== 'world-engine') || effectiveWorkKind(owner.work) !== 'novel') throw mcpUnavailable()
}

export function isMcpIndependentShortNovel(owner: WorkspaceOwnershipResolution) {
  return owner.project.workspacePurpose === 'independent-work' && effectiveNovelProfile(owner.work) === 'short'
}

export function assertMcpNarrativeWorkbenchOwner(owner: WorkspaceOwnershipResolution) {
  assertMcpNovelOwner(owner)
  if (owner.project.workspacePurpose === 'independent-work' && effectiveNovelProfile(owner.work) !== 'long') throw mcpUnavailable()
}

export function mcpChapterEditorPath(owner: WorkspaceOwnershipResolution, outlineNodeId: number) {
  const work = isMcpIndependentShortNovel(owner) ? '&work=' + owner.scope.workId : ''
  return `${workPath(owner, 'chapters-list')}${work}&chapter=${outlineNodeId}`
}

export async function assertMcpEditableNovel(auth: McpAuthorization, owner: WorkspaceOwnershipResolution, transaction: Transaction) {
  assertMcpNovelOwner(owner)
  if (auth.capability !== 'workspace-author') throw mcpUnavailable()
  await assertWorkspaceCommitAuthority(auth, transaction)
  const work = await transaction.table<Work, number>(db.works.name).get(owner.scope.workId)
  const profile = effectiveNovelProfile(owner.work)
  if (!work || work.code !== owner.work.code || work.projectId !== owner.scope.projectId || work.worldId !== owner.scope.worldId
    || effectiveWorkKind(work) !== 'novel' || effectiveNovelProfile(work) !== profile) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a8a5fa4fdb49d2262a4aedf2', 'The original novel no longer has the reviewed authoring mode.'))
  }
  if (isMcpIndependentShortNovel(owner)) {
    const production = await readShortNovelProductionV1(owner.scope)
    if (!production || production.phase === 'complete') throw new McpActionError('conflict', new ProjectCopyText('/source_eac58800ebec1c39613616a7', 'Reopen the short novel draft in StoryForge before editing it.'))
  }
}

function revisionHash(chapter: Chapter) {
  return hash({
    id: chapter.id, outlineNodeId: chapter.outlineNodeId, title: chapter.title, content: chapter.content,
    notes: chapter.notes, order: chapter.order, status: chapter.status, wordCount: chapter.wordCount, updatedAt: chapter.updatedAt,
    ...(chapter.perspectiveCharacterId == null ? {} : { perspectiveCharacterId: chapter.perspectiveCharacterId }),
  })
}

export function describeMcpChapter(chapter: Chapter) {
  return {
    chapterId: chapter.id, outlineNodeId: chapter.outlineNodeId, resourceUid: chapter.ragDocumentId,
    title: chapter.title, words: chapter.wordCount, status: chapter.status,
    updatedAt: chapter.updatedAt, expectedRevision: revisionHash(chapter),
  }
}

export async function listMcpChapters(owner: WorkspaceOwnershipResolution, afterChapterId?: number) {
  assertMcpNovelOwner(owner)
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
    chapters: page.map(item => describeMcpChapter(item.chapter)),
    nextAfterChapterId: afterIndex + 1 + page.length < canonical.length ? page[page.length - 1]?.chapter.id : null,
  }
}

export async function readOwnedMcpNovelChapter(owner: WorkspaceOwnershipResolution, chapterId: number) {
  assertMcpNovelOwner(owner)
  const chapter = await db.chapters.get(chapterId)
  if (!chapter || !await assertRecordInScope(owner.scope, 'chapters', chapter, { owner: 'work' })) throw mcpUnavailable()
  return chapter
}

export async function readMcpChapter(owner: WorkspaceOwnershipResolution,
  args: Pick<McpToolArguments['storyforge_work_chapter_read'], 'chapterId' | 'expectedRevision'>) {
  const chapter = await readOwnedMcpNovelChapter(owner, args.chapterId)
  const detail = describeMcpChapter(chapter)
  if (detail.expectedRevision !== args.expectedRevision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_c85bf242e4712cc84b80a3d1', 'The chapter changed. Read its current revision before requesting the manuscript.'))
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
