import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { canonicalStringify } from '../agent/run/hash'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { assertProductReleaseUnchanged } from '../product/releases'
import { readProductRuntimeState } from '../product/runtime-core'
import {
  adoptTtrpgGmNarrationCandidateV1, generateTtrpgGmNarrationCandidateV1, readTtrpgGmNarrationCandidateV1,
  rejectTtrpgGmNarrationCandidateV1, TTRPG_GM_RUNTIME_STEP_ID_V1,
} from '../ttrpg/gm-harness'
import { withTtrpgKpTableLockV1 } from '../ttrpg/kp-coordinator'
import type { AgentRunContract } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { readMcpScriptedKpSeat, scriptedTableCommitAuthority, type ScriptedTableReview } from './ttrpg-scripted'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_ttrpg_scripted_kp_generate']
type Get = McpToolArguments['storyforge_ttrpg_scripted_kp_get']
type Read = McpToolArguments['storyforge_ttrpg_scripted_kp_read']
type Decide = McpToolArguments['storyforge_ttrpg_scripted_kp_decide']
export type ScriptedKpWitness = { seat: Get['seat']; decision?: Decide['decision']; candidateHash?: string }
const category = 'runtime.ttrpg-gm'
const terminal = new Set(['completed', 'failed', 'cancelled'])
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_c14208682b703140c3818bed', 'Read the exact scripted tabletop and narration run again before confirming.'))
const isNarration = (contract: AgentRunContract) => contract.executionBindings?.some(binding =>
  binding.skillId === 'prose.ttrpg-gm-narrator' && binding.stepId === TTRPG_GM_RUNTIME_STEP_ID_V1)

function assertOwnedAction(seat: Awaited<ReturnType<typeof readMcpScriptedKpSeat>>['seat'], actorKey?: string) {
  if (seat.role === 'player' && seat.actorKey !== actorKey) throw mcpUnavailable()
}

async function inspectStart(owner: Owner, input: Start, ownRunId?: number) {
  const { table, seat, review } = await readMcpScriptedKpSeat(owner, input, input)
  const actions = table.product.actionHistory
  const last = actions[actions.length - 1]
  if (table.session.status !== 'active' || table.product.safety.status !== 'active' || table.product.ending
    || !last?.receipt || last.receipt.context.sceneKey !== table.state.ttrpg?.scene?.sceneKey
    || last.eventSequence !== input.actionSequence || table.product.gmNarrations.some(row => row.actionSequence === input.actionSequence)) throw changed()
  assertOwnedAction(seat, last.actorKey)
  const pending = await db.agentRuns.where('productRuntimeSessionId').equals(input.sessionId).and(run => {
    if (run.id === ownRunId || terminal.has(run.status)) return false
    const contract = JSON.parse(run.contractJson) as AgentRunContract
    return isNarration(contract) === true && contract.scope.runtime?.baseSequence === input.baseSequence
  }).first()
  if (pending) throw changed()
  return { ...review('kp-generate'), detail: `#${input.actionSequence}`, text: input.objective }
}

export async function previewMcpScriptedKpStart(owner: Owner, input: Start) {
  return { review: await inspectStart(owner, input), model: await captureMcpModel(category, owner.scope.projectId) }
}

async function readRun(owner: Owner, input: Get, expectedHead?: Decide) {
  const access = await readMcpScriptedKpSeat(owner, input, expectedHead)
  const snapshot = await readInstanceAgentRunV1(owner.scope, input.runId).catch(() => { throw mcpUnavailable() })
  const { source } = access.table
  const releaseHash = source.kind === 'build' ? source.expectedPreviewHash : (await assertProductReleaseUnchanged(source.productReleaseId)).contentHash
  const basis = snapshot.contract.scope.runtime
  if (!isNarration(snapshot.contract) || !basis || basis.releaseHash !== releaseHash || basis.productRuntimeSessionId !== input.sessionId
    || snapshot.run.productRuntimeSessionId !== input.sessionId) throw mcpUnavailable()
  if (access.seat.role === 'player') {
    const history = await readProductRuntimeState(input.sessionId, basis.baseSequence)
    const actions = history.ttrpg?.product?.actionHistory ?? []
    assertOwnedAction(access.seat, actions[actions.length - 1]?.actorKey)
  }
  const responseHashes = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'raw-response' && event.payload.stepId === TTRPG_GM_RUNTIME_STEP_ID_V1
    ? [event.payload.contentHash] : [])
  return { ...access, snapshot, basis, responseHashes }
}

export async function getMcpScriptedKp(owner: Owner, input: Get) {
  const { table, snapshot, basis, responseHashes } = await readRun(owner, input)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const step = snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1]
  const stored = step?.candidateHash && await readTtrpgGmNarrationCandidateV1({ scope: owner.scope, runId: input.runId }).catch(() => undefined)
  const candidate = stored ? stored.candidate : undefined
  const narration = table.product.gmNarrations.find(row => row.runId === input.runId && row.candidateHash === candidate?.candidateHash)
  const decision = step?.confirmation === 'adopt' || step?.confirmation === 'reject' ? step.confirmation : null
  const result = { sessionId: input.sessionId, runId: input.runId, lastSequence, nativeStatus: state, baseSequence: basis.baseSequence,
    responseHashes, candidateHash: candidate?.candidateHash ?? null, receiptHash: terminalReceiptHash ?? null,
    actionSequence: candidate?.actionSequence ?? null, eventSequence: narration?.eventSequence ?? null, decision }
  if (state === 'completed' && narration && terminalReceiptHash) return { state: 'committed' as const, result }
  if (decision === 'reject' && state === 'cancelled') return { state: 'completed' as const, result }
  if (state === 'failed' || state === 'cancelled') return { state, result }
  if (state === 'awaiting_confirmation' && candidate) return { state: 'candidate_ready' as const, result }
  return { state: 'needs_verification' as const, result }
}

export async function executeMcpScriptedKpStart(owner: Owner, auth: McpAuthorization, input: Start,
  approved: ScriptedTableReview, model: McpCapturedModel | undefined, bind: (id: number) => Promise<void>) {
  return withTtrpgKpTableLockV1(input.sessionId, async () => {
    if (canonicalStringify(await inspectStart(owner, input)) !== canonicalStringify(approved)) throw changed()
    const aiConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_f90fe3d280ae70e849ad4ed7', 'Configure the approved native narration model in StoryForge.'))
    let runId: number | undefined
    let authorityError: unknown
    try {
      await generateTtrpgGmNarrationCandidateV1({ scope: owner.scope, productRuntimeSessionId: input.sessionId,
        objective: input.objective, aiConfig, signal: auth.signal, requireHumanConfirmation: true,
        onRunCreated: async id => { await bind(id); runId = id },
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
    if (!runId) throw mcpUnavailable()
    return getMcpScriptedKp(await readAuthorizedWorkspace(auth), { sessionId: input.sessionId, seat: input.seat, runId })
  }, () => { throw changed() })
}

async function checkCandidate(owner: Owner, input: Get, expectedLastSequence: number, candidateHash: string, expectedHead?: Decide) {
  const { table, snapshot, review } = await readRun(owner, input, expectedHead)
  const stored = await readTtrpgGmNarrationCandidateV1({ scope: owner.scope, runId: input.runId }).catch(() => { throw mcpUnavailable() })
  if (snapshot.projection.lastSequence !== expectedLastSequence || stored.snapshot.projection.lastSequence !== expectedLastSequence
    || stored.candidate.candidateHash !== candidateHash || stored.candidate.productRuntimeSessionId !== input.sessionId) throw changed()
  return { table, snapshot, review, candidate: stored.candidate }
}

export async function prepareMcpScriptedKpRead(owner: Owner, input: Read) {
  if (input.artifact.kind === 'candidate') {
    const { candidate, review } = await checkCandidate(owner, input, input.expectedLastSequence, input.artifact.candidateHash)
    return { review: { ...review('kp-candidate'), detail: `#${candidate.actionSequence}`, text: candidate.narration },
      content: JSON.stringify(candidate), file: `storyforge-scripted-narration-${input.runId}.json`, mime: 'application/json' }
  }
  const { snapshot, review, responseHashes } = await readRun(owner, input)
  if (snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  if (!responseHashes.includes(input.artifact.responseHash)) throw mcpUnavailable()
  const saved = JSON.parse(await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response',
    contentHash: input.artifact.responseHash })) as { version: string; raw: unknown }
  if (saved.version !== 'creation-model-response-v1' || typeof saved.raw !== 'string') throw mcpUnavailable()
  return { review: { ...review('kp-original'), detail: input.artifact.responseHash }, content: saved.raw,
    file: `storyforge-scripted-original-${input.runId}.txt`, mime: 'text/plain' }
}

export async function prepareMcpScriptedKpDecision(owner: Owner, input: Decide) {
  const { table, snapshot, review, candidate } = await checkCandidate(owner, input, input.expectedLastSequence, input.candidateHash, input)
  const step = snapshot.projection.steps[TTRPG_GM_RUNTIME_STEP_ID_V1]
  if (input.decision === 'adopt') {
    if (table.session.status !== 'active' || table.product.safety.status !== 'active' || table.product.ending
      || candidate.baseSequence !== input.baseSequence || candidate.stateHash !== input.baseStateHash
      || step?.status !== 'awaiting_confirmation' && step?.confirmation !== 'adopt') throw changed()
  } else if (step?.status !== 'awaiting_confirmation') throw changed()
  return { table, review: { ...review(input.decision === 'adopt' ? 'kp-adopt' : 'kp-reject'),
    detail: `#${candidate.actionSequence}`, text: candidate.narration } }
}

export async function executeMcpScriptedKpDecision(owner: Owner, auth: McpAuthorization, input: Decide, approved: ScriptedTableReview) {
  const prepared = await prepareMcpScriptedKpDecision(owner, input)
  if (canonicalStringify(prepared.review) !== canonicalStringify(approved)) throw changed()
  const native = { scope: owner.scope, runId: input.runId,
    expectedCandidate: { hash: input.candidateHash, lastSequence: input.expectedLastSequence },
    assertRunCommit: (tx?: import('dexie').Transaction) => assertWorkspaceCommitAuthority(auth, tx) }
  if (input.decision === 'adopt') {
    await adoptTtrpgGmNarrationCandidateV1({ ...native, assertCurrentCommit: scriptedTableCommitAuthority(auth, prepared.table.session) })
  } else await rejectTtrpgGmNarrationCandidateV1(native)
  return getMcpScriptedKp(await readAuthorizedWorkspace(auth), input)
}

export async function recoverMcpScriptedKp(owner: Owner, auth: McpAuthorization, sessionId: number, runId: number, witness: ScriptedKpWitness) {
  const input = { sessionId, runId, seat: witness.seat }
  let result = await getMcpScriptedKp(owner, input)
  if (!witness.decision) return result
  if (result.result?.candidateHash !== witness.candidateHash || result.result?.decision !== witness.decision) return undefined
  if (witness.decision === 'adopt' && result.state === 'needs_verification' && result.result?.eventSequence != null) {
    // The actual narration already exists. The native adopter can close its original run without another write or model call.
    await readAuthorizedWorkspace(auth)
    await adoptTtrpgGmNarrationCandidateV1({ scope: owner.scope, runId })
    result = await getMcpScriptedKp(await readAuthorizedWorkspace(auth), input)
  }
  if (witness.decision === 'reject' && result.state === 'needs_verification') {
    await rejectTtrpgGmNarrationCandidateV1({ scope: owner.scope, runId, assertRunCommit: tx => assertWorkspaceCommitAuthority(auth, tx) })
    result = await getMcpScriptedKp(await readAuthorizedWorkspace(auth), input)
  }
  if (result.state === 'committed' || witness.decision === 'reject' && result.state === 'completed') return result
  return undefined
}
