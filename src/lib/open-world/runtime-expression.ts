import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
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
  TextOpenWorldFeedbackReceiptV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
  WorkspaceScope,
} from '../types'
import { readTextOpenWorldFeedbackV1, verifyTextOpenWorldFeedbackReceiptV1 } from './feedback'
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
import { projectTextOpenWorldScenesV1 } from './scene-projection'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'
import { parseTextOpenWorldSessionProjectionV1 } from './session-projection'

export const TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1 = 'text-open-world-runtime-ai:expression' as const

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>
type ExpressionKind = 'scene' | 'combat' | 'quest' | 'system'
type ExpressionReferenceKind = 'action' | 'target' | 'outcome' | 'change' | 'effect' | 'operation' | 'event' | 'random'

export interface TextOpenWorldRuntimeExpressionReferenceV1 {
  kind: ExpressionReferenceKind
  key: string
}

export interface TextOpenWorldRuntimeExpressionPresentationV1 {
  version: 1
  source: 'ai-candidate'
  status: 'generated'
  commandId: string
  receiptHash: string
  kind: ExpressionKind
  text: string
  dialogue: ''
  evidenceEventSequences: number[]
  assertedReferences: TextOpenWorldRuntimeExpressionReferenceV1[]
  baseSequence: number
  candidateHash: string
  contextManifestHash: string
  runId: number
}

interface RuntimeExpressionDraftV1 {
  kind: ExpressionKind
  text: string
  dialogue: ''
  evidenceEventSequences: number[]
  assertedReferences: TextOpenWorldRuntimeExpressionReferenceV1[]
}

interface RuntimeExpressionCandidateV1 extends RuntimeExpressionDraftV1 {
  schema: 'storyforge.text-open-world.runtime-expression-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  commandId: string
  receiptHash: string
  selectedSceneKey: string | null
  contextManifestHash: string
  candidateHash: string
}

interface RuntimeExpressionSurfaceV1 {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  receipt: TextOpenWorldFeedbackReceiptV1 & { phase: 'terminal'; commandId: string }
  expectedKind: ExpressionKind
  selectedSceneKey: string | null
  allowedReferences: Map<string, TextOpenWorldRuntimeExpressionReferenceV1>
  allowedNumericClaims: Set<string>
}

const STABLE_KEY = /^[A-Za-z][A-Za-z0-9._:-]{0,199}$/
const REFERENCE_KINDS = new Set<ExpressionReferenceKind>([
  'action', 'target', 'outcome', 'change', 'effect', 'operation', 'event', 'random',
])

function fail(code: string | SfProjectCopyFragment, message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_ac565f6cac15e3e37979d510", `[text-open-world-runtime-expression:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(code), sfCopyParameter(message))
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

function text(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string {
  if (typeof value !== 'string') fail('schema', ((sfDetailP03)=>new SfProjectCopyText("/source_b4ca52f044d53279bba2a7f2",`${sfDetailP03}必须是字符串`,{p0:sfDetailP03}))(sfCopyParameter(label)))
  const normalized = value.normalize('NFC').trim()
  if (!normalized || normalized.length > maximum) fail('schema', ((sfDetailP04,sfDetailP1)=>new SfProjectCopyText("/source_3a438de98f17e35a12e27336",`${sfDetailP04}必须为1到${sfDetailP1}字符`,{p0:sfDetailP04,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  return normalized
}

function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]!
  try {
    return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出'))
  } catch (error) {
    if (error instanceof SyntaxError) fail('protocol', new SfProjectCopyText("/source_42fb0f3666edf47ae7d61ec2",'模型输出不是有效JSON'))
    throw error
  }
}

function parseDraft(output: string): RuntimeExpressionDraftV1 {
  const source = parseJson(output)
  exact(source, ['kind', 'text', 'dialogue', 'evidenceEventSequences', 'assertedReferences'], new SfProjectCopyText("/source_ee133c1a7aa9baeeae55f18c",'结果演绎候选'))
  if (!['scene', 'combat', 'quest', 'system'].includes(String(source.kind))) fail('schema', new SfProjectCopyText("/source_af78914b373d290f18a1b2b1",'kind无效'))
  if (source.dialogue !== '') fail('schema', new SfProjectCopyText("/source_24105870f1fea0f911d4ea1e",'G6-05不得借结果演绎生成角色对白'))
  if (!Array.isArray(source.evidenceEventSequences) || source.evidenceEventSequences.length > 64) {
    fail('schema', new SfProjectCopyText("/source_6131d9b8fb307abb86017541",'evidenceEventSequences必须是最多64项数组'))
  }
  const evidenceEventSequences = source.evidenceEventSequences.map((value, index) => {
    if (!Number.isSafeInteger(value) || Number(value) < 1) fail('schema', ((sfDetailP05)=>new SfProjectCopyText("/source_a71c9dd4ee0f3bbbb79f8332",`evidenceEventSequences[${sfDetailP05}]无效`,{p0:sfDetailP05}))(sfCopyParameter(index)))
    return Number(value)
  })
  if (new Set(evidenceEventSequences).size !== evidenceEventSequences.length) fail('schema', new SfProjectCopyText("/source_3ecc42aa62cb6f16a8440cce",'证据事件序号不得重复'))
  if (!Array.isArray(source.assertedReferences) || source.assertedReferences.length > 64) {
    fail('schema', new SfProjectCopyText("/source_ab99063c66ffaf4a4374f275",'assertedReferences必须是最多64项数组'))
  }
  const assertedReferences = source.assertedReferences.map((value, index) => {
    const reference = record(value, `assertedReferences[${index}]`)
    exact(reference, ['kind', 'key'], `assertedReferences[${index}]`)
    if (!REFERENCE_KINDS.has(reference.kind as ExpressionReferenceKind)
      || typeof reference.key !== 'string' || !STABLE_KEY.test(reference.key)) {
      fail('schema', ((sfDetailP06)=>new SfProjectCopyText("/source_7a8db1b398e042b450bb6c95",`assertedReferences[${sfDetailP06}]无效`,{p0:sfDetailP06}))(sfCopyParameter(index)))
    }
    return { kind: reference.kind as ExpressionReferenceKind, key: reference.key }
  })
  const identities = assertedReferences.map(reference => `${reference.kind}:${reference.key}`)
  if (new Set(identities).size !== identities.length) fail('schema', new SfProjectCopyText("/source_e6bd1305f1ff560c0c08d8ac",'事实引用不得重复'))
  return {
    kind: source.kind as ExpressionKind,
    text: text(source.text, 'text', 6_000),
    dialogue: '',
    evidenceEventSequences,
    assertedReferences,
  }
}

function referenceIdentity(reference: TextOpenWorldRuntimeExpressionReferenceV1): string {
  return `${reference.kind}:${reference.key}`
}

function deriveKind(
  action: TextOpenWorldParsedModulesV1['actions']['actions'][number],
  receipt: TextOpenWorldFeedbackReceiptV1,
): ExpressionKind {
  const category = action.category
  if (receipt.changes.some(change => change.domain === 'combat')
    || category === 'start-combat' || category === 'continue-combat'
    || category === 'combat-state-action' || category === 'combat-reward-action'
    || category === 'combat-basic-attack' || category === 'combat-skill'
    || category === 'combat-item' || category === 'combat-enemy-skill' || category === 'escape') {
    return 'combat'
  }
  if (receipt.changes.some(change => change.domain === 'quests')
    || category === 'accept-quest' || category === 'restart-quest'
    || category === 'abandon-quest' || category === 'objective-action'
    || category === 'quest-action' || category === 'claim-reward'
    || category === 'track' || category === 'untrack') {
    return 'quest'
  }
  if (category === 'move' || category === 'travel' || category === 'fast-travel'
    || category === 'observe' || category === 'investigate' || category === 'talk'
    || category === 'take' || category === 'read' || category === 'attack-actor'
    || category === 'steal' || category === 'deceive' || category === 'crime'
    || category === 'rest' || category === 'respawn') {
    return 'scene'
  }
  return 'system'
}

function buildAllowedReferences(receipt: TextOpenWorldFeedbackReceiptV1 & { commandId: string }) {
  const result: TextOpenWorldRuntimeExpressionReferenceV1[] = [
    { kind: 'action', key: receipt.actionKey },
    { kind: 'outcome', key: `outcome.${receipt.status}` },
    ...receipt.evidenceEventSequences.map(sequence => ({ kind: 'event' as const, key: `event.${sequence}` })),
    ...receipt.changes.flatMap((change, index) => [
      { kind: 'change' as const, key: `change.${index}` },
      { kind: 'effect' as const, key: change.effectKey },
      { kind: 'operation' as const, key: `operation.${change.operation}` },
    ]),
    ...receipt.randomEvidence.map((_evidence, index) => ({ kind: 'random' as const, key: `random.${index}` })),
  ]
  if (receipt.targetKey) result.push({ kind: 'target', key: receipt.targetKey })
  return new Map(result.map(reference => [referenceIdentity(reference), reference]))
}

function numericClaims(value: unknown): Set<string> {
  return new Set((JSON.stringify(value).match(/-?\d+(?:\.\d+)?/g) ?? []).map(item => String(Number(item))))
}

async function loadSurface(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  receipt: TextOpenWorldFeedbackReceiptV1
}): Promise<RuntimeExpressionSurfaceV1> {
  const supplied = await verifyTextOpenWorldFeedbackReceiptV1(input.receipt)
  if (supplied.sessionId !== input.productRuntimeSessionId || supplied.phase !== 'terminal'
    || !supplied.outcomeCommitted || !supplied.commandId) {
    fail('receipt', new SfProjectCopyText("/source_b2ad8dd4180b439741d51637",'结果演绎只接受当前Session已提交的终态回执'))
  }
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_5e566a48104dce78e7f349c6",'结果演绎请求不属于当前文字开放世界实例'))
  }
  const [binding, state, canonicalReceipt] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
    readTextOpenWorldFeedbackV1({ sessionId: input.productRuntimeSessionId, commandId: supplied.commandId }),
  ])
  if (canonicalReceipt.receiptHash !== supplied.receiptHash) fail('receipt', new SfProjectCopyText("/source_be72fe057868d0ad486963f2",'回执与当前规范事件证据不一致'))
  const receipt = canonicalReceipt as TextOpenWorldFeedbackReceiptV1 & { phase: 'terminal'; commandId: string }
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  if (receipt.resultingSequence == null || receipt.resultingSequence > projection.lastEventSequence) {
    fail('receipt', new SfProjectCopyText("/source_cb2d1be6364b2a1e592854da",'终态回执超出当前可重放事件头'))
  }
  const modules = parseTextOpenWorldModulesV1(binding.runtimePackage)
  const action = modules.actions.actions.find(item => item.key === receipt.actionKey)
    ?? fail('receipt', new SfProjectCopyText("/source_384220f9a0e929c52aa5b04d",'终态回执引用的Action不在冻结运行包中'))
  const scenes = projectTextOpenWorldScenesV1(projection)
  const selectedSceneKey = scenes.status === 'ready'
    ? scenes.scenes.find(item => item.key === scenes.recommendedSceneKey)?.key ?? scenes.scenes[0]?.key ?? null
    : null
  return {
    projection,
    modules,
    receipt,
    expectedKind: deriveKind(action, receipt),
    selectedSceneKey,
    allowedReferences: buildAllowedReferences(receipt),
    allowedNumericClaims: numericClaims(receipt),
  }
}

function validateAgainstSurface(draft: RuntimeExpressionDraftV1, surface: RuntimeExpressionSurfaceV1): void {
  if (draft.kind !== surface.expectedKind) fail('kind', new SfProjectCopyText("/source_14cc09554497b7af351b7266",'候选类型与确定性Action/Effect分类不一致'))
  if (draft.evidenceEventSequences.length !== surface.receipt.evidenceEventSequences.length
    || draft.evidenceEventSequences.some((sequence, index) => sequence !== surface.receipt.evidenceEventSequences[index])) {
    fail('evidence', new SfProjectCopyText("/source_89faafdf94aae662a5862a22",'候选必须逐项引用且只能引用本次终态回执的正式事件'))
  }
  for (const reference of draft.assertedReferences) {
    if (!surface.allowedReferences.has(referenceIdentity(reference))) {
      fail('reference', new SfProjectCopyText("/source_a47d1c542fc4e17a08bf8296",'候选声明了本次终态回执之外的事实引用'))
    }
  }
  for (const required of [
    `action:${surface.receipt.actionKey}`,
    `outcome:outcome.${surface.receipt.status}`,
  ]) {
    if (!draft.assertedReferences.some(reference => referenceIdentity(reference) === required)) {
      fail('reference', new SfProjectCopyText("/source_9270d914e84945a1e115e867",'候选缺少Action或正式结果引用'))
    }
  }
  const claims = draft.text.match(/-?\d+(?:\.\d+)?/g) ?? []
  if (claims.some(value => !surface.allowedNumericClaims.has(String(Number(value))))) {
    fail('numeric-claim', new SfProjectCopyText("/source_61a212fc9acaa1e551e3c44f",'候选包含终态回执没有证明的数字'))
  }
}

function buildMessages(copy: ReturnType<typeof readPreparedProjectCopy>, surface: RuntimeExpressionSurfaceV1, context: string): ChatMessage[] {
  const allowedReferences = [...surface.allowedReferences.values()]
  return [{
    role: 'system',
    content: [
      copy.text('/source_85d47f53e45c32dc46b6b434'),
      copy.text('/source_023223b039c4bb36c9900a11'),
      copy.text('/source_264d8c8cc86a57601a6089d0'),
      copy.text('/source_efd7382600a9a48c1ad75fa0'),
      copy.text('/source_943f868114002dd19b746958'),
      copy.text('/source_f890180070ae8607421f84d6'),
      copy.text('/source_a8bb4ad878837b6951f3ca60'),
      '{"kind":"scene|combat|quest|system","text":"","dialogue":"","evidenceEventSequences":[],"assertedReferences":[{"kind":"action|target|outcome|change|effect|operation|event|random","key":""}]}',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_d5a16a1e6033e9b83b91097c', { p0: surface.expectedKind }),
      copy.text('/source_358b539079e54fac2cb771ab', { p0: JSON.stringify(surface.receipt) }),
      copy.text('/source_9ff676706f2d52bee0343249', { p0: JSON.stringify(surface.receipt.evidenceEventSequences) }),
      copy.text('/source_120bbbd555d0c85eaffc761c', { p0: JSON.stringify(allowedReferences) }),
      copy.text('/source_8a4e7899fa0b7276628c690c'),
      context,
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

function presentationFromCandidate(candidate: RuntimeExpressionCandidateV1): TextOpenWorldRuntimeExpressionPresentationV1 {
  return {
    version: 1, source: 'ai-candidate', status: 'generated', commandId: candidate.commandId, receiptHash: candidate.receiptHash,
    kind: candidate.kind, text: candidate.text, dialogue: '', evidenceEventSequences: [...candidate.evidenceEventSequences],
    assertedReferences: structuredClone(candidate.assertedReferences), baseSequence: candidate.baseSequence, candidateHash: candidate.candidateHash,
    contextManifestHash: candidate.contextManifestHash, runId: candidate.runId,
  }
}

export async function readTextOpenWorldRuntimeExpressionPresentationV1(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  runId: number
}) {
  const verified = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!verified || verified.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId
    || verified.snapshot.projection.state !== 'completed' || !verified.snapshot.projection.terminalReceiptHash) return undefined
  const candidate = record(verified.resumePayload, new SfProjectCopyText('/source_1c64b27f7724da77dea80c70', '结果演绎检查点')) as unknown as RuntimeExpressionCandidateV1
  const { candidateHash, contextManifestHash, ...body } = candidate
  const step = verified.snapshot.projection.steps[TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1]
  const binding = verified.snapshot.contract.version === 3 ? verified.snapshot.contract.scope.runtime : undefined
  const manifest = verified.snapshot.events.some(event => event.type === 'context.assembled'
    && event.payload.stepId === TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1 && event.payload.manifestHash === contextManifestHash)
  if (!binding || candidate.schema !== 'storyforge.text-open-world.runtime-expression-candidate' || candidate.version !== 1 || candidate.portable !== false
    || candidate.runId !== input.runId || candidate.productRuntimeSessionId !== input.productRuntimeSessionId
    || candidate.baseSequence !== binding.baseSequence || candidate.releaseHash !== binding.releaseHash
    || candidate.stateHash !== binding.stateHash || candidate.visibilityHash !== binding.visibilityHash
    || step?.candidateHash !== candidateHash || !manifest
    || await hashCanonicalValue(body) !== candidateHash) return undefined
  const receipt = await readTextOpenWorldFeedbackV1({ sessionId: input.productRuntimeSessionId, commandId: candidate.commandId })
  if (candidate.receiptHash !== receipt.receiptHash) return undefined
  return presentationFromCandidate(candidate)
}

export async function generateTextOpenWorldRuntimeExpressionV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  receipt: TextOpenWorldFeedbackReceiptV1
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertBeforeModel?: (actual: AIConfig) => Promise<void>
}): Promise<TextOpenWorldRuntimeExpressionPresentationV1> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }), receipt: structuredClone(input.receipt) }
  const locale = input.locale ?? 'zh-CN'
  const copy = readPreparedProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  if (!input.runAI && !input.aiConfig) fail('provider', new SfProjectCopyText("/source_c34360aa3b13e5cabdcab889",'缺少AI配置'))
  const initialSurface = await loadSurface(input)
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  const runtime = boundary.scope.runtime ?? fail('scope', new SfProjectCopyText("/source_9d12cf7e7db99c29c5f5c321",'运行边界缺少runtime'))
  const objective = copy.text('/source_fc6cc787f9d99b1a2b591af8', { p0: initialSurface.receipt.commandId })
  const contract = await createTextOpenWorldRuntimeAIRunContractV1({
    skillId: 'prose.text-open-world-runtime-expression',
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
    stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
  })
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
    attempt: 1,
  })
  let providerResponseObserved = false
  try {
    const preparation = await prepareTextOpenWorldRuntimeAIContextV1({
      locale,
      scope: input.scope,
      contractScope: contract.scope,
      skillId: 'prose.text-open-world-runtime-expression',
      objective,
      ...(initialSurface.selectedSceneKey ? { targetSceneKey: initialSurface.selectedSceneKey } : {}),
      terminalCommandIds: [initialSurface.receipt.commandId],
      signal: input.signal,
    })
    const baseManifest = await createTextOpenWorldRuntimeAIContextBaseManifestV2({
      preparation,
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
      attempt: 1,
    })
    const messages = buildMessages(copy, initialSurface, preparation.execution.contextPacket.content)
    const preflight = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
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
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
      attempt: 1,
      bindingHash: preflight.evidence.promptHash,
    })
    const executionBinding = contract.executionBindings.find(item => (
      item.stepId === TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1
    )) ?? fail('contract', new SfProjectCopyText("/source_cb8a84ab73726687c1068450",'RunContract缺少expression执行绑定'))
    const output = input.runAI
      ? await input.runAI(messages, input.signal)
      : await executeTextOpenWorldRuntimeAISkillV1({
          scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
          skillId: 'prose.text-open-world-runtime-expression',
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
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
      attempt: 1,
      outputHash: await sha256Text(output),
    })
    const draft = parseDraft(output)
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
    const surface = await loadSurface(input)
    validateAgainstSurface(draft, surface)
    const candidateWithoutManifest = {
      schema: 'storyforge.text-open-world.runtime-expression-candidate' as const,
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      baseSequence: runtime.baseSequence,
      stateHash: runtime.stateHash,
      visibilityHash: runtime.visibilityHash,
      releaseHash: runtime.releaseHash,
      commandId: surface.receipt.commandId,
      receiptHash: surface.receipt.receiptHash,
      selectedSceneKey: surface.selectedSceneKey,
      ...draft,
    }
    const candidateHash = await hashCanonicalValue(candidateWithoutManifest)
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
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
    const candidate: RuntimeExpressionCandidateV1 = {
      ...candidateWithoutManifest,
      contextManifestHash: finalized.manifest.manifestHash,
      candidateHash,
    }
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'candidate.persisted', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
      attempt: 1,
      candidateHash,
      requiresConfirmation: false,
    })
    const checkpoint = await createAgentRunCheckpointV1({
      scope: input.scope,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = checkpoint.snapshot
    const adoptionHash = await hashCanonicalValue({
      candidateHash,
      contextManifestHash: candidate.contextManifestHash,
      commandId: candidate.commandId,
      receiptHash: candidate.receiptHash,
      writeTargets: [],
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
        candidateHash,
        adoptionHash,
        commandIds: [candidate.commandId],
        baseSequence: candidate.baseSequence,
        resultingSequence: candidate.baseSequence,
      },
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.succeeded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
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
        { id: 'runtime.terminal-receipt-exact', status: 'passed', evidenceRefs: [`receipt:${candidate.receiptHash}`] },
        ...candidate.evidenceEventSequences.map(sequence => ({
          id: `runtime.event.${sequence}`,
          status: 'passed' as const,
          evidenceRefs: [`event-sequence:${sequence}`],
        })),
        { id: 'runtime.read-only', status: 'passed', evidenceRefs: ['write-targets:none'] },
        { id: 'runtime.fallback-declared', status: 'passed', evidenceRefs: ['fallback:deterministic-system-receipt'] },
      ],
      acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.accepted', {
      receiptHash: receipt.receiptHash,
    })
    return presentationFromCandidate(candidate)
  } catch (error) {
    const { failTextOpenWorldRuntimeAIRunV1 } = await import('./runtime-ai-resilience')
    throw await failTextOpenWorldRuntimeAIRunV1({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1,
      error,
      signal: input.signal,
      providerResponseObserved,
    })
  }
}
