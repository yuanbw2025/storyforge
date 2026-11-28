import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { retireKnownHistoryDataV1 } from '../../src/stores/retired-history-cleanup'
import { seedCurrentWorkspace, addCurrentWorldFixtureV1 } from '../helpers/current-workspace'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { adopt } from '../../src/lib/registry/adopt'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { createWorldRevision, publishWorldRevision } from '../../src/lib/world-engine/releases'
import type { WorldOwnerScope } from '../../src/lib/types'

// Original released category descriptors, independent of the cleanup matcher.
const eraFields = [{ key: 'period', label: '时间/纪年', type: 'text' }, { key: 'feature', label: '时代特征/大事', type: 'longtext' }]
const eventFields = [{ key: 'type', label: '类型', type: 'select', options: ['战争', '王朝兴替', '灾劫', '变法', '发现', '其他'] }, { key: 'time', label: '发生时间', type: 'text' }, { key: 'impact', label: '影响', type: 'longtext' }]
const old = { humEra: { name: '历史时代', icon: '📜', fieldSchema: JSON.stringify(eraFields) }, humEvent: { name: '重大事件', icon: '📅', fieldSchema: JSON.stringify(eventFields) } }
async function category(scope: WorldOwnerScope, key: keyof typeof old, patch: Record<string, unknown> = {}) {
  return db.table<Record<string, unknown>, number>('codexCategories').add(stampNewRecord(scope, 'codexCategories', {
    projectId: scope.projectId, domain: 'humanity', parentId: null, builtInKey: key,
    ...old[key], hidden: false, order: 0, createdAt: 1, updatedAt: 1, ...patch,
  }, { owner: 'world' }))
}
async function entry(scope: WorldOwnerScope, categoryId: number, fields: Record<string, string> = {}) {
  return db.codexEntries.add(stampNewRecord(scope, 'codexEntries', {
    projectId: scope.projectId, categoryId, name: '原始作者条目', summary: '完整简介', description: '原文。海😀e\u0301  ',
    fields: JSON.stringify(fields), refs: '{}', tags: '[]', origin: 'manual' as const,
    sourceEvidenceQuotes: '[]', sourceContentHash: '', producerRunId: null, producerCandidateHash: null,
    order: 0, worldGroupId: null, createdAt: 1, updatedAt: 1,
  }, { owner: 'world' }))
}
async function snapshot() {
  return Object.fromEntries(await Promise.all(db.tables.map(async table => [table.name, await table.toArray()])))
}
beforeEach(async () => {
  await db.delete(); await db.open()
  vi.stubGlobal('fetch', vi.fn(() => { throw new Error('063 retirement prohibits model/network requests') }))
})
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close() })

it('removes exact retired history trees and registered references, preserving current/frozen history and author text', async () => {
  const { scope } = await seedCurrentWorkspace('063 frozen history', { purpose: 'world-engine' })
  const root = await category(scope, 'humEra'), child = await category(scope, 'humEra', { parentId: root, builtInKey: undefined, name: '旧纪年的子类' })
  const first = await entry(scope, root, { period: '元年', feature: '建国' }), second = await entry(scope, child, { period: '二年' })
  const reused = await category(scope, 'humEvent', { name: '地方设施知识', fieldSchema: '[]' })
  const keep = await entry(scope, reused)
  await db.codexEntries.update(keep, { refs: JSON.stringify({ related: [first, second, keep] }) })
  const keptBefore = (await db.codexEntries.get(keep))!
  const character = await adopt({ projectId: scope.projectId, scope, target: 'characters', mode: 'add',
    data: { name: '保留的角色', roleWeight: 'main', moralAxis: 'good', orderAxis: 'lawful', raceEntryId: first, background: '作者背景不变。' } })
  expect(character.written).toHaveLength(1)
  const characterId = character.written[0].id, characterBefore = (await db.characters.get(characterId))!
  await db.histories.add(stampNewRecord(scope, 'histories', { projectId: scope.projectId, overview: '正式历史总述', eraSystem: '正式纪年', events: '[]', createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
  await db.historicalTimelineEvents.add(stampNewRecord(scope, 'historicalTimelineEvents', { projectId: scope.projectId, era: 'custom', year: null, date: '开国前夜', title: '正式事件', description: '完整正式事件', isHistorical: false, createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
  await db.historicalKeywords.add(stampNewRecord(scope, 'historicalKeywords', { projectId: scope.projectId, keyword: '正式关键词', era: 'custom', category: 'culture' as const, description: '完整正式词条', createdAt: 1, updatedAt: 1 }, { owner: 'world' }))
  const revision = await createWorldRevision({ scope, label: '旧分类清理前的冻结版本' }), release = await publishWorldRevision(revision.id!)
  const formal = { histories: await db.histories.toArray(), events: await db.historicalTimelineEvents.toArray(), keywords: await db.historicalKeywords.toArray() }
  const result = await retireKnownHistoryDataV1()
  expect(new Set(result.deletedCategoryIds)).toEqual(new Set([root, child]))
  expect(new Set(result.deletedEntryIds)).toEqual(new Set([first, second]))
  expect(result.unresolved).toEqual([{ categoryId: reused, reason: expect.any(String) }])
  expect(await db.codexCategories.get(root)).toBeUndefined(); expect(await db.codexCategories.get(child)).toBeUndefined()
  expect(await db.codexEntries.get(first)).toBeUndefined(); expect(await db.codexEntries.get(second)).toBeUndefined()
  expect(await db.codexEntries.get(keep)).toEqual({ ...keptBefore, refs: JSON.stringify({ related: [keep] }), updatedAt: expect.any(Number) })
  expect(await db.characters.get(characterId)).toEqual({ ...characterBefore, raceEntryId: null, updatedAt: expect.any(Number) })
  expect({ histories: await db.histories.toArray(), events: await db.historicalTimelineEvents.toArray(), keywords: await db.historicalKeywords.toArray() }).toEqual(formal)
  expect(await db.worldRevisions.get(revision.id!)).toEqual(revision); expect(await db.worldReleases.get(release.id!)).toEqual(release)
  const after = await snapshot()
  expect((await retireKnownHistoryDataV1()).deletedCategoryIds).toEqual([])
  expect(await snapshot()).toEqual(after)
})

it.each(['category', 'entry', 'definition'] as const)('preserves an entire ambiguous subtree with a foreign %s or changed definition', async kind => {
  const { scope } = await seedCurrentWorkspace('063 ambiguous')
  const otherWorld = await addCurrentWorldFixtureV1({ projectId: scope.projectId, name: '其他 World' })
  const root = await category(scope, 'humEra')
  await entry(scope, root, { period: '元年' })
  if (kind === 'category') await category({ projectId: scope.projectId, worldId: otherWorld.id! }, 'humEra', { parentId: root, builtInKey: undefined, name: '越域子类' })
  if (kind === 'entry') await entry({ projectId: scope.projectId, worldId: otherWorld.id! }, root)
  if (kind === 'definition') await category(scope, 'humEra', { parentId: root, builtInKey: undefined, name: '已改为设施', fieldSchema: '[]' })
  const before = await snapshot(), result = await retireKnownHistoryDataV1()
  expect(result.deletedCategoryIds).toEqual([]); expect(result.unresolved.some(row => row.categoryId === root)).toBe(true)
  expect(await snapshot()).toEqual(before)
})

it('rolls back all cleanup and reference changes if any registered deletion fails', async () => {
  const { scope } = await seedCurrentWorkspace('063 rollback')
  const era = await category(scope, 'humEra'), event = await category(scope, 'humEvent')
  await entry(scope, era); await entry(scope, event, { type: '战争', time: '元年' })
  const keepCategory = await category(scope, 'humEvent', { name: '保留设施', fieldSchema: '[]' }), keep = await entry(scope, keepCategory)
  const oldEntry = await db.codexEntries.where('categoryId').equals(era).first()
  await db.codexEntries.update(keep, { refs: JSON.stringify({ old: [oldEntry!.id] }) })
  const before = await snapshot()
  const fail = (id: number) => { if (id === event) throw new Error('synthetic category delete failure') }
  db.codexCategories.hook('deleting', fail)
  try { await expect(retireKnownHistoryDataV1()).rejects.toThrow('synthetic category delete failure') }
  finally { db.codexCategories.hook('deleting').unsubscribe(fail) }
  expect(await snapshot()).toEqual(before)
})

it('cleans a genuine World without creating or borrowing a Work', async () => {
  const { scope } = await seedCurrentWorkspace('063 World-only owner', { purpose: 'world-engine' })
  const root = await category(scope, 'humEvent')
  const oldEntry = await entry(scope, root, { type: '发现', time: '开国前夕', impact: '旧历史' })
  await db.works.delete(scope.workId)
  await db.projects.update(scope.projectId, { activeWorkId: null })
  const result = await retireKnownHistoryDataV1(scope.projectId)
  expect(result.deletedCategoryIds).toEqual([root]); expect(result.deletedEntryIds).toEqual([oldEntry])
  expect(await db.works.count()).toBe(0)
  expect((await db.projects.get(scope.projectId))?.activeWorkId).toBeNull()
})

it('does not resurrect retired categories through a full backup restore and leaves the old backup and source workspace intact', async () => {
  const { scope } = await seedCurrentWorkspace('063 portable retirement', { purpose: 'world-engine' })
  const retired = await category(scope, 'humEra'), retiredEntry = await entry(scope, retired, { period: '元年' })
  const reused = await category(scope, 'humEvent', { name: '当前地方知识', fieldSchema: '[]' }), keptEntry = await entry(scope, reused)
  const revision = await createWorldRevision({ scope, label: '旧数据退役前的冻结原件' }), release = await publishWorldRevision(revision.id!)
  const backup = await exportProjectJSON(scope.projectId), original = JSON.stringify(backup)
  const restoredId = await importProjectJSON(backup)
  expect(JSON.stringify(backup)).toBe(original)
  expect(await db.codexCategories.get(retired)).toBeDefined(); expect(await db.codexEntries.get(retiredEntry)).toBeDefined()
  expect(await db.codexEntries.get(keptEntry)).toBeDefined()
  const restoredCategories = await db.codexCategories.where('projectId').equals(restoredId).toArray()
  expect(restoredCategories.map(row => row.name)).toEqual(['当前地方知识'])
  expect(await db.codexEntries.where('projectId').equals(restoredId).count()).toBe(1)
  const restoredRelease = await db.worldReleases.where('projectId').equals(restoredId).first()
  expect(restoredRelease?.manifestJson).toBe(release.manifestJson)
  expect(restoredRelease?.contentHash).toBe(release.contentHash)
  await expect(exportProjectJSON(restoredId)).resolves.toBeDefined()
})
