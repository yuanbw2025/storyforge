import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { generateWorkspaceUid } from '../../src/lib/memory/identity'
import { resolveWorkspaceOwnership } from '../../src/lib/workspace/ownership'
import { stampNewRecord, type WorkspaceScope } from '../../src/lib/workspace/scope'
import { prepareOutlineGatewayAssemblyV1 } from '../../src/lib/outline/gateway-context'
import { prepareDetailedOutlineGatewayAssemblyV1 } from '../../src/lib/outline/detail-gateway-context'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { seedCurrentProject } from '../helpers/current-workspace'
import { sha256Text } from '../../src/lib/ai/chapter-memory/text-normalization'

const now = 1_787_900_000_000

async function addScoped(
  scope: WorkspaceScope,
  tableName: string,
  row: Record<string, unknown>,
  owner: 'world' | 'work',
): Promise<number> {
  return (db as any)[tableName].add(stampNewRecord(scope, tableName, {
    projectId: scope.projectId,
    createdAt: now,
    updatedAt: now,
    ...row,
  }, { owner })) as Promise<number>
}

async function seed() {
  const projectId = await seedCurrentProject({
    workspaceUid: generateWorkspaceUid(),
    name: 'OUTLINE-1 潮汐长篇', genres: ['fantasy'], status: 'drafting',
    description: '', targetWordCount: 1_000_000, createdAt: now, updatedAt: now,
  } as any) as number
  const { scope } = await resolveWorkspaceOwnership(projectId)
  const groupId = await addScoped(scope, 'worldGroups', {
    name: '潮汐大陆', description: '', type: 'primary', order: 0,
  }, 'world')
  const otherGroupId = await addScoped(scope, 'worldGroups', {
    name: '镜海', description: '', type: 'parallel', order: 1,
  }, 'world')
  const storyCoreId = await addScoped(scope, 'storyCores', {
    worldGroupId: groupId,
    logline: '守灯人追寻失落潮钟。', concept: '记忆与选择', theme: '选择塑造自我',
    centralConflict: '守住现实还是救回旧世界', plotPattern: '追寻', mainPlot: '寻找潮钟', subPlots: '镜裔内战',
  }, 'work')
  const arcId = await addScoped(scope, 'storyArcs', {
    worldGroupId: groupId, name: '潮钟主线', type: 'main', description: '寻找潮钟',
    stages: JSON.stringify([{ id: 'stage-1', title: '退潮', description: '进入旧城', startVolume: 1, endVolume: 1, keyEvents: ['镜门开启'] }]),
  }, 'work')
  const otherArcId = await addScoped(scope, 'storyArcs', {
    worldGroupId: otherGroupId, name: '镜海隔离线', type: 'sub', description: '不得泄漏', stages: '[]',
  }, 'work')
  const volumeId = await addScoped(scope, 'outlineNodes', {
    worldGroupId: groupId, parentId: null, type: 'volume', title: '第一卷', summary: '进入旧城', order: 0,
  }, 'work')
  const outlineChapterId = await addScoped(scope, 'outlineNodes', {
    worldGroupId: groupId, parentId: volumeId, type: 'chapter', title: '第一章', summary: '镜片苏醒', order: 0,
  }, 'work')
  await addScoped(scope, 'chapters', {
    outlineNodeId: outlineChapterId, title: '第一章', content: '<p>镜片在潮声中苏醒。</p>',
    wordCount: 12, status: 'draft', order: 0, notes: '',
  }, 'work')
  const moduleId = await addScoped(scope, 'narrativeModules', {
    kind: 'main', title: '潮钟蓝图', description: '持续演化蓝图', status: 'ready',
    sourceProjection: 'story-arc', sourceRefId: arcId, entryNodeKey: 'entry',
  }, 'work')
  await addScoped(scope, 'narrativeNodes', {
    moduleId, key: 'entry', kind: 'entry', title: '镜门入口', summary: '镜片苏醒',
    conditionJson: '{}', effectsJson: '[]', successorKeysJson: '[]', sourceOutlineNodeId: outlineChapterId, order: 0,
  }, 'work')
  await addScoped(scope, 'narrativeBeats', {
    moduleId, nodeKey: 'entry', beatKey: 'wake', kind: 'narration', speakerCharacterId: null,
    text: '镜片发出潮声。', order: 0,
  }, 'work')
  await addScoped(scope, 'narrativeChoices', {
    moduleId, sourceNodeKey: 'entry', choiceKey: 'touch', text: '触碰镜片', description: '',
    unavailableReason: '', targetNodeKey: 'entry', displayConditionJson: '{}', availableConditionJson: '{}',
    effectsJson: '[]', tagsJson: '[]', order: 0,
  }, 'work')
  await db.works.update(scope.workId, { activeNarrativeModuleId: moduleId })
  return { projectId, scope, groupId, otherGroupId, storyCoreId, arcId, otherArcId, volumeId, outlineChapterId, moduleId }
}

describe('OUTLINE-1 · 大纲 Gateway 治理', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(() => db.close())

  it('从注册资源强制装入意图、故事线阶段、目标卷、已写边界和完整激活蓝图', async () => {
    const fixture = await seed()
    const assembly = await prepareOutlineGatewayAssemblyV1({
      projectId: fixture.projectId,
      scope: fixture.scope,
      worldGroupId: fixture.groupId,
      request: { kind: 'chapters', volumeId: fixture.volumeId },
      authorRequest: '把第一卷继续拆分为未写章节',
      config: useAIConfigStore.getState().config,
    })
    const mandatory = new Set(assembly.contextGatewayExecution.retrievalTrace.mandatory.map(item => item.resourceKey))
    const storyCore = await db.storyCores.get(fixture.storyCoreId)
    const arc = await db.storyArcs.get(fixture.arcId)
    const otherArc = await db.storyArcs.get(fixture.otherArcId)
    const volume = await db.outlineNodes.get(fixture.volumeId)
    const module = await db.narrativeModules.get(fixture.moduleId)
    expect(mandatory).toContain(`story-core-field:${storyCore!.ragDocumentId}:field:logline`)
    expect(mandatory).toContain(`story-arc:${arc!.ragDocumentId}`)
    expect(mandatory).toContain(`story-arc:${arc!.ragDocumentId}:stage:stage-1`)
    expect(mandatory).toContain(`outline-node:${volume!.ragDocumentId}`)
    expect([...mandatory].some(key => key.endsWith(':written-boundary'))).toBe(true)
    expect(mandatory).toContain(`narrative-blueprint:${module!.ragDocumentId}`)
    expect(assembly.contextGatewayExecution.contextPacket.sourceRefs.some(ref => ref.table === 'narrativeNodes')).toBe(true)
    expect(assembly.contextGatewayExecution.contextPacket.sourceRefs.some(ref => ref.table === 'narrativeBeats')).toBe(true)
    expect(assembly.contextGatewayExecution.contextPacket.sourceRefs.some(ref => ref.table === 'narrativeChoices')).toBe(true)
    expect([...mandatory].some(key => key.includes(otherArc!.ragDocumentId!))).toBe(false)
    expect(assembly.sourceEvidence?.map(item => item.key)).toEqual(['ragSelection'])
    expect(assembly.text).toContain('已写正文保护边界')
  })

  it('priorOutlineCandidate 只在明确续接时激活，且定点改写已写区在模型调用前硬阻断', async () => {
    const fixture = await seed()
    const continued = await prepareOutlineGatewayAssemblyV1({
      projectId: fixture.projectId,
      scope: fixture.scope,
      worldGroupId: fixture.groupId,
      request: { kind: 'chapters', volumeId: fixture.volumeId },
      authorRequest: '继续下一批章纲',
      config: useAIConfigStore.getState().config,
      priorOutlineCandidateText: '上一批候选：第二章进入镜门。',
    })
    expect(continued.sourceEvidence?.map(item => item.key)).toEqual(['ragSelection', 'priorOutlineCandidate'])
    expect(continued.text).toContain('上一批候选：第二章进入镜门')

    await expect(prepareOutlineGatewayAssemblyV1({
      projectId: fixture.projectId,
      scope: fixture.scope,
      worldGroupId: fixture.groupId,
      request: { kind: 'single-chapter', chapterId: fixture.outlineChapterId },
      authorRequest: '重写第一章章纲',
      config: useAIConfigStore.getState().config,
    })).rejects.toThrow('已写正文保护区')
    await expect(prepareOutlineGatewayAssemblyV1({
      projectId: fixture.projectId,
      scope: fixture.scope,
      worldGroupId: fixture.groupId,
      request: { kind: 'single-volume', volumeId: fixture.volumeId },
      authorRequest: '重写第一卷卷纲',
      config: useAIConfigStore.getState().config,
    })).rejects.toThrow('已写正文保护区')
  })

  it.each(['chapters', 'scenes'] as const)('超过 200 章后 %s 仍逐章交付跨卷已写边界及精确来源，刷新不改稿', async operation => {
    const fixture = await seed()
    const futureVolumeId = await addScoped(fixture.scope, 'outlineNodes', {
      worldGroupId: fixture.groupId, parentId: null, type: 'volume', title: '未来卷', summary: '继续寻找潮钟', order: 2,
    }, 'work')
    const targetId = await addScoped(fixture.scope, 'outlineNodes', {
      worldGroupId: fixture.groupId, parentId: futureVolumeId, type: 'chapter', title: '未来章', summary: '进入下一座城', order: 0,
    }, 'work')
    for (let order = 1; order <= 200; order++) {
      const outlineNodeId = await addScoped(fixture.scope, 'outlineNodes', {
        worldGroupId: fixture.groupId, parentId: fixture.volumeId, type: 'chapter',
        title: `已写章 ${order}`, summary: `既有事件 ${order}`, order,
      }, 'work')
      await addScoped(fixture.scope, 'chapters', {
        outlineNodeId, title: `已写章 ${order}`, content: `<p>守灯人已完成事件 ${order}。</p>`,
        wordCount: 12, status: 'final', order, notes: '',
      }, 'work')
    }
    const otherOutlineId = await addScoped(fixture.scope, 'outlineNodes', {
      worldGroupId: fixture.otherGroupId, parentId: null, type: 'chapter', title: '隔离世界章', summary: '不读取', order: 0,
    }, 'work')
    const otherChapterId = await addScoped(fixture.scope, 'chapters', {
      outlineNodeId: otherOutlineId, title: '隔离世界章', content: '<p>另一世界独有原文。</p>', wordCount: 10, status: 'final', order: 0,
    }, 'work')
    const originalChapters = await db.chapters.toArray()
    const originalOutlines = await db.outlineNodes.toArray()
    const expectedChapters = originalChapters.filter(row => row.id !== otherChapterId)
    expect(expectedChapters).toHaveLength(201)
    const prepare = () => operation === 'scenes'
      ? prepareDetailedOutlineGatewayAssemblyV1({
          projectId: fixture.projectId, scope: fixture.scope, worldGroupId: fixture.groupId,
          outlineNodeId: targetId, operation: 'scenes', authorRequest: '规划未来章', config: useAIConfigStore.getState().config,
        })
      : prepareOutlineGatewayAssemblyV1({
          projectId: fixture.projectId, scope: fixture.scope, worldGroupId: fixture.groupId,
          request: { kind: 'chapters', volumeId: futureVolumeId }, authorRequest: '规划未来卷', config: useAIConfigStore.getState().config,
        })
    db.close()
    await db.open()
    {
      const result = await prepare()
      const execution = result.contextGatewayExecution
      const boundaries = execution.retrievalTrace.mandatory.filter(item => item.resourceKey.endsWith(':written-boundary'))
      expect(boundaries.map(item => item.resourceKey).sort()).toEqual(expectedChapters.map(row => `chapter:${row.ragDocumentId}:written-boundary`).sort())
      const contentRefs = new Map(execution.contextPacket.sourceRefs
        .filter(ref => ref.table === 'chapters' && ref.field === 'content').map(ref => [ref.recordId, ref]))
      for (const chapter of expectedChapters) {
        expect(contentRefs.get(chapter.id!)).toMatchObject({
          contentHash: await sha256Text(chapter.content),
          revision: chapter.updatedAt,
        })
        expect(result.text).toContain(`章节 ID：${chapter.id}`)
      }
      expect(result.text).not.toContain('另一世界独有原文')
      expect(boundaries).not.toContainEqual(expect.objectContaining({ resourceKey: `chapter:${originalChapters.find(row => row.id === otherChapterId)!.ragDocumentId}:written-boundary` }))
      expect(await db.chapters.toArray()).toEqual(originalChapters)
      expect(await db.outlineNodes.toArray()).toEqual(originalOutlines)
    }
    await expect(prepareOutlineGatewayAssemblyV1({
      projectId: fixture.projectId, scope: fixture.scope, worldGroupId: fixture.groupId,
      request: { kind: 'single-chapter', chapterId: fixture.outlineChapterId },
      authorRequest: '不得改写已写章', config: useAIConfigStore.getState().config,
    })).rejects.toThrow('已写正文保护区')
  })
})
