import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  adoptGenerationNodeOutput,
  runGenerationNode,
} from '../../src/lib/generation/generation-node'
import {
  parseStorylineProgressCandidateDraftV1,
  prepareStorylineProgressCopilotV1,
} from '../../src/lib/agent/storyline-progress-copilot'
import { db } from '../../src/lib/db/schema'
import type { ChatMessage, Project, WorkspaceScope } from '../../src/lib/types'
import { stringifyStages } from '../../src/lib/types'
import { selectAgentSkillIdV1 } from '../../src/lib/agent/workflow-catalog'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { createMasterAgentPlan, masterTaskInstructionLocaleV1 } from '../../src/lib/agent/orchestrator'
import { parseMasterAgentPlanV1 } from '../../src/lib/agent/run/master-durable'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { assertCurrentStorylineInstructionLanguageV1, captureStorylineInstructionLanguageV1 } from '../../src/i18n/storyline-generation'
import { changeLanguage, setLang } from '../../src/i18n'
import { buildStorylineProgressPrompt } from '../../src/lib/storyline/storyline-progress'

async function workspace(): Promise<{ project: Project; scope: WorkspaceScope; chapterId: number; arcId: number }> {
  const now = Date.now()
  const createdWorkspaceV1 = await seedCurrentWorkspace('故事线映射测试')
  const { projectId, worldId, workId } = createdWorkspaceV1.scope
  const volumeId = await db.outlineNodes.add({
    projectId,
    workId,
    parentId: null,
    type: 'volume',
    title: '卷一',
    summary: '',
    order: 0,
    createdAt: now,
    updatedAt: now,
  } as any) as number
  const nodeId = await db.outlineNodes.add({
    projectId,
    workId,
    parentId: volumeId,
    type: 'chapter',
    title: '交付',
    summary: '钥匙交付',
    order: 0,
    createdAt: now,
    updatedAt: now,
  } as any) as number
  const chapterId = await db.chapters.add({
    projectId,
    workId,
    outlineNodeId: nodeId,
    title: '交付',
    content: '<p>林飞交出了青铜钥匙。</p>',
    wordCount: 12,
    status: 'draft',
    order: 0,
    notes: '',
    createdAt: now,
    updatedAt: now,
  } as any) as number
  const arcId = await db.storyArcs.add({
    projectId,
    workId,
    name: '寻钥主线',
    type: 'main',
    stages: stringifyStages([{
      id: 'hand-over',
      title: '交付',
      description: '交出钥匙',
      keyEvents: ['交出钥匙'],
    }]),
    description: '寻找钥匙并完成交付。',
    createdAt: now,
    updatedAt: now,
  } as any) as number
  const project = await db.projects.get(projectId)
  if (!project) throw new Error('测试项目创建失败')
  return { project, scope: { projectId, worldId, workId }, chapterId, arcId }
}

function draft(arcId: number): string {
  return JSON.stringify({
    progress: [{
      arcId,
      currentStageId: 'hand-over',
      status: 'active',
      progressNote: '青铜钥匙已经完成交付。',
      involvedEntities: ['林飞', '青铜钥匙'],
      quote: '交出了青铜钥匙',
    }],
    crossings: [],
    newArcs: [],
  })
}

describe.sequential('R-HARNESS40 · 故事线进度映射 Skill', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  afterEach(() => db.close())

  it('freezes native instructions in the actual plan and keeps author evidence through a later UI switch', async () => {
    vi.stubEnv('DEV', true)
    window.history.replaceState(null, '', '/?i18nPreview=1')
    vi.stubGlobal('fetch', vi.fn(() => { throw Error('NO_NETWORK_IN_STORYLINE_LOCALE_TEST') }))
    try {
      const { project, scope, chapterId, arcId } = await workspace()
      const request = `Map chapter ID=${chapterId}; keep the author's original quotations. 作者补充保持原样。`
      const plan = await createMasterAgentPlan({ projectId: project.id!, scope, worldGroupId: null, request, instructionLocale: 'en',
        pinnedTask: { agentId: 'outline', skillId: 'outline.storyline-progress', instruction: request, storylineProgressChapterId: chapterId } })
      const restored = parseMasterAgentPlanV1(JSON.parse(JSON.stringify(plan))), language = restored.tasks[0].storylineInstructionLanguage!
      expect(language.locale).toBe('en')
      expect(masterTaskInstructionLocaleV1(restored.tasks[0])).toBe('en')
      await assertCurrentStorylineInstructionLanguageV1(language)
      const wire = JSON.parse(draft(arcId))
      wire.progress[0].progressNote = 'The bronze key was handed over.'
      const runAI = vi.fn(async (_messages: ChatMessage[]) => JSON.stringify(wire))
      const before = await db.works.get(scope.workId!)
      const prepared = await prepareStorylineProgressCopilotV1({ projectId: project.id!, scope, worldGroupId: null, chapterId,
        authorRequest: request, instructionLanguage: language }, { runAI })
      expect(prepared.prepared.messages[0].content).not.toMatch(/\p{Script=Han}/u)
      expect(prepared.prepared.messages[1].content).toContain(request)
      expect(prepared.prepared.messages[1].content).toContain('林飞交出了青铜钥匙。')
      expect(prepared.input.inputGuidance).not.toMatch(/\p{Script=Han}/u)
      expect(prepared.prepared.messages.map(m => m.content).join('\n')).not.toContain('【作者要求】')
      expect(await changeLanguage('fr')).toBe(true)
      const generated = await runGenerationNode(prepared.node, prepared.prepared)
      expect(generated.gate?.status).toBe('pass')
      expect(runAI).toHaveBeenCalledOnce()
      expect(runAI.mock.calls[0][0][0].content).toBe(prepared.prepared.messages[0].content)
      expect(generated.output.progress[0].evidenceQuote).toBe('交出了青铜钥匙')
      expect(await db.works.get(scope.workId!)).toEqual(before)
      expect(await db.storylineProgress.count()).toBe(0)
      const bad = structuredClone(restored)
      bad.tasks[0].storylineInstructionLanguage = { ...language, locale: 'unsupported' as typeof language.locale }
      expect(() => parseMasterAgentPlanV1(bad)).toThrow()
      bad.tasks[0] = { ...restored.tasks[0], agentId: 'character', skillId: 'character.create' }
      expect(() => parseMasterAgentPlanV1(bad)).toThrow()
      const legacy = structuredClone(restored)
      delete legacy.tasks[0].storylineInstructionLanguage
      expect(masterTaskInstructionLocaleV1(parseMasterAgentPlanV1(legacy).tasks[0])).toBeUndefined()
      const unused = vi.fn(async () => JSON.stringify(wire))
      await expect(prepareStorylineProgressCopilotV1({ projectId: project.id!, scope, worldGroupId: null, chapterId,
        authorRequest: request, instructionLanguage: { ...language, resourceVersion: '0'.repeat(64) } }, { runAI: unused })).rejects.toThrow()
      expect(unused).not.toHaveBeenCalled()
      expect(fetch).not.toHaveBeenCalled()
    } finally {
      setLang('zh-CN')
      vi.unstubAllGlobals()
      vi.unstubAllEnvs()
    }
  })

  it('localizes both evidence protocol branches without changing their IDs, author text or legacy bytes', async () => {
    await prepareProjectCopyLocale('en')
    const language = await captureStorylineInstructionLanguageV1('en')
    expect(language.resourceVersion).toMatch(/^[a-f0-9]{64}$/)
    const args = { chapterTitle: 'Hand-over', chapterContent: 'Lin handed over the key. 作者原文', arcs: [] }
    for (const evidenceAnchors of [undefined, [{ anchorId: 'A1', quote: 'Lin handed over the key.' }]]) {
      const original = structuredClone({ ...args, evidenceAnchors })
      const result = buildStorylineProgressPrompt({ ...original, instructionLocale: 'en' })
      expect(result[0].content).not.toMatch(/\p{Script=Han}/u)
      expect(result[0].content).toContain(evidenceAnchors ? 'anchorId' : 'quote')
      expect(result[1].content).toContain(args.chapterContent)
      expect(buildStorylineProgressPrompt(original)[0].content).toContain('你是小说故事线映射器')
      expect(original).toEqual({ ...args, evidenceAnchors })
    }
  })

  it('通过正式上下文装配、严格逐字证据 gate，并在确认后经 adopt 写入', async () => {
    const { project, scope, chapterId, arcId } = await workspace()
    const runAI = vi.fn(async () => draft(arcId))
    const prepared = await prepareStorylineProgressCopilotV1({
      projectId: project.id!,
      scope,
      worldGroupId: null,
      chapterId,
      authorRequest: `映射章节 ID=${chapterId}`,
    }, { runAI })
    expect(prepared.contextSources).toEqual(expect.arrayContaining(['storyArcs', 'chapterContent']))
    const generated = await runGenerationNode(prepared.node, prepared.prepared)
    expect(generated.gate?.status).toBe('pass')
    expect(await db.storylineProgress.count()).toBe(0)

    const adopted = await adoptGenerationNodeOutput(prepared.node, generated.output)
    expect(adopted.adopted).toBe(true)
    expect(runAI).toHaveBeenCalledOnce()
    expect(await db.storylineProgress.count()).toBe(1)
    expect(await db.storylineProgress.toCollection().first()).toMatchObject({
      arcId,
      status: 'active',
      progressNote: '青铜钥匙已经完成交付。',
      lastActiveChapterId: chapterId,
    })
  })

  it('章节映射请求稳定路由到 storyline-progress Skill，而普通故事线规划仍路由 story-arcs', () => {
    expect(selectAgentSkillIdV1('outline', '映射本章如何推进故事线进度')).toBe('outline.storyline-progress')
    expect(selectAgentSkillIdV1('outline', '生成一条主线故事线')).toBe('outline.story-arcs')
  })

  it('durable 快照只保存正文 hash 和动态投影版本，不复制正文或进度全文', async () => {
    const { project, scope, chapterId, arcId } = await workspace()
    const now = Date.now()
    await db.storylineProgress.add({
      projectId: project.id!,
      workId: scope.workId,
      arcId,
      currentStageId: 'hand-over',
      status: 'active',
      progressNote: '不应进入 durable 快照的进度全文',
      lastActiveChapterId: chapterId,
      lastActiveChapterTitle: '交付',
      involvedEntities: JSON.stringify(['林飞']),
      evidenceQuote: '不应进入 durable 快照的证据全文',
      createdAt: now,
      updatedAt: now,
    } as any)
    const prepared = await prepareStorylineProgressCopilotV1({
      projectId: project.id!,
      scope,
      worldGroupId: null,
      chapterId,
      authorRequest: `映射章节 ID=${chapterId}`,
    }, { runAI: async () => draft(arcId) })

    const durableSnapshot = JSON.stringify(prepared.snapshot)
    expect(durableSnapshot).toContain('chapterContentHash')
    expect(durableSnapshot).not.toContain('林飞交出了青铜钥匙')
    expect(durableSnapshot).not.toContain('不应进入 durable 快照的进度全文')
    expect(durableSnapshot).not.toContain('不应进入 durable 快照的证据全文')
  })

  it('恢复 durable 候选只接受当前 canonical 字段', () => {
    const restored = parseStorylineProgressCandidateDraftV1(JSON.stringify({
      progress: [{
        kind: 'progress',
        arcId: 1,
        currentStageId: null,
        status: 'active',
        progressNote: '推进',
        involvedEntities: [],
        evidenceQuote: '正文证据',
      }],
      crossings: [],
      newArcs: [],
    }))
    expect(restored.progress[0]?.evidenceQuote).toBe('正文证据')
    expect(() => parseStorylineProgressCandidateDraftV1(JSON.stringify({
      progress: [{
        kind: 'progress', arcId: 1, currentStageId: null, status: 'active',
        progressNote: '推进', involvedEntities: [], quote: '旧字段',
      }],
      crossings: [],
      newArcs: [],
    }))).toThrow('字段不符合当前契约')
  })

  it('没有逐字正文证据或候选结构越界时阻断写入', async () => {
    const { project, scope, chapterId, arcId } = await workspace()
    const prepared = await prepareStorylineProgressCopilotV1({
      projectId: project.id!,
      scope,
      worldGroupId: null,
      chapterId,
      authorRequest: `映射章节 ID=${chapterId}`,
    }, { runAI: async () => draft(arcId) })
    const invalid = JSON.stringify({
      progress: [{
        kind: 'progress',
        arcId,
        currentStageId: 'not-a-stage',
        status: 'active',
        progressNote: '无证据',
        involvedEntities: [],
        evidenceQuote: '不存在的句子',
      }],
      crossings: [],
      newArcs: [],
    })
    const blocked = await adoptGenerationNodeOutput(prepared.node, parseStorylineProgressCandidateDraftV1(invalid))
    expect(blocked.adopted).toBe(false)
    expect(blocked.gate?.issues.map(issue => issue.code)).toContain('storyline-progress-invalid')
    expect(await db.storylineProgress.count()).toBe(0)
  })

  it('章节正文发生变化后旧候选 stale，不能覆盖新正文', async () => {
    const { project, scope, chapterId, arcId } = await workspace()
    const prepared = await prepareStorylineProgressCopilotV1({
      projectId: project.id!,
      scope,
      worldGroupId: null,
      chapterId,
      authorRequest: `映射章节 ID=${chapterId}`,
    }, { runAI: async () => draft(arcId) })
    await db.chapters.update(chapterId, { content: '<p>作者已经改写了这一章。</p>', updatedAt: Date.now() })
    await expect(adoptGenerationNodeOutput(prepared.node, {
      progress: [{
        kind: 'progress',
        arcId,
        currentStageId: 'hand-over',
        status: 'active',
        progressNote: '青铜钥匙已经完成交付。',
        involvedEntities: ['林飞'],
        evidenceQuote: '交出了青铜钥匙',
      }],
      crossings: [],
      newArcs: [],
    })).rejects.toThrow('目标章节或故事线状态已在候选生成后发生变化')
    expect(await db.storylineProgress.count()).toBe(0)
  })
})
