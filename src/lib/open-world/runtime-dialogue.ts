import { SUPPORTED_LOCALES, type LangCode } from '../../i18n/catalog'
import { historicalProjectCopyParts, isProjectCopyLocalePrepared } from '../../i18n/project-copy'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import {
  TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1,
  textOpenWorldRuntimeDialogueRecordLimitV1,
} from './runtime-dialogue-window'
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
  TextOpenWorldActionAvailabilityV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
  WorkspaceScope,
} from '../types'
import { createTextOpenWorldActionRegistryV1 } from './action-registry'
import {
  createTextOpenWorldRuntimeAIRunContractV1,
  TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
} from './runtime-ai-contract'
import {
  createTextOpenWorldRuntimeAIContextBaseManifestV2,
  prepareTextOpenWorldRuntimeAIContextV1,
} from './runtime-ai-context'
import { executeTextOpenWorldRuntimeAISkillV1 } from './runtime-ai-execution'
import { parseTextOpenWorldModulesV1 } from './modules'
import { readProductRuntimeState } from './runtime-api'
import {
  isTextOpenWorldSceneSurfaceActionV1,
  projectTextOpenWorldScenesV1,
  type TextOpenWorldProjectedSceneV1,
} from './scene-projection'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'
import {
  deriveTextOpenWorldContextsV1,
  parseTextOpenWorldSessionProjectionV1,
} from './session-projection'

export const TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1 = 'text-open-world-runtime-ai:dialogue' as const
export const TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_HISTORY_LIMIT_V1 = TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1.records

const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

export interface TextOpenWorldRuntimeDialogueHistoryTurnV1 {
  speaker: 'player' | 'npc'
  actorKey: string | null
  text: string
}

export interface TextOpenWorldRuntimeDialogueResolutionV1 {
  version: 1
  source: 'ai-candidate'
  status: 'generated'
  selectedSceneKey: string
  actorKey: string
  actorName: string
  tone: 'bad' | 'neutral' | 'good'
  replyText: string
  citedKnowledgeKeys: string[]
  recommendedActionKeys: string[]
  recommendedChoiceKeys: string[]
  boundaryExplanation: string | null
  baseSequence: number
  candidateHash: string
  contextManifestHash: string
  runId: number
}

export interface TextOpenWorldRuntimeDialogueFallbackV1 {
  version: 1
  source: 'frozen-scene-fallback'
  status: 'fallback'
  selectedSceneKey: string
  actorKey: string
  actorName: string
  tone: 'bad' | 'neutral' | 'good'
  replyText: string
  citedKnowledgeKeys: []
  recommendedActionKeys: []
  recommendedChoiceKeys: []
  boundaryExplanation: string
  baseSequence: null
  candidateHash: null
  contextManifestHash: null
  runId: null
}

export type TextOpenWorldRuntimeDialoguePresentationV1 =
  | TextOpenWorldRuntimeDialogueResolutionV1
  | TextOpenWorldRuntimeDialogueFallbackV1

interface RuntimeDialogueDraftV1 {
  kind: 'npc-dialogue'
  actorKey: string
  replyText: string
  tone: 'bad' | 'neutral' | 'good'
  citedKnowledgeKeys: string[]
  recommendedActionKeys: string[]
  recommendedChoiceKeys: string[]
  boundaryExplanation: string | null
}

interface RuntimeDialogueCandidateV1 extends RuntimeDialogueDraftV1 {
  schema: 'storyforge.text-open-world.runtime-dialogue-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  selectedSceneKey: string
  utteranceHash: string
  recentDialogueHash: string
  contextManifestHash: string
  candidateHash: string
}

interface RuntimeDialogueSurfaceV1 {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  scene: TextOpenWorldProjectedSceneV1 & { actor: NonNullable<TextOpenWorldProjectedSceneV1['actor']> }
  actions: TextOpenWorldActionAvailabilityV1[]
  choiceKeys: string[]
  allowedKnowledgeKeys: string[]
  forbiddenKnowledgePhrases: string[]
}

function fail(code: string | SfProjectCopyFragment, message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_265cab7bfef5ef86cbd67c7f", `[text-open-world-runtime-dialogue:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(code), sfCopyParameter(message))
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

function normalizedText(value: unknown, label: string | SfProjectCopyFragment, maximum: number, nullable = false): string | null {
  if (value === null && nullable) return null
  if (typeof value !== 'string') fail('schema', ((sfDetailP03,sfDetailP1)=>new SfProjectCopyText("/source_80dda56f7e074229af386dc6",`${sfDetailP03}必须是字符串${sfDetailP1}`,{p0:sfDetailP03,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(nullable ? new SfProjectCopyText('/source_f2f1242f445e55f581b6005f', '或null') : '')))
  const normalized = value.normalize('NFC').trim()
  if (!normalized && !nullable) fail('schema', ((sfDetailP04)=>new SfProjectCopyText("/source_c0c5b8ccd91d46e62e0b030c",`${sfDetailP04}不能为空`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  if (normalized.length > maximum) fail('schema', ((sfDetailP05,sfDetailP12)=>new SfProjectCopyText("/source_7e7eeb00daee2752b4b9d4fa",`${sfDetailP05}超过${sfDetailP12}字符`,{p0:sfDetailP05,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  return normalized
}

function stableKeys(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail('schema', ((sfDetailP06,sfDetailP13)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP06}必须是最多${sfDetailP13}项数组`,{p0:sfDetailP06,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const keys = value.map((item, index) => {
    if (typeof item !== 'string' || !STABLE_KEY.test(item)) fail('schema', ((sfDetailP07,sfDetailP14)=>new SfProjectCopyText("/source_0b72064d57efa740d6d04a1f",`${sfDetailP07}[${sfDetailP14}]不是稳定键`,{p0:sfDetailP07,p1:sfDetailP14}))(sfCopyParameter(label),sfCopyParameter(index)))
    return item
  })
  if (new Set(keys).size !== keys.length) fail('schema', ((sfDetailP08)=>new SfProjectCopyText("/source_65438554f1976c7cb6451bdc",`${sfDetailP08}不得重复`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  return keys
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

function parseDraft(output: string): RuntimeDialogueDraftV1 {
  const source = parseJson(output)
  exact(source, [
    'kind', 'actorKey', 'replyText', 'tone', 'citedKnowledgeKeys',
    'recommendedActionKeys', 'recommendedChoiceKeys', 'boundaryExplanation',
  ], new SfProjectCopyText("/source_ab93b964f63c93cc92dee986",'对白候选'))
  if (source.kind !== 'npc-dialogue') fail('schema', new SfProjectCopyText("/source_af78914b373d290f18a1b2b1",'kind无效'))
  if (typeof source.actorKey !== 'string' || !STABLE_KEY.test(source.actorKey)) fail('schema', new SfProjectCopyText("/source_48c2a14bd4aaedfff02f71b3",'actorKey无效'))
  if (!['bad', 'neutral', 'good'].includes(String(source.tone))) fail('schema', new SfProjectCopyText("/source_285ef752231828828d1f7816",'tone无效'))
  return {
    kind: 'npc-dialogue',
    actorKey: source.actorKey,
    replyText: normalizedText(source.replyText, 'replyText', TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1.npcChars)!,
    tone: source.tone as RuntimeDialogueDraftV1['tone'],
    citedKnowledgeKeys: stableKeys(source.citedKnowledgeKeys, 'citedKnowledgeKeys', 32),
    recommendedActionKeys: stableKeys(source.recommendedActionKeys, 'recommendedActionKeys', 16),
    recommendedChoiceKeys: stableKeys(source.recommendedChoiceKeys, 'recommendedChoiceKeys', 16),
    boundaryExplanation: normalizedText(source.boundaryExplanation, 'boundaryExplanation', 1_000, true),
  }
}

function normalizeHistory(
  value: readonly TextOpenWorldRuntimeDialogueHistoryTurnV1[] | undefined,
  actorKey: string,
): TextOpenWorldRuntimeDialogueHistoryTurnV1[] {
  if (!value) return []
  if (!Array.isArray(value) || value.length > TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_HISTORY_LIMIT_V1) {
    fail('history', ((sfDetailP09)=>new SfProjectCopyText("/source_7a9e035309dccbf4ec03cc1d",`当前场景临时对白最多${sfDetailP09}条记录`,{p0:sfDetailP09}))(sfCopyParameter(TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_HISTORY_LIMIT_V1)))
  }
  let total = 0
  return value.map((turn, index) => {
    const source = record(turn, `recentDialogue[${index}]`)
    exact(source, ['speaker', 'actorKey', 'text'], `recentDialogue[${index}]`)
    if (!['player', 'npc'].includes(String(source.speaker))) fail('history', ((sfDetailP010)=>new SfProjectCopyText("/source_61e21b0694f7d7992db3974c",`recentDialogue[${sfDetailP010}].speaker无效`,{p0:sfDetailP010}))(sfCopyParameter(index)))
    const speaker = source.speaker as TextOpenWorldRuntimeDialogueHistoryTurnV1['speaker']
    if ((speaker === 'player' && source.actorKey !== null)
      || (speaker === 'npc' && source.actorKey !== actorKey)) {
      fail('history', ((sfDetailP011)=>new SfProjectCopyText("/source_6542e9c8ebeba12c74a7ac57",`recentDialogue[${sfDetailP011}]越过当前角色边界`,{p0:sfDetailP011}))(sfCopyParameter(index)))
    }
    const turnText = normalizedText(source.text, `recentDialogue[${index}].text`, textOpenWorldRuntimeDialogueRecordLimitV1(speaker))!
    total += turnText.length
    const { totalChars } = TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1
    if (total > totalChars) fail('history', ((sfDetailP012)=>new SfProjectCopyText("/source_a41e1cff3796bd040a9d5350",`当前场景临时对白超过${sfDetailP012}字符`,{p0:sfDetailP012}))(sfCopyParameter(totalChars)))
    return { speaker, actorKey: source.actorKey as string | null, text: turnText }
  })
}

async function loadSurface(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
}): Promise<RuntimeDialogueSurfaceV1> {
  if (!STABLE_KEY.test(input.selectedSceneKey)) fail('scene', new SfProjectCopyText("/source_914266e5acc7381f7d5c4e21",'selectedSceneKey无效'))
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_644e61763ce55a7d9a15ae4c",'对白请求不属于当前文字开放世界实例'))
  }
  const [binding, state] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
  ])
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  const modules = parseTextOpenWorldModulesV1(binding.runtimePackage)
  const sceneProjection = projectTextOpenWorldScenesV1(projection)
  if (sceneProjection.status !== 'ready') fail('scene', new SfProjectCopyText("/source_b47cc4937b1abe5b5a3f8476",'当前运行包不支持vNext角色对白'))
  const projected = sceneProjection.scenes.find(item => item.key === input.selectedSceneKey)
  if (!projected || projected.sourceKind !== 'actor-dialogue' || !projected.actor) {
    fail('scene', new SfProjectCopyText("/source_d614961590ff214bee9e79bd",'所选场景不是当前可见的角色对白场景'))
  }
  const actor = projected.actor
  const authored = modules.narrative.version === 2
    ? modules.narrative.scenes.find(item => item.key === projected.key)
    : null
  if (!authored || authored.actorKey !== actor.key) fail('scene', new SfProjectCopyText("/source_2e834e5fa063d9d6917e4fbd",'角色对白场景与冻结定义不一致'))
  const projectedActions = createTextOpenWorldActionRegistryV1(binding.runtimePackage)
    .project(deriveTextOpenWorldContextsV1(projection).action)
    .filter(item => item.available)
  const byKey = new Map(projectedActions.map(item => [item.action.key, item]))
  const authoredKeys = new Set(sceneProjection.scenes.flatMap(item => item.actionKeys))
  const ambientKeys = projectedActions
    .filter(isTextOpenWorldSceneSurfaceActionV1)
    .map(item => item.action.key)
    .filter(key => !authoredKeys.has(key))
  const actions = [...projected.actionKeys, ...ambientKeys]
    .flatMap(key => byKey.get(key) ?? [])
    .filter((item, index, all) => all.findIndex(candidate => candidate.action.key === item.action.key) === index)
  const authoredAllowed = new Set(authored.allowedKnowledgeClaimKeys)
  const acquiredKnowledge = new Set(projection.memory.actorKnowledgeByActorKey[actor.key] ?? [])
  const allowedKnowledgeKeys = modules.knowledge.entries
    .filter(entry => (entry.actorKeys.includes(actor.key) || acquiredKnowledge.has(entry.key))
      && authoredAllowed.has(entry.key))
    .map(entry => entry.key)
    .sort()
  const allowedSet = new Set(allowedKnowledgeKeys)
  const forbiddenKnowledgePhrases = modules.knowledge.entries
    .filter(entry => !allowedSet.has(entry.key))
    .flatMap(entry => [entry.key, entry.title, entry.content])
  return {
    projection,
    modules,
    scene: { ...projected, actor },
    actions,
    choiceKeys: projected.fixedChoices.map(choice => choice.key),
    allowedKnowledgeKeys,
    forbiddenKnowledgePhrases,
  }
}

function normalizedLeakText(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('zh-CN').replace(/\s+/g, '')
}

function phraseLength(value: string): number {
  return Array.from(value.normalize('NFC').replace(/\s+/g, '')).length
}

function validateAgainstSurface(draft: RuntimeDialogueDraftV1, surface: RuntimeDialogueSurfaceV1): void {
  if (draft.actorKey !== surface.scene.actor.key) fail('actor', new SfProjectCopyText("/source_0e08674d50bd510c183a9635",'候选角色不是所选场景当前在场角色'))
  if (draft.tone !== surface.scene.actor.attitude) fail('tone', new SfProjectCopyText("/source_b95fedfdc61494eda6a6b7af",'候选语气与代码计算的三档态度不一致'))
  const allowedKnowledge = new Set(surface.allowedKnowledgeKeys)
  const allowedActions = new Set(surface.actions.map(item => item.action.key))
  const allowedChoices = new Set(surface.choiceKeys)
  if (draft.citedKnowledgeKeys.some(key => !allowedKnowledge.has(key))) fail('knowledge', new SfProjectCopyText("/source_e645600fd2b6225971674447",'候选引用了角色在本场景不可声明的知识'))
  if (draft.recommendedActionKeys.some(key => !allowedActions.has(key))) fail('action', new SfProjectCopyText("/source_bb6c898878d44b0d5fc6cb00",'候选推荐了所选场景闭集之外的Action'))
  if (draft.recommendedChoiceKeys.some(key => !allowedChoices.has(key))) fail('choice', new SfProjectCopyText("/source_55e252a2bbb4227f4b03bf5a",'候选推荐了所选场景闭集之外的Choice'))

  const reply = normalizedLeakText(draft.replyText)
  for (const phrase of surface.forbiddenKnowledgePhrases) {
    const minimum = STABLE_KEY.test(phrase) ? 8 : phrase.includes('.') ? 8 : 6
    if (phraseLength(phrase) >= minimum && reply.includes(normalizedLeakText(phrase))) {
      fail('knowledge-leak', new SfProjectCopyText("/source_80d02cb1883baf153ca208df",'候选包含当前角色在本场景不可声明的冻结知识原文'))
    }
  }
}

function buildMessages(copy: ReturnType<typeof readPreparedProjectCopy>, input: {
  utterance: string
  selectedSceneKey: string
  actorKey: string
  actorName: string
  tone: 'bad' | 'neutral' | 'good'
  recentDialogue: readonly TextOpenWorldRuntimeDialogueHistoryTurnV1[]
  context: string
}): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      copy.text('/source_e5918237e6d87c8f4ee2072f'),
      copy.text('/source_edb9f244c34b64c885062311'),
      copy.text('/source_f1f1a4e5d620890936dc2f03'),
      copy.text('/source_a4e0d344007b0b2a7d0a0c8e'),
      copy.text('/source_49edc449fb21711acd981ed5'),
      copy.text('/source_f525dfbc50d38f1708105301'),
      '{"kind":"npc-dialogue","actorKey":"","replyText":"","tone":"bad|neutral|good","citedKnowledgeKeys":[],"recommendedActionKeys":[],"recommendedChoiceKeys":[],"boundaryExplanation":null}',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_994b46f2f948ea40d5c84aba', { p0: input.selectedSceneKey }),
      copy.text('/source_8084fa0b1d4bab0ca60e0857', { p0: input.actorKey, p1: input.actorName }),
      copy.text('/source_9ee34c6acc2532a0b34833d4', { p0: input.tone }),
      copy.text('/source_06c384296e046da664f17221', { p0: input.utterance }),
      copy.text('/source_fe30d8e9b98f6660feba6584', { p0: JSON.stringify(input.recentDialogue) }),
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

export function createTextOpenWorldRuntimeDialogueFallbackV1(
  scene: TextOpenWorldProjectedSceneV1,
  locale: LangCode = 'zh-CN',
): TextOpenWorldRuntimeDialogueFallbackV1 {
  if (scene.sourceKind !== 'actor-dialogue' || !scene.actor) {
    fail('fallback', new SfProjectCopyText("/source_bdac1a7c4dededa4fc2874cd",'只有当前角色对白场景可以使用冻结对白降级'))
  }
  const copy = readPreparedProjectCopy(locale)
  return {
    version: 1,
    source: 'frozen-scene-fallback',
    status: 'fallback',
    selectedSceneKey: scene.key,
    actorKey: scene.actor.key,
    actorName: scene.actor.name,
    tone: scene.actor.attitude,
    replyText: scene.openingText,
    citedKnowledgeKeys: [],
    recommendedActionKeys: [],
    recommendedChoiceKeys: [],
    boundaryExplanation: copy.text('/source_4670924105a012b8f31eae3b'),
    baseSequence: null,
    candidateHash: null,
    contextManifestHash: null,
    runId: null,
  }
}

function presentDialogue(candidate: RuntimeDialogueCandidateV1, actorName: string): TextOpenWorldRuntimeDialogueResolutionV1 {
  return { version: 1, source: 'ai-candidate', status: 'generated', selectedSceneKey: candidate.selectedSceneKey,
    actorKey: candidate.actorKey, actorName, tone: candidate.tone, replyText: candidate.replyText, citedKnowledgeKeys: [...candidate.citedKnowledgeKeys],
    recommendedActionKeys: [...candidate.recommendedActionKeys], recommendedChoiceKeys: [...candidate.recommendedChoiceKeys],
    boundaryExplanation: candidate.boundaryExplanation, baseSequence: candidate.baseSequence,
    candidateHash: candidate.candidateHash, contextManifestHash: candidate.contextManifestHash, runId: candidate.runId }
}

async function readVerifiedRuntimeDialogueCandidate(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved || !saved.snapshot.projection.terminalReceiptHash || saved.snapshot.projection.state !== 'completed'
    || saved.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId) return undefined
  const candidate = record(saved.resumePayload, new SfProjectCopyText('/source_b99caf2a21f8bed725ec4c03', '对白检查点')) as unknown as RuntimeDialogueCandidateV1
  const { candidateHash, contextManifestHash, ...body } = candidate
  const binding = saved.snapshot.contract.version === 3 ? saved.snapshot.contract.scope.runtime : undefined
  const stepId = TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1
  if (!binding || candidate.schema !== 'storyforge.text-open-world.runtime-dialogue-candidate' || candidate.version !== 1 || candidate.portable !== false
    || candidate.runId !== input.runId || candidate.productRuntimeSessionId !== input.productRuntimeSessionId
    || candidate.baseSequence !== binding.baseSequence || candidate.releaseHash !== binding.releaseHash
    || candidate.stateHash !== binding.stateHash || candidate.visibilityHash !== binding.visibilityHash
    || saved.snapshot.projection.steps[stepId]?.candidateHash !== candidateHash
    || !saved.snapshot.events.some(event => event.type === 'context.assembled' && event.payload.stepId === stepId
      && event.payload.manifestHash === contextManifestHash) || await hashCanonicalValue(body) !== candidateHash) return undefined
  return { candidate, objective: saved.snapshot.contract.objective, receiptHash: saved.snapshot.projection.terminalReceiptHash }
}

export async function readTextOpenWorldRuntimeDialogueReceiptV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readVerifiedRuntimeDialogueCandidate(input)
  return saved && { candidateHash: saved.candidate.candidateHash, receiptHash: saved.receiptHash }
}

export async function readTextOpenWorldRuntimeDialogueResolutionV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readVerifiedRuntimeDialogueCandidate(input)
  if (!saved) return undefined
  const { candidate, objective } = saved
  const { scene } = await loadSurface({ ...input, selectedSceneKey: candidate.selectedSceneKey })
  if (scene.actor.key !== candidate.actorKey) return undefined
  // V1 persisted the objective and the exact utterance hash, but no UI locale.
  // Match template parts, never delimiters in the actor name or the player's own text.
  const locales = [...SUPPORTED_LOCALES].sort((a, b) => Number(isProjectCopyLocalePrepared(b)) - Number(isProjectCopyLocalePrepared(a)))
  for (const locale of locales) {
    const parts = await historicalProjectCopyParts(locale, '/source_ed50bbfbddf3ac64b51c7e44', {
      p0: scene.actor.name, p1: candidate.selectedSceneKey, p2: '',
    })
    const slot = parts.findIndex(part => part.kind === 'parameter' && part.name === 'p2')
    if (slot < 0 || parts.slice(slot + 1).some(part => part.kind === 'parameter' && part.name === 'p2')) continue
    const prefix = parts.slice(0, slot).map(part => part.text).join('')
    const suffix = parts.slice(slot + 1).map(part => part.text).join('')
    if (objective.length <= prefix.length + suffix.length || !objective.startsWith(prefix) || !objective.endsWith(suffix)) continue
    const utterance = objective.slice(prefix.length, objective.length - suffix.length)
    if (await sha256Text(utterance) === candidate.utteranceHash) {
      return { resolution: presentDialogue(candidate, scene.actor.name), utterance }
    }
  }
  return undefined
}

export async function generateTextOpenWorldRuntimeDialogueV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
  utterance: string
  recentDialogue?: readonly TextOpenWorldRuntimeDialogueHistoryTurnV1[]
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertBeforeModel?: (actual: AIConfig) => Promise<void>
}): Promise<TextOpenWorldRuntimeDialogueResolutionV1> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }), ...(input.recentDialogue === undefined ? {} : { recentDialogue: structuredClone(input.recentDialogue) }) }
  const locale = input.locale ?? 'zh-CN'
  const copy = readPreparedProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  const utterance = input.utterance.normalize('NFC').trim()
  const { playerChars } = TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1
  if (!utterance || utterance.length > playerChars) fail('input', ((sfDetailP013)=>new SfProjectCopyText("/source_003c45df547c6650b673c850",`玩家输入必须为1到${sfDetailP013}字符`,{p0:sfDetailP013}))(sfCopyParameter(playerChars)))
  if (!STABLE_KEY.test(input.selectedSceneKey)) fail('scene', new SfProjectCopyText("/source_914266e5acc7381f7d5c4e21",'selectedSceneKey无效'))
  if (!input.runAI && !input.aiConfig) fail('provider', new SfProjectCopyText("/source_c34360aa3b13e5cabdcab889",'缺少AI配置'))

  const initialSurface = await loadSurface({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    selectedSceneKey: input.selectedSceneKey,
  })
  const recentDialogue = normalizeHistory(input.recentDialogue, initialSurface.scene.actor.key)
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  const runtime = boundary.scope.runtime ?? fail('scope', new SfProjectCopyText("/source_9d12cf7e7db99c29c5f5c321",'运行边界缺少runtime'))
  const objective = copy.text('/source_ed50bbfbddf3ac64b51c7e44', { p0: initialSurface.scene.actor.name, p1: input.selectedSceneKey, p2: utterance })
  const contract = await createTextOpenWorldRuntimeAIRunContractV1({
    skillId: 'prose.text-open-world-runtime-dialogue',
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
    stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
  })
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
    attempt: 1,
  })
  let providerResponseObserved = false
  try {
    const preparation = await prepareTextOpenWorldRuntimeAIContextV1({
      locale,
      scope: input.scope,
      contractScope: contract.scope,
      skillId: 'prose.text-open-world-runtime-dialogue',
      objective,
      targetSceneKey: input.selectedSceneKey,
      targetActorKey: initialSurface.scene.actor.key,
      signal: input.signal,
    })
    const baseManifest = await createTextOpenWorldRuntimeAIContextBaseManifestV2({
      preparation,
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
      attempt: 1,
    })
    const messages = buildMessages(copy, {
      utterance,
      selectedSceneKey: input.selectedSceneKey,
      actorKey: initialSurface.scene.actor.key,
      actorName: initialSurface.scene.actor.name,
      tone: initialSurface.scene.actor.attitude,
      recentDialogue,
      context: preparation.execution.contextPacket.content,
    })
    const preflight = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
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
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
      attempt: 1,
      bindingHash: preflight.evidence.promptHash,
    })
    const executionBinding = contract.executionBindings.find(item => (
      item.stepId === TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1
    )) ?? fail('contract', new SfProjectCopyText("/source_c175df6c178ebbb2e6234b1f",'RunContract缺少dialogue执行绑定'))
    const output = input.runAI
      ? await input.runAI(messages, input.signal)
      : await executeTextOpenWorldRuntimeAISkillV1({
          scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
          skillId: 'prose.text-open-world-runtime-dialogue',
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
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
      attempt: 1,
      outputHash: await sha256Text(output),
    })
    const draft = parseDraft(output)
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
    const surface = await loadSurface({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      selectedSceneKey: input.selectedSceneKey,
    })
    validateAgainstSurface(draft, surface)
    const candidateWithoutManifest = {
      schema: 'storyforge.text-open-world.runtime-dialogue-candidate' as const,
      version: 1 as const,
      portable: false as const,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      baseSequence: runtime.baseSequence,
      stateHash: runtime.stateHash,
      visibilityHash: runtime.visibilityHash,
      releaseHash: runtime.releaseHash,
      selectedSceneKey: input.selectedSceneKey,
      utteranceHash: await sha256Text(utterance),
      recentDialogueHash: await hashCanonicalValue(recentDialogue),
      ...draft,
    }
    const candidateHash = await hashCanonicalValue(candidateWithoutManifest)
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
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
    const candidate: RuntimeDialogueCandidateV1 = {
      ...candidateWithoutManifest,
      contextManifestHash: finalized.manifest.manifestHash,
      candidateHash,
    }
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'candidate.persisted', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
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
      baseSequence: candidate.baseSequence,
      selectedSceneKey: candidate.selectedSceneKey,
      actorKey: candidate.actorKey,
      writeTargets: [],
    })
    snapshot = await appendRuntimeCandidateAdoptedV1({
      scope: input.scope,
      runId: snapshot.run.id,
      expectedLastSequence: snapshot.projection.lastSequence,
      payload: {
        stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
        candidateHash,
        adoptionHash,
        commandIds: [],
        baseSequence: candidate.baseSequence,
        resultingSequence: candidate.baseSequence,
      },
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.succeeded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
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
        { id: 'runtime.actor-tone-exact', status: 'passed', evidenceRefs: [`actor:${candidate.actorKey}`, `tone:${candidate.tone}`] },
        {
          id: 'runtime.knowledge-scoped',
          status: 'passed',
          evidenceRefs: candidate.citedKnowledgeKeys.length
            ? candidate.citedKnowledgeKeys.map(key => `knowledge:${key}`)
            : ['knowledge:none-cited'],
        },
        { id: 'runtime.read-only', status: 'passed', evidenceRefs: ['write-targets:none'] },
        { id: 'runtime.fallback-declared', status: 'passed', evidenceRefs: ['fallback:frozen-scene-dialogue'] },
      ],
      acceptedAt: Date.now(),
    })
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'verification.accepted', {
      receiptHash: receipt.receiptHash,
    })
    return presentDialogue(candidate, surface.scene.actor.name)
  } catch (error) {
    const { failTextOpenWorldRuntimeAIRunV1 } = await import('./runtime-ai-resilience')
    throw await failTextOpenWorldRuntimeAIRunV1({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1,
      error,
      signal: input.signal,
      providerResponseObserved,
    })
  }
}
