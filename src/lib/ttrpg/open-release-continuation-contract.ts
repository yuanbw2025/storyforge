import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Portable approval evidence, never an inherited execution grant. */
import type { TtrpgOpenSourceRefV1 } from './open-coordination'
import { parseTtrpgOpenSourceRefV1 } from './open-coordination'
import { hashProductProductionValueV2 as hash } from '../product-production/hash'
import * as p from './open-contract-parse'

export interface TtrpgOpenReleaseContinuationPlanV1 {
  schema: 'storyforge.ttrpg-open-release-continuation'; version: 1
  transitionKey: string; approvedBy: string; reason: string
  parentSessionKey: string; parentSequence: number; parentStateHash: string
  parentRuntimeSourceHash: string; targetRuntimeSourceHash: string
  parentContentHash: string; targetContentHash: string; childSessionKey: string
  seedCommitment: string; worldTurn: number; selectedActorKeys: string[]; openingTemplateKeys: string[]
  interrupted: Array<{ taskKey: string; ancestorSessionKey: string; operationKey: string; operationHash: string; remainingStepKeys: string[] }>
  unknownCalls: Array<{ sessionKey: string; requestKey: string; recordHash: string }>
  migratedStateHash: string; planHash: string
}
export interface TtrpgOpenReleaseContinuationV1 {
  plan: TtrpgOpenReleaseContinuationPlanV1
  confirmedRef: TtrpgOpenSourceRefV1 | null
}
export function parseTtrpgOpenReleaseContinuationPlanV1(value: unknown): TtrpgOpenReleaseContinuationPlanV1 {
  const r = p.record(value, ['schema', 'version', 'transitionKey', 'approvedBy', 'reason', 'parentSessionKey', 'parentSequence', 'parentStateHash',
    'parentRuntimeSourceHash', 'targetRuntimeSourceHash', 'parentContentHash', 'targetContentHash', 'childSessionKey', 'seedCommitment', 'worldTurn',
    'selectedActorKeys', 'openingTemplateKeys', 'interrupted', 'unknownCalls', 'migratedStateHash', 'planHash'], new SfForwardedCopy2("/source_a6ab55e4f94667aace6de038",'open release continuation plan'))
  const interrupted = p.list(r.interrupted, new SfForwardedCopy4("/source_50635662a4912c9d3a4e82bf",'interrupted suffixes'), value => {
    const t = p.record(value, ['taskKey', 'ancestorSessionKey', 'operationKey', 'operationHash', 'remainingStepKeys'], new SfForwardedCopy2("/source_454eb6349ad2bd1619788a0a",'interrupted suffix'))
    const remainingStepKeys = p.keys(t.remainingStepKeys, new SfForwardedCopy4("/source_25c5d7d97153ae718f0af51a",'interrupted remaining steps'), 100, 1)
    if (remainingStepKeys.some(k => !['gates', 'narration', 'handoff'].includes(k))) p.fail(new SfForwardedCopy("/source_9a85b195445ffa5fe8b5f99a",'机械待办必须先按原恢复流程处理，不能在续团时放弃'))
    return { taskKey: p.key(t.taskKey, new SfForwardedCopy3("/source_9d58459399b161ef7a70adcd",'interrupted task')), ancestorSessionKey: p.key(t.ancestorSessionKey, new SfForwardedCopy3("/source_8982abbc038cc56a185c1f65",'interrupted ancestor')),
      operationKey: p.key(t.operationKey, new SfForwardedCopy3("/source_813f9ab136df23dac9addafa",'interrupted operation')), operationHash: p.hash(t.operationHash, new SfForwardedCopy2("/source_5342cc08c74b31220002485d",'interrupted original operation')), remainingStepKeys }
  }, 1000)
  const unknownCalls = p.list(r.unknownCalls, new SfForwardedCopy4("/source_7f5c7cc7cffc7ec59ce30f7f",'retained unknown calls'), value => {
    const c = p.record(value, ['sessionKey', 'requestKey', 'recordHash'], new SfForwardedCopy2("/source_226880ccb9a9eb0439dafaa3",'retained unknown call'))
    return { sessionKey: p.key(c.sessionKey, new SfForwardedCopy3("/source_dfb66623f3af2ac9d4735c30",'unknown call session')), requestKey: p.key(c.requestKey, new SfForwardedCopy3("/source_c46f95764b822ae6c0b6d4e3",'unknown request')), recordHash: p.hash(c.recordHash, new SfForwardedCopy2("/source_6122e7a3ea16e638c792c5df",'unknown record hash')) }
  }, 100000)
  if (new Set(interrupted.map(t => t.taskKey)).size !== interrupted.length
    || new Set(unknownCalls.map(c => `${c.sessionKey}:${c.requestKey}`)).size !== unknownCalls.length) p.fail(new SfForwardedCopy("/source_aa1d9f076a1b847f85854e00",'续团保留事项不得重复'))
  const plan = { schema: p.literal(r.schema, 'storyforge.ttrpg-open-release-continuation', new SfForwardedCopy2("/source_739c688cff4825f2ca68111c",'continuation schema')), version: p.literal(r.version, 1, new SfForwardedCopy2("/source_4e2e17940230bc1a7e574b3f",'continuation version')),
    transitionKey: p.key(r.transitionKey, new SfForwardedCopy3("/source_e35826d395aabc4864dd6e8f",'continuation transition')), approvedBy: p.key(r.approvedBy, new SfForwardedCopy3("/source_1b13d4579204c8c685569dba",'continuation approver')), reason: p.text(r.reason, new SfForwardedCopy2("/source_fc7302aa08b3218c9e9e0d2a",'explicit continuation reason'), 2000),
    parentSessionKey: p.key(r.parentSessionKey, new SfForwardedCopy3("/source_4d8331dc0430c5ca90f3d029",'continuation parent')), parentSequence: p.integer(r.parentSequence, new SfForwardedCopy2("/source_9e3e966109c0503798cad790",'parent cutpoint'), 1, Number.MAX_SAFE_INTEGER),
    parentStateHash: p.hash(r.parentStateHash, new SfForwardedCopy2("/source_2c100a394b0c4831fead532c",'parent cutpoint hash')), parentRuntimeSourceHash: p.hash(r.parentRuntimeSourceHash, new SfForwardedCopy2("/source_bd00a6bd884e58bd3b3f8c18",'parent release source')),
    targetRuntimeSourceHash: p.hash(r.targetRuntimeSourceHash, new SfForwardedCopy2("/source_3a00471e242f155a6fabb22c",'target release source')), parentContentHash: p.hash(r.parentContentHash, new SfForwardedCopy2("/source_c8b2d38223a62d449e6cdb67",'parent frozen content')),
    targetContentHash: p.hash(r.targetContentHash, new SfForwardedCopy2("/source_1c18bb965d9d8a740e461b71",'target frozen content')), childSessionKey: p.key(r.childSessionKey, new SfForwardedCopy3("/source_cc1e909a438a87c1593139b9",'continuation child')),
    seedCommitment: p.hash(r.seedCommitment, new SfForwardedCopy2("/source_e54057241f76d5f6c860a2f5",'continued random source')), worldTurn: p.integer(r.worldTurn, new SfForwardedCopy2("/source_a5c6d2b993673f6ce0b865e5",'continued world turn')),
    selectedActorKeys: p.keys(r.selectedActorKeys, new SfForwardedCopy4("/source_d5510d70f966ad87d1a0d3e5",'continued party'), 1000, 1), openingTemplateKeys: p.keys(r.openingTemplateKeys, new SfForwardedCopy4("/source_fbc956ab01e0f317ef627b66",'continued opening'), 20, 1),
    interrupted, unknownCalls, migratedStateHash: p.hash(r.migratedStateHash, new SfForwardedCopy2("/source_501c3dbbbd56e59f145fd8e1",'continued state')), planHash: p.hash(r.planHash, new SfForwardedCopy2("/source_cd9a825f3148ce7a150bff21",'continuation plan hash')) }
  if (plan.childSessionKey === plan.parentSessionKey || new Set(plan.selectedActorKeys).size !== plan.selectedActorKeys.length
    || new Set(plan.openingTemplateKeys).size !== plan.openingTemplateKeys.length) p.fail(new SfForwardedCopy("/source_334772183d17ee7da9794993",'续团必须有独立身份和不重复的队伍/开局选择'))
  return plan
}
export function parseTtrpgOpenReleaseContinuationV1(value: unknown): TtrpgOpenReleaseContinuationV1 {
  const r = p.record(value, ['plan', 'confirmedRef'], new SfForwardedCopy2("/source_a786ad37261f47a6a53fcaba",'open release continuation'))
  return { plan: parseTtrpgOpenReleaseContinuationPlanV1(r.plan), confirmedRef: r.confirmedRef === null ? null : parseTtrpgOpenSourceRefV1(r.confirmedRef) }
}
export async function verifyTtrpgOpenReleaseContinuationPlanV1(value: TtrpgOpenReleaseContinuationPlanV1): Promise<void> {
  const { planHash, ...body } = parseTtrpgOpenReleaseContinuationPlanV1(value)
  if (await hash(body) !== planHash) p.fail(new SfForwardedCopy("/source_71f465c7bfd65b084b9b5cb4",'续团预览 hash 不匹配'))
}
