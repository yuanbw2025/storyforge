import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { parseMotionDramaCandidatePayloadV1 } from '../motion-drama/contracts'
import { motionCandidateDraftKeyV1, motionInstructionDraftKeyV1, readMotionAuthorDraft } from '../motion-drama/author-drafts'
import { adoptMotionDramaProfessionalCandidateV1, generateMotionDramaCandidateV1, listMotionMaterialTasks,
  previewMotionDramaGenerationV1, readMotionCandidateRecoveryV1, readMotionDramaTaskV1, recoverMotionDramaCandidateV1, rejectMotionDramaProfessionalCandidateV1,
  stopWaitingMotionDramaTaskV1,
} from '../motion-drama/durable-production'
import { compileMotionDramaPromptPackV1, resolveMotionDramaProviderProfileV1, SEEDANCE_PROVIDER_PROFILE_IDS, selectLatestMotionDramaPromptPacksV1,
  verifyMotionDramaPromptPackV1 } from '../motion-drama/prompt-pack'
import { listMotionDramaReleasesV1, previewMotionDramaReleaseV1, publishMotionDramaReleaseV1, readMotionDramaReleaseManifestV1 } from '../motion-drama/release'
import { loadMotionDramaStudioV1, motionDramaRebuildsDownstreamV1, requireMotionDramaRootsV1, setCurrentMotionDramaEpisodeV1,
  type MotionDramaDraftSnapshotV1 } from '../motion-drama/service'
import type { MotionDramaTargetSpecV1 } from '../types'
import { MOTION_DRAMA_PROVIDER_TARGETS_V1 } from '../types/motion-drama'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertRecordInScope, scopeTransactionTables } from '../workspace/scope'
import { readMcpAdaptation, readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_motion_generate']
type Episode = McpToolArguments['storyforge_motion_episode_set']
type Candidate = McpToolArguments['storyforge_motion_candidate_read']
type Decide = McpToolArguments['storyforge_motion_candidate_decide']
type Response = McpToolArguments['storyforge_motion_response_read']
type Compile = McpToolArguments['storyforge_motion_prompt_pack_compile']
type Pack = Pick<McpToolArguments['storyforge_motion_prompt_pack_read'], 'packId' | 'contentHash'>
type CopyPackShot = McpToolArguments['storyforge_motion_prompt_pack_shot_copy']
type Stop = McpToolArguments['storyforge_motion_task_stop_waiting']
type Recover = McpToolArguments['storyforge_motion_task_recover']
type ReleasePreview = McpToolArguments['storyforge_motion_release_preview']
type Publish = McpToolArguments['storyforge_motion_release_publish']

async function motionRoot(owner: Owner) {
  if ((await readMcpAdaptationRoot(owner)).medium !== 'motion-drama') throw mcpUnavailable()
  return requireMotionDramaRootsV1(owner.scope)
}

export function assertMcpMotionRevision(roots: Pick<MotionDramaDraftSnapshotV1, 'adaptation' | 'production'>,
  expected: Pick<Generate, 'episodeNumber' | 'adaptationRevision' | 'productionRevision' | 'manifestHash'>) {
  if (roots.adaptation.revision !== expected.adaptationRevision || roots.adaptation.activeSourceManifestHash !== expected.manifestHash
    || roots.production.revision !== expected.productionRevision || roots.production.currentEpisodeNumber !== expected.episodeNumber) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_016560aa259d5b7f65fda12d', 'Read the current motion-drama revision, frozen source and active episode.'))
  }
}

function publicTask(task: Awaited<ReturnType<typeof listMotionMaterialTasks>>[number]) {
  const { diagnostics, ...metadata } = task
  return { ...metadata, hasDiagnostics: diagnostics.length > 0 }
}

export async function readMcpMotionStatus(owner: Owner) {
  await motionRoot(owner)
  const [studio, source, tasks] = await Promise.all([
    loadMotionDramaStudioV1(owner.scope), readMcpAdaptation(owner), listMotionMaterialTasks(owner.scope),
  ])
  if ((await motionRoot(owner)).production.revision !== studio.production.revision || source.revision !== studio.adaptation.revision) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_60bf83082129a0c05d6746b9', 'The motion-drama production changed while reading its saved state.'))
  }
  return { ...source, productionId: studio.production.id, productionRevision: studio.production.revision,
    episodeNumber: studio.production.currentEpisodeNumber, phase: studio.production.phase, sourceFreshness: studio.sourceFreshness.status,
    episodeCount: (studio.adaptation.targetSpec as MotionDramaTargetSpecV1).episodeCount, providerTargets: MOTION_DRAMA_PROVIDER_TARGETS_V1,
    seedanceProviderProfiles: SEEDANCE_PROVIDER_PROFILE_IDS.map(id => resolveMotionDramaProviderProfileV1('seedance', id)),
    episodes: studio.episodes.map(row => ({ key: row.stableKey, title: row.title, episodeNumber: row.episodeNumber })),
    assets: studio.assets.map(row => ({ key: row.stableKey, label: row.label, kind: row.kind })),
    shots: studio.shots.map(row => ({ key: row.stableKey, episodeNumber: row.episodeNumber, sceneKey: row.sceneKey, order: row.order, revision: row.revision,
      hasImagePrompt: !!row.imagePrompt.trim(), hasVideoPrompt: !!row.videoPrompt.trim() })),
    packs: studio.promptPacks.map(row => ({ packId: row.id, episodeNumber: row.episodeNumber, provider: row.provider,
      version: row.version, contentHash: row.contentHash, maturity: row.maturity })),
    tasks: tasks.slice(0, 40).map(publicTask),
  }
}

export async function prepareMcpMotionEpisode(owner: Owner, args: Episode) {
  const roots = await motionRoot(owner)
  if (roots.production.revision !== args.productionRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_a7e5fc6d8a65a9a7c1d94371', 'Read the current motion-drama production revision.'))
  if (args.episodeNumber > (roots.adaptation.targetSpec as MotionDramaTargetSpecV1).episodeCount) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_f5ea22826e6311d816166467', 'The selected episode is outside the native series.'))
  }
  return roots
}

export async function recoverMcpMotionEpisode(owner: Owner, operationId: string) {
  const roots = await motionRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const selected = proof?.receipt.motionDramaEpisode
  return proof && selected?.productionId === roots.production.id ? { ...selected, snapshotId: proof.snapshotId,
    postStateHash: proof.receipt.postStateHash } : undefined
}

export async function setMcpMotionEpisode(owner: Owner, auth: McpAuthorization, args: Episode, operationId: string) {
  await prepareMcpMotionEpisode(owner, args)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_9bd3f62a594ce2a0731206d7'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await setCurrentMotionDramaEpisodeV1({ scope: owner.scope, episodeNumber: args.episodeNumber, expectedRevision: args.productionRevision,
    recordSelection: async production => {
      if (production.currentEpisodeNumber !== args.episodeNumber || production.revision !== args.productionRevision + 1) {
        throw new ProjectCopyError('/source_12ab9685ede2301f1b089948', 'The selected motion-drama episode was not saved.')
      }
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: 1, changeCount: 1, postStateHash: await Dexie.waitFor(hashCanonicalValue(production)),
        motionDramaEpisode: { productionId: production.id, episodeNumber: production.currentEpisodeNumber, revision: production.revision },
      })
    },
  })
  const result = await recoverMcpMotionEpisode(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_18f528dadc3f1703badea42b', 'The selected native episode could not be verified.')
  return result
}

export async function prepareMcpMotionGeneration(owner: Owner, input: Generate) {
  await flushPendingEditsV1()
  const roots = await motionRoot(owner)
  assertMcpMotionRevision(roots, input)
  const native = await previewMotionDramaGenerationV1(owner.scope, input.stage, input.episodeNumber)
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_5a6075a207668d20a5e42e1d', 'The complete frozen novel or native stage prerequisites are unavailable.')) })
  assertMcpMotionRevision(native, input)
  const authorInstruction = input.authorInstruction ?? await readMotionAuthorDraft(owner.scope, motionInstructionDraftKeyV1(input.stage, input.episodeNumber)) ?? undefined
  const reviewHash = await hashCanonicalValue({ input, authorInstruction, promptVersionHash: native.promptVersionHash, sourceUnitKeys: native.sourceUnitKeys })
  return { reviewHash, sourceCount: native.sourceUnitKeys.length, promptVersionHash: native.promptVersionHash, authorInstruction }
}

async function nativeMotionTask(owner: Owner, runId: number) {
  const roots = await motionRoot(owner)
  const detail = await readMotionDramaTaskV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (!detail.task.stage || (detail.candidate && detail.candidate.adaptationProjectId !== roots.adaptation.id)) throw mcpUnavailable()
  return {
    ...detail, metadata: { ...publicTask(detail.task), runId, receiptHash: detail.snapshot.projection.terminalReceiptHash ?? null,
      candidate: detail.candidate ? { candidateHash: detail.candidate.candidateHash, episodeNumber: detail.candidate.episodeNumber,
        contextManifestHash: detail.candidate.contextManifestHash, manifestHash: detail.candidate.sourceManifestHash,
        productionRevision: detail.candidate.productionRevision, promptVersionHash: detail.candidate.promptVersionHash } : null,
    },
  }
}

export async function readMcpMotionTask(owner: Owner, runId: number) {
  return (await nativeMotionTask(owner, runId)).metadata
}

export async function previewMcpMotionStop(owner: Owner, args: Stop) {
  const current = await nativeMotionTask(owner, args.runId)
  if (!current.task.canStopWaiting || current.task.generation !== args.generation || current.task.lastSequence !== args.lastSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_efd531c94301a2841adb5a93', 'This native task advanced or cannot stop waiting. Read its current sequence.'))
  }
  return current.metadata
}

export async function recoverMcpMotionStop(owner: Owner, runId: number, operationId: string) {
  const current = await nativeMotionTask(owner, runId)
  return current.metadata.stoppedWaiting && current.stopWaitingOperationId === operationId ? current.metadata : undefined
}

export async function stopMcpMotionTask(owner: Owner, auth: McpAuthorization, args: Stop, operationId: string) {
  await previewMcpMotionStop(owner, args)
  await stopWaitingMotionDramaTaskV1(owner.scope, args.runId, args, getLang(), { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const outcome = await recoverMcpMotionStop(owner, args.runId, operationId)
  if (!outcome) throw new ProjectCopyError('/source_73302d36a1cc02696b83b2cf', 'The native decision to stop waiting could not be verified.')
  return outcome
}

export async function previewMcpMotionRecoveredCandidate(owner: Owner, args: Recover) {
  const current = await nativeMotionTask(owner, args.runId)
  if (!current.task.canRecoverCandidate || current.task.generation !== args.generation || current.task.lastSequence !== args.lastSequence
    || current.candidate?.candidateHash !== args.candidateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2eb4a271b514105996160f55', 'Read the original saved candidate, checkpoint and current run sequence before restoring it.'))
  }
  return current.metadata
}

export async function readMcpMotionCandidateRecovery(owner: Owner, runId: number, operationId: string) {
  await motionRoot(owner)
  const receipt = await readMotionCandidateRecoveryV1(owner.scope, runId, operationId)
  if (!receipt) return undefined
  const { version: _version, kind: _kind, operationId: _operationId, ...output } = receipt
  return output
}

export async function restoreMcpMotionCandidate(owner: Owner, auth: McpAuthorization, args: Recover, operationId: string) {
  await previewMcpMotionRecoveredCandidate(owner, args)
  const assertCommitAuthority = (transaction: Transaction) => {
    guardMcpTransaction(auth, transaction)
    return assertWorkspaceCommitAuthority(auth, transaction)
  }
  await recoverMotionDramaCandidateV1(owner.scope, args.runId, args, { operationId, assertCommitAuthority })
  const outcome = await readMcpMotionCandidateRecovery(owner, args.runId, operationId)
  if (!outcome || outcome.candidateHash !== args.candidateHash) throw new ProjectCopyError('/source_07ca29a13c12feecc34891e4', 'The native candidate recovery receipt could not be verified.')
  return outcome
}

export async function generateMcpMotion(
  owner: Owner, auth: McpAuthorization, input: Generate, expectedReview: string,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>,
) {
  const active = await listMotionMaterialTasks(owner.scope)
  if (active.some(task => task.resuming || (!task.stoppedWaiting && ['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused'].includes(task.status)))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4674579170150bee56d89e59', 'Complete the existing native motion-drama task before sending another model request.'))
  }
  const ensureApprovedDispatch = async () => {
    const actual = await prepareMcpMotionGeneration(await readAuthorizedWorkspace(auth), input)
    if (actual.reviewHash !== expectedReview) throw new McpActionError('conflict', new ProjectCopyText('/source_f9ef1fb8644ae3901dc81f40', 'The selected episode, prompt or saved source changed after review.'))
    await assertMcpModelUnchanged(model)
    return actual.authorInstruction
  }
  const authorInstruction = await ensureApprovedDispatch()
  const result = await generateMotionDramaCandidateV1({ scope: owner.scope, stage: input.stage, episodeNumber: input.episodeNumber,
    authorInstruction, aiConfig: useAIConfigStore.getState().config, signal: auth.signal,
    onTaskCreated: ({ runId }) => onRunPrepared(runId), assertMayDispatch: async () => { await ensureApprovedDispatch() },
  })
  return readMcpMotionTask(owner, result.snapshot.run.id)
}

export async function recoverMcpMotionGeneration(owner: Owner, runId: number) {
  const result = await readMcpMotionTask(owner, runId)
  if (result.candidate && result.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result }
  if (result.status === 'failed') return { state: 'failed' as const, result }
  if (result.status === 'cancelled') return { state: 'cancelled' as const, result }
  return { state: 'needs_verification' as const, result }
}

export async function requireMcpMotionCandidate(owner: Owner, args: Pick<Candidate, 'runId' | 'candidateHash'>) {
  const detail = await nativeMotionTask(owner, args.runId)
  const candidate = detail.candidate
  if (!candidate) throw mcpUnavailable()
  if (candidate.candidateHash !== args.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_3b35f2d1fdc8ca2f5b4bba08', 'Read the native motion-drama candidate identity.'))
  return { ...detail, candidate }
}

async function readWorkingMotionDraft(owner: Owner, runId: number) {
  const text = await readMotionAuthorDraft(owner.scope, motionCandidateDraftKeyV1(runId))
  return text === null ? null : { text, draftHash: await hashCanonicalValue(text) }
}

export async function prepareMcpMotionCandidateRead(owner: Owner, args: Candidate) {
  if (args.includeWorkingDraft) await flushPendingEditsV1()
  const current = await requireMcpMotionCandidate(owner, args)
  const workingDraft = args.includeWorkingDraft && current.task.status === 'awaiting_confirmation' && !current.task.resuming
    ? await readWorkingMotionDraft(owner, args.runId) : null
  const reviewHash = await hashCanonicalValue({ candidateHash: current.candidate.candidateHash,
    lastSequence: current.task.lastSequence, draftHash: workingDraft?.draftHash })
  return { ...current, workingDraft, reviewHash }
}

export async function readMcpMotionResponse(owner: Owner, args: Response) {
  const { task, snapshot } = await nativeMotionTask(owner, args.runId)
  if (task.lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_299a620787e38433dac014b9', 'Read the current native run sequence before requesting its answer.'))
  const stepId = 'motion-drama:' + task.stage
  const ref = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'raw-response' && event.payload.stepId === stepId && event.payload.attempt === args.attempt)
  if (ref.length !== 1 || ref[0].type !== 'evidence.artifact.recorded') throw mcpUnavailable()
  const body = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: ref[0].payload.contentHash })
  const value: unknown = JSON.parse(body)
  if (!value || typeof value !== 'object' || !('raw' in value) || typeof value.raw !== 'string') throw mcpUnavailable()
  const outputHash = await hashCanonicalValue({ raw: value.raw })
  const event = snapshot.events.find(row => row.type === 'model.responded' && row.payload.stepId === stepId && row.payload.attempt === args.attempt)
  if (event?.type === 'model.responded' && event.payload.outputHash !== outputHash) throw mcpUnavailable()
  return { content: value.raw, outputHash, runId: args.runId, attempt: args.attempt, stage: task.stage, lastSequence: task.lastSequence }
}

export async function previewMcpMotionDecision(owner: Owner, input: Decide) {
  const freshAdoption = input.decision === 'adopt' && !input.recoverOperationId
  if (freshAdoption) await flushPendingEditsV1()
  const current = await requireMcpMotionCandidate(owner, input)
  const editsDraft = input.authorPayload !== undefined || input.workingDraftHash !== undefined
  if (input.decision === 'reject' && (editsDraft || input.recoverOperationId || input.allowReplaceDownstream !== undefined)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_0e0de59fccea6ca5a4d2eba3', 'Reject only the selected candidate and leave its saved draft intact.'))
  }
  if (input.recoverOperationId !== undefined) {
    if (current.decisionOperationId !== input.recoverOperationId) throw mcpUnavailable()
    if (editsDraft || input.allowReplaceDownstream !== undefined) throw new McpActionError('invalid_input', new ProjectCopyText('/source_050a89685453b9ec69418fb4', 'Recover using the original frozen author intent.'))
  } else if (!current.task.controlVerified || current.task.stoppedWaiting || current.task.status !== 'awaiting_confirmation' || current.task.candidateState === 'intent') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_7b0998c26bf60e98dbb8f311', 'The selected native candidate has advanced or requires recovery.'))
  }
  let replaceDownstream = false
  let workingDraft: Awaited<ReturnType<typeof readWorkingMotionDraft>> = null
  let payload: unknown = current.authorPayload ?? current.candidate.payload
  if (freshAdoption) {
    const { candidate } = current
    const studio = await loadMotionDramaStudioV1(owner.scope)
    if (studio.production.revision !== candidate.productionRevision || studio.adaptation.revision !== candidate.adaptationRevision
      || studio.production.currentEpisodeNumber !== candidate.episodeNumber || studio.adaptation.activeSourceManifestHash !== candidate.sourceManifestHash
      || studio.sourceFreshness.status !== 'unchanged') {
      throw new McpActionError('conflict', new ProjectCopyText('/source_36d97119231ce987abe3d5f7', 'The source or production changed since the selected candidate was generated.'))
    }
    replaceDownstream = motionDramaRebuildsDownstreamV1(studio, candidate.stage, candidate.episodeNumber)
    if (replaceDownstream && !input.allowReplaceDownstream) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_8a6f5588ac67c39552b638ba', 'Explicitly approve a downstream rebuild before asking the author to confirm this adoption.'))
    }
    workingDraft = await readWorkingMotionDraft(owner, input.runId)
    if (input.workingDraftHash !== undefined && input.authorPayload !== undefined) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_1fdfe4dd3fc841ae23584d7f', 'Choose one adoption source: the saved working draft or a JSON proposal.'))
    }
    if (input.workingDraftHash !== undefined && workingDraft?.draftHash !== input.workingDraftHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_e4df8e5a74331006c33dde3d', 'Read the current saved motion-drama candidate draft again.'))
    }
    const proposed = input.authorPayload ?? workingDraft?.text
    if (proposed !== undefined) {
      try { payload = parseMotionDramaCandidatePayloadV1(candidate.stage, JSON.parse(proposed)) }
      catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_34bb3b8366472501c340295e', 'Use valid JSON for the original motion-drama stage contract.')) }
      if (!editsDraft && canonicalStringify(payload) !== canonicalStringify(candidate.payload)) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_52921ec7aae12e2b7d5ebafb', 'Read and explicitly select the author’s saved working draft before adoption.'))
      }
    }
  }
  const reviewHash = await hashCanonicalValue({ candidateHash: current.candidate.candidateHash, lastSequence: current.task.lastSequence,
    operationId: input.recoverOperationId, decision: input.decision, payload, draftHash: workingDraft?.draftHash, replaceDownstream })
  return { current, payload, workingDraft, replaceDownstream, reviewHash }
}

export async function recoverMcpMotionDecision(owner: Owner, runId: number, operationId: string) {
  const detail = await nativeMotionTask(owner, runId)
  if (detail.metadata.status === 'completed' && detail.metadata.receiptHash && detail.decisionOperationId === operationId) {
    return { state: 'committed' as const, result: detail.metadata }
  }
  if (detail.metadata.status === 'cancelled' && detail.snapshot.events.some(event => event.type === 'run.cancelled'
    && event.payload.reason === 'author-rejected-motion-drama:' + operationId)) return { state: 'cancelled' as const, result: detail.metadata }
  return undefined
}

export async function decideMcpMotion(owner: Owner, auth: McpAuthorization, args: Decide, id: string, reviewHash: string) {
  const reviewed = await previewMcpMotionDecision(owner, args)
  const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_e6801dd39ce8e1e69468c33e', 'The selected motion-drama candidate or draft changed during author review.'))
  if (reviewed.reviewHash !== reviewHash) throw changed()
  const operationId = args.recoverOperationId ?? id
  const authority = { operationId, expectedLastSequence: reviewed.current.task.lastSequence,
    assertCommitAuthority: (transaction?: Transaction) => assertWorkspaceCommitAuthority(auth, transaction) }
  if (args.decision === 'adopt') {
    if (reviewed.replaceDownstream) await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_6c979f2c952411f9517f7760'),
      'manual', owner.project.workspaceUid, { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
    await adoptMotionDramaProfessionalCandidateV1({ scope: owner.scope, runId: args.runId, authorPayload: reviewed.payload,
      authority: { ...authority, ...(!args.recoverOperationId && {
        assertReviewedDraft: async (transaction: Transaction) => {
          const liveDraft = await readMotionAuthorDraft(owner.scope, motionCandidateDraftKeyV1(args.runId), transaction)
          if (liveDraft !== (reviewed.workingDraft?.text ?? null)) throw changed()
        },
      }) },
    })
  } else await rejectMotionDramaProfessionalCandidateV1(owner.scope, args.runId, { ...authority, candidateHash: args.candidateHash })
  const result = await recoverMcpMotionDecision(owner, args.runId, operationId)
  if (!result) throw new ProjectCopyError('/source_7562598ff1fe98cf23caf33a', 'The original native motion-drama candidate decision could not be verified.')
  return result
}

export async function prepareMcpMotionPack(owner: Owner, args: Compile) {
  const roots = await prepareMcpMotionEpisode(owner, args)
  if (args.providerProfileId !== undefined && (args.provider !== 'seedance'
    || !SEEDANCE_PROVIDER_PROFILE_IDS.some(id => id === args.providerProfileId))) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_4d58f39f22ea09c45f4881ce', 'Choose a Seedance profile from the current native motion-drama status.'))
  }
  const providerProfile = resolveMotionDramaProviderProfileV1(args.provider, args.providerProfileId)
  const studio = await loadMotionDramaStudioV1(owner.scope)
  const shots = studio.shots.filter(shot => shot.episodeNumber === args.episodeNumber)
  if (roots.production.revision !== studio.production.revision || studio.adaptation.revision !== roots.adaptation.revision
    || studio.sourceFreshness.status !== 'unchanged' || !shots.length
    || shots.some(shot => !shot.imagePrompt.trim() || !shot.videoPrompt.trim())) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4191a315d1809e60fbd990cb', 'Confirm the episode’s image and video prompts before compiling a native pack.'))
  }
  const review = { shots: shots.map(shot => shot.stableKey), manifestHash: roots.adaptation.activeSourceManifestHash, providerProfile }
  return { ...review, reviewHash: await hashCanonicalValue(review) }
}

export async function readMcpMotionPack(owner: Owner, args: Pack) {
  const roots = await motionRoot(owner)
  const pack = await db.motionDramaPromptPacks.get(args.packId)
  if (!pack || pack.adaptationProjectId !== roots.adaptation.id
    || !await assertRecordInScope(owner.scope, 'motionDramaPromptPacks', pack, { owner: 'work' })) throw mcpUnavailable()
  if (pack.contentHash !== args.contentHash) throw new McpActionError('conflict', new ProjectCopyText('/source_615548ac92139848d464f49c', 'Read the current native provider pack identity.'))
  const manifest = await verifyMotionDramaPromptPackV1(pack)
  const { contentHash, provider, version, episodeNumber, maturity, sourceRevision } = pack
  return { content: pack.manifestJson, metadata: { packId: args.packId, contentHash, provider, version, episodeNumber, maturity,
    sourceRevision, shots: manifest.shots.length, ...(manifest.version === 2 && { providerProfile: manifest.providerProfile }) } }
}

function readCurrentSeedancePack(owner: Owner, args: Pack, auth?: McpAuthorization) {
  return db.transaction('r', scopeTransactionTables(db.adaptationProjects, db.motionDramaProductions, db.motionDramaPromptPacks), async transaction => {
    const { adaptation, production } = await requireMotionDramaRootsV1(owner.scope, false, transaction)
    const pack = await db.motionDramaPromptPacks.get(args.packId)
    if (!pack || pack.adaptationProjectId !== adaptation.id
      || !await assertRecordInScope(owner.scope, 'motionDramaPromptPacks', pack, { owner: 'work' })) throw mcpUnavailable()
    const episode = production.currentEpisodeNumber
    if (pack.provider !== 'seedance' || pack.episodeNumber !== episode || pack.contentHash !== args.contentHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c62def645323c7baafacc1f0', 'Read the current episode’s native Seedance pack before copying a shot.'))
    }
    const packs = await db.motionDramaPromptPacks.where('adaptationProjectId').equals(adaptation.id).toArray()
    if (selectLatestMotionDramaPromptPacksV1(packs, episode).get('seedance')?.id !== pack.id) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_2004379a65d424d8f6a5fb23', 'The workbench shows a newer Seedance pack for this episode.'))
    }
    if (auth) await assertWorkspaceCommitAuthority(auth, transaction)
    return pack
  })
}

export async function prepareMcpMotionPackShotCopy(owner: Owner, args: CopyPackShot) {
  const pack = await readCurrentSeedancePack(owner, args)
  const manifest = await verifyMotionDramaPromptPackV1(pack)
  if (manifest.version !== 2) throw mcpUnavailable()
  const index = manifest.shots.findIndex(shot => shot.shotKey === args.shotKey)
  if (index === -1) throw mcpUnavailable()
  const shot = manifest.shots[index]
  const review = { packId: args.packId, contentHash: pack.contentHash, version: pack.version, episodeNumber: pack.episodeNumber,
    sourceRevision: pack.sourceRevision, shotKey: shot.shotKey, shotNumber: index + 1, providerProfile: manifest.providerProfile }
  return {
    review,
    file: new Blob([shot.providerPrompt], { type: 'text/plain' }),
    async assertCurrent(auth: McpAuthorization) {
      const current = await readCurrentSeedancePack(owner, args, auth)
      if (current.version !== pack.version || current.sourceRevision !== pack.sourceRevision || current.manifestJson !== pack.manifestJson) {
        throw new McpActionError('conflict', new ProjectCopyText('/source_5288b56ec2f62fce1b1e0261', 'The reviewed Seedance pack changed before copying the shot.'))
      }
    },
  }
}

export async function recoverMcpMotionPack(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const pack = proof?.receipt.motionDramaPack
  if (!proof || !pack) return undefined
  const result = await readMcpMotionPack(owner, pack)
  return { ...result.metadata, snapshotId: proof.snapshotId }
}

export async function compileMcpMotionPack(owner: Owner, auth: McpAuthorization, args: Compile, operationId: string, reviewHash: string) {
  const reviewed = await prepareMcpMotionPack(owner, args)
  if (reviewed.reviewHash !== reviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_b29193186071b7eabc3912d4', 'The selected native episode or provider profile changed during author review.'))
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_7ee6782417860940724fda84'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await compileMotionDramaPromptPackV1({ scope: owner.scope, episodeNumber: args.episodeNumber, provider: args.provider,
    providerProfileId: args.provider === 'seedance' ? reviewed.providerProfile.id : undefined,
    expectedProductionRevision: args.productionRevision,
    recordPack: pack => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 1, changeCount: 1, postStateHash: pack.contentHash,
      motionDramaPack: { packId: pack.id, episodeNumber: pack.episodeNumber, contentHash: pack.contentHash },
    }),
  })
  const result = await recoverMcpMotionPack(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_7e029ad0fa61c79743b7bd09', 'The native compiled motion-drama pack could not be verified.')
  return result
}

function motionReleaseInput(owner: Owner, args: ReleasePreview) {
  return { scope: owner.scope, episodeNumbers: args.episodeNumbers, providers: args.providers, tier: args.tier,
    label: args.label, expectedProductionRevision: args.productionRevision }
}

export async function previewMcpMotionRelease(owner: Owner, args: ReleasePreview) {
  const roots = await motionRoot(owner)
  const count = (roots.adaptation.targetSpec as MotionDramaTargetSpecV1).episodeCount
  if (args.episodeNumbers.some(episode => episode > count) || args.episodeNumbers.length !== new Set(args.episodeNumbers).size
    || args.providers.length !== new Set(args.providers).size) throw new McpActionError('invalid_input', new ProjectCopyText('/source_c4e618df0d398871d2018e5e', 'Choose distinct saved episodes and provider packs.'))
  if (roots.production.revision !== args.productionRevision) throw new McpActionError('conflict', new ProjectCopyText('/source_6edf75aeae1a748a276480f8', 'Read the current native motion-drama production revision first.'))
  return previewMotionDramaReleaseV1(motionReleaseInput(owner, args))
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_e0bb1f665b21bbcf58ebc944', 'The selected episodes, provider packs or references do not pass native release checks.')) })
}

export async function checkMcpMotionRelease(owner: Owner, args: Publish) {
  const draft = await previewMcpMotionRelease(owner, args)
  if (draft.previewHash !== args.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_384c35d0dae16388f52e46f8', 'Review the current motion-drama material release preview.'))
  return draft
}

export async function recoverMcpMotionRelease(owner: Owner, operationId: string) {
  await motionRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const release = proof?.receipt.motionDramaRelease
  if (!proof || !release) return undefined
  const row = (await listMotionDramaReleasesV1(owner.scope)).find(item => item.id === release.releaseId)
  if (!row || row.contentHash !== release.releaseHash || proof.receipt.postStateHash !== release.releaseHash) return undefined
  const manifest = await readMotionDramaReleaseManifestV1(owner.scope, release.releaseId)
  return { ...release, version: row.version, label: row.label, sourceRevision: row.sourceRevision, snapshotId: proof.snapshotId,
    tier: manifest.tier, episodes: manifest.releaseScope.episodeNumbers, providers: manifest.releaseScope.providers,
  }
}

export async function publishMcpMotion(owner: Owner, auth: McpAuthorization, args: Publish, operationId: string) {
  await checkMcpMotionRelease(owner, args)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_e6724bbc92f3787252f9af5b'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await publishMotionDramaReleaseV1({ ...motionReleaseInput(owner, args), expectedPreviewHash: args.previewHash,
    recordRelease: release => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 1, changeCount: 1, postStateHash: release.contentHash,
      motionDramaRelease: { releaseId: release.id, releaseHash: release.contentHash, previewHash: args.previewHash },
    }),
  })
  const result = await recoverMcpMotionRelease(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c1bf8bbe931fefbfc3b63425', 'The native motion-drama publication could not be verified.')
  return result
}
