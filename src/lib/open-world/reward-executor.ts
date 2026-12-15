import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { readProductRuntimeState } from '../product/runtime-core'
import type { TextOpenWorldFeedbackReceiptV1 } from '../types'
import { commitTextOpenWorldOutcomeBatchV1, type TextOpenWorldOutcomeAuthorityV1 } from './events'
import { resolveTextOpenWorldRandomEvidenceV1 } from './event-contract'
import { createTextOpenWorldEffectCatalogV1 } from './effect-dsl'
import { readTextOpenWorldFeedbackV1 } from './feedback'
import { createTextOpenWorldRewardCatalogV1 } from './rewards'
import { parseTextOpenWorldSessionProjectionV1, deriveTextOpenWorldContextsV1 } from './session-projection'
import { assertTextOpenWorldVNextProjectionBindingV1, verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_13b2930d605bbe75efd63de9", `[text-open-world-reward-executor] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

/**
 * Settles a reward for a command already accepted by its owning quest/combat/exploration system.
 * The source system owns eligibility; this coordinator owns deterministic drop evidence,
 * the atomic EffectPlan and the terminal event batch.
 */
export async function executeTextOpenWorldPendingRewardV1(input: {
  sessionId: number
  commandId: string
  rewardKey: string
  sourceKind: 'quest' | 'combat' | 'exploration' | 'crafting' | 'system'
  sourceInstanceKey: string
}, authority?: TextOpenWorldOutcomeAuthorityV1): Promise<TextOpenWorldFeedbackReceiptV1> {
  const session = await db.productRuntimeSessions.get(input.sessionId)
  if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const binding = await verifyTextOpenWorldVNextSessionBindingV1(session)
  const runtime = await readProductRuntimeState(input.sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
  if (projection.protocol.pendingCommandId !== input.commandId || projection.protocol.pendingCommandSequence == null) {
    const feedback = await readTextOpenWorldFeedbackV1({ sessionId: input.sessionId, commandId: input.commandId })
    if (feedback.phase !== 'terminal') fail(new SfProjectCopyText("/source_6f2094f5aa60074ae4eed0c6",'奖励命令不是当前待结算命令'))
    const event = (await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).toArray())
      .find(candidate => candidate.type === 'text-open-world.effects.applied' && JSON.parse(candidate.payloadJson)?.commandId === input.commandId)
    const authorization = event ? JSON.parse(event.payloadJson)?.plan?.authorization : null
    if (authorization?.kind !== 'reward' || authorization.rewardKey !== input.rewardKey || authorization.sourceInstanceKey !== input.sourceInstanceKey) {
      fail(new SfProjectCopyText("/source_a94dda8e9ec81fb3ecaae89e",'同一commandId对应另一份奖励请求'))
    }
    return feedback
  }
  const rewards = createTextOpenWorldRewardCatalogV1(projection.runtimePackage)
  const reward = rewards.get(input.rewardKey) ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_444d544696c3b6b71bd32eeb",`RewardContract不存在:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(input.rewardKey)))
  if (reward.sourceKind !== input.sourceKind) fail(new SfProjectCopyText("/source_b01826e125175748cb105169",'RewardContract来源类型不匹配'))
  const conditionResults = Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults)
    .map(([key, result]) => [key, result.satisfied]))
  const preparation = rewards.prepare({ rewardKey: input.rewardKey, sourceInstanceKey: input.sourceInstanceKey, conditionResults })
  const evidence = await Promise.all(preparation.randomRequests.map((request, drawIndex) => resolveTextOpenWorldRandomEvidenceV1({
    seed: session.seed, commandId: input.commandId, commandSequence: projection.protocol.pendingCommandSequence!, drawIndex, request,
  })))
  const resolved = await rewards.resolve({ preparation, evidence, state: projection.state, conditionResults })
  const { receipt } = await createTextOpenWorldEffectCatalogV1(projection.runtimePackage).apply({ plan: resolved.effectPlan, state: projection.state })
  await commitTextOpenWorldOutcomeBatchV1({
    sessionId: input.sessionId, commandId: input.commandId, ruleset: projection.ruleset,
    randomRequests: preparation.randomRequests, plan: resolved.effectPlan, receipt,
    outcome: 'success', reason: null, degradation: null,
  }, authority)
  return readTextOpenWorldFeedbackV1({ sessionId: input.sessionId, commandId: input.commandId })
}
