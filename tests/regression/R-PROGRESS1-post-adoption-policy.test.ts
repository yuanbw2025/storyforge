import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import type { StoryArc, WorkspaceScope } from '../../src/lib/types'
import {
  buildPostAdoptionAuthorizationSnapshotV1,
  invalidateChapterPostAdoptionDerivativesV1,
  preflightPostAdoptionAutoV1,
  readWorkPostAdoptionSettingsV1,
  resolveWorkPostAdoptionSettingsV1,
  updateWorkPostAdoptionSettingsV1,
} from '../../src/lib/prose/post-adoption-policy'
import {
  authorizeChapterPostAdoptionV1,
  buildChapterPostAdoptionRunContractV1,
  chapterPostAdoptionChainStateV1,
  createChapterPostAdoptionDurableRunV1,
  recoverChapterPostAdoptionAuthorizationV1,
  rejectChapterPostAdoptionAuthorizationV1,
  scheduleChapterPostAdoptionStepsV1,
  CHAPTER_POST_ADOPTION_STEP_IDS_V1,
} from '../../src/lib/agent/run/chapter-post-adoption-durable'
import { appendAgentRunEventV1, createAgentRunV1, readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { buildChapterPostAdoptionResumePlanV1 } from '../../src/lib/agent/run/chapter-post-adoption-resume'
import {
  adoptChapterOrganizationSelection,
  parseChapterOrganizationOutput,
  persistChapterOrganizationCandidate,
  selectAllChapterOrganizationCandidates,
} from '../../src/lib/agent/chapter-organization'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { hashChapterText } from '../../src/lib/ai/chapter-memory/text-normalization'
import { generateWorkCode } from '../../src/lib/memory/identity'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import { currentWorkFixtureRecordV1, seedCurrentWorkspace } from '../helpers/current-workspace'
import { stampCurrentFixtureResourceUidsV1 } from '../helpers/current-resource-identity'

async function seed(label: string, projectId?: number, worldId?: number): Promise<{
  scope: WorkspaceScope
  chapterId: number
}> {
  const now = Date.now()
  const created = projectId == null ? await seedCurrentWorkspace(label) : null
  const pid = created?.scope.projectId ?? projectId!
  const wid = created?.scope.worldId ?? worldId!
  const workId = created?.scope.workId ?? await db.works.add(currentWorkFixtureRecordV1({
    projectId: pid,
    worldId: wid,
    code: generateWorkCode(),
    title: label,
    description: '',
    genres: ['fantasy'],
    status: 'drafting',
    targetWordCount: 100_000,
    kind: 'novel',
    novelProfile: 'long',
    createdAt: now,
    updatedAt: now,
  })) as number
  const scope = { projectId: pid, worldId: wid, workId }
  const outlineNodeId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
    projectId: pid,
    parentId: null,
    type: 'chapter',
    title: `${label}章`,
    summary: '',
    order: 0,
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' }) as never) as number
  const chapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', {
    projectId: pid,
    outlineNodeId,
    title: `${label}章`,
    content: '<p>林舟抵达潮门，并与苏砚并肩点亮旧灯。</p>',
    wordCount: 20,
    status: 'draft',
    order: 0,
    notes: '',
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' }) as never) as number
  await stampCurrentFixtureResourceUidsV1(pid)
  return { scope, chapterId }
}

async function interruptedAuthorization(label: string, preauthorized = false) {
  const fixture = await seed(label)
  const chapter = await db.chapters.get(fixture.chapterId)
  const settings = preauthorized ? resolveWorkPostAdoptionSettingsV1({
    postAdoptionPolicy: 'auto-with-budget',
    postAdoptionTaskTypes: ['organization', 'memory', 'retrieval', 'consistency'],
    postAdoptionBudget: { maxModelCalls: 2, maxInputTokens: 48_000, maxOutputTokens: 16_000, maxCostUsd: 0.25, allowUnknownCost: true },
  }) : await readWorkPostAdoptionSettingsV1(fixture.scope)
  const authorization = await buildPostAdoptionAuthorizationSnapshotV1({
    scope: fixture.scope, chapterId: fixture.chapterId,
    sourceTextHash: await hashChapterText(chapter!.content), settings,
    modelRoutes: [
      { taskType: 'organization', provider: 'gemini', model: 'gemini-3.5-flash' },
      { taskType: 'memory', provider: 'gemini', model: 'gemini-3.5-flash' },
    ],
  })
  let partial = await createAgentRunV1({
    scope: fixture.scope, worldGroupId: null,
    contract: buildChapterPostAdoptionRunContractV1({ projectId: fixture.scope.projectId, worldGroupId: null, chapterId: fixture.chapterId, authorization }),
  })
  const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization
  partial = await appendAgentRunEventV1({ scope: fixture.scope, runId: partial.run.id, type: 'step.scheduled', payload: { stepId } })
  partial = await appendAgentRunEventV1({ scope: fixture.scope, runId: partial.run.id, type: 'step.started', payload: { stepId, attempt: 1 } })
  return { fixture, chapter, authorization, partial }
}

describe.sequential('PROGRESS-1 · 章后策略、预算与七域演化', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  afterEach(() => db.close())

  it('当前 Work 默认 suggest；建议 Run 在作者确认前零模型调用，刷新/重复创建保持同一个 task', async () => {
    const fixture = await seed('suggest')
    const settings = await readWorkPostAdoptionSettingsV1(fixture.scope)
    expect(settings.policy).toBe('suggest')
    const chapter = await db.chapters.get(fixture.chapterId)
    const authorization = await buildPostAdoptionAuthorizationSnapshotV1({
      scope: fixture.scope,
      chapterId: fixture.chapterId,
      sourceTextHash: await hashChapterText(chapter!.content),
      modelRoutes: [
        { taskType: 'organization', provider: 'gemini', model: 'gemini-3.5-flash' },
        { taskType: 'memory', provider: 'gemini', model: 'gemini-3.5-flash' },
      ],
      settings,
    })
    const first = await createChapterPostAdoptionDurableRunV1({
      scope: fixture.scope,
      worldGroupId: null,
      chapterId: fixture.chapterId,
      authorization,
    })
    expect(chapterPostAdoptionChainStateV1(first)).toBe('downstream-suggested')
    expect(first.events.filter(event => event.type === 'model.requested')).toHaveLength(0)
    await expect(scheduleChapterPostAdoptionStepsV1({ scope: fixture.scope, snapshot: first }))
      .rejects.toThrow('尚未获得作者确认')

    const repeated = await createChapterPostAdoptionDurableRunV1({
      scope: fixture.scope,
      worldGroupId: null,
      chapterId: fixture.chapterId,
      authorization,
    })
    expect(repeated.run.id).toBe(first.run.id)
    expect(repeated.events.filter(event => event.type === 'candidate.persisted')).toHaveLength(1)
  })

  it.each(['created', 'scheduled', 'running'] as const)('授权准备中断在 %s 后，重建同一 Run 恢复待确认且不调用模型', async stoppedAfter => {
    const fixture = await seed(`interrupted-${stoppedAfter}`)
    const chapter = await db.chapters.get(fixture.chapterId)
    const authorization = await buildPostAdoptionAuthorizationSnapshotV1({
      scope: fixture.scope,
      chapterId: fixture.chapterId,
      sourceTextHash: await hashChapterText(chapter!.content),
      modelRoutes: [
        { taskType: 'organization', provider: 'gemini', model: 'gemini-3.5-flash' },
        { taskType: 'memory', provider: 'gemini', model: 'gemini-3.5-flash' },
      ],
      settings: await readWorkPostAdoptionSettingsV1(fixture.scope),
    })
    let partial = await createAgentRunV1({
      scope: fixture.scope,
      worldGroupId: null,
      contract: buildChapterPostAdoptionRunContractV1({
        projectId: fixture.scope.projectId,
        worldGroupId: null,
        chapterId: fixture.chapterId,
        authorization,
      }),
    })
    const stepId = CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization
    if (stoppedAfter !== 'created') partial = await appendAgentRunEventV1({
      scope: fixture.scope, runId: partial.run.id,
      type: 'step.scheduled', payload: { stepId },
    })
    if (stoppedAfter === 'running') partial = await appendAgentRunEventV1({
      scope: fixture.scope, runId: partial.run.id,
      type: 'step.started', payload: { stepId, attempt: 1 },
    })

    const recovered = await createChapterPostAdoptionDurableRunV1({
      scope: fixture.scope, worldGroupId: null, chapterId: fixture.chapterId, authorization,
    })
    expect(recovered.run.id).toBe(partial.run.id)
    expect(chapterPostAdoptionChainStateV1(recovered)).toBe('downstream-suggested')
    expect(recovered.projection.steps[stepId]).toMatchObject({ status: 'awaiting_confirmation', attempt: 1 })
    expect(recovered.events.filter(event => event.type === 'candidate.persisted')).toHaveLength(1)
    expect(recovered.events.filter(event => event.type === 'model.requested')).toHaveLength(0)
    expect(await db.chapters.get(fixture.chapterId)).toEqual(chapter)
  })

  it('并发和重复恢复只补一份授权候选，不改 Canon、不自动确认', async () => {
    const { fixture, chapter, partial } = await interruptedAuthorization('concurrent-authorization')
    const recovered = await Promise.all(Array.from({ length: 4 }, () => recoverChapterPostAdoptionAuthorizationV1(fixture.scope, partial)))
    expect(new Set(recovered.map(value => value.run.id))).toEqual(new Set([partial.run.id]))
    const repeated = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, partial)
    expect(repeated.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization].status).toBe('awaiting_confirmation')
    expect(repeated.events.filter(event => event.type === 'candidate.persisted')).toHaveLength(1)
    expect(repeated.events.filter(event => event.type === 'confirmation.recorded' || event.type === 'model.requested')).toHaveLength(0)
    expect(await db.chapters.get(fixture.chapterId)).toEqual(chapter)
    expect(await db.agentRuns.count()).toBe(1)
  })

  it('原子保存章后跳过，并且能补齐旧版本已经记录的拒绝', async () => {
    const { fixture, chapter, partial, authorization } = await interruptedAuthorization('skip-authorization')
    const suggested = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, partial)
    const runId = suggested.run.id
    const interrupt = (_key: unknown, row: { type: string }) => {
      if (row.type === 'run.cancelled') throw new Error('fixture refused terminal event')
    }
    db.agentRunEvents.hook('creating', interrupt)
    try {
      await expect(rejectChapterPostAdoptionAuthorizationV1({ scope: fixture.scope, snapshot: suggested }))
        .rejects.toThrow('fixture refused terminal event')
    } finally { db.agentRunEvents.hook('creating').unsubscribe(interrupt) }
    expect((await readAgentRunV1(fixture.scope, runId)).events).toEqual(suggested.events)

    const legacy = await appendAgentRunEventV1({ scope: fixture.scope, runId, type: 'confirmation.recorded',
      payload: { stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization, candidateHash: authorization.taskKey, decision: 'reject' } })
    const recovered = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, legacy)
    expect(recovered.projection).toMatchObject({ state: 'cancelled', memorySettlement: { receiptHash: expect.any(String) } })
    expect(chapterPostAdoptionChainStateV1(recovered)).toBe('downstream-skipped')
    expect(recovered.events.slice(suggested.events.length).map(event => event.type))
      .toEqual(['confirmation.recorded', 'run.cancelled', 'memory.settlement.recorded'])
    expect((await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, legacy)).events).toEqual(recovered.events)
    expect(await db.chapters.get(fixture.chapterId)).toEqual(chapter)
  })

  it('过期正文和错误 Work 都不能补齐旧授权', async () => {
    const { fixture, partial } = await interruptedAuthorization('stale-preparation')
    const other = await seed('foreign-preparation', fixture.scope.projectId, fixture.scope.worldId)
    await expect(recoverChapterPostAdoptionAuthorizationV1(other.scope, partial)).rejects.toThrow()
    await db.chapters.update(fixture.chapterId, { content: '<p>作者已改写成另一条路线。</p>', updatedAt: Date.now() })
    const before = await db.agentRunEvents.toArray()
    const recovered = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, partial)
    expect(recovered.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization].status).toBe('running')
    expect(await db.agentRunEvents.toArray()).toEqual(before)
  })

  it('预授权准备恢复只补授权证据，模型任务仍等待显式继续', async () => {
    const { fixture, chapter, partial } = await interruptedAuthorization('preauthorized-preparation', true)
    const recovered = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, partial)
    expect(recovered.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization]).toMatchObject({ status: 'succeeded', confirmation: 'adopt' })
    expect(recovered.events.filter(event => event.type === 'model.requested')).toHaveLength(0)
    expect(buildChapterPostAdoptionResumePlanV1(recovered).canResume).toBe(true)
    expect(await db.chapters.get(fixture.chapterId)).toEqual(chapter)
  })

  it.each(['adopt', 'reject'] as const)('作者 %s 已记录但终态未写入时，恢复沿用同一决定', async decision => {
    const { fixture, partial, authorization } = await interruptedAuthorization(`decision-${decision}`)
    let pending = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, partial)
    pending = await appendAgentRunEventV1({
      scope: fixture.scope, runId: pending.run.id, type: 'confirmation.recorded',
      payload: { stepId: CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization, candidateHash: authorization.taskKey, decision },
    })
    const recovered = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, pending)
    expect(recovered.events.filter(event => event.type === 'confirmation.recorded')).toHaveLength(1)
    expect(recovered.events.filter(event => event.type === 'model.requested')).toHaveLength(0)
    expect(chapterPostAdoptionChainStateV1(recovered)).toBe(decision === 'reject' ? 'downstream-skipped' : 'unlinked')
    expect(recovered.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization].confirmation).toBe(decision)
    const repeated = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, pending)
    expect(repeated.events).toEqual(recovered.events)
  })

  it('已取消的准备运行不会因刷新而复活', async () => {
    const { fixture, partial } = await interruptedAuthorization('cancelled-preparation')
    const cancelled = await appendAgentRunEventV1({ scope: fixture.scope, runId: partial.run.id, type: 'run.cancelled', payload: { reason: 'author-stopped' } })
    const recovered = await recoverChapterPostAdoptionAuthorizationV1(fixture.scope, cancelled)
    expect(recovered.projection.state).toBe('cancelled')
    expect(recovered.events).toEqual(cancelled.events)
  })

  it('作者授权幂等且只调度预先选择的任务；设置严格隔离在 Work 内', async () => {
    const first = await seed('work-a')
    const second = await seed('work-b', first.scope.projectId, first.scope.worldId)
    const selected = resolveWorkPostAdoptionSettingsV1({
      postAdoptionPolicy: 'suggest',
      postAdoptionTaskTypes: ['organization'],
      postAdoptionBudget: {
        maxModelCalls: 1,
        maxInputTokens: 24_000,
        maxOutputTokens: 8_000,
        maxCostUsd: 0.1,
        allowUnknownCost: false,
      },
    })
    await updateWorkPostAdoptionSettingsV1({ scope: first.scope, settings: selected })
    expect((await readWorkPostAdoptionSettingsV1(first.scope)).taskTypes).toEqual(['organization'])
    expect((await readWorkPostAdoptionSettingsV1(second.scope)).taskTypes).toEqual([
      'organization', 'memory', 'retrieval', 'consistency',
    ])
    const chapter = await db.chapters.get(first.chapterId)
    const authorization = await buildPostAdoptionAuthorizationSnapshotV1({
      scope: first.scope,
      chapterId: first.chapterId,
      sourceTextHash: await hashChapterText(chapter!.content),
      modelRoutes: [
        { taskType: 'organization', provider: 'gemini', model: 'gemini-3.5-flash' },
      ],
      settings: selected,
    })
    let snapshot = await createChapterPostAdoptionDurableRunV1({
      scope: first.scope,
      worldGroupId: null,
      chapterId: first.chapterId,
      authorization,
    })
    snapshot = await authorizeChapterPostAdoptionV1({ scope: first.scope, snapshot, source: 'author-click' })
    const repeated = await authorizeChapterPostAdoptionV1({ scope: first.scope, snapshot, source: 'author-click' })
    expect(repeated.events.filter(event => event.type === 'confirmation.recorded')).toHaveLength(1)
    expect(repeated.contract.permissions.contextSourceKeys).toEqual(expect.arrayContaining([
      'chapterContent', 'storyArcs', 'storylineProgress',
    ]))
    expect(repeated.contract.permissions.writeTargets.map(target => target.table)).not.toContain('chapters')
    expect(repeated.contract.executionBindings?.map(binding => binding.stepId)).toEqual([
      CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    ])
    snapshot = await scheduleChapterPostAdoptionStepsV1({ scope: first.scope, snapshot: repeated })
    expect(Object.keys(snapshot.projection.steps).sort()).toEqual([
      CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization,
      CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization,
    ].sort())
  })

  it('建议创建后正文发生修改，旧授权在模型调用前被 stale 阻断', async () => {
    const fixture = await seed('stale-suggestion')
    const chapter = await db.chapters.get(fixture.chapterId)
    const authorization = await buildPostAdoptionAuthorizationSnapshotV1({
      scope: fixture.scope,
      chapterId: fixture.chapterId,
      sourceTextHash: await hashChapterText(chapter!.content),
      modelRoutes: [
        { taskType: 'organization', provider: 'gemini', model: 'gemini-3.5-flash' },
        { taskType: 'memory', provider: 'gemini', model: 'gemini-3.5-flash' },
      ],
      settings: await readWorkPostAdoptionSettingsV1(fixture.scope),
    })
    const snapshot = await createChapterPostAdoptionDurableRunV1({
      scope: fixture.scope,
      worldGroupId: null,
      chapterId: fixture.chapterId,
      authorization,
    })
    await db.chapters.update(fixture.chapterId, {
      content: '<p>作者已经把潮门改成了雪港。</p>',
      updatedAt: Date.now(),
    })
    await expect(authorizeChapterPostAdoptionV1({
      scope: fixture.scope,
      snapshot,
      source: 'author-click',
    })).rejects.toThrow('旧章后授权候选已过期')
    expect(snapshot.events.filter(event => event.type === 'model.requested')).toHaveLength(0)
  })

  it('auto-with-budget 在模型调用前阻断未知费用或超预算，不静默降级', async () => {
    const fixture = await seed('auto-budget')
    const chapter = await db.chapters.get(fixture.chapterId)
    const settings = resolveWorkPostAdoptionSettingsV1({
      postAdoptionPolicy: 'auto-with-budget',
      postAdoptionTaskTypes: ['organization'],
      postAdoptionBudget: {
        maxModelCalls: 1,
        maxInputTokens: 24_000,
        maxOutputTokens: 8_000,
        maxCostUsd: 0.1,
        allowUnknownCost: false,
      },
    })
    const unknown = await buildPostAdoptionAuthorizationSnapshotV1({
      scope: fixture.scope,
      chapterId: fixture.chapterId,
      sourceTextHash: await hashChapterText(chapter!.content),
      modelRoutes: [
        { taskType: 'organization', provider: 'agnes', model: 'agnes-2.5-flash' },
      ],
      settings,
    })
    expect(preflightPostAdoptionAutoV1(unknown)).toMatchObject({ allowed: false })
    await expect(createChapterPostAdoptionDurableRunV1({
      scope: fixture.scope,
      worldGroupId: null,
      chapterId: fixture.chapterId,
      authorization: unknown,
    })).rejects.toThrow('未通过预授权')
    expect(await db.agentRuns.count()).toBe(0)

    const tooSmall = await buildPostAdoptionAuthorizationSnapshotV1({
      scope: fixture.scope,
      chapterId: fixture.chapterId,
      sourceTextHash: await hashChapterText(chapter!.content),
      modelRoutes: [
        { taskType: 'organization', provider: 'gemini', model: 'gemini-3.5-flash' },
      ],
      settings: { ...settings, budget: { ...settings.budget, maxOutputTokens: 1_000 } },
    })
    expect(preflightPostAdoptionAutoV1(tooSmall)).toMatchObject({
      allowed: true,
      reason: null,
    })
  })

  it('off/任何策略共用零模型失效器，只清派生缓存并按证据降级事实', async () => {
    const fixture = await seed('invalidate')
    const other = await seed('other', fixture.scope.projectId, fixture.scope.worldId)
    const now = Date.now()
    const sourceTextHash = await hashChapterText('旧正文')
    await db.retrievalChunks.bulkAdd([
      { projectId: fixture.scope.projectId, workId: fixture.scope.workId, sourceChapterId: fixture.chapterId, chunkIndex: 0, text: '旧', keywords: [], sourceTextHash, createdAt: now },
      { projectId: other.scope.projectId, workId: other.scope.workId, sourceChapterId: other.chapterId, chunkIndex: 0, text: '另一个作品', keywords: [], sourceTextHash, createdAt: now },
    ] as any)
    await db.narrativeSummaryNodes.bulkAdd([
      { projectId: fixture.scope.projectId, workId: fixture.scope.workId, level: 'chapter', sourceChapterId: fixture.chapterId, title: '旧', summary: '旧', keywords: [], sourceHash: sourceTextHash, status: 'verified', generatedBy: 'system-rollup', createdAt: now, updatedAt: now },
      { projectId: other.scope.projectId, workId: other.scope.workId, level: 'chapter', sourceChapterId: other.chapterId, title: '另', summary: '另', keywords: [], sourceHash: sourceTextHash, status: 'verified', generatedBy: 'system-rollup', createdAt: now, updatedAt: now },
    ] as any)
    const factId = await db.temporalFacts.add({
      projectId: fixture.scope.projectId,
      workId: fixture.scope.workId,
      subjectName: '林舟',
      predicate: 'location',
      value: '旧港',
      status: 'confirmed',
      locked: false,
      sourceType: 'chapter',
      sourceChapterId: fixture.chapterId,
      sourceQuote: '正文里已不存在的引文',
      createdAt: now,
      updatedAt: now,
    } as any) as number
    const result = await invalidateChapterPostAdoptionDerivativesV1({
      scope: fixture.scope,
      chapterId: fixture.chapterId,
    })
    expect(result).toEqual({ deletedChunks: 1, staleSummaries: 1, demotedFacts: 1 })
    expect((await db.temporalFacts.get(factId))?.status).toBe('stale')
    expect(await db.retrievalChunks.where('sourceChapterId').equals(other.chapterId).count()).toBe(1)
    expect((await db.narrativeSummaryNodes.where('sourceChapterId').equals(other.chapterId).first())?.status).toBe('verified')
  })

  it('整理本章同一次响应生成故事线推进、交汇和新线，确认前零写入，确认后走登记采纳', async () => {
    const fixture = await seed('storyline')
    const now = Date.now()
    const arcs: StoryArc[] = [
      stampNewRecord(fixture.scope, 'storyArcs', { projectId: fixture.scope.projectId, name: '潮门主线', type: 'main', stages: JSON.stringify([{ id: 'open', title: '开门', description: '', keyEvents: [] }]), description: '', createdAt: now, updatedAt: now }, { owner: 'work' }) as StoryArc,
      stampNewRecord(fixture.scope, 'storyArcs', { projectId: fixture.scope.projectId, name: '苏砚支线', type: 'sub', stages: '[]', description: '', createdAt: now, updatedAt: now }, { owner: 'work' }) as StoryArc,
    ]
    const arcIds = await db.storyArcs.bulkAdd(arcs, { allKeys: true }) as number[]
    const chapter = await db.chapters.get(fixture.chapterId)
    const chapterText = '林舟抵达潮门，并与苏砚并肩点亮旧灯。'
    const candidate = parseChapterOrganizationOutput({
      raw: JSON.stringify({
        stateDiffs: [], facts: [], inventoryEvents: [], storyEvents: [], relations: [], foreshadowUpdates: [],
        storyline: {
          progress: [{ arcId: arcIds[0], currentStageId: 'open', status: 'active', progressNote: '潮门主线正式启动', involvedEntities: ['林舟'], quote: '林舟抵达潮门' }],
          crossings: [{ arcIdA: arcIds[0], arcIdB: arcIds[1], note: '两线在点灯事件交汇', quote: '与苏砚并肩点亮旧灯' }],
          newArcs: [{ name: '旧灯谜线', type: 'sub', description: '旧灯来源形成新谜题', quote: '点亮旧灯' }],
        },
      }),
      projectId: fixture.scope.projectId,
      chapterId: fixture.chapterId,
      chapterTitle: chapter!.title,
      worldGroupId: null,
      chapterText,
      sourceTextHash: await hashChapterText(chapter!.content),
      characters: [],
      existingRelations: [],
      foreshadows: [],
      storyArcs: (await db.storyArcs.bulkGet(arcIds)) as StoryArc[],
      budget: new AgentTeamBudgetTracker('economy').snapshot(),
    })!
    expect(candidate.storyline).toMatchObject({
      progress: [{ arcId: arcIds[0] }],
      crossings: [{ arcIdA: arcIds[0], arcIdB: arcIds[1] }],
      newArcs: [{ name: '旧灯谜线' }],
    })
    const run = await persistChapterOrganizationCandidate(candidate)
    expect(await db.storylineProgress.count()).toBe(0)
    const adopted = await adoptChapterOrganizationSelection({
      run,
      selection: selectAllChapterOrganizationCandidates(candidate),
    })
    expect(adopted.written.storyline).toBe(3)
    expect(await db.storylineProgress.count()).toBe(1)
    expect(await db.storylineCrossings.count()).toBe(1)
    expect(await db.storyArcs.where('projectId').equals(fixture.scope.projectId).count()).toBe(3)
  })
})
