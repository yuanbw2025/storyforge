import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertTextOpenWorldSessionNewWorkV1 } from './source-admission'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../ai/model-capacity'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1, type AgentSkillId } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import { recordCreationModelRequestV1, recordCreationModelResponseV1, recordUnavailableCreationResponseV1 } from '../agent/run/creation-response-evidence'
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  readInstanceAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { assertOpenWorldRuntimeHarnessFreshV1, captureOpenWorldRuntimeHarnessBoundaryV1 } from '../agent/run/runtime-scope'
import { db } from '../db/schema'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { assembleContext } from '../registry/assemble-context'
import { readProductRuntimeState, readProductRuntimeStateVersion } from './runtime-api'
import type { AIConfig, ChatMessage, OpenWorldExpressionCandidateV1, WorkspaceScope } from '../types'
import { validateOpenWorldExpressionCandidate } from './runtime'
import { verifyFormalRuntimeSourceV1 } from '../product/runtime-core'
import { finishOpenWorldReadOnlyAdoptionV1 } from './read-only-adoption-recovery'

export const OPEN_WORLD_RUNTIME_STEP_ID_V1 = 'open-world:runtime-candidate' as const
export const OPEN_WORLD_RUNTIME_VERIFIER_SET_V1 = 'open-world-runtime-terminal-v1' as const
export type OpenWorldRuntimeSkillIdV1 = Extract<AgentSkillId,
  'prose.open-world-quest-expression' | 'prose.open-world-scene-narration'>

interface CandidateBaseV1 {
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  contextManifestHash: string
  candidateHash: string
}

export type OpenWorldRuntimeCandidateV1 = CandidateBaseV1 & OpenWorldExpressionCandidateV1
type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f58414a3939fcfa2b84afaa0", `[text-open-world-harness] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment) {
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) fail(((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}
function parseJson(output: string): Record<string, unknown> {
  let source = output.trim(); const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/); if (fenced) source = fenced[1]
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) } catch (error) { if (error instanceof SyntaxError) fail(new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON')); throw error }
}

const KIND_BY_SKILL: Record<OpenWorldRuntimeSkillIdV1, OpenWorldExpressionCandidateV1['kind']> = {
  'prose.open-world-quest-expression': 'quest-expression',
  'prose.open-world-scene-narration': 'scene-narration',
}

function messages(copy: ReturnType<typeof getProjectCopy>, skillId: OpenWorldRuntimeSkillIdV1, objective: string, context: string): ChatMessage[] {
  return [{ role: 'system', content: [
    copy.text('/source_bebad36c313577f41d01ac64'),
    copy.text('/source_b09d63fb4265d57455bd2033'),
    copy.text('/source_a8a22f89c0b979b9bf536ee0', { p0: KIND_BY_SKILL[skillId] }),
    copy.text('/source_67d0d1451a290632951ea91f'),
  ].join('\n') }, { role: 'user', content: copy.text('/source_d536125c21b5c827c0473e16', { p0: objective.trim(), p1: context }) }]
}

function parseDraft(skillId: OpenWorldRuntimeSkillIdV1, output: string): OpenWorldExpressionCandidateV1 {
  const source = parseJson(output)
  exact(source, ['kind', 'instanceKey', 'title', 'text', 'dialogue', 'evidenceEventSequences', 'assertedReferences'], new SfProjectCopyText("/source_408e098fc170a908b8349bfe",'开放世界表现候选'))
  if (source.kind !== KIND_BY_SKILL[skillId] || (source.instanceKey !== null && typeof source.instanceKey !== 'string')
    || typeof source.title !== 'string' || typeof source.text !== 'string' || typeof source.dialogue !== 'string'
    || !source.title.trim() || !source.text.trim() || source.title.length > 300 || source.text.length > 20_000 || source.dialogue.length > 20_000
    || !Array.isArray(source.evidenceEventSequences) || !source.evidenceEventSequences.length || source.evidenceEventSequences.length > 128
    || !Array.isArray(source.assertedReferences) || source.assertedReferences.length > 128) fail(new SfProjectCopyText("/source_ba0c90a8938239e2631b0da8",'候选结构无效'))
  if (source.kind === 'quest-expression' && !String(source.instanceKey ?? '').trim()) fail(new SfProjectCopyText("/source_8d0a51fca2180164de870763",'任务表现候选必须引用任务实例'))
  const evidenceEventSequences = source.evidenceEventSequences.map((value, index) => {
    if (!Number.isInteger(value) || Number(value) < 1) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b5bd044f1e16dabcd20d9f12",`证据序号 ${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(index)))
    return Number(value)
  })
  if (new Set(evidenceEventSequences).size !== evidenceEventSequences.length) fail(new SfProjectCopyText("/source_030dd5e34571d71c9f6f2e68",'证据序号不得重复'))
  const assertedReferences = source.assertedReferences.map((value, index) => {
    const reference = record(value, ((sfDetailP04)=>new SfProjectCopyText("/source_56344248bf8aa7419518c7e1",`引用 ${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(index))); exact(reference, ['kind', 'key'], ((sfDetailP05)=>new SfProjectCopyText("/source_56344248bf8aa7419518c7e1",`引用 ${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(index)))
    if (!['region', 'participant', 'organization', 'quest', 'issue', 'channel'].includes(String(reference.kind))
      || typeof reference.key !== 'string' || !reference.key.trim()) fail(((sfDetailP06)=>new SfProjectCopyText("/source_e44ee0df469390e19909794c",`引用 ${sfDetailP06} 无效`,{p0:sfDetailP06}))(sfCopyParameter(index)))
    return { kind: reference.kind as OpenWorldExpressionCandidateV1['assertedReferences'][number]['kind'], key: reference.key.trim() }
  })
  return { kind: source.kind as OpenWorldExpressionCandidateV1['kind'], instanceKey: source.instanceKey == null ? null : source.instanceKey.trim(), title: source.title.trim(), text: source.text.trim(), dialogue: source.dialogue.trim(), evidenceEventSequences, assertedReferences }
}

/** B39：开放世界运行时输入预算跟随已绑定连接的已证实容量（预留本 Skill 输出），
 * 不再固定 16k 应用额度。注入 adapter（runAI）沿用缺省；未知/保守容量不低
 * 于原参考，不放大作者上限；请求级装配/准入继续兜底。 */
const OPEN_WORLD_RUNTIME_DEFAULT_INPUT_TOKENS_V1 = 16_000

export async function openWorldRuntimeInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  if (!input.aiConfig) return OPEN_WORLD_RUNTIME_DEFAULT_INPUT_TOKENS_V1
  try {
    const resolved = resolveRequestConfig(input.aiConfig, { category: input.category, projectId: input.projectId }).config
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null) return Math.max(OPEN_WORLD_RUNTIME_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考。
  }
  return OPEN_WORLD_RUNTIME_DEFAULT_INPUT_TOKENS_V1
}

function contract(input: { objective: string; boundary: Awaited<ReturnType<typeof captureOpenWorldRuntimeHarnessBoundaryV1>>; skillId: OpenWorldRuntimeSkillIdV1; runtimeBindingHash: string; inputBudgetTokens: number }) {
  const skill = getAgentSkillV1(input.skillId)
  return {
    version: 1 as const, objective: input.objective, workflowKind: 'direct-generation' as const, scope: input.boundary.scope,
    permissions: { contextSourceKeys: ['openWorldRuntime'], writeTargets: [] }, runtimeBindingHash: input.runtimeBindingHash,
    executionBindings: [{ stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: input.inputBudgetTokens, maxOutputTokens: skill.maxOutputTokens, maxAttemptsPerStep: 1 },
    acceptance: [{ id: 'runtime.candidate', kind: 'output-present' as const, required: true }, { id: 'runtime.freshness', kind: 'deterministic-check' as const, required: true }, { id: 'runtime.read-only', kind: 'post-state-matches' as const, required: true }],
    verificationPlan: [{ id: 'runtime.terminal', kind: 'terminal' as const, verifier: OPEN_WORLD_RUNTIME_VERIFIER_SET_V1, criterionIds: ['runtime.candidate', 'runtime.freshness', 'runtime.read-only'] }],
    failurePolicy: { onProtocolError: 'fail' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown) {
  return appendAgentRunEventV1({ scope, runId: snapshot.run.id, productRuntimeSessionId: snapshot.run.productRuntimeSessionId ?? fail(new SfProjectCopyText("/source_7173437f081482ff7e708cf5",'运行时事件缺少 Instance owner')), type, payload, expectedLastSequence: snapshot.projection.lastSequence } as Parameters<typeof appendAgentRunEventV1>[0])
}

export async function generateOpenWorldRuntimeCandidateV1(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  skillId: OpenWorldRuntimeSkillIdV1
  objective: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: OpenWorldRuntimeCandidateV1 }> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }) }
  const locale = getLang()
  const copy = getProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  const objective = input.objective.trim()
  if (!objective || objective.length > 4_000) fail(new SfProjectCopyText("/source_19cf3e68a4e47ff93fdd8abf",'objective 无效'))
  const skill = getAgentSkillV1(input.skillId)
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({ scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId })
  if (!input.runAI && !input.aiConfig) fail(new SfProjectCopyText("/source_7b6806e79da5226be5e589f0",'缺少 AI 配置'))
  const runtimeBindingHash = await hashCanonicalValue({ executionBinding: createAgentSkillExecutionBindingV1(skill), modelIdentity: input.runAI ? { provider: 'test-adapter', model: 'injected', transport: 'chat-v1' } : { provider: input.aiConfig?.provider, model: input.aiConfig?.model, transport: 'chat-v1' } })
  const runtimeInputBudget = await openWorldRuntimeInputBudgetV1({
    aiConfig: input.aiConfig, projectId: input.scope.projectId,
    category: `runtime.${input.skillId}`,
    outputReservation: requireFixedBudgetValueV1(skill.maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({ scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId, worldGroupId: boundary.scope.worldGroupId, contract: contract({ objective, boundary, skillId: input.skillId, runtimeBindingHash, inputBudgetTokens: runtimeInputBudget }) })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1 })
  try {
    const assembled = await assembleContext({ locale, projectId: input.scope.projectId, scope: input.scope, worldGroupId: boundary.scope.worldGroupId, productRuntimeSessionId: input.productRuntimeSessionId, sourceKeys: ['openWorldRuntime'], modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model, inputBudgetMaxTokens: runtimeInputBudget })
    if (!assembled.included.includes('openWorldRuntime')) fail(new SfProjectCopyText("/source_14b91e7710607a32b00b2346",'开放世界运行时上下文为空'))
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
    const contextManifest = await createContextManifestFromAssemblyV1({ runId: snapshot.run.id, stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, projectId: input.scope.projectId, worldGroupId: boundary.scope.worldGroupId, declaredSourceKeys: ['openWorldRuntime'], assembled, readerVersion: 'text-open-world-player-view-v1' })
    snapshot = await append(input.scope, snapshot, 'context.assembled', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, manifestHash: contextManifest.manifestHash })
    const prompt = messages(copy, input.skillId, objective, assembled.text)
    const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot,
      stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, contextManifestHash: contextManifest.manifestHash, messages: prompt })
    snapshot = prepared.snapshot
    snapshot = await append(input.scope, snapshot, 'model.requested', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, bindingHash: await hashCanonicalValue({ runtimeBindingHash, manifestHash: contextManifest.manifestHash, messages: prompt }) })
    const result: ChatResult = {}
    let output: string
    try {
      output = input.runAI ? await input.runAI(prompt, input.signal) : await chat(prompt, input.aiConfig!, { category: `runtime.${input.skillId}`, projectId: input.scope.projectId, contextOverflowPolicy: 'reject' }, input.signal, result)
    } catch (error) {
      const unavailable = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      snapshot = unavailable.snapshot
      throw unavailable.report
    }
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
    snapshot = await append(input.scope, snapshot, 'model.responded', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, outputHash: await hashCanonicalValue(output) })
    const draft = parseDraft(input.skillId, output)
    const [state, events, session] = await Promise.all([readProductRuntimeState(input.productRuntimeSessionId), db.productRuntimeEvents.where('sessionId').equals(input.productRuntimeSessionId).toArray(), db.productRuntimeSessions.get(input.productRuntimeSessionId)])
    if (!state.openWorld || !session || session.worldId == null || session.workId == null) fail(new SfProjectCopyText("/source_1c24b9e1e0be125821959e94",'模型返回时开放世界实例已失效'))
    const playable = await verifyProductRuntimeSessionSourceV1({
      scope: { projectId: session.projectId, worldId: session.worldId, workId: session.workId }, session,
    })
    if (playable.runtimeSourceHash !== session.runtimeSourceHash
      || playable.runtimePackage.productType !== 'text-open-world'
      || !playable.runtimePackage.openWorld) fail(new SfProjectCopyText("/source_e5c9bfb768539102655a1459",'模型返回时开放世界冻结运行源已失效'))
    validateOpenWorldExpressionCandidate({ candidate: draft, state: state.openWorld, content: playable.runtimePackage.openWorld, events })
    const body = { version: 1 as const, portable: false as const, runId: snapshot.run.id, ...boundary.scope.runtime, contextManifestHash: contextManifest.manifestHash, ...draft }
    const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, candidateHash: candidate.candidateHash, requiresConfirmation: false })
    const saved = await createAgentRunCheckpointV1({ scope: input.scope, runId: snapshot.run.id, productRuntimeSessionId: input.productRuntimeSessionId, resumePayload: candidate, expectedLastSequence: snapshot.projection.lastSequence })
    return { snapshot: saved.snapshot, candidate }
  } catch (error) {
    const current = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
    if (current.projection.steps[OPEN_WORLD_RUNTIME_STEP_ID_V1]?.status === 'running') snapshot = await append(input.scope, current, 'step.failed', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, attempt: 1, code: input.signal?.aborted ? 'runtime-generation-cancelled' : 'runtime-generation-failed', retryable: false, category: input.signal?.aborted ? 'cancelled' : 'protocol', action: 'fail' })
    if (snapshot.projection.state !== 'failed' && snapshot.projection.state !== 'cancelled') await append(input.scope, snapshot, input.signal?.aborted ? 'run.cancelled' : 'run.failed', input.signal?.aborted ? { reason: 'runtime-generation-cancelled' } : { code: 'runtime-generation-failed', retryable: false })
    throw error
  }
}

function candidateBody(candidate: OpenWorldRuntimeCandidateV1) { const { candidateHash: _candidateHash, ...body } = candidate; return body }
function isCandidate(value: unknown): value is OpenWorldRuntimeCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<OpenWorldRuntimeCandidateV1>
  return row.version === 1 && row.portable === false && typeof row.runId === 'number' && typeof row.productRuntimeSessionId === 'number'
    && typeof row.baseSequence === 'number' && typeof row.stateHash === 'string' && typeof row.visibilityHash === 'string'
    && typeof row.releaseHash === 'string' && typeof row.contextManifestHash === 'string' && typeof row.candidateHash === 'string'
    && (row.kind === 'quest-expression' || row.kind === 'scene-narration')
}

export async function adoptOpenWorldRuntimeCandidateV1(input: { scope: WorkspaceScope; runId: number }): Promise<{ snapshot: AgentRunSnapshotV1; receiptHash: string; candidate: OpenWorldRuntimeCandidateV1 }> {
  input = { ...input, scope: structuredClone(input.scope) }
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved || !isCandidate(saved.resumePayload)) fail(new SfProjectCopyText("/source_908321515be4b418d288d338",'运行缺少可恢复候选'))
  let { snapshot } = saved; const candidate = saved.resumePayload
  if (candidate.runId !== input.runId || await hashCanonicalValue(candidateBody(candidate)) !== candidate.candidateHash) fail(new SfProjectCopyText("/source_e21ca89b43ea9a8a26c07422",'候选哈希或运行绑定不匹配'))
  const adoptionHash = await hashCanonicalValue({ candidateHash: candidate.candidateHash,
    resultingSequence: candidate.baseSequence, resultingStateHash: candidate.stateHash, writeTargets: [] })
  const adoptions = snapshot.events.filter(event => event.type === 'runtime.candidate.adopted'
    && event.generation === snapshot.projection.generation)
  if (adoptions.length && (snapshot.contract.permissions.writeTargets.length !== 0 || adoptions.some(event =>
    event.type !== 'runtime.candidate.adopted' || event.runId !== candidate.runId || event.payload.stepId !== OPEN_WORLD_RUNTIME_STEP_ID_V1
    || event.payload.candidateHash !== candidate.candidateHash || event.payload.adoptionHash !== adoptionHash
    || event.payload.baseSequence !== candidate.baseSequence || event.payload.resultingSequence !== candidate.baseSequence
    || event.payload.commandIds.length !== 0))) fail(new SfProjectCopyText("/source_48ccf2fef0eba4d43c83effe",'已有只读采用证据与冻结候选不匹配'))
  const adopted = adoptions[0]
  if (adopted?.type === 'runtime.candidate.adopted' && snapshot.projection.state === 'completed') return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash ?? fail(new SfProjectCopyText("/source_f49bf860ce9983c518553087",'已采用运行缺少终验回执')) }
  if (!adopted) await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: candidate.productRuntimeSessionId,
    operation: getProjectCopy().text('/source_1d15661c9a9d2d7054e027e3') })
  try { await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope }) }
  catch (error) {
    if (adopted) throw error
    snapshot = await append(input.scope, snapshot, 'candidate.staled', { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash, reason: error instanceof Error ? error.message.slice(0, 1_000) : 'runtime-input-stale' })
    throw Object.assign(error instanceof Error ? error : new SfProjectCopyError("/source_8fc5ae1c0d75d8018c0b0510", '运行时候选已过期'), { snapshot })
  }
  const [state, events, version, session] = await Promise.all([readProductRuntimeState(candidate.productRuntimeSessionId), db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).sortBy('sequence'), readProductRuntimeStateVersion(candidate.productRuntimeSessionId), db.productRuntimeSessions.get(candidate.productRuntimeSessionId)])
  if (!state.openWorld || !session || session.worldId == null || session.workId == null) fail(new SfProjectCopyText("/source_7245d70176f4a1e7ac8817b8",'开放世界实例已失效'))
  const frozen = await verifyFormalRuntimeSourceV1(session, ['text-open-world'])
  if (frozen.packageHash !== session.runtimeSourceHash || !frozen.runtimePackage.openWorld) fail(new SfProjectCopyText("/source_9a250eed59c12ab85ae2b0a4",'开放世界冻结运行源已失效'))
  validateOpenWorldExpressionCandidate({ candidate, state: state.openWorld, content: frozen.runtimePackage.openWorld, events })
  if (!adopted) snapshot = await appendRuntimeCandidateAdoptedV1({ scope: input.scope, runId: snapshot.run.id, expectedLastSequence: snapshot.projection.lastSequence, payload: { stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash, adoptionHash, commandIds: [], baseSequence: candidate.baseSequence, resultingSequence: version.sequence } })
  const finished = await finishOpenWorldReadOnlyAdoptionV1({ scope: input.scope, snapshot, candidate,
    stepId: OPEN_WORLD_RUNTIME_STEP_ID_V1, session, events, frozen, version })
  return { ...finished, candidate }
}

export async function cancelOpenWorldRuntimeRunV1(input: { scope: WorkspaceScope; runId: number; reason?: string }) {
  input = { ...input, scope: structuredClone(input.scope) }
  const snapshot = await readInstanceAgentRunV1(input.scope, input.runId)
  if (['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) return snapshot
  return append(input.scope, snapshot, 'run.cancelled', { reason: input.reason?.trim().slice(0, 1_000) || 'runtime-generation-cancelled' })
}
