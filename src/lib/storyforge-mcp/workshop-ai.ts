import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { isAIConfigReady } from '../ai/config-readiness'
import { db } from '../db/schema'
import { freezeExtensionRegistry } from '../extensions/ai-registry'
import {
  adoptExtensionCandidate, cancelExtensionCandidate, canStopExtensionGeneration, EXTENSION_AI_MODEL_CATEGORY,
  generateExtensionCandidate, readExtensionTaskRun, saveExtensionDraft, stopExtensionGeneration, type ExtensionAIRunBoundary,
} from '../extensions/ai-run'
import { domainScope } from '../extensions/domain'
import { validateData } from '../extensions/schema'
import { activePackages, matchesExtensionScope } from '../extensions/store'
import type { ExtensionOwner, ExtensionScopeActionReceiptV1 } from '../extensions/types'
import { safeStartup } from '../extensions/workshop-preferences'
import { hashMcpFile } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import type { McpReceipt, McpResult } from './receipts'
import { extensionActorKey, requireWorkshopWorkspace, resolveAuthorizedScope } from './workshop-scope'

type Start = McpToolArguments['storyforge_extension_ai_start']
type List = McpToolArguments['storyforge_extension_ai_runs']
type Get = McpToolArguments['storyforge_extension_ai_get']
type Read = McpToolArguments['storyforge_extension_ai_read']
type Change = McpToolArguments['storyforge_extension_ai_change']
type Operation = Pick<McpReceipt, 'id' | 'expiresAt'>
type TaskRun = Awaited<ReturnType<typeof readExtensionTaskRun>>
type Scope = Awaited<ReturnType<typeof resolveAuthorizedScope>>
type TaskProof = NonNullable<ExtensionScopeActionReceiptV1['aiTask']>
const receiptTable = db.extensionScopeActionReceipts

function changedTask() {
  return new McpActionError('conflict', new ProjectCopyText('/source_445c1f2797721519402e4159', 'This Workshop task, plugin, or native revision changed. Review the current state again.'))
}

function view(run: TaskRun) {
  const { registry, content, snapshot } = run
  const task = registry.manifest.aiTasks!.find(task => task.id === registry.taskId)!
  return { runId: snapshot.run.id, pluginId: registry.manifest.id, pluginName: registry.manifest.name,
    pluginVersion: registry.manifest.version, packageDigest: registry.profile.digest, taskId: task.id, taskTitle: task.title,
    recordKey: registry.recordKey, outputSchema: task.outputSchema, owner: registry.manifest.owner, createdAt: snapshot.run.createdAt,
    status: snapshot.projection.state, sequence: snapshot.projection.lastSequence, receiptHash: snapshot.run.terminalReceiptHash ?? null,
    modelRequested: snapshot.events.some(event => event.type === 'model.requested'),
    modelResponseRecorded: snapshot.events.some(event => event.type === 'model.responded'),
    historicalOnly: run.historicalOnly, canStop: !run.historicalOnly && canStopExtensionGeneration(snapshot.run.id),
    candidate: content ? { hash: content.candidate.candidateHash, status: content.candidate.artifact.status,
      contextManifestHash: content.candidate.contextManifestHash, adopted: content.adopted !== undefined } : null }
}

async function authorizedRun(auth: McpAuthorization, input: Get) {
  const grant = await resolveAuthorizedScope(auth, input.owner)
  const { projectId, workId, worldId } = auth.workspace!
  const run = await readExtensionTaskRun({ projectId, workId, worldId }, input.runId).catch(() => { throw mcpUnavailable() })
  if (run.registry.manifest.owner !== input.owner || (!run.historicalOnly && !matchesExtensionScope(grant.scope, run.registry.profile))) {
    throw mcpUnavailable()
  }
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth)
  return { ...grant, run }
}

export async function getMcpExtensionAiRun(auth: McpAuthorization, input: Get) {
  return view((await authorizedRun(auth, input)).run)
}

export async function listMcpExtensionAiRuns(auth: McpAuthorization, input: List) {
  const grant = await resolveAuthorizedScope(auth, input.owner)
  const { projectId, workId, worldId } = auth.workspace!
  const belongs = (run: TaskRun) => run.registry.manifest.owner === input.owner
    && (run.historicalOnly || matchesExtensionScope(grant.scope, run.registry.profile))
  const rows = await db.agentRuns.where('workId').equals(workId).reverse().and(row => row.projectId === projectId
    && (input.beforeRunId === undefined || row.id! < input.beforeRunId) && row.contractJson.includes('"extensions.generate"')).toArray()
  const runs: ReturnType<typeof view>[] = []
  for (const row of rows) {
    const run = await readExtensionTaskRun({ projectId, workId, worldId }, row.id!).catch(() => undefined)
    if (run && belongs(run)) runs.push(view(run))
    if (runs.length === 17) break
  }
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth)
  return { runs: runs.slice(0, 16), nextBeforeRunId: runs.length > 16 ? runs[15].runId : null }
}

async function currentTask(auth: McpAuthorization, input: Start, transaction?: Transaction) {
  requireWorkshopWorkspace(auth, true)
  if (safeStartup()) throw changedTask()
  const grant = await resolveAuthorizedScope(auth, input.owner, transaction)
  const packages = await activePackages(grant.scope).catch(() => [])
  const active = packages.find(({ profile }) => profile.id === input.profileId && matchesExtensionScope(grant.scope, profile))
  if (!active || !active.pkg.manifest.permissions.includes('ai.tasks')) throw mcpUnavailable()
  if (active.profile.revision !== input.expectedProfileRevision) throw changedTask()
  if (!active.pkg.manifest.aiTasks?.some(task => task.id === input.taskId)) throw mcpUnavailable()
  const registry = await freezeExtensionRegistry(input.profileId, input.taskId, input.recordKey)
  const native = await domainScope(registry.profile)
  if (!matchesExtensionScope(grant.scope, registry.profile) || native.workId !== auth.workspace!.workId
    || native.worldId !== auth.workspace!.worldId || registry.profile.revision !== input.expectedProfileRevision) throw changedTask()
  await assertWorkspaceCommitAuthority(auth, transaction)
  return { ...grant, registry }
}

export async function prepareMcpExtensionAiStart(auth: McpAuthorization, input: Start) {
  const { scope, registry } = await currentTask(auth, input)
  const task = registry.manifest.aiTasks!.find(task => task.id === input.taskId)!
  return { kind: 'start' as const, registryHash: registry.hash,
    review: { kind: 'start' as const, pluginName: registry.manifest.name, pluginVersion: registry.manifest.version,
      packageDigest: registry.profile.digest, taskTitle: task.title, recordKey: registry.recordKey, owner: input.owner,
      profileRevision: registry.profile.revision, recordRevision: registry.expectedRevision, instruction: input.instruction,
      contextSources: ['extensionRecords', ...task.contextSources], outputSchema: task.outputSchema },
    model: await captureMcpModel(EXTENSION_AI_MODEL_CATEGORY, scope.projectId) }
}

function taskAction(input: Read | Change, run: TaskRun): { action: 'read' | Change['change']['kind']; text: string | undefined } {
  if (run.snapshot.projection.lastSequence !== input.expectedSequence) throw changedTask()
  const action = 'change' in input ? input.change.kind : 'read'
  if (action === 'stop') {
    if (run.historicalOnly || run.snapshot.projection.state !== 'running' || !canStopExtensionGeneration(input.runId)) throw changedTask()
    return { action, text: undefined }
  }
  const content = run.content
  if (!content) throw mcpUnavailable()
  if ('content' in input) {
    const selected = { response: content.candidate.artifact.originalText, draft: content.draft, adopted: content.adopted }[input.content]
    if (selected === undefined) throw mcpUnavailable()
    return { action, text: selected }
  }
  if (run.historicalOnly || run.snapshot.projection.state !== 'awaiting_confirmation') throw changedTask()
  if (input.change.kind === 'edit') return { action, text: input.change.draft }
  if (input.change.kind === 'adopt') {
    const text = input.change.authorText ?? content.draft
    const registry = run.registry
    const task = registry.manifest.aiTasks!.find(task => task.id === registry.taskId)!
    try { validateData(registry.manifest.schemas[task.outputSchema].schema, JSON.parse(text)) }
    catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_c83e722bf6ae6988f3b06a03', 'The proposed output does not match the native Workshop task schema.')) }
    return { action, text }
  }
  return { action, text: undefined }
}

export async function prepareMcpExtensionAiRunAction(auth: McpAuthorization, input: Read | Change) {
  requireWorkshopWorkspace(auth, true)
  const { run } = await authorizedRun(auth, input)
  const { action, text } = taskAction(input, run)
  const blob = text === undefined ? undefined : new Blob([text], { type: 'text/plain;charset=utf-8' })
  const sha256 = blob ? await hashMcpFile(blob, auth.signal) : undefined
  return { kind: 'run' as const, checkpointHash: run.checkpointHash,
    review: { kind: action, ...view(run), preview: text?.slice(0, 2400), size: blob?.size, sha256,
      previewTruncated: text !== undefined && text.length > 2400 } }
}

type StartReview = Awaited<ReturnType<typeof prepareMcpExtensionAiStart>>
type RunReview = Awaited<ReturnType<typeof prepareMcpExtensionAiRunAction>>
export type McpExtensionAiPreparation = StartReview | RunReview

async function nativeBoundary(auth: McpAuthorization, grant: Scope, operation: Operation, action: TaskProof['action'],
  authorize: ExtensionAIRunBoundary['assertCurrent'], tables: ExtensionAIRunBoundary['tables'] = []): Promise<ExtensionAIRunBoundary> {
  const actorKey = await extensionActorKey()
  const { scope, workspaceUid } = grant
  return {
    tables: [receiptTable, ...tables],
    async assertCurrent(snapshot, transaction) {
      guardMcpTransaction(auth, transaction)
      await authorize(snapshot, transaction)
    },
    async record(snapshot, transaction, adoption) {
      await assertWorkspaceCommitAuthority(auth, transaction)
      requireWorkshopWorkspace(auth, true)
      const committedAt = Date.now()
      await receiptTable.where('expiresAt').belowOrEqual(committedAt).delete()
      await receiptTable.add({ ...scope, operationId: operation.id, workspaceUid, actorKey, effects: [], committedAt,
        expiresAt: operation.expiresAt, aiTask: { action, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence, ...adoption } })
      requireWorkshopWorkspace(auth, true)
    },
  }
}

export async function recoverMcpExtensionAiOperation(auth: McpAuthorization, owner: ExtensionOwner, operationId: string): Promise<McpResult | undefined> {
  const { scope, workspaceUid } = await resolveAuthorizedScope(auth, owner)
  const actorKey = await extensionActorKey()
  const receipt = await receiptTable.where('operationId').equals(operationId).first()
  await assertWorkspaceCommitAuthority(auth)
  requireWorkshopWorkspace(auth, true)
  if (!receipt?.aiTask || receipt.expiresAt <= Date.now() || receipt.workspaceUid !== workspaceUid || receipt.actorKey !== actorKey
    || !matchesExtensionScope(scope, receipt)) return undefined
  if (receipt.aiTask.action !== 'start') {
    return { state: receipt.aiTask.action === 'adopt' ? 'committed' : 'completed',
      result: { scope, ...receipt.aiTask, committedAt: receipt.committedAt } }
  }
  const result = await getMcpExtensionAiRun(auth, { owner, runId: receipt.aiTask.runId })
  const { status } = result
  if (status === 'awaiting_confirmation') return { state: 'candidate_ready', result }
  if (status === 'completed') return { state: 'committed', result }
  if (status === 'cancelled' || status === 'failed') return { state: status, result }
  if (status === 'running' && result.canStop) return { state: 'running', result }
  return { state: 'needs_verification', result, message: 'This Workshop request stopped or its result is unknown. It will not be sent again.' }
}

export async function startMcpExtensionAi(auth: McpAuthorization, input: Start, approved: StartReview, operation: Operation): Promise<McpResult> {
  const grant = await currentTask(auth, input)
  if (grant.registry.hash !== approved.registryHash) throw changedTask()
  const beforeModel = async () => {
    await assertMcpModelUnchanged(approved.model)
    if ((await currentTask(auth, input)).registry.hash !== approved.registryHash) throw changedTask()
  }
  await assertMcpModelUnchanged(approved.model)
  const config = useAIConfigStore.getState().config
  if (!isAIConfigReady(config)) throw new McpActionError('conflict', new ProjectCopyText('/source_09edbf2203e754309ec51d04', 'Configure the native model in StoryForge before running this Workshop task.'))
  const boundary = await nativeBoundary(auth, grant, operation, 'start', async (_, transaction) => {
    if ((await currentTask(auth, input, transaction)).registry.hash !== approved.registryHash) throw changedTask()
  }, [db.extensionContracts, db.extensionProfiles, db.extensionPackages, db.extensionRecords])
  try {
    await generateExtensionCandidate({ ...input, aiConfig: config, signal: auth.signal, expectedRegistryHash: approved.registryHash, boundary, beforeModel })
  } catch (error) {
    if (error instanceof McpActionError) throw error
    const stopped = await recoverMcpExtensionAiOperation(auth, input.owner, operation.id)
    if (stopped) return stopped
    throw error
  }
  const result = await recoverMcpExtensionAiOperation(auth, input.owner, operation.id)
  if (!result) throw new ProjectCopyError('/source_46541d2dee728c6f0197ad6f', 'The native Workshop AI run could not be verified.')
  return result
}

async function reviewedRun(auth: McpAuthorization, input: Read | Change, approved: RunReview) {
  requireWorkshopWorkspace(auth, true)
  const result = await authorizedRun(auth, input)
  if (result.run.checkpointHash !== approved.checkpointHash) throw changedTask()
  return { ...result, ...taskAction(input, result.run) }
}

export async function readMcpExtensionAiContent(auth: McpAuthorization, input: Read, approved: RunReview) {
  const { run, text } = await reviewedRun(auth, input, approved)
  if (text === undefined) throw mcpUnavailable()
  return { run: view(run), filename: `storyforge-workshop-${input.runId}-${input.content}.txt`,
    blob: new Blob([text], { type: 'text/plain;charset=utf-8' }), sha256: approved.review.sha256 }
}

export async function changeMcpExtensionAi(auth: McpAuthorization, input: Change, approved: RunReview, operation: Operation) {
  const current = await reviewedRun(auth, input, approved)
  const { projectId, worldId, workId } = auth.workspace!
  const scope = { projectId, worldId, workId }
  const { runId, change } = input
  const boundary = await nativeBoundary(auth, current, operation, change.kind, async (snapshot, transaction) => {
    await assertWorkspaceCommitAuthority(auth, transaction)
    requireWorkshopWorkspace(auth, true)
    if (snapshot.projection.lastSequence !== input.expectedSequence) throw changedTask()
  })
  if (change.kind === 'edit') await saveExtensionDraft(scope, runId, change.draft, boundary)
  if (change.kind === 'adopt') await adoptExtensionCandidate(scope, runId, current.text!, boundary)
  if (change.kind === 'discard') await cancelExtensionCandidate(scope, runId, boundary)
  if (change.kind === 'stop') {
    const stopping = stopExtensionGeneration(runId, boundary)
    if (!stopping) throw changedTask()
    await stopping
  }
  const result = await recoverMcpExtensionAiOperation(auth, input.owner, operation.id)
  if (!result) throw new ProjectCopyError('/source_47f9dc2fba2fdd4f5f2da3f1', 'The native Workshop task change could not be verified.')
  return result
}
