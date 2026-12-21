import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { create } from 'zustand'
import { InspirationUIErrorV1 } from '../i18n/inspiration-errors'
import type { Table, Transaction } from 'dexie'
import { parseInspirationPromptConfigV1, verifyInspirationPromptConfigV1, type InspirationPromptConfigV1 } from '../lib/inspiration/prompt-config'
import { db } from '../lib/db/schema'
import { adopt, adoptionTransactionTablesV1 } from '../lib/registry/adopt'
import {
  createInspirationFragment, createInspirationVersion,
  parseInspirationFragments, parseInspirationVersions, repairInspirationVersionParents,
  upsertInspirationFragment,
} from '../lib/inspiration/workspace'
import type {
  InspirationFragment, InspirationResultMode, InspirationSourceKind, InspirationVersion,
  InspirationWorkspace,
} from '../lib/types/inspiration-workspace'
import type { WorkspaceScope } from '../lib/types/world-ownership'
import { readOwnedRows, readOwnedRowsInTransactionV1, resolveReadScopeLike, resolveScope, resolveScopeLike, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'

type VersionInput = { mode: InspirationResultMode; parentVersionId?: string | null; fragmentIds: string[]; result: unknown }

interface InspirationWriteAuthorityV1<T> {
  tables: readonly Table[]
  assertBeforeWrite: (current: InspirationWorkspace | null, transaction: Transaction) => Promise<void>
  recordWrite: (value: T, workspace: InspirationWorkspace | null, transaction: Transaction) => Promise<void>
}

interface InspirationPromptWriteAuthorityV1 {
  tables: readonly Table[]
  assertBeforeWrite: (transaction: Transaction) => Promise<void>
  recordWrite: (config: InspirationPromptConfigV1, workspace: InspirationWorkspace, transaction: Transaction) => Promise<void>
}

interface InspirationWorkspaceState {
  scope: WorkspaceScope | null
  workspace: InspirationWorkspace | null
  fragments: InspirationFragment[]
  versions: InspirationVersion[]
  loading: boolean
  /** Author configuration only. expected is the exact last observed owned row/config, not a content revision. */
  savePromptConfig: (scope: WorkspaceScope, input: {
    expected: Pick<InspirationWorkspace, 'id' | 'promptConfig'> | null
    modes: InspirationPromptConfigV1['modes']
  }, authority?: InspirationPromptWriteAuthorityV1) => Promise<InspirationPromptConfigV1>
  load: (scope: WorkspaceScopeLike) => Promise<void>
  addFragment: (scope: WorkspaceScopeLike, input: {
    text: string; label?: string; sourceKind?: InspirationSourceKind
  }, authority?: InspirationWriteAuthorityV1<InspirationFragment>) => Promise<InspirationFragment | null>
  removeFragment: (scope: WorkspaceScopeLike, fragmentId: string, authority?: InspirationWriteAuthorityV1<void>) => Promise<void>
  saveVersion: (scope: WorkspaceScopeLike, input: VersionInput) => Promise<InspirationVersion>
}

const sameScope = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId
  && a.worldId === b.worldId && a.workId === b.workId
const snapshotScope = (scope: WorkspaceScopeLike): WorkspaceScopeLike => typeof scope === 'number' ? scope : { ...scope }
let observationSequence = 0

export async function readInspirationWorkspaceV1(scope: WorkspaceScope, transaction?: Transaction): Promise<InspirationWorkspace | null> {
  const rows = transaction
    ? await readOwnedRowsInTransactionV1<InspirationWorkspace>(transaction, scope, 'inspirationWorkspaces', { owner: 'work' })
    : await readOwnedRows<InspirationWorkspace>(scope, 'inspirationWorkspaces', { owner: 'work' })
  if (rows.length > 1) throw new InspirationUIErrorV1('errorDuplicateWorkspace')
  return rows[0] ?? null
}

/** Readers may show legacy data defensively. A writer must not discard data it
 * could not read completely, including unknown properties on otherwise valid rows. */
function writableArray<T extends object>(raw: string | undefined, parsed: T[], field: 'fragments' | 'versions'): T[] {
  let values: unknown
  try { values = JSON.parse(raw ?? '[]') } catch { throw new InspirationUIErrorV1(field === 'fragments' ? 'errorMaterialUnreadable' : 'errorVersionsUnreadable') }
  if (!Array.isArray(values) || values.length !== parsed.length || values.some((value, index) =>
    !value || typeof value !== 'object' || Array.isArray(value) || Object.entries(parsed[index]).some(([key, expected]) =>
      JSON.stringify((value as Record<string, unknown>)[key]) !== JSON.stringify(expected)))) {
    throw new InspirationUIErrorV1(field === 'fragments' ? 'errorMaterialUnreadable' : 'errorVersionsUnreadable')
  }
  return values as T[]
}

type Content = { fragments: InspirationFragment[]; versions: InspirationVersion[] }
type Patch = Partial<Pick<InspirationWorkspace, 'fragments' | 'versions'>>
type WorkspaceMutation<T> = (content: Content, current: InspirationWorkspace | null) => { data?: Patch; value: T }

async function mutateWorkspaceInTransaction<T>(scope: WorkspaceScope, transaction: Transaction, mutate: WorkspaceMutation<T>, authority?: InspirationWriteAuthorityV1<T>) {
  await resolveScope({ scope }, transaction)
  const current = await readInspirationWorkspaceV1(scope, transaction)
  await authority?.assertBeforeWrite(current, transaction)
  const outcome = mutate({
    fragments: writableArray(current?.fragments, parseInspirationFragments(current?.fragments), 'fragments'),
    versions: writableArray(current?.versions, parseInspirationVersions(current?.versions), 'versions'),
  }, current)
  if (outcome.data) {
    const result = await adopt({ projectId: scope.projectId, scope, target: 'inspirationWorkspaces', mode: 'replace', data: outcome.data },
      { transaction, bindInspirationTransaction: 'workspace' })
    if (!result.written.length) {
        const reason = result.skipped[0]?.reason ?? result.typeErrors[0]?.field ?? 'unknown'
        throw new InspirationUIErrorV1('errorWriteRejected', { reason }, new Error(reason))
      }
  }
  // Publish the captured observation only after the native transaction commits.
  const workspace = await readInspirationWorkspaceV1(scope, transaction)
  await authority?.recordWrite(outcome.value, workspace, transaction)
  return { value: outcome.value, workspace, sequence: ++observationSequence }
}

function mutateWorkspace<T>(scope: WorkspaceScope, mutate: WorkspaceMutation<T>, authority?: InspirationWriteAuthorityV1<T>) {
  return db.transaction('rw', [...adoptionTransactionTablesV1('inspirationWorkspaces'), ...(authority?.tables ?? [])],
    transaction => mutateWorkspaceInTransaction(scope, transaction, mutate, authority))
}

function appendVersion(input: VersionInput, assertOriginal?: (workspace: InspirationWorkspace | null) => void): WorkspaceMutation<InspirationVersion> {
  const version = createInspirationVersion(input)
  return ({ fragments, versions }, current) => {
    assertOriginal?.(current)
    const ids = new Set(fragments.map(fragment => fragment.id))
    if (version.fragmentIds.some(id => !ids.has(id))) throw new SfProjectCopyError("/source_2db3efd635439a0a535634a2", '确认版本的来源片段不在当前作品中；原数据未修改')
    if (version.parentVersionId && !versions.some(item => item.id === version.parentVersionId)) throw new SfProjectCopyError("/source_6046272d2fae557d97c41af5", '确认版本的父版本已不存在或不属于当前作品；原数据未修改')
    return { value: version, data: { versions: JSON.stringify(repairInspirationVersionParents([...versions, version])) } }
  }
}

export async function saveInspirationVersionInTransactionV1(scope: WorkspaceScope, input: VersionInput, transaction: Transaction,
  assertOriginal: (workspace: InspirationWorkspace | null) => void) {
  return (await mutateWorkspaceInTransaction(scope, transaction, appendVersion(input, assertOriginal))).value
}

export const useInspirationWorkspaceStore = create<InspirationWorkspaceState>((set, get) => {
  let loadGeneration = 0, publishedSequence = 0
  const publish = (scope: WorkspaceScope, workspace: InspirationWorkspace | null, sequence: number) => {
    if (!sameScope(get().scope, scope) || sequence < publishedSequence) return
    publishedSequence = sequence
    set({ workspace, fragments: parseInspirationFragments(workspace?.fragments), versions: parseInspirationVersions(workspace?.versions) })
  }
  const prepare = async (input: WorkspaceScopeLike) => {
    const generation = loadGeneration, scope = await resolveScopeLike(snapshotScope(input))
    if (generation === loadGeneration && !get().scope && !get().loading) set({ scope })
    return scope
  }
  return {
    scope: null, workspace: null, fragments: [], versions: [], loading: false,
    load: async input => {
      const generation = ++loadGeneration, captured = snapshotScope(input)
      set({ scope: null, workspace: null, fragments: [], versions: [], loading: true })
      try {
        const scope = await resolveReadScopeLike(captured)
        if (generation !== loadGeneration) return
        set({ scope })
        const observation = await db.transaction('r', adoptionTransactionTablesV1('inspirationWorkspaces'), async () => {
          await resolveReadScopeLike(scope)
          return { workspace: await readInspirationWorkspaceV1(scope), sequence: ++observationSequence }
        })
        if (generation === loadGeneration) publish(scope, observation.workspace, observation.sequence)
      } finally { if (generation === loadGeneration) set({ loading: false }) }
    },
    savePromptConfig: async (inputScope, input, authority) => {
      const capturedScope = snapshotScope(inputScope), captured = structuredClone(input)
      if (captured.expected && (!Number.isSafeInteger(captured.expected.id) || captured.expected.id! < 1)) {
        throw new InspirationUIErrorV1('errorConfigIdentity')
      }
      const scope = await prepare(capturedScope)
      const previous = parseInspirationPromptConfigV1(captured.expected?.promptConfig)
      if (previous) await verifyInspirationPromptConfigV1(previous)
      const config = parseInspirationPromptConfigV1(JSON.stringify({
        version: 1, revision: (previous?.revision ?? 0) + 1, updatedAt: Date.now(), modes: captured.modes,
      }))!
      await verifyInspirationPromptConfigV1(config)
      const raw = JSON.stringify(config)
      const tables = [...adoptionTransactionTablesV1('inspirationWorkspaces'), ...(authority?.tables ?? [])]
      const observation = await db.transaction('rw', tables, async transaction => {
        await resolveScope({ scope }, transaction)
        await authority?.assertBeforeWrite(transaction)
        const current = await readInspirationWorkspaceV1(scope, transaction)
        if ((current?.id ?? null) !== (captured.expected?.id ?? null)
          || current?.promptConfig !== captured.expected?.promptConfig) {
          throw new InspirationUIErrorV1('errorConfigChanged')
        }
        const workspaces = transaction.table<InspirationWorkspace, number>(db.inspirationWorkspaces.name)
        if (current?.id != null) {
          // Author config has its own revision. Never invalidate a candidate's content snapshot.
          const update = db.inspirationWorkspaces.update.bind(workspaces)
          if (await update(current.id, { promptConfig: raw }) !== 1) throw new SfProjectCopyError('/source_8399bed77bacdf9181204205', '原灵感模板配置已不存在。')
        } else {
          const now = Date.now()
          await workspaces.add(stampNewRecord(scope, 'inspirationWorkspaces', {
            projectId: scope.projectId, fragments: '[]', versions: '[]', promptConfig: raw,
            createdAt: now, updatedAt: now,
          }, { owner: 'work' }))
        }
        const workspace = await readInspirationWorkspaceV1(scope, transaction)
        if (!workspace || workspace.promptConfig !== raw) throw new SfProjectCopyError('/source_9a06478c370379600f7b4a48', '原灵感模板配置未通过精确回读。')
        await authority?.recordWrite(config, workspace, transaction)
        return { workspace, sequence: ++observationSequence }
      })
      publish(scope, observation.workspace, observation.sequence)
      return config
    },
    addFragment: async (inputScope, input, authority) => {
      const fragment = createInspirationFragment(input)
      if (!fragment) return null
      const scope = await prepare(inputScope)
      const result = await mutateWorkspace(scope, ({ fragments }) => {
        const next = upsertInspirationFragment(fragments, fragment)
        if (next === fragments) {
          const normalized = fragment.text.replace(/\s+/g, '').toLocaleLowerCase()
          return { value: fragments.find(item => item.text.replace(/\s+/g, '').toLocaleLowerCase() === normalized)! }
        }
        return { value: fragment, data: { fragments: JSON.stringify(next) } }
      }, authority)
      publish(scope, result.workspace, result.sequence)
      return result.value
    },
    removeFragment: async (inputScope, fragmentId, authority) => {
      const scope = await prepare(inputScope)
      const result = await mutateWorkspace(scope, ({ fragments, versions }) => {
        if (versions.some(version => version.fragmentIds.includes(fragmentId))) {
          throw new InspirationUIErrorV1('errorReferencedFragment')
        }
        const next = fragments.filter(fragment => fragment.id !== fragmentId)
        return { value: undefined, ...(next.length === fragments.length ? {} : { data: { fragments: JSON.stringify(next) } }) }
      }, authority)
      publish(scope, result.workspace, result.sequence)
    },
    saveVersion: async (inputScope, input) => {
      const append = appendVersion(input)
      const scope = await prepare(inputScope)
      const result = await mutateWorkspace(scope, append)
      publish(scope, result.workspace, result.sequence)
      return result.value
    },
  }
})
