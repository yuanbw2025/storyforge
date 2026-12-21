import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** Pure request shapes shared by frozen rule plans and durable clarification records. */
import * as p from './open-contract-parse'
import type { RuleActionDefinitionV1 } from '../types'

export interface TtrpgOpenSceneScopeV1 { kind: 'current-scene'; locationRef: string }
export function parseTtrpgOpenSceneScopeV1(value: unknown): TtrpgOpenSceneScopeV1 {
  const r = p.record(value,['kind','locationRef'],new SfForwardedCopy2("/source_d3e548f43ec73cace84e5646",'intent scene scope'))
  return { kind: p.literal(r.kind,'current-scene',new SfForwardedCopy2("/source_201b87aa7440870d05954d18",'scene scope kind')),locationRef: p.key(r.locationRef,new SfForwardedCopy3("/source_5e211d879d232b02e5f1b08e",'scene location')) }
}
/** Preserve semantic scope separately from the kernel's null scene target. */
export function resolveTtrpgOpenIntentTargetV1(input: {
  route: 'existing-action' | 'generic-check'; actionTarget?: RuleActionDefinitionV1['target']
  actorKey: string; targetRefs: readonly string[]; currentLocationRef: string | null
}): { targetKey: string | null; sceneScope?: TtrpgOpenSceneScopeV1 } {
  if (input.targetRefs.length > 1) p.fail(new SfForwardedCopy("/source_54914b5a371442c6c767f84b",'当前裁定需要单个明确目标，不能静默丢弃其他目标'))
  if (input.route === 'existing-action' && input.actionTarget === 'scene') {
    if (!input.targetRefs.length) return { targetKey: null }
    if (!input.currentLocationRef || input.targetRefs[0] !== input.currentLocationRef) p.fail(new SfForwardedCopy("/source_895834d742953c8f88fd59ed",'场景行动只能指向行动者的当前场景，请明确澄清目标'))
    return { targetKey: null,sceneScope: { kind: 'current-scene',locationRef: input.currentLocationRef } }
  }
  if (input.route === 'existing-action' && input.actionTarget === 'self') {
    if (input.targetRefs.length) p.fail(new SfForwardedCopy("/source_fe7f157e0807fd4a1742127a",'自身行动不能替换为其他目标，请明确澄清目标'))
    return { targetKey: input.actorKey }
  }
  return { targetKey: input.targetRefs[0] ?? null }
}

/** V2 may explicitly identify the acting character; V1's empty implicit self stays frozen. */
export function resolveTtrpgOpenIntentTargetV2(input: Parameters<typeof resolveTtrpgOpenIntentTargetV1>[0]): ReturnType<typeof resolveTtrpgOpenIntentTargetV1> {
  const ownSelf = input.route === 'existing-action' && input.actionTarget === 'self'
    && input.targetRefs.length === 1 && input.targetRefs[0] === input.actorKey
  return resolveTtrpgOpenIntentTargetV1(ownSelf ? { ...input,targetRefs: [] } : input)
}

export interface TtrpgOpenDiscoveryRequestV1 {
  situationKey: string; evidenceRef: string; interventionPointKey: string
  effectBindings: Record<string, Record<string, string | null>>
}
export interface TtrpgOpenRuleRequestV1 {
  route: 'existing-action' | 'generic-check'
  interactionKey?: string
  ruleKey: string
  actorKey: string
  targetKey: string | null
  controllerMode: 'human' | 'ai'
  effectBindings: Record<string, Record<string, string | null>>
  discovery?: TtrpgOpenDiscoveryRequestV1
}
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_2d84faa85650ef680b21c05f", `[ttrpg-open-rule-plan] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }

export function parseTtrpgOpenDiscoveryRequestV1(value: unknown): TtrpgOpenDiscoveryRequestV1 {
  const r = p.record(value, ['situationKey', 'evidenceRef', 'interventionPointKey', 'effectBindings'], new SfForwardedCopy2("/source_80b473777b17274146acaf59",'discovery request'))
  const bindings = p.object(r.effectBindings, new SfForwardedCopy2("/source_625f0761699ed3ade03e05d0",'discovery bindings'))
  if (Object.keys(bindings).length > 2) p.fail(new SfForwardedCopy("/source_6d8efd14c624c8323e5384c9",'发现最多绑定冻结代价与失败前进计划'))
  return { situationKey: p.key(r.situationKey, new SfForwardedCopy3("/source_0958b66d464d8dd44a54c2ae",'discovery situation')), evidenceRef: p.key(r.evidenceRef, new SfForwardedCopy3("/source_ba445e56f4e9c10a9bcf00d7",'discovery evidence')),
    interventionPointKey: p.key(r.interventionPointKey, new SfForwardedCopy3("/source_29dffb76f5262741e4b9fddb",'discovery intervention')), effectBindings: Object.fromEntries(Object.entries(bindings).map(([key, value]) =>
      [p.key(key, new SfForwardedCopy3("/source_d78a38e57e5311c9e7c036ec",'discovery effect plan')), Object.fromEntries(Object.entries(p.object(value, new SfForwardedCopy2("/source_1d23084b9d92d98bc7ce8613",'discovery slots'))).map(([slot, ref]) =>
        [p.key(slot, new SfForwardedCopy3("/source_64fa673d1f9b139e7b46e705",'discovery parameter')), p.nullable(ref, p.key, new SfForwardedCopy4("/source_4e3daa64575379610827d870",'discovery target'))]))])) }
}
export function parseTtrpgOpenRuleRequestV1(value: unknown): TtrpgOpenRuleRequestV1 {
  const hasInteraction = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value,'interactionKey')
  const hasDiscovery = value !== null && typeof value === 'object' && Object.prototype.hasOwnProperty.call(value, 'discovery')
  const r = p.record(value, ['route', 'ruleKey', 'actorKey', 'targetKey', 'controllerMode', 'effectBindings', ...(hasDiscovery ? ['discovery'] : []),...(hasInteraction ? ['interactionKey'] : [])], new SfForwardedCopy2("/source_b699b829ce4660319d1aa077",'rule request'))
  const rawBindings = p.object(r.effectBindings, 'effectBindings')
  if (Object.keys(rawBindings).length > 7) fail(new SfProjectCopyText("/source_2f5df48e369a1cdfdf38d71f",'effectBindings 超过七档后果'))
  const effectBindings = Object.fromEntries(Object.entries(rawBindings).map(([planKey, value]) => {
    const row = p.object(value, new SfForwardedCopy2("/source_e776a27bd755157423c1afab",'effect parameter bindings'))
    if (Object.keys(row).length > 32) fail(new SfProjectCopyText("/source_6c07bae9404d2fc599f88c17",'参数槽超过32'))
    return [p.key(planKey, new SfForwardedCopy3("/source_b4cc029f76a33a33d234fbc4",'effect plan key')), Object.fromEntries(Object.entries(row).map(([slot, ref]) =>
      [p.key(slot, 'parameterKey'), p.nullable(ref, p.key, new SfForwardedCopy4("/source_6b581fd01857872571512436",'parameter binding'))]))]
  }))
  if (hasInteraction && r.route !== 'existing-action') fail(new SfProjectCopyText("/source_5b22cb853f2e4dfdf067ea80",'互动只能绑定真实自动行动'))
  return { ...(hasInteraction ? { interactionKey: p.key(r.interactionKey,new SfForwardedCopy3("/source_4f83be422306e0696833d32a",'interaction key')) } : {}),route: p.oneOf(r.route, ['existing-action', 'generic-check'], 'route'),
    ruleKey: p.key(r.ruleKey, 'ruleKey'), actorKey: p.key(r.actorKey, 'actorKey'),
    targetKey: p.nullable(r.targetKey, p.key, 'targetKey'),
    controllerMode: p.oneOf(r.controllerMode, ['human', 'ai'], 'controllerMode'), effectBindings,
    ...(hasDiscovery ? { discovery: parseTtrpgOpenDiscoveryRequestV1(r.discovery) } : {}) }
}
