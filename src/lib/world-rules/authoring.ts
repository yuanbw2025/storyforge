import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Transaction } from 'dexie'
import { db } from '../db/schema'
import { isPortableResourceUidV1 } from '../context-gateway/resource-uid'
import type { HistoricalKeyword, HistoricalTimelineEvent, WorldGroup, WorkspaceScope } from '../types'
import { createEmptyEntry, createEmptyProfile, getAllPredefinedIds, isEntryEmpty, WORLD_RULE_TREE,
  type CustomWorldRuleNode, type WorldRuleEntry, type WorldRulesProfile } from '../types/world-rules'
import { assertRecordInScope, getTableSpec, readOwnedRows, readWorkContentRevisionRowsInTransactionV1, stampNewRecord } from '../workspace/scope'

export type WorldRulesContentV1 = Pick<WorldRulesProfile, 'entries' | 'customNodes' | 'globalNote'>
export type WorldRulesChangeV1 =
  | { action: 'set-entry'; nodeId: string; fields: Partial<WorldRuleEntry> }
  | { action: 'clear-entry'; nodeId: string }
  | { action: 'set-note'; note: string }
  | { action: 'add-node'; node: Omit<CustomWorldRuleNode, 'id'> }
  | { action: 'edit-node'; nodeId: string; fields: Partial<Pick<CustomWorldRuleNode, 'label' | 'icon' | 'hints'>> }
  | { action: 'remove-node'; nodeId: string }

export const worldRulesProfileIdentityV1 = () => getTableSpec('worldRulesProfiles').resourceIdentity!
export const newWorldRuleNodeIdV1 = () => 'custom_' + crypto.randomUUID()

export function worldRulesContentV1({ entries, customNodes, globalNote }: WorldRulesContentV1): WorldRulesContentV1 {
  return { entries, customNodes, globalNote }
}

export function serializeWorldRulesContentV1(profile: WorldRulesContentV1) {
  return JSON.stringify(worldRulesContentV1(profile))
}

export function describeWorldRuleNodesV1(content: WorldRulesContentV1) {
  return [...WORLD_RULE_TREE.flatMap(({ id, label, children }) => [
    { id, label, parentId: null, custom: false },
    ...(children ?? []).map(child => ({ id: child.id, label: child.label, parentId: id, custom: false })),
  ]), ...content.customNodes.map(({ id, label, parentId }) => ({ id, label, parentId, custom: true }))]
}

export function worldRuleNodeRemovalV1(content: WorldRulesContentV1, nodeId: string) {
  return content.customNodes.filter(node => node.id === nodeId || node.parentId === nodeId)
}

export function applyWorldRulesChangeV1(content: WorldRulesContentV1, change: WorldRulesChangeV1, newNodeId?: string): WorldRulesContentV1 {
  switch (change.action) {
    case 'set-note': return { ...content, globalNote: change.note }
    case 'set-entry': case 'clear-entry': {
      const { nodeId } = change
      if (!getAllPredefinedIds().includes(nodeId) && !content.customNodes.some(node => node.id === nodeId)
        && (change.action !== 'clear-entry' || !Object.prototype.hasOwnProperty.call(content.entries, nodeId))) throw new SfProjectCopyError('/source_2c0478e06b7ca09c42e86a7a', '原世界规则节点不存在。')
      const entries = { ...content.entries }
      const previous = Object.prototype.hasOwnProperty.call(entries, nodeId) ? entries[nodeId] : createEmptyEntry()
      const next = change.action === 'set-entry' ? { ...previous, ...change.fields } : undefined
      if (next && !isEntryEmpty(next)) return { ...content, entries: { ...entries, [nodeId]: next } }
      delete entries[nodeId]
      return { ...content, entries }
    }
    case 'add-node': {
      const { parentId, label } = change.node
      if (parentId != null && !WORLD_RULE_TREE.some(node => node.id === parentId)
        && !content.customNodes.some(node => node.id === parentId && node.parentId === null)) throw new SfProjectCopyError('/source_46435f146b7d2a85400b108e', '请选择原规则树中的一级节点。')
      const id = newNodeId ?? newWorldRuleNodeIdV1()
      if (!label.trim() || content.customNodes.some(node => node.id === id)) throw new SfProjectCopyError('/source_87adb6b38ad37a8f06d873fe', '请填写有效的规则节点名称和身份。')
      return { ...content, customNodes: [...content.customNodes, { ...change.node, id }] }
    }
    case 'edit-node': {
      if (!content.customNodes.some(node => node.id === change.nodeId) || change.fields.label?.trim() === '') throw new SfProjectCopyError('/source_a002cbb7d7dbeb11fa853f0e', '请核对原自定义规则节点和名称。')
      return { ...content, customNodes: content.customNodes.map(node => node.id === change.nodeId ? { ...node, ...change.fields } : node) }
    }
    case 'remove-node': {
      if (!content.customNodes.some(node => node.id === change.nodeId)) throw new SfProjectCopyError('/source_3ef2f187b3905a0aff86a2fd', '原自定义规则节点不存在。')
      const removed = new Set(worldRuleNodeRemovalV1(content, change.nodeId).map(node => node.id))
      const entries = { ...content.entries }
      for (const id of removed) delete entries[id]
      return { ...content, entries, customNodes: content.customNodes.filter(node => !removed.has(node.id)) }
    }
  }
}

export async function readWorldRulesGroupV1(scope: WorkspaceScope, groupId: number | null, transaction?: Transaction) {
  if (groupId === null) return undefined
  const group = await (transaction ? transaction.table<WorldGroup, number>(db.worldGroups.name) : db.worldGroups).get(groupId)
  if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
    throw new SfProjectCopyError("/source_e1f4c775380e61c8091a21ed", '规则所属的世界组已删除或归属变化，请重新选择世界组。')
  }
  return group
}

export async function readWorldRulesProfilesV1(scope: WorkspaceScope, groupId: number | null, transaction?: Transaction) {
  const options = { owner: 'world' as const }
  const profiles = await (transaction ? readWorkContentRevisionRowsInTransactionV1<WorldRulesProfile>(transaction, scope, 'worldRulesProfiles', options)
    : readOwnedRows<WorldRulesProfile>(scope, 'worldRulesProfiles', options))
  return profiles.filter(profile => (profile.worldGroupId ?? null) === groupId)
}

export async function createWorldRulesProfileV1(scope: WorkspaceScope, groupId: number | null, transaction: Transaction,
  content = worldRulesContentV1(createEmptyProfile(scope.projectId))) {
  const records = transaction.table<WorldRulesProfile, number>(db.worldRulesProfiles.name)
  const now = Date.now()
  const id = await records.add(stampNewRecord(scope, 'worldRulesProfiles', { projectId: scope.projectId,
    worldGroupId: groupId, ...content, createdAt: now, updatedAt: now }, { owner: 'world' }))
  const actual = await records.get(id)
  if (!actual || serializeWorldRulesContentV1(actual) !== serializeWorldRulesContentV1(content)) throw new SfProjectCopyError('/source_7e9560d192a80244a7df7ea9', '世界规则首次保存回读未通过。')
  return actual
}

export async function saveWorldRulesProfileV1(scope: WorkspaceScope, transaction: Transaction, source: WorldRulesProfile & { id: number },
  expectedContent: string | undefined, content: WorldRulesContentV1) {
  const records = transaction.table<WorldRulesProfile, number>(db.worldRulesProfiles.name)
  const read = db.worldRulesProfiles.get.bind(records)
  const current = await read(source.id)
  if (!current) throw new SfProjectCopyError("/source_9263178dd5bb0eb6bfd107f7", '规则目标已删除，输入已保留；请导出草稿，不能自动重建已删除目标。')
  if (source.projectId !== scope.projectId || !await assertRecordInScope(scope, 'worldRulesProfiles', current, { owner: 'world' })
    || (current.worldGroupId ?? null) !== (source.worldGroupId ?? null)) throw new SfProjectCopyError("/source_b6507935dfc60697ef0f6284", '规则目标的归属已变化，输入已保留，未写入其他世界。')
  const identity = worldRulesProfileIdentityV1(), uid = Reflect.get(source, identity.field)
  if (!isPortableResourceUidV1(uid, identity.resourceKind) || Reflect.get(current, identity.field) !== uid) {
    throw new SfProjectCopyError("/source_4e891a5c8df34621e725f14a", '规则目标的身份已变化，输入已保留，请检查原规则。')
  }
  await readWorldRulesGroupV1(scope, source.worldGroupId ?? null, transaction)
  if (serializeWorldRulesContentV1(current) !== expectedContent) {
    throw new SfProjectCopyError("/source_7434035340b0632e4372b847", '其他页面已修改这份规则，本页输入已保留。请导出草稿，重新打开后核对修改。')
  }
  const patch = { ...worldRulesContentV1(content), updatedAt: Date.now() }
  const update = db.worldRulesProfiles.update.bind(records)
  if (await update(source.id, patch) !== 1) throw new SfProjectCopyError("/source_055db43d6aeac6656d318b28", '规则目标已删除或未更新，输入已保留。')
  const actual = await read(source.id)
  if (!actual || serializeWorldRulesContentV1(actual) !== serializeWorldRulesContentV1(patch)
    || Reflect.get(actual, identity.field) !== uid) throw new SfProjectCopyError("/source_b3a1e1f6000c8914c2810fbc", '规则保存回读未通过，输入已保留，请重试。')
  return actual
}

export async function readWorldRulesHistoryV1(scope: WorkspaceScope, onlyGroup?: number) {
  const [events, keywords] = await Promise.all([
    readOwnedRows<HistoricalTimelineEvent>(scope, 'historicalTimelineEvents', { owner: 'world' }),
    readOwnedRows<HistoricalKeyword>(scope, 'historicalKeywords', { owner: 'world' }),
  ])
  return { timelineEvents: events.filter(event => onlyGroup === undefined || event.worldGroupId === onlyGroup),
    keywords: keywords.filter(keyword => onlyGroup === undefined || keyword.worldGroupId === onlyGroup) }
}

export function serializeWorldRulesDraftV1(scope: WorkspaceScope | null, profile: WorldRulesProfile | null) {
  return JSON.stringify({ format: 'storyforge-world-rules-draft-v1', scope, profile }, null, 2)
}
