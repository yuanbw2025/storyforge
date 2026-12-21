import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useCodexStore, type CodexCategoryWriteAuthorityV1 } from '../../stores/codex'
import { hashCanonicalValue } from '../agent/run/hash'
import { readCodexCategoryRemovalV1 } from '../codex/category-lifecycle'
import { previewCodexEntryReferenceRemovalsV1 } from '../codex/references'
import { db } from '../db/schema'
import { validateRegisteredTreeParentV1, RegisteredTreeRelationError } from '../registry/tree-relations'
import { BUILTIN_CATEGORIES, codexCategoryFormatIssueV1, parseEntryFields, parseEntryRefs, parseFieldSchema, stringifyFieldSchema, type CodexCategory } from '../types/codex'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, getTableSpec, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertCodexProduct, categoryFor, codexCategoryRevision, codexPath } from './codex'

type Owner = WorkspaceOwnershipResolution
type Read = McpToolArguments['storyforge_codex_category_read']
type Change = McpToolArguments['storyforge_codex_category_change']
type Edit = Extract<Change['change'], { action: 'edit' }>
type SavedCategory = CodexCategory & { id: number }
type CategoryPatch = Partial<Pick<CodexCategory, 'name' | 'icon' | 'parentId' | 'fieldSchema' | 'hidden' | 'order'>>
type ImpactItem = { id: number; name?: string; worldGroupId?: number | null }

const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_b72c9b49c31120241b2dd35a', 'The native category, hierarchy or references changed. Review the current data first.'))
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const hash = (value: unknown) => Dexie.currentTransaction ? Dexie.waitFor(hashCanonicalValue(value)) : hashCanonicalValue(value)

async function readCategory(owner: Owner, id: number): Promise<SavedCategory> {
  assertCodexProduct(owner)
  const row = await db.codexCategories.get(id)
  if (!row || !await assertRecordInScope(owner.scope, 'codexCategories', row, { owner: 'world' })) throw mcpUnavailable()
  return { ...row, id }
}

async function readReviewedCategory(owner: Owner, categoryId: number, expectedRevision: string) {
  const row = await readCategory(owner, categoryId)
  if (await codexCategoryRevision(row) !== expectedRevision) throw stale()
  return row
}

async function readEditSelection(owner: Owner, change: Edit) {
  if (change.category.kind === 'category') {
    const savedCategory = await readReviewedCategory(owner, change.category.categoryId, change.expectedRevision)
    return { category: savedCategory, savedCategory, initializing: [] }
  }
  const categories = await readOwnedRows<CodexCategory>(owner.scope, 'codexCategories', { owner: 'world' })
  const selected = categoryFor(categories, change.category)
  if (await codexCategoryRevision(selected) !== change.expectedRevision) throw stale()
  const savedCategory = selected.id === undefined ? null : await readReviewedCategory(owner, selected.id, change.expectedRevision)
  const initializing = savedCategory ? [] : BUILTIN_CATEGORIES.filter(seed => !categories.some(row => row.builtInKey === seed.builtInKey)).map(seed => seed.name)
  return { category: savedCategory ?? selected, savedCategory, initializing }
}

export type McpCodexCategoryReview = { action: 'read' | Change['change']['action']; title: string; domain: CodexCategory['domain']; parent?: string | null;
  original?: object; proposed?: object; categories?: ImpactItem[]; entries?: ImpactItem[];
  references?: (ImpactItem & { table: string })[]; retainedFields?: string[]; retainedFieldEntryCount?: number; initializing?: string[] }

export async function readMcpCodexCategory(owner: Owner, args: Read) {
  const row = await readReviewedCategory(owner, args.categoryId, args.expectedRevision)
  const review: McpCodexCategoryReview = { action: 'read', title: row.name, domain: row.domain }
  return { row, review, path: codexPath(owner, row) }
}

async function readCategoryParent(owner: Owner, categoryId: number | undefined, parentId: number | null | undefined) {
  if (parentId == null) return null
  const parent = await readCategory(owner, parentId)
  try { await validateRegisteredTreeParentV1({ spec: getTableSpec('codexCategories'), scope: owner.scope, recordId: categoryId, parentId }) }
  catch (error) { if (error instanceof RegisteredTreeRelationError) throw stale(); throw error }
  return parent
}

async function inspectPreservedFields(owner: Owner, category: CodexCategory | null, patch: CategoryPatch) {
  if (!category?.id || patch.fieldSchema === undefined) return { fields: [], entryCount: 0 }
  const after = new Map(parseFieldSchema(patch.fieldSchema).map(field => [field.key, field.type]))
  const displaced = parseFieldSchema(category.fieldSchema).filter(field => !after.has(field.key) || (field.type === 'ref') !== (after.get(field.key) === 'ref'))
  if (!displaced.length) return { fields: [], entryCount: 0 }
  const entries = await db.codexEntries.where('categoryId').equals(category.id).toArray()
  const hasData = new Set<string>()
  const affected = []
  for (const entry of entries) {
    if (!await assertRecordInScope(owner.scope, 'codexEntries', entry, { owner: 'world' })) throw stale()
    const values = parseEntryFields(entry.fields), refs = parseEntryRefs(entry.refs)
    const keys = displaced.filter(field => field.type === 'ref' ? refs[field.key]?.length : values[field.key]?.length).map(field => field.key)
    if (!keys.length) continue
    for (const key of keys) hasData.add(key)
    affected.push({ id: entry.id, keys })
  }
  return { fields: [...hasData], entryCount: affected.length, affected }
}

export async function prepareMcpCodexCategoryChange(owner: Owner, input: Change) {
  assertCodexProduct(owner)
  const { change } = input
  if (change.action === 'remove') {
    const category = await readReviewedCategory(owner, change.categoryId, change.expectedRevision)
    if (category.builtInKey) throw invalid(new ProjectCopyText('/source_2a8dcff5f1039a7ae363798b', 'Native built-in categories can be hidden and restored, but cannot be deleted.'))
    const removal = await readCodexCategoryRemovalV1(owner.scope, category).catch(() => { throw stale() })
    const references = await previewCodexEntryReferenceRemovalsV1(owner.scope.projectId, removal.entryIds)
    const unique = new Map<string, ImpactItem & { table: string }>()
    for (const { table, row } of references) {
      if (!await assertRecordInScope(owner.scope, table, row)) throw stale()
      const id = row.id as number
      const name = Reflect.get(row, 'name') ?? Reflect.get(row, 'title')
      unique.set(`${table}:${id}`, { table, id, name: typeof name === 'string' ? name : undefined })
    }
    const review: McpCodexCategoryReview = { action: 'remove', title: category.name, domain: category.domain,
      categories: removal.categories.map(row => ({ id: row.id!, name: row.name })),
      entries: removal.entries.map(row => ({ id: row.id!, name: row.name, worldGroupId: row.worldGroupId ?? null })), references: [...unique.values()] }
    return { category, savedCategory: category, patch: null, approvalHash: await hash({ category, categories: removal.categories, entries: removal.entries, references }), review }
  }
  const selected = change.action === 'edit' ? await readEditSelection(owner, change) : null
  const category = selected?.category ?? null
  const savedCategory = selected?.savedCategory ?? null
  const { fieldDefinitions, ...fields } = change.fields
  const patch: CategoryPatch = { ...fields, ...(fieldDefinitions === undefined ? {} : { fieldSchema: stringifyFieldSchema(fieldDefinitions) }) }
  if (patch.fieldSchema !== undefined && codexCategoryFormatIssueV1({ fieldSchema: patch.fieldSchema })) throw invalid(new ProjectCopyText('/source_98279fb433148f3e8ec51622', 'The field definitions do not match the native Codex schema.'))
  if (change.action === 'edit' && Object.entries(patch).every(([key, value]) => Reflect.get(category!, key) === value)) throw invalid(new ProjectCopyText('/source_a90ed66111452f301fb0c176', 'The saved category already matches the proposal.'))
  const parent = await readCategoryParent(owner, category?.id, patch.parentId)
  const original = category && Object.fromEntries(Object.keys(patch).map(key => [key, Reflect.get(category, key)]))
  const preserved = await inspectPreservedFields(owner, savedCategory, patch)
  const review: McpCodexCategoryReview = { action: change.action, title: change.action === 'add' ? change.fields.name : category!.name,
    domain: change.action === 'add' ? change.domain : category!.domain, parent: parent?.name ?? (patch.parentId === null ? null : undefined),
    original: original ?? undefined, proposed: patch, retainedFields: preserved.fields, retainedFieldEntryCount: preserved.entryCount, initializing: selected?.initializing }
  return { category, savedCategory, patch, approvalHash: await hash({ category, parent, patch, preserved, initializing: selected?.initializing }), review }
}

export type McpCodexCategoryPreparation = Awaited<ReturnType<typeof prepareMcpCodexCategoryChange>>

export async function recoverMcpCodexCategoryChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const result = proof?.receipt.codexCategoryChange
  if (!proof || !result) return undefined
  return { ...result, snapshotId: proof.snapshotId, categoryRevision: result.action === 'remove' ? null : proof.receipt.postStateHash,
    postStateHash: proof.receipt.postStateHash }
}

export async function writeMcpCodexCategory(owner: Owner, auth: McpAuthorization, input: Change, approved: McpCodexCategoryPreparation, operationId: string) {
  const change = input.change
  if (change.action === 'remove') await readReviewedCategory(owner, change.categoryId, change.expectedRevision)
  if (change.action === 'edit') await readEditSelection(owner, change)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_3fe0e5c7dc5bf44111b242ca'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: CodexCategoryWriteAuthorityV1 = {
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await prepareMcpCodexCategoryChange(owner, input)).approvalHash !== approved.approvalHash) throw stale()
    },
    async record(category, removal, transaction) {
      const removedCategoryIds = removal?.categoryIds ?? [], removedEntryIds = removal?.entryIds ?? []
      const affected = approved.review.references?.map(({ table, id }) => ({ table, id })) ?? []
      const effect = { categoryId: category.id, action: change.action, removedCategoryIds, removedEntryIds, affected }
      let postStateHash: string
      if (removal) {
        const remaining = await Promise.all([
          transaction.table(db.codexCategories.name).bulkGet(removedCategoryIds), transaction.table(db.codexEntries.name).bulkGet(removedEntryIds),
        ])
        if (remaining.flat().some(row => row != null)) throw stale()
        const readback = await Promise.all(affected.map(async ref => ({ ...ref, row: await transaction.table(ref.table).get(ref.id) })))
        postStateHash = await hash({ effect, readback })
      } else postStateHash = await codexCategoryRevision(category)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, codexCategoryChange: effect,
        changedRecords: removal ? removedCategoryIds.length + removedEntryIds.length + affected.length : 1, changeCount: 1, postStateHash }, transaction)
    },
  }
  const store = useCodexStore.getState()
  const options = { scope: owner.scope, expected: approved.savedCategory ?? undefined, authority }
  if (change.action === 'add') {
    await store.addCategory({ projectId: owner.scope.projectId, domain: change.domain, parentId: null, icon: '📁', hidden: false,
      fieldSchema: '[]', ...approved.patch, name: change.fields.name }, options)
  } else if (change.action === 'edit') {
    const target = approved.savedCategory?.id ?? approved.category?.builtInKey
    if (target === undefined || !approved.patch) throw stale()
    await store.updateCategory(target, approved.patch, options)
  } else await store.deleteCategory(change.categoryId, options)
  const result = await recoverMcpCodexCategoryChange(owner, operationId)
  if (result?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_4fc305b0d3d2dac3f041af38', 'The native category change has no verified receipt.')
  return result
}
