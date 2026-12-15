import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import type { TableSpec } from './types'
import type { WorkspaceScope } from '../types/world-ownership'
import { assertRecordInScope, assertWorkContentRevisionRowInTransactionV1 } from '../workspace/scope'

export class RegisteredTreeRelationError extends SfNativeDiagnosticError {
  constructor(message: string | SfNativeDiagnosticFragment) {
    super(message)
    this.name = 'RegisteredTreeRelationError'
  }
}

type RegisteredTreeParentInputV1 = { spec: TableSpec; scope: WorkspaceScope; recordId?: number; parentId: unknown }

/** Validate a proposed edge against the same native write snapshot. Metadata
 * selects the parent field and scope; no component or model grants an edge. */
export async function assertRegisteredTreeParentV1(input: RegisteredTreeParentInputV1, ownerTransaction?: Transaction): Promise<void> {
  if (!input.spec.tree) return
  const transaction = ownerTransaction ?? Dexie.currentTransaction
  if (!transaction?.active || transaction.mode !== 'readwrite') {
    throw new SfProjectCopyError("/source_20608b45dd6e7156d4cb6550", '[tree] 父级校验必须与写入处于同一原生事务')
  }
  await validateRegisteredTreeParentV1(input, ownerTransaction)
}

/** Read-only review of the same registered parent graph. Commit still repeats
 * this validation inside the native write transaction. */
export async function validateRegisteredTreeParentV1(input: RegisteredTreeParentInputV1, ownerTransaction?: Transaction): Promise<void> {
  if (!input.spec.tree) return
  if (input.parentId == null) return
  if (typeof input.parentId !== 'number' || !Number.isSafeInteger(input.parentId) || input.parentId < 1) {
    throw new RegisteredTreeRelationError(new SfForwardedCopy("/source_61a98cf292ece7746c264273",'父级必须是有效的地点或节点编号。'))
  }
  const seen = new Set<number>()
  const table = ownerTransaction?.table(input.spec.table.name) ?? input.spec.table
  let parent: unknown = input.parentId
  while (parent != null) {
    if (typeof parent !== 'number' || !Number.isSafeInteger(parent) || parent < 1) {
      throw new RegisteredTreeRelationError(new SfForwardedCopy("/source_1f64c592f9463a9926e0a042",'父链含无效编号，请先修复层级。'))
    }
    if (parent === input.recordId) {
      throw new RegisteredTreeRelationError(new SfForwardedCopy("/source_a0c411715a1b4b62b3fd80b3",'层级不能指向自身或子地点，请选择其他上级。'))
    }
    if (seen.has(parent)) {
      throw new RegisteredTreeRelationError(new SfForwardedCopy("/source_0a77c80d0ebd6c6240eeb7ff",'父链已有循环，请先修复层级。'))
    }
    seen.add(parent)
    const row = await table.get(parent) as Record<string, unknown> | undefined
    const owned = row && (ownerTransaction
      ? await assertWorkContentRevisionRowInTransactionV1(ownerTransaction, input.scope, input.spec.name, row)
      : await assertRecordInScope(input.scope, input.spec.name, row))
    if (!owned) {
      throw new RegisteredTreeRelationError(new SfForwardedCopy("/source_1f535f479176c34c97a7d4fe",'父级不存在或不属于当前作品或世界。'))
    }
    parent = row[input.spec.tree.parentField]
  }
}
