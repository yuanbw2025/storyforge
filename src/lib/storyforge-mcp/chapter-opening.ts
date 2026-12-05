import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useChapterStore } from '../../stores/chapter'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { ChapterOpeningConflictV1, readChapterOpeningV1 } from '../chapters/opening'
import { createPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { workPath } from '../home/catalog'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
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

const openingConflict = () => new McpActionError('conflict', 'The saved chapter outline or its manuscript changed. Review the current outline before continuing.')
const chapterPath = (owner: Owner, outlineNodeId: number) => `${workPath(owner, 'chapters-list')}&chapter=${outlineNodeId}`

export async function prepareMcpChapterOpen(owner: Owner, input: OpenChapter) {
  assertMcpOriginalAppendOwner(owner)
  await flushPendingEditsV1()
  const opening = await readChapterOpeningV1(owner.scope, input.outlineNodeId)
  if (!opening) throw mcpUnavailable()
  if ((await readMcpOutlineTree(owner)).expectedRevision !== input.expectedRevision) throw openingConflict()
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

export async function readMcpChapterOpening(owner: Owner, intent: McpChapterOpeningIntent) {
  assertMcpOriginalAppendOwner(owner)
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
  const actual = await readMcpChapterOpening(owner, intent)
  await assertWorkspaceCommitAuthority(auth)
  if (!actual) throw Error('The original chapter opening could not be verified.')
  return actual
}
