import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Portable human-confirmed memory receipts; summaries never acquire mechanical or knowledge authority. */
import { PRODUCT_RUNTIME_EVENT_TYPES } from '../types'
import type { ProductRuntimeEventType } from '../types'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import type { TtrpgNarrativeMemoryV1 } from './narrative-memory'
import { assertTtrpgOpenHumanHostV1, type TtrpgOpenAuthorizationV1 } from './open-authorization'
import * as p from './open-contract-parse'

export interface TtrpgOpenMemoryDraftV1 {
  revisionKey: string
  observerKey: string | null
  reliability: TtrpgNarrativeMemoryV1['reliability']
  audience: TtrpgNarrativeMemoryV1['audience']
  knownBy: string[]
  summary: string
  fromEventSequence: number
  toEventSequence: number
}
export interface TtrpgOpenMemorySourceEventV1 {
  sourceRef: TtrpgOpenSourceRefV1
  type: ProductRuntimeEventType
  payloadHash: string
  portablePayloadHash: string
}
export interface TtrpgOpenMemoryReceiptV1 {
  schema: 'storyforge.ttrpg-open-memory-receipt'
  version: 1
  commandId: string
  draft: TtrpgOpenMemoryDraftV1
  viewerKey: string
  authorActorKey: string | null
  authorizationRef: TtrpgOpenSourceRefV1
  sourceRef: TtrpgOpenSourceRefV1
  runtimeSourceHash: string
  sourceLineageHash: string
  sourceEvents: TtrpgOpenMemorySourceEventV1[]
  recipientActorKeys: string[]
  derivedFromHash: string
  recordedAt: number
  recordedAtWorldTurn: number
  origin: 'human-authored'
  noMechanicalAuthority: true
  noKnowledgeGrant: true
  receiptHash: string
}
export function parseTtrpgOpenMemoryDraftV1(value: unknown): TtrpgOpenMemoryDraftV1 {
  const r = p.record(value, ['revisionKey', 'observerKey', 'reliability', 'audience', 'knownBy', 'summary', 'fromEventSequence', 'toEventSequence'], new SfForwardedCopy2("/source_8c546d31bd90a38b0595f804",'memory draft'))
  const observerKey = p.nullable(r.observerKey, p.key, new SfForwardedCopy4("/source_6699d02728196b1caa217c74",'memory observer'))
  const reliability = p.oneOf(r.reliability, ['observed', 'hearsay', 'belief'], new SfForwardedCopy2("/source_2b695936c6004a56faf91b48",'memory reliability'))
  const audience = p.oneOf(r.audience, ['public', 'party', 'private', 'gm-only'], new SfForwardedCopy2("/source_c5bc9fb29251d4f67172628e",'memory audience'))
  const knownBy = p.keys(r.knownBy, new SfForwardedCopy4("/source_231261312b3c84955defd6a2",'memory knownBy'), 256, 0).sort()
  const fromEventSequence = p.integer(r.fromEventSequence, new SfForwardedCopy2("/source_41efd01a62381953442094f6",'memory from'), 1, Number.MAX_SAFE_INTEGER)
  const toEventSequence = p.integer(r.toEventSequence, new SfForwardedCopy2("/source_c6af817e9460823884c0774c",'memory to'), fromEventSequence, Number.MAX_SAFE_INTEGER)
  if (toEventSequence - fromEventSequence >= 1000) p.fail(new SfForwardedCopy("/source_4536654e8d8a515fca2c53cd",'单次记忆最多覆盖1000个完整事件，请明确拆分区间'))
  if (reliability !== 'observed' && observerKey === null) p.fail(new SfForwardedCopy("/source_99f8c488f597dd8e76e18766",'传闻或猜测必须有实际观察者'))
  if (audience === 'private' ? !knownBy.length || observerKey !== null && !knownBy.includes(observerKey) : knownBy.length > 0) p.fail(new SfForwardedCopy("/source_22393e82d2e648314ccf8936",'记忆密级与已知者不一致'))
  return { revisionKey: p.key(r.revisionKey, new SfForwardedCopy3("/source_cd80995245758bd0903f9f96",'memory revision')), observerKey, reliability, audience, knownBy,
    summary: p.text(r.summary, new SfForwardedCopy2("/source_23acda4bc867c341e679ded1",'memory summary'), 20000), fromEventSequence, toEventSequence }
}
export function parseTtrpgOpenMemorySourceEventV1(value: unknown): TtrpgOpenMemorySourceEventV1 {
  const e = p.record(value, ['sourceRef', 'type', 'payloadHash', 'portablePayloadHash'], new SfForwardedCopy2("/source_c5d3a0136bf8442fb0737441",'memory source event'))
  return { sourceRef: parseTtrpgOpenSourceRefV1(e.sourceRef), type: p.oneOf(e.type, PRODUCT_RUNTIME_EVENT_TYPES, new SfForwardedCopy2("/source_d58e6c2ab763c51f6ecfd747",'memory event type')),
    payloadHash: p.hash(e.payloadHash, new SfForwardedCopy2("/source_fa6d2edbe73eb58dcd1fe354",'memory payload hash')), portablePayloadHash: p.hash(e.portablePayloadHash, new SfForwardedCopy2("/source_f992cf3246a588322f258712",'memory portable payload hash')) }
}
export function parseTtrpgOpenMemoryReceiptV1(value: unknown): TtrpgOpenMemoryReceiptV1 {
  const r = p.record(value, ['schema', 'version', 'commandId', 'draft', 'viewerKey', 'authorActorKey', 'authorizationRef', 'sourceRef',
    'runtimeSourceHash', 'sourceLineageHash', 'sourceEvents', 'recipientActorKeys', 'derivedFromHash', 'recordedAt', 'recordedAtWorldTurn', 'origin',
    'noMechanicalAuthority', 'noKnowledgeGrant', 'receiptHash'], new SfForwardedCopy2("/source_f1c9f8a721b21274677d132b",'memory receipt'))
  const draft = parseTtrpgOpenMemoryDraftV1(r.draft), sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef)
  const sourceEvents = p.list(r.sourceEvents, new SfForwardedCopy4("/source_4fed915faa226c43af0d9717",'memory source events'), parseTtrpgOpenMemorySourceEventV1, 1000, 1)
  const authorizationRef = parseTtrpgOpenSourceRefV1(r.authorizationRef)
  const recipientActorKeys = p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_5787412a339655caa3f66e74",'memory recipients'), 256, 0).sort()
  if (draft.toEventSequence >= sourceRef.sequence || authorizationRef.sessionKey !== sourceRef.sessionKey
    || authorizationRef.sequence >= sourceRef.sequence || sourceEvents.length !== draft.toEventSequence - draft.fromEventSequence + 1
    || sourceEvents.some((event, i) => event.sourceRef.sessionKey !== sourceRef.sessionKey || event.sourceRef.sequence !== draft.fromEventSequence + i)) p.fail(new SfForwardedCopy("/source_04d1ef42534724da3c095e66",'记忆来源必须是确认事件之前的完整实际区间'))
  if (draft.audience === 'public' && recipientActorKeys.length || draft.audience === 'private' && recipientActorKeys.join() !== draft.knownBy.join()
    || draft.audience === 'gm-only' && recipientActorKeys.join() !== 'gm' || draft.audience === 'party' && !recipientActorKeys.length) p.fail(new SfForwardedCopy("/source_e3d2658c092cd8d76d565e44",'记忆接收者必须冻结在明确密级内'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-memory-receipt', new SfForwardedCopy2("/source_5242d838d5bc02254d75e632",'memory schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_49be518991159197757a719a",'memory version')),
    commandId: p.key(r.commandId, new SfForwardedCopy3("/source_3c4be0ecb9c604aa674b4be5",'memory command')),
    draft, viewerKey: p.key(r.viewerKey, new SfForwardedCopy3("/source_fbc38b6bc11749b6b0cf1f69",'memory viewer')), authorActorKey: p.nullable(r.authorActorKey, p.key, new SfForwardedCopy4("/source_3d9e0eb78c1854cc52dce3a5",'memory author actor')),
    authorizationRef, sourceRef, runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_8592227b95b823ced875a73f",'memory runtime source')), sourceLineageHash: p.hash(r.sourceLineageHash, new SfForwardedCopy2("/source_fba127f1b1d9f24c634dd371",'memory lineage')), sourceEvents, recipientActorKeys,
    derivedFromHash: p.hash(r.derivedFromHash, new SfForwardedCopy2("/source_23d8661cdf7ea92755645b6e",'memory derived hash')), recordedAt: p.integer(r.recordedAt, new SfForwardedCopy2("/source_7d0dd0bd5fd938d4ca0c8c1b",'memory timestamp'), 0, Number.MAX_SAFE_INTEGER),
    recordedAtWorldTurn: p.integer(r.recordedAtWorldTurn, new SfForwardedCopy2("/source_5927e5bc9419d20b0342ffec",'memory world turn'), 0, Number.MAX_SAFE_INTEGER),
    origin: p.literal(r.origin, 'human-authored', new SfForwardedCopy2("/source_c60e578cf5ef4b823039434a",'memory origin')), noMechanicalAuthority: p.literal(r.noMechanicalAuthority, true, new SfForwardedCopy2("/source_81e153b1eb5d21dbcffd615c",'memory authority')),
    noKnowledgeGrant: p.literal(r.noKnowledgeGrant, true, new SfForwardedCopy2("/source_0295737df69ce7714d9ca984",'memory knowledge')), receiptHash: p.hash(r.receiptHash, new SfForwardedCopy2("/source_0340355b6c6ad921be19c68a",'memory receipt hash')) }
}
export function ttrpgOpenMemoryIntentV1(receipt: TtrpgOpenMemoryReceiptV1) {
  return { viewerKey: receipt.viewerKey, origin: receipt.origin, draft: receipt.draft }
}
export function assertTtrpgOpenManualMemoryInputV1(value: unknown): void {
  p.record(value, ['sessionId', 'commandId', 'baseSequence', 'baseStateHash', 'viewerKey', 'draft'], new SfForwardedCopy2("/source_f527619aecccc9fca05f4ff6",'manual memory command'))
}
export function authorizeTtrpgOpenMemoryDraftV1(draft: TtrpgOpenMemoryDraftV1, authorization: TtrpgOpenAuthorizationV1, viewerKey: string) {
  const seat = authorization.seats.find(s => s.viewerKey === viewerKey)
  if (!seat || seat.controller === 'ai' || seat.assignmentState !== 'claimed' || !seat.consent.sessionLoggingAllowed) p.fail(new SfForwardedCopy("/source_382adc11842f443e87c6137d",'记忆确认需要实际真人席位与记录同意'))
  if (draft.observerKey !== null && draft.observerKey !== 'gm') {
    if (draft.observerKey !== seat.actorKey || !authorization.selectedActorKeys.includes(draft.observerKey)) p.fail(new SfForwardedCopy("/source_d47c8be5d2375f8eacf0a811",'只能确认本人视角的记忆，不能替其他角色确立信念'))
  } else assertTtrpgOpenHumanHostV1(authorization, viewerKey)
  if (draft.audience === 'gm-only' || draft.observerKey === 'gm') {
    assertTtrpgOpenHumanHostV1(authorization, viewerKey)
    if (draft.observerKey !== null && draft.observerKey !== 'gm') p.fail(new SfForwardedCopy("/source_5e15348b9114c1d41c1ef271",'主持私域记忆不能替玩家定义内心'))
  }
  if (draft.audience === 'private' && (draft.observerKey === null
    || draft.knownBy.some(key => key !== 'gm' && !authorization.selectedActorKeys.includes(key)))) p.fail(new SfForwardedCopy("/source_00f2ad89bdcd56fe645b33ed",'私密记忆需要本人确认及明确的本桌知悉角色'))
  if (draft.audience !== 'private' && authorization.seats.some(s => (s.role === 'gm' || s.actorKey !== null && authorization.selectedActorKeys.includes(s.actorKey)) && !s.consent.sessionLoggingAllowed)) p.fail(new SfForwardedCopy("/source_6fabe4114992f29956125711",'本桌尚未共同同意记录共享记忆'))
  const recipientActorKeys = draft.audience === 'public' ? [] : draft.audience === 'party' ? [...authorization.selectedActorKeys].sort()
    : draft.audience === 'private' ? [...draft.knownBy] : ['gm']
  return { seat, recipientActorKeys }
}
