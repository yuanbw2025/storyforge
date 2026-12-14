import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { chat, resolveRequestConfig } from '../ai/client'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../ai/model-capacity'
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1, type AgentSkillId } from '../agent/skill-registry'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import { createContextManifestFromAssemblyV1 } from '../agent/run/context-manifest'
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  readInstanceAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  assertOpenWorldEvolutionRuntimeHarnessFreshV1,
  captureOpenWorldEvolutionRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import { db } from '../db/schema'
import { assertTextOpenWorldSessionNewWorkV1 } from './source-admission'
import { assembleContext } from '../registry/assemble-context'
import { readProductRuntimeState, readProductRuntimeStateVersion } from './runtime-api'
import type {
  AIConfig,
  ChatMessage,
  OpenWorldEvolutionPresentationCandidateV1,
  WorkspaceScope,
} from '../types'
import { validateOpenWorldEvolutionPresentationCandidate } from './evolution-runtime'
import { verifyFormalRuntimeSourceV1 } from '../product/runtime-core'
import { finishOpenWorldReadOnlyAdoptionV1 } from './read-only-adoption-recovery'

export const OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1 = 'text-open-world:evolution-runtime-candidate' as const
export const OPEN_WORLD_EVOLUTION_RUNTIME_VERIFIER_SET_V1 = 'text-open-world-evolution-runtime-terminal-v1' as const

export type OpenWorldEvolutionRuntimeSkillIdV1 = Extract<AgentSkillId,
  | 'prose.open-world-turn-briefing'
  | 'prose.open-world-advisor-performance'
  | 'prose.open-world-outcome-narrator'
  | 'prose.open-world-actor-action-suggestion'
>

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

export type OpenWorldEvolutionRuntimeCandidateV1 = CandidateBaseV1
  & OpenWorldEvolutionPresentationCandidateV1

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_f991bff30f12ec802b8786de", `[text-open-world-evolution-harness] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}
function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) }
  catch (error) { if (error instanceof SyntaxError) fail(new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON')); throw error }
}

const KIND_BY_SKILL: Record<OpenWorldEvolutionRuntimeSkillIdV1, OpenWorldEvolutionPresentationCandidateV1['kind']> = {
  'prose.open-world-turn-briefing': 'turn-briefing',
  'prose.open-world-advisor-performance': 'advisor-performance',
  'prose.open-world-outcome-narrator': 'outcome-narration',
  'prose.open-world-actor-action-suggestion': 'actor-action-suggestion',
}

function messages(copy: ReturnType<typeof getProjectCopy>, skillId: OpenWorldEvolutionRuntimeSkillIdV1, objective: string, context: string): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      copy.text('/source_6f057b230fe6a222b5139133'),
      copy.text('/source_4ea362d819ea547ee09ccc1b'),
      copy.text('/source_9056f104bd769152eedfe13d', { p0: KIND_BY_SKILL[skillId] }),
      copy.text('/source_bc20ca5d592d4f1dea1b0eb8'),
    ].join('\n'),
  }, { role: 'user', content: copy.text('/source_d536125c21b5c827c0473e16', { p0: objective.trim(), p1: context }) }]
}

function parseDraft(
  skillId: OpenWorldEvolutionRuntimeSkillIdV1,
  output: string,
): OpenWorldEvolutionPresentationCandidateV1 {
  const source = parseJson(output)
  exact(source, ['kind', 'text', 'evidenceEventSequences', 'assertedFacts'], new SfProjectCopyText("/source_fb1677c294e84fb2694d9dc7",'表现候选'))
  if (source.kind !== KIND_BY_SKILL[skillId] || typeof source.text !== 'string'
    || !source.text.trim() || source.text.trim().length > 20_000
    || !Array.isArray(source.evidenceEventSequences) || !source.evidenceEventSequences.length
    || source.evidenceEventSequences.length > 128 || !Array.isArray(source.assertedFacts)
    || source.assertedFacts.length > 128) fail(new SfProjectCopyText("/source_fd33c59a896efbbc366e8e87",'表现候选结构无效'))
  const evidenceEventSequences = source.evidenceEventSequences.map((value, index) => {
    if (!Number.isInteger(value) || Number(value) < 1) fail(((sfDetailP03)=>new SfProjectCopyText("/source_b5bd044f1e16dabcd20d9f12",`证据序号 ${sfDetailP03} 无效`,{p0:sfDetailP03}))(sfCopyParameter(index)))
    return Number(value)
  })
  if (new Set(evidenceEventSequences).size !== evidenceEventSequences.length) fail(new SfProjectCopyText("/source_030dd5e34571d71c9f6f2e68",'证据序号不得重复'))
  const assertedFacts = source.assertedFacts.map((value, index) => {
    const fact = record(value, ((sfDetailP04)=>new SfProjectCopyText("/source_c6b797a28f821c0d6a7dbd19",`事实 ${sfDetailP04}`,{p0:sfDetailP04}))(sfCopyParameter(index)))
    exact(fact, ['source', 'key', 'value'], ((sfDetailP05)=>new SfProjectCopyText("/source_c6b797a28f821c0d6a7dbd19",`事实 ${sfDetailP05}`,{p0:sfDetailP05}))(sfCopyParameter(index)))
    if (!['resource', 'metric', 'issue-stage', 'ending'].includes(String(fact.source))
      || typeof fact.key !== 'string' || !fact.key.trim()
      || (fact.value !== null && !['string', 'number'].includes(typeof fact.value))) fail(((sfDetailP06)=>new SfProjectCopyText("/source_6f7b31378adaac563d62aa39",`事实 ${sfDetailP06} 无效`,{p0:sfDetailP06}))(sfCopyParameter(index)))
    return {
      source: fact.source as OpenWorldEvolutionPresentationCandidateV1['assertedFacts'][number]['source'],
      key: fact.key.trim(),
      value: fact.value as string | number | null,
    }
  })
  return {
    kind: source.kind,
    text: source.text.trim(),
    evidenceEventSequences,
    assertedFacts,
  } as OpenWorldEvolutionPresentationCandidateV1
}

/** B39：文字开放世界演化运行时输入预算跟随已绑定连接的已证实容量（预留本
 * Skill 输出），不再固定 16k 应用额度。注入 adapter（runAI）沿用缺省；未知/
 * 保守容量不低于原参考，不放大作者上限；请求级装配/准入继续兜底。 */
const OPEN_WORLD_EVOLUTION_RUNTIME_DEFAULT_INPUT_TOKENS_V1 = 16_000

export async function openWorldEvolutionRuntimeInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  if (!input.aiConfig) return OPEN_WORLD_EVOLUTION_RUNTIME_DEFAULT_INPUT_TOKENS_V1
  try {
    const resolved = resolveRequestConfig(input.aiConfig, { category: input.category, projectId: input.projectId }).config
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null) return Math.max(OPEN_WORLD_EVOLUTION_RUNTIME_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考。
  }
  return OPEN_WORLD_EVOLUTION_RUNTIME_DEFAULT_INPUT_TOKENS_V1
}

function contract(input: {
  objective: string
  boundary: Awaited<ReturnType<typeof captureOpenWorldEvolutionRuntimeHarnessBoundaryV1>>
  skillId: OpenWorldEvolutionRuntimeSkillIdV1
  runtimeBindingHash: string
  inputBudgetTokens: number
}) {
  const skill = getAgentSkillV1(input.skillId)
  return {
    version: 1 as const,
    objective: input.objective,
    workflowKind: 'direct-generation' as const,
    scope: input.boundary.scope,
    permissions: { contextSourceKeys: ['textOpenWorldEvolutionRuntime'], writeTargets: [] },
    runtimeBindingHash: input.runtimeBindingHash,
    executionBindings: [{ stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: input.inputBudgetTokens, maxOutputTokens: skill.maxOutputTokens, maxAttemptsPerStep: 1 },
    acceptance: [
      { id: 'runtime.candidate', kind: 'output-present' as const, required: true },
      { id: 'runtime.freshness', kind: 'deterministic-check' as const, required: true },
      { id: 'runtime.read-only', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'runtime.terminal', kind: 'terminal' as const,
      verifier: OPEN_WORLD_EVOLUTION_RUNTIME_VERIFIER_SET_V1,
      criterionIds: ['runtime.candidate', 'runtime.freshness', 'runtime.read-only'],
    }],
    failurePolicy: { onProtocolError: 'fail' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
) {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId: snapshot.run.productRuntimeSessionId ?? fail(new SfProjectCopyText("/source_7173437f081482ff7e708cf5",'运行时事件缺少 Instance owner')),
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

export async function generateOpenWorldEvolutionRuntimeCandidateV1(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  skillId: OpenWorldEvolutionRuntimeSkillIdV1
  objective: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: OpenWorldEvolutionRuntimeCandidateV1 }> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }) }
  const locale = getLang()
  const copy = getProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId,
    operation: copy.text('/source_c19347a987fd97106fc21cd3') })
  const objective = input.objective.trim()
  if (!objective || objective.length > 4_000) fail(new SfProjectCopyText("/source_19cf3e68a4e47ff93fdd8abf",'objective 无效'))
  const skill = getAgentSkillV1(input.skillId)
  const boundary = await captureOpenWorldEvolutionRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  if (!input.runAI && !input.aiConfig) fail(new SfProjectCopyText("/source_7b6806e79da5226be5e589f0",'缺少 AI 配置'))
  const runtimeBindingHash = await hashCanonicalValue({
    executionBinding: createAgentSkillExecutionBindingV1(skill),
    modelIdentity: input.runAI
      ? { provider: 'test-adapter', model: 'injected', transport: 'chat-v1' }
      : { provider: input.aiConfig?.provider, model: input.aiConfig?.model, transport: 'chat-v1' },
  })
  const runtimeInputBudget = await openWorldEvolutionRuntimeInputBudgetV1({
    aiConfig: input.aiConfig, projectId: input.scope.projectId,
    category: `runtime.${input.skillId}`,
    outputReservation: requireFixedBudgetValueV1(skill.maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    worldGroupId: boundary.scope.worldGroupId,
    contract: contract({ objective, boundary, skillId: input.skillId, runtimeBindingHash, inputBudgetTokens: runtimeInputBudget }),
  })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1, attempt: 1 })
  try {
    const assembled = await assembleContext({
      locale,
      projectId: input.scope.projectId,
      scope: input.scope,
      worldGroupId: boundary.scope.worldGroupId,
      productRuntimeSessionId: input.productRuntimeSessionId,
      sourceKeys: ['textOpenWorldEvolutionRuntime'],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider,
      model: input.aiConfig?.model,
      inputBudgetMaxTokens: runtimeInputBudget,
    })
    if (!assembled.included.includes('textOpenWorldEvolutionRuntime')) fail(new SfProjectCopyText("/source_28f520ab1dc3ed07c163e127",'文字开放世界内部状态演化运行时上下文为空'))
    await assertOpenWorldEvolutionRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id,
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      attempt: 1,
      projectId: input.scope.projectId,
      worldGroupId: boundary.scope.worldGroupId,
      declaredSourceKeys: ['textOpenWorldEvolutionRuntime'],
      assembled,
      readerVersion: 'text-open-world-evolution-context-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      attempt: 1,
      manifestHash: manifest.manifestHash,
    })
    const prompt = messages(copy, input.skillId, objective, assembled.text)
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      attempt: 1,
      bindingHash: await hashCanonicalValue({ runtimeBindingHash, manifestHash: manifest.manifestHash, messages: prompt }),
    })
    const output = input.runAI
      ? await input.runAI(prompt, input.signal)
      : await chat(prompt, input.aiConfig!, {
          category: `runtime.${input.skillId}`,
          projectId: input.scope.projectId,
          contextOverflowPolicy: 'reject',
        }, input.signal)
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      attempt: 1,
      outputHash: await hashCanonicalValue(output),
    })
    const draft = parseDraft(input.skillId, output)
    const [state, events] = await Promise.all([
      readProductRuntimeState(input.productRuntimeSessionId),
      db.productRuntimeEvents.where('sessionId').equals(input.productRuntimeSessionId).toArray(),
    ])
    if (!state.openWorldEvolution) fail(new SfProjectCopyText("/source_66e9b95ea007b5f42bdf5cd8",'模型返回时开放世界状态演化实例已失效'))
    validateOpenWorldEvolutionPresentationCandidate({ candidate: draft, state: state.openWorldEvolution, events })
    const body = {
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      ...boundary.scope.runtime,
      contextManifestHash: manifest.manifestHash,
      ...draft,
    }
    const candidate = { ...body, candidateHash: await hashCanonicalValue(body) }
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      attempt: 1,
      candidateHash: candidate.candidateHash,
      requiresConfirmation: false,
    })
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    return { snapshot: saved.snapshot, candidate }
  } catch (error) {
    const current = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
    if (current.projection.steps[OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1]?.status === 'running') {
      snapshot = await append(input.scope, current, 'step.failed', {
        stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
        attempt: 1,
        code: input.signal?.aborted ? 'runtime-generation-cancelled' : 'runtime-generation-failed',
        retryable: false,
        category: input.signal?.aborted ? 'cancelled' : 'protocol',
        action: 'fail',
      })
    }
    if (snapshot.projection.state !== 'failed' && snapshot.projection.state !== 'cancelled') {
      await append(input.scope, snapshot, input.signal?.aborted ? 'run.cancelled' : 'run.failed',
        input.signal?.aborted ? { reason: 'runtime-generation-cancelled' } : { code: 'runtime-generation-failed', retryable: false })
    }
    throw error
  }
}

function candidateBody(candidate: OpenWorldEvolutionRuntimeCandidateV1) {
  const { candidateHash: _candidateHash, ...body } = candidate
  return body
}

function isCandidate(value: unknown): value is OpenWorldEvolutionRuntimeCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<OpenWorldEvolutionRuntimeCandidateV1>
  return row.version === 1 && row.portable === false && typeof row.runId === 'number'
    && typeof row.productRuntimeSessionId === 'number' && typeof row.baseSequence === 'number'
    && typeof row.stateHash === 'string' && typeof row.visibilityHash === 'string'
    && typeof row.releaseHash === 'string' && typeof row.contextManifestHash === 'string'
    && typeof row.candidateHash === 'string'
    && ['turn-briefing', 'advisor-performance', 'outcome-narration', 'actor-action-suggestion'].includes(String(row.kind))
}

export async function adoptOpenWorldEvolutionRuntimeCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
}): Promise<{
  snapshot: AgentRunSnapshotV1
  receiptHash: string
  candidate: OpenWorldEvolutionRuntimeCandidateV1
}> {
  input = { ...input, scope: structuredClone(input.scope) }
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved || !isCandidate(saved.resumePayload)) fail(new SfProjectCopyText("/source_908321515be4b418d288d338",'运行缺少可恢复候选'))
  let { snapshot } = saved
  const candidate = saved.resumePayload
  if (candidate.runId !== input.runId || await hashCanonicalValue(candidateBody(candidate)) !== candidate.candidateHash) {
    fail(new SfProjectCopyText("/source_e21ca89b43ea9a8a26c07422",'候选哈希或运行绑定不匹配'))
  }
  const adoptionHash = await hashCanonicalValue({ candidateHash: candidate.candidateHash,
    resultingSequence: candidate.baseSequence, resultingStateHash: candidate.stateHash, writeTargets: [] })
  const adoptions = snapshot.events.filter(event => event.type === 'runtime.candidate.adopted'
    && event.generation === snapshot.projection.generation)
  if (adoptions.length && (snapshot.contract.permissions.writeTargets.length !== 0 || adoptions.some(event =>
    event.type !== 'runtime.candidate.adopted' || event.runId !== candidate.runId || event.payload.stepId !== OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1
    || event.payload.candidateHash !== candidate.candidateHash || event.payload.adoptionHash !== adoptionHash
    || event.payload.baseSequence !== candidate.baseSequence || event.payload.resultingSequence !== candidate.baseSequence
    || event.payload.commandIds.length !== 0))) fail(new SfProjectCopyText("/source_48ccf2fef0eba4d43c83effe",'已有只读采用证据与冻结候选不匹配'))
  const adopted = adoptions[0]
  if (adopted?.type === 'runtime.candidate.adopted' && snapshot.projection.state === 'completed') {
    return { snapshot, candidate, receiptHash: snapshot.projection.terminalReceiptHash ?? fail(new SfProjectCopyText("/source_f49bf860ce9983c518553087",'已采用运行缺少终验回执')) }
  }
  if (!adopted) await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: candidate.productRuntimeSessionId,
    operation: getProjectCopy().text('/source_84db1878ba20981e0055d48b') })
  try {
    await assertOpenWorldEvolutionRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
  } catch (error) {
    if (adopted) throw error
    snapshot = await append(input.scope, snapshot, 'candidate.staled', {
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      reason: error instanceof Error ? error.message.slice(0, 1_000) : 'runtime-input-stale',
    })
    throw Object.assign(error instanceof Error ? error : new SfProjectCopyError("/source_8fc5ae1c0d75d8018c0b0510", '运行时候选已过期'), { snapshot })
  }
  const [state, events, version, session] = await Promise.all([
    readProductRuntimeState(candidate.productRuntimeSessionId),
    db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).sortBy('sequence'),
    readProductRuntimeStateVersion(candidate.productRuntimeSessionId),
    db.productRuntimeSessions.get(candidate.productRuntimeSessionId),
  ])
  if (!state.openWorldEvolution || !session) fail(new SfProjectCopyText("/source_a4b1190281a02bc14022efd9",'开放世界状态演化实例已失效'))
  const frozen = await verifyFormalRuntimeSourceV1(session, ['text-open-world'])
  validateOpenWorldEvolutionPresentationCandidate({ candidate, state: state.openWorldEvolution, events })
  if (!adopted) snapshot = await appendRuntimeCandidateAdoptedV1({
    scope: input.scope,
    runId: snapshot.run.id,
    expectedLastSequence: snapshot.projection.lastSequence,
    payload: {
      stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1,
      candidateHash: candidate.candidateHash,
      adoptionHash,
      commandIds: [],
      baseSequence: candidate.baseSequence,
      resultingSequence: version.sequence,
    },
  })
  const finished = await finishOpenWorldReadOnlyAdoptionV1({ scope: input.scope, snapshot, candidate,
    stepId: OPEN_WORLD_EVOLUTION_RUNTIME_STEP_ID_V1, session, events, frozen, version })
  return { ...finished, candidate }
}

export async function cancelOpenWorldEvolutionRuntimeRunV1(input: {
  scope: WorkspaceScope
  runId: number
  reason?: string
}) {
  input = { ...input, scope: structuredClone(input.scope) }
  const snapshot = await readInstanceAgentRunV1(input.scope, input.runId)
  if (['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) return snapshot
  return append(input.scope, snapshot, 'run.cancelled', {
    reason: input.reason?.trim().slice(0, 1_000) || 'runtime-generation-cancelled',
  })
}
