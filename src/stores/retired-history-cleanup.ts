import { getProjectCopy } from '../i18n/project-copy-browser'
import { db } from '../lib/db/schema'
import type { CodexCategory, WorldOwnerScope } from '../lib/types'
import { removeCodexEntryReferences } from '../lib/codex/references'
import { transactionTablesForReferenceCascade } from '../lib/registry/lifecycle'
import { cascadeRegisteredReferences } from '../lib/workspace/lifecycle'
import { assertRecordInScope, resolveWorldOwnerScopeLike, scopeTransactionTables } from '../lib/workspace/scope'

// Retirement fingerprints of the two removed default categories, not new
// built-ins or a compatibility editor. A reused key alone grants no deletion.
const RETIRED = [
  { key: 'humEra', name: '历史时代', icon: '📜', fields: [
    { key: 'period', label: '时间/纪年', type: 'text' },
    { key: 'feature', label: '时代特征/大事', type: 'longtext' },
  ] },
  { key: 'humEvent', name: '重大事件', icon: '📅', fields: [
    { key: 'type', label: '类型', type: 'select', options: ['战争', '王朝兴替', '灾劫', '变法', '发现', '其他'] },
    { key: 'time', label: '发生时间', type: 'text' },
    { key: 'impact', label: '影响', type: 'longtext' },
  ] },
] as const

function parsed(value: string): unknown {
  try { return JSON.parse(value) } catch { return undefined }
}
function fingerprint(row: CodexCategory) {
  const key: unknown = row.builtInKey
  return RETIRED.find(item => key === item.key && row.parentId === null
    && row.domain === 'humanity' && row.name === item.name && row.icon === item.icon
    && JSON.stringify(parsed(row.fieldSchema)) === JSON.stringify(item.fields))
}
function isRetiredKey(row: CodexCategory) {
  const key: unknown = row.builtInKey
  return RETIRED.some(item => key === item.key)
}

export interface RetiredHistoryCleanupReceiptV1 {
  deletedCategoryIds: number[]
  deletedEntryIds: number[]
  unresolved: { categoryId: number; reason: string }[]
}

/** Retire only a proven, homogeneous historical subtree. Modified/reused old
 * keys remain untouched. The registered lifecycle owns every cascade and the
 * whole operation is atomic, including when nested in backup restoration. */
export async function retireKnownHistoryDataV1(projectId?: number): Promise<RetiredHistoryCleanupReceiptV1> {
  return db.transaction('rw', scopeTransactionTables(...transactionTablesForReferenceCascade('codexCategories')), async () => {
    const rows = projectId === undefined
      ? await db.codexCategories.where('builtInKey').anyOf(RETIRED.map(item => item.key)).toArray()
      : await db.codexCategories.where('projectId').equals(projectId).filter(isRetiredKey).toArray()
    const result: RetiredHistoryCleanupReceiptV1 = { deletedCategoryIds: [], deletedEntryIds: [], unresolved: [] }
    const deleted = new Set<number>()
    for (const root of rows.filter(isRetiredKey)) {
      if (root.id == null || deleted.has(root.id)) continue
      const definition = fingerprint(root)
      if (!definition) {
        result.unresolved.push({ categoryId: root.id, reason: getProjectCopy().text('/source_6f2bca87b1c94965f87669a1') })
        continue
      }
      const owner = root as CodexCategory & { worldId?: number; workId?: number }
      if (owner.workId != null) {
        result.unresolved.push({ categoryId: root.id, reason: getProjectCopy().text('/source_603bc5987fc523674b059efb') })
        continue
      }
      let scope: WorldOwnerScope
      try {
        scope = await resolveWorldOwnerScopeLike({ projectId: root.projectId, worldId: owner.worldId! })
      } catch (error) {
        if (!(error instanceof Error) || !error.message.startsWith('[scope]')) throw error
        result.unresolved.push({ categoryId: root.id, reason: getProjectCopy().text('/source_6d223ca639cf15767ce6be80') })
        continue
      }
      const pending = [root], seen = new Set<number>()
      let valid = true
      for (let index = 0; index < pending.length; index++) {
        const row = pending[index]
        if (row.id == null || seen.has(row.id) || row.domain !== 'humanity'
          || (row !== root && row.builtInKey !== undefined) || (row as { workId?: number }).workId != null
          || JSON.stringify(parsed(row.fieldSchema)) !== JSON.stringify(definition.fields)
          || !await assertRecordInScope(scope, 'codexCategories', row, { owner: 'world' })) { valid = false; break }
        seen.add(row.id)
        pending.push(...await db.codexCategories.where('parentId').equals(row.id).toArray())
      }
      const entries = valid ? await db.codexEntries.where('categoryId').anyOf([...seen]).toArray() : []
      for (const entry of entries) {
        const fields = parsed(entry.fields)
        if (entry.id == null || (entry as { workId?: number }).workId != null || !fields || typeof fields !== 'object' || Array.isArray(fields)
          || Object.entries(fields).some(([key, value]) => !definition.fields.some(field => field.key === key) || typeof value !== 'string')
          || !await assertRecordInScope(scope, 'codexEntries', entry, { owner: 'world' })) { valid = false; break }
      }
      if (!valid) {
        result.unresolved.push({ categoryId: root.id, reason: getProjectCopy().text('/source_b45e476232b9cd976fcc2b9e') })
        continue
      }
      const entryIds = new Set(entries.map(entry => entry.id!))
      await removeCodexEntryReferences(scope.projectId, entryIds)
      for (const row of pending.reverse()) {
        await cascadeRegisteredReferences('codexCategories', row.id!)
        await db.codexCategories.delete(row.id!)
        deleted.add(row.id!)
        result.deletedCategoryIds.push(row.id!)
      }
      result.deletedEntryIds.push(...entryIds)
    }
    return result
  })
}
