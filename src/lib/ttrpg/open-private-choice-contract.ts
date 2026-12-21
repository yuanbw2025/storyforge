import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Optional additive operation history. Legacy operation bytes stay unchanged. */
import { parseTtrpgOpenSourceRefV1,type TtrpgOpenSourceRefV1 } from './open-coordination'
import * as p from './open-contract-parse'
export interface TtrpgOpenPrivateChoiceBodyV1 {
  kind: 'effect' | 'knowledge'; templateKey: string; actorKey: string
  authorizationEpochKey: string; planHash: string; riskHash: string
  ruleSourceRef: TtrpgOpenSourceRefV1; mechanicalBasisJson: string
  alternatives: Array<{ alternativeKey: string; title: string; lines: string[] }>
}
export interface TtrpgOpenPrivateChoiceDisclosureV1 {
  body: TtrpgOpenPrivateChoiceBodyV1; reviewHash: string; viewerKey: string; sourceRef: TtrpgOpenSourceRefV1
}
export function parseTtrpgOpenPrivateChoiceBodyV1(value: unknown): TtrpgOpenPrivateChoiceBodyV1 {
  const r = p.record(value,['kind','templateKey','actorKey','authorizationEpochKey','planHash','riskHash','ruleSourceRef','mechanicalBasisJson','alternatives'],new SfForwardedCopy2("/source_9f7bad76793478ebaa775ada",'private choice body'))
  const alternatives = p.list(r.alternatives,new SfForwardedCopy4("/source_508bb74a315f6f12284fb2ee",'private choice alternatives'),value => {
    const a = p.record(value,['alternativeKey','title','lines'],new SfForwardedCopy2("/source_2e661ea64bcd7ac1d3337dd0",'private choice alternative'))
    return { alternativeKey: p.key(a.alternativeKey,new SfForwardedCopy3("/source_5c073dfc14e99dfffed9a94a",'private alternative')),title: p.text(a.title,new SfForwardedCopy2("/source_2f25f7e2983bbd47f8482fcb",'private alternative label'),300),lines: p.list(a.lines,new SfForwardedCopy4("/source_023d7143ffc364db1fd616cc",'private consequence lines'),v => p.text(v,new SfForwardedCopy2("/source_0326e86b98fb860083e9c40a",'private consequence'),2000),100,0) }
  },100,1)
  if (new Set(alternatives.map(a => a.alternativeKey)).size !== alternatives.length) p.fail(new SfForwardedCopy("/source_8743b84569a7189b350c8d50",'保密后果选项重复'))
  return { kind: p.oneOf(r.kind,['effect','knowledge'],new SfForwardedCopy2("/source_2da2e3440c1fecda4ab7b911",'private choice kind')),templateKey: p.key(r.templateKey,new SfForwardedCopy3("/source_b0382caac4020cfc7091bd5d",'private choice template')),actorKey: p.key(r.actorKey,new SfForwardedCopy3("/source_8129c962768b4071ed76a951",'private choice actor')),
    authorizationEpochKey: p.key(r.authorizationEpochKey,new SfForwardedCopy3("/source_ca65c29c1dc425016df2b163",'private choice epoch')),planHash: p.hash(r.planHash,new SfForwardedCopy2("/source_c4507dfb0d177393beacfd39",'private choice plan')),riskHash: p.hash(r.riskHash,new SfForwardedCopy2("/source_494ad32352b663aa01d6edf9",'private choice risk')),
    ruleSourceRef: parseTtrpgOpenSourceRefV1(r.ruleSourceRef),mechanicalBasisJson: p.text(r.mechanicalBasisJson,new SfForwardedCopy2("/source_6b9ffffee3c5c131acecb96f",'private choice mechanical basis'),8_000_000),alternatives }
}
export function parseTtrpgOpenPrivateChoiceDisclosureV1(value: unknown): TtrpgOpenPrivateChoiceDisclosureV1 {
  const r = p.record(value,['body','reviewHash','viewerKey','sourceRef'],new SfForwardedCopy2("/source_9ed1c43dcf9ecd8c71719a2b",'private choice disclosure'))
  return { body: parseTtrpgOpenPrivateChoiceBodyV1(r.body),reviewHash: p.hash(r.reviewHash,new SfForwardedCopy2("/source_47b3a887377467467de8101e",'private disclosure hash')),viewerKey: p.key(r.viewerKey,new SfForwardedCopy3("/source_b8437f9cdb59cd864140a170",'private disclosure viewer')),sourceRef: parseTtrpgOpenSourceRefV1(r.sourceRef) }
}
