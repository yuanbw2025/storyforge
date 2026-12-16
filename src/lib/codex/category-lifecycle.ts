import { ProjectCopyError as SfProjectCopyError2 } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from '../../i18n/project-copy-value'
import { db } from '../db/schema'
import { validateRegisteredTreeParentV1 } from '../registry/tree-relations'
import type { WorkspaceScope } from '../types'
import type { CodexCategory } from '../types/codex'
import { assertRecordInScope, getTableSpec } from '../workspace/scope'

/** Reads the same World category tree for review and for the native delete. */
export async function readCodexCategoryRemovalV1(scope: WorkspaceScope, root: CodexCategory) {
  await validateRegisteredTreeParentV1({ spec: getTableSpec('codexCategories'), scope, recordId: root.id, parentId: root.parentId })
  const rows = await db.codexCategories.toArray()
  const children = new Map<number, CodexCategory[]>()
  for (const row of rows) {
    if (row.parentId == null) continue
    const siblings = children.get(row.parentId) ?? []
    siblings.push(row)
    children.set(row.parentId, siblings)
  }
  const categories = [root]
  const categoryIds = new Set<number>()
  for (let index = 0; index < categories.length; index++) {
    const row = categories[index]
    if (row.id == null || !Number.isSafeInteger(row.id) || row.id < 1 || categoryIds.has(row.id)) {
      throw new SfProjectCopyError2("/source_8f65a195ab0067782cf78a4a", '分类层级已有循环或无效编号；未删除任何内容，请先修复层级。')
    }
    if (row.builtInKey) throw new SfProjectCopyError('/source_be52c267f7f6cf8ca8792bfc', '分类下包含不可删除的内置分类；请先修复层级。')
    categoryIds.add(row.id)
    for (const child of children.get(row.id) ?? []) categories.push(child)
  }
  if ((await Promise.all(categories.map(row => assertRecordInScope(scope, 'codexCategories', row, { owner: 'world' })))).includes(false)) {
    throw new SfProjectCopyError2("/source_f4ca64bcef107f6197e38eb4", '分类层级包含其他世界的记录；未删除任何内容。')
  }
  const entries = await db.codexEntries.where('categoryId').anyOf([...categoryIds]).toArray()
  if ((await Promise.all(entries.map(row => assertRecordInScope(scope, 'codexEntries', row, { owner: 'world' })))).includes(false)) {
    throw new SfProjectCopyError('/source_3ebd10565bdf3c9c46c7cd06', '分类包含其他世界的词条；未删除任何内容。')
  }
  return { categories, categoryIds, entries, entryIds: new Set(entries.map(entry => entry.id!)) }
}
