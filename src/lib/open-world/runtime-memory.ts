import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import Dexie, { type Transaction } from 'dexie'
import {
  TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1,
  textOpenWorldRuntimeDialogueRecordLimitV1,
} from './runtime-dialogue-window'
import { assertTextOpenWorldSessionNewWorkV1, assertTextOpenWorldRuntimeNewWorkV1 } from './source-admission'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import {
  createAgentRunCheckpointV1,
  readLatestVerifiedAgentRunCheckpointV1,
} from '../agent/run/checkpoint'
import {
  appendAgentRunEventWithSettlementInTransactionV1,
  appendAgentRunEventV1,
  createAgentRunV1,
  readVerifiedAgentRunInTransactionV1,
  withAgentRunMutationLockV1,
  type AgentRunSnapshotV1,
} from '../agent/run/event-store'
import { parseAgentRunEventV1 } from '../agent/run/event-schema'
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
import { scopeTransactionTables } from '../workspace/scope'
import {
  applyProductRuntimeEvent,
  assertFormalRuntimeSourceUnchangedV1,
  hashProductRuntimeStateV1,
  replayProductRuntimeEvents,
  updateProductRuntimeSessionHeadV1,
} from '../product/runtime-core'
import type {
  AIConfig,
  AgentRunEventPayloadByTypeV1,
  ChatMessage,
  ProductRuntimeEvent,
  ProductRuntimeSession,
  TextOpenWorldMemoryCommitReceiptV1,
  TextOpenWorldMemoryCommittedEventPayloadV1,
  TextOpenWorldParsedModulesV1,
  TextOpenWorldSessionProjectionV1,
  WorkspaceScope,
} from '../types'
import {
  createTextOpenWorldRuntimeAIRunContractV1,
  TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
} from './runtime-ai-contract'
import {
  createTextOpenWorldRuntimeAIContextBaseManifestV2,
  prepareTextOpenWorldRuntimeAIContextV1,
} from './runtime-ai-context'
import { executeTextOpenWorldRuntimeAISkillV1 } from './runtime-ai-execution'
import { parseTextOpenWorldEffectsAppliedEventPayloadV1, replayTextOpenWorldEventProtocolV1 } from './event-contract'
import { parseTextOpenWorldModulesV1 } from './modules'
import { TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1 } from './runtime-dialogue'
import {
  createTextOpenWorldMemoryAdoptionHashV1,
  createTextOpenWorldMemoryEvidenceEventHashV1,
  parseTextOpenWorldMemoryCommittedEventPayloadV1,
} from './runtime-memory-contract'
import { readProductRuntimeState } from './runtime-api'
import { projectTextOpenWorldScenesV1 } from './scene-projection'
import { parseTextOpenWorldSessionProjectionV1 } from './session-projection'
import { verifyTextOpenWorldVNextSessionBindingV1 } from './session-binding'

export const TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1 = 'text-open-world-runtime-ai:memory' as const
export const TEXT_OPEN_WORLD_RUNTIME_MEMORY_DIALOGUE_LIMIT_V1 = TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1.records

const STABLE_KEY = /^[a-z][a-z0-9._:-]{0,199}$/
const HASH = /^[a-f0-9]{64}$/

type RunAI = (messages: ChatMessage[], signal?: AbortSignal) => Promise<string>

export interface TextOpenWorldRuntimeMemoryDialogueTurnV1 {
  speaker: 'player' | 'npc'
  actorKey: string | null
  text: string
  source: 'player-input' | 'ai-candidate' | 'frozen-scene-fallback'
  citedKnowledgeKeys: string[]
  dialogueCandidateHash: string | null
  dialogueContextManifestHash: string | null
  dialogueRunId: number | null
}

export interface TextOpenWorldRuntimeMemoryPresentationV1 {
  version: 1
  source: 'ai-memory'
  status: 'committed'
  memoryKey: string
  actorKey: string
  actorName: string
  sceneKey: string
  summary: string
  playerKnowledgeKeys: string[]
  actorKnowledgeKeys: string[]
  openThreadKeys: string[]
  coveredEventSequences: number[]
  eventSequence: number
  candidateHash: string
  contextManifestHash: string
  runId: number
}

interface RuntimeMemoryDraftV1 {
  kind: 'dialogue-window'
  subjectKey: string
  summary: string
  coveredEventSequences: number[]
  playerKnowledgeKeys: string[]
  actorKnowledgeKeys: string[]
  openThreadKeys: string[]
}

interface RuntimeMemoryCandidateV1 extends RuntimeMemoryDraftV1 {
  schema: 'storyforge.text-open-world.runtime-memory-candidate'
  version: 1
  portable: false
  runId: number
  productRuntimeSessionId: number
  baseSequence: number
  stateHash: string
  visibilityHash: string
  releaseHash: string
  selectedSceneKey: string
  actorKey: string
  sourceDialogueHash: string
  sourceDialogueKnowledgeKeys: string[]
  coveredEventHashes: string[]
  contextManifestHash: string
  candidateHash: string
}

interface MemorySurfaceV1 {
  projection: TextOpenWorldSessionProjectionV1
  modules: TextOpenWorldParsedModulesV1
  actorKey: string
  actorName: string
  selectedSceneKey: string
  allowedActorKnowledgeKeys: string[]
  playerKnownKnowledgeKeys: string[]
  visibleThreadKeys: string[]
  terminalEvents: ProductRuntimeEvent[]
}

function fail(code: string | SfProjectCopyFragment, message: string | SfProjectCopyFragment): never {
  throw ((sfErrorP0, sfErrorP1) => new SfProjectCopyError("/source_576db4bf5506a900cc56bcef", `[text-open-world-runtime-memory:${sfErrorP0}] ${sfErrorP1}`, {p0: sfErrorP0, p1: sfErrorP1}))(sfCopyParameter(code), sfCopyParameter(message))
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
  if (!normalized || normalized.length > maximum) fail('schema', ((sfDetailP04)=>new SfProjectCopyText("/source_a02a101b9f8d52b5699a36a8",`${sfDetailP04}无效`,{p0:sfDetailP04}))(sfCopyParameter(label)))
  return normalized
}

function keys(value: unknown, label: string | SfProjectCopyFragment, maximum: number): string[] {
  if (!Array.isArray(value) || value.length > maximum) fail('schema', ((sfDetailP05,sfDetailP1)=>new SfProjectCopyText("/source_0304db48f782d874b2187b53",`${sfDetailP05}必须是最多${sfDetailP1}项数组`,{p0:sfDetailP05,p1:sfDetailP1}))(sfCopyParameter(label),sfCopyParameter(maximum)))
  const result = value.map((item, index) => {
    if (typeof item !== 'string' || !STABLE_KEY.test(item)) fail('schema', ((sfDetailP06,sfDetailP12)=>new SfProjectCopyText("/source_0b72064d57efa740d6d04a1f",`${sfDetailP06}[${sfDetailP12}]不是稳定键`,{p0:sfDetailP06,p1:sfDetailP12}))(sfCopyParameter(label),sfCopyParameter(index)))
    return item
  })
  if (new Set(result).size !== result.length) fail('schema', ((sfDetailP07)=>new SfProjectCopyText("/source_7f039c11a031e6ab37de339b",`${sfDetailP07}不能重复`,{p0:sfDetailP07}))(sfCopyParameter(label)))
  return result
}

function sequences(value: unknown, label: string | SfProjectCopyFragment): number[] {
  if (!Array.isArray(value) || value.length > 128) fail('schema', ((sfDetailP08)=>new SfProjectCopyText("/source_b319619dcd3e8255d01d6ea1",`${sfDetailP08}必须是最多128项数组`,{p0:sfDetailP08}))(sfCopyParameter(label)))
  const result = value.map((item, index) => {
    if (!Number.isSafeInteger(item) || Number(item) < 1) fail('schema', ((sfDetailP09,sfDetailP13)=>new SfProjectCopyText("/source_80cfdf3a65ca37e57046e53a",`${sfDetailP09}[${sfDetailP13}]无效`,{p0:sfDetailP09,p1:sfDetailP13}))(sfCopyParameter(label),sfCopyParameter(index)))
    return Number(item)
  })
  if (new Set(result).size !== result.length
    || result.some((sequence, index) => index > 0 && result[index - 1]! >= sequence)) {
    fail('schema', ((sfDetailP010)=>new SfProjectCopyText("/source_13b508782c35060e041e5998",`${sfDetailP010}必须严格递增且不能重复`,{p0:sfDetailP010}))(sfCopyParameter(label)))
  }
  return result
}

function parseJson(output: string): Record<string, unknown> {
  let source = output.trim()
  const fenced = source.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/)
  if (fenced) source = fenced[1]!
  try { return record(JSON.parse(source), new SfProjectCopyText("/source_0c72229b7db0e1a90413556b",'模型输出')) }
  catch (error) {
    if (error instanceof SyntaxError) fail('protocol', new SfProjectCopyText("/source_42fb0f3666edf47ae7d61ec2",'模型输出不是有效JSON'))
    throw error
  }
}

function parseDraft(output: string): RuntimeMemoryDraftV1 {
  const source = parseJson(output)
  exact(source, [
    'kind', 'subjectKey', 'summary', 'coveredEventSequences',
    'playerKnowledgeKeys', 'actorKnowledgeKeys', 'openThreadKeys',
  ], new SfProjectCopyText("/source_48c689f62e3fe2c5e092d70f",'长期记忆候选'))
  if (source.kind !== 'dialogue-window') fail('schema', new SfProjectCopyText("/source_8be09afb84d4391a0b02c3d5",'当前入口只接受dialogue-window'))
  if (typeof source.subjectKey !== 'string' || !STABLE_KEY.test(source.subjectKey)) fail('schema', new SfProjectCopyText("/source_1cc79f4b99b3c3712ab983a4",'subjectKey无效'))
  return {
    kind: 'dialogue-window',
    subjectKey: source.subjectKey,
    summary: text(source.summary, 'summary', 4_000),
    coveredEventSequences: sequences(source.coveredEventSequences, 'coveredEventSequences'),
    playerKnowledgeKeys: keys(source.playerKnowledgeKeys, 'playerKnowledgeKeys', 64),
    actorKnowledgeKeys: keys(source.actorKnowledgeKeys, 'actorKnowledgeKeys', 64),
    openThreadKeys: keys(source.openThreadKeys, 'openThreadKeys', 32),
  }
}

function normalizeDialogue(
  value: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[],
  actorKey: string,
): TextOpenWorldRuntimeMemoryDialogueTurnV1[] {
  if (!Array.isArray(value) || value.length < 2 || value.length > TEXT_OPEN_WORLD_RUNTIME_MEMORY_DIALOGUE_LIMIT_V1) {
    fail('dialogue-window', ((sfDetailP011)=>new SfProjectCopyText("/source_d1dc69922a142f1e7076ed47",`关闭窗口必须包含2到${sfDetailP011}条记录`,{p0:sfDetailP011}))(sfCopyParameter(TEXT_OPEN_WORLD_RUNTIME_MEMORY_DIALOGUE_LIMIT_V1)))
  }
  let total = 0
  const result = value.map((turn, index) => {
    const source = record(turn, `dialogue[${index}]`)
    exact(source, [
      'speaker', 'actorKey', 'text', 'source', 'citedKnowledgeKeys',
      'dialogueCandidateHash', 'dialogueContextManifestHash', 'dialogueRunId',
    ], `dialogue[${index}]`)
    if (!['player', 'npc'].includes(String(source.speaker))) fail('dialogue-window', new SfProjectCopyText("/source_2bb00d7b73254ee372ac411e",'speaker无效'))
    const speaker = source.speaker as 'player' | 'npc'
    if (!['player-input', 'ai-candidate', 'frozen-scene-fallback'].includes(String(source.source))) {
      fail('dialogue-window', new SfProjectCopyText("/source_ac2aea619a191f7bde4e4e03",'source无效'))
    }
    const turnSource = source.source as TextOpenWorldRuntimeMemoryDialogueTurnV1['source']
    if (speaker === 'player') {
      if (source.actorKey !== null || turnSource !== 'player-input'
        || source.dialogueCandidateHash !== null || source.dialogueContextManifestHash !== null
        || source.dialogueRunId !== null
        || (Array.isArray(source.citedKnowledgeKeys) && source.citedKnowledgeKeys.length)) {
        fail('dialogue-window', new SfProjectCopyText("/source_1d358a193482b07ce81e1ce6",'玩家对白证据字段无效'))
      }
    } else if (source.actorKey !== actorKey || turnSource === 'player-input') {
      fail('dialogue-window', new SfProjectCopyText("/source_c666c1738c89ed6397215a1b",'NPC对白越过当前角色作用域'))
    }
    const normalizedText = text(source.text, `dialogue[${index}].text`, textOpenWorldRuntimeDialogueRecordLimitV1(speaker))
    total += normalizedText.length
    const { totalChars } = TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_WINDOW_V1
    if (total > totalChars) fail('dialogue-window', ((sfDetailP012)=>new SfProjectCopyText("/source_ae8548b4d938828e7d97dfbb",`关闭窗口超过${sfDetailP012}字符`,{p0:sfDetailP012}))(sfCopyParameter(totalChars)))
    const citedKnowledgeKeys = keys(source.citedKnowledgeKeys, `dialogue[${index}].citedKnowledgeKeys`, 32)
    const candidateHash = source.dialogueCandidateHash == null ? null : String(source.dialogueCandidateHash)
    const manifestHash = source.dialogueContextManifestHash == null ? null : String(source.dialogueContextManifestHash)
    const runId = source.dialogueRunId == null ? null : Number(source.dialogueRunId)
    if (turnSource === 'ai-candidate') {
      if (!candidateHash || !HASH.test(candidateHash) || !manifestHash || !HASH.test(manifestHash)) {
        fail('dialogue-window', new SfProjectCopyText("/source_8ca5a66c6f48f3062263b215",'AI对白缺少候选或Manifest证据'))
      }
      if (!Number.isSafeInteger(runId) || runId! < 1) fail('dialogue-window', new SfProjectCopyText("/source_d2825724c3940a358cb710f2",'AI对白缺少Run证据'))
    } else if (candidateHash != null || manifestHash != null || runId != null || citedKnowledgeKeys.length) {
      fail('dialogue-window', new SfProjectCopyText("/source_2a12c804e8be370238a5e4f1",'冻结回退不得伪造AI知识证据'))
    }
    return {
      speaker,
      actorKey: speaker === 'npc' ? actorKey : null,
      text: normalizedText,
      source: turnSource,
      citedKnowledgeKeys,
      dialogueCandidateHash: candidateHash,
      dialogueContextManifestHash: manifestHash,
      dialogueRunId: runId,
    }
  })
  if (!result.some(turn => turn.speaker === 'player') || !result.some(turn => turn.speaker === 'npc')) {
    fail('dialogue-window', new SfProjectCopyText("/source_12daf062ea149df2be1c0eff",'关闭窗口必须同时包含玩家与NPC对白'))
  }
  return result
}

async function verifyDialogueEvidence(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
  actorKey: string
  dialogue: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[]
}): Promise<void> {
  const aiTurns = input.dialogue.filter(turn => turn.source === 'ai-candidate')
  const verifiedByRun = new Map<number, Record<string, unknown>>()
  for (const turn of aiTurns) {
    const runId = turn.dialogueRunId ?? fail('dialogue-evidence', new SfProjectCopyText("/source_d2825724c3940a358cb710f2",'AI对白缺少Run证据'))
    let candidate = verifiedByRun.get(runId)
    if (!candidate) {
      let checkpoint: Awaited<ReturnType<typeof readLatestVerifiedAgentRunCheckpointV1>>
      try {
        checkpoint = await readLatestVerifiedAgentRunCheckpointV1(input.scope, runId, {
          owner: 'instance',
          maximumResumePayloadBytes: 64 * 1024,
        })
      } catch {
        fail('dialogue-evidence', ((sfDetailP013)=>new SfProjectCopyText("/source_a591fda04c2f77388fae3cb4",`对白Run不可验证:${sfDetailP013}`,{p0:sfDetailP013}))(sfCopyParameter(runId)))
      }
      if (!checkpoint || checkpoint.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId
        || checkpoint.snapshot.projection.state !== 'completed'
        || !checkpoint.snapshot.contract.executionBindings?.some(binding => (
          binding.stepId === TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1
          && binding.skillId === 'prose.text-open-world-runtime-dialogue'
        ))) {
        fail('dialogue-evidence', ((sfDetailP014)=>new SfProjectCopyText("/source_a591fda04c2f77388fae3cb4",`对白Run不可验证:${sfDetailP014}`,{p0:sfDetailP014}))(sfCopyParameter(runId)))
      }
      candidate = record(checkpoint.resumePayload, `dialogueRun[${runId}].candidate`)
      if (candidate.schema !== 'storyforge.text-open-world.runtime-dialogue-candidate'
        || candidate.version !== 1 || candidate.runId !== runId
        || candidate.productRuntimeSessionId !== input.productRuntimeSessionId
        || candidate.selectedSceneKey !== input.selectedSceneKey
        || candidate.actorKey !== input.actorKey) {
        fail('dialogue-evidence', ((sfDetailP015)=>new SfProjectCopyText("/source_88b08ab5f728c087c0fa97ef",`对白Run候选作用域无效:${sfDetailP015}`,{p0:sfDetailP015}))(sfCopyParameter(runId)))
      }
      verifiedByRun.set(runId, candidate)
    }
    if (candidate.candidateHash !== turn.dialogueCandidateHash
      || candidate.contextManifestHash !== turn.dialogueContextManifestHash
      || candidate.replyText !== turn.text
      || JSON.stringify(candidate.citedKnowledgeKeys) !== JSON.stringify(turn.citedKnowledgeKeys)) {
      fail('dialogue-evidence', ((sfDetailP016)=>new SfProjectCopyText("/source_481923199c118bc167c70b8c",`对白候选与窗口证据不一致:${sfDetailP016}`,{p0:sfDetailP016}))(sfCopyParameter(runId)))
    }
  }
}

function commandIdFromEvent(event: ProductRuntimeEvent): string | null {
  if (event.commandId) return event.commandId
  try {
    const payload = record(JSON.parse(event.payloadJson), new SfProjectCopyText("/source_7a3ef58bc6540dddddd161b6",'事件payload'))
    return typeof payload.commandId === 'string' ? payload.commandId : null
  } catch { return null }
}

async function loadSurface(input: {
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
  actorKey: string
  terminalCommandIds: readonly string[]
}): Promise<MemorySurfaceV1> {
  if (!STABLE_KEY.test(input.selectedSceneKey) || !STABLE_KEY.test(input.actorKey)) fail('target', new SfProjectCopyText("/source_e4914ef6e0af7de243a8ac3a",'Scene或Actor键无效'))
  const session = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!session || session.projectId !== input.scope.projectId || session.worldId !== input.scope.worldId
    || session.workId !== input.scope.workId || session.kind !== 'text-open-world') {
    fail('scope', new SfProjectCopyText("/source_a07e06226be8d56dec39fb4a",'长期记忆请求不属于当前文字开放世界实例'))
  }
  const [binding, state, events] = await Promise.all([
    verifyTextOpenWorldVNextSessionBindingV1(session),
    readProductRuntimeState(input.productRuntimeSessionId),
    db.productRuntimeEvents.where('sessionId').equals(input.productRuntimeSessionId).sortBy('sequence'),
  ])
  const projection = parseTextOpenWorldSessionProjectionV1(state.textOpenWorld)
  if (projection.protocol.pendingCommandId) fail('pending-command', new SfProjectCopyText("/source_4c0afd9754262f883bab9860",'待处理命令期间不能关闭长期记忆窗口'))
  const modules = parseTextOpenWorldModulesV1(binding.runtimePackage)
  const scenes = projectTextOpenWorldScenesV1(projection)
  const selected = scenes.status === 'ready' ? scenes.scenes.find(scene => scene.key === input.selectedSceneKey) : null
  if (!selected?.actor || selected.sourceKind !== 'actor-dialogue' || selected.actor.key !== input.actorKey) {
    fail('target', new SfProjectCopyText("/source_dc3d49cc9da3f20916bdd602",'长期记忆必须绑定当前可见角色对白场景'))
  }
  const authored = modules.narrative.version === 2
    ? modules.narrative.scenes.find(scene => scene.key === input.selectedSceneKey)
    : null
  if (!authored || authored.actorKey !== input.actorKey) fail('target', new SfProjectCopyText("/source_9ae196212576742c324cdf49",'场景与冻结角色定义不一致'))
  const actorDefinition = modules.actors.actors.find(actor => actor.key === input.actorKey) ?? fail('target', new SfProjectCopyText("/source_9a039739522905f1c1497d9c",'Actor不存在'))
  const actorState = projection.state.actors[input.actorKey]
  if (!actorState?.alive || !actorState.present || actorState.locationKey !== projection.state.map.currentLocationKey) {
    fail('target', new SfProjectCopyText("/source_58dc26f2adf70a665ccb3e04",'目标角色已经不在当前地点'))
  }
  const acquired = new Set(projection.memory.actorKnowledgeByActorKey[input.actorKey] ?? [])
  const allowedClaims = new Set(authored.allowedKnowledgeClaimKeys)
  const allowedActorKnowledgeKeys = modules.knowledge.entries
    .filter(entry => (entry.actorKeys.includes(input.actorKey) || acquired.has(entry.key)) && allowedClaims.has(entry.key))
    .map(entry => entry.key).sort()
  const playerKnownKnowledgeKeys = Object.entries(projection.state.knowledge.visibilityByKey)
    .filter(([, visibility]) => visibility === 'known').map(([key]) => key).sort()
  const visibleInstances = Object.values(projection.state.quests.instancesByKey)
    .filter(instance => !['locked', 'available'].includes(instance.status))
  const visibleDefinitions = new Set(visibleInstances.map(instance => instance.definitionKey))
  const visibleThreadKeys = [...new Set([
    ...visibleInstances.map(instance => instance.instanceKey),
    ...visibleDefinitions,
    ...modules.narrative.storylines.flatMap(storyline => storyline.stageKeys.some(stageKey => (
      modules.narrative.stages.find(stage => stage.key === stageKey)?.questKeys.some(key => visibleDefinitions.has(key))
    )) ? [storyline.key] : []),
  ])].sort()
  const requestedCommands = [...new Set(input.terminalCommandIds)]
  if (requestedCommands.length > 16 || requestedCommands.some(commandId => !/^[A-Za-z0-9][A-Za-z0-9._:-]{0,199}$/.test(commandId))) {
    fail('terminal-window', new SfProjectCopyText("/source_62d74ad2a5846db8104b4648",'终态命令窗口无效'))
  }
  const terminalEvents = requestedCommands.map(commandId => events.find(event => (
    event.type === 'text-open-world.effects.applied' && commandIdFromEvent(event) === commandId
  )) ?? fail('terminal-window', ((sfDetailP017)=>new SfProjectCopyText("/source_d11582844d4199e07753390b",`终态命令不存在:${sfDetailP017}`,{p0:sfDetailP017}))(sfCopyParameter(commandId)))).sort((left, right) => left.sequence - right.sequence)
  // Parse terminal receipts now so malformed historic evidence cannot enter a model request.
  terminalEvents.forEach(event => parseTextOpenWorldEffectsAppliedEventPayloadV1(JSON.parse(event.payloadJson)))
  return {
    projection,
    modules,
    actorKey: input.actorKey,
    actorName: actorDefinition.name,
    selectedSceneKey: input.selectedSceneKey,
    allowedActorKnowledgeKeys,
    playerKnownKnowledgeKeys,
    visibleThreadKeys,
    terminalEvents,
  }
}

function normalizedLeakText(value: string): string {
  return value.normalize('NFC').toLocaleLowerCase('zh-CN').replace(/\s+/g, '')
}

function phraseLength(value: string): number {
  return Array.from(value.normalize('NFC').replace(/\s+/g, '')).length
}

function validateDraft(input: {
  draft: RuntimeMemoryDraftV1
  surface: MemorySurfaceV1
  sourceDialogueKnowledgeKeys: readonly string[]
}): void {
  if (input.draft.subjectKey !== input.surface.actorKey) fail('subject', new SfProjectCopyText("/source_b75ae5610ec30872370c80aa",'候选主体不是当前角色'))
  const expectedSequences = input.surface.terminalEvents.map(event => event.sequence)
  if (JSON.stringify(input.draft.coveredEventSequences) !== JSON.stringify(expectedSequences)) {
    fail('terminal-window', new SfProjectCopyText("/source_814184d8020f633facf628da",'候选必须逐项覆盖调用方指定的完整终态事件窗口'))
  }
  const playerAllowed = new Set([...input.surface.playerKnownKnowledgeKeys, ...input.sourceDialogueKnowledgeKeys])
  if (input.draft.playerKnowledgeKeys.some(key => !playerAllowed.has(key))) fail('player-knowledge', new SfProjectCopyText("/source_cd6850ae1c554226fa9d2680",'候选包含玩家未知知识'))
  if (input.sourceDialogueKnowledgeKeys.some(key => !input.draft.playerKnowledgeKeys.includes(key))) {
    fail('player-knowledge', new SfProjectCopyText("/source_bf46897cc21b64bd39aa22cc",'NPC在窗口中实际引用的知识必须进入玩家知识回执'))
  }
  const actorAllowed = new Set([...playerAllowed, ...input.surface.allowedActorKnowledgeKeys])
  if (input.draft.actorKnowledgeKeys.some(key => !actorAllowed.has(key))) fail('actor-knowledge', new SfProjectCopyText("/source_cd0caa765fe8e6f0ce422971",'候选让角色记住了双方都不知道的内容'))
  const threads = new Set(input.surface.visibleThreadKeys)
  if (input.draft.openThreadKeys.some(key => !threads.has(key))) fail('open-thread', new SfProjectCopyText("/source_76b30d9643886bb9d6bb54b7",'候选引用了未公开故事线程'))

  const visibleKnowledge = new Set(playerAllowed)
  const summary = normalizedLeakText(input.draft.summary)
  for (const entry of input.surface.modules.knowledge.entries) {
    if (visibleKnowledge.has(entry.key)) continue
    for (const phrase of [entry.key, entry.title, entry.content]) {
      const minimum = STABLE_KEY.test(phrase) ? 8 : phrase.includes('.') ? 8 : 6
      if (phraseLength(phrase) >= minimum && summary.includes(normalizedLeakText(phrase))) {
        fail('knowledge-leak', new SfProjectCopyText("/source_5832c1b9b8f24fd2ea5364d1",'记忆摘要包含玩家仍未知的冻结知识原文'))
      }
    }
  }
  if (/\b(?:knowledge|actor|quest|scene|storyline)\.[a-z0-9._:-]+\b/i.test(input.draft.summary)) {
    fail('stable-key-leak', new SfProjectCopyText("/source_6d8ca40cffe5ee38a62d2415",'面向玩家的记忆摘要不得包含内部稳定键'))
  }
}

function buildMessages(copy: ReturnType<typeof readPreparedProjectCopy>, input: {
  surface: MemorySurfaceV1
  dialogue: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[]
  sourceDialogueKnowledgeKeys: readonly string[]
  context: string
}): ChatMessage[] {
  return [{
    role: 'system',
    content: [
      copy.text('/source_6cd4f6e2501d3d288efb9fb3'),
      copy.text('/source_eb2439096370e51499571e34'),
      copy.text('/source_30101a8a53504335f494b6a3'),
      copy.text('/source_00bbe254642c3dbe52ee4abd'),
      copy.text('/source_55f9c1813aeffe10eb085691'),
      copy.text('/source_6d34b5f80ffc39dfeaa6b73a'),
      copy.text('/source_ebb65dcffca0755dd6aa3202'),
      '{"kind":"dialogue-window","subjectKey":"","summary":"","coveredEventSequences":[],"playerKnowledgeKeys":[],"actorKnowledgeKeys":[],"openThreadKeys":[]}',
    ].join('\n'),
  }, {
    role: 'user',
    content: [
      copy.text('/source_c760c704d6a3a70002d25692', { p0: input.surface.selectedSceneKey }),
      copy.text('/source_681bf2ed8bb6741f01a2a3da', { p0: input.surface.actorKey, p1: input.surface.actorName }),
      copy.text('/source_f871b8a2679bcb59310c2a6b', { p0: JSON.stringify(input.dialogue) }),
      copy.text('/source_705787342822d9615d780c92', { p0: JSON.stringify(input.sourceDialogueKnowledgeKeys) }),
      copy.text('/source_6c784420e8bb40bcddf202cf', { p0: JSON.stringify(input.surface.terminalEvents.map(event => event.sequence)) }),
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
    scope, runId: snapshot.run.id, productRuntimeSessionId, type, payload,
    expectedLastSequence: snapshot.projection.lastSequence,
  } as Parameters<typeof appendAgentRunEventV1>[0])
}

type MemoryFinalizationEvent = 'runtime.candidate.adopted' | 'step.succeeded' | 'verification.started' | 'verification.accepted'

async function finishMemoryRunInTransaction(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  payload: TextOpenWorldMemoryCommittedEventPayloadV1
  commit: TextOpenWorldMemoryCommitReceiptV1
  baseStateHash: string
}) {
  const { scope, payload, commit, baseStateHash } = input
  let snapshot = input.snapshot
  const write = <T extends MemoryFinalizationEvent>(type: T, eventPayload: AgentRunEventPayloadByTypeV1[T]) =>
    Dexie.Promise.resolve(appendAgentRunEventWithSettlementInTransactionV1({
      scope, snapshot, event: parseAgentRunEventV1({
        version: 1, runId: snapshot.run.id, sequence: snapshot.projection.lastSequence + 1,
        generation: snapshot.projection.generation, projectId: snapshot.run.projectId,
        worldGroupId: snapshot.run.worldGroupId ?? null, contractHash: snapshot.run.contractHash,
        type, createdAt: Date.now(), payload: eventPayload,
      }),
    }))
  const stepId = TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1
  snapshot = await write('runtime.candidate.adopted', {
    stepId, candidateHash: payload.candidateHash, adoptionHash: payload.adoptionHash, commandIds: [],
    baseSequence: commit.eventSequence - 1, resultingSequence: commit.eventSequence,
  })
  snapshot = await write('step.succeeded', { stepId, attempt: 1, outputHash: payload.adoptionHash })
  snapshot = await write('verification.started', { verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1 })
  const verification = await Dexie.waitFor(createVerificationReceiptV1({
    version: 1, runId: snapshot.run.id, generation: snapshot.projection.generation, contractHash: snapshot.run.contractHash,
    contextManifestHashes: [payload.contextManifestHash], candidateHashes: [payload.candidateHash],
    adoptionEventIds: [], postStateHash: commit.resultingStateHash, verifierSetVersion: TEXT_OPEN_WORLD_RUNTIME_AI_VERIFIER_SET_V1,
    criteria: [
      { id: 'runtime.schema', status: 'passed', evidenceRefs: [`candidate:${payload.candidateHash}`] },
      { id: 'runtime.scope-fresh', status: 'passed', evidenceRefs: [`state:${baseStateHash}`] },
      { id: 'runtime.memory-event', status: 'passed', evidenceRefs: [`memory:${payload.memoryKey}`, `sequence:${commit.eventSequence}`] },
      { id: 'runtime.knowledge-separated', status: 'passed', evidenceRefs: ['world-truth:unchanged', ...payload.playerKnowledgeKeys.map(key => `player:${key}`), ...payload.actorKnowledgeKeys.map(key => `actor:${key}`)] },
      { id: 'runtime.dialogue-minimized', status: 'passed', evidenceRefs: [`dialogue-hash:${payload.sourceDialogueHash}`] },
      { id: 'runtime.fallback-declared', status: 'passed', evidenceRefs: ['fallback:ephemeral-dialogue-remains-playable'] },
    ],
    acceptedAt: Date.now(),
  }))
  await write('verification.accepted', { receiptHash: verification.receiptHash })
}

async function commitMemoryEvent(input: {
  operation: string
  scope: WorkspaceScope
  productRuntimeSessionId: number
  expectedBaseSequence: number
  expectedBaseStateHash: string
  runId: number
  expectedRunSequence: number
  payload: TextOpenWorldMemoryCommittedEventPayloadV1
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}): Promise<TextOpenWorldMemoryCommitReceiptV1> {
  const previewSession = await db.productRuntimeSessions.get(input.productRuntimeSessionId)
  if (!previewSession || previewSession.kind !== 'text-open-world') fail('scope', new SfProjectCopyText("/source_2d1a429161f7cd905434072c",'文字开放世界Session不存在'))
  const binding = await verifyTextOpenWorldVNextSessionBindingV1(previewSession)
  const tables = scopeTransactionTables(
    db.productRuntimeSessions, db.productRuntimeEvents, db.productReleases, db.productBuilds,
    db.productProductions, db.productProductionBriefs, db.agentRuns, db.agentRunEvents,
  )
  return withAgentRunMutationLockV1(input.runId, () => db.transaction('rw', tables, async transaction => {
    const sessions = transaction.table<ProductRuntimeSession, number>(db.productRuntimeSessions.name)
    const eventRows = transaction.table<ProductRuntimeEvent, number>(db.productRuntimeEvents.name)
    const session = await sessions.get(input.productRuntimeSessionId)
    if (!session || session.kind !== 'text-open-world' || session.projectId !== input.scope.projectId
      || session.worldId !== input.scope.worldId || session.workId !== input.scope.workId) fail('scope', new SfProjectCopyText("/source_45bc13352ad6d5f4cd0160d1",'Session所有权已经变化'))
    await assertFormalRuntimeSourceUnchangedV1({ previewSession, session, frozen: binding.formal })
    if (input.assertCommitAuthority) await Dexie.waitFor(input.assertCommitAuthority(transaction))
    const run = await Dexie.Promise.resolve(readVerifiedAgentRunInTransactionV1(input.scope, input.runId))
    const runtime = run.contract.version === 3 ? run.contract.scope.runtime : undefined
    if (!runtime || run.run.productRuntimeSessionId !== input.productRuntimeSessionId
      || run.projection.lastSequence !== input.expectedRunSequence || run.projection.state !== 'running'
      || runtime.baseSequence !== input.expectedBaseSequence || runtime.stateHash !== input.expectedBaseStateHash
      || run.projection.steps[TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1]?.candidateHash !== input.payload.candidateHash) {
      fail('stale', new SfProjectCopyText('/source_e733fe094e55a1c27428482c', '长期记忆检查点已经变化'))
    }
    const finalize = async (receipt: TextOpenWorldMemoryCommitReceiptV1) => {
      await Dexie.Promise.resolve(finishMemoryRunInTransaction({ scope: input.scope, snapshot: run, payload: input.payload,
        commit: receipt, baseStateHash: input.expectedBaseStateHash }))
      if (input.assertCommitAuthority) await Dexie.waitFor(input.assertCommitAuthority(transaction))
      return receipt
    }
    const events = await eventRows.where('sessionId').equals(input.productRuntimeSessionId).sortBy('sequence')
    const existing = events.find(event => event.type === 'text-open-world.memory.committed'
      && parseTextOpenWorldMemoryCommittedEventPayloadV1(JSON.parse(event.payloadJson)).sourceDialogueHash === input.payload.sourceDialogueHash)
    if (existing?.id) {
      const existingPayload = parseTextOpenWorldMemoryCommittedEventPayloadV1(JSON.parse(existing.payloadJson))
      if (existingPayload.memoryKey !== input.payload.memoryKey
        || existingPayload.candidateHash !== input.payload.candidateHash
        || existingPayload.contextManifestHash !== input.payload.contextManifestHash
        || existingPayload.adoptionHash !== input.payload.adoptionHash
        || existing.baseSequence !== input.expectedBaseSequence || existing.baseStateHash !== input.expectedBaseStateHash) {
        fail('idempotency-conflict', new SfProjectCopyText("/source_2d6cf07c34ce39c7a04ce877",'同一对白窗口已经绑定另一份长期记忆候选'))
      }
      const replayed = replayProductRuntimeEvents(JSON.parse(session.initialStateJson), events, existing.sequence)
      return finalize({
        schema: 'storyforge.text-open-world.memory-commit-receipt', version: 1, status: 'committed',
        sessionId: input.productRuntimeSessionId, memoryKey: existingPayload.memoryKey,
        eventId: existing.id, eventSequence: existing.sequence,
        resultingStateHash: await Dexie.waitFor(Dexie.ignoreTransaction(() => hashProductRuntimeStateV1(replayed))), replayed: true,
      })
    }
    assertTextOpenWorldRuntimeNewWorkV1(binding.formal.runtimePackage, input.operation)
    if (session.status !== 'active') fail('session-status', new SfProjectCopyText("/source_830a5d83b2d6e49b7f3a56bf",'只有active Session可以写入长期记忆'))
    // Replay and hashing run outside the Dexie zone while the original transaction stays alive.
    const current = replayProductRuntimeEvents(JSON.parse(session.initialStateJson), events)
    const stateHash = await Dexie.waitFor(Dexie.ignoreTransaction(() => hashProductRuntimeStateV1(current)))
    if (current.lastSequence !== input.expectedBaseSequence || stateHash !== input.expectedBaseStateHash) {
      fail('stale', new SfProjectCopyText("/source_e6a97c9270ccb2637963c2c3",'对话窗口之后Session已经推进，请在当前场景重新形成记忆'))
    }
    const projection = parseTextOpenWorldSessionProjectionV1(current.textOpenWorld)
    if (projection.protocol.pendingCommandId) fail('pending-command', new SfProjectCopyText("/source_d7f5b94e6596a96c14777925",'待处理命令期间不能写入长期记忆'))
    const { adoptionHash, ...payloadWithoutAdoption } = input.payload
    if (await Dexie.waitFor(Dexie.ignoreTransaction(() => createTextOpenWorldMemoryAdoptionHashV1(payloadWithoutAdoption))) !== adoptionHash) {
      fail('adoption-hash', new SfProjectCopyText("/source_c7107cf69fd033eff47d9b33",'长期记忆采用Hash无效'))
    }
    const sequence = current.lastSequence + 1
    const event: ProductRuntimeEvent = {
      projectId: session.projectId, worldGroupId: session.worldGroupId ?? null,
      sessionId: input.productRuntimeSessionId, sequence,
      type: 'text-open-world.memory.committed', actorKey: 'player', targetKey: input.payload.actorKey,
      commandId: null, baseSequence: current.lastSequence, baseStateHash: stateHash,
      payloadJson: JSON.stringify(parseTextOpenWorldMemoryCommittedEventPayloadV1(input.payload)),
      createdAt: Date.now(),
    }
    const next = applyProductRuntimeEvent(current, event)
    await Dexie.waitFor(Dexie.ignoreTransaction(() => replayTextOpenWorldEventProtocolV1([...events, event], session.seed)))
    const resultingStateHash = await Dexie.waitFor(Dexie.ignoreTransaction(() => hashProductRuntimeStateV1(next)))
    event.id = await eventRows.add(event)
    await updateProductRuntimeSessionHeadV1({
      sessionId: input.productRuntimeSessionId,
      sequence,
      stateJson: JSON.stringify(next),
      stateHash: resultingStateHash,
      updatedAt: event.createdAt,
    }, transaction)
    return finalize({
      schema: 'storyforge.text-open-world.memory-commit-receipt', version: 1, status: 'committed',
      sessionId: input.productRuntimeSessionId, memoryKey: input.payload.memoryKey,
      eventId: event.id, eventSequence: sequence, resultingStateHash, replayed: false,
    })
  }))
}

export async function readTextOpenWorldRuntimeMemoryResultV1(input: { scope: WorkspaceScope; productRuntimeSessionId: number; runId: number }) {
  const saved = await readLatestVerifiedAgentRunCheckpointV1(input.scope, input.runId, { owner: 'instance' })
  if (!saved || saved.snapshot.run.productRuntimeSessionId !== input.productRuntimeSessionId) return undefined
  const candidate = record(saved.resumePayload, new SfProjectCopyText('/source_ad574900c5f391c8aaf06cde', '长期记忆检查点')) as unknown as RuntimeMemoryCandidateV1
  const { candidateHash, contextManifestHash, ...body } = candidate
  const binding = saved.snapshot.contract.version === 3 ? saved.snapshot.contract.scope.runtime : undefined
  const stepId = TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1
  if (!binding || candidate.schema !== 'storyforge.text-open-world.runtime-memory-candidate' || candidate.version !== 1 || candidate.portable !== false
    || candidate.runId !== input.runId || candidate.productRuntimeSessionId !== input.productRuntimeSessionId
    || candidate.baseSequence !== binding.baseSequence || candidate.stateHash !== binding.stateHash
    || candidate.releaseHash !== binding.releaseHash || candidate.visibilityHash !== binding.visibilityHash
    || saved.snapshot.projection.steps[stepId]?.candidateHash !== candidateHash
    || !saved.snapshot.events.some(event => event.type === 'context.assembled' && event.payload.stepId === stepId
      && event.payload.manifestHash === contextManifestHash) || await hashCanonicalValue(body) !== candidateHash) return undefined
  const memoryKey = `memory.dialogue.${candidateHash.slice(0, 32)}`
  const event = await db.productRuntimeEvents.where('sessionId').equals(input.productRuntimeSessionId)
    .filter(row => row.type === 'text-open-world.memory.committed' && JSON.parse(row.payloadJson).memoryKey === memoryKey).first()
  if (!event?.id || event.projectId !== input.scope.projectId || event.sequence !== candidate.baseSequence + 1
    || event.baseSequence !== candidate.baseSequence || event.baseStateHash !== candidate.stateHash) return undefined
  const persisted = parseTextOpenWorldMemoryCommittedEventPayloadV1(JSON.parse(event.payloadJson))
  const { adoptionHash, ...payloadWithoutAdoption } = persisted
  if (persisted.candidateHash !== candidateHash || persisted.contextManifestHash !== contextManifestHash
    || persisted.sourceDialogueHash !== candidate.sourceDialogueHash || persisted.actorKey !== candidate.actorKey
    || persisted.sceneKey !== candidate.selectedSceneKey || persisted.summary !== candidate.summary
    || await createTextOpenWorldMemoryAdoptionHashV1(payloadWithoutAdoption) !== adoptionHash) return undefined
  const actual = await readProductRuntimeState(input.productRuntimeSessionId, event.sequence)
  const projection = parseTextOpenWorldSessionProjectionV1(actual.textOpenWorld)
  if (!projection.memory.records.some(item => item.memoryKey === memoryKey && item.summary === persisted.summary)) return undefined
  const actor = parseTextOpenWorldModulesV1(projection.runtimePackage).actors.actors.find(item => item.key === persisted.actorKey)
  if (!actor) return undefined
  return { version: 1 as const, source: 'ai-memory' as const, status: 'committed' as const, memoryKey,
    actorKey: persisted.actorKey, actorName: actor.name, sceneKey: persisted.sceneKey, summary: persisted.summary,
    playerKnowledgeKeys: persisted.playerKnowledgeKeys, actorKnowledgeKeys: persisted.actorKnowledgeKeys, openThreadKeys: persisted.openThreadKeys,
    coveredEventSequences: persisted.coveredEventSequences, eventSequence: event.sequence, candidateHash, contextManifestHash, runId: input.runId }
}

export function hashTextOpenWorldRuntimeMemoryWindowV1(input: { selectedSceneKey: string; actorKey: string;
  dialogue: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[] }) {
  return hashCanonicalValue({ version: 1, selectedSceneKey: input.selectedSceneKey, actorKey: input.actorKey, dialogue: normalizeDialogue(input.dialogue, input.actorKey) })
}

export async function generateAndCommitTextOpenWorldRuntimeMemoryV1(input: {
  locale?: LangCode
  scope: WorkspaceScope
  productRuntimeSessionId: number
  selectedSceneKey: string
  actorKey: string
  dialogue: readonly TextOpenWorldRuntimeMemoryDialogueTurnV1[]
  terminalCommandIds?: readonly string[]
  aiConfig?: AIConfig
  runAI?: RunAI
  signal?: AbortSignal
  onRunCreated?: (runId: number) => void | Promise<void>
  assertBeforeModel?: (actual: AIConfig) => Promise<void>
  assertCommitAuthority?: (transaction: Transaction) => Promise<void>
}): Promise<TextOpenWorldRuntimeMemoryPresentationV1> {
  input = { ...input, scope: structuredClone(input.scope), ...(input.aiConfig === undefined ? {} : { aiConfig: structuredClone(input.aiConfig) }), dialogue: structuredClone(input.dialogue), ...(input.terminalCommandIds === undefined ? {} : { terminalCommandIds: [...input.terminalCommandIds] }) }
  const locale = input.locale ?? 'zh-CN'
  const copy = readPreparedProjectCopy(locale)
  await assertTextOpenWorldSessionNewWorkV1({ scope: input.scope, sessionId: input.productRuntimeSessionId, operation: copy.text('/source_696f953eeee2bf351003431c') })
  if (!input.runAI && !input.aiConfig) fail('provider', new SfProjectCopyText("/source_c34360aa3b13e5cabdcab889",'缺少AI配置'))
  const terminalCommandIds = [...new Set(input.terminalCommandIds ?? [])]
  const initialSurface = await loadSurface({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    selectedSceneKey: input.selectedSceneKey,
    actorKey: input.actorKey,
    terminalCommandIds,
  })
  const dialogue = normalizeDialogue(input.dialogue, input.actorKey)
  await verifyDialogueEvidence({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
    selectedSceneKey: input.selectedSceneKey,
    actorKey: input.actorKey,
    dialogue,
  })
  const sourceDialogueKnowledgeKeys = [...new Set(dialogue.flatMap(turn => (
    turn.speaker === 'npc' ? turn.citedKnowledgeKeys : []
  )))].sort()
  const actorAllowed = new Set(initialSurface.allowedActorKnowledgeKeys)
  if (sourceDialogueKnowledgeKeys.some(key => !actorAllowed.has(key))) {
    fail('dialogue-evidence', new SfProjectCopyText("/source_d283d14b8a7b7fe6849cdb7b",'对白窗口引用了角色在本场景不可声明的知识'))
  }
  const sourceDialogueHash = await hashTextOpenWorldRuntimeMemoryWindowV1({ ...input, dialogue })
  const boundary = await captureOpenWorldRuntimeHarnessBoundaryV1({
    scope: input.scope,
    productRuntimeSessionId: input.productRuntimeSessionId,
  })
  const runtime = boundary.scope.runtime ?? fail('scope', new SfProjectCopyText("/source_9d12cf7e7db99c29c5f5c321",'运行边界缺少runtime'))
  const objective = copy.text('/source_a729f3ea197b5ca87da01312', { p0: initialSurface.actorName })
  const contract = await createTextOpenWorldRuntimeAIRunContractV1({
    skillId: 'prose.text-open-world-runtime-memory', objective,
    scope: boundary.scope, runtimeBindingHash: boundary.boundaryHash,
  })
  let snapshot = await createAgentRunV1({
    scope: input.scope,
    worldGroupId: boundary.scope.worldGroupId,
    productRuntimeSessionId: input.productRuntimeSessionId,
    contract,
  })
  await input.onRunCreated?.(snapshot.run.id)
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.scheduled', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1,
  })
  snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'step.started', {
    stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
  })
  let providerResponseObserved = false
  try {
    const preparation = await prepareTextOpenWorldRuntimeAIContextV1({
      locale,
      scope: input.scope, contractScope: contract.scope,
      skillId: 'prose.text-open-world-runtime-memory', objective,
      targetSceneKey: input.selectedSceneKey, targetActorKey: input.actorKey,
      terminalCommandIds, signal: input.signal,
    })
    const baseManifest = await createTextOpenWorldRuntimeAIContextBaseManifestV2({
      preparation, scope: input.scope, runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
    })
    const messages = buildMessages(copy, {
      surface: initialSurface, dialogue, sourceDialogueKnowledgeKeys,
      context: preparation.execution.contextPacket.content,
    })
    const preflight = await recordContextGatewayPreflightEvidenceV1({
      scope: input.scope, runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
      contextPacket: preparation.execution.contextPacket,
      selector: preparation.execution.selector,
      renderedRequest: { messages },
      sourceSnapshots: preparation.execution.sourceSnapshots,
      toolTranscript: preparation.execution.toolTranscript,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = preflight.snapshot
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.requested', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
      bindingHash: preflight.evidence.promptHash,
    })
    const executionBinding = contract.executionBindings.find(item => item.stepId === TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1)
      ?? fail('contract', new SfProjectCopyText("/source_9d86b4bf03faa753d587ffe2",'RunContract缺少memory执行绑定'))
    const output = input.runAI
      ? await input.runAI(messages, input.signal)
      : await executeTextOpenWorldRuntimeAISkillV1({
          scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
          skillId: 'prose.text-open-world-runtime-memory', executionBinding,
          messages, aiConfig: input.aiConfig!, projectId: input.scope.projectId, signal: input.signal,
          assertBeforeModel: input.assertBeforeModel && (async actual => {
            await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
            await input.assertBeforeModel!(actual)
          }),
        })
    providerResponseObserved = true
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'model.responded', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
      outputHash: await sha256Text(output),
    })
    const draft = parseDraft(output)
    await assertOpenWorldRuntimeHarnessFreshV1({ scope: input.scope, contractScope: contract.scope })
    const surface = await loadSurface({
      scope: input.scope, productRuntimeSessionId: input.productRuntimeSessionId,
      selectedSceneKey: input.selectedSceneKey, actorKey: input.actorKey,
      terminalCommandIds,
    })
    validateDraft({ draft, surface, sourceDialogueKnowledgeKeys })
    const coveredEventHashes = await Promise.all(surface.terminalEvents.map(createTextOpenWorldMemoryEvidenceEventHashV1))
    const candidateWithoutManifest = {
      schema: 'storyforge.text-open-world.runtime-memory-candidate' as const,
      version: 1 as const, portable: false as const,
      runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      baseSequence: runtime.baseSequence,
      stateHash: runtime.stateHash,
      visibilityHash: runtime.visibilityHash,
      releaseHash: runtime.releaseHash,
      selectedSceneKey: input.selectedSceneKey,
      actorKey: input.actorKey,
      sourceDialogueHash,
      sourceDialogueKnowledgeKeys,
      coveredEventHashes,
      dialogue,
      ...draft,
    }
    const candidateHash = await hashCanonicalValue(candidateWithoutManifest)
    const finalized = await finalizeContextGatewayAttemptEvidenceV1({
      scope: input.scope, runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
      baseManifest, preflight: preflight.evidence,
      selector: preparation.execution.selector,
      sufficiency: preparation.execution.sufficiency,
      retrievalTrace: preparation.execution.retrievalTrace,
      gatewayVersionHash: preparation.execution.contextPacket.gatewayVersionHash,
      policyHash: preparation.execution.session.policyHash,
      rawResponse: output, candidateHash,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = finalized.snapshot
    const candidate: RuntimeMemoryCandidateV1 & { dialogue: typeof dialogue } = {
      ...candidateWithoutManifest,
      contextManifestHash: finalized.manifest.manifestHash,
      candidateHash,
    }
    snapshot = await append(input.scope, input.productRuntimeSessionId, snapshot, 'candidate.persisted', {
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, attempt: 1,
      candidateHash, requiresConfirmation: false,
    })
    const checkpoint = await createAgentRunCheckpointV1({
      scope: input.scope, runId: snapshot.run.id,
      productRuntimeSessionId: input.productRuntimeSessionId,
      resumePayload: candidate,
      expectedLastSequence: snapshot.projection.lastSequence,
    })
    snapshot = checkpoint.snapshot
    const payloadWithoutAdoption = {
      schema: 'storyforge.text-open-world.memory-committed-event' as const,
      version: 1 as const,
      memoryKey: `memory.dialogue.${candidateHash.slice(0, 32)}`,
      kind: candidate.kind,
      subjectKey: candidate.subjectKey,
      sceneKey: candidate.selectedSceneKey,
      actorKey: candidate.actorKey,
      summary: candidate.summary,
      coveredEventSequences: candidate.coveredEventSequences,
      coveredEventHashes: candidate.coveredEventHashes,
      playerKnowledgeKeys: candidate.playerKnowledgeKeys,
      actorKnowledgeKeys: candidate.actorKnowledgeKeys,
      sourceDialogueKnowledgeKeys: candidate.sourceDialogueKnowledgeKeys,
      openThreadKeys: candidate.openThreadKeys,
      sourceDialogueHash: candidate.sourceDialogueHash,
      candidateHash,
      contextManifestHash: candidate.contextManifestHash,
      worldMinute: surface.projection.state.time.worldMinute,
    }
    const adoptionHash = await createTextOpenWorldMemoryAdoptionHashV1(payloadWithoutAdoption)
    const commit = await commitMemoryEvent({
      operation: copy.text('/source_c4194fa6f9844108b854fd21'),
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      expectedBaseSequence: candidate.baseSequence,
      expectedBaseStateHash: candidate.stateHash,
      runId: candidate.runId,
      expectedRunSequence: snapshot.projection.lastSequence,
      payload: { ...payloadWithoutAdoption, adoptionHash },
      assertCommitAuthority: input.assertCommitAuthority,
    })
    return {
      version: 1, source: 'ai-memory', status: 'committed',
      memoryKey: payloadWithoutAdoption.memoryKey,
      actorKey: candidate.actorKey, actorName: surface.actorName,
      sceneKey: candidate.selectedSceneKey, summary: candidate.summary,
      playerKnowledgeKeys: [...candidate.playerKnowledgeKeys],
      actorKnowledgeKeys: [...candidate.actorKnowledgeKeys],
      openThreadKeys: [...candidate.openThreadKeys],
      coveredEventSequences: [...candidate.coveredEventSequences],
      eventSequence: commit.eventSequence, candidateHash,
      contextManifestHash: candidate.contextManifestHash,
      runId: snapshot.run.id,
    }
  } catch (error) {
    const { failTextOpenWorldRuntimeAIRunV1 } = await import('./runtime-ai-resilience')
    throw await failTextOpenWorldRuntimeAIRunV1({
      scope: input.scope,
      productRuntimeSessionId: input.productRuntimeSessionId,
      runId: snapshot.run.id,
      stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1,
      error,
      signal: input.signal,
      providerResponseObserved,
    })
  }
}
