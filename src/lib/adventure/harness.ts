import { getLang } from '../../i18n'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import type { Transaction } from 'dexie'
import { chat, resolveRequestConfig, type ChatResult } from '../ai/client'
import { ModelDispatchGuardRejectedV1, modelDispatchWasCancelledV1 } from '../ai/codex-transport'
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
import {
  assertAdventureRuntimeHarnessFreshV1,
  captureAdventureRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import { db } from '../db/schema'
import { assertTextOpenWorldSessionNewWorkV1 } from '../open-world/source-admission'
import { parseEventPayload } from '../product/runtime-core'
import { verifyProductRuntimeSessionSourceV1 } from '../product-production/preview-source'
import { assembleContext } from '../registry/assemble-context'
import {
  commitAdventureAction,
  commitAdventureNarrativeChoice,
  readProductRuntimeState,
  readProductRuntimeStateVersion,
} from './runtime-api'
import { adventureNarrativeActionCommandId, readAdventureCommandThroughSequenceV1, type AdventureCommitAuthorityV1 } from './runtime-commands'
import type {
  AdventureActionCandidateV1,
  AIConfig,
  ChatMessage,
  ProductRuntimeEvent,
  WorkspaceScope,
} from '../types'
import { adventureNarrativeActionContext, availableAdventureActions } from './runtime'
import { isAdventureActionPlayerVisible } from './player-experience'

export const ADVENTURE_RUNTIME_STEP_ID_V1 = 'adventure:runtime-candidate' as const
export const ADVENTURE_RUNTIME_VERIFIER_SET_V1 = 'adventure-runtime-terminal-v1' as const

export type AdventureRuntimeSkillIdV1 = Extract<AgentSkillId,
  'prose.adventure-intent-parser' | 'prose.adventure-result-narrator'
>

interface AdventureRuntimeCandidateBaseV1 {
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  contextManifestHash: string
  commandId: string | null
  candidateHash: string
}

export interface AdventureIntentCandidateV1 extends AdventureRuntimeCandidateBaseV1,
  AdventureActionCandidateV1 {
  kind: 'adventure-intent-candidate'
}

export interface AdventureNarrationCandidateV1 extends AdventureRuntimeCandidateBaseV1 {
  kind: 'adventure-narration-candidate'
  narrative: string
  evidenceEventSequences: number[]
}

export type AdventureRuntimeCandidateV1 = AdventureIntentCandidateV1 | AdventureNarrationCandidateV1

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

function fail(message: string | SfProjectCopyFragment): never { throw ((sfErrorP0) => new SfProjectCopyError("/source_49bbdefc868f0f3a0d734b82", `[adventure-harness] ${sfErrorP0}`, {p0: sfErrorP0}))(sfCopyParameter(message)) }
function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  if (Object.keys(value).length !== keys.length || Object.keys(value).some(key => !keys.includes(key))) {
    fail(((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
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
function escapeRawJsonStringControls(source: string): string {
  let normalized = ''
  let inString = false
  let escaped = false
  for (const character of source) {
    if (!inString) {
      normalized += character
      if (character === '"') inString = true
      continue
    }
    if (escaped) {
      normalized += character
      escaped = false
      continue
    }
    if (character === '\\') {
      normalized += character
      escaped = true
      continue
    }
    if (character === '"') {
      normalized += character
      inString = false
      continue
    }
    if (character === '\n') normalized += '\\n'
    else if (character === '\r') normalized += '\\r'
    else if (character === '\t') normalized += '\\t'
    else if (character.charCodeAt(0) < 0x20) normalized += `\\u${character.charCodeAt(0).toString(16).padStart(4, '0')}`
    else normalized += character
  }
  return normalized
}
function parseJson(output: string): Record<string, unknown> {
  const source = output.trim().replace(/^\uFEFF/, '')
  if (!source) fail(new SfProjectCopyText("/source_0262618bc0147a1b49a6a703",'模型输出为空'))
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }

  // Compatible providers sometimes wrap the requested object in a Markdown
  // fence or one short explanatory sentence. Recover only one unambiguous,
  // balanced object; the closed-schema checks below still reject extra fields.
  const spans: Array<{ start: number; end: number }> = []
  let start = -1
  let objectDepth = 0
  let arrayDepth = 0
  let inString = false
  let escaped = false
  let malformed = false
  for (let index = 0; index < source.length; index += 1) {
    const character = source[index]
    if (inString) {
      if (escaped) escaped = false
      else if (character === '\\') escaped = true
      else if (character === '"') inString = false
      continue
    }
    if ((objectDepth > 0 || arrayDepth > 0) && character === '"') {
      inString = true
      continue
    }
    if (character === '[') { arrayDepth += 1; continue }
    if (character === ']') {
      if (arrayDepth === 0) malformed = true
      else arrayDepth -= 1
      continue
    }
    if (character === '{') {
      if (objectDepth === 0 && arrayDepth === 0) start = index
      objectDepth += 1
      continue
    }
    if (character !== '}') continue
    if (objectDepth === 0) { malformed = true; continue }
    objectDepth -= 1
    if (objectDepth === 0 && start >= 0) {
      spans.push({ start, end: index + 1 })
      start = -1
    }
  }
  if (inString || objectDepth !== 0 || arrayDepth !== 0 || malformed || spans.length !== 1) {
    fail(new SfProjectCopyText("/source_1df0c7ca183598f1dcdb855e",'模型输出必须只包含一个完整 JSON 对象'))
  }
  const candidate = source.slice(spans[0].start, spans[0].end)
  try { return record(JSON.parse(candidate), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
  // A few OpenAI-compatible transports stream literal line breaks inside an
  // otherwise valid JSON string. Escaping JSON control characters preserves
  // the exact prose while keeping structural recovery deliberately narrow.
  const controlsEscaped = escapeRawJsonStringControls(candidate)
  if (controlsEscaped !== candidate) {
    try { return record(JSON.parse(controlsEscaped), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) } catch (error) {
      if (!(error instanceof SyntaxError)) throw error
    }
  }
  fail(new SfProjectCopyText("/source_0da4757c3fa05b53ee75a53d",'模型输出不是有效 JSON'))
}

function messages(copy: ReturnType<typeof getProjectCopy>, skillId: AdventureRuntimeSkillIdV1, objective: string, context: string): ChatMessage[] {
  const schema = skillId === 'prose.adventure-intent-parser'
    ? '{"kind":"adventure-intent","actionKey":"...","rationale":"...","requiresConfirmation":true}'
    : '{"kind":"adventure-result","narrative":"...","evidenceEventSequences":[1]}'
  return [{
    role: 'system',
    content: [
      copy.text('/source_2c25eae1c7f8eed967cbd6cb'),
      skillId === 'prose.adventure-intent-parser'
        ? copy.text('/source_91905cb1064094ea729f0d82')
        : copy.text('/source_b21950419a31c35de535cc2f'),
      copy.text('/source_228ac61a1b49456e9c15c8e9', { p0: schema }),
    ].join('\n'),
  }, { role: 'user', content: copy.text('/source_d536125c21b5c827c0473e16', { p0: objective, p1: context }) }]
}

async function resolveIntentRuntimeBindingV1(candidate: AdventureIntentCandidateV1): Promise<{
  narrativeChoiceKey: string | null
}> {
  const session = await db.productRuntimeSessions.get(candidate.productRuntimeSessionId)
  if (!session || session.worldId == null || session.workId == null) fail(new SfProjectCopyText("/source_582eeec3996be3a4a93e44be",'自由输入候选的运行实例已失效'))
  const playable = await verifyProductRuntimeSessionSourceV1({
    scope: { projectId: session.projectId, worldId: session.worldId, workId: session.workId },
    session,
  })
  if ((playable.runtimePackage.productType !== 'text-adventure'
      && playable.runtimePackage.productType !== 'text-open-world')
    || !playable.runtimePackage.adventure) fail(new SfProjectCopyText("/source_81e7e9682e0af07eeb12663f",'自由输入候选的冻结冒险包已失效'))
  const action = playable.runtimePackage.adventure.actions.find(item => item.key === candidate.actionKey)
  if (!action) fail(new SfProjectCopyText("/source_0eda4186a29707699415e507",'自由输入候选引用了未登记行动'))
  const narrativeChoiceKey = action.narrativeChoiceKey
    && playable.runtimePackage.narrative.choices.some(choice => (
      choice.choiceKey === action.narrativeChoiceKey
      && choice.tags.includes(`adventure-action:${action.key}`)
    ))
    ? action.narrativeChoiceKey
    : null
  return { narrativeChoiceKey }
}

function eventCommitsNarrativeChoiceV1(event: ProductRuntimeEvent, choiceKey: string): boolean {
  if (event.type !== 'narrative.choice.committed') return false
  try {
    const payload = JSON.parse(event.payloadJson) as { choiceKey?: unknown }
    return payload.choiceKey === choiceKey
  } catch { return false }
}

async function findPersistedCandidateRuntimeEventV1(
  candidate: AdventureRuntimeCandidateV1,
  intentBinding: { narrativeChoiceKey: string | null } | null,
): Promise<ProductRuntimeEvent | null> {
  if (candidate.commandId == null) return null
  const events = await db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).toArray()
  const exact = events.find(event => event.commandId === candidate.commandId)
  const choiceKey = intentBinding?.narrativeChoiceKey
  if (!choiceKey) {
    if (!exact) return null
    if (candidate.kind !== 'adventure-intent-candidate' || exact.type !== 'adventure.action.committed' ||
      exact.baseSequence !== candidate.baseSequence || exact.baseStateHash !== candidate.stateHash ||
      parseEventPayload(exact).actionKey !== candidate.actionKey) fail(new SfProjectCopyText('/source_110c8999a85e73151e221d15', '原生行动回执与候选绑定不一致'))
    return exact
  }
  if (exact) return eventCommitsNarrativeChoiceV1(exact, choiceKey) ? exact : null
  const predecessor = findAdventureCandidateBridgePredecessor(candidate, choiceKey, events)
  if (!predecessor) return null
  // Older native player runs use the stable choice locator, which is valid
  // only when its action was actually settled at this candidate's base.
  return events.find(event => event.sequence === predecessor.sequence + 1 &&
    event.commandId === `choice-commit:${candidate.productRuntimeSessionId}:${choiceKey}` && eventCommitsNarrativeChoiceV1(event, choiceKey)) ?? null
}

function findAdventureCandidateBridgePredecessor(candidate: AdventureRuntimeCandidateV1, choiceKey: string, events: ProductRuntimeEvent[]) {
  return events.find(event => event.type === 'adventure.action.committed' &&
    event.commandId === adventureNarrativeActionCommandId(candidate.productRuntimeSessionId, choiceKey) &&
    event.baseSequence === candidate.baseSequence && event.baseStateHash === candidate.stateHash)
}

export async function hasStartedAdventureRuntimeAdoptionV1(snapshot: AgentRunSnapshotV1, candidate: AdventureRuntimeCandidateV1) {
  if (snapshot.events.some(event => event.type === 'runtime.candidate.adopted')) return true
  if (candidate.kind !== 'adventure-intent-candidate') return false
  const binding = await resolveIntentRuntimeBindingV1(candidate)
  if (await findPersistedCandidateRuntimeEventV1(candidate, binding)) return true
  const choiceKey = binding.narrativeChoiceKey
  if (!choiceKey) return false
  const events = await db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).toArray()
  return Boolean(findAdventureCandidateBridgePredecessor(candidate, choiceKey, events))
}

function parseDraft(skillId: AdventureRuntimeSkillIdV1, output: string):
  | Omit<AdventureIntentCandidateV1, keyof AdventureRuntimeCandidateBaseV1>
  | Omit<AdventureNarrationCandidateV1, keyof AdventureRuntimeCandidateBaseV1> {
  const row = parseJson(output)
  if (skillId === 'prose.adventure-intent-parser') {
    exact(row, ['kind', 'actionKey', 'rationale', 'requiresConfirmation'], new SfProjectCopyText("/source_ffdeb0557eadfcab595da090",'行动映射'))
    if (row.kind !== 'adventure-intent' || typeof row.requiresConfirmation !== 'boolean') fail(new SfProjectCopyText("/source_8a3dc6a9d8a4cabdba3a8cab",'行动映射输出无效'))
    return {
      kind: 'adventure-intent-candidate',
      actionKey: stableKey(row.actionKey, 'actionKey'),
      rationale: text(row.rationale, new SfProjectCopyText("/source_a6ffa3aed909784b4a36b43e",'映射理由'), 2_000),
      requiresConfirmation: row.requiresConfirmation,
    }
  }
  exact(row, ['kind', 'narrative', 'evidenceEventSequences'], new SfProjectCopyText("/source_5d37109021ded92e4093c3a6",'结果叙述'))
  if (row.kind !== 'adventure-result' || !Array.isArray(row.evidenceEventSequences)
    || !row.evidenceEventSequences.length || row.evidenceEventSequences.length > 64) {
    fail(new SfProjectCopyText("/source_03a8a5eb176da35a8f2d9fff",'结果叙述输出无效'))
  }
  const evidenceEventSequences = row.evidenceEventSequences.map((value, index) => {
    if (!Number.isInteger(value) || Number(value) < 1) fail(((sfDetailP05)=>new SfProjectCopyText("/source_b5bd044f1e16dabcd20d9f12",`证据序号 ${sfDetailP05} 无效`,{p0:sfDetailP05}))(sfCopyParameter(index)))
    return Number(value)
  })
  if (new Set(evidenceEventSequences).size !== evidenceEventSequences.length) fail(new SfProjectCopyText("/source_030dd5e34571d71c9f6f2e68",'证据序号不得重复'))
  return {
    kind: 'adventure-narration-candidate',
    narrative: text(row.narrative, new SfProjectCopyText("/source_5d37109021ded92e4093c3a6",'结果叙述'), 20_000),
    evidenceEventSequences,
  }
}

/** B39：文字冒险运行时输入预算跟随已绑定连接的已证实容量（预留本 Skill 输出），
 * 不再固定 16k 应用额度。注入 adapter（runAI）沿用缺省；未知/保守容量不低
 * 于原参考，不放大作者上限；请求级装配/准入继续兜底。 */
const ADVENTURE_RUNTIME_DEFAULT_INPUT_TOKENS_V1 = 16_000

export async function adventureRuntimeInputBudgetV1(input: {
  aiConfig?: import('../types').AIConfig
  projectId: number
  category: string
  outputReservation: number
}): Promise<number> {
  if (!input.aiConfig) return ADVENTURE_RUNTIME_DEFAULT_INPUT_TOKENS_V1
  try {
    const resolved = resolveRequestConfig(input.aiConfig, { category: input.category, projectId: input.projectId }).config
    const prepared = await prepareModelCapacityV1(resolved)
    const value = evidencedInputBudgetV1({ config: prepared, outputReservation: input.outputReservation })
    if (value != null) return Math.max(ADVENTURE_RUNTIME_DEFAULT_INPUT_TOKENS_V1, value)
  } catch {
    // 容量未证实（离线/未知模型）时退回缺省参考。
  }
  return ADVENTURE_RUNTIME_DEFAULT_INPUT_TOKENS_V1
}

function contract(input: {
  objective: string
  boundary: Awaited<ReturnType<typeof captureAdventureRuntimeHarnessBoundaryV1>>
  skillId: AdventureRuntimeSkillIdV1
  runtimeBindingHash: string
  inputBudgetTokens: number
}) {
  const skill = getAgentSkillV1(input.skillId)
  return {
    version: 1 as const,
    objective: input.objective,
    workflowKind: 'direct-generation' as const,
    scope: input.boundary.scope,
    permissions: { contextSourceKeys: ['adventureRuntime'], writeTargets: [] },
    runtimeBindingHash: input.runtimeBindingHash,
    executionBindings: [{ stepId: ADVENTURE_RUNTIME_STEP_ID_V1, ...createAgentSkillExecutionBindingV1(skill) }],
    budget: { maxModelCalls: 1, maxToolCalls: 0, maxInputTokens: input.inputBudgetTokens, maxOutputTokens: skill.maxOutputTokens, maxAttemptsPerStep: 1 },
    acceptance: [
      { id: 'runtime.candidate', kind: 'output-present' as const, required: true },
      { id: 'runtime.freshness', kind: 'deterministic-check' as const, required: true },
      { id: 'runtime.adoption', kind: 'post-state-matches' as const, required: true },
    ],
    verificationPlan: [{
      id: 'runtime.terminal', kind: 'terminal' as const,
      verifier: ADVENTURE_RUNTIME_VERIFIER_SET_V1,
      criterionIds: ['runtime.candidate', 'runtime.freshness', 'runtime.adoption'],
    }],
    failurePolicy: { onProtocolError: 'fail' as const, onVerificationFailure: 'fail' as const, onStaleInput: 'pause-for-author' as const },
  }
}

async function append(
  scope: WorkspaceScope,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>,
) {
  return appendAgentRunEventV1({
    scope, runId: snapshot.run.id,
    productRuntimeSessionId: snapshot.run.productRuntimeSessionId ?? fail(new SfProjectCopyText("/source_7173437f081482ff7e708cf5",'运行时事件缺少 Instance owner')),
    type, payload, expectedLastSequence: snapshot.projection.lastSequence,
    ...(assertCommitAuthority && { assertCommitAuthority }),
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

export async function generateAdventureRuntimeCandidateV1(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  skillId: AdventureRuntimeSkillIdV1
  objective: string
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  expectedSaveHead?: { sequence: number; stateHash: string }
  assertModelDispatchAuthority?: (actual: AIConfig, runId: number) => Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; candidate: AdventureRuntimeCandidateV1 }> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }) }
  const locale = getLang()
  const copy = getProjectCopy(locale)
  if ((await db.productRuntimeSessions.get(input.productRuntimeSessionId))?.kind === 'text-open-world') {
    await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId,
      operation: copy.text('/source_20a850415c00cb731fbdf560') })
  }
  const objective = text(input.objective, 'objective', 4_000)
  const skill = getAgentSkillV1(input.skillId)
  const boundary = await captureAdventureRuntimeHarnessBoundaryV1({
    scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
  })
  if (input.expectedSaveHead && (input.expectedSaveHead.sequence !== boundary.scope.runtime.baseSequence ||
    input.expectedSaveHead.stateHash !== boundary.scope.runtime.stateHash)) fail(new SfProjectCopyText('/source_d5d84bf5d20916de1bc77587', '作者确认的存档头已变化'))
  if (!input.runAI && !input.aiConfig) fail(new SfProjectCopyText("/source_7b6806e79da5226be5e589f0",'缺少 AI 配置'))
  const runtimeBindingHash = await hashCanonicalValue({
    executionBinding: createAgentSkillExecutionBindingV1(skill),
    modelIdentity: input.runAI
      ? { provider: 'test-adapter', model: 'injected', transport: 'chat-v1' }
      : { provider: input.aiConfig?.provider, model: input.aiConfig?.model, transport: 'chat-v1' },
  })
  const runtimeInputBudget = await adventureRuntimeInputBudgetV1({
    aiConfig: input.aiConfig, projectId: input.scope.projectId,
    category: `runtime.${input.skillId}`,
    outputReservation: requireFixedBudgetValueV1(skill.maxOutputTokens),
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
    worldGroupId: boundary.scope.worldGroupId,
    contract: contract({ objective, boundary, skillId: input.skillId, runtimeBindingHash, inputBudgetTokens: runtimeInputBudget }),
  })
  const result: ChatResult = {}
  try {
    await input.onRunCreated?.(snapshot.run.id)
    snapshot = await append(input.scope, snapshot, 'step.scheduled', { stepId: ADVENTURE_RUNTIME_STEP_ID_V1 })
    snapshot = await append(input.scope, snapshot, 'step.started', { stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1 })
    const assembled = await assembleContext({
      locale,
      projectId: input.scope.projectId, scope: input.scope,
      worldGroupId: boundary.scope.worldGroupId,
      productRuntimeSessionId: input.productRuntimeSessionId,
      sourceKeys: ['adventureRuntime'],
      modelConfig: input.aiConfig, provider: input.aiConfig?.provider, model: input.aiConfig?.model,
      inputBudgetMaxTokens: runtimeInputBudget,
    })
    if (!assembled.included.includes('adventureRuntime')) fail(new SfProjectCopyText("/source_f7b76ab5e7678f6f60dac8ec",'文字冒险运行时上下文为空'))
    await assertAdventureRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
    const manifest = await createContextManifestFromAssemblyV1({
      runId: snapshot.run.id, stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1,
      projectId: input.scope.projectId, worldGroupId: boundary.scope.worldGroupId,
      declaredSourceKeys: ['adventureRuntime'], assembled, readerVersion: 'adventure-runtime-view-v1',
    })
    snapshot = await append(input.scope, snapshot, 'context.assembled', {
      stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1, manifestHash: manifest.manifestHash,
    })
    const prompt = messages(copy, input.skillId, objective, assembled.text)
    const prepared = await recordCreationModelRequestV1({ scope: input.scope, snapshot,
      stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1, contextManifestHash: manifest.manifestHash, messages: prompt })
    snapshot = prepared.snapshot
    snapshot = await append(input.scope, snapshot, 'model.requested', {
      stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1,
      bindingHash: await hashCanonicalValue({ runtimeBindingHash, manifestHash: manifest.manifestHash, messages: prompt }),
    })
    const meta = { category: `runtime.${input.skillId}`, projectId: input.scope.projectId, contextOverflowPolicy: 'reject' as const,
      ...(input.assertModelDispatchAuthority && { transportRetryPolicy: 'none' as const }) }
    const frozen = input.aiConfig && input.assertModelDispatchAuthority ? resolveRequestConfig(input.aiConfig, meta) : undefined
    if (frozen && input.assertModelDispatchAuthority) {
      const assertDispatch = input.assertModelDispatchAuthority
      result.beforeModelDispatch = async () => {
        await assertAdventureRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
        await assertDispatch(frozen.config, snapshot.run.id)
      }
    }
    let output: string
    try {
      output = input.runAI
        ? await input.runAI(prompt, input.signal)
        : await chat(prompt, input.aiConfig!, meta, input.signal, result, undefined, frozen)
    } catch (error) {
      const unavailable = await recordUnavailableCreationResponseV1({ snapshot, request: prepared.request, result, error })
      snapshot = unavailable.snapshot
      throw unavailable.report
    }
    snapshot = await recordCreationModelResponseV1({ snapshot, request: prepared.request, raw: output, result })
    snapshot = await append(input.scope, snapshot, 'model.responded', {
      stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1, outputHash: await hashCanonicalValue(output),
    })
    const draft = parseDraft(input.skillId, output)
    const [state, session] = await Promise.all([
      readProductRuntimeState(input.productRuntimeSessionId),
      db.productRuntimeSessions.get(input.productRuntimeSessionId),
    ])
    if (!state.adventure || !session || session.worldId == null || session.workId == null) {
      fail(new SfProjectCopyText("/source_bde3125c9c56f592bb8bfa1d",'模型返回时文字冒险实例已失效'))
    }
    const playable = await verifyProductRuntimeSessionSourceV1({
      scope: { projectId: session.projectId, worldId: session.worldId, workId: session.workId },
      session,
    })
    if (playable.runtimeSourceHash !== session.runtimeSourceHash
      || (playable.runtimePackage.productType !== 'text-adventure'
        && playable.runtimePackage.productType !== 'text-open-world')
      || !playable.runtimePackage.adventure) {
      fail(new SfProjectCopyText("/source_e28aa4f277c2e8d52d5c9088",'模型返回时文字冒险冻结运行源已失效'))
    }
    if (draft.kind === 'adventure-intent-candidate') {
      const available = availableAdventureActions(
        playable.runtimePackage.adventure,
        state.adventure,
        adventureNarrativeActionContext(state.narrative),
      ).filter(item => playable.runtimePackage.productType !== 'text-adventure'
        || isAdventureActionPlayerVisible(playable.runtimePackage, item.action))
        .some(item => item.action.key === draft.actionKey && item.available)
      if (!available) fail(new SfProjectCopyText("/source_fbb3d613de5045cffd2c5c00",'模型映射了未登记行动'))
    } else {
      const events = await db.productRuntimeEvents.where('sessionId').equals(input.productRuntimeSessionId).toArray()
      const evidence = new Map(events.map(event => [event.sequence, event]))
      const allowedEvidence = new Set(state.adventure.actionHistory.slice(-1).map(item => item.eventSequence))
      if (!allowedEvidence.size || draft.evidenceEventSequences.some(sequence => !allowedEvidence.has(sequence))) {
        fail(new SfProjectCopyText("/source_d6370f4f5e28de74e094baf7",'结果叙述引用了允许闭集外的事件'))
      }
      if (draft.evidenceEventSequences.some(sequence => !evidence.get(sequence)?.type.startsWith('adventure.'))) {
        fail(new SfProjectCopyText("/source_cb209819d241175956ed2831",'结果叙述引用了非冒险或不存在事件'))
      }
      if (!draft.evidenceEventSequences.some(sequence => evidence.get(sequence)?.type === 'adventure.action.committed')) {
        fail(new SfProjectCopyText("/source_abb9acecd4deb45560aa0212",'结果叙述必须引用正式行动提交事件'))
      }
    }
    const common = {
      version: 1 as const, portable: false as const, runId: snapshot.run.id,
      ...boundary.scope.runtime, contextManifestHash: manifest.manifestHash,
      commandId: draft.kind === 'adventure-intent-candidate' ? `harness:${snapshot.run.id}:adventure-action` : null,
    }
    const body = { ...common, ...draft }
    const candidate = { ...body, candidateHash: await hashCanonicalValue(body) } as AdventureRuntimeCandidateV1
    snapshot = await append(input.scope, snapshot, 'candidate.persisted', {
      stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1,
      candidateHash: candidate.candidateHash,
      requiresConfirmation: candidate.kind === 'adventure-intent-candidate' && candidate.requiresConfirmation,
    })
    const saved = await createAgentRunCheckpointV1({
      scope: input.scope, runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate, expectedLastSequence: snapshot.projection.lastSequence,
    })
    return { snapshot: saved.snapshot, candidate }
  } catch (error) {
    const current = await readInstanceAgentRunV1(input.scope, snapshot.run.id)
    const lifecycle = result.requestLifecycle
    const status = lifecycle?.responseStatus ?? 0
    const unknown = !result.terminalFailure && (lifecycle?.phase === 'request-dispatched' ||
      (lifecycle?.phase === 'response-observed' && status >= 200 && status < 300))
    if (input.assertModelDispatchAuthority && current.projection.state === 'running' && unknown &&
      !current.events.some(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response') &&
      !(error instanceof ModelDispatchGuardRejectedV1 || modelDispatchWasCancelledV1(result))) {
      await append(input.scope, current, 'run.paused', { reason: 'adventure-model-outcome-unknown', recoverable: false })
      throw error
    }
    snapshot = current
    if (current.projection.steps[ADVENTURE_RUNTIME_STEP_ID_V1]?.status === 'running') {
      snapshot = await append(input.scope, current, 'step.failed', {
        stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1,
        code: input.signal?.aborted ? 'runtime-generation-cancelled' : 'runtime-generation-failed',
        retryable: false, category: input.signal?.aborted ? 'cancelled' : 'protocol', action: 'fail',
      })
    }
    if (snapshot.projection.state !== 'failed' && snapshot.projection.state !== 'cancelled') {
      await append(input.scope, snapshot, input.signal?.aborted ? 'run.cancelled' : 'run.failed',
        input.signal?.aborted ? { reason: 'runtime-generation-cancelled' } : { code: 'runtime-generation-failed', retryable: false })
    }
    throw error
  }
}

function candidateBody(candidate: AdventureRuntimeCandidateV1) {
  const { candidateHash: _candidateHash, ...body } = candidate
  return body
}

function isCandidate(value: unknown): value is AdventureRuntimeCandidateV1 {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Partial<AdventureRuntimeCandidateV1>
  return row.version === 1 && row.portable === false && typeof row.runId === 'number'
    && typeof row.productRuntimeSessionId === 'number' && typeof row.baseSequence === 'number'
    && typeof row.stateHash === 'string' && typeof row.visibilityHash === 'string'
    && typeof row.releaseHash === 'string' && typeof row.contextManifestHash === 'string'
    && typeof row.candidateHash === 'string'
    && (row.kind === 'adventure-intent-candidate' || row.kind === 'adventure-narration-candidate')
}

export async function readAdventureRuntimeCandidateV1(scope: WorkspaceScope, runId: number) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(scope, runId, { owner: 'instance' })
  if (!saved || !isCandidate(saved.resumePayload)) fail(new SfProjectCopyText("/source_908321515be4b418d288d338",'运行缺少可恢复候选'))
  const candidate = saved.resumePayload
  if (candidate.runId !== runId || await hashCanonicalValue(candidateBody(candidate)) !== candidate.candidateHash) {
    fail(new SfProjectCopyText("/source_e21ca89b43ea9a8a26c07422",'候选哈希或运行绑定不匹配'))
  }
  return { snapshot: saved.snapshot, candidate }
}

export async function adoptAdventureRuntimeCandidateV1(input: {
  scope: WorkspaceScope
  runId: number
  expectedProductRuntimeSessionId?: number
  expectedCandidate?: { hash: string; lastSequence: number }
  authority?: AdventureCommitAuthorityV1 & { assertRunCommit: (transaction?: Transaction) => Promise<void> }
  onDurableBoundary?: (eventType: string, snapshot: AgentRunSnapshotV1) => void | Promise<void>
}): Promise<{ snapshot: AgentRunSnapshotV1; event: ProductRuntimeEvent | null; receiptHash: string; candidate: AdventureRuntimeCandidateV1 }> {
  const loaded = await readAdventureRuntimeCandidateV1(input.scope, input.runId)
  let { snapshot } = loaded
  const { candidate } = loaded
  if (input.expectedProductRuntimeSessionId != null
    && candidate.productRuntimeSessionId !== input.expectedProductRuntimeSessionId) fail(new SfProjectCopyText("/source_5a8af6d44fac562977c8ddb1",'候选不属于当前存档'))
  if (input.expectedCandidate && (candidate.candidateHash !== input.expectedCandidate.hash ||
    snapshot.projection.lastSequence !== input.expectedCandidate.lastSequence)) fail(new SfProjectCopyText('/source_23c9672b1f41a36b20354c38', '作者确认的运行候选已变化'))
  if (input.authority) await input.authority.assertRunCommit()
  const intentBinding = candidate.kind === 'adventure-intent-candidate'
    ? await resolveIntentRuntimeBindingV1(candidate)
    : null
  let adopted = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
  if (adopted?.type === 'runtime.candidate.adopted' && snapshot.projection.state === 'completed') {
    const event = await findPersistedCandidateRuntimeEventV1(candidate, intentBinding)
    return { snapshot, event, candidate, receiptHash: snapshot.projection.terminalReceiptHash ?? fail(new SfProjectCopyText("/source_f49bf860ce9983c518553087",'已采用运行缺少终验回执')) }
  }
  const prior = await findPersistedCandidateRuntimeEventV1(candidate, intentBinding)
  const unfinishedChoice = input.authority && intentBinding?.narrativeChoiceKey &&
    await db.productRuntimeEvents.where('sessionId').equals(candidate.productRuntimeSessionId).toArray().then(events => {
      const predecessor = findAdventureCandidateBridgePredecessor(candidate, intentBinding.narrativeChoiceKey!, events)
      return predecessor != null && !events.some(event => event.sequence > predecessor.sequence)
    })
  if (!adopted && !prior && !unfinishedChoice) {
    try {
      await assertAdventureRuntimeHarnessFreshV1({ scope: input.scope, contractScope: snapshot.contract.scope })
    } catch (error) {
      snapshot = await append(input.scope, snapshot, 'candidate.staled', {
        stepId: ADVENTURE_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash,
        reason: error instanceof Error ? error.message.slice(0, 1_000) : 'runtime-input-stale',
      }, input.authority?.assertRunCommit)
      throw Object.assign(error instanceof Error ? error : new SfProjectCopyError("/source_8fc5ae1c0d75d8018c0b0510", '运行时候选已过期'), { snapshot })
    }
  }
  const event = prior ?? (candidate.kind === 'adventure-intent-candidate'
    ? intentBinding?.narrativeChoiceKey
      ? await commitAdventureNarrativeChoice({
          sessionId: candidate.productRuntimeSessionId,
          choiceKey: intentBinding.narrativeChoiceKey,
          commandId: candidate.commandId!,
        }, input.authority && { ...input.authority, baseSequence: candidate.baseSequence, baseStateHash: candidate.stateHash })
      : await commitAdventureAction({
          sessionId: candidate.productRuntimeSessionId, commandId: candidate.commandId!,
          baseSequence: candidate.baseSequence, baseStateHash: candidate.stateHash,
          actionKey: candidate.actionKey,
        }, input.authority)
    : null)
  let version = await readProductRuntimeStateVersion(candidate.productRuntimeSessionId)
  if (!adopted) {
    if (input.authority) {
      const through = event ? await readAdventureCommandThroughSequenceV1(event) : candidate.baseSequence
      if (version.sequence !== through || (!event && version.stateHash !== candidate.stateHash)) fail(new SfProjectCopyText('/source_663bebaf0b9bdfc30e5e7785', '存档已超过候选采用事件的准确边界'))
    }
    const adoptionHash = await hashCanonicalValue({
      candidateHash: candidate.candidateHash, commandId: candidate.commandId,
      eventId: event?.id ?? null, resultingSequence: version.sequence,
      resultingStateHash: version.stateHash,
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope, runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      assertCommitAuthority: input.authority?.assertRunCommit,
      payload: {
        stepId: ADVENTURE_RUNTIME_STEP_ID_V1, candidateHash: candidate.candidateHash,
        adoptionHash, commandIds: event?.commandId ? [event.commandId] : [],
        baseSequence: candidate.baseSequence, resultingSequence: version.sequence,
      },
    })
    const persistedAdoption = snapshot.events[snapshot.events.length - 1]
    if (persistedAdoption?.type !== 'runtime.candidate.adopted') fail(new SfProjectCopyText("/source_0f246e43b8ea0c4d4044c121",'采用事件持久化失败'))
    adopted = persistedAdoption
    await input.onDurableBoundary?.('runtime.candidate.adopted', snapshot)
  }
  if (adopted?.type !== 'runtime.candidate.adopted') fail(new SfProjectCopyText("/source_43f4d345406e1cefe4eed9d9",'采用事件缺失'))
  if (!snapshot.events.some(item => item.type === 'step.succeeded' && item.payload.stepId === ADVENTURE_RUNTIME_STEP_ID_V1)) {
    snapshot = await append(input.scope, snapshot, 'step.succeeded', {
      stepId: ADVENTURE_RUNTIME_STEP_ID_V1, attempt: 1, outputHash: adopted.payload.adoptionHash,
    }, input.authority?.assertRunCommit)
  }
  if (!snapshot.events.some(item => item.type === 'verification.started')) {
    snapshot = await append(input.scope, snapshot, 'verification.started', {
      verifierSetVersion: ADVENTURE_RUNTIME_VERIFIER_SET_V1,
    }, input.authority?.assertRunCommit)
  }
  version = await readProductRuntimeStateVersion(candidate.productRuntimeSessionId)
  if (version.sequence !== adopted.payload.resultingSequence) fail(new SfProjectCopyText("/source_084e592890e46f15b7e4e175",'采用后 SIM 状态已继续推进，拒绝签发过期回执'))
  const receipt = await createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation,
    contractHash: snapshot.run.contractHash,
    contextManifestHashes: [candidate.contextManifestHash], candidateHashes: [candidate.candidateHash],
    adoptionEventIds: event?.id == null ? [] : [event.id], postStateHash: version.stateHash,
    verifierSetVersion: ADVENTURE_RUNTIME_VERIFIER_SET_V1,
    criteria: [
      { id: 'runtime.candidate', status: 'passed', evidenceRefs: [`candidate:${candidate.candidateHash}`] },
      { id: 'runtime.freshness', status: 'passed', evidenceRefs: [`base:${candidate.baseSequence}:${candidate.stateHash}`] },
      { id: 'runtime.adoption', status: 'passed', evidenceRefs: [`post-state:${version.stateHash}`] },
    ],
    acceptedAt: Date.now(),
  })
  snapshot = await append(input.scope, snapshot, 'verification.accepted', { receiptHash: receipt.receiptHash }, input.authority?.assertRunCommit)
  return { snapshot, event, receiptHash: receipt.receiptHash, candidate }
}

export async function cancelAdventureRuntimeRunV1(input: {
  scope: WorkspaceScope
  runId: number
  expectedProductRuntimeSessionId?: number
  expectedLastSequence?: number
  assertCommitAuthority?: (transaction?: Transaction) => Promise<void>
  reason?: string
}) {
  const snapshot = await readInstanceAgentRunV1(input.scope, input.runId)
  if (input.expectedProductRuntimeSessionId != null
    && snapshot.run.productRuntimeSessionId !== input.expectedProductRuntimeSessionId) fail(new SfProjectCopyText("/source_58d4035739828e2536afc44f",'运行不属于当前存档'))
  if (input.expectedLastSequence !== undefined && snapshot.projection.lastSequence !== input.expectedLastSequence) fail(new SfProjectCopyText('/source_f63d53c7349cc393fc85288b', '作者确认的运行序号已变化'))
  if (['completed', 'failed', 'cancelled'].includes(snapshot.projection.state)) return snapshot
  return append(input.scope, snapshot, 'run.cancelled', {
    reason: input.reason?.trim().slice(0, 1_000) || 'runtime-generation-cancelled',
  }, input.assertCommitAuthority)
}
