import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyDiagnosticError, ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
/** Deterministic session-owned review/export. No model call, new table, world write, or adoption is performed. */
import type { WorkspaceScope } from '../types'
import { readSessionEvents } from '../product/runtime-core'
import { hashProductProductionValueV2 as hash } from '../product-production/hash'
import { stableProductRuntimeJsonV1 as stable } from '../product/runtime-values'
import { verifyProductReleaseManifestV1 } from '../product-production/runtime-package'
import { portableWorldReferenceV1 } from '../world-engine/world-reference'
import { loadTtrpgOpenMemoryReadStateV1 } from './open-memory-read-state'
import { ttrpgOpenSessionFactsV1, verifyTtrpgOpenFactLedger } from './open-fact-ledger'
import { verifyTtrpgOpenOracleJournalV1 } from './open-oracle-contract'
import { ttrpgOpenMemoryEventDigestV1 } from './open-memory-event-digest'
import { MAX_TTRPG_WORLD_PATCH_BYTES_V1, parseTtrpgWorldPatchSourceV1, ttrpgWorldPatchConflictsV1, ttrpgWorldPatchFactVisibleV1, verifyTtrpgWorldPatchCandidateV1,
  type TtrpgWorldPatchCandidateV1, type TtrpgWorldPatchEventV1, type TtrpgWorldPatchFactV1 } from './open-world-patch-contract'
import type { TtrpgOpenSourceRefV1 } from './open-coordination'

export interface TtrpgWorldPatchDeskInputV1 { scope: WorkspaceScope; sessionId: number; viewerKey: string; includePrivate?: boolean; includeGmOnly?: boolean }
async function loadReview(input: TtrpgWorldPatchDeskInputV1) {
  if (input.includePrivate !== undefined && typeof input.includePrivate !== 'boolean' || input.includeGmOnly !== undefined && typeof input.includeGmOnly !== 'boolean') throw new SfProjectCopyError("/source_31723f1fe7adbc67f97f8de5", '私密内容须通过明确的勾选项选择。')
  const loaded = await loadTtrpgOpenMemoryReadStateV1({ ...input, reader: { kind: 'human', viewerKey: input.viewerKey } })
  if (!loaded.humanHost) return null
  const { runtime, authorization, content, source } = loaded, run = runtime.openRun!, ancestors = runtime.branchLineage?.ancestors ?? []
  const gmReader = loaded.seat?.role === 'gm' && loaded.seat.controller !== 'ai'
  if (input.includeGmOnly && !gmReader) throw new SfProjectCopyError("/source_99733fcb00842a885a8e6aaf", '主持秘密只能由已认领的真人 GM 明确选择导出；房主或 AI 主持的确认者没有此权限。')
  if (authorization.seats.some(seat => !seat.consent.sessionLoggingAllowed)) throw new SfProjectCopyError("/source_e489b8e61b8326e78d70d5eb", '本桌尚未全部同意保存会话记录，不能整理导出。')
  if (source.source.kind !== 'release') return { loaded, unavailable: getProjectCopy().text('/source_261aca832f097e1db589a1ed') } as const
  const manifest = await verifyProductReleaseManifestV1(loaded.immutable.raw!, { ttrpgProtocol: 2 })
  if (!('confirmedBrief' in manifest.sourceContracts) || manifest.lineage.schema !== 'storyforge.product-release-lineage') throw new SfProjectCopyError("/source_6dccde27bd5c12e5949fe92d", '当前跑团发布包没有完整的世界来源合同。')
  const contracts = manifest.sourceContracts, lineage = manifest.lineage
  if (contracts.sourcePlan.version !== 1 || contracts.sourcePlan.worldReference.version !== 1) {
    throw new SfProjectCopyError("/source_71d5eaf17936e9de9be5dc42", '当前跑团世界补丁尚未登记增强来源协议。')
  }
  const provenance = content.campaign.designProvenance
  if (!provenance || !('sourcePlanHash' in provenance) || provenance.sourcePlanHash !== contracts.sourcePlan.planHash) throw new SfProjectCopyError("/source_504099c54258ba4660ae0919", '战役来源与发布 SourcePlan 不一致。')
  const sourceStamp = parseTtrpgWorldPatchSourceV1({ worldReference: await portableWorldReferenceV1(contracts.sourcePlan.worldReference), packageHash: source.packageHash,
    releaseUid: lineage.releaseUid, releaseVersion: lineage.releaseVersion, releaseIdentityHash: manifest.releaseIdentityHash,
    sourcePlanHash: contracts.sourcePlan.planHash, sourceManifestHash: contracts.sourceManifest.manifestHash, confirmedBriefHash: contracts.confirmedBrief.confirmationHash,
    lineageHash: lineage.lineageHash, buildManifestHash: manifest.productionProvenance.buildManifestHash, productInstanceKey: lineage.productInstanceKey,
    frozenIndexHash: content.campaign.frozenWorldPredicateIndex.indexHash, rulePackContentHash: content.rulePack.contentHash, sourceBundleHash: content.campaign.sourceWorld.bundleHash })
  await verifyTtrpgOpenOracleJournalV1({ receipts: run.oracleReceipts ?? [], rulePack: content.rulePack.content, sessionKey: runtime.sessionKey, seed: loaded.session.seed, ancestors })
  await verifyTtrpgOpenFactLedger({ ledger: run.factLedger, content, runtimeSourceHash: source.runtimeSourceHash, oracleReceipts: run.oracleReceipts ?? [], entityOperations: run.entityOperations, storyFacts: runtime.product.effectLedger.storyFacts })
  const visible = (audience: string, knownBy: readonly string[]) => audience === 'public' || audience === 'party'
    || audience === 'private' && Boolean(input.includePrivate) && (gmReader || Boolean(loaded.seat?.actorKey && knownBy.includes(loaded.seat.actorKey)))
    || audience === 'gm-only' && Boolean(input.includeGmOnly) && gmReader
  const active = new Set(ttrpgOpenSessionFactsV1(run.factLedger).filter(f => !f.retired && ttrpgWorldPatchFactVisibleV1(f, {
    isHumanGm: gmReader, actorKey: loaded.seat?.actorKey ?? null, includePrivate: Boolean(input.includePrivate), includeGmOnly: Boolean(input.includeGmOnly),
  })).map(f => f.factKey))
  const entries = (run.factLedger?.entries ?? []).filter(e => active.has(e.fact.factKey))
  const events = await readSessionEvents(loaded.session), current = new Map(events.map(e => [e.sequence, e]))
  const originalEvent = async (ref: TtrpgOpenSourceRefV1): Promise<TtrpgWorldPatchEventV1> => {
    if (ref.sessionKey === runtime.sessionKey) {
      const event = current.get(ref.sequence)
      if (!event) throw new SfProjectCopyError("/source_034a910b22470741eead4552", '补丁原事件缺失。')
      return { sourceRef: { ...ref }, type: event.type, payloadHash: (await ttrpgOpenMemoryEventDigestV1(event, runtime.sessionKey)).portablePayloadHash! }
    }
    const ancestor = ancestors.find(a => a.sessionKey === ref.sessionKey), event = ancestor?.events[ref.sequence - 1]
    if (!event || event.sourceRef.sequence !== ref.sequence || ancestor?.runtimeSourceHash !== source.runtimeSourceHash) throw new SfProjectCopyError("/source_18dd4731bfd00a928f174863", '补丁祖先来源缺失或不属于当前冻结产品。')
    // Fact/Oracle commands have no remappable payload envelope. Legacy ancestor digests remain exact.
    return { sourceRef: { ...ref }, type: event.type, payloadHash: event.portablePayloadHash ?? event.payloadHash }
  }
  const facts: TtrpgWorldPatchFactV1[] = []
  for (const entry of entries) {
    if (entry.sourceRef.sessionKey === runtime.sessionKey) {
      const payload = JSON.parse(current.get(entry.sourceRef.sequence)?.payloadJson ?? 'null')
      if (!payload || ![payload.entry, ...(Array.isArray(payload.entries) ? payload.entries : [])].some(e => e && stable(e) === stable(entry))) throw new SfProjectCopyError("/source_d72a9b641c9996227e20a9f7", '补丁事实与原确认事件内容不一致。')
    } else {
      const original = ancestors.find(a => a.sessionKey === entry.sourceRef.sessionKey)?.snapshot.openRun?.factLedger?.entries.find(e => e.fact.factKey === entry.fact.factKey)
      if (!original || stable(original) !== stable(entry)) throw new SfProjectCopyError("/source_dbd14a7389efa6a0606fcb25", '补丁事实与原祖先确认内容不一致。')
    }
    facts.push({ entry: structuredClone(entry), entryHash: await hash(entry), confirmationEvent: await originalEvent(entry.sourceRef), oracleEvent: await originalEvent(entry.oracleSourceRef) })
  }
  const frozenComparisons = content.campaign.frozenWorldPredicateIndex.entries.filter(f => visible(f.audience, f.knownByActorKeys)).map(f => structuredClone(f))
  const eventDigests = await Promise.all(events.map(e => ttrpgOpenMemoryEventDigestV1(e, runtime.sessionKey)))
  const cutpoint = { sessionKey: runtime.sessionKey, throughSequence: loaded.state.lastSequence, stateHash: loaded.stateHash,
    eventPrefixHash: await hash(eventDigests.map(({ sourceRef, type, portablePayloadHash }) => ({ sourceRef, type, portablePayloadHash }))),
    ancestors: ancestors.map(a => ({ sessionKey: a.sessionKey, throughSequence: a.throughSequence, evidenceHash: a.evidenceHash })) }
  const body = { source: sourceStamp, cutpoint, includePrivate: Boolean(input.includePrivate), includeGmOnly: Boolean(input.includeGmOnly), facts, frozenComparisons }
  const reviewBasisHash = await hash({ ...body, viewerKey: input.viewerKey })
  await loaded.assertCurrent()
  return { loaded, unavailable: null, body, reviewBasisHash, canIncludeGmOnly: gmReader,
    conflicts: ttrpgWorldPatchConflictsV1(facts, frozenComparisons) } as const
}
export async function readTtrpgWorldPatchDeskV1(input: TtrpgWorldPatchDeskInputV1) {
  const review = await loadReview(input)
  if (!review) return null
  if (review.unavailable !== null) { await review.loaded.assertCurrent(); return { unavailable: review.unavailable, canExport: false as const } }
  return { unavailable: null, canExport: true as const, reviewBasisHash: review.reviewBasisHash, source: review.body.source, cutpoint: review.body.cutpoint,
    includePrivate: review.body.includePrivate, includeGmOnly: review.body.includeGmOnly, canIncludeGmOnly: review.canIncludeGmOnly,
    facts: review.body.facts.map(f => ({ fact: f.entry.fact, sourceRef: f.entry.sourceRef, oracleSourceRef: f.entry.oracleSourceRef, entryHash: f.entryHash })), conflicts: review.conflicts }
}
export async function buildTtrpgWorldPatchCandidateV1(input: TtrpgWorldPatchDeskInputV1 & { reviewBasisHash: string; selectedFactKeys: string[]; exportedAt?: number }): Promise<TtrpgWorldPatchCandidateV1> {
  const review = await loadReview(input)
  if (!review || review.unavailable !== null) throw new ProjectCopyDiagnosticError(review?.unavailable ?? new ProjectCopyText('/source_6340af438ba8b85da6c7bc0a', '只有当前真人主持可以整理本局补丁。'))
  if (review.reviewBasisHash !== input.reviewBasisHash) throw new SfProjectCopyError("/source_f64d7e90facd364c1d8e611f", '审阅期间团局进度、来源、身份或可见范围已变化，请重新读取并选择。')
  if (!Array.isArray(input.selectedFactKeys) || !input.selectedFactKeys.length || new Set(input.selectedFactKeys).size !== input.selectedFactKeys.length) throw new SfProjectCopyError("/source_fa33786105185703687fa95d", '请明确选择至少一条、互不重复的已确认事实。')
  const selected = new Set(input.selectedFactKeys), allowed = new Set(review.body.facts.map(f => f.entry.fact.factKey))
  if ([...selected].some(key => !allowed.has(key))) throw new SfProjectCopyError("/source_aa21046e590180bb91d70fad", '所选事实已退休、不属于本桌或未获得相应读取权限。')
  const facts = review.body.facts.filter(f => selected.has(f.entry.fact.factKey))
  const body: Omit<TtrpgWorldPatchCandidateV1, 'reviewHash'> = { schema: 'storyforge.ttrpg-world-patch-review', version: 1, purpose: 'author-review-only',
    ...review.body, facts, decisions: review.body.facts.map(f => ({ factKey: f.entry.fact.factKey, decision: selected.has(f.entry.fact.factKey) ? 'selected-for-review' : 'pending' })),
    conflicts: ttrpgWorldPatchConflictsV1(facts, review.body.frozenComparisons), exportedAt: input.exportedAt ?? Date.now() }
  const result = await verifyTtrpgWorldPatchCandidateV1({ ...body, reviewHash: await hash(body) }, review.body.source)
  await review.loaded.assertCurrent()
  return result
}
export async function exportTtrpgWorldPatchCandidateV1(input: Parameters<typeof buildTtrpgWorldPatchCandidateV1>[0]) {
  const candidate = await buildTtrpgWorldPatchCandidateV1(input)
  const content = JSON.stringify(candidate, null, 2)
  if (new TextEncoder().encode(content).byteLength > MAX_TTRPG_WORLD_PATCH_BYTES_V1) throw new SfProjectCopyError("/source_a5b58f557302575b1f9a0831", '补丁超过 32 MB，请减少本次选择后分份导出；原事实与待审记录保持原样。')
  return { candidate, filename: getProjectCopy().text('/source_97e6f44fec148467abbc2d1e', { p0: `${(candidate.reviewHash.slice(0, 12))}` }), content }
}
