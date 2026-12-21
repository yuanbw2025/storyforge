import { ProjectCopyText as SfForwardedCopy4 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy3 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy2 } from "../../i18n/project-copy-value"
import { ProjectCopyText as SfForwardedCopy } from "../../i18n/project-copy-value"
/** Portable, frozen ancestor evidence. It is an audit snapshot, never a second live gameplay owner. */
import type { ProductRuntimeEvent, ProductRuntimeState } from '../types'
import { PRODUCT_RUNTIME_EVENT_TYPES } from '../types'
import { parseTtrpgOpenAuthorizationV1, type TtrpgOpenAuthorizationV1 } from './open-authorization'
import { parseTtrpgOpenRunStateV1, type TtrpgOpenRunStateV1 } from './open-runtime-contract'
import { parseTtrpgOpenOperationV1, type TtrpgOpenOperationV1 } from './open-operation'
import { parseTtrpgOpenSourceRefV1, ttrpgOpenScopedKeyV1, type TtrpgOpenSourceRefV1 } from './open-coordination'
import { hashProductProductionValueV2 } from '../product-production/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { ttrpgOpenMemoryEventDigestV1 } from './open-memory-event-digest'
import * as p from './open-contract-parse'
export { ttrpgOpenAncestorSourceAllowedV1 } from './open-coordination'

export interface TtrpgOpenAncestorEvidenceV1 {
  sessionKey: string
  throughSequence: number
  stateHash: string
  runtimeSourceHash: string
  randomSource: { seed: string; seedCommitment: string }
  events: Array<{ sourceRef: TtrpgOpenSourceRefV1; type: ProductRuntimeEvent['type']; payloadHash: string; portablePayloadHash?: string }>
  snapshot: { authorization: TtrpgOpenAuthorizationV1 | null; openRun: TtrpgOpenRunStateV1 | null }
  evidenceHash: string
}
export interface TtrpgOpenBranchRecoveryTaskV1 {
  taskKey: string
  ancestorSessionKey: string
  operation: TtrpgOpenOperationV1
  remainingStepKeys: string[]
  inheritedRef: TtrpgOpenSourceRefV1 | null
  childOperationKey: string | null
  status: 'awaiting-authorization' | 'ready' | 'executing' | 'completed' | 'withdrawn'
}
export interface TtrpgOpenBranchLineageV1 {
  schema: 'storyforge.ttrpg-open-branch-lineage'
  version: 1
  parentSessionKey: string
  ancestors: TtrpgOpenAncestorEvidenceV1[]
  recoveryTasks: TtrpgOpenBranchRecoveryTaskV1[]
}
function fail(message: string | SfProjectCopyFragment): never { return p.fail(((sfForwardedP0) => new SfForwardedCopy("/source_294288634fd06bdede4201a2",`branch lineage: ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfCopyParameter(message))) }
function parseAncestor(value: unknown): TtrpgOpenAncestorEvidenceV1 {
  const a = p.record(value, ['sessionKey', 'throughSequence', 'stateHash', 'runtimeSourceHash', 'randomSource', 'events', 'snapshot', 'evidenceHash'], 'ancestor')
  const sessionKey = p.key(a.sessionKey, new SfForwardedCopy3("/source_994c386b34d2c62941dcde9a",'ancestor session'))
  const throughSequence = p.integer(a.throughSequence, new SfForwardedCopy2("/source_194e90c4d8beced1b4a5c5e3",'ancestor cutpoint'), 0, Number.MAX_SAFE_INTEGER)
  const random = p.record(a.randomSource, ['seed', 'seedCommitment'], new SfForwardedCopy2("/source_993567735de4d48ba58de9c6",'ancestor random source'))
  const snapshot = p.record(a.snapshot, ['authorization', 'openRun'], new SfForwardedCopy2("/source_1d0c0a4f090362a0869981f6",'ancestor snapshot'))
  const events = p.list(a.events, new SfForwardedCopy4("/source_577a7230970bf79004bfe6a2",'ancestor events'), value => {
    const row = p.record(value, ['sourceRef', 'type', 'payloadHash', ...(Object.prototype.hasOwnProperty.call(value, 'portablePayloadHash') ? ['portablePayloadHash'] : [])], new SfForwardedCopy2("/source_233de0488d288ae3c510d1ec",'ancestor event'))
    const type = p.oneOf(row.type, PRODUCT_RUNTIME_EVENT_TYPES, new SfForwardedCopy2("/source_ebbf8900c617e4e339b8750e",'ancestor event type'))
    return { sourceRef: parseTtrpgOpenSourceRefV1(row.sourceRef), type, payloadHash: p.hash(row.payloadHash, new SfForwardedCopy2("/source_18071bd4b890bef3122d79db",'ancestor payload hash')),
      ...(Object.prototype.hasOwnProperty.call(row, 'portablePayloadHash') ? { portablePayloadHash: p.hash(row.portablePayloadHash, new SfForwardedCopy2("/source_496398685cd2e3e21b7b27eb",'ancestor portable payload hash')) } : {}) }
  }, 100_000)
  if (events.length !== throughSequence || events.some((event, index) => event.sourceRef.sessionKey !== sessionKey
    || event.sourceRef.sequence !== index + 1)) fail(new SfProjectCopyText("/source_1328986b678295d68a53c2e1",'祖先事件必须是切点内的连续真实序列'))
  const authorization = snapshot.authorization === null ? null : parseTtrpgOpenAuthorizationV1(snapshot.authorization)
  const openRun = snapshot.openRun === null ? null : parseTtrpgOpenRunStateV1(snapshot.openRun, sessionKey)
  if ((authorization !== null && (authorization.sourceRef.sessionKey !== sessionKey || authorization.revision > throughSequence))
    || (authorization !== null && events[authorization.revision - 1]?.type !== 'ttrpg.session-zero.completed')
    || (openRun !== null && authorization === null && (openRun.coordination.activeEpochKey !== null
      || openRun.coordination.calls.length || openRun.operations.length))) fail(new SfProjectCopyText("/source_9cb02a0b967e80a66b299fe1",'祖先授权/运行不属于冻结切点'))
  return { sessionKey, throughSequence, stateHash: p.hash(a.stateHash, new SfForwardedCopy2("/source_dd6db7821984148bba6678c8",'ancestor state hash')),
    runtimeSourceHash: p.hash(a.runtimeSourceHash, new SfForwardedCopy2("/source_84df6b7db59f13df1b33b07d",'ancestor source hash')),
    randomSource: { seed: p.text(random.seed, new SfForwardedCopy2("/source_1645117cfbdbf17d2849a382",'ancestor game seed'), 1000), seedCommitment: p.hash(random.seedCommitment, new SfForwardedCopy2("/source_8dcb8c4c55946b5187ffb9a0",'ancestor seed commitment')) },
    events, snapshot: { authorization, openRun }, evidenceHash: p.hash(a.evidenceHash, new SfForwardedCopy2("/source_626d78545537c27f2dd7a613",'ancestor evidence hash')) }
}
export function parseTtrpgOpenBranchLineageV1(value: unknown, childSessionKey: string): TtrpgOpenBranchLineageV1 {
  const r = p.record(value, ['schema', 'version', 'parentSessionKey', 'ancestors', 'recoveryTasks'], new SfForwardedCopy2("/source_e1c29ab7f1a254dd29aa7d4e",'branch lineage'))
  p.literal(r.schema, 'storyforge.ttrpg-open-branch-lineage', new SfForwardedCopy2("/source_ead406c67653bc3d9aac554a",'lineage schema')); p.literal(r.version, 1, new SfForwardedCopy2("/source_42ddf6a70763ac0f27485704",'lineage version'))
  const parentSessionKey = p.key(r.parentSessionKey, new SfForwardedCopy3("/source_97badc1db407a1e63b138ee0",'parent session'))
  const ancestors = p.list(r.ancestors, 'ancestors', parseAncestor, 1000, 1)
  if (new Set(ancestors.map(a => a.sessionKey)).size !== ancestors.length || ancestors.some(a => a.sessionKey === childSessionKey)
    || ancestors[ancestors.length - 1]?.sessionKey !== parentSessionKey) fail(new SfProjectCopyText("/source_bc2c13fae3dd01c55213b58d",'祖先链必须唯一、无自环且以直接父分支结束'))
  const ancestorMap = new Map(ancestors.map(a => [a.sessionKey, a]))
  const recoveryTasks = p.list(r.recoveryTasks, new SfForwardedCopy4("/source_f384d443f49b4031940e3dd5",'recovery tasks'), value => {
    const t = p.record(value, ['taskKey', 'ancestorSessionKey', 'operation', 'remainingStepKeys', 'inheritedRef', 'childOperationKey', 'status'], new SfForwardedCopy2("/source_84f2021925aa927261fbc82c",'branch recovery'))
    const ancestorSessionKey = p.key(t.ancestorSessionKey, new SfForwardedCopy3("/source_2503656b9f29b2092b22c425",'recovery ancestor'))
    const ancestor = ancestorMap.get(ancestorSessionKey) ?? fail(new SfProjectCopyText("/source_1d96ce7292c133d0ab0deb1b",'恢复任务缺少祖先证据'))
    const operation = parseTtrpgOpenOperationV1(t.operation, ancestorSessionKey)
    const original = ancestor.snapshot.openRun?.operations.find(o => o.operationKey === operation.operationKey)
    if (!original || JSON.stringify(original) !== JSON.stringify(operation)) fail(new SfProjectCopyText("/source_1656f2b9a390b5530389b528",'恢复任务不能改写父冻结 operation'))
    const remainingStepKeys = p.keys(t.remainingStepKeys, new SfForwardedCopy4("/source_57a0661f61c4552351881bea",'remaining steps'), 100, 0)
    if (remainingStepKeys.join(',') !== operation.plannedSteps.slice(operation.businessRefs.length).map(step => step.stepKey).join(',')) fail(new SfProjectCopyText("/source_baf0e92666792be834091ce4",'恢复只能从父已提交业务之后继续'))
    const inheritedRef = t.inheritedRef === null ? null : parseTtrpgOpenSourceRefV1(t.inheritedRef)
    const childOperationKey = p.nullable(t.childOperationKey, p.key, new SfForwardedCopy4("/source_0e42fb40e8df3a131df33d22",'child operation'))
    const status = p.oneOf(t.status, ['awaiting-authorization', 'ready', 'executing', 'completed', 'withdrawn'], new SfForwardedCopy2("/source_94cf1fa52bb8efaf1cba4547",'recovery status'))
    if ((inheritedRef !== null && inheritedRef.sessionKey !== childSessionKey)
      || (status === 'awaiting-authorization' && (inheritedRef !== null || childOperationKey !== null))
      || (status === 'ready' && (inheritedRef === null || childOperationKey !== null))
      || (['executing', 'completed'].includes(status) && (inheritedRef === null || childOperationKey === null))) fail(new SfProjectCopyText("/source_f38c08283537bfd3c42b95ce",'恢复任务必须先有本地因果与真人新授权'))
    return { taskKey: p.key(t.taskKey, new SfForwardedCopy3("/source_66d2e87f5483d095dbb62a66",'recovery task')), ancestorSessionKey, operation, remainingStepKeys, inheritedRef, childOperationKey, status }
  }, 1000)
  if (new Set(recoveryTasks.map(t => t.taskKey)).size !== recoveryTasks.length) fail(new SfProjectCopyText("/source_5ad86da204edcc9495985c4e",'恢复任务重复'))
  return { schema: 'storyforge.ttrpg-open-branch-lineage', version: 1, parentSessionKey, ancestors, recoveryTasks }
}
export async function verifyTtrpgOpenBranchLineageV1(lineage: TtrpgOpenBranchLineageV1, childSessionKey: string): Promise<void> {
  const parsed = parseTtrpgOpenBranchLineageV1(lineage, childSessionKey)
  for (const ancestor of parsed.ancestors) {
    const { evidenceHash, ...body } = ancestor
    if (await hashProductProductionValueV2(body) !== evidenceHash
      || await sha256Text(ancestor.randomSource.seed) !== ancestor.randomSource.seedCommitment) fail(new SfProjectCopyText("/source_e9e3467237fdb8d121cbe1ab",'祖先证据或随机种子封存 hash 不一致'))
  }
}

/** Called with the real replayed cutpoint and immutable event rows, before creating a child. */
export async function captureTtrpgOpenAncestorV1(input: {
  sessionKey: string; seed: string; runtimeSourceHash: string; throughSequence: number; state: ProductRuntimeState;
  authorization: TtrpgOpenAuthorizationV1 | null; openRun: TtrpgOpenRunStateV1 | null; events: readonly ProductRuntimeEvent[];
}): Promise<TtrpgOpenAncestorEvidenceV1> {
  if (input.state.lastSequence !== input.throughSequence) fail(new SfProjectCopyText("/source_0c3170fb3f6d5e3d2566ed5e",'父状态不是请求的切点'))
  const events = await Promise.all(input.events.filter(event => event.sequence <= input.throughSequence)
    .sort((a, b) => a.sequence - b.sequence).map(async event => {
      if (input.openRun?.memoryReceipts?.length) return ttrpgOpenMemoryEventDigestV1(event, input.sessionKey)
      return { sourceRef: { sessionKey: input.sessionKey, sequence: event.sequence }, type: event.type,
        payloadHash: await hashProductProductionValueV2(JSON.parse(event.payloadJson)) }
    }))
  const body = { sessionKey: input.sessionKey, throughSequence: input.throughSequence,
    stateHash: await sha256Text(JSON.stringify(input.state)), runtimeSourceHash: input.runtimeSourceHash,
    randomSource: { seed: input.seed, seedCommitment: await sha256Text(input.seed) }, events,
    snapshot: { authorization: structuredClone(input.authorization), openRun: structuredClone(input.openRun) } }
  return parseAncestor({ ...body, evidenceHash: await hashProductProductionValueV2(body) })
}
export async function createTtrpgOpenBranchRecoveryTasksV1(childSessionKey: string,
  ancestor: TtrpgOpenAncestorEvidenceV1): Promise<TtrpgOpenBranchRecoveryTaskV1[]> {
  return Promise.all((ancestor.snapshot.openRun?.operations ?? []).filter(operation => ['awaiting-approval', 'executing'].includes(operation.status)
    && (operation.businessRefs.length > 0 || operation.inheritance !== undefined)
    && operation.receipts.length < operation.plannedSteps.length).map(async operation => ({
    taskKey: await ttrpgOpenScopedKeyV1(childSessionKey, 'branch-recovery', [operation.operationKey]),
    ancestorSessionKey: ancestor.sessionKey, operation: structuredClone(operation),
    remainingStepKeys: operation.plannedSteps.slice(operation.businessRefs.length).map(step => step.stepKey),
    inheritedRef: null, childOperationKey: null, status: 'awaiting-authorization' as const })))
}
