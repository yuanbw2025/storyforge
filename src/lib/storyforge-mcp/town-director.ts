import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { readInstanceAgentRunV1 } from '../agent/run/event-store'
import { resolveRequestConfig } from '../ai/client'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { isAIConfigReady } from '../ai/config-readiness'
import { adoptAiTownDirectorCandidateV1, AI_TOWN_DIRECTOR_STEP_ID_V1, generateAiTownDirectorCandidateV1,
  readAiTownDirectorCandidateV1 } from '../ai-town/director-harness'
import { aiTownMajorChangeEligibilityV1 } from '../ai-town/runtime'
import { cancelInteractionRuntimeRunV1 } from '../character-interaction/harness'
import { readResumableInteractionRunsV1 } from '../character-interaction/runtime-run-recovery'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertSameTownSave, checkMcpTownHead, readTown, type TownPlayerConsent } from './town-player'

const SKILL = 'prose.ai-town-director'
export const TOWN_DIRECTOR_MODEL_CATEGORY = `runtime.${SKILL}`
type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_town_player_director_generate']
type Candidate = McpToolArguments['storyforge_town_player_director_candidate_read']
type Response = McpToolArguments['storyforge_town_player_director_response_read']
type Decide = McpToolArguments['storyforge_town_player_director_decide']
type End = McpToolArguments['storyforge_town_player_director_end']
type Native = Awaited<ReturnType<typeof readTown>>

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_700ca021ebf453219572e892', 'The original AI town director run or save revision changed. Read the current state.'))

function consent(native: Native, action: string, extra?: Partial<TownPlayerConsent>): TownPlayerConsent {
  const { title, day, slot, baseSequence } = native.summary
  return { title, day, slot, baseSequence, action, ...extra }
}

export async function previewMcpTownDirector(owner: Owner, input: Generate, selfRunId?: number) {
  const native = await checkMcpTownHead(owner, input)
  const events = native.summary.events.filter(event => event.available)
  if (native.session.status !== 'active' || (!events.length && !aiTownMajorChangeEligibilityV1(native.town).eligible)) throw changed()
  const pending = await readResumableInteractionRunsV1(owner.scope, input.sessionId)
  if (pending.some(row => row.id !== selfRunId && row.contractJson.includes(SKILL))) throw changed()
  const aiConfig = resolveRequestConfig(useAIConfigStore.getState().config,
    { category: TOWN_DIRECTOR_MODEL_CATEGORY, projectId: owner.scope.projectId }).config
  if (!isAIConfigReady(aiConfig)) throw new McpActionError('conflict', new ProjectCopyText('/source_19a8357f51a1291804320b40', 'Set a usable native AI town director model in StoryForge.'))
  return { native, aiConfig, review: consent(native, 'director-generate', { note: events.map(event => event.title).join('、') }) }
}

async function directorRun(owner: Owner, sessionId: number, runId: number, expectedLastSequence?: number) {
  const native = await readTown(owner, sessionId)
  const snapshot = await readInstanceAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId !== sessionId || !snapshot.contract.executionBindings?.some(binding => binding.skillId === SKILL)) throw mcpUnavailable()
  if (expectedLastSequence !== undefined && snapshot.projection.lastSequence !== expectedLastSequence) throw changed()
  const saved = snapshot.events.some(event => event.type === 'candidate.persisted')
    ? await readAiTownDirectorCandidateV1(owner.scope, runId).catch(() => undefined) : undefined
  const candidate = saved?.candidate
  const prior = candidate ? await db.productRuntimeEvents.where('[sessionId+commandId]').equals([sessionId, candidate.commandId]).first() : undefined
  const responses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === AI_TOWN_DIRECTOR_STEP_ID_V1 &&
    event.payload.artifactKind === 'raw-response' ? [event.payload.contentHash] : [])
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const current = candidate?.baseSequence === native.summary.baseSequence && candidate.stateHash === native.summary.baseStateHash
  const summary = { sessionId, runId, runState: state, lastSequence, responses, candidateHash: candidate?.candidateHash ?? null,
    kind: candidate?.kind ?? null, current, eventType: prior?.type ?? null, eventSequence: prior?.sequence ?? null, receiptHash: terminalReceiptHash ?? null }
  return { native, snapshot, candidate, saved, prior, summary }
}

export async function getMcpTownDirector(owner: Owner, sessionId: number, runId: number) {
  const { snapshot, candidate, summary } = await directorRun(owner, sessionId, runId)
  if (summary.runState === 'completed' && summary.receiptHash && summary.eventSequence != null) return { state: 'committed' as const, result: summary }
  if (summary.runState === 'cancelled') return { state: 'cancelled' as const, result: summary }
  if (summary.runState === 'failed') return { state: 'failed' as const, result: summary }
  const step = snapshot.projection.steps[AI_TOWN_DIRECTOR_STEP_ID_V1]
  if (candidate && step?.candidateHash === candidate.candidateHash && ['running', 'awaiting_confirmation'].includes(summary.runState) && !summary.eventType) {
    return { state: 'candidate_ready' as const, result: summary }
  }
  return { state: 'needs_verification' as const, result: summary }
}

export async function generateMcpTownDirector(owner: Owner, auth: McpAuthorization, input: Generate,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRun: (runId: number) => Promise<void>) {
  const { aiConfig } = await previewMcpTownDirector(owner, input)
  await assertMcpModelUnchanged(model)
  let ownRunId: number | undefined
  const saved = await generateAiTownDirectorCandidateV1({ scope: owner.scope, productRuntimeSessionId: input.sessionId, aiConfig,
    objective: getProjectCopy().text('/source_ac0d5cdea0da3b5ed87d3267'),
    signal: auth.signal, onRunCreated: async runId => { ownRunId = runId; await onRun(runId) },
    authority: { expectedSaveHead: { sequence: input.baseSequence, stateHash: input.baseStateHash }, assertDispatch: async actual => {
      await assertMcpModelUnchanged(model)
      if (model?.hash !== await hashMcpModelConfig(actual)) throw changed()
      await previewMcpTownDirector(await readAuthorizedWorkspace(auth), input, ownRunId)
    } },
  }).catch(error => { throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error })
  return getMcpTownDirector(await readAuthorizedWorkspace(auth), input.sessionId, saved.snapshot.run.id)
}

export async function readMcpTownDirectorCandidate(owner: Owner, input: Candidate | Decide) {
  const run = await directorRun(owner, input.sessionId, input.runId, input.expectedLastSequence)
  const candidate = run.candidate
  if (!candidate || candidate.candidateHash !== input.candidateHash || run.saved?.snapshot.projection.lastSequence !== input.expectedLastSequence) throw changed()
  const action = 'decision' in input ? input.decision : undefined
  if (action === 'adopt' && (!run.summary.current && (!run.prior || run.prior.sequence !== run.native.summary.baseSequence))) throw changed()
  if (action === 'discard' && run.prior) throw changed()
  if (action && ['cancelled', 'failed', 'completed'].includes(run.summary.runState)) throw changed()
  const target = candidate.kind === 'ai-town-director-event-candidate'
    ? run.native.town.content.eventSeeds.find(seed => seed.key === candidate.seedKey)?.title : candidate.majorChange.title
  const review = consent(run.native, 'director-candidate', { target, note: candidate.summary, detail: action })
  return { ...run, candidate, review }
}

export async function readMcpTownDirectorResponse(owner: Owner, input: Response) {
  const { summary, native } = await directorRun(owner, input.sessionId, input.runId, input.expectedLastSequence)
  if (!summary.responses.includes(input.responseHash)) throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: input.responseHash })
  return { original, review: consent(native, 'director-response', { detail: input.responseHash }) }
}

export async function decideMcpTownDirector(owner: Owner, auth: McpAuthorization, input: Decide) {
  const { native, candidate } = await readMcpTownDirectorCandidate(owner, input)
  const authorizes = () => assertWorkspaceCommitAuthority(auth)
  if (input.decision === 'discard') {
    await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
      assertCommitAuthority: authorizes, reason: 'author-discarded-town-director-proposal' })
  } else {
    const adopted = await adoptAiTownDirectorCandidateV1({ scope: owner.scope, runId: input.runId,
      authority: { candidateHash: input.candidateHash, lastSequence: input.expectedLastSequence, assertWorkspace: authorizes,
        assertEvent: async (session, transaction) => {
          assertSameTownSave(session, native.session)
          await assertWorkspaceCommitAuthority(auth, transaction)
        } } })
    if (adopted.event.commandId !== candidate.commandId || (candidate.kind === 'ai-town-director-event-candidate'
      ? adopted.event.type !== 'town.event.resolved' : adopted.event.type !== 'town.major-change.proposed')) throw changed()
  }
  const result = await getMcpTownDirector(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== (input.decision === 'adopt' ? 'committed' : 'cancelled')) throw changed()
  return result
}

export async function previewMcpTownDirectorEnd(owner: Owner, input: End) {
  const { native, snapshot, prior } = await directorRun(owner, input.sessionId, input.runId, input.expectedLastSequence)
  if (prior || !['running', 'paused', 'awaiting_confirmation'].includes(snapshot.projection.state)) throw changed()
  return consent(native, 'director-end')
}

export async function endMcpTownDirector(owner: Owner, auth: McpAuthorization, input: End) {
  await previewMcpTownDirectorEnd(owner, input)
  await cancelInteractionRuntimeRunV1({ scope: owner.scope, runId: input.runId, expectedLastSequence: input.expectedLastSequence,
    reason: 'author-ended-unresolved-town-director', assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const result = await getMcpTownDirector(await readAuthorizedWorkspace(auth), input.sessionId, input.runId)
  if (result.state !== 'cancelled') throw changed()
  return result
}
