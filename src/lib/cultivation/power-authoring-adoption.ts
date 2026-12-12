import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import { FIELD_BY_TARGET } from '../registry/field-registry'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { transactionTablesForReferences } from '../registry/lifecycle'
import { scopeTransactionTables } from '../workspace/scope'
import { resolveHistoryWorkAuthorScopeV1 } from '../workspace/ownership'
import { hashCanonicalValue } from '../agent/run/hash'
import { refreshSettingAssertionSourceStatus } from '../fact-ledger/setting-assertions'
import { clearRemovedCultivationStageReferences, refreshCultivationProgressStageSources } from './lifecycle'
import { preparePowerAuthoringEditV1, type PowerAuthoringScopeV1, type PowerAuthoringSnapshotV1, type PowerAuthoringTargetV1 } from './power-authoring-contract'
import type { AdoptResult } from '../registry/types'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'

export interface PowerAuthoringReferenceV1 {
  table: string
  id: number
  workId: number | null
  stageId: string | null
  label: string
  /** Native identity/preimage, never model-generated content. */
  rowHash: string
}
export interface PowerAuthoringBaselineV1 {
  snapshot: PowerAuthoringSnapshotV1
  recordHash: string
  references: PowerAuthoringReferenceV1[]
  referenceHash: string
}
export interface AdoptPowerAuthoringInputV1 {
  target: PowerAuthoringTargetV1['table']
  powerAuthoring: {
    scope: PowerAuthoringScopeV1
    edit: PowerAuthoringTargetV1
    recordHash: string
    referenceHash: string
    allocatedStageIds: readonly string[]
    confirmedRemovalHash?: string
  }
  data: unknown
  mode: 'replace'
}

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_bfdf77f20c023af9f0d823e6", `[PowerAuthoring] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function exact(value: unknown, fields: readonly string[], label: string | SfProjectCopyFragment): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ![Object.prototype, null].includes(Object.getPrototypeOf(value))
    || Object.keys(value).some(key => !fields.includes(key))) fail(((sfDetailP0)=>new SfProjectCopyText("/source_02a226a2cb4a3c2028e7cfcd",`${sfDetailP0} 包含未登记字段或结构异常`,{p0:sfDetailP0}))(sfCopyParameter(label)))
}
function hash(value: unknown): asserts value is string { if (typeof value !== 'string' || !/^[a-f0-9]{64}$/.test(value)) fail(new SfProjectCopyText("/source_783f180265c02ddbf7a98acd",'缺少原始状态摘要')) }
function nativeTable(transaction: Transaction, table: Table): Table {
  if (transaction.db !== db || !transaction.active || !transaction.storeNames.includes(table.name)) fail(new SfProjectCopyText("/source_41780691d86348117f90917d",'原采纳事务缺少登记表'))
  return transaction.table(table.name)
}
export function powerAuthoringTransactionTablesV1(target: PowerAuthoringTargetV1['table']): Table[] {
  if (!['worldviews', 'powerSystems', 'cultivationSystems'].includes(target)) fail(new SfProjectCopyText("/source_cd8d20a95b71d6c136d0eaf1",'未登记的力量目标'))
  return scopeTransactionTables(...transactionTablesForReferences(target), db.worldGroups, db.temporalFacts)
}

async function baselineInTransaction(scope: PowerAuthoringScopeV1, edit: PowerAuthoringTargetV1, transaction: Transaction): Promise<PowerAuthoringBaselineV1> {
  exact(scope, ['projectId', 'worldId', 'workId', 'worldGroupId'], new SfProjectCopyText("/source_dbcb094b94d3d2a3bae673d4",'力量作用域'))
  if (scope.worldGroupId !== null && (!Number.isSafeInteger(scope.worldGroupId) || scope.worldGroupId < 1)) fail(new SfProjectCopyText("/source_2a1cfc3991631b10f6c4f5a5",'必须指定原分区或 null'))
  await resolveHistoryWorkAuthorScopeV1({ projectId: scope.projectId, worldId: scope.worldId, workId: scope.workId }, transaction)
  const spec = REGISTRY_BY_NAME.get(edit.table), table = spec?.table
  if (!table || !spec.resourceIdentity) fail(new SfProjectCopyText("/source_afd2fae2dd5a8fd4a3031455",'力量目标未登记'))
  const record = await nativeTable(transaction, table).get(edit.recordId)
  if (!record || record.projectId !== scope.projectId || record.worldId !== scope.worldId
    || (record.worldGroupId ?? null) !== scope.worldGroupId
    || !isPortableResourceUidV1(record[spec.resourceIdentity.field], spec.resourceIdentity.resourceKind)) fail(new SfProjectCopyText("/source_e4dafb062e6efd7090d729be",'原记录不存在、身份缺失或属于其他 World/分区'))
  if (scope.worldGroupId !== null) {
    const group = await nativeTable(transaction, db.worldGroups).get(scope.worldGroupId)
    if (!group || group.projectId !== scope.projectId || group.worldId !== scope.worldId) fail(new SfProjectCopyText("/source_77ff09c1b8adbfebdaa32273",'原分区不属于该 World'))
  }
  const references: PowerAuthoringReferenceV1[] = []
  if (edit.table === 'cultivationSystems' && edit.field === 'stages') {
    // Parent registry is the authority for holders. A corrupt cross-World FK
    // must not make an authoring operation mutate another owner's records.
    for (const ref of REGISTRY_BY_NAME.get('cultivationSystems')!.refs ?? []) {
      if (ref.kind !== 'simple') fail(new SfProjectCopyText("/source_3a8539df0d0f8da141cba5c9",'新增引用类型需要登记力量阶段影响规则'))
      const match = /^([^[]+)\[([^\]]+)\]$/.exec(ref.target)
      if (!match) fail(new SfProjectCopyText("/source_3b9826c1cf8e20fb2f209b1a",'力量引用声明异常'))
      const spec = REGISTRY_BY_NAME.get(match[1])
      if (!spec) fail(new SfProjectCopyText("/source_2a2917b01e06df7ef9aac054",'力量引用目标未登记'))
      const rows = await nativeTable(transaction, spec.table).where('projectId').equals(scope.projectId)
        .filter(row => row[match[2]] === edit.recordId).toArray()
      for (const row of rows) {
        const work = typeof row.workId === 'number' ? await nativeTable(transaction, db.works).get(row.workId) : null
        const owned = spec.domainOwner?.defaultOwner === 'work'
          ? work?.projectId === scope.projectId && work.worldId === scope.worldId
          : row.worldId === scope.worldId
        if (!owned || !Number.isSafeInteger(row.id)) fail(new SfProjectCopyText("/source_4c890f7f15ab154550d99b01",'存在跨 World 或身份不明的力量引用，请先修复原引用'))
        references.push({ table: spec.name, id: row.id, workId: work?.id ?? null,
          stageId: typeof row.cultivationStageId === 'string' ? row.cultivationStageId : typeof row.stageId === 'string' ? row.stageId : null,
          label: String(row.name ?? row.characterName ?? row.stageName ?? row.id), rowHash: await hashCanonicalValue(row) })
      }
    }
  }
  references.sort((a, b) => a.table.localeCompare(b.table) || a.id - b.id)
  return { snapshot: { table: edit.table, record } as PowerAuthoringSnapshotV1,
    recordHash: await hashCanonicalValue(record), references, referenceHash: await hashCanonicalValue(references) }
}

/** Native preimage for exact adoption. The subsequent candidate producer must
 * disclose it through a registered context source; this read never writes. */
export async function readPowerAuthoringBaselineV1(scope: PowerAuthoringScopeV1, edit: PowerAuthoringTargetV1): Promise<PowerAuthoringBaselineV1> {
  const frozen = structuredClone({ scope, edit })
  return db.transaction('r', powerAuthoringTransactionTablesV1(frozen.edit.table), () => {
    const transaction = Dexie.currentTransaction!
    return Dexie.waitFor(baselineInTransaction(frozen.scope, frozen.edit, transaction))
  })
}

export function powerRemovalImpactHashV1(baseline: PowerAuthoringBaselineV1, removedStageIds: readonly string[]) {
  return hashCanonicalValue({ recordHash: baseline.recordHash, referenceHash: baseline.referenceHash,
    removedStageIds: [...removedStageIds].sort(), references: baseline.references.filter(ref => ref.stageId && removedStageIds.includes(ref.stageId)) })
}

/** Called by the sole adopt() router. No model call, row creation, or optimistic
 * acknowledgement. With an owner, formal writes and the Run receipt share its
 * already active native transaction, including rollback of all lifecycle effects. */
export async function adoptPowerAuthoringInTransactionV1(untrusted: AdoptPowerAuthoringInputV1, owner?: { transaction: Transaction }): Promise<AdoptResult> {
  exact(untrusted, ['target', 'powerAuthoring', 'data', 'mode'], new SfForwardedCopy("/source_0560781d17d839464789ae80",'采纳'))
  exact(untrusted.powerAuthoring, ['scope', 'edit', 'recordHash', 'referenceHash', 'allocatedStageIds', 'confirmedRemovalHash'], new SfProjectCopyText("/source_c05af55a581e063d6d6a857e",'力量确认'))
  const input = structuredClone(untrusted), intent = input.powerAuthoring
  if (input.mode !== 'replace' || input.target !== intent.edit?.table) fail(new SfProjectCopyText("/source_e4bc76c7c972612c54f92cfb",'仅允许原记录定点 replace'))
  hash(intent.recordHash); hash(intent.referenceHash)
  if (!Array.isArray(intent.allocatedStageIds) || intent.allocatedStageIds.some(id => typeof id !== 'string' || !id.trim())) fail(new SfProjectCopyText("/source_5402da555809f4243d0d44cb",'新增阶段 ID 白名单异常'))
  const tables = powerAuthoringTransactionTablesV1(input.target)
  if (owner && (owner.transaction.db !== db || !owner.transaction.active || owner.transaction.mode !== 'readwrite'
    || Dexie.currentTransaction !== owner.transaction || tables.some(table => !owner.transaction.storeNames.includes(table.name)))) fail(new SfProjectCopyText("/source_7c995453c458296d23c67af9",'缺少原调用方写事务或完整生命周期表'))
  const write = async (transaction: Transaction): Promise<AdoptResult> => {
    const before = await baselineInTransaction(intent.scope, intent.edit, transaction)
    if (before.recordHash !== intent.recordHash || before.referenceHash !== intent.referenceHash) fail(new SfProjectCopyText("/source_8a703dec68046f63549ff6d7",'原记录或引用已变化，候选未写入；请重新核对'))
    const prepared = preparePowerAuthoringEditV1({ scope: intent.scope, target: intent.edit, snapshot: before.snapshot,
      value: input.data, allocatedStageIds: intent.allocatedStageIds })
    const fields = Object.keys(prepared.patch)
    if (fields.length !== 1 || !FIELD_BY_TARGET.get(input.target)?.some(spec => spec.field === fields[0])) fail(new SfProjectCopyText("/source_67cc4323a859f6988f3d5c13",'目标字段不在 FIELD_REGISTRY'))
    if (fields[0] === 'name' && !prepared.patch.name.trim()) fail(new SfProjectCopyText("/source_ddad0e13e7ee880fe4d8c53c",'体系或路径名称不能为空'))
    if (prepared.removedStageIds.length && intent.confirmedRemovalHash !== await powerRemovalImpactHashV1(before, prepared.removedStageIds)) fail(new SfProjectCopyText("/source_48fd1665811e1061b7178e51",'删除阶段需要确认当前引用影响，未写入'))
    const table = REGISTRY_BY_NAME.get(input.target)!.table
    const scopedTable = nativeTable(transaction, table), update = table.update.bind(scopedTable)
    const updatedAt = Date.now()
    if (await update(intent.edit.recordId, { ...prepared.patch, updatedAt }) !== 1) fail(new SfProjectCopyText("/source_51a20444b626b0d8325f6f29",'原记录写入0行，采纳已回滚'))
    if (input.target === 'cultivationSystems' && prepared.patch.stages !== undefined) {
      await clearRemovedCultivationStageReferences(intent.scope.projectId, intent.edit.recordId, new Set(prepared.removedStageIds), transaction)
      await refreshCultivationProgressStageSources({ projectId: intent.scope.projectId, systemId: intent.edit.recordId,
        previousStages: (before.snapshot.record as { stages: string }).stages, nextStages: prepared.patch.stages }, transaction)
    }
    await refreshSettingAssertionSourceStatus({ projectId: intent.scope.projectId, table: input.target,
      recordId: intent.edit.recordId, changedFields: fields }, transaction)
    const actual = await scopedTable.get(intent.edit.recordId)
    if (!actual || actual.ragDocumentId !== Reflect.get(before.snapshot.record, 'ragDocumentId')
      || actual.worldId !== intent.scope.worldId || actual.projectId !== intent.scope.projectId
      || await hashCanonicalValue(actual) !== await hashCanonicalValue({ ...before.snapshot.record, ...prepared.patch, updatedAt })) fail(new SfProjectCopyText("/source_72ba6ad702f52b4cbc32a05c",'力量采纳后态不匹配，已回滚'))
    return { written: [{ id: intent.edit.recordId, fields }], unknown: [], typeErrors: [], fkErrors: [], skipped: [] }
  }
  if (owner) {
    try { return await Dexie.waitFor(write(owner.transaction)) }
    catch (error) {
      // A Run may catch the domain error in order to journal it. It must not
      // thereby commit the field or any earlier reference lifecycle writes.
      if (owner.transaction.active) owner.transaction.abort()
      throw error
    }
  }
  return db.transaction('rw', tables, () => {
    const transaction = Dexie.currentTransaction!
    return Dexie.waitFor(write(transaction))
  })
}
