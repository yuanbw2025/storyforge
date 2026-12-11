import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { readProductRuntimeState } from '../product/runtime-core'
import { readTtrpgDecisionCandidateV1, rejectTtrpgDecisionV1, ttrpgDecisionStepIdV1 } from '../ttrpg/decision-harness'
import { assertTtrpgDirectorAuthorityV1, ttrpgDirectorOptionsV1 } from '../ttrpg/director-context'
import { adoptTtrpgDirectorDecisionV1, generateTtrpgDirectorDecisionV1 } from '../ttrpg/director-harness'
import type { TtrpgDirectorPlanV1 } from '../ttrpg/director-model'
import { withTtrpgKpTableLockV1 } from '../ttrpg/kp-coordinator'
import { readTtrpgSessionParticipantsV2 } from '../ttrpg/participants'
import type { TtrpgPrivateGuidanceV1 } from '../ttrpg/private-guidance-model'
import { adoptTtrpgPrivateGuidanceV1, generateTtrpgPrivateGuidanceV1 } from '../ttrpg/private-guidance'
import type { AgentRunContract } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpReceipt } from './receipts'
import { readMcpScriptedTableSeat, scriptedTableCommitAuthority, type ScriptedTableReview } from './ttrpg-scripted'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_ttrpg_scripted_decision_generate']
type Get = McpToolArguments['storyforge_ttrpg_scripted_decision_get']
type Read = McpToolArguments['storyforge_ttrpg_scripted_decision_read']
type Decide = McpToolArguments['storyforge_ttrpg_scripted_decision_decide']
type Kind = Start['task']['kind']
type Choice = TtrpgDirectorPlanV1 | TtrpgPrivateGuidanceV1
type TableSeat = Awaited<ReturnType<typeof readMcpScriptedTableSeat>>
export type ScriptedDecisionWitness = Get & Pick<Start, 'baseSequence' | 'baseStateHash' | 'runtimeSourceHash'> & {
  kind: Kind; actorKey?: string; decision?: Decide['decision']; candidateHash?: string
}

const category = 'runtime.ttrpg-gm'
const skills = { director: 'prose.ttrpg-director', 'private-guidance': 'prose.ttrpg-private-guidance' }
const terminal = new Set(['failed', 'cancelled', 'completed'])
const changed = () => new McpActionError('conflict', 'Read the exact tabletop revision and its decision run again before confirming.')

function decisionActor(access: TableSeat, kind: Kind) {
  if (kind === 'director') {
    if (access.seat.role !== 'gm') throw mcpUnavailable()
    try { assertTtrpgDirectorAuthorityV1(access.table.rows) } catch { throw mcpUnavailable() }
    return undefined
  }
  if (access.seat.role !== 'player' || !access.seat.actorKey || !access.seat.consent.aiAdviceAllowed) throw mcpUnavailable()
  return access.seat.actorKey
}

function assignedDecision(contract: AgentRunContract, kind: Kind) {
  return contract.executionBindings?.some(binding => binding.skillId === skills[kind] && binding.stepId === ttrpgDecisionStepIdV1(kind))
}

async function inspectStart(owner: Owner, input: Start, ownRunId?: number) {
  const access = await readMcpScriptedTableSeat(owner, input, input)
  const { table, review } = access
  const { kind } = input.task
  const actorKey = decisionActor(access, kind)
  if (table.session.status !== 'active' || table.product.safety.status !== 'active' || table.product.ending || !table.state.ttrpg?.scene) throw changed()
  let detail: string | undefined
  if (input.task.kind === 'director') {
    let options: ReturnType<typeof ttrpgDirectorOptionsV1>
    try { options = ttrpgDirectorOptionsV1(table.state, table.campaign) } catch { throw changed() }
    if (options.basisActionSequence !== input.task.actionSequence
      || table.product.directorDecisions?.some(row => row.basisActionSequence === options.basisActionSequence)) throw changed()
    const pending = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).and(row => {
      if (row.id === ownRunId || terminal.has(row.status)) return false
      const contract = JSON.parse(row.contractJson) as AgentRunContract
      return assignedDecision(contract, kind) === true && contract.scope.runtime?.baseSequence === input.baseSequence
    }).first()
    if (pending) throw changed()
    detail = `#${input.task.actionSequence}`
  }
  return { actorKey, review: { ...review('decision-generate'), decisionKind: kind, detail, text: input.objective } }
}

export async function previewMcpScriptedDecisionStart(owner: Owner, input: Start) {
  const checked = await inspectStart(owner, input)
  return { ...checked, model: await captureMcpModel(category, owner.scope.projectId) }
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
  if (decisionActor(access, witness.kind) !== witness.actorKey || access.table.session.runtimeSourceHash !== witness.runtimeSourceHash) throw mcpUnavailable()
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const basis = snapshot.contract.scope.runtime
  if (!assignedDecision(snapshot.contract, witness.kind) || basis?.productRuntimeSessionId !== sessionId
    || snapshot.run.productRuntimeSessionId !== sessionId || basis.baseSequence !== witness.baseSequence || basis.stateHash !== witness.baseStateHash) throw mcpUnavailable()
  const stepId = ttrpgDecisionStepIdV1(witness.kind)
  const step = snapshot.projection.steps[stepId]
  const responseHashes = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded'
    && event.payload.stepId === stepId && event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const saved = step?.candidateHash && await readTtrpgDecisionCandidateV1<Choice>({ scope: owner.scope, runId, kind: witness.kind }).catch(() => undefined)
  const candidate = saved ? saved.candidate : undefined
  if (candidate && (saved && saved.snapshot.projection.lastSequence !== snapshot.projection.lastSequence
    || !candidate.requiresHumanConfirmation || candidate.candidateHash !== step?.candidateHash || candidate.stateHash !== basis.stateHash
    || candidate.baseSequence !== basis.baseSequence || candidate.releaseHash !== basis.releaseHash || candidate.productRuntimeSessionId !== sessionId
    || (witness.kind === 'private-guidance' && (!('actorKey' in candidate.payload) || candidate.payload.actorKey !== witness.actorKey)))) throw mcpUnavailable()
  return { ...access, witness, runId, snapshot, basis, step, responseHashes, candidate }
}

export async function getMcpScriptedDecision(owner: Owner, auth: McpAuthorization, input: Get) {
  const { table, witness, runId, snapshot, basis, step, candidate, responseHashes } = await inspectRun(owner, auth, input)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const decision = step?.confirmation === 'adopt' || step?.confirmation === 'reject' ? step.confirmation : null
  const record = candidate && (witness.kind === 'director' ? table.product.directorDecisions : table.product.privateGuidance)
    ?.find(row => row.runId === runId && row.candidateHash === candidate.candidateHash)
  const result = { sessionId: input.sessionId, startOperationId: input.startOperationId, runId, kind: witness.kind, decision, nativeStatus: state,
    baseSequence: basis.baseSequence, lastSequence, candidateHash: candidate?.candidateHash ?? null, responseHashes,
    eventSequence: record?.eventSequence ?? null, receiptHash: terminalReceiptHash ?? null }
  if (state === 'completed' && record && terminalReceiptHash) return { state: 'committed' as const, result: { ...result, record } }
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
    const aiConfig = await readMcpConfirmedModelConfig([model], 'Configure the approved native tabletop model in StoryForge.')
    const generate = kind === 'director' ? generateTtrpgDirectorDecisionV1 : generateTtrpgPrivateGuidanceV1
    let runId: number | undefined
    let authorityError: unknown
    try {
      await generate({ scope: owner.scope, productRuntimeSessionId: input.sessionId, actorKey, objective: input.objective,
        aiConfig, signal: auth.signal, requireHumanConfirmation: true,
        onRunCreated: async id => { await bind(id, witness); runId = id },
        assertModelAuthority: async (actual, id) => {
          try {
            await assertMcpActualModel([model], actual, category)
            await inspectStart(await readAuthorizedWorkspace(auth), input, id)
          } catch (error) { authorityError = error; throw error }
        },
      })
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
    return { review: { ...review('decision-candidate'), decisionKind, detail: candidate.candidateHash, text: JSON.stringify(candidate.payload, null, 2) },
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
      detail: input.candidateHash, text: JSON.stringify(candidate.payload, null, 2) } }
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
  if (input.decision === 'reject') await rejectTtrpgDecisionV1({ ...native, kind: witness.kind })
  else if (witness.kind === 'director') await adoptTtrpgDirectorDecisionV1(native)
  else await adoptTtrpgPrivateGuidanceV1(native)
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
    if (witness.decision === 'reject') await rejectTtrpgDecisionV1({ ...native, kind: witness.kind })
    else if (result.result.eventSequence != null) {
      const state = await readProductRuntimeState(witness.sessionId, result.result.eventSequence)
      if (state.lastSequence !== result.result.eventSequence) throw changed()
      if (witness.kind === 'director') await adoptTtrpgDirectorDecisionV1(native)
      else await adoptTtrpgPrivateGuidanceV1(native)
    }
    result = await getMcpScriptedDecision(await readAuthorizedWorkspace(auth), auth, witness)
  }
  if (result.state === (witness.decision === 'adopt' ? 'committed' : 'completed')) return result
  return undefined
}
