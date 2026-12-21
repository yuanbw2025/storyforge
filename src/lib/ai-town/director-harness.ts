import { getLang, type LangCode } from '../../i18n'
import { prepareProjectCopyLocale } from '../../i18n/project-copy'
import { formatProjectCopyText as formatTownText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { ModelDispatchGuardRejectedV1, modelDispatchWasCancelledV1 } from '../ai/codex-transport'
import { evidencedInputBudgetV1, prepareModelCapacityV1 } from '../ai/model-capacity'
import { createAgentSkillExecutionBindingV1 } from '../agent/execution-binding'
import { getAgentSkillV1 } from '../agent/skill-registry'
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
  assertAiTownDirectorRuntimeHarnessFreshV1,
  captureAiTownDirectorRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { db } from '../db/schema'
import { recordAgentRunArtifactV1 } from '../memory/artifact-store'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { assembleContext } from '../registry/assemble-context'
import type {
  AIConfig,
  AiTownMajorChangeKindV1,
  ChatMessage,
  ProductRuntimeEvent,
  WorkspaceScope,
} from '../types'
import { readProductRuntimeState, readProductRuntimeStateVersion } from './runtime-api'
import { proposeAiTownMajorChangeV1, resolveAiTownEventSeedV1, type AiTownCommitAuthorityV1 } from './runtime-commands'
import { aiTownMajorChangeEligibilityV1, availableAiTownEventSeedsV1 } from './runtime'

export const AI_TOWN_DIRECTOR_STEP_ID_V1 = 'ai-town:director-candidate' as const
export const AI_TOWN_DIRECTOR_VERIFIER_SET_V1 = 'ai-town-director-terminal-v1' as const

interface AiTownDirectorCandidateBaseV1 {
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  contextManifestHash: string
  commandId: string
  candidateHash: string
  rationale: string
  summary: string
}

export interface AiTownDirectorEventCandidateV1 extends AiTownDirectorCandidateBaseV1 {
  kind: 'ai-town-director-event-candidate'
  seedKey: string
}

export interface AiTownDirectorMajorChangeCandidateV1 extends AiTownDirectorCandidateBaseV1 {
  kind: 'ai-town-director-major-change-candidate'
  majorChange: {
    kind: AiTownMajorChangeKindV1
    title: string
    residentKeys: string[]
  }
}

export type AiTownDirectorCandidateV1 = AiTownDirectorEventCandidateV1 | AiTownDirectorMajorChangeCandidateV1

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_30d6e7da08fe912d4506612e", `[ai-town-director] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, expected: readonly string[], label: string | SfProjectCopyFragment): void {
  const keys = Object.keys(value)
  if (keys.length !== expected.length || keys.some(key => !expected.includes(key))) fail(((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
}
function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > maximum) fail(((sfDetailP03)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP03}无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value.trim()
}
function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  const result = text(value, label, 160)
  if (!/^[a-zA-Z0-9._:-]+$/.test(result)) fail(((sfDetailP04)=>new SfProjectCopyText("/source_9032db5229ca64e2495eeb1b",`${sfDetailP04}不是稳定 key`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return result
}
function stableKeys(value: unknown, label: string | SfProjectCopyFragment): string[] {
  if (!Array.isArray(value) || value.length > 8) fail(((sfDetailP05)=>new SfProjectCopyText("/source_a7b64c3ef768d5465e87b3da",`${sfDetailP05}必须是有界数组`,{p0:sfDetailP05}))(sfCopyParameter(label)))
  const result = value.map((item, index) => stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)])))
  if (new Set(result).size !== result.length) fail(((sfDetailP06)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP06}不得重复`,{p0:sfDetailP06}))(sfCopyParameter(label)))
  return result
}
function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  // Some otherwise schema-compliant OpenAI-compatible providers wrap their
  // single JSON root in a json code fence. Treat that wrapper as transport
  // noise only when it encloses the entire response; explanatory prose,
  // multiple roots and partially fenced output still fail closed below.
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) }
  catch (error) { if (error instanceof SyntaxError) fail(new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON')); throw error }
}

type DirectorDraft =
  | { kind: 'ai-town-director-event-candidate'; seedKey: string; summary: string; rationale: string }
  | { kind: 'ai-town-director-major-change-candidate'; majorChange: AiTownDirectorMajorChangeCandidateV1['majorChange']; summary: string; rationale: string }

function parseDraft(output: string): DirectorDraft {
  const row = parseJson(output)
  exact(row, ['kind', 'decision', 'seedKey', 'majorChange', 'summary', 'rationale'], new SfProjectCopyText("/source_81f7ce9e0b4c6b9b3bae4015",'小镇导演输出'))
  if (row.kind !== 'ai-town-director') fail(new SfProjectCopyText("/source_654bccab7bc0333a8674a8e2",'kind 无效'))
  const summary = text(row.summary, 'summary', 4_000)
  const rationale = text(row.rationale, 'rationale', 2_000)
  if (row.decision === 'event') {
    if (row.majorChange !== null) fail(new SfProjectCopyText("/source_6a988b393507ba432474bcd0",'事件决策不得携带重大变化'))
    return { kind: 'ai-town-director-event-candidate', seedKey: stableKey(row.seedKey, 'seedKey'), summary, rationale }
  }
  if (row.decision !== 'major-change' || row.seedKey !== null) fail(new SfProjectCopyText("/source_c606b6657c242067d7aea59e",'decision 无效'))
  const major = record(row.majorChange, 'majorChange')
  exact(major, ['kind', 'title', 'residentKeys'], 'majorChange')
  return {
    kind: 'ai-town-director-major-change-candidate',
    majorChange: {
      kind: stableKey(major.kind, 'majorChange.kind') as AiTownMajorChangeKindV1,
      title: text(major.title, 'majorChange.title', 200),
      residentKeys: stableKeys(major.residentKeys, 'majorChange.residentKeys'),
    },
    summary,
    rationale,
  }
}

function modelMessages(objective: string, context: string, locale?: LangCode): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      formatTownText(locale, "/source_b219a57aa0be7c813b041e6a", '你是 StoryForge 受治理的后日谈 AI 小镇导演。'),
      formatTownText(locale, "/source_81e60535787f35f51c3c1ef8", '优先从上下文中标记为“可触发”的事件 seed 选择一个，让居民的日常、关系和生活线自然生长。'),
      formatTownText(locale, "/source_8f36293097df227dfb7fee1b", '只有当前事件闭集无法表达且确有长期结构性必要时，才能提出重大变化候选；候选不会自动生效。'),
      formatTownText(locale, "/source_d60eeee7c8c4063a10ccaa13", '不得创造新地点、新角色、新世界事实或未授权的剧烈转折，不得泄露任何私密信息。'),
      formatTownText(locale, "/source_ef0cb29493ceb62db013bff5", '只输出严格 JSON，不要 Markdown、解释或额外字段。'),
      formatTownText(locale, "/source_9e3bd02ef466b5a1a8cb7c8a", '事件格式：{"kind":"ai-town-director","decision":"event","seedKey":"...","majorChange":null,"summary":"...","rationale":"..."}'),
      formatTownText(locale, "/source_cddf35401024475a23327d19", '重大变化格式：{"kind":"ai-town-director","decision":"major-change","seedKey":null,"majorChange":{"kind":"...","title":"...","residentKeys":["..."]},"summary":"...","rationale":"..."}'),
    ].join('\n'),
  }, { role: 'user', content: ((sfTownP0: string, sfTownP1: string) => formatTownText(locale, "/source_d536125c21b5c827c0473e16", `【目标】${sfTownP0}\n\n${sfTownP1}`, {p0: sfTownP0, p1: sfTownP1}))(`${(objective)}`, `${(context)}`) }]
}

/** B37：AI 小镇导演输入预算跟随已绑定连接的已证实容量（预留本 Skill 输出），
 * 不再固定 20k 应用额度。注入 adapter（runAI）沿用缺省；未知/保守容量不低
 * 于原参考，不放大作者上限；请求级装配/准入继续兜底。 */
const AI_TOWN_DIRECTOR_DEFAULT_INPUT_TOKENS_V1 = 20_000

export async function aiTownDirectorInputBudgetV1(input: {
  aiConfig?: AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  if (!input.aiConfig) return AI_TOWN_DIRECTOR_DEFAULT_INPUT_TOKENS_V1
  try {
    const resolved = resolveRequestConfig(input.aiConfig, { category: input.category, projectId: input.projectId }).config
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null) return Math.max(AI_TOWN_DIRECTOR_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考。
  }
  return AI_TOWN_DIRECTOR_DEFAULT_INPUT_TOKENS_V1
}

function contract(input: {
  locale: LangCode
  objective: string
  boundary: Awaited<ReturnType<typeof captureAiTownDirectorRuntimeHarnessBoundaryV1>>
  runtimeBindingHash: string
  inputBudgetTokens: number
}) {
  const skill = getAgentSkillV1('prose.ai-town-director')
  return {
    version: 1 as const,
    objective: input.objective,
    workflowKind: 'direct-generation' as const,
    scope: input.boundary.scope,
    permissions: { contextSourceKeys: ['aiTownDirectorRuntime'], writeTargets: [] },
    runtimeBindingHash: input.runtimeBindingHash,
    executionBindings: [{ stepId: AI_TOWN_DIRECTOR_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill), ...(input.locale === 'zh-CN' ? {} : { instructionLocale: input.locale }) }],
    budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: input.inputBudgetTokens, maxOutputTokens: skill.maxOutputTokens, maxAttemptsPerStep: 1 },
    acceptance: [
      { id: 'runtime.candidate', kind: 'output-present' as const, required: true },
      { id: 'runtime.freshness', kind: 'deterministic-check' as const, required: true },
      { id: 'runtime.adoption', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'runtime.terminal', kind: 'terminal' as const,
      verifier: AI_TOWN_DIRECTOR_VERIFIER_SET_V1,
      criterionIds: ['runtime.candidate', 'runtime.freshness', 'runtime.adoption'],
    }],
    failurePolicy: { onProtocolError: 'fail' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

async function append(scope: WorkspaceScope, snapshot: AgentRunSnapshotV1, type: Parameters<typeof appendAgentRunEventV1>[0]['type'], payload: unknown,
  assertCommitAuthority?: () => Promise<void>) {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId: snapshot.run.productRuntimeSessionId ?? fail(new SfProjectCopyText("/source_ef95198b51d6268f081c91cf",'导演运行缺少 Instance owner')),
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
    assertCommitAuthority,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

async function verifiedTown(input: { scope: WorkspaceScope; productRuntimeSessionId: number }) {
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.kind !== 'ai-town' || session.worldId == null || session.workId == null) fail(new SfProjectCopyText("/source_ba2eb74b86cfdf339edb0320",'AI 小镇实例已失效'))
  const verified = await verifyProductRuntimeSessionSourceV1({ scope: input.scope, session })
  if (verified.runtimePackage.productType !== 'ai-town' || !verified.runtimePackage.town
    || verified.runtimeSourceHash !== session.runtimeSourceHash) fail(new SfProjectCopyText("/source_e7ade7b44b11378b1f1366a1",'AI 小镇冻结运行源已失效'))
  const state = await readProductRuntimeState(input.productRuntimeSessionId)
  if (!state.town) fail(new SfProjectCopyText("/source_fb617a4fb0631d91c596fc5a",'AI 小镇状态已失效'))
  return { session, state, town: state.town }
}

export async function generateAiTownDirectorCandidateV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  objective?: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  authority?: { expectedSaveHead: { sequence: number; stateHash: string }; assertDispatch: (actual: AIConfig) => Promise<void> }
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: AiTownDirectorCandidateV1 }> {
  const locale = input.locale ?? getLang()
  const suppliedObjective = input.objective?.trim()
  await prepareProjectCopyLocale(locale)
  const objective = text(suppliedObjective || formatTownText(locale, "/source_1155aebfe568706dcbbeba51", '在不破坏日常节奏的前提下，让当前小镇自然向前发展一步。'), 'objective', 4_000)
  const skill = getAgentSkillV1('prose.ai-town-director')
  const boundary = await captureAiTownDirectorRuntimeHarnessBoundaryV1(input)
  if (input.authority && (input.authority.expectedSaveHead.sequence !== boundary.scope.runtime.baseSequence ||
    input.authority.expectedSaveHead.stateHash !== boundary.scope.runtime.stateHash || input.runAI)) fail(new SfProjectCopyText('/source_de4b7497319532804ec0ab51', '原小镇存档或受控模型配置已变化'))
  const initial = await verifiedTown(input)
  const hasAvailableEvent = availableAiTownEventSeedsV1(initial.town.content, initial.town)
    .some(item => item.available)
  if (!hasAvailableEvent && !aiTownMajorChangeEligibilityV1(initial.town).eligible) {
    fail(new SfProjectCopyText("/source_44542f09cc319e030627397d",'当前没有可触发事件，重大变化提案门槛也尚未满足'))
  }
  if (!input.runAI && !input.aiConfig) fail(new SfProjectCopyText("/source_7b6806e79da5226be5e589f0",'缺少 AI 配置'))
  const runtimeBindingHash = await hashCanonicalValue({
    executionBinding: createAgentSkillExecutionBindingV1(skill),
    ...(locale === 'zh-CN' ? {} : { instructionLocale: locale, instructionTemplate: modelMessages('', '', locale) }),
    modelIdentity: input.runAI
      ? { provider: 'test-adapter', model: 'injected', transport: 'chat-v1' }
      : { provider: input.aiConfig?.provider, model: input.aiConfig?.model, transport: 'chat-v1' },
  })
  const directorInputBudget = await aiTownDirectorInputBudgetV1({
    aiConfig: input.aiConfig, projectId: input.scope.projectId,
    category: 'runtime.prose.ai-town-director',
    outputReservation: requireFixedBudgetValueV1(getAgentSkillV1('prose.ai-town-director').maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    worldGroupId: boundary.scope.worldGroupId,
    contract: contract({ locale, objective, boundary, runtimeBindingHash, inputBudgetTokens: directorInputBudget }),
  })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: AI_TOWN_DIRECTOR_STEP_ID_V1 })
  snapshot = await append(input.scope, snapshot, 'step.started', { stepId: AI_TOWN_DIRECTOR_STEP_ID_V1, attempt: 1 })
  const meta = { category: 'runtime.prose.ai-town-director' as const, projectId: input.scope.projectId, contextOverflowPolicy: 'reject' as const }
  const route = input.authority && input.aiConfig ? resolveRequestConfig(input.aiConfig, meta) : undefined
  const dispatch: ChatResult | undefined = route && input.authority ? { beforeModelDispatch: async () => {
    await assertAiTownDirectorRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
    await input.authority!.assertDispatch(route.config)
  } } : undefined
  try {
    const assembled = await assembleContext({
      locale,
      projectId: input.scope.projectId,
      scope: input.scope,
      worldGroupId: boundary.scope.worldGroupId,
      productRuntimeSessionId: input.productRuntimeSessionId,
      sourceKeys: ['aiTownDirectorRuntime'],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider,
      model: input.aiConfig?.model,
      inputBudgetMaxTokens: directorInputBudget,
    })
    if (!assembled.included.includes('aiTownDirectorRuntime')) fail(new SfProjectCopyText("/source_1bc02a91c983104d22fd0a78",'AI 小镇导演上下文为空'))
    await assertAiTownDirectorRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id,
      stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
      attempt: 1,
      projectId: input.scope.projectId,
      worldGroupId: boundary.scope.worldGroupId,
      declaredSourceKeys: ['aiTownDirectorRuntime'],
      assembled,
      readerVersion: 'ai-town-director-runtime-view-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
      attempt: 1,
      manifestHash: manifest.manifestHash,
    })
    const prompt = modelMessages(objective, assembled.text, locale)
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
      attempt: 1,
      bindingHash: await hashCanonicalValue({ runtimeBindingHash, manifestHash: manifest.manifestHash, messages: prompt }),
    })
    const output = input.runAI
      ? await input.runAI(prompt, input.signal)
      : await chat(prompt, input.aiConfig!, meta, input.signal, dispatch, undefined, route)
    snapshot = (await recordAgentRunArtifactV1({ scope: input.scope, runId: snapshot.run.id, productRuntimeSessionId: input.productRuntimeSessionId,
      artifactKind: 'raw-response', content: output, stepId: AI_TOWN_DIRECTOR_STEP_ID_V1, attempt: 1,
      expectedLastSequence: snapshot.projection.lastSequence })).snapshot
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
      attempt: 1,
      outputHash: await hashCanonicalValue(output),
    })
    const draft = parseDraft(output)
    const verified = await verifiedTown(input)
    if (draft.kind === 'ai-town-director-event-candidate') {
      const available = availableAiTownEventSeedsV1(verified.town.content, verified.town)
        .some(item => item.seed.key === draft.seedKey && item.available)
      if (!available) fail(new SfProjectCopyText("/source_b2cb01a15da40a8d1fcfa5ac",'模型选择了不存在或当前不可触发的事件'))
    } else {
      const eligibility = aiTownMajorChangeEligibilityV1(verified.town, locale)
      if (!eligibility.eligible) fail(eligibility.reason ?? formatTownText(locale, "/source_409a5bc2cfc24dfa22bd7648", '重大变化尚未达到提案门槛'))
      if (!verified.town.content.safety.majorChangeKinds.includes(draft.majorChange.kind)) fail(new SfProjectCopyText("/source_96fc81db344ae777af9b9374",'重大变化类型未获 Brief 授权'))
      if (draft.majorChange.residentKeys.some(key => !verified.town.residents[key]
        || verified.town.residents[key].residencyStatus !== 'resident')) fail(new SfProjectCopyText("/source_eb59f8a0b7a23fb9506d8b03",'重大变化居民范围无效'))
    }
    const common = {
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      ...boundary.scope.runtime,
      contextManifestHash: manifest.manifestHash,
      commandId: `harness:${snapshot.run.id}:ai-town-director`,
    }
    const body = { ...common, ...draft }
    const candidate = { ...body, candidateHash: await hashCanonicalValue(body) } as AiTownDirectorCandidateV1
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
      attempt: 1,
      candidateHash: candidate.candidateHash,
      requiresConfirmation: candidate.kind === 'ai-town-director-major-change-candidate',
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
    if (['completed', 'failed', 'cancelled'].includes(current.projection.state)) throw error
    const requested = current.events.some(event => event.type === 'model.requested')
    const retained = current.events.some(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response')
    if (input.authority && current.projection.state === 'running' && requested && !retained &&
      !(error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(dispatch))) {
      await append(input.scope, current, 'run.paused', { reason: 'ai-town-director-model-outcome-unknown', recoverable: false })
      throw error
    }
    snapshot = current
    if (current.projection.steps[AI_TOWN_DIRECTOR_STEP_ID_V1]?.status === 'running') {
      snapshot = await append(input.scope, current, 'step.failed', {
        stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
        attempt: 1,
        code: input.signal?.aborted ? 'ai-town-director-cancelled' : 'ai-town-director-failed',
        retryable: false,
        category: input.signal?.aborted ? 'cancelled' : 'protocol',
        action: 'fail',
      })
    }
    if (snapshot.projection.state !== 'failed' && snapshot.projection.state !== 'cancelled') {
      await append(input.scope, snapshot, input.signal?.aborted ? 'run.cancelled' : 'run.failed', input.signal?.aborted
        ? { reason: 'ai-town-director-cancelled' }
        : { code: 'ai-town-director-failed', retryable: false })
    }
    throw error
  }
}

function candidateBody(candidate: AiTownDirectorCandidateV1) {
  const { candidateHash: _candidateHash, ...body } = candidate
  return body
}

function isCandidate(value: unknown): value is AiTownDirectorCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<AiTownDirectorCandidateV1>
  return row.version === 1 && row.portable === false && typeof row.runId === 'number'
    && typeof row.productRuntimeSessionId === 'number' && typeof row.baseSequence === 'number'
    && typeof row.stateHash === 'string' && typeof row.visibilityHash === 'string'
    && typeof row.releaseHash === 'string' && typeof row.contextManifestHash === 'string'
    && typeof row.commandId === 'string' && typeof row.candidateHash === 'string'
    && (row.kind === 'ai-town-director-event-candidate' || row.kind === 'ai-town-director-major-change-candidate')
}

export async function readAiTownDirectorCandidateV1(scope: WorkspaceScope, runId: number) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(scope, runId, { owner: 'instance' })
  if (!saved || !isCandidate(saved.resumePayload)) fail(new SfProjectCopyText("/source_269a00973a9f1963b6ebfd1e",'运行缺少可恢复小镇导演候选'))
  const candidate = saved.resumePayload
  const frozen = saved.snapshot.contract.scope.runtime
  if (!frozen || candidate.runId !== runId || candidate.productRuntimeSessionId !== saved.snapshot.run.productRuntimeSessionId ||
    candidate.productRuntimeSessionId !== frozen.productRuntimeSessionId || candidate.baseSequence !== frozen.baseSequence ||
    candidate.stateHash !== frozen.stateHash || candidate.visibilityHash !== frozen.visibilityHash || candidate.releaseHash !== frozen.releaseHash ||
    await hashCanonicalValue(candidateBody(candidate)) !== candidate.candidateHash) fail(new SfProjectCopyText("/source_e21ca89b43ea9a8a26c07422",'候选哈希或运行绑定不匹配'))
  return { snapshot: saved.snapshot, candidate }
}

export async function adoptAiTownDirectorCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  authority?: { candidateHash: string; lastSequence: number; assertWorkspace: () => Promise<void>; assertEvent: AiTownCommitAuthorityV1 }
  onDurableBoundary?: (eventType: string, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; event: ProductRuntimeEvent; receiptHash: string; candidate: AiTownDirectorCandidateV1 }> {
  const loaded = await readAiTownDirectorCandidateV1(input.scope, input.runId)
  let { snapshot } = loaded
  const { candidate } = loaded
  if (input.authority) {
    if (input.authority.candidateHash !== candidate.candidateHash || input.authority.lastSequence !== snapshot.projection.lastSequence) {
      fail(new SfProjectCopyText('/source_91a1102505b268c390f0ed06', '原小镇导演候选或审批位置已变化'))
    }
    await input.authority.assertWorkspace()
  }
  let adopted = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
  if (adopted?.type === 'runtime.candidate.adopted' && snapshot.projection.state === 'completed') {
    const event = (await db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).toArray())
      .find(item => item.commandId === candidate.commandId) ?? fail(new SfProjectCopyText("/source_dce23cbab15a7633f02ebe3e",'已采用导演候选缺少运行事件'))
    return { snapshot, event, candidate, receiptHash: snapshot.projection.terminalReceiptHash ?? fail(new SfProjectCopyText("/source_f49bf860ce9983c518553087",'已采用运行缺少终验回执')) }
  }
  const prior = (await db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).toArray())
    .find(item => item.commandId === candidate.commandId) ?? null
  if (!adopted && !prior) {
    if (!['running', 'awaiting_confirmation'].includes(snapshot.projection.state)) fail(new SfProjectCopyText('/source_2e5c4e482c70ddaabd773d78', '原导演候选已结束'))
    try { await assertAiTownDirectorRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope }) }
    catch (error) {
      snapshot = await append(input.scope, snapshot, 'candidate.staled', {
        stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        reason: error instanceof Error ? error.message.slice(0, 1_000) : 'runtime-input-stale',
      })
      throw Object.assign(error instanceof Error ? error : new SfProjectCopyError("/source_d060153816b5b125aa58dfa0", '小镇导演候选已过期'), { snapshot })
    }
  }
  const event = prior ?? (candidate.kind === 'ai-town-director-event-candidate'
    ? await resolveAiTownEventSeedV1({
        sessionId: candidate.productRuntimeSessionId,
        commandId: candidate.commandId,
        baseSequence: candidate.baseSequence,
        baseStateHash: candidate.stateHash,
        seedKey: candidate.seedKey,
      }, input.authority?.assertEvent)
    : await proposeAiTownMajorChangeV1({
        sessionId: candidate.productRuntimeSessionId,
        commandId: candidate.commandId,
        baseSequence: candidate.baseSequence,
        baseStateHash: candidate.stateHash,
        candidateKey: `town.major.harness.${candidate.runId}`,
        kind: candidate.majorChange.kind,
        title: candidate.majorChange.title,
        summary: candidate.summary,
        residentKeys: candidate.majorChange.residentKeys,
      }, input.authority?.assertEvent))
  let version = await readProductRuntimeStateVersion(candidate.productRuntimeSessionId)
  if (adopted?.type === 'runtime.candidate.adopted') {
    if (adopted.payload.candidateHash !== candidate.candidateHash
      || adopted.payload.baseSequence !== candidate.baseSequence
      || adopted.payload.resultingSequence !== version.sequence
      || adopted.payload.commandIds.join('\u0000') !== candidate.commandId) {
      fail(new SfProjectCopyText("/source_0323ddc8f32d647aaeb45953",'已采用导演候选的 SIM 终态或运行绑定已变化'))
    }
    const expectedAdoptionHash = await hashCanonicalValue({
      candidateHash: candidate.candidateHash,
      commandId: candidate.commandId,
      eventId: event.id ?? null,
      resultingSequence: version.sequence,
      resultingStateHash: version.stateHash,
    })
    if (expectedAdoptionHash !== adopted.payload.adoptionHash) fail(new SfProjectCopyText("/source_127a26a1c0c5af26df8018b5",'已采用导演候选的采用证据不匹配'))
  } else {
    if (event.sequence !== candidate.baseSequence + 1 || version.sequence !== event.sequence) {
      fail(new SfProjectCopyText("/source_cb439ec337629afaf5e16678",'导演运行事件提交后 SIM 已继续推进，拒绝把后续状态并入本次采用回执'))
    }
    const adoptionHash = await hashCanonicalValue({
      candidateHash: candidate.candidateHash,
      commandId: candidate.commandId,
      eventId: event.id ?? null,
      resultingSequence: version.sequence,
      resultingStateHash: version.stateHash,
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
        candidateHash: candidate.candidateHash,
        adoptionHash,
        commandIds: [candidate.commandId],
        baseSequence: candidate.baseSequence,
        resultingSequence: version.sequence,
      },
    })
    const persisted = snapshot.events[snapshot.events.length - 1]
    if (persisted?.type !== 'runtime.candidate.adopted') fail(new SfProjectCopyText("/source_e25b6e6008cb1b399de031c0",'小镇导演采用事件持久化失败'))
    adopted = persisted
    await input.onDurableBoundary?.('runtime.candidate.adopted', snapshot)
  }
  if (adopted?.type !== 'runtime.candidate.adopted') fail(new SfProjectCopyText("/source_fc45cf53db956ec1d44c5e75",'小镇导演采用事件缺失'))
  if (!snapshot.events.some(item => item.type === 'step.succeeded' && item.payload.stepId === AI_TOWN_DIRECTOR_STEP_ID_V1)) {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: AI_TOWN_DIRECTOR_STEP_ID_V1,
      attempt: 1,
      outputHash: adopted.payload.adoptionHash,
    })
  }
  if (!snapshot.events.some(item => item.type === 'verification.started')) {
    snapshot = await append(input.scope, snapshot, 'verification.started', { verifierSetVersion: AI_TOWN_DIRECTOR_VERIFIER_SET_V1 })
  }
  version = await readProductRuntimeStateVersion(candidate.productRuntimeSessionId)
  if (version.sequence !== adopted.payload.resultingSequence) fail(new SfProjectCopyText("/source_34e5df679e601f197a08d7cd",'导演候选采用后 SIM 已继续推进，拒绝签发过期回执'))
  const receipt = await createVerificationReceiptV1({
    version: 1,
    runId: snapshot.run.id,
    generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash,
    contextManifestHashes: [candidate.contextManifestHash],
    candidateHashes: [candidate.candidateHash],
    adoptionEventIds: event.id == null ? [] : [event.id],
    postStateHash: version.stateHash,
    verifierSetVersion: AI_TOWN_DIRECTOR_VERIFIER_SET_V1,
    criteria: [
      { id: 'runtime.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'runtime.freshness', status: 'passed', evidenceRefs: [`base:${candidate.baseSequence}:${candidate.stateHash}`] },
      { id: 'runtime.adoption', status: 'passed', evidenceRefs: [`post-state:${version.stateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.authority?.assertWorkspace)
  return { snapshot, event, receiptHash: receipt.receiptHash, candidate }
}
