import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { ChapterOpeningConflictV1, readChapterOpeningV1 } from '../chapters/opening'
import { createPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { findMountedChapterEditor, type ChapterEditorSurfaceState } from '../editor/mounted-chapter-editor'
import { readShortNovelProductionV1 } from '../short-novel/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpEditableNovel, assertMcpNovelOwner, describeMcpChapter, isMcpIndependentShortNovel, mcpChapterEditorPath } from './chapters'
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

const openingConflict = () => new McpActionError('conflict', new ProjectCopyText('/source_0beff0d0397d970b12e954a3', 'The saved chapter outline or manuscript changed. Read the current revision before continuing.'))

export async function prepareMcpChapterOpen(owner: Owner, input: OpenChapter) {
  assertMcpNovelOwner(owner)
  const shortNovel = isMcpIndependentShortNovel(owner)
  if (!shortNovel) await flushPendingEditsV1()
  const opening = await readChapterOpeningV1(owner.scope, input.outlineNodeId)
  if (!opening) throw mcpUnavailable()
  let expectedRevision: string
  if (shortNovel) {
    if (!opening.chapter) throw mcpUnavailable()
    const production = await readShortNovelProductionV1(owner.scope)
    if (!production || production.phase === 'complete') {
      throw new McpActionError('conflict', new ProjectCopyText('/source_79a0a02a91bb3feebedf148e', 'The short novel must have an editable draft. Open the draft from its native Versions page.'))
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

export function isMcpChapterEditorMounted(owner: Owner, chapterId: number | undefined, mode?: ChapterEditorSurfaceState['mode']) {
  const editor = findMountedChapterEditor(owner.scope)
  if (!editor || editor.chapterId !== chapterId) return false
  const state = editor.read()
  return state != null && (mode === undefined || state.mode === mode)
}

export async function waitForMcpChapterEditor(
  owner: Owner, chapterId: number | undefined, isCurrent: () => boolean, mode?: ChapterEditorSurfaceState['mode'],
) {
  const until = performance.now() + 3_000
  while (isCurrent()) {
    if (isMcpChapterEditorMounted(owner, chapterId, mode)) return true
    if (performance.now() >= until) break
    await new Promise(resolve => setTimeout(resolve, 50))
  }
  return false
}

export async function readMcpChapterOpening(owner: Owner, intent: McpChapterOpeningIntent) {
  assertMcpNovelOwner(owner)
  if (isMcpIndependentShortNovel(owner) && intent.manuscript.kind !== 'existing') return undefined
  const { manuscript, outlineNodeId } = intent
  const opening = await readChapterOpeningV1(owner.scope, outlineNodeId)
  const row = opening?.chapter
  if (!row || (manuscript.kind === 'existing' ? row.id !== manuscript.chapterId
    : row.ragDocumentId !== manuscript.resourceUid)) return undefined
  return { chapter: await describeMcpChapter(row), path: mcpChapterEditorPath(owner, outlineNodeId), created: manuscript.kind === 'new' }
}

export async function openMcpChapter(owner: Owner, auth: McpAuthorization, input: OpenChapter, intent: McpChapterOpeningIntent, approvedHash: string) {
  const shortNovel = isMcpIndependentShortNovel(owner)
  const plan = await prepareMcpChapterOpen(owner, input)
  if (plan.hash !== approvedHash || intent.outlineNodeId !== input.outlineNodeId || intent.openEditor !== plan.review.openEditor) throw openingConflict()
  const { manuscript } = intent
  if (!shortNovel) {
    try {
      await useChapterStore.getState().getOrCreateByOutlineNode(owner.scope.projectId, input.outlineNodeId, undefined, {
        scope: owner.scope, expectedOutline: plan.outline, expectedChapterId: manuscript.kind === 'existing' ? manuscript.chapterId : null,
        newChapterUid: manuscript.kind === 'new' ? manuscript.resourceUid : undefined,
        async assertCommitAuthority(transaction) {
          guardMcpTransaction(auth, transaction)
          await assertMcpEditableNovel(auth, owner, transaction)
          if ((await readMcpOutlineTree(owner)).expectedRevision !== input.expectedRevision) throw openingConflict()
        },
      })
    } catch (error) {
      if (error instanceof ChapterOpeningConflictV1) throw openingConflict()
      throw error
    }
  }
  const actual = await readMcpChapterOpening(owner, intent)
  await assertWorkspaceCommitAuthority(auth)
  if (!actual) throw new ProjectCopyError('/source_756059bee32360866f9429eb', 'The original chapter opening could not be verified.')
  if (shortNovel && input.expectedRevision !== actual.chapter.expectedRevision) throw openingConflict()
  return actual
}
