import { WorldRulesGuardErrorV1 } from '../i18n/world-rules-ui'
/**
 * 世界规则由 World 拥有，按 worldGroupId 区分同一世界的规则记录。
 */
import { create } from 'zustand'
import type { Transaction } from 'dexie'
import { db } from '../lib/db/schema'
import type { WorkspaceScope } from '../lib/types'
import type {
  WorldRulesProfile,
  WorldRuleEntry,
  CustomWorldRuleNode,
  ConflictPriority,
} from '../lib/types/world-rules'
import { countFilledEntries } from '../lib/types/world-rules'
import { assertRecordInScope, resolveScope, resolveScopeLike, scopeTransactionTables, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { isPortableResourceUidV1 } from '../lib/context-gateway/resource-uid'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1, coordinatePendingEditV1, type PendingEditFailureTokenV1 } from '../lib/authoring/pending-edit-coordinator'
import { applyWorldRulesChangeV1, createWorldRulesProfileV1, newWorldRuleNodeIdV1, readWorldRulesGroupV1,
  readWorldRulesProfilesV1, saveWorldRulesProfileV1, serializeWorldRulesContentV1 as ruleContent, worldRulesProfileIdentityV1,
  type WorldRulesChangeV1 } from '../lib/world-rules/authoring'

let profileReadRequest = 0
let profileEditRevision = 0
// The store edits one loaded record. Advance this witness only when its transaction commits.
let lastSavedContent: string | undefined
const composingWorldRulesEditors = new Set<symbol>()

export function setWorldRulesCompositionV1(editor: symbol, active: boolean) {
  if (active) composingWorldRulesEditors.add(editor)
  else composingWorldRulesEditors.delete(editor)
}

export const isWorldRulesCompositionActiveV1 = () => composingWorldRulesEditors.size > 0

export interface WorldRulesLocalSaveEvidenceV1 {
  scope: WorkspaceScope; recordId: number; resourceUid: string; worldGroupId: number | null
  content: string; updatedAt: number
}
async function nativeRuleEvidence(profile: WorldRulesProfile, scope: WorkspaceScope): Promise<WorldRulesLocalSaveEvidenceV1> {
  const identity = worldRulesProfileIdentityV1(), uid = Reflect.get(profile, identity.field)
  if (profile.id == null || !isPortableResourceUidV1(uid, identity.resourceKind)
    || !await assertRecordInScope(scope, 'worldRulesProfiles', profile, { owner: 'world' })) throw new WorldRulesGuardErrorV1('errorIdentityUnconfirmed')
  return { scope: { ...scope }, recordId: profile.id, resourceUid: uid, worldGroupId: profile.worldGroupId ?? null,
    content: ruleContent(profile), updatedAt: profile.updatedAt }
}
export function matchesWorldRulesLocalSaveV1(profile: WorldRulesProfile, scope: WorkspaceScope, evidence: WorldRulesLocalSaveEvidenceV1 | null) {
  const identity = worldRulesProfileIdentityV1()
  return evidence != null && sameScope(evidence.scope, scope) && profile.id === evidence.recordId
    && profile.projectId === scope.projectId && Reflect.get(profile, 'worldId') === scope.worldId
    && Reflect.get(profile, identity.field) === evidence.resourceUid && (profile.worldGroupId ?? null) === evidence.worldGroupId
    && ruleContent(profile) === evidence.content
}

const sameScope = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId

export interface WorldRulesWriteAuthorityV1 {
  assertCurrent(transaction: Transaction): Promise<void>
  record(profile: WorldRulesProfile, transaction: Transaction): Promise<void>
}

interface WorldRulesState {
  profile: WorldRulesProfile | null
  activeWorldGroupId: number | null
  loading: boolean
  loadedScope: WorkspaceScope | null
  pendingSaves: number
  dirty: boolean
  saveError: string
  /** Transient original cause for native rendering; never persisted with the profile. */
  failureCause: unknown
  failureToken: PendingEditFailureTokenV1 | null
  localSaveEvidence: WorldRulesLocalSaveEvidenceV1 | null

  /** 加载项目的世界规则 */
  loadProfile: (scope: WorkspaceScopeLike, worldGroupId?: number | null) => Promise<void>

  /** 保存整个 profile（内部使用） */
  _persist: (profile?: WorldRulesProfile | null, scope?: WorkspaceScope | null, authority?: WorldRulesWriteAuthorityV1) => Promise<void>
  acceptCommittedProfile: (scope: WorkspaceScope, profile: WorldRulesProfile) => Promise<void>
  discardDraft: () => void

  /** 获取某节点的 entry（不存在则返回 undefined） */
  getEntry: (nodeId: string) => WorldRuleEntry | undefined

  /** 更新某节点的 entry */
  updateEntry: (nodeId: string, field: keyof WorldRuleEntry, value: string | ConflictPriority) => Promise<void>

  /** 删除某节点的 entry */
  deleteEntry: (nodeId: string) => Promise<void>

  /** 更新全局补充说明 */
  updateGlobalNote: (note: string) => Promise<void>

  /** 新增自定义节点 */
  addCustomNode: (node: Omit<CustomWorldRuleNode, 'id'>) => Promise<string>

  /** 更新自定义节点 */
  updateCustomNode: (id: string, updates: Partial<Pick<CustomWorldRuleNode, 'label' | 'icon' | 'hints'>>) => Promise<void>

  /** 删除自定义节点（连带清空 entry） */
  deleteCustomNode: (id: string) => Promise<void>

  /** 已填节点数 */
  filledCount: () => number
}

async function editWorldRulesDraft(change: WorldRulesChangeV1, newNodeId?: string) {
  const { profile, loadedScope, _persist } = useWorldRulesStore.getState()
  if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')
  const next = { ...profile, ...applyWorldRulesChangeV1(profile, change, newNodeId) }
  useWorldRulesStore.setState({ profile: next, dirty: true })
  await _persist(next, loadedScope)
}

export const useWorldRulesStore = create<WorldRulesState>((set, get) => ({
  profile: null,
  activeWorldGroupId: null,
  loading: false,
  loadedScope: null,
  pendingSaves: 0,
  dirty: false,
  saveError: '', failureCause: null,
  failureToken: null,
  localSaveEvidence: null,

  loadProfile: async (scopeInput: WorkspaceScopeLike, worldGroupId: number | null = null) => {
    if (get().dirty || get().pendingSaves) throw new WorldRulesGuardErrorV1('errorUnsavedSwitch')
    const request = ++profileReadRequest
    set({ loading: true })
    try {
      const targetWorldGroupId = worldGroupId ?? null
      const scope = await resolveScopeLike(scopeInput)
      const profile = await db.transaction('rw', scopeTransactionTables(db.worldRulesProfiles, db.worldGroups), async transaction => {
        await resolveScope({ scope }, transaction)
        await readWorldRulesGroupV1(scope, targetWorldGroupId, transaction)
        const [existing] = await readWorldRulesProfilesV1(scope, targetWorldGroupId, transaction)
        return existing ?? createWorldRulesProfileV1(scope, targetWorldGroupId, transaction)
      })

      if (request !== profileReadRequest) return
      const actual = profile?.id != null ? await db.worldRulesProfiles.get(profile.id) : undefined
      if (!profile || !actual || (actual.worldGroupId ?? null) !== targetWorldGroupId || ruleContent(actual) !== ruleContent(profile)
        || Reflect.get(actual, worldRulesProfileIdentityV1().field) !== Reflect.get(profile, worldRulesProfileIdentityV1().field)) throw new WorldRulesGuardErrorV1('errorReadbackChanged')
      if (!await assertRecordInScope(scope, 'worldRulesProfiles', actual, { owner: 'world' })) throw new WorldRulesGuardErrorV1('errorOwnerChangedReload')
      const identity = worldRulesProfileIdentityV1()
      const evidence = isPortableResourceUidV1(Reflect.get(actual, identity.field), identity.resourceKind) ? await nativeRuleEvidence(actual, scope) : null
      if (request !== profileReadRequest) return
      if (get().dirty || get().pendingSaves) throw new WorldRulesGuardErrorV1('errorInputDuringLoad')
      lastSavedContent = profile ? ruleContent(profile) : undefined
      set({ profile: actual, loadedScope: scope, activeWorldGroupId: targetWorldGroupId, dirty: false, saveError: '', failureCause: null, failureToken: null, localSaveEvidence: evidence })
    } finally {
      if (request === profileReadRequest) set({ loading: false })
    }
  },

  _persist: async (profile = get().profile, frozenScope = get().loadedScope, authority) => {
    if (!profile?.id || !frozenScope) {
      const error = new WorldRulesGuardErrorV1('errorTargetNotLoaded')
      set({ saveError: error.message, failureCause: error, dirty: profile != null })
      throw error
    }
    const scope = { ...frozenScope }, id = profile.id
    const revision = ++profileEditRevision
    const identity = worldRulesProfileIdentityV1()
    const uid = Reflect.get(profile, identity.field)
    set({ pendingSaves: get().pendingSaves + 1, dirty: true, saveError: '', failureCause: null })
    try {
      const snapshot = structuredClone(profile)
      await coordinatePendingEditV1({
        key: `world-rules:${scope.projectId}:${scope.worldId}:${id}:${String(uid)}`,
        persist: async () => {
          const tables = scopeTransactionTables(db.worldRulesProfiles, db.worldGroups, ...(authority ? [db.snapshots] : []))
          const savedContent = await db.transaction('rw', tables, async transaction => {
            await resolveScope({ scope }, transaction)
            if (authority) await authority.assertCurrent(transaction)
            const saved = await saveWorldRulesProfileV1(scope, transaction, { ...snapshot, id }, lastSavedContent, snapshot)
            if (authority) await authority.record(saved, transaction)
            return ruleContent(saved)
          })
          lastSavedContent = savedContent
          const actual = await db.worldRulesProfiles.get(id)
          if (!actual || ruleContent(actual) !== savedContent || Reflect.get(actual, identity.field) !== uid
            || (actual.worldGroupId ?? null) !== (snapshot.worldGroupId ?? null)) throw new WorldRulesGuardErrorV1('errorCommitUnconfirmed')
          const evidence = await nativeRuleEvidence(actual, scope)
          if (revision === profileEditRevision && get().profile?.id === id && sameScope(get().loadedScope, scope)) set({ localSaveEvidence: evidence })
        },
      })
      if (revision === profileEditRevision && get().profile?.id === id && sameScope(get().loadedScope, scope)) {
        set({ dirty: false, saveError: '', failureCause: null, failureToken: null })
      }
    } catch (cause) {
      if (revision === profileEditRevision && get().profile?.id === id && sameScope(get().loadedScope, scope)) {
        set({ dirty: true, saveError: cause instanceof Error ? cause.message : new WorldRulesGuardErrorV1('errorSave').message, failureCause: cause, failureToken: capturePendingEditFailureV1(cause) ?? null })
      }
      throw cause
    } finally { set({ pendingSaves: Math.max(0, get().pendingSaves - 1) }) }
  },

  acceptCommittedProfile: async (scope, profile) => {
    const active = get()
    if (active.profile?.id !== profile.id || !sameScope(active.loadedScope, scope) || active.pendingSaves || active.dirty || active.loading) return
    const localSaveEvidence = await nativeRuleEvidence(profile, scope)
    const current = get()
    if (current.profile !== active.profile || !sameScope(current.loadedScope, scope) || current.pendingSaves || current.dirty || current.loading) return
    lastSavedContent = ruleContent(profile)
    set({ profile, localSaveEvidence })
  },

  discardDraft: () => {
    if (get().pendingSaves) throw new WorldRulesGuardErrorV1('errorStillSaving')
    const token = get().failureToken
    if (token) acknowledgePendingEditFailureV1({ token, decision: 'abandon-command' })
    profileReadRequest++; profileEditRevision++
    lastSavedContent = undefined
    set({ profile: null, loadedScope: null, dirty: false, saveError: '', failureCause: null, failureToken: null, loading: false, localSaveEvidence: null })
  },

  getEntry: (nodeId: string) => {
    return get().profile?.entries[nodeId]
  },

  updateEntry: (nodeId, field, value) => editWorldRulesDraft({ action: 'set-entry', nodeId, fields: { [field]: value } }),
  deleteEntry: nodeId => editWorldRulesDraft({ action: 'clear-entry', nodeId }),
  updateGlobalNote: note => editWorldRulesDraft({ action: 'set-note', note }),
  addCustomNode: async node => {
    const id = newWorldRuleNodeIdV1()
    await editWorldRulesDraft({ action: 'add-node', node }, id)
    return id
  },
  updateCustomNode: (nodeId, fields) => editWorldRulesDraft({ action: 'edit-node', nodeId, fields }),
  deleteCustomNode: nodeId => editWorldRulesDraft({ action: 'remove-node', nodeId }),

  filledCount: () => {
    const { profile } = get()
    if (!profile) return 0
    return countFilledEntries(profile.entries)
  },
}))
