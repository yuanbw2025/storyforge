import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { getTextOpenWorldCommandStatusV1 } from '../open-world/commands'
import { readTextOpenWorldFeedbackV1 } from '../open-world/feedback'
import { getTextOpenWorldRuntimeAISkillContractV1 } from '../open-world/runtime-ai-contract'
import { projectTextOpenWorldRuntimeAIObservabilityV1 } from '../open-world/runtime-ai-observability'
import { generateTextOpenWorldRuntimeExpressionV1, readTextOpenWorldRuntimeExpressionPresentationV1,
  TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1 } from '../open-world/runtime-expression'
import { generateTextOpenWorldRuntimeQuestPackagingV1, projectTextOpenWorldRuntimeQuestPackagingSlotV1,
  readTextOpenWorldRuntimeQuestPackagingPresentationsV1, TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1 } from '../open-world/runtime-quest-packaging'
import type { AIConfig, TextOpenWorldSessionProjectionV1 } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readOpenWorldSession } from './open-world-player'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_open_world_player_model_start']
type Read = McpToolArguments['storyforge_open_world_player_model_read']
type Kind = Start['target']['kind']

const runtimeSkills = {
  expression: { stepId: TEXT_OPEN_WORLD_RUNTIME_EXPRESSION_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-expression' },
  'quest-packaging': { stepId: TEXT_OPEN_WORLD_RUNTIME_QUEST_PACKAGING_STEP_ID_V1, skillId: 'prose.text-open-world-runtime-quest-packaging' },
} as const

const stale = () => new McpActionError('conflict', 'The selected native save head, player outcome or quest slot changed. Inspect the save again.')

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
  return { ...runtime, observability: { budgets: observability.budgets, recentRuns: observability.recentRuns },
    latestOutcome: latest && { commandId: latest.commandId, receiptHash: latest.receiptHash,
    label: latest.presentation.headline, resultingSequence: latest.resultingSequence }, questSlots, run: selectedRun }
}

export async function previewMcpOpenWorldPlayerModel(owner: Owner, input: Start) {
  const { runtime, projection, session } = await modelSave(owner, input.sessionId)
  if (session.status !== 'active') throw mcpUnavailable()
  if (runtime.runtimeSourceHash !== input.runtimeSourceHash || runtime.baseSequence !== input.baseSequence || runtime.baseStateHash !== input.baseStateHash
    || projection.protocol.pendingCommandId) throw stale()
  const target = input.target
  if (target.kind === 'expression') {
    const receipt = await playerFeedback(input.sessionId, target.commandId)
    if (receipt.receiptHash !== target.receiptHash || (receipt.resultingSequence ?? Infinity) > input.baseSequence) throw stale()
    return { runtime, receipt, label: receipt.presentation.headline, digest: receipt.receiptHash }
  }
  const slot = questSlot(projection, target.questInstanceKey)
  if (!slot?.generation.available) throw mcpUnavailable()
  if (slot.sourceContentHash !== target.sourceContentHash) throw stale()
  return { runtime, slot, label: slot.fallback.title, digest: slot.sourceContentHash }
}

async function persistedPresentation(owner: Owner, sessionId: number, runId: number, kind: Kind) {
  const parameters = { scope: owner.scope, productRuntimeSessionId: sessionId, runId }
  if (kind === 'expression') return readTextOpenWorldRuntimeExpressionPresentationV1(parameters)
  const presentations = await readTextOpenWorldRuntimeQuestPackagingPresentationsV1(parameters)
  return Object.values(presentations).find(item => item.runId === runId)
}

export async function startMcpOpenWorldPlayerModel(owner: Owner, auth: McpAuthorization, input: Start,
  model: McpCapturedModel | undefined, onRunCreated: (runId: number) => Promise<void>) {
  const review = await previewMcpOpenWorldPlayerModel(owner, input)
  const aiConfig = await readMcpConfirmedModelConfig([model], 'Configure the native runtime model before generating a presentation.')
  const category = openWorldPlayerModelCategory(input.target.kind)
  const parameters = { scope: owner.scope, productRuntimeSessionId: input.sessionId, signal: auth.signal, aiConfig, onRunCreated,
    assertBeforeModel: async (actual: AIConfig) => {
      await assertWorkspaceCommitAuthority(auth)
      await previewMcpOpenWorldPlayerModel(owner, input)
      await assertMcpActualModel([model], actual, category)
    },
  }
  const generated = review.receipt ? await generateTextOpenWorldRuntimeExpressionV1({ ...parameters, receipt: review.receipt })
    : await generateTextOpenWorldRuntimeQuestPackagingV1({ ...parameters, questInstanceKey: review.slot.questInstanceKey })
  const result = await recoverMcpOpenWorldPlayerModel(await readAuthorizedWorkspace(auth), input.sessionId, generated.runId)
  if (result.state !== 'completed' || result.result.candidateHash !== generated.candidateHash) {
    throw new Error('The original runtime model presentation could not be verified.')
  }
  return result
}

export async function recoverMcpOpenWorldPlayerModel(owner: Owner, sessionId: number, runId: number) {
  await modelSave(owner, sessionId)
  const run = await readPresentationRun(owner, sessionId, runId)
  if (run.state === 'completed' && run.receiptHash && run.candidateHash) {
    const presentation = await persistedPresentation(owner, sessionId, runId, run.kind)
    if (presentation?.candidateHash === run.candidateHash) return { state: 'completed' as const, result: run }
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
