import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {getLang} from '../../i18n'
import {isLangCode, type LangCode} from '../../i18n/catalog'
import {prepareProjectCopyLocale, projectCopyTranslator} from '../../i18n/project-copy'
import {localizeReferenceManifest} from './reference-copy'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import type { AIConfig, ChatMessage, WorkspaceScope, AgentRunEventTypeV1, AgentRunEventPayloadByTypeV1, AnyAgentRunEventV1 } from '../types'
import { assembleContext } from '../registry/assemble-context'
import { adopt } from '../registry/adopt'
import { createAgentSkillExecutionBindingV2 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { executeFrozenFormalAIEntryV1, freezeFormalAIEntryBindingV1 } from '../agent/formal-ai-entry'
import { createAgentRunCheckpointV1, createAgentRunCheckpointInTransactionV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { appendAgentRunEventV1, appendPrivilegedAgentRunEventInTransactionV1, createAgentRunV1, readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { createCreativeIssueV1, runCreativeExecutionV1 } from '../agent/creative-execution'
import { parseCreativeArtifactV1, type CreativeArtifactV1 } from '../agent/creative-reliability'
import { AgentTeamBudgetTracker } from '../agent/team-budget'
import { scopeTransactionTables } from '../workspace/scope'
import { assertCurrentExtensionRegistry, freezeExtensionRegistry, verifyExtensionRegistry } from './ai-registry'
import { domainScope } from './domain'
import { isObject, validateData } from './schema'
import type { ExtensionRegistrySnapshot } from './types'
import { isExtensionHistoryCopy } from './history'

const STEP = 'extension.generate'
export const EXTENSION_AI_MODEL_CATEGORY = STEP
const hash = (value: unknown) => Dexie.currentTransaction ? Dexie.waitFor(hashCanonicalValue(value)) : hashCanonicalValue(value)
const activeRequests = new Map<number, { controller: AbortController; settled: Promise<void>; stopBoundary?: ExtensionAIRunBoundary }>()

type ExtensionAIAdoptionProof = { recordId: number; postStateHash: string; receiptHash: string }
export interface ExtensionAIRunBoundary {
  tables: readonly Table[]
  assertCurrent(snapshot: AgentRunSnapshotV1, transaction: Transaction): Promise<void>
  record(snapshot: AgentRunSnapshotV1, transaction: Transaction, adoption?: ExtensionAIAdoptionProof): Promise<void>
}
export interface ExtensionAICandidate {
  version: 1
  kind: 'extension-ai-candidate'
  portable: false
  registry: ExtensionRegistrySnapshot
  scope: WorkspaceScope
  instruction: string
  contextHash: string
  contextManifestHash: string
  instructionLocale?: LangCode
  artifact: CreativeArtifactV1
  candidateHash: string
}
function taskOf(registry: ExtensionRegistrySnapshot) { return registry.manifest.aiTasks!.find(task => task.id === registry.taskId)! }
function contextInput(registry: ExtensionRegistrySnapshot, scope: WorkspaceScope, locale?: LangCode) {
  return { projectId: scope.projectId, scope, locale, extensionSnapshot: registry, sourceKeys: ['extensionRecords', ...taskOf(registry).contextSources], inputBudgetMaxTokens: 32000 }
}
function append<T extends AgentRunEventTypeV1>(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, type, payload, expectedLastSequence: snapshot.projection.lastSequence })
}
/** The whole confirmation/write/receipt sequence uses one transaction, so refresh cannot double-adopt. */
function appendAtomic<T extends AgentRunEventTypeV1>(snapshot: AgentRunSnapshotV1, type: T, payload: AgentRunEventPayloadByTypeV1[T]) {
  return appendPrivilegedAgentRunEventInTransactionV1(snapshot, { version: 1, runId: snapshot.run.id, projectId: snapshot.run.projectId, worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.run.contractHash, generation: snapshot.run.generation, sequence: snapshot.projection.lastSequence + 1, createdAt: Date.now(), type, payload } as AnyAgentRunEventV1)
}
export async function generateExtensionCandidate(input: { profileId: number; taskId: string; recordKey: string; instruction: string;
  aiConfig?: AIConfig; signal?: AbortSignal; runAI?: (messages: ChatMessage[]) => Promise<string>;
  expectedRegistryHash?: string; boundary?: ExtensionAIRunBoundary; beforeModel?: () => Promise<void> }) {
  const locale = getLang()
  if (!input.aiConfig && !input.runAI) throw new SfProjectCopyError("/source_b09671ea513f6b5aed14cf18", '请先配置模型')
  if (input.instruction.length > 8000) throw new SfProjectCopyError("/source_f7e63433c8cfe673e2a1e1b5", '作者要求超过 8000 字符')
  input.signal?.throwIfAborted()
  await prepareProjectCopyLocale(locale)
  const copy = projectCopyTranslator(locale)
  const registry = await freezeExtensionRegistry(input.profileId, input.taskId, input.recordKey)
  if (input.expectedRegistryHash && registry.hash !== input.expectedRegistryHash) throw new SfProjectCopyError('/source_885a2a744ecc3b53e1a2f7ea', '插件任务声明或目标记录已变化')
  const scope = await domainScope(registry.profile), task = taskOf(registry)
  const nativeManifest = localizeReferenceManifest(registry.manifest, copy)
  const nativeTask = nativeManifest.aiTasks!.find(item=>item.id===registry.taskId)!
  const skill = getAgentSkillV1('extensions.generate')
  const formalEntry = await freezeFormalAIEntryBindingV1('extensions.generate')
  const binding = await createAgentSkillExecutionBindingV2(skill, { optionalContextActivations: task.contextSources.map(sourceKey => ({ sourceKey, reasonCode: 'explicit-runtime-boundary', boundaryHash: registry.hash })), writeTargets: skill.writeTargets.map(target => ({ ...target, mode: 'author-confirmed' })) })
  const request = { version: 1, kind: 'extension-ai-request', portable: false, registry, scope, instruction: input.instruction }
  let snapshot = await createAgentRunV1({ scope, contract: {
    version: 2, objective: copy.text('/source_5eddc256e479973aef4d2133', {p0:nativeManifest.name,p1:nativeTask.title}), workflowKind: 'plan-execute', scope: { projectId: scope.projectId, worldGroupId: null },
    permissions: { contextSourceKeys: binding.contextSourceKeys, writeTargets: binding.writeTargets }, executionBindings: [{ ...binding, formalEntry, stepId: STEP }],
    budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: 48000, maxOutputTokens: 8000, maxAttemptsPerStep: 1, maxProtocolErrors: 0 },
    acceptance: [{ id: 'extension.candidate', kind: 'output-present', required: true }, { id: 'extension.author', kind: 'author-confirmed', required: true }, { id: 'extension.post-state', kind: 'post-state-matches', required: true }],
    verificationPlan: [{ id: 'extension.terminal', kind: 'terminal', verifier: 'extension-terminal-v1', criterionIds: ['extension.candidate', 'extension.author', 'extension.post-state'] }],
    failurePolicy: { onProtocolError: 'fail', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
  }, initialize: {
    tables: [db.agentRunCheckpoints, ...(input.boundary?.tables ?? [])],
    async record(initial, transaction) {
      if (input.boundary) await input.boundary.assertCurrent(initial, transaction)
      const scheduled = await appendAtomic(initial, 'step.scheduled', { stepId: STEP })
      const started = await appendAtomic(scheduled, 'step.started', { stepId: STEP, attempt: 1 })
      const saved = await createAgentRunCheckpointInTransactionV1({ snapshot: started, resumePayload: request })
      if (input.boundary) await input.boundary.record(saved.snapshot, transaction)
      return saved.snapshot
    },
  } })
  const controller = new AbortController()
  const signal = input.signal ? AbortSignal.any([input.signal, controller.signal]) : controller.signal
  let finish!: () => void
  const settled = new Promise<void>(resolve => { finish = resolve })
  activeRequests.set(snapshot.run.id, { controller, settled })
  try {
    const assembled = await assembleContext(contextInput(registry, scope, locale))
    const manifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: STEP, attempt: 1, projectId: scope.projectId, worldGroupId: null, declaredSourceKeys: binding.contextSourceKeys, assembled, readerVersion: 'extension-context-v1' })
    snapshot = await append(scope, snapshot, 'context.assembled', { stepId: STEP, attempt: 1, manifestHash: manifest.manifestHash })
    const messages: ChatMessage[] = [
      { role: 'system', content: copy.text('/source_37b5384dfd0d8f52507dcea6', {p0:nativeTask.instruction,p1:JSON.stringify(nativeManifest.schemas[task.outputSchema].schema)}) },
      { role: 'user', content: copy.text('/source_f4d8c8c2c539f9d88a390777', {p0:input.instruction,p1:assembled.text}) },
    ]
    signal.throwIfAborted()
    const result = await runCreativeExecutionV1({ initialMessages: messages, budget: new AgentTeamBudgetTracker('economy'), callLabel: nativeTask.title, maxOutputTokens: 8000, qualityMode: 'economy', modelIdentity: { provider: input.aiConfig?.provider ?? 'test', model: input.aiConfig?.model ?? 'test' }, buildRepairMessages: () => messages, assertBeforeModelCall: input.beforeModel,
      runRaw: async (callMessages, dispatchResult) => {
        signal.throwIfAborted()
        snapshot = await append(scope, snapshot, 'model.requested', { stepId: STEP, attempt: 1, bindingHash: await hash(binding) })
        const start = performance.now()
        signal.throwIfAborted()
        const output = await (input.runAI ? input.runAI(callMessages) : executeFrozenFormalAIEntryV1('extensions.generate', formalEntry, skill, 'src/lib/extensions/ai-run.ts', callMessages, input.aiConfig!, { category: 'extension.generate', projectId: scope.projectId, configOverrides: { maxTokens: 0 }, contextOverflowPolicy: 'reject' }, signal, dispatchResult))
        snapshot = await append(scope, snapshot, 'model.responded', { stepId: STEP, attempt: 1, outputHash: await hash(output) })
        return { output, durationMs: Math.max(0, Math.round(performance.now() - start)) }
      },
      parse: raw => {
        try { const value: unknown = JSON.parse(raw); validateData(registry.manifest.schemas[task.outputSchema].schema, value); return { status: 'ready', output: null, editableText: raw, validFragments: [{ version: 1, id: 'payload', path: 'payload', text: raw, status: 'valid', issueCodes: [] }], rejectedFragments: [], issues: [], assumptions: [] } }
        catch (error) { return { status: 'manual-repair', output: null, editableText: raw, validFragments: [], rejectedFragments: [], issues: [createCreativeIssueV1({ code: 'extension.schema', path: 'payload', message: String(error), action: 'edit' })], assumptions: [] } }
      },
    })
    signal.throwIfAborted()
    const body = { version: 1 as const, kind: 'extension-ai-candidate' as const, portable: false as const, registry, scope, instruction: input.instruction, instructionLocale: locale, contextHash: await hash(assembled.text), contextManifestHash: manifest.manifestHash, artifact: result.artifact }
    const candidate: ExtensionAICandidate = { ...body, candidateHash: await hash(body) }
    snapshot = (await createAgentRunCheckpointV1({ scope, runId: snapshot.run.id, resumePayload: candidate })).snapshot
    snapshot = await append(scope, snapshot, 'candidate.persisted', { stepId: STEP, attempt: 1, candidateHash: candidate.candidateHash, requiresConfirmation: true })
    return { snapshot, candidate }
  } catch (error) {
    await pauseExtensionGeneration(scope, snapshot.run.id, copy.text('/source_4097017bf1a85890bf4091ea', {p0:String(error).slice(0,300)}))
    throw error
  } finally {
    activeRequests.delete(snapshot.run.id)
    finish()
  }
}

export function canStopExtensionGeneration(runId: number): boolean {
  return activeRequests.has(runId)
}

export function stopExtensionGeneration(runId: number, boundary: ExtensionAIRunBoundary): Promise<void> | undefined {
  const active = activeRequests.get(runId)
  if (!active || active.controller.signal.aborted) return undefined
  active.stopBoundary = boundary
  active.controller.abort()
  return active.settled
}

async function pauseExtensionGeneration(scope: WorkspaceScope, runId: number, reason: string) {
  const payload = { reason, recoverable: false }
  const boundary = activeRequests.get(runId)?.stopBoundary
  if (boundary) {
    const recorded = await db.transaction('rw', mutationTables(boundary), async transaction => {
      const snapshot = await readAgentRunV1(scope, runId)
      if (snapshot.projection.state !== 'running') return false
      await boundary.assertCurrent(snapshot, transaction)
      const paused = await appendAtomic(snapshot, 'run.paused', payload)
      await boundary.record(paused, transaction)
      return true
    }).catch(() => false)
    if (recorded) return
  }
  // Revocation can prevent an external receipt after an abort. The native run
  // still records its interrupted state so the original request cannot replay.
  const latest = await readAgentRunV1(scope, runId)
  if (latest.projection.state === 'running') await append(scope, latest, 'run.paused', payload)
}

export async function readExtensionTaskRun(scope: WorkspaceScope, runId: number) {
  const checkpoint = await readLatestVerifiedAgentRunCheckpointV1(scope, runId)
  if (!checkpoint || !checkpoint.snapshot.contract.executionBindings?.some(binding => binding.skillId === 'extensions.generate')) {
    throw new SfProjectCopyError("/source_8fba88e2180d943bca28ead6", '插件任务检查点不存在')
  }
  const raw = checkpoint.resumePayload
  const { snapshot } = checkpoint
  const checkpointHash = checkpoint.checkpoint.checkpointHash
  if (isObject(raw) && raw.kind === 'extension-ai-request' && raw.version === 1 && isObject(raw.registry) && isObject(raw.scope)) {
    const registry = raw.registry as unknown as ExtensionRegistrySnapshot
    await verifyExtensionRegistry(registry)
    return { snapshot, checkpointHash, registry, historicalOnly: isExtensionHistoryCopy(snapshot, scope, raw.scope as unknown as WorkspaceScope), content: undefined }
  }
  const value = isObject(raw) && ['extension-ai-adopted', 'extension-ai-edited'].includes(String(raw.kind)) ? raw.candidate : raw
  if (!isObject(value) || value.kind !== 'extension-ai-candidate') throw new SfProjectCopyError("/source_7c09d124b4941644b1d6dedf", '请求未完成或结果未知；不会自动重新调用模型')
  const candidate = value as unknown as ExtensionAICandidate
  const { candidateHash, ...body } = candidate
  if (candidate.version !== 1 || candidateHash !== await hash(body) || candidate.instructionLocale !== undefined && !isLangCode(candidate.instructionLocale)) throw new SfProjectCopyError("/source_eac0f511a936857c1f4df01d", '插件候选完整性失败')
  await verifyExtensionRegistry(candidate.registry); parseCreativeArtifactV1(candidate.artifact)
  const historicalOnly = isExtensionHistoryCopy(snapshot, scope, candidate.scope)
  const content = { candidate, draft: isObject(raw) && raw.kind === 'extension-ai-edited' ? String(raw.draft) : candidate.artifact.editableText,
    adopted: isObject(raw) && raw.kind === 'extension-ai-adopted' ? raw.authorText as string : undefined }
  return { snapshot, checkpointHash, registry: candidate.registry, historicalOnly, content }
}

export async function readExtensionCandidate(scope: WorkspaceScope, runId: number) {
  const { snapshot, historicalOnly, content } = await readExtensionTaskRun(scope, runId)
  if (!content) throw new SfProjectCopyError('/source_7c09d124b4941644b1d6dedf', '请求未完成或结果未知；不会自动重新调用模型')
  return { snapshot, historicalOnly, ...content }
}

export async function adoptExtensionCandidate(scope: WorkspaceScope, runId: number, authorText: string, boundary?: ExtensionAIRunBoundary) {
  // Registry source readers span multiple tables. A short local transaction gives a
  // coherent stale check and atomic receipt; there is no model/network work inside.
  return db.transaction('rw', db.tables, async transaction => {
    const state = await readExtensionCandidate(scope, runId)
    if (state.historicalOnly) throw new SfProjectCopyError("/source_82def1630d0cbd2ed10020d2", '导入的历史副本只能查看，不能继续采纳旧任务')
    let { snapshot } = state
    if (boundary) await boundary.assertCurrent(snapshot, transaction)
    const { candidate } = state
    if (snapshot.projection.state === 'completed') return snapshot
    if (snapshot.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_a7ba7d0506f32129bf80446d", '任务不在可确认状态')
    await assertCurrentExtensionRegistry(candidate.registry)
    if (candidate.instructionLocale) await Dexie.waitFor(prepareProjectCopyLocale(candidate.instructionLocale))
    const assembled = await assembleContext(contextInput(candidate.registry, scope, candidate.instructionLocale))
    if (await hash(assembled.text) !== candidate.contextHash) throw new SfProjectCopyError("/source_f7f4ea81f3336812fda32168", '候选读取的资料已改变，请重新生成或保留为参考，不会覆盖新内容')
    const payload: unknown = JSON.parse(authorText)
    const task = taskOf(candidate.registry)
    validateData(candidate.registry.manifest.schemas[task.outputSchema].schema, payload)
    const intentHash = await hash({ candidateHash: candidate.candidateHash, authorText })
    snapshot = (await createAgentRunCheckpointInTransactionV1({ snapshot, resumePayload: { version: 1, kind: 'extension-ai-adopted', portable: false, candidate, authorText, intentHash } })).snapshot
    snapshot = await appendAtomic(snapshot, 'confirmation.recorded', { stepId: STEP, candidateHash: candidate.candidateHash, decision: 'adopt' })
    snapshot = await appendAtomic(snapshot, 'adoption.started', { stepId: STEP, candidateHash: candidate.candidateHash, intentHash })
    const result = await adopt({ projectId: scope.projectId, scope, target: 'extensionRecords', mode: 'add', data: { payload }, extensionSnapshot: candidate.registry })
    if (result.written.length !== 1) throw new SfProjectCopyError("/source_700c65586b4031238edfcd53", '插件候选未完整写入，事务已回滚')
    const recordId = result.written[0].id
    const row = await db.extensionRecords.get(recordId)
    if (!row) throw new SfProjectCopyError('/source_37cabd8424331b91e0e29fc9', '采纳的插件记录无法回读')
    const postStateHash = await hash(row), adoptionHash = await hash({ intentHash, postStateHash })
    snapshot = await appendAtomic(snapshot, 'adoption.committed', { stepId: STEP, candidateHash: candidate.candidateHash, adoptionHash })
    snapshot = await appendAtomic(snapshot, 'step.succeeded', { stepId: STEP, attempt: 1, outputHash: adoptionHash })
    snapshot = await appendAtomic(snapshot, 'verification.started', { verifierSetVersion: 'extension-terminal-v1' })
    const receipt = await Dexie.waitFor(createVerificationReceiptV1({ version: 1, runId, generation: snapshot.projection.generation, contractHash: snapshot.run.contractHash, contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash], adoptionEventIds: [], postStateHash, verifierSetVersion: 'extension-terminal-v1', criteria: [
      { id: 'extension.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] }, { id: 'extension.author', status: 'passed', evidenceRefs: [`intent:${intentHash}`] }, { id: 'extension.post-state', status: 'passed', evidenceRefs: [`post-state:${postStateHash}`] },
    ], acceptedAt: Date.now() }))
    snapshot = await appendAtomic(snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash })
    if (boundary) await boundary.record(snapshot, transaction, { recordId, postStateHash, receiptHash: receipt.receiptHash })
    return snapshot
  })
}

function mutationTables(boundary?: ExtensionAIRunBoundary) {
  return scopeTransactionTables(db.agentRuns, db.agentRunEvents, db.agentRunCheckpoints, db.agentRunArtifacts, ...(boundary?.tables ?? []))
}

export async function cancelExtensionCandidate(scope: WorkspaceScope, runId: number, boundary?: ExtensionAIRunBoundary): Promise<void> {
  const locale = getLang()
  if (boundary) {
    await prepareProjectCopyLocale(locale)
    await db.transaction('rw', mutationTables(boundary), async transaction => {
      const snapshot = await readAgentRunV1(scope, runId)
      if (!snapshot.contract.executionBindings?.some(binding => binding.skillId === 'extensions.generate')) throw new SfProjectCopyError('/source_cca4cb8075909e586f01fd8d', '这不是插件任务')
      await boundary.assertCurrent(snapshot, transaction)
      if (!['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) {
        const cancelled = await appendAtomic(snapshot, 'run.cancelled', { reason: projectCopyTranslator(locale).text('/source_e67e900485cc4e8b60d3eeab') })
        await boundary.record(cancelled, transaction)
      }
    })
    return
  }
  const snapshot = await readAgentRunV1(scope, runId)
  if (!snapshot.contract.executionBindings?.some(binding => binding.skillId === 'extensions.generate')) throw new SfProjectCopyError("/source_cca4cb8075909e586f01fd8d", '这不是插件任务')
  if (!['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) { await prepareProjectCopyLocale(locale); await append(scope, snapshot, 'run.cancelled', { reason: projectCopyTranslator(locale).text('/source_e67e900485cc4e8b60d3eeab') }) }
}

export async function saveExtensionDraft(scope: WorkspaceScope, runId: number, draft: string, boundary?: ExtensionAIRunBoundary): Promise<void> {
  await db.transaction('rw', mutationTables(boundary), async transaction => {
    const state = await readExtensionCandidate(scope, runId)
    if (state.historicalOnly) throw new SfProjectCopyError("/source_f071705cff3ada0d32040cda", '导入的历史副本只能查看')
    if (state.snapshot.projection.state !== 'awaiting_confirmation') throw new SfProjectCopyError("/source_a40bfd5e98c259743e89365f", '候选不能编辑')
    if (boundary) await boundary.assertCurrent(state.snapshot, transaction)
    const { snapshot } = await createAgentRunCheckpointInTransactionV1({ snapshot: state.snapshot,
      resumePayload: { version: 1, kind: 'extension-ai-edited', portable: false, candidate: state.candidate, draft } })
    if (boundary) await boundary.record(snapshot, transaction)
  })
}
