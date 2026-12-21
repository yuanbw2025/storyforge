import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Ephemeral human review; no model artifact, stored authority or permission is inferred from a hash. */
import type { WorkspaceScope } from '../types'
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenOracleFactProposalV1, type TtrpgOpenOracleFactProposalV1 } from './open-fact-ledger'
import * as p from './open-contract-parse'

export const TTRPG_FACT_PREDICATE_LABELS_V1 = { exists: '存在', 'located-at': '位于', owns: '拥有', knows: '了解',
  'allied-with': '结盟', 'hostile-to': '敌对', owes: '欠有债务', promised: '有承诺', damaged: '受损', destroyed: '已毁坏', blocked: '受阻', open: '开放' }
export const TTRPG_FACT_KIND_LABELS_V1 = { entity: '对象', relation: '关系', state: '状态', 'event-truth': '事件真相', location: '地点', item: '物品' }
export const TTRPG_FACT_AUDIENCE_LABELS_V1 = { 'gm-only': '仅主持', private: '指定角色', party: '本次队伍', public: '公开' }
export const ttrpgOpenFactScalarLabelV1 = (value: string | number | boolean) => typeof value === 'boolean' ? value ? '成立' : '不成立' : String(value)
export type TtrpgOpenFactDeskChangeV1 = { kind: 'assert'; oracleSourceRef: TtrpgOpenSourceRefV1; proposal: TtrpgOpenOracleFactProposalV1;
  referencePolicy: 'release-only-v1' | 'committed-runtime-entities-v1'; candidateHash: string } | { kind: 'retire'; factKey: string; reason: string }
export interface TtrpgOpenFactDeskReviewV1 {
  schema: 'storyforge.ttrpg-open-human-fact-review'; version: 1; scope: WorkspaceScope; sessionId: number; sessionKey: string;
  viewerKey: string; runtimeSourceHash: string; envelope: { commandId: string; baseSequence: number; baseStateHash: string };
  change: TtrpgOpenFactDeskChangeV1; rows: Array<{ label: string; value: string }>; reviewHash: string;
}
export function parseTtrpgOpenFactDeskReviewV1(value: unknown): TtrpgOpenFactDeskReviewV1 {
  const r = p.record(value, ['schema', 'version', 'scope', 'sessionId', 'sessionKey', 'viewerKey', 'runtimeSourceHash', 'envelope', 'change', 'rows', 'reviewHash'], new SfForwardedCopy("/source_31e17c8daa8918383e2fdb3e",'human fact review'))
  const scope = p.record(r.scope, ['projectId', 'worldId', 'workId'], new SfForwardedCopy("/source_736b95ab8ff5ebc3f9005599",'fact review scope')), envelope = p.record(r.envelope, ['commandId', 'baseSequence', 'baseStateHash'], new SfForwardedCopy("/source_c4d012a2e8027e12e4e6fc28",'fact review command'))
  const action = p.object(r.change, new SfForwardedCopy("/source_c0002930c8c7448fb6e2dd2c",'fact review change'))
  let change: TtrpgOpenFactDeskChangeV1
  if (action.kind === 'assert') {
    p.exact(action, ['kind', 'oracleSourceRef', 'proposal', 'referencePolicy', 'candidateHash'], new SfForwardedCopy("/source_f625089ee60520b6499f9dd6",'fact assertion review'))
    change = { kind: 'assert', oracleSourceRef: parseTtrpgOpenSourceRefV1(action.oracleSourceRef), proposal: parseTtrpgOpenOracleFactProposalV1(action.proposal),
      referencePolicy: p.oneOf(action.referencePolicy, ['release-only-v1', 'committed-runtime-entities-v1'], new SfForwardedCopy("/source_b1ff7a6a00fff2347f2a247a",'fact reference decision')), candidateHash: p.hash(action.candidateHash, new SfForwardedCopy("/source_fe942d52001cfcba91be9204",'fact assertion candidate')) }
  } else {
    p.exact(action, ['kind', 'factKey', 'reason'], new SfForwardedCopy("/source_f8d3d4b03f26503b3564dac1",'fact retirement review'))
    change = { kind: p.literal(action.kind, 'retire', new SfForwardedCopy("/source_409b3dc5532005c254d73036",'fact review action')), factKey: p.key(action.factKey, new SfForwardedCopy2("/source_ab622ced5f1443d9696d2376",'retired fact')), reason: p.text(action.reason, new SfForwardedCopy("/source_c9c24894bd3b242489217a8a",'retirement reason'), 1000) }
  }
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-human-fact-review', new SfForwardedCopy("/source_7c21548ee15d0358f876a94c",'fact review schema')), version: p.literal(r.version, 1, new SfForwardedCopy("/source_3c18423dee8681aa3cbb055a",'fact review version')),
    scope: { projectId: p.integer(scope.projectId, new SfForwardedCopy("/source_cdf88c933ac878963193bf9e",'fact project'), 1), worldId: p.integer(scope.worldId, new SfForwardedCopy("/source_f9651c7d25d7df4a64cfcf47",'fact world'), 1), workId: p.integer(scope.workId, new SfForwardedCopy("/source_36c70f5dc4a60cfc7b0beda6",'fact work'), 1) },
    sessionId: p.integer(r.sessionId, new SfForwardedCopy("/source_634d92680d209cbf44327fdb",'fact session'), 1), sessionKey: p.key(r.sessionKey, new SfForwardedCopy2("/source_cdea679b169f8aacca674bc2",'fact session identity')), viewerKey: p.key(r.viewerKey, new SfForwardedCopy2("/source_d81ba034d2cf15d228f4cc9f",'fact human viewer')),
    runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy("/source_3783fd5b68cfab3482e30e76",'fact runtime source')), envelope: { commandId: p.key(envelope.commandId, new SfForwardedCopy2("/source_83b0b75e508a693eab421bde",'fact original command')),
      baseSequence: p.integer(envelope.baseSequence, new SfForwardedCopy("/source_403d87920f65298603f756ad",'fact original sequence')), baseStateHash: p.hash(envelope.baseStateHash, new SfForwardedCopy("/source_5e8f1c7ddb66595769324c3a",'fact original state')) }, change,
    rows: p.list(r.rows, new SfForwardedCopy3("/source_a6be2de090474c7a245bdccf",'fact review rows'), row => { const v = p.record(row, ['label', 'value'], new SfForwardedCopy("/source_240370910bc55af0068e2f18",'fact review row')); return { label: p.text(v.label, new SfForwardedCopy("/source_5a350ea44b402ec1102af6fe",'review label'), 200), value: p.text(v.value, new SfForwardedCopy("/source_9fe3b1a7bb7ddfd3b196ed27",'review text'), 2_000_000) } }, 30, 1),
    reviewHash: p.hash(r.reviewHash, new SfForwardedCopy("/source_8040fa2d80b6212049c3f94d",'human fact review digest')) }
}
