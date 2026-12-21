import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Session-owned immutable adoption. Generated prose is private until this exact human disclosure. */
import type { TtrpgSituationTemplateV1 } from './open-contract'
import { parseTtrpgSituationTemplateV1 } from './situation-engine'
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import * as p from './open-contract-parse'
import { extractExactArtifactOwnerRootsV1 } from '../memory/artifact-roots'
import type { ExactRunArtifactIdentityV1 } from '../types'
import { parseTtrpgOpenPublicSituationAuthorizationV1, type TtrpgOpenPublicSituationAuthorizationV1 } from './open-public-situation-authorization-contract'
import { parseTtrpgOpenRuntimeEntityReferencesV1, type TtrpgOpenRuntimeEntityReferencesV1 } from './open-runtime-entity-references'

export interface TtrpgOpenSessionSituationReceiptV1 {
  runtimeEntityReferences?: TtrpgOpenRuntimeEntityReferencesV1;
  schema: 'storyforge.ttrpg-open-session-situation'; version: 1;
  sourceRef: TtrpgOpenSourceRefV1; authorizationRef: TtrpgOpenSourceRefV1; runtimeSourceHash: string;
  acceptedAtWorldTurn: number; template: TtrpgSituationTemplateV1; templateHash: string; receiptHash: string; personalizationSourceKeys: string[];
  /** Exact historical contract/events with original physical locators. Opaque, immutable and never executable. */
  runOriginJson: string;
  artifactRefs: ExactRunArtifactIdentityV1[];
  model: { requestKey: string; epochKey: string; runContractHash: string; candidateHash: string; rawResponseHash: string;
    inputManifestHash: string; contextHash: string; basisHash: string; proposalHash: string; referencesHash: string };
  disclosure: { kind: 'human-gm-reviewed'; viewerKey: string; seatKey: string; authorizationHash: string;
    templateHash: string; scope: 'player-and-discovery-text-reviewed' };
}
export interface TtrpgOpenSessionSituationReceiptV2 extends Omit<TtrpgOpenSessionSituationReceiptV1, 'version' | 'disclosure'> {
  version: 2;
  disclosure: Omit<TtrpgOpenSessionSituationReceiptV1['disclosure'], 'kind' | 'scope'> & {
    kind: 'ai-host-once-authorized'; scope: 'this-one-common-candidate';
    gmSeatKey: string; gmSeatRevision: number; authorization: TtrpgOpenPublicSituationAuthorizationV1;
  };
}
export type TtrpgOpenSessionSituationReceipt = TtrpgOpenSessionSituationReceiptV1 | TtrpgOpenSessionSituationReceiptV2

function parseCommon(value: unknown) {
  const r = p.record(value, ['schema', 'version', 'sourceRef', 'authorizationRef', 'runtimeSourceHash', 'acceptedAtWorldTurn',
    'template', 'templateHash', 'receiptHash', 'personalizationSourceKeys', 'runOriginJson', 'artifactRefs', 'model', 'disclosure',
    ...(Object.prototype.hasOwnProperty.call(value, 'runtimeEntityReferences') ? ['runtimeEntityReferences'] : [])], new SfForwardedCopy2("/source_340b64acc37a2f065094324a",'session situation receipt'))
  const model = p.record(r.model, ['requestKey', 'epochKey', 'runContractHash', 'candidateHash', 'rawResponseHash',
    'inputManifestHash', 'contextHash', 'basisHash', 'proposalHash', 'referencesHash'], new SfForwardedCopy2("/source_38b4e0c7f2cfa3924b76aa4f",'original situation model proof'))
  const template = parseTtrpgSituationTemplateV1(r.template), templateHash = p.hash(r.templateHash, new SfForwardedCopy2("/source_80d02c03c0d31e67dd205561",'accepted template hash'))
  const sourceRef = parseTtrpgOpenSourceRefV1(r.sourceRef), authorizationRef = parseTtrpgOpenSourceRefV1(r.authorizationRef)
  if (!/^generated\.[a-f0-9]{40}$/.test(template.templateKey) || template.evidence.some(e => !e.clueRef.startsWith(template.templateKey + '.'))
    || sourceRef.sessionKey !== authorizationRef.sessionKey || sourceRef.sequence <= authorizationRef.sequence) p.fail(new SfForwardedCopy("/source_de42e2c9b7947a702c349e29",'采用身份、披露版本或原始授权不一致'))
  let runOriginJson: string
  if (r.version === 2) {
    if (typeof r.runOriginJson !== 'string' || !r.runOriginJson.trim() || r.runOriginJson.length > 8000000) p.fail(new SfForwardedCopy("/source_150406e70555bff9d0551743",'immutable historical Run archive: 字节为空或过长'))
    runOriginJson = r.runOriginJson
  } else runOriginJson = p.text(r.runOriginJson, new SfForwardedCopy2("/source_0c29ecb49620dd2c18fbc4fb",'immutable historical Run archive'), 8000000)
  const body = { schema: p.literal(r.schema, 'storyforge.ttrpg-open-session-situation', new SfForwardedCopy2("/source_18cc341484b2fc2a42b3fad9",'session situation schema')),
    sourceRef, authorizationRef, runtimeSourceHash: p.hash(r.runtimeSourceHash, new SfForwardedCopy2("/source_19eabb106796670a248f8ba8",'accepted runtime source')),
    acceptedAtWorldTurn: p.integer(r.acceptedAtWorldTurn, new SfForwardedCopy2("/source_b1855d55a24af658036f54f2",'situation acceptance turn'), 0, Number.MAX_SAFE_INTEGER), template, templateHash,
    receiptHash: p.hash(r.receiptHash, new SfForwardedCopy2("/source_55e41984d2a7d6da673109c0",'session situation receipt hash')), personalizationSourceKeys: p.keys(r.personalizationSourceKeys, new SfForwardedCopy4("/source_747458b2b149012b145c300d",'accepted personalization sources'), 100, 1),
    runOriginJson, artifactRefs: parseTtrpgOpenSituationArtifactRefsV1(r.artifactRefs), model: {
      requestKey: p.key(model.requestKey, new SfForwardedCopy3("/source_ad31531a31b104bc37802aa2",'original situation request')), epochKey: p.key(model.epochKey, new SfForwardedCopy3("/source_48d8100d15306be609310685",'original situation epoch')),
      runContractHash: p.hash(model.runContractHash, new SfForwardedCopy2("/source_2ef1478d441e2ca774811e59",'original situation run')), candidateHash: p.hash(model.candidateHash, new SfForwardedCopy2("/source_4cb9019e3edfe15c54f86643",'original situation candidate')),
      rawResponseHash: p.hash(model.rawResponseHash, new SfForwardedCopy2("/source_71647ac1931de6b4c39e802d",'original situation response')), inputManifestHash: p.hash(model.inputManifestHash, new SfForwardedCopy2("/source_9c3db07c2de2e8169b5a9dd3",'original situation manifest')),
      contextHash: p.hash(model.contextHash, new SfForwardedCopy2("/source_55bd18169b6d78a237aaaf7b",'original situation context')), basisHash: p.hash(model.basisHash, new SfForwardedCopy2("/source_de2b9dde24c9e861de503e09",'original situation basis')),
      proposalHash: p.hash(model.proposalHash, new SfForwardedCopy2("/source_5deeb96eda881c4f120f0236",'original situation proposal')), referencesHash: p.hash(model.referencesHash, new SfForwardedCopy2("/source_ca19242c004472b107826b31",'actual delivered references')),
    }, ...(Object.prototype.hasOwnProperty.call(r, 'runtimeEntityReferences') ? { runtimeEntityReferences: parseTtrpgOpenRuntimeEntityReferencesV1(r.runtimeEntityReferences) } : {}) }
  if (body.runtimeEntityReferences && body.runtimeEntityReferences.runtimeSourceHash !== body.runtimeSourceHash) p.fail(new SfForwardedCopy("/source_f1ad2c795838cc283183fee6",'局势实例引用不属于原冻结来源'))
  return { row: r, body }
}
function disclosureIdentity(value: Record<string, unknown>, templateHash: string) {
  if (value.templateHash !== templateHash) p.fail(new SfForwardedCopy("/source_de42e2c9b7947a702c349e29",'采用身份、披露版本或原始授权不一致'))
  return { viewerKey: p.key(value.viewerKey, new SfForwardedCopy3("/source_ac836d613dc839303fd71fc7",'actual human requester')), seatKey: p.key(value.seatKey, new SfForwardedCopy3("/source_b7807af0c7d4596560345df1",'actual requester seat')),
    authorizationHash: p.hash(value.authorizationHash, new SfForwardedCopy2("/source_416217fbf22f7e485b3a45df",'actual acceptance authorization')), templateHash }
}
export function parseTtrpgOpenSessionSituationReceiptV1(value: unknown): TtrpgOpenSessionSituationReceiptV1 {
  const { row, body } = parseCommon(value)
  const disclosure = p.record(row.disclosure, ['kind', 'viewerKey', 'seatKey', 'authorizationHash', 'templateHash', 'scope'], new SfForwardedCopy2("/source_4e648be92c49c005e1d35153",'human situation disclosure'))
  return { ...body, version: p.literal(row.version, 1, new SfForwardedCopy2("/source_cebc76e12007ee536a4003cc",'session situation version')), disclosure: {
    kind: p.literal(disclosure.kind, 'human-gm-reviewed', new SfForwardedCopy2("/source_f47cbfd4958f1ba67810c0fc",'human disclosure kind')), ...disclosureIdentity(disclosure, body.templateHash),
    scope: p.literal(disclosure.scope, 'player-and-discovery-text-reviewed', new SfForwardedCopy2("/source_3bf6367f9f0a61a84d324c93",'explicit player/discovery text disclosure')) } }
}
/** Versioned reader preserves V1 exactly; V2 cannot claim human review or omit its original once grant. */
export function parseTtrpgOpenSessionSituationReceiptV2(value: unknown): TtrpgOpenSessionSituationReceipt {
  const r = p.object(value, new SfForwardedCopy2("/source_f1b8d988ad480c6d1ff8c128",'versioned session situation receipt'))
  if (r.version === 1) return parseTtrpgOpenSessionSituationReceiptV1(value)
  const { row, body } = parseCommon(value)
  const disclosure = p.record(row.disclosure, ['kind', 'viewerKey', 'seatKey', 'authorizationHash', 'templateHash', 'scope',
    'gmSeatKey', 'gmSeatRevision', 'authorization'], new SfForwardedCopy2("/source_b1424ca0da5e8290d1412ce0",'AI host once disclosure'))
  const authorization = parseTtrpgOpenPublicSituationAuthorizationV1(disclosure.authorization), basis = authorization.basis
  if (basis.delegation.decision !== 'adopt-this-one-candidate' || basis.sessionKey !== body.sourceRef.sessionKey
    || basis.authorizationEpochKey !== body.model.epochKey || basis.requestKey !== body.model.requestKey
    || basis.requester.viewerKey !== disclosure.viewerKey || basis.requester.seatKey !== disclosure.seatKey
    || basis.runtimeSourceHash !== body.runtimeSourceHash || authorization.run.contractHash !== body.model.runContractHash
    || basis.sourceVisibilityHash !== body.model.contextHash || body.authorizationRef.sequence !== basis.readEvidence.sequence + 1) p.fail(new SfForwardedCopy("/source_659529b1b0cc70657fdb76cb",'AI 主持采用缺少本次原请求的准确一次委托'))
  return { ...body, version: p.literal(row.version, 2, new SfForwardedCopy2("/source_3f1a07e4eb6520a700b5ef1c",'AI host situation version')), disclosure: {
    kind: p.literal(disclosure.kind, 'ai-host-once-authorized', new SfForwardedCopy2("/source_946bacceea5f8f2ccaed61da",'AI host once disclosure kind')), ...disclosureIdentity(disclosure, body.templateHash),
    scope: p.literal(disclosure.scope, 'this-one-common-candidate', new SfForwardedCopy2("/source_7d67971d33a2091e6a3152fb",'AI host once scope')),
    gmSeatKey: p.key(disclosure.gmSeatKey, new SfForwardedCopy3("/source_3881d8fd41e810ade6435369",'actual AI GM seat')), gmSeatRevision: p.integer(disclosure.gmSeatRevision, new SfForwardedCopy2("/source_1ac4817c1100709917d47197",'actual AI GM revision'), 1, Number.MAX_SAFE_INTEGER), authorization } }
}

/** The shared registered-root parser owns the exact identity grammar and canonical set order. */
export function parseTtrpgOpenSituationArtifactRefsV1(value: unknown) {
  if (!Array.isArray(value) || !value.length || value.length > 1000) p.fail(new SfForwardedCopy("/source_dc124f4d8999aa8b76da5ca1",'已采用局势必须保留有界的真实逐字证据引用'))
  return extractExactArtifactOwnerRootsV1({ refsJson: JSON.stringify(value) }, [{ field: 'refsJson', path: [] }])
}
