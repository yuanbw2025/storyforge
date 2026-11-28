import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { translateProseGeneration } from '../../src/i18n/prose-generation'
import { db } from '../../src/lib/db/schema'
import {
  isConsistencyAgentCurrent,
  persistConsistencyAgentCandidate,
  readLatestConsistencyAgentRun,
  runBackgroundConsistencyAgent,
  runConsistencyAgent,
} from '../../src/lib/agent/consistency-agent'
import { discoverModelCapacityV1, resetModelCapacityForTestsV1 } from '../../src/lib/ai/model-capacity'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { fingerprintSettingSource } from '../../src/lib/fact-ledger/setting-assertions'
import { stampNewRecord } from '../../src/lib/workspace/scope'
import type { Project, TemporalFact, WorkspaceScope } from '../../src/lib/types'
import { putCurrentWorkspaceFixtureV1 } from '../helpers/current-workspace'
import { finalizeCurrentFixtureV1 } from '../helpers/current-resource-identity'

const now = 1_700_000_000_000
const targetText = '林舟再次获得潮汐钥匙。'
const targetHtml = `<p>${targetText}</p>`

async function seedConsistencyProject() {
  const project: Project = {
    id: 82001,
    workspaceUid: 'WS-00000000-0000-4000-8000-000000082001',
    workspacePurpose: 'independent-work',
    name: '一致性 Agent 测试',
    enableMultiWorld: false,
    activeWorldId: 82001,
    activeWorkId: 82001,
    createdAt: now,
    updatedAt: now,
  }
  const scope = await putCurrentWorkspaceFixtureV1(project)
  await db.creativeRules.add({
    projectId: project.id!,
    writingStyle: '',
    narrativePOV: 'third-limited',
    atmosphere: '',
    prohibitions: '[]',
    consistencyRules: JSON.stringify(['潮汐钥匙只能获得一次']),
    specialRequirements: '',
    citedReferenceIds: '[]',
    createdAt: now,
    updatedAt: now,
  })
  const volumeId = await db.outlineNodes.add({
    projectId: project.id!,
    parentId: null,
    type: 'volume',
    title: '第一卷',
    summary: '',
    order: 0,
    createdAt: now,
    updatedAt: now,
  })
  const firstOutlineId = await db.outlineNodes.add({
    projectId: project.id!,
    parentId: volumeId,
    type: 'chapter',
    title: '第一章 得钥',
    summary: '',
    order: 0,
    createdAt: now,
    updatedAt: now,
  })
  const targetOutlineId = await db.outlineNodes.add({
    projectId: project.id!,
    parentId: volumeId,
    type: 'chapter',
    title: '第二章 重逢',
    summary: '',
    order: 1,
    createdAt: now,
    updatedAt: now,
  })
  const firstChapterId = await db.chapters.add({
    projectId: project.id!,
    outlineNodeId: firstOutlineId,
    title: '第一章 得钥',
    content: '<p>林舟拾起潮汐钥匙。</p>',
    wordCount: 10,
    status: 'draft',
    order: 0,
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  const targetChapterId = await db.chapters.add({
    projectId: project.id!,
    outlineNodeId: targetOutlineId,
    title: '第二章 重逢',
    content: targetHtml,
    wordCount: targetText.length,
    status: 'draft',
    order: 1,
    notes: '',
    createdAt: now,
    updatedAt: now,
  })
  await db.characters.add({
    projectId: project.id!,
    name: '林舟',
    roleWeight: 'main',
    moralAxis: 'good',
    orderAxis: 'neutral',
    shortDescription: '',
    appearance: '',
    personality: '',
    background: '',
    motivation: '',
    abilities: '',
    relationships: '',
    arc: '',
    createdAt: now,
    updatedAt: now,
  })
  await db.itemLedger.add({
    projectId: project.id!,
    itemName: '潮汐钥匙',
    heldByName: '林舟',
    action: 'gain',
    quantity: 1,
    chapterId: firstChapterId,
    chapterTitle: '第一章 得钥',
    note: '',
    createdAt: now,
  })
  await finalizeCurrentFixtureV1(project.id!)
  return { project, scope, targetChapterId, targetOutlineId }
}

async function addConfirmedCanon(scope: WorkspaceScope) {
  const value = '潮汐钥匙 ×1'
  const sourceWorldviewId = await db.worldviews.add(stampNewRecord(scope, 'worldviews', {
    projectId: scope.projectId, worldOrigin: value, createdAt: now, updatedAt: now,
  }, { owner: 'world' }))
  return db.temporalFacts.add(stampNewRecord<TemporalFact>(scope, 'temporalFacts', {
    projectId: scope.projectId, worldGroupId: null, subjectName: '世界规则', predicate: 'magicSource', value,
    factKind: 'state', sourceType: 'setting', sourceWorldviewId, sourceRecordTable: 'worldviews',
    sourceField: 'worldOrigin', sourceFingerprint: fingerprintSettingSource(value),
    status: 'confirmed', locked: false, createdAt: now, updatedAt: now,
  }, { owner: 'work' }))
}

describe('AGENT-1 27.2c · 一致性 Agent', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  afterEach(() => {
    db.close()
    vi.restoreAllMocks()
    resetModelCapacityForTestsV1()
  })

  it.each(SUPPORTED_LOCALES)('%s indexes the actual translated request without moving source-relative citation spans', async locale => {
    const { project, scope, targetChapterId, targetOutlineId } = await seedConsistencyProject()
    await addConfirmedCanon(scope)
    let traced = false
    const call = vi.fn(async () => '{"findings":[]}')
    const candidate = await runConsistencyAgent({
      locale, scope, projectId: project.id!, chapterId: targetChapterId, outlineNodeId: targetOutlineId,
      chapterTitle: 'Second chapter 😀 {heading}', worldGroupId: null, chapterContent: targetHtml,
      mode: 'deep', budget: new AgentTeamBudgetTracker('economy'), call,
      trace: { contextAssembled: async ({ assembled, messages, citationIndex, citationIndexHash }) => {
        traced = true
        expect(messages[0].content).toContain(translateProseGeneration(locale, 'consistencyFocusDeep'))
        expect(citationIndexHash).toMatch(/^[a-f0-9]{64}$/u)
        expect(citationIndex.segments.length).toBeGreaterThan(0)
        for (const segment of citationIndex.segments) {
          const delivered = assembled.segments[assembled.included.indexOf(segment.key)].content
          expect(messages[1].content.slice(segment.start, segment.end)).toBe(delivered)
          expect(segment.versionHash).toMatch(/^[a-f0-9]{64}$/u)
          for (const source of citationIndex.sources.filter(source => source.sourceKey === segment.key)) {
            expect(source.start).toBeGreaterThanOrEqual(0)
            expect(source.end).toBeLessThanOrEqual(delivered.length)
            expect(delivered.slice(source.start, source.end)).toContain(source.sourceType === 'canon' ? '潮汐钥匙' : '')
          }
        }
      } },
    })
    expect(traced).toBe(true)
    expect(call).toHaveBeenCalledOnce()
    expect(candidate.context.citationIndexHash).toMatch(/^[a-f0-9]{64}$/u)
  })

  it('后台 Fast Guard 只跑确定性检查，模型调用与上下文 token 均为零', async () => {
    const { project, targetChapterId } = await seedConsistencyProject()
    const candidate = await runBackgroundConsistencyAgent({
      projectId: project.id!,
      chapterId: targetChapterId,
      chapterTitle: '第二章 重逢',
      worldGroupId: null,
      chapterContent: targetHtml,
      budget: new AgentTeamBudgetTracker('economy'),
    })

    expect(candidate.mode).toBe('background')
    expect(candidate.budget.calls).toBe(0)
    expect(candidate.budget.usedTokens).toBe(0)
    expect(candidate.context).toMatchObject({
      included: [],
      inputTokens: 0,
      inputBudget: 0,
    })
    expect(candidate.findings).toHaveLength(1)
    expect(candidate.findings[0]).toMatchObject({
      category: '物品持有连续性',
      quote: targetText,
    })
  })

  it('显式 Fast Guard 最多一次模型调用，准确正文与证据引用可以进入报告', async () => {
    const { project, scope, targetChapterId, targetOutlineId } = await seedConsistencyProject()
    const factId = await addConfirmedCanon(scope)
    let calls = 0
    let sentCreativeRule = false
    const candidate = await runConsistencyAgent({
      scope,
      projectId: project.id!,
      chapterId: targetChapterId,
      outlineNodeId: targetOutlineId,
      chapterTitle: '第二章 重逢',
      worldGroupId: null,
      chapterContent: targetHtml,
      mode: 'fast',
      budget: new AgentTeamBudgetTracker('economy'),
      call: async messages => {
        calls += 1
        sentCreativeRule = messages.some(message => (
          message.content.includes('一致性规则：潮汐钥匙只能获得一次')
        ))
        return JSON.stringify({
          findings: [{
            category: '物品',
            severity: 'hard',
            quote: targetText,
            evidence: [{
              sourceType: 'canon',
              sourceId: factId,
              quote: '潮汐钥匙 ×1',
            }],
            reason: '正文重复写成获得。',
          }],
          cognitionReferences: [],
          lifecycleReferences: [],
        })
      },
    })

    expect(calls).toBe(1)
    expect(sentCreativeRule).toBe(true)
    expect(candidate.context.included).toContain('creativeRules')
    expect(candidate.budget.calls).toBe(1)
    expect(candidate.context.inputTokens).toBeLessThanOrEqual(16_000)
    expect(candidate.findings.some(finding => (
      finding.category === '物品' && finding.severity === 'hard'
    ))).toBe(true)
  })

  it('显式审计保留完整连接的已证实容量，不退回未知模型的小窗口', async () => {
    const { project, scope, targetChapterId, targetOutlineId } = await seedConsistencyProject()
    const config = { provider: 'ollama' as const, model: 'consistency-service-test',
      baseUrl: 'https://consistency-capacity.invalid/v1', apiKey: '', temperature: 0, maxTokens: 16_000 }
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify({
      models: [{ model: config.model, context_length: 128_000 }],
    }), { headers: { 'Content-Type': 'application/json' } }))
    const modelCapacity = await discoverModelCapacityV1(config, fetcher)
    expect(modelCapacity.confidence).toBe('service')
    let calls = 0
    const candidate = await runConsistencyAgent({
      scope, projectId: project.id!, chapterId: targetChapterId, outlineNodeId: targetOutlineId,
      chapterTitle: '第二章 重逢', worldGroupId: null, chapterContent: targetHtml, mode: 'deep',
      provider: config.provider, model: config.model, modelConfig: { ...config, modelCapacity },
      budget: new AgentTeamBudgetTracker('economy'),
      call: async () => { calls++; return JSON.stringify({ findings: [], cognitionReferences: [], lifecycleReferences: [] }) },
    })
    expect(candidate.context.inputBudget).toBeGreaterThan(16_000)
    // Assembly uses the full verified service input window. The shared client
    // checks the complete request/output reservation, as on the unchanged base.
    expect(candidate.context.inputBudget).toBe(128_000)
    expect(calls).toBe(1)
    expect(fetcher).toHaveBeenCalledTimes(1)
  })

  it.each(['正文', '证据'] as const)('混入伪造%s时整份拒绝，不保存有效子集或自动重发', async kind => {
    const { project, scope, targetChapterId, targetOutlineId } = await seedConsistencyProject()
    const factId = await addConfirmedCanon(scope)
    const budget = new AgentTeamBudgetTracker('economy')
    const valid = {
      category: '物品', severity: 'hard', quote: targetText,
      evidence: [{ sourceType: 'canon', sourceId: factId, quote: '潮汐钥匙 ×1' }],
      reason: '正文重复写成获得。',
    }
    const invalid = kind === '正文'
      ? { ...valid, quote: '正文里没有这句话。' }
      : { ...valid, evidence: [{ sourceType: 'canon', sourceId: 999, quote: '证据上下文里不存在。' }] }
    let calls = 0
    await expect(runConsistencyAgent({
      scope,
      projectId: project.id!, chapterId: targetChapterId, outlineNodeId: targetOutlineId,
      chapterTitle: '第二章 重逢', worldGroupId: null, chapterContent: targetHtml,
      mode: 'fast', budget,
      call: async () => {
        calls += 1
        return JSON.stringify({ findings: [valid, invalid], cognitionReferences: [], lifecycleReferences: [] })
      },
    })).rejects.toThrow('引文、证据无效')
    expect(calls).toBe(1)
    expect(budget.snapshot().calls).toBe(1)
    expect(await db.agentEvents.count()).toBe(0)
    expect((await db.chapters.get(targetChapterId))?.content).toBe(targetHtml)
  })

  it('报告写入归档事件流后可刷新恢复，同正文同模式重跑只更新一个事件', async () => {
    const { project, targetChapterId } = await seedConsistencyProject()
    const candidate = await runBackgroundConsistencyAgent({
      projectId: project.id!,
      chapterId: targetChapterId,
      chapterTitle: '第二章 重逢',
      worldGroupId: null,
      chapterContent: targetHtml,
      budget: new AgentTeamBudgetTracker('economy'),
    })
    const first = await persistConsistencyAgentCandidate(candidate)
    const second = await persistConsistencyAgentCandidate({
      ...candidate,
      createdAt: candidate.createdAt + 1,
    })

    expect(second.event.id).toBe(first.event.id)
    expect(await db.agentConversations.count()).toBe(1)
    expect(await db.agentEvents.count()).toBe(1)
    const restored = await readLatestConsistencyAgentRun({
      projectId: project.id!,
      chapterId: targetChapterId,
    })
    expect(restored?.candidate.findings[0].quote).toBe(targetText)
    expect(restored?.conversation.status).toBe('archived')
    expect(await isConsistencyAgentCurrent(restored!.candidate)).toBe(true)
  })

  it('正文变化后旧报告仍可查看但会过期，检测过程不写任何业务表', async () => {
    const { project, targetChapterId } = await seedConsistencyProject()
    const candidate = await runBackgroundConsistencyAgent({
      projectId: project.id!,
      chapterId: targetChapterId,
      chapterTitle: '第二章 重逢',
      worldGroupId: null,
      chapterContent: targetHtml,
      budget: new AgentTeamBudgetTracker('economy'),
    })
    await persistConsistencyAgentCandidate(candidate)
    const before = {
      items: await db.itemLedger.count(),
      facts: await db.temporalFacts.count(),
      states: await db.stateCards.count(),
      chapters: await db.chapters.count(),
    }

    await db.chapters.update(targetChapterId, {
      content: '<p>林舟取出潮汐钥匙。</p>',
    })

    expect(await isConsistencyAgentCurrent(candidate)).toBe(false)
    expect({
      items: await db.itemLedger.count(),
      facts: await db.temporalFacts.count(),
      states: await db.stateCards.count(),
      chapters: await db.chapters.count(),
    }).toEqual(before)
  })

  it('模型返回非 JSON 时显式失败，不保存半份报告', async () => {
    const { project, scope, targetChapterId, targetOutlineId } = await seedConsistencyProject()
    await expect(runConsistencyAgent({
      scope,
      projectId: project.id!,
      chapterId: targetChapterId,
      outlineNodeId: targetOutlineId,
      chapterTitle: '第二章 重逢',
      worldGroupId: null,
      chapterContent: targetHtml,
      mode: 'deep',
      budget: new AgentTeamBudgetTracker('economy'),
      call: async () => '这不是 JSON',
    })).rejects.toThrow('无法解析')
    expect(await db.agentEvents.count()).toBe(0)
  })
})
