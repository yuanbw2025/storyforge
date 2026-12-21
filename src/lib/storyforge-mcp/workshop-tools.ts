import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { assertSeparateExtensionMcpEndpoint, connectExtensionMcp } from '../extensions/mcp-client'
import { formatExtensionToolResult, previewExtensionTool, readExtensionToolRun, refreshExtensionToolRun, runReviewedExtensionTool } from '../extensions/mcp-run'
import { activePackages, matchesExtensionScope } from '../extensions/store'
import type { ExtensionConnector, ExtensionOwner, ExtensionReviewRequest, ExtensionScope } from '../extensions/types'
import { safeStartup } from '../extensions/workshop-preferences'
import type { WorkspaceScope } from '../types'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import type { McpReceipt, McpResult } from './receipts'
import { extensionActorKey, requireWorkshopWorkspace, resolveAuthorizedScope } from './workshop-scope'

type Start = McpToolArguments['storyforge_extension_tool_start']
type Get = McpToolArguments['storyforge_extension_tool_get']
type List = McpToolArguments['storyforge_extension_tool_runs']
type Read = McpToolArguments['storyforge_extension_tool_read']
type Task = McpToolArguments['storyforge_extension_tool_task']
type Run = Awaited<ReturnType<typeof readExtensionToolRun>>
type Operation = Pick<McpReceipt, 'id' | 'expiresAt'>

const receipts = db.extensionScopeActionReceipts
const terminalStates = ['completed', 'failed', 'cancelled']

function changedTool() {
  return new McpActionError('conflict', new ProjectCopyText('/source_b1b861ed3f7f0387a204d6af', 'The Workshop tool, plugin, or run changed. Review the current state again.'))
}

function toolView(run: Run, owner: ExtensionOwner) {
  const { snapshot, checkpoint } = run
  const terminal = terminalStates.includes(snapshot.projection.state)
  return { owner, runId: snapshot.run.id, createdAt: snapshot.run.createdAt, pluginId: checkpoint.pluginId, packageDigest: checkpoint.digest,
    connectorId: checkpoint.connector.id, connectorTitle: checkpoint.connector.title, tool: checkpoint.tool, status: snapshot.projection.state,
    sequence: snapshot.projection.lastSequence, callHash: snapshot.contract.runtimeBindingHash,
    receiptHash: snapshot.run.terminalReceiptHash ?? null, hasResult: checkpoint.result !== undefined, historicalOnly: run.historicalOnly,
    pendingRemoteTask: !terminal && !run.historicalOnly && checkpoint.reference !== undefined,
    remoteStatus: checkpoint.remoteStatus ?? null }
}

async function belongsToScope(run: Run, scope: ExtensionScope, owner: ExtensionOwner) {
  const { binding, digest, pluginId, connector, tool } = run.checkpoint
  if (binding && !run.historicalOnly) return binding.owner === owner && matchesExtensionScope(scope, binding.scope)
  if (binding && binding.owner !== owner) return false
  // Older native runs did not store the plugin owner. The retained version contract
  // identifies it, including after uninstall and when a project is restored as a copy.
  const contract = await db.extensionContracts.where('projectId').equals(scope.projectId).and(row =>
    row.digest === digest && row.manifest.id === pluginId && row.manifest.owner === owner && matchesExtensionScope(scope, row)).first()
  return contract?.manifest.connectors?.some(item => item.id === connector.id && item.url === connector.url
    && item.protocol === connector.protocol && item.tools.includes(tool)) ?? false
}

function workspaceScope(auth: McpAuthorization): WorkspaceScope {
  const { projectId, workId, worldId } = requireWorkshopWorkspace(auth)
  return { projectId, workId, worldId }
}

async function nativeRunForScope(auth: McpAuthorization, input: Get, scope: ExtensionScope) {
  const run = await readExtensionToolRun(workspaceScope(auth), input.runId).catch(() => undefined)
  return run && await belongsToScope(run, scope, input.owner) ? run : undefined
}

async function authorizedRun(auth: McpAuthorization, input: Get) {
  const { scope } = await resolveAuthorizedScope(auth, input.owner)
  const run = await nativeRunForScope(auth, input, scope)
  if (!run) throw mcpUnavailable()
  await assertWorkspaceCommitAuthority(auth)
  return { run, scope }
}

export async function getMcpExtensionToolRun(auth: McpAuthorization, input: Get) {
  return toolView((await authorizedRun(auth, input)).run, input.owner)
}

export async function listMcpExtensionToolRuns(auth: McpAuthorization, input: List) {
  const { scope } = await resolveAuthorizedScope(auth, input.owner)
  const { projectId, workId } = workspaceScope(auth)
  const rows = await db.agentRuns.where('workId').equals(workId).reverse().and(row => row.projectId === projectId
    && (input.beforeRunId === undefined || row.id! < input.beforeRunId) && row.contractJson.includes('"extension-mcp-v1"')).toArray()
  const runs: ReturnType<typeof toolView>[] = []
  for (const row of rows) {
    const run = await nativeRunForScope(auth, { owner: input.owner, runId: row.id! }, scope)
    if (run) runs.push(toolView(run, input.owner))
    if (runs.length === 17) break
  }
  await assertWorkspaceCommitAuthority(auth)
  return { runs: runs.slice(0, 16), nextBeforeRunId: runs.length > 16 ? runs[15].runId : null }
}

function assertSeparate(connector: ExtensionConnector, tool: string) {
  try { assertSeparateExtensionMcpEndpoint(connector.url, tool) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_bd2c27e423ca3ccdc5354117', 'The Workshop connector cannot call StoryForge’s external MCP server.')) }
}

type ConnectorSelection = Pick<Start, 'owner' | 'profileId' | 'expectedProfileRevision' | 'connectorId' | 'tool' | 'input'>

async function currentTool(auth: McpAuthorization, input: ConnectorSelection, transaction?: Parameters<typeof resolveAuthorizedScope>[2]) {
  requireWorkshopWorkspace(auth, true)
  if (safeStartup()) throw changedTool()
  const grant = await resolveAuthorizedScope(auth, input.owner, transaction)
  const active = (await activePackages(grant.scope).catch(() => [])).find(({ profile }) =>
    profile.id === input.profileId && matchesExtensionScope(profile, grant.scope))
  const connector = active?.pkg.manifest.connectors?.find(item => item.id === input.connectorId && item.tools.includes(input.tool))
  if (!active || !connector || !active.pkg.manifest.permissions.includes('mcp')) throw mcpUnavailable()
  if (active.profile.revision !== input.expectedProfileRevision) throw changedTool()
  assertSeparate(connector, input.tool)
  const request: ExtensionReviewRequest = { kind: 'tool', scope: grant.scope, profileId: input.profileId, pluginId: active.profile.pluginId,
    digest: active.profile.digest, connectorId: connector.id, tool: input.tool, toolInput: input.input, instruction: '' }
  const preview = await previewExtensionTool(request).catch(() => { throw changedTool() })
  if (preview.checkpoint.scope.workId !== auth.workspace!.workId || preview.checkpoint.scope.worldId !== auth.workspace!.worldId
    || preview.checkpoint.binding?.revision !== input.expectedProfileRevision) throw changedTool()
  await assertWorkspaceCommitAuthority(auth, transaction)
  return { ...grant, profile: active.profile, name: active.pkg.manifest.name, request, preview }
}

export async function prepareMcpExtensionToolStart(auth: McpAuthorization, input: Start) {
  const { profile, name, preview } = await currentTool(auth, input)
  return { kind: 'start' as const, callHash: preview.hash,
    review: { kind: 'start' as const, owner: input.owner, pluginName: name, version: profile.version, packageDigest: profile.digest,
      connector: preview.checkpoint.connector, tool: input.tool, input: JSON.stringify(preview.checkpoint.input, null, 2) } }
}

async function currentRemoteTask(auth: McpAuthorization, input: Task, run: Run) {
  if (!toolView(run, input.owner).pendingRemoteTask) throw changedTool()
  const { checkpoint } = run, { binding } = checkpoint
  const grant = await resolveAuthorizedScope(auth, input.owner)
  const legacyProfile = binding ? undefined : (await activePackages(grant.scope).catch(() => [])).find(({ profile }) =>
    profile.pluginId === checkpoint.pluginId && profile.digest === checkpoint.digest && matchesExtensionScope(profile, grant.scope))?.profile
  const profileId = binding?.profileId ?? legacyProfile?.id, revision = binding?.revision ?? legacyProfile?.revision
  if (!profileId || !revision) throw changedTool()
  const active = await currentTool(auth, { owner: input.owner, profileId, expectedProfileRevision: revision,
    connectorId: checkpoint.connector.id, tool: checkpoint.tool, input: checkpoint.input })
  const { binding: activeBinding, ...originalShape } = active.preview.checkpoint
  const currentHash = binding ? active.preview.hash : await hashCanonicalValue(originalShape)
  if (!activeBinding || currentHash !== run.snapshot.contract.runtimeBindingHash) throw changedTool()
  return active.preview.checkpoint.connector
}

export async function prepareMcpExtensionToolRunAction(auth: McpAuthorization, input: Read | Task) {
  requireWorkshopWorkspace(auth, true)
  const { run } = await authorizedRun(auth, input)
  const view = toolView(run, input.owner)
  if (view.sequence !== input.expectedSequence) throw changedTool()
  if ('action' in input) {
    const connector = await currentRemoteTask(auth, input, run)
    return { kind: 'task' as const, checkpointHash: run.checkpointHash,
      review: { kind: input.action, ...view, connector, taskId: run.checkpoint.reference!.taskId } }
  }
  if (run.checkpoint.result === undefined) throw mcpUnavailable()
  const json = formatExtensionToolResult(run.checkpoint.result)
  const blob = new Blob([json], { type: 'application/json' })
  return { kind: 'read' as const, checkpointHash: run.checkpointHash, review: { kind: 'read' as const, ...view,
    size: blob.size, sha256: await hashMcpFile(blob, auth.signal), preview: json.slice(0, 3000), previewTruncated: json.length > 3000 } }
}

type StartReview = Awaited<ReturnType<typeof prepareMcpExtensionToolStart>>
type RunReview = Awaited<ReturnType<typeof prepareMcpExtensionToolRunAction>>
export type McpExtensionToolPreparation = StartReview | RunReview

function stateFromRun(run: Run, owner: ExtensionOwner): McpResult {
  const result = toolView(run, owner)
  if (result.status === 'completed' || result.status === 'failed' || result.status === 'cancelled') return { state: result.status, result }
  if (result.pendingRemoteTask) return { state: 'running', result }
  return { state: 'needs_verification', result, message: 'Check the native Workshop tool history. StoryForge will not resend the request.' }
}

export async function recoverMcpExtensionToolOperation(auth: McpAuthorization, owner: ExtensionOwner, operationId: string) {
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, owner)
  const actorKey = await extensionActorKey()
  const receipt = await receipts.where('operationId').equals(operationId).first()
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth, true)
  if (!receipt?.toolRun || receipt.expiresAt <= Date.now() || receipt.workspaceUid !== workspaceUid || receipt.actorKey !== actorKey
    || !matchesExtensionScope(scope, receipt)) return undefined
  const run = await nativeRunForScope(auth, { owner, runId: receipt.toolRun.runId }, scope)
  await assertWorkspaceCommitAuthority(auth)
  if (!run || run.snapshot.contract.runtimeBindingHash !== receipt.toolRun.callHash) return undefined
  return stateFromRun(run, owner)
}

function workshopWaitSignal(auth: McpAuthorization, waitSignal?: AbortSignal) {
  const signals = [auth.signal]
  if (waitSignal) signals.push(waitSignal)
  if (auth.expiresAt !== null) signals.push(AbortSignal.timeout(Math.max(1, auth.expiresAt - Date.now())))
  return signals.length === 1 ? auth.signal : AbortSignal.any(signals)
}

export async function startMcpExtensionTool(auth: McpAuthorization, input: Start, approved: StartReview, operation: Operation,
  token?: string, waitSignal?: AbortSignal): Promise<McpResult> {
  const current = await currentTool(auth, input)
  if (current.preview.hash !== approved.callHash) throw changedTool()
  const actorKey = await extensionActorKey()
  const signal = workshopWaitSignal(auth, waitSignal)
  try {
    signal.throwIfAborted()
    await runReviewedExtensionTool(current.request, approved.callHash, { token, signal }, {
      tables: [receipts, db.extensionProfiles, db.extensionContracts, db.extensionPackages],
      async assertCurrent(transaction) {
        if (transaction) guardMcpTransaction(auth, transaction)
        if ((await currentTool(auth, input, transaction)).preview.hash !== approved.callHash) throw changedTool()
      },
      async record(run, transaction) {
        const committedAt = Date.now()
        await receipts.where('expiresAt').belowOrEqual(committedAt).delete()
        await receipts.add({ ...current.scope, operationId: operation.id, workspaceUid: current.workspaceUid, actorKey, effects: [], committedAt,
          expiresAt: operation.expiresAt, toolRun: { runId: run.run.id, callHash: approved.callHash } })
        await assertWorkspaceCommitAuthority(auth, transaction)
      },
    })
  } catch (error) {
    if (error instanceof McpActionError) throw error
    const result = await recoverMcpExtensionToolOperation(auth, input.owner, operation.id)
    if (result) return result
    if (waitSignal?.aborted) return { state: 'cancelled', message: 'The local wait ended before a Workshop tool run was recorded.' }
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_1ee3161c2238dfc6fcdf8dc6', 'The declared service did not accept the reviewed connection or input. Check it in Workshop.'))
  }
  const result = await recoverMcpExtensionToolOperation(auth, input.owner, operation.id)
  if (!result) throw new ProjectCopyError('/source_38c19e39b14f539ca008649e', 'The native Workshop tool run could not be verified.')
  return result
}

async function reviewedRun(auth: McpAuthorization, input: Read, approved: RunReview) {
  requireWorkshopWorkspace(auth, true)
  const { run } = await authorizedRun(auth, input)
  if (run.checkpointHash !== approved.checkpointHash || run.snapshot.projection.lastSequence !== input.expectedSequence) throw changedTool()
  return run
}

export async function readMcpExtensionToolResult(auth: McpAuthorization, input: Read, approved: Extract<RunReview, { kind: 'read' }>) {
  const run = await reviewedRun(auth, input, approved)
  if (run.checkpoint.result === undefined) throw mcpUnavailable()
  return { run: toolView(run, input.owner), filename: `storyforge-workshop-tool-${input.runId}.json`, sha256: approved.review.sha256,
    blob: new Blob([formatExtensionToolResult(run.checkpoint.result)], { type: 'application/json' }) }
}

export async function changeMcpExtensionToolTask(auth: McpAuthorization, input: Task, approved: Extract<RunReview, { kind: 'task' }>,
  token?: string, waitSignal?: AbortSignal): Promise<McpResult> {
  const run = await reviewedRun(auth, input, approved)
  const connector = await currentRemoteTask(auth, input, run)
  const signal = workshopWaitSignal(auth, waitSignal)
  try {
    signal.throwIfAborted()
    const connection = await connectExtensionMcp(connector, { token, signal })
    try {
      await currentRemoteTask(auth, input, await reviewedRun(auth, input, approved))
      await refreshExtensionToolRun(workspaceScope(auth), input.runId, connection, input.action === 'cancel', signal)
    } finally { await connection.close() }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    if (waitSignal?.aborted) {
      const result = stateFromRun((await authorizedRun(auth, input)).run, input.owner)
      return result.state === 'running' ? { ...result, state: 'needs_verification', message: 'The local wait ended. The saved Workshop task still has a remote identifier.' } : result
    }
    return { state: 'needs_verification', message: 'Check the saved Workshop task or the service status. StoryForge will not repeat this request automatically.' }
  }
  const updated = (await authorizedRun(auth, input)).run
  const result = stateFromRun(updated, input.owner)
  return result.state === 'running' ? { ...result, state: 'completed' } : result
}
