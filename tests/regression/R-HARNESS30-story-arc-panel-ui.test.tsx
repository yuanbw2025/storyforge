import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Project } from '../../src/lib/types'
import { setLang, changeLanguage } from '../../src/i18n'
import { projectCopyTranslator } from '../../src/i18n/project-copy'
import { resetPendingEditCoordinatorForTestsV1 } from '../../src/lib/authoring/pending-edit-coordinator'

const mocks = vi.hoisted(() => ({
  copilot: {
    pendingCandidates: [] as any[],
    loading: false,
    busy: false,
    error: null as string | null,
    submitRequest: vi.fn(),
    submitTargetedRequest: vi.fn(),
    updateCandidate: vi.fn(),
    rejectCandidate: vi.fn(),
    adoptCandidate: vi.fn(),
  },
  storyArcStore: {
    arcs: [] as any[],
    activeArcId: null as number | null,
    loadedScope: { projectId: 1, worldId: 11, workId: 12 },
    loading: false,
    loadError: null,
    editStage: vi.fn(async () => undefined),
    intentAlignmentByArcId: {} as Record<number, string>,
    loadAll: vi.fn(),
    setActiveArc: vi.fn(),
    addArc: vi.fn(async () => 1),
    updateArc: vi.fn(),
    deleteArc: vi.fn(),
    updateStages: vi.fn(),
  },
}))

vi.mock('../../src/components/agent/useMasterCopilot', () => ({
  useMasterCopilot: () => mocks.copilot,
}))

vi.mock('../../src/stores/story-arc', () => ({
  useStoryArcStore: () => mocks.storyArcStore,
}))

vi.mock('../../src/components/shared/Dialog', () => ({
  useDialog: () => ({
    alert: vi.fn(),
    confirm: vi.fn(async () => true),
    prompt: vi.fn(),
  }),
}))

import StoryArcPanel from '../../src/components/outline/StoryArcPanel'

globalThis.IS_REACT_ACT_ENVIRONMENT = true

const mounted: Array<{ host: HTMLDivElement; root: ReturnType<typeof createRoot> }> = []

const project = {
  id: 1,
  workspaceUid: 'WS-00000000-0000-4000-8000-000000000001',
  workspacePurpose: 'independent-work',
  name: '潮汐纪元',
  enableMultiWorld: false,
  activeWorldId: 11,
  activeWorkId: 12,
  createdAt: 1,
  updatedAt: 1,
} as Project

function creativeArtifact(status: 'ready' | 'manual-repair') {
  return {
    version: 1,
    policyVersion: 'creative-reliability-v1',
    status,
    qualityMode: 'balanced',
    originalText: '{}',
    editableText: '[]',
    validFragments: [],
    rejectedFragments: [],
    issues: status === 'ready' ? [] : [{
      version: 1,
      code: 'story-arc-item-invalid',
      severity: 'error',
      disposition: 'repairable',
      path: '$[0]',
      message: '阶段数量不足，请补充到至少三个阶段。',
      suggestedAction: 'edit',
      evidenceRefs: [],
      deterministic: true,
    }],
    assumptions: [{
      version: 1,
      id: 'assumption:1',
      text: '潮汐钟可以只抹除一段指定记忆',
      derivedFrom: ['creativeGoal'],
      confidence: 'low',
      conflictsWith: [],
      status: 'provisional',
    }],
    canonEvidenceRefs: [],
    callEvidence: [{
      version: 1,
      callIndex: 1,
      purpose: 'generate',
      status: 'succeeded',
      provider: 'openai',
      model: 'test',
      usageSource: 'provider',
      inputTokens: 100,
      outputTokens: 50,
      totalTokens: 150,
      latencyMs: 120,
      estimatedCostUsd: null,
      outputHash: 'a'.repeat(64),
    }],
    repair: null,
  } as any
}

function candidate(status: 'ready' | 'manual-repair' = 'ready') {
  return {
    event: {
      id: 31,
      projectId: project.id!,
      kind: 'candidate',
      content: '[{"name":"潮汐钟主线"}]',
      payload: '{}',
    },
    payload: {
      version: 1,
      taskId: 'story-arcs-1',
      agentId: 'outline',
      skillId: 'outline.story-arcs',
      label: '主线故事线',
      contextSources: ['worldview', 'storyCore'],
      contextEvidence: {
        profile: 'balanced',
        inputBudgetTokens: 20_000,
        estimatedInputTokens: 712,
        included: ['worldview', 'storyCore'],
        trimmed: ['historical'],
      },
      baseSnapshot: {},
      creativeArtifact: creativeArtifact(status),
      narrativeBrief: {
        version: 1,
        creativeGoal: '规划潮汐钟主线',
        protagonistDesire: '进入钟塔',
        obstacle: '守卫封锁入口',
        stakes: '姐姐会失去最后一段记忆',
        requiredChoice: '是否敲钟',
        entryState: '主角抵达钟塔',
        exitChange: '主角取得进入钟室的资格',
        nextPressure: '守卫将在日出时封死钟室',
        mustHonor: ['潮汐钟会抹除被指定的记忆。'],
        mustNotReveal: [],
        creativeFreedom: [],
        assumptions: [],
      },
    },
  }
}

async function renderPanel() {
  const host = document.createElement('div')
  document.body.append(host)
  const root = createRoot(host)
  mounted.push({ host, root })
  await act(async () => root.render(createElement(StoryArcPanel, {
    project,
    worldGroupId: null,
  })))
  return host
}

beforeEach(() => {
  mocks.copilot.pendingCandidates = []
  mocks.copilot.loading = false
  mocks.copilot.busy = false
  mocks.copilot.error = null
  mocks.storyArcStore.arcs = []
  mocks.storyArcStore.activeArcId = null
  mocks.storyArcStore.intentAlignmentByArcId = {}
})

afterEach(async () => {
  vi.clearAllMocks()
  while (mounted.length) {
    const item = mounted.pop()!
    await act(async () => item.root.unmount())
    item.host.remove()
  }
})

describe('R-HARNESS30 · 故事线面板统一进入主 Agent Harness', () => {
  it.each([undefined, null])('缺失或 null 关键事件不击穿面板，原数据保留并显式提示修复：%s', async keyEvents => {
    const stages = JSON.stringify([{ id: 'kept-stage', title: '作者阶段', description: '保留描述', keyEvents }])
    mocks.storyArcStore.arcs = [{ id: 9, projectId: project.id, name: '原故事线', type: 'main', stages }]
    mocks.storyArcStore.activeArcId = 9
    const host = await renderPanel()
    expect(host.textContent).toContain('阶段数据格式异常')
    expect(host.textContent).toContain('原始数据已保留')
    expect(host.textContent).not.toContain('暂无阶段')
    expect(host.textContent).not.toContain('添加阶段')
    expect(mocks.storyArcStore.updateStages).not.toHaveBeenCalled()
    expect(mocks.storyArcStore.arcs[0].stages).toBe(stages)
    const transform = Array.from(host.querySelectorAll('button')).find(button => button.textContent === '扩写')!
    expect(transform.disabled).toBe(true)
  })

  it('阶段修复先校验，保存失败保留编辑稿并可重试，携带原始 JSON 作并发检查', async () => {
    const raw = '[{"id":"keep","title":"作者阶段","description":"原描述","extra":"保留"}]'
    mocks.storyArcStore.arcs = [{ id: 9, projectId: project.id, name: '原故事线', type: 'main', stages: raw }]
    mocks.storyArcStore.activeArcId = 9
    const host = await renderPanel()
    const button = (text: string) => Array.from(host.querySelectorAll('button')).find(item => item.textContent === text)!
    await act(async () => button('检查并修复阶段数据').click())
    const editor = host.querySelector<HTMLTextAreaElement>('textarea[aria-label="修复故事线阶段数据"]')!
    expect(editor.value).toBe(raw)
    await act(async () => button('确认保存阶段修复').click())
    expect(mocks.storyArcStore.updateStages).not.toHaveBeenCalled()
    const repaired = [{ ...JSON.parse(raw)[0], keyEvents: [] }]
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(editor, JSON.stringify(repaired))
      editor.dispatchEvent(new Event('input', { bubbles: true }))
    })
    mocks.storyArcStore.updateStages.mockRejectedValueOnce(new Error('隔离保存失败'))
    await act(async () => button('确认保存阶段修复').click())
    expect(host.textContent).toContain('隔离保存失败')
    expect(JSON.parse(editor.value)).toEqual(repaired)
    expect(mocks.storyArcStore.arcs[0].stages).toBe(raw)
    await act(async () => button('确认保存阶段修复').click())
    expect(mocks.storyArcStore.updateStages).toHaveBeenLastCalledWith(
      9,
      repaired,
      { projectId: 1, worldId: 11, workId: 12 },
      raw,
    )
    expect(mocks.copilot.submitRequest).not.toHaveBeenCalled()
    expect(mocks.copilot.submitTargetedRequest).not.toHaveBeenCalled()
  })

  it('AI 生成提交 outline.story-arcs 请求，人工新增主线仍保持可用', async () => {
    const host = await renderPanel()
    const buttons = Array.from(host.querySelectorAll('button'))

    await act(async () => buttons.find(button => button.textContent?.includes('AI 生成'))!.click())
    expect(mocks.copilot.submitRequest).toHaveBeenCalledWith(
      '依据当前作品已确认的世界、故事核心、角色和既有规划，生成一条主线故事线。',
    )
    expect(mocks.storyArcStore.addArc).not.toHaveBeenCalled()

    await act(async () => buttons.find(button => button.title === '新增主线')!.click())
    expect(mocks.storyArcStore.addArc).toHaveBeenCalledWith(expect.objectContaining({
      projectId: project.id,
      name: '主线',
      type: 'main',
    }), mocks.storyArcStore.loadedScope)
  })

  it('候选可编辑、拒绝和采纳，且确认前不会伪装成正式故事线', async () => {
    mocks.copilot.pendingCandidates = [candidate()]
    const host = await renderPanel()

    expect(host.textContent).toContain('待确认 · 主线故事线')
    expect(host.textContent).toContain('约 712 tokens')
    expect(host.textContent).toContain('本次实际输入证据')
    expect(host.textContent).toContain('可直接采纳')
    expect(host.textContent).toContain('1 次模型调用 · 150 tokens')
    expect(host.textContent).toContain('查看本轮故事推进目标')
    expect(host.textContent).toContain('要发生的变化：主角取得进入钟室的资格')
    expect(host.textContent).toContain('本轮采用的项目依据（来自已登记正式数据）')
    expect(host.textContent).toContain('潮汐钟会抹除被指定的记忆')
    expect(host.textContent).toContain('1 项临时假设（采纳前不是正式设定）')
    expect(host.textContent).toContain('还没有故事线')

    const editor = host.querySelector<HTMLTextAreaElement>(
      'textarea[aria-label="主线故事线候选内容"]',
    )!
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value',
      )!.set!
      setter.call(editor, '[{"name":"作者修订主线"}]')
      editor.dispatchEvent(new Event('input', { bubbles: true }))
    })
    expect(mocks.copilot.updateCandidate).toHaveBeenCalledWith(
      31,
      '[{"name":"作者修订主线"}]',
    )

    const buttons = Array.from(host.querySelectorAll('button'))
    await act(async () => buttons.find(button => button.textContent?.includes('拒绝'))!.click())
    await act(async () => buttons.find(button => button.textContent?.includes('采纳'))!.click())
    expect(mocks.copilot.rejectCandidate).toHaveBeenCalledWith(mocks.copilot.pendingCandidates[0])
    expect(mocks.copilot.adoptCandidate).toHaveBeenCalledWith(mocks.copilot.pendingCandidates[0])
    expect(mocks.storyArcStore.addArc).not.toHaveBeenCalled()
  })

  it('需要手修的候选展示具体问题并禁用采纳，不会把失败伪装成无产出', async () => {
    mocks.copilot.pendingCandidates = [candidate('manual-repair')]
    const host = await renderPanel()

    expect(host.textContent).toContain('需要手动修复')
    expect(host.textContent).toContain('查看 1 个问题')
    const adopt = Array.from(host.querySelectorAll('button'))
      .find(button => button.textContent?.includes('采纳'))!
    expect(adopt.disabled).toBe(true)
    expect(host.querySelector<HTMLTextAreaElement>('textarea[aria-label="主线故事线候选内容"]'))
      .not.toBeNull()
  })

  it('扩写锁定当前故事线稳定 ID，扩写与润色候选并排展示冻结原版和可编辑新版', async () => {
    const stages = JSON.stringify([
      { id: 'stage-a', title: '起点', description: '主角发现钟塔。', keyEvents: ['拿到密钥'] },
      { id: 'stage-b', title: '对抗', description: '守卫封锁入口。', keyEvents: ['正面冲突'] },
      { id: 'stage-c', title: '抉择', description: '主角决定是否敲钟。', keyEvents: ['作出选择'] },
    ])
    mocks.storyArcStore.arcs = [{
      id: 9,
      projectId: project.id,
      name: '潮汐钟主线',
      type: 'main',
      description: '原版描述',
      stages,
    }]
    mocks.storyArcStore.activeArcId = 9
    let host = await renderPanel()
    await act(async () => Array.from(host.querySelectorAll('button'))
      .find(button => button.textContent === '扩写')!.click())
    expect(mocks.copilot.submitTargetedRequest).toHaveBeenCalledWith(
      expect.stringContaining('扩写现有主线“潮汐钟主线”'),
      expect.objectContaining({
        agentId: 'outline',
        skillId: 'outline.story-arcs',
        storyArcMutationRequest: { operation: 'expand', targetArcId: 9 },
      }),
    )

    const current = mounted.pop()!
    await act(async () => current.root.unmount())
    current.host.remove()
    const pending = candidate()
    pending.payload.label = '扩写主线故事线'
    pending.payload.storyArcMutationRequest = { operation: 'expand', targetArcId: 9 }
    pending.payload.baseSnapshot = {
      arcs: [{ id: 9, name: '潮汐钟主线', type: 'main', description: '原版描述', stages }],
    }
    mocks.copilot.pendingCandidates = [pending]
    host = await renderPanel()
    expect(host.textContent).toContain('原版（冻结）')
    expect(host.textContent).toContain('新版（可编辑）')
    expect(host.querySelector<HTMLTextAreaElement>('textarea[aria-label="扩写主线故事线原版内容"]')?.readOnly)
      .toBe(true)
    expect(host.querySelector<HTMLTextAreaElement>('textarea[aria-label="扩写主线故事线候选内容"]'))
      .not.toBeNull()
  })

  it('故事意图变化时显示确定性过期原因和生产 provenance，不静默覆盖故事线', async () => {
    mocks.storyArcStore.arcs = [{
      id: 12,
      projectId: project.id,
      name: '来源已变化的主线',
      type: 'main',
      description: '现有执行投影',
      stages: '[]',
      sourceStoryCoreId: 7,
      sourceStoryCoreRevision: 1787500000000,
      producerRunId: 33,
      producerCandidateHash: 'abcdef1234567890',
    }]
    mocks.storyArcStore.activeArcId = 12
    mocks.storyArcStore.intentAlignmentByArcId = { 12: 'stale' }
    const host = await renderPanel()
    expect(host.textContent).toContain('过期原因：故事核心意图的冻结 hash 已在这条故事线生成后变化')
    expect(host.textContent).toContain('来源：storyCore #7')
    expect(host.textContent).toContain('运行 #33')
    expect(host.textContent).toContain('候选 abcdef123456')
    expect(mocks.storyArcStore.updateArc).not.toHaveBeenCalled()
  })
})

it('uses selected-language fixed instructions and notices while preserving author fields and avoiding work on a language switch', async () => {
  const originalUrl = location.href
  vi.stubEnv('DEV', true)
  history.replaceState(null, '', '/?i18nPreview=1')
  resetPendingEditCoordinatorForTestsV1()
  await changeLanguage('en')
  try {
    const copy = projectCopyTranslator('en')
    const stage = { id: 'kept-stage', title: '作者阶段 e\u0301 🌙', description: '原始 description', keyEvents: ['保留事件 A', '保留事件 B'] }
    mocks.storyArcStore.arcs = [{ id: 9, projectId: project.id, name: '作者原名', type: 'main', description: '原始说明', stages: JSON.stringify([stage]) }]
    mocks.storyArcStore.activeArcId = 9
    const original = JSON.stringify(mocks.storyArcStore.arcs)
    const host = await renderPanel()
    const clickText = async (text: string) => {
      const button = Array.from(host.querySelectorAll('button')).find(row => row.textContent?.trim() === text)!
      expect(button).toBeTruthy()
      await act(async () => button.click())
    }
    await clickText(copy.text('/source_5c94dd1d60d2ab7586566d1d'))
    const request = mocks.copilot.submitTargetedRequest.mock.lastCall!
    expect(request[1].storyArcMutationRequest).toEqual({ operation: 'expand', targetArcId: 9 })
    expect(request[0]).toContain('作者原名')
    expect(request[0].replaceAll('作者原名', '')).not.toMatch(/\p{Script=Han}/u)
    await act(async () => Array.from(host.querySelectorAll('button')).find(row => row.textContent?.includes(stage.title))!.click())
    await clickText(copy.text('/source_5e7fec94442b98cbd70bbdcd'))
    const append = mocks.copilot.submitTargetedRequest.mock.lastCall!
    expect(append[1].storyArcMutationRequest.stageEvents).toEqual({ version: 1, kind: 'append', stageId: stage.id })
    for (const value of [stage.title, stage.description, ...stage.keyEvents]) expect(append[0]).toContain(value)
    expect([stage.title, stage.description, ...stage.keyEvents, '作者原名'].reduce((text, value) => text.replaceAll(value, ''), append[0])).not.toMatch(/\p{Script=Han}/u)
    await clickText(copy.text('/source_a1ea6dbbb4d4236c2cc16c07'))
    expect(mocks.copilot.submitTargetedRequest.mock.lastCall![1].storyArcMutationRequest.stageEvents.kind).toBe('sort')
    mocks.storyArcStore.addArc.mockRejectedValueOnce(null)
    await act(async () => Array.from(host.querySelectorAll('button')).find(row => row.title === copy.text('/source_e192a1e6af91f75d3f859b4c'))!.click())
    expect(host.textContent).toContain(copy.text('/source_c25dc233d37feb9d11b465fc'))
    expect(mocks.storyArcStore.addArc).toHaveBeenLastCalledWith(expect.objectContaining({ name: copy.text('/source_6c36146b3baf29f2bd75ec30') }), mocks.storyArcStore.loadedScope)
    const calls = [mocks.copilot.submitTargetedRequest.mock.calls.length, mocks.storyArcStore.addArc.mock.calls.length]
    await act(async () => { await changeLanguage('de') })
    expect(host.textContent).toContain(projectCopyTranslator('de').text('/source_c25dc233d37feb9d11b465fc'))
    expect([mocks.copilot.submitTargetedRequest.mock.calls.length, mocks.storyArcStore.addArc.mock.calls.length]).toEqual(calls)
    expect(JSON.stringify(mocks.storyArcStore.arcs)).toBe(original)
  } finally {
    await act(async () => setLang('zh-CN'))
    history.replaceState(null, '', originalUrl)
    resetPendingEditCoordinatorForTestsV1()
    vi.unstubAllEnvs()
  }
})
