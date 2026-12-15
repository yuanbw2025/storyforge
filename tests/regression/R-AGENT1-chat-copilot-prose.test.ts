import { resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  ProseCopilotStaleError,
  adoptRestoredProseCandidate,
  createProseCopilotNode,
  parseProseCandidateDraft,
  prepareProseCopilot,
  revalidateProseCreativeDraftV1,
  runProseCreativeReliabilityV1,
  type ProseCopilotInput,
} from '../../src/lib/agent/prose-copilot'
import { adoptMasterCandidate } from '../../src/lib/agent/orchestrator'
import { appendAgentEvent, getOrCreateAgentConversation, readAgentEvents } from '../../src/lib/agent/conversations'
import { db } from '../../src/lib/db/schema'
import {
  adoptGenerationNodeOutput,
  prepareGenerationNode,
  runGenerationNode,
} from '../../src/lib/generation/generation-node'
import type { AIConfigPreset, Chapter, OutlineNode, Project } from '../../src/lib/types'
import { resolveScopeLike, stampNewRecord } from '../../src/lib/workspace/scope'
import { useAIConfigStore } from '../../src/stores/ai-config'
import { buildNarrativeBriefV1 } from '../../src/lib/agent/narrative-brief'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { seedCurrentWorkspace } from '../helpers/current-workspace'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { hashChapterText } from '../../src/lib/ai/chapter-memory/text-normalization'

const longDraft = (marker: string) => (
  `${marker}。退潮后的盐海露出黑色礁脊，守灯人沿着潮痕走向沉默的钟楼。`
  + '风把旧誓言送回岸边，他意识到这次选择会改变整座港城的命运。'.repeat(3)
)

const oversizedDraft = (marker: string) => (
  `【${marker}首部】守灯人推开木门，决定沿海堤寻找铜铃。`
  + '守灯人沿海堤前行，把铜铃交给邮差，又转身寻找下一条线索。'.repeat(10_000)
  + `【${marker}尾部】邮差交还铜铃，守灯人带着新的线索离开。`
)

async function seedProject(): Promise<{
  project: Project
  volumeId: number
  firstId: number
  secondId: number
}> {
  const now = Date.now()
  const created = await seedCurrentWorkspace('潮汐正文')
  const project = created.project
  const scope = created.scope
  const volumeId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
    parentId: null,
    type: 'volume',
    title: '第一卷：退潮',
    summary: '守灯人寻找失踪的潮汐钟。',
    order: 0,
    worldGroupId: null,
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' })) as number
  const firstId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
    parentId: volumeId,
    type: 'chapter',
    title: '第一章：海床之光',
    summary: '退潮后，守灯人第一次看见浮空城投下的影子。',
    order: 0,
    worldGroupId: null,
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' })) as number
  const secondId = await db.outlineNodes.add(stampNewRecord(scope, 'outlineNodes', {
    parentId: volumeId,
    type: 'chapter',
    title: '第二章：无声之钟',
    summary: '主角进入钟楼，发现钟芯已经被取走。',
    order: 1,
    worldGroupId: null,
    createdAt: now,
    updatedAt: now,
  }, { owner: 'work' })) as number
  await db.worldviews.add(stampNewRecord(scope, 'worldviews', {
    worldGroupId: null,
    worldOrigin: '盐海每十年退潮，浮空城会在海床上方显形。',
    createdAt: now,
    updatedAt: now,
  }, { owner: 'world' }) as never)
  return { project, volumeId, firstId, secondId }
}

async function makeNodeInput(
  project: Project,
  outlineNode: OutlineNode,
  chapter: Chapter | null,
  prepared: Awaited<ReturnType<typeof prepareProseCopilot>>,
): Promise<ProseCopilotInput> {
  const config = useAIConfigStore.getState().config
  const scope = await resolveScopeLike(project.id!)
  const assembled = prepared.input.assembled
  return {
    project,
    scope,
    worldGroupId: null,
    authorRequest: prepared.operation === 'continue' ? '续写这一章正文' : '写第一章正文',
    supplementalContext: '',
    inputGuidance: '',
    operation: prepared.operation,
    outlineNode,
    chapter,
    snapshot: prepared.snapshot,
    assembled,
    narrativeBrief: buildNarrativeBriefV1({
      authorRequest: prepared.operation === 'continue' ? '续写这一章正文' : '写第一章正文',
      assembled,
    }),
    previousTail: '',
    config,
    perspectiveCharacterId: prepared.perspectiveCharacterId,
    informationBoundary: prepared.informationBoundary,
  }
}

describe('AGENT-1 27.1-d · ChatCopilot 正文闭环', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    useAIConfigStore.setState({ presets: [], taskRoutes: {} })
    db.close()
  })

  it('选择明确章纲并只经正式上下文装配，生成前保持零正文写入', async () => {
    const { project, firstId } = await seedProject()
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '请写第一章正文，突出退潮后的陌生感',
    })
    const prompt = prepared.prepared.messages.map(message => message.content).join('\n')

    expect(prepared.operation).toBe('generate')
    expect(prepared.outlineNodeId).toBe(firstId)
    expect(prepared.contextSources).toEqual(['ragSelection', 'workAuthoringIntent'])
    expect(prepared.contextGatewayExecution.retrievalTrace.mandatory.length).toBeGreaterThan(0)
    expect(prepared.contextEvidence.inputState).toMatchObject({
      state: 'partial',
      handling: 'reference-and-create',
    })
    expect(prompt).toContain('partial / reference-and-create')
    expect(prompt).toContain('第一章：海床之光')
    expect(prompt).toContain('盐海每十年退潮')
    expect(prompt).toContain('本轮叙事任务（运行时合同，不是新增 Canon）')
    expect(prompt).toContain('不要用世界观介绍代替故事推进')
    expect(prepared.input.narrativeBrief.entryState).toContain('退潮后，守灯人第一次看见浮空城')
    expect(await db.chapters.count()).toBe(0)
  })

  it('超过旧2000字符的本轮要求完整进入正文请求，不提前写稿', async () => {
    const {project, firstId} = await seedProject()
    const authorRequest = '请写第一章正文。' + '按已有章纲和场景顺序推进，保留明确的作者设定。'.repeat(250) + '【要求末尾】'
    const prepared = await prepareProseCopilot({projectId: project.id!, worldGroupId: null, authorRequest})
    expect(prepared.outlineNodeId).toBe(firstId)
    expect(prepared.prepared.messages.map(message => message.content).join('\n')).toContain(authorRequest)
    expect(await db.chapters.count()).toBe(0)
  })

  it('正文 Skill 冻结生成或续写语义，不依赖提示词再次猜测操作', async () => {
    const { project, firstId } = await seedProject()
    const now = Date.now()
    const scope = await resolveScopeLike(project.id!)
    await db.chapters.add(stampNewRecord(scope, 'chapters', {
      outlineNodeId: firstId,
      title: '第一章：海床之光',
      content: '<p>作者已有正文。</p>',
      wordCount: 7,
      order: 0,
      worldGroupId: null,
      createdAt: now,
      updatedAt: now,
    }, { owner: 'work' }))
    const continued = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '完善第一章内容',
      skillId: 'prose.continue',
    })
    expect(continued.operation).toBe('continue')
    await expect(prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '完善第一章内容',
      skillId: 'prose.generate',
    })).rejects.toThrow('已有正文')
  })

  it('主 Agent 正文档位收窄登记源预算并冻结实际输入证据', async () => {
    const { project } = await seedProject()
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '请写第一章正文',
      routingCategory: 'agent.prose',
      contextProfile: 'lean',
    })

    expect(prepared.contextEvidence.profile).toBe('lean')
    expect(prepared.contextEvidence.inputBudgetTokens).toBeLessThanOrEqual(24_000)
    expect(prepared.contextEvidence.estimatedInputTokens).toBeGreaterThan(0)
    expect(prepared.contextEvidence.included).toEqual(prepared.contextSources)
  })

  it('主 Agent 正文角色使用独立模型预设，并按实际 provider/model 记录用量', async () => {
    const { project } = await seedProject()
    const globalConfig = {
      ...useAIConfigStore.getState().config,
      provider: 'deepseek' as const,
      apiKey: 'global-key',
      model: 'global-model',
      baseUrl: 'https://global.example/v1',
    }
    const prosePreset: AIConfigPreset = {
      id: 'prose-role',
      name: '正文专用',
      config: {
        ...globalConfig,
        provider: 'ollama',
        apiKey: '',
        model: 'qwen-prose-local',
        baseUrl: 'http://localhost:11434/v1',

      },
    }
    useAIConfigStore.setState({
      config: globalConfig,
      presets: [prosePreset],
      taskRoutes: { 'agent-prose': prosePreset.id },
    })
    resetModelCapacityForTestsV1()
    const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
      if (url === 'http://localhost:11434/api/ps' && init?.method === 'GET') return Response.json({ models: [{ model: 'qwen-prose-local', context_length: 131_072 }] })
      expect(url).toBe('http://localhost:11434/v1/chat/completions')
      const body = JSON.parse(String(init?.body))
      expect(body.model).toBe('qwen-prose-local')
      return new Response(JSON.stringify({
        choices: [{ message: { content: longDraft('角色路由正文') } }],
        usage: { prompt_tokens: 23, completion_tokens: 17, total_tokens: 40 },
      }), { status: 200 })
    })
    vi.stubGlobal('fetch', fetchMock)

    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
      routingCategory: 'agent.prose',
    })
    const result = await runGenerationNode(prepared.node, prepared.prepared)

    expect(result.gate?.status).toBe('pass')
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'POST')).toHaveLength(1)
    expect(fetchMock.mock.calls.filter(([, init]) => init?.method === 'GET')).toHaveLength(1)
    expect(fetchMock).toHaveBeenCalledTimes(2)
    await vi.waitFor(async () => {
      expect(await db.aiUsageLog.toCollection().last()).toMatchObject({
        projectId: project.id,
        category: 'agent.prose',
        provider: 'ollama',
        model: 'qwen-prose-local',
        taskKind: 'agent-prose',
        inputTokens: 23,
        outputTokens: 17,
      })
    })
    expect(await db.chapters.count()).toBe(0)
  })

  it('不同开篇的分隔稿保留作者编辑自由并给共享提示，不追加模型修复；手动核对后仍可选择全文或后段', async () => {
    const { project } = await seedProject()
    const first = '守灯人决定放下工具，回到屋里，把未核对的账册合上。'.repeat(20)
    const second = '门外的风停了，他走到岸边，决定收好钥匙，在关灯处结束今晚的工作。'.repeat(20)
    const raw = `${first}\n</think>\n${second}`
    const runAI = vi.fn().mockResolvedValue(raw)
    const prepared = await prepareProseCopilot({ projectId: project.id!, worldGroupId: null, authorRequest: '写第一章正文' }, { runAI })
    const result = await runProseCreativeReliabilityV1({ prepared, budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced' })
    expect(runAI).toHaveBeenCalledTimes(1)
    expect(result.draft).toBe(raw)
    expect(result.artifact.issues).toEqual(expect.arrayContaining([expect.objectContaining({ code: 'prose-separated-provider-frame', disposition: 'advisory', suggestedAction: 'edit' })]))
    const kept = revalidateProseCreativeDraftV1({ draft: raw, informationBoundary: prepared.informationBoundary, previousArtifact: result.artifact })
    expect(kept.status).toBe('usable-with-warnings')
    const selected = revalidateProseCreativeDraftV1({ draft: second, informationBoundary: prepared.informationBoundary, previousArtifact: result.artifact })
    expect(selected.issues.some(issue => issue.code === 'prose-separated-provider-frame')).toBe(false)
    expect(await db.chapters.count()).toBe(0)
    expect(runAI).toHaveBeenCalledTimes(1)
  })

  it('节点与副驾保留完整短稿，长度偏差不触发付费修复', async () => {
    const { project } = await seedProject()
    const text = '退潮了。她决定留下。'
    const runAI = vi.fn(async () => text)
    const prepared = await prepareProseCopilot({
      projectId: project.id!, worldGroupId: null, authorRequest: '写第一章正文。目标字数为8000字。',
    }, { runAI })
    const result = await runProseCreativeReliabilityV1({ prepared, budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced' })
    expect(result.draft).toBe(text)
    expect(result.artifact.status).toBe('usable-with-warnings')
    expect(result.artifact.issues).toContainEqual(expect.objectContaining({ code: 'prose-length-short', disposition: 'advisory' }))
    expect(result.artifact.repair).toBeNull()
    expect(runAI).toHaveBeenCalledOnce()
  })

  it('已明确截断的正文保留原件，不因字数达到目标直接采纳或重发', async () => {
    const { project } = await seedProject()
    const text = longDraft('模型在句中停止')
    const runAI = vi.fn(async () => text)
    const prepared = await prepareProseCopilot({ projectId: project.id!, worldGroupId: null, authorRequest: '写第一章正文。' }, { runAI })
    const result = await runProseCreativeReliabilityV1({
      prepared: { ...prepared, lastFinishReason: () => 'length' },
      budget: new AgentTeamBudgetTracker('balanced'), qualityMode: 'balanced',
    })
    expect(result.artifact.status).toBe('blocked')
    expect(result.artifact.issues).toContainEqual(expect.objectContaining({ code: 'prose-length-truncated', suggestedAction: 'edit' }))
    expect(result.artifact.originalText).toBe(text)
    expect(runAI).toHaveBeenCalledOnce()
    expect(await db.chapters.count()).toBe(0)
  })

  it('平衡模式对空围栏只做一次定向修复并交付可采纳正文', async () => {
    const { project } = await seedProject()
    const firstRaw = '```text\n```'
    const runAI = vi.fn()
      .mockResolvedValueOnce(firstRaw)
      .mockResolvedValueOnce(longDraft('修复后的正文'))
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    }, { runAI })

    const result = await runProseCreativeReliabilityV1({
      prepared,
      budget: new AgentTeamBudgetTracker('balanced'),
      qualityMode: 'balanced',
    })

    expect(runAI).toHaveBeenCalledTimes(2)
    expect(result.draft).toContain('修复后的正文')
    expect(result.artifact).toMatchObject({
      status: 'ready',
      originalText: firstRaw,
      repair: { callIndex: 2, result: 'repaired' },
    })
    const repairPrompt = runAI.mock.calls[1][0]
      .map((message: { content: string }) => message.content)
      .join('\n')
    expect(repairPrompt).toContain('prose-response-invalid')
    expect(repairPrompt).not.toContain('盐海每十年退潮')
  })

  it('弱推进只做非阻断提示，不为主观质量自动烧第二次调用', async () => {
    const { project } = await seedProject()
    const staticDraft = '盐海、浮空城、黑色礁脊与古老钟楼构成这片土地的全部景观。'
      + '这里有漫长潮痕、沉默石壁、古老纹章与灰白天空。'.repeat(4)
    const runAI = vi.fn(async () => staticDraft)
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    }, { runAI })

    const result = await runProseCreativeReliabilityV1({
      prepared,
      budget: new AgentTeamBudgetTracker('balanced'),
      qualityMode: 'balanced',
    })

    expect(runAI).toHaveBeenCalledOnce()
    expect(result.artifact.status).toBe('usable-with-warnings')
    expect(result.artifact.repair).toBeNull()
    expect(result.artifact.issues).toEqual(expect.arrayContaining([
      expect.objectContaining({
        code: 'prose-narrative-motion-weak',
        disposition: 'advisory',
        suggestedAction: 'none',
      }),
    ]))
  })

  it('正文唯一一次修复调用失败时保留首次草稿并停止', async () => {
    const { project } = await seedProject()
    const firstRaw = '```markdown\n```'
    const runAI = vi.fn()
      .mockResolvedValueOnce(firstRaw)
      .mockRejectedValueOnce(new Error('provider unavailable'))
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    }, { runAI })

    const result = await runProseCreativeReliabilityV1({
      prepared,
      budget: new AgentTeamBudgetTracker('balanced'),
      qualityMode: 'balanced',
    })

    expect(runAI).toHaveBeenCalledTimes(2)
    expect(result.draft).toBe(firstRaw)
    expect(result.artifact.status).toBe('manual-repair')
    expect(result.artifact.callEvidence).toHaveLength(2)
    expect(result.artifact.repair?.result).toBe('failed')
  })

  it('作者补足过短正文后只做本地校验，不产生新的 API 调用', async () => {
    const { project } = await seedProject()
    const runAI = vi.fn(async () => '太短。')
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    }, { runAI })
    const generated = await runProseCreativeReliabilityV1({
      prepared,
      budget: new AgentTeamBudgetTracker('balanced'),
      qualityMode: 'economy',
    })

    const revalidated = revalidateProseCreativeDraftV1({
      draft: longDraft('作者补足后的正文'),
      informationBoundary: prepared.informationBoundary,
      previousArtifact: generated.artifact,
    })

    expect(generated.artifact.status).toBe('usable-with-warnings')
    expect(revalidated.status).toBe('ready')
    expect(revalidated.callEvidence).toEqual(generated.artifact.callEvidence)
    expect(runAI).toHaveBeenCalledOnce()
  })

  it('正文主路径没有显式视角时不注入全体角色认知', async () => {
    const { project } = await seedProject()
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    })

    expect(prepared.perspectiveCharacterId).toBeNull()
    expect(prepared.contextSources).toEqual(['ragSelection', 'workAuthoringIntent'])
    expect(prepared.prepared.messages.map(message => message.content).join('\n'))
      .toContain('未指定视角角色')
  })

  it('正文显式视角只注入该角色在目标章前已知内容', async () => {
    const { project, firstId, secondId } = await seedProject()
    const now = Date.now()
    const scope = await resolveScopeLike(project.id!)
    const mainId = await db.characters.add(stampNewRecord(scope, 'characters', {
      name: '守灯人',
      roleWeight: 'main',
      moralAxis: 'neutral',
      orderAxis: 'neutral',
      createdAt: now,
      updatedAt: now,
    }, { owner: 'world' }) as any) as number
    const sideId = await db.characters.add(stampNewRecord(scope, 'characters', {
      name: '钟匠',
      roleWeight: 'secondary',
      moralAxis: 'neutral',
      orderAxis: 'neutral',
      createdAt: now,
      updatedAt: now,
    }, { owner: 'world' }) as any) as number
    const firstChapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', {
      outlineNodeId: firstId,
      title: '第一章：海床之光',
      content: '',
      wordCount: 0,
      status: 'draft',
      order: 0,
      notes: '',
      createdAt: now,
      updatedAt: now,
    }, { owner: 'work' }) as any) as number
    await db.knowledgeLedger.bulkAdd([
      stampNewRecord(scope, 'knowledgeLedger', {
        characterId: mainId,
        characterName: '守灯人',
        knowledgeKey: 'main.secret',
        statement: '主角知道潮门会在黎明前关闭',
        action: 'learn',
        sourceType: 'chapter',
        sourceChapterId: firstChapterId,
        status: 'confirmed',
        createdAt: now,
        updatedAt: now,
      }, { owner: 'work' }),
      stampNewRecord(scope, 'knowledgeLedger', {
        characterId: sideId,
        characterName: '钟匠',
        knowledgeKey: 'side.secret',
        statement: '配角知道钟芯其实被藏在井底',
        action: 'learn',
        sourceType: 'chapter',
        sourceChapterId: firstChapterId,
        status: 'confirmed',
        createdAt: now + 1,
        updatedAt: now + 1,
      }, { owner: 'work' }),
    ] as any)

    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第二章正文',
      perspectiveCharacterId: mainId,
    })
    const context = prepared.prepared.messages.map(message => message.content).join('\n')
    expect(prepared.perspectiveCharacterId).toBe(mainId)
    expect(prepared.contextSources).toEqual(['ragSelection', 'workAuthoringIntent'])
    expect(context).toContain('主角知道潮门会在黎明前关闭')
    expect(context).not.toContain('配角知道钟芯其实被藏在井底')
    expect(prepared.snapshot.perspectiveCharacterId).toBe(mainId)
    expect(prepared.outlineNodeId).toBe(secondId)
  })

  it('正文拒绝不属于当前作用域的视角角色', async () => {
    const { project } = await seedProject()
    await expect(prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
      perspectiveCharacterId: 999_999,
    })).rejects.toThrow('视角角色不存在或不属于当前世界')
  })

  it('正文节点的完整短稿通过原采纳路径写回，保留实际字数', async () => {
    const { project, firstId } = await seedProject()
    const prepared = await prepareProseCopilot({ projectId: project.id!, worldGroupId: null, authorRequest: '写第一章正文，目标字数8000字。' })
    const input = await makeNodeInput(project, (await db.outlineNodes.get(firstId))!, null, prepared)
    const text = '灯灭了。她决定出海。'
    const runAI = vi.fn(async () => text)
    const node = createProseCopilotNode(input, { runAI })
    const generated = await runGenerationNode(node, prepareGenerationNode(node, input))
    expect(generated.gate?.status).toBe('pass')
    expect(await db.chapters.count()).toBe(0)
    const adopted = await adoptGenerationNodeOutput(node, text)
    expect(adopted.adopted).toBe(true)
    const chapter = await db.chapters.where('outlineNodeId').equals(firstId).first()
    expect(chapter?.content).toContain(text)
    expect(chapter?.wordCount).toBe(text.length)
    expect(runAI).toHaveBeenCalledOnce()
  })

  it('候选可编辑，作者确认眼前正文后写入且不二次调用模型', async () => {
    const { project, firstId } = await seedProject()
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    })
    const outline = await db.outlineNodes.get(firstId)
    const nodeInput = await makeNodeInput(project, outline!, null, prepared)
    const runAI = vi.fn(async () => longDraft('模型初稿'))
    const node = createProseCopilotNode(nodeInput, { runAI })
    const generated = await runGenerationNode(node, prepareGenerationNode(node, nodeInput))

    expect(generated.gate?.status).toBe('pass')
    expect(await db.chapters.count()).toBe(0)
    const adopted = await adoptGenerationNodeOutput(node, longDraft('作者可见修订稿'))

    expect(adopted.adopted).toBe(true)
    expect(runAI).toHaveBeenCalledOnce()
    const chapter = await db.chapters.where('outlineNodeId').equals(firstId).first()
    expect(chapter?.content).toContain('作者可见修订稿')
    expect(chapter?.content).not.toContain('模型初稿')
    expect(await db.retrievalChunks.where('sourceChapterId').equals(chapter!.id!).count()).toBeGreaterThan(0)
  })

  it('已有正文只有明确续写才会追加，普通生成与重写请求均被保护', async () => {
    const { project, firstId } = await seedProject()
    const now = Date.now()
    const scope = await resolveScopeLike(project.id!)
    const chapterId = await db.chapters.add(stampNewRecord(scope, 'chapters', {
      outlineNodeId: firstId,
      title: '第一章：海床之光',
      content: '<p>作者原稿不可覆盖。</p>',
      wordCount: 9,
      status: 'draft',
      order: 0,
      notes: '',
      createdAt: now,
      updatedAt: now,
    }, { owner: 'work' })) as number

    await expect(prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    })).rejects.toThrow('已有正文')
    await expect(prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '重写第一章正文',
    })).rejects.toThrow('不覆盖已有手稿')

    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '续写第一章正文',
    })
    await adoptRestoredProseCandidate({
      projectId: project.id!,
      worldGroupId: null,
      operation: 'continue',
      outlineNodeId: firstId,
      snapshot: prepared.snapshot,
      draft: longDraft('续写确认稿'),
    })
    const chapter = await db.chapters.get(chapterId)
    expect(chapter?.content).toContain('作者原稿不可覆盖')
    expect(chapter?.content).toContain('续写确认稿')
  })

  it('超过20万字符的真实候选保全首尾和输出hash，持久恢复后才由作者采纳', async () => {
    const { project, firstId } = await seedProject()
    const scope = await resolveScopeLike(project.id!)
    const text = oversizedDraft('模型长稿')
    const runAI = vi.fn(async () => text)
    const prepared = await prepareProseCopilot({ projectId: project.id!, scope,
      worldGroupId: null, authorRequest: '写第一章正文' }, { runAI })
    // Establish Canon after deterministic preparation/index repair, before any model response.
    const worldBefore = await db.worldviews.toArray()
    const result = await runProseCreativeReliabilityV1({ prepared,
      budget: new AgentTeamBudgetTracker('service-capacity'), qualityMode: 'economy' })
    expect(runAI).toHaveBeenCalledOnce()
    expect(result.draft).toBe(text)
    expect(result.artifact.originalText).toBe(text)
    expect(result.artifact.editableText).toBe(text)
    expect(result.artifact.validFragments[0]?.text).toBe(text)
    expect(result.artifact.issues.some(issue => issue.disposition === 'blocking')).toBe(false)
    expect(result.artifact.callEvidence[0].outputHash).toBe(await hashCanonicalValue(text))
    expect(await db.chapters.count()).toBe(0)
    expect(await db.worldviews.toArray()).toEqual(worldBefore)

    const conversation = await getOrCreateAgentConversation({ projectId: project.id!, scope,
      worldGroupId: null, purpose: 'prose-copilot' })
    const payload = { version: 1 as const, taskId: 'prose-complete-long', agentId: 'prose' as const,
      skillId: 'prose.generate' as const,
      label: prepared.label, contextSources: prepared.contextSources, baseSnapshot: prepared.snapshot,
      proseOperation: 'generate' as const, proseOutlineNodeId: firstId, creativeArtifact: result.artifact }
    const saved = await appendAgentEvent({ projectId: project.id!, scope, conversationId: conversation.id!,
      kind: 'candidate', content: text, payload })
    const restored = (await readAgentEvents(conversation.id!, scope)).find(event => event.id === saved.id)!
    expect(restored.content).toBe(text)
    expect(await hashChapterText(restored.content)).toBe(await hashChapterText(text))
    const restoredPayload = JSON.parse(restored.payload) as typeof payload
    expect(restoredPayload.creativeArtifact.editableText).toBe(text)
    expect(restoredPayload.creativeArtifact.validFragments[0]?.text).toBe(text)
    expect(await db.chapters.count()).toBe(0)

    await adoptMasterCandidate({ projectId: project.id!, scope, worldGroupId: null,
      event: restored, payload: restoredPayload, draft: restored.content })
    const chapter = await db.chapters.where('outlineNodeId').equals(firstId).first()
    expect(chapter?.content).toContain('【模型长稿首部】')
    expect(chapter?.content).toContain('【模型长稿尾部】')
    expect(await hashChapterText(chapter!.content)).toBe(await hashChapterText(text))
    expect(await db.worldviews.toArray()).toEqual(worldBefore)
    expect(runAI).toHaveBeenCalledOnce()
  })

  it('作者编辑超过20万字符仅本地复验且不改写原模型证据或截短片段', async () => {
    const { project } = await seedProject()
    const original = longDraft('原模型初稿')
    const runAI = vi.fn(async () => original)
    const prepared = await prepareProseCopilot({ projectId: project.id!, worldGroupId: null,
      authorRequest: '写第一章正文' }, { runAI })
    const generated = await runProseCreativeReliabilityV1({ prepared,
      budget: new AgentTeamBudgetTracker('service-capacity'), qualityMode: 'economy' })
    const text = oversizedDraft('作者长改稿')
    const edited = revalidateProseCreativeDraftV1({ draft: text,
      informationBoundary: prepared.informationBoundary, previousArtifact: generated.artifact })
    expect(edited.editableText).toBe(text)
    expect(edited.validFragments[0]?.text).toBe(text)
    expect(edited.originalText).toBe(original)
    expect(edited.callEvidence).toEqual(generated.artifact.callEvidence)
    expect(edited.callEvidence[0].outputHash).toBe(await hashCanonicalValue(original))
    expect(edited.issues.some(issue => issue.disposition === 'blocking')).toBe(false)
    expect(await db.chapters.count()).toBe(0)
    expect(runAI).toHaveBeenCalledOnce()
  })

  it('长失败响应及作者无效改稿完整保留，重复provider框架仍阻止采纳且不隐藏重发', async () => {
    const { project } = await seedProject()
    const part = oversizedDraft('同一开篇')
    const raw = `${part}

</think>

${part}
【完整失败尾部】`
    const runAI = vi.fn(async () => raw)
    const prepared = await prepareProseCopilot({ projectId: project.id!, worldGroupId: null,
      authorRequest: '写第一章正文' }, { runAI })
    const result = await runProseCreativeReliabilityV1({ prepared,
      budget: new AgentTeamBudgetTracker('service-capacity'), qualityMode: 'economy' })
    expect(runAI).toHaveBeenCalledOnce()
    expect(result.artifact.status).toBe('manual-repair')
    expect(result.artifact.editableText).toBe(raw)
    expect(result.artifact.rejectedFragments[0]?.text).toBe(raw)
    expect(result.artifact.issues.some(issue => issue.code === 'prose-duplicate-provider-frame')).toBe(true)
    expect(result.artifact.callEvidence[0].outputHash).toBe(await hashCanonicalValue(raw))
    const edited = revalidateProseCreativeDraftV1({ draft: raw,
      informationBoundary: prepared.informationBoundary, previousArtifact: result.artifact })
    expect(edited.status).toBe('manual-repair')
    expect(edited.editableText).toBe(raw)
    expect(edited.rejectedFragments[0]?.text).toBe(raw)
    expect(edited.callEvidence).toEqual(result.artifact.callEvidence)
    expect(await db.chapters.count()).toBe(0)
  })

  it('保留最小正文结构门，超过原20万字符的合法候选完整通过', () => {
    expect(parseProseCandidateDraft('太短')).toBe('太短')
    expect(() => parseProseCandidateDraft('   ')).toThrow('至少需要')
    const text = oversizedDraft('解析')
    expect(text.length).toBeGreaterThan(200_000)
    expect(parseProseCandidateDraft(text)).toBe(text)
  })

  it('候选生成后章纲或正文发生变化会拒绝旧候选', async () => {
    const { project, firstId } = await seedProject()
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第一章正文',
    })
    await db.outlineNodes.update(firstId, { summary: '作者刚刚修改了章纲。', updatedAt: Date.now() + 10 })

    await expect(adoptRestoredProseCandidate({
      projectId: project.id!,
      worldGroupId: null,
      operation: 'generate',
      outlineNodeId: firstId,
      snapshot: prepared.snapshot,
      draft: longDraft('过期候选'),
    })).rejects.toBeInstanceOf(ProseCopilotStaleError)
    expect(await db.chapters.count()).toBe(0)
  })

  it('刷新后用持久化快照确认候选并同步到正式章节', async () => {
    const { project, secondId } = await seedProject()
    const prepared = await prepareProseCopilot({
      projectId: project.id!,
      worldGroupId: null,
      authorRequest: '写第二章正文',
    })
    const scope = await resolveScopeLike(project.id!)
    const conversation = await getOrCreateAgentConversation({
      projectId: project.id!,
      worldGroupId: null,
      scope,
      purpose: 'prose-copilot',
    })
    const event = await appendAgentEvent({
      projectId: project.id!,
      conversationId: conversation.id!,
      kind: 'candidate',
      content: '',
      payload: {},
      scope,
    })
    const message = await adoptMasterCandidate({
      projectId: project.id!,
      scope,
      worldGroupId: null,
      event,
      payload: {
        version: 1,
        taskId: 'prose-1',
        agentId: 'prose',
        label: prepared.label,
        contextSources: prepared.contextSources,
        baseSnapshot: prepared.snapshot,
        proseOperation: 'generate',
        proseOutlineNodeId: secondId,
      },
      draft: longDraft('刷新恢复稿'),
    })
    expect(message).toBe('正文已写入目标章节。')
    expect((await db.chapters.where('outlineNodeId').equals(secondId).first())?.content)
      .toContain('刷新恢复稿')
  })
})
