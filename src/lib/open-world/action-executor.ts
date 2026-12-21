import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { db } from '../db/schema'
import { canonicalProductProductionJsonV2, hashProductProductionValueV2 } from '../product-production/hash'
import {
  completeProductRuntimeSessionV1,
  hashProductRuntimeStateV1,
  readProductRuntimeState,
} from '../product/runtime-core'
import type { AIConfig, TextOpenWorldCombatTransitionIntentV1, TextOpenWorldCommandEnvelopeV1, TextOpenWorldDirectorTriggerV1, TextOpenWorldEffectDefinitionV1, TextOpenWorldEffectPlanV1, TextOpenWorldFeedbackReceiptV1, TextOpenWorldRandomEvidenceV1, TextOpenWorldRandomRequestV1 } from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import { ensureTextOpenWorldCombatRetryCheckpointV1 } from './checkpoints'
import { commitTextOpenWorldCommandV1, getTextOpenWorldCommandStatusV1 } from './commands'
import { createTextOpenWorldEffectCatalogV1 } from './effect-dsl'
import { commitTextOpenWorldOutcomeBatchV1, type TextOpenWorldOutcomeAuthorityV1 } from './events'
import { createTextOpenWorldPreflightFeedbackV1, readTextOpenWorldFeedbackV1 } from './feedback'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  assertTextOpenWorldVNextProjectionBindingV1,
  verifyTextOpenWorldVNextSessionBindingV1,
} from './session-binding'
import { createTextOpenWorldQuestTransitionCatalogV1 } from './quest-state-machine'
import { createTextOpenWorldObjectiveCatalogV1 } from './objective-state'
import { createTextOpenWorldQuestTrackingCatalogV1 } from './quest-tracking'
import { executeTextOpenWorldPendingRewardV1 } from './reward-executor'
import { deriveTextOpenWorldContextsV1, parseTextOpenWorldSessionProjectionV1 } from './session-projection'
import { createTextOpenWorldFastTravelCatalogV1 } from './fast-travel'
import { parseTextOpenWorldEffectsAppliedEventPayloadV1, resolveTextOpenWorldRandomEvidenceV1 } from './event-contract'
import { fingerprintTextOpenWorldCommandV1, parseTextOpenWorldCommandEventPayloadV1 } from './command-contract'
import { createTextOpenWorldWeatherCatalogV1 } from './weather'
import { createTextOpenWorldActorScheduleCatalogV1 } from './actors'
import { createTextOpenWorldCrimeCatalogV1 } from './crime'
import { createTextOpenWorldCombatStateMachineV1 } from './combat-state-machine'
import { createTextOpenWorldCombatActionCatalogV1 } from './combat-actions'
import { createTextOpenWorldCraftingCatalogV1 } from './crafting'
import { createTextOpenWorldEconomyCatalogV1 } from './economy'
import { createTextOpenWorldDirectorCatalogV1, projectTextOpenWorldDirectorCandidatesV1 } from './director'
import {
  generateTextOpenWorldRuntimeDirectionV1,
  type TextOpenWorldRuntimeDirectionOutcomeV1,
  type TextOpenWorldRuntimeDirectionRunAIV1,
} from './runtime-direction'
import {
  projectTextOpenWorldRuntimeIntentEvidenceV1,
  verifyTextOpenWorldRuntimeIntentAuthorizationV1,
  type TextOpenWorldRuntimeIntentAuthorizationV1,
} from './runtime-intent'

const COMMAND_ID = /^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_562836ad453cc5863066af16", `[text-open-world-action-executor] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
/** Explicit release gate: Combat v2 has no frozen reward contract; v3/v4 do. */
export function supportsTextOpenWorldAutomaticCombatRewardV1(combatSourceVersion: number | undefined): boolean {
  return combatSourceVersion === 3 || combatSourceVersion === 4
}
function targetFrom(envelope: TextOpenWorldCommandEnvelopeV1): string | null {
  const value = envelope.payload.targetKey
  return typeof value === 'string' ? value : null
}
function newCommandId(): string { return `command.action.${crypto.randomUUID()}` }
function combatTransitionIntentFrom(envelope: TextOpenWorldCommandEnvelopeV1): TextOpenWorldCombatTransitionIntentV1 {
  const value = envelope.payload.combatTransitionIntent
  const allowed: TextOpenWorldCombatTransitionIntentV1[] = [
    'begin-round', 'begin-turn', 'complete-turn', 'advance-turn', 'finish-victory', 'finish-defeat', 'finish-escaped',
  ]
  if (typeof value !== 'string' || !allowed.includes(value as TextOpenWorldCombatTransitionIntentV1)) fail(new SfProjectCopyText("/source_1586ff50a101f4b101c3d740",'战斗阶段命令缺少合法transition intent'))
  return value as TextOpenWorldCombatTransitionIntentV1
}
function actionQuantityFrom(envelope: TextOpenWorldCommandEnvelopeV1): number {
  const value = envelope.payload.quantity
  if (!Number.isSafeInteger(value) || Number(value) < 1) fail(new SfProjectCopyText("/source_9cadc7f6ca16c05df003e269",'命令缺少合法quantity'))
  return Number(value)
}
function itemKeyFrom(envelope: TextOpenWorldCommandEnvelopeV1): string {
  const value = envelope.payload.itemKey
  if (typeof value !== 'string') fail(new SfProjectCopyText("/source_a79cb5621562f74afe6c4ef1",'交易命令缺少合法itemKey'))
  return value
}
function directorTriggerFrom(envelope: TextOpenWorldCommandEnvelopeV1): TextOpenWorldDirectorTriggerV1 {
  const value = envelope.payload.directorTrigger
  const allowed: TextOpenWorldDirectorTriggerV1[] = ['arrival', 'explore', 'talk', 'rest', 'quest-complete', 'time-batch', 'activity']
  if (typeof value !== 'string' || !allowed.includes(value as TextOpenWorldDirectorTriggerV1)) fail(new SfProjectCopyText("/source_9249294b114cf2645c22ca32",'Director命令缺少合法触发类型'))
  return value as TextOpenWorldDirectorTriggerV1
}

interface RuntimeDirectionSettlementOptionsV1 {
  locale?: LangCode
  aiConfig?: AIConfig
  runAI?: TextOpenWorldRuntimeDirectionRunAIV1
  onOutcome?: (outcome: TextOpenWorldRuntimeDirectionOutcomeV1) => void | Promise<void>
  authority?: RuntimeDirectionAuthorityV1
}

interface RuntimeDirectionAuthorityV1 {
  signal: AbortSignal
  assertBeforeModel: (config: AIConfig) => Promise<void>
  onRunCreated?: (runId: number) => Promise<void>
}

async function settleAcceptedCommand(
  envelope: TextOpenWorldCommandEnvelopeV1,
  runtimeDirection?: RuntimeDirectionSettlementOptionsV1,
  authority?: TextOpenWorldOutcomeAuthorityV1,
): Promise<TextOpenWorldFeedbackReceiptV1> {
  const state = await readProductRuntimeState(envelope.sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  if (projection.protocol.pendingCommandId !== envelope.commandId) {
    return readTextOpenWorldFeedbackV1({ sessionId: envelope.sessionId, commandId: envelope.commandId })
  }
  const action = createTextOpenWorldActionRegistryV1(projection.runtimePackage).get(envelope.actionKey)
    ?? fail(((sfDetailP0)=>new SfProjectCopyText("/source_a65a18ea377afe3f53c91f0c",`Release不存在Action:${sfDetailP0}`,{p0:sfDetailP0}))(sfCopyParameter(envelope.actionKey)))
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  if (action.action.category === 'claim-reward') {
    const instanceKey = targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_11ab098fa667a65ea0198750",'领取奖励Action缺少任务实例目标'))
    const instance = projection.state.quests.instancesByKey[instanceKey] ?? fail(new SfProjectCopyText("/source_a4e106770965d86c18e7e7ed",'领取奖励任务实例不存在'))
    const definition = modules.quests.quests.find(item => item.key === instance.definitionKey) ?? fail(new SfProjectCopyText("/source_6d907cfa370a9fef2fe3ddfb",'领取奖励任务定义不存在'))
    if (definition.claimActionKey !== action.action.key || !definition.rewardContractKey) fail(new SfProjectCopyText("/source_1da61a8e66e42635ee5ab4cc",'领取奖励Action与任务定义不一致'))
    return executeTextOpenWorldPendingRewardV1({
      sessionId: envelope.sessionId,
      commandId: envelope.commandId,
      rewardKey: definition.rewardContractKey,
      sourceKind: 'quest',
      sourceInstanceKey: instance.instanceKey,
    }, authority)
  }
  if (action.action.category === 'combat-reward-action') {
    const encounterKey = targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_d9c64054329d232b4bd560d6",'战斗奖励Action缺少遭遇目标'))
    const combat = projection.state.combat
    if (!combat || !('version' in combat) || combat.status !== 'victory' || combat.phase !== 'terminal'
      || combat.encounterKey !== encounterKey) fail(new SfProjectCopyText("/source_1dd41df8cb4eb19ce00511d2",'战斗奖励只能在对应胜利终态结算'))
    const encounter = modules.combat.encounters.find(item => item.key === encounterKey) ?? fail(new SfProjectCopyText("/source_3c8aca727bef43cb9c7fcab7",'战斗奖励遭遇不存在'))
    const rewardKey = encounter.rewardContractKey ?? fail(new SfProjectCopyText("/source_bbe03a082c6a9aed4ab397dc",'胜利遭遇缺少RewardContract'))
    return executeTextOpenWorldPendingRewardV1({
      sessionId: envelope.sessionId,
      commandId: envelope.commandId,
      rewardKey,
      sourceKind: 'combat',
      sourceInstanceKey: combat.instanceKey,
    }, authority)
  }
  const crimeResolution = ['steal', 'deceive', 'crime'].includes(action.action.category)
    ? createTextOpenWorldCrimeCatalogV1(projection.runtimePackage, modules).prepare({
        actionKey: action.action.key,
        targetActorKey: targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_85b887cc3af866dd9bd94bcb",'犯罪Action缺少Actor目标')),
        state: projection.state,
        conditionResults: deriveTextOpenWorldContextsV1(projection).action.conditionResults,
      })
    : null
  let effectKeys = crimeResolution?.authorization.effectKeys
    ?? [...new Set([...action.action.costEffectKeys, ...action.action.successEffectKeys])]
  const questTransitions = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'transition-quest' }> => effect.operation === 'transition-quest')
  const objectiveEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'complete-objective' }> => effect.operation === 'complete-objective')
  const trackingEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'track-quest' | 'untrack-quest' }> => effect.operation === 'track-quest' || effect.operation === 'untrack-quest')
  const fastTravelEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'fast-travel' }> => effect.operation === 'fast-travel')
  const weatherEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-weather' }> => effect.operation === 'settle-weather')
  const actorScheduleEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-actor-schedules' }> => effect.operation === 'settle-actor-schedules')
  const combatSettlementEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-combat-state' }> => effect.operation === 'settle-combat-state')
  const combatActionEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-combat-action' }> => effect.operation === 'perform-combat-action')
  const craftingEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-crafting' }> => effect.operation === 'perform-crafting')
  const transactionEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'perform-transaction' }> => effect.operation === 'perform-transaction')
  const directorEffects = effectKeys.map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
    .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'settle-director' }> => effect.operation === 'settle-director')
  if ([questTransitions.length > 0, objectiveEffects.length > 0, trackingEffects.length > 0, fastTravelEffects.length > 0, weatherEffects.length > 0, actorScheduleEffects.length > 0, combatSettlementEffects.length > 0, combatActionEffects.length > 0, craftingEffects.length > 0, transactionEffects.length > 0, directorEffects.length > 0].filter(Boolean).length > 1) fail(new SfProjectCopyText("/source_19da02abd22ad0a61dd17250",'同一Action不能混合任务迁移、Objective、追踪、快速旅行、天气、角色日程、战斗阶段、战斗行动、制作、交易或Director状态'))
  let randomRequests: TextOpenWorldRandomRequestV1[] = []
  let randomEvidence: TextOpenWorldRandomEvidenceV1[] = []
  const conditionResults = Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults)
    .map(([key, result]) => [key, result.satisfied]))
  const combatActionCatalog = combatActionEffects.length === 1
    ? createTextOpenWorldCombatActionCatalogV1(projection.runtimePackage, modules)
    : null
  const combatActionInput = combatActionCatalog ? {
    state: projection.state,
    actionKey: action.action.key,
    targetKey: targetFrom(envelope),
    actorKey: envelope.actorKey === 'system' ? 'system' as const : 'player' as const,
    conditionResults,
  } : null
  const directorCatalog = directorEffects.length === 1
    ? createTextOpenWorldDirectorCatalogV1(projection.runtimePackage, modules)
    : null
  const directorInput = directorCatalog ? {
    state: projection.state,
    trigger: directorTriggerFrom(envelope),
    conditionResults,
  } : null
  if (weatherEffects.length === 1 || combatActionInput || directorInput) {
    const session = await db.productRuntimeSessions.get(envelope.sessionId)
    if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_b0848d8acdb0512d1b6aec0e",'随机结算Session不存在'))
    const commandSequence = projection.protocol.pendingCommandSequence ?? fail(new SfProjectCopyText("/source_f45c892736ab636bc6113826",'随机结算命令缺少序号'))
    randomRequests = weatherEffects.length === 1
      ? createTextOpenWorldWeatherCatalogV1(projection.runtimePackage, modules).prepare({ state: projection.state })
      : combatActionInput
        ? combatActionCatalog!.randomRequestsFor(combatActionInput)
        : directorCatalog!.randomRequestsFor(directorInput!)
    randomEvidence = await Promise.all(randomRequests.map((request, drawIndex) => resolveTextOpenWorldRandomEvidenceV1({
      seed: session.seed,
      commandId: envelope.commandId,
      commandSequence,
      drawIndex,
      request,
    })))
  }
  let directorAuthorization = directorInput
    ? directorCatalog!.resolve({ ...directorInput, evidence: randomEvidence })
    : null
  let directionOutcome: TextOpenWorldRuntimeDirectionOutcomeV1 | null = null
  if (directorAuthorization?.selection.outcomeKind !== 'blank'
    && (runtimeDirection?.runAI || runtimeDirection?.aiConfig)) {
    const projected = projectTextOpenWorldDirectorCandidatesV1({
      runtimePackage: projection.runtimePackage,
      state: projection.state,
      trigger: directorInput!.trigger,
      conditionResults,
      parsedModules: modules,
    })
    const recommendable = projected.candidates.filter(candidate => {
      const quest = candidate.definitionKey
        ? modules.quests.quests.find(item => item.key === candidate.definitionKey)
        : null
      return quest?.type !== 'mainline' && quest?.type !== 'significant'
    })
    if (recommendable.length >= 2) {
      let directionRunId: number | null = null
      try {
        const session = await db.productRuntimeSessions.get(envelope.sessionId)
        if (!session || session.kind !== 'text-open-world' || session.worldId == null || session.workId == null) {
          fail(new SfProjectCopyText("/source_700fe5076ed52928d70eec5e",'Director AI建议Session缺少完整作用域'))
        }
        const resolution = await generateTextOpenWorldRuntimeDirectionV1({
          locale: runtimeDirection.locale,
          scope: { projectId: session.projectId, worldId: session.worldId, workId: session.workId },
          productRuntimeSessionId: envelope.sessionId,
          trigger: directorInput!.trigger,
          aiConfig: runtimeDirection.aiConfig,
          runAI: runtimeDirection.runAI,
          signal: runtimeDirection.authority?.signal,
          assertBeforeModel: runtimeDirection.authority?.assertBeforeModel,
          onRunCreated: async runId => {
            directionRunId = runId
            await runtimeDirection.authority?.onRunCreated?.(runId)
          },
        })
        if (resolution.advice) {
          directorAuthorization = directorCatalog!.resolve({
            ...directorInput!,
            evidence: randomEvidence,
            advice: resolution.advice,
          })
        }
        directionOutcome = {
          version: 1,
          status: resolution.advice ? 'adopted' : 'no-bias',
          trigger: directorInput!.trigger,
          runId: resolution.runId,
          recommendedCandidateKey: resolution.candidateKey,
          selectedCandidateKey: directorAuthorization!.selection.sourceKey,
        }
      } catch {
        // Direction is an optional read-only adviser. Any provider, protocol,
        // budget or stale failure must preserve the already resolved rules path.
        directionOutcome = {
          version: 1,
          status: 'deterministic-fallback',
          trigger: directorInput!.trigger,
          runId: directionRunId,
          recommendedCandidateKey: null,
          selectedCandidateKey: directorAuthorization!.selection.sourceKey,
        }
      }
    }
  }
  const authorization: TextOpenWorldEffectPlanV1['authorization'] = crimeResolution?.authorization
    ?? (questTransitions.length
      ? createTextOpenWorldQuestTransitionCatalogV1(projection.runtimePackage).prepare({
        instanceKey: targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_12ec834fa98b7dac39837841",'任务状态Action缺少实例目标')),
        state: projection.state,
        transitions: questTransitions.map(effect => ({ toStatus: effect.payload.status, stageKey: effect.payload.stageKey })),
      })
    : objectiveEffects.length === 1
      ? createTextOpenWorldObjectiveCatalogV1(projection.runtimePackage).prepare({
          instanceKey: targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_cc567b2543f4f1ec1430c0af",'Objective Action缺少任务实例目标')),
          objectiveKey: objectiveEffects[0].payload.objectiveKey,
          state: projection.state,
        })
      : trackingEffects.length === 1
        ? createTextOpenWorldQuestTrackingCatalogV1(projection.runtimePackage).prepare({
            instanceKey: targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_b43bd16a41acbafa47cce807",'任务追踪Action缺少任务实例目标')),
            state: projection.state,
            operation: trackingEffects[0].operation === 'track-quest' ? 'track' : 'untrack',
            slot: trackingEffects[0].payload.slot,
          })
        : fastTravelEffects.length === 1
          ? createTextOpenWorldFastTravelCatalogV1(projection.runtimePackage, modules).prepare({
              state: projection.state,
              effect: fastTravelEffects[0],
              destinationLocationKey: targetFrom(envelope) ?? fail(new SfProjectCopyText("/source_0cc07ada4bcd539b3a7be951",'快速旅行Action缺少地点目标')),
            })
          : weatherEffects.length === 1
            ? createTextOpenWorldWeatherCatalogV1(projection.runtimePackage, modules).resolve({ state: projection.state, evidence: randomEvidence })
            : actorScheduleEffects.length === 1
              ? createTextOpenWorldActorScheduleCatalogV1(projection.runtimePackage, modules).prepare(projection.state)
              : combatSettlementEffects.length === 1
                ? createTextOpenWorldCombatStateMachineV1(projection.runtimePackage, modules).prepare({
                    state: projection.state,
                    intent: combatTransitionIntentFrom(envelope),
                  })
                : combatActionEffects.length === 1
                  ? combatActionCatalog!.prepare({ ...combatActionInput!, evidence: randomEvidence })
                : craftingEffects.length === 1
                  ? createTextOpenWorldCraftingCatalogV1(projection.runtimePackage, modules).prepare({
                      state: projection.state,
                      recipeKey: craftingEffects[0].payload.recipeKey,
                      quantity: actionQuantityFrom(envelope),
                      locationKey: projection.state.map.currentLocationKey,
                    })
                    : transactionEffects.length === 1
                      ? createTextOpenWorldEconomyCatalogV1(projection.runtimePackage, modules).prepare({
                          state: projection.state,
                          transactionKind: transactionEffects[0].payload.kind,
                          vendorKey: transactionEffects[0].payload.vendorKey,
                          itemKey: itemKeyFrom(envelope),
                          quantity: actionQuantityFrom(envelope),
                        })
                      : directorEffects.length === 1
                        ? directorAuthorization
              : null)
  if (authorization?.kind === 'director-settlement') {
    effectKeys = [...effectKeys, ...authorization.selection.effectKeys]
  }
  const catalog = createTextOpenWorldEffectCatalogV1(projection.runtimePackage)
  const plan = await catalog.plan({ effectKeys, claimKey: `claim.${envelope.commandId}`, state: projection.state, authorization })
  const { receipt } = await catalog.apply({ plan, state: projection.state })
  await commitTextOpenWorldOutcomeBatchV1({
    sessionId: envelope.sessionId,
    commandId: envelope.commandId,
    ruleset: projection.ruleset,
    randomRequests,
    plan,
    receipt,
    outcome: crimeResolution?.outcome ?? 'success',
    reason: crimeResolution?.failureReason ?? null,
    degradation: null,
  }, authority)
  if (directionOutcome) await runtimeDirection?.onOutcome?.(directionOutcome)
  return readTextOpenWorldFeedbackV1({ sessionId: envelope.sessionId, commandId: envelope.commandId })
}

/**
 * First playable vNext boundary: preflight, idempotent command commit,
 * deterministic Effect batch and player Feedback are one recoverable flow.
 * Product systems added in G2 extend the Action/Effect definitions consumed
 * here; UI code never writes Session state directly.
 */
type ExecuteTextOpenWorldActionInputV1 = {
  sessionId: number
  actionKey: string
  targetKey?: string | null
  quantity?: number
  itemKey?: string
  source?: TextOpenWorldCommandEnvelopeV1['source']
  confirmed?: boolean
  /** Optional UI confirmation baseline; stale confirmations must never rebase silently. */
  expectedBaseSequence?: number
  expectedBaseStateHash?: string
  assertCommitAuthority?: NonNullable<Parameters<typeof commitTextOpenWorldCommandV1>[1]>['assertCurrent']
  commandId?: string
  requestedAt?: number
  /** Ephemeral local Run handle; only its portable evidence projection enters the command. */
  runtimeIntentAuthorization?: TextOpenWorldRuntimeIntentAuthorizationV1
  /** Optional BYOK adviser for the automatic Director follow-up; never enters the command payload. */
  runtimeDirectionLocale?: LangCode
  runtimeDirectionAIConfig?: AIConfig
  /** Test/host injection for one model request; never enters durable runtime state. */
  runtimeDirectionRunAI?: TextOpenWorldRuntimeDirectionRunAIV1
  runtimeDirectionAuthority?: RuntimeDirectionAuthorityV1
  onRuntimeDirectionOutcome?: (outcome: TextOpenWorldRuntimeDirectionOutcomeV1) => void | Promise<void>
}
type ExecuteTextOpenWorldActionInternalInputV1 = ExecuteTextOpenWorldActionInputV1 & {
  combatTransitionIntent?: TextOpenWorldCombatTransitionIntentV1
  directorTrigger?: TextOpenWorldDirectorTriggerV1
  /** Durable Action v17 linkage from a system follow-up to its player cause. */
  systemCauseCommandId?: string
  runtimeDirection?: RuntimeDirectionSettlementOptionsV1
}

async function executeTextOpenWorldActionAsV1(
  input: ExecuteTextOpenWorldActionInternalInputV1,
  actorKey: 'player' | 'system',
  systemCategory?: 'quest-action' | 'weather-action' | 'actor-schedule-action' | 'actor-state-action' | 'combat-state-action' | 'combat-enemy-skill' | 'combat-reward-action' | 'director-action',
): Promise<TextOpenWorldFeedbackReceiptV1> {
  if (!Number.isSafeInteger(input.sessionId) || input.sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  if (input.expectedBaseSequence != null
    && (!Number.isSafeInteger(input.expectedBaseSequence) || input.expectedBaseSequence < 0)) {
    fail(new SfProjectCopyText("/source_d3cf2aa3ca2c9129cd407320",'expectedBaseSequence无效'))
  }
  const commandId = input.commandId ?? newCommandId()
  if (!COMMAND_ID.test(commandId)) fail(new SfProjectCopyText("/source_e4cfa2a23d46820b976c14d7",'commandId无效'))
  const targetKey = input.targetKey ?? null
  const source = input.source ?? 'system-action'
  const runtimeIntent = input.runtimeIntentAuthorization == null
    ? null
    : await projectTextOpenWorldRuntimeIntentEvidenceV1(input.runtimeIntentAuthorization)
  if (runtimeIntent && (source !== 'mapped-intent' || actorKey !== 'player' || systemCategory != null)) {
    fail(new SfProjectCopyText("/source_9ce7cf8752b0549800637a01",'AI意图授权只能用于玩家mapped-intent行动'))
  }
  const hasCombatTransitionIntent = input.combatTransitionIntent != null
  if (hasCombatTransitionIntent !== (systemCategory === 'combat-state-action')) fail(new SfProjectCopyText("/source_fa47314a739daf1e2f7122d9",'战斗阶段intent只能由战斗系统Action提交'))
  if (hasCombatTransitionIntent) {
    const allowed: TextOpenWorldCombatTransitionIntentV1[] = [
      'begin-round', 'begin-turn', 'complete-turn', 'advance-turn', 'finish-victory', 'finish-defeat', 'finish-escaped',
    ]
    if (!allowed.includes(input.combatTransitionIntent!)) fail(new SfProjectCopyText("/source_1586ff50a101f4b101c3d740",'战斗阶段命令缺少合法transition intent'))
  }
  const hasDirectorTrigger = input.directorTrigger != null
  if (hasDirectorTrigger !== (systemCategory === 'director-action')) fail(new SfProjectCopyText("/source_675c74e33feefb13e6f331df",'Director触发只能由Director系统Action提交'))
  if (input.runtimeDirection != null && systemCategory !== 'director-action') fail(new SfProjectCopyText("/source_e7c3d72316223cdaf077d53f",'Director AI建议只能用于Director系统Action'))
  if (input.systemCauseCommandId != null && !COMMAND_ID.test(input.systemCauseCommandId)) fail(new SfProjectCopyText("/source_9630d8c9cb656e4fdbc237cb",'系统后续工作causeCommandId无效'))
  if (input.systemCauseCommandId != null && (actorKey !== 'system' || (systemCategory !== 'quest-action' && systemCategory !== 'director-action'))) {
    fail(new SfProjectCopyText("/source_68cfdbfa736a4fb11d3f671b",'系统后续工作causeCommandId只能由任务或Director系统Action提交'))
  }
  const commandPayload: Record<string, unknown> = {
    ...(targetKey == null ? {} : { targetKey }),
    ...(input.quantity == null ? {} : { quantity: input.quantity }),
    ...(input.itemKey == null ? {} : { itemKey: input.itemKey }),
    ...(input.combatTransitionIntent == null ? {} : { combatTransitionIntent: input.combatTransitionIntent }),
    ...(input.directorTrigger == null ? {} : { directorTrigger: input.directorTrigger }),
    ...(input.systemCauseCommandId == null ? {} : { systemCauseCommandId: input.systemCauseCommandId }),
    ...(runtimeIntent == null ? {} : { runtimeIntent: runtimeIntent.evidence }),
  }

  const prior = await getTextOpenWorldCommandStatusV1({ sessionId: input.sessionId, commandId })
  if (prior.status === 'committed') {
    if (prior.envelope.actionKey !== input.actionKey
      || canonicalProductProductionJsonV2(prior.envelope.payload) !== canonicalProductProductionJsonV2(commandPayload)
      || prior.envelope.source !== source
      || prior.envelope.actorKey !== actorKey) fail(new SfProjectCopyText("/source_031f4f4ea12abcc6bd914627",'相同commandId对应另一项Action请求'))
    const feedback = await readTextOpenWorldFeedbackV1({ sessionId: input.sessionId, commandId })
    // A durable pending command is recovered without another model request.
    return feedback.phase === 'terminal' ? feedback : settleAcceptedCommand(prior.envelope)
  }

  const session = await db.productRuntimeSessions.get(input.sessionId)
  if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const binding = await verifyTextOpenWorldVNextSessionBindingV1(session)
  const state = await readProductRuntimeState(input.sessionId)
  if (input.expectedBaseSequence != null && state.lastSequence !== input.expectedBaseSequence) {
    fail(new SfProjectCopyText("/source_324f1a926aba0f5cfd5e0f43",'确认基线已变化，请刷新当前状态后重新确认'))
  }
  const baseStateHash = await hashProductRuntimeStateV1(state)
  if (input.expectedBaseStateHash != null && input.expectedBaseStateHash !== baseStateHash) {
    fail(new SfProjectCopyText('/source_324f1a926aba0f5cfd5e0f43', '确认基线已变化，请刷新当前状态后重新确认'))
  }
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  if (runtimeIntent) {
    await verifyTextOpenWorldRuntimeIntentAuthorizationV1({
      scope: {
        projectId: session.projectId,
        worldId: session.worldId ?? fail(new SfProjectCopyText("/source_4e1f00802d08655d03bb94a4",'AI意图Session缺少worldId')),
        workId: session.workId ?? fail(new SfProjectCopyText("/source_930c9e81f54da50eeaed4690",'AI意图Session缺少workId')),
      },
      productRuntimeSessionId: input.sessionId,
      actionKey: input.actionKey,
      targetKey,
      authorization: runtimeIntent.authorization,
    })
  }
  if (input.systemCauseCommandId != null) {
    if (modules.actions.version < 17) fail(new SfProjectCopyText("/source_8a8937cc21a41d40883b6fb7",'Action v17以前不能写入系统后续工作causeCommandId'))
    const cause = await assertTerminalPlayerCauseV1(input.sessionId, input.systemCauseCommandId, modules)
    if (systemCategory === 'director-action') {
      const causeAction = modules.actions.actions.find(action => action.key === cause.envelope.actionKey)
        ?? fail(((sfDetailP02)=>new SfProjectCopyText("/source_2a4e8b1282b54cb3a7a6c5ce",`Director系统后续工作cause Action不存在:${sfDetailP02}`,{p0:sfDetailP02}))(sfCopyParameter(cause.envelope.actionKey)))
      if (input.directorTrigger !== directorTriggerForActionCategory(causeAction.category)) {
        fail(((sfDetailP03)=>new SfProjectCopyText("/source_2707d2b58c9ab4fc5b4ffcb6",`Director系统后续工作触发与玩家cause不一致:${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(input.systemCauseCommandId)))
      }
    }
  }
  const registry = createTextOpenWorldActionRegistryV1(projection.runtimePackage)
  const actionContext = deriveTextOpenWorldContextsV1(projection).action
  actionContext.actorKey = actorKey
  if (actorKey === 'system') {
    actionContext.validTargetKeysByScope.actor = modules.actors.actors
      .filter(actor => projection.state.actors[actor.key]?.alive && projection.state.actors[actor.key]?.present)
      .map(actor => actor.key)
  }
  const availability = registry.project(actionContext)
    .find(item => item.action.key === input.actionKey)
    ?? fail(((sfDetailP04)=>new SfProjectCopyText("/source_a65a18ea377afe3f53c91f0c",`Release不存在Action:${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(input.actionKey)))
  if (!availability.available || (availability.confirmationRequired && !input.confirmed)) {
    return createTextOpenWorldPreflightFeedbackV1({
      sessionId: input.sessionId,
      targetKey,
      baseSequence: state.lastSequence,
      availability,
      confirmed: input.confirmed === true,
    })
  }
  if (availability.confirmationRequired && input.expectedBaseSequence == null) {
    fail(new SfProjectCopyText("/source_1ed0a3332b6d5213414ff1df",'高风险确认缺少原始Session事件基线'))
  }
  const resolved = registry.resolve({ actionKey: input.actionKey, targetKey, context: actionContext })
  if (actorKey === 'system' && resolved.entry.action.category !== systemCategory) fail(new SfProjectCopyText("/source_f538581fd0f1e0861697c2ae",'系统入口只能执行指定类别的受治理系统Action'))
  if (resolved.entry.action.category === 'craft') {
    if (!Number.isSafeInteger(input.quantity) || Number(input.quantity) < 1) fail(new SfProjectCopyText("/source_4960520b97975c570b5769ee",'制作Action必须提交正整数quantity'))
    if (input.itemKey != null) fail(new SfProjectCopyText("/source_96aa70c5eb3d27e1b5e5c2ed",'制作Action不能提交交易itemKey'))
    createTextOpenWorldCraftingCatalogV1(projection.runtimePackage).prepare({
      state: projection.state,
      recipeKey: targetKey ?? fail(new SfProjectCopyText("/source_5dfb3830075c29ce70aeae42",'制作Action缺少配方目标')),
      quantity: Number(input.quantity),
      locationKey: projection.state.map.currentLocationKey,
    })
  } else if (resolved.entry.action.category === 'buy' || resolved.entry.action.category === 'sell') {
    if (!Number.isSafeInteger(input.quantity) || Number(input.quantity) < 1 || typeof input.itemKey !== 'string') fail(new SfProjectCopyText("/source_34d3b7f1b84247e144a137d2",'交易Action必须提交itemKey和正整数quantity'))
    createTextOpenWorldEconomyCatalogV1(projection.runtimePackage).prepare({
      state: projection.state,
      transactionKind: resolved.entry.action.category,
      vendorKey: targetKey ?? fail(new SfProjectCopyText("/source_93ceccd7ef2796cec2129180",'交易Action缺少商店目标')),
      itemKey: input.itemKey,
      quantity: Number(input.quantity),
    })
  } else if (input.quantity != null || input.itemKey != null) fail(new SfProjectCopyText("/source_29cacbac9a3d8c1ceb91f3ec",'非制作或交易Action不能提交quantity/itemKey'))
  let prepareCombatRetry: (() => ReturnType<typeof ensureTextOpenWorldCombatRetryCheckpointV1>) | undefined
  if (resolved.entry.action.category === 'start-combat') {
    const startEffects = resolved.entry.action.successEffectKeys
      .map(effectKey => modules.actions.effects.find(effect => effect.key === effectKey)!)
      .filter(effect => effect.operation === 'start-combat' || effect.operation === 'initialize-combat')
    if (startEffects.length !== 1) fail(new SfProjectCopyText("/source_c8f5defb162e9537f3584a6b",'start-combat Action必须且只能绑定一个开始战斗Effect'))
    const encounterKey = (startEffects[0] as { payload: { encounterKey: string } }).payload.encounterKey
    if (targetKey !== encounterKey) fail(new SfProjectCopyText("/source_008edecd58d0f92443499a5b",'start-combat Action目标与Effect遭遇不一致'))
    prepareCombatRetry = () => ensureTextOpenWorldCombatRetryCheckpointV1({ sessionId: input.sessionId, encounterKey, throughSequence: state.lastSequence })
    if (!input.assertCommitAuthority) await prepareCombatRetry()
  }
  const envelope: TextOpenWorldCommandEnvelopeV1 = {
    schema: 'storyforge.text-open-world.command', version: 1, commandId,
    sessionId: input.sessionId, actorKey, actionKey: input.actionKey,
    payload: commandPayload, baseSequence: state.lastSequence,
    baseStateHash, source,
    requestedAt: input.requestedAt ?? Date.now(),
  }
  await commitTextOpenWorldCommandV1(envelope, input.assertCommitAuthority ? { assertCurrent: input.assertCommitAuthority, prepare: prepareCombatRetry } : undefined)
  return settleAcceptedCommand(envelope, input.runtimeDirection)
}

type DurableCommandRecordV1 = {
  envelope: TextOpenWorldCommandEnvelopeV1
  sequence: number
  terminalOutcome: 'success' | 'failure' | 'degraded' | null
}

async function durableDirectorMarkerCommandIdV1(input: {
  causeCommandId: string
  causeActionKey: string
  trigger: TextOpenWorldDirectorTriggerV1
  systemActionKey: string
}): Promise<string> {
  const commandHash = await hashProductProductionValueV2({
    schema: 'storyforge.text-open-world.system-follow-up-marker', version: 1,
    ...input,
  })
  return `command.system-director.${commandHash}`
}

async function durableQuestFollowUpCommandIdV1(input: {
  causeCommandId: string
  index: number
  actionKey: string
  targetKey: string
}): Promise<string> {
  const commandHash = await hashProductProductionValueV2({
    schema: 'storyforge.text-open-world.quest-follow-up', version: 1,
    ...input,
  })
  return `command.system-quest.${commandHash}`
}

function parseDurableEventPayloadV1(payloadJson: string, sequence: number): unknown {
  try { return JSON.parse(payloadJson) } catch { fail(((sfDetailP05)=>new SfProjectCopyText("/source_b0f074163a85c0b2aa97e3d7",`事件${sfDetailP05} payload不是合法JSON`,{p0:sfDetailP05}))(sfCopyParameter(sequence))) }
}

/**
 * Reads the durable Action/Effect chain rather than the cached projection so
 * recovery decisions cannot be invented from mutable runtime state. A v17
 * Director settlement is also the completion marker for all deterministic
 * follow-up work caused by one player Command.
 */
async function readDurableFollowUpLedgerV1(
  sessionId: number,
  modules: ReturnType<typeof parseTextOpenWorldModulesV1>,
): Promise<{
  commandsById: Map<string, DurableCommandRecordV1>
  completedPlayerCauseSequence: number
}> {
  const directorActionKey = modules.director.rules.systemActionKey
  const events = await db.productRuntimeEvents.where('sessionId').equals(sessionId).sortBy('sequence')
  const commandsById = new Map<string, DurableCommandRecordV1>()
  for (const event of events) {
    if (event.type === 'text-open-world.command.committed') {
      const payload = parseTextOpenWorldCommandEventPayloadV1(parseDurableEventPayloadV1(event.payloadJson, event.sequence))
      if (payload.envelope.sessionId !== sessionId
        || payload.envelope.commandId !== event.commandId
        || payload.envelope.actorKey !== event.actorKey
        || payload.resultingSequence !== event.sequence) {
        fail(((sfDetailP06)=>new SfProjectCopyText("/source_9ceec12d58a34bc72b69772f",`系统后续工作命令索引字段不一致:${sfDetailP06}`,{p0:sfDetailP06}))(sfCopyParameter(event.sequence)))
      }
      if (commandsById.has(payload.envelope.commandId)) fail(((sfDetailP07)=>new SfProjectCopyText("/source_35f1d14f81862eaa859716c1",`系统后续工作命令重复:${sfDetailP07}`,{p0:sfDetailP07}))(sfCopyParameter(payload.envelope.commandId)))
      commandsById.set(payload.envelope.commandId, {
        envelope: payload.envelope,
        sequence: event.sequence,
        terminalOutcome: null,
      })
      continue
    }
    if (event.type !== 'text-open-world.effects.applied') continue
    const payload = parseTextOpenWorldEffectsAppliedEventPayloadV1(parseDurableEventPayloadV1(event.payloadJson, event.sequence))
    const command = commandsById.get(payload.commandId) ?? fail(((sfDetailP08)=>new SfProjectCopyText("/source_8919def50919fec53e081bba",`Effect没有对应Command:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(payload.commandId)))
    if (command.terminalOutcome != null || payload.commandSequence !== command.sequence) {
      fail(((sfDetailP09)=>new SfProjectCopyText("/source_14fb8c7fffee9449df92503b",`Effect与Command终态不一致:${sfDetailP09}`,{p0:sfDetailP09}))(sfCopyParameter(payload.commandId)))
    }
    command.terminalOutcome = payload.outcome
  }

  let completedPlayerCauseSequence = 0
  for (const command of commandsById.values()) {
    if (command.terminalOutcome !== 'success'
      || command.envelope.actorKey !== 'system'
      || command.envelope.actionKey !== directorActionKey
      || typeof command.envelope.payload.directorTrigger !== 'string') continue
    const causeCommandId = command.envelope.payload.systemCauseCommandId
    if (typeof causeCommandId !== 'string') continue
    const cause = commandsById.get(causeCommandId)
    if (!cause || cause.envelope.actorKey !== 'player' || cause.terminalOutcome !== 'success'
      || cause.sequence >= command.sequence) {
      fail(((sfDetailP010)=>new SfProjectCopyText("/source_9b036e3fd964dfdf3d97c64d",`系统后续工作引用的玩家cause无效:${sfDetailP010}`,{p0:sfDetailP010}))(sfCopyParameter(causeCommandId)))
    }
    const causeAction = modules.actions.actions.find(action => action.key === cause.envelope.actionKey)
      ?? fail(((sfDetailP011)=>new SfProjectCopyText("/source_bf6d0197e3bc473c964cef0a",`系统后续工作cause Action不存在:${sfDetailP011}`,{p0:sfDetailP011}))(sfCopyParameter(cause.envelope.actionKey)))
    const trigger = directorTriggerForActionCategory(causeAction.category)
    if (command.envelope.payload.directorTrigger !== trigger
      || command.envelope.commandId !== await durableDirectorMarkerCommandIdV1({
        causeCommandId,
        causeActionKey: cause.envelope.actionKey,
        trigger,
        systemActionKey: directorActionKey ?? fail(new SfProjectCopyText("/source_d562006582d46f973ce58005",'Action v17 Director marker缺少系统Action')),
      })) {
      fail(((sfDetailP012)=>new SfProjectCopyText("/source_259af718a8c956ef4de5eb37",`系统后续工作完成标记与玩家cause不一致:${sfDetailP012}`,{p0:sfDetailP012}))(sfCopyParameter(causeCommandId)))
    }
    completedPlayerCauseSequence = Math.max(completedPlayerCauseSequence, cause.sequence)
  }
  return { commandsById, completedPlayerCauseSequence }
}

async function assertTerminalPlayerCauseV1(
  sessionId: number,
  causeCommandId: string,
  modules: ReturnType<typeof parseTextOpenWorldModulesV1>,
): Promise<DurableCommandRecordV1> {
  const { commandsById } = await readDurableFollowUpLedgerV1(sessionId, modules)
  const cause = commandsById.get(causeCommandId)
  if (!cause || cause.envelope.actorKey !== 'player' || cause.terminalOutcome !== 'success') {
    fail(((sfDetailP013)=>new SfProjectCopyText("/source_83834ba678e98d1f09fd58c8",`系统后续工作cause不是成功的玩家命令:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(causeCommandId)))
  }
  return cause
}

async function latestUnsettledPlayerCauseV1(
  sessionId: number,
  modules: ReturnType<typeof parseTextOpenWorldModulesV1>,
): Promise<TextOpenWorldCommandEnvelopeV1 | null> {
  const ledger = await readDurableFollowUpLedgerV1(sessionId, modules)
  return [...ledger.commandsById.values()]
    .filter(command => command.envelope.actorKey === 'player'
      && command.terminalOutcome === 'success'
      && command.sequence > ledger.completedPlayerCauseSequence)
    .sort((left, right) => right.sequence - left.sequence)[0]?.envelope ?? null
}

function hasUnclaimedFinalMainlineRewardV1(
  projection: ReturnType<typeof parseTextOpenWorldSessionProjectionV1>,
  modules: ReturnType<typeof parseTextOpenWorldModulesV1>,
): boolean {
  // The mandatory final-reward gate is introduced together with the v18
  // protected story/ending binding. Older frozen Releases allowed their
  // ending Effect before reward collection and must retain that behavior.
  if (modules.actions.version < 18) return false
  const reachedKey = projection.state.endings.reachedKey
  if (reachedKey == null) return false
  const endingActionKeys = modules.actions.actions
    .filter(action => projection.actions.completedOnceActionKeys.includes(action.key)
      && action.successEffectKeys.some(effectKey => {
        const effect = modules.actions.effects.find(candidate => candidate.key === effectKey)
        return effect?.operation === 'reach-ending' && effect.payload.endingKey === reachedKey
      }))
    .map(action => action.key)
  const finalQuestKeys = [...new Set((modules.narrative.version === 2 ? modules.narrative.scenes : [])
    .filter(scene => scene.sourceKind === 'quest-resolution'
      && scene.questKey != null
      && scene.actionKeys.some(actionKey => endingActionKeys.includes(actionKey)))
    .map(scene => scene.questKey!))]
  if (modules.actions.version >= 18 && (endingActionKeys.length !== 1 || finalQuestKeys.length !== 1)) {
    fail(new SfProjectCopyText("/source_916da151dc7f03753c754448",'已抵达结局缺少唯一可核验的主线收束绑定'))
  }
  if (finalQuestKeys.length !== 1) return false
  const quest = modules.quests.quests.find(candidate => candidate.key === finalQuestKeys[0])
    ?? fail(new SfProjectCopyText("/source_929c1c8eb9bc7a5738456abf",'结局主线收束任务不存在'))
  if (quest.type !== 'mainline' || quest.rewardContractKey == null) return false
  return Object.values(projection.state.quests.instancesByKey).some(instance => (
    instance.definitionKey === quest.key
    && instance.status === 'completed'
    && instance.rewardClaimKey == null
  ))
}

/**
 * Reconciles the player-facing Session lifecycle from the canonical ending
 * projection. `completed` is a verified cache: the ending Effect and every
 * durable system follow-up remain the authority and must already be settled.
 */
export async function reconcileTextOpenWorldSessionCompletionV1(sessionId: number): Promise<boolean> {
  if (!Number.isSafeInteger(sessionId) || sessionId < 1) fail(new SfProjectCopyText("/source_613d8c43bffb3278fe49ea05",'sessionId无效'))
  const previewSession = await db.productRuntimeSessions.get(sessionId)
  if (!previewSession || previewSession.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const binding = await verifyTextOpenWorldVNextSessionBindingV1(previewSession)
  const runtime = await readProductRuntimeState(sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  assertTextOpenWorldVNextProjectionBindingV1(projection, binding)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const endingReached = projection.state.endings.reachedKey != null
  const unsettledPlayerCause = modules.actions.version >= 17
    ? await latestUnsettledPlayerCauseV1(sessionId, modules)
    : null
  const terminalReady = endingReached
    && projection.protocol.pendingCommandId == null
    && !hasUnclaimedFinalMainlineRewardV1(projection, modules)
    && unsettledPlayerCause == null

  if (previewSession.status === 'completed') {
    if (!terminalReady) fail(new SfProjectCopyText("/source_5a0cac933155b2a3fd5ec87b",'已完成Session与规范结局状态不一致'))
    return true
  }
  if (previewSession.status !== 'active' || !terminalReady) return false

  return completeProductRuntimeSessionV1({
    sessionId,
    expectedSequence: runtime.lastSequence,
    expectedStateJson: JSON.stringify(runtime),
    expectedStateHash: await hashProductRuntimeStateV1(runtime),
  })
}

async function completedLinkedQuestActionCountV1(
  sessionId: number,
  causeCommandId: string,
  modules: ReturnType<typeof parseTextOpenWorldModulesV1>,
): Promise<number> {
  const questActionKeys = new Set(modules.actions.actions
    .filter(action => action.category === 'quest-action')
    .map(action => action.key))
  const { commandsById } = await readDurableFollowUpLedgerV1(sessionId, modules)
  const cause = commandsById.get(causeCommandId)
  if (!cause || cause.envelope.actorKey !== 'player' || cause.terminalOutcome !== 'success') {
    fail(((sfDetailP014)=>new SfProjectCopyText("/source_a033bb7271f6e09c597b4bd2",`任务系统后续工作cause无效:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(causeCommandId)))
  }
  const linked = [...commandsById.values()].filter(command => command.terminalOutcome === 'success'
    && command.envelope.actorKey === 'system'
    && command.envelope.payload.systemCauseCommandId === causeCommandId
    && questActionKeys.has(command.envelope.actionKey))
    .sort((left, right) => left.sequence - right.sequence)
  for (const [index, command] of linked.entries()) {
    const targetKey = command.envelope.payload.targetKey
    if (command.sequence <= cause.sequence || typeof targetKey !== 'string'
      || command.envelope.commandId !== await durableQuestFollowUpCommandIdV1({
        causeCommandId, index, actionKey: command.envelope.actionKey, targetKey,
      })) fail(((sfDetailP015)=>new SfProjectCopyText("/source_682f87d0f1a81be5722eef63",`任务系统后续工作标记与玩家cause不一致:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(command.envelope.commandId)))
  }
  return linked.length
}

export function textOpenWorldQuestSettlementLimitV1(actionVersion: number, questInstanceCount: number): number {
  if (!Number.isSafeInteger(actionVersion) || actionVersion < 1
    || !Number.isSafeInteger(questInstanceCount) || questInstanceCount < 0
    || questInstanceCount > Math.floor((Number.MAX_SAFE_INTEGER - 8) / 2)) {
    fail(new SfProjectCopyText("/source_bd9257ae743754251e5a64c0",'任务系统结算上限输入无效'))
  }
  return actionVersion >= 18 ? Math.max(32, questInstanceCount * 2 + 8) : 32
}

async function settleReadyQuestSystemActionsV1(sessionId: number, causeCommandId: string): Promise<void> {
  const initialRuntime = await readProductRuntimeState(sessionId)
  const initialProjection = parseTextOpenWorldSessionProjectionV1(initialRuntime.textOpenWorld)
  const initialModules = parseTextOpenWorldModulesV1(initialProjection.runtimePackage)
  const modern = initialModules.actions.version >= 17
  const initialIndex = modern ? await completedLinkedQuestActionCountV1(sessionId, causeCommandId, initialModules) : 0
  const settlementLimit = textOpenWorldQuestSettlementLimitV1(
    initialModules.actions.version,
    Object.keys(initialProjection.state.quests.instancesByKey).length,
  )
  for (let offset = 0; offset < settlementLimit; offset += 1) {
    const index = initialIndex + offset
    const runtime = await readProductRuntimeState(sessionId)
    const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
    const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
    const completionActionKeys = new Set(modules.quests.stages.map(stage => stage.completionActionKey).filter((key): key is string => key != null))
    const expirationActionKeys = new Set(modules.actions.actions.filter(action => action.category === 'quest-action'
      && action.successEffectKeys.some(effectKey => {
        const effect = modules.actions.effects.find(candidate => candidate.key === effectKey)
        return effect?.operation === 'transition-quest' && effect.payload.status === 'expired'
      })).map(action => action.key))
    const revealActionKeys = new Set(modules.actions.version >= 18
      ? modules.actions.actions.filter(action => {
          if (action.category !== 'quest-action' || action.actorScope !== 'system'
            || !action.key.startsWith('action.reveal.')) return false
          const transitions = action.successEffectKeys.map(effectKey => modules.actions.effects.find(candidate => candidate.key === effectKey))
            .filter((effect): effect is Extract<TextOpenWorldEffectDefinitionV1, { operation: 'transition-quest' }> => effect?.operation === 'transition-quest')
          return transitions.length === 2
            && transitions[0]!.payload.status === 'available'
            && transitions[1]!.payload.status === 'revealed'
        }).map(action => action.key)
      : [])
    const settlementActionKeys = new Set([...completionActionKeys, ...expirationActionKeys, ...revealActionKeys])
    if (projection.protocol.pendingCommandId) {
      const pendingActionKey = projection.protocol.pendingActionKey
      const pendingTargetKey = projection.protocol.pendingTargetKey
      if (projection.protocol.pendingActorKey !== 'system' || !pendingActionKey || !pendingTargetKey || !settlementActionKeys.has(pendingActionKey)) {
        fail(new SfProjectCopyText("/source_c7554fd64dca701c2c1533e2",'任务系统结算器发现不属于自身的待结算命令'))
      }
      const feedback = await executeTextOpenWorldActionAsV1({
        sessionId, actionKey: pendingActionKey, targetKey: pendingTargetKey,
        commandId: projection.protocol.pendingCommandId, source: 'system-action',
        ...(modern ? { systemCauseCommandId: causeCommandId } : {}),
      }, 'system', 'quest-action')
      if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP016,sfDetailP1)=>new SfProjectCopyText("/source_cfe7b7f5ddef1b3e8b2012cb",`Stage待结算命令未成功:${sfDetailP016}:${sfDetailP1}`,{p0:sfDetailP016,p1:sfDetailP1}))(sfCopyParameter(pendingActionKey),sfCopyParameter(pendingTargetKey)))
      continue
    }
    const context = deriveTextOpenWorldContextsV1(projection).action
    context.actorKey = 'system'
    const next = createTextOpenWorldActionRegistryV1(projection.runtimePackage).project(context)
      .filter(item => item.available && item.action.category === 'quest-action' && settlementActionKeys.has(item.action.key))
      .flatMap(item => item.validTargetKeys.map(targetKey => ({
        actionKey: item.action.key,
        targetKey,
        priority: completionActionKeys.has(item.action.key) ? 0 : expirationActionKeys.has(item.action.key) ? 1 : 2,
      })))
      .sort((left, right) => left.priority - right.priority || left.actionKey.localeCompare(right.actionKey) || left.targetKey.localeCompare(right.targetKey))[0]
    if (!next) return
    const commandId = modern
      ? await durableQuestFollowUpCommandIdV1({ causeCommandId, index, actionKey: next.actionKey, targetKey: next.targetKey })
      : `command.system-quest.${await hashProductProductionValueV2({ causeCommandId, index, ...next })}`
    const feedback = await executeTextOpenWorldActionAsV1({
      sessionId, actionKey: next.actionKey, targetKey: next.targetKey,
      commandId, source: 'system-action',
      ...(modern ? { systemCauseCommandId: causeCommandId } : {}),
    }, 'system', 'quest-action')
    if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP017,sfDetailP12)=>new SfProjectCopyText("/source_652ec92201adeb9c13ffd869",`Stage系统结算未成功:${sfDetailP017}:${sfDetailP12}`,{p0:sfDetailP017,p1:sfDetailP12}))(sfCopyParameter(next.actionKey),sfCopyParameter(next.targetKey)))
  }
  fail(((sfDetailP018)=>new SfProjectCopyText("/source_e3bc1998d47836b15f3f2878",`单次玩家行动触发的任务系统结算超过${sfDetailP018}步`,{p0:sfDetailP018}))(sfCopyParameter(settlementLimit)))
}

async function settleWeatherForCurrentEpochV1(sessionId: number): Promise<void> {
  const runtime = await readProductRuntimeState(sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const timeWeather = modules['time-weather']
  if (timeWeather.version < 2 || modules.actions.version < 5) return
  const currentEpoch = Math.floor(projection.state.time.worldMinute / timeWeather.weatherUpdateIntervalMinutes)
  if (currentEpoch <= projection.state.time.lastWeatherSettlementEpoch) return
  const weatherAction = modules.actions.actions.find(action => action.category === 'weather-action') ?? fail(new SfProjectCopyText("/source_37692de2cb61a98f15a4bf21",'新版时间天气模块缺少天气结算Action'))
  const feedback = await executeTextOpenWorldActionAsV1({
    sessionId,
    actionKey: weatherAction.key,
    commandId: `command.system-weather.epoch.${currentEpoch}`,
    source: 'system-action',
  }, 'system', 'weather-action')
  if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP019)=>new SfProjectCopyText("/source_574a0095638dcdc2dfffb98e",`天气系统结算未成功:${sfDetailP019}`,{p0:sfDetailP019}))(sfCopyParameter(currentEpoch)))
}

async function settleActorSchedulesForCurrentPeriodV1(sessionId: number): Promise<void> {
  const runtime = await readProductRuntimeState(sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  if (modules.actions.version < 6) return
  const actorSchedules = createTextOpenWorldActorScheduleCatalogV1(projection.runtimePackage, modules)
  const currentPeriod = actorSchedules.currentPeriod(projection.state.time.worldMinute)
  if (currentPeriod.settlementWorldMinute <= projection.state.time.lastActorScheduleSettlementWorldMinute) return
  const action = modules.actions.actions.find(item => item.category === 'actor-schedule-action') ?? fail(new SfProjectCopyText("/source_0b65b0646753c72a6dfe1ec0",'新版角色模块缺少角色日程结算Action'))
  const feedback = await executeTextOpenWorldActionAsV1({
    sessionId,
    actionKey: action.key,
    commandId: `command.system-actor-schedule.period.${currentPeriod.settlementWorldMinute}`,
    source: 'system-action',
  }, 'system', 'actor-schedule-action')
  if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP020)=>new SfProjectCopyText("/source_c68d742211ab5e3c6c60a5d1",`角色日程系统结算未成功:${sfDetailP020}`,{p0:sfDetailP020}))(sfCopyParameter(currentPeriod.settlementWorldMinute)))
}

function directorTriggerForActionCategory(category: string): TextOpenWorldDirectorTriggerV1 {
  if (['move', 'travel', 'fast-travel'].includes(category)) return 'arrival'
  if (['observe', 'investigate', 'read'].includes(category)) return 'explore'
  if (category === 'talk') return 'talk'
  if (category === 'rest') return 'rest'
  if (category === 'objective-action') return 'quest-complete'
  return 'activity'
}

async function settleDirectorAfterActionV1(
  sessionId: number,
  causeCommandId: string,
  causeActionKey: string,
  runtimeDirection?: RuntimeDirectionSettlementOptionsV1,
): Promise<void> {
  const runtime = await readProductRuntimeState(sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  if (modules.actions.version < 14 || modules.director.sourceVersion < 2 || !modules.director.rules.systemActionKey) {
    if (modules.actions.version >= 17) fail(new SfProjectCopyText("/source_f22324285a90dcb06d1cf655",'Action v17缺少可作为系统后续工作完成标记的Director系统Action'))
    return
  }
  const action = modules.actions.actions.find(item => item.key === causeActionKey) ?? fail(((sfDetailP021)=>new SfProjectCopyText("/source_74a3a350a7df5dbdbc7a9aa6",`Director触发来源Action不存在:${sfDetailP021}`,{p0:sfDetailP021}))(sfCopyParameter(causeActionKey)))
  const trigger = directorTriggerForActionCategory(action.category)
  const conditionResults = Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults)
    .map(([key, result]) => [key, result.satisfied]))
  const director = createTextOpenWorldDirectorCatalogV1(projection.runtimePackage, modules)
  const modern = modules.actions.version >= 17
  if (!modern && !director.shouldSettle({ state: projection.state, trigger, conditionResults })) return
  const commandId = modern
    ? await durableDirectorMarkerCommandIdV1({
        causeCommandId, causeActionKey, trigger, systemActionKey: modules.director.rules.systemActionKey,
      })
    : `command.system-director.${await hashProductProductionValueV2({
        causeCommandId, causeActionKey, trigger, worldMinute: projection.state.time.worldMinute,
        drawCount: projection.state.director.drawCount,
        regionSettlement: projection.state.director.lastRegionSettlementWorldMinuteByRegionKey,
      })}`
  const feedback = await executeTextOpenWorldActionAsV1({
    sessionId,
    actionKey: modules.director.rules.systemActionKey,
    directorTrigger: trigger,
    commandId,
    source: 'system-action',
    ...(modern ? { systemCauseCommandId: causeCommandId } : {}),
    ...(runtimeDirection ? { runtimeDirection } : {}),
  }, 'system', 'director-action')
  if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP022)=>new SfProjectCopyText("/source_dfff4254cdb4d6ef1379f43c",`Director系统结算未成功:${sfDetailP022}`,{p0:sfDetailP022}))(sfCopyParameter(trigger)))
}

type RecoveredPendingCommandV1 = {
  envelope: TextOpenWorldCommandEnvelopeV1
  feedback: TextOpenWorldFeedbackReceiptV1
}

interface PendingRecoveryAuthorityV1 extends TextOpenWorldOutcomeAuthorityV1 { commandId: string }

/**
 * A Command can already be durable while its atomic Effect batch is still
 * pending (for example after a browser/process interruption). Recover only
 * the exact committed envelope represented by the cached projection. Never
 * derive or commit a replacement Command: that would change its sequence and
 * could repeat deterministic random draws under another identity.
 */
async function recoverPendingCommandV1(sessionId: number, authority?: PendingRecoveryAuthorityV1): Promise<RecoveredPendingCommandV1 | null> {
  const session = await db.productRuntimeSessions.get(sessionId)
  if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const runtime = await readProductRuntimeState(sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  const commandId = projection.protocol.pendingCommandId
  if (authority && (commandId !== authority.commandId || runtime.lastSequence !== authority.expectedHeadSequence
    || await hashProductRuntimeStateV1(runtime) !== authority.expectedHeadHash)) fail(new SfProjectCopyText('/source_929a9b36f14219a02a85409c', '已核对的待结算命令或存档头已变化'))
  if (!commandId) return null
  if (session.runtimeHeadSequence > runtime.lastSequence) {
    fail(((sfDetailP023)=>new SfProjectCopyText("/source_2c853696589e56c8d9585a05",`待结算命令事件流与缓存头不一致:${sfDetailP023}`,{p0:sfDetailP023}))(sfCopyParameter(commandId)))
  }
  const commandSequence = projection.protocol.pendingCommandSequence ?? fail(new SfProjectCopyText("/source_24e8ae14a488d2edc9448848",'待结算命令缺少序号'))
  const actionKey = projection.protocol.pendingActionKey
  if (!actionKey) fail(new SfProjectCopyText("/source_e720d7d8f3b8a77535d57b28",'待结算命令缺少Action'))
  const actorKey = projection.protocol.pendingActorKey
  if (actorKey !== 'player' && actorKey !== 'system') fail(new SfProjectCopyText("/source_892ea0f7809fe2ed8a2af6a5",'待结算命令缺少合法Actor'))
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const action = modules.actions.actions.find(item => item.key === actionKey) ?? fail(((sfDetailP024)=>new SfProjectCopyText("/source_6a61b642853b2632fd6ef7c3",`待结算Action不存在:${sfDetailP024}`,{p0:sfDetailP024}))(sfCopyParameter(actionKey)))
  const status = await getTextOpenWorldCommandStatusV1({ sessionId, commandId })
  if (status.status !== 'committed') fail(((sfDetailP025)=>new SfProjectCopyText("/source_fc4526ec4ae623d573344017",`待结算命令不存在:${sfDetailP025}`,{p0:sfDetailP025}))(sfCopyParameter(commandId)))
  if (authority && status.receipt.requestFingerprint !== authority.requestFingerprint) fail(new SfProjectCopyText('/source_0694814e160da2b8359d1756', '已核对的原命令回执已变化'))
  const envelope = status.envelope
  if (await fingerprintTextOpenWorldCommandV1(envelope) !== status.receipt.requestFingerprint) {
    fail(((sfDetailP026)=>new SfProjectCopyText("/source_696684822a5f8b2ec69a1eef",`待结算命令指纹与原回执不一致:${sfDetailP026}`,{p0:sfDetailP026}))(sfCopyParameter(commandId)))
  }
  const { readVerifiedPendingRuntimeIntentV1 } = await import('./runtime-intent-recovery')
  const runtimeIntent = await readVerifiedPendingRuntimeIntentV1(envelope, modules, targetFrom(envelope))
  const systemCauseCommandId = envelope.payload.systemCauseCommandId
  if (systemCauseCommandId != null) {
    if (typeof systemCauseCommandId !== 'string' || !COMMAND_ID.test(systemCauseCommandId)
      || actorKey !== 'system' || modules.actions.version < 17
      || (action.category !== 'quest-action' && action.category !== 'director-action')) {
      fail(((sfDetailP027)=>new SfProjectCopyText("/source_44f63f43ed9f318db4c99a2e",`待结算命令系统cause不合法:${sfDetailP027}`,{p0:sfDetailP027}))(sfCopyParameter(commandId)))
    }
    await assertTerminalPlayerCauseV1(sessionId, systemCauseCommandId, modules)
  }
  const expectedPayload: Record<string, unknown> = {
    ...(projection.protocol.pendingTargetKey == null ? {} : { targetKey: projection.protocol.pendingTargetKey }),
    ...(projection.protocol.pendingActionQuantity == null ? {} : { quantity: projection.protocol.pendingActionQuantity }),
    ...(projection.protocol.pendingActionItemKey == null ? {} : { itemKey: projection.protocol.pendingActionItemKey }),
    ...(projection.protocol.pendingCombatTransitionIntent == null ? {} : { combatTransitionIntent: projection.protocol.pendingCombatTransitionIntent }),
    ...(projection.protocol.pendingDirectorTrigger == null ? {} : { directorTrigger: projection.protocol.pendingDirectorTrigger }),
    ...(systemCauseCommandId == null ? {} : { systemCauseCommandId }),
    ...(runtimeIntent == null ? {} : { runtimeIntent }),
  }
  const pendingRandomSuffix = projection.protocol.randomEvidence
    .filter(item => item.eventSequence > commandSequence)
  if (status.receipt.eventSequence !== commandSequence
    || projection.lastEventSequence !== commandSequence + pendingRandomSuffix.length
    || pendingRandomSuffix.some((item, index) => item.eventSequence !== commandSequence + index + 1)
    || envelope.sessionId !== sessionId
    || envelope.commandId !== commandId
    || envelope.actionKey !== actionKey
    || envelope.actorKey !== actorKey
    || envelope.baseSequence + 1 !== commandSequence
    || canonicalProductProductionJsonV2(envelope.payload) !== canonicalProductProductionJsonV2(expectedPayload)) {
    fail(((sfDetailP028)=>new SfProjectCopyText("/source_7044a6d1f921463123a25ae8",`待结算命令包络与投影不一致:${sfDetailP028}`,{p0:sfDetailP028}))(sfCopyParameter(commandId)))
  }
  if (action.actorScope !== actorKey) fail(((sfDetailP029)=>new SfProjectCopyText("/source_d682f6852f590fbf7dc82ff9",`待结算命令Actor与Action不一致:${sfDetailP029}`,{p0:sfDetailP029}))(sfCopyParameter(commandId)))
  if (actorKey === 'system' && envelope.source !== 'system-action') fail(((sfDetailP030)=>new SfProjectCopyText("/source_5e31db857a1055a578816e90",`系统待结算命令来源不合法:${sfDetailP030}`,{p0:sfDetailP030}))(sfCopyParameter(commandId)))
  if ((action.category === 'combat-state-action') !== (projection.protocol.pendingCombatTransitionIntent != null)) {
    fail(((sfDetailP031)=>new SfProjectCopyText("/source_5ed2df7de304775fde659b97",`战斗待结算命令缺少或错误携带transition intent:${sfDetailP031}`,{p0:sfDetailP031}))(sfCopyParameter(commandId)))
  }
  if ((action.category === 'director-action') !== (projection.protocol.pendingDirectorTrigger != null)) {
    fail(((sfDetailP032)=>new SfProjectCopyText("/source_b0f269f08d477b5dd8611502",`Director待结算命令缺少或错误携带触发类型:${sfDetailP032}`,{p0:sfDetailP032}))(sfCopyParameter(commandId)))
  }
  const expectsQuantity = action.category === 'craft' || action.category === 'buy' || action.category === 'sell'
  const expectsItemKey = action.category === 'buy' || action.category === 'sell'
  if (expectsQuantity !== (projection.protocol.pendingActionQuantity != null)
    || expectsItemKey !== (projection.protocol.pendingActionItemKey != null)) {
    fail(((sfDetailP033)=>new SfProjectCopyText("/source_2d8ff444a06bba6f5abf063e",`制作或交易待结算命令参数不完整:${sfDetailP033}`,{p0:sfDetailP033}))(sfCopyParameter(commandId)))
  }
  await authority?.assertMaySettle(session)
  const feedback = await settleAcceptedCommand(status.envelope, undefined, authority)
  if (feedback.phase !== 'terminal' || !feedback.outcomeCommitted) fail(((sfDetailP034)=>new SfProjectCopyText("/source_6436b92f5ec474e32da7da35",`待结算命令恢复失败:${sfDetailP034}`,{p0:sfDetailP034}))(sfCopyParameter(commandId)))
  if (actorKey === 'system' && feedback.status !== 'succeeded') fail(((sfDetailP035)=>new SfProjectCopyText("/source_ec5d480090c934bb792bb681",`系统待结算命令恢复为非成功终态:${sfDetailP035}`,{p0:sfDetailP035}))(sfCopyParameter(commandId)))
  return { envelope, feedback }
}

async function settleCombatSystemTransitionsV1(sessionId: number): Promise<void> {
  for (let index = 0; index < 32; index += 1) {
    const runtime = await readProductRuntimeState(sessionId)
    const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
    const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
    if (modules.actions.version < 9 || modules.combat.sourceVersion === 1) return
    const stateMachine = createTextOpenWorldCombatStateMachineV1(projection.runtimePackage, modules)
    const combat = projection.state.combat
    if (!combat) return
    if (!('version' in combat)) fail(new SfProjectCopyText("/source_4a361c8b52a8cde87acc5c3c",'新版战斗阶段缺少Combat v2投影'))
    if (combat.status === 'victory' && modules.actions.version >= 11
      && supportsTextOpenWorldAutomaticCombatRewardV1(modules.combat.sourceVersion)) {
      const encounter = modules.combat.encounters.find(item => item.key === combat.encounterKey) ?? fail(new SfProjectCopyText("/source_1402b0c7e3ac20875235f617",'胜利战斗遭遇不存在'))
      const rewardKey = encounter.rewardContractKey ?? fail(new SfProjectCopyText("/source_41145dc6818e7ff7a98e0d87",'胜利战斗缺少RewardContract'))
      const claimKey = `claim.reward.${rewardKey}.${combat.instanceKey}`
      if (projection.state.appliedClaimKeys.includes(claimKey)) return
      const rewardAction = modules.actions.actions.find(item => item.category === 'combat-reward-action') ?? fail(new SfProjectCopyText("/source_cbcfdbd579d938c18ad6f978",'新版战斗缺少胜利奖励Action'))
      const commandHash = await hashProductProductionValueV2({ instanceKey: combat.instanceKey, encounterKey: combat.encounterKey, rewardKey })
      const feedback = await executeTextOpenWorldActionAsV1({
        sessionId, actionKey: rewardAction.key, targetKey: combat.encounterKey,
        commandId: `command.system-combat-reward.${commandHash}`, source: 'system-action',
      }, 'system', 'combat-reward-action')
      if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP036)=>new SfProjectCopyText("/source_6daa961925363e9b75cef438",`战斗胜利奖励未成功:${sfDetailP036}`,{p0:sfDetailP036}))(sfCopyParameter(rewardKey)))
      continue
    }
    if (combat.status !== 'active') return
    const intent = stateMachine.nextSystemIntent(projection.state)
    if (!intent) {
      if (modules.actions.version < 10 || combat.status !== 'active' || combat.phase !== 'actor-turn' || combat.activeCombatantKey === 'player') return
      const next = createTextOpenWorldCombatActionCatalogV1(projection.runtimePackage, modules).nextEnemyAction(projection.state)
        ?? fail(new SfProjectCopyText("/source_ebfca67071d7ab58dac14cb3",'敌人回合缺少冻结策略Action'))
      const commandHash = await hashProductProductionValueV2({
        instanceKey: combat.instanceKey, phase: combat.phase, round: combat.round,
        turnIndex: combat.turnIndex, activeCombatantKey: combat.activeCombatantKey, actionKey: next.actionKey,
      })
      const feedback = await executeTextOpenWorldActionAsV1({
        sessionId, actionKey: next.actionKey, targetKey: next.targetKey,
        commandId: `command.system-combat-action.${commandHash}`, source: 'system-action',
      }, 'system', 'combat-enemy-skill')
      if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP037)=>new SfProjectCopyText("/source_cd1da8194fa23a7b4139e5c8",`敌人战斗Action未成功:${sfDetailP037}`,{p0:sfDetailP037}))(sfCopyParameter(next.actionKey)))
      continue
    }
    const action = modules.actions.actions.find(item => item.category === 'combat-state-action') ?? fail(new SfProjectCopyText("/source_9a52df2538a3508c00f07014",'新版战斗缺少阶段结算Action'))
    const commandHash = await hashProductProductionValueV2({
      instanceKey: combat.instanceKey,
      phase: combat.phase,
      round: combat.round,
      turnIndex: combat.turnIndex,
      intent,
    })
    const feedback = await executeTextOpenWorldActionAsV1({
      sessionId,
      actionKey: action.key,
      targetKey: combat.encounterKey,
      combatTransitionIntent: intent,
      commandId: `command.system-combat.${commandHash}`,
      source: 'system-action',
    }, 'system', 'combat-state-action')
    if (feedback.phase !== 'terminal' || feedback.status !== 'succeeded') fail(((sfDetailP038)=>new SfProjectCopyText("/source_0e5dc32c74702d2cffee4238",`战斗阶段系统结算未成功:${sfDetailP038}`,{p0:sfDetailP038}))(sfCopyParameter(intent)))
  }
  fail(new SfProjectCopyText("/source_6e31258fb8243bc24e76968b",'单次行动触发的战斗阶段结算超过32步'))
}

/**
 * Resumes the durable system-work chain without requiring a new player Action.
 * Action <=16 keeps the historical pending-Command behavior. Action v17 also
 * closes the crash window between a terminal player Effect and its automatic
 * combat/quest/Director follow-ups.
 */
export async function resumeTextOpenWorldSystemWorkV1(sessionId: number, authority?: PendingRecoveryAuthorityV1): Promise<TextOpenWorldFeedbackReceiptV1 | null> {
  const session = await db.productRuntimeSessions.get(sessionId)
  if (!session || session.kind !== 'text-open-world') fail(new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  if (session.status !== 'active') {
    if (authority) fail(new SfProjectCopyText('/source_83c14a1e437e27bd98a8f52e', '已核对的存档已无法续接待结算命令'))
    if (session.status === 'completed') await reconcileTextOpenWorldSessionCompletionV1(sessionId)
    return null
  }
  const recovered = await recoverPendingCommandV1(sessionId, authority)
  const runtime = await readProductRuntimeState(sessionId)
  const projection = parseTextOpenWorldSessionProjectionV1(runtime.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(projection.runtimePackage)
  const modern = modules.actions.version >= 17
  if (!modern && !recovered) {
    // Older Action contracts have no durable player-cause ledger, but they can
    // still contain a canonical reach-ending Effect. If the process stopped
    // after that Effect committed and before the lifecycle CAS, there is no
    // pending command to recover; reconcile the verified terminal projection
    // instead of leaving the Session permanently active.
    await reconcileTextOpenWorldSessionCompletionV1(sessionId)
    return null
  }
  await settleCombatSystemTransitionsV1(sessionId)
  await settleWeatherForCurrentEpochV1(sessionId)
  await settleActorSchedulesForCurrentPeriodV1(sessionId)
  if (modern) {
    const cause = await latestUnsettledPlayerCauseV1(sessionId, modules)
    if (cause) {
      await settleReadyQuestSystemActionsV1(sessionId, cause.commandId)
      await settleDirectorAfterActionV1(sessionId, cause.commandId, cause.actionKey)
    }
  } else if (recovered?.feedback.phase === 'terminal' && recovered.feedback.status === 'succeeded' && recovered.feedback.commandId) {
    await settleReadyQuestSystemActionsV1(sessionId, recovered.feedback.commandId)
    if (recovered.envelope.actorKey === 'player') {
      await settleDirectorAfterActionV1(sessionId, recovered.feedback.commandId, recovered.envelope.actionKey)
    }
  }
  await reconcileTextOpenWorldSessionCompletionV1(sessionId)
  return recovered?.feedback ?? null
}

/** Compatibility name retained for callers that only need pending recovery. */
export async function recoverTextOpenWorldPendingCommandV1(sessionId: number, authority?: PendingRecoveryAuthorityV1): Promise<TextOpenWorldFeedbackReceiptV1 | null> {
  return resumeTextOpenWorldSystemWorkV1(sessionId, authority)
}

export async function executeTextOpenWorldActionV1(input: ExecuteTextOpenWorldActionInputV1): Promise<TextOpenWorldFeedbackReceiptV1> {
  const recovered = await resumeTextOpenWorldSystemWorkV1(input.sessionId)
  if (!recovered) {
    await settleCombatSystemTransitionsV1(input.sessionId)
    await settleWeatherForCurrentEpochV1(input.sessionId)
    await settleActorSchedulesForCurrentPeriodV1(input.sessionId)
  }
  const feedback = await executeTextOpenWorldActionAsV1(input, 'player')
  if (feedback.phase === 'terminal' && feedback.status === 'succeeded' && feedback.commandId) {
    await settleCombatSystemTransitionsV1(input.sessionId)
    await settleWeatherForCurrentEpochV1(input.sessionId)
    await settleActorSchedulesForCurrentPeriodV1(input.sessionId)
    await settleReadyQuestSystemActionsV1(input.sessionId, feedback.commandId)
    await settleDirectorAfterActionV1(input.sessionId, feedback.commandId, input.actionKey, {
      locale: input.runtimeDirectionLocale,
      aiConfig: input.runtimeDirectionAIConfig,
      runAI: input.runtimeDirectionRunAI,
      onOutcome: input.onRuntimeDirectionOutcome,
      authority: input.runtimeDirectionAuthority,
    })
    await reconcileTextOpenWorldSessionCompletionV1(input.sessionId)
  }
  return feedback
}

/** Runs a governed Stage completion/quest lifecycle action owned by deterministic code. */
export async function executeTextOpenWorldSystemQuestActionV1(input: ExecuteTextOpenWorldActionInputV1): Promise<TextOpenWorldFeedbackReceiptV1> {
  return executeTextOpenWorldActionAsV1(input, 'system', 'quest-action')
}

/** Runs a frozen story, regional-event or transient-resolution Actor outcome. */
export async function executeTextOpenWorldSystemActorStateActionV1(input: ExecuteTextOpenWorldActionInputV1): Promise<TextOpenWorldFeedbackReceiptV1> {
  return executeTextOpenWorldActionAsV1(input, 'system', 'actor-state-action')
}

/** Runs one authorized combat phase transition through the shared ProductRuntime event stream. */
export async function executeTextOpenWorldSystemCombatTransitionV1(
  input: ExecuteTextOpenWorldActionInputV1 & { combatTransitionIntent: TextOpenWorldCombatTransitionIntentV1 },
): Promise<TextOpenWorldFeedbackReceiptV1> {
  return executeTextOpenWorldActionAsV1(input, 'system', 'combat-state-action')
}
