import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { ChapterOpeningConflictV1, readChapterOpeningV1 } from '../chapters/opening'
import { createPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { findMountedChapterEditor } from '../editor/mounted-chapter-editor'
import { workPath } from '../home/catalog'
import { readShortNovelProductionV1 } from '../short-novel/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveNovelProfile } from '../workspace/work-kind'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { describeMcpChapter } from './chapters'
import { assertMcpOriginalAppendOwner } from './original-import'
import { readMcpOutlineTree } from './outline'

type Owner = WorkspaceOwnershipResolution
type OpenChapter = McpToolArguments['storyforge_work_chapter_open']

export interface McpChapterOpeningReview {
  outlineNodeId: number
  title: string
  chapterId: number | null
  openEditor: boolean
}

export type McpChapterOpeningIntent = {
  outlineNodeId: number
  openEditor: boolean
  manuscript: { kind: 'existing'; chapterId: number } | { kind: 'new'; resourceUid: string }
}

const openingConflict = () => new McpActionError('conflict', 'The saved chapter outline or manuscript changed. Read the current revision before continuing.')
const isShortNovel = (owner: Owner) => owner.project.workspacePurpose === 'independent-work'
  && owner.work.kind === 'novel' && effectiveNovelProfile(owner.work) === 'short'

function chapterPath(owner: Owner, outlineNodeId: number) {
  const path = workPath(owner, 'chapters-list')
  return `${path}${isShortNovel(owner) ? '&work=' + owner.scope.workId : ''}&chapter=${outlineNodeId}`
}

export async function prepareMcpChapterOpen(owner: Owner, input: OpenChapter) {
  const shortNovel = isShortNovel(owner)
  if (!shortNovel) {
    assertMcpOriginalAppendOwner(owner)
    await flushPendingEditsV1()
  }
  const opening = await readChapterOpeningV1(owner.scope, input.outlineNodeId)
  if (!opening) throw mcpUnavailable()
  let expectedRevision: string
  if (shortNovel) {
    if (!opening.chapter) throw mcpUnavailable()
    const production = await readShortNovelProductionV1(owner.scope)
    if (!production || production.phase === 'complete') {
      throw new McpActionError('conflict', 'The short novel must have an editable draft. Open the draft from its native Versions page.')
    }
    expectedRevision = (await describeMcpChapter(opening.chapter)).expectedRevision
  } else {
    expectedRevision = (await readMcpOutlineTree(owner)).expectedRevision
  }
  if (expectedRevision !== input.expectedRevision) throw openingConflict()
  const review: McpChapterOpeningReview = { outlineNodeId: input.outlineNodeId, title: opening.outline.title,
    chapterId: opening.chapter?.id ?? null, openEditor: input.openEditor !== false }
  const outline = canonicalStringify(opening.outline)
  return { review, outline, hash: await hashCanonicalValue({ review, outline }) }
}

export function bindMcpChapterOpening(review: McpChapterOpeningReview): McpChapterOpeningIntent {
  return { outlineNodeId: review.outlineNodeId, openEditor: review.openEditor,
    manuscript: review.chapterId != null ? { kind: 'existing', chapterId: review.chapterId }
      : { kind: 'new', resourceUid: createPortableResourceUidV1('chapter') } }
}

export function isMcpChapterEditorMounted(owner: Owner, chapterId: number | undefined) {
  const editor = findMountedChapterEditor(owner.scope)
  return !!editor && editor.chapterId === chapterId && editor.read() != null
}

export async function waitForMcpChapterEditor(owner: Owner, chapterId: number | undefined, isCurrent: () => boolean) {
  const until = performance.now() + 3_000
  while (isCurrent()) {
    if (isMcpChapterEditorMounted(owner, chapterId)) return true
    if (performance.now() >= until) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  return false
}

export async function readMcpChapterOpening(owner: Owner, intent: McpChapterOpeningIntent) {
  if (isShortNovel(owner)) {
    if (intent.manuscript.kind !== 'existing') return undefined
  } else {
    assertMcpOriginalAppendOwner(owner)
  }
  const { manuscript, outlineNodeId } = intent
  const opening = await readChapterOpeningV1(owner.scope, outlineNodeId)
  const row = opening?.chapter
  if (!row || (manuscript.kind === 'existing' ? row.id !== manuscript.chapterId
    : row.ragDocumentId !== manuscript.resourceUid)) return undefined
  return { chapter: await describeMcpChapter(row), path: chapterPath(owner, outlineNodeId), created: manuscript.kind === 'new' }
}

export async function openMcpChapter(owner: Owner, auth: McpAuthorization, input: OpenChapter, intent: McpChapterOpeningIntent, approvedHash: string) {
  const plan = await prepareMcpChapterOpen(owner, input)
  if (plan.hash !== approvedHash || intent.outlineNodeId !== input.outlineNodeId || intent.openEditor !== plan.review.openEditor) throw openingConflict()
  const { manuscript } = intent
  if (!isShortNovel(owner)) {
    try {
      await useChapterStore.getState().getOrCreateByOutlineNode(owner.scope.projectId, input.outlineNodeId, undefined, {
        scope: owner.scope, expectedOutline: plan.outline, expectedChapterId: manuscript.kind === 'existing' ? manuscript.chapterId : null,
        newChapterUid: manuscript.kind === 'new' ? manuscript.resourceUid : undefined,
        async assertCommitAuthority(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertWorkspaceCommitAuthority(auth, transaction)
        },
      })
    } catch (error) {
      if (error instanceof ChapterOpeningConflictV1) throw openingConflict()
      throw error
    }
  }
  const actual = await readMcpChapterOpening(owner, intent)
  await assertWorkspaceCommitAuthority(auth)
  if (!actual) throw Error('The original chapter opening could not be verified.')
  if (isShortNovel(owner) && input.expectedRevision !== actual.chapter.expectedRevision) throw openingConflict()
  return actual
}
