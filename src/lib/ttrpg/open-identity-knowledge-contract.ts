import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Versioned semantic identity knowledge. It does not amend original F13 scope. */
import { parseTtrpgOpenSourceRefV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import type { TtrpgOpenAudience, TtrpgOpenEntityKind } from './open-contract'
import * as p from './open-contract-parse'

export interface TtrpgOpenIdentityKnowledgeRequestV1 {
  mode: 'observation' | 'share'; actorKey: string | null; sourceKnowledgeKey: string
  entityRefs: string[]; audience: Exclude<TtrpgOpenAudience, 'gm-only'>; recipientActorKeys: string[]
}
export interface TtrpgOpenLearnedIdentityV1 {
  entityRef: string; kind: TtrpgOpenEntityKind; name: string
  sourceRef: TtrpgOpenSourceRefV1; operationKey: string; planHash: string
}
export interface TtrpgOpenKnowledgeIdentityGrantV1 {
  schema: 'storyforge.ttrpg-open-knowledge-identities'; version: 1; mode: TtrpgOpenIdentityKnowledgeRequestV1['mode']
  runtimeSourceHash: string; rulePackContentHash: string
  sourceKnowledgeKey: string; sourceAcquisitionRef: TtrpgOpenSourceRefV1; sourceKnowledgeHash: string
  viewerKey: string; actorKey: string | null; authorizationRef: TtrpgOpenSourceRefV1; authorizationEpochKey: string
  submissionKey: string; baseStateHash: string; confirmationHash: string; identities: TtrpgOpenLearnedIdentityV1[]
}
const entityRef = (value: unknown, label: string | SfProjectCopyFragment) => {
  const key = p.key(value, label)
  if (!/^entity\.[a-f0-9]{48}(?:\.equipment\.(?:0|[1-9][0-9]*))?$/.test(key)) p.fail(new SfForwardedCopy("/source_41a472e8d1b03ce58dc8ad91",'已知身份必须引用原已创建的运行实例'))
  return key
}
export function parseTtrpgOpenIdentityKnowledgeRequestV1(value: unknown): TtrpgOpenIdentityKnowledgeRequestV1 {
  const row = p.record(value, ['mode', 'actorKey', 'sourceKnowledgeKey', 'entityRefs', 'audience', 'recipientActorKeys'], new SfForwardedCopy2("/source_075713542213bbf28e74a639",'identity knowledge request'))
  const mode = p.oneOf(row.mode, ['observation', 'share'], new SfForwardedCopy2("/source_e6dc3e27245e5d1a3d4bd0a0",'identity knowledge mode')), audience = p.oneOf(row.audience, ['private', 'party', 'public'], new SfForwardedCopy2("/source_f8db075167592263b08a2030",'identity knowledge audience'))
  const actorKey = p.nullable(row.actorKey, p.key, new SfForwardedCopy4("/source_1966a9c76fa99e339bc6ac71",'identity knowledge actor')), recipientActorKeys = p.keys(row.recipientActorKeys, new SfForwardedCopy4("/source_5765d4dc461fb736d9c1e8d7",'identity knowledge recipients'), 1000, audience === 'public' ? 0 : 1)
  const entityRefs = p.list(row.entityRefs, new SfForwardedCopy4("/source_305ac02247e9c0a6b3cb323f",'learned identity references'), value => entityRef(value, new SfProjectCopyText("/source_da2e4cc37f7f06892e98a095",'learned entity')), 20, 1)
  p.unique(entityRefs, new SfForwardedCopy2("/source_4e27f3c4d40e880a5c32839a",'learned identities'))
  if (mode === 'share' && actorKey === null || audience === 'public' && recipientActorKeys.length) p.fail(new SfForwardedCopy("/source_09a14259fd9d5a41ea65b4c7",'身份分享需要准确角色，公开知识不伪装私密接收者列表'))
  return { mode, actorKey, sourceKnowledgeKey: p.key(row.sourceKnowledgeKey, new SfForwardedCopy3("/source_e62ce90fcfc07be82c0627e8",'identity knowledge source')), entityRefs, audience, recipientActorKeys }
}
export function parseTtrpgOpenKnowledgeIdentityGrantV1(value: unknown): TtrpgOpenKnowledgeIdentityGrantV1 {
  const row = p.record(value, ['schema', 'version', 'mode', 'runtimeSourceHash', 'rulePackContentHash', 'sourceKnowledgeKey', 'sourceAcquisitionRef', 'sourceKnowledgeHash',
    'viewerKey', 'actorKey', 'authorizationRef', 'authorizationEpochKey', 'submissionKey', 'baseStateHash', 'confirmationHash', 'identities'], new SfForwardedCopy2("/source_087b14e4c5680d02d6cb12db",'identity knowledge grant'))
  const identities = p.list(row.identities, new SfForwardedCopy4("/source_543d1bf1da98953883b18034",'learned identity records'), value => {
    const r = p.record(value, ['entityRef', 'kind', 'name', 'sourceRef', 'operationKey', 'planHash'], new SfForwardedCopy2("/source_760771e102eb8585bc9e1cc4",'learned identity'))
    return { entityRef: entityRef(r.entityRef, new SfProjectCopyText("/source_da2e4cc37f7f06892e98a095",'learned entity')), kind: p.oneOf(r.kind, ['actor', 'location', 'item'], new SfForwardedCopy2("/source_0cc5855cc7c56a0fdaa855bd",'learned entity kind')), name: p.text(r.name, new SfForwardedCopy2("/source_f84066098b938af4fa576427",'learned identity name'), 1000),
      sourceRef: parseTtrpgOpenSourceRefV1(r.sourceRef), operationKey: p.key(r.operationKey, new SfForwardedCopy3("/source_0581386404372efd311876d7",'original identity operation')), planHash: p.hash(r.planHash, new SfForwardedCopy2("/source_27d6c5abef19720ca5f0ae67",'original identity plan')) }
  }, 20, 1)
  p.unique(identities.map(r => r.entityRef), new SfForwardedCopy2("/source_543d1bf1da98953883b18034",'learned identity records'))
  if (identities.some((r, i) => i > 0 && identities[i - 1].entityRef >= r.entityRef)) p.fail(new SfForwardedCopy("/source_fe0b9ea873fa24ba6cab49f6",'已知身份须保留规范顺序'))
  return { schema: p.literal(row.schema, 'storyforge.ttrpg-open-knowledge-identities', new SfForwardedCopy2("/source_b94f55629081a7a0f4f30055",'identity knowledge schema')), version: p.literal(row.version, 1, new SfForwardedCopy2("/source_ba2655cb39aa2dd8c0858a78",'identity knowledge version')),
    mode: p.oneOf(row.mode, ['observation', 'share'], new SfForwardedCopy2("/source_e6dc3e27245e5d1a3d4bd0a0",'identity knowledge mode')), runtimeSourceHash: p.hash(row.runtimeSourceHash, new SfForwardedCopy2("/source_4d12c378aebe02c45f8a5e10",'identity runtime source')), rulePackContentHash: p.hash(row.rulePackContentHash, new SfForwardedCopy2("/source_e895d2f7f548dc655d2112b7",'identity rules')),
    sourceKnowledgeKey: p.key(row.sourceKnowledgeKey, new SfForwardedCopy3("/source_e62ce90fcfc07be82c0627e8",'identity knowledge source')), sourceAcquisitionRef: parseTtrpgOpenSourceRefV1(row.sourceAcquisitionRef), sourceKnowledgeHash: p.hash(row.sourceKnowledgeHash, new SfForwardedCopy2("/source_dc1d09d683b01a23c678f78d",'original knowledge hash')),
    viewerKey: p.key(row.viewerKey, new SfForwardedCopy3("/source_97027dba4efe36f47e75bc9b",'identity knowledge viewer')), actorKey: p.nullable(row.actorKey, p.key, new SfForwardedCopy4("/source_1966a9c76fa99e339bc6ac71",'identity knowledge actor')), authorizationRef: parseTtrpgOpenSourceRefV1(row.authorizationRef), authorizationEpochKey: p.key(row.authorizationEpochKey, new SfForwardedCopy3("/source_8eb6d891929f5625ced09959",'identity knowledge window')),
    submissionKey: p.key(row.submissionKey, new SfForwardedCopy3("/source_491ac4b571a68331737bdf4c",'identity knowledge submission')), baseStateHash: p.hash(row.baseStateHash, new SfForwardedCopy2("/source_3b6488d166433e1cd0ddc16c",'identity review basis')), confirmationHash: p.hash(row.confirmationHash, new SfForwardedCopy2("/source_92d8fda232e3491562553f74",'identity review confirmation')), identities }
}
