import Dexie, { type Transaction } from 'dexie'
import { db } from '../db/schema'
import { FIELD_REGISTRY } from '../registry/field-registry'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { transactionTablesFor } from '../registry/lifecycle'
import { adopt } from '../registry/adopt'
import { resolveWorkspaceOwnership } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows, resolveScope } from '../workspace/scope'
import type { WorkspaceScope } from '../types'
import type { FieldSpec } from '../registry/types'
import type { CodexCategory, CodexFieldDef } from '../types/codex'
import { canonicalStringify, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import type { Snapshot, SnapshotAuthorEditReceiptV1, SnapshotRegisteredReplacementV1 } from '../types/snapshot'
import { replaceChapterContent, replacePlainTextV1, type FindReplaceOptions } from './find-replace'

type RecordData = Record<string, unknown>
export const TEXT_REPLACEMENT_TARGETS = [...new Set(FIELD_REGISTRY.filter(field => field.textReplacement).map(field => field.target))]
export interface TextReplacementRequestV1 extends FindReplaceOptions {
  projectId: number
  worldGroupId: number | null
  replacement: string
  targets: string[]
}
export interface AuthorTextChangeV1 {
  target: string; id: number; label: string; before: RecordData; after: RecordData
  baseline: string; fields: string[]; count: number
  categoryBaseline?: { id: number; fieldSchema: string }
}
export interface TextReplacementPreviewV1 {
  request: TextReplacementRequestV1; scope: WorkspaceScope; changes: AuthorTextChangeV1[]; protectedNames: string[]
}
export interface AuthorTextEditReceiptV1 {
  scope: WorkspaceScope; worldGroupId: number | null; snapshotId: number; changes: AuthorTextChangeV1[]
  verification?: SnapshotAuthorEditReceiptV1
}
interface TextEditCommitAuthorityV1 {
  operationId: string
  assertCommitAuthority: (transaction?: Transaction) => Promise<void>
  comparePolishChapterId?: number
  assertReviewedChange?: (transaction: Transaction) => Promise<void>
  readSavedChapter?: (transaction: Transaction) => Promise<NonNullable<SnapshotAuthorEditReceiptV1['chapterSave']>>
}
interface TextEditUndoAuthority {
  operationId: string
  assertCommitAuthority: (transaction: Transaction) => Promise<void>
  guardTransaction?: (transaction: Transaction) => void
}

export class TextReplacementUndoConflict extends Error {}

function textStateHash(changes: AuthorTextChangeV1[], direction: 'before' | 'after') {
  return hashCanonicalValueInTransactionV1(changes.map(change => ({ target: change.target, id: change.id, after: change[direction] })))
}

function recordRegisteredReplacement(worldGroupId: number | null, changes: AuthorTextChangeV1[]): SnapshotRegisteredReplacementV1 {
  return { version: 1, worldGroupId, beforeStateHash: textStateHash(changes, 'before'), changes: changes.map(change => {
    const baseline = JSON.parse(change.baseline) as RecordData
    return { target: change.target, id: change.id, count: change.count, before: change.before,
      worldGroupId: baseline.worldGroupId ?? null, homeWorldGroupId: baseline.homeWorldGroupId ?? null,
      ...(change.categoryBaseline && { category: { id: change.categoryBaseline.id,
        schemaHash: hashCanonicalValueInTransactionV1(change.categoryBaseline.fieldSchema) } }),
    }
  }) }
}

function replaceField(value: unknown, spec: FieldSpec, options: FindReplaceOptions & { replacement: string }, textKeys: string[] = []) {
  const capability = spec.textReplacement!
  if (capability.codec === 'derived-number') return { value, count: 0 }
  if (capability.codec === 'html') {
    if (typeof value !== 'string') return { value, count: 0 }
    const result = replaceChapterContent(value, options)
    return { value: result.count ? result.html : value, count: result.count, wordCount: result.wordCount }
  }
  const jsonCodec = capability.codec === 'json' || capability.codec === 'codex-text-fields' || (capability.codec === 'text-or-json' && ['[', '{'].includes(String(value ?? '').trimStart()[0]))
  if (capability.codec === 'text' || (capability.codec === 'text-or-json' && !jsonCodec)) {
    if (typeof value !== 'string') return { value, count: 0 }
    const result = replacePlainTextV1(value, options)
    return { value: result.text, count: result.count }
  }
  if (value == null || value === '') return { value, count: 0 }
  let root: unknown
  try { root = jsonCodec ? JSON.parse(String(value)) : structuredClone(value) }
  catch { throw new Error(`${spec.labels?.[0] ?? spec.field} 的结构化内容无法解析，请先修复该字段。`) }
  let count = 0
  function visit(current: unknown, path: string[]) {
    if (!current || typeof current !== 'object') return
    const [head, ...rest] = path
    const record = current as RecordData
    const keys = head === '*' ? Object.keys(record) : [head]
    for (const key of keys) {
      if (!Object.prototype.hasOwnProperty.call(record, key)) continue
      if (rest.length) visit(record[key], rest)
      else if (typeof record[key] === 'string') {
        const result = replacePlainTextV1(record[key], options)
        record[key] = result.text; count += result.count
      }
    }
  }
  if (capability.codec === 'codex-text-fields') {
    // Schema keys are literal, including dots; references, numbers and enums
    // are not prose and must never be changed by a text replacement.
    if (root && typeof root === 'object' && !Array.isArray(root)) {
      const record = root as RecordData
      for (const key of textKeys) {
        if (!Object.prototype.hasOwnProperty.call(record, key) || typeof record[key] !== 'string') continue
        const result = replacePlainTextV1(record[key], options)
        record[key] = result.text; count += result.count
      }
    }
  } else for (const path of capability.paths ?? []) visit(root, path.split('.'))
  return { value: count ? (jsonCodec ? JSON.stringify(root) : root) : value, count }
}

export async function previewTextReplacementV1(request: TextReplacementRequestV1): Promise<TextReplacementPreviewV1> {
  if (!request.query.trim()) throw new Error('请输入查找内容。')
  if (!request.targets.length || request.targets.some(target => !TEXT_REPLACEMENT_TARGETS.includes(target))) throw new Error('替换范围未登记。')
  const scope = await resolveScope({ projectId: request.projectId })
  const changes: AuthorTextChangeV1[] = []
  const protectedNames: string[] = []
  const categories = request.targets.includes('codexEntries') ? await readOwnedRows<CodexCategory>(scope, 'codexCategories') : []
  for (const target of new Set(request.targets)) {
    const specs = FIELD_REGISTRY.filter(spec => spec.target === target && spec.textReplacement)
    const rows = await readOwnedRows<RecordData>(scope, target)
    for (const row of rows) {
      const table = REGISTRY_BY_NAME.get(target)!
      if (table.worldScoped && (row[table.worldGroupField ?? 'worldGroupId'] ?? null) !== request.worldGroupId) continue
      if (table.homeWorldScoped && row.homeWorldGroupId != null && row.homeWorldGroupId !== request.worldGroupId) continue
      const before: RecordData = {}; const after: RecordData = {}; const fields: string[] = []
      const category = categories.find(item => item.id === row.categoryId)
      let textKeys: string[] = []
      if (target === 'codexEntries') {
        if (!category) throw new Error('词条分类已缺失，请先核对资料；没有修改任何内容。')
        let schema: unknown
        try { schema = JSON.parse(category.fieldSchema) } catch { throw new Error('词条字段定义无法解析，请先修复分类。') }
        if (!Array.isArray(schema) || schema.some(field => !field || typeof field.key !== 'string' || typeof field.type !== 'string')) throw new Error('词条字段定义无效，请先修复分类。')
        textKeys = (schema as CodexFieldDef[]).filter(field => field.type === 'text' || field.type === 'longtext').map(field => field.key)
      }
      let count = 0
      for (const spec of specs) {
        const result = replaceField(row[spec.field], spec, request, textKeys)
        if (!result.count || canonicalStringify(result.value) === canonicalStringify(row[spec.field])) continue
        if (spec.textReplacement?.identity) {
          protectedNames.push(`${String(row.name)}：名称请通过“实体改名”同步引用`)
          continue
        }
        before[spec.field] = row[spec.field]; after[spec.field] = result.value
        fields.push(spec.labels?.[0] ?? spec.field); count += result.count
        if (result.wordCount != null) { before.wordCount = row.wordCount; after.wordCount = result.wordCount }
      }
      if (count) changes.push({ target, id: Number(row.id), label: String(row.name ?? row.title ?? specs[0]?.labels?.[0] ?? target), before, after, baseline: canonicalStringify(row), fields, count,
        ...(category && Object.prototype.hasOwnProperty.call(after, 'fields') ? { categoryBaseline: { id: category.id!, fieldSchema: category.fieldSchema } } : {}) })
    }
  }
  return { request: structuredClone(request), scope, changes, protectedNames: [...new Set(protectedNames)] }
}

async function writeChanges(transaction: Transaction, scope: WorkspaceScope, worldGroupId: number | null, changes: AuthorTextChangeV1[], direction: 'before' | 'after') {
  for (const change of changes) {
    if (change.categoryBaseline) {
      const category = await transaction.table<CodexCategory, number>(db.codexCategories.name).get(change.categoryBaseline.id)
      const entry = await transaction.table<RecordData, number>(db.codexEntries.name).get(change.id)
      if (!category || entry?.categoryId !== category.id || !await assertRecordInScope(scope, 'codexCategories', category) || category.fieldSchema !== change.categoryBaseline.fieldSchema) {
        throw new TextReplacementUndoConflict('词条分类或字段定义已变化，请重新预览；没有写入任何修改。')
      }
    }
    if (!transaction.active || Dexie.currentTransaction !== transaction) throw new Error('原文字编辑事务已结束。')
    const result = await adopt({ projectId: scope.projectId, scope, worldGroupId, target: change.target, recordId: change.id, mode: 'replace', preserveAuthorText: true, data: change[direction] })
    if (result.written.length !== 1 || result.skipped.length || result.unknown.length || result.typeErrors.length || result.fkErrors.length) throw new Error(`未能保存 ${change.label}，本次修改已撤回。`)
    const row = await transaction.table<RecordData, number>(REGISTRY_BY_NAME.get(change.target)!.table.name).get(change.id)
    for (const field of Object.keys(change[direction])) {
      if (canonicalStringify(row?.[field]) !== canonicalStringify(change[direction][field])) throw new Error(`保存回读不一致：${change.label}，已撤回本次修改。`)
    }
  }
}

/** Shared author-edit transaction for chapter and registered setting replacement. */
export async function commitAuthorTextChangesV1(args: {
  scope: WorkspaceScope; worldGroupId: number | null; changes: AuthorTextChangeV1[]
  createSnapshot: (id: number, label: string, type: 'manual') => Promise<number>; label: string
  authorization?: TextEditCommitAuthorityV1
  registeredReplacement?: boolean
}): Promise<AuthorTextEditReceiptV1> {
  if (!args.changes.length) throw new Error('没有可替换的内容。')
  const snapshotId = await args.createSnapshot(args.scope.projectId, args.label, 'manual')
  let phase = '核对原稿'
  return db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
    const { scope: currentScope } = await resolveWorkspaceOwnership(args.scope.projectId, transaction)
    if (canonicalStringify(currentScope) !== canonicalStringify(args.scope)) throw new Error('作品已切换，请重新预览。')
    for (const change of args.changes) {
      const row = await REGISTRY_BY_NAME.get(change.target)!.table.get(change.id)
      if (!row || !await assertRecordInScope(args.scope, change.target, row)
        || canonicalStringify(row) !== change.baseline) throw new Error('资料已变化，请重新预览；没有写入任何修改。')
    }
    if (args.authorization?.assertReviewedChange) {
      phase = args.authorization.comparePolishChapterId ? '核对对照结果' : '核对作者确认'
      await Dexie.Promise.resolve(args.authorization.assertReviewedChange(transaction))
    }
    phase = '写入正文'
    await writeChanges(transaction, args.scope, args.worldGroupId, args.changes, 'after')
    let verification: SnapshotAuthorEditReceiptV1 | undefined
    if (args.authorization || args.registeredReplacement) {
      phase = '保存恢复凭据'
      const snapshots = transaction.table<Snapshot, number>(db.snapshots.name)
      const snapshot = await snapshots.get(snapshotId)
      if (snapshot?.projectId !== args.scope.projectId || snapshot.type !== 'manual' || snapshot.authorEditReceipt) {
        throw new Error('未找到本次编辑的原生备份快照。')
      }
      const chapterSave = args.authorization?.readSavedChapter
        && await Dexie.Promise.resolve(args.authorization.readSavedChapter(transaction))
      verification = {
        operationId: args.authorization?.operationId ?? 'op_' + crypto.randomUUID(), worldId: args.scope.worldId, workId: args.scope.workId,
        changedRecords: args.changes.length, changeCount: args.changes.reduce((sum, change) => sum + change.count, 0),
        postStateHash: textStateHash(args.changes, 'after'),
        ...(chapterSave && { chapterSave }),
        ...(args.authorization?.comparePolishChapterId && { comparePolish: { chapterId: args.authorization.comparePolishChapterId, styleSampleId: null } }),
      }
      const registeredReplacement = args.registeredReplacement && recordRegisteredReplacement(args.worldGroupId, args.changes)
      if (await snapshots.update(snapshotId, { authorEditReceipt: verification, ...(registeredReplacement && { registeredReplacement }) }) !== 1) {
        throw new Error('没有保存本次编辑凭据。')
      }
      if (args.authorization?.assertReviewedChange) await Dexie.Promise.resolve(args.authorization.assertCommitAuthority(transaction))
      else if (args.authorization) await Dexie.waitFor(args.authorization.assertCommitAuthority(transaction))
    }
    return { scope: args.scope, worldGroupId: args.worldGroupId, snapshotId, changes: args.changes, verification }
  }).catch(error => {
    if (args.authorization?.assertReviewedChange && error instanceof Error && ['PrematureCommitError', 'TransactionInactiveError'].includes(error.name)) {
      const operation = args.authorization.comparePolishChapterId ? '对照润色' : '正文编辑'
      throw Object.assign(new Error(`${operation}在${phase}时事务结束，请读取原稿及恢复快照后重试。`), { cause: error })
    }
    throw error
  })
}

export async function commitTextReplacementV1(
  preview: TextReplacementPreviewV1, createSnapshot: (id: number, label: string, type: 'manual') => Promise<number>,
  authorization?: TextEditCommitAuthorityV1,
): Promise<AuthorTextEditReceiptV1> {
  return commitAuthorTextChangesV1({ scope: preview.scope, worldGroupId: preview.request.worldGroupId,
    changes: preview.changes, createSnapshot, label: `批量替换「${preview.request.query}」前`, authorization, registeredReplacement: true })
}

export function registeredReplacementProofV1(scope: WorkspaceScope, snapshot: Snapshot | undefined) {
  const proof = snapshot?.authorEditReceipt, replacement = snapshot?.registeredReplacement
  if (!snapshot?.id || snapshot.projectId !== scope.projectId || snapshot.type !== 'manual'
    || !proof || proof.worldId !== scope.worldId || proof.workId !== scope.workId
    || !/^[a-f0-9]{64}$/.test(proof.postStateHash) || replacement?.version !== 1
    || !Array.isArray(replacement.changes) || !replacement.changes.length
    || proof.changedRecords !== replacement.changes.length) return undefined
  return { snapshotId: snapshot.id, proof, replacement }
}

export async function prepareRegisteredReplacementUndoV1(scope: WorkspaceScope, snapshotId: number, expectedPostStateHash: string) {
  return db.transaction('r', transactionTablesFor('importProject'), async () => {
    const original = registeredReplacementProofV1(scope, await db.snapshots.get(snapshotId))
    if (!original) return undefined
    const { proof, replacement } = original
    if (proof.postStateHash !== expectedPostStateHash || replacement.undo) throw new TextReplacementUndoConflict('原替换凭据已变化，请重新核对。')
    const changes: AuthorTextChangeV1[] = []
    for (const saved of replacement.changes) {
      const specs = FIELD_REGISTRY.filter(spec => spec.target === saved.target && spec.textReplacement && !spec.textReplacement.identity)
      const fields = saved.before && Object.keys(saved.before)
      if (!Number.isSafeInteger(saved.id) || saved.id < 1 || !fields?.length
        || fields.some(field => !specs.some(spec => spec.field === field))) {
        throw new TextReplacementUndoConflict('原替换字段凭据无效。')
      }
      const row = await REGISTRY_BY_NAME.get(saved.target)!.table.get(saved.id)
      if (!row || !await assertRecordInScope(scope, saved.target, row)) throw new TextReplacementUndoConflict('记录已删除或已移出当前作品，请通过快照恢复。')
      if ((row.worldGroupId ?? null) !== saved.worldGroupId || (row.homeWorldGroupId ?? null) !== saved.homeWorldGroupId) {
        throw new TextReplacementUndoConflict('记录的世界归属已变化，请通过快照核对恢复。')
      }
      let categoryBaseline: AuthorTextChangeV1['categoryBaseline']
      if (saved.category) {
        const category = await db.codexCategories.get(saved.category.id)
        if (!category || row.categoryId !== category.id || !await assertRecordInScope(scope, 'codexCategories', category)
          || hashCanonicalValueInTransactionV1(category.fieldSchema) !== saved.category.schemaHash) {
          throw new TextReplacementUndoConflict('词条分类或字段定义已变化，请先核对原快照。')
        }
        categoryBaseline = { id: saved.category.id, fieldSchema: category.fieldSchema }
      }
      changes.push({ target: saved.target, id: saved.id, label: String(row.name ?? row.title ?? saved.target),
        before: saved.before, after: Object.fromEntries(fields.map(field => [field, row[field]])), count: saved.count,
        fields: fields.map(field => specs.find(spec => spec.field === field)?.labels?.[0] ?? field),
        baseline: canonicalStringify({ worldGroupId: saved.worldGroupId, homeWorldGroupId: saved.homeWorldGroupId }),
        ...(categoryBaseline && { categoryBaseline }) })
    }
    if (textStateHash(changes, 'before') !== replacement.beforeStateHash) throw new TextReplacementUndoConflict('原替换恢复凭据已变化。')
    if (textStateHash(changes, 'after') !== proof.postStateHash) throw new TextReplacementUndoConflict('替换后内容已被编辑，已阻止覆盖新内容；请通过快照恢复。')
    return { scope, worldGroupId: replacement.worldGroupId, snapshotId, changes, verification: proof }
  })
}

export async function undoTextReplacementV1(receipt: AuthorTextEditReceiptV1, authorization?: TextEditUndoAuthority) {
  return db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
    authorization?.guardTransaction?.(transaction)
    const { scope } = await resolveWorkspaceOwnership(receipt.scope.projectId, transaction)
    if (canonicalStringify(scope) !== canonicalStringify(receipt.scope)) throw new TextReplacementUndoConflict('当前作品已切换，请返回原作品后撤销。')
    const snapshots = transaction.table<Snapshot, number>(db.snapshots.name)
    const snapshot = receipt.verification ? await snapshots.get(receipt.snapshotId) : undefined
    const original = registeredReplacementProofV1(scope, snapshot)
    if (!original && (authorization || snapshot?.registeredReplacement)) throw new TextReplacementUndoConflict('原替换凭据不可用。')
    if (original && (original.replacement.undo || original.replacement.worldGroupId !== receipt.worldGroupId
      || original.proof.operationId !== receipt.verification?.operationId
      || original.proof.postStateHash !== textStateHash(receipt.changes, 'after')
      || original.replacement.beforeStateHash !== textStateHash(receipt.changes, 'before'))) {
      throw new TextReplacementUndoConflict('原替换凭据已变化，请重新核对。')
    }
    for (const change of receipt.changes) {
      const row = await transaction.table<RecordData, number>(REGISTRY_BY_NAME.get(change.target)!.table.name).get(change.id)
      if (!row || !await assertRecordInScope(scope, change.target, row)) throw new TextReplacementUndoConflict('记录已删除或已移出当前作品，请通过快照恢复。')
      const baseline = JSON.parse(change.baseline) as RecordData
      if ((row.worldGroupId ?? null) !== (baseline.worldGroupId ?? null) || (row.homeWorldGroupId ?? null) !== (baseline.homeWorldGroupId ?? null)) throw new TextReplacementUndoConflict('记录的世界归属已变化，请通过快照核对恢复。')
      for (const field of Object.keys(change.after)) {
        if (canonicalStringify(row[field]) !== canonicalStringify(change.after[field])) throw new TextReplacementUndoConflict('替换后内容已被编辑，已阻止覆盖新内容；请通过快照恢复。')
      }
    }
    await writeChanges(transaction, scope, receipt.worldGroupId, receipt.changes, 'before')
    if (!original) return undefined
    const undo = { operationId: authorization?.operationId ?? 'op_' + crypto.randomUUID(), savedAt: Date.now(),
      postStateHash: textStateHash(receipt.changes, 'before') }
    if (await snapshots.update(original.snapshotId, { registeredReplacement: { ...original.replacement, undo } }) !== 1) {
      throw new Error('没有保存本次撤销凭据。')
    }
    if (authorization) await Dexie.Promise.resolve(authorization.assertCommitAuthority(transaction))
    return undo
  })
}
