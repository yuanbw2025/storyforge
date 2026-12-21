import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { worldModulePath } from '../../components/world-engine/navigation'
import { useBackupStore } from '../../stores/backup'
import { useCodexStore, type CodexEntryCreationV1, type CodexEntryWriteAuthorityV1 } from '../../stores/codex'
import { hashCanonicalValue } from '../agent/run/hash'
import { previewCodexEntryReferenceRemovalV1 } from '../codex/references'
import { db } from '../db/schema'
import { workPath } from '../home/catalog'
import { readPlaceLinksV1 } from '../location/place-links'
import { BUILTIN_CATEGORIES, codexCategoryFormatIssueV1, codexEntryInWorld, parseEntryFields, parseEntryRefs,
  parseFieldSchema, stringifyEntryFields, stringifyEntryRefs, stringifyFieldSchema, type CodexCategory, type CodexEntry } from '../types/codex'
import { parseCultivationStages } from '../types/cultivation'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, mcpUnavailable, McpActionError, type McpAuthorization } from './authorization'
import { assertMcpOriginalAppendOwner } from './original-import'

type Owner = WorkspaceOwnershipResolution
type Catalog = McpToolArguments['storyforge_codex_catalog']
type List = McpToolArguments['storyforge_codex_entries']
type Read = McpToolArguments['storyforge_codex_entry_read']
type Change = McpToolArguments['storyforge_codex_entry_change']
type Fields = Extract<Change['change'], { action: 'edit' }>['fields']
type Category = Pick<CodexCategory, 'id' | 'name' | 'domain' | 'builtInKey' | 'fieldSchema' | 'parentId' | 'hidden' | 'icon'>
  & Partial<Pick<CodexCategory, 'order'>>
type Link = { field: string; table: string; id: number; name: string }

const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_b0a82f768eed13337e3ea959', 'The saved Codex entry, category or references changed. Review the current native state.'))
const invalid = (message: string | ProjectCopyFragment) => new McpActionError('invalid_input', message)
const hash = (value: unknown) => Dexie.currentTransaction ? Dexie.waitFor(hashCanonicalValue(value)) : hashCanonicalValue(value)

export function assertCodexProduct(owner: Owner) {
  if (owner.project.workspacePurpose !== 'world-engine') assertMcpOriginalAppendOwner(owner)
}

export async function readMcpCodexGroup(owner: Owner, worldGroupId: number | null) {
  assertCodexProduct(owner)
  const project = await db.projects.get(owner.scope.projectId)
  if (!project || Boolean(project.enableMultiWorld) !== (worldGroupId != null)) throw mcpUnavailable()
  const group = worldGroupId == null ? null : await db.worldGroups.get(worldGroupId)
  if (worldGroupId != null && (!group || !await assertRecordInScope(owner.scope, 'worldGroups', group, { owner: 'world' }))) throw mcpUnavailable()
  return { worldId: owner.scope.worldId, worldGroupId, groupName: group?.name ?? null }
}

function placesPath(owner: Owner, tab: 'city' | 'links') {
  return owner.project.workspacePurpose === 'world-engine'
    ? worldModulePath(owner.scope.projectId, 'locations', new URLSearchParams({ placeTab: tab }))
    : workPath(owner, 'locations') + '&placeTab=' + tab
}

export const codexPath = (owner: Owner, category: Category) => category.builtInKey === 'city' ? placesPath(owner, 'city')
  : workPath(owner, `worldview-${category.domain}`)

async function readCategories(owner: Owner) {
  assertCodexProduct(owner)
  return (await readOwnedRows<CodexCategory>(owner.scope, 'codexCategories', { owner: 'world' }))
    .filter(category => category.id != null).sort((a, b) => a.order - b.order || a.id! - b.id!)
}

export function categoryFor(categories: ReadonlyArray<CodexCategory>, selector: NonNullable<Catalog['category']>): Category {
  if (selector.kind === 'category') {
    const existing = categories.find(category => category.id === selector.categoryId)
    if (!existing) throw mcpUnavailable()
    return existing
  }
  const existing = categories.filter(category => category.builtInKey === selector.key)
  if (existing.length > 1) throw stale()
  if (existing[0]) return existing[0]
  const builtin = BUILTIN_CATEGORIES.find(item => item.builtInKey === selector.key)
  if (!builtin) throw mcpUnavailable()
  return { name: builtin.name, domain: builtin.domain, builtInKey: builtin.builtInKey, fieldSchema: stringifyFieldSchema(builtin.fields), parentId: null, icon: builtin.icon }
}

export const codexCategoryRevision = (category: Category) => hash(category)

async function categoryView(owner: Owner, category: Category) {
  return { categoryId: category.id ?? null, name: category.name, domain: category.domain, builtInKey: category.builtInKey ?? null,
    parentId: category.parentId, hidden: category.hidden ?? false, icon: category.icon ?? null, order: category.order ?? null, existingOnly: category.builtInKey === 'humSociety',
    fieldDefinitions: parseFieldSchema(category.fieldSchema), formatIssue: codexCategoryFormatIssueV1(category),
    categoryRevision: await codexCategoryRevision(category),
    path: codexPath(owner, category) }
}

function pageAt<T>(rows: T[], offset = 0, expectedRevision?: string, revision?: string) {
  if (offset && !expectedRevision) throw invalid(new ProjectCopyText('/source_8f08689a1cfa2ab0d412f47f', 'Supply the current revision for an additional page.'))
  if (expectedRevision && expectedRevision !== revision) throw stale()
  const page = rows.slice(offset, offset + 40)
  return { page, nextOffset: offset + page.length < rows.length ? offset + page.length : null }
}

export async function getMcpCodexCatalog(owner: Owner, input: Catalog) {
  const categories = await readCategories(owner)
  if (input.category) return categoryView(owner, categoryFor(categories, input.category))
  const stocked = new Set(categories.map(category => category.builtInKey))
  const rows: Category[] = [...categories, ...BUILTIN_CATEGORIES.filter(seed => !stocked.has(seed.builtInKey))
    .map(seed => categoryFor(categories, { kind: 'built-in', key: seed.builtInKey }))]
  const revision = await hash(rows)
  const { page, nextOffset } = pageAt(rows, input.offset, input.expectedRevision, revision)
  return { revision, nextOffset, categories: await Promise.all(page.map(category => categoryView(owner, category))) }
}

function entryRevision(entry: CodexEntry, category: Category) {
  return hash({ entry, category })
}

export async function listMcpCodexEntries(owner: Owner, input: List) {
  const scope = await readMcpCodexGroup(owner, input.worldGroupId ?? null)
  const categories = await readCategories(owner)
  const selected = input.category ? categoryFor(categories, input.category) : null
  const categoryById = new Map(categories.map(category => [category.id!, category]))
  const query = input.query?.trim().toLocaleLowerCase()
  const rows = (await readOwnedRows<CodexEntry>(owner.scope, 'codexEntries', { owner: 'world' }))
    .filter(row => row.id != null && codexEntryInWorld(row, scope.worldGroupId) && categoryById.has(row.categoryId)
      && (!selected || row.categoryId === selected.id) && (!query || typeof row.name === 'string' && row.name.toLocaleLowerCase().includes(query)))
    .sort((a, b) => a.id! - b.id!)
  if (input.afterEntryId != null && !rows.some(row => row.id === input.afterEntryId)) throw mcpUnavailable()
  const matching = rows.filter(row => row.id! > (input.afterEntryId ?? 0))
  const page = matching.slice(0, 40)
  return { ...scope, nextAfterEntryId: matching.length > page.length ? page[page.length - 1].id : null, entries: await Promise.all(page.map(async row => ({
    entryId: row.id, categoryId: row.categoryId, name: row.name, importance: row.importance ?? 0, importantLocationId: row.importantLocationId ?? null,
    expectedRevision: await entryRevision(row, categoryById.get(row.categoryId)!),
  }))) }
}

async function readEntry(owner: Owner, categories: ReadonlyArray<CodexCategory>, entryId: number, worldGroupId: number | null, expectedRevision: string) {
  const entry = await db.codexEntries.get(entryId)
  if (!entry || !codexEntryInWorld(entry, worldGroupId) || !await assertRecordInScope(owner.scope, 'codexEntries', entry, { owner: 'world' })) throw mcpUnavailable()
  const category = categoryFor(categories, { kind: 'category', categoryId: entry.categoryId })
  if (await entryRevision(entry, category) !== expectedRevision) throw stale()
  return { entry, category }
}

export type McpCodexReview = { action: 'read' | Change['change']['action']; name: string; category: string; groupName: string | null; path: string;
  original?: object; proposed?: object; links?: Link[]; affected?: { table: string; id: number; name?: string }[] }

export async function readMcpCodexEntry(owner: Owner, input: Read) {
  const scope = await readMcpCodexGroup(owner, input.worldGroupId ?? null)
  const { entry, category } = await readEntry(owner, await readCategories(owner), input.entryId, scope.worldGroupId, input.expectedRevision)
  const review: McpCodexReview = { action: 'read', name: entry.name, category: category.name, groupName: scope.groupName, path: codexPath(owner, category) }
  return { entry, category, review }
}

async function planFields(owner: Owner, categories: ReadonlyArray<CodexCategory>, category: Category, entry: CodexEntry | undefined,
  worldGroupId: number | null, fields: Fields) {
  const { attributes, references, tags, cultivation, ...values } = fields
  const patch: Partial<CodexEntry> = { ...values }
  const links: Link[] = []
  const schema = new Map(parseFieldSchema(category.fieldSchema).map(field => [field.key, field]))
  if (attributes) {
    for (const [key, value] of Object.entries(attributes)) {
      const definition = schema.get(key)
      if (!definition || definition.type === 'ref' || value && definition.type === 'select' && !definition.options?.includes(value)
        || value && definition.type === 'number' && (!value.trim() || !Number.isFinite(Number(value)))) throw invalid(new ProjectCopyText('/source_aa56aa57fcddfc7e0544833c', 'An attribute does not match the native Codex field definition.'))
    }
    patch.fields = stringifyEntryFields({ ...parseEntryFields(entry?.fields), ...attributes })
  }
  if (references) {
    for (const [key, ids] of Object.entries(references)) {
      const definition = schema.get(key)
      if (definition?.type !== 'ref' || (definition.refMulti === false && ids.length > 1) || (entry?.id != null && ids.includes(entry.id))) {
        throw invalid(new ProjectCopyText('/source_08b011783abd82d8124b3924', 'A reference does not match the native Codex field definition.'))
      }
      const hinted = definition.refCategory ? categories.filter(item => item.builtInKey === definition.refCategory).map(item => item.id) : []
      for (const [index, target] of (await db.codexEntries.bulkGet(ids)).entries()) {
        if (!target || !codexEntryInWorld(target, worldGroupId) || (hinted.length && !hinted.includes(target.categoryId))
          || !await assertRecordInScope(owner.scope, 'codexEntries', target, { owner: 'world' })) throw mcpUnavailable()
        links.push({ field: key, table: 'codexEntries', id: ids[index], name: target.name })
      }
    }
    patch.refs = stringifyEntryRefs({ ...parseEntryRefs(entry?.refs), ...references })
  }
  if (tags) patch.tags = JSON.stringify(tags)
  if (fields.importantLocationId !== undefined) {
    if (category.builtInKey !== 'city') throw invalid(new ProjectCopyText('/source_cebcf65cff756fa8d1040a09', 'The native important location selector belongs to a city entry.'))
    if (fields.importantLocationId !== null) {
      const place = await db.importantLocations.get(fields.importantLocationId)
      if (!place || !await assertRecordInScope(owner.scope, 'importantLocations', place, { owner: 'world' })) throw mcpUnavailable()
      links.push({ field: 'importantLocationId', table: 'importantLocations', id: fields.importantLocationId, name: place.name })
    }
  }
  if (cultivation) {
    if (category.builtInKey !== 'beast' || (cultivation.systemId == null && cultivation.stageId != null)) throw invalid(new ProjectCopyText('/source_de195575d3d54e2ae95846aa', 'Choose the native cultivation system and stage of a beast entry.'))
    if (cultivation.systemId != null) {
      const system = await db.cultivationSystems.get(cultivation.systemId)
      if (!system || (system.worldGroupId ?? null) !== worldGroupId || !await assertRecordInScope(owner.scope, 'cultivationSystems', system, { owner: 'world' })) throw mcpUnavailable()
      const stage = cultivation.stageId == null ? null : parseCultivationStages(system.stages).find(value => value.id === cultivation.stageId)
      if (cultivation.stageId != null && !stage) throw mcpUnavailable()
      links.push({ field: 'cultivation', table: 'cultivationSystems', id: cultivation.systemId, name: stage ? `${system.name} · ${stage.name}` : system.name })
    }
    patch.cultivationSystemId = cultivation.systemId
    patch.cultivationStageId = cultivation.stageId
  }
  return { patch, links }
}

export async function prepareMcpCodexEntryChange(owner: Owner, input: Change) {
  const scope = await readMcpCodexGroup(owner, input.worldGroupId ?? null)
  const categories = await readCategories(owner)
  const change = input.change
  const found = change.action === 'add' ? { entry: undefined, category: categoryFor(categories, change.category) }
    : await readEntry(owner, categories, change.entryId, scope.worldGroupId, change.expectedRevision)
  const { entry, category } = found
  if (codexCategoryFormatIssueV1(category)) throw stale()
  if (change.action === 'add') {
    const current = await categoryView(owner, category)
    if (current.categoryRevision !== change.categoryRevision) throw stale()
    if (current.existingOnly) throw invalid(new ProjectCopyText('/source_334d786314555703d5b966d2', 'This legacy category supports existing records only.'))
  }
  const removals = change.action === 'remove' ? await previewCodexEntryReferenceRemovalV1(owner.scope.projectId, change.entryId) : []
  for (const { table, row } of removals) {
    if (!await assertRecordInScope(owner.scope, table, row)) throw stale()
  }
  const { patch, links } = change.action === 'remove' ? { patch: {}, links: [] } : await planFields(owner, categories, category, entry, scope.worldGroupId, change.fields)
  const removalReview = Array.from(new Map(removals.map(({ table, row }) => {
    const name = Reflect.get(row, 'name') ?? Reflect.get(row, 'title')
    return [`${table}:${row.id}`, { table, id: row.id as number, name: typeof name === 'string' ? name : undefined }]
  })).values())
  const affected = removalReview.map(({ table, id }) => ({ table, id }))
  const original = entry && Object.fromEntries(Object.keys(patch).map(key => [key, Reflect.get(entry, key)]))
  if (change.action === 'edit' && Object.entries(patch).every(([key, value]) => Reflect.get(entry!, key) === value)) throw invalid(new ProjectCopyText('/source_881bc5fcb789e364a9eb9acf', 'The saved entry already matches the proposal.'))
  const review: McpCodexReview = { action: change.action, name: entry?.name ?? (change.action === 'add' ? change.fields.name : ''), category: category.name,
    groupName: scope.groupName, path: codexPath(owner, category), original: change.action === 'remove' ? entry : original,
    proposed: change.action === 'remove' ? undefined : patch, links, affected: removalReview }
  return { scope, entry, category, patch, affected, review, approvalHash: await hash({ scope, entry, category, patch, links, removals }) }
}

export async function recoverMcpCodexEntryChange(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  if (!proof?.receipt.codexEntryChange) return undefined
  const effect = proof.receipt.codexEntryChange
  return { ...effect, snapshotId: proof.snapshotId, expectedRevision: effect.action === 'remove' ? null : proof.receipt.postStateHash, postStateHash: proof.receipt.postStateHash }
}

export async function writeMcpCodexEntry(owner: Owner, auth: McpAuthorization, input: Change, operationId: string, approvedHash: string) {
  const reviewed = await prepareMcpCodexEntryChange(owner, input)
  if (reviewed.approvalHash !== approvedHash) throw stale()
  const label = input.change.action === 'remove' ? getProjectCopy().text('/source_4be9883e9955791f997896db') : getProjectCopy().text('/source_578d55ce081386882561ee7e')
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, label, 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const authority: CodexEntryWriteAuthorityV1 = {
    async assertCurrent(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
      if ((await prepareMcpCodexEntryChange(owner, input)).approvalHash !== approvedHash) throw stale()
    },
    async record(entry, transaction) {
      const category = await transaction.table<CodexCategory, number>(db.codexCategories.name).get(entry.categoryId)
      if (!category) throw stale()
      const action = input.change.action
      if (action === 'remove' && await transaction.table(db.codexEntries.name).get(entry.id)) throw stale()
      const effect = { entryId: entry.id, categoryId: entry.categoryId, worldGroupId: entry.worldGroupId ?? null, action, affected: reviewed.affected }
      const postStateHash = action === 'remove' ? await hash(effect) : await entryRevision(entry, category)
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, { operationId, codexEntryChange: effect,
        changedRecords: 1 + effect.affected.length, changeCount: 1, postStateHash }, transaction)
    },
  }
  const store = useCodexStore.getState()
  const options = { scope: owner.scope, expected: reviewed.entry, authority }
  if (input.change.action === 'add') {
    const target: Pick<CodexEntryCreationV1, 'categoryId' | 'builtInCategory'> = reviewed.category.id == null
      ? { builtInCategory: reviewed.category.builtInKey! } : { categoryId: reviewed.category.id }
    const entry = { ...reviewed.patch, ...target, projectId: owner.scope.projectId, name: input.change.fields.name,
      summary: reviewed.patch.summary ?? '', description: reviewed.patch.description ?? '', fields: reviewed.patch.fields ?? '{}',
      refs: reviewed.patch.refs ?? '{}', worldGroupId: reviewed.scope.worldGroupId } as CodexEntryCreationV1
    await store.addEntry(entry, options)
  } else if (input.change.action === 'edit') await store.updateEntry(input.change.entryId, reviewed.patch, options)
  else await store.deleteEntry(input.change.entryId, options)
  const result = await recoverMcpCodexEntryChange(owner, operationId)
  if (result?.snapshotId !== snapshotId) throw new ProjectCopyError('/source_fad833119c9f9f10212e058c', 'The native Codex change has no verified receipt.')
  return result
}

export async function listMcpPlaceLinks(owner: Owner, input: McpToolArguments['storyforge_places_links']) {
  const group = await readMcpCodexGroup(owner, input.worldGroupId ?? null)
  const { linkedEntries, treeNodes } = await readPlaceLinksV1(owner.scope, group.worldGroupId)
  const rows = [...linkedEntries.map(link => ({ kind: 'entry-link' as const, ...link })), ...treeNodes.map(node => ({ kind: 'geography-node' as const, ...node }))]
  const revision = await hash({ group, rows })
  const { page, nextOffset } = pageAt(rows, input.offset, input.expectedRevision, revision)
  return { ...group, path: placesPath(owner, 'links'), revision, nextOffset, associations: page }
}
