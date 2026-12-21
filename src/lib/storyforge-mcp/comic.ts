import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import { getLang } from '../../i18n'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { listAdaptationAnalysisV1 } from '../adaptation/analysis'
import { inspectAdaptationFreshness } from '../adaptation/source-manifest'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { comicCandidateDraftKeyV1, readComicAuthorDraft, readComicCandidateDraftV1 } from '../comic/authoring'
import { adoptComicProfessionalCandidateV1, generateComicProfessionalCandidateV1, listComicProfessionalTasksV1,
  parseComicProfessionalPayloadV1, previewComicProfessionalGenerationV1, readComicCandidateRecoveryV1, readComicProfessionalTaskV1, recoverComicProfessionalCandidateV1,
  rejectComicProfessionalCandidateV1, stopWaitingComicProfessionalTaskV1,
} from '../comic/durable-production'
import { listComicProductionV1, requireComicProductionStartV1, startComicProductionV1 } from '../comic/production'
import { inspectComicQualityV1 } from '../comic/qa'
import { listComicReleasesV1, previewComicReleaseV1, publishComicReleaseV1, readComicReleaseManifestV1 } from '../comic/release'
import { listComicPages, listComicVisualSubjects } from '../comic/service'
import { db } from '../db/schema'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readMcpAdaptation, readMcpAdaptationRoot } from './adaptation'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { captureMcpCandidateDraft, guardMcpCandidateIntent, selectMcpCandidateEdit } from './candidate-draft'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { outlineMcpAuthority } from './outline'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_comic_generate']
type Candidate = McpToolArguments['storyforge_comic_candidate_read']
type Decide = McpToolArguments['storyforge_comic_candidate_decide']
type Response = McpToolArguments['storyforge_comic_response_read']
type Stop = McpToolArguments['storyforge_comic_task_stop_waiting']
type Recover = McpToolArguments['storyforge_comic_task_recover']
type Start = McpToolArguments['storyforge_comic_start']
type ReleasePreview = McpToolArguments['storyforge_comic_release_preview']
type Publish = McpToolArguments['storyforge_comic_release_publish']

async function comicRoot(owner: Owner) {
  const root = await readMcpAdaptationRoot(owner)
  if (root.medium !== 'comic') throw mcpUnavailable()
  return root
}

function taskMetadata(task: Awaited<ReturnType<typeof listComicProfessionalTasksV1>>[number]) {
  const { diagnostics, ...metadata } = task
  return { ...metadata, hasDiagnostics: diagnostics.length > 0 }
}

export async function readMcpComicStatus(owner: Owner) {
  const root = await comicRoot(owner)
  const [source, freshness, analysis, production, pages, subjects, tasks, releases] = await Promise.all([
    readMcpAdaptation(owner), inspectAdaptationFreshness(root.id),
    listAdaptationAnalysisV1({ scope: owner.scope, adaptationProjectId: root.id, manifestVersion: root.activeSourceManifestVersion }),
    listComicProductionV1(owner.scope), listComicPages(owner.scope), listComicVisualSubjects(owner.scope),
    listComicProfessionalTasksV1(owner.scope), listComicReleasesV1(owner.scope),
  ])
  if ((await comicRoot(owner)).revision !== root.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_989b78f8941034a5df38e32c', 'The comic changed during the native read.'))
  return { ...source, sourceFreshness: freshness.status, tasks: tasks.slice(0, 40).map(taskMetadata),
    releases: releases.map(release => ({ releaseId: release.id, version: release.version, label: release.label, releaseHash: release.contentHash })),
    counts: { facts: analysis.facts.filter(row => row.authorStatus === 'confirmed').length,
      causalEdges: analysis.edges.filter(row => row.authorStatus === 'confirmed').length,
      decisions: analysis.decisions.filter(row => row.authorStatus === 'confirmed').length,
      beats: production.scriptBeats.length, pagePlans: production.pagePlans.length, pages: pages.length, visualSubjects: subjects.length },
    pagePlans: production.pagePlans.map(row => ({ key: row.stableKey, revision: row.revision, pageNumber: row.pageNumber })),
    pages: pages.map(({ page, panels }) => ({ pageId: page.id, key: page.stableKey, revision: page.revision, status: page.status,
      panels: panels.map(panel => ({ panelId: panel.id, key: panel.stableKey, revision: panel.revision, status: panel.status,
        order: panel.order, selectedMediaAssetKey: panel.selectedMediaAssetKey, hasImagePrompt: Boolean(panel.visualPrompt),
        narrativeReviewRevision: panel.narrativeReviewRevision, visualReviewRevision: panel.visualReviewRevision })) })),
    issues: production.reviewIssues.map(row => ({ issueId: row.id, issueHash: hashCanonicalValueInTransactionV1(row),
      key: row.stableKey, category: row.category, pageKey: row.pageKey, panelKey: row.panelKey, status: row.status })),
  }
}

export async function prepareMcpComicQualityRead(owner: Owner, args: McpToolArguments['storyforge_comic_quality_read']) {
  const root = await comicRoot(owner)
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_14a4f3121f4a87cabaf5149d', 'Read the current comic revision before requesting the native quality report.'))
  }
  const report = await inspectComicQualityV1(owner.scope)
  const { checkedAt: _checkedAt, ...findings } = report
  if ((await comicRoot(owner)).revision !== root.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_b65818fce2db75c30f9e9b89', 'The comic changed during the native quality inspection.'))
  return { root, report, reviewHash: hashCanonicalValueInTransactionV1({ revision: root.revision, manifestHash: root.activeSourceManifestHash, findings }) }
}

export async function prepareMcpComicStart(owner: Owner, args: Start) {
  const root = await comicRoot(owner)
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash
    || root.status !== 'planning' || (await inspectAdaptationFreshness(root.id)).status !== 'unchanged') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_9996cdfdbf152c8b613cf52f', 'Confirm the current comic plan and frozen source before starting production.'))
  }
  return requireComicProductionStartV1({ scope: owner.scope, expectedAdaptationRevision: root.revision })
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_7b3622a848a4b805044325ac', 'Confirm the native comic page layouts and visual bible first.')) })
}

export async function recoverMcpComicStart(owner: Owner, operationId: string) {
  const root = await comicRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const started = proof?.receipt.comicStart
  if (!proof || !started || started.adaptationId !== root.id) return undefined
  return { ...started, snapshotId: proof.snapshotId, postStateHash: proof.receipt.postStateHash, status: 'producing' }
}

async function snapshotComicAction(owner: Owner, auth: McpAuthorization, label: string) {
  return useBackupStore.getState().createSnapshot(owner.scope.projectId, label, 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
}

export async function startMcpComic(owner: Owner, auth: McpAuthorization, args: Start, operationId: string) {
  const { root } = await prepareMcpComicStart(owner, args)
  const snapshotId = await snapshotComicAction(owner, auth, getProjectCopy().text('/source_e1e1b3ad7e533e0cfd0e04d1'))
  await startComicProductionV1({ scope: owner.scope, expectedAdaptationRevision: root.revision, recordStart: async actual => {
    if (actual.id !== root.id || actual.status !== 'producing' || actual.activeSourceManifestHash !== args.manifestHash
      || actual.revision !== root.revision + 1) throw new ProjectCopyError('/source_2c492f51e3f2a8fb56636454', 'The native comic production transition could not be verified.')
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 1, changeCount: 1, postStateHash: await Dexie.waitFor(hashCanonicalValue(actual)),
      comicStart: { adaptationId: actual.id, revision: actual.revision, manifestHash: actual.activeSourceManifestHash },
    })
  } })
  const result = await recoverMcpComicStart(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_14121d3c7677a693f3e8086d', 'The native comic start could not be verified.')
  return result
}

function nativeReleaseInput(owner: Owner, args: ReleasePreview) {
  return { scope: owner.scope, expectedAdaptationRevision: args.adaptationRevision, tier: args.tier, label: args.label }
}

export async function previewMcpComicRelease(owner: Owner, args: ReleasePreview) {
  const root = await comicRoot(owner)
  if (root.revision !== args.adaptationRevision || root.status === 'complete') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_8f995dd6586c221109f94b56', 'The current editable native comic revision is required for publication.'))
  }
  const tasks = await listComicProfessionalTasksV1(owner.scope)
  if (tasks.some(task => task.resuming || (!task.stoppedWaiting && ['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused', 'recovering'].includes(task.status)))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_36241d6c26bde91fbcc03d1f', 'Resolve the open native comic task before reviewing publication.'))
  }
  return previewComicReleaseV1(nativeReleaseInput(owner, args))
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_088c799085b667557706d618', 'The requested comic tier has unmet native acceptance requirements or stale source.')) })
}

export async function checkMcpComicRelease(owner: Owner, args: Publish) {
  const draft = await previewMcpComicRelease(owner, args)
  if (draft.previewHash !== args.previewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_cb2bab77cd5f83b29a25a9f2', 'Review the current native comic publication preview.'))
  return draft
}

export async function recoverMcpComicRelease(owner: Owner, operationId: string) {
  await comicRoot(owner)
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const issued = proof?.receipt.comicRelease
  if (!proof || !issued) return undefined
  const row = await db.creationReleases.get(issued.releaseId)
  if (!row || row.workId !== owner.scope.workId || row.productKind !== 'comic' || row.contentHash !== issued.releaseHash) return undefined
  const manifest = await readComicReleaseManifestV1(owner.scope, issued.releaseId)
  return { ...issued, label: row.label, version: row.version, tier: manifest.tier, pageCount: manifest.pages.length,
    snapshotId: proof.snapshotId, sourceManifestHash: manifest.adaptation.sourceManifestHash }
}

export async function publishMcpComic(owner: Owner, auth: McpAuthorization, args: Publish, operationId: string) {
  await checkMcpComicRelease(owner, args)
  const snapshotId = await snapshotComicAction(owner, auth, getProjectCopy().text('/source_4e63deb0b6e6fe75483054b4'))
  await publishComicReleaseV1({ ...nativeReleaseInput(owner, args), expectedPreviewHash: args.previewHash,
    recordPublication: release => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 1, changeCount: 1, postStateHash: release.contentHash,
      comicRelease: { releaseId: release.id, releaseHash: release.contentHash, previewHash: args.previewHash },
    }),
  })
  const result = await recoverMcpComicRelease(owner, operationId)
  if (!result || result.snapshotId !== snapshotId) throw new ProjectCopyError('/source_603b8476625f5303169bbe7b', 'The published native comic release could not be verified.')
  return result
}

export async function prepareMcpComicGeneration(owner: Owner, args: Generate) {
  const root = await comicRoot(owner)
  if (root.revision !== args.adaptationRevision || root.activeSourceManifestHash !== args.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1613e65de74168a2fdaefd87', 'Read the current comic revision and frozen source before generating.'))
  }
  const native = await previewComicProfessionalGenerationV1({ ...args, scope: owner.scope, adaptationProjectId: root.id })
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_4c34704a4ee6d0f14089422d', 'The native comic stage prerequisites or exact selected targets are unavailable.')) })
  if (native.root.revision !== root.revision || native.root.activeSourceManifestHash !== args.manifestHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2c4c705d0bc9933930320d02', 'The comic source changed while reviewing the action.'))
  }
  return { readbackHash: native.stamp, adaptationProjectId: root.id,
    sourceUnits: native.sourceUnitKeys.map(key => ({ key, label: key })),
    targets: [...native.targetPageKeys, ...native.targetPanelKeys, ...native.targetIssueKeys] }
}

async function comicTask(owner: Owner, runId: number) {
  const root = await comicRoot(owner)
  const detail = await readComicProfessionalTaskV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const candidate = detail.candidate
  if (!detail.task.stage || (candidate && candidate.adaptationProjectId !== root.id)) throw mcpUnavailable()
  return { ...detail, metadata: { ...taskMetadata(detail.task), runId, receiptHash: detail.snapshot.projection.terminalReceiptHash ?? null,
    candidate: candidate ? { candidateHash: candidate.candidateHash, contextManifestHash: candidate.contextManifestHash,
      manifestHash: candidate.sourceManifestHash, adaptationRevision: candidate.adaptationRevision,
      sourceUnitKeys: candidate.sourceUnitKeys, targetPageKeys: candidate.targetPageKeys, targetPanelKeys: candidate.targetPanelKeys,
      targetIssueKeys: candidate.targetIssueKeys } : null } }
}

export async function readMcpComicTask(owner: Owner, runId: number) {
  return (await comicTask(owner, runId)).metadata
}

export async function previewMcpComicStop(owner: Owner, args: Stop) {
  const task = await readMcpComicTask(owner, args.runId)
  if (!task.canStopWaiting || task.generation !== args.generation || task.lastSequence !== args.lastSequence) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f4a9b19e45706b368631cf0c', 'The native comic task advanced or cannot stop waiting. Read its current sequence.'))
  }
  return task
}

export async function recoverMcpComicStop(owner: Owner, runId: number, operationId: string) {
  const current = await comicTask(owner, runId)
  return current.metadata.stoppedWaiting && current.stopWaitingOperationId === operationId ? current.metadata : undefined
}

export async function stopMcpComicTask(owner: Owner, auth: McpAuthorization, args: Stop, operationId: string) {
  await previewMcpComicStop(owner, args)
  await stopWaitingComicProfessionalTaskV1(owner.scope, args.runId, args, getLang(), { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const outcome = await recoverMcpComicStop(owner, args.runId, operationId)
  if (!outcome) throw new ProjectCopyError('/source_2a1f7d141a84a71315b4e27c', 'The native comic decision to stop waiting could not be verified.')
  return outcome
}

export async function previewMcpComicCandidateRecovery(owner: Owner, args: Recover) {
  const { task, candidate } = await comicTask(owner, args.runId)
  if (!task.canRecoverCandidate || task.generation !== args.generation || task.lastSequence !== args.lastSequence
    || candidate?.candidateHash !== args.candidateHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_86c4377cf23150536a944c72', 'Read the native comic checkpoint, candidate and current sequence before restoring it.'))
  }
  return candidate
}

export async function readMcpComicCandidateRecovery(owner: Owner, runId: number, operationId: string) {
  await comicRoot(owner)
  const receipt = await readComicCandidateRecoveryV1(owner.scope, runId, operationId)
  if (!receipt) return undefined
  const { version: _version, kind: _kind, operationId: _operationId, ...output } = receipt
  return output
}

export async function restoreMcpComicCandidate(owner: Owner, auth: McpAuthorization, args: Recover, operationId: string) {
  await previewMcpComicCandidateRecovery(owner, args)
  const { assertCommitAuthority } = outlineMcpAuthority(auth)
  await recoverComicProfessionalCandidateV1(owner.scope, args.runId, args, { operationId, assertCommitAuthority })
  const outcome = await readMcpComicCandidateRecovery(owner, args.runId, operationId)
  if (!outcome || outcome.candidateHash !== args.candidateHash) throw new ProjectCopyError('/source_ef7606d695538b15cc920ac0', 'The restored comic candidate could not be verified.')
  return outcome
}

export async function generateMcpComic(
  owner: Owner, auth: McpAuthorization, args: Generate, expectedHash: string,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunPrepared: (runId: number) => Promise<void>,
) {
  const tasks = await listComicProfessionalTasksV1(owner.scope)
  if (tasks.some(task => task.resuming || (!task.stoppedWaiting && ['planned', 'running', 'awaiting_confirmation', 'verifying', 'paused', 'recovering'].includes(task.status)))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a53a485d5d54272a8207b223', 'Resolve the open native comic task before sending another model request.'))
  }
  const confirmDispatch = async () => {
    const selection = await prepareMcpComicGeneration(await readAuthorizedWorkspace(auth), args)
    if (selection.readbackHash !== expectedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_c8afd8ca7fa44b02d4f354bc', 'The approved comic source or selected targets changed.'))
    await assertMcpModelUnchanged(model)
    return selection.adaptationProjectId
  }
  const adaptationProjectId = await confirmDispatch()
  const result = await generateComicProfessionalCandidateV1({ ...args, scope: owner.scope, adaptationProjectId,
    aiConfig: useAIConfigStore.getState().config, signal: auth.signal,
    onTaskCreated: ({ runId }) => onRunPrepared(runId), assertMayDispatch: async () => { await confirmDispatch() },
  })
  return readMcpComicTask(owner, result.snapshot.run.id)
}

export async function recoverMcpComicGeneration(owner: Owner, runId: number) {
  const result = await readMcpComicTask(owner, runId)
  if (result.candidate && result.status === 'awaiting_confirmation') return { state: 'candidate_ready' as const, result }
  if (result.status === 'failed') return { state: 'failed' as const, result }
  if (result.status === 'cancelled') return { state: 'cancelled' as const, result }
  return { state: 'needs_verification' as const, result }
}

export async function requireMcpComicCandidate(owner: Owner, args: Pick<Candidate, 'runId' | 'candidateHash'>) {
  const detail = await comicTask(owner, args.runId)
  if (!detail.candidate) throw mcpUnavailable()
  if (detail.candidate.candidateHash !== args.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_479f787812e837954fa5ffd7', 'Read the current native comic candidate identity.'))
  return { ...detail, candidate: detail.candidate }
}

export async function prepareMcpComicCandidateRead(owner: Owner, args: Candidate) {
  if (args.includeWorkingDraft) await flushPendingEditsV1()
  const current = await requireMcpComicCandidate(owner, args)
  const workingDraft = args.includeWorkingDraft && current.task.status === 'awaiting_confirmation' && !current.task.resuming
    ? await captureMcpCandidateDraft(() => readComicAuthorDraft(owner.scope, comicCandidateDraftKeyV1(args.runId))) : null
  const reviewHash = await hashCanonicalValue({ candidateHash: current.candidate.candidateHash, authorPayload: current.authorPayload,
    draftHash: workingDraft?.draftHash })
  return { ...current, workingDraft, reviewHash }
}

export async function readMcpComicResponse(owner: Owner, args: Response) {
  const { task, snapshot } = await comicTask(owner, args.runId)
  if (task.lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_18a0347bd3ca23d45fc611f6', 'Read the current native comic run sequence.'))
  const stepId = 'comic-professional:' + task.stage
  const refs = snapshot.events.filter(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    && event.payload.stepId === stepId && event.payload.attempt === args.attempt)
  if (refs.length !== 1 || refs[0].type !== 'evidence.artifact.recorded') throw mcpUnavailable()
  const body = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: refs[0].payload.contentHash })
  const value: unknown = JSON.parse(body)
  if (!value || typeof value !== 'object' || !('raw' in value) || typeof value.raw !== 'string') throw mcpUnavailable()
  const outputHash = await hashCanonicalValue({ raw: value.raw })
  const response = snapshot.events.find(event => event.type === 'model.responded' && event.payload.stepId === stepId && event.payload.attempt === args.attempt)
  if (response?.type === 'model.responded' && response.payload.outputHash !== outputHash) throw mcpUnavailable()
  return { content: value.raw, outputHash, runId: args.runId, attempt: args.attempt, stage: task.stage, lastSequence: task.lastSequence }
}

export async function previewMcpComicDecision(owner: Owner, args: Decide) {
  const adoptNew = args.decision === 'adopt' && !args.recoverOperationId
  if (adoptNew) await flushPendingEditsV1()
  const current = await requireMcpComicCandidate(owner, args)
  const editsDraft = args.authorPayload !== undefined || args.workingDraftHash !== undefined
  if (args.decision === 'reject' && (editsDraft || args.allowReplaceDownstream !== undefined || args.recoverOperationId)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_b050221603213687748657b1', 'Reject the selected candidate and preserve its saved draft.'))
  }
  if (args.recoverOperationId) {
    if (current.decisionOperationId !== args.recoverOperationId) throw mcpUnavailable()
    if (editsDraft || args.allowReplaceDownstream !== undefined) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_5cac8544ae640021812f0a55', 'Recovery reuses the original frozen author intent.'))
    }
  } else if (!current.task.controlVerified || current.task.status !== 'awaiting_confirmation' || current.task.candidateState === 'intent') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_1db8f1618d84270c0982f4f6', 'The native candidate advanced or requires recovery.'))
  }
  if (adoptNew) {
    const root = await comicRoot(owner)
    if (root.revision !== current.candidate.adaptationRevision || root.activeSourceManifestHash !== current.candidate.sourceManifestHash
      || (await inspectAdaptationFreshness(root.id)).status !== 'unchanged') {
      throw new McpActionError('conflict', new ProjectCopyText('/source_716ce38019eb7049855e9ad0', 'The saved comic or source changed since this candidate was generated.'))
    }
  }
  if (args.allowReplaceDownstream && !['script-adaptation', 'page-rhythm', 'panel-plan', 'visual-bible'].includes(current.candidate.stage)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_ffbb4e837011dfb48642f4d8', 'This native stage has no downstream replacement option.'))
  }
  const draftKey = comicCandidateDraftKeyV1(args.runId)
  const workingDraft = adoptNew ? await captureMcpCandidateDraft(() => readComicAuthorDraft(owner.scope, draftKey)) : null
  const payload = adoptNew ? selectMcpCandidateEdit({
    ...args, original: current.candidate.payload, workingDraft, decode: readComicCandidateDraftV1,
    validate: value => parseComicProfessionalPayloadV1(current.candidate.stage, value),
  }) : current.authorPayload ?? current.candidate.payload
  const visualInspection = adoptNew && current.candidate.stage === 'visual-continuity-review'
  const reviewHash = await hashCanonicalValue({ candidateHash: current.candidate.candidateHash, lastSequence: current.task.lastSequence,
    decision: args.decision, resume: args.recoverOperationId, replaceDownstream: args.allowReplaceDownstream, visualInspection, payload, draftHash: workingDraft?.draftHash })
  return { current, payload, visualInspection, draftKey, workingDraft, reviewHash }
}

export async function recoverMcpComicDecision(owner: Owner, runId: number, operationId: string) {
  const detail = await comicTask(owner, runId)
  if (detail.metadata.status === 'completed' && detail.metadata.receiptHash && detail.decisionOperationId === operationId) {
    return { state: 'committed' as const, result: detail.metadata }
  }
  if (detail.metadata.status === 'cancelled' && detail.snapshot.events.some(event => event.type === 'run.cancelled'
    && event.payload.reason === 'author-rejected-comic:' + operationId)) {
    return { state: 'cancelled' as const, result: detail.metadata }
  }
  return undefined
}

export async function decideMcpComic(owner: Owner, auth: McpAuthorization, args: Decide, id: string, visualInspectionConfirmed: boolean, approvedHash: string) {
  const reviewed = await previewMcpComicDecision(owner, args)
  if (reviewed.reviewHash !== approvedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_5cf75669814fab8500e0ead6', 'The native comic candidate or working draft changed during approval.'))
  if (reviewed.visualInspection && !visualInspectionConfirmed) throw new McpActionError('invalid_input', new ProjectCopyText('/source_88e4d6d28b115e00c98f8ceb', 'The author must confirm that they inspected the original comic art.'))
  const operationId = args.recoverOperationId ?? id
  const authority = { operationId, expectedLastSequence: reviewed.current.task.lastSequence,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) }
  if (args.decision === 'adopt' && args.allowReplaceDownstream && !args.recoverOperationId) {
    await snapshotComicAction(owner, auth, getProjectCopy().text('/source_03dfa606e35910836bce2242'))
  }
  if (args.decision === 'adopt') {
    const checkpoint = args.recoverOperationId ? undefined : guardMcpCandidateIntent(auth, reviewed.workingDraft?.text ?? null,
      transaction => readComicAuthorDraft(owner.scope, reviewed.draftKey, transaction), db.adaptationProjects)
    await adoptComicProfessionalCandidateV1({ scope: owner.scope, runId: args.runId, authorPayload: reviewed.payload,
      allowReplaceDownstream: args.allowReplaceDownstream, authorVisualInspectionConfirmed: reviewed.visualInspection && visualInspectionConfirmed,
      authority: { ...authority, checkpoint } })
  } else await rejectComicProfessionalCandidateV1(owner.scope, args.runId, { ...authority, candidateHash: args.candidateHash })
  const result = await recoverMcpComicDecision(owner, args.runId, operationId)
  if (!result) throw new ProjectCopyError('/source_728759ebb79d933585e0b0a6', 'The native comic author decision could not be verified.')
  return result
}
