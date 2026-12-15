import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { applyTtrpgOpenContinuationStartV1 } from './open-release-continuation-start'
import { applyTtrpgOpenStageOpeningEventV1 } from './open-stage-opening-reducer'
import { applyTtrpgOpenVoiceRequestEventV1 } from './open-voice-request-reducer'
import { applyTtrpgOpenAudioEventV1 } from './open-audio-reducer'
import { applyTtrpgOpenCommonOracleArchiveV1 } from './open-common-oracle-archive-contract'
import { TTRPG_OPEN_COMMON_ORACLE_INPUT_V1, parseTtrpgOpenCommonOracleRequestCloseV1 } from './open-common-oracle-request'
import { assertTtrpgOpenCommonOracleCallOriginV1 } from './open-model-calls'
import { assertTtrpgOpenCommonOracleEpochAuthorityV1, assertTtrpgOpenCommonOracleEpochOriginV1 } from './open-coordination'
import { applyTtrpgOpenEntityEventV1 } from './open-entity-reducer'
import { assertTtrpgOpenSupportSlotV1, assertTtrpgOpenOracleInterpretationSlotV1 } from './open-model-calls'
import { assertTtrpgOpenSituationRuntimeReferenceJournalV1, assertTtrpgOpenOracleRuntimeReferenceJournalV1, assertTtrpgOpenNormalizationRuntimeReferenceOriginV1 } from './open-runtime-entity-references'
import { applyTtrpgOpenSessionSituationEventV1 } from './open-session-situation-reducer'
import { TTRPG_OPEN_PUBLIC_SITUATION_TRIGGER_V1, assertTtrpgOpenPublicSituationOriginalScopeV1 } from './open-public-situation-authorization-contract'
import { TTRPG_OPEN_ORACLE_INSTANCE_INPUT_V1, TTRPG_OPEN_NORMALIZATION_INSTANCE_INPUT_V1, assertTtrpgOpenOracleRuntimeEpochAuthorityV1, ttrpgOpenEpochBudgetForTriggerV1, assertTtrpgOpenBriefEpochAuthorityV1, assertTtrpgOpenSituationEpochAuthorityV1, assertTtrpgOpenSituationWindowEventV1 } from './open-coordination'
import { applyTtrpgOpenTableMessageEventV1 } from './open-table-conversation-reducer'
import { applyTtrpgOpenMemoryEventV1 } from './open-memory-reducer'
import { applyTtrpgOpenHostingDelegationEventV1 } from './open-hosting-delegation'
import { parseTtrpgOpenManualRequestV1 } from './open-manual-action'
import { applyTtrpgOpenPrivateChoiceDisclosureEventV1 } from './open-private-choice-reducer'
import { applyTtrpgOpenGateRecoveryEventV1 } from './open-gate-recovery-reducer'
import { applyTtrpgOpenHandoffEventV1 } from './open-handoff'
import { applyTtrpgOpenCompanionPreauthorizationEventV1 } from './open-companion-preauthorization'
import { applyTtrpgOpenNarrationEventV1 } from './open-kp-reducer'
import { ttrpgOpenClosedStageRecoveryAllowedV1 } from './open-stage-close'
import { applyTtrpgOpenStageClosureEventV1 } from './open-stage-close-reducer'
import { applyTtrpgOpenTerminalGateEventV1 } from './open-terminal-gates-reducer'
import { applyTtrpgOpenSituationCycleEventV1 } from './open-situation-cycle-reducer'
import { applyTtrpgOpenSituationWorkEventV1 } from './open-situation-work-reducer'
import { applyTtrpgOpenPressureEffectEventV1 } from './open-pressure-effect-reducer'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { applyTtrpgOpenPressureEventV1 } from './open-pressure-reducer'
import { applyTtrpgMechanicalResultV1 } from './rule-action-mechanical';
import { parseTtrpgPrivateGuidanceReceiptV1 } from './private-guidance-model'
import { parseTtrpgDirectorReceiptV1 } from './director-model'
/** TTRPG-owned event reducer. Shared runtime storage dispatches here by product event namespace. */
import { earnedTtrpgCharacterCurrencyV2 } from './advancement'
import { parseTtrpgAbilityRuntimeStateV2, resetTtrpgAbilityUsageV2, ttrpgAbilityStateKeyV2 } from './ability-ledger'
import { spendTtrpgActionEconomyV2, startTtrpgActionEconomySceneV2 } from './action-economy'
import { parseTtrpgGmSynthesisFrameV2 } from './action-feedback'
import { applyTtrpgEffectPlanToRuntimeV2, proposeTtrpgEffectChoiceToRuntimeV2, resolveTtrpgEffectChoiceToRuntimeV2 } from './effect-runtime'
import { parseTtrpgEffectPlanV2 } from './effect-plan'
import { applyTtrpgItemCommandV2, parseTtrpgItemCommandV2, ttrpgItemDefinitionFromRuleV1 } from './item-ledger'
import { parseRulePackV1 } from './rule-pack'
import {
  applyTtrpgTabletopOperationV1,
  assertTtrpgCampaignMemoryV2,
  assertTtrpgCampaignPlaySessionV2,
  assertTtrpgCheck,
  assertTtrpgRosterEntryV2,
  assertTtrpgRuleActionResult,
  assertTtrpgScene,
  assertTtrpgSupplementReceiptV2,
  assertTtrpgVersionTransitionV2,
  assertTtrpgWorldEvolutionV2,
  longCampaignKey,
  longCampaignText,
  parseTtrpgHumanResponseV2,
  parseTtrpgIntentReceiptV2,
  parseTtrpgModelEvidenceV1,
  parseTtrpgRestReceiptV2,
  parseTtrpgState,
  parseTtrpgTabletopOperationV1,
  requireTtrpgState,
} from './runtime-state'
import type {
  ProductRuntimeEvent,
  ProductRuntimeState,
  TtrpgCharacterSheetV2,
  TtrpgRuntimeModelEvidenceV1,
} from '../types'
import {
  assertProductRuntimeIntegerV1 as assertFiniteInteger,
  isProductRuntimeJsonObjectV1 as isObject,
  stableProductRuntimeJsonV1 as stableJson,
  type ProductRuntimeJsonObjectV1,
} from '../product/runtime-values'
import {
  parseTtrpgOpenFailureRuntimeStateV1,
  parseTtrpgOpenRunStateV1,
  parseTtrpgOpenSituationRuntimeStateV1,
} from './open-runtime-contract'
import { parseTtrpgOpenAuthorizationV1 } from './open-authorization'
import { parseTtrpgOpenEpochV1 } from './open-coordination'
import { applyTtrpgOpenOperationEventV1 } from './open-operation-reducer'
import { applyTtrpgOpenModelCallEventV1 } from './open-model-call-reducer'
import { applyTtrpgOpenBranchEventV1 } from './open-branch-reducer'
import { applyTtrpgOpenOracleEventV1 } from './open-oracle-reducer'
import { applyTtrpgOpenFactEventV1 } from './open-fact-reducer'
import { applyTtrpgOpenOracleReviewEventV1 } from './open-oracle-review-reducer'
import { applyTtrpgOpenKnowledgeShareEventV1 } from './open-knowledge-share-reducer'
import { applyTtrpgOpenIdentityKnowledgeEventV1 } from './open-identity-knowledge-reducer'

export function applyTtrpgRuntimeEventV1(
  state: ProductRuntimeState,
  event: ProductRuntimeEvent,
  payload: ProductRuntimeJsonObjectV1,
): ProductRuntimeState {
  assertTtrpgOpenSituationWindowEventV1(state.ttrpg?.sessionKey ? parseTtrpgRuntimeStateV2(state.ttrpg) : null, event.type)
  if (applyTtrpgOpenVoiceRequestEventV1(state, event, payload) || applyTtrpgOpenAudioEventV1(state, event, payload) || applyTtrpgOpenEntityEventV1(state, event, payload) || applyTtrpgOpenSessionSituationEventV1(state, event, payload) || applyTtrpgOpenMemoryEventV1(state, event, payload)) {
    state.ttrpg = parseTtrpgRuntimeStateV2(state.ttrpg)!
    state.lastSequence = event.sequence
    return state
  }
  if (state.ttrpg?.sessionKey && (applyTtrpgOpenHostingDelegationEventV1(state,event,payload) || applyTtrpgOpenTableMessageEventV1(state,event,payload) || applyTtrpgOpenPrivateChoiceDisclosureEventV1(state,event,payload) || applyTtrpgOpenHandoffEventV1(state, event, payload) || applyTtrpgOpenCompanionPreauthorizationEventV1(state, event, payload) || applyTtrpgOpenNarrationEventV1(state, event, payload) || applyTtrpgOpenGateRecoveryEventV1(state, event, payload) || applyTtrpgOpenStageOpeningEventV1(state, event, payload) || applyTtrpgOpenStageClosureEventV1(state, event, payload) || applyTtrpgOpenTerminalGateEventV1(state, event, payload) || applyTtrpgOpenSituationCycleEventV1(state, event, payload) || applyTtrpgOpenSituationWorkEventV1(state, event, payload) || applyTtrpgOpenPressureEffectEventV1(state, event, payload) || applyTtrpgOpenPressureEventV1(state, event, payload))) {
    state.ttrpg = parseTtrpgRuntimeStateV2(state.ttrpg)!;
    state.lastSequence = event.sequence;
    return state;
  }
  if (state.ttrpg?.sessionKey && (applyTtrpgOpenOperationEventV1(state, event, payload) || applyTtrpgOpenModelCallEventV1(state, event, payload)
    || applyTtrpgOpenBranchEventV1(state, event, payload) || applyTtrpgOpenOracleEventV1(state, event, payload) || applyTtrpgOpenFactEventV1(state, event, payload)
    || applyTtrpgOpenKnowledgeShareEventV1(state, event, payload) || applyTtrpgOpenIdentityKnowledgeEventV1(state, event, payload) || applyTtrpgOpenOracleReviewEventV1(state, event, payload))) {
    const openState = parseTtrpgRuntimeStateV2(state.ttrpg)!;
    if (openState.openRun?.operations.some(o => o.pressureTurnConditions) || openState.openRun?.narrations || openState.openRun?.stageClosures || openState.openRun?.terminalReceipts || openState.openRun?.gateReceipts || openState.openRun?.situationCycles || openState.openRun?.pressureCycles || openState.openRun?.pressureSignals) state.ttrpg = openState;
    state.lastSequence = event.sequence;
    return state;
  }
  switch (event.type) {
    case "ttrpg.open.run.started": {
      const ttrpg = requireTtrpgState(state);
      const authorization = parseTtrpgOpenAuthorizationV1(ttrpg.authorization);
      if (!ttrpg.product.sessionZero.completed || authorization.revision !== ttrpg.product.sessionZero.completedAtSequence) {
        throw new SfProjectCopyError("/source_79d8c27847e7fe30dab305a6", "open run 需要有效 Session Zero 和真人批准关系。");
      }
      if (
        !Object.prototype.hasOwnProperty.call(ttrpg, "openRun") ||
        ttrpg.openRun !== null
      ) {
        throw new SfProjectCopyError("/source_a68c2d4edf808d92c4d8903f", "open run 只能由第一次 started 事件初始化。");
      }
      if (Object.keys(payload).sort().join(",") !== "authorizationRevision,intent,openRun,startedBySeatKey,viewerKey") {
        throw new SfProjectCopyError("/source_53fb58f7b0927ebf103f0455", "open run started 事件字段不精确。");
      }
      const openRun = parseTtrpgOpenRunStateV1(payload.openRun);
      const seat = authorization.seats.find(item => item.seatKey === payload.startedBySeatKey && item.viewerKey === payload.viewerKey);
      if (
        Object.prototype.hasOwnProperty.call(openRun, "situationReceipts") || openRun.worldTime.worldTurn !== 0 ||
        openRun.worldTime.lastAdvancedByEventSequence !== -1 ||
        openRun.chaos.value !== 5 ||
        openRun.stage.status !== "open" || openRun.stage.openedAtWorldTurn !== 0 ||
        openRun.stage.closedAtWorldTurn !== null || openRun.consultedThisWorldTurn !== 0 ||
        openRun.coordination.epochs.length !== 0 || openRun.coordination.calls.length !== 0 || openRun.coordination.activeEpochKey !== null ||
        openRun.operations.length !== 0 || openRun.ruleReceipts.length !== 0 || openRun.knowledge.length !== 0 ||
        (openRun.oracleReceipts?.length ?? 0) !== 0 ||
        openRun.factLedger !== undefined ||
        (openRun.knowledgeShares?.length ?? 0) !== 0 ||
        openRun.gates.length !== 0 || openRun.failures.length !== 0 ||
        openRun.situations.active.length !== 0 || openRun.situations.queued.length !== 0 ||
        Object.keys(openRun.situations.cooldowns).length !== 0 ||
        payload.authorizationRevision !== authorization.revision || !seat || seat.controller === "ai" ||
        seat.assignmentState !== "claimed" || event.actorKey !== seat.actorKey ||
        stableJson(openRun.companions.map(companion => companion.actorKey).sort()) !== stableJson([...authorization.selectedActorKeys].sort()) ||
        // Historical starts used the frozen template controller. Keep their
        // exact projection; new commands resolve current authorization before append.
        openRun.companions.some(companion => companion.consecutiveActions !== 0)
      ) {
        throw new SfProjectCopyError("/source_a3a746ae04d993f276d78b3f", "open run started 初始状态不符合固定起点。");
      }
      ttrpg.openRun = openRun;
      state.clock = 0;
      break;
    }
    case "ttrpg.open.epoch.started": {
      const ttrpg = requireTtrpgState(state);
      const authorization = parseTtrpgOpenAuthorizationV1(ttrpg.authorization);
      const openRun = parseTtrpgOpenRunStateV1(ttrpg.openRun, ttrpg.sessionKey);
      if (Object.keys(payload).sort().join(",") !== "epoch,intent") throw new SfProjectCopyError("/source_e48ecdb0fc96625d2be3bec8", "epoch.started 字段不精确。");
      const epoch = parseTtrpgOpenEpochV1(payload.epoch);
      if (openRun.gateRecoveries?.some(r => r.stoppedRef && openRun.operations.some(o => o.operationKey === r.operationKey && o.status === 'executing'))) throw new SfProjectCopyError("/source_10a2f719420c7b8457f0f126", '本轮质量门恢复已停止，未完成业务不能借新 epoch 绕过');
      const seat = authorization.seats.find(item => item.seatKey === epoch.triggeredBySeatKey && item.viewerKey === epoch.viewerKey);
      if (!ttrpg.sessionKey || !seat || seat.controller === "ai" || seat.assignmentState !== "claimed"
        || event.actorKey !== seat.actorKey || !isObject(payload.intent)
        || payload.intent.viewerKey !== epoch.viewerKey || payload.intent.triggerKind !== epoch.triggerKind
        || typeof payload.intent.rawInput !== "string" || !payload.intent.rawInput.trim()
        || epoch.startedRef.sessionKey !== ttrpg.sessionKey || epoch.startedRef.sequence !== event.sequence
        || epoch.sessionZeroRevision !== authorization.revision || epoch.status !== "active"
        || epoch.closedRef !== null || epoch.stopReason !== null || epoch.hostingDelegation || epoch.successfulActorKeys.length !== 0
        || epoch.reservedCalls !== 0 || epoch.consumedTokens !== 0 || epoch.actualCostUsd !== 0
        || stableJson(epoch.budget) !== stableJson(ttrpgOpenEpochBudgetForTriggerV1(ttrpg.epochBudget, epoch.triggerKind, Boolean(epoch.commonOracle || epoch.oracleRuntimeReferencePolicy || epoch.normalizationRuntimeReferencePolicy)))
        || openRun.stage.status !== "open" && epoch.triggerKind !== "request-brief" && !ttrpgOpenClosedStageRecoveryAllowedV1(parseTtrpgRuntimeStateV2(state.ttrpg)!, epoch.triggerKind) || openRun.coordination.activeEpochKey !== null
        || openRun.coordination.epochs.some(item => item.epochKey === epoch.epochKey)) {
        throw new SfProjectCopyError("/source_0403dc46d9c514f53beed00b", "epoch.started 的真人授权、初始额度或活动窗口无效。");
      }
      if (epoch.triggerKind === 'request-brief') assertTtrpgOpenBriefEpochAuthorityV1(parseTtrpgRuntimeStateV2(state.ttrpg)!, epoch.viewerKey);
      if (epoch.triggerKind === 'request-situation') assertTtrpgOpenSituationEpochAuthorityV1(parseTtrpgRuntimeStateV2(state.ttrpg)!, epoch.viewerKey);
      if (epoch.commonOracle) {
        const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)!, basis = epoch.commonOracle.basis;
        assertTtrpgOpenCommonOracleEpochAuthorityV1(runtime, epoch.viewerKey);
        assertTtrpgOpenOracleInterpretationSlotV1(runtime, openRun.worldTime.worldTurn);
        if (payload.intent.rawInput !== TTRPG_OPEN_COMMON_ORACLE_INPUT_V1 || stableJson(payload.intent.commonOracle) !== stableJson(epoch.commonOracle)
          || basis.readEvidence.sequence !== event.baseSequence || basis.readEvidence.stateHash !== event.baseStateHash) throw new SfProjectCopyError("/source_b613df507e629e26cc6aa7b9", '共同事实窗口不是本次本人确认的原准确来源和切点');
        assertTtrpgOpenCommonOracleEpochOriginV1(runtime, epoch);
      } else if (Object.prototype.hasOwnProperty.call(payload.intent, 'commonOracle')) throw new SfProjectCopyError("/source_7335ea3851d43cfd514063c1", '旧窗口不能夹带共同事实授权');
      if (epoch.normalizationRuntimeReferencePolicy) {
        const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)!, policy = epoch.normalizationRuntimeReferencePolicy;
        assertTtrpgOpenOracleRuntimeEpochAuthorityV1(runtime, epoch.viewerKey);
        assertTtrpgOpenSupportSlotV1(runtime, openRun.worldTime.worldTurn);
        if (payload.intent.rawInput !== TTRPG_OPEN_NORMALIZATION_INSTANCE_INPUT_V1 || stableJson(payload.intent.normalizationRuntimeReferencePolicy) !== stableJson(policy)) throw new SfProjectCopyError("/source_1be3a959e6e2e69f43367996", '实例归一不是本次原已接受解释的明确策略');
        assertTtrpgOpenNormalizationRuntimeReferenceOriginV1({ runtime, policy, reviewSourceRef: policy.reviewSourceRef, recipientActorKeys: authorization.selectedActorKeys,
          runtimeSourceHash: policy.oraclePolicy.references.runtimeSourceHash, rulePackContentHash: ttrpg.product.rulePackContentHash, consumerRef: epoch.startedRef });
      } else if (Object.prototype.hasOwnProperty.call(payload.intent, 'normalizationRuntimeReferencePolicy')) throw new SfProjectCopyError("/source_458c896602bbdede278435c8", '旧窗口不能夹带新的实例归一策略');
      if (epoch.oracleRuntimeReferencePolicy) {
        const runtime = parseTtrpgRuntimeStateV2(state.ttrpg)!;
        assertTtrpgOpenOracleRuntimeEpochAuthorityV1(runtime, epoch.viewerKey);
        if (payload.intent.rawInput !== TTRPG_OPEN_ORACLE_INSTANCE_INPUT_V1 || stableJson(payload.intent.oracleRuntimeReferencePolicy) !== stableJson(epoch.oracleRuntimeReferencePolicy)) throw new SfProjectCopyError("/source_58768b5c978d27995746ba41", '实例事实不是本次明确冻结的原策略');
        const oracle = openRun.oracleReceipts?.find(row => stableJson(row.sourceRef) === stableJson(epoch.oracleRuntimeReferencePolicy!.oracleSourceRef));
        if (!oracle) throw new SfProjectCopyError("/source_540dbcc0fe93fb089769334a", '实例事实窗口缺少原 Oracle');
        assertTtrpgOpenOracleRuntimeReferenceJournalV1({ policy: epoch.oracleRuntimeReferencePolicy, operations: openRun.entityOperations ?? [], oracle,
          recipientActorKeys: authorization.selectedActorKeys, runtimeSourceHash: epoch.oracleRuntimeReferencePolicy.references.runtimeSourceHash,
          rulePackContentHash: ttrpg.product.rulePackContentHash, consumerRef: epoch.startedRef });
      } else if (Object.prototype.hasOwnProperty.call(payload.intent, 'oracleRuntimeReferencePolicy')) throw new SfProjectCopyError("/source_ddd07e6a8bb25c66cec8e658", '旧窗口不能伪装新的实例事实策略');
      if (epoch.runtimeEntityReferencePolicy) {
        if (stableJson(payload.intent.runtimeEntityReferencePolicy) !== stableJson(epoch.runtimeEntityReferencePolicy)) throw new SfProjectCopyError("/source_8462cd7fbc0f1c35dc26dd27", '局势实例引用不是本次明确冻结的原策略');
        assertTtrpgOpenSituationRuntimeReferenceJournalV1({ policy: epoch.runtimeEntityReferencePolicy, operations: openRun.entityOperations ?? [],
          recipientActorKeys: authorization.selectedActorKeys, rulePackContentHash: ttrpg.product.rulePackContentHash,
          consumerRef: epoch.startedRef });
      } else if (Object.prototype.hasOwnProperty.call(payload.intent, 'runtimeEntityReferencePolicy')) throw new SfProjectCopyError("/source_05fe87129258ada6bf90a4a5", '旧窗口不能借元数据扩大实例读取策略');
      if (epoch.publicSituation) {
        const grant = epoch.publicSituation, b = grant.basis;
        assertTtrpgOpenSituationEpochAuthorityV1(parseTtrpgRuntimeStateV2(state.ttrpg)!, epoch.viewerKey);
        assertTtrpgOpenPublicSituationOriginalScopeV1(grant, ttrpg.sessionKey);
        if (epoch.triggerKind !== TTRPG_OPEN_PUBLIC_SITUATION_TRIGGER_V1 || stableJson(payload.intent.publicSituation) !== stableJson(grant)
          || payload.intent.rawInput !== b.sharedRequest.text
          || b.readEvidence.sequence !== event.baseSequence || b.readEvidence.stateHash !== event.baseStateHash
          || grant.authorizationCommandId !== event.commandId || b.requester.seatRevision !== seat.revision
          || stableJson(b.recipientActorKeys) !== stableJson([...authorization.selectedActorKeys].sort())) throw new SfProjectCopyError("/source_8b1cb6caaf77a9eabc0ed251", '共同局势授权没有绑定原请求、共享输入及实际接收者');
      } else if (Object.prototype.hasOwnProperty.call(payload.intent, 'publicSituation')) throw new SfProjectCopyError("/source_a8632673daf51a2204b9669d", '其他窗口不能携带共同局势授权');
      if (epoch.manualAction) {
        const request = parseTtrpgOpenManualRequestV1(epoch.manualAction);
        if (seat.role !== 'player' || request.actorKey !== seat.actorKey || !isObject(payload.intent)
          || stableJson(payload.intent.manualAction) !== stableJson(epoch.manualAction)) throw new SfProjectCopyError("/source_bfbb94d7f3af5b9019e0b5df", '人工 epoch 未绑定本人的明确请求');
      } else if (isObject(payload.intent) && Object.prototype.hasOwnProperty.call(payload.intent,'manualAction')) throw new SfProjectCopyError("/source_be453fdf84fca1b5767b14a0", '人工请求元数据不闭合');
      openRun.coordination.epochs.push(epoch);
      openRun.coordination.activeEpochKey = epoch.epochKey;
      ttrpg.openRun = openRun;
      break;
    }
    case "ttrpg.open.epoch.closed": {
      const ttrpg = requireTtrpgState(state);
      const openRun = parseTtrpgOpenRunStateV1(ttrpg.openRun, ttrpg.sessionKey);
      const hasArchive = Object.prototype.hasOwnProperty.call(payload, 'commonOracleArchive');
      if (Object.keys(payload).sort().join(",") !== (hasArchive ? "commonOracleArchive,epochKey,intent,reason,viewerKey" : "epochKey,intent,reason,viewerKey")) throw new SfProjectCopyError("/source_d4412592f58e68b729a2d46f", "epoch.closed 字段不精确。");
      const epoch = openRun.coordination.epochs.find(item => item.epochKey === payload.epochKey);
      const authorization = parseTtrpgOpenAuthorizationV1(ttrpg.authorization);
      const seat = authorization.seats.find(item => item.viewerKey === payload.viewerKey);
      if (!epoch || epoch.status !== "active" || openRun.coordination.activeEpochKey !== epoch.epochKey
        || epoch.viewerKey !== payload.viewerKey || !seat || seat.controller === "ai" || seat.assignmentState !== "claimed"
        || event.actorKey !== seat.actorKey || typeof payload.reason !== "string" || !payload.reason.trim()
        || payload.reason.length > 2000 || !isObject(payload.intent)
        || payload.intent.epochKey !== epoch.epochKey || payload.intent.viewerKey !== payload.viewerKey
        || payload.intent.reason !== payload.reason || !hasArchive && epoch.reservedCalls > 0) {
        throw new SfProjectCopyError("/source_f311e1a86a8e79f2c325a435", "epoch.closed 不能跳过业务回执、额度或真人授权。");
      }
      if (openRun.operations.some(operation => operation.authorizationEpochKey === epoch.epochKey && ["awaiting-approval", "executing"].includes(operation.status))) {
        throw new SfProjectCopyError("/source_e7a50a8893d595cc6b0a4d47", "epoch 仍有未完成操作，不能跳过业务步骤关闭。");
      }
      if (hasArchive) {
        if (!isObject(payload.intent) || payload.intent.commonOracleEmpty !== undefined || payload.intent.commonOracleRequest !== undefined
          || payload.intent.commonOracleArchive !== 'archive-this-unresumable-common-oracle-window') throw new SfProjectCopyError("/source_5d4a86572777f113ea628b8b", '归档不能混用本地原 Run 的结束许可');
        const runtime = parseTtrpgRuntimeStateV2(ttrpg)!;
        runtime.openRun = openRun;
        applyTtrpgOpenCommonOracleArchiveV1(runtime, epoch, payload.commonOracleArchive, event.sequence, String(payload.viewerKey));
      } else if (isObject(payload.intent) && payload.intent.commonOracleArchive !== undefined) throw new SfProjectCopyError("/source_f924c293ecfdc9f76088f110", '缺少准确共同归档回执');
      if (epoch.commonOracle && !hasArchive) {
        const calls = openRun.coordination.calls.filter(call => call.authorizationEpochKey === epoch.epochKey);
        if (payload.intent.commonOracleEmpty === true) {
          if (calls.length || payload.intent.commonOracleRequest !== undefined) throw new SfProjectCopyError("/source_f0e588aee2da7206f211c7fb", '共同事实空窗口结束不能跳过原请求终验');
        } else {
          const close = parseTtrpgOpenCommonOracleRequestCloseV1(payload.intent.commonOracleRequest), call = calls[0];
          if (calls.length !== 1 || !call || call.requestKey !== close.requestKey || ['prepared', 'dispatched'].includes(call.status)) throw new SfProjectCopyError("/source_e4492afd31e97355ef5ec7be", '共同事实须先闭合原请求与费用记录');
          assertTtrpgOpenCommonOracleCallOriginV1({ openRun }, call);
          const reviewed = openRun.oracleReviews?.some(row => row.requestKey === close.requestKey) || openRun.factLedger?.entries.some(row => row.modelCandidate?.requestKey === close.requestKey);
          if ((close.decision === 'close-this-reviewed-common-oracle-window') !== Boolean(reviewed)) throw new SfProjectCopyError("/source_7d494d3a98d145d3bd8d016b", '共同事实结束不能改变原审阅、采用或弃用决定');
        }
      } else if (!hasArchive && (payload.intent.commonOracleEmpty !== undefined || payload.intent.commonOracleRequest !== undefined)) throw new SfProjectCopyError("/source_9c73287fc6ca544a23a5eebb", '其他窗口不能夹带共同事实结束授权');
      const closingEpoch = openRun.coordination.epochs.find(row => row.epochKey === epoch.epochKey)!;
      closingEpoch.closedRef = { sessionKey: ttrpg.sessionKey!, sequence: event.sequence };
      closingEpoch.status = "closed";
      closingEpoch.stopReason = payload.reason;
      openRun.coordination.activeEpochKey = null;
      ttrpg.openRun = openRun;
      break;
    }
    case "ttrpg.world-turn.advanced": {
      throw new SfProjectCopyError("/source_24a249f11beabcec584cd87b", "世界时间推进需要已结算 operation 的因果耗时回执，禁止直接 tick。");
    }
    case "ttrpg.situation.changed": {
      const ttrpg = requireTtrpgState(state);
      if (!Object.prototype.hasOwnProperty.call(ttrpg, "openRun")) {
        throw new SfProjectCopyError("/source_8ff014d38d4f116195fd5db0", "situation 事件只能用于 protocol-2/open。");
      }
      const openRun = parseTtrpgOpenRunStateV1(ttrpg.openRun);
      if (
        Object.keys(payload).sort().join(",") !==
        "intent,mode,situation"
      ) {
        throw new SfProjectCopyError("/source_daca80373c2338c2a4d912d9", "situation changed 事件字段不精确。");
      }
      const mode = String(payload.mode ?? "");
      if (mode !== "activated" && mode !== "queued") {
        throw new SfProjectCopyError("/source_fde8dac93a029af381f8ce31", "situation changed mode 无效。");
      }
      const situation = parseTtrpgOpenSituationRuntimeStateV1(
        payload.situation,
        "situation.changed.situation",
      );
      if (
        situation.activatedAtSequence !== event.sequence ||
        situation.activatedAtWorldTurn !== openRun.worldTime.worldTurn
      ) {
        throw new SfProjectCopyError("/source_6782d56c25769761b605244b", "situation changed 没有绑定当前事件和世界轮次。");
      }
      if (
        (mode === "activated" && situation.status !== "active") ||
        (mode === "queued" && situation.status !== "queued")
      ) {
        throw new SfProjectCopyError("/source_7c88dc2a1fc841520214a732", "situation changed mode 与状态不一致。");
      }
      if (
        [...openRun.situations.active, ...openRun.situations.queued].some(
          (item) => item.situationKey === situation.situationKey,
        )
      ) {
        throw new SfProjectCopyError("/source_807b0bbeaad4e5ffb30bd359", "同一局势实例不能重复进入 active/queued。");
      }
      if (mode === "activated") {
        if (openRun.situations.active.length >= 5) {
          throw new SfProjectCopyError("/source_44e62e3c0bdc37f407fc7268", "活跃局势不能超过 5 个。");
        }
        if (situation.queuePosition !== null) {
          throw new SfProjectCopyError("/source_90d570c7f507f433277e87c4", "activated 局势不能携带 queuePosition。");
        }
        openRun.situations.active.push(situation);
      } else {
        const maxQueuePosition = openRun.situations.queued.reduce(
          (maximum, item) =>
            Math.max(maximum, item.queuePosition ?? -1),
          -1,
        );
        if (situation.queuePosition !== maxQueuePosition + 1) {
          throw new SfProjectCopyError("/source_3da338d92d1434451265a6f9", "queued 局势必须按 FIFO 顺序排队。");
        }
        openRun.situations.queued.push(situation);
      }
      ttrpg.openRun = openRun;
      break;
    }
    case "ttrpg.open.failure.logged": {
      const ttrpg = requireTtrpgState(state);
      if (!Object.prototype.hasOwnProperty.call(ttrpg, "openRun")) {
        throw new SfProjectCopyError("/source_6186073bab814bc70174449f", "failure 事件只能用于 protocol-2/open。");
      }
      const openRun = parseTtrpgOpenRunStateV1(ttrpg.openRun);
      if (Object.keys(payload).sort().join(",") !== "failure,intent") {
        throw new SfProjectCopyError("/source_1e477cde560be6642aac5083", "open failure 事件字段不精确。");
      }
      const failure = parseTtrpgOpenFailureRuntimeStateV1(payload.failure);
      if (
        failure.atSequence !== event.sequence ||
        failure.atWorldTurn !== openRun.worldTime.worldTurn ||
        openRun.failures.some((item) => item.failureKey === failure.failureKey)
      ) {
        throw new SfProjectCopyError("/source_b1be74b694bd2049c7dd1af8", "open failure 记录没有绑定当前事件或重复。");
      }
      openRun.failures.push(failure);
      if (openRun.failures.length > 200) {
        openRun.failures.splice(0, openRun.failures.length - 200);
      }
      ttrpg.openRun = openRun;
      break;
    }
    case "ttrpg.character.customized": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (product.sessionZero.completed || ttrpg.scene) {
        throw new SfProjectCopyError("/source_1cf529d4fd26149d21787f62", "角色只能在正式战役 Session Zero 完成前定制。");
      }
      const characterKey = String(payload.characterKey ?? "").trim();
      const name = String(payload.name ?? "").trim();
      const description = String(payload.description ?? "").trim();
      if (
        !characterKey ||
        event.actorKey !== characterKey ||
        !name ||
        name.length > 300 ||
        !description ||
        description.length > 20_000 ||
        !isObject(payload.attributes) ||
        !isObject(payload.entityAttributes) ||
        !isObject(payload.characterSheet) ||
        state.entities[characterKey]?.kind !== "player"
      ) {
        throw new SfProjectCopyError("/source_c93030a7704c71bfa659e88d", "正式 TTRPG 角色定制事件无效。");
      }
      const attributes = Object.fromEntries(
        Object.entries(payload.attributes).map(([key, value]) => {
          const parsed = Number(value);
          if (!key.trim() || !Number.isFinite(parsed))
            throw new SfProjectCopyError("/source_73afb86a1910f52ec6200def", "正式 TTRPG 角色属性无效。");
          return [key.trim(), parsed];
        }),
      );
      const entityAttributes = Object.fromEntries(
        Object.entries(payload.entityAttributes).map(([key, value]) => {
          if (
            !key.trim() ||
            (!["string", "number", "boolean"].includes(typeof value) &&
              value !== null)
          ) {
            throw new SfProjectCopyError("/source_35799620894ee483d86db6a4", "正式 TTRPG 角色投影属性无效。");
          }
          return [key, value as string | number | boolean | null];
        }),
      );
      const entity = state.entities[characterKey];
      entity.name = name;
      entity.attributes = { ...entity.attributes, ...entityAttributes };
      const current = product.characterCustomizations.find(
        (item) => item.characterKey === characterKey,
      );
      const customization = {
        characterKey,
        name,
        description,
        attributes,
        characterSheet: structuredClone(
          payload.characterSheet,
        ) as unknown as TtrpgCharacterSheetV2,
        customizedAtSequence: event.sequence,
      };
      if (current) Object.assign(current, customization);
      else product.characterCustomizations.push(customization);
      break;
    }
    case "ttrpg.character.advanced": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      const characterKey = String(payload.characterKey ?? "").trim();
      const kind = String(payload.kind);
      const targetKey = String(payload.targetKey ?? "").trim();
      const before = payload.before;
      const after = payload.after;
      const cost = assertFiniteInteger(payload.cost, new SfForwardedCopy("/source_bfcf56551e43f963880adc32","成长消费"), 1, 1_000_000);
      const progression = product.characterProgression[characterKey];
      if (
        !product.sessionZero.completed ||
        product.ending ||
        !progression ||
        event.actorKey !== characterKey ||
        !targetKey ||
        !["attribute", "skill", "level", "rank"].includes(kind) ||
        !["number", "string"].includes(typeof before) ||
        typeof before !== typeof after ||
        !isObject(payload.entityAttributes) ||
        progression.spentCurrency + cost >
          earnedTtrpgCharacterCurrencyV2(product, characterKey)
      ) {
        throw new SfProjectCopyError("/source_501c8d8d72fc3bc1cf0c5170", "正式 TTRPG 角色成长事件无效。");
      }
      if (kind === "attribute") {
        const current = state.entities[characterKey]?.attributes[targetKey];
        if (
          typeof before !== "number" ||
          typeof after !== "number" ||
          current !== before ||
          after !== before + 1
        ) {
          throw new SfProjectCopyError("/source_12e0d2b753e3ccaf2c2a0118", "角色属性成长前后值不连续。");
        }
        progression.attributeIncreases[targetKey] =
          (progression.attributeIncreases[targetKey] ?? 0) + 1;
      } else if (kind === "skill") {
        if (
          typeof before !== "number" ||
          typeof after !== "number" ||
          after !== before + 1
        ) {
          throw new SfProjectCopyError("/source_2fde5bda7e190882b7f794e7", "角色技能成长前后值不连续。");
        }
        progression.skillIncreases[targetKey] =
          (progression.skillIncreases[targetKey] ?? 0) + 1;
      } else if (kind === "level") {
        if (
          progression.model !== "numeric-level" ||
          typeof before !== "number" ||
          typeof after !== "number" ||
          progression.level !== before ||
          after !== before + 1
        )
          throw new SfProjectCopyError("/source_b466e9e4ce6fca4ceaa05458", "角色等级成长无效。");
        // Older events only advanced the progression ledger. Keep their exact
        // projection; new events also record the mechanical level delta used
        // by the existing frozen-attribute/derived-stat branch verifier.
        if (Object.prototype.hasOwnProperty.call(payload.entityAttributes, "level")) {
          const currentLevel = state.entities[characterKey]?.attributes.level;
          if (
            payload.entityAttributes.level !== after ||
            typeof currentLevel !== "number" ||
            !Number.isSafeInteger(currentLevel) ||
            currentLevel < 1 ||
            currentLevel > after
          ) throw new SfProjectCopyError("/source_8e1aca46bdd4d31315f5fcff", "角色等级实体投影与成长后态不一致。");
          progression.attributeIncreases.level =
            (progression.attributeIncreases.level ?? 0) + after - currentLevel;
        }
        progression.level = after;
      } else {
        if (
          progression.model !== "rank" ||
          typeof before !== "string" ||
          typeof after !== "string" ||
          progression.rankKey !== before ||
          before === after
        )
          throw new SfProjectCopyError("/source_5c96c3b6b07aef28a8997853", "角色阶位成长无效。");
        progression.rankKey = after;
        if (
          typeof state.entities[characterKey]?.attributes.rankPower === "number"
        ) {
          progression.attributeIncreases.rankPower =
            (progression.attributeIncreases.rankPower ?? 0) + 1;
        }
      }
      const entity = state.entities[characterKey];
      if (!entity) throw new SfProjectCopyError("/source_b01fe729abb5cc98148d0e21", "角色成长目标不存在。");
      for (const [field, raw] of Object.entries(payload.entityAttributes)) {
        if (
          !field.trim() ||
          (!["string", "number", "boolean"].includes(typeof raw) &&
            raw !== null) ||
          (typeof raw === "number" && !Number.isFinite(raw))
        )
          throw new SfProjectCopyError("/source_d85ebbe0e75544523ed5cab8", "角色成长实体投影无效。");
        entity.attributes[field] = raw as string | number | boolean | null;
      }
      progression.spentCurrency += cost;
      progression.history.push({
        eventSequence: event.sequence,
        kind: kind as "attribute" | "skill" | "level" | "rank",
        targetKey,
        before: before as number | string,
        after: after as number | string,
        cost,
      });
      break;
    }
    case "ttrpg.session-zero.completed": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (product.sessionZero.completed)
        throw new SfProjectCopyError("/source_ed89e5d55ded2afd996c86cd", "Session Zero 已完成，不能重复提交。");
      if (!Array.isArray(payload.acceptedItemKeys))
        throw new SfProjectCopyError("/source_b70b0117caa54f180842c6e1", "Session Zero 缺少确认项。");
      const acceptedItemKeys = payload.acceptedItemKeys
        .map((item) => String(item).trim())
        .sort();
      if (!Array.isArray(payload.selectedCharacterKeys))
        throw new SfProjectCopyError("/source_add332833d9ffc65f8213c76", "Session Zero 缺少玩家角色编组。");
      const selectedCharacterKeys = payload.selectedCharacterKeys.map((item) =>
        String(item).trim(),
      );
      const requiredItemKeys = [...product.sessionZero.requiredItemKeys].sort();
      if (stableJson(acceptedItemKeys) !== stableJson(requiredItemKeys)) {
        throw new SfProjectCopyError("/source_f5c156c978a3cd49c65b789a", "必须确认全部 Session Zero 安全与共识事项。");
      }
      if (
        !selectedCharacterKeys.length ||
        new Set(selectedCharacterKeys).size !== selectedCharacterKeys.length ||
        selectedCharacterKeys.some(
          (key) => state.entities[key]?.kind !== "player",
        )
      ) {
        throw new SfProjectCopyError("/source_f121b7c04b05b32dbd04cb76", "Session Zero 玩家角色编组无效。");
      }
      const completedBy = String(payload.completedBy ?? "").trim();
      if (!completedBy || completedBy !== event.actorKey)
        throw new SfProjectCopyError("/source_54a9365905027cb547f08d22", "Session Zero 完成人身份无效。");
      if (Object.prototype.hasOwnProperty.call(ttrpg, "authorization")) {
        const continuedRuntime = parseTtrpgRuntimeStateV2(state.ttrpg);
        const continuedOpening = continuedRuntime?.openRun?.releaseContinuation?.plan.childSessionKey === continuedRuntime?.sessionKey && !continuedRuntime?.openRun?.releaseContinuation?.confirmedRef;
        const expectedKeys = ['acceptedItemKeys', 'authorization', 'completedBy', 'intent', 'selectedCharacterKeys', ...(continuedOpening ? ['continuationOpening'] : [])].sort().join(',');
        if (Object.keys(payload).sort().join(",") !== expectedKeys) {
          throw new SfProjectCopyError("/source_42c6172fe7bc6860ed2a64a9", "open Session Zero 必须携带完整授权回执。");
        }
        const authorization = parseTtrpgOpenAuthorizationV1(payload.authorization);
        if (ttrpg.authorization !== null || authorization.revision !== event.sequence
          || authorization.sourceRef.sessionKey !== ttrpg.sessionKey
          || authorization.completedBySeatKey !== completedBy
          || stableJson([...authorization.selectedActorKeys].sort()) !== stableJson([...selectedCharacterKeys].sort())) {
          throw new SfProjectCopyError("/source_a937c391456ee4806924102f", "open Session Zero 授权与本事件不一致。");
        }
        ttrpg.authorization = authorization;
        if (ttrpg.openRun && Object.prototype.hasOwnProperty.call(ttrpg, 'branchLineage')) {
          const run = parseTtrpgOpenRunStateV1(ttrpg.openRun);
          run.companions = run.companions.filter(companion => selectedCharacterKeys.includes(companion.actorKey));
          ttrpg.openRun = run;
        }
      } else if (Object.prototype.hasOwnProperty.call(payload, "authorization")) {
        throw new SfProjectCopyError("/source_330ad384462bd82040340e62", "scripted Session Zero 不能接受 open 授权。");
      }
      product.sessionZero = {
        ...product.sessionZero,
        completed: true,
        acceptedItemKeys,
        selectedCharacterKeys,
        completedBy,
        completedAtSequence: event.sequence,
      };
      const existingRoster = new Map(
        ttrpg.campaign.roster.map((entry) => [entry.characterKey, entry]),
      );
      const allPlayerKeys = Object.values(state.entities)
        .filter((entity) => entity.kind === "player")
        .map((entity) => entity.entityKey);
      const continuationRuntime = 'runFormat' in ttrpg && ttrpg.runFormat === 'open'
        ? parseTtrpgRuntimeStateV2(state.ttrpg) : null;
      if (!continuationRuntime?.openRun?.releaseContinuation) ttrpg.campaign.roster = allPlayerKeys.map((characterKey) => ({
        characterKey,
        status: selectedCharacterKeys.includes(characterKey)
          ? ("active" as const)
          : ("reserve" as const),
        joinedSessionKey: null,
        leftSessionKey: null,
        replacementFor: null,
        reason: existingRoster.get(characterKey)?.reason ?? "",
        updatedSequence: event.sequence,
      }));
      const pendingContinuation = continuationRuntime;
      if (pendingContinuation && pendingContinuation.openRun?.releaseContinuation?.plan.childSessionKey === pendingContinuation.sessionKey && !pendingContinuation.openRun.releaseContinuation.confirmedRef) applyTtrpgOpenContinuationStartV1(state, event, payload);
      break;
    }
    case "ttrpg.safety.changed": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (!product.sessionZero.completed || product.ending)
        throw new SfProjectCopyError("/source_d622d4f3c3aadbe1c4b4ea25", "当前正式战役不能变更安全状态。");
      const status = String(payload.status ?? "");
      const reason =
        payload.reason == null ? null : String(payload.reason).trim() || null;
      const changedBy = String(payload.changedBy ?? "").trim();
      if (Object.prototype.hasOwnProperty.call(ttrpg, "authorization")) {
        const authorization = parseTtrpgOpenAuthorizationV1(ttrpg.authorization);
        const seat = authorization.seats.find(item => item.viewerKey === payload.viewerKey);
        if (Object.keys(payload).sort().join(",") !== "changedBy,intent,reason,status,viewerKey"
          || !seat || seat.controller === "ai" || seat.assignmentState !== "claimed"
          || ![seat.seatKey, seat.actorKey, seat.viewerKey].includes(changedBy)) {
          throw new SfProjectCopyError("/source_358ff2be20c62ca91b5583b3", "open 安全状态必须由已确认真人席位更改。");
        }
      }
      if (
        !["active", "paused"].includes(status) ||
        !changedBy ||
        changedBy !== event.actorKey ||
        (status === "paused" && !reason) ||
        status === product.safety.status
      ) {
        throw new SfProjectCopyError("/source_c24719a0ef0ab49dbf1e99d0", "安全状态变更无效。");
      }
      product.safety = {
        status: status as "active" | "paused",
        reason: status === "paused" ? reason : null,
        changedBy,
        changedAtSequence: event.sequence,
      };
      break;
    }
    case "ttrpg.clue.discovered": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (!product.sessionZero.completed)
        throw new SfProjectCopyError("/source_956b20e11b52187f967a405d", "正式战役尚未完成 Session Zero。");
      if (!ttrpg.scene || ttrpg.scene.status !== "active")
        throw new SfProjectCopyError("/source_07e4bc5dd21b7beadb96f1e7", "请先打开一个正式战役场景。");
      const clueKey = String(payload.clueKey ?? "").trim();
      const actorKey = String(payload.actorKey ?? "").trim();
      const visibility = String(payload.visibility ?? "");
      const catalog = product.clueCatalog.find(
        (item) => item.clueKey === clueKey,
      );
      if (!catalog) throw new SfProjectCopyError("/source_03cae273a316b40ce7d2d1e4", "线索不属于冻结 CampaignPack。");
      if (catalog.sourceVisibility === "gm-only")
        throw new SfProjectCopyError("/source_22c162f934625db14b3b7f0c", "GM 私密线索不能通过玩家发现路径公开。");
      if (catalog.sourceVisibility === "public" && visibility !== "party")
        throw new SfProjectCopyError("/source_098b8f16c369ecc16170fa91", "公开线索必须对队伍可见。");
      if (visibility !== "private" && visibility !== "party")
        throw new SfProjectCopyError("/source_ea42981111df022b81cd9de5", "线索可见范围无效。");
      const actor = state.entities[actorKey];
      if (
        !actor ||
        !["player", "character"].includes(actor.kind) ||
        actorKey !== event.actorKey
      ) {
        throw new SfProjectCopyError("/source_335c5d387050b67cbe7934dc", "线索发现者必须是当前正式战役中的玩家角色。");
      }
      const existing = product.discoveredClues.find(
        (item) => item.clueKey === clueKey,
      );
      if (existing) {
        if (existing.visibility !== "private" || visibility !== "party")
          throw new SfProjectCopyError("/source_819b0676ffba386df289f98f", "同一线索不能重复发现。");
        existing.visibility = "party";
        existing.actorKey = actorKey;
        existing.eventSequence = event.sequence;
      } else {
        product.discoveredClues.push({
          clueKey,
          actorKey,
          visibility: visibility as "private" | "party",
          eventSequence: event.sequence,
        });
      }
      const discoveredConclusions = new Set(
        product.discoveredClues
          .map(
            (item) =>
              product.clueCatalog.find((clue) => clue.clueKey === item.clueKey)
                ?.conclusionKey,
          )
          .filter((item): item is string => !!item),
      );
      for (const quest of product.questProgress) {
        if (
          quest.status === "active" &&
          quest.requiredConclusionKeys.every((key) =>
            discoveredConclusions.has(key),
          )
        ) {
          quest.status = "completed";
          quest.completedAtSequence = event.sequence;
        }
      }
      break;
    }
    case "ttrpg.scene.opened": {
      const ttrpg = requireTtrpgState(state);
      const scene = assertTtrpgScene(payload.scene);
      if (!ttrpg.product.sessionZero.completed)
        throw new SfProjectCopyError("/source_b8c5dd8228225c9bec6256a6", "正式战役必须先完成 Session Zero。");
      if (ttrpg.product.ending)
        throw new SfProjectCopyError("/source_7233bd6d9121f73e979ac406", "正式战役已经结束，不能再打开场景。");
      if (!ttrpg.product.sceneKeys.includes(scene.sceneKey)) {
        throw new SfProjectCopyError("/source_f3003a829080889da407eda9", "正式场景必须来自冻结 CampaignPack。");
      }
      const rawTurnOrder = payload.turnOrder;
      if (!Array.isArray(rawTurnOrder) || rawTurnOrder.length === 0) {
        throw new SfProjectCopyError("/source_ffd41f2d0939b639779157dc", "跑团场景至少需要一个行动者。");
      }
      const turnOrder = rawTurnOrder.map((raw) => String(raw).trim());
      if (new Set(turnOrder).size !== turnOrder.length)
        throw new SfProjectCopyError("/source_0c3a9667f7036227e4f1027c", "跑团回合顺序不能重复。");
      for (const actorKey of turnOrder) {
        const actor = state.entities[actorKey];
        if (!actor || !["player", "character", "npc"].includes(actor.kind)) {
          throw ((sfErrorP07) => new SfProjectCopyError("/source_b68d8efc0163c3c6c4678c22", `跑团行动者不存在或类型不支持: ${sfErrorP07}`, {p0: sfErrorP07}))(`${(actorKey)}`);
        }
      }
      const initiative = parseTtrpgState({
        ...ttrpg,
        scene,
        round: 1,
        activeActorKey: turnOrder[0],
        turnOrder,
        initiative: payload.initiative,
      })!.initiative;
      if (initiative?.sceneKey !== scene.sceneKey) {
        throw new SfProjectCopyError("/source_5d60deabfd1150f3a86c52c3", "正式场景先攻收据没有绑定当前场景。");
      }
      if (scene.locationKey != null) {
        const location = state.entities[scene.locationKey];
        if (!location || location.kind !== "location")
          throw ((sfErrorP06) => new SfProjectCopyError("/source_51df01aaba8c07bb1d272ab1", `跑团场景地点不存在: ${sfErrorP06}`, {p0: sfErrorP06}))(`${(scene.locationKey)}`);
      }
      ttrpg.scene = scene;
      if (!ttrpg.product.openedSceneKeys.includes(scene.sceneKey)) {
        ttrpg.product.openedSceneKeys.push(scene.sceneKey);
      }
      if (ttrpg.product.tabletop) {
        const tabletopMap = ttrpg.product.tabletop.maps.find((map) =>
          map.sceneKeys.includes(scene.sceneKey),
        );
        ttrpg.product.tabletop.currentMapKey = tabletopMap?.mapKey ?? null;
        ttrpg.product.tabletop.updatedAtSequence = event.sequence;
      }
      ttrpg.round = 1;
      ttrpg.activeActorKey = turnOrder[0];
      ttrpg.turnOrder = turnOrder;
      ttrpg.initiative = initiative;
      if (!Array.isArray(payload.abilityResets))
        throw new SfProjectCopyError("/source_11949ae1f52f0a2ba7573e13", "正式场景事件缺少能力场景重置计划。");
      for (const raw of payload.abilityResets) {
        if (!isObject(raw)) throw new SfProjectCopyError("/source_bd9fe0ec65911e5a9ed54ada", "能力场景重置项无效。");
        const stateKey = String(raw.stateKey ?? "").trim();
        const before = parseTtrpgAbilityRuntimeStateV2(raw.before);
        const after = parseTtrpgAbilityRuntimeStateV2(raw.after);
        if (
          stateKey !==
            ttrpgAbilityStateKeyV2(
              before.actorInstanceId,
              before.abilityKey,
            ) ||
          stableJson(ttrpg.product.abilityStates[stateKey]) !==
            stableJson(before)
        ) {
          throw ((sfErrorP05) => new SfProjectCopyError("/source_f307214d4cabcefef04e730b", `能力场景重置基线不一致:${sfErrorP05}`, {p0: sfErrorP05}))(`${(stateKey)}`);
        }
        ttrpg.product.abilityStates[stateKey] = after;
      }
      ttrpg.product.actionEconomy = startTtrpgActionEconomySceneV2({
        economy: ttrpg.product.actionEconomy,
        sceneKey: scene.sceneKey,
        turnOrder,
      });
      ttrpg.actions = [];
      ttrpg.checks = [];
      ttrpg.attacks = [];
      ttrpg.encounter = null;
      break;
    }
    case "ttrpg.media.requested": {
      const product = requireTtrpgState(state).product;
      if (
        !product.media.runtimePolicy.enabled ||
        product.media.runtimePolicy.networkPolicy === "disabled"
      ) {
        throw new SfProjectCopyError("/source_b108ff011635565fe9ad85ca", "正式 TTRPG 没有启用运行时媒资。");
      }
      const slotKey = String(payload.slotKey ?? "").trim();
      const requestKey = String(payload.requestKey ?? "").trim();
      const styleBibleHash = String(payload.styleBibleHash ?? "").trim();
      const slot = product.media.slots.find((item) => item.slotKey === slotKey);
      if (
        !slot ||
        event.targetKey !== slotKey ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(requestKey) ||
        !/^[a-f0-9]{64}$/.test(styleBibleHash) ||
        payload.kind !== slot.kind ||
        payload.targetRef !== slot.targetRef ||
        payload.audience !== slot.audience ||
        (slot.status === "available" && slot.requestKey !== requestKey)
      ) {
        throw new SfProjectCopyError("/source_0ef83b56af95c7729216edc4", "运行时媒资请求没有严格绑定冻结槽位。");
      }
      if (
        product.media.visualBibleHash != null &&
        product.media.visualBibleHash !== styleBibleHash
      ) {
        throw new SfProjectCopyError("/source_c9406ef083533be7991dc36e", "运行时媒资请求的视觉圣经已经漂移。");
      }
      product.media.visualBibleHash = styleBibleHash;
      slot.status = "queued";
      slot.requestKey = requestKey;
      slot.lastErrorCode = null;
      slot.updatedAtSequence = event.sequence;
      break;
    }
    case "ttrpg.media.available": {
      const product = requireTtrpgState(state).product;
      const slotKey = String(payload.slotKey ?? "").trim();
      const requestKey = String(payload.requestKey ?? "").trim();
      const assetKey = String(payload.assetKey ?? "").trim();
      const contentHash = String(payload.mediaContentHash ?? "").trim();
      const mediaAssetId = assertFiniteInteger(
        payload.mediaAssetId,
        new SfForwardedCopy("/source_bc21225c8039ea35eb1f7dd3","运行时媒资 ID"),
        1,
        Number.MAX_SAFE_INTEGER,
      );
      const mediaAssetVersion = assertFiniteInteger(
        payload.mediaAssetVersion,
        new SfForwardedCopy("/source_678343510b176f840654b345","运行时媒资版本"),
        1,
        Number.MAX_SAFE_INTEGER,
      );
      const slot = product.media.slots.find((item) => item.slotKey === slotKey);
      if (
        !slot ||
        event.targetKey !== slotKey ||
        slot.requestKey !== requestKey ||
        slot.status !== "queued" ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(assetKey) ||
        !/^[a-f0-9]{64}$/.test(contentHash) ||
        product.media.generatedCount >=
          product.media.runtimePolicy.maximumGeneratedAssets
      ) {
        throw new SfProjectCopyError("/source_e6c2653294904321c3d912b3", "运行时媒资可用事件无效或超过冻结预算。");
      }
      slot.status = "available";
      slot.assetKey = assetKey;
      slot.mediaAssetId = mediaAssetId;
      slot.mediaAssetVersion = mediaAssetVersion;
      slot.mediaContentHash = contentHash;
      slot.lastErrorCode = null;
      slot.updatedAtSequence = event.sequence;
      product.media.generatedCount += 1;
      break;
    }
    case "ttrpg.media.failed": {
      const product = requireTtrpgState(state).product;
      const slotKey = String(payload.slotKey ?? "").trim();
      const requestKey = String(payload.requestKey ?? "").trim();
      const errorCode = String(payload.errorCode ?? "").trim();
      const slot = product.media.slots.find((item) => item.slotKey === slotKey);
      if (
        !slot ||
        event.targetKey !== slotKey ||
        slot.requestKey !== requestKey ||
        slot.status !== "queued" ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(errorCode)
      ) {
        throw new SfProjectCopyError("/source_db58e3896742e6b15f05549e", "运行时媒资失败事件无效。");
      }
      slot.status = "failed";
      slot.lastErrorCode = errorCode;
      slot.updatedAtSequence = event.sequence;
      break;
    }
    case "ttrpg.media.cancelled": {
      const product = requireTtrpgState(state).product;
      const slotKey = String(payload.slotKey ?? "").trim();
      const requestKey = String(payload.requestKey ?? "").trim();
      const slot = product.media.slots.find((item) => item.slotKey === slotKey);
      if (
        !slot ||
        event.targetKey !== slotKey ||
        slot.requestKey !== requestKey ||
        !["queued", "failed"].includes(slot.status)
      )
        throw new SfProjectCopyError("/source_7b2d7f6fb933fa0a334ab51d", "运行时媒资取消事件无效。");
      slot.status = "cancelled";
      slot.lastErrorCode = null;
      slot.updatedAtSequence = event.sequence;
      break;
    }
    case "ttrpg.tabletop.updated": {
      const product = requireTtrpgState(state).product;
      if (
        !product.sessionZero.completed ||
        !product.tabletop ||
        !state.ttrpg?.scene ||
        state.ttrpg.scene.status !== "active"
      ) {
        throw new SfProjectCopyError("/source_d1ba11aead18a5c3859b5a63", "正式桌面操作需要已开始且未暂停的 CampaignPack 场景。");
      }
      const role = String(payload.role ?? "");
      const actorKey = String(payload.actorKey ?? "").trim();
      if (
        !["gm", "player"].includes(role) ||
        !actorKey ||
        event.actorKey !== actorKey
      )
        throw new SfProjectCopyError("/source_d61084994844c48a48ed1d8e", "桌面操作者身份无效。");
      const operation = parseTtrpgTabletopOperationV1(payload.operation);
      applyTtrpgTabletopOperationV1({
        tabletop: product.tabletop,
        role: role as "gm" | "player",
        actorKey,
        operation,
        sequence: event.sequence,
      });
      break;
    }
    case "ttrpg.check.resolved": {
      const ttrpg = requireTtrpgState(state);
      if (!isObject(payload.check))
        throw new SfProjectCopyError("/source_84ecbacdaeca6cf5449eb8c8", "跑团检定缺少 check 对象。");
      const check = assertTtrpgCheck({
        ...payload.check,
        eventSequence: event.sequence,
      });
      if (!ttrpg.turnOrder.includes(check.actorKey))
        throw new SfProjectCopyError("/source_2a1f6f7c5d3413f5eded55d6", "跑团检定行动者不在当前回合顺序中。");
      if (
        check.rule.rulePackContentHash !== ttrpg.product.rulePackContentHash
      ) {
        throw new SfProjectCopyError("/source_12b482677f0ecfdb0c33bc35", "正式 TTRPG 检定缺少匹配冻结规则包的裁定证据。");
      }
      if (ttrpg.activeActorKey !== check.actorKey)
        throw new SfProjectCopyError("/source_9713e3004becf1564e7bcb7b", "当前还没轮到该正式规则行动者。");
      ttrpg.checks.push(check);
      break;
    }
    case "ttrpg.intent.receipted": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (!product.sessionZero.completed || !ttrpg.scene) {
        throw new SfProjectCopyError("/source_c10535f892fcc94c7d078cce", "正式行动意图收据需要已打开的 CampaignPack 场景。");
      }
      const receipt = parseTtrpgIntentReceiptV2(payload.receipt);
      if (
        receipt.eventSequence !== event.sequence ||
        receipt.actorKey !== event.actorKey ||
        receipt.targetKey !== event.targetKey
      ) {
        throw new SfProjectCopyError("/source_cf004adfc88c974bbf23ce42", "正式行动意图收据与事件身份不一致。");
      }
      const history = product.intentReceipts;
      if (history.some((item) => item.intentKey === receipt.intentKey)) {
        throw new SfProjectCopyError("/source_31f4d43f0481d006e94f97d4", "正式行动意图已经存在终态收据。");
      }
      history.push(receipt);
      break;
    }
    case "ttrpg.human-response.recorded": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (!product.sessionZero.completed || !ttrpg.scene) {
        throw new SfProjectCopyError("/source_2772d212b20882d81e0d1b23", "真人角色回应需要已打开的正式 CampaignPack 场景。");
      }
      const response = parseTtrpgHumanResponseV2(payload.response);
      if (
        response.eventSequence !== event.sequence ||
        response.actorKey !== event.actorKey
      ) {
        throw new SfProjectCopyError("/source_61ebe215e919885b583316c3", "真人角色回应与事件身份不一致。");
      }
      const sourceAction = product.actionHistory.find(
        (action) => action.eventSequence === response.actionSequence,
      );
      const sourceReceipt = sourceAction?.receipt;
      if (
        !sourceReceipt ||
        sourceReceipt.receiptKey !== response.actionReceiptKey
      ) {
        throw new SfProjectCopyError("/source_e1019a04b0bb62d1e1556817", "真人角色回应没有绑定有效 ActionReceipt。");
      }
      const observer = sourceReceipt.context.observers.find(
        (item) => item.actorKey === response.actorKey,
      );
      const promptWindow = sourceReceipt.context.reactionWindows.some(
        (window) =>
          window.status !== "closed" &&
          window.layer === "immediate-character" &&
          window.humanConfirmationRequiredActorKeys.includes(response.actorKey),
      );
      if (observer?.responsePolicy !== "prompt-human" || !promptWindow) {
        throw new SfProjectCopyError("/source_5db11a72612c98796d2f1b31", "该角色没有属于本人的开放回应窗口。");
      }
      const history = product.humanResponses;
      if (history.some((item) => item.responseKey === response.responseKey)) {
        throw new SfProjectCopyError("/source_c77fdd00a096d774ff6efdcd", "该真人角色已经回应本次行动。");
      }
      history.push(response);
      break;
    }
    case "ttrpg.rule.action.resolved": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (
        !product.sessionZero.completed ||
        !ttrpg.scene ||
        ttrpg.scene.status !== "active"
      ) {
        throw new SfProjectCopyError("/source_62913f311eddc813e1abf4bb", "正式规则行动需要已开始的 CampaignPack 场景。");
      }
      if (!isObject(payload.result)) throw new SfProjectCopyError("/source_f1f653d0b5579d0bca097868", "正式规则行动缺少结果。");
      const result = assertTtrpgRuleActionResult({
        ...payload.result,
        eventSequence: event.sequence,
      });
      if (
        result.actorKey !== event.actorKey ||
        result.targetKey !== event.targetKey
      ) {
        throw new SfProjectCopyError("/source_0f1c4530028a73c40ccaa01e", "正式规则行动的行动者或目标与事件元数据不一致。");
      }
      if (
        result.actionPhase !== "reaction" &&
        ttrpg.activeActorKey !== result.actorKey
      ) {
        throw new SfProjectCopyError("/source_9713e3004becf1564e7bcb7b", "当前还没轮到该正式规则行动者。");
      }
      if (
        result.check &&
        (!result.check.rule ||
          result.check.rule.rulePackContentHash !==
            product.rulePackContentHash ||
          result.check.rule.actionKey !== result.actionKey)
      ) {
        throw new SfProjectCopyError("/source_ff48e9a14615720f4d6c75fe", "正式规则行动的检定证据与冻结 RulePack 不一致。");
      }
      if (result.receipt) {
        const receipt = result.receipt;
        const declaredIntentKey = receipt.context.declaredIntent?.intentKey;
        if (
          declaredIntentKey &&
          (product.intentReceipts.some(
            (item) => item.intentKey === declaredIntentKey,
          ) ||
            product.actionHistory.some(
              (item) =>
                item.receipt?.context.declaredIntent?.intentKey ===
                declaredIntentKey,
            ))
        ) {
          throw new SfProjectCopyError("/source_31f4d43f0481d006e94f97d4", "正式行动意图已经存在终态收据。");
        }
        const observerKeys = receipt.context.observers.map(
          (observer) => observer.actorKey,
        );
        const changedEntityKeys = [
          ...new Set([
            ...result.resourceChanges.map((change) => change.entityKey),
            ...result.conditionChanges.map((change) => change.entityKey),
          ]),
        ];
        const actorConditions = (product.conditions[result.actorKey] ?? []).map(
          (condition) => condition.conditionKey,
        );
        const actorInventory = Object.values(product.inventory.items)
          .filter(
            (item) =>
              item.ownerRef === result.actorKey &&
              !item.stateTags.includes("broken"),
          )
          .map((item) => item.itemInstanceId);
        if (
          receipt.context.sceneKey !== ttrpg.scene.sceneKey ||
          receipt.context.round !== ttrpg.round ||
          receipt.context.activeActorKey !==
            (ttrpg.activeActorKey ?? result.actorKey) ||
          stableJson(observerKeys) !== stableJson(ttrpg.turnOrder) ||
          stableJson(receipt.context.actorConditionKeys) !==
            stableJson(actorConditions) ||
          stableJson(receipt.context.actorInventoryInstanceIds) !==
            stableJson(actorInventory) ||
          stableJson(receipt.changedEntityKeys) !==
            stableJson(changedEntityKeys)
        ) {
          throw new SfProjectCopyError("/source_69a3c1c532155dcd8212f353", "ActionReceipt 上下文与规则行动提交前状态不一致。");
        }
      }
      if (!result.abilityChange) throw new SfProjectCopyError("/source_f3bd27c85257f8942f9690f1", "正式规则行动缺少能力次数/冷却变化证据。");
      applyTtrpgMechanicalResultV1(state, result);
      if (result.actionPhase) {
        const transition = spendTtrpgActionEconomyV2({
          economy: product.actionEconomy,
          turnOrder: ttrpg.turnOrder,
          actorKey: result.actorKey,
          phase: result.actionPhase,
        });
        if (
          transition.nextActorKey !== result.nextActorKey ||
          transition.nextRound !== result.nextRound
        ) {
          throw new SfProjectCopyError("/source_a2726005e34a5240d8bad151", "正式规则行动的行动经济推进不一致。");
        }
        product.actionEconomy = transition.economy;
        ttrpg.activeActorKey = transition.economy.activeActorKey;
        ttrpg.round = transition.economy.round;
      } else if (result.nextActorKey == null) {
        if (result.nextRound !== ttrpg.round)
          throw new SfProjectCopyError("/source_02c335195c5a239b1ef61cc6", "非回合行动不能修改回合数。");
      } else {
        const currentIndex = ttrpg.turnOrder.indexOf(result.actorKey);
        const nextIndex = (currentIndex + 1) % ttrpg.turnOrder.length;
        const expectedActor = ttrpg.turnOrder[nextIndex];
        const expectedRound = ttrpg.round + (nextIndex === 0 ? 1 : 0);
        if (
          result.nextActorKey !== expectedActor ||
          result.nextRound !== expectedRound
        ) {
          throw new SfProjectCopyError("/source_4a8755bb11bcdf03de7b1259", "正式规则行动的回合推进不一致。");
        }
        ttrpg.activeActorKey = result.nextActorKey;
        ttrpg.round = result.nextRound;
      }
      ttrpg.actions.push({
        eventSequence: event.sequence,
        actorKey: result.actorKey,
        text: result.actionName,
      });
      if (result.check) ttrpg.checks.push(result.check);
      product.actionHistory.push(result);
      break;
    }
    case "ttrpg.rest.completed": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (
        !product.sessionZero.completed ||
        product.ending
      ) {
        throw new SfProjectCopyError("/source_af664508863f8e0f7eabddeb", "正式休息需要进行中的 CampaignPack 与能力账本。");
      }
      if (ttrpg.encounter?.status === "active") {
        throw new SfProjectCopyError("/source_c6ca5d8ba5986b2d5210ecef", "战斗遭遇进行中不能完成休息。");
      }
      const receipt = parseTtrpgRestReceiptV2(payload.receipt);
      if (
        receipt.eventSequence !== event.sequence ||
        receipt.completedBy !== event.actorKey
      ) {
        throw new SfProjectCopyError("/source_31995a4876cfcc9240ba09ba", "正式休息收据与事件身份不一致。");
      }
      const history = product.restHistory;
      if (history.some((item) => item.restKey === receipt.restKey)) {
        throw new SfProjectCopyError("/source_057410d15e75eec10dd75098", "正式休息 key 已经提交。");
      }
      const rulePack = parseRulePackV1(payload.rulePack);
      const expectedChanges = Object.entries(product.abilityStates).flatMap(
        ([stateKey, before]) => {
          if (!receipt.actorKeys.includes(before.actorInstanceId)) return [];
          const action = rulePack.actions.find(
            (item) => item.key === before.abilityKey,
          );
          if (!action?.usage.reset.includes(receipt.kind)) return [];
          const after = resetTtrpgAbilityUsageV2({
            definition: {
              abilityKey: action.key,
              actionDefinitionKey: action.key,
              usage: action.usage,
            },
            state: before,
            trigger: receipt.kind,
            eventId: `event.${event.sequence}`,
          });
          return [
            {
              stateKey,
              actorKey: before.actorInstanceId,
              abilityKey: before.abilityKey,
              before: structuredClone(before),
              after,
            },
          ];
        },
      );
      if (stableJson(receipt.abilityChanges) !== stableJson(expectedChanges)) {
        throw new SfProjectCopyError("/source_c21d419a93abb9bb0b99e927", "正式休息恢复清单与冻结 RulePack 或当前账本不一致。");
      }
      for (const change of receipt.abilityChanges) {
        if (
          stableJson(product.abilityStates[change.stateKey]) !==
          stableJson(change.before)
        ) {
          throw ((sfErrorP04) => new SfProjectCopyError("/source_34bbbbd5370f6dcd63778ce6", `正式休息能力账本基线不一致:${sfErrorP04}`, {p0: sfErrorP04}))(`${(change.stateKey)}`);
        }
        product.abilityStates[change.stateKey] = structuredClone(change.after);
      }
      history.push(receipt);
      break;
    }
    case "ttrpg.item.changed": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (!product.sessionZero.completed) {
        throw new SfProjectCopyError("/source_dd25b106731a6b133f31cc4b", "正式物品命令需要已完成 Session Zero 的库存账本。");
      }
      const command = parseTtrpgItemCommandV2(payload.command);
      if (command.commandId !== event.commandId)
        throw new SfProjectCopyError("/source_8df16583653cfa466e96d69c", "物品命令与正式事件幂等键不一致。");
      const definitions = isObject(payload.definitions)
        ? Object.fromEntries(
            Object.entries(payload.definitions).map(
              ([definitionKey, definition]) => [
                definitionKey,
                ttrpgItemDefinitionFromRuleV1(
                  definition as import("../types").RuleItemDefinitionV1,
                ),
              ],
            ),
          )
        : null;
      if (!definitions) throw new SfProjectCopyError("/source_adaffe982c9b35ed3d357d50", "正式物品命令缺少冻结定义。");
      const before = structuredClone(
        product.inventory.items[command.instanceId] ?? null,
      );
      const applied = applyTtrpgItemCommandV2({
        state: product.inventory,
        definitions,
        command,
      });
      if (applied.replayed) throw new SfProjectCopyError("/source_664320343616f5aeb629c213", "物品命令已经在库存账本执行。");
      const changed = applied.changedItemIds
        .map((itemId) => applied.state.items[itemId])
        .filter(Boolean);
      if (
        changed.some(
          (item) => item.ownerRef != null && !state.entities[item.ownerRef],
        )
      ) {
        throw new SfProjectCopyError("/source_98c63fe2c42ba8fcea35f558", "物品命令产生了未知角色所有者。");
      }
      product.inventory = applied.state;
      const requestedBy = isObject(payload.requestedBy)
        ? {
            role: String(payload.requestedBy.role),
            actorKey: String(payload.requestedBy.actorKey ?? "").trim(),
          }
        : {
            role: event.actorKey === "gm" ? "gm" : "player",
            actorKey: String(event.actorKey ?? "").trim(),
          };
      if (
        !["gm", "player"].includes(requestedBy.role) ||
        requestedBy.actorKey !== event.actorKey
      ) {
        throw new SfProjectCopyError("/source_2f4482e76ccf89b60b0e3a87", "物品收据操作者与正式事件身份不一致。");
      }
      const after = structuredClone(
        product.inventory.items[command.instanceId] ?? null,
      );
      const history = product.itemHistory;
      if (
        history.some(
          (receipt) =>
            receipt.commandId === event.commandId ||
            receipt.eventSequence === event.sequence,
        )
      ) {
        throw new SfProjectCopyError("/source_52c30e3b926f8ec5deb40134", "物品收据已经存在。");
      }
      history.push({
        schema: "storyforge.ttrpg-item-receipt",
        version: 2,
        eventSequence: event.sequence,
        commandId: event.commandId,
        operation: command.kind,
        itemInstanceId: command.instanceId,
        definitionRef:
          before?.definitionRef ??
          after?.definitionRef ??
          (command.kind === "grant" ? command.definitionRef : ""),
        requestedBy: {
          role: requestedBy.role as "gm" | "player",
          actorKey: requestedBy.actorKey,
        },
        before,
        after,
      });
      break;
    }
    case "ttrpg.effects.choice.proposed": {
      const product = requireTtrpgState(state).product;
      if (!product.sessionZero.completed) {
        throw new SfProjectCopyError("/source_0a4409b6dd95ce23cce8bda2", "正式效果选择需要已完成 Session Zero 的效果账本。");
      }
      const plan = parseTtrpgEffectPlanV2(payload.plan);
      if (plan.idempotencyKey !== event.commandId) {
        throw new SfProjectCopyError("/source_1c5048852eb8a1be9f74f875", "效果选择提议幂等键与正式事件 commandId 不一致。");
      }
      const actionSequence = assertFiniteInteger(
        payload.actionSequence,
        new SfForwardedCopy("/source_6f2ad61c01080b05fe704bc8","效果选择来源行动序号"),
        1,
        event.sequence - 1,
      );
      const ownerActorKey = String(payload.ownerActorKey ?? "").trim();
      if (event.actorKey !== "gm" || !ownerActorKey) {
        throw new SfProjectCopyError("/source_d961435bcc2bca999d9fa03e", "效果选择提议必须由 GM 提交并绑定所有者。");
      }
      const proposed = proposeTtrpgEffectChoiceToRuntimeV2({
        state,
        plan,
        actionSequence,
        ownerActorKey,
        eventSequence: event.sequence,
      });
      Object.assign(state, proposed.state);
      break;
    }
    case "ttrpg.effects.applied": {
      const product = requireTtrpgState(state).product;
      if (!product.sessionZero.completed) {
        throw new SfProjectCopyError("/source_b2b2b3256d346d045b0b76a4", "正式 EffectPlan 需要已完成 Session Zero 的效果账本。");
      }
      const plan = parseTtrpgEffectPlanV2(payload.plan);
      if (plan.idempotencyKey !== event.commandId)
        throw new SfProjectCopyError("/source_3bcfb86fbfe5dff259c55c6f", "EffectPlan 幂等键与正式事件 commandId 不一致。");
      const rulePack = parseRulePackV1(payload.rulePack);
      if (payload.choiceKey != null) {
        if (!isObject(payload.requestedBy)) {
          throw new SfProjectCopyError("/source_3a48cb5b652059f521b9b722", "效果选择结算缺少操作者。");
        }
        const choiceKey = String(payload.choiceKey ?? "").trim();
        const selectedEffectKey = String(
          payload.selectedEffectKey ?? "",
        ).trim();
        const requestedBy = {
          role: String(payload.requestedBy.role ?? ""),
          actorKey: String(payload.requestedBy.actorKey ?? "").trim(),
        };
        const pending = product.effectLedger.pendingChoices.find(
          (choice) => choice.choiceKey === choiceKey,
        );
        if (
          !pending ||
          !["gm", "player"].includes(requestedBy.role) ||
          requestedBy.actorKey !== pending.ownerActorKey ||
          event.actorKey !== pending.ownerActorKey
        ) {
          throw new SfProjectCopyError("/source_1d75fe6ae37f82c78c947200", "效果选择结算身份或所有者不一致。");
        }
        const resolved = resolveTtrpgEffectChoiceToRuntimeV2({
          state,
          rulePack,
          choiceKey,
          selectedEffectKey,
          commandId: event.commandId,
          eventSequence: event.sequence,
        });
        if (stableJson(resolved.plan) !== stableJson(plan)) {
          throw new SfProjectCopyError("/source_468b1c926410a3e1b1ce6252", "效果选择结算计划不是由冻结选项派生。");
        }
        Object.assign(state, resolved.state);
        break;
      }
      if (
        product.effectLedger.pendingChoices.some(
          (choice) => choice.plan.sourceEventId === plan.sourceEventId,
        )
      ) {
        throw new SfProjectCopyError("/source_f97985a70dd4e30b84a9a417", "该行动已有待玩家确认的后果，不能绕过选择直接结算。");
      }
      const applied = applyTtrpgEffectPlanToRuntimeV2({
        state,
        rulePack,
        plan,
        eventSequence: event.sequence,
      });
      Object.assign(state, applied.state);
      break;
    }
    case "ttrpg.private-guidance.recorded": {
      const product = requireTtrpgState(state).product;
      const receipt = parseTtrpgPrivateGuidanceReceiptV1(payload.guidance);
      if (!product.sessionZero.completed || product.safety.status !== 'active' || product.ending
        || event.actorKey !== receipt.actorKey || receipt.eventSequence !== event.sequence
        || receipt.runId !== payload.runId || receipt.candidateHash !== payload.candidateHash
        || !product.sessionZero.selectedCharacterKeys.includes(receipt.actorKey)) throw new SfProjectCopyError("/source_3fe43053f968e7a517f2d2e4", '私密指引身份或状态无效');
      (product.privateGuidance ??= []).push(receipt);
      break;
    }
    case "ttrpg.director.committed": {
      const ttrpg = requireTtrpgState(state), product = ttrpg.product;
      const receipt = parseTtrpgDirectorReceiptV1(payload.decision);
      if (!product.sessionZero.completed || product.safety.status !== 'active' || product.ending
        || receipt.eventSequence !== event.sequence || receipt.sceneKey !== ttrpg.scene?.sceneKey
        || receipt.basisActionSequence !== product.actionHistory[product.actionHistory.length - 1]?.eventSequence
        || receipt.actorKey !== product.actionHistory[product.actionHistory.length - 1]?.actorKey
        || receipt.runId !== payload.runId || receipt.candidateHash !== payload.candidateHash
        || product.directorDecisions?.some(item => item.basisActionSequence === receipt.basisActionSequence)
        || receipt.recommendedSceneKeys.some(key => !product.sceneKeys.includes(key))
        || receipt.recommendedEndingKeys.some(key => !product.endingCatalog.some(ending => ending.endingKey === key)))
        throw new SfProjectCopyError("/source_273255ad0df0a119258b142e", '主持决策未绑定当前行动、场景或授权');
      for (const reveal of receipt.reveals) {
        applyTtrpgRuntimeEventV1(state, { ...event, type: 'ttrpg.clue.discovered', actorKey: reveal.actorKey, targetKey: reveal.clueKey },
          { clueKey: reveal.clueKey, actorKey: reveal.actorKey, visibility: reveal.visibility });
      }
      (product.directorDecisions ??= []).push(receipt);
      break;
    }
    case "ttrpg.gm.response.recorded": {
      const ttrpg = requireTtrpgState(state);
      if (!ttrpg.scene || ttrpg.scene.status !== "active")
        throw new SfProjectCopyError("/source_19bd8c91c8833b0dc2d03646", "跑团尚未开始活动场景。");
      const actionSequence = assertFiniteInteger(
        payload.actionSequence,
        new SfForwardedCopy("/source_2c143f13e321e0562796c583","跑团动作序号"),
        1,
        event.sequence - 1,
      );
      if (
        !ttrpg.actions.some((action) => action.eventSequence === actionSequence)
      ) {
        throw new SfProjectCopyError("/source_ebffbe7e12dcdb9b95b81c62", "AI GM 叙事没有对应的玩家动作。");
      }
      if (payload.checkSequence != null) {
        const checkSequence = assertFiniteInteger(
          payload.checkSequence,
          new SfForwardedCopy("/source_d790bdb3b7b0edd390d832d6","跑团检定序号"),
          1,
          event.sequence - 1,
        );
        if (
          !ttrpg.checks.some((check) => check.eventSequence === checkSequence)
        ) {
          throw new SfProjectCopyError("/source_656703c2b77222742fe6317f", "AI GM 叙事引用了不存在的检定。");
        }
      }
      const text = String(payload.text ?? "").trim();
      if (!text || text.length > 20_000)
        throw new SfProjectCopyError("/source_a3f3891fa8844863f8c8a4c3", "AI GM 叙事文本无效。");
      {
        const source = String(payload.source ?? "");
        const candidateHash =
          payload.candidateHash == null ? null : String(payload.candidateHash);
        const runId =
          payload.runId == null
            ? null
            : assertFiniteInteger(
                payload.runId,
                new SfForwardedCopy("/source_8503bacb389921b268e7668c","AI GM Run ID"),
                1,
                Number.MAX_SAFE_INTEGER,
              );
        const latestAction =
          ttrpg.product.actionHistory[ttrpg.product.actionHistory.length - 1];
        if (
          !["human-gm", "ai-confirmed", "deterministic-fallback"].includes(
            source,
          ) ||
          (source === "ai-confirmed" &&
            (!candidateHash ||
              !/^[0-9a-f]{64}$/.test(candidateHash) ||
              runId == null)) ||
          ((source === "human-gm" || source === "deterministic-fallback") &&
            (candidateHash != null || runId != null)) ||
          latestAction?.eventSequence !== actionSequence
        ) {
          throw new SfProjectCopyError("/source_3fe5aa8c574b015303b38c4d", "正式 GM 叙事证据无效或没有绑定最近规则行动。");
        }
        const checkSequence =
          payload.checkSequence == null
            ? null
            : assertFiniteInteger(
                payload.checkSequence,
                new SfForwardedCopy("/source_d790bdb3b7b0edd390d832d6","跑团检定序号"),
                1,
                event.sequence - 1,
              );
        if ((latestAction.check?.eventSequence ?? null) !== checkSequence) {
          throw new SfProjectCopyError("/source_657062b925e2c6d11e4a894b", "正式 AI GM 叙事引用的检定与规则行动不一致。");
        }
        if (
          ttrpg.product.gmNarrations.some(
            (item) => item.actionSequence === actionSequence,
          )
        ) {
          throw new SfProjectCopyError("/source_c087b02f2c1b5baced772904", "最近规则行动已经有正式 GM 叙事。");
        }
        const modelEvidence = parseTtrpgModelEvidenceV1(payload.modelEvidence);
        if (!Array.isArray(payload.modelCalls)) {
          throw new SfProjectCopyError("/source_648f4f1aee50db0d9602e1ea", "正式 GM 响应缺少模型调用账本。");
        }
        const modelCalls = payload.modelCalls
          .map(parseTtrpgModelEvidenceV1)
          .filter(
            (item): item is TtrpgRuntimeModelEvidenceV1 => item != null,
          );
        const repairApplied = payload.repairApplied === true;
        if (
          modelCalls.length > 2 ||
          ((source === "human-gm" || source === "deterministic-fallback") &&
            (modelEvidence || modelCalls.length || repairApplied))
        ) {
          throw new SfProjectCopyError("/source_5df3abde0feb959beb53bfa3", "正式 GM 模型调用或修复证据无效。");
        }
        const synthesisFrame = parseTtrpgGmSynthesisFrameV2(
          payload.synthesisFrame,
          latestAction.receipt,
        );
        ttrpg.product.gmNarrations.push({
          eventSequence: event.sequence,
          actionSequence,
          checkSequence,
          text,
          candidateHash,
          runId,
          modelEvidence,
          modelCalls,
          repairApplied,
          synthesisFrame,
          source: source as
            "human-gm" | "ai-confirmed" | "deterministic-fallback",
        });
      }
      state.narratives.push({ eventSequence: event.sequence, text });
      break;
    }
    case "ttrpg.campaign.ended": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (
        product.ending ||
        !ttrpg.scene ||
        ttrpg.scene.status !== "active"
      ) {
        throw new SfProjectCopyError("/source_5f3afb1d216858287f4d36c9", "正式战役当前不能提交结局。");
      }
      const endingKey = String(payload.endingKey ?? "").trim();
      const ending = product.endingCatalog.find(
        (item) => item.endingKey === endingKey,
      );
      if (
        !ending ||
        payload.title !== ending.title ||
        payload.epilogue !== ending.epilogue
      ) {
        throw new SfProjectCopyError("/source_ad41a0aff35e6e588c25d5ef", "战役结局与冻结 CampaignPack 不一致。");
      }
      const knownConclusions = new Set(
        product.discoveredClues.flatMap((discovery) => {
          const clue = product.clueCatalog.find(
            (item) => item.clueKey === discovery.clueKey,
          );
          return clue ? [clue.conclusionKey] : [];
        }),
      );
      if (
        ending.trigger.sceneKey !== ttrpg.scene.sceneKey ||
        ending.trigger.requiredConclusionKeys.some(
          (key) => !knownConclusions.has(key),
        ) ||
        ending.trigger.forbiddenConclusionKeys.some((key) =>
          knownConclusions.has(key),
        )
      ) {
        throw new SfProjectCopyError("/source_6d7ae13c979bbc9b212ed3d9", "战役结局触发条件与当前状态不一致。");
      }
      if (!Array.isArray(payload.awardedMilestones))
        throw new SfProjectCopyError("/source_45290f0ea506640c06087c3d", "战役结局缺少成长里程碑。");
      const awardedMilestones = payload.awardedMilestones.map((raw, index) => {
        if (!isObject(raw)) throw ((sfErrorP03) => new SfProjectCopyError("/source_c970e26e32349ecbce1a1a58", `战役成长奖励 ${sfErrorP03} 无效。`, {p0: sfErrorP03}))(`${(index)}`);
        return {
          milestoneKey: String(raw.milestoneKey ?? "").trim(),
          award: assertFiniteInteger(raw.award, new SfForwardedCopy("/source_39ff544ade93328077d88b8f","战役成长奖励"), 0, 1_000_000),
        };
      });
      const expectedMilestones = product.advancement.milestones
        .filter(
          (item, index) =>
            !product.advancement.awardedMilestoneKeys.includes(
              item.milestoneKey,
            ) && product.questProgress[index]?.status === "completed",
        )
        .map((item) => ({
          milestoneKey: item.milestoneKey,
          award: item.award,
        }));
      if (stableJson(awardedMilestones) !== stableJson(expectedMilestones)) {
        throw new SfProjectCopyError("/source_b625ff1a033ab0883123a503", "战役成长奖励与冻结 CampaignPack 不一致。");
      }
      product.advancement.awardedMilestoneKeys.push(
        ...awardedMilestones.map((item) => item.milestoneKey),
      );
      product.advancement.totalAwarded += awardedMilestones.reduce(
        (sum, item) => sum + item.award,
        0,
      );
      product.ending = { endingKey, eventSequence: event.sequence };
      ttrpg.scene.status = "resolved";
      ttrpg.activeActorKey = null;
      state.narratives.push({
        eventSequence: event.sequence,
        text: ending.epilogue,
      });
      break;
    }
    case "ttrpg.campaign.session.started": {
      const ttrpg = requireTtrpgState(state);
      const product = ttrpg.product;
      if (
        !product.sessionZero.completed ||
        product.ending ||
        ttrpg.campaign.activeSessionKey != null
      ) {
        throw new SfProjectCopyError("/source_2f1538bdfad49340936ebf4f", "当前正式战役不能开始新的长期分场。");
      }
      const playSession = assertTtrpgCampaignPlaySessionV2(payload.playSession);
      if (
        playSession.status !== "active" ||
        playSession.startedSequence !== event.sequence ||
        playSession.completedSequence != null ||
        playSession.ordinal !== ttrpg.campaign.playSessions.length + 1 ||
        playSession.rulePackContentHash !== product.rulePackContentHash ||
        playSession.campaignKey !== product.campaignKey ||
        ttrpg.campaign.playSessions.some(
          (item) => item.sessionKey === playSession.sessionKey,
        )
      ) {
        throw new SfProjectCopyError("/source_7a47e0377b19d087cf0e1ea3", "长期战役分场开始收据与当前冻结战役不一致。");
      }
      const activeRoster = ttrpg.campaign.roster
        .filter((entry) => entry.status === "active")
        .map((entry) => entry.characterKey)
        .sort();
      const participants = [...playSession.participantKeys].sort();
      if (
        !activeRoster.length ||
        stableJson(activeRoster) !== stableJson(participants) ||
        participants.some((key) => state.entities[key]?.kind !== "player")
      ) {
        throw new SfProjectCopyError("/source_346ae7264b03c43355112f00", "长期战役分场参与者必须精确匹配当前活动编组。");
      }
      ttrpg.campaign.playSessions.push(playSession);
      ttrpg.campaign.activeSessionKey = playSession.sessionKey;
      ttrpg.campaign.roster = ttrpg.campaign.roster.map((entry) =>
        entry.status === "active" && entry.joinedSessionKey == null
          ? {
              ...entry,
              joinedSessionKey: playSession.sessionKey,
              updatedSequence: event.sequence,
            }
          : entry,
      );
      break;
    }
    case "ttrpg.campaign.session.completed": {
      const ttrpg = requireTtrpgState(state);
      const campaignState = ttrpg.campaign;
      const sessionKey = longCampaignKey(
        payload.sessionKey,
        new SfForwardedCopy2("/source_7a827df42e0c36ea5beceb25","长期战役完成分场 key"),
      );
      const active = campaignState.playSessions.find(
        (item) => item.sessionKey === sessionKey,
      );
      const summary = longCampaignText(
        payload.summary,
        new SfForwardedCopy2("/source_c4bd605a521a7696daeb74c0","长期战役分场摘要"),
        20_000,
      );
      if (
        campaignState.activeSessionKey !== sessionKey ||
        active?.status !== "active" ||
        active.completedSequence != null ||
        !Array.isArray(payload.memories) ||
        !Array.isArray(payload.abilityResets)
      ) {
        throw new SfProjectCopyError("/source_3181e2eac8f21d399e0e6511", "长期战役完成事件没有绑定当前活动分场。");
      }
      const memories = payload.memories.map(assertTtrpgCampaignMemoryV2);
      if (
        new Set(memories.map((item) => item.memoryKey)).size !==
          memories.length ||
        memories.some(
          (item) =>
            item.sourceSessionKey !== sessionKey ||
            item.updatedSequence !== event.sequence ||
            campaignState.memories.some(
              (prior) => prior.memoryKey === item.memoryKey,
            ) ||
            (item.audience.startsWith("actor:") &&
              !campaignState.roster.some(
                (entry) =>
                  entry.characterKey === item.audience.slice("actor:".length),
              )),
        )
      ) {
        throw new SfProjectCopyError("/source_7afe917c391ab9cf1f5ab96b", "长期战役记忆没有唯一绑定当前分场或合法受众。");
      }
      const product = ttrpg.product;
      for (const raw of payload.abilityResets) {
        if (!isObject(raw)) throw new SfProjectCopyError("/source_6ce13baf8315956975ee1c5c", "能力跨场重置项无效。");
        const stateKey = String(raw.stateKey ?? "").trim();
        const before = parseTtrpgAbilityRuntimeStateV2(raw.before);
        const after = parseTtrpgAbilityRuntimeStateV2(raw.after);
        if (
          stateKey !==
            ttrpgAbilityStateKeyV2(before.actorInstanceId, before.abilityKey) ||
          stableJson(product.abilityStates[stateKey]) !== stableJson(before) ||
          after.actorInstanceId !== before.actorInstanceId ||
          after.abilityKey !== before.abilityKey ||
          after.lastUsedEventId !== `event.${event.sequence}`
        ) {
          throw ((sfErrorP02) => new SfProjectCopyError("/source_e832732c032a2deb1695af55", `能力跨场重置基线不一致:${sfErrorP02}`, {p0: sfErrorP02}))(`${(stateKey)}`);
        }
        product.abilityStates[stateKey] = after;
      }
      active.status = "completed";
      active.completedSequence = event.sequence;
      active.summary = summary;
      campaignState.activeSessionKey = null;
      campaignState.memories.push(...memories);
      const summaryEntry = `第 ${active.ordinal} 场《${active.title}》：${summary}`;
      campaignState.summary = [campaignState.summary, summaryEntry]
        .filter(Boolean)
        .join("\n\n")
        .slice(-20_000);
      ttrpg.campaign = campaignState;
      break;
    }
    case "ttrpg.campaign.roster.changed": {
      const ttrpg = requireTtrpgState(state);
      const campaignState = ttrpg.campaign;
      if (campaignState.activeSessionKey != null)
        throw new SfProjectCopyError("/source_773cad0a20a148314315659e", "长期战役只能在两场之间变更编组。");
      const entry = assertTtrpgRosterEntryV2(payload.entry);
      const priorIndex = campaignState.roster.findIndex(
        (item) => item.characterKey === entry.characterKey,
      );
      const prior = campaignState.roster[priorIndex];
      if (
        !prior ||
        entry.updatedSequence !== event.sequence ||
        state.entities[entry.characterKey]?.kind !== "player" ||
        !ttrpg.product.characterProgression[entry.characterKey] ||
        prior.status === "retired" ||
        prior.status === entry.status ||
        (prior.status === "reserve" && entry.status !== "active") ||
        (prior.status === "active" && entry.status === "active") ||
        entry.joinedSessionKey !== prior.joinedSessionKey ||
        (entry.status === "retired" && entry.leftSessionKey == null) ||
        (entry.status !== "retired" && entry.leftSessionKey != null)
      ) {
        throw new SfProjectCopyError("/source_39e22d21bc6f3406e9d139ee", "长期战役编组变更不是允许的补员、轮换或退役迁移。");
      }
      if (entry.replacementFor != null) {
        const replaced = campaignState.roster.find(
          (item) => item.characterKey === entry.replacementFor,
        );
        if (
          entry.status !== "active" ||
          entry.replacementFor === entry.characterKey ||
          replaced?.status !== "retired"
        ) {
          throw new SfProjectCopyError("/source_26b86ea5313483114c694b0a", "补员替代关系必须指向已经退役的不同角色。");
        }
      }
      const nextRoster = [...campaignState.roster];
      nextRoster[priorIndex] = entry;
      const activeKeys = nextRoster
        .filter((item) => item.status === "active")
        .map((item) => item.characterKey);
      if (!activeKeys.length || activeKeys.length > 12)
        throw new SfProjectCopyError("/source_131e9482a935adc61a90210b", "长期战役必须保留 1–12 名活动角色。");
      campaignState.roster = nextRoster;
      ttrpg.campaign = campaignState;
      ttrpg.product.sessionZero.selectedCharacterKeys = activeKeys;
      break;
    }
    case "ttrpg.campaign.supplement.activated": {
      const ttrpg = requireTtrpgState(state);
      const campaignState = ttrpg.campaign;
      if (campaignState.activeSessionKey != null)
        throw new SfProjectCopyError("/source_2baad8ca6d1e145228037b89", "补充包只能在两场之间激活。");
      const supplement = assertTtrpgSupplementReceiptV2(payload.supplement);
      if (
        supplement.updatedSequence !== event.sequence ||
        campaignState.supplements.some(
          (item) => item.supplementKey === supplement.supplementKey,
        ) ||
        (supplement.activatedSessionKey != null &&
          !campaignState.playSessions.some(
            (item) =>
              item.sessionKey === supplement.activatedSessionKey &&
              item.status === "completed",
          ))
      ) {
        throw new SfProjectCopyError("/source_b4d9c320025cdf349277fdab", "补充包激活收据无效或重复。");
      }
      campaignState.supplements.push(supplement);
      ttrpg.campaign = campaignState;
      break;
    }
    case "ttrpg.campaign.world-evolution.recorded": {
      const ttrpg = requireTtrpgState(state);
      const campaignState = ttrpg.campaign;
      if (campaignState.activeSessionKey != null)
        throw new SfProjectCopyError("/source_d49293da0592ca4d80edb032", "世界演化候选只能在两场之间记录或复审。");
      const candidate = assertTtrpgWorldEvolutionV2(payload.candidate);
      if (
        candidate.updatedSequence !== event.sequence ||
        !campaignState.playSessions.some(
          (item) =>
            item.sessionKey === candidate.sourceSessionKey &&
            item.status === "completed",
        )
      ) {
        throw new SfProjectCopyError("/source_ccf7b6b077a25c40418955cc", "世界演化候选没有绑定已完成分场。");
      }
      const index = campaignState.worldEvolution.findIndex(
        (item) => item.candidateKey === candidate.candidateKey,
      );
      const prior = campaignState.worldEvolution[index];
      if (!prior) {
        if (candidate.status !== "proposed" || candidate.reviewedBy != null)
          throw new SfProjectCopyError("/source_c86651c7545c71c3966a63ce", "新世界演化候选必须先进入 proposed 状态。");
        campaignState.worldEvolution.push(candidate);
      } else {
        if (
          prior.status !== "proposed" ||
          candidate.status === "proposed" ||
          candidate.reviewedBy == null ||
          candidate.category !== prior.category ||
          candidate.summary !== prior.summary ||
          candidate.sourceSessionKey !== prior.sourceSessionKey ||
          candidate.targetWorldRef !== prior.targetWorldRef
        ) {
          throw new SfProjectCopyError("/source_ea5a410a68b223e23a958800", "世界演化候选只能由 proposed 审核为批准或拒绝。");
        }
        campaignState.worldEvolution[index] = candidate;
      }
      // Approval deliberately stops at a review candidate. World Canon writes
      // still require the normal AdoptionSchema/FIELD_REGISTRY path.
      ttrpg.campaign = campaignState;
      break;
    }
    case "ttrpg.campaign.version-transition.recorded": {
      const ttrpg = requireTtrpgState(state);
      const campaignState = ttrpg.campaign;
      const product = ttrpg.product;
      if (campaignState.activeSessionKey != null)
        throw new SfProjectCopyError("/source_385a9a5fe8fec7c6f48361f6", "版本迁移只能在冻结战役的两场之间记录。");
      const transition = assertTtrpgVersionTransitionV2(payload.transition);
      if (
        transition.updatedSequence !== event.sequence ||
        transition.fromRulePackContentHash !== product.rulePackContentHash ||
        transition.fromCampaignKey !== product.campaignKey ||
        campaignState.versionTransitions.some(
          (item) => item.transitionKey === transition.transitionKey,
        ) ||
        (transition.status === "activated" &&
          (transition.toRulePackContentHash !== product.rulePackContentHash ||
            transition.toCampaignKey !== product.campaignKey))
      ) {
        throw new SfProjectCopyError("/source_db24934c5009b9fd423bde9c", "版本迁移记录与当前冻结内容不一致或试图原地换包。");
      }
      campaignState.versionTransitions.push(transition);
      ttrpg.campaign = campaignState;
      break;
    }
    default:
      throw ((sfErrorP0) => new SfProjectCopyError("/source_2e7ba010bc40efbdbdd8fe66", `[ttrpg] 未登记运行事件：${sfErrorP0}`, {p0: sfErrorP0}))(`${(event.type)}`)
  }
  state.lastSequence = event.sequence
  return state
}
