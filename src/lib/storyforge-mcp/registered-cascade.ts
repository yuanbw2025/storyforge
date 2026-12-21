import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import { canonicalStringify } from '../agent/run/hash'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import type { WorkspaceScope } from '../types'
import { previewRegisteredReferenceCascade } from '../workspace/lifecycle'
import { assertRecordInScope } from '../workspace/scope'
import { McpActionError } from './authorization'

type ReferenceChange = Awaited<ReturnType<typeof previewRegisteredReferenceCascade>>[number]
export type McpCascadeReview = { table: string; id: number; action: 'delete' | 'detach'; title: string }[]

export async function readMcpRegisteredCascade(scope: WorkspaceScope, table: string, id: number, transaction?: Transaction) {
  const changes = await previewRegisteredReferenceCascade(table, id, transaction)
  for (const change of changes) {
    if (!await assertRecordInScope(scope, change.table, change.row)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_65951cfec9cdc39460d300f7', 'A registered dependency is outside this authorized Work or World.'))
    }
  }
  return changes
}

export function describeMcpRegisteredCascade(changes: ReferenceChange[]): McpCascadeReview {
  return changes.map(change => ({ table: change.table, id: change.key, action: change.action,
    title: String(change.row.name ?? change.row.label ?? change.row.title ?? '') }))
}

export async function verifyMcpRegisteredCascade(changes: ReferenceChange[], transaction?: Transaction) {
  const observed = []
  for (const change of changes) {
    const table = transaction ? transaction.table<Record<string, unknown>, number>(change.table) : REGISTRY_BY_NAME.get(change.table)!.table
    const actual = await table.get(change.key)
    const verified = change.action === 'delete' ? actual === undefined : !!actual
      && change.fieldsSetNull.every(field => actual[field] === null)
      && change.fields.every(field => canonicalStringify(actual[field]) !== canonicalStringify(change.row[field]))
    if (!verified) throw new ProjectCopyError('/source_940f0cab80da37daa1247503', 'The original native cascade could not be verified.')
    observed.push({ table: change.table, id: change.key, action: change.action, row: actual ?? null })
  }
  return observed
}
