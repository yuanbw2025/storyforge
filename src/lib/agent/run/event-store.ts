import { ProjectCopyText as SfForwardedCopy, captureProjectCopyParameter as sfForwardedParameter } from "../../../i18n/project-copy-value"
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyDiagnosticError as SfNativeDiagnosticError, type ProjectCopyFragment as SfNativeDiagnosticFragment } from "../../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { WORLD_HISTORY_MASTER_PURPOSE_V1 } from '../conversation-channel'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../../db/schema'
import type {
  AcceptedAgentRunContract,
  AgentRunContract,
  AgentRunEventPayloadByTypeV1,
  AgentRunEventRecord,
  AgentRunEventTypeV1,
  AgentRunProjectionV1,
  AgentRunRecord,
  AgentRunNodeProducerTupleV1,
  AnyAgentRunEventV1,
  MemorySettlementReceiptV1,
  OutlineNode,
  WorkspaceScope,
} from '../../types'
import {
  assertRecordInScope,
  readOwnedRows,
  resolveScope,
  scopeTransactionTables,
  stampNewRecord,
} from '../../workspace/scope'
import { resolveCanonicalOutlineAncestry } from '../../outline/canonical-outline-walk'
import { acceptAgentRunContract } from './contract'
import { parseAgentRunEventV1 } from './event-schema'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from './hash'
import {
  hashAgentRunProjectionBodyV1,
  replayAgentRunEventsV1,
  replayFailureMessage,
  toAgentRunProjectionBodyV1,
} from './projection'
import {
  buildMemorySettlementReceiptFromSnapshotV1,
  hashMemoryArtifactIndexV1,
} from '../../memory/settlement-core'
import { pruneUnreferencedAgentRunArtifactsInCurrentTransactionV1 } from '../../memory/artifact-retention-store'
import { assertRegisteredSourceRunsUnreferencedV1, exactArtifactOwnerTablesV1 } from '../../memory/artifact-root-registry'
import { readAgentRunNodeProducerTupleV1, readHash } from './schema-utils'
import { isWorkAgentRunScopeV1, resolveAgentRunOwnerScopeV1, assertWorldHistoryRunContractV1, assertWorldHistoryRunScopeV1, type AgentRunOwnerScopeV1 } from './owner-scope'

export class AgentRunStoreError extends SfNativeDiagnosticError {
  constructor(public readonly code: string, message: string | SfNativeDiagnosticFragment) {
    super(message, `[agent-run:${code}] `)
    this.name = 'AgentRunStoreError'
  }
}

export interface AgentRunSnapshotV1 {
  run: AgentRunRecord & { id: number }
  contract: AgentRunContract
  events: AnyAgentRunEventV1[]
  projection: AgentRunProjectionV1
}

export interface VerifiedRecordedMemorySettlementV1 {
  event: Extract<AnyAgentRunEventV1, { type: 'memory.settlement.recorded' }>
  receipt: MemorySettlementReceiptV1
  artifactIndexHash: string
}

export interface CreateAgentRunV1Input {
  scope: AgentRunOwnerScopeV1
  /** Optional Node correlation. Preconditions are checked in the native create
   * transaction and never added to the frozen contract or historical payloads. */
  nodeProducer?: AgentRunNodeProducerTupleV1 & {
    expectedNodeRunHash: string
    expectedFlowHash: string
  }
  /** Runtime runs are Instance-owned; author scope selects World or Work. */
  productRuntimeSessionId?: number | null
  /** Optional creation precondition, checked atomically against the complete
   * Instance owner row. Never persisted in or added to the RunContract. */
  expectedRuntimeSessionHash?: string
  /** Production runs stay Work-owned but are additionally bound to one immutable Build. */
  productBuildId?: number | null
  worldGroupId?: number | null
  conversationId?: number | null
  contract: unknown
  /** Optional initial evidence written in the same native Run transaction. */
  initialize?: {
    tables: readonly Table[]
    record(snapshot: AgentRunSnapshotV1, transaction: Transaction): Promise<AgentRunSnapshotV1>
  }
  now?: number
}

export interface AgentRunEventCommitRecordV1 {
  tables: readonly Table[]
  write(transaction: Transaction, snapshot: AgentRunSnapshotV1, event: AnyAgentRunEventV1): Promise<void>
}

export interface AppendAgentRunEventV1Input<T extends AgentRunEventTypeV1> {
  scope: AgentRunOwnerScopeV1
  runId: number
  /** Only the runtime Harness supplies this owner; Work callers omit it. */
  productRuntimeSessionId?: number
  type: T
  payload: AgentRunEventPayloadByTypeV1[T]
  expectedLastSequence?: number
  now?: number
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
  commitRecord?: AgentRunEventCommitRecordV1
}

const RESERVED_EVENT_TYPES = new Set<AgentRunEventTypeV1>([
  'run.created',
  'contract.accepted',
  'contract.revised',
  'verification.staled',
  'memory.settlement.recorded',
  'checkpoint.created',
  'recovery.started',
  'recovery.completed',
  'runtime.candidate.adopted',
  'evidence.artifact.recorded',
])

const RUN_MUTATION_TAILS = new Map<number, Promise<void>>()

/** Serialize same-tab mutations; IndexedDB's unique sequence index remains the
 * cross-tab authority, while this avoids overlapping WebCrypto keep-alives. */
export function withAgentRunMutationLockV1<T>(
  runId: number,
  mutation: () => Promise<T>,
): Promise<T> {
  const prior = RUN_MUTATION_TAILS.get(runId) ?? Promise.resolve()
  const result = prior.then(mutation, mutation)
  const tail = result.then(() => undefined, () => undefined)
  RUN_MUTATION_TAILS.set(runId, tail)
  return result.finally(() => {
    if (RUN_MUTATION_TAILS.get(runId) === tail) RUN_MUTATION_TAILS.delete(runId)
  })
}

function fail(code: string, message: string | SfProjectCopyFragment): never {
  throw new AgentRunStoreError(code, message)
}

function sameNullableId(left: number | null | undefined, right: number | null | undefined): boolean {
  return (left ?? null) === (right ?? null)
}

function sameNullableText(left: string | null | undefined, right: string | null | undefined): boolean {
  return (left ?? null) === (right ?? null)
}

async function waitForHash(value: unknown): Promise<string> {
  return Dexie.waitFor(hashCanonicalValue(value))
}

function contractParent(contract: AgentRunContract): {
  runId: number
  relation: string
  receiptHash: string | null
  artifactHash: string | null
  kind: 'ownership' | 'lineage'
} | null {
  if (contract.ownership) {
    return {
      runId: contract.ownership.parentRunId,
      relation: contract.ownership.relation,
      receiptHash: null,
      artifactHash: null,
      kind: 'ownership',
    }
  }
  const parent = contract.lineage?.parent
  return parent ? {
    runId: parent.runId,
    relation: parent.relation,
    receiptHash: parent.receiptHash,
    artifactHash: parent.artifactHash ?? null,
    kind: 'lineage',
  } : null
}

async function assertContractScope(
  scope: AgentRunOwnerScopeV1,
  contract: AgentRunContract,
  expectedWorldGroupId: number | null,
  expectedProductRuntimeSessionId: number | null,
  expectedProductBuildId: number | null,
): Promise<void> {
  if (!isWorkAgentRunScopeV1(scope)) {
    if (expectedProductRuntimeSessionId != null || expectedProductBuildId != null
      || !sameNullableId(contract.scope.worldGroupId, expectedWorldGroupId)) fail('world_scope', new SfProjectCopyText("/source_34bad88276ae4ca701ca24e9",'World Run 不能绑定实例、Build或其他分区'))
    await assertWorldHistoryRunScopeV1(scope, contract)
    return
  }
  if (contract.scope.worldId !== undefined) fail('world_scope', new SfProjectCopyText("/source_f35b17eae68bac74ca89a3b1",'Work/Instance Run 不能借用 World owner 合同'))
  if (contract.scope.projectId !== scope.projectId) {
    fail('contract_scope', new SfProjectCopyText("/source_b104d19dfd2ce8afba0e70c1",'RunContract.projectId 与 WorkspaceScope 不一致'))
  }
  if (!sameNullableId(contract.scope.worldGroupId, expectedWorldGroupId)) {
    fail('contract_scope', new SfProjectCopyText("/source_c128ca3957b7662e3a6620cc",'RunContract.worldGroupId 与运行作用域不一致'))
  }
  if (!sameNullableId(contract.scope.runtime?.productRuntimeSessionId, expectedProductRuntimeSessionId)) {
    fail('contract_scope', new SfProjectCopyText("/source_6f01581d58c1ac8044289dca",'RunContract.runtime 与运行 owner 不一致'))
  }
  if (!sameNullableId(contract.scope.productProduction?.productBuildId, expectedProductBuildId)) {
    fail('contract_scope', new SfProjectCopyText("/source_0eef797015f168ec55addecb",'RunContract.productProduction 与运行 Build owner 不一致'))
  }
  if (expectedProductRuntimeSessionId != null && expectedProductBuildId != null) {
    fail('contract_scope', new SfProjectCopyText("/source_0779628479d8178f93ccb863",'Instance-owned 运行不得同时绑定 ProductBuild'))
  }

  if (expectedProductRuntimeSessionId != null) {
    if ((contract.scope.chapterIds?.length ?? 0) > 0 || (contract.scope.outlineNodeIds?.length ?? 0) > 0) {
      fail('runtime_authoring_scope', new SfProjectCopyText("/source_1d03178613f1fda9a4b5c11e",'Instance-owned 运行不得混入作者章节或大纲作用域'))
    }
    await assertProductRuntimeSessionScope(scope, expectedProductRuntimeSessionId, expectedWorldGroupId)
  }
  if (expectedProductBuildId != null) {
    const build = await db.productBuilds.get(expectedProductBuildId)
    const binding = contract.scope.productProduction
    if (!build || !binding || !await assertRecordInScope(scope, 'productBuilds', build, { owner: 'work' })) {
      fail('game_build_scope', new SfProjectCopyText("/source_82b6ca7dd493019131dce34d",'RunContract 引用了越界或不存在的 ProductBuild'))
    }
    if (build.buildNumber !== binding.buildNumber || build.controlEpoch !== binding.controlEpoch
      || build.planHash !== binding.planHash) {
      fail('game_build_stale', new SfProjectCopyText("/source_5ac622df96a8bbc36cb69cf1",'RunContract 的 Build number/epoch/planHash 已过期'))
    }
  }

  if (expectedWorldGroupId != null) {
    const group = await db.worldGroups.get(expectedWorldGroupId)
    if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
      fail('world_scope', new SfProjectCopyText("/source_ffec003abe941668c6c38d6b",'RunContract 引用了不属于当前 World 的世界组'))
    }
  }

  const hasOutlines = (contract.scope.outlineNodeIds?.length ?? 0) > 0
    || (contract.scope.chapterIds?.length ?? 0) > 0
  const outlineById = new Map((hasOutlines
    ? await Dexie.Promise.resolve(readOwnedRows<OutlineNode>(scope, 'outlineNodes', { owner: 'work' }))
    : []).flatMap(node => node.id == null ? [] : [[node.id, node] as const]))
  // Closing multi-world hides grouping without clearing stored groups. Honor
  // null-scoped editor runs, while explicit group contracts retain their scope.
  const useUngroupedRunScope = hasOutlines && expectedWorldGroupId === null
    && (await db.projects.get(scope.projectId))?.enableMultiWorld !== true
  const resolvedGroups = new Map<number, number | null>()
  const checkedGroups = new Set(expectedWorldGroupId == null ? [] : [expectedWorldGroupId])
  const outlineWorldGroup = async (outlineNodeId: number): Promise<number | null> => {
    if (resolvedGroups.has(outlineNodeId)) return resolvedGroups.get(outlineNodeId)!
    let ancestry: ReturnType<typeof resolveCanonicalOutlineAncestry>
    try { ancestry = resolveCanonicalOutlineAncestry(outlineNodeId, outlineById) } catch {
      fail('outline_ancestry', ((sfDetailP0)=>new SfProjectCopyText("/source_02f0b20e7d66cb12d54ac623",`大纲节点 ${sfDetailP0} 的父链缺失、循环或越过当前 Work`,{p0:sfDetailP0}))(sfCopyParameter(outlineNodeId)))
    }
    for (const ancestor of ancestry.path) {
      const groupId = ancestor.worldGroupId
      if (groupId == null || checkedGroups.has(groupId)) continue
      const group = await db.worldGroups.get(groupId)
      if (!group || !await assertRecordInScope(scope, 'worldGroups', group, { owner: 'world' })) {
        fail('outline_ancestor_world_scope', ((sfDetailP02)=>new SfProjectCopyText("/source_db5f0ff6a3956246ccdf5554",`大纲节点 ${sfDetailP02} 的父链世界组越过当前 World`,{p0:sfDetailP02}))(sfCopyParameter(outlineNodeId)))
      }
      checkedGroups.add(groupId)
    }
    const effectiveGroupId = useUngroupedRunScope ? null : ancestry.worldGroupId
    resolvedGroups.set(outlineNodeId, effectiveGroupId)
    return effectiveGroupId
  }

  for (const outlineNodeId of contract.scope.outlineNodeIds ?? []) {
    if (!outlineById.has(outlineNodeId)) {
      fail('outline_scope', ((sfDetailP03)=>new SfProjectCopyText("/source_ae520dc85fd453e19ac216fb",`RunContract 引用了越界大纲节点 ${sfDetailP03}`,{p0:sfDetailP03}))(sfCopyParameter(outlineNodeId)))
    }
    if (!sameNullableId(await outlineWorldGroup(outlineNodeId), expectedWorldGroupId)) {
      fail('outline_world_scope', ((sfDetailP04)=>new SfProjectCopyText("/source_70004915aaa4a1d8a858fbe7",`大纲节点 ${sfDetailP04} 不属于 RunContract 世界组`,{p0:sfDetailP04}))(sfCopyParameter(outlineNodeId)))
    }
  }

  for (const chapterId of contract.scope.chapterIds ?? []) {
    const chapter = await db.chapters.get(chapterId)
    if (!chapter || !await assertRecordInScope(scope, 'chapters', chapter, { owner: 'work' })) {
      fail('chapter_scope', ((sfDetailP05)=>new SfProjectCopyText("/source_4965306ee40006f4e63130d8",`RunContract 引用了越界章节 ${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(chapterId)))
    }
    if (!outlineById.has(chapter.outlineNodeId)) {
      fail('chapter_outline_scope', ((sfDetailP06)=>new SfProjectCopyText("/source_6a56cd6f179323c163edcffb",`章节 ${sfDetailP06} 的大纲节点越界或不存在`,{p0:sfDetailP06}))(sfCopyParameter(chapterId)))
    }
    if (!sameNullableId(await outlineWorldGroup(chapter.outlineNodeId), expectedWorldGroupId)) {
      fail('chapter_world_scope', ((sfDetailP07)=>new SfProjectCopyText("/source_35be057166dac26a8890834d",`章节 ${sfDetailP07} 不属于 RunContract 世界组`,{p0:sfDetailP07}))(sfCopyParameter(chapterId)))
    }
  }
}

async function assertProductRuntimeSessionScope(
  scope: WorkspaceScope,
  productRuntimeSessionId: number,
  expectedWorldGroupId: number | null,
): Promise<void> {
  const session = await db.productRuntimeSessions.get(productRuntimeSessionId)
  if (
    !session
    || session.projectId !== scope.projectId
    || session.worldId !== scope.worldId
    || session.workId !== scope.workId
    || !sameNullableId(session.worldGroupId, expectedWorldGroupId)
  ) {
    fail('instance_scope', ((sfDetailP08)=>new SfProjectCopyText("/source_57cc51355ce9ae023180a91a",`运行实例 ${sfDetailP08} 不属于当前 World/Work`,{p0:sfDetailP08}))(sfCopyParameter(productRuntimeSessionId)))
  }
}

/** Run owner is resolved exclusively through PROJECT_TABLES. World author
 * callers never inherit the active Work or an upper-product instance. */
export async function assertAgentRunOwnerInScopeV1(
  scope: AgentRunOwnerScopeV1,
  run: AgentRunRecord,
): Promise<void> {
  const hasWork = run.workId != null
  const hasInstance = run.productRuntimeSessionId != null
  const hasWorld = run.worldId != null
  if (Number(hasWork) + Number(hasInstance) + Number(hasWorld) !== 1) fail('owner', new SfProjectCopyText("/source_5e8b808a19c9eb6b764f5fcf",'运行必须且只能绑定一个 World、Work 或运行实例'))
  if (hasWorld) {
    if (isWorkAgentRunScopeV1(scope) || !await assertRecordInScope(scope, 'agentRuns', run, { owner: 'world' })) fail('scope', new SfProjectCopyText("/source_2b83d5136218dd46e61dccdf",'运行不属于当前 World 作者身份'))
    return
  }
  if (!isWorkAgentRunScopeV1(scope)) fail('scope', new SfProjectCopyText("/source_3a5933af38eb7db006cf22bc",'World 作者不能读取 Work 或实例 Run'))
  if (hasWork) {
    if (!await assertRecordInScope(scope, 'agentRuns', run, { owner: 'work' })) {
      fail('scope', ((sfDetailP09)=>new SfProjectCopyText("/source_257ba56139010df1b4c8ab42",`运行 ${sfDetailP09} 不属于当前 Work`,{p0:sfDetailP09}))(sfCopyParameter(run.id ?? '?')))
    }
    return
  }
  await assertProductRuntimeSessionScope(scope, run.productRuntimeSessionId!, run.worldGroupId ?? null)
}

/** Preserve the established Work-run transaction shape; only Instance runs
 * enlist the SIM root table needed for owner validation. */
export function agentRunScopeTransactionTablesV1(
  _runId: number,
  ...tables: Parameters<typeof scopeTransactionTables>
) {
  return scopeTransactionTables(...tables)
}

function instanceAgentRunScopeTransactionTablesV1(
  ...tables: Parameters<typeof scopeTransactionTables>
) {
  return scopeTransactionTables(db.productRuntimeSessions, ...tables)
}

async function assertOptionalConversationScope(
  scope: AgentRunOwnerScopeV1,
  conversationId: number | null,
  worldGroupId: number | null,
): Promise<void> {
  if (conversationId == null) return
  const conversation = await db.agentConversations.get(conversationId)
  if (!conversation || !(isWorkAgentRunScopeV1(scope) ? await assertRecordInScope(scope, 'agentConversations', conversation, { owner: 'work' }) : await assertRecordInScope(scope, 'agentConversations', conversation, { owner: 'world' }))) {
    fail('conversation_scope', new SfProjectCopyText("/source_f9caa6e99a312b4dd1e5eb19",'关联对话不存在或越过当前 Work'))
  }
  if (!isWorkAgentRunScopeV1(scope) && conversation.purpose !== WORLD_HISTORY_MASTER_PURPOSE_V1) fail('world_conversation', new SfProjectCopyText("/source_b76c02f8a08ed0f6e43b1374",'World Run 只接受原历史作者对话'))
  if (!sameNullableId(conversation.worldGroupId, worldGroupId)) {
    fail('conversation_world_scope', new SfProjectCopyText("/source_c0954d9ad69c4d9b820a89d0",'关联对话与运行的世界组不一致'))
  }
}

function recordToEvent(record: AgentRunEventRecord): AnyAgentRunEventV1 {
  let payload: unknown
  try {
    payload = JSON.parse(record.payloadJson)
  } catch {
    fail('event_payload_json', ((sfDetailP010)=>new SfProjectCopyText("/source_4efd796565bf3658ccd225f9",`事件 ${sfDetailP010} 的 payloadJson 已损坏`,{p0:sfDetailP010}))(sfCopyParameter(record.id ?? '?')))
  }
  return parseAgentRunEventV1({
    version: 1,
    runId: record.runId,
    sequence: record.sequence,
    generation: record.generation,
    projectId: record.projectId,
    worldGroupId: record.worldGroupId ?? null,
    contractHash: record.contractHash,
    type: record.type,
    createdAt: record.createdAt,
    payload,
  })
}

async function readRunEvents(run: AgentRunRecord & { id: number }): Promise<AnyAgentRunEventV1[]> {
  const records = await db.agentRunEvents.where('runId').equals(run.id).sortBy('sequence')
  return records.map(recordToEvent)
}

async function verifyContractRecord(run: AgentRunRecord & { id: number }): Promise<AgentRunContract> {
  readAgentRunNodeProducerTupleV1(run as unknown as Record<string, unknown>)
  let raw: unknown
  try {
    raw = JSON.parse(run.contractJson)
  } catch {
    fail('contract_json', new SfProjectCopyText("/source_e151ea702c504b1c00d93560",'运行契约 JSON 已损坏'))
  }
  const accepted = await Dexie.waitFor(acceptAgentRunContract(raw))
  const contract = accepted.contract
  const contractHash = accepted.contractHash
  if (contractHash !== run.contractHash || run.contractVersion !== contract.version) {
    fail('contract_hash', new SfProjectCopyText("/source_1fa2da956b59c54fe15559ab",'运行契约哈希或版本不匹配'))
  }
  if (
    contract.scope.projectId !== run.projectId
    || !sameNullableId(contract.scope.worldId, run.worldId)
    || !sameNullableId(contract.scope.worldGroupId, run.worldGroupId)
    || !sameNullableId(contract.scope.runtime?.productRuntimeSessionId, run.productRuntimeSessionId)
    || !sameNullableId(contract.scope.productProduction?.productBuildId, run.productBuildId)
  ) {
    fail('contract_scope', new SfProjectCopyText("/source_568d4974218798eb24628595",'运行契约内嵌作用域与运行行不一致'))
  }
  if (run.worldId != null) assertWorldHistoryRunContractV1({ projectId: run.projectId, worldId: run.worldId }, contract)
  const parent = contractParent(contract)
  if (
    !sameNullableId(parent?.runId, run.parentRunId)
    || !sameNullableText(parent?.relation, run.parentRelation)
    || !sameNullableText(parent?.receiptHash, run.parentReceiptHash)
    || !sameNullableText(parent?.artifactHash, run.parentArtifactHash)
  ) {
    fail('contract_lineage', new SfProjectCopyText("/source_c4f99a27be2f23342dde9d28",'运行契约父子来源与物化列不一致'))
  }
  return contract
}

async function assertParentRelationForCreationV1(
  scope: AgentRunOwnerScopeV1,
  contract: AgentRunContract,
  productRuntimeSessionId: number | null,
  productBuildId: number | null,
): Promise<void> {
  const relation = contractParent(contract)
  if (!relation) return
  const parent = await readVerifiedAgentRunInTransactionV1(scope, relation.runId)
  if (relation.kind === 'lineage') {
    if (
      parent.projection.state !== 'completed'
      || !parent.projection.terminalReceiptHash
      || parent.projection.terminalReceiptHash !== relation.receiptHash
    ) {
      fail('parent_receipt', new SfProjectCopyText("/source_e1aebdeee665d1812c717fdd",'父运行没有匹配的 fresh terminal receipt'))
    }
  } else {
    const parentProduction = parent.contract.scope.productProduction
    const childProduction = contract.scope.productProduction
    if (!parentProduction || !childProduction
      || parentProduction.taskKey !== '$root'
      || relation.relation !== `task:${childProduction.taskKey}`
      || ['completed', 'failed', 'cancelled', 'recovery_required'].includes(parent.projection.state)) {
      fail('ownership_relation', new SfProjectCopyText("/source_4d86c357bc1f9f3297d1ad39",'生产任务 ownership 必须绑定同一活动 Build 的 root Run 和 task relation'))
    }
  }
  if (
    parent.contract.scope.projectId !== contract.scope.projectId
    || !sameNullableId(parent.contract.scope.worldGroupId, contract.scope.worldGroupId)
    || !sameNullableId(parent.run.productRuntimeSessionId, productRuntimeSessionId)
    || !sameNullableId(parent.run.productBuildId, productBuildId)
  ) {
    fail('parent_scope', new SfProjectCopyText("/source_5c77941d2dc6da7dbee71663",'父运行与子运行不属于同一项目/世界/owner 作用域'))
  }
  const existing = await db.agentRuns
    .where('[parentRunId+parentRelation]')
    .equals([relation.runId, relation.relation])
    .first()
  if (existing) fail('duplicate_child', new SfProjectCopyText("/source_4e9fb7d7deba0388bf65a05c",'同一父运行和关系已经存在子运行'))
}

async function verifyMaterializedProjection(
  run: AgentRunRecord & { id: number },
  events: AnyAgentRunEventV1[],
): Promise<AgentRunProjectionV1> {
  const projection = replayAgentRunEventsV1(events)
  if (projection.errors.length > 0 || projection.state === 'recovery_required') {
    fail('event_replay', replayFailureMessage(projection) || new SfForwardedCopy("/source_dd255e5840ed0a6ce51d9333",'事件流需要恢复'))
  }
  let storedBody: unknown
  try {
    storedBody = JSON.parse(run.projectionJson)
  } catch {
    fail('projection_json', new SfProjectCopyText("/source_bf1243d0bd1ea5598a13582f",'运行物化投影 JSON 已损坏'))
  }
  // Dexie.waitFor keeps the current IndexedDB transaction alive while WebCrypto
  // resolves. Run the two small hashes sequentially so one transaction never
  // owns competing keep-alive loops during repeated durable event appends.
  const storedHash = await waitForHash(storedBody)
  const replayHash = await Dexie.waitFor(hashAgentRunProjectionBodyV1(projection))
  if (storedHash !== run.projectionHash || replayHash !== run.projectionHash) {
    fail('projection_hash', new SfProjectCopyText("/source_ff3ace4619ad5c47b3636c51",'物化投影与事件重放结果不一致'))
  }
  if (
    run.status !== projection.state
    || run.generation !== projection.generation
    || run.contractHash !== projection.contractHash
    || run.lastSequence !== projection.lastSequence
    || (run.terminalReceiptHash ?? null) !== (projection.terminalReceiptHash ?? null)
  ) {
    fail('projection_columns', new SfProjectCopyText("/source_7c7e36685002133251e7638b",'运行物化列与事件投影不一致'))
  }
  return projection
}

const readonlyWorkRunSnapshots = new WeakMap<IDBTransaction, Map<number, Promise<AgentRunSnapshotV1>>>()

function readonlyWorkRunSnapshotMapV1() {
  const transaction = Dexie.currentTransaction
  // A readonly Dexie child can share a native readwrite transaction. Reuse
  // requires the actual native readonly snapshot, never the child's mode.
  // It adds no transaction, table lock, durable authority or cross-call cache.
  if (!transaction?.active || transaction.db !== db || transaction.idbtrans?.mode !== 'readonly'
    || ![db.agentRuns, db.agentRunEvents].every(table => transaction.idbtrans.objectStoreNames.contains(table.name))) return undefined
  let snapshots = readonlyWorkRunSnapshots.get(transaction.idbtrans)
  if (!snapshots) {
    snapshots = new Map()
    readonlyWorkRunSnapshots.set(transaction.idbtrans, snapshots)
  }
  return snapshots
}

async function verifyRunSnapshotV1(run: AgentRunRecord & { id: number }): Promise<AgentRunSnapshotV1> {
  const contract = await verifyContractRecord(run)
  const events = await readRunEvents(run)
  const projection = await verifyMaterializedProjection(run, events)
  return { run, contract, events, projection }
}

/** @internal Checkpoint code reuses this inside the same Dexie transaction. */
export async function readVerifiedAgentRunInTransactionV1(
  scope: AgentRunOwnerScopeV1,
  runId: number,
): Promise<AgentRunSnapshotV1> {
  await resolveAgentRunOwnerScopeV1(scope)
  const run = await db.agentRuns.get(runId)
  if (!run || run.id == null) fail('not_found', ((sfDetailP011)=>new SfProjectCopyText("/source_413b85a165476ee9bcd331af",`运行 ${sfDetailP011} 不存在`,{p0:sfDetailP011}))(sfCopyParameter(runId)))
  if (run.worldId != null) {
    if (isWorkAgentRunScopeV1(scope) || run.workId != null || run.productRuntimeSessionId != null) fail('owner', new SfProjectCopyText("/source_10dcd79f74cb24bdabbbf489",'World Run 必须且只能绑定一个 World owner'))
    if (!await assertRecordInScope(scope, 'agentRuns', run, { owner: 'world' })) fail('scope', new SfProjectCopyText("/source_2b83d5136218dd46e61dccdf",'运行不属于当前 World 作者身份'))
  } else {
    if (!isWorkAgentRunScopeV1(scope)) fail('scope', new SfProjectCopyText("/source_3a5933af38eb7db006cf22bc",'World 作者不能读取 Work 或实例 Run'))
    // Retain the original Work/Instance await sequence inside native callers.
    if (run.workId != null) {
      if (run.productRuntimeSessionId != null) fail('owner', new SfProjectCopyText("/source_e410e67ac87a0750da91a80a",'运行必须且只能绑定 Work 或运行实例'))
      if (!await assertRecordInScope(scope, 'agentRuns', run, { owner: 'work' })) fail('scope', ((sfDetailP012)=>new SfProjectCopyText("/source_257ba56139010df1b4c8ab42",`运行 ${sfDetailP012} 不属于当前 Work`,{p0:sfDetailP012}))(sfCopyParameter(runId)))
    } else {
      if (run.productRuntimeSessionId == null) fail('owner', new SfProjectCopyText("/source_e410e67ac87a0750da91a80a",'运行必须且只能绑定 Work 或运行实例'))
      await assertProductRuntimeSessionScope(scope, run.productRuntimeSessionId, run.worldGroupId ?? null)
    }
  }
  // Owner validation above remains per read, including after another scope
  // has read this Run. Instance reads and all writable snapshots keep their
  // original complete replay. The two immutable native stores make a second
  // successful author replay in this same transaction redundant.
  const snapshots = run.workId != null || run.worldId != null ? readonlyWorkRunSnapshotMapV1() : undefined
  if (!snapshots) return verifyRunSnapshotV1(run as AgentRunRecord & { id: number })
  let pending = snapshots.get(runId)
  if (!pending) {
    if (snapshots.size >= 32) snapshots.delete(snapshots.keys().next().value!)
    pending = verifyRunSnapshotV1(run as AgentRunRecord & { id: number })
    snapshots.set(runId, pending)
  }
  try {
    // Keep the verified cache private. Callers have always owned the returned
    // snapshot and may edit nested objects while preparing later commands.
    return structuredClone(await pending)
  } catch (error) {
    if (snapshots.get(runId) === pending) snapshots.delete(runId)
    throw error
  }
}

function eventRecord(event: AnyAgentRunEventV1): AgentRunEventRecord {
  return {
    projectId: event.projectId,
    worldGroupId: event.worldGroupId,
    runId: event.runId,
    sequence: event.sequence,
    generation: event.generation,
    contractHash: event.contractHash,
    type: event.type,
    payloadJson: canonicalStringify(event.payload),
    createdAt: event.createdAt,
  }
}

async function persistProjection(
  runId: number,
  projection: AgentRunProjectionV1,
  updatedAt: number,
  contract?: AcceptedAgentRunContract,
  transaction?: Transaction,
): Promise<{ projectionJson: string; projectionHash: string }> {
  const projectionBody = toAgentRunProjectionBodyV1(projection)
  const projectionHash = transaction ? hashCanonicalValueInTransactionV1(projectionBody) : await waitForHash(projectionBody)
  const projectionJson = canonicalStringify(projectionBody)
  await (transaction?.table<AgentRunRecord, number>(db.agentRuns.name) ?? db.agentRuns).update(runId, {
    status: projection.state,
    generation: projection.generation,
    lastSequence: projection.lastSequence,
    projectionJson,
    projectionHash,
    terminalReceiptHash: projection.terminalReceiptHash ?? null,
    ...(contract ? {
      contractVersion: contract.contract.version,
      contractJson: canonicalStringify(contract.contract),
      contractHash: contract.contractHash,
    } : {}),
    updatedAt,
  })
  return { projectionJson, projectionHash }
}

/** @internal Appends an already-built privileged event in the caller transaction. */
export async function appendPrivilegedAgentRunEventInTransactionV1(
  snapshot: AgentRunSnapshotV1,
  event: AnyAgentRunEventV1,
  contract?: AcceptedAgentRunContract,
  transaction?: Transaction,
): Promise<AgentRunSnapshotV1> {
  if (event.sequence !== snapshot.projection.lastSequence + 1) {
    fail('sequence_conflict', new SfProjectCopyText("/source_90e24251105571651c602c71",'追加事件序号已过期'))
  }
  const projection = replayAgentRunEventsV1([...snapshot.events, event])
  if (projection.errors.length > 0 || projection.state === 'recovery_required') {
    fail('invalid_transition', replayFailureMessage(projection) || ((sfForwardedP0) => new SfForwardedCopy("/source_62cb83c9a98e1c36c7370440",`无法追加 ${sfForwardedP0}`,{p0:sfForwardedP0}))(sfForwardedParameter(event.type)))
  }
  if (transaction && (!transaction.active || transaction.db !== db || transaction.mode !== 'readwrite'
    || ['agentRuns', 'agentRunEvents'].some(name => !transaction.storeNames.includes(name)))) {
    fail('transaction', new SfProjectCopyText('/source_6b8c3e11ded6eed5415e7a86', '运行事件需要原写入事务及其投影表'))
  }
  await (transaction?.table(db.agentRunEvents.name) ?? db.agentRunEvents).add(eventRecord(event))
  const materialized = await persistProjection(snapshot.run.id, projection, event.createdAt, contract, transaction)
  return {
    run: {
      ...snapshot.run,
      status: projection.state,
      generation: projection.generation,
      lastSequence: projection.lastSequence,
      projectionJson: materialized.projectionJson,
      projectionHash: materialized.projectionHash,
      terminalReceiptHash: projection.terminalReceiptHash ?? null,
      updatedAt: event.createdAt,
      ...(contract ? {
        contractJson: canonicalStringify(contract.contract),
        contractHash: contract.contractHash,
      } : {}),
    },
    contract: contract?.contract ?? snapshot.contract,
    events: [...snapshot.events, event],
    projection,
  }
}

/**
 * @internal Append an already-validated event and, when it enters a terminal
 * state, commit the mandatory memory settlement in the same caller-owned
 * transaction. Callers must include agentRuns, agentRunEvents, worlds and
 * works in that transaction.
 */
export async function appendAgentRunEventWithSettlementInTransactionV1(input: {
  snapshot: AgentRunSnapshotV1
  event: AnyAgentRunEventV1
  scope: AgentRunOwnerScopeV1
  workspaceDirty?: boolean
}): Promise<AgentRunSnapshotV1> {
  const { snapshot, event } = input
  // Rejoin the caller's Dexie zone before settlement performs scoped reads and
  // hashes. A deep native-promise return may otherwise lose that zone in
  // Chromium, allowing the original write transaction to commit early.
  const next = await Dexie.Promise.resolve(appendPrivilegedAgentRunEventInTransactionV1(snapshot, event))
  const terminalStates = ['completed', 'failed', 'cancelled'] as const
  const enteredMemoryTerminal = !terminalStates.includes(
    input.snapshot.projection.state as (typeof terminalStates)[number],
  ) && terminalStates.includes(next.projection.state as (typeof terminalStates)[number])
  if (!enteredMemoryTerminal) return next

  const receipt = await Dexie.waitFor(buildMemorySettlementReceiptFromSnapshotV1({
    snapshot: next,
    scope: input.scope,
    workspaceDirty: input.workspaceDirty ?? true,
    evaluatedAt: input.event.createdAt,
  }))
  if (receipt.state === 'awaiting-confirmation') {
    fail('memory_settlement_state', new SfProjectCopyText("/source_7b2c94821f95d560f917c15a",'Harness 终态不能结算为 awaiting-confirmation'))
  }
  const artifactIndexHash = await Dexie.waitFor(hashMemoryArtifactIndexV1(receipt.artifactRefs))
  const settlementEvent = parseAgentRunEventV1({
    version: 1,
    runId: input.snapshot.run.id,
    sequence: next.projection.lastSequence + 1,
    generation: next.projection.generation,
    projectId: next.run.projectId,
    worldGroupId: next.run.worldGroupId ?? null,
    contractHash: next.run.contractHash,
    type: 'memory.settlement.recorded',
    createdAt: input.event.createdAt,
    payload: {
      receiptHash: receipt.receiptHash,
      terminalReceiptHash: receipt.terminalReceiptHash,
      state: receipt.state,
      contextManifestHashes: [...receipt.contextManifestHashes],
      adoptionHashes: [...receipt.adoptionHashes],
      artifactIndexHash,
      workspaceDirty: input.workspaceDirty ?? true,
    },
  })
  return await Dexie.Promise.resolve(appendPrivilegedAgentRunEventInTransactionV1(next, settlementEvent))
}

/**
 * Verify the unique terminal memory-settlement event against the current
 * ledger projection and a freshly derived receipt. Keeping this verifier in
 * the public event store prevents downstream readers from inventing a second
 * settlement authority.
 */
export async function verifyRecordedMemorySettlementV1(input: {
  snapshot: AgentRunSnapshotV1
  scope: AgentRunOwnerScopeV1
}): Promise<VerifiedRecordedMemorySettlementV1> {
  const events = input.snapshot.events.filter(
    (event): event is Extract<AnyAgentRunEventV1, { type: 'memory.settlement.recorded' }> => (
      event.type === 'memory.settlement.recorded'
    ),
  )
  if (events.length === 0) {
    throw ((sfErrorP04) => new SfProjectCopyError("/source_7ef3c56506cac671ee77f5c6", `[memory-settlement] Run ${sfErrorP04} 缺少当前终态记忆结算事件`, {p0: sfErrorP04}))(`${(input.snapshot.run.id)}`)
  }
  if (events.length !== 1) {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_8f3c5e0d2a66986ef0a9279f", `[memory-settlement] Run ${sfErrorP03} 存在重复终态记忆结算事件`, {p0: sfErrorP03}))(`${(input.snapshot.run.id)}`)
  }
  const event = events[0]!
  const projection = input.snapshot.projection.memorySettlement
  if (!['completed', 'failed', 'cancelled'].includes(input.snapshot.projection.state)
    || !projection
    || projection.receiptHash !== event.payload.receiptHash
    || projection.terminalReceiptHash !== event.payload.terminalReceiptHash
    || projection.state !== event.payload.state
    || projection.artifactIndexHash !== event.payload.artifactIndexHash
    || projection.workspaceDirty !== event.payload.workspaceDirty
    || projection.recordedAt !== event.createdAt) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_a63951c0526d5f1973cce651", `[memory-settlement] Run ${sfErrorP02} 的终态记忆结算投影不匹配`, {p0: sfErrorP02}))(`${(input.snapshot.run.id)}`)
  }
  const receipt = await buildMemorySettlementReceiptFromSnapshotV1({
    snapshot: input.snapshot,
    scope: input.scope,
    workspaceDirty: event.payload.workspaceDirty,
    evaluatedAt: event.createdAt,
  })
  const artifactIndexHash = await hashMemoryArtifactIndexV1(receipt.artifactRefs)
  if (receipt.receiptHash !== event.payload.receiptHash
    || receipt.state !== event.payload.state
    || receipt.terminalReceiptHash !== event.payload.terminalReceiptHash
    || artifactIndexHash !== event.payload.artifactIndexHash
    || JSON.stringify(receipt.contextManifestHashes) !== JSON.stringify(event.payload.contextManifestHashes)
    || JSON.stringify(receipt.adoptionHashes) !== JSON.stringify(event.payload.adoptionHashes)) {
    throw ((sfErrorP0) => new SfProjectCopyError("/source_824e173ce4a3e09cc3f7641a", `[memory-settlement] Run ${sfErrorP0} 的终态记忆结算完整性验证失败`, {p0: sfErrorP0}))(`${(input.snapshot.run.id)}`)
  }
  return { event, receipt, artifactIndexHash }
}

export async function createAgentRunV1(input: CreateAgentRunV1Input): Promise<AgentRunSnapshotV1> {
  const origin = input.nodeProducer
  let nodeProducer: CreateAgentRunV1Input['nodeProducer']
  if (origin !== undefined) {
    const tuple = readAgentRunNodeProducerTupleV1(origin as unknown as Record<string, unknown>)
    if (!tuple || tuple.nodeRunId == null) fail('node_producer_binding', new SfProjectCopyText("/source_df7a0d2088da651db0449935",'节点生产创建要求真实存活的 NodeRun'))
    nodeProducer = { ...tuple,
      expectedNodeRunHash: readHash(origin.expectedNodeRunHash, 'nodeProducer.expectedNodeRunHash'),
      expectedFlowHash: readHash(origin.expectedFlowHash, 'nodeProducer.expectedFlowHash') }
    // Only the new opt-in path snapshots plain input. Existing callers keep
    // their original defaults and exact contract/event bytes.
    input = { ...input, scope: { ...input.scope }, contract: structuredClone(input.contract), nodeProducer }
  }
  const expectedRuntimeSessionHash = input.expectedRuntimeSessionHash
  if (expectedRuntimeSessionHash !== undefined && (typeof expectedRuntimeSessionHash !== 'string'
    || !/^[a-f0-9]{64}$/.test(expectedRuntimeSessionHash) || input.productRuntimeSessionId == null)) {
    fail('runtime_snapshot_precondition', new SfProjectCopyText("/source_3673c8fb4c8384d80818dfff",'实例创建快照要求准确 hash 和 Instance owner'))
  }
  const accepted = !isWorkAgentRunScopeV1(input.scope) && Dexie.currentTransaction
    ? await Dexie.waitFor(Dexie.ignoreTransaction(() => acceptAgentRunContract(input.contract)))
    : await acceptAgentRunContract(input.contract)
  const worldGroupId = input.worldGroupId ?? null
  if (!sameNullableId(worldGroupId, accepted.contract.scope.worldGroupId)) {
    fail('contract_scope', new SfProjectCopyText("/source_873c3d25dabb6c08875aa6bd",'创建参数 worldGroupId 与 RunContract 不一致'))
  }
  const conversationId = input.conversationId ?? null
  const productRuntimeSessionId = input.productRuntimeSessionId ?? null
  const productBuildId = input.productBuildId ?? null
  if (!isWorkAgentRunScopeV1(input.scope) && (nodeProducer || productRuntimeSessionId != null || productBuildId != null)) {
    fail('world_owner', new SfProjectCopyText("/source_ca77c25e95acd9ce6290a8b1",'World 历史 Run 不能借用节点、实例、Build 或 Work 对话'))
  }
  if (nodeProducer && (productRuntimeSessionId != null || productBuildId != null)) {
    fail('node_producer_owner', new SfProjectCopyText("/source_f8f64a36872be0b5b81f2c5e",'节点生产只允许原 Work owner，不得借用 Instance 或 Build'))
  }
  if (productRuntimeSessionId != null && conversationId != null) {
    fail('runtime_conversation', new SfProjectCopyText("/source_4c6818834f997e04fcca53f8",'Instance-owned 运行不得绑定作者对话'))
  }
  if (productRuntimeSessionId != null && productBuildId != null) {
    fail('runtime_game_build', new SfProjectCopyText("/source_c4d6b45afdd17c2b4256cebd",'Instance-owned 运行不得绑定生产 Build'))
  }
  if (productBuildId != null && conversationId != null) {
    fail('production_conversation', new SfProjectCopyText("/source_52a8aa52ad9b57e3e653fc00",'生产 Build 运行不得绑定作者对话'))
  }
  const now = input.now ?? Date.now()

  const create = () => db.transaction(
    'rw',
    scopeTransactionTables(
      db.worldGroups,
      db.outlineNodes,
      db.chapters,
      db.agentConversations,
      ...(productRuntimeSessionId == null ? [] : [db.productRuntimeSessions]),
      ...(productBuildId == null ? [] : [db.productBuilds]),
      ...(nodeProducer ? [db.nodeRuns, db.nodeFlows] : []),
      db.agentRuns,
      db.agentRunEvents,
      ...(input.initialize?.tables ?? []),
    ),
    async transaction => {
      await assertContractScope(input.scope, accepted.contract, worldGroupId, productRuntimeSessionId, productBuildId)
      await assertOptionalConversationScope(input.scope, conversationId, worldGroupId)
      if (nodeProducer) {
        if (!isWorkAgentRunScopeV1(input.scope)) fail('node_producer_owner', new SfProjectCopyText("/source_6dd28cbfc6795ee31cc21055",'节点生产需要真实 Work'))
        await resolveScope({ scope: input.scope })
        if (worldGroupId != null) {
          const group = await db.worldGroups.get(worldGroupId)
          if (!group || !await assertRecordInScope(input.scope, 'worldGroups', group, { owner: 'world' })) {
            fail('node_producer_world_group', new SfProjectCopyText("/source_65865313be91501342710730",'节点生产世界组不属于原 World'))
          }
        }
        const nodeRun = await db.nodeRuns.get(nodeProducer.nodeRunId!)
        if (!nodeRun || nodeRun.status !== 'running'
          || !await assertRecordInScope(input.scope, 'nodeRuns', nodeRun, { owner: 'work' })) {
          fail('node_producer_scope', new SfProjectCopyText("/source_5bcaf2ee7f25e57898da7086",'节点运行不存在、不在执行中或不属于当前 Work'))
        }
        const flow = await db.nodeFlows.get(nodeRun.flowId)
        if (!flow || !await assertRecordInScope(input.scope, 'nodeFlows', flow, { owner: 'work' })
          || !sameNullableId(flow.worldGroupId, worldGroupId)) {
          fail('node_producer_flow', new SfProjectCopyText("/source_d3249c45ef85af86d42e0996",'节点图不存在或越过原 Work/世界组'))
        }
        if (await waitForHash(nodeRun) !== nodeProducer.expectedNodeRunHash
          || await waitForHash(flow) !== nodeProducer.expectedFlowHash) {
          fail('node_producer_snapshot', new SfProjectCopyText("/source_c5d8bb0123a7f40e47387a4f",'节点运行或图快照已变化；未创建新的 Run 或事件'))
        }
        // A single native RW transaction serializes this predicate+insert
        // across tabs. No unregistered index or process-local uniqueness map.
        const duplicate = await db.agentRuns.filter(row => row.nodeRunId === nodeProducer!.nodeRunId
          && row.nodeProducerNodeId === nodeProducer!.nodeProducerNodeId
          && row.nodeProducerVariantIndex === nodeProducer!.nodeProducerVariantIndex
          && row.nodeProducerAttempt === nodeProducer!.nodeProducerAttempt).first()
        if (duplicate) fail('node_producer_duplicate', new SfProjectCopyText("/source_825543953591886c87756b42",'原节点版本/attempt 已有真实 Run；只能读取原证据，不得再次创建发送'))
      }
      if (expectedRuntimeSessionHash !== undefined) {
        const session = await db.productRuntimeSessions.get(productRuntimeSessionId!)
        if (!session || await waitForHash(session) !== expectedRuntimeSessionHash) {
          fail('runtime_snapshot_stale', new SfProjectCopyText("/source_beace729f7ba6990adba96bf",'实例快照在创建运行前已变化；未创建新的运行或事件'))
        }
      }
      await assertParentRelationForCreationV1(input.scope, accepted.contract, productRuntimeSessionId, productBuildId)

      const parent = contractParent(accepted.contract)

      const rootInput: AgentRunRecord = {
        projectId: input.scope.projectId,
        ...(!isWorkAgentRunScopeV1(input.scope) ? { worldId: input.scope.worldId } : {}),
        workId: productRuntimeSessionId == null ? input.scope.workId : null,
        productRuntimeSessionId,
        productBuildId,
        ...(nodeProducer ? {
          nodeRunId: nodeProducer.nodeRunId, nodeProducerNodeId: nodeProducer.nodeProducerNodeId,
          nodeProducerVariantIndex: nodeProducer.nodeProducerVariantIndex,
          nodeProducerAttempt: nodeProducer.nodeProducerAttempt,
        } : {}),
        worldGroupId,
        conversationId,
        parentRunId: parent?.runId ?? null,
        parentRelation: parent?.relation ?? null,
        parentReceiptHash: parent?.receiptHash ?? null,
        parentArtifactHash: parent?.artifactHash ?? null,
        status: 'planned' as const,
        contractVersion: accepted.contract.version,
        contractJson: canonicalStringify(accepted.contract),
        contractHash: accepted.contractHash,
        generation: 1,
        lastSequence: 0,
        projectionJson: '{}',
        projectionHash: '0'.repeat(64),
        terminalReceiptHash: null,
        createdAt: now,
        updatedAt: now,
      }
      const root = !isWorkAgentRunScopeV1(input.scope)
        ? stampNewRecord(input.scope, 'agentRuns', { ...rootInput, workId: null }, { owner: 'world' })
        : productRuntimeSessionId == null ? stampNewRecord(input.scope, 'agentRuns', rootInput, { owner: 'work' }) : rootInput
      const runId = await db.agentRuns.add(root) as number
      const objectiveHash = await waitForHash(accepted.contract.objective)
      const created = parseAgentRunEventV1({
        version: 1,
        runId,
        sequence: 1,
        generation: 1,
        projectId: input.scope.projectId,
        worldGroupId,
        contractHash: accepted.contractHash,
        type: 'run.created',
        createdAt: now,
        payload: { objectiveHash },
      })
      const acceptedEvent = parseAgentRunEventV1({
        version: 1,
        runId,
        sequence: 2,
        generation: 1,
        projectId: input.scope.projectId,
        worldGroupId,
        contractHash: accepted.contractHash,
        type: 'contract.accepted',
        createdAt: now,
        payload: { contractJson: canonicalStringify(accepted.contract) },
      })
      const projection = replayAgentRunEventsV1([created, acceptedEvent])
      await db.agentRunEvents.bulkAdd([eventRecord(created), eventRecord(acceptedEvent)])
      await persistProjection(runId, projection, now)
      const run = await db.agentRuns.get(runId)
      if (!run) fail('create_failed', new SfProjectCopyText("/source_49fd2ccf02a296c22cbb9633",'运行根写入后不可见'))
      const snapshot = {
        run: run as AgentRunRecord & { id: number },
        contract: accepted.contract,
        events: [created, acceptedEvent],
        projection,
      }
      return input.initialize ? input.initialize.record(snapshot, transaction) : snapshot
    },
  )
  const parentRunId = contractParent(accepted.contract)?.runId
  return parentRunId == null ? create() : withAgentRunMutationLockV1(parentRunId, create)
}

export async function readAgentRunV1(
  scope: AgentRunOwnerScopeV1,
  runId: number,
): Promise<AgentRunSnapshotV1> {
  return db.transaction(
    'r',
    agentRunScopeTransactionTablesV1(runId, db.agentRuns, db.agentRunEvents),
    () => readVerifiedAgentRunInTransactionV1(scope, runId),
  )
}

/** Instance counterpart kept explicit so existing Work subtransactions retain
 * their historical table set. The row/session equality is verified inside the
 * transaction by readVerifiedAgentRunInTransactionV1(). */
export async function readInstanceAgentRunV1(
  scope: AgentRunOwnerScopeV1,
  runId: number,
): Promise<AgentRunSnapshotV1> {
  return db.transaction(
    'r',
    instanceAgentRunScopeTransactionTablesV1(db.agentRuns, db.agentRunEvents),
    () => readVerifiedAgentRunInTransactionV1(scope, runId),
  )
}

/** Resolve the immutable Work/Instance owner before opening the matching read
 * transaction. Shared evidence readers use this boundary instead of probing
 * ownership tables inside their own transaction. */
export async function readAgentRunByOwnerV1(
  scope: AgentRunOwnerScopeV1,
  runId: number,
): Promise<AgentRunSnapshotV1> {
  const owner = await db.agentRuns.get(runId)
  return owner?.productRuntimeSessionId == null
    ? readAgentRunV1(scope, runId)
    : readInstanceAgentRunV1(scope, runId)
}

/** Read and verify the exact child for a parent/relation pair. */
export async function readAgentRunChildV1(input: {
  scope: AgentRunOwnerScopeV1
  parentRunId: number
  relation: string
}): Promise<AgentRunSnapshotV1 | null> {
  const row = await db.agentRuns
    .where('[parentRunId+parentRelation]')
    .equals([input.parentRunId, input.relation])
    .first()
  if (!row?.id) return null
  return readAgentRunV1(input.scope, row.id)
}

/** Verify the child's immutable ownership parent or fresh lineage parent. */
export async function readCurrentAgentRunParentV1(
  scope: AgentRunOwnerScopeV1,
  child: AgentRunSnapshotV1,
): Promise<AgentRunSnapshotV1 | null> {
  const ownership = child.contract.ownership
  if (ownership) {
    const parent = await readAgentRunV1(scope, ownership.parentRunId)
    if (parent.run.productBuildId !== child.run.productBuildId
      || parent.contract.scope.productProduction?.taskKey !== '$root'
      || ownership.relation !== `task:${child.contract.scope.productProduction?.taskKey ?? ''}`) {
      fail('ownership_relation', new SfProjectCopyText("/source_49fd2beb69511af40b4f7fba",'生产任务 ownership 已损坏或跨 Build'))
    }
    return parent
  }
  const lineage = child.contract.lineage?.parent
  if (!lineage) return null
  const parent = await readAgentRunV1(scope, lineage.runId)
  if (
    parent.projection.state !== 'completed'
    || parent.projection.terminalReceiptHash !== lineage.receiptHash
  ) fail('parent_receipt', new SfProjectCopyText("/source_82c38ea636a49204d59bf794",'父运行 terminal receipt 已缺失、过期或不匹配'))
  if (
    parent.contract.scope.projectId !== child.contract.scope.projectId
    || !sameNullableId(parent.contract.scope.worldGroupId, child.contract.scope.worldGroupId)
  ) fail('parent_scope', new SfProjectCopyText("/source_dc0b31d2e0465d8796b984f2",'父运行与子运行作用域不匹配'))
  return parent
}

/** Invalidate a completed receipt when durable upstream/post-state evidence is no longer fresh. */
export async function staleAgentRunVerificationV1(input: {
  scope: AgentRunOwnerScopeV1
  runId: number
  reason: string
  now?: number
}): Promise<AgentRunSnapshotV1> {
  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(input.runId, db.agentRuns, db.agentRunEvents),
    async () => {
      const snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      const previousReceiptHash = snapshot.projection.terminalReceiptHash
      if (snapshot.projection.state !== 'completed' || !previousReceiptHash) return snapshot
      const event = parseAgentRunEventV1({
        version: 1,
        runId: input.runId,
        sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation,
        projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null,
        contractHash: snapshot.run.contractHash,
        type: 'verification.staled',
        createdAt: input.now ?? Date.now(),
        payload: {
          previousReceiptHash,
          reason: input.reason.slice(0, 1_000),
        },
      })
      return appendPrivilegedAgentRunEventInTransactionV1(snapshot, event)
    },
  ))
}

export async function appendAgentRunEventV1<T extends AgentRunEventTypeV1>(
  input: AppendAgentRunEventV1Input<T>,
): Promise<AgentRunSnapshotV1> {
  if (RESERVED_EVENT_TYPES.has(input.type)) {
    fail('reserved_event', ((sfDetailP013)=>new SfProjectCopyText("/source_3f64e0b387f48d3f2044f056",`${sfDetailP013} 只能通过专用运行 API 写入`,{p0:sfDetailP013}))(sfCopyParameter(input.type)))
  }
  const commitTables = input.commitRecord?.tables ?? []
  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    input.productRuntimeSessionId == null
      ? agentRunScopeTransactionTablesV1(
          input.runId,
          db.agentRuns,
          db.agentRunEvents,
          db.worlds,
          db.works,
          ...commitTables,
        )
      : instanceAgentRunScopeTransactionTablesV1(
          db.agentRuns,
          db.agentRunEvents,
          db.worlds,
          db.works,
          ...commitTables,
        ),
    async transaction => {
      const snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      if (
        input.productRuntimeSessionId != null
        && snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId
      ) fail('runtime_owner', new SfProjectCopyText("/source_91b310a945d9aff4247d4fd3",'运行实例 owner 与追加参数不一致'))
      if (
        input.expectedLastSequence != null
        && input.expectedLastSequence !== snapshot.projection.lastSequence
      ) fail(
        'sequence_conflict',
        ((sfDetailP014,sfDetailP1,sfDetailP2)=>new SfProjectCopyText("/source_5ee789414040bc6c5074874f",`运行已被其它执行者推进，请刷新后重试（expected=${sfDetailP014}, actual=${sfDetailP1}, event=${sfDetailP2}）`,{p0:sfDetailP014,p1:sfDetailP1,p2:sfDetailP2}))(sfCopyParameter(input.expectedLastSequence),sfCopyParameter(snapshot.projection.lastSequence),sfCopyParameter(input.type)),
      )
      const event = parseAgentRunEventV1({
        version: 1,
        runId: input.runId,
        sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation,
        projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null,
        contractHash: snapshot.run.contractHash,
        type: input.type,
        createdAt: input.now ?? Date.now(),
        payload: input.payload,
      })
      const append = () => appendAgentRunEventWithSettlementInTransactionV1({ snapshot, event, scope: input.scope, workspaceDirty: true })
      const assertCommit = input.assertCommitAuthority
      if (input.commitRecord) {
        await assertCommit?.(transaction)
        const updated = await Dexie.Promise.resolve(append())
        await Dexie.Promise.resolve(input.commitRecord.write(transaction, updated, event))
        await assertCommit?.(transaction)
        return updated
      }
      if (!assertCommit) return append()
      return Dexie.waitFor(assertCommit(transaction)).then(() => Dexie.Promise.resolve(append()))
        .then(updated => Dexie.waitFor(assertCommit(transaction)).then(() => updated))
    },
  ))
}

/** Record a runtime adoption only through the Instance-scoped Harness path.
 * Keeping this event reserved prevents generic callers from manufacturing
 * adoption evidence without a corresponding SIM command/result. */
export async function appendRuntimeCandidateAdoptedV1(input: {
  scope: WorkspaceScope
  runId: number
  payload: AgentRunEventPayloadByTypeV1['runtime.candidate.adopted']
  expectedLastSequence?: number
  now?: number
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}): Promise<AgentRunSnapshotV1> {
  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    instanceAgentRunScopeTransactionTablesV1(db.agentRuns, db.agentRunEvents),
    async transaction => {
      const snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      if (snapshot.run.productRuntimeSessionId == null || snapshot.run.workId != null) {
        fail('runtime_owner', new SfProjectCopyText("/source_a958d8ca5d688c0fafc7990d",'runtime.candidate.adopted 只允许写入 Instance-owned 运行'))
      }
      if (
        input.expectedLastSequence != null
        && input.expectedLastSequence !== snapshot.projection.lastSequence
      ) fail('sequence_conflict', new SfProjectCopyText("/source_c2afadf5427088f7d3d992a0",'运行已被其它执行者推进，请刷新后重试'))
      const event = parseAgentRunEventV1({
        version: 1,
        runId: input.runId,
        sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation,
        projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null,
        contractHash: snapshot.run.contractHash,
        type: 'runtime.candidate.adopted',
        createdAt: input.now ?? Date.now(),
        payload: input.payload,
      })
      const append = () => appendPrivilegedAgentRunEventInTransactionV1(snapshot, event)
      const assertCommit = input.assertCommitAuthority
      if (!assertCommit) return append()
      return Dexie.waitFor(assertCommit(transaction)).then(() => Dexie.Promise.resolve(append()))
        .then(updated => Dexie.waitFor(assertCommit(transaction)).then(() => updated))
    },
  ))
}

export async function reviseAgentRunContractV1(input: {
  scope: AgentRunOwnerScopeV1
  runId: number
  contract: unknown
  expectedLastSequence?: number
  now?: number
}): Promise<AgentRunSnapshotV1> {
  const accepted = await acceptAgentRunContract(input.contract)
  return withAgentRunMutationLockV1(input.runId, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(
      input.runId,
      db.worldGroups,
      db.outlineNodes,
      db.chapters,
      db.productBuilds,
      db.agentRuns,
      db.agentRunEvents,
    ),
    async () => {
      const snapshot = await readVerifiedAgentRunInTransactionV1(input.scope, input.runId)
      if (
        input.expectedLastSequence != null
        && input.expectedLastSequence !== snapshot.projection.lastSequence
      ) fail('sequence_conflict', new SfProjectCopyText("/source_c2afadf5427088f7d3d992a0",'运行已被其它执行者推进，请刷新后重试'))
      if (canonicalStringify(snapshot.contract.lineage ?? null) !== canonicalStringify(accepted.contract.lineage ?? null)) {
        fail('lineage_immutable', new SfProjectCopyText("/source_b0d64d05e559759196779e52",'运行创建后不得修改父子来源关系'))
      }
      if (canonicalStringify(snapshot.contract.ownership ?? null) !== canonicalStringify(accepted.contract.ownership ?? null)) {
        fail('ownership_immutable', new SfProjectCopyText("/source_44ca6301815238f105986081",'运行创建后不得修改所有权父子关系'))
      }
      if (canonicalStringify(snapshot.contract.scope.runtime ?? null) !== canonicalStringify(accepted.contract.scope.runtime ?? null)) {
        fail('runtime_scope_immutable', new SfProjectCopyText("/source_eab006dd33fa566e750dc493",'运行创建后不得修改 runtime 输入边界'))
      }
      if (canonicalStringify(snapshot.contract.scope.productProduction ?? null)
        !== canonicalStringify(accepted.contract.scope.productProduction ?? null)) {
        fail('game_production_scope_immutable', new SfProjectCopyText("/source_f9328af611c6005948df0842",'运行创建后不得修改 productProduction 输入边界'))
      }
      await assertContractScope(
        input.scope,
        accepted.contract,
        snapshot.run.worldGroupId ?? null,
        snapshot.run.productRuntimeSessionId ?? null,
        snapshot.run.productBuildId ?? null,
      )
      const event = parseAgentRunEventV1({
        version: 1,
        runId: input.runId,
        sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation + 1,
        projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null,
        contractHash: accepted.contractHash,
        type: 'contract.revised',
        createdAt: input.now ?? Date.now(),
        payload: {
          previousContractHash: snapshot.run.contractHash,
          contractJson: canonicalStringify(accepted.contract),
        },
      })
      return appendPrivilegedAgentRunEventInTransactionV1(snapshot, event, accepted)
    },
  ))
}

export async function deleteAgentRunV1(
  scope: AgentRunOwnerScopeV1,
  runId: number,
): Promise<boolean> {
  return withAgentRunMutationLockV1(runId, () => db.transaction(
    'rw',
    agentRunScopeTransactionTablesV1(
      runId,
      db.agentEvents,
      db.agentRuns,
      db.agentRunEvents,
      db.agentRunCheckpoints,
      db.agentRunArtifacts,
      ...exactArtifactOwnerTablesV1(),
    ),
    async () => {
      const run = await db.agentRuns.get(runId)
      if (!run) return false
      await resolveAgentRunOwnerScopeV1(scope)
      await assertAgentRunOwnerInScopeV1(scope, run)
      const runIds: number[] = []
      const pending = [runId]
      while (pending.length > 0) {
        const current = pending.shift()!
        runIds.push(current)
        const children = await db.agentRuns.where('parentRunId').equals(current).primaryKeys()
        pending.push(...children.filter((id): id is number => typeof id === 'number'))
      }
      await assertRegisteredSourceRunsUnreferencedV1(runIds)
      await db.agentRunEvents.where('runId').anyOf(runIds).delete()
      await db.agentRunCheckpoints.where('runId').anyOf(runIds).delete()
      await db.agentEvents
        .where('durableRunId')
        .anyOf(runIds)
        .modify({ durableRunId: null })
      await db.agentRuns.bulkDelete(runIds)
      await pruneUnreferencedAgentRunArtifactsInCurrentTransactionV1(scope.projectId)
      return true
    },
  ))
}
