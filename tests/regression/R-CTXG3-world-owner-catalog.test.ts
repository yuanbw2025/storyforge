import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { PROJECT_TABLES } from '../../src/lib/registry/project-tables'
import { CANON_RESOURCE_PROVIDER_V1 as provider, readCanonicalDescriptorV1 } from '../../src/lib/context-gateway/canon-provider'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import type { ContextResourceDescriptorV1, FrozenResourceScopeV1 } from '../../src/lib/registry/types'
import { seedCurrentWorkspace } from '../helpers/current-workspace'

async function fixture(withWork = false) {
  const created = await seedCurrentWorkspace('World 历史上下文', { purpose: 'world-engine' })
  const workScope = created.scope
  const scope: FrozenResourceScopeV1 = { projectId: workScope.projectId, worldId: workScope.worldId, worldGroupId: null }
  const history = stampNewRecord(workScope, 'histories', {
    projectId: scope.projectId, worldGroupId: null, overview: '潮历元年群岛升起。', eraSystem: '潮历', events: '[]', createdAt: 1, updatedAt: 1,
  }, { owner: 'world' })
  const historyId = await db.histories.add(history) as number
  if (!withWork) {
    await db.works.delete(workScope.workId)
    await db.projects.update(scope.projectId, { activeWorkId: null })
  }
  return { scope, workScope, historyId }
}

async function descriptors(scope: FrozenResourceScopeV1) {
  const result: ContextResourceDescriptorV1[] = []
  let cursor: string | undefined
  do {
    const page = await provider.listMetadata({ scope, limit: 100, cursor })
    result.push(...page.items)
    cursor = page.nextCursor ?? undefined
  } while (cursor)
  return result
}

function denyWorkReads() {
  const tables = PROJECT_TABLES.filter(spec => spec.name === 'works'
    || (spec.domainOwner?.allowed.includes('work') && !spec.domainOwner.allowed.includes('world')))
  for (const { table } of tables) {
    for (const method of ['get', 'where', 'toCollection', 'toArray'] as const) {
      vi.spyOn(table, method).mockImplementation(() => { throw new Error(`World attempted Work read: ${table.name}.${method}`) })
    }
  }
}

describe('World draft Canon catalogue ownership', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
    vi.stubGlobal('fetch', vi.fn(() => { throw new Error('No network/model calls permitted') }))
  })
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); db.close() })

  it('reads World history metadata, full content and exact evidence with zero Work, without writing', async () => {
    const { scope, historyId } = await fixture()
    const before = await db.histories.get(historyId)
    const projectBefore = await db.projects.get(scope.projectId)
    denyWorkReads()
    const items = await descriptors(scope)
    const history = items.find(item => item.sourceRefs[0]?.table === 'histories' && item.sourceRefs[0]?.field === 'overview')!
    expect(history).toBeDefined()
    const full = await provider.read({ scope, resourceKey: history.resourceKey, depth: 'full', maxTokens: 1000 })
    expect(full.content).toContain('潮历元年群岛升起。')
    const original = await provider.readOriginal({ scope, resourceKey: history.resourceKey, sourceRef: history.sourceRefs[0], maxTokens: 1000 })
    expect(original.content).toBe('潮历元年群岛升起。')
    expect((await provider.searchMetadata({ scope, query: '潮历', limit: 100 })).items.length).toBeGreaterThan(0)
    expect(await db.histories.get(historyId)).toEqual(before)
    expect(await db.projects.get(scope.projectId)).toEqual(projectBefore)
    vi.restoreAllMocks()
    expect(await db.works.count()).toBe(0)
  })

  it('never reads Work-only tables, even for cached Work keys, forged descriptors or original evidence', async () => {
    const { scope, workScope } = await fixture(true)
    await db.storyCores.add(stampNewRecord(workScope, 'storyCores', {
      projectId: scope.projectId, logline: 'WORK_SECRET', concept: 'PRIVATE_WORK_BODY', theme: '', centralConflict: '', plotPattern: '', mainPlot: '', subPlots: '', createdAt: 1, updatedAt: 1,
    }, { owner: 'work' }))
    const workItems = await descriptors({ ...scope, workId: workScope.workId })
    const privateItem = workItems.find(item => item.sourceRefs[0]?.table === 'storyCores')!
    expect(privateItem).toBeDefined()
    denyWorkReads()
    const worldItems = await descriptors(scope)
    expect(JSON.stringify(worldItems)).not.toContain('WORK_SECRET')
    expect((await provider.searchMetadata({ scope, query: 'WORK_SECRET', limit: 100 })).items).toEqual([])
    await expect(provider.read({ scope, resourceKey: privateItem.resourceKey, depth: 'full', maxTokens: 1000 })).rejects.toThrow()
    await expect(readCanonicalDescriptorV1({ scope, descriptor: privateItem, depth: 'full', maxTokens: 1000 })).rejects.toThrow(/World scope/)
    await expect(provider.readOriginal({ scope, resourceKey: privateItem.resourceKey, sourceRef: privateItem.sourceRefs[0], maxTokens: 1000 })).rejects.toThrow()
  })

  it('keeps World cursors valid across Work edits and invalidates them on World history edits', async () => {
    const { scope, workScope, historyId } = await fixture(true)
    const first = await provider.listMetadata({ scope, limit: 1 })
    expect(first.nextCursor).toBeTruthy()
    await db.works.update(workScope.workId, { title: '作品改名', updatedAt: 2 })
    await db.notes.add(stampNewRecord(workScope, 'notes', {
      projectId: scope.projectId, title: '独立作品便笺', content: '私有内容', color: 'yellow', pinned: false, createdAt: 2, updatedAt: 2,
    }, { owner: 'work' }))
    await expect(provider.listMetadata({ scope, limit: 1, cursor: first.nextCursor! })).resolves.toBeDefined()
    await db.histories.update(historyId, { overview: '潮历二年。', updatedAt: 3 })
    await expect(provider.listMetadata({ scope, limit: 1, cursor: first.nextCursor! })).rejects.toThrow(/cursor/)
  })

  it('rejects foreign roots and Work/runtime/release filters without borrowing the active Work', async () => {
    const { scope } = await fixture()
    const other = await seedCurrentWorkspace('独立作品')
    for (const extra of [{ worldId: other.scope.worldId }, { chapterId: 1 }, { productRuntimeSessionId: 1 }, { worldReleaseId: 1 }]) {
      await expect(provider.listMetadata({ scope: { ...scope, ...extra }, limit: 10 })).rejects.toThrow()
    }
    await expect(provider.listMetadata({ scope: { projectId: other.scope.projectId, worldId: other.scope.worldId }, limit: 10 })).rejects.toThrow(/世界引擎工作区/)
    await expect(provider.searchMetadata({ scope, query: '潮历', limit: 10, timeRange: { throughChapterId: 1 } })).rejects.toThrow()
    await expect(provider.searchMetadata({ scope, query: '潮历', limit: 10, storyArcKeys: ['story-arc:private'] })).rejects.toThrow()
    const groupId = await db.worldGroups.add(stampNewRecord(other.scope, 'worldGroups', {
      projectId: other.scope.projectId, name: '异世界', description: '', type: 'primary', order: 0, createdAt: 1, updatedAt: 1,
    }, { owner: 'world' })) as number
    await expect(provider.listMetadata({ scope: { ...scope, worldGroupId: groupId }, limit: 10 })).rejects.toThrow(/worldGroupId/)
  })
})
