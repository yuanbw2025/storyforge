import { afterAll, beforeEach, describe, expect, it } from 'vitest'
import { prepareProjectCopyLocale } from '../../src/i18n/project-copy'
import { db } from '../../src/lib/db/schema'
import { createTextOpenWorldActionRegistryV1 } from '../../src/lib/open-world/action-registry'
import { executeTextOpenWorldActionV1 } from '../../src/lib/open-world/action-executor'
import { commitTextOpenWorldCommandV1 } from '../../src/lib/open-world/commands'
import { createTextOpenWorldEffectCatalogV1 } from '../../src/lib/open-world/effect-dsl'
import { commitTextOpenWorldOutcomeBatchV1 } from '../../src/lib/open-world/events'
import {
  createTextOpenWorldPreflightFeedbackV1,
  readFeedbackForContext,
  readTextOpenWorldFeedbackV1,
  verifyTextOpenWorldFeedbackReceiptV1,
} from '../../src/lib/open-world/feedback'
import { createInitialTextOpenWorldSessionProjectionV1, deriveTextOpenWorldContextsV1 } from '../../src/lib/open-world/session-projection'
import { readProductRuntimeState, readProductRuntimeStateVersion } from '../../src/lib/product/runtime-core'
import { projectTextOpenWorldPlayerFeedbackV1, projectTextOpenWorldPlayerNotificationsV1 } from '../../src/lib/open-world/player-notifications'
import type { TextOpenWorldCommandOutcomeV1, TextOpenWorldDegradationV1, TextOpenWorldOutcomeReasonV1 } from '../../src/lib/types'
import { createGovernedTextOpenWorldSessionFixtureV1 } from '../helpers/text-open-world-product-session'
import { createTextOpenWorldVNextFixture } from '../helpers/text-open-world-vnext-fixture'

async function fixture(suffix: string) {
  const textOpenWorldVNext = createTextOpenWorldVNextFixture()
  if (suffix === 'success') {
    ;(textOpenWorldVNext.modules.actions.payload as any).actions.find((action: any) => action.key === 'action.investigate-channel').successEffectKeys = ['effect.reward-currency', 'effect.investigate-time']
  }
  if (suffix === 'travel') {
    ;(textOpenWorldVNext.modules.actions.payload as any).actions
      .find((action: any) => action.key === 'action.travel-port-ridge').label = '前往location.ridge-channel'
  }
  const created = await createGovernedTextOpenWorldSessionFixtureV1({
    name: `TEXT-OPEN-WORLD Feedback验收-${suffix}-${crypto.randomUUID()}`,
    textOpenWorldVNext,
    title: `Feedback ${suffix}`,
    seed: `feedback-${suffix}`,
  })
  return { ...created, textOpenWorldVNext }
}

async function command(sessionId: number, commandId: string) {
  const base = await readProductRuntimeStateVersion(sessionId)
  return commitTextOpenWorldCommandV1({
    schema: 'storyforge.text-open-world.command', version: 1, commandId, sessionId,
    actorKey: 'player', actionKey: 'action.investigate-channel', payload: { targetKey: 'location.salt-port' },
    baseSequence: base.sequence, baseStateHash: base.stateHash, source: 'system-action', requestedAt: 1_000,
  })
}

async function settle(input: {
  sessionId: number
  commandId: string
  claimKey: string
  outcome: TextOpenWorldCommandOutcomeV1
  reason: TextOpenWorldOutcomeReasonV1 | null
  degradation: TextOpenWorldDegradationV1 | null
  effectKeys?: string[]
}) {
  const pending = (await readProductRuntimeState(input.sessionId)).textOpenWorld!
  const catalog = createTextOpenWorldEffectCatalogV1(pending.runtimePackage)
  const plan = await catalog.plan({ effectKeys: input.effectKeys ?? [], claimKey: input.claimKey, state: pending.state })
  const { receipt } = await catalog.apply({ plan, state: pending.state })
  return commitTextOpenWorldOutcomeBatchV1({
    sessionId: input.sessionId, commandId: input.commandId, ruleset: { key: 'storyforge.standard', version: 1 },
    randomRequests: [], plan, receipt, outcome: input.outcome, reason: input.reason, degradation: input.degradation,
  })
}

describe('Text Open World vNext · unified player feedback receipt', () => {
  beforeEach(async () => { await db.delete(); await db.open() })
  afterAll(() => db.close())

  it('不可用和高风险未确认只产生preflight回执，绝不允许叙述成功', async () => {
    const runtimePackage = createTextOpenWorldVNextFixture()
    const projection = deriveTextOpenWorldContextsV1(createInitialTextOpenWorldSessionProjectionV1(runtimePackage))
    const unavailableContext = { ...projection.action, actorKey: 'system' as const }
    const unavailable = createTextOpenWorldActionRegistryV1(runtimePackage).project(unavailableContext)[0]
    const rejected = await createTextOpenWorldPreflightFeedbackV1({ sessionId: 1, targetKey: null, baseSequence: 0, availability: unavailable, confirmed: false })
    await prepareProjectCopyLocale('en')
    const before = JSON.stringify(rejected)
    expect(projectTextOpenWorldPlayerFeedbackV1(rejected, [], 'en').headline).toBe('The current operator cannot perform this action.')
    expect(projectTextOpenWorldPlayerFeedbackV1(structuredClone(rejected), [], 'en')).toEqual(rejected.presentation)
    expect(JSON.stringify(rejected)).toBe(before)
    expect(rejected).toMatchObject({ phase: 'preflight', status: 'rejected', outcomeCommitted: false, gameplayStateChanged: false, presentation: { mayNarrateSuccess: false }, evidenceEventIds: [] })

    const riskyPackage = createTextOpenWorldVNextFixture(); (riskyPackage.modules.actions.payload as any).actions[0].confirmationPolicy = 'high-risk'
    const riskyProjection = createInitialTextOpenWorldSessionProjectionV1(riskyPackage)
    const risky = createTextOpenWorldActionRegistryV1(riskyPackage).project(deriveTextOpenWorldContextsV1(riskyProjection).action)[0]
    const confirmation = await createTextOpenWorldPreflightFeedbackV1({ sessionId: 1, targetKey: 'location.salt-port', baseSequence: 0, availability: risky, confirmed: false })
    expect(projectTextOpenWorldPlayerFeedbackV1(confirmation, [], 'en').headline).toBe('This action needs to be confirmed again.')
    expect(confirmation).toMatchObject({ status: 'confirmation-required', reason: { code: 'confirmation-required' }, presentation: { mayNarrateSuccess: false } })
    await expect(verifyTextOpenWorldFeedbackReceiptV1({ ...confirmation, presentation: { ...confirmation.presentation, headline: '伪造成功' } })).rejects.toThrow('receiptHash不匹配')
  })

  it('只有Effect终态提交后才从pending变成可叙述的成功回执', async () => {
    const created = await fixture('success'); const current = created.session; await command(current.id!, 'command.feedback.success')
    const pending = await readTextOpenWorldFeedbackV1({ sessionId: current.id!, commandId: 'command.feedback.success' })
    await prepareProjectCopyLocale('en')
    expect(projectTextOpenWorldPlayerFeedbackV1(pending, [], 'en').headline).toBe('检查盐渠 is settling')
    expect(pending).toMatchObject({ phase: 'pending', status: 'pending', outcomeCommitted: false, presentation: { mayNarrateSuccess: false }, evidenceEventSequences: [3] })

    await settle({ sessionId: current.id!, commandId: 'command.feedback.success', claimKey: 'claim.feedback.success', outcome: 'success', reason: null, degradation: null, effectKeys: ['effect.reward-currency', 'effect.investigate-time'] })
    const success = await readTextOpenWorldFeedbackV1({ sessionId: current.id!, commandId: 'command.feedback.success' })
    expect(success).toMatchObject({ phase: 'terminal', status: 'succeeded', outcomeCommitted: true, gameplayStateChanged: true, presentation: { headline: '检查盐渠已完成', mayNarrateSuccess: true }, evidenceEventSequences: [3, 4] })
    const args = { sessionId: current.id!, commandId: 'command.feedback.success' }
    expect((await readFeedbackForContext(args)).presentation).toEqual(success.presentation)
    expect((await readFeedbackForContext(args, 'en')).presentation).toEqual({
      headline: '检查盐渠 — Complete',
      details: [expect.stringMatching(/^Currency change /), expect.stringMatching(/^Time advances by /)],
      mayNarrateSuccess: true,
    })
    expect(await readTextOpenWorldFeedbackV1(args)).toEqual(success)
    expect(success.changes).toEqual([
      expect.objectContaining({ effectKey: 'effect.reward-currency', domain: 'inventory' }),
      expect.objectContaining({ effectKey: 'effect.investigate-time', domain: 'time' }),
    ])
    const sealed = JSON.stringify(success)
    const notifications = projectTextOpenWorldPlayerNotificationsV1({
      sessionId: current.id!, projection: (await readProductRuntimeState(current.id!)).textOpenWorld!,
      events: await db.productRuntimeEvents.where('sessionId').equals(current.id!).sortBy('sequence'),
    })
    expect(notifications).toHaveLength(1)
    expect(projectTextOpenWorldPlayerFeedbackV1(success, notifications)).toEqual({
      headline: notifications[0].headline, details: notifications[0].details, mayNarrateSuccess: true,
    })
    for (const changed of [
      { ...notifications[0], sessionId: current.id! + 1 },
      { ...notifications[0], effectsEventSequence: success.resultingSequence! + 1 },
    ]) expect(projectTextOpenWorldPlayerFeedbackV1(success, [changed])).toEqual({
      headline: '行动已结算', details: [], mayNarrateSuccess: true,
    })
    expect(projectTextOpenWorldPlayerFeedbackV1(pending, notifications)).toEqual(pending.presentation)
    expect(JSON.stringify(success)).toBe(sealed)
    await expect(verifyTextOpenWorldFeedbackReceiptV1(success)).resolves.toEqual(success)
  })

  it('规则内失败和表现降级都是已提交终态，但只有降级可按成功事实继续叙述', async () => {
    const failedCreated = await fixture('failure')
    const failedSession = failedCreated.session; await command(failedSession.id!, 'command.feedback.failure')
    await settle({ sessionId: failedSession.id!, commandId: 'command.feedback.failure', claimKey: 'claim.feedback.failure', outcome: 'failure', reason: { code: 'combat-defeat', message: '战斗失败，已返回安全状态。' }, degradation: null })
    const failed = await readTextOpenWorldFeedbackV1({ sessionId: failedSession.id!, commandId: 'command.feedback.failure' })
    expect(failed).toMatchObject({ status: 'failed', outcomeCommitted: true, reason: { code: 'combat-defeat' }, presentation: { mayNarrateSuccess: false } })

    const degradedCreated = await fixture('degraded')
    const degradedSession = degradedCreated.session; await command(degradedSession.id!, 'command.feedback.degraded')
    const degradation = { code: 'portrait-unavailable', message: '角色头像暂时不可用。', unavailableCapability: 'portrait', fallback: '使用角色姓名与文字描写。' }
    await settle({ sessionId: degradedSession.id!, commandId: 'command.feedback.degraded', claimKey: 'claim.feedback.degraded', outcome: 'degraded', reason: null, degradation, effectKeys: ['effect.investigate-time'] })
    const degraded = await readTextOpenWorldFeedbackV1({ sessionId: degradedSession.id!, commandId: 'command.feedback.degraded' })
    expect(degraded).toMatchObject({ status: 'degraded', outcomeCommitted: true, degradation, presentation: { mayNarrateSuccess: true } })
    expect(degraded.presentation.details).toContain('替代表现：使用角色姓名与文字描写。')
    expect(projectTextOpenWorldPlayerFeedbackV1(degraded, []).details).toContain('替代表现：使用角色姓名与文字描写。')
    expect(projectTextOpenWorldPlayerFeedbackV1(failed, []).mayNarrateSuccess).toBe(false)
  }, 10_000)

  it('普通旅行按真实抵达Effect显示地点名称，原始回执与运行包保持不变', async () => {
    const { session } = await fixture('travel')
    await executeTextOpenWorldActionV1({
      sessionId: session.id!, commandId: 'command.feedback.travel',
      actionKey: 'action.travel-port-ridge', targetKey: 'location.ridge-channel', requestedAt: 1_000,
    })
    const receipt = await readTextOpenWorldFeedbackV1({ sessionId: session.id!, commandId: 'command.feedback.travel' })
    expect(receipt.status).toBe('succeeded')
    expect(receipt.presentation.headline).toContain('location.ridge-channel')
    const sealed = JSON.stringify(receipt)
    const projection = (await readProductRuntimeState(session.id!)).textOpenWorld!
    const notifications = projectTextOpenWorldPlayerNotificationsV1({
      sessionId: session.id!, projection,
      events: await db.productRuntimeEvents.where('sessionId').equals(session.id!).sortBy('sequence'),
    })
    const presented = projectTextOpenWorldPlayerFeedbackV1(receipt, notifications)
    expect(presented.headline).toBe('已抵达：断脊渠口')
    expect(JSON.stringify(presented)).not.toContain('location.')
    expect(JSON.stringify(receipt)).toBe(sealed)
    await expect(verifyTextOpenWorldFeedbackReceiptV1(receipt)).resolves.toEqual(receipt)
  }, 20_000)

  it('失败缺原因或降级缺替代说明时，原子批次不会写入终态事件', async () => {
    const created = await fixture('invalid'); const current = created.session; await command(current.id!, 'command.feedback.invalid')
    const pending = (await readProductRuntimeState(current.id!)).textOpenWorld!; const catalog = createTextOpenWorldEffectCatalogV1(pending.runtimePackage)
    const plan = await catalog.plan({ effectKeys: [], claimKey: 'claim.feedback.invalid', state: pending.state }); const { receipt } = await catalog.apply({ plan, state: pending.state })
    await expect(commitTextOpenWorldOutcomeBatchV1({ sessionId: current.id!, commandId: 'command.feedback.invalid', ruleset: { key: 'storyforge.standard', version: 1 }, randomRequests: [], plan, receipt, outcome: 'failure', reason: null, degradation: null }))
      .rejects.toThrow('failure结果中不能为空')
    expect(await db.productRuntimeEvents.where('sessionId').equals(current.id!).count()).toBe(3)
  })
})
