import type { Chapter, OutlineNode, WorkspaceScope } from '../lib/types'
import { useChapterStore } from './chapter'
import { useOutlineStore } from './outline'

export function publishChapterReconciliationReviewV1(scope: WorkspaceScope, saved: { chapter: Chapter; outline: OutlineNode }) {
  const updateChapter = (cached: Chapter) => cached.id === saved.chapter.id
    && cached.projectId === scope.projectId && 'workId' in cached && cached.workId === scope.workId
    && cached.updatedAt <= saved.chapter.updatedAt
    ? { ...cached, planReconciliation: saved.chapter.planReconciliation, updatedAt: saved.chapter.updatedAt }
    : cached
  useChapterStore.setState(state => ({
    chapters: state.chapters.map(updateChapter),
    currentChapter: state.currentChapter ? updateChapter(state.currentChapter) : null,
  }))
  useOutlineStore.setState(state => {
    const owner = state.loadedScope
    if (owner?.projectId !== scope.projectId || owner.worldId !== scope.worldId || owner.workId !== scope.workId) return state
    return { nodes: state.nodes.map(node => node.id === saved.outline.id && node.updatedAt <= saved.outline.updatedAt
      ? { ...node, summary: saved.outline.summary, updatedAt: saved.outline.updatedAt }
      : node) }
  })
}
