import { getOrCreateAgentConversation, readAgentEvents } from '../agent/conversations'
import { readActiveAgentConversationV1 } from '../agent/conversation-channel'
import { writeWorkAuthorDraftEventV1 } from '../authoring/work-author-drafts'
import type { ShortNovelChapterPlanV1, WorkspaceScope } from '../types'
import type { ShortNovelManuscriptSnapshotV1 } from './service'

/** Rebuild the chapter-card form from the canonical outline summaries. */
export function readShortNovelChapterPlanFormV1(snapshot: ShortNovelManuscriptSnapshotV1): ShortNovelChapterPlanV1[] {
  const base = Math.floor(snapshot.work.targetWordCount / Math.max(1, snapshot.chapters.length))
  const valueAfter = (summary: string, label: string) => summary.split('\n').find(line => line.startsWith(label + '：'))?.slice(label.length + 1).trim() ?? ''
  return snapshot.chapters.map((chapter, index) => {
    const saved = {
      purpose: valueAfter(chapter.summary, '目标'),
      openingPressure: valueAfter(chapter.summary, '开场压力'),
      conflict: valueAfter(chapter.summary, '冲突'),
      turn: valueAfter(chapter.summary, '转折'),
      exitState: valueAfter(chapter.summary, '离场状态'),
      viewpoint: valueAfter(chapter.summary, '视角'),
      targetWordCount: Number(valueAfter(chapter.summary, '字数预算')),
    }
    if (saved.purpose && saved.openingPressure && saved.conflict && saved.turn && saved.exitState && saved.viewpoint && Number.isInteger(saved.targetWordCount) && saved.targetWordCount >= 500) {
      return { stableKey: chapter.stableKey, order: index, title: chapter.title, ...saved }
    }
    return { stableKey: chapter.stableKey, order: index, title: chapter.title, purpose: '', viewpoint: '', openingPressure: '', conflict: '', turn: '', exitState: '', targetWordCount: index === snapshot.chapters.length - 1 ? snapshot.work.targetWordCount - base * index : base }
  })
}

export function shortNovelAuthorDraftKeyV1(stage: string, productionRevision: number): string {
  return stage + ':r' + productionRevision
}

export function shortNovelCandidateDraftKeyV1(candidate: { modelOutputHash: string; productionRevision: number }) {
  return `candidate:${candidate.modelOutputHash}:${candidate.productionRevision}`
}

export function shortNovelAuthorDraftChannelV1(key: string) {
  return { purpose: 'short-author-draft:' + key, title: '短篇编辑草稿' }
}

/** Author working text, never confirmed Canon; reuses registered Work-owned event lifecycle. */
export async function readShortAuthorDraft(scope: WorkspaceScope, key: string, existingOnly = false): Promise<string | null> {
  const channel = shortNovelAuthorDraftChannelV1(key)
  const conversation = existingOnly
    ? await readActiveAgentConversationV1(scope, channel.purpose, null)
    : await getOrCreateAgentConversation({ projectId: scope.projectId, scope, worldGroupId: null, ...channel })
  if (!conversation?.id) return null
  const rows = await readAgentEvents(conversation.id, scope)
  return rows.length ? rows[rows.length-1].content : null
}
export async function saveShortAuthorDraft(scope: WorkspaceScope, key: string, content: string) {
  await writeWorkAuthorDraftEventV1(scope, shortNovelAuthorDraftChannelV1(key), content)
}
