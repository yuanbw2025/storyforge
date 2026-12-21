import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { readProductRuntimeState } from '../product/runtime-core'
import { readTtrpgDecisionCandidateV1, rejectTtrpgDecisionV1, ttrpgDecisionStepIdV1,
  type TtrpgCandidateAdoptionV1, type TtrpgDecisionCandidateV1 } from '../ttrpg/decision-harness'
import { assertTtrpgDirectorAuthorityV1, ttrpgDirectorOptionsV1 } from '../ttrpg/director-context'
import { adoptTtrpgDirectorDecisionV1, generateTtrpgDirectorDecisionV1 } from '../ttrpg/director-harness'
import type { TtrpgDirectorPlanV1 } from '../ttrpg/director-model'
import { adoptTtrpgGmActorActionCandidateV1, generateTtrpgGmActorActionCandidateV1, readTtrpgGmActorActionCandidateV1,
  rejectTtrpgGmActorActionCandidateV1, TTRPG_GM_ACTOR_RUNTIME_STEP_ID_V1, type TtrpgGmActorActionCandidateV1 } from '../ttrpg/gm-actor-harness'
import { withTtrpgKpTableLockV1 } from '../ttrpg/kp-coordinator'
import { readTtrpgSessionParticipantsV2 } from '../ttrpg/participants'
import { adoptTtrpgPlayerActionCandidateV1, generateTtrpgPlayerActionCandidateV1, readTtrpgPlayerActionCandidateV1,
  rejectTtrpgPlayerActionCandidateV1, TTRPG_PLAYER_RUNTIME_STEP_ID_V1, type TtrpgPlayerActionCandidateV1 } from '../ttrpg/player-harness'
import type { TtrpgPrivateGuidanceV1 } from '../ttrpg/private-guidance-model'
import { adoptTtrpgPrivateGuidanceV1, generateTtrpgPrivateGuidanceV1 } from '../ttrpg/private-guidance'
import type { AgentRunContract } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpReceipt } from './receipts'
import { projectMcpScriptedTable, readMcpScriptedTableSeat, scriptedTableCommitAuthority, type ScriptedTableReview } from './ttrpg-scripted'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_ttrpg_scripted_decision_generate']
type Get = McpToolArguments['storyforge_ttrpg_scripted_decision_get']
type Read = McpToolArguments['storyforge_ttrpg_scripted_decision_read']
type Decide = McpToolArguments['storyforge_ttrpg_scripted_decision_decide']
type Kind = Start['task']['kind']
type Choice = TtrpgDirectorPlanV1 | TtrpgPrivateGuidanceV1
type Candidate = TtrpgDecisionCandidateV1<Choice> | TtrpgGmActorActionCandidateV1 | TtrpgPlayerActionCandidateV1
type TableSeat = Awaited<ReturnType<typeof readMcpScriptedTableSeat>>
export type ScriptedDecisionWitness = Get & Pick<Start, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash'> & {
  kind: Kind; actorKey?: string; decision?: Decide['decision']; candidateHash?: string
}

const protocol = {
  director: { skill: 'prose.ttrpg-director', category: 'runtime.ttrpg-gm', step: ttrpgDecisionStepIdV1('director') },
  'private-guidance': { skill: 'prose.ttrpg-private-guidance', category: 'runtime.ttrpg-gm', step: ttrpgDecisionStepIdV1('private-guidance') },
  'npc-action': { skill: 'prose.ttrpg-gm-actor-intent', category: 'runtime.ttrpg-gm', step: TTRPG_GM_ACTOR_RUNTIME_STEP_ID_V1 },
  'companion-action': { skill: 'prose.ttrpg-player-intent', category: 'runtime.ttrpg-player', step: TTRPG_PLAYER_RUNTIME_STEP_ID_V1 },
} as const
const terminal = new Set(['failed', 'cancelled', 'completed'])
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_3485a1b30d0aca37fd04d9f0', 'Read the exact tabletop revision and its decision run again before confirming.'))

function decisionActor(access: TableSeat, kind: Kind, actorKey?: string) {
  if (kind === 'director' || kind === 'npc-action') {
    if (access.seat.role !== 'gm') throw mcpUnavailable()
    try { assertTtrpgDirectorAuthorityV1(access.table.rows) } catch { throw mcpUnavailable() }
    if (kind === 'director') return undefined
    if (!actorKey || !access.table.campaign.characterTemplates.some(row => row.characterKey === actorKey && row.role === 'npc')) throw mcpUnavailable()
    return actorKey
  }
  if (kind === 'companion-action') {
    const companion = access.table.rows.find(row => row.role === 'player' && row.actorKey === actorKey)
    if (!actorKey || !companion || !companion.consent.aiIdentityDisclosed || companion.sessionZeroAcceptedAtSequence == null
      || companion.assignmentState === 'vacant' || companion.assignmentState === 'left'
      || !access.table.product.sessionZero.selectedCharacterKeys.includes(actorKey)) throw mcpUnavailable()
    const allowed = companion.controller === 'ai' ? access.seat.role === 'gm'
      : companion.controller === 'hybrid' && companion.consent.aiAdviceAllowed && access.seat.seatKey === companion.seatKey
    if (!allowed) throw mcpUnavailable()
    return actorKey
  }
  if (access.seat.role !== 'player' || !access.seat.actorKey || !access.seat.consent.aiAdviceAllowed) throw mcpUnavailable()
  return access.seat.actorKey
}

function assignedDecision(contract: AgentRunContract, kind: Kind) {
  const { skill, step } = protocol[kind]
  return contract.executionBindings?.some(binding => binding.skillId === skill && binding.stepId === step)
}

async function inspectStart(owner: Owner, input: Start, ownRunId?: number) {
  const access = await readMcpScriptedTableSeat(owner, input, input)
  const { table, review } = access
  const { kind } = input.task
  const actorKey = decisionActor(access, kind, 'actorKey' in input.task ? input.task.actorKey : undefined)
  if (table.session.status !== 'active' || table.product.safety.status !== 'active' || table.product.ending || !table.state.ttrpg?.scene) throw changed()
  let detail: string | undefined
  if (input.task.kind === 'director') {
    let options: ReturnType<typeof ttrpgDirectorOptionsV1>
    try { options = ttrpgDirectorOptionsV1(table.state, table.campaign) } catch { throw changed() }
    if (options.basisActionSequence !== input.task.actionSequence
      || table.product.directorDecisions?.some(row => row.basisActionSequence === options.basisActionSequence)) throw changed()
    detail = `#${input.task.actionSequence}`
  } else if ('actorKey' in input.task) {
    if (table.state.ttrpg.activeActorKey !== actorKey) throw changed()
    detail = table.characterNames.get(input.task.actorKey) ?? input.task.actorKey
  }
  if (kind !== 'private-guidance') {
    const pending = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).and(row => {
      if (row.id === ownRunId || terminal.has(row.status)) return false
      const contract = JSON.parse(row.contractJson) as AgentRunContract
      return assignedDecision(contract, kind) === true && contract.scope.runtime?.baseSequence === input.baseSequence
    }).first()
    if (pending) throw changed()
  }
  return { actorKey, review: { ...review('decision-generate'), decisionKind: kind, detail, text: input.objective } }
}

export async function previewMcpScriptedDecisionStart(owner: Owner, input: Start) {
  const checked = await inspectStart(owner, input)
  return { ...checked, model: await captureMcpModel(protocol[input.task.kind].category, owner.scope.projectId) }
}

function readNativeCandidate(scope: Owner['scope'], runId: number, kind: Kind) {
  if (kind === 'npc-action') return readTtrpgGmActorActionCandidateV1({ scope, runId })
  if (kind === 'companion-action') return readTtrpgPlayerActionCandidateV1({ scope, runId })
  return readTtrpgDecisionCandidateV1<Choice>({ scope, runId, kind })
}

function decisionCandidateActor(candidate: Candidate) {
  if (candidate.schema !== 'storyforge.ttrpg-runtime-decision') return candidate.actorKey
  return 'actorKey' in candidate.payload ? candidate.payload.actorKey : undefined
}

function decisionCandidateText(candidate: Candidate) {
  if (candidate.schema === 'storyforge.ttrpg-runtime-decision') return JSON.stringify(candidate.payload, null, 2)
  return JSON.stringify({ actorKey: candidate.actorKey, action: candidate.actionName, target: candidate.targetName,
    difficulty: candidate.defaultDifficulty, approach: candidate.approach, spokenIntent: candidate.spokenIntent }, null, 2)
}

async function inspectRun(owner: Owner, auth: McpAuthorization, input: Get, expectedHead?: Decide) {
  const { sessionId, seat, startOperationId } = input
  const start = await readMcpReceipt(auth.scopeKey, startOperationId)
  const witness = start?.nativeScriptedDecision
  if (start?.name !== 'storyforge_ttrpg_scripted_decision_generate' || start.nativeRuntimeSessionId !== sessionId || !start.nativeRunId
    || !witness || witness.startOperationId !== startOperationId || witness.sessionId !== sessionId
    || canonicalStringify(witness.seat) !== canonicalStringify(seat)) throw mcpUnavailable()
  const runId = start.nativeRunId
  const access = await readMcpScriptedTableSeat(owner, input, expectedHead)
  if (decisionActor(access, witness.kind, witness.actorKey) !== witness.actorKey || access.table.session.runtimeSourceHash !== witness.runtimeSourceHash) throw mcpUnavailable()
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const basis = snapshot.contract.scope.runtime
  if (!assignedDecision(snapshot.contract, witness.kind) || basis?.productRuntimeSessionId !== sessionId
    || snapshot.run.productRuntimeSessionId !== sessionId || basis.baseSequence !== witness.baseSequence || basis.stateHash !== witness.baseStateHash) throw mcpUnavailable()
  const stepId = protocol[witness.kind].step
  const step = snapshot.projection.steps[stepId]
  const responseHashes = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded'
    && event.payload.stepId === stepId && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const saved = step?.candidateHash ? await readNativeCandidate(owner.scope, runId, witness.kind).catch(() => undefined) : undefined
  const candidate = saved?.candidate
  if (candidate && (saved?.snapshot.projection.lastSequence !== snapshot.projection.lastSequence
    || !candidate.requiresHumanConfirmation || candidate.candidateHash !== step?.candidateHash || candidate.stateHash !== basis.stateHash
    || candidate.baseSequence !== basis.baseSequence || candidate.releaseHash !== basis.releaseHash || candidate.productRuntimeSessionId !== sessionId
    || decisionCandidateActor(candidate) !== witness.actorKey)) throw mcpUnavailable()
  return { ...access, witness, runId, snapshot, basis, step, responseHashes, candidate }
}

export async function getMcpScriptedDecision(owner: Owner, auth: McpAuthorization, input: Get) {
  const { table, seat, witness, runId, snapshot, basis, step, candidate, responseHashes } = await inspectRun(owner, auth, input)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const decision = step?.confirmation === 'adopt' || step?.confirmation === 'reject' ? step.confirmation : null
  const record = candidate && (candidate.schema === 'storyforge.ttrpg-runtime-decision'
    ? (witness.kind === 'director' ? table.product.directorDecisions : table.product.privateGuidance)
      ?.find(row => row.runId === runId && row.candidateHash === candidate.candidateHash)
    : table.product.actionHistory.find(row => row.actorKey === witness.actorKey && row.actorAuthority?.runId === runId
      && row.actorAuthority.candidateHash === candidate.candidateHash))
  const result = { sessionId: input.sessionId, startOperationId: input.startOperationId, runId, kind: witness.kind, decision, nativeStatus: state,
    baseSequence: basis.baseSequence, lastSequence, candidateHash: candidate?.candidateHash ?? null, responseHashes,
    eventSequence: record?.eventSequence ?? null, receiptHash: terminalReceiptHash ?? null }
  if (state === 'completed' && record && terminalReceiptHash) {
    if ('actorAuthority' in record && record.actorAuthority) {
      const actual = await readProductRuntimeState(input.sessionId, record.eventSequence)
      const visible = projectMcpScriptedTable(table, actual, seat).recentActions.find(row => row.eventSequence === record.eventSequence)
      if (!visible) throw mcpUnavailable()
      const { source, candidateHash } = record.actorAuthority
      return { state: 'committed' as const, result: { ...result, record: { ...visible, actorAuthority: { source, runId, candidateHash } } } }
    }
    return { state: 'committed' as const, result: { ...result, record } }
  }
  if (state === 'cancelled' && decision === 'reject') return { state: 'completed' as const, result }
  if (state === 'cancelled' || state === 'failed') return { state, result }
  if (state === 'awaiting_confirmation' && candidate) return { state: 'candidate_ready' as const, result }
  return { state: 'needs_verification' as const, result }
}

export async function executeMcpScriptedDecisionStart(owner: Owner, auth: McpAuthorization, input: Start, startOperationId: string,
  approved: ScriptedTableReview, model: McpCapturedModel | undefined, bind: (id: number, witness: ScriptedDecisionWitness) => Promise<void>) {
  return withTtrpgKpTableLockV1(input.sessionId, async () => {
    const { actorKey, review } = await inspectStart(owner, input)
    if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
    const { kind } = input.task
    const get = { sessionId: input.sessionId, seat: input.seat, startOperationId }
    const witness = { ...get, kind, actorKey, baseSequence: input.baseSequence, baseStateHash: input.baseStateHash, runtimeSourceHash: input.runtimeSourceHash }
    const category = protocol[kind].category
    const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_9ad689dbc3a193d169afe84f', 'Configure the approved native tabletop model in StoryForge.'))
    let runId: number | undefined
    let authorityError: unknown
    try {
      const generation: Parameters<typeof generateTtrpgPrivateGuidanceV1>[0] = { scope: owner.scope, productRuntimeSessionId: input.sessionId, actorKey, objective: input.objective,
        aiConfig, signal: auth.signal, requireHumanConfirmation: true,
        onRunCreated: async id => { await bind(id, witness); runId = id },
        assertModelAuthority: async (actual, id) => {
          try {
            await assertMcpActualModel([model], actual, category)
            await inspectStart(await readAuthorizedWorkspace(auth), input, id)
          } catch (error) { authorityError = error; throw error }
        },
      }
      if (kind === 'director') await generateTtrpgDirectorDecisionV1(generation)
      else if (kind === 'private-guidance') await generateTtrpgPrivateGuidanceV1(generation)
      else if (kind === 'npc-action') await generateTtrpgGmActorActionCandidateV1(generation)
      else if (actorKey) await generateTtrpgPlayerActionCandidateV1({ ...generation, actorKey })
      else throw mcpUnavailable()
    } catch (error) {
      if (authorityError) throw authorityError
      if (!runId) throw error
    }
    return getMcpScriptedDecision(await readAuthorizedWorkspace(auth), auth, get)
  }, () => { throw changed() })
}

export async function prepareMcpScriptedDecisionRead(owner: Owner, auth: McpAuthorization, input: Read) {
  const { witness, runId, snapshot, review, responseHashes, candidate } = await inspectRun(owner, auth, input)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  const decisionKind = witness.kind
  if (input.artifact.kind === 'candidate') {
    if (!candidate || candidate.candidateHash !== input.artifact.candidateHash) throw changed()
    return { review: { ...review('decision-candidate'), decisionKind, detail: candidate.candidateHash, text: decisionCandidateText(candidate) },
      content: JSON.stringify(candidate), file: `storyforge-scripted-${decisionKind}-${runId}.json`, mime: 'application/json' }
  }
  if (!responseHashes.includes(input.artifact.responseHash)) throw mcpUnavailable()
  const original = JSON.parse(await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response',
    contentHash: input.artifact.responseHash })) as { version: string; raw: unknown }
  if (original.version !== 'creation-model-response-v1' || typeof original.raw !== 'string') throw mcpUnavailable()
  return { review: { ...review('decision-original'), decisionKind, detail: input.artifact.responseHash }, content: original.raw,
    file: `storyforge-scripted-${decisionKind}-${runId}-original.txt`, mime: 'text/plain' }
}

export async function prepareMcpScriptedDecisionChoice(owner: Owner, auth: McpAuthorization, input: Decide) {
  const access = await inspectRun(owner, auth, input, input)
  const { table, witness, runId, snapshot, review, step, candidate } = access
  if (!candidate || candidate.candidateHash !== input.candidateHash || snapshot.projection.lastSequence !== input.expectedLastSequence
    || step?.status !== 'awaiting_confirmation') throw changed()
  if (input.decision === 'adopt' && (table.session.status !== 'active' || table.product.safety.status !== 'active' || table.product.ending
    || candidate.baseSequence !== input.baseSequence || candidate.stateHash !== input.baseStateHash)) throw changed()
  return { table, runId, witness: { ...witness, decision: input.decision, candidateHash: input.candidateHash },
    review: { ...review(input.decision === 'adopt' ? 'decision-adopt' : 'decision-reject'), decisionKind: witness.kind,
      detail: input.candidateHash, text: decisionCandidateText(candidate) } }
}

async function writeDecision(witness: ScriptedDecisionWitness, native: TtrpgCandidateAdoptionV1) {
  const { kind, decision } = witness
  if (decision === 'reject') {
    if (kind === 'npc-action') await rejectTtrpgGmActorActionCandidateV1(native)
    else if (kind === 'companion-action') await rejectTtrpgPlayerActionCandidateV1(native)
    else await rejectTtrpgDecisionV1({ ...native, kind })
  } else if (kind === 'director') await adoptTtrpgDirectorDecisionV1(native)
  else if (kind === 'private-guidance') await adoptTtrpgPrivateGuidanceV1({ ...native, actorKey: witness.actorKey })
  else if (kind === 'npc-action') await adoptTtrpgGmActorActionCandidateV1(native)
  else await adoptTtrpgPlayerActionCandidateV1(native)
}

export async function executeMcpScriptedDecisionChoice(owner: Owner, auth: McpAuthorization, input: Decide, approved: ScriptedTableReview,
  bind: (id: number, witness: ScriptedDecisionWitness) => Promise<void>) {
  const { table, runId, review, witness } = await prepareMcpScriptedDecisionChoice(owner, auth, input)
  if (canonicalStringify(review) !== canonicalStringify(approved)) throw changed()
  await bind(runId, witness)
  const assertWorkspace = scriptedTableCommitAuthority(auth, table.session)
  const roster = canonicalStringify(table.rows)
  const native = { scope: owner.scope, runId, actorKey: witness.actorKey,
    expectedCandidate: { hash: input.candidateHash, lastSequence: input.expectedLastSequence },
    assertRunCommit: (tx: import('dexie').Transaction) => assertWorkspaceCommitAuthority(auth, tx),
    assertCurrentCommit: async (session: typeof table.session) => {
      await assertWorkspace(session)
      if (canonicalStringify(await readTtrpgSessionParticipantsV2(input.sessionId)) !== roster) throw changed()
    } }
  await writeDecision(witness, native)
  return getMcpScriptedDecision(await readAuthorizedWorkspace(auth), auth, input)
}

export async function recoverMcpScriptedDecision(owner: Owner, auth: McpAuthorization, runId: number, witness: ScriptedDecisionWitness) {
  let result = await getMcpScriptedDecision(owner, auth, witness)
  if (result.result?.runId !== runId) return undefined
  if (!witness.decision) return result
  if (result.result?.candidateHash !== witness.candidateHash || result.result?.decision !== witness.decision) return undefined
  if (result.state === 'needs_verification') {
    const native = { scope: owner.scope, runId, actorKey: witness.actorKey,
      assertRunCommit: (tx: import('dexie').Transaction) => assertWorkspaceCommitAuthority(auth, tx) }
    if (witness.decision === 'reject') await writeDecision(witness, native)
    else if (result.result.eventSequence != null) {
      const state = await readProductRuntimeState(witness.sessionId, result.result.eventSequence)
      if (state.lastSequence !== result.result.eventSequence) throw changed()
      await writeDecision(witness, native)
    }
    result = await getMcpScriptedDecision(await readAuthorizedWorkspace(auth), auth, witness)
  }
  if (result.state === (witness.decision === 'adopt' ? 'committed' : 'completed')) return result
  return undefined
}
