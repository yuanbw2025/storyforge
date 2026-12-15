import { prepareLanguageSwitches } from '../helpers/prepare-language-switches'
import * as proseGenerationLocale from '../../src/i18n/prose-generation'
import { REGISTERED_CONTEXT_SOURCE_HASH, registeredContextTranslator } from '../../src/i18n/registered-context'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getLang, setLang } from '../../src/i18n'
import { SUPPORTED_LOCALES } from '../../src/i18n/catalog'
import { PROSE_GENERATION_SOURCE_HASH, translateProseGeneration } from '../../src/i18n/prose-generation'
import { CONSISTENCY_AUDIT_PROMPT_VERSION_V1 } from '../../src/lib/ai/adapters/consistency-audit-adapter'
import { hashCanonicalValue } from '../../src/lib/agent/run/hash'
import { exportProjectJSON, importProjectJSON } from '../../src/lib/export/json-export'
import { inspectConsistencyFindingMessagesV1 } from '../../src/lib/consistency/finding-messages'
import { consistencyFindingMessageParts } from '../../src/i18n/consistency-findings'
import { db } from '../../src/lib/db/schema'
import { AgentTeamBudgetTracker } from '../../src/lib/agent/team-budget'
import { readLatestConsistencyAgentRun, runBackgroundConsistencyAgent } from '../../src/lib/agent/consistency-agent'
import { acquisitionCases } from '../fixtures/i18n/acquisition-text-cases'
import {
  refreshDurableConsistencyAuditFreshnessV1,
  runDurableConsistencyAuditV1,
  type ConsistencyAuditDurableBoundaryV1,
} from '../../src/lib/agent/run/consistency-audit-durable'
import { readAgentRunV1 } from '../../src/lib/agent/run/event-store'
import { buildMemoryArtifactIndexV1 } from '../../src/lib/memory/settlement'
import { generateWorkspaceUid } from '../../src/lib/memory/identity'
import { resolveScopeLike, stampNewRecord } from '../../src/lib/workspace/scope'
import type { Project } from '../../src/lib/types'
import { putCurrentWorkspaceFixtureV1 } from '../helpers/current-workspace'
import { finalizeCurrentFixtureV1 } from '../helpers/current-resource-identity'

prepareLanguageSwitches()

const now = 1_700_000_000_000
const targetText = '林舟再次获得潮汐钥匙。'
const targetHtml = `<p>${targetText}</p>`

async function seedConsistencyProject() {
  const project: Project = {
    id: 92_001,
    name: '记忆收口一致性审计',
    enableMultiWorld: false,
    workspaceUid: generateWorkspaceUid(),
    workspacePurpose: 'independent-work',
    activeWorldId: 92_001,
    activeWorkId: 92_001,
    createdAt: now,
    updatedAt: now,
  }
  await putCurrentWorkspaceFixtureV1(project)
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
  const scope = await resolveScopeLike(project.id!)
  return { project, scope, targetChapterId, targetOutlineId }
}

function runInput(
  fixture: Awaited<ReturnType<typeof seedConsistencyProject>>,
  call: Parameters<typeof runDurableConsistencyAuditV1>[0]['call'],
  overrides: Partial<Parameters<typeof runDurableConsistencyAuditV1>[0]> = {},
) {
  return {
    scope: fixture.scope,
    chapterId: fixture.targetChapterId,
    chapterTitle: '第二章 重逢',
    worldGroupId: null,
    outlineNodeId: fixture.targetOutlineId,
    chapterContent: targetHtml,
    mode: 'deep' as const,
    provider: 'openai' as const,
    model: 'test-consistency-model',
    budget: new AgentTeamBudgetTracker('economy'),
    call,
    ...overrides,
  }
}

describe('MEMORY-CLOSE-1 · 显式一致性审计的 durable Harness 闭环', () => {
  beforeEach(async () => {
    await db.delete()
    await db.open()
  })

  afterEach(() => {
    db.close()
    setLang('zh-CN')
    window.history.replaceState(null, '', '/')
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it.each(SUPPORTED_LOCALES)('%s freezes actual audit instructions before an asynchronous boundary, without changing authority or retry count', async locale => {
    vi.stubEnv('DEV', true)
    window.history.replaceState(null, '', '/?i18nPreview=1')
    setLang(locale)
    const fixture = await seedConsistencyProject()
    let calls = 0
    let system = ''
    const input = runInput(fixture, async messages => {
      calls++
      system = messages[0].content
      const contextText = registeredContextTranslator(locale)
      expect(messages[1].content).toContain(contextText('heldHeading'))
      expect(messages[1].content).toContain(contextText('ledgerHeading'))
      expect(messages[1].content).toContain(contextText('ledgerGain'))
      expect(getLang()).toBe(locale === 'it' ? 'es' : 'it')
      return '{"findings":[]}'
    }, { onDurableBoundary: async boundary => {
      if (boundary === 'context.assembled') setLang(locale === 'it' ? 'es' : 'it')
    } })
    // No explicit locale: the public service must capture it before its first await.
    const result = await runDurableConsistencyAuditV1(input)
    expect(calls).toBe(1)
    expect(system).toContain(translateProseGeneration(locale, 'consistencyFocusDeep'))
    if (locale !== 'zh-CN') expect(system).not.toMatch(/\p{Script=Han}/u)
    const contract = JSON.parse(result.snapshot.run.contractJson!)
    expect(contract.permissions.writeTargets).toEqual([])
    expect(contract.budget.maxModelCalls).toBe(1)
    const binding = {
      version: 1, adapterVersion: 'chapter-consistency-audit-durable-v6', requestSettings: null,
      provider: 'openai', model: 'test-consistency-model', mode: 'deep',
      ...(locale === 'zh-CN' ? {} : { instructionBinding: { locale, sourceHash: PROSE_GENERATION_SOURCE_HASH, registeredContextSourceHash: REGISTERED_CONTEXT_SOURCE_HASH, promptVersion: CONSISTENCY_AUDIT_PROMPT_VERSION_V1 } }),
    }
    expect(contract.runtimeBindingHash).toBe(await hashCanonicalValue(binding))
    expect(result.snapshot.projection.state).toBe('completed')
    expect(result.snapshot.projection.memorySettlement?.state).toBe('settled')
    const before = JSON.stringify(result.candidate)
    setLang(locale)
    const read = await readLatestConsistencyAgentRun({ projectId: fixture.project.id!, chapterId: fixture.targetChapterId })
    expect(JSON.stringify(read?.candidate)).toBe(before)
    expect(calls).toBe(1)
  })

  it('rejects an unsupported instruction locale before allocating a Run or invoking a callback', async () => {
    const fixture = await seedConsistencyProject()
    const call = vi.fn(async () => '{"findings":[]}')
    const before = await db.agentRuns.count()
    await expect(runDurableConsistencyAuditV1(runInput(fixture, call, { locale: 'invalid' as never }))).rejects.toThrow('I18N_UNSUPPORTED_LOCALE')
    expect(await db.agentRuns.count()).toBe(before)
    expect(call).not.toHaveBeenCalled()
  })

  it('一次 Deep Audit 形成 ContextManifest、候选检查点、终态验收和原子记忆结算', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    const result = await runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return JSON.stringify({ findings: [] })
    }))

    expect(calls).toBe(1)
    expect(result.reusedCheckpoint).toBe(false)
    expect(result.snapshot.projection.state).toBe('completed')
    expect(result.snapshot.projection.memorySettlement).toMatchObject({
      state: 'settled',
      workspaceDirty: true,
    })
    expect(result.snapshot.events.map(event => event.type)).toEqual(expect.arrayContaining([
      'context.assembled',
      'model.requested',
      'model.responded',
      'checkpoint.created',
      'candidate.persisted',
      'step.succeeded',
      'verification.accepted',
      'memory.settlement.recorded',
    ]))
    expect(result.candidate.durable).toMatchObject({
      runId: result.snapshot.run.id,
      stepId: 'chapter:consistency-audit',
      attempt: 1,
    })
    expect(result.run.event.durableRunId).toBe(result.snapshot.run.id)
    const checkpoint = await db.agentRunCheckpoints.where('runId').equals(result.snapshot.run.id).last()
    expect(JSON.parse(checkpoint!.resumePayloadJson!)).toMatchObject({
      type: 'consistency-agent',
      durable: { runId: result.snapshot.run.id },
    })

    const index = await buildMemoryArtifactIndexV1(fixture.project.id!)
    expect(index.runs).toHaveLength(1)
    expect(index.runs[0]).toMatchObject({
      settlementSource: 'terminal-event',
      settlementReceiptHash: result.snapshot.projection.memorySettlement?.receiptHash,
    })
  })

  it('模型响应格式损坏时以 incomplete 终态结算，且不保存兼容报告', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    await expect(runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return '不是 JSON'
    }))).rejects.toThrow('JSON 无法解析')

    expect(calls).toBe(1)
    const row = await db.agentRuns.orderBy('id').last()
    const snapshot = await readAgentRunV1(fixture.scope, row!.id!)
    expect(snapshot.projection.state).toBe('failed')
    expect(snapshot.projection.memorySettlement).toMatchObject({ state: 'incomplete' })
    expect(await db.agentEvents.count()).toBe(0)
  })

  it('Fast Guard 实际读取本章计划与完整预算的规则，但不把计划当成完成事实', async () => {
    const fixture = await seedConsistencyProject()
    await db.outlineNodes.update(fixture.targetOutlineId, { summary: '午时前带回材料，完成后才有奖励。' })
    await db.detailedOutlines.add(stampNewRecord(fixture.scope, 'detailedOutlines', {
      projectId: fixture.project.id!, outlineNodeId: fixture.targetOutlineId,
      scenes: [{ sceneId: 'gate', title: '核实数量', summary: '检查实物后再修改账簿。', characterIds: [], location: '', conflict: '', pace: 'medium', estimatedWords: 500, notes: '', entryState: '三份药材仍在柜中。' }],
      openingHook: '', endingCliffhanger: '', lastUsedSummary: '', createdAt: now, updatedAt: now,
    }, { owner: 'work' }))
    const result = await runDurableConsistencyAuditV1(runInput(fixture, async messages => {
      const prompt = messages.map(message => message.content).join('\n')
      expect(prompt).toContain('午时前带回材料')
      expect(prompt).toContain('三份药材仍在柜中')
      expect(prompt).toContain('潮汐钥匙只能获得一次')
      return '{"findings":[]}'
    }, { mode: 'fast' }))
    expect(result.snapshot.contract.permissions.contextSourceKeys).toEqual(expect.arrayContaining(['chapterOutline', 'detailedOutline']))
    expect(result.candidate.context.included).toEqual(expect.arrayContaining(['chapterOutline', 'detailedOutline', 'creativeRules']))
    expect(result.candidate.context.truncated).toEqual([])
  })

  it('无效引文不是无问题报告：原响应留痕、单次失败、不保存空候选或修改原稿', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    const raw = JSON.stringify({ findings: [{ category: '持有物', severity: 'hard', quote: '虚构的正文', evidence: [], reason: '无效定位' }] })
    await expect(runDurableConsistencyAuditV1(runInput(fixture, async () => { calls++; return raw }))).rejects.toThrow('引文、证据无效')
    const row = await db.agentRuns.orderBy('id').last()
    const snapshot = await readAgentRunV1(fixture.scope, row!.id!)
    expect(calls).toBe(1)
    expect(snapshot.projection.state).toBe('failed')
    expect(snapshot.events.some(event => event.type === 'model.responded')).toBe(true)
    expect(await readLatestConsistencyAgentRun({ projectId: fixture.project.id!, chapterId: fixture.targetChapterId })).toBeNull()
    expect((await db.chapters.get(fixture.targetChapterId))?.content).toBe(targetHtml)
    const retained = (await db.agentRunArtifacts.toArray()).filter(artifact => artifact.artifactKind === 'raw-response')
    expect(retained).toHaveLength(1)
    expect(JSON.parse(retained[0].content!).raw).toBe(raw)
  })

  it('length结束的有效JSON也保留原响应后失败，不保存无问题报告', async () => {
    const fixture = await seedConsistencyProject()
    await expect(runDurableConsistencyAuditV1(runInput(fixture, async () => ({ raw: '{"findings":[]}', completion: 'incomplete', finishReason: 'length' })))).rejects.toThrow('响应未完整结束')
    const retained = (await db.agentRunArtifacts.toArray()).find(artifact => artifact.artifactKind === 'raw-response')!
    expect(JSON.parse(retained.content!)).toMatchObject({ raw: '{"findings":[]}', completion: 'incomplete', finishReason: 'length' })
    expect(await db.agentEvents.count()).toBe(0)
    const row = await db.agentRuns.orderBy('id').last()
    expect((await readAgentRunV1(fixture.scope, row!.id!)).projection.state).toBe('failed')
  })

  it('模型结果未知时不自动重试；只有作者再次触发才取消旧 Run 并创建一次新调用', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    await expect(runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      throw new Error('network outcome unknown')
    }))).rejects.toThrow('network outcome unknown')

    const pausedRow = await db.agentRuns.orderBy('id').last()
    expect((await readAgentRunV1(fixture.scope, pausedRow!.id!)).projection.state).toBe('paused')
    expect(calls).toBe(1)

    const completed = await runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return JSON.stringify({ findings: [] })
    }))
    expect(calls).toBe(2)
    expect(completed.snapshot.projection.state).toBe('completed')
    const old = await readAgentRunV1(fixture.scope, pausedRow!.id!)
    expect(old.projection.state).toBe('cancelled')
    expect(old.projection.memorySettlement).toMatchObject({ state: 'incomplete' })
  })

  it('候选检查点后中断时，下一次显式触发直接恢复并且不再调用模型', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    await expect(runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return JSON.stringify({ findings: [] })
    }, {
      onDurableBoundary: (boundary: ConsistencyAuditDurableBoundaryV1) => {
        if (boundary === 'candidate.checkpoint') throw new Error('simulated process interruption')
      },
    }))).rejects.toThrow('simulated process interruption')
    expect(calls).toBe(1)

    const recovered = await runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return JSON.stringify({ findings: [] })
    }))
    expect(calls).toBe(1)
    expect(recovered.reusedCheckpoint).toBe(true)
    expect(recovered.snapshot.projection.state).toBe('completed')
  })

  it('编辑器正文未保存时在创建 Run 和产生 token 前停止', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    await expect(runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return JSON.stringify({ findings: [] })
    }, { chapterContent: '<p>尚未保存的新正文</p>' }))).rejects.toThrow('尚未稳定保存')
    expect(calls).toBe(0)
    expect(await db.agentRuns.count()).toBe(0)
  })

  it.each(Object.entries(acquisitionCases))('%s reaches both zero-token background checks and the registered durable audit', async (language, row) => {
    const fixture = await seedConsistencyProject()
    const text = row.positive[0], html = `<p>${text}</p>`
    await db.chapters.update(fixture.targetChapterId, { content: html })
    await db.itemLedger.where('projectId').equals(fixture.project.id!).modify({ itemName: row.item, heldByName: 'Alice' })
    const budget = new AgentTeamBudgetTracker('economy')
    const background = await runBackgroundConsistencyAgent({ projectId: fixture.project.id!, chapterId: fixture.targetChapterId,
      chapterTitle: 'Native acquisition', worldGroupId: null, chapterContent: html, budget })
    expect(background.findings).toHaveLength(1)
    expect(background.findings[0]).toMatchObject({ severity: 'risk', quote: text })
    expect(budget.snapshot()).toMatchObject({ calls: 0, usedTokens: 0 })
    expect(background.context.inputTokens).toBe(0)
    const call = vi.fn(async () => '{"findings":[]}')
    const result = await runDurableConsistencyAuditV1(runInput(fixture, call, {
      locale: language as keyof typeof acquisitionCases, chapterContent: html,
    }))
    expect(call).toHaveBeenCalledOnce()
    expect(result.candidate.findings).toEqual(background.findings)
    expect(result.snapshot.projection.state).toBe('completed')
    expect(result.snapshot.contract.permissions.writeTargets).toEqual([])
    const saved = await readLatestConsistencyAgentRun({ projectId: fixture.project.id!, chapterId: fixture.targetChapterId })
    expect(saved?.candidate.findings).toEqual(background.findings)
    expect((await db.chapters.get(fixture.targetChapterId))!.content).toBe(html)
  })

  it.each(SUPPORTED_LOCALES)('%s finding identities survive registered backup/import without carrying audit authority', async locale => {
    const fixture = await seedConsistencyProject()
    const call = vi.fn(async () => '{"findings":[]}')
    const result = await runDurableConsistencyAuditV1(runInput(fixture, call, { locale }))
    const original = result.candidate.findings.find(finding => finding.systemText)!
    expect(original).toBeDefined()
    const inspected = inspectConsistencyFindingMessagesV1(original)
    expect(inspected.state).toBe('system')
    if (inspected.state !== 'system') throw new Error('Expected a deterministic system identity')
    const displayed = consistencyFindingMessageParts(locale, inspected.messages.reason)
    const sourceEvent = await db.agentEvents.get(result.run.event.id!)
    const backup = await exportProjectJSON(fixture.project.id!)
    expect(backup.agentEvents.map(event => event.payload)).toContain(sourceEvent!.payload)
    const importedId = await importProjectJSON(backup)
    const imported = (await db.agentEvents.where('projectId').equals(importedId).toArray()).find(event => event.kind === 'candidate' && event.payload.includes('consistency-agent'))!
    const restored = JSON.parse(imported.payload).findings.find((finding: { systemText?: unknown }) => finding.systemText)
    expect(restored).toEqual(original)
    const restoredIdentity = inspectConsistencyFindingMessagesV1(restored)
    expect(restoredIdentity.state).toBe('system')
    if (restoredIdentity.state !== 'system') throw new Error('Expected the same display identity')
    expect(consistencyFindingMessageParts(locale, restoredIdentity.messages.reason)).toEqual(displayed)
    const importedRun = (await db.agentRuns.where('projectId').equals(importedId).toArray())[0]
    expect(importedRun.status).not.toBe('completed')
    expect(importedRun.terminalReceiptHash).toBeNull()
    const importedScope = await resolveScopeLike(importedId)
    const rebound = await readAgentRunV1(importedScope, importedRun.id!)
    expect(rebound.events.some(event => event.type === 'verification.staled' && event.payload.reason === 'project-import-scope-rebound')).toBe(true)
    const importedChapter = (await db.chapters.where('projectId').equals(importedId).toArray()).find(chapter => chapter.title === '第二章 重逢')!
    expect(await readLatestConsistencyAgentRun({ projectId: importedId, chapterId: importedChapter.id! })).toBeNull()
    expect(await db.agentEvents.get(sourceEvent!.id!)).toEqual(sourceEvent)
    expect(await db.chapters.get(fixture.targetChapterId)).toMatchObject({ content: targetHtml })
    expect(call).toHaveBeenCalledOnce()
  })

  it.each(SUPPORTED_LOCALES)('%s checkpoint recovery preserves original report and instruction binding after language changes', async locale => {
    const fixture = await seedConsistencyProject()
    const call = vi.fn(async () => '{"findings":[]}')
    await expect(runDurableConsistencyAuditV1(runInput(fixture, call, {
      locale, onDurableBoundary: boundary => { if (boundary === 'candidate.checkpoint') throw new Error('SYNTHETIC_INTERRUPTION') },
    }))).rejects.toThrow('SYNTHETIC_INTERRUPTION')
    expect(call).toHaveBeenCalledOnce()
    const checkpoint = await db.agentRunCheckpoints.orderBy('id').last()
    const original = JSON.parse(checkpoint!.resumePayloadJson!)
    const run = await db.agentRuns.get(checkpoint!.runId)
    const originalContract = run!.contractJson
    const resumeCall = vi.fn(async () => '{"findings":[]}')
    const recovered = await runDurableConsistencyAuditV1(runInput(fixture, resumeCall, { locale: locale === 'fr' ? 'de' : 'fr' }))
    expect(resumeCall).not.toHaveBeenCalled()
    expect(recovered.candidate).toEqual(original)
    expect(recovered.snapshot.run.contractJson).toBe(originalContract)
    expect(recovered.reusedCheckpoint).toBe(true)
    expect(recovered.snapshot.projection.state).toBe('completed')
    expect(await db.agentRuns.count()).toBe(1)
  })

  it('concurrent language choices share the first author-started request instead of duplicating model calls', async () => {
    const fixture = await seedConsistencyProject()
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    let entered!: () => void
    const callbackEntered = new Promise<void>(resolve => { entered = resolve })
    const firstCall = vi.fn(async (messages: Parameters<Parameters<typeof runDurableConsistencyAuditV1>[0]['call']>[0]) => {
      expect(messages[0].content).toContain(translateProseGeneration('fr', 'consistencyFocusDeep'))
      entered()
      await gate
      return '{"findings":[]}'
    })
    const secondCall = vi.fn(async () => '{"findings":[]}')
    const first = runDurableConsistencyAuditV1(runInput(fixture, firstCall, { locale: 'fr' }))
    const second = runDurableConsistencyAuditV1(runInput(fixture, secondCall, { locale: 'es' }))
    try {
      await Promise.race([callbackEntered, Promise.all([first, second]).then(() => { throw new Error('Expected a pending model callback') })])
    } finally { release() }
    const [left, right] = await Promise.all([first, second])
    expect(firstCall).toHaveBeenCalledOnce()
    expect(secondCall).not.toHaveBeenCalled()
    expect(left.snapshot.run.id).toBe(right.snapshot.run.id)
    expect(await db.agentRuns.count()).toBe(1)
  })

  it('reserves the first language while its resources are still loading, before any Run allocation', async () => {
    const fixture = await seedConsistencyProject()
    const prepare = proseGenerationLocale.prepareProseGenerationLocale
    let release!: () => void
    const loading = new Promise<void>(resolve => { release = resolve })
    const spy = vi.spyOn(proseGenerationLocale, 'prepareProseGenerationLocale').mockImplementation(async locale => {
      if (locale === 'fr') await loading
      return prepare(locale)
    })
    const firstCall = vi.fn(async (messages: Parameters<Parameters<typeof runDurableConsistencyAuditV1>[0]['call']>[0]) => {
      expect(messages[0].content).toContain(translateProseGeneration('fr', 'consistencyFocusDeep'))
      return '{"findings":[]}'
    })
    const secondCall = vi.fn(async () => '{"findings":[]}')
    const first = runDurableConsistencyAuditV1(runInput(fixture, firstCall, { locale: 'fr' }))
    const second = runDurableConsistencyAuditV1(runInput(fixture, secondCall, { locale: 'es', chapterContent: `<div>${targetText}</div>` }))
    const requestedLocales = spy.mock.calls.map(([locale]) => locale)
    let runsBeforeReady = -1
    try { runsBeforeReady = await db.agentRuns.count() } finally { release() }
    const [left, right] = await Promise.all([first, second])
    expect(requestedLocales).toEqual(['fr']); expect(runsBeforeReady).toBe(0)
    expect(firstCall).toHaveBeenCalledOnce(); expect(secondCall).not.toHaveBeenCalled()
    expect(left.snapshot.run.id).toBe(right.snapshot.run.id)
    expect(await db.agentRuns.count()).toBe(1)
  })

  it('releases a shared failed locale preparation so an explicit retry can start without a phantom Run', async () => {
    const fixture = await seedConsistencyProject()
    const failure = new Error('SYNTHETIC_LOCALE_LOAD_FAILURE')
    const prepare = vi.spyOn(proseGenerationLocale, 'prepareProseGenerationLocale').mockRejectedValue(failure)
    const call = vi.fn(async () => '{"findings":[]}')
    const first = runDurableConsistencyAuditV1(runInput(fixture, call, { locale: 'fr' }))
    const second = runDurableConsistencyAuditV1(runInput(fixture, call, { locale: 'es' }))
    const failed = await Promise.allSettled([first, second])
    expect(failed).toEqual([{ status: 'rejected', reason: failure }, { status: 'rejected', reason: failure }])
    expect(prepare).toHaveBeenCalledOnce(); expect(call).not.toHaveBeenCalled()
    expect(await db.agentRuns.count()).toBe(0)
    prepare.mockRestore()
    const retry = await runDurableConsistencyAuditV1(runInput(fixture, call, { locale: 'fr' }))
    expect(call).toHaveBeenCalledOnce(); expect(retry.snapshot.projection.state).toBe('completed')
    expect(await db.agentRuns.count()).toBe(1)
  })

  it('长正文不再受 Fast Guard 旧配额拒绝，完整交付且保留原稿', async () => {
    const fixture = await seedConsistencyProject()
    const longHtml = `<p>${'资源每次消耗都需要核对。'.repeat(6000)}</p>`
    await db.chapters.update(fixture.targetChapterId, { content: longHtml })
    let calls = 0
    const result = await runDurableConsistencyAuditV1(runInput(fixture, async messages => {
      calls++
      expect(messages.map(message => message.content).join('\n')).toContain('资源每次消耗都需要核对。'.repeat(6000))
      return '{"findings":[]}'
    }, { mode: 'fast', chapterContent: longHtml, budget: new AgentTeamBudgetTracker('service-capacity') }))
    expect(calls).toBe(1)
    expect(result.snapshot.projection.state).toBe('completed')
    expect(result.candidate.findings).toEqual([])
    expect((await db.chapters.get(fixture.targetChapterId))?.content).toBe(longHtml)
  })

  it('同章同模式同正文并发点击共享一个 single-flight Run 与一次模型调用', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    let release!: () => void
    const gate = new Promise<void>(resolve => { release = resolve })
    let entered!: () => void
    const callbackEntered = new Promise<void>(resolve => { entered = resolve })
    const first = runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      entered()
      await gate
      return JSON.stringify({ findings: [] })
    }))
    const second = runDurableConsistencyAuditV1(runInput(fixture, async () => {
      calls += 1
      return JSON.stringify({ findings: [] })
    }))
    try {
      await Promise.race([callbackEntered, Promise.all([first, second]).then(() => { throw new Error('Expected a pending model callback') })])
    } finally { release() }
    const [left, right] = await Promise.all([first, second])
    expect(calls).toBe(1)
    expect(left.snapshot.run.id).toBe(right.snapshot.run.id)
    expect(await db.agentRuns.count()).toBe(1)
  })

  it('正文变化会使 durable 审计的终态凭据过期并清除原记忆结算', async () => {
    const fixture = await seedConsistencyProject()
    const completed = await runDurableConsistencyAuditV1(runInput(fixture, async () => (
      JSON.stringify({ findings: [] })
    )))
    await db.chapters.update(fixture.targetChapterId, {
      content: '<p>林舟把潮汐钥匙交给守门人。</p>',
      updatedAt: now + 1,
    })

    const freshness = await refreshDurableConsistencyAuditFreshnessV1({
      scope: fixture.scope,
      candidate: completed.candidate,
    })
    expect(freshness.current).toBe(false)
    expect(freshness.snapshot?.events.at(-1)?.type).toBe('verification.staled')
    expect(freshness.snapshot?.projection.terminalReceiptHash).toBeUndefined()
    expect(freshness.snapshot?.projection.memorySettlement).toBeUndefined()
  })

  it('只改章纲而正文不变也会使显式审计过期，查看不会追加模型调用', async () => {
    const fixture = await seedConsistencyProject()
    let calls = 0
    const completed = await runDurableConsistencyAuditV1(runInput(fixture, async () => { calls++; return '{"findings":[]}' }))
    expect((await refreshDurableConsistencyAuditFreshnessV1({ scope: fixture.scope, candidate: completed.candidate })).current).toBe(true)
    await db.outlineNodes.update(fixture.targetOutlineId, { summary: '改为今晚截止，不能提前领到奖励。', updatedAt: now + 1 })
    const refreshed = await refreshDurableConsistencyAuditFreshnessV1({ scope: fixture.scope, candidate: completed.candidate })
    expect(refreshed.current).toBe(false)
    expect(refreshed.snapshot?.events.at(-1)?.type).toBe('verification.staled')
    expect(calls).toBe(1)
    expect((await db.chapters.get(fixture.targetChapterId))?.content).toBe(targetHtml)
  })

  it('页面恢复拒绝只有兼容缓存、没有 durable Run 权威账本的幽灵报告', async () => {
    const fixture = await seedConsistencyProject()
    const completed = await runDurableConsistencyAuditV1(runInput(fixture, async () => (
      JSON.stringify({ findings: [] })
    )))
    expect(await readLatestConsistencyAgentRun({
      projectId: fixture.project.id!,
      chapterId: fixture.targetChapterId,
    })).not.toBeNull()

    await db.agentRuns.delete(completed.snapshot.run.id)
    expect(await db.agentEvents.count()).toBe(1)
    expect(await readLatestConsistencyAgentRun({
      projectId: fixture.project.id!,
      chapterId: fixture.targetChapterId,
    })).toBeNull()
  })
})
