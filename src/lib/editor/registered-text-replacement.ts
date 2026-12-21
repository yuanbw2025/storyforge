import { getProjectCopy } from '../../i18n/project-copy-browser'
import { registeredFieldFirstLabelCopy } from '../../i18n/registered-field-captions'
import { captureProjectCopyParameter, ProjectCopyText, ProjectCopyDiagnosticError, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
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

export class TextReplacementUndoConflict extends ProjectCopyDiagnosticError {}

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

export interface TextReplacementPreviewPresentationV1 {
  readonly changes: readonly { readonly label: string | ProjectCopyFragment; readonly fields: readonly (string | ProjectCopyFragment)[] }[]
  readonly protectedNames: readonly ProjectCopyText[]
}
const previewPresentation = new WeakMap<TextReplacementPreviewV1, TextReplacementPreviewPresentationV1>()
const changeLabelPresentation = new WeakMap<AuthorTextChangeV1, string | ProjectCopyFragment>()
export function textReplacementPreviewPresentationV1(preview: TextReplacementPreviewV1): TextReplacementPreviewPresentationV1 {
  const presentation = previewPresentation.get(preview)
  if (!presentation) throw Error('I18N_TEXT_REPLACEMENT_PREVIEW_PRESENTATION_MISSING')
  return presentation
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
  catch { throw ((sfErrorP03) => new SfProjectCopyError("/source_fe134c4addf6835da0ead9b6", `${sfErrorP03} 的结构化内容无法解析，请先修复该字段。`, {p0: sfErrorP03}))(captureProjectCopyParameter(registeredFieldFirstLabelCopy(spec.target, spec.field))) }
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
  if (!request.query.trim()) throw new SfProjectCopyError("/source_664187e5a3b530e2d8595c33", '请输入查找内容。')
  if (!request.targets.length || request.targets.some(target => !TEXT_REPLACEMENT_TARGETS.includes(target))) throw new SfProjectCopyError("/source_1bf1ce624c29a62b4068fc09", '替换范围未登记。')
  const scope = await resolveScope({ projectId: request.projectId })
  const changes: AuthorTextChangeV1[] = []
  const protectedNames: string[] = []
  const protectedDisplay = new Map<string, ProjectCopyText>()
  const displayChanges: Array<{ label: string | ProjectCopyFragment; fields: Array<string | ProjectCopyFragment> }> = []
  const categories = request.targets.includes('codexEntries') ? await readOwnedRows<CodexCategory>(scope, 'codexCategories') : []
  for (const target of new Set(request.targets)) {
    const specs = FIELD_REGISTRY.filter(spec => spec.target === target && spec.textReplacement)
    const rows = await readOwnedRows<RecordData>(scope, target)
    for (const row of rows) {
      const table = REGISTRY_BY_NAME.get(target)!
      if (table.worldScoped && (row[table.worldGroupField ?? 'worldGroupId'] ?? null) !== request.worldGroupId) continue
      if (table.homeWorldScoped && row.homeWorldGroupId != null && row.homeWorldGroupId !== request.worldGroupId) continue
      const before: RecordData = {}; const after: RecordData = {}; const fields: string[] = []
      const displayFields: Array<string | ProjectCopyFragment> = []
      const category = categories.find(item => item.id === row.categoryId)
      let textKeys: string[] = []
      if (target === 'codexEntries') {
        if (!category) throw new SfProjectCopyError("/source_0d09ca502a6f3d881595a570", '词条分类已缺失，请先核对资料；没有修改任何内容。')
        let schema: unknown
        try { schema = JSON.parse(category.fieldSchema) } catch { throw new SfProjectCopyError("/source_06272db8b71df9af65fbf44f", '词条字段定义无法解析，请先修复分类。') }
        if (!Array.isArray(schema) || schema.some(field => !field || typeof field.key !== 'string' || typeof field.type !== 'string')) throw new SfProjectCopyError("/source_611f3345f6651dce9cc1987a", '词条字段定义无效，请先修复分类。')
        textKeys = (schema as CodexFieldDef[]).filter(field => field.type === 'text' || field.type === 'longtext').map(field => field.key)
      }
      let count = 0
      for (const spec of specs) {
        const result = replaceField(row[spec.field], spec, request, textKeys)
        if (!result.count || canonicalStringify(result.value) === canonicalStringify(row[spec.field])) continue
        if (spec.textReplacement?.identity) {
          const name = String(row.name)
          const notice = new ProjectCopyText('/source_eb8ed578e347b6a16a91718f',`${name}：名称请通过“实体改名”同步引用`, { p0: name })
          protectedNames.push(notice.original); protectedDisplay.set(notice.original, notice)
          continue
        }
        before[spec.field] = row[spec.field]; after[spec.field] = result.value
        fields.push(spec.labels?.[0] ?? spec.field); displayFields.push(registeredFieldFirstLabelCopy(spec.target, spec.field)); count += result.count
        if (result.wordCount != null) { before.wordCount = row.wordCount; after.wordCount = result.wordCount }
      }
      if (count) {
        const title = row.name ?? row.title
        const label = String(title ?? specs[0]?.labels?.[0] ?? target)
        const change = { target, id: Number(row.id), label, before, after, baseline: canonicalStringify(row), fields, count,
          ...(category && Object.prototype.hasOwnProperty.call(after, 'fields') ? { categoryBaseline: { id: category.id!, fieldSchema: category.fieldSchema } } : {}) }
        const displayLabel = title != null || !specs[0]?.labels?.length ? label : registeredFieldFirstLabelCopy(specs[0].target, specs[0].field)
        changes.push(change); changeLabelPresentation.set(change, displayLabel)
        displayChanges.push({ label: displayLabel, fields: displayFields })
      }
    }
  }
  const preview = { request: structuredClone(request), scope, changes, protectedNames: [...new Set(protectedNames)] }
  previewPresentation.set(preview, { changes: displayChanges, protectedNames: preview.protectedNames.map(name => protectedDisplay.get(name)!) })
  return preview
}

async function writeChanges(transaction: Transaction, scope: WorkspaceScope, worldGroupId: number | null, changes: AuthorTextChangeV1[], direction: 'before' | 'after') {
  for (const change of changes) {
    if (change.categoryBaseline) {
      const category = await transaction.table<CodexCategory, number>(db.codexCategories.name).get(change.categoryBaseline.id)
      const entry = await transaction.table<RecordData, number>(db.codexEntries.name).get(change.id)
      if (!category || entry?.categoryId !== category.id || !await assertRecordInScope(scope, 'codexCategories', category) || category.fieldSchema !== change.categoryBaseline.fieldSchema) {
        throw new TextReplacementUndoConflict(new ProjectCopyText('/source_dfdcfb53b9455ec586324ce6', '词条分类或字段定义已变化，请重新预览；没有写入任何修改。'))
      }
    }
    if (!transaction.active || Dexie.currentTransaction !== transaction) throw new SfProjectCopyError('/source_287f62f8bb36a6c5d2d406ae', '原文字编辑事务已结束。')
    const result = await adopt({ projectId: scope.projectId, scope, worldGroupId, target: change.target, recordId: change.id, mode: 'replace', preserveAuthorText: true, data: change[direction] })
    if (result.written.length !== 1 || result.skipped.length || result.unknown.length || result.typeErrors.length || result.fkErrors.length) throw ((sfErrorP02) => new SfProjectCopyError("/source_9475ffff644fba25b2576577", `未能保存 ${sfErrorP02}，本次修改已撤回。`, {p0: sfErrorP02}))(captureProjectCopyParameter(changeLabelPresentation.get(change) ?? change.label))
    const row = await transaction.table<RecordData, number>(REGISTRY_BY_NAME.get(change.target)!.table.name).get(change.id)
    for (const field of Object.keys(change[direction])) {
      if (canonicalStringify(row?.[field]) !== canonicalStringify(change[direction][field])) throw ((sfErrorP0) => new SfProjectCopyError("/source_1621ec7ee455db5529936695", `保存回读不一致：${sfErrorP0}，已撤回本次修改。`, {p0: sfErrorP0}))(captureProjectCopyParameter(changeLabelPresentation.get(change) ?? change.label))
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
  if (!args.changes.length) throw new SfProjectCopyError("/source_c501cc99a853477189686b68", '没有可替换的内容。')
  const snapshotId = await args.createSnapshot(args.scope.projectId, args.label, 'manual')
  let phase = new ProjectCopyText('/source_66a72ddff8c4b2b86b759b3a', '核对原稿')
  return db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
    const { scope: currentScope } = await resolveWorkspaceOwnership(args.scope.projectId, transaction)
    if (canonicalStringify(currentScope) !== canonicalStringify(args.scope)) throw new SfProjectCopyError("/source_d637296b2d6c982b9bf865e1", '作品已切换，请重新预览。')
    for (const change of args.changes) {
      const row = await REGISTRY_BY_NAME.get(change.target)!.table.get(change.id)
      if (!row || !await assertRecordInScope(args.scope, change.target, row)
        || canonicalStringify(row) !== change.baseline) throw new SfProjectCopyError("/source_76731fa53a92616708f5f604", '资料已变化，请重新预览；没有写入任何修改。')
    }
    if (args.authorization?.assertReviewedChange) {
      phase = args.authorization.comparePolishChapterId ? new ProjectCopyText('/source_88d462705439ac9c7e5cefde', '核对对照结果') : new ProjectCopyText('/source_9e276c74e7aaae1cb4b0e283', '核对作者确认')
      await Dexie.Promise.resolve(args.authorization.assertReviewedChange(transaction))
    }
    phase = new ProjectCopyText('/source_ab9adda5d3d4dc8f51be64bd', '写入正文')
    await writeChanges(transaction, args.scope, args.worldGroupId, args.changes, 'after')
    let verification: SnapshotAuthorEditReceiptV1 | undefined
    if (args.authorization || args.registeredReplacement) {
      phase = new ProjectCopyText('/source_f35407510f03a2b9ccfb1e92', '保存恢复凭据')
      const snapshots = transaction.table<Snapshot, number>(db.snapshots.name)
      const snapshot = await snapshots.get(snapshotId)
      if (snapshot?.projectId !== args.scope.projectId || snapshot.type !== 'manual' || snapshot.authorEditReceipt) {
        throw new SfProjectCopyError('/source_40aa103366549e3eaad00a34', '未找到本次编辑的原生备份快照。')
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
        throw new SfProjectCopyError('/source_56c458416a62844c65269aae', '没有保存本次编辑凭据。')
      }
      if (args.authorization?.assertReviewedChange) await Dexie.Promise.resolve(args.authorization.assertCommitAuthority(transaction))
      else if (args.authorization) await Dexie.waitFor(args.authorization.assertCommitAuthority(transaction))
    }
    return { scope: args.scope, worldGroupId: args.worldGroupId, snapshotId, changes: args.changes, verification }
  }).catch(error => {
    if (args.authorization?.assertReviewedChange && error instanceof Error && ['PrematureCommitError', 'TransactionInactiveError'].includes(error.name)) {
      const operation = args.authorization.comparePolishChapterId ? new ProjectCopyText('/source_cf741721e3eb1936abe6452d', '对照润色') : new ProjectCopyText('/source_2a95f60fd683072dfacfc8e7', '正文编辑')
      throw Object.assign(new SfProjectCopyError('/source_870556acd0bda4273c90643a',
        `${operation}在${phase}时事务结束，请读取原稿及恢复快照后重试。`, { p0: operation, p1: phase }), { cause: error })
    }
    throw error
  })
}

export async function commitTextReplacementV1(
  preview: TextReplacementPreviewV1, createSnapshot: (id: number, label: string, type: 'manual') => Promise<number>,
  authorization?: TextEditCommitAuthorityV1,
): Promise<AuthorTextEditReceiptV1> {
  return commitAuthorTextChangesV1({ scope: preview.scope, worldGroupId: preview.request.worldGroupId,
    changes: preview.changes, createSnapshot, label: getProjectCopy().text('/source_7644a4c679e0ad5ce4eb6ecc', { p0: `${(preview.request.query)}` }), authorization, registeredReplacement: true })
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
    if (proof.postStateHash !== expectedPostStateHash || replacement.undo) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_393df37b95f3c06a455e026c', '原替换凭据已变化，请重新核对。'))
    const changes: AuthorTextChangeV1[] = []
    for (const saved of replacement.changes) {
      const specs = FIELD_REGISTRY.filter(spec => spec.target === saved.target && spec.textReplacement && !spec.textReplacement.identity)
      const fields = saved.before && Object.keys(saved.before)
      if (!Number.isSafeInteger(saved.id) || saved.id < 1 || !fields?.length
        || fields.some(field => !specs.some(spec => spec.field === field))) {
        throw new TextReplacementUndoConflict(new ProjectCopyText('/source_00ec7525397bfeda054c6dac', '原替换字段凭据无效。'))
      }
      const row = await REGISTRY_BY_NAME.get(saved.target)!.table.get(saved.id)
      if (!row || !await assertRecordInScope(scope, saved.target, row)) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_2d2d390abbfa00cd25cff396', '记录已删除或已移出当前作品，请通过快照恢复。'))
      if ((row.worldGroupId ?? null) !== saved.worldGroupId || (row.homeWorldGroupId ?? null) !== saved.homeWorldGroupId) {
        throw new TextReplacementUndoConflict(new ProjectCopyText('/source_84bb3a089b05779a95a00aed', '记录的世界归属已变化，请通过快照核对恢复。'))
      }
      let categoryBaseline: AuthorTextChangeV1['categoryBaseline']
      if (saved.category) {
        const category = await db.codexCategories.get(saved.category.id)
        if (!category || row.categoryId !== category.id || !await assertRecordInScope(scope, 'codexCategories', category)
          || hashCanonicalValueInTransactionV1(category.fieldSchema) !== saved.category.schemaHash) {
          throw new TextReplacementUndoConflict(new ProjectCopyText('/source_d1c7bf0c29ecbb80b92a27bf', '词条分类或字段定义已变化，请先核对原快照。'))
        }
        categoryBaseline = { id: saved.category.id, fieldSchema: category.fieldSchema }
      }
      changes.push({ target: saved.target, id: saved.id, label: String(row.name ?? row.title ?? saved.target),
        before: saved.before, after: Object.fromEntries(fields.map(field => [field, row[field]])), count: saved.count,
        fields: fields.map(field => specs.find(spec => spec.field === field)?.labels?.[0] ?? field),
        baseline: canonicalStringify({ worldGroupId: saved.worldGroupId, homeWorldGroupId: saved.homeWorldGroupId }),
        ...(categoryBaseline && { categoryBaseline }) })
    }
    if (textStateHash(changes, 'before') !== replacement.beforeStateHash) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_9e94a15eb358a027546f4b18', '原替换恢复凭据已变化。'))
    if (textStateHash(changes, 'after') !== proof.postStateHash) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_6c567ba571c91de52430678c', '替换后内容已被编辑，已阻止覆盖新内容；请通过快照恢复。'))
    return { scope, worldGroupId: replacement.worldGroupId, snapshotId, changes, verification: proof }
  })
}

export async function undoTextReplacementV1(receipt: AuthorTextEditReceiptV1, authorization?: TextEditUndoAuthority) {
  return db.transaction('rw', transactionTablesFor('importProject'), async transaction => {
    authorization?.guardTransaction?.(transaction)
    const { scope } = await resolveWorkspaceOwnership(receipt.scope.projectId, transaction)
    if (canonicalStringify(scope) !== canonicalStringify(receipt.scope)) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_f745e1c31fef2f823891ed4f', '当前作品已切换，请返回原作品后撤销。'))
    const snapshots = transaction.table<Snapshot, number>(db.snapshots.name)
    const snapshot = receipt.verification ? await snapshots.get(receipt.snapshotId) : undefined
    const original = registeredReplacementProofV1(scope, snapshot)
    if (!original && (authorization || snapshot?.registeredReplacement)) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_874cf9315ebd86fa6af99315', '原替换凭据不可用。'))
    if (original && (original.replacement.undo || original.replacement.worldGroupId !== receipt.worldGroupId
      || original.proof.operationId !== receipt.verification?.operationId
      || original.proof.postStateHash !== textStateHash(receipt.changes, 'after')
      || original.replacement.beforeStateHash !== textStateHash(receipt.changes, 'before'))) {
      throw new TextReplacementUndoConflict(new ProjectCopyText('/source_393df37b95f3c06a455e026c', '原替换凭据已变化，请重新核对。'))
    }
    for (const change of receipt.changes) {
      const row = await transaction.table<RecordData, number>(REGISTRY_BY_NAME.get(change.target)!.table.name).get(change.id)
      if (!row || !await assertRecordInScope(scope, change.target, row)) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_2d2d390abbfa00cd25cff396', '记录已删除或已移出当前作品，请通过快照恢复。'))
      const baseline = JSON.parse(change.baseline) as RecordData
      if ((row.worldGroupId ?? null) !== (baseline.worldGroupId ?? null) || (row.homeWorldGroupId ?? null) !== (baseline.homeWorldGroupId ?? null)) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_84bb3a089b05779a95a00aed', '记录的世界归属已变化，请通过快照核对恢复。'))
      for (const field of Object.keys(change.after)) {
        if (canonicalStringify(row[field]) !== canonicalStringify(change.after[field])) throw new TextReplacementUndoConflict(new ProjectCopyText('/source_6c567ba571c91de52430678c', '替换后内容已被编辑，已阻止覆盖新内容；请通过快照恢复。'))
      }
    }
    await writeChanges(transaction, scope, receipt.worldGroupId, receipt.changes, 'before')
    if (!original) return undefined
    const undo = { operationId: authorization?.operationId ?? 'op_' + crypto.randomUUID(), savedAt: Date.now(),
      postStateHash: textStateHash(receipt.changes, 'before') }
    if (await snapshots.update(original.snapshotId, { registeredReplacement: { ...original.replacement, undo } }) !== 1) {
      throw new SfProjectCopyError('/source_315bf83330c7b9e93be70a6f', '没有保存本次撤销凭据。')
    }
    if (authorization) await Dexie.Promise.resolve(authorization.assertCommitAuthority(transaction))
    return undo
  })
}
