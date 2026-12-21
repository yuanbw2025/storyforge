import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import { ttrpgOpenSituationCatalogV1 } from './open-session-situation-catalog'
/** Sharing grants attributed hearsay; it never masquerades as the listener's own discovery. */
import type { TtrpgOpenAudience } from './open-contract'
import type { TtrpgOpenAuthorizationV1 } from './open-authorization'
import type { TtrpgOpenKnowledgeEntryV1 } from './open-knowledge'
import { parseTtrpgOpenKnowledgeEntryV1, ttrpgOpenEvidenceFieldsV1 } from './open-knowledge'
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { hashProductProductionValueV2 } from '../product-production/hash'
import * as p from './open-contract-parse'
import type { TtrpgRuntimeStateV2 } from './open-runtime-contract'
import type { TtrpgOpenDiscoveryPlanV1 } from './open-knowledge-discovery'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'

export interface TtrpgOpenKnowledgeShareRequestV1 {
  actorKey: string; sourceKnowledgeKey: string; audience: Exclude<TtrpgOpenAudience, 'gm-only'>;
  recipientActorKeys: string[]; publicFieldsHash: string;
}
export interface TtrpgOpenKnowledgeShareReceiptV1 {
  sourceKnowledgeKey: string; sourceAcquisitionRef: TtrpgOpenSourceRefV1; sharedByActorKey: string;
  viewerKey: string; authorizationEpochKey: string; confirmationHash: string; knowledge: TtrpgOpenKnowledgeEntryV1;
}
export function parseTtrpgOpenKnowledgeShareRequestV1(value: unknown): TtrpgOpenKnowledgeShareRequestV1 {
  const r = p.record(value, ['actorKey', 'sourceKnowledgeKey', 'audience', 'recipientActorKeys', 'publicFieldsHash'], new SfForwardedCopy2("/source_6d60f0ea287dda4180ff0754",'knowledge share request'))
  const audience = p.oneOf(r.audience, ['private', 'party', 'public'], new SfForwardedCopy2("/source_40cfcf6253c902b27e25b708",'share audience'))
  const recipientActorKeys = p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_0012fcf43d7bcb5d24c1cd2d",'share recipients'), 1000, audience === 'public' ? 0 : 1)
  if (audience === 'public' && recipientActorKeys.length) p.fail(new SfForwardedCopy("/source_951cf38c02a5096b5c796564",'公开分享不伪装为私密接收者列表'))
  return { actorKey: p.key(r.actorKey, new SfForwardedCopy3("/source_0326c8504b34940c36214e2f",'share actor')), sourceKnowledgeKey: p.key(r.sourceKnowledgeKey, new SfForwardedCopy3("/source_9404be19bfe496bcf2f5f6c9",'shared source knowledge')),
    audience, recipientActorKeys, publicFieldsHash: p.hash(r.publicFieldsHash, new SfForwardedCopy2("/source_0ec9bed8bf30f981d30c234d",'share public fields')) }
}
export async function hashTtrpgOpenKnowledgeShareConfirmationV1(input: {
  request: TtrpgOpenKnowledgeShareRequestV1; viewerKey: string; baseStateHash: string; runtimeSourceHash: string;
}): Promise<string> {
  return hashProductProductionValueV2({ schema: 'storyforge.ttrpg-open-knowledge-share-confirmation', version: 1,
    request: parseTtrpgOpenKnowledgeShareRequestV1(input.request), viewerKey: p.key(input.viewerKey, new SfForwardedCopy3("/source_629061ff2c6df17fafc0e51b",'share viewer')),
    baseStateHash: p.hash(input.baseStateHash, new SfForwardedCopy2("/source_b48648bedea3c78e6815187c",'share state')), runtimeSourceHash: p.hash(input.runtimeSourceHash, new SfForwardedCopy2("/source_92bf011ff211d7674c70048a",'share runtime source')) })
}
export function assertTtrpgOpenKnowledgeShareActorV1(authorization: TtrpgOpenAuthorizationV1, viewerKey: string, actorKey: string): void {
  const viewer = authorization.seats.find(seat => seat.viewerKey === viewerKey)
  const actor = authorization.seats.find(seat => seat.role === 'player' && seat.actorKey === actorKey)
  if (!viewer || viewer.controller === 'ai' || viewer.assignmentState !== 'claimed' || !actor || !authorization.selectedActorKeys.includes(actorKey)) p.fail(new SfForwardedCopy("/source_6ad00db9f205dd72f3407be3",'分享需要实际活动角色及真人确认'))
  if (viewer.actorKey === actorKey && actor.controller !== 'ai') return
  if (actor.controller !== 'human' && authorization.approvalBindings.some(binding => binding.companionActorKey === actorKey && binding.approverSeatKeys.includes(viewer.seatKey))) return
  p.fail(new SfForwardedCopy("/source_ee7e3e5e2c04471f4c712bb0",'不能冒充其他角色分享其私密知识'))
}
export function createTtrpgOpenSharedKnowledgeV1(input: {
  request: TtrpgOpenKnowledgeShareRequestV1; source: TtrpgOpenKnowledgeEntryV1; authorization: TtrpgOpenAuthorizationV1;
  knowledgeKey: string; acquisitionRef: TtrpgOpenSourceRefV1; privateChannelsAllowed: boolean;
}): TtrpgOpenKnowledgeEntryV1 {
  const r = input.request, source = input.source
  if (source.knowledgeKey !== r.sourceKnowledgeKey || source.audience === 'gm-only'
    || (source.audience !== 'public' && !source.recipientActorKeys.includes(r.actorKey))
    || source.publicFieldsHash !== r.publicFieldsHash || (r.audience === 'private' && !input.privateChannelsAllowed)
    || r.recipientActorKeys.some(actor => !input.authorization.selectedActorKeys.includes(actor))
    || (r.audience === 'party' && [...r.recipientActorKeys].sort().join(',') !== [...input.authorization.selectedActorKeys].sort().join(','))) p.fail(new SfForwardedCopy("/source_6710f9683d5d9ec5fcf15718",'分享源、公开字段、私信约定或接收者未获授权'))
  return parseTtrpgOpenKnowledgeEntryV1({ knowledgeKey: input.knowledgeKey, evidenceRef: source.evidenceRef,
    sourceFactRefs: source.sourceFactRefs, sourceResourceRefs: source.sourceResourceRefs, acquisitionRef: input.acquisitionRef,
    audience: r.audience, recipientActorKeys: r.recipientActorKeys, publicFieldsHash: source.publicFieldsHash,
    reliability: source.reliability === 'belief' ? 'belief' : 'hearsay' })
}
export function parseTtrpgOpenKnowledgeShareReceiptV1(value: unknown): TtrpgOpenKnowledgeShareReceiptV1 {
  const r = p.record(value, ['sourceKnowledgeKey', 'sourceAcquisitionRef', 'sharedByActorKey', 'viewerKey', 'authorizationEpochKey', 'confirmationHash', 'knowledge'], new SfForwardedCopy2("/source_bf9f25b862ed20cb15155102",'knowledge share receipt'))
  const knowledge = parseTtrpgOpenKnowledgeEntryV1(r.knowledge)
  if (knowledge.reliability === 'observed' || knowledge.identityGrant && knowledge.identityGrant.mode !== 'share') p.fail(new SfForwardedCopy("/source_ba4917383ec9f31d5098cf79",'分享不能充当接收者本人发现'))
  return { sourceKnowledgeKey: p.key(r.sourceKnowledgeKey, new SfForwardedCopy3("/source_b1c54fb10e8b510e58f1c939",'shared knowledge source')), sourceAcquisitionRef: parseTtrpgOpenSourceRefV1(r.sourceAcquisitionRef),
    sharedByActorKey: p.key(r.sharedByActorKey, new SfForwardedCopy3("/source_137f425c669dea77815e0c95",'share sender')), viewerKey: p.key(r.viewerKey, new SfForwardedCopy3("/source_629061ff2c6df17fafc0e51b",'share viewer')),
    authorizationEpochKey: p.key(r.authorizationEpochKey, new SfForwardedCopy3("/source_0edff2509772fe286bb1717c",'share epoch')), confirmationHash: p.hash(r.confirmationHash, new SfForwardedCopy2("/source_d6745a972780e93ec51406b2",'share confirmation')), knowledge }
}

/** Follows genuine receipt lineage to the frozen discovery policy, including archived ancestors. */
export function ttrpgOpenKnowledgeDiscoveryOriginV1(runtime: TtrpgRuntimeStateV2, knowledge: TtrpgOpenKnowledgeEntryV1): TtrpgOpenDiscoveryPlanV1 | {
  kind: 'gate-recovery'; frozenContent: TtrpgOpenDiscoveryPlanV1['frozenContent']; contentHash: string; receipt: import('./open-gate-recovery').TtrpgOpenGateRecoveryV1
} {
  const visited = new Set<string>()
  let current = knowledge
  for (let depth = 0; depth < 100000; depth++) {
    if (visited.has(current.knowledgeKey)) p.fail(new SfForwardedCopy("/source_d4d511fd89e71016b982e4ac",'知识传播来源形成循环'))
    visited.add(current.knowledgeKey)
    const run = current.acquisitionRef.sessionKey === runtime.sessionKey ? runtime.openRun
      : runtime.branchLineage?.ancestors.find(ancestor => ancestor.sessionKey === current.acquisitionRef.sessionKey)?.snapshot.openRun
    if (!run) p.fail(new SfForwardedCopy("/source_adb718844bdd141bccc1dea6",'知识缺少实际团局或冻结祖先来源'))
    if (current.identityGrant?.mode === 'observation') {
      const source = run.knowledge.find(source => source.knowledgeKey === current.identityGrant!.sourceKnowledgeKey)
      if (!source || stable(source.acquisitionRef) !== stable(current.identityGrant.sourceAcquisitionRef)) p.fail(new SfForwardedCopy("/source_1a04895973d21ab5cdb4220b",'识别没有原实际观察回执'))
      current = source
      continue
    }
    const share = run.knowledgeShares?.find(receipt => receipt.knowledge.knowledgeKey === current.knowledgeKey)
    if (share) {
      const source = run.knowledge.find(source => source.knowledgeKey === share.sourceKnowledgeKey)
      if (!source || stable(source.acquisitionRef) !== stable(share.sourceAcquisitionRef)) p.fail(new SfForwardedCopy("/source_646911113b30e1002e70386d",'传播来源没有真实获得回执'))
      current = source
      continue
    }
    const recovery = run.gateRecoveries?.find(r => r.action === 'evidence' && r.recoveryKey === current.knowledgeKey && stable(r.sourceRef) === stable(current.acquisitionRef))
    if (recovery) {
      const evaluation = run.gateReceipts?.find(r => stable(r.sourceRef) === stable(recovery.evaluationRef))
      const terminal = evaluation ? run.terminalReceipts?.find(t => stable(t.sourceRef) === stable(evaluation.terminalRef)) : undefined
      const evidence = terminal ? ttrpgOpenSituationCatalogV1(terminal.frozenContent.campaign, run).evidence.get(current.evidenceRef)?.evidence : undefined
      if (!terminal || !evidence || evidence.isRequired || !evidence.discoveryPolicy.failForwardEffectPlanRef || recovery.targetRef !== current.evidenceRef
        || recovery.publicFieldsHash !== current.publicFieldsHash || current.reliability !== 'observed' || current.audience !== 'private'
        || current.recipientActorKeys.length !== 1 || current.recipientActorKeys[0] !== recovery.actorKey
        || stable(ttrpgOpenEvidenceFieldsV1(ttrpgOpenSituationCatalogV1(terminal.frozenContent.campaign, run).validationView,current.evidenceRef)) !== recovery.publicFieldsJson) p.fail(new SfForwardedCopy("/source_33a3089db23039e61a269f3f",'补充线索没有真实恢复和冻结字段来源'))
      return { kind: 'gate-recovery',frozenContent: terminal.frozenContent,contentHash: terminal.contentHash,receipt: recovery }
    }
    const operation = run.operations.find(operation => operation.businessRefs.some(ref => ref.stepKey === 'knowledge'
      && stable(ref.sourceRef) === stable(current.acquisitionRef)))
    const plan = operation?.plan.discoveryPlan
    if (!plan || current.reliability !== 'observed' || plan.request.evidenceRef !== current.evidenceRef
      || plan.publicFieldsHash !== current.publicFieldsHash) p.fail(new SfForwardedCopy("/source_cf2439206581a24884e5dd92",'知识不是实际冻结发现路径的结果'))
    return plan
  }
  return p.fail(new SfForwardedCopy("/source_2156c13baa10fa14656bbdb4",'知识传播链超过有界上限'))
}
