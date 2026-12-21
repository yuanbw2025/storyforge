import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** F13 domain contract. Prose and template references never create a runtime entity. */
import type { TtrpgOpenAudience, TtrpgOpenEntityKind } from './open-contract'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import * as p from './open-contract-parse'
import type { TtrpgOpenOperationApprovalV1 } from './open-operation'
import { parseTtrpgOpenEntityModelOriginV1, type TtrpgOpenEntityModelOriginV1 } from './open-entity-model-origin-contract'

export interface TtrpgOpenEntityProposalV1 {
  templateKey: string; name: string; description: string; parameters: Record<string, string>;
  locationRef: string | null; ownerRef: string | null;
}
export interface TtrpgOpenEntityPlanItemV1 {
  entityKey: string; kind: TtrpgOpenEntityKind; proposal: TtrpgOpenEntityProposalV1; templateHash: string;
  audience: TtrpgOpenAudience; recipientActorKeys: string[];
}
export interface TtrpgOpenEntityPlanV1 {
  schema: 'storyforge.ttrpg-open-entity-plan'; version: 1;
  operationKey: string; rootCommandId: string; proposedRef: TtrpgOpenSourceRefV1; oracleSourceRef: TtrpgOpenSourceRefV1;
  authorizationEpochKey: string; authorizationHash: string; viewerKey: string; seatKey: string;
  runtimeSourceHash: string; rulePackContentHash: string; mechanicalStateHash: string;
  /** Immutable evidence, compared to the actual retained source; never an authoring write or player read. */
  frozenContentJson: string;
  items: TtrpgOpenEntityPlanItemV1[]; requiredApprovals: Array<{ actorKey: string; allowedSeatKeys: string[] }>; planHash: string;
}
export interface TtrpgOpenEntityOperationV1 {
  plan: TtrpgOpenEntityPlan;
  approvals: TtrpgOpenOperationApprovalV1[];
  resolution: { kind: 'materialized'; sourceRef: TtrpgOpenSourceRefV1 }
    | { kind: 'declined'; sourceRef: TtrpgOpenSourceRefV1; reason: string } | null;
}
export interface TtrpgOpenEntityPlanV2 extends Omit<TtrpgOpenEntityPlanV1, 'version'> {
  version: 2; modelOrigin: TtrpgOpenEntityModelOriginV1;
}
export type TtrpgOpenEntityPlan = TtrpgOpenEntityPlanV1 | TtrpgOpenEntityPlanV2
export function parseTtrpgOpenEntityProposalV1(value: unknown): TtrpgOpenEntityProposalV1 {
  const r = p.record(value, ['templateKey', 'name', 'description', 'parameters', 'locationRef', 'ownerRef'], new SfForwardedCopy2("/source_a2bf4ebe0dfaadb074d64a84",'entity proposal'))
  const parameters = p.object(r.parameters, new SfForwardedCopy2("/source_99122e0db10a9ff8628fe1f1",'entity parameters'))
  if (Object.keys(parameters).length > 32) p.fail(new SfForwardedCopy("/source_43d2c4b359e382afa0726797",'entity parameters: 超过冻结参数上限'))
  return { templateKey: p.key(r.templateKey, new SfForwardedCopy3("/source_f53a15175c76553af326a121",'entity template')), name: p.text(r.name, new SfForwardedCopy2("/source_9b4a92784480d317f5f0e6e7",'entity name'), 300), description: p.text(r.description, new SfForwardedCopy2("/source_7fcc29ff532ab54951ce63fd",'entity description'), 4000),
    parameters: Object.fromEntries(Object.entries(parameters).map(([key, value]) => [p.key(key, new SfForwardedCopy3("/source_1d664e94549ecef761b147fe",'entity parameter')), p.text(value, new SfForwardedCopy2("/source_1669221029899464dc72612a",'entity parameter value'), 1000)])),
    locationRef: p.nullable(r.locationRef, p.key, new SfForwardedCopy4("/source_60cc2ccd4f50177d0534d92d",'entity location')), ownerRef: p.nullable(r.ownerRef, p.key, new SfForwardedCopy4("/source_84cd39f6b16d8aed17363027",'entity owner')) }
}
export function parseTtrpgOpenEntityPlanV1(value: unknown): TtrpgOpenEntityPlanV1 {
  const plan = parseEntityPlan(value, 1)
  return plan.version === 1 ? plan : p.fail(new SfForwardedCopy("/source_88aa22293c0d0a1dcf02aeec",'人工实体计划必须保留 V1 合同'))
}
export function parseTtrpgOpenEntityPlanV2(value: unknown): TtrpgOpenEntityPlanV2 {
  const plan = parseEntityPlan(value, 2)
  return plan.version === 2 ? plan : p.fail(new SfForwardedCopy("/source_aa9294f4fc1bb4aa19ce8f35",'模型实体计划必须使用 V2 来源合同'))
}
export function parseTtrpgOpenEntityPlan(value: unknown): TtrpgOpenEntityPlan {
  return p.object(value, new SfForwardedCopy2("/source_3d302f5ac28bd91f9708e431",'versioned entity plan')).version === 2 ? parseTtrpgOpenEntityPlanV2(value) : parseTtrpgOpenEntityPlanV1(value)
}
function parseEntityPlan(value: unknown, version: 1 | 2): TtrpgOpenEntityPlan {
  const r = p.record(value, ['schema', 'version', 'operationKey', 'rootCommandId', 'proposedRef', 'oracleSourceRef', 'authorizationEpochKey', 'authorizationHash',
    'viewerKey', 'seatKey', 'runtimeSourceHash', 'rulePackContentHash', 'mechanicalStateHash', 'frozenContentJson', 'items', 'requiredApprovals', 'planHash', ...(version === 2 ? ['modelOrigin'] : [])], new SfForwardedCopy2("/source_094514d6c96413d4ca67d9c9",'entity plan'))
  p.literal(r.version, version, new SfForwardedCopy2("/source_92a99a091b594bd070a42c01",'entity plan version'))
  if (typeof r.frozenContentJson !== 'string' || !r.frozenContentJson.trim() || r.frozenContentJson.length > 8000000) p.fail(new SfForwardedCopy("/source_13f5f14f9a0cadc0fffdbd0c",'实体计划缺少完整原冻结定义证据'))
  const proposedRef = parseTtrpgOpenSourceRefV1(r.proposedRef), oracleSourceRef = parseTtrpgOpenSourceRefV1(r.oracleSourceRef)
  if (proposedRef.sessionKey !== oracleSourceRef.sessionKey || oracleSourceRef.sequence >= proposedRef.sequence) p.fail(new SfForwardedCopy("/source_2ee42135c33272db03efc133",'实体计划必须来自同一团局的已提交 Oracle'))
  const items = p.list(r.items, new SfForwardedCopy4("/source_805058df13ebd69c0d6f255d",'entity plan items'), value => {
    const row = p.record(value, ['entityKey', 'kind', 'proposal', 'templateHash', 'audience', 'recipientActorKeys'], new SfForwardedCopy2("/source_5b95bb295c1f86f717a365c6",'entity plan item'))
    const kind = p.oneOf(row.kind, ['actor', 'location', 'item'], new SfForwardedCopy2("/source_406f59c4455d1caa8251bafb",'entity kind')), audience = p.oneOf(row.audience, p.AUDIENCES, new SfForwardedCopy2("/source_41d15a67ad9aeb35352ba73c",'entity audience'))
    const recipientActorKeys = p.keys(row.recipientActorKeys, new SfForwardedCopy4("/source_4d65c0dab9865b84d2ae34c1",'entity recipients'), 1000)
    if (audience === 'gm-only' && recipientActorKeys.length || audience === 'private' && !recipientActorKeys.length) p.fail(new SfForwardedCopy("/source_26bded3a4e1b9e19491f98fa",'实体接收者与受众不一致'))
    const proposal = parseTtrpgOpenEntityProposalV1(row.proposal)
    if (kind === 'location' && (proposal.locationRef !== null || proposal.ownerRef !== null)
      || kind === 'actor' && (proposal.locationRef === null || proposal.ownerRef !== null)
      || kind === 'item' && (proposal.locationRef === null) === (proposal.ownerRef === null)) p.fail(new SfForwardedCopy("/source_769bcd5e1e47d3b1ab865d19",'实体初始地点/持有人不符合类别'))
    const entityKey = p.key(row.entityKey, new SfForwardedCopy3("/source_e6baeed11235b4718d675e88",'kernel entity identity'))
    if (!/^entity\.[a-f0-9]{48}$/.test(entityKey)) p.fail(new SfForwardedCopy("/source_619c0ef0d536360bc2658e46",'实体身份必须由内核分配'))
    return { entityKey, kind, proposal, templateHash: p.hash(row.templateHash, new SfForwardedCopy2("/source_a4912d218588022e2b003b97",'frozen entity template')), audience, recipientActorKeys }
  }, 3, 1)
  p.unique(items.map(item => item.entityKey), new SfForwardedCopy2("/source_2e6de20bd5c833404e54ee34",'entity identities'))
  const requiredApprovals = p.list(r.requiredApprovals, new SfForwardedCopy4("/source_dc8f53eaf92f7708d1e66c80",'entity required approvals'), value => {
    const row = p.record(value, ['actorKey', 'allowedSeatKeys'], new SfForwardedCopy2("/source_73d6134008412ee19c220395",'entity required approver'))
    return { actorKey: p.key(row.actorKey, new SfForwardedCopy3("/source_1135d7cc052d9ddeaad71334",'entity affected actor')), allowedSeatKeys: p.keys(row.allowedSeatKeys, new SfForwardedCopy4("/source_7e9e9b0e8d415095fcf1c85e",'entity approver seats'), 1000, 1) }
  }, 4, 1)
  p.unique(requiredApprovals.map(row => row.actorKey), new SfForwardedCopy2("/source_e403482ccc71a50af3e674d6",'entity affected actors'))
  const body = { schema: p.literal(r.schema, 'storyforge.ttrpg-open-entity-plan', new SfForwardedCopy2("/source_b65da079e431babf90b204d0",'entity plan schema')),
    operationKey: p.key(r.operationKey, new SfForwardedCopy3("/source_45089ee36fbf6db0f34bfbf5",'entity operation')), rootCommandId: p.key(r.rootCommandId, new SfForwardedCopy3("/source_b6800c40c8463e118b744865",'entity root command')), proposedRef, oracleSourceRef,
    authorizationEpochKey: p.key(r.authorizationEpochKey, new SfForwardedCopy3("/source_6af988e6ca4b30e786151b61",'entity epoch')), authorizationHash: p.hash(r.authorizationHash, new SfForwardedCopy2("/source_c49339fae549abf5b06c052b",'entity authorization')),
    viewerKey: p.key(r.viewerKey, new SfForwardedCopy3("/source_69906058dd956b0b9ef2af31",'entity viewer')), seatKey: p.key(r.seatKey, new SfForwardedCopy3("/source_801103c3e687df80cc38f053",'entity approver')),
    runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_3a95ee8583a22040c0eb6199",'entity runtime source')), rulePackContentHash: p.hash(r.rulePackContentHash, new SfForwardedCopy2("/source_b7bb585ebebecd3e7447b33e",'entity rules')),
    mechanicalStateHash: p.hash(r.mechanicalStateHash, new SfForwardedCopy2("/source_6a75d567f2e1b982fadccbc4",'entity mechanical state')), frozenContentJson: r.frozenContentJson, items, requiredApprovals, planHash: p.hash(r.planHash, new SfForwardedCopy2("/source_3f41a63e93e15a55c2ca7ef3",'entity plan hash')) }
  // Keep the original V1 property order as well as its closed grammar for old event/head bytes.
  const { schema, ...fields } = body
  return version === 1 ? { schema, version: 1, ...fields }
    : { schema, version: 2, ...fields, modelOrigin: parseTtrpgOpenEntityModelOriginV1(r.modelOrigin) }
}
export function parseTtrpgOpenEntityOperationV1(value: unknown): TtrpgOpenEntityOperationV1 {
  const r = p.record(value, ['plan', 'approvals', 'resolution'], new SfForwardedCopy2("/source_45089ee36fbf6db0f34bfbf5",'entity operation')), plan = parseTtrpgOpenEntityPlan(r.plan)
  const approvals = p.list(r.approvals, new SfForwardedCopy4("/source_100f902aaa6387b3092f9e5a",'entity approvals'), value => {
    const row = p.record(value, ['actorKey', 'approverSeatKey', 'viewerKey', 'decision', 'sourceRef'], new SfForwardedCopy2("/source_cf39338c8f783b12d3fe0d11",'entity approval'))
    const sourceRef = parseTtrpgOpenSourceRefV1(row.sourceRef), actorKey = p.key(row.actorKey, new SfForwardedCopy3("/source_0c7e45a3dc013526b53525fb",'entity approved actor')), approverSeatKey = p.key(row.approverSeatKey, new SfForwardedCopy3("/source_29fb7ab30253978180e7bfa7",'entity actual approver'))
    if (sourceRef.sessionKey !== plan.proposedRef.sessionKey || sourceRef.sequence <= plan.proposedRef.sequence
      || !plan.requiredApprovals.some(a => a.actorKey === actorKey && a.allowedSeatKeys.includes(approverSeatKey))) p.fail(new SfForwardedCopy("/source_bb524ad93449f14c6e612adb",'实体确认缺少原计划与受影响者授权'))
    return { actorKey, approverSeatKey, viewerKey: p.key(row.viewerKey, new SfForwardedCopy3("/source_3ba36b70a8e47950317633c5",'entity approval viewer')), decision: p.oneOf(row.decision, ['approve', 'reject'], new SfForwardedCopy2("/source_1efe560e2b90ec8f0cf2eaa7",'entity approval decision')), sourceRef }
  }, 4)
  p.unique(approvals.map(row => row.actorKey), new SfForwardedCopy2("/source_100f902aaa6387b3092f9e5a",'entity approvals'))
  if (approvals.some((row, index) => index > 0 && row.sourceRef.sequence <= approvals[index - 1].sourceRef.sequence)) p.fail(new SfForwardedCopy("/source_82e63eaacdd7a96dfc250231",'实体确认必须按真实事件次序保存'))
  if (r.resolution === null) return { plan, approvals, resolution: null }
  const kind = p.oneOf(p.object(r.resolution, new SfForwardedCopy2("/source_280f5516d0e2fffd0070b6b2",'entity resolution')).kind, ['materialized', 'declined'], new SfForwardedCopy2("/source_69563354e05b4a47e79b0138",'entity resolution kind'))
  const resolution = p.record(r.resolution, ['kind', 'sourceRef', ...(kind === 'declined' ? ['reason'] : [])], new SfForwardedCopy2("/source_280f5516d0e2fffd0070b6b2",'entity resolution'))
  const sourceRef = parseTtrpgOpenSourceRefV1(resolution.sourceRef)
  if (sourceRef.sessionKey !== plan.proposedRef.sessionKey || sourceRef.sequence <= plan.proposedRef.sequence
    || approvals.some(a => a.sourceRef.sequence >= sourceRef.sequence)
    || kind === 'materialized' && (approvals.length !== plan.requiredApprovals.length || approvals.some(a => a.decision !== 'approve'))) p.fail(new SfForwardedCopy("/source_efa03bc196d459b690a968e6",'实体提交缺少原计划的完整先前确认'))
  return { plan, approvals, resolution: kind === 'materialized' ? { kind, sourceRef } : { kind, sourceRef, reason: p.text(resolution.reason, new SfForwardedCopy2("/source_a055cefc6b5dceedbe391f39",'entity decline reason'), 2000) } }
}
