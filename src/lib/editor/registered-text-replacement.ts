import { registeredFieldFirstLabelCopy } from '../../i18n/registered-field-captions'
import { captureProjectCopyParameter, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { FIELD_REGISTRY } from '../registry/field-registry'
import { REGISTRY_BY_NAME } from '../registry/project-tables'
import { transactionTablesFor } from '../registry/lifecycle'
import { adopt } from '../registry/adopt'
import { assertRecordInScope, readOwnedRows, resolveScope } from '../workspace/scope'
import type { WorkspaceScope } from '../types'
import type { FieldSpec } from '../registry/types'
import type { CodexCategory, CodexFieldDef } from '../types/codex'
import { canonicalStringify } from '../agent/run/hash'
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

async function writeChanges(scope: WorkspaceScope, worldGroupId: number | null, changes: AuthorTextChangeV1[], direction: 'before' | 'after') {
  for (const change of changes) {
    if (change.categoryBaseline) {
      const category = await db.codexCategories.get(change.categoryBaseline.id)
      const entry = await db.codexEntries.get(change.id)
      if (!category || entry?.categoryId !== category.id || !await assertRecordInScope(scope, 'codexCategories', category) || category.fieldSchema !== change.categoryBaseline.fieldSchema) throw new SfProjectCopyError("/source_dfdcfb53b9455ec586324ce6", '词条分类或字段定义已变化，请重新预览；没有写入任何修改。')
    }
    const result = await adopt({ projectId: scope.projectId, scope, worldGroupId, target: change.target, recordId: change.id, mode: 'replace', preserveAuthorText: true, data: change[direction] })
    if (result.written.length !== 1 || result.skipped.length || result.unknown.length || result.typeErrors.length || result.fkErrors.length) throw ((sfErrorP02) => new SfProjectCopyError("/source_9475ffff644fba25b2576577", `未能保存 ${sfErrorP02}，本次修改已撤回。`, {p0: sfErrorP02}))(captureProjectCopyParameter(changeLabelPresentation.get(change) ?? change.label))
    const row = await REGISTRY_BY_NAME.get(change.target)!.table.get(change.id)
    for (const field of Object.keys(change[direction])) {
      if (canonicalStringify(row?.[field]) !== canonicalStringify(change[direction][field])) throw ((sfErrorP0) => new SfProjectCopyError("/source_1621ec7ee455db5529936695", `保存回读不一致：${sfErrorP0}，已撤回本次修改。`, {p0: sfErrorP0}))(captureProjectCopyParameter(changeLabelPresentation.get(change) ?? change.label))
    }
  }
}

/** Shared author-edit transaction for chapter and registered setting replacement. */
export async function commitAuthorTextChangesV1(args: {
  scope: WorkspaceScope; worldGroupId: number | null; changes: AuthorTextChangeV1[]
  createSnapshot: (id: number, label: string, type: 'manual') => Promise<number>; label: string
}): Promise<AuthorTextEditReceiptV1> {
  if (!args.changes.length) throw new SfProjectCopyError("/source_c501cc99a853477189686b68", '没有可替换的内容。')
  const snapshotId = await args.createSnapshot(args.scope.projectId, args.label, 'manual')
  return db.transaction('rw', transactionTablesFor('importProject'), async () => {
    const currentScope = await resolveScope({ projectId: args.scope.projectId })
    if (canonicalStringify(currentScope) !== canonicalStringify(args.scope)) throw new SfProjectCopyError("/source_d637296b2d6c982b9bf865e1", '作品已切换，请重新预览。')
    for (const change of args.changes) {
      const row = await REGISTRY_BY_NAME.get(change.target)!.table.get(change.id)
      if (!row || !await assertRecordInScope(args.scope, change.target, row)
        || canonicalStringify(row) !== change.baseline) throw new SfProjectCopyError("/source_76731fa53a92616708f5f604", '资料已变化，请重新预览；没有写入任何修改。')
    }
    await writeChanges(args.scope, args.worldGroupId, args.changes, 'after')
    return { scope: args.scope, worldGroupId: args.worldGroupId, snapshotId, changes: args.changes }
  })
}

export async function commitTextReplacementV1(preview: TextReplacementPreviewV1, createSnapshot: (id: number, label: string, type: 'manual') => Promise<number>): Promise<AuthorTextEditReceiptV1> {
  return commitAuthorTextChangesV1({ scope: preview.scope, worldGroupId: preview.request.worldGroupId,
    changes: preview.changes, createSnapshot, label: `批量替换「${preview.request.query}」前` })
}

export async function undoTextReplacementV1(receipt: AuthorTextEditReceiptV1): Promise<void> {
  await db.transaction('rw', transactionTablesFor('importProject'), async () => {
    const scope = await resolveScope({ projectId: receipt.scope.projectId })
    if (canonicalStringify(scope) !== canonicalStringify(receipt.scope)) throw new SfProjectCopyError("/source_f745e1c31fef2f823891ed4f", '当前作品已切换，请返回原作品后撤销。')
    for (const change of receipt.changes) {
      const row = await REGISTRY_BY_NAME.get(change.target)!.table.get(change.id)
      if (!row || !await assertRecordInScope(scope, change.target, row)) throw new SfProjectCopyError("/source_2d2d390abbfa00cd25cff396", '记录已删除或已移出当前作品，请通过快照恢复。')
      const baseline = JSON.parse(change.baseline) as RecordData
      if ((row.worldGroupId ?? null) !== (baseline.worldGroupId ?? null) || (row.homeWorldGroupId ?? null) !== (baseline.homeWorldGroupId ?? null)) throw new SfProjectCopyError("/source_84bb3a089b05779a95a00aed", '记录的世界归属已变化，请通过快照核对恢复。')
      for (const field of Object.keys(change.after)) {
        if (canonicalStringify(row[field]) !== canonicalStringify(change.after[field])) throw new SfProjectCopyError("/source_6c567ba571c91de52430678c", '替换后内容已被编辑，已阻止覆盖新内容；请通过快照恢复。')
      }
    }
    await writeChanges(scope, receipt.worldGroupId, receipt.changes, 'before')
  })
}
