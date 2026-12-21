import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import Dexie from 'dexie'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { listAdaptationAnalysisV1 } from '../adaptation/analysis'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { readScreenplayAuthorDraft, readScreenplayCandidateDraftV1, screenplayCandidateDraftKeyV1 } from '../screenplay/author-drafts'
import {
  adoptScreenplayProfessionalCandidateV1, closeScreenplayTaskV1, generateScreenplayProfessionalCandidateV1, listScreenplayTasksV1,
  parseScreenplayProfessionalPayloadV1, previewScreenplayProfessionalSelectionV1, readScreenplayProfessionalRunV1, readScreenplayProfessionalTaskV1,
  rejectScreenplayProfessionalCandidateWithAuthorityV1,
} from '../screenplay/durable-production'
import { inspectScreenplayCompletionV1, listScreenplayProductionV1, startScreenplayProductionV1 } from '../screenplay/production'
import { listScreenplayReleasesV1, previewScreenplayReleaseV1, publishScreenplayReleaseV1, readScreenplayReleaseManifestV1 } from '../screenplay/release'
import { listScreenplayScenes, updateScreenplayScene } from '../screenplay/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAdaptation, readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { captureMcpCandidateDraft, guardMcpCandidateIntent, selectMcpCandidateEdit } from './candidate-draft'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { outlineMcpAuthority } from './outline'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_screenplay_generate']
type Start = McpToolArguments['storyforge_screenplay_start']
type SceneRevision = Pick<McpToolArguments['storyforge_screenplay_scene_read'], 'sceneId' | 'revision'>
type SceneStatus = McpToolArguments['storyforge_screenplay_scene_status']
type ReleasePreview = McpToolArguments['storyforge_screenplay_release_preview']
type Publish = McpToolArguments['storyforge_screenplay_release_publish']
type CandidateReference = Pick<McpToolArguments['storyforge_screenplay_candidate_read'], 'runId' | 'candidateHash'>
type ReadCandidate = McpToolArguments['storyforge_screenplay_candidate_read']
type Decide = McpToolArguments['storyforge_screenplay_candidate_decide']
type Close = McpToolArguments['storyforge_screenplay_task_close']
const closeFingerprint = (operationId: string) => hashCanonicalValueInTransactionV1({ screenplayTaskClose: operationId })

async function screenplayRoot(owner: Owner) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'screenplay') throw mcpUnavailable()
  return root
}

export async function readMcpScreenplayStatus(owner: Owner) {
  const root = await screenplayRoot(owner)
  const [source, production, scenes, tasks, completion, freshness, analysis] = await Promise.all([
    readMcpAdaptation(owner), listScreenplayProductionV1(owner.scope), listScreenplayScenes(owner.scope), listScreenplayTasksV1(owner.scope),
    inspectScreenplayCompletionV1(owner.scope), inspectAdaptationFreshness(root.id),
    listAdaptationAnalysisV1({ scope: owner.scope, adaptationProjectId: root.id, manifestVersion: root.activeSourceManifestVersion }),
  ])
  if ((await screenplayRoot(owner)).revision !== root.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_fd4bfc88b3c332ce04b95b3b', 'The screenplay changed while reading its workflow.'))
  return { ...source, sourceFreshness: freshness.status, tasks, completion,
    sceneCards: production.sceneCards.map(row => ({ key: row.stableKey, episode: row.episodeNumber })),
    scenes: scenes.map(row => ({ key: row.stableKey, sceneId: row.id, revision: row.revision, status: row.status,
      groundingReviewRevision: row.groundingReviewRevision, dramaturgyReviewRevision: row.dramaturgyReviewRevision })),
    issues: production.reviewIssues.map(row => ({ issueId: row.id, issueHash: hashCanonicalValueInTransactionV1(row),
      key: row.stableKey, category: row.category, scene: row.sceneKey, status: row.status })),
    counts: { facts: analysis.facts.filter(row => row.authorStatus === 'confirmed').length,
      causalEdges: analysis.edges.filter(row => row.authorStatus === 'confirmed').length,
      decisions: analysis.decisions.filter(row => row.authorStatus === 'confirmed').length,
      beats: production.beats.length, sceneCards: production.sceneCards.length, issues: production.reviewIssues.length },
  }
}

export async function prepareMcpScreenplayStart(owner: Owner, args: Start) {
  const root = await screenplayRoot(owner)
  const production = await listScreenplayProductionV1(owner.scope)
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash
    || root.status !== 'planning' || !production.beats.length || !production.sceneCards.length
    || (await inspectAdaptationFreshness(root.id)).status !== 'unchanged') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_67398438ec6dcd20fc69ec44', 'Confirm the current screenplay plan and scene cards before starting production.'))
  }
  return { root, targets: production.sceneCards.map(row => row.stableKey) }
}

export async function recoverMcpScreenplayStart(owner: Owner, operationId: string) {
  const root = await screenplayRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const started = proof?.receipt.screenplayStart
  if (!proof || !started || started.adaptationId !== root.id) return undefined
  return { ...started, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash, state: 'producing' }
}

export async function startMcpScreenplay(owner: Owner, auth: McpAuthorization, args: Start, operationId: string) {
  await prepareMcpScreenplayStart(owner, args)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_0c5cda7f91aaa6acb6f78f43'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await assertWorkspaceCommitAuthority(auth)
  const { root } = await prepareMcpScreenplayStart(owner, args)
  await startScreenplayProductionV1({ scope: owner.scope, expectedAdaptationRevision: root.revision,
    recordStart: async actual => {
      if (actual.id !== root.id || actual.status !== 'producing' || actual.revision !== root.revision + 1) throw new ProjectCopyError('/source_0a99940112fd1d32d0697989', 'The native production transition could not be verified.')
      await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: 1, changeCount: 1, postStateHash: await Dexie.waitFor(hashCanonicalValue(actual)),
        screenplayStart: { adaptationId: actual.id, revision: actual.revision, manifestHash: actual.activeSourceManifestHash },
      })
    },
  })
  const result = await recoverMcpScreenplayStart(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_4a3eab2781c068d23125eb97', 'The native screenplay start could not be verified.')
  return result
}

export async function requireMcpScreenplayScene(owner: Owner, args: SceneRevision) {
  await screenplayRoot(owner)
  const scene = (await listScreenplayScenes(owner.scope)).find(row => row.id === args.sceneId)
  if (!scene) throw mcpUnavailable()
  if (scene.revision !== args.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_40aee89ef5513bee3927e033', 'Read the current screenplay scene revision before continuing.'))
  return scene
}

export async function previewMcpScreenplaySceneStatus(owner: Owner, args: SceneStatus) {
  const scene = await requireMcpScreenplayScene(owner, args)
  if (scene.status === args.status || (scene.status === 'locked' && args.status !== 'draft')) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_0a540b7c190667ecbc1327d5', 'Choose a different allowed native scene status. The locked scene may only be unlocked.'))
  }
  return scene
}

export async function recoverMcpScreenplaySceneStatus(owner: Owner, operationId: string) {
  await screenplayRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const scene = proof?.receipt.screenplaySceneStatus
  return proof && scene ? { scene, postStateHash: proof.receipt.postStateHash, snapshotId: proof.snapshotId } : undefined
}

export async function updateMcpScreenplaySceneStatus(owner: Owner, auth: McpAuthorization, args: SceneStatus, operationId: string) {
  await previewMcpScreenplaySceneStatus(owner, args)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_f48b9b494d1794743b9b3a9a'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await updateScreenplayScene({ scope: owner.scope, sceneId: args.sceneId, expectedRevision: args.revision, patch: { status: args.status },
    recordUpdate: actual => {
      if (actual.id !== args.sceneId || actual.status !== args.status || actual.revision !== args.revision + 1) {
        throw new ProjectCopyError('/source_c66b17851b94c43bbde563ef', 'The confirmed screenplay scene status did not persist.')
      }
      return Dexie.waitFor(hashCanonicalValue(actual)).then(postStateHash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
        operationId, changedRecords: 1, changeCount: 1, postStateHash,
        screenplaySceneStatus: { sceneId: args.sceneId, revision: actual.revision, status: args.status },
      }))
    },
  })
  const stored = await recoverMcpScreenplaySceneStatus(owner, operationId)
  if (!stored || stored.snapshotId !== snapshotId) throw new ProjectCopyError('/source_c7870f6fd553acf609d9d541', 'The native screenplay scene update could not be verified.')
  return stored
}

export async function previewMcpScreenplayRelease(owner: Owner, args: ReleasePreview) {
  const root = await screenplayRoot(owner)
  if (root.revision !== args.adaptationRevision || root.status === 'complete') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_dce8fd0b4ff121e7319e4c64', 'Read the current unpublished screenplay revision before continuing.'))
  }
  if (!(await inspectScreenplayCompletionV1(owner.scope)).ready || (await listScreenplayTasksV1(owner.scope)).length) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_c72bfcca23fad4500ec2e7fe', 'The screenplay has unfinished reviews, scene work or native tasks.'))
  }
  return previewScreenplayReleaseV1({ scope: owner.scope, expectedAdaptationRevision: root.revision, label: args.label })
}

export async function checkMcpScreenplayRelease(owner: Owner, args: Publish) {
  const draft = await previewMcpScreenplayRelease(owner, args)
  if (draft.previewHash !== args.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_28e8f3baa59ab183dc39b4d7', 'Review the current screenplay release preview.'))
  return draft
}

export async function recoverMcpScreenplayRelease(owner: Owner, operationId: string) {
  await screenplayRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const published = proof?.receipt.screenplayRelease
  if (!proof || !published) return undefined
  const row = (await listScreenplayReleasesV1(owner.scope)).find(item => item.id === published.releaseId)
  if (!row || row.contentHash !== published.releaseHash || proof.receipt.postStateHash !== published.releaseHash) return undefined
  const manifest = await readScreenplayReleaseManifestV1(owner.scope, published.releaseId)
  return { ...published, snapshotId: proof.snapshotId, version: row.version, label: row.label, sourceRevision: row.sourceRevision,
    sourceManifestHash: manifest.adaptation.sourceManifestHash, sceneCount: manifest.scenes.length,
  }
}

export async function publishMcpScreenplay(owner: Owner, auth: McpAuthorization, args: Publish, operationId: string) {
  await checkMcpScreenplayRelease(owner, args)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_5dcd9768f595d63670e8490f'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await publishScreenplayReleaseV1({ scope: owner.scope, expectedAdaptationRevision: args.adaptationRevision, label: args.label,
    expectedPreviewHash: args.previewHash,
    recordRelease: released => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 1, changeCount: 1, postStateHash: released.contentHash,
      screenplayRelease: { releaseId: released.id, releaseHash: released.contentHash, previewHash: args.previewHash },
    }),
  })
  const published = await recoverMcpScreenplayRelease(owner, operationId)
  if (!published || published.snapshotId !== snapshotId) throw new ProjectCopyError('/source_4ea9e9ed8467e0a5167c3bf8', 'The native screenplay publication could not be verified.')
  return published
}

export async function prepareMcpScreenplayGeneration(owner: Owner, input: Generate) {
  const root = await screenplayRoot(owner)
  if (root.revision !== input.adaptationRevision || root.activeSourceManifestHash !== input.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_87ac1d6bb8ab0edef525c9bf', 'Read the current screenplay revision and frozen source before generating.'))
  }
  const selections = [input.sourceUnitKeys, input.targetSceneKeys, input.targetIssueKeys]
  if (selections.some(keys => keys && keys.length !== new Set(keys).size)) throw new McpActionError('invalid_input', new ProjectCopyText('/source_71e8b141809917ef7b31d042', 'Select each target or source key once.'))
  const { requestKey: _requestKey, adaptationRevision: _revision, manifestHash: _manifestHash, ...selection } = input
  const { selected } = await previewScreenplayProfessionalSelectionV1({ ...selection, scope: owner.scope, adaptationProjectId: root.id })
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_a408b36f7c2c7dcdb2a4e3cf', 'The current screenplay source, selected items or native stage prerequisites are unavailable.')) })
  if (selected.root.revision !== input.adaptationRevision || selected.root.activeSourceManifestHash !== input.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_3fe777cf4983822b39ff2f20', 'The source changed while preparing the screenplay stage.'))
  }
  const reviewHash = await hashCanonicalValue({ selected, input })
  return { reviewHash, root, selection, review: { stage: selection.stage, instruction: selection.authorInstruction,
    sourceUnits: selected.sourceUnits.map(({ sourceUnitKey, label }) => ({ key: sourceUnitKey, label })),
    targets: [...(input.targetSceneKeys ?? []), ...(input.targetIssueKeys ?? [])], manifestHash: input.manifestHash,
  } }
}

function describeRun(current: Awaited<ReturnType<typeof readScreenplayProfessionalRunV1>>) {
  const { candidate, snapshot, intent } = current
  return { runId: snapshot.run.id, runState: snapshot.projection.state, lastSequence: snapshot.projection.lastSequence,
    stage: candidate.stage, candidateHash: candidate.candidateHash, revision: candidate.adaptationRevision,
    sourceManifestHash: candidate.sourceManifestHash, sourceUnitKeys: candidate.sourceUnitKeys,
    targetSceneKeys: candidate.targetSceneKeys, targetIssueKeys: candidate.targetIssueKeys, contextManifestHash: candidate.contextManifestHash,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null, hasAdoptionIntent: !!intent,
  }
}

async function nativeScreenplayRun(owner: Owner, runId: number) {
  const root = await screenplayRoot(owner)
  const native = await readScreenplayProfessionalRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (native.candidate.adaptationProjectId !== root.id) throw mcpUnavailable()
  return { ...native, metadata: describeRun(native) }
}

export async function readMcpScreenplayCandidate(owner: Owner, runId: number) {
  return (await nativeScreenplayRun(owner, runId)).metadata
}

async function screenplayTask(owner: Owner, runId: number) {
  const root = await screenplayRoot(owner)
  const task = await readScreenplayProfessionalTaskV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (task.candidate && task.candidate.adaptationProjectId !== root.id) throw mcpUnavailable()
  const { snapshot, stage, candidate, intent, hasAdoptionIntent, closeBlocker } = task
  const { generation, lastSequence, state } = snapshot.projection
  return { ...task, metadata: { runId, stage, generation, lastSequence, runState: state, canClose: !closeBlocker,
    hasAdoptionIntent, recoveryOperationId: intent?.operationId ?? null, candidateHash: candidate?.candidateHash ?? null,
  } }
}

export async function readMcpScreenplayTask(owner: Owner, runId: number) {
  return (await screenplayTask(owner, runId)).metadata
}

export async function previewMcpScreenplayTaskClose(owner: Owner, input: Close) {
  const { metadata, closeBlocker } = await screenplayTask(owner, input.runId)
  if (metadata.generation !== input.generation || metadata.lastSequence !== input.lastSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_9f43f6d1d1f6ffd3e247f4d5', 'Read the current generation and sequence of this native screenplay task.'))
  }
  if (closeBlocker) throw new McpActionError('conflict', closeBlocker)
  return metadata
}

export async function recoverMcpScreenplayTaskClose(owner: Owner, runId: number, operationId: string) {
  const { snapshot, metadata } = await screenplayTask(owner, runId)
  const fingerprint = closeFingerprint(operationId)
  if (snapshot.projection.state === 'cancelled' && snapshot.events.some(event => event.type === 'run.cancelled'
    && event.payload.operationFingerprint === fingerprint)) return metadata
}

export async function closeMcpScreenplayTask(owner: Owner, auth: McpAuthorization, input: Close, operationId: string) {
  await previewMcpScreenplayTaskClose(owner, input)
  const fingerprint = closeFingerprint(operationId)
  const { assertCommitAuthority } = outlineMcpAuthority(auth, fingerprint)
  await closeScreenplayTaskV1(owner.scope, input.runId, { generation: input.generation, lastSequence: input.lastSequence,
    operationFingerprint: fingerprint, assertCommitAuthority })
  const result = await recoverMcpScreenplayTaskClose(owner, input.runId, operationId)
  if (!result) throw new ProjectCopyError('/source_f5924c0e7948ee5e5f209c8c', 'The original screenplay task closure could not be verified.')
  return result
}

export async function requireMcpScreenplayCandidate(owner: Owner, args: CandidateReference) {
  const current = await nativeScreenplayRun(owner, args.runId)
  if (current.metadata.candidateHash !== args.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_fc62de5979c3c32330b1cc7a', 'The screenplay candidate identity changed.'))
  return current
}

export async function generateMcpScreenplay(
  owner: Owner, auth: McpAuthorization, input: Generate, reviewHash: string,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, stop: AbortSignal, onRunPrepared: (runId: number) => Promise<void>,
): Promise<McpResult> {
  const signal = AbortSignal.any([auth.signal, stop])
  const assertMayDispatch = async () => {
    signal.throwIfAborted()
    const actual = await prepareMcpScreenplayGeneration(await readAuthorizedWorkspace(auth), input)
    if (actual.reviewHash !== reviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_150e96cc080ba1a4e5141dd5', 'The approved screenplay source or targets changed.'))
    await assertMcpModelUnchanged(model)
    signal.throwIfAborted()
  }
  let runId: number | undefined
  try {
    signal.throwIfAborted()
    if ((await listScreenplayTasksV1(owner.scope)).length) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_6041d4dda1fc05496985a298', 'Resolve the existing native screenplay task before starting another model request.'))
    }
    const prepared = await prepareMcpScreenplayGeneration(owner, input)
    await assertMayDispatch()
    const result = await generateScreenplayProfessionalCandidateV1({
      scope: owner.scope, adaptationProjectId: prepared.root.id, ...prepared.selection, aiConfig: useAIConfigStore.getState().config,
      signal, authority: { assertMayDispatch, onRunPrepared: id => {
        runId = id
        return onRunPrepared(id)
      } },
    })
    return { state: 'candidate_ready', result: await readMcpScreenplayCandidate(owner, result.snapshot.run.id) }
  } catch (error) {
    if (!stop.aborted || auth.signal.aborted) throw error
    const currentOwner = await readAuthorizedWorkspace(auth)
    if (runId === undefined) return { state: 'cancelled', result: { runId: null } }
    const current = await recoverMcpScreenplayGeneration(currentOwner, runId)
    if (current) return current
    throw error
  }
}

export async function recoverMcpScreenplayGeneration(owner: Owner, runId: number) {
  await screenplayRoot(owner)
  const run = await readAgentRunV1(owner.scope, runId)
  if (!run.contract.executionBindings?.some(binding => binding.stepId.startsWith('screenplay-professional:'))) throw mcpUnavailable()
  if (run.projection.state === 'awaiting_confirmation') {
    return { state: 'candidate_ready' as const, result: await readMcpScreenplayCandidate(owner, runId) }
  }
  if (['failed', 'paused', 'cancelled'].includes(run.projection.state)) {
    return { state: run.projection.state === 'failed' ? 'failed' as const : run.projection.state === 'cancelled' ? 'cancelled' as const : 'needs_verification' as const,
      result: { runId, runState: run.projection.state, lastSequence: run.projection.lastSequence } }
  }
  return undefined
}

export async function prepareMcpScreenplayCandidateRead(owner: Owner, args: ReadCandidate) {
  if (args.format === 'working-draft') await flushPendingEditsV1()
  const current = await requireMcpScreenplayCandidate(owner, args)
  const draftKey = screenplayCandidateDraftKeyV1(current.candidate)
  const workingDraft = args.format === 'working-draft' && !current.intent && current.metadata.runState === 'awaiting_confirmation'
    ? await captureMcpCandidateDraft(() => readScreenplayAuthorDraft(owner.scope, draftKey)) : null
  if ((args.format === 'working-draft' && !workingDraft) || (args.format === 'frozen-author-payload' && !current.intent)) throw mcpUnavailable()
  const reviewHash = await hashCanonicalValue({ format: args.format, candidateHash: current.candidate.candidateHash,
    draftHash: workingDraft?.draftHash, intentHash: args.format === 'frozen-author-payload' ? current.intent?.intentHash : undefined })
  return { ...current, workingDraft, reviewHash }
}

export async function discloseMcpScreenplayCandidate(owner: Owner, args: ReadCandidate, approvedHash: string) {
  const { candidate, metadata, snapshot, workingDraft, intent, reviewHash } = await prepareMcpScreenplayCandidateRead(owner, args)
  if (reviewHash !== approvedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_eae5473ad7730de609270e1a', 'The native screenplay candidate or working draft changed during disclosure.'))
  if (args.format === 'working-draft' && workingDraft) {
    return { metadata: { ...metadata, workingDraftHash: workingDraft.draftHash },
      blob: new Blob([workingDraft.text], { type: 'application/json' }) }
  }
  if (args.format === 'frozen-author-payload' && intent) {
    return { metadata: { ...metadata, authorPayloadHash: intent.authorPayloadHash },
      blob: new Blob([JSON.stringify(intent.authorPayload)], { type: 'application/json' }) }
  }
  if (args.format === 'candidate') return { metadata, blob: new Blob([JSON.stringify(candidate)], { type: 'application/json' }) }
  const stepId = 'screenplay-professional:' + candidate.stage
  const modelResult = snapshot.events.find(event => event.type === 'model.responded' && event.payload.stepId === stepId
    && event.payload.outputHash === candidate.modelOutputHash)
  if (!modelResult || modelResult.type !== 'model.responded') throw mcpUnavailable()
  const refs = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    && event.payload.stepId === stepId && event.payload.attempt === modelResult.payload.attempt)
  const ref = refs[0]
  if (refs.length !== 1 || ref.type !== 'evidence.artifact.recorded') throw mcpUnavailable()
  const body = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: ref.payload.contentHash })
  const value: unknown = JSON.parse(body)
  if (!value || typeof value !== 'object' || !('raw' in value) || typeof value.raw !== 'string'
    || await hashCanonicalValue({ raw: value.raw }) !== candidate.modelOutputHash) throw mcpUnavailable()
  return { metadata, blob: new Blob([value.raw], { type: 'text/plain;charset=utf-8' }) }
}

export async function previewMcpScreenplayDecision(owner: Owner, args: Decide) {
  const adoptNew = args.decision === 'adopt' && !args.recoverOperationId
  if (adoptNew) await flushPendingEditsV1()
  const current = await requireMcpScreenplayCandidate(owner, args)
  const editsDraft = args.authorPayload !== undefined || args.workingDraftHash !== undefined
  if (args.decision === 'reject' && (editsDraft || args.recoverOperationId || args.allowReplaceDownstream !== undefined)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_b050221603213687748657b1', 'Reject the selected candidate and preserve its saved draft.'))
  }
  if (args.recoverOperationId !== undefined) {
    if (current.intent?.operationId !== args.recoverOperationId) throw mcpUnavailable()
    if (editsDraft || args.allowReplaceDownstream !== undefined) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_4e9745217862bdf6fe9db1d8', 'Resume the original exact intent without supplying new content or permission.'))
    }
  } else if (current.intent || current.metadata.runState !== 'awaiting_confirmation') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_99d3a83aa3adf59a0780c894', 'This native candidate already has a decision or a resumable author intent.'))
  }
  if (adoptNew) {
    const root = await screenplayRoot(owner)
    if (root.revision !== current.candidate.adaptationRevision || root.activeSourceManifestHash !== current.candidate.sourceManifestHash
      || (await inspectAdaptationFreshness(root.id)).status !== 'unchanged') {
      throw new McpActionError('conflict', new ProjectCopyText('/source_53e992f86a2dd79de4d7b43b', 'The source or screenplay revision has changed since this candidate was generated.'))
    }
  }
  const draftKey = screenplayCandidateDraftKeyV1(current.candidate)
  const workingDraft = adoptNew ? await captureMcpCandidateDraft(() => readScreenplayAuthorDraft(owner.scope, draftKey)) : null
  const payload = adoptNew ? selectMcpCandidateEdit({
    ...args, original: current.candidate.payload, workingDraft, decode: readScreenplayCandidateDraftV1,
    validate: value => parseScreenplayProfessionalPayloadV1(current.candidate.stage, value),
  }) : current.intent?.authorPayload ?? current.candidate.payload
  const replaceDownstream = current.intent?.allowReplaceDownstream ?? args.allowReplaceDownstream ?? false
  const reviewHash = await hashCanonicalValue({ candidateHash: current.candidate.candidateHash, lastSequence: current.snapshot.projection.lastSequence,
    decision: args.decision, resume: args.recoverOperationId, replaceDownstream, payload, draftHash: workingDraft?.draftHash })
  return { current, payload, replaceDownstream, draftKey, workingDraft, reviewHash }
}

export async function recoverMcpScreenplayDecision(owner: Owner, runId: number, operationId: string) {
  const current = await nativeScreenplayRun(owner, runId)
  if (current.metadata.runState === 'completed' && current.metadata.receiptHash && current.intent?.operationId === operationId) {
    return { state: 'committed' as const, result: { ...current.metadata, authorPayloadHash: current.intent.authorPayloadHash } }
  }
  if (current.metadata.runState === 'cancelled' && current.snapshot.events.some(event => event.type === 'run.cancelled'
    && event.payload.reason === 'author-rejected-screenplay:' + operationId)) return { state: 'cancelled' as const, result: current.metadata }
  return undefined
}

export async function decideMcpScreenplay(owner: Owner, auth: McpAuthorization, args: Decide, id: string, approvedHash: string) {
  const reviewed = await previewMcpScreenplayDecision(owner, args)
  if (reviewed.reviewHash !== approvedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_25ea9eb6a9ceb07b5e4e550a', 'The native screenplay candidate or working draft changed during approval.'))
  const operationId = args.recoverOperationId ?? id
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const expectedLastSequence = reviewed.current.snapshot.projection.lastSequence
  if (args.decision === 'reject') await rejectScreenplayProfessionalCandidateWithAuthorityV1({
    scope: owner.scope, runId: args.runId, candidateHash: args.candidateHash, operationId, assertCommitAuthority, expectedLastSequence,
  })
  else {
    const checkpoint = args.recoverOperationId ? undefined : guardMcpCandidateIntent(auth, reviewed.workingDraft?.text ?? null,
      transaction => readScreenplayAuthorDraft(owner.scope, reviewed.draftKey, transaction))
    await adoptScreenplayProfessionalCandidateV1({ scope: owner.scope, runId: args.runId, authorPayload: reviewed.payload,
      allowReplaceDownstream: reviewed.replaceDownstream, authority: { operationId, assertCommitAuthority, expectedLastSequence, checkpoint } })
  }
  const result = await recoverMcpScreenplayDecision(owner, args.runId, operationId)
  if (!result) throw new ProjectCopyError('/source_7072471e9d1a7bce97725560', 'The native screenplay outcome could not be read back.')
  return result
}
