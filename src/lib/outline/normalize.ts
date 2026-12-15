import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { OutlineNode } from '../types'

/** Enforce the single current OutlineNode shape at every UI/store boundary. */
export function normalizeOutlineNode(node: OutlineNode): OutlineNode {
  if (!['volume', 'arc', 'storyBlock', 'chapter'].includes(node.type)) throw new SfProjectCopyError("/source_2576ef9df3da033e04fe6b93", '[outline] 当前大纲节点类型无效')
  if (node.worldGroupId != null && (!Number.isSafeInteger(node.worldGroupId) || node.worldGroupId < 1)) throw new SfProjectCopyError("/source_de2ab17ce72b9f7a9a816a01", '[outline] 当前大纲世界分组必须为正整数或空值')
  if (node.parentId !== null && (!Number.isSafeInteger(node.parentId) || node.parentId! < 1)) {
    throw new SfProjectCopyError("/source_a3955315e8e8b85ea0989cff", '[outline] 当前大纲节点 parentId 必须为 null 或正整数')
  }
  if (typeof node.title !== 'string') throw new SfProjectCopyError("/source_3bdec58dd46c43841cd4cfdb", '[outline] 当前大纲节点缺少 title')
  if (typeof node.summary !== 'string') throw new SfProjectCopyError("/source_002cbd25d8086186d20f4014", '[outline] 当前大纲节点缺少 summary')
  if (!Number.isSafeInteger(node.order) || node.order < 0) {
    throw new SfProjectCopyError("/source_199726feadc6f0bcb1afc291", '[outline] 当前大纲节点 order 必须为非负整数')
  }
  return { ...node }
}
