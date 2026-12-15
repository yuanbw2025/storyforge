import type { Chapter, OutlineNode } from '../types'
import { walkOutlineChaptersInCanonicalOrder } from './canonical-outline-walk'

export interface ChapterDisplayMeta {
  title: string
  ordinal: number | null
}

export function resolveChapterDisplayMeta(
  chapter: Chapter,
  outlineNodes: OutlineNode[],
): ChapterDisplayMeta {
  const outlineNode = outlineNodes.find(node => node.id === chapter.outlineNodeId) ?? null

  return {
    title: outlineNode?.title?.trim() || chapter.title,
    ordinal: outlineNode ? resolveOutlineChapterOrdinal(outlineNode, outlineNodes) : null,
  }
}

export function editorChapterWorldGroup(multiWorld: boolean | undefined, outline: OutlineNode | null | undefined, nodes: OutlineNode[]) {
  if (!multiWorld) return null
  let current = outline
  const seen = new Set<number>()
  while (current?.id != null && !seen.has(current.id)) {
    if (current.worldGroupId != null) return current.worldGroupId
    seen.add(current.id)
    const parentId = current.parentId
    current = parentId == null ? undefined : nodes.find(node => node.id === parentId)
  }
  return null
}

function resolveOutlineChapterOrdinal(target: OutlineNode, outlineNodes: OutlineNode[]): number | null {
  if (target.id == null || target.type !== 'chapter') return null

  return walkOutlineChaptersInCanonicalOrder(outlineNodes)
    .chapters.find(item => item.outlineNode.id === target.id)
    ?.ordinal ?? null
}
