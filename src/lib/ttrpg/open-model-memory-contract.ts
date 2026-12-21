import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Explicit model-reviewed memory. This version never accepts the manual author's provenance. */
import type { TtrpgOpenMemoryReceiptV1, TtrpgOpenMemoryDraftV1 } from './open-memory-contract'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenBriefAttributionV1, parseTtrpgOpenBriefV1, type TtrpgOpenBriefV1, type TtrpgOpenBriefAttributionV1 } from './open-brief-contract'
import * as p from './open-contract-parse'

export interface TtrpgOpenModelMemoryReceiptV2 extends Omit<TtrpgOpenMemoryReceiptV1, 'version' | 'origin' | 'sourceEvents'> {
  version: 2
  origin: 'model-reviewed'
  sourceWindow: { eventCount: number; portableChainHash: string }
  model: {
    requestKey: string; epochKey: string; candidateHash: string; rawResponseHash: string
    runContractHash: string; inputManifestHash: string; contextHash: string
    brief: TtrpgOpenBriefV1; attributions: TtrpgOpenBriefAttributionV1[]
  }
}
export function parseTtrpgOpenModelMemoryReceiptV2(value: unknown): TtrpgOpenModelMemoryReceiptV2 {
  const r = p.record(value, ['schema', 'version', 'commandId', 'draft', 'viewerKey', 'authorActorKey', 'authorizationRef', 'sourceRef',
    'runtimeSourceHash', 'sourceLineageHash', 'sourceWindow', 'recipientActorKeys', 'derivedFromHash', 'recordedAt', 'recordedAtWorldTurn',
    'origin', 'noMechanicalAuthority', 'noKnowledgeGrant', 'receiptHash', 'model'], new SfForwardedCopy2("/source_7bdc1816c623b2569f82662c",'model-reviewed memory receipt'))
  const d = p.record(r.draft, ['revisionKey', 'observerKey', 'reliability', 'audience', 'knownBy', 'summary', 'fromEventSequence', 'toEventSequence'], new SfForwardedCopy2("/source_016a64590b3ea5f1abab2edd",'model memory draft'))
  const draft: TtrpgOpenMemoryDraftV1 = { revisionKey: p.key(d.revisionKey, new SfForwardedCopy3("/source_316cff3cbcd900d22a4ed016",'model memory revision')), observerKey: p.literal(d.observerKey, 'gm', new SfForwardedCopy2("/source_5f083c57de005b44d62fb19a",'recap reporter')),
    reliability: p.literal(d.reliability, 'hearsay', new SfForwardedCopy2("/source_44a3f5bd89a36f54559a8a2c",'derived recap reliability')), audience: p.literal(d.audience, 'party', new SfForwardedCopy2("/source_fc3d2d23f4e3f0422bea61f4",'recap audience')),
    knownBy: p.list(d.knownBy, new SfForwardedCopy4("/source_ab1058adea66f49f40b73ce4",'recap knownBy'), p.key, 0, 0), summary: p.text(d.summary, new SfForwardedCopy2("/source_ea12032b5d88854ef48492ae",'model memory summary'), 20000),
    fromEventSequence: p.literal(d.fromEventSequence, 1, new SfForwardedCopy2("/source_2b1b99fe6dac632ccdd3338e",'full source prefix start')), toEventSequence: p.integer(d.toEventSequence, new SfForwardedCopy2("/source_11b39c7e0e5cecbd55976020",'source prefix end'), 1, Number.MAX_SAFE_INTEGER) }
  const sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef), authorizationRef = parseTtrpgOpenSourceRefV1(r.authorizationRef)
  const window = p.record(r.sourceWindow, ['eventCount', 'portableChainHash'], new SfForwardedCopy2("/source_3adc64e658c5ec4e3501bf24",'model memory source prefix'))
  const sourceWindow = { eventCount: p.integer(window.eventCount, new SfForwardedCopy2("/source_b90cf278b15f42a438363beb",'source prefix count'), 1, Number.MAX_SAFE_INTEGER), portableChainHash: p.hash(window.portableChainHash, new SfForwardedCopy2("/source_0393c69f51d9df318333be19",'source prefix root')) }
  const recipientActorKeys = p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_99211c80ce76bf07bd9ca3f2",'model memory recipients'), 256, 1).sort()
  const m = p.record(r.model, ['requestKey', 'epochKey', 'candidateHash', 'rawResponseHash', 'runContractHash', 'inputManifestHash', 'contextHash', 'brief', 'attributions'], new SfForwardedCopy2("/source_821da5f64c37760761fd5250",'actual recap model proof'))
  const attributions = p.list(m.attributions, new SfForwardedCopy4("/source_ed28d48c7880249bf3e8e3db",'actual recap sources'), parseTtrpgOpenBriefAttributionV1, 256, 1)
  p.unique(attributions.map(a => a.citationKey), new SfForwardedCopy2("/source_e614f6d5750200a01cac6879",'actual recap citations'))
  const brief = parseTtrpgOpenBriefV1(m.brief, attributions)
  if (draft.summary !== brief.paragraphs.map(p => p.text).join('\n') || draft.toEventSequence >= sourceRef.sequence
    || sourceWindow.eventCount !== draft.toEventSequence || authorizationRef.sessionKey !== sourceRef.sessionKey
    || authorizationRef.sequence > draft.toEventSequence) p.fail(new SfForwardedCopy("/source_e07f0cbb2216ad21b45a19d8",'复盘正文或来源区间与模型/原始授权不一致'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-memory-receipt', new SfForwardedCopy2("/source_5242d838d5bc02254d75e632",'memory schema')), version: p.literal(r.version, 2, new SfForwardedCopy2("/source_714763c2a820331999720d83",'model memory version')),
    origin: p.literal(r.origin, 'model-reviewed', new SfForwardedCopy2("/source_15f843984e8a37c5b19cbdf4",'model memory origin')), commandId: p.key(r.commandId, new SfForwardedCopy3("/source_b3e8f06204bdf880dc266828",'model memory command')),
    draft, sourceRef, authorizationRef, sourceWindow, recipientActorKeys,
    viewerKey: p.key(r.viewerKey, new SfForwardedCopy3("/source_437e380a16450567bea37373",'model memory confirmer')), authorActorKey: p.nullable(r.authorActorKey, p.key, new SfForwardedCopy4("/source_1f7a9402e675a7b4842e7deb",'human confirming actor')),
    runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_b950737bc0233d0ffa42b368",'model memory runtime source')), sourceLineageHash: p.hash(r.sourceLineageHash, new SfForwardedCopy2("/source_9e772b77ba90a204a55cd621",'model memory lineage')),
    derivedFromHash: p.hash(r.derivedFromHash, new SfForwardedCopy2("/source_a6408bbd2a6c2536a875b757",'model memory source digest')), recordedAt: p.integer(r.recordedAt, new SfForwardedCopy2("/source_e074c2aaf3db8e1460007439",'model memory time'), 0, Number.MAX_SAFE_INTEGER),
    recordedAtWorldTurn: p.integer(r.recordedAtWorldTurn, new SfForwardedCopy2("/source_811c2ae3050593de1c941466",'model memory turn'), 0, Number.MAX_SAFE_INTEGER),
    noMechanicalAuthority: p.literal(r.noMechanicalAuthority, true, new SfForwardedCopy2("/source_81e153b1eb5d21dbcffd615c",'memory authority')), noKnowledgeGrant: p.literal(r.noKnowledgeGrant, true, new SfForwardedCopy2("/source_0295737df69ce7714d9ca984",'memory knowledge')),
    receiptHash: p.hash(r.receiptHash, new SfForwardedCopy2("/source_9cefce6c3b23c89c47760bd5",'model memory hash')), model: {
      requestKey: p.key(m.requestKey, new SfForwardedCopy3("/source_bd5d92ce43312d2cb1cbef62",'recap request')), epochKey: p.key(m.epochKey, new SfForwardedCopy3("/source_674615a6e4662ccd15be9e3b",'recap epoch')), candidateHash: p.hash(m.candidateHash, new SfForwardedCopy2("/source_6b1c2a7a68a14f67ca3ed7e6",'recap candidate')),
      rawResponseHash: p.hash(m.rawResponseHash, new SfForwardedCopy2("/source_51c04991aa3e4f09c6fdf26b",'recap original answer')), runContractHash: p.hash(m.runContractHash, new SfForwardedCopy2("/source_7b9b209d7afbc00185ea7046",'recap original run')),
      inputManifestHash: p.hash(m.inputManifestHash, new SfForwardedCopy2("/source_16803e9045a801d0087beaf7",'recap actual manifest')), contextHash: p.hash(m.contextHash, new SfForwardedCopy2("/source_f7d275310cf6480d8811809e",'recap context')), brief, attributions } }
}
