import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Table, type Transaction } from 'dexie'
import { resultFromTaskOutcome, type SerializedTaskReference } from '@modelcontextprotocol/ext-tasks/client'
import { CfWorkerJsonSchemaValidator } from '@modelcontextprotocol/client/validators/cf-worker'
import { db } from '../db/schema'
import type { WorkspaceScope, AgentRunEventTypeV1, AgentRunEventPayloadByTypeV1, AnyAgentRunEventV1 } from '../types'
import { agentRunScopeTransactionTablesV1, appendPrivilegedAgentRunEventInTransactionV1, readVerifiedAgentRunInTransactionV1, appendAgentRunEventV1, createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { createAgentRunCheckpointInTransactionV1, beginAgentRunRecoveryV1, completeAgentRunRecoveryV1, createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { hashCanonicalValue } from '../agent/run/hash'
import { assertSeparateExtensionMcpEndpoint, connectExtensionMcp } from './mcp-client'
import { checkActiveProfile, matchesExtensionScope, scopeOf } from './store'
import { domainScope } from './domain'
import { isExtensionHistoryCopy } from './history'
import { parseManifest } from './package'
import { assertJson, isObject } from './schema'
import type { ExtensionConnector, ExtensionOwner, ExtensionReviewRequest, ExtensionScope, Json } from './types'
import { safeStartup } from './workshop-preferences'

const STEP = 'extension.mcp'
export interface ExtensionToolCheckpoint {
  kind: 'extension-mcp'; version: 1; portable: false; scope: WorkspaceScope
  pluginId: string; digest: string; connector: ExtensionConnector; tool: string; input: Record<string, Json>
  binding?: { scope: ExtensionScope; owner: ExtensionOwner; profileId: number; revision: number; generation: number; version: string }
  reference?: SerializedTaskReference; result?: Json; remoteStatus?: string
}
export type McpConnection = Awaited<ReturnType<typeof connectExtensionMcp>>
export interface ExtensionToolRunBoundary {
  tables: Table[]
  assertCurrent(transaction?: Transaction): Promise<void>
  record(snapshot: AgentRunSnapshotV1, transaction: Transaction): Promise<void>
}

async function event<T extends AgentRunEventTypeV1>(scope: WorkspaceScope, run: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  return appendAgentRunEventV1({ scope, runId: run.run.id, type, payload, expectedLastSequence: run.projection.lastSequence })
}

function eventInTransaction<T extends AgentRunEventTypeV1>(run: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  return appendPrivilegedAgentRunEventInTransactionV1(run, { version: 1, runId: run.run.id, projectId: run.run.projectId,
    worldGroupId: run.run.worldGroupId ?? null, contractHash: run.run.contractHash, generation: run.run.generation,
    sequence: run.projection.lastSequence + 1, createdAt: Date.now(), type, payload } as AnyAgentRunEventV1)
}

export async function previewExtensionTool(request: ExtensionReviewRequest) {
  if (safeStartup()) throw new SfProjectCopyError('/source_bed1d80a7369b48c572aa183', '工坊安全模式下不能执行外部工具')
  const profile = await db.extensionProfiles.get(request.profileId ?? -1)
  if (!profile || request.kind !== 'tool' || profile.pluginId !== request.pluginId || profile.digest !== request.digest || !matchesExtensionScope(profile, request.scope)) throw new SfProjectCopyError("/source_47291f728b86991cff980dac", '工具请求作用域或插件版本已改变')
  await checkActiveProfile(profile)
  const contract = await db.extensionContracts.where('profileId').equals(profile.id!).filter(row => row.digest === profile.digest).first()
  const manifest = parseManifest(contract?.manifest), connector = manifest.connectors?.find(item => item.id === request.connectorId)
  if (!manifest.permissions.includes('mcp') || !connector || !request.tool || !connector.tools.includes(request.tool) || !isObject(request.toolInput)) throw new SfProjectCopyError("/source_f83dcb3c54fcccbac7b7a948", '工具未声明')
  assertSeparateExtensionMcpEndpoint(connector.url, request.tool)
  assertJson(request.toolInput)
  if (JSON.stringify(request.toolInput).length > 100000) throw new SfProjectCopyError("/source_8449fb01b6d3a3075041135b", '工具参数超过 100 KB')
  const checkpoint: ExtensionToolCheckpoint = { kind: 'extension-mcp', version: 1, portable: false, scope: await domainScope(profile),
    pluginId: manifest.id, digest: profile.digest, connector, tool: request.tool, input: structuredClone(request.toolInput) as Record<string, Json>,
    binding: { scope: scopeOf(profile), owner: manifest.owner, profileId: profile.id!, revision: profile.revision,
      generation: profile.generation, version: profile.version } }
  const pendingHash = hashCanonicalValue(checkpoint)
  return { checkpoint, hash: Dexie.currentTransaction ? await Dexie.waitFor(pendingHash) : await pendingHash }
}
async function finish(previous: AgentRunSnapshotV1, checkpoint: ExtensionToolCheckpoint, result: unknown) {
  assertJson(result)
  if (JSON.stringify(result).length > 1_000_000) throw new SfProjectCopyError("/source_5a7a4e64dc8eb3189551abbd", '工具结果超过 1 MB，未采纳为作品内容')
  const { scope } = checkpoint, resultHash = await hashCanonicalValue(result)
  return db.transaction('rw', agentRunScopeTransactionTablesV1(previous.run.id, db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints), async () => {
    let run = await readVerifiedAgentRunInTransactionV1(scope, previous.run.id)
    if (run.projection.state === 'completed') return run
    if (run.projection.lastSequence !== previous.projection.lastSequence) throw new SfProjectCopyError("/source_36438a63ce813a0cf22d452b", '工具记录已由其他窗口推进，请刷新')
    const append = async <T extends AgentRunEventTypeV1>(type: T, payload: AgentRunEventPayloadByTypeV1[T]) => {
      run = await eventInTransaction(run, type, payload)
    }
    // Deterministic tool execution has no AI context/adoption. Its typed receipt
    // names the actual request and result instead of inventing a context manifest.
    const receipt = { schema: 'storyforge.extension-tool-receipt', version: 1, runId: run.run.id, contractHash: run.run.contractHash, callHash: run.contract.runtimeBindingHash!, resultHash, modelCalls: 0, recordedAt: Date.now() }
    const receiptHash = await Dexie.waitFor(hashCanonicalValue(receipt))
    run = (await createAgentRunCheckpointInTransactionV1({ snapshot: run, resumePayload: { ...checkpoint, result, remoteStatus: 'completed', receipt, receiptHash } })).snapshot
    await append('tool.returned', { stepId: STEP, attempt: 1, toolName: checkpoint.tool, resultHash })
    if (isObject(result) && result.isError === true) { await append('run.failed', { code: 'extension.tool_error', retryable: false }); return run }
    await append('step.succeeded', { stepId: STEP, attempt: 1, outputHash: resultHash })
    await append('verification.started', { verifierSetVersion: 'extension-mcp-v1' })
    await append('verification.accepted', { receiptHash })
    return run
  })
}
/** One explicit author action creates one durable tools/call. No retry of an unknown outcome. */
export async function executeExtensionTool(request: ExtensionReviewRequest, expectedHash: string, connection: McpConnection,
  signal?: AbortSignal, boundary?: ExtensionToolRunBoundary) {
  const preview = await previewExtensionTool(request)
  if (preview.hash !== expectedHash) throw new SfProjectCopyError("/source_8b89cd788b7b71837fc02a12", '工具预览已变化，请重新确认')
  const checkpoint = preview.checkpoint, { scope } = checkpoint
  if (connection.connector.url !== checkpoint.connector.url || connection.connector.protocol !== checkpoint.connector.protocol) throw new SfProjectCopyError("/source_d8b931aa4e7d7dc1b625be49", '工具连接与已确认地址不一致')
  const tool = connection.tools.find(item => item.name === checkpoint.tool)
  if (!tool) throw new SfProjectCopyError("/source_0d74bf92af9eed732dccfa11", '服务未提供清单中声明的工具')
  const validator = new CfWorkerJsonSchemaValidator()
  const validate = validator.getValidator(tool.inputSchema as Parameters<typeof validator.getValidator>[0])
  if (!validate(checkpoint.input).valid) throw new SfProjectCopyError("/source_f51a94a99cea415b7ed398ab", '参数不符合服务声明的输入格式')
  let run = await createAgentRunV1({ scope, contract: {
    version: 1, objective: `外部工具 ${checkpoint.pluginId}：${checkpoint.tool}`, workflowKind: 'plan-execute', scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: { contextSourceKeys: [], writeTargets: [] }, runtimeBindingHash: preview.hash,
    budget: { maxModelCalls: 0, maxToolCalls: 1, maxInputTokens: 0, maxOutputTokens: 0, maxAttemptsPerStep: 1, maxProtocolErrors: 0 },
    acceptance: [{ id: 'extension.tool-result', kind: 'output-present', required: true }],
    verificationPlan: [{ id: 'extension.tool-terminal', kind: 'terminal', verifier: 'extension-mcp-v1', criterionIds: ['extension.tool-result'] }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }, initialize: {
    tables: [db.agentRunCheckpoints, ...(boundary?.tables ?? [])],
    async record(snapshot, transaction) {
      await boundary?.assertCurrent(transaction)
      let started = await eventInTransaction(snapshot, 'step.scheduled', { stepId: STEP })
      started = await eventInTransaction(started, 'step.started', { stepId: STEP, attempt: 1 })
      started = (await createAgentRunCheckpointInTransactionV1({ snapshot: started, resumePayload: checkpoint })).snapshot
      await boundary?.record(started, transaction)
      return started
    },
  } })
  try {
    await boundary?.assertCurrent()
    signal?.throwIfAborted()
    run = await event(scope, run, 'tool.called', { stepId: STEP, attempt: 1, toolName: checkpoint.tool, callHash: preview.hash })
    await boundary?.assertCurrent()
    signal?.throwIfAborted()
    const execution = await connection.tasks.callTool(checkpoint.tool, checkpoint.input, { signal, requestTimeoutMs: 30000, resetTimeoutOnProgress: false, task: { preference: connection.capabilities.tasks.execution ? 'prefer' : 'forbid' } })
    if (execution.kind === 'task') {
      await execution.handoff(async reference => { run = (await createAgentRunCheckpointV1({ scope, runId: run.run.id, resumePayload: { ...checkpoint, reference, remoteStatus: 'working' } })).snapshot })
      return await event(scope, run, 'run.paused', { reason: getProjectCopy().text('/source_f6ac9bf325e5f43bfe4b5705'), recoverable: true })
    }
    const result = resultFromTaskOutcome((await execution.settle({ signal })).outcome)
    return await finish(run, checkpoint, result)
  } catch (error) {
    run = await readAgentRunV1(scope, run.run.id)
    if (run.projection.state === 'running') await event(scope, run, 'run.paused', { reason: getProjectCopy().text('/source_5f88a8b61ac9ae867c08456f'), recoverable: false })
    throw error
  }
}
export async function runReviewedExtensionTool(request: ExtensionReviewRequest, expectedHash: string,
  options: { token?: string; signal?: AbortSignal }, boundary?: ExtensionToolRunBoundary) {
  const preview = await previewExtensionTool(request)
  if (preview.hash !== expectedHash) throw new SfProjectCopyError('/source_8b89cd788b7b71837fc02a12', '工具预览已变化，请重新确认')
  await boundary?.assertCurrent()
  const connection = await connectExtensionMcp(preview.checkpoint.connector, options)
  try { return await executeExtensionTool(request, expectedHash, connection, options.signal, boundary) }
  finally { await connection.close() }
}

export async function readExtensionToolRun(scope: WorkspaceScope, runId: number) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!saved || !isObject(saved.resumePayload) || saved.resumePayload.kind !== 'extension-mcp') throw new SfProjectCopyError("/source_5ef32c39b4b08ac1cd2eb56d", '工具检查点不存在')
  const value = saved.resumePayload as unknown as ExtensionToolCheckpoint
  const historicalOnly = isExtensionHistoryCopy(saved.snapshot, scope, value.scope)
  return { snapshot: saved.snapshot, checkpoint: value, historicalOnly, checkpointHash: saved.checkpoint.checkpointHash }
}

export function formatExtensionToolResult(result: Json) {
  return JSON.stringify(result, null, 2)
}
/** Query/cancel an existing remote ID; never replays the original tools/call. */
export async function refreshExtensionToolRun(scope: WorkspaceScope, runId: number, connection: McpConnection, cancel = false, signal?: AbortSignal) {
  const saved = await readExtensionToolRun(scope, runId), value = saved.checkpoint
  if (saved.historicalOnly) throw new SfProjectCopyError("/source_598d0a0b037ec9075e0679e1", '导入的历史副本只能查看，不能查询或取消原作品的外部任务')
  let run = saved.snapshot
  if (['completed','cancelled','failed'].includes(run.projection.state)) return run
  if (!value.reference || value.reference.endpointId !== connection.tasks.endpointId) throw new SfProjectCopyError("/source_a4e196e7634cca0a0f93dabc", '没有可查询的任务标识或连接不匹配；不会重发原始调用')
  assertSeparateExtensionMcpEndpoint(value.connector.url, value.tool)
  signal?.throwIfAborted()
  const controller = connection.tasks.task(value.reference.taskId, { requestTimeoutMs: 30000 })
  if (cancel) {
    await controller.cancel(signal)
    return event(scope, run, 'run.cancelled', { reason: getProjectCopy().text('/source_de29bd2cd2d804c67d24940f') })
  }
  const remote = await controller.snapshot(signal)
  if (!['completed','failed','cancelled'].includes(remote.status)) {
    return (await createAgentRunCheckpointV1({ scope, runId, resumePayload: { ...value, remoteStatus: remote.status } })).snapshot
  }
  if (remote.status === 'cancelled') return event(scope, run, 'run.cancelled', { reason: getProjectCopy().text('/source_b66aebca9e093d2d4c4b585a') })
  if (remote.status === 'failed') return event(scope, run, 'run.failed', { code: 'extension.remote_task_failed', retryable: false })
  const result = resultFromTaskOutcome(await controller.result({ signal }))
  if (run.projection.state === 'paused' || run.projection.state === 'recovering') {
    const recovery = await beginAgentRunRecoveryV1({ scope, runId, expectedLastSequence: run.projection.lastSequence })
    run = await completeAgentRunRecoveryV1({ scope, runId, checkpointHash: recovery.checkpointHash, expectedLastSequence: recovery.snapshot.projection.lastSequence })
  }
  return finish(run, value, result)
}
