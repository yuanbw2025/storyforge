import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Portable author-review material. Integrity checking never grants world adoption or authenticates its sender. */
import type { WorldReferenceV1, ProductRuntimeEventType } from '../types'
import { PRODUCT_RUNTIME_EVENT_TYPES } from '../types'
import { validatePortableWorldReferenceV1 } from '../world-engine/world-reference'
import { hashProductProductionValueV2 as hash } from '../product-production/hash'
import { parseTtrpgOpenFactEntryV1, ttrpgOpenFactIdentityV1, hashTtrpgOpenOracleFactCandidateV1,
  ttrpgOpenOracleFactProposalFromFactV1, ttrpgOpenFactSourceEventRefV1, type TtrpgOpenFactEntryV1 } from './open-fact-ledger'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import { frozenFact } from './open-content-predicates'
import type { TtrpgOpenFrozenFactV1 } from './open-contract'
import { ttrpgSessionFactsConflictV1, type TtrpgSessionFactV1 } from './session-facts'
import * as p from './open-contract-parse'

export const MAX_TTRPG_WORLD_PATCH_BYTES_V1 = 32 * 1024 * 1024

export interface TtrpgWorldPatchSourceV1 {
  worldReference: WorldReferenceV1; packageHash: string; releaseUid: string; releaseVersion: number;
  releaseIdentityHash: string; sourcePlanHash: string; sourceManifestHash: string; confirmedBriefHash: string;
  lineageHash: string; buildManifestHash: string; productInstanceKey: string; frozenIndexHash: string; rulePackContentHash: string; sourceBundleHash: string;
}
export interface TtrpgWorldPatchEventV1 { sourceRef: TtrpgOpenSourceRefV1; type: ProductRuntimeEventType; payloadHash: string }
export interface TtrpgWorldPatchFactV1 {
  entry: TtrpgOpenFactEntryV1; entryHash: string; confirmationEvent: TtrpgWorldPatchEventV1; oracleEvent: TtrpgWorldPatchEventV1;
}
export interface TtrpgWorldPatchCandidateV1 {
  schema: 'storyforge.ttrpg-world-patch-review'; version: 1; purpose: 'author-review-only';
  source: TtrpgWorldPatchSourceV1;
  cutpoint: { sessionKey: string; throughSequence: number; stateHash: string; eventPrefixHash: string;
    ancestors: Array<{ sessionKey: string; throughSequence: number; evidenceHash: string }> };
  includePrivate: boolean; includeGmOnly: boolean;
  decisions: Array<{ factKey: string; decision: 'selected-for-review' | 'pending' }>;
  facts: TtrpgWorldPatchFactV1[]; frozenComparisons: TtrpgOpenFrozenFactV1[];
  conflicts: Array<{ factKey: string; against: string; reason: 'frozen-invariant-conflict' | 'frozen-initial-state-difference' }>;
  exportedAt: number; reviewHash: string;
}
/** A new seat never gains historical party/private knowledge just by taking over as host. */
export function ttrpgWorldPatchFactVisibleV1(fact: Pick<TtrpgSessionFactV1, 'audience' | 'knownBy'>,
  reader: { isHumanGm: boolean; actorKey: string | null; includePrivate: boolean; includeGmOnly: boolean }): boolean {
  const knows = reader.actorKey !== null && fact.knownBy.includes(reader.actorKey)
  return fact.audience === 'public' || fact.audience === 'party' && (reader.isHumanGm || knows)
    || fact.audience === 'private' && reader.includePrivate && (reader.isHumanGm || knows)
    || fact.audience === 'gm-only' && reader.includeGmOnly && reader.isHumanGm
}
function parseReference(value: unknown): WorldReferenceV1 {
  const r = p.record(value, ['schema', 'version', 'worldCode', 'releaseUid', 'releaseVersion', 'releaseHash', 'localReleaseRecordId', 'manifestIdentity', 'capabilityIdentity', 'referenceHash'], new SfForwardedCopy2("/source_6c1a4fe5bd3bb87ccb3c53d1",'patch world reference'))
  const m = p.record(r.manifestIdentity, ['schema', 'version', 'semanticContract', 'schemaHash'], new SfForwardedCopy2("/source_5dfef99181e75137d1e1e08b",'patch world manifest'))
  const c = p.record(r.capabilityIdentity, ['catalogHash', 'profileHash'], new SfForwardedCopy2("/source_e3c62a057cdb060f148d285a",'patch world capabilities'))
  return { schema: p.literal(r.schema, 'storyforge.world-reference', new SfForwardedCopy2("/source_91416ad6f143ed4884ca1904",'world schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_7ab9bb62cdddffee96a1c9ca",'world version')),
    worldCode: p.text(r.worldCode, new SfForwardedCopy2("/source_e2c06b314a53c9bf6b7490ec",'world code'), 200), releaseUid: p.text(r.releaseUid, new SfForwardedCopy2("/source_90d3c8b349af9da341665d03",'world uid'), 500), releaseVersion: p.integer(r.releaseVersion, new SfForwardedCopy2("/source_5d9259c2b73714aaa5494658",'world release version'), 1),
    releaseHash: p.hash(r.releaseHash, new SfForwardedCopy2("/source_cd0f6967bb410c568bd3809f",'world release hash')), localReleaseRecordId: p.literal(r.localReleaseRecordId, 0, new SfForwardedCopy2("/source_0598d075dc086b8524616083",'portable locator')),
    referenceHash: p.hash(r.referenceHash, new SfForwardedCopy2("/source_82ddbe187c8fd1db0dd08e4d",'world reference hash')),
    manifestIdentity: { schema: p.literal(m.schema, 'storyforge.world-release', new SfForwardedCopy2("/source_b0fc306a34a088c86c5e496d",'world manifest schema')), version: p.literal(m.version, 3, new SfForwardedCopy2("/source_5008f512ec3e110e238f316d",'world manifest version')), semanticContract: p.literal(m.semanticContract, 3, new SfForwardedCopy2("/source_b0a1e36435547332399bcb55",'world semantic contract')), schemaHash: p.hash(m.schemaHash, new SfForwardedCopy2("/source_c3139f2a9139092e69c72ab1",'world schema hash')) },
    capabilityIdentity: { catalogHash: p.hash(c.catalogHash, new SfForwardedCopy2("/source_660b828fae0959058f9adad9",'catalog hash')), profileHash: p.hash(c.profileHash, new SfForwardedCopy2("/source_5a302ec82fd2e379ad2e7de8",'profile hash')) } }
}
export function parseTtrpgWorldPatchSourceV1(value: unknown): TtrpgWorldPatchSourceV1 {
  const r = p.record(value, ['worldReference', 'packageHash', 'releaseUid', 'releaseVersion', 'releaseIdentityHash', 'sourcePlanHash', 'sourceManifestHash', 'confirmedBriefHash', 'lineageHash', 'buildManifestHash', 'productInstanceKey', 'frozenIndexHash', 'rulePackContentHash', 'sourceBundleHash'], new SfForwardedCopy2("/source_66164729a87712bdc42c84e3",'patch immutable source'))
  return { worldReference: parseReference(r.worldReference), packageHash: p.hash(r.packageHash, new SfForwardedCopy2("/source_f6730791e07c0d007db0650c",'package hash')), releaseUid: p.text(r.releaseUid, new SfForwardedCopy2("/source_4de68a07c2806c8ddf2df883",'release uid'), 1000),
    releaseVersion: p.integer(r.releaseVersion, new SfForwardedCopy2("/source_e30be7f46703fea7aa958774",'release version'), 1), releaseIdentityHash: p.hash(r.releaseIdentityHash, new SfForwardedCopy2("/source_b493f97a43fe07b2a5121ed3",'release identity')),
    sourcePlanHash: p.hash(r.sourcePlanHash, new SfForwardedCopy2("/source_19a3c128439428280f834130",'source plan')), sourceManifestHash: p.hash(r.sourceManifestHash, new SfForwardedCopy2("/source_10a0bfb672905dc3609003f3",'source manifest')),
    confirmedBriefHash: p.hash(r.confirmedBriefHash, new SfForwardedCopy2("/source_1f85b92a03d2e89da80e4eaa",'confirmed brief')), lineageHash: p.hash(r.lineageHash, new SfForwardedCopy2("/source_d8d8b7edb867b1b5073615f5",'release lineage')), buildManifestHash: p.hash(r.buildManifestHash, new SfForwardedCopy2("/source_264fb75cf2f82c04eb95ee02",'build manifest')),
    productInstanceKey: p.key(r.productInstanceKey, new SfForwardedCopy3("/source_e337b9d4bc5eae27bd787206",'product instance')), frozenIndexHash: p.hash(r.frozenIndexHash, new SfForwardedCopy2("/source_d2cad581c66fda72c14a32c8",'frozen index')), rulePackContentHash: p.hash(r.rulePackContentHash, new SfForwardedCopy2("/source_8f9504ef1f2c7ba462a28471",'frozen rules')), sourceBundleHash: p.hash(r.sourceBundleHash, new SfForwardedCopy2("/source_330ff6467094456097bc2d6a",'source bundle')) }
}
function parseEvent(value: unknown): TtrpgWorldPatchEventV1 {
  const r = p.record(value, ['sourceRef', 'type', 'payloadHash'], new SfForwardedCopy2("/source_04641ff9abcc491572083ca6",'patch original event'))
  return { sourceRef: parseTtrpgOpenSourceRefV1(r.sourceRef), type: p.oneOf(r.type, PRODUCT_RUNTIME_EVENT_TYPES, new SfForwardedCopy2("/source_e9d014ed37eaff6d266b975a",'original event type')), payloadHash: p.hash(r.payloadHash, new SfForwardedCopy2("/source_c3ae7358009cb995edf58a1c",'original event hash')) }
}
export function ttrpgWorldPatchConflictsV1(facts: readonly TtrpgWorldPatchFactV1[], frozen: readonly TtrpgOpenFrozenFactV1[]): TtrpgWorldPatchCandidateV1['conflicts'] {
  return facts.flatMap(({ entry: { fact } }) => frozen.filter(f => ttrpgSessionFactsConflictV1(fact, { ...fact, ...f, knownBy: f.knownByActorKeys }))
    .map(f => ({ factKey: fact.factKey, against: f.factKey, reason: f.authority === 'invariant' ? 'frozen-invariant-conflict' as const : 'frozen-initial-state-difference' as const })))
}
export function parseTtrpgWorldPatchCandidateV1(value: unknown): TtrpgWorldPatchCandidateV1 {
  if (typeof value === 'string' && (value.length > MAX_TTRPG_WORLD_PATCH_BYTES_V1 || new TextEncoder().encode(value).byteLength > MAX_TTRPG_WORLD_PATCH_BYTES_V1)) p.fail(new SfForwardedCopy("/source_4104c702b56679452c1ec6a5",'补丁文件超过 32 MB'))
  const r = p.record(p.json(value), ['schema', 'version', 'purpose', 'source', 'cutpoint', 'includePrivate', 'includeGmOnly', 'decisions', 'facts', 'frozenComparisons', 'conflicts', 'exportedAt', 'reviewHash'], new SfForwardedCopy2("/source_dd4fa7eb2d2afff9840f6a6a",'world patch'))
  const c = p.record(r.cutpoint, ['sessionKey', 'throughSequence', 'stateHash', 'eventPrefixHash', 'ancestors'], new SfForwardedCopy2("/source_de45423c9a37f2830338d951",'patch cutpoint'))
  const ancestors = p.list(c.ancestors, new SfForwardedCopy4("/source_ccbb0f678731017a143cb88a",'patch ancestors'), value => {
    const a = p.record(value, ['sessionKey', 'throughSequence', 'evidenceHash'], new SfForwardedCopy2("/source_b3e961aee3219a342ce84d49",'patch ancestor'))
    return { sessionKey: p.key(a.sessionKey, new SfForwardedCopy3("/source_994c386b34d2c62941dcde9a",'ancestor session')), throughSequence: p.integer(a.throughSequence, new SfForwardedCopy2("/source_194e90c4d8beced1b4a5c5e3",'ancestor cutpoint'), 0, Number.MAX_SAFE_INTEGER), evidenceHash: p.hash(a.evidenceHash, new SfForwardedCopy2("/source_d56b10caa63fe7c521094f2a",'ancestor hash')) }
  }, 1000)
  const decisions = p.list(r.decisions, new SfForwardedCopy4("/source_f523e34cc523d43a0b1cf697",'patch decisions'), value => { const d = p.record(value, ['factKey', 'decision'], new SfForwardedCopy2("/source_9bd7511ef078c5e03b4bbec5",'patch decision')); return { factKey: p.key(d.factKey, new SfForwardedCopy3("/source_fbad5ceb86b7be031b14af4f",'decision fact')), decision: p.oneOf(d.decision, ['selected-for-review', 'pending'], 'decision') } }, 100000)
  const facts = p.list(r.facts, new SfForwardedCopy4("/source_c41d3900dc4229222e596994",'patch facts'), value => { const f = p.record(value, ['entry', 'entryHash', 'confirmationEvent', 'oracleEvent'], new SfForwardedCopy2("/source_a57774005385c6e22413495e",'patch fact')); return { entry: parseTtrpgOpenFactEntryV1(f.entry), entryHash: p.hash(f.entryHash, new SfForwardedCopy2("/source_dbdd8f57c2fd92cf6f6409cb",'entry hash')), confirmationEvent: parseEvent(f.confirmationEvent), oracleEvent: parseEvent(f.oracleEvent) } }, 100000)
  const conflicts = p.list(r.conflicts, new SfForwardedCopy4("/source_3bd0f14f121d89437dd79040",'patch conflicts'), value => { const f = p.record(value, ['factKey', 'against', 'reason'], new SfForwardedCopy2("/source_6d2a06153ff1cba01eff38ad",'patch conflict')); return { factKey: p.key(f.factKey, new SfForwardedCopy3("/source_ef4f78540164d16a3613c60f",'conflicting fact')), against: p.key(f.against, new SfForwardedCopy3("/source_ce234ee41e6680250e385979",'frozen fact')), reason: p.oneOf(f.reason, ['frozen-invariant-conflict', 'frozen-initial-state-difference'], new SfForwardedCopy2("/source_36d76557635387bec5794446",'conflict reason')) } }, 100000)
  const result: TtrpgWorldPatchCandidateV1 = { schema: p.literal(r.schema, 'storyforge.ttrpg-world-patch-review', new SfForwardedCopy2("/source_42cc26f141858f40af56d631",'patch schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_4e738f967348ae8b3b6e38ca",'patch version')), purpose: p.literal(r.purpose, 'author-review-only', new SfForwardedCopy2("/source_51e7190737c0b58445194d3e",'patch purpose')), source: parseTtrpgWorldPatchSourceV1(r.source),
    cutpoint: { sessionKey: p.key(c.sessionKey, new SfForwardedCopy3("/source_a800f3835e65584d49956391",'current session')), throughSequence: p.integer(c.throughSequence, new SfForwardedCopy2("/source_8bf1ccda9800a16c6c24b5c6",'current cutpoint'), 1, Number.MAX_SAFE_INTEGER), stateHash: p.hash(c.stateHash, new SfForwardedCopy2("/source_77073471351e6dca2b7bb74f",'cutpoint state')), eventPrefixHash: p.hash(c.eventPrefixHash, new SfForwardedCopy2("/source_ef601989b1245d93dbf93111",'event prefix')), ancestors },
    includePrivate: p.bool(r.includePrivate, new SfForwardedCopy2("/source_5d2804b85038ac53c3a23329",'include private')), includeGmOnly: p.bool(r.includeGmOnly, new SfForwardedCopy2("/source_a23cd88c0f2fa2dd9574809b",'include GM')), decisions, facts,
    frozenComparisons: p.list(r.frozenComparisons, new SfForwardedCopy4("/source_21a934a96fd47d889db7bc11",'frozen comparisons'), frozenFact, 20000), conflicts, exportedAt: p.integer(r.exportedAt, new SfForwardedCopy2("/source_0db1938f7b639e6febec80e5",'export time'), 1, Number.MAX_SAFE_INTEGER), reviewHash: p.hash(r.reviewHash, new SfForwardedCopy2("/source_0eef45853fe708d6a0d061bf",'review hash')) }
  p.unique(ancestors.map(a => a.sessionKey), new SfForwardedCopy2("/source_f17d424f3c5cb64a6a5cca98",'ancestor sessions')); p.unique(decisions.map(d => d.factKey), new SfForwardedCopy2("/source_74ee0974deec06cd99aafafc",'decision facts')); p.unique(facts.map(f => f.entry.fact.factKey), new SfForwardedCopy2("/source_737db3a251bbe20659cede0e",'selected facts')); p.unique(result.frozenComparisons.map(f => f.factKey), new SfForwardedCopy2("/source_cb128c73683a0ed1ee64aa15",'comparison facts'))
  if (ancestors.some(a => a.sessionKey === result.cutpoint.sessionKey) || JSON.stringify(decisions.filter(d => d.decision === 'selected-for-review').map(d => d.factKey)) !== JSON.stringify(facts.map(f => f.entry.fact.factKey))) p.fail(new SfForwardedCopy("/source_b9dae668bd40cd4a4e282e03",'补丁选择与来源身份不一致'))
  for (const item of [...facts.map(f => f.entry.fact), ...result.frozenComparisons]) {
    if (item.audience === 'gm-only' && !result.includeGmOnly || item.audience === 'private' && !result.includePrivate) p.fail(new SfForwardedCopy("/source_b8dcca1cda9e692c7f9c6cc1",'补丁私密资料未经明确选择'))
  }
  const limits = new Map([...ancestors.map(a => [a.sessionKey, a.throughSequence] as const), [result.cutpoint.sessionKey, result.cutpoint.throughSequence]])
  const order = [...ancestors.map(a => a.sessionKey), result.cutpoint.sessionKey]
  for (const f of facts) {
    for (const event of [f.confirmationEvent, f.oracleEvent]) if (event.sourceRef.sequence > (limits.get(event.sourceRef.sessionKey) ?? -1)) p.fail(new SfForwardedCopy("/source_f2346e5c2731b862101d570f",'补丁来源超出真实分支切点'))
    if (JSON.stringify(f.entry.sourceRef) !== JSON.stringify(f.confirmationEvent.sourceRef) || JSON.stringify(f.entry.oracleSourceRef) !== JSON.stringify(f.oracleEvent.sourceRef)
      || !['ttrpg.fact.asserted', 'ttrpg.open.oracle.reviewed'].includes(f.confirmationEvent.type) || f.oracleEvent.type !== 'ttrpg.oracle.consulted') p.fail(new SfForwardedCopy("/source_6cbf7a92471704eae8fb6f5e",'补丁事实缺少确认或 Oracle 原事件'))
    if (order.indexOf(f.oracleEvent.sourceRef.sessionKey) > order.indexOf(f.confirmationEvent.sourceRef.sessionKey)) p.fail(new SfForwardedCopy("/source_b996bfb98c91a2dcf6002eb0",'补丁 Oracle 来源晚于确认分支'))
  }
  if (JSON.stringify(conflicts) !== JSON.stringify(ttrpgWorldPatchConflictsV1(facts, result.frozenComparisons))) p.fail(new SfForwardedCopy("/source_a4c7100ca32da02770d28ea4",'补丁冲突清单与冻结对照不一致'))
  return result
}
/** Without a separately trusted source this checks integrity only, never original truth or world-write permission. */
export async function verifyTtrpgWorldPatchCandidateV1(value: unknown, expectedSource?: TtrpgWorldPatchSourceV1): Promise<TtrpgWorldPatchCandidateV1> {
  const result = parseTtrpgWorldPatchCandidateV1(value), { reviewHash, ...body } = result
  await validatePortableWorldReferenceV1(result.source.worldReference)
  if (await hash(body) !== reviewHash) p.fail(new SfForwardedCopy("/source_9da99503700d40dfdca8796c",'补丁文件 hash 校验失败'))
  if (expectedSource && JSON.stringify(result.source) !== JSON.stringify(parseTtrpgWorldPatchSourceV1(expectedSource))) p.fail(new SfForwardedCopy("/source_736ddd3926ed64d4564606e8",'补丁不属于指定冻结世界或产品版本'))
  for (const { entry, entryHash } of result.facts) {
    if (await hash(entry) !== entryHash || entry.fact.factKey !== await ttrpgOpenFactIdentityV1(entry)
      || entry.fact.originRef !== await ttrpgOpenFactSourceEventRefV1(entry.oracleSourceRef)
      || entry.candidateHash !== await hashTtrpgOpenOracleFactCandidateV1({ proposal: ttrpgOpenOracleFactProposalFromFactV1(entry.fact), oracleSourceRef: entry.oracleSourceRef,
        runtimeSourceHash: result.source.packageHash, viewerKey: entry.viewerKey, baseStateHash: entry.confirmationStateHash })) p.fail(new SfForwardedCopy("/source_4fc41c1d87d37d3b12c00a00",'补丁事实原确认 hash 不一致'))
  }
  return result
}
