import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { Transaction } from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { ADVENTURE_RUNTIME_STEP_ID_V1, adoptAdventureRuntimeCandidateV1, cancelAdventureRuntimeRunV1, generateAdventureRuntimeCandidateV1,
  hasStartedAdventureRuntimeAdoptionV1, readAdventureRuntimeCandidateV1, type AdventureRuntimeSkillIdV1 } from '../adventure/harness'
import { saveAutomaticAdventureCheckpointV1 } from '../adventure/player-runtime'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { AgentRunContract } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertSameAdventureSave, isSameAdventureHead, readAdventurePlayer, type AdventurePlayerConsent } from './adventure-player'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_adventure_player_model_start']
type PickRun = McpToolArguments['storyforge_adventure_player_model_get']
type List = McpToolArguments['storyforge_adventure_player_model_list']
type Candidate = McpToolArguments['storyforge_adventure_player_model_candidate_read']
type Response = McpToolArguments['storyforge_adventure_player_model_response_read']
type Decide = McpToolArguments['storyforge_adventure_player_model_decide']
type Cancel = McpToolArguments['storyforge_adventure_player_model_cancel']
type Native = Awaited<ReturnType<typeof readAdventurePlayer>>

const intentSkill = 'prose.adventure-intent-parser' as const
const narrationSkill = 'prose.adventure-result-narrator' as const
const terminal = new Set(['completed', 'cancelled', 'failed'])
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_407f6a9afac28ff83eab6df9', 'Read the current adventure save and native model run before confirming this operation.'))

function nativeSkill(contract: AgentRunContract) {
  return contract.executionBindings?.find(({ skillId }) => skillId === intentSkill || skillId === narrationSkill)?.skillId as AdventureRuntimeSkillIdV1 | undefined
}

function modelReview(native: Native, baseSequence: number, target?: string, detail?: string): AdventurePlayerConsent {
  return { title: native.summary.title, location: native.summary.location.title, baseSequence, target, detail }
}

export async function previewMcpAdventureModelStart(owner: Owner, input: Start, ownRunId?: number) {
  const native = await readAdventurePlayer(owner, input.sessionId)
  if (!isSameAdventureHead(native.summary, input) || native.session.status !== 'active') throw changed()
  const last = native.state.adventure?.actionHistory.slice(-1)[0]
  if (input.task.type === 'narration' && !last) throw new McpActionError('conflict', new ProjectCopyText('/source_07f88c9d095ec8e7c4d05b3b', 'Resolve an adventure rule action before requesting narration.'))
  if (input.task.type === 'intent' && !native.actions.some(row => row.available)) throw changed()
  const skillId = input.task.type === 'intent' ? intentSkill : narrationSkill
  const pending = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId)
    .filter(row => row.id !== ownRunId && row.projectId === owner.scope.projectId && !terminal.has(row.status)).toArray()
  if (pending.some(row => nativeSkill(JSON.parse(row.contractJson) as AgentRunContract) === skillId)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_0b0be2752cd71b17a3f8cfe4', 'Resolve the existing native adventure model run before starting another run of this type.'))
  }
  const objective = input.task.type === 'intent' ? input.task.text : getProjectCopy().text('/source_2778faf7901d7951d2a3717d', { p0: last!.actionKey })
  const review = { ...modelReview(native, input.baseSequence, input.task.type === 'intent' ? input.task.text : last!.actionKey), modelTask: input.task.type }
  const category = `runtime.${skillId}`
  return { native, review, skillId, category, objective }
}

async function readRun(owner: Owner, input: PickRun) {
  const native = await readAdventurePlayer(owner, input.sessionId)
  const snapshot = await readInstanceAgentRunV1(owner.scope, input.runId).catch(() => { throw mcpUnavailable() })
  const skillId = nativeSkill(snapshot.contract)
  const basis = snapshot.contract.scope.runtime
  if (!skillId || !basis || snapshot.run.productRuntimeSessionId !== input.sessionId || basis.releaseHash !== native.summary.runtimeSourceHash)
    throw mcpUnavailable()
  const responseHashes = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' &&
    event.payload.stepId === ADVENTURE_RUNTIME_STEP_ID_V1 && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  return { native, snapshot, basis, responseHashes, task: skillId === intentSkill ? 'intent' : 'narration' }
}

export async function getMcpAdventureModel(owner: Owner, input: PickRun): Promise<McpResult> {
  const { snapshot, basis, responseHashes, task } = await readRun(owner, input)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const { candidateHash } = snapshot.projection.steps[ADVENTURE_RUNTIME_STEP_ID_V1] ?? {}
  const stored = candidateHash ? await readAdventureRuntimeCandidateV1(owner.scope, input.runId).catch(() => undefined) : undefined
  const adoption = snapshot.events.find(event => event.type === 'runtime.candidate.adopted')
  const result = { ...input, task, status: state, lastSequence, baseSequence: basis.baseSequence, responseHashes,
    candidateHash: stored?.candidate.candidateHash ?? null, receiptHash: terminalReceiptHash ?? null,
    resultingSequence: adoption?.type === 'runtime.candidate.adopted' ? adoption.payload.resultingSequence : null }
  if (state === 'completed') return { state: 'committed', result }
  if (state === 'cancelled' || state === 'failed') return { state, result }
  if (stored?.candidate.candidateHash === candidateHash && stored) return { state: 'candidate_ready', result }
  return { state: 'needs_verification', result }
}

export async function listMcpAdventureModels(owner: Owner, input: List) {
  await readAdventurePlayer(owner, input.sessionId)
  const all = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId)
    .filter(row => row.id != null && row.projectId === owner.scope.projectId &&
      Boolean(nativeSkill(JSON.parse(row.contractJson) as AgentRunContract))).toArray()
  if (input.beforeRunId !== undefined && !all.some(row => row.id === input.beforeRunId)) throw mcpUnavailable()
  const rows = all.filter(row => input.beforeRunId === undefined || row.id! < input.beforeRunId).sort((a, b) => b.id! - a.id!)
  const page = rows.slice(0, 20)
  const runs = await Promise.all(page.map(async row => (await getMcpAdventureModel(owner, { sessionId: input.sessionId, runId: row.id! })).result))
  return { sessionId: input.sessionId, runs, nextBeforeRunId: rows.length > page.length ? page[page.length - 1]?.id ?? null : null }
}

export async function startMcpAdventureModel(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (id: number) => Promise<void>) {
  const { category, skillId, objective } = await previewMcpAdventureModelStart(owner, input)
  await assertMcpModelUnchanged(model)
  const aiConfig = useAIConfigStore.getState().config
  if (!isAIConfigReady(resolveRequestConfig(aiConfig, { category, projectId: owner.scope.projectId }).config)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_fb69f986ec3c311ddc97da4f', 'Configure the selected adventure model connection in StoryForge.'))
  }
  let runId: number | undefined
  try {
    const generated = await generateAdventureRuntimeCandidateV1({ scope: owner.scope, productRuntimeSessionId: input.sessionId,
      skillId, objective, aiConfig, signal: auth.signal, expectedSaveHead: { sequence: input.baseSequence, stateHash: input.baseStateHash },
      onRunCreated: async id => { await onRun(id); runId = id },
      assertModelDispatchAuthority: async (actual, ownRunId) => {
        await assertMcpModelUnchanged(model)
        if (model?.hash !== await hashMcpModelConfig(actual)) throw changed()
        await previewMcpAdventureModelStart(await readAuthorizedWorkspace(auth), input, ownRunId)
        await assertWorkspaceCommitAuthority(auth)
      },
    })
    runId = generated.snapshot.run.id
  } catch (error) {
    if (error instanceof ModelDispatchGuardRejectedV1) throw error.cause
    if (!runId) throw error
  }
  return getMcpAdventureModel(await readAuthorizedWorkspace(auth), { sessionId: input.sessionId, runId: runId! })
}

export async function readMcpAdventureModelCandidate(owner: Owner, input: Candidate | Decide) {
  const run = await readRun(owner, input)
  const stored = await readAdventureRuntimeCandidateV1(owner.scope, input.runId).catch(() => { throw mcpUnavailable() })
  const { candidate, snapshot } = stored
  if (candidate.productRuntimeSessionId !== input.sessionId || candidate.candidateHash !== input.candidateHash ||
    snapshot.projection.lastSequence !== input.expectedLastSequence || run.snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  if ('decision' in input && (terminal.has(snapshot.projection.state) ||
    (input.decision === 'discard' && await hasStartedAdventureRuntimeAdoptionV1(snapshot, candidate)))) throw changed()
  const historical = await readAdventurePlayer(owner, input.sessionId, candidate.baseSequence)
  if (!isSameAdventureHead(historical.summary, { sessionId: input.sessionId, baseSequence: candidate.baseSequence, baseStateHash: candidate.stateHash })) throw changed()
  const label = candidate.kind === 'adventure-intent-candidate'
    ? historical.actions.find(row => row.action.key === candidate.actionKey)?.action.label : undefined
  const review = candidate.kind === 'adventure-intent-candidate'
    ? modelReview(historical, candidate.baseSequence, label ?? candidate.actionKey, candidate.rationale)
    : modelReview(historical, candidate.baseSequence, undefined, candidate.narrative)
  return { ...run, snapshot, candidate, review: { ...review, ...('decision' in input && { modelDecision: input.decision }) } }
}

export async function readMcpAdventureModelResponse(owner: Owner, input: Response) {
  const { native, snapshot, basis, responseHashes } = await readRun(owner, input)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  if (!responseHashes.includes(input.responseHash)) throw mcpUnavailable()
  const original = JSON.parse(await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash }))
  if (original.version !== 'creation-model-response-v1' || typeof original.raw !== 'string') throw mcpUnavailable()
  return { text: original.raw, review: modelReview(native, basis.baseSequence, input.responseHash) }
}

export async function previewMcpAdventureModelCancel(owner: Owner, input: Cancel) {
  const { native, snapshot, basis } = await readRun(owner, input)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence || terminal.has(snapshot.projection.state) ||
    snapshot.events.some(event => event.type === 'candidate.persisted')) throw changed()
  return modelReview(native, basis.baseSequence)
}

export async function cancelMcpAdventureModel(owner: Owner, auth: McpAuthorization, input: Cancel) {
  await previewMcpAdventureModelCancel(owner, input)
  await cancelAdventureRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedProductRuntimeSessionId: input.sessionId,
    expectedLastSequence: input.expectedLastSequence, assertCommitAuthority: tx => assertWorkspaceCommitAuthority(auth, tx), reason: 'author-ended-adventure-model-run' })
  return getMcpAdventureModel(await readAuthorizedWorkspace(auth), { sessionId: input.sessionId, runId: input.runId })
}

export async function decideMcpAdventureModel(owner: Owner, auth: McpAuthorization, input: Decide) {
  const { native, candidate } = await readMcpAdventureModelCandidate(owner, input)
  const assertRunCommit = (tx?: Transaction) => assertWorkspaceCommitAuthority(auth, tx)
  if (input.decision === 'discard') {
    await cancelAdventureRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedProductRuntimeSessionId: input.sessionId,
      expectedLastSequence: input.expectedLastSequence, assertCommitAuthority: assertRunCommit, reason: 'author-discarded-adventure-candidate' })
  } else {
    const adopted = await adoptAdventureRuntimeCandidateV1({ scope: owner.scope, runId: input.runId, expectedProductRuntimeSessionId: input.sessionId,
      expectedCandidate: { hash: input.candidateHash, lastSequence: input.expectedLastSequence }, authority: {
        assertRunCommit,
        assertCurrent: async (session, tx) => { assertSameAdventureSave(session, native.session); await assertWorkspaceCommitAuthority(auth, tx) },
      },
    })
    if (adopted.candidate.candidateHash !== candidate.candidateHash ||
      (candidate.kind === 'adventure-intent-candidate' && adopted.event == null)) throw new ProjectCopyError('/source_851355c925bd89f547ddbe4a', 'The original native adventure decision could not be verified.')
    if (candidate.kind === 'adventure-intent-candidate') {
      const current = await readAdventurePlayer(await readAuthorizedWorkspace(auth), input.sessionId)
      await saveAutomaticAdventureCheckpointV1(input.sessionId, { throughSequence: current.summary.baseSequence,
        commandId: candidate.commandId + '.checkpoint', assertCurrent: async session => { assertSameAdventureSave(session, native.session); await assertRunCommit() } })
    }
  }
  return getMcpAdventureModel(await readAuthorizedWorkspace(auth), { sessionId: input.sessionId, runId: input.runId })
}
