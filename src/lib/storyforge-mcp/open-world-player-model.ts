import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { getTextOpenWorldCommandStatusV1 } from '../open-world/commands'
import { readTextOpenWorldFeedbackV1 } from '../open-world/feedback'
import { getTextOpenWorldRuntimeAISkillContractV1 } from '../open-world/runtime-ai-contract'
import { parseTextOpenWorldMemoryCommittedEventPayloadV1 } from '../open-world/runtime-memory-contract'
import { generateAndCommitTextOpenWorldRuntimeMemoryV1, hashTextOpenWorldRuntimeMemoryWindowV1, readTextOpenWorldRuntimeMemoryResultV1,
  TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, type TextOpenWorldRuntimeMemoryDialogueTurnV1 } from '../open-world/runtime-memory'
import { projectTextOpenWorldRuntimeAIObservabilityV1 } from '../open-world/runtime-ai-observability'
import { generateTextOpenWorldRuntimeDialogueV1, readTextOpenWorldRuntimeDialogueReceiptV1, readTextOpenWorldRuntimeDialogueResolutionV1,
  TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1, type TextOpenWorldRuntimeDialogueHistoryTurnV1 } from '../open-world/runtime-dialogue'
import { selectTextOpenWorldRuntimeDialogueWindowV1 } from '../open-world/runtime-dialogue-window'
import { readTextOpenWorldRuntimeDirectionResolutionV1, TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1 } from '../open-world/runtime-direction'
import { generateTextOpenWorldRuntimeExpressionV1, readTextOpenWorldRuntimeExpressionPresentationV1,
  TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1 } from '../open-world/runtime-expression'
import { generateTextOpenWorldRuntimeIntentV1, readTextOpenWorldRuntimeIntentReceiptV1, readTextOpenWorldRuntimeIntentResolutionV1,
  TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1 } from '../open-world/runtime-intent'
import { generateTextOpenWorldRuntimeQuestPackagingV1, projectTextOpenWorldRuntimeQuestPackagingSlotV1,
  readTextOpenWorldRuntimeQuestPackagingPresentationsV1, TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1 } from '../open-world/runtime-quest-packaging'
import { projectTextOpenWorldScenesV1 } from '../open-world/scene-projection'
import { projectTextOpenWorldPlayerHudV1 } from '../open-world/player-hud'
import type { AIConfig, TextOpenWorldSessionProjectionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { commitMcpOpenWorldPlayerCommand, readOpenWorldSession, type McpOpenWorldDirectorExecution } from './open-world-player'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_open_world_player_model_start']
type Read = McpToolArguments['storyforge_open_world_player_model_read']
type Apply = McpToolArguments['storyforge_open_world_player_model_apply']
type Kind = Start['target']['kind'] | 'direction'

const runtimeSkills = {
  expression: { stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-expression' },
  'quest-packaging': { stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-quest-packaging' },
  intent: { stepId: TEXT_OPEN_WORLD_RUNTIME_INTENT_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-intent' },
  dialogue: { stepId: TEXT_OPEN_WORLD_RUNTIME_DIALOGUE_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-dialogue' },
  memory: { stepId: TEXT_OPEN_WORLD_RUNTIME_MEMORY_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-memory' },
  direction: { stepId: TEXT_OPEN_WORLD_RUNTIME_DIRECTION_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-direction' },
} as const

const stale = () => new McpActionError('conflict', new ProjectCopyText('/source_9ced8a4a4d67d0fcee08dad5', 'The selected native save head, player outcome or quest slot changed. Inspect the save again.'))

export function openWorldPlayerModelCategory(kind: Kind) {
  return getTextOpenWorldRuntimeAISkillContractV1(runtimeSkills[kind].skillId).model.routeCategory
}

async function modelSave(owner: Owner, sessionId: number) {
  const { projection, runtime, session } = await readOpenWorldSession(owner, sessionId)
  if (!projection || projection.runtimePackage.sourceManifest.kind !== 'world-release') throw mcpUnavailable()
  return { projection, runtime, session }
}

function questSlot(projection: TextOpenWorldSessionProjectionV1, questInstanceKey: string) {
  return projectTextOpenWorldRuntimeQuestPackagingSlotV1({ runtimePackage: projection.runtimePackage, projection, questInstanceKey })
}

function visibleScenes(projection: TextOpenWorldSessionProjectionV1) {
  const scenes = projectTextOpenWorldScenesV1(projection)
  return scenes.status === 'ready' ? scenes.scenes : []
}

async function playerFeedback(sessionId: number, commandId: string) {
  const status = await getTextOpenWorldCommandStatusV1({ sessionId, commandId })
  if (status.status !== 'committed' || status.envelope.actorKey !== 'player') throw mcpUnavailable()
  const feedback = await readTextOpenWorldFeedbackV1({ sessionId, commandId })
  if (feedback.phase !== 'terminal' || !feedback.outcomeCommitted) throw stale()
  return feedback
}

async function readPresentationRun(owner: Owner, sessionId: number, runId: number) {
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId !== sessionId) throw mcpUnavailable()
  const kind = (Object.keys(runtimeSkills) as Kind[]).find(key => snapshot.contract.executionBindings?.some(binding =>
    binding.skillId === runtimeSkills[key].skillId && binding.stepId === runtimeSkills[key].stepId))
  if (!kind || snapshot.contract.version !== 3) throw mcpUnavailable()
  const stepId = runtimeSkills[kind].stepId
  const { terminalReceiptHash, lastSequence, state } = snapshot.projection
  const originals = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === stepId
    && event.payload.artifactKind === 'raw-response' ? [{ contentHash: event.payload.contentHash, byteLength: event.payload.byteLength }] : [])
  return { kind, runId, sessionId, state, lastSequence, baseSequence: snapshot.contract.scope.runtime?.baseSequence,
    receiptHash: terminalReceiptHash ?? null, candidateHash: snapshot.projection.steps[stepId]?.candidateHash ?? null, originals }
}

export async function readMcpOpenWorldPlayerModelStatus(owner: Owner, input: McpToolArguments['storyforge_open_world_player_model_status']) {
  const { sessionId, runId } = input
  const { runtime, projection } = await modelSave(owner, sessionId)
  const [observability, lastCommand, selectedRun] = await Promise.all([
    projectTextOpenWorldRuntimeAIObservabilityV1({ scope: owner.scope, productRuntimeSessionId: sessionId }),
    db.productRuntimeEvents.where('[sessionId+sequence]').between([sessionId, 0], [sessionId, runtime.baseSequence], true, true)
      .reverse().filter(row => row.type === 'text-open-world.command.committed' && row.actorKey === 'player').first(),
    runId === undefined ? null : readPresentationRun(owner, sessionId, runId),
  ])
  const latest = lastCommand?.commandId ? await playerFeedback(sessionId, lastCommand.commandId).catch(() => null) : null
  const questSlots = Object.values(projection.state.quests.instancesByKey).filter(instance => instance.sourceKind === 'director').flatMap(instance => {
    const slot = questSlot(projection, instance.instanceKey)
    return slot ? [{ questInstanceKey: slot.questInstanceKey, sourceContentHash: slot.sourceContentHash, templateKey: slot.templateKey,
      regionTitle: slot.regionTitle, title: slot.fallback.title, generation: slot.generation }] : []
  })
  const scenes = visibleScenes(projection).map(scene => ({ sceneKey: scene.key, title: scene.title,
    actor: scene.actor && { key: scene.actor.key, name: scene.actor.name } }))
  return { ...runtime, observability: { budgets: observability.budgets, recentRuns: observability.recentRuns }, scenes,
    latestOutcome: latest && { commandId: latest.commandId, receiptHash: latest.receiptHash,
    label: latest.presentation.headline, resultingSequence: latest.resultingSequence }, questSlots, run: selectedRun }
}

async function approvedHead(owner: Owner, input: Pick<Start, 'sessionId' | 'runtimeSourceHash' | 'baseSequence' | 'baseStateHash'>) {
  const { runtime, projection, session } = await modelSave(owner, input.sessionId)
  if (session.status !== 'active') throw mcpUnavailable()
  if (runtime.runtimeSourceHash !== input.runtimeSourceHash || runtime.baseSequence !== input.baseSequence || runtime.baseStateHash !== input.baseStateHash
    || projection.protocol.pendingCommandId) throw stale()
  return { runtime, projection }
}

function readIntent(owner: Owner, sessionId: number, runId: number) {
  return readTextOpenWorldRuntimeIntentResolutionV1({ scope: owner.scope, productRuntimeSessionId: sessionId, runId }).catch(() => undefined)
}

function readDialogue(owner: Owner, sessionId: number, runId: number) {
  return readTextOpenWorldRuntimeDialogueResolutionV1({ scope: owner.scope, productRuntimeSessionId: sessionId, runId }).catch(() => undefined)
}

async function priorDialogueForScene(owner: Owner, sessionId: number, scene: { key: string; actor: { key: string } }, runIds: readonly number[]) {
  if (runIds.some((runId, index) => index > 0 && runId <= runIds[index - 1])) throw stale()
  const prior = await Promise.all(runIds.map(runId => readDialogue(owner, sessionId, runId)))
  return prior.map(item => {
    if (!item || item.resolution.selectedSceneKey !== scene.key || item.resolution.actorKey !== scene.actor.key) throw stale()
    return item
  })
}

async function previewMemory(owner: Owner, input: Start, projection: TextOpenWorldSessionProjectionV1,
  target: Extract<Start['target'], { kind: 'memory' }>) {
  const scene = visibleScenes(projection).find(item => item.key === target.sceneKey)
  if (!scene?.actor || scene.sourceKind !== 'actor-dialogue') throw mcpUnavailable()
  const actorKey = scene.actor.key
  const prior = await priorDialogueForScene(owner, input.sessionId, { key: scene.key, actor: scene.actor }, target.dialogueRunIds)
  const dialogue = selectTextOpenWorldRuntimeDialogueWindowV1(prior.flatMap(({ resolution, utterance }): TextOpenWorldRuntimeMemoryDialogueTurnV1[] => [
    { speaker: 'player', actorKey: null, text: utterance, source: 'player-input', citedKnowledgeKeys: [], dialogueCandidateHash: null,
      dialogueContextManifestHash: null, dialogueRunId: null },
    { speaker: 'npc', actorKey, text: resolution.replyText, source: 'ai-candidate', citedKnowledgeKeys: resolution.citedKnowledgeKeys,
      dialogueCandidateHash: resolution.candidateHash, dialogueContextManifestHash: resolution.contextManifestHash, dialogueRunId: resolution.runId },
  ]))
  if (!dialogue.length) throw stale()
  const parameters = { selectedSceneKey: scene.key, actorKey, dialogue }
  const digest = await hashTextOpenWorldRuntimeMemoryWindowV1(parameters)
  const recorded = await db.productRuntimeEvents.where('sessionId').equals(input.sessionId).filter(event => event.type === 'text-open-world.memory.committed'
    && parseTextOpenWorldMemoryCommittedEventPayloadV1(JSON.parse(event.payloadJson)).sourceDialogueHash === digest).first()
  if (recorded) throw new McpActionError('conflict', new ProjectCopyText('/source_edd24ac60e4ccb355b353f08', 'This dialogue window already has a native long-term memory.'))
  const outcome = target.outcome && await playerFeedback(input.sessionId, target.outcome.commandId)
  if (target.outcome && (outcome?.receiptHash !== target.outcome.receiptHash || (outcome.resultingSequence ?? Infinity) > input.baseSequence)) throw stale()
  return { label: scene.actor.name, digest, ...parameters, terminalCommandIds: outcome?.commandId ? [outcome.commandId] : [] }
}

export async function previewMcpOpenWorldPlayerModel(owner: Owner, input: Start) {
  const { runtime, projection } = await approvedHead(owner, input)
  const target = input.target
  if (target.kind === 'expression') {
    const receipt = await playerFeedback(input.sessionId, target.commandId)
    if (receipt.receiptHash !== target.receiptHash || (receipt.resultingSequence ?? Infinity) > input.baseSequence) throw stale()
    return { kind: target.kind, runtime, receipt, label: receipt.presentation.headline, digest: receipt.receiptHash }
  }
  if (target.kind === 'quest-packaging') {
    const slot = questSlot(projection, target.questInstanceKey)
    if (!slot?.generation.available) throw mcpUnavailable()
    if (slot.sourceContentHash !== target.sourceContentHash) throw stale()
    return { kind: target.kind, runtime, slot, label: slot.fallback.title, digest: slot.sourceContentHash }
  }
  if (target.kind === 'memory') return { kind: target.kind, runtime, ...await previewMemory(owner, input, projection, target) }
  const utterance = target.utterance.trim().normalize('NFC')
  const digest = await sha256Text(utterance)
  if (target.kind === 'intent') {
    const scene = visibleScenes(projection).find(item => item.key === target.sceneKey)
    if (!scene) throw mcpUnavailable()
    return { kind: target.kind, runtime, label: scene.title, sceneKey: scene.key, utterance, digest }
  }
  const native = await readIntent(owner, input.sessionId, target.intentRunId)
  if (!native || native.resolution.candidateHash !== target.intentCandidateHash || native.resolution.status !== 'reply-only'
    || native.utteranceHash !== digest) throw stale()
  const scene = visibleScenes(projection).find(item => item.key === native.resolution.selectedSceneKey)
  if (!scene?.actor || scene.sourceKind !== 'actor-dialogue') throw mcpUnavailable()
  const prior = await priorDialogueForScene(owner, input.sessionId, { key: scene.key, actor: scene.actor }, target.recentDialogueRunIds ?? [])
  const history = prior.flatMap((item): TextOpenWorldRuntimeDialogueHistoryTurnV1[] => {
    return [{ speaker: 'player', actorKey: null, text: item.utterance },
      { speaker: 'npc', actorKey: item.resolution.actorKey, text: item.resolution.replyText }]
  })
  const recentDialogue = selectTextOpenWorldRuntimeDialogueWindowV1(history)
  return { kind: target.kind, runtime, label: scene.actor.name, sceneKey: scene.key, utterance, recentDialogue, digest }
}

async function persistedPresentation(owner: Owner, sessionId: number, runId: number, kind: Kind) {
  const parameters = { scope: owner.scope, productRuntimeSessionId: sessionId, runId }
  if (kind === 'expression') return readTextOpenWorldRuntimeExpressionPresentationV1(parameters)
  if (kind === 'intent') return (await readIntent(owner, sessionId, runId))?.resolution
  if (kind === 'dialogue') return (await readDialogue(owner, sessionId, runId))?.resolution
  if (kind === 'memory') return readTextOpenWorldRuntimeMemoryResultV1(parameters)
  if (kind === 'direction') return readTextOpenWorldRuntimeDirectionResolutionV1(parameters)
  const presentations = await readTextOpenWorldRuntimeQuestPackagingPresentationsV1(parameters)
  return Object.values(presentations).find(item => item.runId === runId)
}

export async function startMcpOpenWorldPlayerModel(owner: Owner, auth: McpAuthorization, input: Start,
  model: McpCapturedModel | undefined, onRunCreated: (runId: number) => Promise<void>) {
  const review = await previewMcpOpenWorldPlayerModel(owner, input)
  const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_1b3a2c3112c45e7bda441f3a', 'Configure the native runtime model before generating a presentation.'))
  const category = openWorldPlayerModelCategory(input.target.kind)
  const parameters = { scope: owner.scope, productRuntimeSessionId: input.sessionId, signal: auth.signal, aiConfig, onRunCreated,
    assertBeforeModel: async (actual: AIConfig) => {
      await assertWorkspaceCommitAuthority(auth)
      await previewMcpOpenWorldPlayerModel(owner, input)
      await assertMcpActualModel([model], actual, category)
    },
  }
  const generated = await (async () => {
    switch (review.kind) {
      case 'expression': return generateTextOpenWorldRuntimeExpressionV1({ ...parameters, receipt: review.receipt })
      case 'quest-packaging': return generateTextOpenWorldRuntimeQuestPackagingV1({ ...parameters, questInstanceKey: review.slot.questInstanceKey })
      case 'intent': return generateTextOpenWorldRuntimeIntentV1({ ...parameters, selectedSceneKey: review.sceneKey, utterance: review.utterance })
      case 'dialogue': return generateTextOpenWorldRuntimeDialogueV1({ ...parameters, selectedSceneKey: review.sceneKey, utterance: review.utterance,
        recentDialogue: review.recentDialogue })
      case 'memory': return generateAndCommitTextOpenWorldRuntimeMemoryV1({ ...parameters, selectedSceneKey: review.selectedSceneKey, actorKey: review.actorKey,
        dialogue: review.dialogue, terminalCommandIds: review.terminalCommandIds, assertCommitAuthority: transaction => {
          guardMcpTransaction(auth, transaction)
          return assertWorkspaceCommitAuthority(auth, transaction)
        } })
    }
  })()
  const result = await recoverMcpOpenWorldPlayerModel(await readAuthorizedWorkspace(auth), input.sessionId, generated.runId)
  if ((result.state !== 'completed' && result.state !== 'committed') || result.result.candidateHash !== generated.candidateHash) {
    throw new ProjectCopyError('/source_cda95e9e206fddc2c16c5f20', 'The original runtime model presentation could not be verified.')
  }
  return result
}

export async function recoverMcpOpenWorldPlayerModel(owner: Owner, sessionId: number, runId: number) {
  await modelSave(owner, sessionId)
  const run = await readPresentationRun(owner, sessionId, runId)
  if (run.kind === 'memory') {
    const memory = await readTextOpenWorldRuntimeMemoryResultV1({ scope: owner.scope, productRuntimeSessionId: sessionId, runId })
    if (memory?.candidateHash === run.candidateHash) return { state: run.state === 'completed' && run.receiptHash ? 'committed' as const : 'needs_verification' as const,
      result: { ...run, memoryKey: memory.memoryKey, eventSequence: memory.eventSequence } }
  }
  if (run.state === 'completed' && run.receiptHash && run.candidateHash) {
    const input = { scope: owner.scope, productRuntimeSessionId: sessionId, runId }
    const witness = run.kind === 'intent' ? await readTextOpenWorldRuntimeIntentReceiptV1(input)
      : run.kind === 'dialogue' ? await readTextOpenWorldRuntimeDialogueReceiptV1(input)
        : await persistedPresentation(owner, sessionId, runId, run.kind)
    if (witness?.candidateHash === run.candidateHash) return { state: 'completed' as const, result: run }
  }
  return { state: 'needs_verification' as const, result: run }
}

export async function previewMcpOpenWorldPlayerModelRead(owner: Owner, input: Read) {
  const { runtime } = await modelSave(owner, input.sessionId)
  const run = await readPresentationRun(owner, input.sessionId, input.runId)
  const artifact = input.artifact
  if (artifact.kind === 'original' && run.originals.some(row => row.contentHash === artifact.contentHash)) {
    return { runtime, run, digest: artifact.contentHash, presentation: undefined }
  }
  if (artifact.kind === 'presentation' && run.candidateHash === artifact.candidateHash) {
    const presentation = await persistedPresentation(owner, input.sessionId, input.runId, run.kind)
    if (presentation?.candidateHash === artifact.candidateHash) return { runtime, run, digest: artifact.candidateHash, presentation }
  }
  throw stale()
}

export async function discloseMcpOpenWorldPlayerModel(owner: Owner, input: Read) {
  const { run, digest, presentation } = await previewMcpOpenWorldPlayerModelRead(owner, input)
  const content = presentation ? JSON.stringify(presentation, null, 2) : await readAgentRunArtifactExactV1({
    projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: digest,
  })
  const mime = presentation ? 'application/json' : 'text/plain;charset=utf-8'
  return { digest, blob: new Blob([content], { type: mime }), filename: `open-world-${run.kind}-${run.runId}.${presentation ? 'json' : 'txt'}` }
}

export async function previewMcpOpenWorldPlayerIntentAction(owner: Owner, input: Apply) {
  const { runtime, projection } = await approvedHead(owner, input)
  const native = await readIntent(owner, input.sessionId, input.runId)
  const intent = native?.resolution
  if (intent?.candidateHash !== input.candidateHash || intent.baseSequence !== input.baseSequence) throw stale()
  const option = intent.options.find(item => item.optionKey === input.optionKey)
  if (!option) throw mcpUnavailable()
  return { runtime, option, review: { label: option.label, description: option.description,
    location: projectTextOpenWorldPlayerHudV1(projection).location.title, baseSequence: runtime.baseSequence, subject: option.targetKey ?? undefined } }
}

export async function applyMcpOpenWorldPlayerIntent(owner: Owner, auth: McpAuthorization, input: Apply, operationId: string, director?: McpOpenWorldDirectorExecution) {
  const { option } = await previewMcpOpenWorldPlayerIntentAction(owner, input)
  return commitMcpOpenWorldPlayerCommand(owner, auth, input, { actionKey: option.actionKey, targetKey: option.targetKey,
    source: 'mapped-intent', runtimeIntentAuthorization: option.authorization }, operationId, director)
}
