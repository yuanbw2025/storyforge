import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
import type { TtrpgOpenCommonOracleArchiveReceiptV1 } from './open-common-oracle-archive-contract'
/** Exact one-call request evidence. Parsing, hashing or source matching never grants live authority. */
import * as p from './open-contract-parse'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenOracleRuntimeReferencePolicyV1, verifyTtrpgOpenOracleRuntimeReferencePolicyHashV1, type TtrpgOpenOracleRuntimeReferencePolicyV1 } from './open-runtime-entity-references'
import { projectTtrpgOpenOracleRuntimeIdentityScopeV1 } from './open-oracle-runtime-delivery'
import { canonicalStringify as stable, hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import type { loadTtrpgOpenCommonOracleContextV1 } from './open-common-oracle-context'

export const TTRPG_OPEN_COMMON_ORACLE_SKILL_V1 = 'prose.ttrpg-open-common-oracle-interpret'
export const TTRPG_OPEN_COMMON_ORACLE_STEP_V1 = 'ttrpg.open.common-oracle-interpret'
export const TTRPG_OPEN_COMMON_ORACLE_ENTRY_V1 = 'ttrpg.open.common-oracle-interpret'
export const TTRPG_OPEN_COMMON_ORACLE_INPUT_V1 = '明确解释本次选定且全体接收者可读的原 Oracle；仅用实际交付的共同资料拟定事实，逐项由真人另行审阅。'
export const TTRPG_OPEN_COMMON_ORACLE_REQUEST_POLICY_V1 = Object.freeze({
  purpose: 'common-oracle-fact-candidate' as const, decision: 'request-this-one-common-oracle-candidate' as const,
  maximumCalls: 1 as const, maximumAiActions: 0 as const, perFactHumanReviewRequired: true as const,
  parsingEvidenceGrantsNoLiveAuthority: true as const,
})
export function parseTtrpgOpenCommonOracleRequestBasisV1(value: unknown) {
  const r = p.record(value, ['schema', 'version', 'purpose', 'sessionKey', 'runtimeSourceHash', 'rulePackContentHash',
    'authorizationRevision', 'requester', 'readEvidence', 'oracleSourceRef', 'audience', 'recipientActorKeys',
    'oracleInputHash', 'sourceVisibilityHash', 'runtimeReferencePolicy', 'decision', 'modelIdentity', 'budget'], new SfForwardedCopy2("/source_7ddab7de263555b93117b80c",'common Oracle request basis'))
  const requester = p.record(r.requester, ['viewerKey', 'seatKey', 'seatRevision'], new SfForwardedCopy2("/source_2157e6632adb00e1d3791471",'common Oracle requester'))
  const read = p.record(r.readEvidence, ['sequence', 'stateHash'], new SfForwardedCopy2("/source_afcd294b120363ba7051892c",'common Oracle source cut'))
  const model = p.record(r.modelIdentity, ['provider', 'model'], new SfForwardedCopy2("/source_d09a1abba538286713e8486e",'common Oracle model'))
  const budget = p.record(r.budget, ['maximumInputTokens', 'maximumOutputTokens', 'maximumCostUsd', 'maximumCalls', 'maximumAiActions', 'perFactHumanReviewRequired'], new SfForwardedCopy2("/source_8850e752185657a9b5738902",'common Oracle budget'))
  const version = p.integer(r.version,new SfForwardedCopy2("/source_3684df530d0c4163532ac2a6",'common Oracle request version'),1,2) as 1 | 2
  const recipientActorKeys = p.keys(r.recipientActorKeys, new SfForwardedCopy4("/source_b2e31dfd0b3fa2d27a2697e7",'common Oracle actual recipients'), 1000, 1)
  if (stable(recipientActorKeys) !== stable([...recipientActorKeys].sort())) p.fail(new SfForwardedCopy("/source_843b3063ab94f20fade69cc5",'共同事实接收者须按实际角色排序'))
  const sessionKey = p.key(r.sessionKey, new SfForwardedCopy3("/source_c7c2b26737a179f1abb993fe",'common Oracle session')), oracleSourceRef = parseTtrpgOpenSourceRefV1(r.oracleSourceRef)
  const sequence = p.integer(read.sequence, new SfForwardedCopy2("/source_95656a30ad8fa7ed471eeba5",'common Oracle source sequence'), 1), audience = p.oneOf(r.audience, ['public', 'party'], new SfForwardedCopy2("/source_ede7713de987544ecc1b7dc4",'common Oracle audience'))
  const runtimeSourceHash = p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_539684de16930be88d8e44de",'common Oracle frozen source')), rulePackContentHash = p.hash(r.rulePackContentHash, new SfForwardedCopy2("/source_abdda6d4cc07ca99e23447ec",'common Oracle rules'))
  const runtimeReferencePolicy = r.runtimeReferencePolicy === null ? null : parseTtrpgOpenOracleRuntimeReferencePolicyV1(r.runtimeReferencePolicy)
  if (oracleSourceRef.sessionKey === sessionKey && oracleSourceRef.sequence > sequence) p.fail(new SfForwardedCopy("/source_455ab9e13b0002481a6db53d",'共同事实不能借用未来咨询'))
  if (runtimeReferencePolicy && (runtimeReferencePolicy.audience !== audience || stable(runtimeReferencePolicy.oracleSourceRef) !== stable(oracleSourceRef)
    || stable(runtimeReferencePolicy.recipientActorKeys) !== stable(recipientActorKeys) || runtimeReferencePolicy.references.runtimeSourceHash !== runtimeSourceHash
    || runtimeReferencePolicy.references.rulePackContentHash !== rulePackContentHash
    || runtimeReferencePolicy.references.references.some(row => row.sourceRef.sessionKey === sessionKey && row.sourceRef.sequence > sequence))) p.fail(new SfForwardedCopy("/source_8cefc431137fb32acb45877b",'共同事实实例范围不属于本次原咨询、接收者或冻结来源'))
  if (typeof model.provider !== 'string' || !/^[a-z][a-z0-9-]{0,63}$/.test(model.provider)) p.fail(new SfForwardedCopy("/source_bcee32a0a9f46994bda041b1",'共同事实模型 provider 无效'))
  return { schema: p.literal(r.schema, 'storyforge.ttrpg-open-common-oracle-request-basis', new SfForwardedCopy2("/source_10bc789be0996d9cb7ecce2d",'common Oracle request schema')),
    version, purpose: p.literal(r.purpose, TTRPG_OPEN_COMMON_ORACLE_REQUEST_POLICY_V1.purpose, new SfForwardedCopy2("/source_94ec5afb898d3918af37cba0",'common Oracle purpose')),
    sessionKey, runtimeSourceHash, rulePackContentHash, authorizationRevision: p.integer(r.authorizationRevision, new SfForwardedCopy2("/source_403c9a1074f636b662b951bc",'common Oracle authorization revision'), 1),
    requester: { viewerKey: p.key(requester.viewerKey, new SfForwardedCopy3("/source_40841ee7849c0c756255a037",'common Oracle human viewer')), seatKey: p.key(requester.seatKey, new SfForwardedCopy3("/source_a190526540c7f8cd929e1478",'common Oracle human seat')), seatRevision: p.integer(requester.seatRevision, new SfForwardedCopy2("/source_e91a947ddf96a02d3c6680a0",'common Oracle seat revision'), 1) },
    readEvidence: { sequence, stateHash: p.hash(read.stateHash, new SfForwardedCopy2("/source_bd17de7f29e8a675729bc2b7",'common Oracle original head')) }, oracleSourceRef, audience, recipientActorKeys,
    oracleInputHash: p.hash(r.oracleInputHash, new SfForwardedCopy2("/source_d1555c368829e769e3125ca0",'common Oracle full selected body')), sourceVisibilityHash: p.hash(r.sourceVisibilityHash, new SfForwardedCopy2("/source_e9dc7edd43cefa60714d67b0",'common Oracle original source visibility')),
    runtimeReferencePolicy, decision: p.literal(r.decision, TTRPG_OPEN_COMMON_ORACLE_REQUEST_POLICY_V1.decision, new SfForwardedCopy2("/source_fbf4c3f3755d2bd63fbb93af",'common Oracle explicit decision')),
    modelIdentity: { provider: model.provider, model: p.text(model.model, new SfForwardedCopy2("/source_e83e78f49e85732916612e21",'common Oracle model name'), 200) },
    // V1 bytes keep their original ceiling. V2 is structural only: live admission
    // still binds the actual frozen epoch, model, output and complete wire budget.
    budget: { maximumInputTokens: p.integer(budget.maximumInputTokens, new SfForwardedCopy2("/source_df5c7d879f67dd7563847851",'common Oracle input limit'), 1, version === 1 ? 16000 : Number.MAX_SAFE_INTEGER), maximumOutputTokens: p.integer(budget.maximumOutputTokens, new SfForwardedCopy2("/source_6bc1983ae9c94167931e2578",'common Oracle output limit'), 1, Number.MAX_SAFE_INTEGER),
      maximumCostUsd: p.number(budget.maximumCostUsd, new SfForwardedCopy2("/source_9fd0f20644b983dbcd68e639",'common Oracle cost limit'), 0, 1000), maximumCalls: p.literal(budget.maximumCalls, 1, new SfForwardedCopy2("/source_384cb08c1ac95c7f8644e20d",'common Oracle call limit')),
      maximumAiActions: p.literal(budget.maximumAiActions, 0, new SfForwardedCopy2("/source_394abd491adad75be1171cab",'common Oracle action limit')), perFactHumanReviewRequired: p.literal(budget.perFactHumanReviewRequired, true, new SfForwardedCopy2("/source_5c022adeea6f250ffc403bb5",'common Oracle human review')) } }
}
export type TtrpgOpenCommonOracleRequestBasisV1 = ReturnType<typeof parseTtrpgOpenCommonOracleRequestBasisV1>
export async function hashTtrpgOpenCommonOracleRequestBasisV1(value: unknown) {
  const basis = parseTtrpgOpenCommonOracleRequestBasisV1(value)
  if (basis.runtimeReferencePolicy) await verifyTtrpgOpenOracleRuntimeReferencePolicyHashV1(basis.runtimeReferencePolicy)
  return hashCanonicalValue(basis)
}
type Source = Awaited<ReturnType<typeof loadTtrpgOpenCommonOracleContextV1>>
/** Only matches immutable source evidence. The eventual command must separately recheck live owner, original cut, budget and window. */
export async function assertTtrpgOpenCommonOracleRequestSourceV1(value: unknown, source: Source) {
  const basis = parseTtrpgOpenCommonOracleRequestBasisV1(value)
  await hashTtrpgOpenCommonOracleRequestBasisV1(basis)
  const entry = source.directory.find(row => stable(row.oracleSourceRef) === stable(basis.oracleSourceRef))
  const bodies = source.resources.filter(row => row.suffix === entry?.suffix)
  if (!entry || bodies.length !== 1 || entry.audience !== basis.audience || entry.contentHash !== basis.oracleInputHash
    || source.readEvidence.sessionKey !== basis.sessionKey || source.readEvidence.runtimeSourceHash !== basis.runtimeSourceHash
    || source.readEvidence.sequence < basis.readEvidence.sequence
    || source.readEvidence.sequence === basis.readEvidence.sequence && source.readEvidence.stateHash !== basis.readEvidence.stateHash
    || source.visibilityHash !== await hashCanonicalValue(source.resources)
    || source.authorizationRevision !== basis.authorizationRevision || stable(source.recipientActorKeys) !== stable(basis.recipientActorKeys)
    || source.visibilityHash !== basis.sourceVisibilityHash || entry.snapshotHash !== (basis.runtimeReferencePolicy?.references.snapshotHash ?? null)
    || await sha256Text(stable(bodies[0].value)) !== basis.oracleInputHash) p.fail(new SfForwardedCopy("/source_80599a0c7213f3d7c515996f",'共同事实请求的原咨询、实际完整正文或来源范围已变化'))
  const packet = p.object(bodies[0].value, new SfForwardedCopy2("/source_b61421d63d1468b442b8076a",'common Oracle actual source body'))
  const contract = p.object(source.resources.find(row => row.suffix === 'common-oracle-contract')?.value, new SfForwardedCopy2("/source_f445a6a68bbe74ebff77c578",'common Oracle actual contract'))
  if (contract.rulePackContentHash !== basis.rulePackContentHash || stable(packet.runtimeIdentityScope) !== stable(basis.runtimeReferencePolicy ? projectTtrpgOpenOracleRuntimeIdentityScopeV1(basis.runtimeReferencePolicy) : null)) p.fail(new SfForwardedCopy("/source_a55601d594f98ec90aa27912",'共同事实请求的实际规则或原实例正文不匹配'))
  return basis
}
/** Pure preparation from already verified source/seat evidence; does not create an epoch or Run. */
export async function createTtrpgOpenCommonOracleRequestBasisV1(input: {
  version?: 1 | 2
  source: Source; oracleSourceRef: TtrpgOpenSourceRefV1; requester: TtrpgOpenCommonOracleRequestBasisV1['requester'];
  runtimeReferencePolicy: TtrpgOpenOracleRuntimeReferencePolicyV1 | null; decision: TtrpgOpenCommonOracleRequestBasisV1['decision'];
  modelIdentity: TtrpgOpenCommonOracleRequestBasisV1['modelIdentity']; budget: TtrpgOpenCommonOracleRequestBasisV1['budget'];
}) {
  const { source } = input, row = source.directory.find(row => stable(row.oracleSourceRef) === stable(input.oracleSourceRef))
  if (!row) p.fail(new SfForwardedCopy("/source_165e07c0db65d528124bbcd8",'共同事实请求必须明确选择本次共同可读的原咨询'))
  const contract = p.object(source.resources.find(row => row.suffix === 'common-oracle-contract')?.value, new SfForwardedCopy2("/source_4703de97c96819262ca483af",'common Oracle source contract'))
  const basis = parseTtrpgOpenCommonOracleRequestBasisV1({ schema: 'storyforge.ttrpg-open-common-oracle-request-basis', version: input.version ?? 1,
    purpose: TTRPG_OPEN_COMMON_ORACLE_REQUEST_POLICY_V1.purpose, sessionKey: source.readEvidence.sessionKey, runtimeSourceHash: source.readEvidence.runtimeSourceHash,
    rulePackContentHash: contract.rulePackContentHash, authorizationRevision: source.authorizationRevision, requester: input.requester,
    readEvidence: { sequence: source.readEvidence.sequence, stateHash: source.readEvidence.stateHash }, oracleSourceRef: row.oracleSourceRef, audience: row.audience,
    recipientActorKeys: source.recipientActorKeys, oracleInputHash: row.contentHash, sourceVisibilityHash: source.visibilityHash,
    runtimeReferencePolicy: input.runtimeReferencePolicy, decision: input.decision, modelIdentity: input.modelIdentity, budget: input.budget })
  return assertTtrpgOpenCommonOracleRequestSourceV1(basis, source)
}

/** Immutable original local Run proof. Historical physical ids are provenance, never remapped execution authority. */
export function parseTtrpgOpenCommonOracleAuthorizationV1(value: unknown) {
  const row = p.record(value, ['basis', 'basisHash', 'worldTurn', 'run', 'inputArtifactHash', 'admissionStateHash', 'authorizationCommandId', 'reservationCommandId', 'epochKey', 'requestKey'], new SfForwardedCopy2("/source_455b00a01830380e59098b89",'common Oracle window evidence'))
  const run = p.record(row.run, ['runId', 'contractHash', 'contractJson'], new SfForwardedCopy2("/source_90a79beeda716aee961d74ec",'common Oracle original Run'))
  if (typeof run.contractJson !== 'string' || !run.contractJson || run.contractJson.length > 1_000_000) p.fail(new SfForwardedCopy("/source_6e14abfdf362721cadbbbba9",'共同事实原 Run 合同字节为空或过长'))
  return { worldTurn: p.integer(row.worldTurn, new SfForwardedCopy2("/source_24b7bac8739f520dcfad793d",'common Oracle original world turn'), 0), basis: parseTtrpgOpenCommonOracleRequestBasisV1(row.basis), basisHash: p.hash(row.basisHash, new SfForwardedCopy2("/source_f9791e294e458a044b41adf3",'common Oracle original basis hash')),
    run: { runId: p.integer(run.runId, new SfForwardedCopy2("/source_bcb36ce2a340abdea1cc54ab",'common Oracle original Run id'), 1), contractHash: p.hash(run.contractHash, new SfForwardedCopy2("/source_7be158ad8690b97dd5bebb7a",'common Oracle original contract hash')), contractJson: run.contractJson },
    inputArtifactHash: p.hash(row.inputArtifactHash, new SfForwardedCopy2("/source_aac935049b5965808b873d85",'common Oracle authorization artifact')), admissionStateHash: p.hash(row.admissionStateHash, new SfForwardedCopy2("/source_c7fab206da62e3d75aa8358e",'common Oracle original mechanics')),
    authorizationCommandId: p.key(row.authorizationCommandId, new SfForwardedCopy3("/source_29efaa103ac82fa7dbcf3187",'common Oracle authorize command')), reservationCommandId: p.key(row.reservationCommandId, new SfForwardedCopy3("/source_e1bd3782992dd129c82d0a46",'common Oracle reserve command')),
    epochKey: p.key(row.epochKey, new SfForwardedCopy3("/source_1b2ed2c6ed02c85b9f36b2aa",'common Oracle original epoch')), requestKey: p.key(row.requestKey, new SfForwardedCopy3("/source_0d6be57249cf75641063fefe",'common Oracle original request')) }
}
export type TtrpgOpenCommonOracleAuthorizationV1 = ReturnType<typeof parseTtrpgOpenCommonOracleAuthorizationV1>
export function ttrpgOpenCommonOracleAuthorizationInputV1(grant: Omit<TtrpgOpenCommonOracleAuthorizationV1, 'run' | 'inputArtifactHash'>) {
  return { schema: 'storyforge.ttrpg-open-common-oracle-authorization-input', version: 1, basis: grant.basis, basisHash: grant.basisHash, worldTurn: grant.worldTurn,
    admissionStateHash: grant.admissionStateHash, authorizationCommandId: grant.authorizationCommandId, reservationCommandId: grant.reservationCommandId, epochKey: grant.epochKey, requestKey: grant.requestKey }
}
/** Existing Harness portability policy cancels this local authority on import, even if every numeric id is reused. */
export function ttrpgOpenCommonOracleAuthorizationCheckpointV1(grant: Pick<TtrpgOpenCommonOracleAuthorizationV1, 'basisHash' | 'authorizationCommandId' | 'epochKey' | 'requestKey'>) {
  return { schema: 'storyforge.ttrpg-open-common-oracle-authorization-checkpoint', version: 1, portable: false,
    basisHash: grant.basisHash, authorizationCommandId: grant.authorizationCommandId, epochKey: grant.epochKey, requestKey: grant.requestKey }
}
export function ttrpgOpenCommonOracleObjectiveV1(basisHash: string, commandId: string) {
  return `共同事实原请求 ${p.hash(basisHash, new SfForwardedCopy2("/source_1b609c5c6c1b5c8f83a166fa",'common basis hash'))} ${p.key(commandId, new SfForwardedCopy3("/source_455546a4d4a1341b53c63f7c",'common authorize command'))}`
}
export function readTtrpgOpenCommonOracleObjectiveV1(value: string) {
  const match = /^共同事实原请求 ([a-f0-9]{64}) ([A-Za-z0-9][A-Za-z0-9._:-]{0,199})$/.exec(value)
  return match ? { basisHash: match[1], authorizationCommandId: match[2] } : null
}
export async function ttrpgOpenCommonOracleInputRevisionV1(input: { basisHash: string; authorizationHash: string; viewerKey: string; authorizationCommandId: string }) {
  return hashCanonicalValue({ schema: 'storyforge.ttrpg-open-common-oracle-input-revision', version: 1, ...input })
}
export async function verifyTtrpgOpenCommonOracleEpochsV1(epochs: readonly { commonOracle?: TtrpgOpenCommonOracleAuthorizationV1; commonOracleArchive?: TtrpgOpenCommonOracleArchiveReceiptV1 }[]) {
  for (const epoch of epochs) if (epoch.commonOracle) {
    const grant = epoch.commonOracle
    if (epoch.commonOracleArchive) {
      const { receiptHash, ...body } = epoch.commonOracleArchive
      if (await hashCanonicalValue(body) !== receiptHash) p.fail(new SfForwardedCopy("/source_6fb7f23e381def64cc421636",'共同事实人工归档回执 hash 已损坏'))
    }
    if (await hashTtrpgOpenCommonOracleRequestBasisV1(grant.basis) !== grant.basisHash
      || await hashCanonicalValue(p.json(grant.run.contractJson)) !== grant.run.contractHash) p.fail(new SfForwardedCopy("/source_13424011f9f6b2c7b16db8e9",'共同事实窗口的原请求或原 Run 证据 hash 已损坏'))
  }
}

export function ttrpgOpenCommonOracleCallMarkerV1(grant: Pick<TtrpgOpenCommonOracleAuthorizationV1, 'basis' | 'basisHash' | 'worldTurn'>) {
  return { worldTurn: grant.worldTurn, oracleSourceRef: grant.basis.oracleSourceRef, basisHash: grant.basisHash,
    ...(grant.basis.runtimeReferencePolicy ? { runtimeReferencePolicy: grant.basis.runtimeReferencePolicy } : {}) }
}
export function assertTtrpgOpenCommonOracleFactAudienceV1(grant: TtrpgOpenCommonOracleAuthorizationV1, audience: string, recipients: readonly string[]) {
  if (audience !== grant.basis.audience || stable([...recipients].sort()) !== stable(audience === 'party' ? grant.basis.recipientActorKeys : [])) p.fail(new SfForwardedCopy("/source_8e7562ab752aa5bb4ea7179f",'共同事实必须保持原咨询的准确共同范围，不能创造或扩大私域接收者'))
}
export function parseTtrpgOpenCommonOracleRequestCloseV1(value: unknown) {
  const row = p.record(value, ['requestKey', 'decision'], new SfForwardedCopy2("/source_84c1d95e745d1ab0c4ee9f28",'common Oracle original request close'))
  return { requestKey: p.key(row.requestKey, new SfForwardedCopy3("/source_1e3d20e95724beb6696ef629",'common Oracle close request')), decision: p.oneOf(row.decision,
    ['discard-this-common-oracle-request-and-close-window', 'close-this-reviewed-common-oracle-window'], new SfForwardedCopy2("/source_9f0453a3684b9afb3ff8acad",'common Oracle close decision')) }
}
export type TtrpgOpenCommonOracleRequestCloseV1 = ReturnType<typeof parseTtrpgOpenCommonOracleRequestCloseV1>
