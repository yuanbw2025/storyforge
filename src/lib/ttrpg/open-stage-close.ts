import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Actual explicit closure; its clocks and effects stay separately replayable and recoverable. */
import type { ProductRuntimeState } from '../types'
import type { TtrpgRuntimeContentV2 } from './content-version'
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSituationFrozenContentV1 } from './open-situation-runtime'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { parseTtrpgOpenPressureEffectReviewV1, type TtrpgOpenConsequenceEffectWorkV1 } from './open-pressure-effect'
import { evaluateTtrpgOpenTerminalV1 } from './open-terminal-gates'
import { changeTtrpgOpenChaosV1 } from './open-chaos'
import * as p from './open-contract-parse'
export interface TtrpgOpenStageClosureV1 {
  cycleKey: string; stageIndex: number; ruleSourceRef: TtrpgOpenSourceRefV1; sourceRef: TtrpgOpenSourceRefV1; terminalRef: TtrpgOpenSourceRefV1;
  frozenContent: TtrpgRuntimeContentV2; contentHash: string; runtimeSourceHash: string; atWorldTurn: number;
  summary: { text: string; audience: 'gm-only' }; triggerKey: string | null; maximumReached: boolean;
  ticks: Array<{ clockKey: string; before: number; after: number; causeRef: TtrpgOpenSourceRefV1; completedRef: TtrpgOpenSourceRefV1 | null }>;
  work: TtrpgOpenConsequenceEffectWorkV1[]; completedRef: TtrpgOpenSourceRefV1 | null
}
export function parseTtrpgOpenStageClosureV1(value: unknown): TtrpgOpenStageClosureV1 {
  const r = p.record(value, ['cycleKey', 'stageIndex', 'ruleSourceRef', 'sourceRef', 'terminalRef', 'frozenContent', 'contentHash', 'runtimeSourceHash', 'atWorldTurn', 'summary', 'triggerKey', 'maximumReached', 'ticks', 'work', 'completedRef'], new SfForwardedCopy2("/source_1e49cedd14762f0aebb7e3f4",'stage closure'))
  const frozenContent = parseTtrpgOpenSituationFrozenContentV1(r.frozenContent), summary = p.record(r.summary, ['text', 'audience'], new SfForwardedCopy2("/source_dec38a5c4d42a0e1120e209c",'stage private summary'))
  const ticks = p.list(r.ticks, new SfForwardedCopy4("/source_b545102427a4e23ef4248831",'stage close clocks'), v => {
    const t = p.record(v, ['clockKey', 'before', 'after', 'causeRef', 'completedRef'], new SfForwardedCopy2("/source_3b64c42435ad9942fb849e63",'stage close tick')), clockKey = p.key(t.clockKey, new SfForwardedCopy3("/source_2814a2897630d262e8ca8a98",'stage clock'))
    const clock = frozenContent.campaign.clocks.find(c => c.clockKey === clockKey) ?? p.fail(new SfForwardedCopy("/source_9da6b286f37e12ddd2da3736",'阶段时钟不在冻结内容'))
    const before = p.integer(t.before, new SfForwardedCopy2("/source_334e48adc682b4cb58960de2",'stage clock before'), 0, clock.maximum), after = p.integer(t.after, new SfForwardedCopy2("/source_25e3c442e94d8b651456dce6",'stage clock after'), 0, clock.maximum)
    if (after !== Math.min(clock.maximum, before + clock.autoAdvance.onStageClose) || after <= before) p.fail(new SfForwardedCopy("/source_87ce7a293872b504ad8fba9a",'阶段时钟不是冻结 onStageClose 变化'))
    return { clockKey, before, after, causeRef: parseTtrpgOpenSourceRefV1(t.causeRef), completedRef: p.nullable(t.completedRef, parseTtrpgOpenSourceRefV1, new SfForwardedCopy4("/source_b7231ea830a41337d580bbd0",'stage clock receipt')) }
  }, 10000)
  if (new Set(ticks.map(t => t.clockKey)).size !== ticks.length || ticks.some((t, i) => t.completedRef && ticks.slice(0, i).some(prior => !prior.completedRef))) p.fail(new SfForwardedCopy("/source_edd3a92aef0e349f8e787bcf",'阶段时钟必须有序且唯一'))
  const work = p.list(r.work, new SfForwardedCopy4("/source_48d17b3410f6dd72230dae9a",'stage completion effects'), v => {
    const raw = p.object(v, new SfForwardedCopy2("/source_e4c0f4355d45b7d1cae724ef",'stage effect')), hasReviews = Object.prototype.hasOwnProperty.call(raw, 'effectReviews')
    const w = p.record(v, ['workKey', 'templateKey', 'situationTemplateKey', 'causeRef', 'completedRef', ...(hasReviews ? ['effectReviews'] : [])], new SfForwardedCopy2("/source_e4c0f4355d45b7d1cae724ef",'stage effect'))
    const templateKey = p.key(w.templateKey, new SfForwardedCopy3("/source_1acd2b3a13a0270b7d344c73",'stage effect template'));p.literal(w.situationTemplateKey, null, new SfForwardedCopy2("/source_ccca77f3590c1b250659c9f9",'stage effect owner'))
    if (!frozenContent.campaign.effectPlanTemplates.some(t => t.planKey === templateKey)) p.fail(new SfForwardedCopy("/source_29b6abd256e8033b150967e0",'阶段完成效果未冻结'))
    const effectReviews = hasReviews ? p.list(w.effectReviews, new SfForwardedCopy4("/source_9573c3038f16fff1215821e8",'stage approval revisions'), parseTtrpgOpenPressureEffectReviewV1, 1000, 1) : undefined
    if (effectReviews?.some((review, i) => review.revision !== i + 1 || i < effectReviews.length - 1 && !['rejected', 'stale', 'unpayable'].includes(review.status))) p.fail(new SfForwardedCopy("/source_f3e84107478fb597069fd0db",'阶段效果必须保留真实修订'))
    return { workKey: p.key(w.workKey, new SfForwardedCopy3("/source_a3e99b6f4ce7736b3dc52080",'stage effect key')), templateKey, situationTemplateKey: null, causeRef: parseTtrpgOpenSourceRefV1(w.causeRef), completedRef: p.nullable(w.completedRef, parseTtrpgOpenSourceRefV1, new SfForwardedCopy4("/source_aecbe1cb9f6a397832efbd99",'stage effect receipt')), ...(effectReviews ? { effectReviews } : {}) }
  }, 10000)
  if (new Set(work.map(w => w.workKey)).size !== work.length || work.some((w, i) => w.completedRef && work.slice(0, i).some(prior => !prior.completedRef))) p.fail(new SfForwardedCopy("/source_e2b3bdc330e5da1ea8473ecf",'阶段效果必须有序且唯一'))
  const completedRef = p.nullable(r.completedRef, parseTtrpgOpenSourceRefV1, new SfForwardedCopy4("/source_4087052ca2939ab6a337fc76",'stage settlement receipt'))
  if (completedRef && (ticks.some(t => !t.completedRef) || work.some(w => !w.completedRef))) p.fail(new SfForwardedCopy("/source_ad8303bae7155b3866677458",'阶段仍有实际时钟或效果待办'))
  const triggerKey = p.nullable(r.triggerKey, p.key, new SfForwardedCopy4("/source_50e3f3c089da5d9b1abe5fc8",'stage trigger')), maximumReached = p.bool(r.maximumReached, new SfForwardedCopy2("/source_636f15ba0b1be6023c2b4c73",'stage maximum'))
  if (maximumReached ? triggerKey !== null : !frozenContent.campaign.stageClosurePolicy.triggers.some(t => t.triggerKey === triggerKey)) p.fail(new SfForwardedCopy("/source_aa7406297679b133244ab177",'阶段收束来源无效'))
  return { cycleKey: p.key(r.cycleKey, new SfForwardedCopy3("/source_bf68676bb0b81aae484c03e9",'stage closure key')), stageIndex: p.integer(r.stageIndex, new SfForwardedCopy2("/source_ef7eed687f7ae140e3879e50",'stage index')), ruleSourceRef: parseTtrpgOpenSourceRefV1(r.ruleSourceRef), sourceRef: parseTtrpgOpenSourceRefV1(r.sourceRef), terminalRef: parseTtrpgOpenSourceRefV1(r.terminalRef), frozenContent,
    contentHash: p.hash(r.contentHash, new SfForwardedCopy2("/source_5a639871f80a7646a873f78c",'stage content hash')), runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_3d015aa1699d7f085de001b0",'stage source hash')), atWorldTurn: p.integer(r.atWorldTurn, new SfForwardedCopy2("/source_3c9f34eed0f01602fc3a1f69",'stage turn')),
    summary: { text: p.text(summary.text, new SfForwardedCopy2("/source_b8dbcaa64d8f1a9f6d0aa3ef",'explicit stage summary')), audience: p.literal(summary.audience, 'gm-only', new SfForwardedCopy2("/source_26e69eac43b3a01ba97b1503",'stage summary audience')) }, triggerKey, maximumReached, ticks, work, completedRef }
}
export function planTtrpgOpenStageClosureTicksV1(state: ProductRuntimeState, content: TtrpgRuntimeContentV2, causeRef: TtrpgOpenSourceRefV1): TtrpgOpenStageClosureV1['ticks'] {
  const run = parseTtrpgRuntimeStateV2(state.ttrpg)!.openRun!
  return content.campaign.clocks.flatMap(definition => {
    const current = run.clocks.find(c => c.clockKey === definition.clockKey) ?? p.fail(new SfForwardedCopy("/source_6e9d4fb63298172e90342019",'阶段时钟未物化'))
    const after = Math.min(definition.maximum, current.value + definition.autoAdvance.onStageClose)
    return after > current.value ? [{ clockKey: definition.clockKey, before: current.value, after, causeRef, completedRef: null }] : []
  })
}
export function settleTtrpgOpenStageClockV1(input: { state: ProductRuntimeState; closure: TtrpgOpenStageClosureV1; sequence: number }) {
  const state = structuredClone(input.state), runtime = parseTtrpgRuntimeStateV2(state.ttrpg)!, run = runtime.openRun!, closure = structuredClone(input.closure)
  state.ttrpg = runtime
  if (closure.completedRef || closure.work.some(w => !w.completedRef)) p.fail(new SfForwardedCopy("/source_3dfc11f2430f061fb5f3b6c4",'阶段时钟前仍有未完成效果'))
  const tick = closure.ticks.find(t => !t.completedRef) ?? p.fail(new SfForwardedCopy("/source_1e4c5b2c6a5faa5319dd634b",'阶段没有未完成时钟'))
  const clock = run.clocks.find(c => c.clockKey === tick.clockKey) ?? p.fail(new SfForwardedCopy("/source_339673855da3a341b94cbb8b",'阶段实际时钟不存在')), sourceRef = { sessionKey: runtime.sessionKey, sequence: input.sequence }
  if (clock.value !== tick.before) p.fail(new SfForwardedCopy("/source_81db28a038ff8f2d90d8d43b",'阶段时钟真实前值已变化，不得回填/重扣'))
  const crossed = tick.before < clock.maximum && tick.after === clock.maximum
  clock.value = tick.after; clock.completed = tick.after === clock.maximum; clock.lastAdvancedWorldTurn = closure.atWorldTurn; tick.completedRef = sourceRef
  if (crossed) {
    changeTtrpgOpenChaosV1(run, 'clock-complete', input.sequence)
    const definition = closure.frozenContent.campaign.clocks.find(c => c.clockKey === tick.clockKey)!
    if (definition.onCompleteEffectPlanRef) closure.work.push({ workKey: `stage.clock.${tick.clockKey}.effect`, templateKey: definition.onCompleteEffectPlanRef, situationTemplateKey: null, causeRef: sourceRef, completedRef: null })
  }
  return { runtime, closure: parseTtrpgOpenStageClosureV1(closure), result: { clockKey: tick.clockKey, before: tick.before, after: tick.after, crossed, atWorldTurn: closure.atWorldTurn, causeRef: tick.causeRef } }
}
export function assertTtrpgOpenStageClosureEligibleV1(state: ProductRuntimeState, content: TtrpgRuntimeContentV2) {
  const decision = evaluateTtrpgOpenTerminalV1(state, content)
  if (!['closure-available', 'maximum-reached'].includes(decision.status)) p.fail(new SfForwardedCopy("/source_efc901ee449ef435e4805f1f",'当前阶段未满足真实收束条件'))
  return decision
}

/** A closed child can settle a captured suffix; it cannot reopen free action or time. */
export function ttrpgOpenClosedStageRecoveryAllowedV1(runtime: import('./open-runtime-contract').TtrpgRuntimeStateV2, triggerKind: string): boolean {
  return triggerKind === 'continue-host' && runtime.openRun?.stage.status === 'closed' && !!runtime.openRun.stageClosures?.length
    && !!runtime.branchLineage?.recoveryTasks.some(t => ['awaiting-authorization', 'ready'].includes(t.status) && t.remainingStepKeys.length > 0
      && t.remainingStepKeys.every(key => ['terminal', 'gates', 'narration', 'handoff'].includes(key)))
}

export function ttrpgOpenStageClosureOriginV1(closure: TtrpgOpenStageClosureV1) {
  const { ticks, work: _work, completedRef: _completed, ...origin } = closure
  return { ...origin, ticks: ticks.map(({ completedRef: _receipt, ...tick }) => tick) }
}
