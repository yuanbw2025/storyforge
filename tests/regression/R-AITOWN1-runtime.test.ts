import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import Dexie from 'dexie'
import {
  createInitialAiTownStateV1,
  parseAiTownRuntimeContentV1,
  parseAiTownStateV1,
} from '../../src/lib/ai-town/runtime'
import {
  moveAiTownPlayerV1,
  performAiTownActionV1,
  proposeAiTownMajorChangeV1,
  recordAiTownConversationV1,
  resolveAiTownEventSeedV1,
  resolveAiTownMajorChangeV1,
  runAiTownOfflineBatchV1,
} from '../../src/lib/ai-town/runtime-api'
import { db } from '../../src/lib/db/schema'
import { startProductProductionPreviewV1 } from '../../src/lib/product-production/service'
import { readProductRuntimeState, readProductRuntimeStateVersion } from '../../src/lib/product/runtime-api'
import { commitInteractionPlayerMessage, startInteractionScene } from '../../src/lib/character-interaction/runtime-api'
import {
  adoptInteractionRuntimeCandidateV1,
  generateInteractionRuntimeCandidateV1,
} from '../../src/lib/character-interaction/harness'
import { currentAiTownContentV1 as content, seedCurrentAiTownRuntimeV1 as runtimeFixture } from '../helpers/current-ai-town-runtime'

describe('R-AITOWN1 · 后日谈 AI 小镇产品闭环', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(() => db.close())

  it('rolls back the new preview save if authority is revoked after writing the first town scene', async () => {
    const seeded = await runtimeFixture(undefined, 'AI 小镇预览的原生事务')
    const target = { scope: seeded.scope, productionId: seeded.productionId, expectedBuildId: seeded.buildId }
    const original = await db.productRuntimeSessions.where('projectId').equals(seeded.scope.projectId).toArray()
    const seed = 'town-preview-authorization-revoked'
    let sceneWasWritten = false
    await expect(startProductProductionPreviewV1(target, { commandId: seed, seed, assertMayCommit: async () => {
      const stores = Dexie.currentTransaction?.storeNames
      if (!stores?.includes(db.productRuntimeSessions.name) || !stores.includes(db.productRuntimeEvents.name)) return
      const session = await db.productRuntimeSessions.where('projectId').equals(seeded.scope.projectId).filter(row => row.seed === seed).first()
      if (session?.id === undefined) return
      const events = await db.productRuntimeEvents.where('sessionId').equals(session.id).toArray()
      if (events.some(event => event.type === 'interaction.scene.started')) {
        sceneWasWritten = true
        throw new Error('town preview authority revoked after scene commit check')
      }
    } })).rejects.toThrow('town preview authority revoked')
    expect(sceneWasWritten).toBe(true)
    expect(await db.productRuntimeSessions.where('projectId').equals(seeded.scope.projectId).toArray()).toEqual(original)
    const events = await db.productRuntimeEvents.where('projectId').equals(seeded.scope.projectId).toArray()
    expect(events.every(event => original.some(session => session.id === event.sessionId))).toBe(true)

    const opened = await startProductProductionPreviewV1(target, { commandId: 'town-preview-native-retry',
      seed: 'town-preview-native-retry', assertMayCommit: async () => {} })
    expect((await readProductRuntimeState(opened.sessionId)).interaction?.activeScene?.sceneKey).toBe('town.arrival')
    expect(opened.sessionId).not.toBe(seeded.session.id)
  })

  it('严格验证 4..8 居民、六时段和从住所可达的语义地图', () => {
    const valid = parseAiTownRuntimeContentV1(content())
    expect(valid.residents).toHaveLength(4)
    expect(createInitialAiTownStateV1(valid, 'a'.repeat(64)).actionsRemaining).toBe(4)

    const island = content()
    island.map.routes = island.map.routes.filter(route => route.toLocationKey !== 'town.location.4')
    expect(() => parseAiTownRuntimeContentV1(island)).toThrow(/不可达/)

    const closedSchedule = content()
    closedSchedule.map.locations[0].openSlots = ['morning']
    expect(() => parseAiTownRuntimeContentV1(closedSchedule)).toThrow(/未开放地点/)

    const state = createInitialAiTownStateV1(valid, 'a'.repeat(64))
    expect(parseAiTownStateV1(state)?.residents['town.resident.1'].residencyStatus).toBe('resident')
    const corrupted = structuredClone(state) as unknown as Record<string, unknown>
    const corruptedResidents = corrupted.residents as Record<string, Record<string, unknown>>
    corruptedResidents['town.resident.1'].locationKey = 'town.location.outside'
    expect(() => parseAiTownStateV1(corrupted)).toThrow(/居民状态地点无效/)
    const injected = structuredClone(state) as unknown as Record<string, unknown>
    injected.unregisteredRuntimeField = true
    expect(() => parseAiTownStateV1(injected)).toThrow(/字段不符合合同/)
  })

  it('从冻结 Build 启动并幂等推进移动、行动、关系和轻经营', async () => {
    const seeded = await runtimeFixture()
    let version = await readProductRuntimeStateVersion(seeded.session.id!)
    const moved = await moveAiTownPlayerV1({
      sessionId: seeded.session.id!, commandId: 'town:move:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, locationKey: 'town.location.2',
    })
    const replayed = await moveAiTownPlayerV1({
      sessionId: seeded.session.id!, commandId: 'town:move:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, locationKey: 'town.location.2',
    })
    expect(replayed.id).toBe(moved.id)

    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await performAiTownActionV1({
      sessionId: seeded.session.id!, commandId: 'town:help:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, kind: 'help', targetResidentKey: 'town.resident.2', note: '先修好漏雨的屋顶。',
    })
    const state = await readProductRuntimeState(seeded.session.id!)
    expect(state.town).toMatchObject({ slot: 'late-morning', actionsRemaining: 3 })
    expect(state.town?.player.locationKey).toBe('town.location.2')
    expect(state.town?.sharedProject.progress).toBe(3)
    expect(state.town?.player.resources.materials).toBe(4)
    expect(state.town?.relationships['town.relationship.player.2'].trust).toBe(42)
    expect(state.town?.memories[0]).toMatchObject({ ownerResidentKey: 'town.resident.2', visibility: 'shared' })
  })

  it('行动次数耗尽后观察也不能无限推进时间或刷取资源', async () => {
    const seeded = await runtimeFixture()
    for (let index = 0; index < 4; index += 1) {
      const version = await readProductRuntimeStateVersion(seeded.session.id!)
      await performAiTownActionV1({
        sessionId: seeded.session.id!, commandId: `town:observe:${index}`,
        baseSequence: version.sequence, baseStateHash: version.stateHash, kind: 'observe',
      })
    }
    const exhausted = await readProductRuntimeState(seeded.session.id!)
    expect(exhausted.town).toMatchObject({ actionsRemaining: 0, slot: 'evening' })
    const version = await readProductRuntimeStateVersion(seeded.session.id!)
    await expect(performAiTownActionV1({
      sessionId: seeded.session.id!, commandId: 'town:observe:unbounded',
      baseSequence: version.sequence, baseStateHash: version.stateHash, kind: 'observe',
    })).rejects.toThrow(/行动次数已用完/)
    expect((await readProductRuntimeStateVersion(seeded.session.id!)).sequence).toBe(version.sequence)
  })

  it('离线演化遵守产品冻结上限，不执行重大变化', async () => {
    const seeded = await runtimeFixture()
    const version = await readProductRuntimeStateVersion(seeded.session.id!)
    await expect(runAiTownOfflineBatchV1({
      sessionId: seeded.session.id!, commandId: 'town:offline:too-long', baseSequence: version.sequence,
      baseStateHash: version.stateHash, days: 3,
    })).rejects.toThrow(/1\.\.2/)
    await runAiTownOfflineBatchV1({
      sessionId: seeded.session.id!, commandId: 'town:offline:2', baseSequence: version.sequence,
      baseStateHash: version.stateHash, days: 2,
    })
    const state = await readProductRuntimeState(seeded.session.id!)
    expect(state.town).toMatchObject({ day: 3, slot: 'morning', offlineDaysSimulated: 2 })
    expect(state.town?.pendingMajorChanges).toEqual([])
    expect(Object.values(state.town?.lifeThreads ?? {}).some(thread => thread.progress > 0)).toBe(true)
  })

  it('事件只在冻结时空条件内触发，并写入冷却、生活线和可追溯记忆', async () => {
    const seeded = await runtimeFixture()
    let version = await readProductRuntimeStateVersion(seeded.session.id!)
    await resolveAiTownEventSeedV1({
      sessionId: seeded.session.id!, commandId: 'town:event:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, seedKey: 'town.event.1',
    })
    const state = await readProductRuntimeState(seeded.session.id!)
    expect(state.town?.cadence.seedLastTriggeredDay['town.event.1']).toBe(1)
    expect(state.town?.lifeThreads['town.thread.1'].progress).toBeGreaterThan(0)
    expect(state.town?.memories.some(memory => memory.memoryKey.includes('town.memory.event.'))).toBe(true)

    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await expect(resolveAiTownEventSeedV1({
      sessionId: seeded.session.id!, commandId: 'town:event:cooldown', baseSequence: version.sequence,
      baseStateHash: version.stateHash, seedKey: 'town.event.1',
    })).rejects.toThrow(/冷却/)
  })

  it('专属 AI 小镇 Skill 只装配当前居民可见知识，并通过 durable Harness 采用回复', async () => {
    const seeded = await runtimeFixture()
    let version = await readProductRuntimeStateVersion(seeded.session.id!)
    await startInteractionScene({
      sessionId: seeded.session.id!, commandId: 'town:scene:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, sceneId: 'town:scene:runtime:1', sceneKey: 'town.arrival',
    })
    version = await readProductRuntimeStateVersion(seeded.session.id!)
    const player = await commitInteractionPlayerMessage({
      sessionId: seeded.session.id!, commandId: 'town:message:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, messageId: 'town:message:player:1', text: '你今天准备去哪里？',
      audienceKeys: ['participant.1'],
    })
    const generated = await generateInteractionRuntimeCandidateV1({
      scope: seeded.scope,
      productRuntimeSessionId: seeded.session.id!,
      participantKey: 'participant.1',
      skillId: 'character.ai-town-reply',
      objective: '依据小镇当下回应玩家',
      replyToSequence: player.sequence,
      runAI: async messages => {
        const context = messages.map(message => message.content).join('\n')
        expect(context).toContain('后日谈 AI 小镇专属运行上下文')
        expect(context).toContain('只有居民 1 知道的旧事')
        expect(context).not.toContain('只有居民 2 知道的旧事')
        return JSON.stringify({
          kind: 'character-reply', text: '上午我要去广场处理自己的计划，你可以同行，但不必迁就我。',
          replyToSequence: player.sequence, audienceKeys: ['player'], budgetCost: 1, disclosures: [],
        })
      },
    })
    const adopted = await adoptInteractionRuntimeCandidateV1({ scope: seeded.scope, runId: generated.snapshot.run.id })
    expect(adopted.snapshot.projection.state).toBe('completed')
    expect((await readProductRuntimeState(seeded.session.id!)).interaction?.messages.at(-1)?.text)
      .toContain('你可以同行')
    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await recordAiTownConversationV1({
      sessionId: seeded.session.id!, commandId: 'town:conversation:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, residentKey: 'town.resident.1', participantKey: 'participant.1',
      sourceSequences: [player.sequence, adopted.event!.sequence],
    })
    const integrated = await readProductRuntimeState(seeded.session.id!)
    expect(integrated.town?.memories.at(-1)).toMatchObject({
      ownerResidentKey: 'town.resident.1',
      sourceSequences: [player.sequence, adopted.event!.sequence],
      visibility: 'shared',
    })
    expect(integrated.town?.relationships['town.relationship.player.1'].trust).toBe(41)
    version = await readProductRuntimeStateVersion(seeded.session.id!)
    const secondPlayer = await commitInteractionPlayerMessage({
      sessionId: seeded.session.id!, commandId: 'town:message:2', baseSequence: version.sequence,
      baseStateHash: version.stateHash, messageId: 'town:message:player:2', text: '晚些时候再见。',
      audienceKeys: ['participant.1'],
    })
    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await recordAiTownConversationV1({
      sessionId: seeded.session.id!, commandId: 'town:conversation:2', baseSequence: version.sequence,
      baseStateHash: version.stateHash, residentKey: 'town.resident.1', participantKey: 'participant.1',
      sourceSequences: [secondPlayer.sequence],
    })
    const boundedRelationship = await readProductRuntimeState(seeded.session.id!)
    expect(boundedRelationship.town?.relationships['town.relationship.player.1'].trust).toBe(41)
    expect(boundedRelationship.town?.memories.filter(memory => memory.ownerResidentKey === 'town.resident.1')).toHaveLength(2)
  })

  it('重大变化只能先形成待确认候选，再由显式命令接受或拒绝', async () => {
    const seeded = await runtimeFixture()
    let version = await readProductRuntimeStateVersion(seeded.session.id!)
    await expect(proposeAiTownMajorChangeV1({
      sessionId: seeded.session.id!, commandId: 'town:major:too-early', baseSequence: version.sequence,
      baseStateHash: version.stateHash, candidateKey: 'town.major.too-early', kind: 'permanent-departure',
      title: '过早的远行', summary: '第一日就提出永久离场。', residentKeys: ['town.resident.2'],
    })).rejects.toThrow(/第 7 个游戏日/)
    for (const commandId of ['town:major:prepare:1', 'town:major:prepare:2', 'town:major:prepare:3']) {
      version = await readProductRuntimeStateVersion(seeded.session.id!)
      await runAiTownOfflineBatchV1({
        sessionId: seeded.session.id!, commandId, baseSequence: version.sequence,
        baseStateHash: version.stateHash, days: 2,
      })
    }
    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await proposeAiTownMajorChangeV1({
      sessionId: seeded.session.id!, commandId: 'town:major:propose:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, candidateKey: 'town.major.departure.1', kind: 'permanent-departure',
      title: '陆遥计划远行', summary: '陆遥提出离开小镇去完成旧日承诺；此变化尚未生效。',
      residentKeys: ['town.resident.2'],
    })
    let state = await readProductRuntimeState(seeded.session.id!)
    expect(state.town?.pendingMajorChanges[0]).toMatchObject({ status: 'pending', kind: 'permanent-departure' })
    expect(state.town?.residents['town.resident.2']).toBeDefined()

    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await resolveAiTownMajorChangeV1({
      sessionId: seeded.session.id!, commandId: 'town:major:reject:1', baseSequence: version.sequence,
      baseStateHash: version.stateHash, candidateKey: 'town.major.departure.1', resolution: 'rejected',
    })
    state = await readProductRuntimeState(seeded.session.id!)
    expect(state.town?.pendingMajorChanges[0].status).toBe('rejected')
    expect(state.town?.residents['town.resident.2'].residencyStatus).toBe('resident')

    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await proposeAiTownMajorChangeV1({
      sessionId: seeded.session.id!, commandId: 'town:major:propose:2', baseSequence: version.sequence,
      baseStateHash: version.stateHash, candidateKey: 'town.major.departure.2', kind: 'permanent-departure',
      title: '顾川决定远行', summary: '顾川完成手头事务后，决定离开小镇。', residentKeys: ['town.resident.3'],
    })
    version = await readProductRuntimeStateVersion(seeded.session.id!)
    await resolveAiTownMajorChangeV1({
      sessionId: seeded.session.id!, commandId: 'town:major:accept:2', baseSequence: version.sequence,
      baseStateHash: version.stateHash, candidateKey: 'town.major.departure.2', resolution: 'accepted',
    })
    state = await readProductRuntimeState(seeded.session.id!)
    expect(state.town?.pendingMajorChanges[1].status).toBe('accepted')
    expect(state.town?.residents['town.resident.3'].residencyStatus).toBe('departed')
  })
})
