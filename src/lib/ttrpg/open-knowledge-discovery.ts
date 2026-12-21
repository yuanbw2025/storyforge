import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ttrpgOpenSituationCatalogV1, ttrpgOpenSessionSituationActorAccessV1, ttrpgOpenSessionSituationDiscoveryPolicyV1 } from './open-session-situation-catalog'
import { parseTtrpgOpenSessionSituationReceiptV2, type TtrpgOpenSessionSituationReceipt } from './open-session-situation-contract'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
/** Frozen discovery path; action names alone never grant knowledge. */
import type { ProductRuntimeState } from '../types'
import type { TtrpgRuntimeContentV2 } from './content-version'
import { parseTtrpgRuntimeContentVersionedV1, isTtrpgRuntimeContentV2 } from './content-version'
import { parseTtrpgRuntimeStateV2 } from './open-runtime-contract'
import { evaluateTtrpgPredicateV1 } from './predicate'
import { ttrpgOpenPredicateContextV1 } from './open-rule-plan'
import { hashTtrpgOpenEvidenceFieldsV1 } from './open-knowledge'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { effectTemplate } from './open-content-templates'
import type { TtrpgOpenEffectPlanTemplateV1, TtrpgOpenEffectPrimitiveV1 } from './open-contract'
import * as p from './open-contract-parse'
import { parseTtrpgOpenDiscoveryRequestV1,type TtrpgOpenDiscoveryRequestV1 } from './open-rule-request-contract'
export { parseTtrpgOpenDiscoveryRequestV1,type TtrpgOpenDiscoveryRequestV1 } from './open-rule-request-contract'

/** Shared static guard; recipient binding and actual rule admission remain separate. */
export function ttrpgOpenDiscoveryKnowledgeReferenceMatchesV1(effect: TtrpgOpenEffectPrimitiveV1, evidenceRef: string | undefined) {
  return effect.family !== 'knowledge' || evidenceRef !== undefined && effect.evidenceRef === evidenceRef
}

export interface TtrpgOpenDiscoveryPlanV1 {
  sessionSituation?: TtrpgOpenSessionSituationReceipt
  request: TtrpgOpenDiscoveryRequestV1
  frozenContent: TtrpgRuntimeContentV2
  contentHash: string
  publicFieldsHash: string
  recipientActorKeys: string[]
  actorKey: string
  route: 'existing-action' | 'generic-check'
  ruleKey: string
  effectTemplates: TtrpgOpenEffectPlanTemplateV1[]
}
export function parseTtrpgOpenDiscoveryPlanV1(value: unknown): TtrpgOpenDiscoveryPlanV1 {
  const hasSession = Object.prototype.hasOwnProperty.call(p.object(value, new SfForwardedCopy2("/source_56a55f5fff06bceb762d2c60",'discovery plan')), 'sessionSituation')
  const r = p.record(value, [...(hasSession ? ['sessionSituation'] : []), 'request', 'frozenContent', 'contentHash', 'publicFieldsHash', 'recipientActorKeys', 'actorKey', 'route', 'ruleKey', 'effectTemplates'], new SfForwardedCopy2("/source_56a55f5fff06bceb762d2c60",'discovery plan'))
  const raw = p.object(r.frozenContent, new SfForwardedCopy2("/source_7bc64a152eb8248dba9d7d18",'discovery frozen content')), campaign = p.object(raw.campaign, new SfForwardedCopy2("/source_9781c76be82d4020f617e8f3",'discovery campaign'))
  const sourceWorld = p.object(campaign.sourceWorld, new SfForwardedCopy2("/source_f24ff42a461bf7acad38475c",'discovery world'))
  const frozenContent = parseTtrpgRuntimeContentVersionedV1(raw, p.hash(sourceWorld.contentHash, new SfForwardedCopy2("/source_e85d852e95266d487b1ce088",'discovery world hash')), 2)
  if (!isTtrpgRuntimeContentV2(frozenContent)) p.fail(new SfForwardedCopy("/source_396b57bef5b929c1be4be687",'发现只能使用冻结 open 内容'))
  const sessionSituation = hasSession ? parseTtrpgOpenSessionSituationReceiptV2(r.sessionSituation) : undefined
  const result = { ...(sessionSituation ? { sessionSituation } : {}), request: parseTtrpgOpenDiscoveryRequestV1(r.request), frozenContent,
    contentHash: p.hash(r.contentHash, new SfForwardedCopy2("/source_1f254e97e9a74048c890371f",'discovery content hash')), publicFieldsHash: p.hash(r.publicFieldsHash, new SfForwardedCopy2("/source_ffe6f0aa7d686e7d620ede39",'discovery public fields')),
    recipientActorKeys: p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_90bb33b843c022096e8220db",'discovery recipients'), 1000), actorKey: p.key(r.actorKey, new SfForwardedCopy3("/source_963c186410e7a997efa0f400",'discovery actor')),
    route: p.oneOf(r.route, ['existing-action', 'generic-check'], new SfForwardedCopy2("/source_2937d3b353b4fa59e0b811f9",'discovery route')), ruleKey: p.key(r.ruleKey, new SfForwardedCopy3("/source_30e760d7a26644001fab0c5b",'discovery rule')),
    effectTemplates: p.list(r.effectTemplates, new SfForwardedCopy4("/source_17f315f230069af54dc5e624",'discovery effects'), effectTemplate, 2) }
  const evidence = ttrpgOpenSituationCatalogV1(frozenContent.campaign, { situationReceipts: sessionSituation ? [sessionSituation] : [] }).evidence.get(result.request.evidenceRef)?.evidence
  if (sessionSituation && !sessionSituation.template.evidence.some(e => e.clueRef === result.request.evidenceRef)) p.fail(new SfForwardedCopy("/source_69bc17d4b35f6bf42539bb3a",'发现快照不是本线索实际已采用的定义'))
  if (!evidence || result.recipientActorKeys.some(actor => !frozenContent.campaign.characterTemplates.some(character => character.role === 'player' && character.characterKey === actor))) p.fail(new SfForwardedCopy("/source_fd4784a7c9ed57301f3472f7",'发现引用或接收者不在冻结内容中'))
  if (sessionSituation?.version === 2 && (!sessionSituation.disclosure.authorization.basis.recipientActorKeys.includes(result.actorKey)
    || result.recipientActorKeys.some(actor => !sessionSituation.disclosure.authorization.basis.recipientActorKeys.includes(actor)))) p.fail(new SfForwardedCopy("/source_aeddbd8448eb8b8d08b07a94",'共同局势发现不能扩大本次原接收者范围'))
  const planKeys = [...new Set([evidence.discoveryPolicy.costEffectPlanRef, evidence.discoveryPolicy.failForwardEffectPlanRef].filter((ref): ref is string => ref !== null))]
  if (result.effectTemplates.map(template => template.planKey).sort().join(',') !== planKeys.sort().join(',')
    || result.effectTemplates.some(template => JSON.stringify(template) !== JSON.stringify(frozenContent.campaign.effectPlanTemplates.find(original => original.planKey === template.planKey)))
    || Object.keys(result.request.effectBindings).sort().join(',') !== planKeys.sort().join(',')) p.fail(new SfForwardedCopy("/source_a5a88a8e72d59e2fdbe500f2",'发现代价/失败前进只能来自冻结模板和完整绑定'))
  return result
}
/** Broad audiences without an explicit subset resolve once to the current
 * authorized party. Private audiences never acquire an implicit recipient. */
export function resolveTtrpgOpenDiscoveryRecipientsV1(policy: { allowedAudience: string; recipientActorKeys: string[] },selectedActorKeys: string[]) {
  return policy.recipientActorKeys.length ? policy.recipientActorKeys.filter(key => selectedActorKeys.includes(key))
    : policy.allowedAudience === 'party' || policy.allowedAudience === 'public' ? [...selectedActorKeys] : []
}
export function assertTtrpgOpenDiscoveryPathV1(state: ProductRuntimeState, plan: TtrpgOpenDiscoveryPlanV1) {
  const runtime = parseTtrpgRuntimeStateV2(state.ttrpg), run = runtime?.openRun
  const instance = run?.situations.active.find(instance => instance.situationKey === plan.request.situationKey)
  const catalog = ttrpgOpenSituationCatalogV1(plan.frozenContent.campaign, run)
  const template = instance ? catalog.byKey.get(instance.templateKey) : undefined
  const owner = run?.situationReceipts?.find(r => r.template.templateKey === instance?.templateKey)
  if (stable(owner) !== stable(plan.sessionSituation)) p.fail(new SfForwardedCopy("/source_17726727e7e8e0b93c245ae1",'发现的会话局势快照没有同一真实采用回执'))
  const evidence = template?.evidence.find(evidence => evidence.clueRef === plan.request.evidenceRef)
  const point = template?.interventionPoints.find(point => point.pointKey === plan.request.interventionPointKey)
  if (!runtime?.authorization || !run || !instance || !template || !evidence || !point
    || !ttrpgOpenSessionSituationActorAccessV1(run, template.templateKey, plan.actorKey)
    || (point.visibleTo === 'private' && !point.knownByActorKeys.includes(plan.actorKey))
    || (plan.route === 'existing-action' && !point.suggestedActionKeys.includes(plan.ruleKey))
    || !evidence.discoveryPolicy.paths.some(path => path.interventionPointKey === point.pointKey && path.key === plan.ruleKey
      && path.kind === (plan.route === 'existing-action' ? 'action' : 'generic-check'))) p.fail(new SfForwardedCopy("/source_5c5b3c80e60e78d9f6cea8dd",'知识发现没有本局势、本介入点与真实规则路径'))
  const context = ttrpgOpenPredicateContextV1(state, plan.frozenContent)
  if ((point.requiresPredicate !== null && !evaluateTtrpgPredicateV1(point.requiresPredicate, context))
    || evidence.discoveryPolicy.preconditions.some(predicate => !evaluateTtrpgPredicateV1(predicate, context))) p.fail(new SfForwardedCopy("/source_c15bc1874c28af9765d53860",'知识发现前置条件未满足'))
  const recipients = resolveTtrpgOpenDiscoveryRecipientsV1(ttrpgOpenSessionSituationDiscoveryPolicyV1(owner, evidence.discoveryPolicy),runtime.authorization!.selectedActorKeys)
  if (evidence.discoveryPolicy.allowedAudience !== 'gm-only' && !recipients.length
    || JSON.stringify([...recipients].sort()) !== JSON.stringify([...plan.recipientActorKeys].sort())) p.fail(new SfForwardedCopy("/source_e03ebd7650111993527365a1",'知识发现接收者或授权已经 stale'))
  return { runtime, instance, template, evidence, point }
}
export async function createTtrpgOpenDiscoveryPlanV1(input: {
  state: ProductRuntimeState; content: TtrpgRuntimeContentV2; request: TtrpgOpenDiscoveryRequestV1;
  actorKey: string; route: TtrpgOpenDiscoveryPlanV1['route']; ruleKey: string;
}): Promise<TtrpgOpenDiscoveryPlanV1> {
  const runtime = parseTtrpgRuntimeStateV2(input.state.ttrpg)
  if (!runtime?.authorization) p.fail(new SfForwardedCopy("/source_c73e0c0a1b82937b8e9609bc",'知识发现需要本桌授权'))
  const catalog = ttrpgOpenSituationCatalogV1(input.content.campaign, runtime.openRun)
  const evidence = catalog.evidence.get(input.request.evidenceRef)?.evidence
  const owner = runtime.openRun?.situationReceipts?.find(r => r.template.evidence.some(e => e.clueRef === input.request.evidenceRef))
  if (!evidence) p.fail(new SfForwardedCopy("/source_6be82a4e017376066b18fce8",'没有该冻结 evidence'))
  const plan = parseTtrpgOpenDiscoveryPlanV1({ ...(owner ? { sessionSituation: owner } : {}), request: input.request, frozenContent: input.content,
    contentHash: await hashProductProductionValueV2(input.content), publicFieldsHash: await hashTtrpgOpenEvidenceFieldsV1(catalog.validationView, evidence.clueRef),
    recipientActorKeys: resolveTtrpgOpenDiscoveryRecipientsV1(ttrpgOpenSessionSituationDiscoveryPolicyV1(owner, evidence.discoveryPolicy),runtime.authorization!.selectedActorKeys),
    actorKey: input.actorKey, route: input.route, ruleKey: input.ruleKey,
    effectTemplates: [...new Set([evidence.discoveryPolicy.costEffectPlanRef, evidence.discoveryPolicy.failForwardEffectPlanRef].filter((ref): ref is string => ref !== null))]
      .map(ref => input.content.campaign.effectPlanTemplates.find(template => template.planKey === ref) ?? p.fail(new SfForwardedCopy("/source_61aa2e88acfca7492d7090b8",'发现后果模板不存在'))) })
  assertTtrpgOpenDiscoveryPathV1(input.state, plan)
  return plan
}

/** Exact frozen plan lookup; the actual action path separately checks this snapshot against its session. */
export function ttrpgOpenDiscoveryEvidenceV1(plan: TtrpgOpenDiscoveryPlanV1) {
  return ttrpgOpenSituationCatalogV1(plan.frozenContent.campaign, { situationReceipts: plan.sessionSituation ? [plan.sessionSituation] : [] })
    .evidence.get(plan.request.evidenceRef)?.evidence ?? p.fail(new SfForwardedCopy("/source_6edf799e62791846e91e4c10",'发现计划没有原始线索定义'))
}
