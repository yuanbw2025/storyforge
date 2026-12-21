import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Exact complete Oracle identity delivery; no model or storage authority is inferred here. */
import { parseTtrpgOpenOracleRuntimeReferencePolicyV1, parseTtrpgOpenNormalizationRuntimeReferencePolicyV1,
  type TtrpgOpenOracleRuntimeReferencePolicyV1, type TtrpgOpenNormalizationRuntimeReferencePolicyV1 } from './open-runtime-entity-references'
import type { TtrpgOpenOracleReviewV1 } from './open-oracle-review'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import * as p from './open-contract-parse'

interface OracleIdentityScope {
  schema: 'storyforge.ttrpg-open-oracle-instance-identity-scope'; version: 1;
  oracleSourceRef: TtrpgOpenSourceRefV1; audience: 'public' | 'party' | 'gm-only'; recipientActorKeys: string[];
  runtimeSourceHash: string; rulePackContentHash: string; snapshotHash: string;
  references: Array<{ entityRef: string; kind: 'actor' | 'location' | 'item'; audience: 'public' | 'party' | 'private' | 'gm-only'; knownByActorKeys: string[]; sourceRef: TtrpgOpenSourceRefV1 }>;
}
/** Guidance is still constrained by its original consumer grants; an Oracle cannot make party prose public. */
export function isTtrpgOpenOracleRuntimeGuidanceVisibleV1(policy: Pick<TtrpgOpenOracleRuntimeReferencePolicyV1, 'audience' | 'recipientActorKeys'>, audience: string, knownBy: readonly string[]): boolean {
  if (audience === 'public') return true
  if (policy.audience === 'public') return false
  if (audience === 'party') return !knownBy.length || policy.recipientActorKeys.every(key => knownBy.includes(key))
  return policy.audience === 'gm-only' && (audience === 'gm-only' || audience === 'private' && knownBy.includes('gm'))
}
/** Original template, operation and plan bytes stay in the internal call proof, including for a public Oracle. */
export function projectTtrpgOpenOracleRuntimeIdentityScopeV1(value: TtrpgOpenOracleRuntimeReferencePolicyV1): OracleIdentityScope {
  const policy = parseTtrpgOpenOracleRuntimeReferencePolicyV1(value)
  return { schema: 'storyforge.ttrpg-open-oracle-instance-identity-scope', version: 1, oracleSourceRef: policy.oracleSourceRef,
    audience: policy.audience, recipientActorKeys: policy.recipientActorKeys, runtimeSourceHash: policy.references.runtimeSourceHash,
    rulePackContentHash: policy.references.rulePackContentHash, snapshotHash: policy.references.snapshotHash,
    references: policy.references.references.map(row => ({ entityRef: row.entityRef, kind: row.kind, audience: row.audience,
      knownByActorKeys: row.recipientActorKeys, sourceRef: row.sourceRef })) }
}
/** The current read projection is separate from the immutable original creation policy. */
export function projectTtrpgOpenNormalizationRuntimeIdentityScopeV1(value: TtrpgOpenNormalizationRuntimeReferencePolicyV1): OracleIdentityScope {
  const policy = parseTtrpgOpenNormalizationRuntimeReferencePolicyV1(value)
  return { ...projectTtrpgOpenOracleRuntimeIdentityScopeV1(policy.oraclePolicy), recipientActorKeys: policy.recipientActorKeys }
}
export function projectTtrpgOpenNormalizationRuntimeReviewInputV1(policy: TtrpgOpenNormalizationRuntimeReferencePolicyV1, review: TtrpgOpenOracleReviewV1) {
  if (stable(policy.reviewSourceRef) !== stable(review.sourceRef) || policy.reviewHash !== review.reviewHash || review.normalizationOf
    || review.interpretationDecision !== 'accept' || stable(review.oracleSourceRef) !== stable(policy.oraclePolicy.oracleSourceRef)
    || review.audience !== policy.oraclePolicy.audience) p.fail(new SfForwardedCopy("/source_707aeff2ec01e0928c609392",'实例归一交付需要准确原已接受解释，不能替换来源'))
  return { schema: 'storyforge.ttrpg-open-gm-fact-normalization-input', version: 2, runtimeIdentityScope: projectTtrpgOpenNormalizationRuntimeIdentityScopeV1(policy),
    sourceRef: review.sourceRef, reviewHash: review.reviewHash, oracleSourceRef: review.oracleSourceRef, interpretation: review.interpretation, audience: review.audience,
    discardedProposals: review.choices.filter(choice => choice.decision === 'discard').map(choice => review.proposals[choice.proposalIndex]),
    adoptedFactKeys: review.adoptedFactKeys, worldWriteBackForbidden: true, outputIsCandidate: true }
}
function parseIdentityScope(value: unknown): OracleIdentityScope {
  const r = p.record(value, ['schema', 'version', 'oracleSourceRef', 'audience', 'recipientActorKeys', 'runtimeSourceHash', 'rulePackContentHash', 'snapshotHash', 'references'], new SfForwardedCopy2("/source_f3da90473bd617ffa1d7acc6",'Oracle identity scope'))
  const references = p.list(r.references, new SfForwardedCopy4("/source_081a2e678bfc74d5c251adf7",'Oracle delivered references'), value => {
    const row = p.record(value, ['entityRef', 'kind', 'audience', 'knownByActorKeys', 'sourceRef'], new SfForwardedCopy2("/source_9f5725e67e5c954f70701f4a",'Oracle delivered reference'))
    return { entityRef: p.key(row.entityRef, new SfForwardedCopy3("/source_bc94169592cf6a97c30e3afc",'Oracle instance')), kind: p.oneOf(row.kind, ['actor', 'location', 'item'], new SfForwardedCopy2("/source_0f5e66358dbc6ddbebd9c88f",'Oracle instance kind')),
      audience: p.oneOf(row.audience, p.AUDIENCES, new SfForwardedCopy2("/source_54645d21f4098ed078b0ca9a",'Oracle instance audience')), knownByActorKeys: p.keys(row.knownByActorKeys, new SfForwardedCopy4("/source_39db08d9894a73959fc7f84b",'Oracle instance recipients'), 1000), sourceRef: parseTtrpgOpenSourceRefV1(row.sourceRef) }
  }, 10000, 1)
  p.unique(references.map(row => row.entityRef), new SfForwardedCopy2("/source_57b9e41fe40669c8a6770dda",'Oracle delivered identities'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-oracle-instance-identity-scope', new SfForwardedCopy2("/source_7a49419e7f30d3edfc9451b9",'Oracle identity scope schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_8a352f78cf6e45fb45b43945",'Oracle identity scope version')),
    oracleSourceRef: parseTtrpgOpenSourceRefV1(r.oracleSourceRef), audience: p.oneOf(r.audience, ['public', 'party', 'gm-only'], new SfForwardedCopy2("/source_43960ff6986512aebd37193f",'Oracle input scope audience')),
    recipientActorKeys: p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_17b3a3275cae7c82ba642dc2",'Oracle scope recipients'), 1000), runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_e9b013b413e99e044da48f0d",'Oracle scope source')),
    rulePackContentHash: p.hash(r.rulePackContentHash, new SfForwardedCopy2("/source_0056d9a789946402a0f5b4e2",'Oracle scope rules')), snapshotHash: p.hash(r.snapshotHash, new SfForwardedCopy2("/source_d9ae96f983084658a352178b",'Oracle internal identity snapshot')), references }
}
export function ttrpgOpenOracleRuntimeDeliveryPolicyV1(contractValue: unknown, packetValue: unknown) {
  const contract = p.object(contractValue, new SfForwardedCopy2("/source_b47cf17f20decb3a2f149e07",'Oracle delivery contract')), packet = p.object(packetValue, new SfForwardedCopy2("/source_78ed3ef1e09fbd7630aeede5",'Oracle delivery input'))
  if (contract.version !== 2 && packet.version !== 2) {
    if ('runtimeEntityReferencePolicy' in contract || 'runtimeEntityReferencePolicy' in packet || 'runtimeIdentityScope' in contract || 'runtimeIdentityScope' in packet) p.fail(new SfForwardedCopy("/source_040eb783867dc37fe9f3f3f2",'旧 Oracle 正文不能夹带新实例策略'))
    return undefined
  }
  p.exact(contract, ['schema', 'version', 'runtimeIdentityScope', 'instanceIdentitiesDoNotGrantMechanics', 'actorKey', 'selectedActorKeys',
    'rulePackContentHash', 'worldReleaseHash', 'factPolicy', 'rawOutcomeIsFinal', 'outputIsCandidate', 'mechanicalOwnersAndPlayerDecisionsForbidden', 'noWorldWriteBack'], new SfForwardedCopy2("/source_126d22b35f895bda1c0f473d",'Oracle versioned contract'))
  p.exact(packet, ['schema', 'version', 'runtimeIdentityScope', 'sourceRef', 'audience', 'outcome', 'interpretationPolicy',
    'permittedFrozenFacts', 'permittedSessionFacts', 'permittedEntityRefs'], new SfForwardedCopy2("/source_246cfeef0afe83f04e016a48",'Oracle versioned full input'))
  const policy = parseIdentityScope(packet.runtimeIdentityScope)
  if (contract.version !== 2 || packet.version !== 2 || contract.schema !== 'storyforge.ttrpg-open-gm-oracle-contract'
    || packet.schema !== 'storyforge.ttrpg-open-gm-oracle-input' || stable(contract.runtimeIdentityScope) !== stable(policy)
    || stable(policy.oracleSourceRef) !== stable(packet.sourceRef) || policy.audience !== packet.audience
    || stable(contract.selectedActorKeys) !== stable(policy.recipientActorKeys)) p.fail(new SfForwardedCopy("/source_20f298b9ec5bec1e9ae7fdeb",'新版 Oracle 正文缺少同一原咨询、准确接收者和完整读取合同'))
  const entities = p.list(packet.permittedEntityRefs, new SfForwardedCopy4("/source_97546315e48ce9f66547d018",'Oracle actual delivered identities'), value => p.object(value, new SfForwardedCopy2("/source_01f1c93b09f0b90930a9eca8",'Oracle delivered identity')), 10000)
  const dynamic = entities.filter(row => Object.prototype.hasOwnProperty.call(row, 'runtimeOrigin'))
  for (const row of entities.filter(row => !Object.prototype.hasOwnProperty.call(row, 'runtimeOrigin'))) {
    p.exact(row, ['entityRef', 'kind', 'audience', 'knownByActorKeys', 'playerControlled'], new SfForwardedCopy2("/source_695cad45097aefac37350077",'Oracle frozen identity'))
  }
  if (dynamic.length !== policy.references.length) p.fail(new SfForwardedCopy("/source_dc953f0ae62503e0df30c5fa",'Oracle 实例目录与实际完整正文不一致'))
  for (const origin of policy.references) {
    const matches = dynamic.filter(row => row.entityRef === origin.entityRef)
    if (matches.length !== 1) p.fail(new SfForwardedCopy("/source_c07448df07e259f3afe41245",'Oracle 缺少本次原实例的完整身份正文'))
    const row = p.record(matches[0], ['entityRef', 'kind', 'audience', 'knownByActorKeys', 'playerControlled', 'name', 'runtimeOrigin'], new SfForwardedCopy2("/source_bcde56fc822bdb740989aebd",'Oracle instance identity body'))
    p.text(row.name, new SfForwardedCopy2("/source_5187744e8feb88fd98d5faa6",'Oracle instance name'), 20000)
    if (stable(row.runtimeOrigin) !== stable(origin) || row.kind !== origin.kind || row.audience !== origin.audience
      || stable(row.knownByActorKeys) !== stable(origin.knownByActorKeys) || row.playerControlled !== false) p.fail(new SfForwardedCopy("/source_649952031411be03afff7a10",'Oracle 实例正文更换了原创建或准确接收者'))
  }
  return policy
}
export function reviewTtrpgOpenOracleRuntimeDeliveryV1(policy: TtrpgOpenOracleRuntimeReferencePolicyV1,
  snapshots: ReadonlyArray<{ sourceKey?: string; content: unknown }>) {
  reviewIdentityDelivery(projectTtrpgOpenOracleRuntimeIdentityScopeV1(policy), snapshots)
}
function reviewIdentityDelivery(expected: OracleIdentityScope, snapshots: ReadonlyArray<{ sourceKey?: string; content: unknown }>) {
  const rows = snapshots.filter(row => row.sourceKey === 'ttrpgOpenGmOracleInput').map(row => {
    if (typeof row.content !== 'string') p.fail(new SfForwardedCopy("/source_168a49e761c655ea0f3d9959",'Oracle 来源需要实际完整 JSON 正文'))
    return p.object(p.json(row.content), new SfForwardedCopy2("/source_16b94a17c226a6eda6a2f73c",'Oracle full source'))
  })
  const contracts = rows.filter(row => row.schema === 'storyforge.ttrpg-open-gm-oracle-contract'), packets = rows.filter(row => row.schema === 'storyforge.ttrpg-open-gm-oracle-input')
  if (contracts.length !== 1 || packets.length !== 1 || stable(ttrpgOpenOracleRuntimeDeliveryPolicyV1(contracts[0], packets[0])) !== stable(expected)) p.fail(new SfForwardedCopy("/source_ad979477f623fa389544cd12",'原 Oracle 实例策略没有通过登记来源实际完整交付'))
  return rows
}
export function reviewTtrpgOpenNormalizationRuntimeDeliveryV1(policy: TtrpgOpenNormalizationRuntimeReferencePolicyV1,
  snapshots: ReadonlyArray<{ sourceKey?: string; content: unknown }>, review: TtrpgOpenOracleReviewV1) {
  const rows = reviewIdentityDelivery(projectTtrpgOpenNormalizationRuntimeIdentityScopeV1(policy), snapshots)
  const reviews = rows.filter(row => row.schema === 'storyforge.ttrpg-open-gm-fact-normalization-input')
  if (rows.length !== 3 || reviews.length !== 1 || stable(reviews[0]) !== stable(projectTtrpgOpenNormalizationRuntimeReviewInputV1(policy, review))) {
    p.fail(new SfForwardedCopy("/source_12ef8ada3cbad4c045290827",'实例归一必须实际完整交付同一原已接受解释、创建范围和真实弃用决定，目录或摘要不能代替'))
  }
}
