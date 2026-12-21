import { ProjectCopyAbortError } from '../../i18n/project-copy-abort'
import { formatProjectCopyText } from '../../i18n/project-copy-value'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import type { Transaction } from 'dexie'
/** Shared durable protocol for TTRPG decisions. Product commands remain the only state writers. */
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { estimateTokens } from '../ai/context-budget'
import { computeKnownCostUsd } from '../ai/usage-log'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import { appendAgentRunEventV1, appendRuntimeCandidateAdoptedV1, createAgentRunV1, readInstanceAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { db } from '../db/schema'
import { hashStateJson, readProductRuntimeState } from '../product/runtime-core'
import { assembleContext } from '../registry/assemble-context'
import type { AIConfig, ChatMessage, ProductRuntimeEvent, TtrpgRuntimeModelEvidenceV1, WorkspaceScope } from '../types'
import { readProductRuntimeStateVersion, type FormalTtrpgCommandEnvelope } from './runtime-api'
import { assertTtrpgCompleteContextV1 } from './prompt-context'

export interface TtrpgDecisionCandidateV1<T> {
  schema: 'storyforge.ttrpg-runtime-decision'
  version: 1
  portable: false
  kind: string
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  releaseHash: string
  visibilityHash: string
  contextManifestHash: string
  requiresHumanConfirmation: boolean
  payload: T
  modelCalls: TtrpgRuntimeModelEvidenceV1[]
  candidateHash: string
}
export interface TtrpgDecisionBoundaryV1<V> {
  view: V
  worldGroupId: number | null
  releaseHash: string
  visibilityHash: string
  requiresHumanConfirmation: boolean
}
export interface TtrpgDecisionProtocolV1<T, V> {
  kind: string
  skillId: string
  sourceKey: string
  systemPrompt: string | SfProjectCopyFragment
  capture(input: { scope: WorkspaceScope; productRuntimeSessionId: number; actorKey?: string }): Promise<TtrpgDecisionBoundaryV1<V>>
  parse(output: string, view: V): T
  commit(input: { scope: WorkspaceScope; candidate: TtrpgDecisionCandidateV1<T>;
    assertCurrentCommit?: FormalTtrpgCommandEnvelope['assertCurrentCommit'] }): Promise<ProductRuntimeEvent>
}
export interface TtrpgCandidateAuthorityV1 {
  requireHumanConfirmation?: boolean
  assertModelAuthority?: (config: AIConfig, runId: number) => Promise<void>
}
export interface TtrpgDecisionInputV1 extends TtrpgCandidateAuthorityV1 {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  actorKey?: string
  objective: string
  aiConfig?: AIConfig
  runAI?: (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
}
export type TtrpgCandidateReviewV1 = { scope: WorkspaceScope; runId: number; expectedCandidate?: { hash: string; lastSequence: number };
  assertRunCommit?: (transaction: Transaction) => Promise<void> }
export type TtrpgCandidateAdoptionV1 = TtrpgCandidateReviewV1 & { assertCurrentCommit?: FormalTtrpgCommandEnvelope['assertCurrentCommit'] }
type DecisionAdoption = TtrpgCandidateAdoptionV1 & { actorKey?: string }
function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_a9f620d540a1160a5ab75a44", `[ttrpg-decision] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown,
  assertCommitAuthority?: TtrpgCandidateReviewV1['assertRunCommit']) {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, productRuntimeSessionId: snapshot.run.productRuntimeSessionId!,
    expectedLastSequence: snapshot.projection.lastSequence, type, payload, assertCommitAuthority } as Parameters<typeof appendAgentRunEventV1>[0])
}
function stepId(kind: string) { return `ttrpg:${kind}` }
export { stepId as ttrpgDecisionStepIdV1 }
function verifier(kind: string) { return `ttrpg-${kind}-terminal-v1` }
export function ttrpgDecisionCommandIdV1(candidate: TtrpgDecisionCandidateV1<unknown>) {
  return `ttrpg-${candidate.kind}:${candidate.runId}:${candidate.candidateHash.slice(0, 24)}`
}
export async function generateTtrpgDecisionV1<T, V>(protocol: TtrpgDecisionProtocolV1<T, V>, input: TtrpgDecisionInputV1) {
  const locale = input.locale
  if (!input.objective.trim() || input.objective.length > 8000) fail(new SfProjectCopyText("/source_201b257099f47a36da20a4f0",'请求文本无效'))
  if (!input.aiConfig && !input.runAI) fail(new SfProjectCopyText("/source_bdc543652f42959458dfbe92",'请先配置 API'))
  if (input.signal?.aborted) throw new ProjectCopyAbortError(new SfProjectCopyText('/source_a100520ad68ddbb639fb7493', '已取消'))
  const boundary = await protocol.capture(input)
  const requiresHumanConfirmation = input.requireHumanConfirmation === true || boundary.requiresHumanConfirmation
  const version = await readProductRuntimeStateVersion(input.productRuntimeSessionId)
  const runtime = { productRuntimeSessionId: input.productRuntimeSessionId, baseSequence: version.sequence,
    stateHash: version.stateHash, releaseHash: boundary.releaseHash, visibilityHash: boundary.visibilityHash }
  const skill = getAgentSkillV1(protocol.skillId)
  if (!skill.contextSourceKeys.includes(protocol.sourceKey)) fail(new SfProjectCopyText("/source_0f0c114822dbe1a866081d40",'Skill 未登记上下文源'))
  const meta = { category: 'runtime.ttrpg-gm', projectId: input.scope.projectId, contextOverflowPolicy: 'reject' as const }
  const resolved = input.aiConfig ? resolveRequestConfig(input.aiConfig, meta) : null
  const identity = input.runAI ? { provider: 'test-adapter', model: 'injected' }
    : { provider: resolved!.config.provider, model: resolved!.config.model }
  const runtimeBindingHash = await hashCanonicalValue({ skill: createAgentSkillExecutionBindingV1(skill), identity })
  const authority = requiresHumanConfirmation ? 'decision.author-confirmed' : 'decision.authorized'
  let snapshot = await createAgentRunV1({ scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
    worldGroupId: boundary.worldGroupId, contract: {
      version: 1, objective: input.objective.trim(), workflowKind: 'direct-generation',
      scope: { projectId: input.scope.projectId, worldGroupId: boundary.worldGroupId, runtime },
      permissions: { contextSourceKeys: [protocol.sourceKey], writeTargets: [] }, runtimeBindingHash,
      executionBindings: [{ stepId: stepId(protocol.kind), ...createAgentSkillExecutionBindingV1(skill) }],
      budget: { maxModelCalls: 2, maxToolCalls: 0, maxInputTokens: 36000, maxOutputTokens: requireFixedBudgetValueV1(skill.maxOutputTokens) * 2, maxAttemptsPerStep: 2 },
      acceptance: [
        { id: 'decision.candidate', kind: 'output-present', required: true },
        { id: 'decision.freshness', kind: 'deterministic-check', required: true },
        { id: authority, kind: requiresHumanConfirmation ? 'author-confirmed' : 'deterministic-check', required: true },
        { id: 'decision.commit', kind: 'post-state-matches', required: true },
      ],
      verificationPlan: [{ id: 'decision.terminal', kind: 'terminal', verifier: verifier(protocol.kind),
        criterionIds: ['decision.candidate', 'decision.freshness', authority, 'decision.commit'] }],
      failurePolicy: { onProtocolError: 'retry', onVerificationFailure: 'fail', onStaleInput: 'pause-for-author' },
    } })
  let attempt = 1
  const fresh = async () => {
    const [now, current] = await Promise.all([readProductRuntimeStateVersion(input.productRuntimeSessionId), protocol.capture(input)])
    if (now.sequence !== runtime.baseSequence || now.stateHash !== runtime.stateHash || current.visibilityHash !== runtime.visibilityHash
      || current.releaseHash !== runtime.releaseHash || current.requiresHumanConfirmation !== boundary.requiresHumanConfirmation) fail(new SfProjectCopyText("/source_5d8514874788fb2db4d3b301",'输入或席位授权已变化，请重新主持'))
  }
  try {
    await input.onRunCreated?.(snapshot.run.id)
    snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: stepId(protocol.kind) })
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: stepId(protocol.kind), attempt })
    const assembled = await assembleContext({ locale, projectId: input.scope.projectId, scope: input.scope, worldGroupId: boundary.worldGroupId,
      productRuntimeSessionId: input.productRuntimeSessionId, ttrpgPlayerActorKey: input.actorKey,
      sourceKeys: [protocol.sourceKey], modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model, inputBudgetMaxTokens: 18000 })
    if (!assembled.included.includes(protocol.sourceKey)) fail(new SfProjectCopyText("/source_841b8b6bbdcbade4024012f9",'上下文装配为空'))
    assertTtrpgCompleteContextV1(assembled, protocol.sourceKey)
    await fresh()
    const manifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: stepId(protocol.kind), attempt,
      projectId: input.scope.projectId, worldGroupId: boundary.worldGroupId, declaredSourceKeys: [protocol.sourceKey], assembled,
      readerVersion: `${protocol.kind}-v1` })
    snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId: stepId(protocol.kind), attempt, manifestHash: manifest.manifestHash })
    let messages: ChatMessage[] = [{ role: 'system', content: typeof protocol.systemPrompt === 'string' || locale === undefined ? String(protocol.systemPrompt) : protocol.systemPrompt.formatNative(locale) },
      { role: 'user', content: ((sfRequestP0, sfRequestP1) => formatProjectCopyText(locale, "/source_4e52d57558eb3473774d6cb3", `请求：${sfRequestP0}\n\n已冻结上下文：\n${sfRequestP1}`, { p0: sfRequestP0, p1: sfRequestP1 }))(`${(input.objective)}`, `${(assembled.text)}`) }]
    const modelCalls: TtrpgRuntimeModelEvidenceV1[] = []
    let payload: T | undefined
    for (attempt = 1; attempt <= 2; attempt++) {
      await fresh()
      const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot, stepId: stepId(protocol.kind),
        attempt, contextManifestHash: manifest.manifestHash, messages })
      snapshot = prepared.snapshot
      snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: stepId(protocol.kind), attempt,
        bindingHash: await hashCanonicalValue({ runtimeBindingHash, manifestHash: manifest.manifestHash, messages }) })
      const result: ChatResult = {}, started = Date.now()
      let output: string
      try {
        if (input.assertModelAuthority) await input.assertModelAuthority(resolved?.config ?? fail(new SfProjectCopyText('/source_a44e86be681e634cb97b00c5', '缺少真实模型连接')), snapshot.run.id)
        output = input.runAI ? await input.runAI(messages, input.signal)
          : await chat(messages, input.aiConfig!, meta, input.signal, result, undefined, resolved!)
      } catch (error) {
        const unavailable = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
        snapshot = unavailable.snapshot
        throw unavailable.report
      }
      snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
      const inputTokens = result.usage?.inputTokens ?? messages.reduce((sum, message) => sum + estimateTokens(message.content), 0)
      const outputTokens = result.usage?.outputTokens ?? estimateTokens(output)
      modelCalls.push({ ...identity, usageSource: result.usage ? 'provider' : 'estimated', inputTokens, outputTokens,
        totalTokens: inputTokens + outputTokens, latencyMs: Date.now() - started,
        estimatedCostUsd: computeKnownCostUsd(identity.model, inputTokens, outputTokens) })
      snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: stepId(protocol.kind), attempt, outputHash: await hashCanonicalValue(output) })
      try { payload = protocol.parse(output, boundary.view); break } catch (error) {
        // Only malformed JSON may be repaired. Semantic/authority errors never trigger another provider request.
        if (!(error instanceof SyntaxError) || attempt === 2) throw error
        snapshot = await append(input.scope, snapshot, 'step.failed', { stepId: stepId(protocol.kind), attempt,
          code: 'decision-json-repair', retryable: true, category: 'protocol', action: 'retry' })
        snapshot = await append(input.scope, snapshot, 'step.started', { stepId: stepId(protocol.kind), attempt: 2 })
        messages = [...messages, { role: 'assistant', content: output },
          { role: 'user', content: formatProjectCopyText(locale, "/source_ce32befb632e54fa7a7160f3", "输出不是合法 JSON。只修复 JSON 语法，保持允许字段与选择闭集，不要添加事实或权限。") }]
      }
    }
    if (payload === undefined) fail(new SfProjectCopyText("/source_ecaeddc3ae7921606a2abd11",'没有有效决策'))
    await fresh()
    const body = { schema: 'storyforge.ttrpg-runtime-decision' as const, version: 1 as const, portable: false as const,
      kind: protocol.kind, runId: snapshot.run.id, ...runtime, contextManifestHash: manifest.manifestHash,
      requiresHumanConfirmation, payload, modelCalls }
    const candidate: TtrpgDecisionCandidateV1<T> = { ...body, candidateHash: await hashCanonicalValue(body) }
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId: stepId(protocol.kind), attempt,
      candidateHash: candidate.candidateHash, requiresConfirmation: candidate.requiresHumanConfirmation })
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, productRuntimeSessionId: input.productRuntimeSessionId,
      expectedLastSequence: snapshot.projection.lastSequence, resumePayload: candidate })
    return { snapshot: saved.snapshot, candidate }
  } catch (error) {
    snapshot = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
    if (snapshot.projection.steps[stepId(protocol.kind)]?.status === 'running') snapshot = await append(input.scope, snapshot, 'step.failed', {
      stepId: stepId(protocol.kind), attempt: Math.min(attempt, 2), code: 'decision-stopped', retryable: false,
      category: input.signal?.aborted ? 'cancelled' : 'protocol', action: 'fail' })
    if (!['failed', 'cancelled', 'completed'].includes(snapshot.projection.state)) await append(input.scope, snapshot,
      input.signal?.aborted ? 'run.cancelled' : 'run.failed', input.signal?.aborted ? { reason: 'user-cancelled' } : { code: 'decision-stopped', retryable: false })
    throw error
  }
}

export async function readTtrpgDecisionCandidateV1<T>(input: { scope: WorkspaceScope; runId: number; kind: string }) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved) fail(new SfProjectCopyText("/source_77931dcc86e37ced56868124",'没有可恢复的主持决策'))
  const candidate = saved.resumePayload as TtrpgDecisionCandidateV1<T>
  if (candidate?.schema !== 'storyforge.ttrpg-runtime-decision' || candidate.version !== 1 || candidate.portable !== false
    || candidate.kind !== input.kind || candidate.runId !== input.runId) fail(new SfProjectCopyText('/source_e74d58a21bcc7ae99aac67f0', '主持候选身份无效'))
  const { candidateHash, ...body } = candidate
  if (await hashCanonicalValue(body) !== candidateHash) fail(new SfProjectCopyText("/source_a0d9b29b6576fac87fc275e9",'主持候选哈希无效'))
  return { candidate, snapshot: saved.snapshot }
}

export function assertReviewedTtrpgCandidateV1(saved: { candidate: { candidateHash: string }; snapshot: AgentRunSnapshotV1 }, input: TtrpgCandidateReviewV1) {
  const reviewed = input.expectedCandidate
  if (reviewed && (saved.candidate.candidateHash !== reviewed.hash || saved.snapshot.projection.lastSequence !== reviewed.lastSequence))
    fail(new SfProjectCopyText('/source_e420af2de683de483d6e13c7', '主持候选确认期间已变化'))
}

export async function rejectTtrpgDecisionV1(input: TtrpgCandidateReviewV1 & { kind: string }) {
  const saved = await readTtrpgDecisionCandidateV1(input)
  return rejectReviewedTtrpgCandidateV1(input, saved, stepId(input.kind), 'author-rejected-ttrpg-decision')
}

export async function rejectReviewedTtrpgCandidateV1(input: TtrpgCandidateReviewV1,
  saved: { candidate: { candidateHash: string }; snapshot: AgentRunSnapshotV1 }, candidateStepId: string, reason: string) {
  assertReviewedTtrpgCandidateV1(saved, input)
  let { snapshot } = saved
  const step = snapshot.projection.steps[candidateStepId]
  if (step?.confirmation !== 'reject') {
    if (step?.status !== 'awaiting_confirmation') fail(new SfProjectCopyText('/source_d6fc841e0632dee61b499e27', '候选当前不等待确认'))
    snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
      stepId: candidateStepId, candidateHash: saved.candidate.candidateHash, decision: 'reject',
    }, input.assertRunCommit)
  }
  if (snapshot.projection.state === 'cancelled') return snapshot
  return append(input.scope, snapshot, 'run.cancelled', { reason }, input.assertRunCommit)
}

export async function adoptTtrpgDecisionV1<T, V>(protocol: TtrpgDecisionProtocolV1<T, V>, input: DecisionAdoption) {
  const saved = await readTtrpgDecisionCandidateV1<T>({ ...input, kind: protocol.kind })
  assertReviewedTtrpgCandidateV1(saved, input)
  const { candidate } = saved
  const { candidateHash } = candidate
  let snapshot = saved.snapshot
  const commandId = ttrpgDecisionCommandIdV1(candidate)
  let event = await db.productRuntimeEvents.where('[sessionId+commandId]').equals([candidate.productRuntimeSessionId, commandId]).first()
  if (!event) {
    const [current, version] = await Promise.all([
      protocol.capture({ scope: input.scope, productRuntimeSessionId: candidate.productRuntimeSessionId, actorKey: input.actorKey }),
      readProductRuntimeStateVersion(candidate.productRuntimeSessionId),
    ])
    if (version.sequence !== candidate.baseSequence || version.stateHash !== candidate.stateHash || current.releaseHash !== candidate.releaseHash
      || current.visibilityHash !== candidate.visibilityHash || (current.requiresHumanConfirmation && !candidate.requiresHumanConfirmation)) fail(new SfProjectCopyText("/source_d8543420a74362b2873e0edd",'主持候选已过期'))
    protocol.parse(JSON.stringify(candidate.payload), current.view)
    const step = snapshot.projection.steps[stepId(protocol.kind)]
    if (candidate.requiresHumanConfirmation) {
      if (step?.status === 'awaiting_confirmation') snapshot = await append(input.scope, snapshot, 'confirmation.recorded', {
        stepId: stepId(protocol.kind), candidateHash, decision: 'adopt' }, input.assertRunCommit)
      else if (step?.confirmation !== 'adopt') fail(new SfProjectCopyText("/source_d6fc841e0632dee61b499e27",'候选当前不等待确认'))
    } else if (step?.status !== 'running') fail(new SfProjectCopyText("/source_0a24fae261229129c52725d0",'自动主持候选状态无效'))
    event = await protocol.commit({ scope: input.scope, candidate, assertCurrentCommit: input.assertCurrentCommit })
  }
  const payload = JSON.parse(event.payloadJson) as { candidateHash?: string; runId?: number }
  if (payload.candidateHash !== candidateHash || payload.runId !== candidate.runId) fail(new SfProjectCopyText("/source_9bcca58ca6ab5f3ba2ec41fd",'已提交事件与主持候选不符'))
  if (snapshot.projection.state === 'completed') return { candidate, event, snapshot }
  const state = await readProductRuntimeState(candidate.productRuntimeSessionId, event.sequence)
  if (state.lastSequence !== event.sequence) fail(new SfProjectCopyText('/source_b7f8eb3e41ec9b630d8bce2a', '实际决策回执不能重放'))
  const postStateHash = await hashStateJson(JSON.stringify(state))
  const adoptionHash = await hashCanonicalValue({ candidateHash, event: event.id, postStateHash })
  if (!snapshot.events.some(row => row.type === 'runtime.candidate.adopted')) snapshot = await appendRuntimeCandidateAdoptedV1({
    scope: input.scope, runId: input.runId, expectedLastSequence: snapshot.projection.lastSequence, assertCommitAuthority: input.assertRunCommit,
    payload: { stepId: stepId(protocol.kind), candidateHash, adoptionHash, commandIds: [commandId],
      baseSequence: candidate.baseSequence, resultingSequence: event.sequence } })
  if (snapshot.projection.steps[stepId(protocol.kind)]?.status !== 'succeeded') snapshot = await append(input.scope, snapshot, 'step.succeeded', {
    stepId: stepId(protocol.kind), attempt: snapshot.projection.steps[stepId(protocol.kind)]?.attempt ?? 1, outputHash: adoptionHash }, input.assertRunCommit)
  if (snapshot.projection.state !== 'verifying') snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: verifier(protocol.kind) }, input.assertRunCommit)
  const authority = candidate.requiresHumanConfirmation ? 'decision.author-confirmed' : 'decision.authorized'
  const receipt = await createVerificationReceiptV1({ version: 1, runId: input.runId, generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash, contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidateHash], adoptionEventIds: [],
    postStateHash, verifierSetVersion: verifier(protocol.kind), acceptedAt: Date.now(),
    criteria: ['decision.candidate', 'decision.freshness', authority, 'decision.commit'].map(id => ({ id, status: 'passed' as const,
      evidenceRefs: [`candidate:${candidateHash}`, `event:${event.id ?? event.sequence}`] })) })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.assertRunCommit)
  return { candidate, event, snapshot }
}

/** Deterministic command-side verification shared by all decision adapters. */
export async function readAuthorizedTtrpgDecisionV1<T>(input: { scope: WorkspaceScope; runId: number; candidateHash: string; kind: string; sourceKey: string; skillId: string }) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved) fail(new SfProjectCopyText("/source_14c9d119a76830d5444d3044",'缺少已校验的决策 checkpoint'))
  const candidate = saved.resumePayload as TtrpgDecisionCandidateV1<T>
  const { candidateHash, ...body } = candidate
  const { snapshot } = saved
  if (candidate.schema !== 'storyforge.ttrpg-runtime-decision' || candidate.version !== 1 || candidate.portable !== false
    || candidate.kind !== input.kind || candidate.runId !== input.runId || candidateHash !== input.candidateHash
    || await hashCanonicalValue(body) !== candidateHash || snapshot.run.productRuntimeSessionId !== candidate.productRuntimeSessionId
    || snapshot.contract.scope.runtime?.baseSequence !== candidate.baseSequence || snapshot.contract.scope.runtime.stateHash !== candidate.stateHash
    || !snapshot.contract.permissions.contextSourceKeys.includes(input.sourceKey)
    || !snapshot.contract.executionBindings?.some(binding => binding.skillId === input.skillId && binding.stepId === stepId(input.kind))
    || !snapshot.events.some(event => event.type === 'context.assembled' && event.payload.manifestHash === candidate.contextManifestHash)
    || !snapshot.events.some(event => event.type === 'candidate.persisted' && event.payload.candidateHash === candidateHash
      && event.payload.requiresConfirmation === candidate.requiresHumanConfirmation)
    || (candidate.requiresHumanConfirmation && !snapshot.events.some(event => event.type === 'confirmation.recorded'
      && event.payload.candidateHash === candidateHash && event.payload.decision === 'adopt')))
    fail(new SfProjectCopyText("/source_19b06cdb1d8102f6901ce758",'决策缺少有效的来源、候选或 RunContract 授权'))
  return { candidate, snapshot }
}
