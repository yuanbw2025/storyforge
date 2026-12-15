import { createWorkspace } from '../../src/lib/workspace/create-workspace'
import { createAgentRunCheckpointV1 } from '../../src/lib/agent/run/checkpoint'
import { appendAgentRunEventV1 } from '../../src/lib/agent/run/event-store'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { switchNovelProfile } from '../../src/lib/workspace/works'
import { readShortNovelChapterPlanFormV1, readShortAuthorDraft, saveShortAuthorDraft } from '../../src/lib/short-novel/author-drafts'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { db } from '../../src/lib/db/schema'
import { getAgentSkillV1 } from '../../src/lib/agent/skill-registry'
import {
  adoptShortNovelCandidateV1, readShortNovelTaskV1, readPendingShortNovelCandidateV1, returnShortNovelPlanToEditingV1,
  generateShortNovelCandidateV1,
  parseShortNovelModelJsonV1,
  listShortNovelTasksV1, closeShortNovelTaskV1, resumeShortNovelAdoptionV1,
} from '../../src/lib/agent/run/short-novel-durable'
import {
  buildShortNovelManuscriptSnapshotV1, assertShortNovelPlanTargetsV1, shortNovelPlanBudgetV1,
  assertShortNovelReviewEvidenceV1,
  ensureShortNovelProductionV1,
  inspectShortNovelCompletionV1,
  publishShortNovelReleaseV1,
  readShortNovelReleaseManifestV1,
  renderShortNovelReleaseMarkdownV1,
  reopenShortNovelProductionV1,
  confirmShortNovelBriefV1, confirmShortNovelStoryDesignV1, assertShortNovelPlanV1,
} from '../../src/lib/short-novel/service'
import {
  parseShortNovelBriefV1, parseShortNovelChapterDraftV1,
  parseShortNovelReviewV1,
} from '../../src/lib/short-novel/contracts'
import { buildShortNovelPromptV1 } from '../../src/lib/short-novel/prompts'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { prepareMcpGrant, readAuthorizedWorkspace } from '../../src/lib/storyforge-mcp/authorization'
import { previewMcpShortNovelRelease, publishMcpShortNovel } from '../../src/lib/storyforge-mcp/short-novel'
import type {
  ShortNovelBriefV1,
  ShortNovelChapterDraftV1,
  ShortNovelChapterPlanV1,
  ShortNovelReviewV1,
  ShortNovelStoryDesignV1,
  WorkspaceScope,
} from '../../src/lib/types'

const brief: ShortNovelBriefV1 = {
  version: 1,
  premise: '守灯人必须在风暴夜决定是否熄灭引来亡者的灯。',
  coreChange: '她从替过去守候，变为主动选择仍然活着的人。',
  dominantEmotion: '克制的哀伤逐渐转为清醒',
  pointOfView: 'third-limited',
  tense: 'past',
  audience: '中文幻想短篇读者',
  storyPromise: '灯是否熄灭以及她是否告别亡者必须在结尾兑现。',
  mustKeep: ['风暴夜', '守灯人', '熄灯选择'],
  forbidden: ['梦醒式结局'],
  targetWordCount: 5_000,
  chapterCount: 3,
}

const design: ShortNovelStoryDesignV1 = {
  version: 1,
  protagonist: '守灯人阿遥，因愧疚独守海岬旧灯。',
  desire: '再见溺亡的弟弟一次。',
  pressure: '风暴将船队推向灯火制造的幻礁。',
  escalation: ['亡者开始回应她', '活人船队误把幻灯当作航标', '弟弟请求她不要熄灯'],
  irreversibleTurn: '阿遥发现每次点灯都在让新的船员加入亡者。',
  climaxChoice: '她必须亲手熄灯并失去弟弟最后的回声，或让船队撞礁。',
  endingImage: '黎明里冷却的灯芯旁出现第一束自然天光。',
  aftertaste: '告别不是背叛，而是停止让伤痛继续索取。',
  thematicQuestion: '纪念逝者的界限在哪里。',
}

const plan: ShortNovelChapterPlanV1[] = [
  { stableKey: 'chapter-1', order: 0, title: '逆风的灯', purpose: '建立阿遥、幻灯与逼近船队', viewpoint: '阿遥限知', openingPressure: '风暴提前抵达', conflict: '她既盼弟弟回应又必须纠正航标', turn: '海面传来弟弟声音', exitState: '阿遥决定把灯烧得更亮', targetWordCount: 1_667 },
  { stableKey: 'chapter-2', order: 1, title: '礁石上的名字', purpose: '揭示幻灯以新亡者维持', viewpoint: '阿遥限知', openingPressure: '船队改变航向靠近幻礁', conflict: '弟弟阻止她检查灯室账册', turn: '账册出现昨夜新死者名字', exitState: '阿遥拿起熄灯钳走上塔顶', targetWordCount: 1_667 },
  { stableKey: 'chapter-3', order: 2, title: '天亮以前', purpose: '迫使阿遥作出熄灯选择并兑现承诺', viewpoint: '阿遥限知', openingPressure: '头船即将撞礁', conflict: '弟弟以最后一次相见诱她放弃船队', turn: '阿遥承认自己守的是愧疚而非弟弟', exitState: '灯灭船回航，阿遥迎接自然天光', targetWordCount: 1_666 },
]

const review: ShortNovelReviewV1 = {
  version: 1,
  summary: '主线因果闭合，视角一致，开篇承诺在熄灯选择中兑现。',
  strengths: ['三章压力连续升级', '结尾画面回应开场灯火'],
  issues: [],
}

const reviewWithIssue: ShortNovelReviewV1 = {
  version: 1,
  summary: '主线成立，但第一章的离场决定缺少可见动作。',
  strengths: ['压力建立清楚'],
  issues: [{
    stableKey: 'issue-chapter-1-action', severity: 'major', category: 'causality', chapterKeys: ['chapter-1'],
    evidence: '第一章结构卡写道：“离场状态：阿遥决定把灯烧得更亮”', problem: '决定没有通过动作落地，第二章开场会显得跳跃。',
    suggestion: '增加她加油、剪灯芯并锁上灯室门的动作。', status: 'open',
  }],
}

function chapterDraft(chapterKey: string, title: string, marker: string): ShortNovelChapterDraftV1 {
  const paragraph = `${marker}风暴压住海岬，阿遥握紧栏杆，看见灯火在雨幕里一明一灭。她记得自己的选择，也看见远处仍然活着的人。`
  return { version: 1, chapterKey, title, content: Array.from({ length: 36 }, () => paragraph).join('\n') }
}

async function candidateAndAdopt(scope: WorkspaceScope, artifactKind: Parameters<typeof generateShortNovelCandidateV1>[0]['artifactKind'], payload: unknown, options: { chapterKey?: string; issueKey?: string } = {}) {
  const generated = await generateShortNovelCandidateV1({
    scope,
    artifactKind,
    chapterKey: options.chapterKey,
    issueKey: options.issueKey,
    runAI: async () => JSON.stringify(payload),
  })
  expect(generated.snapshot.projection.state).toBe('awaiting_confirmation')
  return adoptShortNovelCandidateV1({ scope, runId: generated.snapshot.run.id, authorPayload: payload as never })
}

async function fourChapterCandidate() {
  const { scope } = await createWorkspace({ name: '短篇预算', description: '', genres: [], targetWordCount: 8000, status: 'drafting' },
    { purpose: 'independent-work', kind: 'novel', novelProfile: 'short', preferredChapterCount: 4 })
  await ensureShortNovelProductionV1(scope)
  await candidateAndAdopt(scope, 'brief', { ...brief, targetWordCount: 8000, chapterCount: 4 })
  await candidateAndAdopt(scope, 'story-design', design)
  const invalid = [...plan, { ...plan[2], stableKey: 'chapter-4', title: '归港', order: 3 }].map(item => ({ ...item, targetWordCount: 1667 }))
  const corrected = invalid.map(item => ({ ...item, targetWordCount: 2000 }))
  const generated = await generateShortNovelCandidateV1({ scope, artifactKind: 'scene-plan', runAI: async () => JSON.stringify(invalid) })
  return { scope, runId: generated.snapshot.run.id, invalid, corrected, generated }
}

async function frozenPlan(invalidBudget = true) {
  const fixture = await fourChapterCandidate()
  const { scope, runId, invalid, corrected, generated: { candidate } } = fixture
  // v4.0.12 froze the author edit before the service checked the budget.
  const authorPayload = invalidBudget ? invalid : corrected
  const body = { version: 1, kind: 'short-novel-adoption-intent', portable: false, candidate,
    authorPayload, authorPayloadHash: await hashCanonicalValue(authorPayload) }
  const intentHash = await hashCanonicalValue(body)
  await createAgentRunCheckpointV1({ scope, runId, resumePayload: { ...body, intentHash } })
  const step = { stepId: 'short:scene-plan', candidateHash: candidate.candidateHash }
  await appendAgentRunEventV1({ scope, runId, type: 'confirmation.recorded', payload: { ...step, decision: 'adopt' } })
  const frozen = await appendAgentRunEventV1({ scope, runId, type: 'adoption.started', payload: { ...step, intentHash } })
  return { ...fixture, frozen, sequence: frozen.projection.lastSequence }
}

describe('R-SHORT2 · 专业短篇独立生产闭环', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterEach(() => db.close())

  it('章节预算偏离目标只提示，保留原计划和目标字数，较短的正文也能单独采纳', async () => {
    const { scope, runId, invalid: belowTarget, corrected } = await fourChapterCandidate()
    const manuscript = await buildShortNovelManuscriptSnapshotV1(scope)
    for (const total of [6668, 7199, 7200, 8800, 8801]) {
      const payload = corrected.map((row, i) => i ? row : { ...row, targetWordCount: total - 6000 })
      expect(() => assertShortNovelPlanTargetsV1(payload, manuscript)).not.toThrow()
      expect(shortNovelPlanBudgetV1(payload, 8000)).toMatchObject({
        total, minimum: 7200, maximum: 8800, withinRecommendation: total >= 7200 && total <= 8800,
      })
    }
    const { snapshot } = await adoptShortNovelCandidateV1({ scope, runId })
    expect(snapshot.projection.state).toBe('completed')
    expect(snapshot.events.filter(e => e.type === 'model.requested')).toHaveLength(1)
    expect(snapshot.events.filter(e => e.type === 'adoption.committed')).toHaveLength(1)
    const planned = await buildShortNovelManuscriptSnapshotV1(scope)
    expect(planned.work.targetWordCount).toBe(8000)
    expect(readShortNovelChapterPlanFormV1(planned)).toEqual(belowTarget)
    const draft = { version: 1, title: belowTarget[0].title, chapterKey: 'chapter-1', content: '灯没有熄。' }
    const adopted = await candidateAndAdopt(scope, 'chapter-draft', draft, { chapterKey: draft.chapterKey })
    expect(adopted.snapshot.projection.state).toBe('completed')
    const written = await buildShortNovelManuscriptSnapshotV1(scope)
    expect(written.chapters[0].contentHtml).toContain(draft.content)
    expect(written.work.targetWordCount).toBe(8000)
    expect((await inspectShortNovelCompletionV1(scope)).ready).toBe(false)
  })

  it('允许短章和超目标预算，仍拒绝无效数字、错误骨架和空正文', async () => {
    const { scope, runId, corrected } = await fourChapterCandidate()
    const plan = corrected.map((row, i) => ({ ...row, targetWordCount: [200, 3000, 3100, 3200][i] }))
    for (const value of [0, -1, 0.1, Number.MAX_SAFE_INTEGER + 1]) {
      await expect(adoptShortNovelCandidateV1({ scope, runId, authorPayload: [{ ...plan[0], targetWordCount: value }, ...plan.slice(1)] }))
        .rejects.toThrow('字数预算')
    }
    await expect(adoptShortNovelCandidateV1({ scope, runId, authorPayload: plan.slice(0, 3) })).rejects.toThrow('骨架')
    const pending = await readShortNovelTaskV1(scope, runId)
    expect(pending.intent).toBeNull()
    expect(pending.snapshot.projection.state).toBe('awaiting_confirmation')
    expect(pending.snapshot.events.some(e => e.type === 'confirmation.recorded')).toBe(false)
    await adoptShortNovelCandidateV1({ scope, runId, authorPayload: plan })
    expect(readShortNovelChapterPlanFormV1(await buildShortNovelManuscriptSnapshotV1(scope))).toEqual(plan)
    expect(() => parseShortNovelChapterDraftV1({ version: 1, title: '未完成', chapterKey: 'chapter-1', content: '  ' })).toThrow('非空文本')
  })

  it('新确认的偏短计划在写入中断后按原意图恢复，不能当旧版错误退回或结束', async () => {
    const { scope, runId } = await fourChapterCandidate()
    const interrupt = () => { throw Error('模拟写入中断') }
    db.shortNovelProductions.hook('updating').subscribe(interrupt)
    try {
      await expect(adoptShortNovelCandidateV1({ scope, runId })).rejects.toThrow('模拟写入中断')
    } finally {
      db.shortNovelProductions.hook('updating').unsubscribe(interrupt)
    }
    const task = await readShortNovelTaskV1(scope, runId)
    expect(task.canResumeAdoption).toBe(true)
    expect(task.invalidPlanBudget).toBeNull()
    await expect(closeShortNovelTaskV1(scope, runId)).rejects.toThrow('采纳意图')
    await expect(returnShortNovelPlanToEditingV1(scope, runId, task.snapshot.projection.lastSequence)).rejects.toThrow()
    const { snapshot } = await resumeShortNovelAdoptionV1(scope, runId)
    expect(snapshot.projection.state).toBe('completed')
    expect(snapshot.events.filter(e => e.type === 'model.requested')).toHaveLength(1)
    expect(snapshot.events.filter(e => e.type === 'adoption.committed')).toHaveLength(1)
  })

  it('旧版冻结的计划须经作者重新查看，允许原样确认', async () => {
    const { scope, runId, sequence, invalid: original } = await frozenPlan()
    await expect(adoptShortNovelCandidateV1({ scope, runId })).rejects.toThrow('预算')
    await returnShortNovelPlanToEditingV1(scope, runId, sequence)
    await adoptShortNovelCandidateV1({ scope, runId, authorPayload: original })
    expect(readShortNovelChapterPlanFormV1(await buildShortNovelManuscriptSnapshotV1(scope))).toEqual(original)
  })

  it('旧版跑到采纳才拒绝的错误预算可退回修改，保留旧证据并要求再次显式确认', async () => {
    const { scope, runId, corrected, frozen, sequence, generated } = await frozenPlan()
    const before = await buildShortNovelManuscriptSnapshotV1(scope)
    const original = await db.agentRunCheckpoints.where('runId').equals(runId).toArray()
    expect(await listShortNovelTasksV1(scope)).toMatchObject([{ id: runId, canResumeAdoption: false, invalidPlanBudget: { total: 6668 } }])
    await expect(resumeShortNovelAdoptionV1(scope, runId)).rejects.toThrow('预算')
    await expect(returnShortNovelPlanToEditingV1(scope, runId, sequence - 1)).rejects.toThrow('已经推进')
    await returnShortNovelPlanToEditingV1(scope, runId, sequence)
    const pending = await readPendingShortNovelCandidateV1({ scope })
    expect(pending?.candidate).toEqual(generated.candidate)
    expect(pending?.snapshot.events.slice(0, sequence)).toEqual(frozen.events)
    expect(pending?.snapshot.projection.steps['short:scene-plan'].confirmation).toBeUndefined()
    expect((await db.agentRunCheckpoints.where('runId').equals(runId).toArray()).slice(0, original.length)).toEqual(original)
    expect((await buildShortNovelManuscriptSnapshotV1(scope)).manuscriptHash).toBe(before.manuscriptHash)
    await expect(resumeShortNovelAdoptionV1(scope, runId)).rejects.toThrow('尚未记录')
    await expect(returnShortNovelPlanToEditingV1(scope, runId, sequence)).rejects.toThrow('已经推进')
    const { snapshot } = await adoptShortNovelCandidateV1({ scope, runId, authorPayload: corrected })
    expect(snapshot.projection.state).toBe('completed')
    expect(snapshot.events.filter(e => e.type === 'model.requested')).toHaveLength(1)
    expect(snapshot.events.filter(e => e.type === 'adoption.committed')).toHaveLength(1)
    expect((await buildShortNovelManuscriptSnapshotV1(scope)).chapters.every(ch => ch.summary.includes('字数预算：2000'))).toBe(true)
    await expect(closeShortNovelTaskV1(scope, runId)).rejects.toThrow()
    const projectId = await importProjectJSON(await exportProjectJSON(scope.projectId))
    const restored = await db.works.where('projectId').equals(projectId).first()
    const restoredScope = { projectId, workId: restored!.id!, worldId: restored!.worldId }
    expect((await buildShortNovelManuscriptSnapshotV1(restoredScope)).chapters.map(c => c.summary))
      .toEqual((await buildShortNovelManuscriptSnapshotV1(scope)).chapters.map(c => c.summary))
  })

  it('退回预算时新检查点保存失败，整笔回滚至原确认记录', async () => {
    const { scope, runId, frozen, sequence } = await frozenPlan()
    const fail = () => { throw new Error('测试写入中断') }
    db.agentRunCheckpoints.hook('creating').subscribe(fail)
    try {
      await expect(returnShortNovelPlanToEditingV1(scope, runId, sequence)).rejects.toThrow('测试写入中断')
    } finally {
      db.agentRunCheckpoints.hook('creating').unsubscribe(fail)
    }
    const task = await readShortNovelTaskV1(scope, runId)
    expect(task.snapshot.events).toEqual(frozen.events)
    expect(task.invalidPlanBudget?.total).toBe(6668)
  })

  it('旧版无效预算允许显式结束，拒绝越权或并发关闭，不改作品', async () => {
    const { scope, runId, sequence } = await frozenPlan()
    const before = await buildShortNovelManuscriptSnapshotV1(scope)
    const other = await seedCurrentWorkspace('另一短篇', { targetWordCount: 8000, novelProfile: 'short' })
    await expect(returnShortNovelPlanToEditingV1(other.scope, runId, sequence)).rejects.toThrow()
    await expect(closeShortNovelTaskV1(scope, runId, { expectedLastSequence: sequence - 1 })).rejects.toThrow('已经推进')
    const closed = await closeShortNovelTaskV1(scope, runId, { expectedLastSequence: sequence })
    expect(closed.projection.state).toBe('cancelled')
    await expect(adoptShortNovelCandidateV1({ scope, runId })).rejects.toThrow()
    expect((await readShortNovelTaskV1(scope, runId)).intent).toBeTruthy()
    expect((await buildShortNovelManuscriptSnapshotV1(scope)).manuscriptHash).toBe(before.manuscriptHash)
    expect(await listShortNovelTasksV1(scope)).toEqual([])
  })

  it('合法作者预算即使原模型预算无效也只能继续采纳，过期任务不能退回或结束', async () => {
    const valid = await frozenPlan(false)
    await expect(returnShortNovelPlanToEditingV1(valid.scope, valid.runId, valid.sequence)).rejects.toThrow()
    await expect(closeShortNovelTaskV1(valid.scope, valid.runId)).rejects.toThrow('采纳意图')
    expect((await resumeShortNovelAdoptionV1(valid.scope, valid.runId)).snapshot.projection.state).toBe('completed')
    const { scope, runId, sequence } = await frozenPlan()
    await db.works.update(scope.workId, { description: '已修改' })
    await expect(returnShortNovelPlanToEditingV1(scope, runId, sequence)).rejects.toThrow()
    await expect(closeShortNovelTaskV1(scope, runId)).rejects.toThrow('采纳意图')
    expect((await readShortNovelTaskV1(scope, runId)).snapshot.projection.lastSequence).toBe(sequence)
  })

  // This integration journey produces six stages, publishes twice and round-trips
  // three backups. Keep its bound separate from the 5s unit-test default so
  // coverage instrumentation and concurrent CI do not abort valid transactions.
  it('六个阶段使用独立 Skill、闭集 schema 与作者确认写回', async () => {
    const ids = ['short.intent-brief', 'short.story-design', 'short.scene-plan', 'short.chapter-draft', 'short.continuity-review', 'short.targeted-rewrite']
    expect(ids.map(id => getAgentSkillV1(id).executionMode)).toEqual([
      'short-intent-brief', 'short-story-design', 'short-scene-plan', 'short-chapter-draft', 'short-continuity-review', 'short-targeted-rewrite',
    ])
    expect(ids.map(id => getAgentSkillV1(id).promptVersion)).toEqual([
      'short-intent-brief-v2', 'short-story-design-v2', 'short-scene-plan-v3', 'short-chapter-draft-v4', 'short-continuity-review-v3', 'short-targeted-rewrite-v2',
    ])
    expect(() => parseShortNovelBriefV1({ ...brief, hiddenInstruction: '越权' })).toThrow('字段不在允许闭集')
    expect(() => parseShortNovelReviewV1({ ...review, issues: [{ stableKey: 'issue-1', severity: 'critical', category: 'causality', chapterKeys: ['chapter-1'], evidence: '无证据', problem: '问题', suggestion: '建议', status: 'resolved' }] })).toThrow('只能以 open 状态')

    const created = await seedCurrentWorkspace('风暴灯', { targetWordCount: 5_000, novelProfile: 'short' })
    const root = await ensureShortNovelProductionV1(created.scope)
    expect(root).toMatchObject({ phase: 'intent', revision: 1, brief: null })
    expect(await db.shortNovelProductions.where('workId').equals(created.scope.workId).count()).toBe(1)
    expect((await buildShortNovelManuscriptSnapshotV1(created.scope)).chapters).toHaveLength(3)

    await candidateAndAdopt(created.scope, 'brief', brief)
    expect(await ensureShortNovelProductionV1(created.scope)).toMatchObject({ phase: 'design', revision: 2, brief })
    await candidateAndAdopt(created.scope, 'story-design', design)
    await candidateAndAdopt(created.scope, 'scene-plan', plan)

    for (const item of plan) {
      await candidateAndAdopt(created.scope, 'chapter-draft', chapterDraft(item.stableKey, item.title, item.stableKey), { chapterKey: item.stableKey })
    }
    expect((await inspectShortNovelCompletionV1(created.scope)).blockers).toContain('当前手稿尚未完成有效的全篇审校')

    await candidateAndAdopt(created.scope, 'continuity-review', reviewWithIssue)
    await candidateAndAdopt(created.scope, 'targeted-rewrite', chapterDraft('chapter-1', '逆风的灯', '她剪短灯芯并锁门'), { chapterKey: 'chapter-1', issueKey: 'issue-chapter-1-action' })
    await candidateAndAdopt(created.scope, 'continuity-review', review)
    const ready = await inspectShortNovelCompletionV1(created.scope)
    expect(ready.ready).toBe(true)
    expect(ready.wordCount).toBeGreaterThanOrEqual(5_000)
    expect(ready.wordCount).toBeLessThanOrEqual(25_000)

    const beforePublish = await ensureShortNovelProductionV1(created.scope)
    const auth = {
      ...await prepareMcpGrant('workspace-author', created.scope.projectId),
      expiresAt: Date.now() + 60_000, signal: new AbortController().signal,
    }
    const owner = await readAuthorizedWorkspace(auth)
    const preview = await previewMcpShortNovelRelease(owner)
    expect(preview).toMatchObject({ ready: true, productionRevision: beforePublish.revision, manuscriptHash: ready.manuscriptHash })
    await expect(publishMcpShortNovel(owner, auth, {
      requestKey: 'short-novel-publish-conflict', previewHash: '0'.repeat(64),
    })).rejects.toMatchObject({ state: 'conflict' })
    let guards = 0
    await expect(publishShortNovelReleaseV1({
      scope: created.scope, expectedRevision: beforePublish.revision,
      assertCommitAuthority: async () => {
        await db.projects.get(created.scope.projectId)
        if (++guards === 2) throw new Error('Publication authority revoked')
      },
    })).rejects.toThrow('Publication authority revoked')
    expect(await db.creationReleases.where('workId').equals(created.scope.workId).count()).toBe(0)
    const receipt = await publishMcpShortNovel(owner, auth, { requestKey: 'short-novel-publish-verified', previewHash: preview.previewHash })
    const storedRelease = (await db.creationReleases.get(receipt.releaseId!))!
    const release = { ...storedRelease, id: receipt.releaseId! }
    expect(release.contentHash).toBe(receipt.releaseHash)
    const manifest = await readShortNovelReleaseManifestV1(created.scope, release.id)
    const originalJson = release.manifestJson
    expect(manifest.chapters).toHaveLength(3)
    expect(renderShortNovelReleaseMarkdownV1(manifest)).toContain('# 风暴灯')

    const complete = await ensureShortNovelProductionV1(created.scope)
    await reopenShortNovelProductionV1({ scope: created.scope, expectedRevision: complete.revision })
    expect((await db.works.get(created.scope.workId))?.status).toBe('drafting')
    const reopened = await ensureShortNovelProductionV1(created.scope)
    await candidateAndAdopt(created.scope, 'chapter-draft', chapterDraft('chapter-1', '逆风的灯（修订）', '新版'), { chapterKey: 'chapter-1' })
    expect((await ensureShortNovelProductionV1(created.scope)).revision).toBe(reopened.revision + 1)
    expect((await db.creationReleases.get(release.id))?.manifestJson).toBe(originalJson)
    expect((await readShortNovelReleaseManifestV1(created.scope, release.id)).chapters[0].title).toBe('逆风的灯')
    await candidateAndAdopt(created.scope, 'continuity-review', review)
    const revised = await ensureShortNovelProductionV1(created.scope)
    const secondRelease = await publishShortNovelReleaseV1({ scope: created.scope, expectedRevision: revised.revision })
    expect(secondRelease).toMatchObject({ version: 2, parentReleaseId: release.id })

    const backup = await exportProjectJSON(created.scope.projectId)
    expect(backup.shortNovelProductions).toHaveLength(1)
    expect(backup.creationReleases).toHaveLength(2)
    const importedProjectId = await importProjectJSON(structuredClone(backup))
    const importedReleases = await db.creationReleases.where('projectId').equals(importedProjectId).sortBy('version')
    const corrupt = structuredClone(backup)
    corrupt.creationReleases[0].contentHash = '0'.repeat(64)
    const countRows = () => Promise.all(db.tables.map(table => table.count()))
    const before = await countRows()
    await expect(importProjectJSON(corrupt)).rejects.toThrow('manifest 身份或 hash 校验失败')
    expect(await countRows()).toEqual(before)

    const importedRelease = importedReleases[0]
    const importedWork = await db.works.where('projectId').equals(importedProjectId).first()
    const importedWorld = await db.worlds.where('projectId').equals(importedProjectId).first()
    expect(importedReleases).toHaveLength(2)
    expect(importedReleases[1].parentReleaseId).toBe(importedReleases[0].id)
    expect((await db.shortNovelProductions.where('projectId').equals(importedProjectId).first())?.currentReleaseId).toBe(importedReleases[1].id)
    expect(await readShortNovelReleaseManifestV1({ projectId: importedProjectId, worldId: importedWorld!.id!, workId: importedWork!.id! }, importedRelease!.id!)).toMatchObject({ manuscriptHash: manifest.manuscriptHash })
    await switchNovelProfile({projectId:created.scope.projectId,workId:created.scope.workId,profile:'long',targetWordCount:100000})
    const expanded = await exportProjectJSON(created.scope.projectId)
    const restoredExpandedId = await importProjectJSON(structuredClone(expanded))
    expect((await db.works.where('projectId').equals(restoredExpandedId).first())?.novelProfile).toBe('long')
    expect(await db.creationReleases.where('projectId').equals(restoredExpandedId).count()).toBe(2)
    expect((await db.creationReleases.get(release.id))?.manifestJson).toBe(originalJson)
    const invalidExpanded = structuredClone(expanded)
    delete (invalidExpanded.shortNovelProductions![0] as any).expandedFromShort
    await expect(importProjectJSON(invalidExpanded)).rejects.toThrow('ShortNovelProduction')

  }, 20_000)

  it('把数字类型与英文枚举写入 provider 可执行协议，不依赖模型自行猜测合同', () => {
    const [system, objective] = buildShortNovelPromptV1({
      kind: 'brief',
      context: '目标字数：5000\n章节数：3',
      authorInstruction: '',
    })
    expect(system.content).toContain('version 的字段必须使用 JSON 数字 1')
    expect(system.content).toContain('英文枚举标识必须逐字照抄')
    expect(system.content).toContain('人名、身份、关系、地点、引爆事件、期限、核心两难与禁区必须保留')
    expect(system.content).toContain('不能另起一个故事')
    expect(objective.content).toContain('first-person、third-limited、third-omniscient')
    expect(objective.content).toContain('past、present')
    expect(objective.content).toContain('targetWordCount 和 chapterCount 必须是 JSON 数字')
    expect(objective.content).toContain('premise 必须忠实压缩当前 Work 简介')
    expect(objective.content).toContain('明确禁区必须进入 forbidden')

    const [, planObjective] = buildShortNovelPromptV1({
      kind: 'scene-plan',
      context: '目标字数：8000\n章节数：4',
      planTarget: { words: 8000, chapters: 4 },
      authorInstruction: '',
    })
    expect(planObjective.content).toContain('"targetWordCount":2000')
    expect(planObjective.content).not.toContain('1667')
    expect(planObjective.content).toContain('数组元素没有 version 字段')
    expect(planObjective.content).toContain('{"stableKey":"chapter-1","order":0')
    expect(planObjective.content).toContain('targetWordCount 使用 JSON 数字')

    const [, draftObjective] = buildShortNovelPromptV1({
      kind: 'chapter-draft',
      context: 'chapter-1 字数预算：1250\nchapter-2 揭示幕后真相',
      authorInstruction: '',
      chapterKey: 'chapter-1',
    })
    expect(draftObjective.content).toContain('后续章节卡属于幕后规划')
    expect(draftObjective.content).toContain('禁止把后章 turn、真相或高潮结论提前写入')
    expect(draftObjective.content).toContain('字数预算”的 90%～110%')
    expect(draftObjective.content).toContain('同一线索、疑问或决定不要换句话重复')
    expect(draftObjective.content).toContain('段落换行编码为\\n\\n')
    expect(draftObjective.content).toContain('中文引号“”')

    const [, reviewObjective] = buildShortNovelPromptV1({
      kind: 'continuity-review',
      context: '三章正文',
      authorInstruction: '',
    })
    expect(reviewObjective.content).toContain('{"version":1,"summary":"非空总结"')
    expect(reviewObjective.content).toContain('{"stableKey":"issue-1","severity":"major"')
    expect(reviewObjective.content).toContain('逐字存在于 chapterKeys 对应正文或结构卡')
    expect(reviewObjective.content).toContain('绝对不要增加 title、location、line、priority、confidence 或 reasoning')
  })

  it('拒绝引用正文中不存在句子的审校问题，并让 Markdown 恢复段落空行', () => {
    const chapters = [{
      stableKey: 'chapter-1', order: 0, title: '潮位阈值', summary: '时间跨度为十年。',
      contentHtml: '<p>潮水替她迟到了十年。</p><p>我按下确认键。</p>', wordCount: 18, contentHash: 'hash',
    }]
    expect(() => assertShortNovelReviewEvidenceV1({
      ...review,
      issues: [{
        stableKey: 'issue-hallucinated', severity: 'minor', category: 'continuity', chapterKeys: ['chapter-1'],
        evidence: '第三章正文写道：“两年后才读取缓存”', problem: '时间线冲突。', suggestion: '改成十年。', status: 'open',
      }],
    }, chapters)).toThrow('证据引文不在目标章节')

    expect(renderShortNovelReleaseMarkdownV1({
      schema: 'storyforge.short-novel-release', version: 1, productKind: 'short-novel',
      work: { code: 'short-demo', title: '段落样例', description: '', genres: [], targetWordCount: 5_000 },
      production: { revision: 1, brief, storyDesign: design, review, reviewedManuscriptHash: 'manuscript' },
      chapters, manuscriptHash: 'manuscript', createdAt: 1,
    })).toContain('潮水替她迟到了十年。\n\n我按下确认键。')
  })

  it('安全兼容单一 JSON 的 provider 包装与正文原始换行，但拒绝歧义输出', () => {
    expect(parseShortNovelModelJsonV1(`以下是候选：\n\`\`\`json\n${JSON.stringify(brief)}\n\`\`\``)).toEqual(brief)
    expect(parseShortNovelModelJsonV1('{"version":1,"chapterKey":"chapter-1","title":"第一章","content":"第一段\n\n第二段"}')).toEqual({
      version: 1,
      chapterKey: 'chapter-1',
      title: '第一章',
      content: '第一段\n\n第二段',
    })
    expect(parseShortNovelModelJsonV1('{"version":1,"chapterKey":"chapter-1","title":"第一章","content":"她说："现在出发"。\n风更大了。"}')).toMatchObject({
      content: '她说："现在出发"。\n风更大了。',
    })
    expect(() => parseShortNovelModelJsonV1('{"version":1}\n{"version":1}')).toThrow('唯一 JSON')
    expect(() => parseShortNovelModelJsonV1('{"version":1')).toThrow('唯一 JSON')
  })

  it('手稿变化后拒绝 stale 候选，且不能跨 Work 采纳', async () => {
    const first = await seedCurrentWorkspace('第一篇', { targetWordCount: 5_000, novelProfile: 'short' })
    const generated = await generateShortNovelCandidateV1({ scope: first.scope, artifactKind: 'brief', runAI: async () => JSON.stringify(brief) })
    await db.works.update(first.scope.workId, { description: '作者已修改故事前提', updatedAt: Date.now() })
    await expect(adoptShortNovelCandidateV1({ scope: first.scope, runId: generated.snapshot.run.id })).rejects.toThrow('手稿已变化')
    expect((await ensureShortNovelProductionV1(first.scope)).brief).toBeNull()

    const second = await seedCurrentWorkspace('第二篇', { targetWordCount: 5_000, novelProfile: 'short' })
    await expect(adoptShortNovelCandidateV1({ scope: second.scope, runId: generated.snapshot.run.id })).rejects.toThrow()
    expect((await ensureShortNovelProductionV1(second.scope)).brief).toBeNull()
  })

  it('缺失作品归属的伪造发布在导入前被拒绝', async () => {
    const created = await seedCurrentWorkspace('损坏发布样例', { targetWordCount: 5_000, novelProfile: 'short' })
    const backup = await exportProjectJSON(created.scope.projectId)
    backup.creationReleases.push({
      _exportId: 0,
      _worldExportId: 0,
      _workExportId: 0,
      _parentExportId: null,
      productKind: 'short-novel',
      version: 1,
      label: '伪造发布',
      sourceRevision: 1,
      manifestJson: JSON.stringify({ schema: 'storyforge.short-novel-release', version: 1, productKind: 'short-novel', work: { code: backup.works[0].code } }),
      contentHash: '0'.repeat(64),
      createdAt: 1,
    })
    const before = await db.projects.count()
    await expect(importProjectJSON(backup)).rejects.toThrow('creationReleases[0]: creationReleases owner 缺失或越界')
    expect(await db.projects.count()).toBe(before)
  })
  it('错误模型目标会终结运行，作者可关闭待处理候选且不能绕过候选确认', async () => {
    const {scope}=await seedCurrentWorkspace('失败恢复',{targetWordCount:5000,novelProfile:'short'})
    await expect(generateShortNovelCandidateV1({scope,artifactKind:'brief',runAI:async()=>JSON.stringify({...brief,chapterCount:4})})).rejects.toThrow('骨架一致')
    expect((await db.agentRuns.where('workId').equals(scope.workId).first())?.status).toBe('failed')
    expect(await listShortNovelTasksV1(scope)).toHaveLength(0)
    const generated=await generateShortNovelCandidateV1({scope,artifactKind:'brief',runAI:async()=>JSON.stringify(brief)})
    await expect(resumeShortNovelAdoptionV1(scope,generated.snapshot.run.id)).rejects.toThrow('采纳意图')
    await expect(switchNovelProfile({projectId:scope.projectId,workId:scope.workId,profile:'long',targetWordCount:100000})).rejects.toThrow('待处理短篇任务')
    await closeShortNovelTaskV1(scope,generated.snapshot.run.id)
    expect(await listShortNovelTasksV1(scope)).toHaveLength(0)
    expect((await ensureShortNovelProductionV1(scope)).brief).toBeNull()
  })

  it('rolls back the formal short-novel candidate when its authority is revoked in the write transaction', async () => {
    const { scope } = await seedCurrentWorkspace('确认短篇候选', { targetWordCount: 5000, novelProfile: 'short' })
    const generated = await generateShortNovelCandidateV1({ scope, artifactKind: 'brief', runAI: async () => JSON.stringify(brief) })
    let checks = 0
    await expect(adoptShortNovelCandidateV1({
      scope, runId: generated.snapshot.run.id, expectedCandidateHash: generated.candidate.candidateHash,
      assertCommitAuthority: async () => {},
      assertAuthorDraftUnchanged: async () => { if (++checks === 2) throw Error('author revoked before commit') },
    })).rejects.toThrow('author revoked before commit')
    expect(checks).toBe(2)
    expect((await ensureShortNovelProductionV1(scope)).brief).toBeNull()
    const recovery = await resumeShortNovelAdoptionV1(scope, generated.snapshot.run.id)
    expect(recovery.snapshot.projection.state).toBe('completed')
    expect((await ensureShortNovelProductionV1(scope)).brief).toEqual(brief)
  })

  it('未确认和过期章卡阻止生成，修改设计保留正文，人工 Brief 也校验章数', async () => {
    const {scope}=await seedCurrentWorkspace('章卡依赖',{targetWordCount:5000,novelProfile:'short'})
    await expect(confirmShortNovelBriefV1({scope,expectedRevision:1,brief:{...brief,chapterCount:4}})).rejects.toThrow('章节')
    await candidateAndAdopt(scope,'brief',brief)
    await candidateAndAdopt(scope,'story-design',design)
    let called=false
    await expect(generateShortNovelCandidateV1({scope,artifactKind:'chapter-draft',chapterKey:'chapter-1',runAI:async()=>{called=true;return '{}'}})).rejects.toThrow('章节卡')
    expect(called).toBe(false)
    await candidateAndAdopt(scope,'scene-plan',plan)
    await candidateAndAdopt(scope,'chapter-draft',chapterDraft('chapter-1','改了标题','原正文'),{chapterKey:'chapter-1'})
    await assertShortNovelPlanV1(scope)
    expect((await db.works.get(scope.workId))?.currentWordCount).toBeGreaterThan(0)
    const before=await buildShortNovelManuscriptSnapshotV1(scope)
    const root=await ensureShortNovelProductionV1(scope)
    await confirmShortNovelStoryDesignV1({scope,expectedRevision:root.revision,storyDesign:{...design,desire:'修订后的欲望'}})
    await expect(assertShortNovelPlanV1(scope)).rejects.toThrow('章节卡')
    expect((await buildShortNovelManuscriptSnapshotV1(scope)).chapters[0].contentHtml).toBe(before.chapters[0].contentHtml)
    expect((await inspectShortNovelCompletionV1(scope)).blockers).toContain('章节卡尚未确认或已失效')
  })

  it('作者未确认表单与候选修改随 Work 备份往返，不写入正式 Brief', async () => {
    const {scope}=await seedCurrentWorkspace('草稿恢复',{targetWordCount:5000,novelProfile:'short'})
    const other=await seedCurrentWorkspace('另一个作品',{targetWordCount:5000,novelProfile:'short'})
    await saveShortAuthorDraft(scope,'brief:r1','未确认想法')
    await saveShortAuthorDraft(scope,'candidate:stable-hash:1','作者编辑的候选')
    expect(await readShortAuthorDraft(other.scope,'brief:r1')).toBeNull()
    const importedId=await importProjectJSON(await exportProjectJSON(scope.projectId))
    const work=(await db.works.where('projectId').equals(importedId).first())!
    const restored={projectId:importedId,worldId:work.worldId,workId:work.id!}
    expect(await readShortAuthorDraft(restored,'brief:r1')).toBe('未确认想法')
    expect(await readShortAuthorDraft(restored,'candidate:stable-hash:1')).toBe('作者编辑的候选')
    expect((await ensureShortNovelProductionV1(restored)).brief).toBeNull()
  })

})
