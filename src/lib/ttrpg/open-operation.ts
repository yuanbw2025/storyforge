import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { parseTtrpgOpenPrivateChoiceDisclosureV1,type TtrpgOpenPrivateChoiceDisclosureV1 } from './open-private-choice-contract'
import { parseTtrpgOpenHandoffV1, type TtrpgOpenHandoffV1 } from './open-handoff'
import { parseTtrpgOpenCompanionPreauthorizationV1, type TtrpgOpenCompanionPreauthorizationV1 } from './open-companion-preauthorization'
/** Pure operation journal: only frozen plans, authority decisions and real event references. */
import type { TtrpgRuntimeState } from '../types'
import type { TtrpgMechanicalResultV1 } from './rule-action-mechanical'
import { parseTtrpgMechanicalResultV1 } from './rule-action-mechanical'
import { parseTtrpgOpenRulePlanV1, type TtrpgOpenRulePlanV1 } from './open-rule-plan'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import * as p from './open-contract-parse'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import type { TtrpgOpenModelCallV1 } from './open-model-calls'
import { parseTtrpgOpenSceneScopeV1, type TtrpgOpenSceneScopeV1 } from './open-rule-request-contract'

export const TTRPG_OPEN_POST_OWNER_STEPS = ['pressure', 'situations', 'terminal', 'gates', 'narration', 'handoff'] as const
export type TtrpgOpenOperationStepKindV1 = 'rule' | 'mechanics' | 'effect' | 'knowledge' | 'time' | typeof TTRPG_OPEN_POST_OWNER_STEPS[number]
export interface TtrpgOpenOperationStepV1 { stepKey: string; kind: TtrpgOpenOperationStepKindV1; tickIndex: number | null }
export interface TtrpgOpenOperationApprovalV1 {
  actorKey: string; approverSeatKey: string; viewerKey: string; decision: 'approve' | 'reject'; sourceRef: TtrpgOpenSourceRefV1
}
export interface TtrpgOpenOperationReceiptV1 { stepKey: string; businessRef: TtrpgOpenSourceRefV1; completedRef: TtrpgOpenSourceRefV1 }
export interface TtrpgOpenDiscoveryChoiceV1 {
  templateKey: string; alternativeKey: string; selectionRef: TtrpgOpenSourceRefV1
}
export interface TtrpgOpenOperationV1 {
  settlementOrder?: 'per-world-turn-v1'
  privateChoiceDisclosures?: TtrpgOpenPrivateChoiceDisclosureV1[]
  operationKey: string
  rootCommandId: string
  inputHash: string
  planHash: string
  riskHash: string
  authorizationEpochKey: string
  startedRef: TtrpgOpenSourceRefV1
  status: 'awaiting-approval' | 'executing' | 'rejected' | 'stale' | 'completed'
  plan: TtrpgOpenRulePlanV1
  plannedSteps: TtrpgOpenOperationStepV1[]
  approvals: TtrpgOpenOperationApprovalV1[]
  handoff?: TtrpgOpenHandoffV1
  preauthorization?: TtrpgOpenCompanionPreauthorizationV1
  businessRefs: Array<{ stepKey: string; sourceRef: TtrpgOpenSourceRefV1 }>
  receipts: TtrpgOpenOperationReceiptV1[]
  completedRef: TtrpgOpenSourceRefV1 | null
  pendingChoice: { templateKey: string; selectedAlternativeKey: string | null; selectionRef: TtrpgOpenSourceRefV1 | null } | null
  pressureTurnConditions?: Array<{ tickIndex: number; worldTurn: number; sourceRef: TtrpgOpenSourceRefV1; conditions: TtrpgRuntimeState['product']['conditions'] }>
  discoveryChoices?: TtrpgOpenDiscoveryChoiceV1[]
  intentEvidence?: {
    routingVersion?: 2
    sceneScope?: TtrpgOpenSceneScopeV1
    clarificationRef?: { sourceRef: TtrpgOpenSourceRefV1; clarificationHash: string }
    sourceRef: TtrpgOpenSourceRefV1; candidateHash: string; runContractHash: string; inputManifestHash: string; rawResponseHash: string
    hostingDelegationRef?: TtrpgOpenSourceRefV1
  }
  inheritance?: {
    taskKey: string; ancestorSessionKey: string; ancestorOperationKey: string
    coveredStepKeys: string[]; ruleCauseRef: TtrpgOpenSourceRefV1; originalRuleRef: TtrpgOpenSourceRefV1
    selectedAlternativeKey: string | null
    discoveryChoices?: Array<{ templateKey: string; alternativeKey: string }>
  }
}
export interface TtrpgOpenRuleReceiptV1 {
  operationKey: string; sourceRef: TtrpgOpenSourceRefV1; frozenPlanHash: string; result: TtrpgMechanicalResultV1
  inheritedFrom?: { originalSourceRef: TtrpgOpenSourceRefV1 }
}
export function assertTtrpgOpenOperationIntentCallV1(operation: TtrpgOpenOperationV1, calls: readonly TtrpgOpenModelCallV1[]): void {
  const evidence = operation.intentEvidence
  if (!evidence) return
  if (!calls.some(call => call.status === 'succeeded' && !call.intentRejection && call.actorKey === operation.plan.request.actorKey
    && call.authorizationEpochKey === operation.authorizationEpochKey && call.runContractHash === evidence.runContractHash
    && call.inputManifestHash === evidence.inputManifestHash && call.responseArtifactHash === evidence.rawResponseHash
    && (!evidence.hostingDelegationRef || call.skillId === 'prose.ttrpg-open-companion' && JSON.stringify(call.hostingDelegationRef) === JSON.stringify(evidence.hostingDelegationRef))
    && call.terminalRef?.sessionKey === evidence.sourceRef.sessionKey && call.terminalRef.sequence === evidence.sourceRef.sequence)) {
    p.fail(new SfForwardedCopy("/source_83a7b041594fbbab06f26f8a",'意图候选没有同角色/窗口/原始响应的真实终态请求'))
  }
  const call = calls.find(c => c.runContractHash === evidence.runContractHash)
  const records = call?.intentClarifications ?? [],record = records[records.length - 1]
  if ((evidence.routingVersion ?? 1) !== (record?.version ?? call?.intentRoutingVersion ?? 1)) p.fail(new SfForwardedCopy("/source_eeddb2ec7fb4bba860b3f705",'行动识别版本必须来自原冻结请求或最新明确补充'))
  if (record || evidence.clarificationRef) {
    if (!record?.request || !evidence.clarificationRef || record.candidateHash !== evidence.candidateHash
      || record.clarificationHash !== evidence.clarificationRef.clarificationHash
      || stable(record.sourceRef) !== stable(evidence.clarificationRef.sourceRef)
      || stable(record.sceneScope ?? null) !== stable(evidence.sceneScope ?? null)
      || stable(record.request) !== stable(operation.plan.request)) p.fail(new SfForwardedCopy("/source_0896e9ba3ad38d97c02fe504",'行动必须使用明确确认的原人工澄清和完整规则绑定'))
  }
}
export function ttrpgOpenOperationStepsV1(plan: TtrpgOpenRulePlanV1,settlementOrder?: TtrpgOpenOperationV1['settlementOrder']): TtrpgOpenOperationStepV1[] {
  return [
    { stepKey: 'rule', kind: 'rule', tickIndex: null },
    { stepKey: 'mechanics', kind: 'mechanics', tickIndex: null },
    ...(plan.effectTemplates.length ? [{ stepKey: 'effect', kind: 'effect' as const, tickIndex: null }] : []),
    ...(plan.discoveryPlan ? [{ stepKey: 'knowledge', kind: 'knowledge' as const, tickIndex: null }] : []),
    ...Array.from({ length: plan.timeCostWorldTurns }, (_, index) => [
      { stepKey: `time.${index + 1}`, kind: 'time' as const, tickIndex: index + 1 },
      ...(settlementOrder ? ['pressure','situations'].map(kind => ({ stepKey: `${kind}.${index + 1}`,kind: kind as 'pressure' | 'situations',tickIndex: index + 1 })) : []),
    ]).flat(),
    ...TTRPG_OPEN_POST_OWNER_STEPS.filter(kind => !settlementOrder || !['pressure','situations'].includes(kind)).map(kind => ({ stepKey: kind, kind, tickIndex: null })),
  ]
}
export function parseTtrpgOpenOperationV1(value: unknown, sessionKey?: string): TtrpgOpenOperationV1 {
  const hasOrder = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value,'settlementOrder')
  const hasPrivateChoices = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value,'privateChoiceDisclosures')
  const hasInheritance = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'inheritance')
  const hasPressureTurns = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'pressureTurnConditions')
  const hasDiscoveryChoices = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'discoveryChoices')
  const hasHandoff = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'handoff')
  const hasPreauthorization = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'preauthorization')
  const hasIntentEvidence = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'intentEvidence')
  const r = p.record(value, ['operationKey', 'rootCommandId', 'inputHash', 'planHash', 'riskHash', 'authorizationEpochKey',
    'startedRef', 'status', 'plan', ...(hasOrder ? ['settlementOrder'] : []), 'plannedSteps', 'approvals', 'businessRefs', 'receipts', 'completedRef', 'pendingChoice', ...(hasPrivateChoices ? ['privateChoiceDisclosures'] : []),
    ...(hasHandoff ? ['handoff'] : []), ...(hasPreauthorization ? ['preauthorization'] : []), ...(hasInheritance ? ['inheritance'] : []), ...(hasIntentEvidence ? ['intentEvidence'] : []), ...(hasDiscoveryChoices ? ['discoveryChoices'] : []), ...(hasPressureTurns ? ['pressureTurnConditions'] : [])], 'operation')
  const plan = parseTtrpgOpenRulePlanV1(r.plan)
  const settlementOrder = hasOrder ? p.literal(r.settlementOrder,'per-world-turn-v1',new SfForwardedCopy2("/source_63148a97d950a8e3a87c1e30",'settlement order')) as 'per-world-turn-v1' : undefined
  if (settlementOrder && plan.timeCostWorldTurns < 2) p.fail(new SfForwardedCopy("/source_23049d2548e826071119e17b",'逐轮结算版本只用于多轮行动'))
  const startedRef = parseTtrpgOpenSourceRefV1(r.startedRef)
  const privateChoiceDisclosures = hasPrivateChoices ? p.list(r.privateChoiceDisclosures,new SfForwardedCopy4("/source_8025c940b70f27066494bcbf",'private choice disclosures'),parseTtrpgOpenPrivateChoiceDisclosureV1,100,0) : undefined
  if (privateChoiceDisclosures?.some((d,index) => d.body.planHash !== r.planHash || d.body.riskHash !== r.riskHash || d.body.authorizationEpochKey !== r.authorizationEpochKey
    || d.body.actorKey !== plan.request.actorKey || d.sourceRef.sessionKey !== startedRef.sessionKey || d.sourceRef.sequence <= startedRef.sequence
    || d.body.ruleSourceRef.sessionKey !== startedRef.sessionKey || d.body.ruleSourceRef.sequence >= d.sourceRef.sequence
    || index > 0 && d.sourceRef.sequence <= privateChoiceDisclosures[index - 1].sourceRef.sequence)) p.fail(new SfForwardedCopy("/source_e14c448ea2090f36452276da",'保密告知必须引用本操作的实际有序裁定与来源'))

  const intentEvidence = hasIntentEvidence ? (() => {
    const hasDelegation = Object.prototype.hasOwnProperty.call(p.object(r.intentEvidence,new SfForwardedCopy2("/source_4768770f18d295433d803ee6",'intent evidence')),'hostingDelegationRef')
    const hasClarification = Object.prototype.hasOwnProperty.call(r.intentEvidence,'clarificationRef')
    const hasSceneScope = Object.prototype.hasOwnProperty.call(r.intentEvidence,'sceneScope')
    const hasRouting = Object.prototype.hasOwnProperty.call(r.intentEvidence,'routingVersion')
    const e = p.record(r.intentEvidence, ['sourceRef', 'candidateHash', 'runContractHash', 'inputManifestHash', 'rawResponseHash',...(hasDelegation ? ['hostingDelegationRef'] : []),...(hasClarification ? ['clarificationRef'] : []),...(hasSceneScope ? ['sceneScope'] : []),...(hasRouting ? ['routingVersion'] : [])], new SfForwardedCopy2("/source_4768770f18d295433d803ee6",'intent evidence'))
    const routingVersion = hasRouting ? p.literal(e.routingVersion,2,new SfForwardedCopy2("/source_405e7346a20a956de256d59e",'intent routing version')) : undefined
    const sourceRef = parseTtrpgOpenSourceRefV1(e.sourceRef)
    const sceneScope = hasSceneScope ? parseTtrpgOpenSceneScopeV1(e.sceneScope) : undefined
    if (sceneScope && (plan.request.route !== 'existing-action' || plan.request.targetKey !== null
      || plan.rulePack.actions.find(a => a.key === plan.request.ruleKey)?.target !== 'scene')) p.fail(new SfForwardedCopy("/source_adaf39b9f55f639719bb49e4",'场景范围必须绑定冻结的当前场景行动'))
    const hostingDelegationRef = hasDelegation ? parseTtrpgOpenSourceRefV1(e.hostingDelegationRef) : undefined
    const clarificationRef = hasClarification ? (() => {
      const c = p.record(e.clarificationRef,['sourceRef','clarificationHash'],new SfForwardedCopy2("/source_ddb9381690cd0c3e8e47fb59",'clarified intent source')),ref = parseTtrpgOpenSourceRefV1(c.sourceRef)
      if (hostingDelegationRef || ref.sessionKey !== sourceRef.sessionKey || ref.sequence <= sourceRef.sequence || ref.sequence >= startedRef.sequence) p.fail(new SfForwardedCopy("/source_28ce7f6478b7ccb7c6dc2bd0",'人工澄清必须先于真实行动，且不能冒充自动提案'))
      return { sourceRef: ref,clarificationHash: p.hash(c.clarificationHash,new SfForwardedCopy2("/source_371557227644d549374d592b",'human clarification hash')) }
    })() : undefined
    if (hostingDelegationRef && (plan.request.controllerMode !== 'ai' || hostingDelegationRef.sessionKey !== sourceRef.sessionKey
      || hostingDelegationRef.sequence >= sourceRef.sequence)) p.fail(new SfForwardedCopy("/source_9a025361e09bf79b1cbad11d",'队友系统提案必须绑定真实先前委托，不能冒充真人意图'))
    if (hasInheritance || sourceRef.sessionKey !== startedRef.sessionKey || sourceRef.sequence >= startedRef.sequence) {
      p.fail(new SfForwardedCopy("/source_22a2861ba83197873fe8fd90",'当前意图候选必须引用本团局已提交响应；继承操作保留祖先原证据'))
    }
    return { ...(routingVersion ? { routingVersion } : {}),...(hostingDelegationRef ? { hostingDelegationRef } : {}),...(clarificationRef ? { clarificationRef } : {}),...(sceneScope ? { sceneScope } : {}),sourceRef, candidateHash: p.hash(e.candidateHash, new SfForwardedCopy2("/source_2ea03fd7de2e014f7a2ac8aa",'candidate hash')), runContractHash: p.hash(e.runContractHash, new SfForwardedCopy2("/source_7293e7c5d6e323f1ccca9552",'intent run')),
      inputManifestHash: p.hash(e.inputManifestHash, new SfForwardedCopy2("/source_6b04d98374d843ed1cae227d",'intent input')), rawResponseHash: p.hash(e.rawResponseHash, new SfForwardedCopy2("/source_5b3ae6f68caef957f3279ae5",'intent raw response')) }
  })() : undefined
  const inheritance = hasInheritance ? (() => {
    const hasChoices = Object.prototype.hasOwnProperty.call(p.object(r.inheritance, 'inheritance'), 'discoveryChoices')
    const i = p.record(r.inheritance, ['taskKey', 'ancestorSessionKey', 'ancestorOperationKey', 'coveredStepKeys',
      'ruleCauseRef', 'originalRuleRef', 'selectedAlternativeKey', ...(hasChoices ? ['discoveryChoices'] : [])], new SfForwardedCopy2("/source_f444838df76882580387a90e",'operation inheritance'))
    const coveredStepKeys = p.keys(i.coveredStepKeys, new SfForwardedCopy4("/source_060e40bca9f043f257179bd3",'covered business steps'), 100, 1)
    const full = ttrpgOpenOperationStepsV1(plan,settlementOrder)
    const ruleCauseRef = parseTtrpgOpenSourceRefV1(i.ruleCauseRef), originalRuleRef = parseTtrpgOpenSourceRefV1(i.originalRuleRef)
    if (coveredStepKeys.length > full.length || coveredStepKeys.some((key, index) => key !== full[index].stepKey)
      || ruleCauseRef.sessionKey !== startedRef.sessionKey || ruleCauseRef.sequence >= startedRef.sequence
      || originalRuleRef.sessionKey === startedRef.sessionKey) p.fail(new SfForwardedCopy("/source_4974558f4d01c553e53b0e3c",'继承必须覆盖真实业务前缀并引用本地继承回执'))
    const discoveryChoices = hasChoices ? p.list(i.discoveryChoices, new SfForwardedCopy4("/source_edf978e7b1a3c7180fb158db",'inherited discovery choices'), value => {
      const c = p.record(value, ['templateKey', 'alternativeKey'], new SfForwardedCopy2("/source_0897be9e9a77b049a58d219c",'inherited discovery choice'))
      const templateKey = p.key(c.templateKey, new SfForwardedCopy3("/source_1a7e6ea405c0cfe61d802796",'discovery choice template')), alternativeKey = p.key(c.alternativeKey, new SfForwardedCopy3("/source_c11ddf297ed9a7e85594f8c9",'discovery alternative'))
      if (!plan.discoveryPlan?.effectTemplates.find(template => template.planKey === templateKey)?.alternatives.some(a => a.alternativeKey === alternativeKey)) p.fail(new SfForwardedCopy("/source_22615fb827f625e01dc9b66a",'继承发现选择不属于冻结选项'))
      return { templateKey, alternativeKey }
    }, 2, 1) : undefined
    if (discoveryChoices && new Set(discoveryChoices.map(c => c.templateKey)).size !== discoveryChoices.length) p.fail(new SfForwardedCopy("/source_8f6d73b92ce3c2602c33bd27",'继承发现选择重复'))
    return { taskKey: p.key(i.taskKey, new SfForwardedCopy3("/source_bf244794a79dd205e941398d",'inherit task')), ancestorSessionKey: p.key(i.ancestorSessionKey, new SfForwardedCopy3("/source_61ac2c3825d4e0bd233c5ec1",'inherit ancestor')),
      ancestorOperationKey: p.key(i.ancestorOperationKey, new SfForwardedCopy3("/source_4a88c6215f8111699840d00d",'ancestor operation')), coveredStepKeys, ruleCauseRef, originalRuleRef,
      selectedAlternativeKey: p.nullable(i.selectedAlternativeKey, p.key, new SfForwardedCopy4("/source_a3110ab8e5984e07eb89b720",'inherited alternative')), ...(discoveryChoices ? { discoveryChoices } : {}) }
  })() : undefined
  const preauthorization = hasPreauthorization ? parseTtrpgOpenCompanionPreauthorizationV1(r.preauthorization) : undefined
  if (preauthorization && (!intentEvidence || preauthorization.candidateHash !== intentEvidence.candidateHash || plan.request.controllerMode !== 'ai' || preauthorization.sourceRef.sessionKey !== startedRef.sessionKey || preauthorization.sourceRef.sequence <= startedRef.sequence || preauthorization.authorizationRef.sessionKey !== startedRef.sessionKey || preauthorization.authorizationRef.sequence >= startedRef.sequence || plan.requiredApprovals.length !== 1 || plan.requiredApprovals[0].actorKey !== plan.request.actorKey)) p.fail(new SfForwardedCopy("/source_f904b66da5a7c55e779aa62e",'预授权必须绑定实际 AI 候选、原真人同意及当前系统准入事件'))
  const status = p.oneOf(r.status, ['awaiting-approval', 'executing', 'rejected', 'stale', 'completed'], new SfForwardedCopy2("/source_7632fa14decede3ef0881cbe",'operation status'))
  const completedRef = r.completedRef === null ? null : parseTtrpgOpenSourceRefV1(r.completedRef)
  const pendingChoice = r.pendingChoice === null ? null : (() => {
    const c = p.record(r.pendingChoice, ['templateKey', 'selectedAlternativeKey', 'selectionRef'], new SfForwardedCopy2("/source_37648cf3d1a9829d1e16d04c",'pending effect choice'))
    const templateKey = p.key(c.templateKey, new SfForwardedCopy3("/source_09df367d0089fdf24621bc26",'choice template'))
    const template = plan.effectTemplates.find(template => template.planKey === templateKey)
    const selectedAlternativeKey = p.nullable(c.selectedAlternativeKey, p.key, new SfForwardedCopy4("/source_b052229ee585c3771fed5c90",'selected alternative'))
    const selectionRef = c.selectionRef === null ? null : parseTtrpgOpenSourceRefV1(c.selectionRef)
    if (!template?.alternatives.length || (selectedAlternativeKey === null) !== (selectionRef === null)
      || (selectedAlternativeKey !== null && !template.alternatives.some(alternative => alternative.alternativeKey === selectedAlternativeKey))) p.fail(new SfForwardedCopy("/source_353d2e4e116f9c7f12a098a3",'待选后果不属于冻结选项'))
    return { templateKey, selectedAlternativeKey, selectionRef }
  })()
  const discoveryChoices = hasDiscoveryChoices ? p.list(r.discoveryChoices, new SfForwardedCopy4("/source_b72d7df8351c16265550e2ec",'discovery choices'), value => {
    const c = p.record(value, ['templateKey', 'alternativeKey', 'selectionRef'], new SfForwardedCopy2("/source_b624f93462304e77c30567db",'discovery choice'))
    const templateKey = p.key(c.templateKey, new SfForwardedCopy3("/source_1a7e6ea405c0cfe61d802796",'discovery choice template')), alternativeKey = p.key(c.alternativeKey, new SfForwardedCopy3("/source_c11ddf297ed9a7e85594f8c9",'discovery alternative'))
    if (!plan.discoveryPlan?.effectTemplates.find(template => template.planKey === templateKey)?.alternatives.some(a => a.alternativeKey === alternativeKey)) p.fail(new SfForwardedCopy("/source_c288e33257cb8079492dc399",'发现选择不属于冻结选项'))
    return { templateKey, alternativeKey, selectionRef: parseTtrpgOpenSourceRefV1(c.selectionRef) }
  }, 2, 1) : undefined
  if (discoveryChoices && new Set(discoveryChoices.map(c => c.templateKey)).size !== discoveryChoices.length) p.fail(new SfForwardedCopy("/source_72990089b2df82dd2fa4fb3c",'发现选择重复'))
  const pressureTurnConditions = hasPressureTurns ? p.list(r.pressureTurnConditions, new SfForwardedCopy4("/source_496e43053837dceaef0fae1d",'pressure turn conditions'), value => {
    const t = p.record(value, ['tickIndex', 'worldTurn', 'sourceRef', 'conditions'], new SfForwardedCopy2("/source_f2debd96ab51417348705d3f",'pressure turn basis'))
    const conditions = Object.fromEntries(Object.entries(p.object(t.conditions, new SfForwardedCopy2("/source_49425a78a4d066b14b2decc9",'pressure conditions'))).map(([actor, raw]) => [p.key(actor, new SfForwardedCopy3("/source_600b88ab64325a7e80932247",'condition actor')), p.list(raw, new SfForwardedCopy4("/source_49f5a05b989c97c94d3f5d0c",'condition list'), value => {
      const c = p.record(value, ['conditionKey', 'stacks', 'duration'], new SfForwardedCopy2("/source_7f2f3a99f6ae33588873523c",'pressure condition'))
      return { conditionKey: p.key(c.conditionKey, new SfForwardedCopy3("/source_a88df5f71913b7301f5f0be9",'condition key')), stacks: p.integer(c.stacks, new SfForwardedCopy2("/source_8bac835fea7120e06793020a",'condition stacks'), 1, 1000), duration: p.nullable(c.duration, (v, l) => p.integer(v, l, 1, 1000000), new SfForwardedCopy4("/source_cd2a405f0fdffed77646a5d6",'condition duration')) }
    }, 1000)]))
    return { tickIndex: p.integer(t.tickIndex, new SfForwardedCopy2("/source_a8d9b0539493f12a6e11990c",'pressure tick index'), 1, plan.timeCostWorldTurns), worldTurn: p.integer(t.worldTurn, new SfForwardedCopy2("/source_1d22540079f2722d7c244dbc",'pressure world turn')), sourceRef: parseTtrpgOpenSourceRefV1(t.sourceRef), conditions }
  }, 10, 1) : undefined
  if (pressureTurnConditions && (new Set(pressureTurnConditions.map(t => t.tickIndex)).size !== pressureTurnConditions.length || pressureTurnConditions.some((t, i) => i && t.tickIndex <= pressureTurnConditions[i - 1].tickIndex))) p.fail(new SfForwardedCopy("/source_fd1609d90b63344b13d6cd8e",'压力轮次依据必须按实际耗时有序且唯一'))
  const plannedSteps = p.list(r.plannedSteps, 'plannedSteps', value => {
    const s = p.record(value, ['stepKey', 'kind', 'tickIndex'], new SfForwardedCopy2("/source_049e81d81491fdc088031656",'planned step'))
    return { stepKey: p.key(s.stepKey, 'stepKey'), kind: p.oneOf(s.kind, ['rule', 'mechanics', 'effect', 'knowledge', 'time', ...TTRPG_OPEN_POST_OWNER_STEPS], new SfForwardedCopy2("/source_10e122eaedff335854260747",'step kind')),
      tickIndex: p.nullable(s.tickIndex, (v, l) => p.integer(v, l, 1, 10), new SfForwardedCopy4("/source_b27fc77f8819f0dcc64fb822",'tick index')) }
  }, 4096, inheritance ? 0 : 1)
  if (JSON.stringify(plannedSteps) !== JSON.stringify(ttrpgOpenOperationStepsV1(plan,settlementOrder).slice(inheritance?.coveredStepKeys.length ?? 0))) p.fail(new SfForwardedCopy("/source_4ae0e270252115735832d29c",'冻结操作步骤不一致'))
  const approvals = p.list(r.approvals, 'approvals', value => {
    const a = p.record(value, ['actorKey', 'approverSeatKey', 'viewerKey', 'decision', 'sourceRef'], 'approval')
    return { actorKey: p.key(a.actorKey, new SfForwardedCopy3("/source_a88461acc0bce5f52cd7f11a",'approval actor')), approverSeatKey: p.key(a.approverSeatKey, new SfForwardedCopy3("/source_349d52212bf8146839ec2f15",'approver seat')),
      viewerKey: p.key(a.viewerKey, 'viewerKey'), decision: p.oneOf(a.decision, ['approve', 'reject'], 'decision'), sourceRef: parseTtrpgOpenSourceRefV1(a.sourceRef) }
  }, 1000)
  const businessRefs = p.list(r.businessRefs, 'businessRefs', value => {
    const b = p.record(value, ['stepKey', 'sourceRef'], new SfForwardedCopy2("/source_3edc406c058b37e87dc2e90f",'business ref'))
    return { stepKey: p.key(b.stepKey, 'stepKey'), sourceRef: parseTtrpgOpenSourceRefV1(b.sourceRef) }
  }, 4096)
  const receipts = p.list(r.receipts, 'receipts', value => {
    const s = p.record(value, ['stepKey', 'businessRef', 'completedRef'], new SfForwardedCopy2("/source_e0ba769deb7e4e02c3c2f237",'step receipt'))
    return { stepKey: p.key(s.stepKey, 'stepKey'), businessRef: parseTtrpgOpenSourceRefV1(s.businessRef), completedRef: parseTtrpgOpenSourceRefV1(s.completedRef) }
  }, 4096)
  if (pressureTurnConditions?.some(t => t.sourceRef.sessionKey === startedRef.sessionKey
    ? t.sourceRef.sequence <= startedRef.sequence || !businessRefs.some(b => b.stepKey === `time.${t.tickIndex}` && b.sourceRef.sequence === t.sourceRef.sequence)
    : !inheritance?.coveredStepKeys.includes(`time.${t.tickIndex}`))) p.fail(new SfForwardedCopy("/source_033567da8afda3199f145053",'压力轮次依据必须引用实际本地或继承耗时事件'))
  if (new Set(approvals.map(a => a.actorKey)).size !== approvals.length || new Set(businessRefs.map(b => b.stepKey)).size !== businessRefs.length
    || new Set(receipts.map(s => s.stepKey)).size !== receipts.length
    || (sessionKey !== undefined && startedRef.sessionKey !== sessionKey)
    || [...approvals.map(a => a.sourceRef), ...businessRefs.map(b => b.sourceRef), ...receipts.flatMap(s => [s.businessRef, s.completedRef]), ...(completedRef ? [completedRef] : []), ...(pendingChoice?.selectionRef ? [pendingChoice.selectionRef] : []), ...(discoveryChoices?.map(c => c.selectionRef) ?? [])]
      .some(ref => ref.sessionKey !== startedRef.sessionKey || ref.sequence <= startedRef.sequence)
    || businessRefs.some(b => !plannedSteps.some(s => s.stepKey === b.stepKey))
    || receipts.some(s => !businessRefs.some(b => b.stepKey === s.stepKey && b.sourceRef.sequence === s.businessRef.sequence)
      || s.completedRef.sequence <= s.businessRef.sequence)
    || ((status === 'completed') !== (completedRef !== null))) p.fail(new SfForwardedCopy("/source_6e5df84141bf29ed3bd14e65",'operation 回执/来源/终态不一致'))
  if (receipts.some((receipt, index) => receipt.stepKey !== plannedSteps[index]?.stepKey)) p.fail(new SfForwardedCopy("/source_4826f59c6b0a2e6701d240d8",'步骤回执必须按冻结顺序完成'))
  if (businessRefs.some((business, index) => business.stepKey !== plannedSteps[index]?.stepKey
      || (index > 0 && business.sourceRef.sequence <= receipts[index - 1]?.completedRef.sequence))
    || businessRefs.length < receipts.length || businessRefs.length > receipts.length + 1
    || approvals.some(approval => !plan.requiredApprovals.some(required => required.actorKey === approval.actorKey && required.allowedSeatKeys.includes(approval.approverSeatKey)))
    || (['executing', 'completed'].includes(status) && !preauthorization && !plan.requiredApprovals.every(required => approvals.some(approval => approval.actorKey === required.actorKey && approval.decision === 'approve')))
    || (status === 'rejected' && !approvals.some(approval => approval.decision === 'reject'))
    || (['awaiting-approval', 'rejected', 'stale'].includes(status) && (businessRefs.length > 0 || pendingChoice !== null || Boolean(discoveryChoices)))
    || (completedRef !== null && (receipts.length !== plannedSteps.length
      || completedRef.sequence <= (receipts[receipts.length - 1]?.completedRef.sequence ?? startedRef.sequence)))) p.fail(new SfForwardedCopy("/source_54f4e8d38fdf0760944d2444",'操作状态与批准/有序业务证据不一致'))
  const handoff = hasHandoff ? parseTtrpgOpenHandoffV1(r.handoff) : undefined
  if (handoff && (handoff.sourceRef.sessionKey !== startedRef.sessionKey || !businessRefs.some(b => b.stepKey === 'handoff' && b.sourceRef.sequence === handoff.sourceRef.sequence))) p.fail(new SfForwardedCopy("/source_ede9aa5fef67a9ded60c91fd",'交接必须引用本操作真实有序业务事件'))
  return { operationKey: p.key(r.operationKey, 'operationKey'), rootCommandId: p.key(r.rootCommandId, 'rootCommandId'),
    inputHash: p.hash(r.inputHash, 'inputHash'), planHash: p.hash(r.planHash, 'planHash'), riskHash: p.hash(r.riskHash, 'riskHash'),
    ...(settlementOrder ? { settlementOrder } : {}), authorizationEpochKey: p.key(r.authorizationEpochKey, 'epochKey'), startedRef, status, plan, plannedSteps,
    approvals, businessRefs, receipts, completedRef, pendingChoice, ...(hasPrivateChoices ? { privateChoiceDisclosures } : {}), ...(handoff ? { handoff } : {}), ...(preauthorization ? { preauthorization } : {}), ...(inheritance ? { inheritance } : {}), ...(intentEvidence ? { intentEvidence } : {}), ...(discoveryChoices ? { discoveryChoices } : {}), ...(pressureTurnConditions ? { pressureTurnConditions } : {}) }
}
export function parseTtrpgOpenRuleReceiptV1(value: unknown): TtrpgOpenRuleReceiptV1 {
  const hasInheritance = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'inheritedFrom')
  const r = p.record(value, ['operationKey', 'sourceRef', 'frozenPlanHash', 'result', ...(hasInheritance ? ['inheritedFrom'] : [])], new SfForwardedCopy2("/source_461cc52e177753890af81c14",'rule receipt'))
  const sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef)
  const inheritedFrom = hasInheritance ? (() => {
    const i = p.record(r.inheritedFrom, ['originalSourceRef'], new SfForwardedCopy2("/source_22e63b0d4b5b8c0b8e630851",'rule origin'))
    const originalSourceRef = parseTtrpgOpenSourceRefV1(i.originalSourceRef)
    if (originalSourceRef.sessionKey === sourceRef.sessionKey) p.fail(new SfForwardedCopy("/source_6905df8cbdf75e95ac59a822",'继承裁定必须保留祖先随机来源'))
    return { originalSourceRef }
  })() : undefined
  return { operationKey: p.key(r.operationKey, 'operationKey'), sourceRef,
    frozenPlanHash: p.hash(r.frozenPlanHash, 'frozenPlanHash'), result: parseTtrpgMechanicalResultV1(r.result),
    ...(inheritedFrom ? { inheritedFrom } : {}) }
}
export function ttrpgOpenOperationRuleCauseV1(operation: TtrpgOpenOperationV1): TtrpgOpenSourceRefV1 | null {
  return operation.businessRefs.find(ref => ref.stepKey === 'rule')?.sourceRef ?? operation.inheritance?.ruleCauseRef ?? null
}
export function nextTtrpgOpenOperationStepV1(operation: TtrpgOpenOperationV1): TtrpgOpenOperationStepV1 | null {
  return operation.plannedSteps[operation.receipts.length] ?? null
}
