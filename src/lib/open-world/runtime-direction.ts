import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, projectCopyPath as sfCopyPath, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { assertTextOpenWorldSessionNewWorkV1 } from './source-admission'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { createAgentRunCheckpointV1, readLatestVerifiedAgentRunCheckpointV1 } from '../agent/run/checkpoint'
import {
  appendAgentRunEventV1,
  appendRuntimeCandidateAdoptedV1,
  createAgentRunV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { createVerificationReceiptV1 } from '../agent/run/verification-receipt'
import {
  assertOpenWorldRuntimeHarnessFreshV1,
  captureOpenWorldRuntimeHarnessBoundaryV1,
} from '../agent/run/runtime-scope'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
} from '../context-gateway/attempt-evidence'
import { db } from '../db/schema'
import type {
  AIConfig,
  ChatMessage,
  TextOpenWorldDirectorTriggerV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
  WorkspaceScope,
} from '../types'
import {
  projectTextOpenWorldDirectorCandidatesV1,
  type TextOpenWorldDirectorAdviceV1,
  type TextOpenWorldDirectorCandidateProjectionV1,
} from './director'
import { parseTextOpenWorldModulesV1 } from './modules'
import {
  createTextOpenWorldRuntimeAIRunContractV1,
  TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
} from './runtime-ai-contract'
import {
  createTextOpenWorldRuntimeAIContextBaseManifestV2,
  prepareTextOpenWorldRuntimeAIContextV1,
} from './runtime-ai-context'
import { executeTextOpenWorldRuntimeAISkillV1 } from './runtime-ai-execution'
import { readProductRuntimeState } from './runtime-api'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'
import { deriveTextOpenWorldContextsV1, parseTextOpenWorldSessionProjectionV1 } from './session-projection'

export const TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1 = 'text-open-world-runtime-ai:direction' as const

const STABLE_KEY = /^[A-Za-z][A-Za-z0-9._:-]{0,199}$/
const PACING_TAGS = new Set([
  'character', 'continuity', 'exploration', 'low-intensity', 'medium-intensity',
  'high-intensity', 'recovery', 'regional-flavor', 'resource-support', 'variety',
])

export type TextOpenWorldRuntimeDirectionRunAIV1 = (
  messages: ChatMessage[],
  signal?: AbortSignal,
) => Promise<string>

export interface TextOpenWorldRuntimeDirectionResolutionV1 {
  version: 1
  source: 'ai-candidate'
  kind: 'blank' | 'recommend'
  trigger: TextOpenWorldDirectorTriggerV1
  regionKey: string
  candidateKey: string | null
  rationale: string
  pacingTags: string[]
  conflictKeys: string[]
  mainlineSafe: true
  baseSequence: number
  runId: number
  candidateHash: string
  contextManifestHash: string
  terminalReceiptHash: string
  /** Present only for a verified recommendation; deterministic Director consumes this in-memory. */
  advice: TextOpenWorldDirectorAdviceV1 | null
}

export interface TextOpenWorldRuntimeDirectionOutcomeV1 {
  version: 1
  status: 'adopted' | 'no-bias' | 'deterministic-fallback'
  trigger: TextOpenWorldDirectorTriggerV1
  runId: number | null
  recommendedCandidateKey: string | null
  selectedCandidateKey: string | null
}

interface RuntimeDirectionDraftV1 {
  kind: 'blank' | 'recommend'
  candidateKey: string | null
  rationale: string
  pacingTags: string[]
  conflictKeys: string[]
  mainlineSafe: true
}

interface RuntimeDirectionCandidateV1 extends RuntimeDirectionDraftV1 {
  schema: 'storyforge.text-open-world.runtime-direction-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  directorCommandId: string
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  trigger: TextOpenWorldDirectorTriggerV1
  regionKey: string
  legalCandidateSetHash: string
  contextManifestHash: string
  candidateHash: string
}

interface RuntimeDirectionSurfaceV1 {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  directorCommandId: string
  candidates: TextOpenWorldDirectorCandidateProjectionV1
  recommendableCandidateKeys: string[]
  allowedConflictKeys: Set<string>
  legalCandidateSetHash: string
}

function fail(code: string | SfProjectCopyFragment, message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_c557a0e3b4a6c99005adfa85", `[text-open-world-runtime-direction:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(code), sfCopyParameter(message))
}

function record(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('schema', ((sfDetailP0)=>new SfProjectCopyText("/source_b640652947398f01155599e8",`${sfDetailP0}必须是对象`,{p0:sfDetailP0}))(sfCopyParameter(label)))
  return value as Record<string, unknown>
}

function exact(value: Record<string, unknown>, keys: readonly string[], label: string | SfProjectCopyFragment): void {
  const actual = Object.keys(value).sort()
  const expected = [...keys].sort()
  if (actual.length !== expected.length || actual.some((key, index) => key !== expected[index])) {
    fail('schema', ((sfDetailP02)=>new SfProjectCopyText("/source_796063870bb67365548d1676",`${sfDetailP02}字段不在允许闭集`,{p0:sfDetailP02}))(sfCopyParameter(label)))
  }
}

function stableKey(value: unknown, label: string | SfProjectCopyFragment, nullable = false): string | null {
  if (value === null && nullable) return null
  if (typeof value !== 'string' || !STABLE_KEY.test(value)) fail('schema', ((sfDetailP03)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP03}无效`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  return value
}

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string') fail('schema', ((sfDetailP04)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP04}必须是字符串`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  const normalized = value.normalize('NFC').trim()
  if (!normalized || normalized.length > maximum) fail('schema', ((sfDetailP05,sfDetailP1)=>new SfProjectCopyText("/source_3a438de98f17e35a12e27336",`${sfDetailP05}必须为1到${sfDetailP1}字符`,{p0:sfDetailP05,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  return normalized
}

function stableKeys(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail('schema', ((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP06}必须是最多${sfDetailP12}项数组`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => stableKey(item, sfCopyPath(["","[","]"],[sfCopyParameter(label),sfCopyParameter(index)]))!)
  if (new Set(result).size !== result.length) fail('schema', ((sfDetailP07)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP07}不得重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return result
}

function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]!
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) } catch (error) {
    if (error instanceof SyntaxError) fail('protocol', new SfProjectCopyText("/source_42fb0f3666edf47ae7d61ec2",'模型输出不是有效JSON'))
    throw error
  }
}

function parseDraft(output: string): RuntimeDirectionDraftV1 {
  const source = parseJson(output)
  exact(source, ['kind', 'candidateKey', 'rationale', 'pacingTags', 'conflictKeys', 'mainlineSafe'], new SfProjectCopyText("/source_405c406a7ec6d2da495981b6",'导演建议候选'))
  if (source.kind !== 'blank' && source.kind !== 'recommend') fail('schema', new SfProjectCopyText("/source_af78914b373d290f18a1b2b1",'kind无效'))
  if (typeof source.mainlineSafe !== 'boolean' || source.mainlineSafe !== true) {
    fail('mainline', new SfProjectCopyText("/source_db991805a711cd4cf2127ee2",'导演建议必须明确保持主线安全'))
  }
  const candidateKey = stableKey(source.candidateKey, 'candidateKey', true)
  if ((source.kind === 'recommend') !== (candidateKey !== null)) {
    fail('schema', new SfProjectCopyText("/source_9d3c7958c678334a5e8ec1d0",'recommend必须给出candidateKey，blank必须为null'))
  }
  const pacingTags = stableKeys(source.pacingTags, 'pacingTags', 16)
  if (pacingTags.some(tag => !PACING_TAGS.has(tag))) fail('pacing', new SfProjectCopyText("/source_a659aa2c7a4d32d4c3664344",'pacingTags含未登记标签'))
  return {
    kind: source.kind,
    candidateKey,
    rationale: text(source.rationale, 'rationale', 1_200),
    pacingTags,
    conflictKeys: stableKeys(source.conflictKeys, 'conflictKeys', 32),
    mainlineSafe: true,
  }
}

async function loadSurface(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  trigger: TextOpenWorldDirectorTriggerV1
}): Promise<RuntimeDirectionSurfaceV1> {
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_64208d620a9a4e5c8a10bfab",'导演建议请求不属于当前文字开放世界实例'))
  }
  const [binding, state] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
  ])
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(binding.runtimePackage)
  const directorCommandId = projection.protocol.pendingCommandId
  const action = modules.actions.actions.find(item => item.key === projection.protocol.pendingActionKey)
  if (!directorCommandId || projection.protocol.pendingActorKey !== 'system'
    || projection.protocol.pendingDirectorTrigger !== input.trigger
    || action?.category !== 'director-action') {
    fail('boundary', new SfProjectCopyText("/source_50f85445688f5835bf181b4a",'导演建议只能在已记录且待结算的Director系统命令中运行'))
  }
  const conditionResults = Object.fromEntries(Object.entries(deriveTextOpenWorldContextsV1(projection).action.conditionResults)
    .map(([key, result]) => [key, result.satisfied]))
  const candidates = projectTextOpenWorldDirectorCandidatesV1({
    runtimePackage: binding.runtimePackage,
    state: projection.state,
    trigger: input.trigger,
    conditionResults,
    parsedModules: modules,
  })
  const recommendableCandidateKeys = candidates.candidates.flatMap(candidate => {
    const quest = candidate.definitionKey
      ? modules.quests.quests.find(item => item.key === candidate.definitionKey)
      : null
    return quest?.type === 'mainline' || quest?.type === 'significant' ? [] : [candidate.sourceKey]
  })
  if (new Set(recommendableCandidateKeys).size !== recommendableCandidateKeys.length) {
    fail('candidate', new SfProjectCopyText("/source_caa25c8eea50c8945d4fc895",'Director合法候选键不唯一'))
  }
  const allowedConflictKeys = new Set([
    ...recommendableCandidateKeys,
    ...projection.state.director.activeQuestInstanceKeys,
    ...projection.state.director.revealedQuestInstanceKeys,
  ])
  return {
    projection,
    modules,
    directorCommandId,
    candidates,
    recommendableCandidateKeys,
    allowedConflictKeys,
    legalCandidateSetHash: await hashCanonicalValue({
      trigger: input.trigger,
      regionKey: candidates.regionKey,
      blankWeight: candidates.blankWeight,
      candidates: candidates.candidates,
      recommendableCandidateKeys,
    }),
  }
}

function validateDraft(draft: RuntimeDirectionDraftV1, surface: RuntimeDirectionSurfaceV1): void {
  if (draft.kind === 'recommend' && !surface.recommendableCandidateKeys.includes(draft.candidateKey!)) {
    fail('candidate', ((sfDetailP08)=>new SfProjectCopyText("/source_a1a32452bcf398322e7ff7cc",`建议不在代码合法且非主线的候选闭集中:${sfDetailP08}`,{p0:sfDetailP08}))(sfCopyParameter(draft.candidateKey)))
  }
  if (draft.kind === 'recommend' && draft.conflictKeys.length) {
    fail('conflict', new SfProjectCopyText("/source_24a4fc429d21821e5d934148",'存在冲突时不能推荐内容；必须返回blank'))
  }
  if (draft.conflictKeys.some(key => !surface.allowedConflictKeys.has(key))) {
    fail('conflict', new SfProjectCopyText("/source_88007f837402d5a7b4be21bb",'conflictKeys含当前上下文未登记键'))
  }
}

function buildMessages(copy: ReturnType<typeof readPreparedProjectCopy>, input: {
  surface: RuntimeDirectionSurfaceV1
  context: string
}): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      copy.text('/source_8ef1b051afca5a05342a3118'),
      copy.text('/source_2c567e01ba18ad0c8e1179f6'),
      copy.text('/source_7f2cc4e601a7e80142b178e1'),
      copy.text('/source_f44d908aeb149c6d057eb8fd'),
      copy.text('/source_6ddf64041f07f4cad29faf95', { p0: [...PACING_TAGS].join(',') }),
      copy.text('/source_a8bb4ad878837b6951f3ca60'),
      '{"kind":"blank|recommend","candidateKey":null,"rationale":"","pacingTags":[],"conflictKeys":[],"mainlineSafe":true}',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_a8b1a0a3ce3b6b032fd2daf7', { p0: input.surface.projection.protocol.pendingDirectorTrigger ?? '' }),
      copy.text('/source_a0fde3fc459d5d875c4adcf4', { p0: input.surface.candidates.regionKey }),
      copy.text('/source_eed16ec2bb1b358e101ad1d4', { p0: JSON.stringify(input.surface.recommendableCandidateKeys) }),
      copy.text('/source_b16a3864a73a9c2b0d63d0e6'),
      input.context,
    ].join('\n'),
  }]
}

async function append(
  scope: WorkspaceScope,
  productRuntimeSessionId: number,
  snapshot: AgentRunSnapshotV1,
  type: Parameters<typeof appendAgentRunEventV1>[0]['type'],
  payload: unknown,
): Promise<AgentRunSnapshotV1> {
  return appendAgentRunEventV1({
    scope,
    runId: snapshot.run.id,
    productRuntimeSessionId,
    type,
    payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

function presentDirection(candidate: RuntimeDirectionCandidateV1, receiptHash: string): TextOpenWorldRuntimeDirectionResolutionV1 {
  const { candidateHash, contextManifestHash } = candidate
  return { version: 1, source: 'ai-candidate', kind: candidate.kind, trigger: candidate.trigger, regionKey: candidate.regionKey,
    candidateKey: candidate.candidateKey, rationale: candidate.rationale, pacingTags: [...candidate.pacingTags], conflictKeys: [...candidate.conflictKeys],
    mainlineSafe: true, baseSequence: candidate.baseSequence, runId: candidate.runId, candidateHash, contextManifestHash, terminalReceiptHash: receiptHash,
    advice: candidate.kind === 'recommend' ? { version: 1, source: 'runtime-direction', candidateKey: candidate.candidateKey!,
      candidateHash, contextManifestHash, terminalReceiptHash: receiptHash } : null }
}

export async function readTextOpenWorldRuntimeDirectionResolutionV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  const receiptHash = saved?.snapshot.projection.terminalReceiptHash
  if (!saved || !receiptHash || saved.snapshot.projection.state !== 'completed'
    || saved.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId) return undefined
  const candidate = record(saved.resumePayload, new SfProjectCopyText('/source_24919db582c06c7728abd3f5', '导演建议检查点')) as unknown as RuntimeDirectionCandidateV1
  const { candidateHash, contextManifestHash, ...body } = candidate
  const binding = saved.snapshot.contract.version === 3 ? saved.snapshot.contract.scope.runtime : undefined
  const stepId = TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1
  if (!binding || candidate.schema !== 'storyforge.text-open-world.runtime-direction-candidate' || candidate.version !== 1 || candidate.portable !== false
    || candidate.runId !== input.runId || candidate.productRuntimeSessionId !== input.productRuntimeSessionId
    || candidate.baseSequence !== binding.baseSequence || candidate.releaseHash !== binding.releaseHash
    || candidate.stateHash !== binding.stateHash || candidate.visibilityHash !== binding.visibilityHash
    || saved.snapshot.projection.steps[stepId]?.candidateHash !== candidateHash
    || !saved.snapshot.events.some(event => event.type === 'context.assembled' && event.payload.stepId === stepId
      && event.payload.manifestHash === contextManifestHash) || await hashCanonicalValue(body) !== candidateHash) return undefined
  return presentDirection(candidate, receiptHash)
}

export async function generateTextOpenWorldRuntimeDirectionV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  trigger: TextOpenWorldDirectorTriggerV1
  aiConfig?: AIConfig
  runAI?: TextOpenWorldRuntimeDirectionRunAIV1
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertBeforeModel?: (actual: AIConfig) => Promise<void>
}): Promise<TextOpenWorldRuntimeDirectionResolutionV1> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }), trigger: structuredClone(input.trigger) }
  const locale = input.locale ?? 'zh-CN'
  const copy = readPreparedProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  if (!input.runAI && !input.aiConfig) fail('provider', new SfProjectCopyText("/source_c34360aa3b13e5cabdcab889",'缺少AI配置'))
  const initialSurface = await loadSurface(input)
  if (!initialSurface.candidates.deckReady || initialSurface.recommendableCandidateKeys.length < 2) {
    fail('not-needed', new SfProjectCopyText("/source_ff76b30e0e9726368571bf39",'只有在牌组就绪且至少存在两个合法非主线候选时才调用模型'))
  }
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  const runtime = boundary.scope.runtime ?? fail('scope', new SfProjectCopyText("/source_9d12cf7e7db99c29c5f5c321",'运行边界缺少runtime'))
  const objective = copy.text('/source_14016ec7d3c159a1a0061f10', { p0: input.trigger })
  const contract = await createTextOpenWorldRuntimeAIRunContractV1({
    skillId: 'prose.text-open-world-runtime-direction',
    objective,
    scope: boundary.scope,
    runtimeBindingHash: boundary.boundaryHash,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: boundary.scope.worldGroupId,
    productRuntimeSessionId: input.productRuntimeSessionId,
    contract,
  })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.scheduled', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
  })
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
    attempt: 1,
  })
  let providerResponseObserved = false
  try {
    const preparation = await prepareTextOpenWorldRuntimeAIContextV1({
      locale,
      scope: input.scope,
      contractScope: contract.scope,
      skillId: 'prose.text-open-world-runtime-direction',
      objective,
      directorTrigger: input.trigger,
      signal: input.signal,
    })
    const baseManifest = await createTextOpenWorldRuntimeAIContextBaseManifestV2({
      preparation,
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
    })
    const messages = buildMessages(copy, { surface: initialSurface, context: preparation.execution.contextPacket.content })
    const preflight = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
      contextPacket: preparation.execution.contextPacket,
      selector: preparation.execution.selector,
      renderedRequest: { messages },
      sourceSnapshots: preparation.execution.sourceSnapshots,
      toolTranscript: preparation.execution.toolTranscript,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = preflight.snapshot
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.requested', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
      bindingHash: preflight.evidence.promptHash,
    })
    const executionBinding = contract.executionBindings.find(item => (
      item.stepId === TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1
    )) ?? fail('contract', new SfProjectCopyText("/source_c4c3edc163093a3d86295305",'RunContract缺少direction执行绑定'))
    const output = input.runAI
      ? await input.runAI(messages, input.signal)
      : await executeTextOpenWorldRuntimeAISkillV1({
          scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
          skillId: 'prose.text-open-world-runtime-direction',
          executionBinding,
          messages,
          aiConfig: input.aiConfig!,
          projectId: input.scope.projectId,
          signal: input.signal,
          assertBeforeModel: input.assertBeforeModel && (async actual => {
            await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
            await input.assertBeforeModel!(actual)
          }),
        })
    providerResponseObserved = true
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.responded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
      outputHash: await sha256Text(output),
    })
    const draft = parseDraft(output)
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
    const surface = await loadSurface(input)
    if (surface.directorCommandId !== initialSurface.directorCommandId
      || surface.legalCandidateSetHash !== initialSurface.legalCandidateSetHash) {
      fail('stale', new SfProjectCopyText("/source_d922f4be7b231fa56217a1c5",'Director命令或合法候选闭集已经变化'))
    }
    validateDraft(draft, surface)
    const candidateWithoutManifest = {
      schema: 'storyforge.text-open-world.runtime-direction-candidate' as const,
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      directorCommandId: surface.directorCommandId,
      baseSequence: runtime.baseSequence,
      stateHash: runtime.stateHash,
      visibilityHash: runtime.visibilityHash,
      releaseHash: runtime.releaseHash,
      trigger: input.trigger,
      regionKey: surface.candidates.regionKey,
      legalCandidateSetHash: surface.legalCandidateSetHash,
      ...draft,
    }
    const candidateHash = await hashCanonicalValue(candidateWithoutManifest)
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
      baseManifest,
      preflight: preflight.evidence,
      selector: preparation.execution.selector,
      sufficiency: preparation.execution.sufficiency,
      retrievalTrace: preparation.execution.retrievalTrace,
      gatewayVersionHash: preparation.execution.contextPacket.gatewayVersionHash,
      policyHash: preparation.execution.session.policyHash,
      rawResponse: output,
      candidateHash,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = finalized.snapshot
    const candidate: RuntimeDirectionCandidateV1 = {
      ...candidateWithoutManifest,
      contextManifestHash: finalized.manifest.manifestHash,
      candidateHash,
    }
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'candidate.persisted', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
      candidateHash,
      requiresConfirmation: false,
    })
    snapshot = (await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })).snapshot
    const adoptionHash = await hashCanonicalValue({
      candidateHash,
      contextManifestHash: candidate.contextManifestHash,
      directorCommandId: candidate.directorCommandId,
      trigger: candidate.trigger,
      legalCandidateSetHash: candidate.legalCandidateSetHash,
      writeTargets: [],
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
        candidateHash,
        adoptionHash,
        commandIds: [],
        baseSequence: candidate.baseSequence,
        resultingSequence: candidate.baseSequence,
      },
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.succeeded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      attempt: 1,
      outputHash: adoptionHash,
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.started', {
      verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
    })
    const receipt = await createVerificationReceiptV1({
      version: 1,
      runId: snapshot.run.id,
      generation: snapshot.projection.generation,
      contractHash: snapshot.run.contractHash,
      contextManifestHashes: [candidate.contextManifestHash],
      candidateHashes: [candidateHash],
      adoptionEventIds: [],
      postStateHash: candidate.stateHash,
      verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
      criteria: [
        { id: 'runtime.schema', status: 'passed', evidenceRefs: [`candidate:${candidateHash}`] },
        { id: 'runtime.scope-fresh', status: 'passed', evidenceRefs: [`state:${candidate.stateHash}`] },
        { id: 'runtime.direction-closed', status: 'passed', evidenceRefs: [`candidate-set:${candidate.legalCandidateSetHash}`] },
        { id: 'runtime.mainline-protected', status: 'passed', evidenceRefs: ['mainline:wait-without-pressure'] },
        { id: 'runtime.read-only', status: 'passed', evidenceRefs: ['write-targets:none'] },
        { id: 'runtime.fallback-declared', status: 'passed', evidenceRefs: ['fallback:deterministic-director'] },
      ],
      acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.accepted', {
      receiptHash: receipt.receiptHash,
    })
    return presentDirection(candidate, receipt.receiptHash)
  } catch (error) {
    const { failTextOpenWorldRuntimeAIRunV1 } = await import('./runtime-ai-resilience')
    throw await failTextOpenWorldRuntimeAIRunV1({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1,
      error,
      signal: input.signal,
      providerResponseObserved,
    })
  }
}
