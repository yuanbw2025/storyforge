import type { Chapter, OutlineNode, WorkspaceScope } from '../../types'
import { readOwnedRows, resolveReadScopeLike } from '../../workspace/scope'
import { formatContinuityPresentation, type ContinuityPresentationV1 } from './continuity-text'
import { getChapterDerivedMemoryStatus, normalizeChapterText } from './text-normalization'
import {
  resolveCanonicalChapterSequence,
  type CanonicalChapterEntry,
  type ChapterSequenceAnomaly,
} from './canonical-chapter-sequence'
import { isPlanReconciliationCurrent } from './plan-reconciliation'

export interface PreparedContinuityContext {
  /** Ephemeral verified material for locale rendering; never persisted or adopted. */
  presentation?: ContinuityPresentationV1
  current: CanonicalChapterEntry | null
  predecessor: CanonicalChapterEntry | null
  previousTailText: string
  handoffText: string
  planReconciliationText?: string
  recentSummariesText: string
  memoryRebuildCandidateIds: number[]
  anomalies: ChapterSequenceAnomaly[]
}

export async function prepareContinuityContext(args: {
  projectId: number
  chapterId: number
  recentSummaryLimit?: number
  previousTailChars?: number
  scope?: WorkspaceScope
}): Promise<PreparedContinuityContext> {
  const scope = args.scope ?? await resolveReadScopeLike(args.projectId)
  const [outlineNodes, chapters, worldGroups] = await Promise.all([
    readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }),
    readOwnedRows<Chapter>(scope, 'chapters', { owner: 'work' }),
    readOwnedRows<any>(scope, 'worldGroups', { owner: 'world' }),
  ])
  const resolved = resolveCanonicalChapterSequence(outlineNodes, chapters)
  const currentIndex = resolved.sequence.findIndex(entry => entry.chapter.id === args.chapterId)
  const current = currentIndex >= 0 ? resolved.sequence[currentIndex] : null
  const predecessor = currentIndex > 0 ? resolved.sequence[currentIndex - 1] : null
  const names = new Map(worldGroups.filter(group => group.id != null).map(group => [group.id!, group.name]))
  const rebuildIds = new Set<number>()

  const world = (id: number | null) => ({ id, ...(id != null && names.get(id) != null ? { name: String(names.get(id)) } : {}) })
  const presentation: ContinuityPresentationV1 = {
    version: 1, origin: { projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId, chapterId: args.chapterId },
    predecessorWorld: predecessor ? world(predecessor.worldGroupId) : null,
    currentWorld: world(current?.worldGroupId ?? null), previousTail: '', handoff: null, reconciliation: null, recentSummaries: [],
  }
  if (predecessor) {
    presentation.previousTail = normalizeChapterText(predecessor.chapter.content || '').slice(-(args.previousTailChars ?? 1200))
    const status = await getChapterDerivedMemoryStatus(predecessor.chapter)
    if (status.handoff === 'verified' && predecessor.chapter.continuityHandoff) {
      presentation.handoff = predecessor.chapter.continuityHandoff
    } else if (predecessor.chapter.id != null) {
      rebuildIds.add(predecessor.chapter.id)
    }
    const reconciliation = predecessor.chapter.planReconciliation
    if (
      reconciliation?.sourceTextHash === status.currentSourceTextHash
      && await isPlanReconciliationCurrent(args.projectId, predecessor.chapter, scope)
    ) {
      presentation.reconciliation = reconciliation
    }
  }

  if (current) {
    const sameWorldCandidates = resolved.sequence
      .slice(0, Math.max(0, currentIndex))
      .filter(entry => entry.worldGroupId === current.worldGroupId)
      .slice(-(args.recentSummaryLimit ?? 5))
    for (const entry of sameWorldCandidates) {
      const status = await getChapterDerivedMemoryStatus(entry.chapter)
      if (status.summary === 'verified' && entry.chapter.summary) {
        presentation.recentSummaries.push({ title: entry.outlineNode?.title ?? entry.chapter.title, summary: entry.chapter.summary })
      } else if (entry.chapter.id != null) {
        rebuildIds.add(entry.chapter.id)
      }
    }
  }

  const frozenPresentation = structuredClone(presentation)
  return {
    current, predecessor, presentation: frozenPresentation,
    ...formatContinuityPresentation(frozenPresentation),
    memoryRebuildCandidateIds: [...rebuildIds], anomalies: resolved.anomalies,
  }
}
