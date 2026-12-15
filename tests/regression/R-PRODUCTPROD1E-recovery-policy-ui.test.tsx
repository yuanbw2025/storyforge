import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { changeLanguage, getLang, setLang } from '../../src/i18n'
import ProductProductionStudio from '../../src/components/product/ProductProductionStudio'
import { db } from '../../src/lib/db/schema'
import { createTextOpenWorldProductionPlanV1 } from '../../src/lib/open-world/production-contract'
import {
  draftProductProductionBriefV3,
  suggestProductStartingPoints,
} from '../../src/lib/product-production/consultation'
import { parseProductProductionBriefV3 } from '../../src/lib/product-production/contracts'
import { executeProductProductionCommand } from '../../src/lib/product-production/commands'
import { resolveProductProductionTaskRecoveryPolicyV1 } from '../../src/lib/product-production/recovery-policy'
import { parseProductProductionPlanV3 } from '../../src/lib/product-production/plan'
import { hashProductProductionValueV2 } from '../../src/lib/product-production/hash'
import type { ProductProductionBriefV3, WorkspaceScope } from '../../src/lib/types'
import { seedCurrentProductWorld } from '../helpers/current-product-world'
import { seedTextAdventureMediaRevisionWorkbenchV1 } from '../helpers/text-adventure-media-revision-workbench'

const serviceMocks = vi.hoisted(() => ({
  setPaused: vi.fn(async (): Promise<'paused' | 'resumed'> => 'resumed'),
  retryBlocker: vi.fn(async (): Promise<
    | 'provider-actual-charge'
    | 'author-confirmed-not-charged'
    | 'author-charged-reservation-upper-bound'
    | null
  > => null),
  progressBarrier: null as Promise<void> | null,
  readProgressCompleted: vi.fn(),
  repairCandidates: vi.fn(),
  itemRepairCandidates: vi.fn(),
  economyRepairCandidates: vi.fn(),
  npcRepairCandidates: vi.fn(),
  sceneRepairCandidates: vi.fn(),
}))

vi.mock('../../src/lib/product-production/service', async importOriginal => {
  const actual = await importOriginal<typeof import('../../src/lib/product-production/service')>()
  return {
    ...actual,
    setProductProductionPausedV1: serviceMocks.setPaused,
    retryProductProductionBlockerV1: serviceMocks.retryBlocker,
    readProductProductionProgressV1: async (...args: Parameters<typeof actual.readProductProductionProgressV1>) => {
      if (serviceMocks.progressBarrier) await serviceMocks.progressBarrier
      const result = await actual.readProductProductionProgressV1(...args)
      serviceMocks.readProgressCompleted()
      return result
    },
  }
})

vi.mock('../../src/lib/open-world/quest-finalize-author-repair', () => ({ readTextOpenWorldQuestFinalizeRepairCandidatesV1: serviceMocks.repairCandidates }))

vi.mock('../../src/lib/open-world/item-reward-author-repair', () => ({ readTextOpenWorldItemRewardRepairCandidatesV1: serviceMocks.itemRepairCandidates }))

vi.mock('../../src/lib/open-world/catalog-author-repair', () => ({
  readTextOpenWorldCraftingEconomyRepairCandidatesV1: serviceMocks.economyRepairCandidates,
  readTextOpenWorldNpcRuntimeRepairCandidatesV1: serviceMocks.npcRepairCandidates,
  readTextOpenWorldSceneScriptsRepairCandidatesV1: serviceMocks.sceneRepairCandidates,
}))

globalThis.IS_REACT_ACT_ENVIRONMENT = true
const originalLanguage = getLang()
const originalUrl = location.href

const NOW = 1_789_100_000_000

interface RecoveryProductionFixtureV1 {
  scope: WorkspaceScope
  productionId: number
  buildId: number
  brief: ProductProductionBriefV3
  briefHash: string
  buildNumber: number
  controlEpoch: number
  title: string
}

function button(host: ParentNode, label: string): HTMLButtonElement {
  const result = [...host.querySelectorAll('button')].find(item => item.textContent?.includes(label))
  if (!result) throw new Error(`找不到按钮:${label}`)
  return result
}

function ariaButton(host: ParentNode, label: string): HTMLButtonElement {
  const result = host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)
  if (!result) throw new Error(`找不到按钮:${label}`)
  return result
}

function textarea(host: ParentNode, label: string): HTMLTextAreaElement | null {
  return host.querySelector<HTMLTextAreaElement>(`textarea[aria-label="${label}"]`)
}

async function setTextareaValue(element: HTMLTextAreaElement, value: string): Promise<void> {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
    setter?.call(element, value)
    element.dispatchEvent(new Event('input', { bubbles: true }))
    element.dispatchEvent(new Event('change', { bubbles: true }))
  })
}

async function waitForEnabledButton(host: ParentNode, label: string): Promise<HTMLButtonElement> {
  let result!: HTMLButtonElement
  await waitFor(() => {
    result = button(host, label)
    expect(result.disabled).toBe(false)
  })
  return result
}

async function waitFor(assertion: () => void | Promise<void>): Promise<void> {
  const started = Date.now()
  let last: unknown
  while (Date.now() - started < 5_000) {
    try {
      await act(async () => { await assertion() })
      return
    } catch (cause) {
      last = cause
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
    }
  }
  throw last
}

async function createRecoveryProduction(input: {
  scope: WorkspaceScope
  worldReleaseId: number
  title: string
  taskKey: string
  sequence: number
}): Promise<RecoveryProductionFixtureV1> {
  const suggestions = await suggestProductStartingPoints({
    scope: input.scope,
    worldReleaseId: input.worldReleaseId,
  })
  const startingPoint = suggestions.suggestions.find(item => item.kind === 'character')
    ?? suggestions.suggestions[0]!
  const brief = parseProductProductionBriefV3(await draftProductProductionBriefV3({
    scope: input.scope,
    worldReleaseId: input.worldReleaseId,
    suggestionKey: startingPoint.suggestionKey,
    productType: 'text-open-world',
    scale: 'chapter',
    visualLevel: 'none',
    audioLevel: 'none',
    qualityProfile: 'prototype',
    playerRole: '扮演冻结世界中的调查者',
    openingSituation: '从港口危机开始调查并成长。',
    coreExperience: ['有边界的自由演绎', '长期任务成长'],
    requiredFacts: ['世界来源和主线目标必须保持'],
    forbiddenChanges: ['不得让主线核心目标永久失败'],
    contentBoundaries: ['不生成露骨内容'],
    tone: ['边地悬疑', '成长冒险'],
  }))
  const productionKey = `tow.recovery-ui.${input.sequence}.${crypto.randomUUID()}`
  const created = await executeProductProductionCommand({
    scope: input.scope,
    now: NOW + input.sequence * 10,
    command: {
      type: 'create-intent',
      commandId: `${productionKey}.intent`,
      productionKey,
      productType: 'text-open-world',
      worldReleaseId: input.worldReleaseId,
      userText: input.title,
    },
  })
  const saved = await executeProductProductionCommand({
    scope: input.scope,
    productionId: created.productionId,
    now: NOW + input.sequence * 10 + 1,
    command: {
      type: 'save-brief-revision',
      commandId: `${productionKey}.brief`,
      expectedStateRevision: 0,
      parentRevision: null,
      brief,
    },
  })
  await executeProductProductionCommand({
    scope: input.scope,
    productionId: created.productionId,
    now: NOW + input.sequence * 10 + 2,
    command: {
      type: 'authorize-start',
      commandId: `${productionKey}.start`,
      expectedStateRevision: 1,
      briefRevision: 1,
      briefHash: saved.result.briefHash as string,
      authorizationNonce: `${productionKey}.author-click`,
    },
  })
  const [production, build, briefRow] = await Promise.all([
    db.productProductions.get(created.productionId),
    db.productBuilds.where('[productionId+buildNumber]').equals([created.productionId, 1]).first(),
    db.productProductionBriefs.where('[productionId+revision]').equals([created.productionId, 1]).first(),
  ])
  if (!production || !build || !briefRow) throw new Error('恢复 UI 测试 Production 创建失败')
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: build.buildNumber,
    controlEpoch: build.controlEpoch,
    briefHash: briefRow.briefHash,
    brief,
  })
  const planHash = await hashProductProductionValueV2(plan)
  await db.transaction('rw', db.productProductions, db.productBuilds, async () => {
    await db.productProductions.update(production.id!, { title: input.title })
    await db.productBuilds.update(build.id!, {
      status: 'recovery-required',
      planRevision: 1,
      planJson: JSON.stringify(plan),
      planHash,
      failureJson: JSON.stringify({
        taskKey: input.taskKey,
        code: 'task-draft-rejected',
        detail: `${input.taskKey} 测试失败`,
      }),
    })
  })
  return {
    scope: input.scope,
    productionId: production.id!,
    buildId: build.id!,
    brief,
    briefHash: briefRow.briefHash,
    buildNumber: build.buildNumber,
    controlEpoch: build.controlEpoch,
    title: input.title,
  }
}

async function setRecoveryTask(fixture: RecoveryProductionFixtureV1, taskKey: string): Promise<void> {
  await db.productBuilds.update(fixture.buildId, {
    failureJson: JSON.stringify({
      taskKey,
      code: 'task-draft-rejected',
      detail: `${taskKey} 测试失败`,
    }),
  })
}

async function bumpControlEpoch(fixture: RecoveryProductionFixtureV1): Promise<void> {
  const nextEpoch = fixture.controlEpoch + 1
  const plan = await createTextOpenWorldProductionPlanV1({
    buildNumber: fixture.buildNumber,
    controlEpoch: nextEpoch,
    briefHash: fixture.briefHash,
    brief: fixture.brief,
  })
  await db.transaction('rw', db.productProductions, db.productBuilds, async () => {
    await db.productProductions.update(fixture.productionId, { controlEpoch: nextEpoch })
    await db.productBuilds.update(fixture.buildId, {
      controlEpoch: nextEpoch,
      planJson: JSON.stringify(plan),
      planHash: await hashProductProductionValueV2(plan),
    })
  })
  fixture.controlEpoch = nextEpoch
}

describe('PRODUCT-PROD-1E · recovery policy UI', () => {
  let host: HTMLDivElement
  let root: ReturnType<typeof createRoot>

  beforeEach(async () => {
    serviceMocks.setPaused.mockClear()
    serviceMocks.retryBlocker.mockClear()
    serviceMocks.repairCandidates.mockReset()
    serviceMocks.progressBarrier = null
    serviceMocks.readProgressCompleted.mockClear()
    localStorage.clear()
    await db.delete()
    await db.open()
    host = document.createElement('div')
    document.body.append(host)
    root = createRoot(host)
  })

  afterEach(async () => {
    await act(async () => root.unmount())
    host.remove()
    setLang(originalLanguage)
    history.replaceState(null, '', originalUrl)
  })

  afterAll(() => db.close())

  it('首次异步补齐进度不会清空作者已经输入的任务修订稿', async () => {
    const f = await seedTextAdventureMediaRevisionWorkbenchV1('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X8WgWQAAAABJRU5ErkJggg==')
    await db.productBuilds.update(f.parentBuildId, {
      status: 'recovery-required',
      failureJson: JSON.stringify({
        taskKey: 'content.quest-script.main.act-2.single',
        code: 'task-executor-failed',
        detail: '结算文案偏离冻结目标',
      }),
    })
    await db.productProductions.update(f.productionId, { status: 'producing' })
    let releaseProgress!: () => void
    serviceMocks.progressBarrier = new Promise<void>(resolve => { releaseProgress = resolve })
    await act(async () => root.render(createElement(ProductProductionStudio, {
      scope: f.scope, initialProductionId: f.productionId,
      initialProduct: 'text-adventure', allowedProducts: ['text-adventure'],
    })))
    await waitFor(() => expect(textarea(host, '作者修订的完整任务 JSON')).toBeTruthy())
    const draft = '{"schema":"author-quest-candidate","source":"author"}'
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, draft)
    releaseProgress()
    await waitFor(() => {
      expect(serviceMocks.readProgressCompleted).toHaveBeenCalled()
      expect(textarea(host, '作者修订的完整任务 JSON')?.value).toBe(draft)
    })
    await act(async () => button(host, '修正后继续制作').click())
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledWith(expect.objectContaining({
      authorDraftJson: draft,
    })))
  })

  it.each(['content.quest-script.main.act-2.single', 'content.quest-script.supplemental', 'content.dialogue-pass.act-2'])('%s 失败后可提交完整修订稿，错误Skill身份不能获得修订权', async taskKey => {
    const f = await seedTextAdventureMediaRevisionWorkbenchV1('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X8WgWQAAAABJRU5ErkJggg==')
    const build = (await db.productBuilds.get(f.parentBuildId))!
    const task = parseProductProductionPlanV3(build.planJson).tasks.find(row => row.taskKey === taskKey)!
    expect(resolveProductProductionTaskRecoveryPolicyV1({ productType: 'text-adventure', task })).toMatchObject({
      repairNoteAllowed: true, authorDraftAllowed: true, repairFeedbackContextAllowed: true,
    })
    expect(resolveProductProductionTaskRecoveryPolicyV1({ productType: 'text-adventure',
      task: { ...task, skillId: 'text-adventure.scene-script.v1' },
    }).authorDraftAllowed).toBe(false)
    expect(resolveProductProductionTaskRecoveryPolicyV1({ productType: 'text-adventure',
      task: { ...task, executionMode: 'deterministic' },
    }).authorDraftAllowed).toBe(false)
    await db.productBuilds.update(f.parentBuildId, {
      status: 'recovery-required',
      failureJson: JSON.stringify({ taskKey, code: 'task-executor-failed', detail: '结算文案偏离冻结目标' }),
    })
    await db.productProductions.update(f.productionId, { status: 'producing' })
    await act(async () => root.render(createElement(ProductProductionStudio, {
      scope: f.scope, initialProductionId: f.productionId,
      initialProduct: 'text-adventure', allowedProducts: ['text-adventure'],
    })))
    await waitFor(() => expect(textarea(host, '作者修订的完整任务 JSON')).toBeTruthy())
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"schema":"author-quest-candidate"}')
    await act(async () => button(host, '修正后继续制作').click())
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledWith(expect.objectContaining({
      authorDraftJson: '{"schema":"author-quest-candidate"}',
    })))
  })

  it('美术规划候选失败可在原 Build 修订 JSON，同时保留显式重建视觉合同入口', async () => {
    const f = await seedTextAdventureMediaRevisionWorkbenchV1('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X8WgWQAAAABJRU5ErkJggg==')
    await db.productBuilds.update(f.parentBuildId, {
      status: 'recovery-required',
      failureJson: JSON.stringify({ taskKey: 'media.requirements', code: 'task-executor-failed', detail: '角色槽位不匹配' }),
    })
    await db.productProductions.update(f.productionId, { status: 'producing' })
    await act(async () => root.render(createElement(ProductProductionStudio, {
      scope: f.scope, initialProductionId: f.productionId,
      initialProduct: 'text-adventure', allowedProducts: ['text-adventure'],
    })))
    await waitFor(() => expect(textarea(host, '作者修订的完整任务 JSON')).toBeTruthy())
    expect(button(host, '重建媒资规划 Brief')).toBeTruthy()
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"schema":"author-media-candidate"}')
    await act(async () => button(host, '修正后继续制作').click())
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledWith(expect.objectContaining({
      authorDraftJson: '{"schema":"author-media-candidate"}',
    })))
  })

  it.each([['content.story-bible', '载入故事圣经'], ['content.adventure-architecture', '载入地点架构'], ['content.narrative-arc-scenes', '载入三幕场景计划'], ['content.narrative-decision-plan', '载入玩家决定'], ['content.ending-route-plan', '载入结局路线'], ['content.main-quest-plan', '载入主线任务'], ['content.adventure-side-quests', '载入支线任务'], ['content.adventure-ambient-events', '载入区域事件'], ['content.scene-script.act-1.part-1', '载入第1幕正文1'], ['content.scene-script.act-1.part-2', '载入第1幕正文2'], ['content.scene-script.act-2.part-1', '载入第2幕正文1'], ['content.scene-script.act-2.part-2', '载入第2幕正文2'], ['content.scene-script.act-3.part-1', '载入第3幕正文1'], ['content.scene-script.act-3.part-2', '载入第3幕正文2'], ['content.dialogue-pass.act-1', '载入第1幕对白审校'], ['content.dialogue-pass.act-2', '载入第2幕对白审校'], ['content.dialogue-pass.act-3', '载入第3幕对白审校']])('暂停中的 %s 编辑载入准确原稿，修改理由必填且提交绑定原hash', async (artifactKey, loadLabel) => {
    const f = await seedTextAdventureMediaRevisionWorkbenchV1('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X8WgWQAAAABJRU5ErkJggg==')
    const build = (await db.productBuilds.get(f.parentBuildId))!
    await db.productBuilds.update(f.parentBuildId, {
      status: 'paused', resumeState: 'building', controlEpoch: build.controlEpoch + 1,
      failureJson: JSON.stringify({ code: 'user-paused', pausedFromControlEpoch: build.controlEpoch, reason: '编辑内容' }),
    })
    await db.productProductions.update(f.productionId, { status: 'paused', controlEpoch: build.controlEpoch + 1 })
    const baseline = (await db.productBuildArtifacts.where('buildId').equals(f.parentBuildId).toArray())
      .filter(row => row.artifactKey === artifactKey).sort((a, b) => b.version - a.version)[0]!
    await act(async () => root.render(createElement(ProductProductionStudio, {
      scope: f.scope, initialProduct: 'text-adventure', allowedProducts: ['text-adventure'], initialProductionId: f.productionId,
    })))
    await waitFor(() => expect(button(host, loadLabel).disabled).toBe(false))
    await act(async () => button(host, loadLabel).click())
    expect(JSON.parse(textarea(host, '修订后的完整内容 JSON')!.value)).toEqual(JSON.parse(baseline.payloadJson))
    expect(button(host, '保存内容修订并继续').disabled).toBe(true)
    await setTextareaValue(textarea(host, '内容修订说明')!, '纠正两次历史事件混淆')
    await setTextareaValue(textarea(host, '修订后的完整内容 JSON')!, '{"revised":"明确区分两次事件"}')
    await act(async () => button(host, '保存内容修订并继续').click())
    await waitFor(() => expect(serviceMocks.setPaused).toHaveBeenCalledTimes(1))
    expect((serviceMocks.setPaused.mock.calls[0] as unknown[] | undefined)?.[0]).toMatchObject({
      scope: f.scope, contentRevision: {
        artifactKey, expectedArtifactVersion: baseline.version, expectedArtifactHash: baseline.contentHash,
        note: '纠正两次历史事件混淆', authorDraftJson: '{"revised":"明确区分两次事件"}',
      },
    })
  }, 20_000)

  it.each([
    ['p8f.quest-finalize', 'quest-finalize-repair-candidates', 'objectives'],
    ['p8.catalog.items-rewards', 'item-reward-repair-candidates', 'contract'],
    ['p8.catalog.crafting-economy', 'crafting-economy-repair-candidates', 'contract'],
    ['p8.catalog.npc-runtime', 'npc-runtime-repair-candidates', 'contract'],
    ['p9.scene-scripts', 'scene-scripts-repair-candidates', 'contract'],
  ] as const)('%s作者修订须先读取候选，提交带来源指纹且读取不派发模型', async (taskKey, testId, section) => {
    const owned = await seedCurrentProductWorld('任务履约作者候选 UI')
    const f = await createRecoveryProduction({ scope: owned.scope, worldReleaseId: owned.release.id!,
      title: '任务履约作者修订', taskKey, sequence: 1 })
    const readCandidates = { 'p8f.quest-finalize': serviceMocks.repairCandidates,
      'p8.catalog.items-rewards': serviceMocks.itemRepairCandidates, 'p8.catalog.crafting-economy': serviceMocks.economyRepairCandidates,
      'p8.catalog.npc-runtime': serviceMocks.npcRepairCandidates, 'p9.scene-scripts': serviceMocks.sceneRepairCandidates }[taskKey]
    readCandidates.mockResolvedValue({ buildId: f.buildId, controlEpoch: f.controlEpoch,
      contextSelectionHash: 'a'.repeat(64), section, page: 0, pageSize: 5,
      total: 1, rows: [{ objectiveNumber: 1, title: '正式制作', candidates: [{ candidateNumber: 1, kind: 'recipe' }] }] })
    await act(async () => root.render(createElement(ProductProductionStudio, { scope: owned.scope,
      initialProductionId: f.productionId, initialProduct: 'text-open-world', allowedProducts: ['text-open-world'] })))
    await waitFor(() => expect(host.querySelector(`[data-testid="${testId}"]`)).toBeTruthy())
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"schema":"author-quest-candidate","version":6}')
    await act(async () => button(host, '修正后继续制作').click())
    await waitFor(() => expect(host.textContent).toContain('请先读取当前修订候选'))
    expect(serviceMocks.retryBlocker).not.toHaveBeenCalled()
    await act(async () => button(host, '读取所选候选').click())
    await waitFor(() => expect(host.textContent).toContain('正式制作'))
    expect(serviceMocks.retryBlocker).not.toHaveBeenCalled()
    expect(readCandidates).toHaveBeenCalledWith(expect.objectContaining({
      scope: owned.scope, productionId: f.productionId, expectedBuildId: f.buildId, expectedControlEpoch: f.controlEpoch }))
    await act(async () => button(host, '修正后继续制作').click())
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1))
    expect(JSON.parse(serviceMocks.retryBlocker.mock.calls[0]![0].authorDraftJson)).toMatchObject({
      version: 6, authorContextSelectionHash: 'a'.repeat(64) })
    if (taskKey === 'p9.scene-scripts') {
      history.replaceState(null, '', '/?i18nPreview=1')
      const authorInput = textarea(host, '作者修订的完整任务 JSON')!
      const authorDraft = authorInput.value
      let finishEnglish!: (value: object) => void
      readCandidates.mockImplementationOnce(() => new Promise(resolve => { finishEnglish = resolve }))
      await act(async () => { await changeLanguage('en') })
      await waitFor(() => expect(readCandidates).toHaveBeenLastCalledWith(expect.objectContaining({
        locale: 'en', expectedContextSelectionHash: 'a'.repeat(64),
      })))
      await act(async () => { await changeLanguage('de') })
      await waitFor(() => {
        expect(readCandidates).toHaveBeenLastCalledWith(expect.objectContaining({ locale: 'de' }))
        expect(host.querySelector('pre')?.textContent).toContain('正式制作')
      })
      await act(async () => { finishEnglish({ buildId: f.buildId, controlEpoch: f.controlEpoch,
        contextSelectionHash: 'a'.repeat(64), section, page: 0, pageSize: 5, total: 1,
        rows: [{ title: 'STALE_ENGLISH_RESULT' }] }) })
      expect(host.textContent).not.toContain('STALE_ENGLISH_RESULT')
      expect(authorInput.value).toBe(authorDraft)
      expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1)
      await act(async () => { await changeLanguage('zh-CN') })
      await waitFor(() => expect(host.querySelector('pre')?.textContent).toContain('正式制作'))
    }
    serviceMocks.retryBlocker.mockClear()
    await setRecoveryTask(f, taskKey === 'p8f.quest-finalize' ? 'p8.catalog.items-rewards' : 'p8f.quest-finalize')
    await act(async () => ariaButton(host, '刷新当前 Production').click())
    await waitFor(() => expect(host.querySelector(`[data-testid="${testId}"]`)).toBeNull())
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"schema":"next-task"}')
    await act(async () => button(host, '修正后继续制作').click())
    await waitFor(() => expect(host.textContent).toContain('请先读取当前修订候选'))
    expect(serviceMocks.retryBlocker).not.toHaveBeenCalled()
  }, 20_000)

  it('P1和V2只允许原输入重试，P2才显示并提交修复要求与作者JSON', async () => {
    const owned = await seedCurrentProductWorld('恢复策略 UI')
    const fixture = await createRecoveryProduction({
      scope: owned.scope,
      worldReleaseId: owned.release.id!,
      title: '恢复策略产品',
      taskKey: 'p1.source-curation',
      sequence: 1,
    })
    await act(async () => {
      root.render(createElement(ProductProductionStudio, {
        scope: owned.scope,
        worldGroupId: owned.world.worldGroupId,
        initialProduct: 'text-open-world',
        allowedProducts: ['text-open-world'],
      }))
    })

    await waitFor(() => expect(host.querySelector('[data-testid="product-production-retry-only"]')).toBeTruthy())
    expect(textarea(host, '本次修复要求')).toBeNull()
    expect(textarea(host, '作者修订的完整任务 JSON')).toBeNull()
    const initialRetry = await waitForEnabledButton(host, '重试失败任务')
    await act(async () => { initialRetry.click() })
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1))
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).not.toHaveProperty('repairNote')
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).not.toHaveProperty('authorDraftJson')

    await setRecoveryTask(fixture, 'v2.semantic-review')
    await act(async () => { ariaButton(host, '刷新当前 Production').click() })
    await waitFor(() => expect(host.textContent).toContain('v2.semantic-review'))
    expect(textarea(host, '本次修复要求')).toBeNull()
    expect(textarea(host, '作者修订的完整任务 JSON')).toBeNull()
    await waitForEnabledButton(host, '重试失败任务')
    serviceMocks.retryBlocker.mockClear()
    await act(async () => { button(host, '重试失败任务').click() })
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1))
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).not.toHaveProperty('repairNote')
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).not.toHaveProperty('authorDraftJson')

    await setRecoveryTask(fixture, 'p2.experience-design')
    await act(async () => { ariaButton(host, '刷新当前 Production').click() })
    await waitFor(() => {
      expect(textarea(host, '本次修复要求')).toBeTruthy()
      expect(textarea(host, '作者修订的完整任务 JSON')).toBeTruthy()
    })
    await setTextareaValue(textarea(host, '本次修复要求')!, '保留冻结事实并修正节奏')
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"schema":"author-draft"}')
    await waitForEnabledButton(host, '修正后继续制作')
    serviceMocks.retryBlocker.mockClear()
    await act(async () => { button(host, '修正后继续制作').click() })
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1))
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).toMatchObject({
      repairNote: '保留冻结事实并修正节奏',
      authorDraftJson: '{"schema":"author-draft"}',
    })
  }, 20_000)

  it('切换Production或当前Build controlEpoch时清空尚未提交的本地修复输入', async () => {
    const owned = await seedCurrentProductWorld('恢复输入隔离 UI')
    const first = await createRecoveryProduction({
      scope: owned.scope,
      worldReleaseId: owned.release.id!,
      title: '恢复产品甲',
      taskKey: 'p2.experience-design',
      sequence: 1,
    })
    await createRecoveryProduction({
      scope: owned.scope,
      worldReleaseId: owned.release.id!,
      title: '恢复产品乙',
      taskKey: 'p2.experience-design',
      sequence: 2,
    })
    await act(async () => {
      root.render(createElement(ProductProductionStudio, {
        scope: owned.scope,
        worldGroupId: owned.world.worldGroupId,
        initialProduct: 'text-open-world',
        allowedProducts: ['text-open-world'],
      }))
    })
    await waitFor(() => expect(button(host, first.title)).toBeTruthy())
    await act(async () => { button(host, first.title).click() })
    await waitFor(() => {
      expect(host.querySelector('h1')?.textContent).toContain(first.title)
      expect(textarea(host, '本次修复要求')).toBeTruthy()
    })
    await setTextareaValue(textarea(host, '本次修复要求')!, '只属于甲的说明')
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"owner":"甲"}')

    await act(async () => { button(host, '恢复产品乙').click() })
    await waitFor(() => {
      expect(host.querySelector('h1')?.textContent ?? host.textContent).toContain('恢复产品乙')
      expect(textarea(host, '本次修复要求')?.value).toBe('')
      expect(textarea(host, '作者修订的完整任务 JSON')?.value).toBe('')
    })
    await setTextareaValue(textarea(host, '本次修复要求')!, '乙在旧epoch填写的说明')
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"epoch":"old"}')

    await act(async () => { button(host, first.title).click() })
    await waitFor(() => {
      expect(host.querySelector('h1')?.textContent).toContain(first.title)
      expect(textarea(host, '本次修复要求')?.value).toBe('')
    })
    await setTextareaValue(textarea(host, '本次修复要求')!, '甲在旧epoch填写的说明')
    await setTextareaValue(textarea(host, '作者修订的完整任务 JSON')!, '{"epoch":"old"}')
    await bumpControlEpoch(first)
    await act(async () => { ariaButton(host, '刷新当前 Production').click() })
    await waitFor(() => {
      expect(textarea(host, '本次修复要求')?.value).toBe('')
      expect(textarea(host, '作者修订的完整任务 JSON')?.value).toBe('')
    })
  }, 25_000)

  it.each(['unknown-result', 'task-result-unknown', 'provider-result-unknown', 'task-timeout'])('%s 必须显式选择结算方式，并展示命令采用的真实有效结算', async failureCode => {
    const owned = await seedCurrentProductWorld('结果未知结算 UI')
    const fixture = await createRecoveryProduction({
      scope: owned.scope,
      worldReleaseId: owned.release.id!,
      title: '结果未知恢复产品',
      taskKey: 'p2.experience-design',
      sequence: 3,
    })
    const build = (await db.productBuilds.get(fixture.buildId))!
    await db.productBuilds.update(fixture.buildId, {
      failureJson: JSON.stringify({
        taskKey: 'p2.experience-design',
        code: failureCode,
        detail: '供应商请求已发出，但结果和计费状态未知',
        failureProvenance: {
          runId: 102,
          rootRunId: 101,
          controlEpoch: fixture.controlEpoch,
          planHash: build.planHash,
          attempt: 1,
        },
      }),
    })
    if (failureCode === 'task-timeout') await db.productBuilds.update(fixture.buildId, {
      budgetLedgerJson: JSON.stringify({ schema: 'storyforge.product-production-budget-ledger', version: 2,
        rootRunId: null, rootClaim: null, tasks: {}, attempts: [{ taskKey: 'p2.experience-design', runId: 102,
          attempt: 1, controlEpoch: fixture.controlEpoch, idempotencyKey: '', outcome: 'failed', usageKnown: false,
          errorCode: 'task-timeout', usage: { modelCalls: 1, inputTokens: 100, outputTokens: 100, mediaCalls: 0,
            costUsd: 0.05, durationMs: 30000, storageBytes: 0 } }] }),
    })
    serviceMocks.retryBlocker.mockResolvedValueOnce('provider-actual-charge')
    await act(async () => {
      root.render(createElement(ProductProductionStudio, {
        scope: owned.scope,
        worldGroupId: owned.world.worldGroupId,
        initialProduct: 'text-open-world',
        allowedProducts: ['text-open-world'],
      }))
    })

    await waitFor(() => expect(
      host.querySelector('[data-testid="product-production-unknown-result-disposition"]'),
    ).toBeTruthy())
    const retry = button(host, '修正后继续制作')
    expect(retry.disabled).toBe(true)
    const confirmedNotCharged = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
      .find(input => input.parentElement?.textContent?.includes('已确认未计费'))
    expect(confirmedNotCharged).toBeTruthy()
    await act(async () => { confirmedNotCharged!.click() })
    await waitFor(() => expect(retry.disabled).toBe(false))
    await act(async () => { retry.click() })

    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1))
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).toMatchObject({
      unknownResultDisposition: 'confirmed-not-charged',
    })
    await waitFor(() => expect(host.textContent).toContain('按真实用量结算'))

    serviceMocks.retryBlocker.mockClear()
    serviceMocks.retryBlocker.mockResolvedValueOnce('author-charged-reservation-upper-bound')
    await db.productBuilds.update(fixture.buildId, {
      failureJson: JSON.stringify({
        taskKey: 'p2.experience-design',
        code: 'provider-response-uncheckpointed',
        detail: '供应商响应正文已持久化，但完整用量未结算',
        failureProvenance: {
          runId: 102,
          rootRunId: 101,
          controlEpoch: fixture.controlEpoch,
          planHash: build.planHash,
          attempt: 1,
        },
      }),
    })
    await act(async () => { ariaButton(host, '刷新当前 Production').click() })
    await waitFor(() => expect(host.textContent).toContain('只能按该 attempt 的冻结预留上限封账'))
    const dispositionRadios = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
    expect(dispositionRadios).toHaveLength(1)
    expect(host.textContent).not.toContain('已确认未计费')
    expect(button(host, '修正后继续制作').disabled).toBe(true)
    await act(async () => { dispositionRadios[0]!.click() })
    await waitFor(() => expect(button(host, '修正后继续制作').disabled).toBe(false))
    await act(async () => { button(host, '修正后继续制作').click() })
    await waitFor(() => expect(serviceMocks.retryBlocker).toHaveBeenCalledTimes(1))
    expect(serviceMocks.retryBlocker.mock.calls[0]![0]).toMatchObject({
      unknownResultDisposition: 'charge-reservation-upper-bound',
    })
    await waitFor(() => expect(host.textContent).toContain('按冻结的预留上限结算'))
  }, 20_000)

  it('暂停中的在途 reservation 必须先选择处置；精确系统 tombstone 到达后可直接恢复', async () => {
    const owned = await seedCurrentProductWorld('暂停封账 UI')
    const fixture = await createRecoveryProduction({
      scope: owned.scope,
      worldReleaseId: owned.release.id!,
      title: '暂停封账恢复产品',
      taskKey: 'p2.experience-design',
      sequence: 4,
    })
    const runId = 202
    const attempt = 1
    const reservationEpoch = fixture.controlEpoch
    const pausedEpoch = reservationEpoch + 1
    const taskKey = 'p2.experience-design'
    const usage = {
      modelCalls: 0,
      inputTokens: 0,
      outputTokens: 0,
      mediaCalls: 0,
      costUsd: 0,
      durationMs: 0,
      storageBytes: 0,
    }
    const heldUsage = {
      modelCalls: 1,
      inputTokens: 100,
      outputTokens: 100,
      mediaCalls: 0,
      costUsd: 0.05,
      durationMs: 30_000,
      storageBytes: 0,
    }
    const ledger = {
      schema: 'storyforge.product-production-budget-ledger',
      version: 2,
      rootRunId: null,
      rootClaim: null,
      tasks: {},
      attempts: [{
        controlEpoch: reservationEpoch,
        taskKey,
        runId,
        attempt,
        idempotencyKey: '',
        outcome: 'failed',
        usage: heldUsage,
        usageKnown: false,
        errorCode: 'pause-provider-result-unknown',
      }],
    }
    await db.transaction('rw', db.productProductions, db.productBuilds, async () => {
      await db.productProductions.update(fixture.productionId, {
        status: 'paused',
        controlEpoch: pausedEpoch,
      })
      await db.productBuilds.update(fixture.buildId, {
        status: 'paused',
        resumeState: 'building',
        controlEpoch: pausedEpoch,
        budgetLedgerJson: JSON.stringify(ledger),
        failureJson: JSON.stringify({
          code: 'pause-provider-result-unknown',
          detail: '暂停时仍有供应商请求未返回；恢复前必须逐项封账。',
          pausedProviderReservations: [{ taskKey, runId, attempt, controlEpoch: reservationEpoch }],
        }),
      })
    })

    await act(async () => {
      root.render(createElement(ProductProductionStudio, {
        scope: owned.scope,
        worldGroupId: owned.world.worldGroupId,
        initialProduct: 'text-open-world',
        allowedProducts: ['text-open-world'],
      }))
    })
    await waitFor(() => expect(
      host.querySelector('[data-testid="product-production-unknown-result-disposition"]'),
    ).toBeTruthy())
    const settleAndResume = button(host, '结算并恢复')
    expect(settleAndResume.disabled).toBe(true)
    const confirmedNotCharged = [...host.querySelectorAll<HTMLInputElement>('input[type="radio"]')]
      .find(input => input.parentElement?.textContent?.includes('已确认未计费'))
    expect(confirmedNotCharged).toBeTruthy()
    await act(async () => { confirmedNotCharged!.click() })
    await waitFor(() => expect(settleAndResume.disabled).toBe(false))
    await act(async () => { settleAndResume.click() })
    await waitFor(() => expect(serviceMocks.setPaused).toHaveBeenCalledTimes(1))
    expect(serviceMocks.setPaused.mock.calls[0]![0]).toMatchObject({
      build: { id: fixture.buildId, status: 'paused' },
      pausedReservationDisposition: 'confirmed-not-charged',
    })

    const releasedLedger = {
      ...ledger,
      attempts: ledger.attempts.map(entry => ({
        ...entry,
        usage,
        usageKnown: true,
        resolution: 'system-released-before-dispatch',
      })),
    }
    await db.productBuilds.update(fixture.buildId, {
      budgetLedgerJson: JSON.stringify(releasedLedger),
    })
    serviceMocks.setPaused.mockClear()
    await act(async () => { ariaButton(host, '刷新当前 Production').click() })
    await waitFor(() => {
      expect(host.querySelector('[data-testid="product-production-unknown-result-disposition"]')).toBeNull()
      expect(button(host, '恢复并继续').disabled).toBe(false)
    })
    await act(async () => { button(host, '恢复并继续').click() })
    await waitFor(() => expect(serviceMocks.setPaused).toHaveBeenCalledTimes(1))
    expect(serviceMocks.setPaused.mock.calls[0]![0]).not.toHaveProperty('pausedReservationDisposition')
  }, 20_000)
})
