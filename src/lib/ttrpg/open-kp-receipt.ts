import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Accepted prose is a product-owned receipt, never world truth or mechanical effects. */
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenNarrationBindingV1, type TtrpgOpenNarrationBindingV1 } from './open-kp-binding'
import { parseTtrpgOpenKpNarrationV1, type TtrpgOpenKpNarrationV1 } from './open-kp-narration'
import * as p from './open-contract-parse'
export interface TtrpgOpenModelNarrationReceiptV1 {
  hostingDelegationRef?: TtrpgOpenSourceRefV1
  sourceRef: TtrpgOpenSourceRefV1; binding: TtrpgOpenNarrationBindingV1; requestKey: string;
  candidateHash: string; rawResponseHash: string; runContractHash: string; inputManifestHash: string; contextHash: string;
  recipientActorKeys: string[]; narration: TtrpgOpenKpNarrationV1; allowedSourceKeys: string[]
}
export interface TtrpgOpenHumanNarrationReceiptV1 {
  sourceKind: 'human'; sourceRef: TtrpgOpenSourceRefV1; binding: TtrpgOpenNarrationBindingV1;
  authorizationRef: TtrpgOpenSourceRefV1; recipientActorKeys: string[];
  reason: 'host-authored' | 'budget-exhausted' | 'model-unavailable' | 'replace-candidate';
  narration: TtrpgOpenKpNarrationV1; allowedSourceKeys: string[];
  basis: { outcome: string; paidWorldTurns: number; previousRequests: Array<{ requestKey: string; status: 'succeeded' | 'failed' | 'unknown'; terminalRef: TtrpgOpenSourceRefV1; responseArtifactHash: string | null }> }
}
export type TtrpgOpenNarrationReceiptV1 = TtrpgOpenModelNarrationReceiptV1 | TtrpgOpenHumanNarrationReceiptV1
export function isTtrpgOpenModelNarrationReceiptV1(receipt: TtrpgOpenNarrationReceiptV1): receipt is TtrpgOpenModelNarrationReceiptV1 { return !('sourceKind' in receipt) }
export function parseTtrpgOpenNarrationReceiptV1(value: unknown): TtrpgOpenNarrationReceiptV1 {
  if (value && typeof value === 'object' && 'sourceKind' in value) {
    const r = p.record(value, ['sourceKind', 'sourceRef', 'binding', 'authorizationRef', 'recipientActorKeys', 'reason', 'narration', 'allowedSourceKeys', 'basis'], new SfForwardedCopy2("/source_a43ffedade9dfdb7e51b1cdc",'human narration receipt'))
    const basis = p.record(r.basis, ['outcome', 'paidWorldTurns', 'previousRequests'], new SfForwardedCopy2("/source_dffe7d28ac1c31df640e359a",'actual narration basis'))
    const allowedSourceKeys = p.keys(r.allowedSourceKeys, new SfForwardedCopy4("/source_c2111dfaeed5af23124e2fd6",'human narration sources'), 1, 1)
    if (allowedSourceKeys[0] !== 'action.receipt') p.fail(new SfForwardedCopy("/source_cb1e86fadc6e0d295b54e8ba",'人工叙述只引用本次真实结算，不可伪造模型来源'))
    return { sourceKind: p.literal(r.sourceKind, 'human', new SfForwardedCopy2("/source_98b5a16c4878c346a8c520b0",'narration source')), sourceRef: parseTtrpgOpenSourceRefV1(r.sourceRef), binding: parseTtrpgOpenNarrationBindingV1(r.binding), authorizationRef: parseTtrpgOpenSourceRefV1(r.authorizationRef),
      recipientActorKeys: p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_bea2367489701e5731e555e2",'actual human narration recipients'), 1000, 1), reason: p.oneOf(r.reason, ['host-authored', 'budget-exhausted', 'model-unavailable', 'replace-candidate'], new SfForwardedCopy2("/source_23516a453f986bab554eeee6",'manual narration reason')),
      narration: parseTtrpgOpenKpNarrationV1(r.narration, allowedSourceKeys), allowedSourceKeys,
      basis: { outcome: p.oneOf(basis.outcome, ['automatic', 'critical-success', 'extreme-success', 'hard-success', 'success', 'partial-success', 'failure', 'critical-failure', 'not-public'], new SfForwardedCopy2("/source_10bfea51027bf0f4b68c1cc4",'visible actual result')),
        paidWorldTurns: p.integer(basis.paidWorldTurns, new SfForwardedCopy2("/source_c3d5f42c36a41d37af71faf7",'paid world turns'), 0, 1000000), previousRequests: p.list(basis.previousRequests, new SfForwardedCopy4("/source_08fb4b8c1b3ce77b388064c8",'prior KP attempts'), value => {
          const row = p.record(value, ['requestKey', 'status', 'terminalRef', 'responseArtifactHash'], new SfForwardedCopy2("/source_f5ebbf8cb96bf2fe9ba9d460",'prior actual KP request'))
          return { requestKey: p.key(row.requestKey, new SfForwardedCopy3("/source_d62951893acf859eefa818e3",'prior KP request')), status: p.oneOf(row.status, ['succeeded', 'failed', 'unknown'], new SfForwardedCopy2("/source_6007777d4baa4ce537770e00",'prior KP terminal status')), terminalRef: parseTtrpgOpenSourceRefV1(row.terminalRef), responseArtifactHash: p.nullable(row.responseArtifactHash, p.hash, new SfForwardedCopy4("/source_5df6ec2dc3d55654cb8fcac9",'prior raw response')) }
        }, 9) } }
  }
  const hasDelegation = Object.prototype.hasOwnProperty.call(p.object(value,new SfForwardedCopy2("/source_ee4dc5f7383edb9e2f8eab66",'KP narration receipt')),'hostingDelegationRef')
  const r = p.record(value, ['sourceRef', 'binding', 'requestKey', 'candidateHash', 'rawResponseHash', 'runContractHash', 'inputManifestHash', 'contextHash', 'recipientActorKeys', 'narration', 'allowedSourceKeys',...(hasDelegation ? ['hostingDelegationRef'] : [])], new SfForwardedCopy2("/source_ee4dc5f7383edb9e2f8eab66",'KP narration receipt'))
  const sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef),hostingDelegationRef = hasDelegation ? parseTtrpgOpenSourceRefV1(r.hostingDelegationRef) : undefined
  if (hostingDelegationRef && (hostingDelegationRef.sessionKey !== sourceRef.sessionKey || hostingDelegationRef.sequence >= sourceRef.sequence)) p.fail(new SfForwardedCopy("/source_1cf4bda662323f2b4a802586",'KP 系统采用必须绑定真实先前委托'))
  const allowedSourceKeys = p.keys(r.allowedSourceKeys, new SfForwardedCopy4("/source_0307b93e0642c26c745a67c5",'delivered KP sources'), 100000, 1)
  return { ...(hostingDelegationRef ? { hostingDelegationRef } : {}),sourceRef, binding: parseTtrpgOpenNarrationBindingV1(r.binding), requestKey: p.key(r.requestKey, new SfForwardedCopy3("/source_e459707934ac0a4b44457865",'KP request')),
    candidateHash: p.hash(r.candidateHash, new SfForwardedCopy2("/source_91f5de6744423152b0275833",'KP candidate')), rawResponseHash: p.hash(r.rawResponseHash, new SfForwardedCopy2("/source_53d6677af1a9eb8ca9d01bb7",'KP raw response')), runContractHash: p.hash(r.runContractHash, new SfForwardedCopy2("/source_e8eb793da6bab23ae5ece6df",'KP contract')), inputManifestHash: p.hash(r.inputManifestHash, new SfForwardedCopy2("/source_2d7a7d247504c48768455668",'KP manifest')), contextHash: p.hash(r.contextHash, new SfForwardedCopy2("/source_0836d6144182fa7c79d3c2da",'KP party projection')),
    recipientActorKeys: p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_78939ceab9662061a1e3f37c",'actual KP recipients'), 1000, 1), allowedSourceKeys, narration: parseTtrpgOpenKpNarrationV1(r.narration, allowedSourceKeys) }
}
