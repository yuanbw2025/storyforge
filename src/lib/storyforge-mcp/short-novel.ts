import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import {
  adoptShortNovelCandidateV1, closeShortNovelTaskV1, generateShortNovelCandidateV1, listShortNovelTasksV1, parseShortNovelCandidateAuthorPayloadV1, readPendingShortNovelCandidateV1,
  readShortNovelCandidateByRunV1, readShortNovelDecisionEvidenceV1, readShortNovelRunSourceV1,
  readShortNovelTaskV1, rejectShortNovelCandidateV1, resumeShortNovelAdoptionV1, shortNovelModelCategoryV1,
  ShortNovelRunConflictError, type ShortNovelStructuredCandidateV1,
} from '../agent/run/short-novel-durable'
import { parseShortNovelWorkbenchDraftV1, readShortAuthorDraft, shortNovelAuthorDraftKeyV1, shortNovelCandidateDraftKeyV1,
  shortNovelGenerationInstructionV1, shortNovelGenerationWorkbenchStageV1, shortNovelInitialWorkbenchTextV1,
} from '../short-novel/author-drafts'
import {
  buildShortNovelManuscriptSnapshotV1, inspectShortNovelCompletionV1, listShortNovelReleasesV1, publishShortNovelReleaseV1,
  readShortNovelProductionV1, shortNovelPlanHashV1, ShortNovelCandidateConflictError, ShortNovelPublicationConflictError,
} from '../short-novel/service'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { outlineMcpAuthority } from './outline'
import type { McpReceipt, McpResult } from './receipts'

export function assertShortNovel(owner: WorkspaceOwnershipResolution) {
  if (owner.project.workspacePurpose !== 'independent-work' || owner.work.kind !== 'novel' || owner.work.novelProfile !== 'short') {
    throw mcpUnavailable()
  }
}

const shortNovelCandidateViews = {
  brief: 'intent', 'story-design': 'story', 'scene-plan': 'chapters', 'chapter-draft': 'editor',
  'continuity-review': 'review', 'targeted-rewrite': 'editor',
} as const

export function shortNovelPath(owner: WorkspaceOwnershipResolution, kind: keyof typeof shortNovelCandidateViews) {
  return '/short/' + shortNovelCandidateViews[kind] + '?project=' + owner.scope.projectId
}

function candidateMetadata(owner: WorkspaceOwnershipResolution, run: AgentRunSnapshotV1, candidate: ShortNovelStructuredCandidateV1) {
  return {
    runId: run.run.id, stage: candidate.artifactKind, candidateHash: candidate.candidateHash,
    productionRevision: candidate.productionRevision, manuscriptHash: candidate.manuscriptHash, payloadHash: candidate.payloadHash,
    contextManifestHash: candidate.contextManifestHash, chapterKey: candidate.chapterKey, issueKey: candidate.issueKey,
    path: shortNovelPath(owner, candidate.artifactKind),
  }
}

export function shortNovelSourceHash(production: { revision: number }, manuscriptHash: string) {
  return hashCanonicalValueInTransactionV1({ productionRevision: production.revision, manuscriptHash })
}

export async function readMcpShortNovelStatus(owner: WorkspaceOwnershipResolution) {
  assertShortNovel(owner)
  const [production, manuscript, pending, tasks] = await Promise.all([
    readShortNovelProductionV1(owner.scope), buildShortNovelManuscriptSnapshotV1(owner.scope),
    readPendingShortNovelCandidateV1({ scope: owner.scope, repairCheckpoint: false }), listShortNovelTasksV1(owner.scope),
  ])
  if (!production) throw mcpUnavailable()
  const current = await readShortNovelProductionV1(owner.scope)
  if (current?.revision !== production.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_5cb45feb2dff8728b9d6012c', 'The short novel changed during the status read.'))
  return {
    phase: production.phase, productionRevision: production.revision, sourceHash: shortNovelSourceHash(production, manuscript.manuscriptHash),
    manuscriptHash: manuscript.manuscriptHash, briefConfirmed: Boolean(production.briefConfirmedAt),
    designConfirmed: Boolean(production.designConfirmedAt),
    planConfirmed: Boolean(production.planConfirmedHash && production.planConfirmedHash === await shortNovelPlanHashV1(production, manuscript)),
    chapters: manuscript.chapters.map(({ stableKey, title, wordCount }) => ({ chapterKey: stableKey, title, wordCount })),
    issues: production.latestReview?.issues.map(({ stableKey, severity, category, status, chapterKeys }) =>
      ({ issueKey: stableKey, severity, category, status, chapterKeys })) ?? [],
    pendingCandidate: pending ? candidateMetadata(owner, pending.snapshot, pending.candidate) : null,
    tasks: tasks.slice(0, 20).map(task => ({ runId: task.id, state: task.status, canResumeAdoption: task.canResumeAdoption })),
  }
}

type GenerateShortNovel = McpToolArguments['storyforge_short_novel_candidate_generate']
type ReadCandidate = McpToolArguments['storyforge_short_novel_candidate_read']
type AdoptCandidate = McpToolArguments['storyforge_short_novel_candidate_adopt']
type RejectCandidate = McpToolArguments['storyforge_short_novel_candidate_reject']
type ShortNovelCandidate = Pick<ReadCandidate, 'runId' | 'candidateHash'>
type ChangeTask = McpToolArguments['storyforge_short_novel_task_change']

const operationFingerprint = (operationId: string) => hashCanonicalValueInTransactionV1({ shortNovelOperation: operationId })

async function readWorkbenchGenerationInput(owner: WorkspaceOwnershipResolution, stage: GenerateShortNovel['stage'],
  draftKey: string, initialText: string) {
  const saved = await readShortAuthorDraft(owner.scope, draftKey, true)
  try {
    const draft = saved ? parseShortNovelWorkbenchDraftV1(saved) : { text: initialText, instruction: '' }
    return shortNovelGenerationInstructionV1(stage, draft.instruction, draft.text)
  } catch {
    throw new McpActionError('conflict', new ProjectCopyText('/source_dae7f12d085d99f5af70a936', 'Read the current short-novel workbench draft in StoryForge before generating.'))
  }
}

export async function checkMcpShortNovelGeneration(owner: WorkspaceOwnershipResolution, input: GenerateShortNovel) {
  assertShortNovel(owner)
  if (Boolean(input.chapterKey) !== ['chapter-draft', 'targeted-rewrite'].includes(input.stage)
    || Boolean(input.issueKey) !== (input.stage === 'targeted-rewrite')) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_18a0f613df5ff8d07be569ac', 'Supply a chapter key for chapter drafting or rewriting, and an issue key for rewriting.'))
  }
  const { production, manuscript } = await readShortNovelRunSourceV1({
    ...input, scope: owner.scope, artifactKind: input.stage, existingOnly: true,
  }).catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_d9e43accc1f8697822553e47', 'Review this stage’s prerequisites and target in StoryForge.')) })
  const currentSourceHash = shortNovelSourceHash(production, manuscript.manuscriptHash)
  if (currentSourceHash !== input.sourceHash || production.phase === 'complete') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_8dd2e0a42fc734d9906f17ed', 'Read the current short novel state before requesting generation.'))
  }
  if ((await listShortNovelTasksV1(owner.scope)).length) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_5d972964d750216a0e837380', 'Review the existing short-novel candidate or run before starting another.'))
  }
  const workbenchStage = shortNovelGenerationWorkbenchStageV1[input.stage]
  const draftKey = shortNovelAuthorDraftKeyV1(workbenchStage, production.revision)
  const initialText = shortNovelInitialWorkbenchTextV1(workbenchStage, production, manuscript)
  const workbenchInput = await readWorkbenchGenerationInput(owner, input.stage, draftKey, initialText)
  return {
    productionRevision: production.revision, manuscriptHash: manuscript.manuscriptHash, draftKey, initialText, workbenchInput,
    category: shortNovelModelCategoryV1(input.stage), path: shortNovelPath(owner, input.stage),
    chapterTitle: manuscript.chapters.find(chapter => chapter.stableKey === input.chapterKey)?.title,
  }
}

export async function generateMcpShortNovel(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: GenerateShortNovel,
  approvedWorkbenchInput: string, model: Awaited<ReturnType<typeof captureMcpModel>> | undefined,
  stop: AbortSignal, onRunCreated: (runId: number) => Promise<void>,
): Promise<McpResult> {
  const signal = AbortSignal.any([auth.signal, stop])
  const assertReviewedInput = (current: string) => {
    if (current !== approvedWorkbenchInput) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_c871770fcc091214e377313d', 'The short-novel workbench draft changed. Review it again before generating.'))
    }
  }
  let runId: number | undefined
  try {
    signal.throwIfAborted()
    const source = await checkMcpShortNovelGeneration(owner, input)
    assertReviewedInput(source.workbenchInput)
    const { snapshot, candidate } = await generateShortNovelCandidateV1({
      scope: owner.scope, artifactKind: input.stage, chapterKey: input.chapterKey, issueKey: input.issueKey,
      authorInstruction: [approvedWorkbenchInput, input.authorInstruction].filter(Boolean).join('\n\n'),
      aiConfig: useAIConfigStore.getState().config, signal,
      authority: {
        productionRevision: source.productionRevision, manuscriptHash: source.manuscriptHash,
        onRunCreated: id => { runId = id; return onRunCreated(id) },
        assertMayRequestModel: async () => {
          signal.throwIfAborted()
          await flushPendingEditsV1()
          const currentOwner = await readAuthorizedWorkspace(auth)
          assertReviewedInput(await readWorkbenchGenerationInput(currentOwner, input.stage, source.draftKey, source.initialText))
          await assertMcpModelUnchanged(model)
          signal.throwIfAborted()
        },
      },
    })
    return { state: 'candidate_ready', result: candidateMetadata(owner, snapshot, candidate) }
  } catch (error) {
    if (stop.aborted && !auth.signal.aborted) {
      const currentOwner = await readAuthorizedWorkspace(auth)
      if (runId === undefined) return { state: 'cancelled', result: { runId: null } }
      const status = await readMcpShortNovelGeneration(currentOwner, runId)
      if (status) return status
    }
    if (error instanceof ShortNovelRunConflictError) throw new McpActionError('conflict', error.message)
    throw error
  }
}

export async function checkMcpShortNovelCandidate(owner: WorkspaceOwnershipResolution, input: ShortNovelCandidate) {
  assertShortNovel(owner)
  const pending = await readShortNovelCandidateByRunV1(owner.scope, input.runId).catch(() => { throw mcpUnavailable() })
  if (!pending) throw mcpUnavailable()
  if (pending.candidate.candidateHash !== input.candidateHash) throw new McpActionError('conflict', new ProjectCopyText('/source_bc1a0e84ba70e65ed6d3b50d', 'Read the exact pending candidate again.'))
  return { ...pending, metadata: candidateMetadata(owner, pending.snapshot, pending.candidate) }
}

async function readWorkingCandidateDraft(owner: WorkspaceOwnershipResolution, candidate: ShortNovelStructuredCandidateV1) {
  const key = shortNovelCandidateDraftKeyV1(candidate)
  const text = await readShortAuthorDraft(owner.scope, key, true)
  return text === null ? null : { text, draftHash: hashCanonicalValueInTransactionV1(text) }
}

export async function prepareMcpShortNovelCandidateRead(owner: WorkspaceOwnershipResolution, input: ReadCandidate) {
  const pending = await checkMcpShortNovelCandidate(owner, input)
  const workingDraft = input.includeWorkingDraft ? await readWorkingCandidateDraft(owner, pending.candidate) : null
  return { ...pending, workingDraft, reviewHash: hashCanonicalValueInTransactionV1({
    candidateHash: pending.candidate.candidateHash, included: input.includeWorkingDraft === true, draftHash: workingDraft?.draftHash,
  }) }
}

export async function checkMcpShortNovelAdoption(owner: WorkspaceOwnershipResolution, input: AdoptCandidate) {
  const pending = await checkMcpShortNovelCandidate(owner, input)
  const [production, manuscript] = await Promise.all([
    readShortNovelProductionV1(owner.scope), buildShortNovelManuscriptSnapshotV1(owner.scope),
  ])
  if (production?.revision !== pending.candidate.productionRevision || production.phase === 'complete'
    || manuscript.manuscriptHash !== pending.candidate.manuscriptHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_eb95c9713257421f7d90f324', 'The short novel changed. Review the pending candidate in StoryForge.'))
  }
  const workingDraft = await readWorkingCandidateDraft(owner, pending.candidate)
  const original = pending.candidate.payload
  const edit = input.edit
  let value: unknown = original
  if (edit?.source === 'proposal') value = edit.value
  else if (edit?.source === 'workbench') {
    if (workingDraft?.draftHash !== edit.draftHash) throw new McpActionError('conflict', new ProjectCopyText('/source_fce97a106cca30994ef598e1', 'Read the current saved candidate draft again.'))
    try { value = JSON.parse(workingDraft.text) }
    catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_7cff628aa7ecf2b51f2faff5', 'Complete the JSON in the saved candidate draft before adoption.')) }
  } else if (workingDraft) {
    try { value = JSON.parse(workingDraft.text) } catch { value = null }
    if (canonicalStringify(value) !== canonicalStringify(original)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_ab80e7a00c1f920acf9e6935', 'The author edited this candidate. Review the edited draft in the short-novel workbench.'))
    }
  }
  let authorPayload
  try { authorPayload = parseShortNovelCandidateAuthorPayloadV1(pending.candidate, value, manuscript) }
  catch (error) { throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_7d3d281ba4dbee1ab2f71f0a', 'The submitted author edit is invalid.')) }
  const authorPayloadHash = hashCanonicalValueInTransactionV1(authorPayload)
  const reviewHash = hashCanonicalValueInTransactionV1({ candidateHash: pending.candidate.candidateHash, authorPayloadHash,
    sequence: pending.snapshot.projection.lastSequence, draftHash: workingDraft?.draftHash,
  })
  return { ...pending, authorPayload, workingDraft, reviewHash }
}

type DecisionEvidence = NonNullable<Awaited<ReturnType<typeof readShortNovelDecisionEvidenceV1>>>

function committedAdoption(owner: WorkspaceOwnershipResolution, evidence: DecisionEvidence): McpResult | undefined {
  const { snapshot, candidate, authorPayloadHash, adoptedState } = evidence
  const receiptHash = snapshot.projection.terminalReceiptHash
  if (snapshot.projection.state !== 'completed' || evidence.confirmation !== 'adopt' || !receiptHash || !adoptedState) return undefined
  return { state: 'committed', result: { ...candidateMetadata(owner, snapshot, candidate), nativeState: snapshot.projection.state,
    receiptHash, authorPayloadHash, ...adoptedState } }
}

export async function decideMcpShortNovelCandidate(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, request: { decision: 'adopt'; input: AdoptCandidate; reviewHash?: string }
    | { decision: 'reject'; input: RejectCandidate }, operationId: string,
): Promise<McpResult> {
  const { input } = request
  const target = {
    scope: owner.scope, runId: input.runId, expectedCandidateHash: input.candidateHash,
    ...outlineMcpAuthority(auth, operationFingerprint(operationId)),
  }
  try {
    if (request.decision === 'reject') {
      const pending = await checkMcpShortNovelCandidate(owner, input)
      const confirmed = await rejectShortNovelCandidateV1({ ...target, expectedLastSequence: pending.snapshot.projection.lastSequence })
      return { state: 'cancelled', result: { ...pending.metadata, nativeState: confirmed.projection.state } }
    }
    const pending = await checkMcpShortNovelAdoption(owner, request.input)
    const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_a972128359868db885fd02b3', 'The short-novel candidate or author draft changed during approval.'))
    if (pending.reviewHash !== request.reviewHash) throw changed()
    const adopted = await adoptShortNovelCandidateV1({
      ...target, authorPayload: pending.authorPayload, expectedLastSequence: pending.snapshot.projection.lastSequence,
      assertAuthorDraftUnchanged: async () => {
        const draft = await readWorkingCandidateDraft(owner, pending.candidate)
        if (draft?.draftHash !== pending.workingDraft?.draftHash) throw changed()
      },
    })
    const actual = await readShortNovelDecisionEvidenceV1(owner.scope, adopted.snapshot.run.id)
    const result = actual && committedAdoption(owner, actual)
    if (!result) throw new ProjectCopyError('/source_84a2bdfd7c99087d8c5a8ff3', 'The adopted short-novel state could not be verified.')
    return result
  } catch (error) {
    if (error instanceof ShortNovelRunConflictError || error instanceof ShortNovelCandidateConflictError) {
      throw new McpActionError('conflict', error.message)
    }
    throw error
  }
}

async function requireMcpShortNovelTask(owner: WorkspaceOwnershipResolution, runId: number) {
  assertShortNovel(owner)
  return readShortNovelTaskV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
}

function describeShortNovelTask(owner: WorkspaceOwnershipResolution, task: Awaited<ReturnType<typeof requireMcpShortNovelTask>>) {
  return { runId: task.snapshot.run.id, stage: task.stage, path: shortNovelPath(owner, task.stage),
    nativeState: task.snapshot.projection.state, lastSequence: task.snapshot.projection.lastSequence,
    canClose: !task.closeBlocker, canResumeAdoption: task.canResumeAdoption,
    candidateHash: task.candidate?.candidateHash, authorPayloadHash: task.intent?.authorPayloadHash,
    receiptHash: task.snapshot.projection.terminalReceiptHash ?? null,
  }
}

export async function readMcpShortNovelTask(owner: WorkspaceOwnershipResolution, runId: number) {
  const task = await requireMcpShortNovelTask(owner, runId)
  return describeShortNovelTask(owner, task)
}

export async function prepareMcpShortNovelTaskChange(owner: WorkspaceOwnershipResolution, args: ChangeTask) {
  const task = await requireMcpShortNovelTask(owner, args.runId)
  if (task.snapshot.projection.lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_721f3f249636aa30240cb8cb', 'Read the current sequence of this native task.'))
  if (args.action === 'close' && task.closeBlocker) throw new McpActionError('conflict', task.closeBlocker)
  if (args.action === 'resume-adoption' && !task.canResumeAdoption) throw new McpActionError('conflict', new ProjectCopyText('/source_7300472bc3918794c19436d7', 'This task has no resumable author adoption.'))
  return { ...describeShortNovelTask(owner, task), authorPayload: args.action === 'resume-adoption' ? task.intent?.authorPayload : undefined,
    reviewHash: hashCanonicalValueInTransactionV1({ sequence: args.expectedLastSequence, action: args.action, intentHash: task.intent?.intentHash }),
  }
}

export async function recoverMcpShortNovelTaskChange(owner: WorkspaceOwnershipResolution, runId: number, operationId: string): Promise<McpResult | undefined> {
  const task = await requireMcpShortNovelTask(owner, runId)
  const fingerprint = operationFingerprint(operationId)
  if (task.snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.operationFingerprint === fingerprint)) {
    return { state: 'cancelled', result: describeShortNovelTask(owner, task) }
  }
  if (task.snapshot.events.some(event => event.type === 'verification.accepted' && event.payload.operationFingerprint === fingerprint)) {
    const evidence = await readShortNovelDecisionEvidenceV1(owner.scope, runId)
    if (evidence) return committedAdoption(owner, evidence)
  }
}

export async function changeMcpShortNovelTask(owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: ChangeTask,
  operationId: string, reviewHash: string | undefined): Promise<McpResult> {
  const current = await prepareMcpShortNovelTaskChange(owner, args)
  if (current.reviewHash !== reviewHash) throw new McpActionError('conflict', new ProjectCopyText('/source_8f4f7238b38f581377a39440', 'The native adoption or task changed during approval.'))
  const authority = { ...outlineMcpAuthority(auth, operationFingerprint(operationId)), expectedLastSequence: args.expectedLastSequence }
  try {
    if (args.action === 'close') await closeShortNovelTaskV1(owner.scope, args.runId, authority)
    else await resumeShortNovelAdoptionV1(owner.scope, args.runId, authority)
  } catch (error) {
    if (error instanceof ShortNovelRunConflictError || error instanceof ShortNovelCandidateConflictError) throw new McpActionError('conflict', error.message)
    throw error
  }
  const result = await recoverMcpShortNovelTaskChange(owner, args.runId, operationId)
  if (!result) throw new ProjectCopyError('/source_69e9460c5525064ea33c61f1', 'The short-novel task result could not be verified.')
  return result
}

export async function readMcpShortNovelGeneration(owner: WorkspaceOwnershipResolution, runId: number): Promise<McpResult | undefined> {
  assertShortNovel(owner)
  const run = await readAgentRunV1(owner.scope, runId).catch(() => undefined)
  if (!run || !run.contract.executionBindings?.some(binding => binding.stepId.startsWith('short:'))) return undefined
  const state = run.projection.state
  const info = { runId, nativeState: state, receiptHash: run.projection.terminalReceiptHash ?? null }
  if (state === 'cancelled' || state === 'failed') return { state, result: info }
  if (state === 'completed' && info.receiptHash) return { state: 'committed', result: info }
  const pending = await readShortNovelCandidateByRunV1(owner.scope, runId).catch(() => null)
  if (pending) return { state: 'candidate_ready', result: candidateMetadata(owner, pending.snapshot, pending.candidate) }
  return { state: 'needs_verification', result: info, message: 'Review the existing short-novel run in StoryForge before retrying.' }
}

export async function recoverMcpShortNovelDecision(
  owner: WorkspaceOwnershipResolution, row: McpReceipt & { nativeRunId: number },
): Promise<McpResult | undefined> {
  assertShortNovel(owner)
  const evidence = await readShortNovelDecisionEvidenceV1(owner.scope, row.nativeRunId).catch(() => null)
  if (!evidence) return undefined
  const { snapshot, candidate, confirmation, authorPayloadHash, intent } = evidence
  const fingerprint = operationFingerprint(row.id)
  const isOriginalInput = () => hashCanonicalValueInTransactionV1({ requestKey: row.requestKey, runId: row.nativeRunId, candidateHash: candidate.candidateHash }) === row.inputHash
  const nativeState = snapshot.projection.state
  const result = { ...candidateMetadata(owner, snapshot, candidate), nativeState }
  if (row.name === 'storyforge_short_novel_candidate_reject' && nativeState === 'cancelled' && confirmation === 'reject') {
    const event = snapshot.events.find(event => event.type === 'run.cancelled')
    if (event?.type === 'run.cancelled' && (event.payload.operationFingerprint === fingerprint
      || (!event.payload.operationFingerprint && isOriginalInput()))) return { state: 'cancelled', result }
  }
  if (row.name === 'storyforge_short_novel_candidate_adopt' && (intent?.operationFingerprint === fingerprint
    || (!intent?.operationFingerprint && authorPayloadHash === candidate.payloadHash && isOriginalInput()))) {
    return committedAdoption(owner, evidence)
  }
  return undefined
}

export async function previewMcpShortNovelRelease(owner: WorkspaceOwnershipResolution) {
  assertShortNovel(owner)
  const production = await readShortNovelProductionV1(owner.scope)
  if (!production) throw mcpUnavailable()
  const report = await inspectShortNovelCompletionV1(owner.scope, { existingOnly: true })
  const current = await readShortNovelProductionV1(owner.scope)
  if (production.revision !== current?.revision) throw new McpActionError('conflict', new ProjectCopyText('/source_e7c68f7500eaf63b28d016dc', 'The production changed during its publication preview.'))
  const ready = report.ready && current.phase !== 'complete'
  const previewHash = await hashCanonicalValue({
    workCode: owner.work.code, workRevision: owner.work.updatedAt, productionRevision: current.revision,
    currentReleaseId: current.currentReleaseId, manuscriptHash: report.manuscriptHash, ready,
  })
  return {
    productionRevision: current.revision, phase: current.phase, currentReleaseId: current.currentReleaseId,
    ...report, ready, previewHash,
  }
}

export async function requireMcpShortNovelPublish(
  owner: WorkspaceOwnershipResolution, args: McpToolArguments['storyforge_short_novel_release_publish'],
) {
  const preview = await previewMcpShortNovelRelease(owner)
  if (preview.previewHash !== args.previewHash || !preview.ready) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_81f8fb77847792a3d5326d95', 'Review the current short novel publication status and its blockers.'))
  }
  return preview
}

export async function publishMcpShortNovel(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, args: McpToolArguments['storyforge_short_novel_release_publish'],
) {
  const preview = await requireMcpShortNovelPublish(owner, args)
  try {
    const published = await publishShortNovelReleaseV1({
      scope: owner.scope, expectedRevision: preview.productionRevision, label: args.label,
      expectedManuscriptHash: preview.manuscriptHash, expectedWorkUpdatedAt: owner.work.updatedAt,
      assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
    })
    const [releases, production] = await Promise.all([listShortNovelReleasesV1(owner.scope), readShortNovelProductionV1(owner.scope)])
    const release = releases.find(item => item.id === published.id)
    if (!release || release.contentHash !== published.contentHash || production?.currentReleaseId !== published.id) {
      throw new ProjectCopyError('/source_fd2b6ed1e27d0c8feb262279', 'The published short novel could not be verified.')
    }
    return {
      releaseId: release.id, releaseHash: release.contentHash, version: release.version, label: release.label,
      sourceRevision: release.sourceRevision, path: '/short/versions?project=' + owner.scope.projectId,
    }
  } catch (error) {
    if (error instanceof ShortNovelPublicationConflictError) throw new McpActionError('conflict', error.message)
    throw error
  }
}
