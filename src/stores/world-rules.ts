import { WorldRulesGuardErrorV1 } from '../i18n/world-rules-ui'
/**
 * 世界规则由 World 拥有，按 worldGroupId 区分同一世界的规则记录。
 */
import { create } from 'zustand'
import { db } from '../lib/db/schema'
import type { WorkspaceScope } from '../lib/types'
import type {
  WorldRulesProfile,
  WorldRuleEntry,
  CustomWorldRuleNode,
  ConflictPriority,
} from '../lib/types/world-rules'
import { createEmptyEntry, isEntryEmpty, countFilledEntries } from '../lib/types/world-rules'
import { assertRecordInScope, getTableSpec, readOwnedRows, resolveScopeLike, scopeTransactionTables, stampNewRecord, type WorkspaceScopeLike } from '../lib/workspace/scope'
import { isPortableResourceUidV1 } from '../lib/context-gateway/resource-uid'
import { acknowledgePendingEditFailureV1, capturePendingEditFailureV1, coordinatePendingEditV1, type PendingEditFailureTokenV1 } from '../lib/authoring/pending-edit-coordinator'

let profileReadRequest = 0
let profileEditRevision = 0
// The store edits one loaded record. Advance this witness only when its transaction commits.
let lastSavedContent: string | undefined

function ruleContent(profile: Pick<WorldRulesProfile, 'entries' | 'customNodes' | 'globalNote'>) {
  return JSON.stringify({ entries: profile.entries, customNodes: profile.customNodes, globalNote: profile.globalNote })
}

export interface WorldRulesLocalSaveEvidenceV1 {
  scope: WorkspaceScope; recordId: number; resourceUid: string; worldGroupId: number | null
  content: string; updatedAt: number
}
async function nativeRuleEvidence(profile: WorldRulesProfile, scope: WorkspaceScope): Promise<WorldRulesLocalSaveEvidenceV1> {
  const identity = getTableSpec('worldRulesProfiles').resourceIdentity!, uid = Reflect.get(profile, identity.field)
  if (profile.id == null || !isPortableResourceUidV1(uid, identity.resourceKind)
    || !await assertRecordInScope(scope, 'worldRulesProfiles', profile, { owner: 'world' })) throw new WorldRulesGuardErrorV1('errorIdentityUnconfirmed')
  return { scope: { ...scope }, recordId: profile.id, resourceUid: uid, worldGroupId: profile.worldGroupId ?? null,
    content: ruleContent(profile), updatedAt: profile.updatedAt }
}
export function matchesWorldRulesLocalSaveV1(profile: WorldRulesProfile, scope: WorkspaceScope, evidence: WorldRulesLocalSaveEvidenceV1 | null) {
  const identity = getTableSpec('worldRulesProfiles').resourceIdentity!
  return evidence != null && sameScope(evidence.scope, scope) && profile.id === evidence.recordId
    && profile.projectId === scope.projectId && Reflect.get(profile, 'worldId') === scope.worldId
    && Reflect.get(profile, identity.field) === evidence.resourceUid && (profile.worldGroupId ?? null) === evidence.worldGroupId
    && ruleContent(profile) === evidence.content
}

const sameScope = (a: WorkspaceScope | null, b: WorkspaceScope) => a?.projectId === b.projectId && a.worldId === b.worldId && a.workId === b.workId

async function verifyWorldGroup(scope: WorkspaceScope, groupId?: number | null) {
  if (groupId == null) return
  const group = await db.worldGroups.get(groupId)
  if (!await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
    throw new WorldRulesGuardErrorV1('errorGroupChanged')
  }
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
  _persist: (profile?: WorldRulesProfile | null, scope?: WorkspaceScope | null) => Promise<void>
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
      const profile = await db.transaction('rw', scopeTransactionTables(db.worldRulesProfiles, db.worldGroups), async () => {
        await resolveScopeLike(scope)
        await verifyWorldGroup(scope, targetWorldGroupId)
        const profiles = await readOwnedRows<WorldRulesProfile>(scope, 'worldRulesProfiles', { owner: 'world' })
        const existing = profiles.find(p => (p.worldGroupId ?? null) === targetWorldGroupId)
        if (existing) return existing

        // 首次访问，创建当前架构的空 profile。
        const now = Date.now()
        const id = await db.worldRulesProfiles.add(stampNewRecord(scope, 'worldRulesProfiles', {
          projectId: scope.projectId,
          worldGroupId: targetWorldGroupId,
          entries: {},
          customNodes: [],
          globalNote: '',
          createdAt: now,
          updatedAt: now,
        }, { owner: 'world' }))
        return await db.worldRulesProfiles.get(id) ?? null
      })

      if (request !== profileReadRequest) return
      const actual = profile?.id != null ? await db.worldRulesProfiles.get(profile.id) : undefined
      if (!profile || !actual || (actual.worldGroupId ?? null) !== targetWorldGroupId || ruleContent(actual) !== ruleContent(profile)
        || Reflect.get(actual, getTableSpec('worldRulesProfiles').resourceIdentity!.field) !== Reflect.get(profile, getTableSpec('worldRulesProfiles').resourceIdentity!.field)) throw new WorldRulesGuardErrorV1('errorReadbackChanged')
      if (!await assertRecordInScope(scope, 'worldRulesProfiles', actual, { owner: 'world' })) throw new WorldRulesGuardErrorV1('errorOwnerChangedReload')
      const identity = getTableSpec('worldRulesProfiles').resourceIdentity!
      const evidence = isPortableResourceUidV1(Reflect.get(actual, identity.field), identity.resourceKind) ? await nativeRuleEvidence(actual, scope) : null
      if (request !== profileReadRequest) return
      if (get().dirty || get().pendingSaves) throw new WorldRulesGuardErrorV1('errorInputDuringLoad')
      lastSavedContent = profile ? ruleContent(profile) : undefined
      set({ profile: actual, loadedScope: scope, activeWorldGroupId: targetWorldGroupId, dirty: false, saveError: '', failureCause: null, failureToken: null, localSaveEvidence: evidence })
    } finally {
      if (request === profileReadRequest) set({ loading: false })
    }
  },

  _persist: async (profile = get().profile, frozenScope = get().loadedScope) => {
    if (!profile?.id || !frozenScope) {
      const error = new WorldRulesGuardErrorV1('errorTargetNotLoaded')
      set({ saveError: error.message, failureCause: error, dirty: profile != null })
      throw error
    }
    const scope = { ...frozenScope }, id = profile.id
    const revision = ++profileEditRevision
    const identity = getTableSpec('worldRulesProfiles').resourceIdentity!
    const uid = Reflect.get(profile, identity.field)
    set({ pendingSaves: get().pendingSaves + 1, dirty: true, saveError: '', failureCause: null })
    try {
      const snapshot = structuredClone(profile)
      await coordinatePendingEditV1({
        key: `world-rules:${scope.projectId}:${scope.worldId}:${id}:${String(uid)}`,
        persist: async () => {
          const savedContent = await db.transaction('rw', scopeTransactionTables(db.worldRulesProfiles, db.worldGroups), async () => {
            await resolveScopeLike(scope)
            const current = await db.worldRulesProfiles.get(id)
            if (!current) throw new WorldRulesGuardErrorV1('errorTargetDeleted')
            if (snapshot.projectId !== scope.projectId || !await assertRecordInScope(scope, 'worldRulesProfiles', current, { owner: 'world' })
              || (current.worldGroupId ?? null) !== (snapshot.worldGroupId ?? null)) {
              throw new WorldRulesGuardErrorV1('errorTargetOwnerChanged')
            }
            if (!isPortableResourceUidV1(uid, identity.resourceKind) || Reflect.get(current, identity.field) !== uid) {
              throw new WorldRulesGuardErrorV1('errorTargetIdentityChanged')
            }
            await verifyWorldGroup(scope, snapshot.worldGroupId)
            if (ruleContent(current) !== lastSavedContent) {
              throw new WorldRulesGuardErrorV1('errorConcurrentEdit')
            }
            const patch = { entries: snapshot.entries, customNodes: snapshot.customNodes, globalNote: snapshot.globalNote, updatedAt: Date.now() }
            if (await db.worldRulesProfiles.update(id, patch) !== 1) throw new WorldRulesGuardErrorV1('errorNoRowUpdated')
            const saved = await db.worldRulesProfiles.get(id)
            if (!saved || ruleContent(saved) !== ruleContent(patch)) {
              throw new WorldRulesGuardErrorV1('errorSaveReadback')
            }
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

  updateEntry: async (nodeId, field, value) => {
    const { profile, loadedScope, _persist } = get()
    if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')

    const existing = profile.entries[nodeId] || createEmptyEntry()
    const updated = { ...existing, [field]: value }

    // 如果更新后变空了，移除该 entry
    const entries = { ...profile.entries }
    if (isEntryEmpty(updated)) {
      delete entries[nodeId]
    } else {
      entries[nodeId] = updated
    }

    const next = { ...profile, entries }
    set({ profile: next, dirty: true })
    await _persist(next, loadedScope)
  },

  deleteEntry: async (nodeId) => {
    const { profile, loadedScope, _persist } = get()
    if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')

    const entries = { ...profile.entries }
    delete entries[nodeId]
    const next = { ...profile, entries }
    set({ profile: next, dirty: true })
    await _persist(next, loadedScope)
  },

  updateGlobalNote: async (note) => {
    const { profile, loadedScope, _persist } = get()
    if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')
    const next = { ...profile, globalNote: note }
    set({ profile: next, dirty: true })
    await _persist(next, loadedScope)
  },

  addCustomNode: async (nodeData) => {
    const { profile, loadedScope, _persist } = get()
    if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')

    const id = `custom_${Date.now()}`
    const node: CustomWorldRuleNode = { ...nodeData, id }
    const customNodes = [...profile.customNodes, node]
    const next = { ...profile, customNodes }
    set({ profile: next, dirty: true })
    await _persist(next, loadedScope)
    return id
  },

  updateCustomNode: async (id, updates) => {
    const { profile, loadedScope, _persist } = get()
    if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')

    const customNodes = profile.customNodes.map(n =>
      n.id === id ? { ...n, ...updates } : n
    )
    const next = { ...profile, customNodes }
    set({ profile: next, dirty: true })
    await _persist(next, loadedScope)
  },

  deleteCustomNode: async (id) => {
    const { profile, loadedScope, _persist } = get()
    if (!profile) throw new WorldRulesGuardErrorV1('errorNotLoaded')

    // 删除节点本身 + 所有以它为 parent 的子节点
    const toDelete = new Set<string>([id])
    // 收集子节点
    for (const n of profile.customNodes) {
      if (n.parentId === id) toDelete.add(n.id)
    }

    const customNodes = profile.customNodes.filter(n => !toDelete.has(n.id))

    // 清空对应的 entries
    const entries = { ...profile.entries }
    for (const nid of toDelete) {
      delete entries[nid]
    }

    const next = { ...profile, customNodes, entries }
    set({ profile: next, dirty: true })
    await _persist(next, loadedScope)
  },

  filledCount: () => {
    const { profile } = get()
    if (!profile) return 0
    return countFilledEntries(profile.entries)
  },
}))
