import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Human clarification is separate from immutable model output and never performs an action. */
import type { TtrpgOpenIntentV1 } from './open-intent'
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { hashProductProductionValueV2 } from '../product-production/hash'
import * as p from './open-contract-parse'
import { parseTtrpgOpenRuleRequestV1, parseTtrpgOpenSceneScopeV1, type TtrpgOpenRuleRequestV1, type TtrpgOpenSceneScopeV1 } from './open-rule-request-contract'

export interface TtrpgOpenIntentSelectionV1 {
  goal: string; method: string | null; targetRefs: string[]; requestedOutcome: string | null
}
export interface TtrpgOpenIntentClarificationV1 {
  schema: 'storyforge.ttrpg-open-intent-clarification'; version: 1
  sourceRef: TtrpgOpenSourceRefV1; candidateHash: string; threadKey: string
  actorKey: string; viewerKey: string; attempt: number
  selection: TtrpgOpenIntentSelectionV1; request: TtrpgOpenRuleRequestV1 | null; clarificationHash: string
  sceneScope?: TtrpgOpenSceneScopeV1
}
export type TtrpgOpenIntentClarificationV2 = Omit<TtrpgOpenIntentClarificationV1, 'version'> & { version: 2 }
export type TtrpgOpenIntentClarification = TtrpgOpenIntentClarificationV1 | TtrpgOpenIntentClarificationV2
export function parseTtrpgOpenIntentSelectionV1(value: unknown): TtrpgOpenIntentSelectionV1 {
  const r = p.record(value, ['goal', 'method', 'targetRefs', 'requestedOutcome'], new SfForwardedCopy2("/source_7762a33c7203a7c76506edfd",'human intent selection'))
  return { goal: p.contentText(r.goal, new SfForwardedCopy2("/source_e64510ec3b5fb41819d84b67",'clarified goal')), method: p.nullable(r.method, p.key, new SfForwardedCopy4("/source_2561823872ddf1e84ec91350",'clarified method')),
    targetRefs: p.list(r.targetRefs, new SfForwardedCopy4("/source_b33909c0f31a936f21e70057",'clarified targets'), p.key, 1, 0),
    requestedOutcome: p.nullable(r.requestedOutcome, p.contentText, new SfForwardedCopy4("/source_7f0c6f6a836793c47a2605b4",'clarified outcome')) }
}
export function parseTtrpgOpenIntentClarification(value: unknown): TtrpgOpenIntentClarification {
  const hasSceneScope = Object.prototype.hasOwnProperty.call(p.object(value,new SfForwardedCopy2("/source_f80adf5d71f6fbfb08040bd4",'intent clarification')),'sceneScope')
  const r = p.record(value, ['schema','version','sourceRef','candidateHash','threadKey','actorKey','viewerKey','attempt','selection','request','clarificationHash',...(hasSceneScope ? ['sceneScope'] : [])], new SfForwardedCopy2("/source_f80adf5d71f6fbfb08040bd4",'intent clarification'))
  const request = r.request === null ? null : parseTtrpgOpenRuleRequestV1(r.request)
  const selection = parseTtrpgOpenIntentSelectionV1(r.selection)
  const sceneScope = hasSceneScope ? parseTtrpgOpenSceneScopeV1(r.sceneScope) : undefined
  if (sceneScope && (!request || request.route !== 'existing-action' || request.targetKey !== null
    || selection.targetRefs.length !== 1 || selection.targetRefs[0] !== sceneScope.locationRef)) p.fail(new SfForwardedCopy("/source_7b48eb66c1c3ca97d4d57b3a",'场景范围必须保留原澄清的准确地点与当前场景规则请求'))
  if (request && (request.actorKey !== r.actorKey || (request.interactionKey ?? request.ruleKey) !== selection.method
    || !sceneScope && selection.targetRefs.length > 0 && request.targetKey !== selection.targetRefs[0])) p.fail(new SfForwardedCopy("/source_dd3759a34cac98bac6e247c3",'澄清的规则必须绑定同一角色、方法和目标'))
  const version = r.version === 1 ? 1 : r.version === 2 ? 2 : p.fail(new SfForwardedCopy("/source_b2860d1261d37dd903241f3b",'不支持的澄清版本'))
  return { schema: p.literal(r.schema,'storyforge.ttrpg-open-intent-clarification',new SfForwardedCopy2("/source_115239b1503548865c25b704",'clarification schema')), version,
    sourceRef: parseTtrpgOpenSourceRefV1(r.sourceRef), candidateHash: p.hash(r.candidateHash,new SfForwardedCopy2("/source_1959b6c67c0e69c55c4f2c4f",'clarified original candidate')),
    threadKey: p.key(r.threadKey,new SfForwardedCopy3("/source_2d5c3b6c5dbc76bc42199e70",'clarification thread')), actorKey: p.key(r.actorKey,new SfForwardedCopy3("/source_2dd259dadbe0f799c7c9f876",'clarified actor')), viewerKey: p.key(r.viewerKey,new SfForwardedCopy3("/source_b151853a8999457c29d09f67",'clarifying human')),
    attempt: p.integer(r.attempt,new SfForwardedCopy2("/source_6e76942c944612bf9def9dd1",'clarification attempt'),1,3), selection, request,...(sceneScope ? { sceneScope } : {}),
    clarificationHash: p.hash(r.clarificationHash,new SfForwardedCopy2("/source_0d818ec530f2bc20564af595",'clarification hash')) }
}
export function parseTtrpgOpenIntentClarificationV1(value: unknown): TtrpgOpenIntentClarificationV1 {
  const record = parseTtrpgOpenIntentClarification(value)
  if (record.version !== 1) p.fail(new SfForwardedCopy("/source_2496d4ceb07cd8717f51dd42",'clarification version 必须是 1'))
  return record
}
export async function hashTtrpgOpenIntentClarificationV1(record: Omit<TtrpgOpenIntentClarification,'clarificationHash'> | TtrpgOpenIntentClarification) {
  const { clarificationHash: _hash, ...body } = record as TtrpgOpenIntentClarification
  return hashProductProductionValueV2(body)
}
export function clarifiedTtrpgOpenIntentV1(original: TtrpgOpenIntentV1, record?: TtrpgOpenIntentClarification): TtrpgOpenIntentV1 {
  if (!record) return original
  if (record.actorKey !== original.actorKey || record.threadKey !== original.clarificationThreadKey) p.fail(new SfForwardedCopy("/source_6310b82d3d0c187c2d14e6d4",'人工澄清不能改变原角色或线程'))
  return { ...original, ...record.selection, targetRefs: [...record.selection.targetRefs] }
}
