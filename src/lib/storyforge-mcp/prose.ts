import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie, { type Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import { useAIConfigStore } from '../../stores/ai-config'
import { useBackupStore } from '../../stores/backup'
import { buildChapterInformationBoundaryV1, buildInformationBoundaryInstructionV1 } from '../agent/information-boundary'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import {
  commitProseGenerationAdoptionV1, isProseGenerationRunV4, PROSE_GENERATION_STEP_ID_V1, readLatestProseGenerationCandidateV1,
  rejectProseGenerationCandidateV1, reviseProseGenerationCandidateV1, type ProseTaskRawResponseV2,
} from '../agent/run/prose-generation-durable'
import { assertProseTaskCandidateEvidenceV2, endProseLengthTaskV2, findLatestProseLengthTaskV2, isProseLengthTaskExecutingV2,
  publishProseLengthTaskCandidateV2, readProseLengthTaskV2, stopProseLengthTaskV2,
  runProseLengthTaskV2 } from '../agent/run/prose-length-task-v2'
import { buildChapterTaskRequestV2 } from '../ai/adapters/chapter-adapter'
import { AUTOMATIC_AUTHOR_LENGTH_V1, resolveTaskLengthPlanV1 } from '../ai/author-length-intent'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { isChapterPerspectiveCharacter } from '../chapters/perspective'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { resolveCanonicalOutlineAncestry } from '../outline/canonical-outline-walk'
import { prepareProseGatewayAssemblyV1 } from '../prose/gateway-context'
import { CHAPTER_POST_ADOPTION_INVALIDATION_TABLES_V1, invalidateChapterPostAdoptionDerivativesV1 } from '../prose/post-adoption-policy'
import type { Character, CreativeRules, OutlineNode } from '../types'
import { countWords, htmlToPlainText, normalizeProseForEditorV1, plainTextToHtml } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { readMcpSnapshotAuthorProof, writeMcpSnapshotEditReceipt } from './author-text'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpNarrativeWorkbenchOwner, describeMcpChapter, mcpChapterEditorPath, readMcpChapter, readOwnedMcpNovelChapter } from './chapters'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
import { assertMcpProsePostAdoptionAuthority, inspectMcpProsePostAdoption, settleMcpProsePostAdoption,
  type McpProsePostAdoptionReview } from './prose-post-adoption'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_work_prose_generate']
type Task = McpToolArguments['storyforge_work_prose_task_get']
type Control = McpToolArguments['storyforge_work_prose_task_stop']
type Revise = McpToolArguments['storyforge_work_prose_candidate_revise']
type Decide = McpToolArguments['storyforge_work_prose_candidate_decide']
type CandidateRef = McpToolArguments['storyforge_work_prose_candidate_read']
type Response = McpToolArguments['storyforge_work_prose_response_read']

export async function chapterFor(owner: Owner, chapterId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return readOwnedMcpNovelChapter(owner, chapterId)
}

function resolveProseLength(input: Generate) {
  const requested = input.length ?? { mode: 'automatic' as const }
  const basis = input.operation === 'continue' ? 'additional-text' : 'final-text'
  return resolveTaskLengthPlanV1({
    taskKind: 'chapter', operation: input.operation === 'continue' ? 'continue' : 'create', basis,
    control: { ...AUTOMATIC_AUTHOR_LENGTH_V1, mode: requested.mode, basis,
      ...('words' in requested ? { targetWords: requested.words } : {}),
      ...('minWords' in requested ? { minWords: requested.minWords } : {}),
      ...('maxWords' in requested ? { maxWords: requested.maxWords } : {}) },
    instruction: input.authorInstruction ?? '', arrangement: { version: 1, basis: 'confirmed-outline', sourceKeys: ['ragSelection'] },
  })
}

export async function previewMcpProseGeneration(owner: Owner, args: Generate) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const { chapter, detail } = await readMcpChapter(owner, args)
  const nodes = await readOwnedRows<OutlineNode>(owner.scope, 'outlineNodes', { owner: 'work' })
  const byId = new Map(nodes.flatMap(node => node.id == null ? [] : [[node.id, node] as const]))
  const outline = byId.get(chapter.outlineNodeId)
  if (!outline?.id || outline.type !== 'chapter') throw new McpActionError('conflict', new ProjectCopyText('/source_f74199f643b2c7031dd57795', 'The native chapter requires its saved outline.'))
  const existing = htmlToPlainText(chapter.content)
  if (args.operation === 'continue' && !existing.trim()) throw new McpActionError('invalid_input', new ProjectCopyText('/source_bed46db385d00334db9f39f4', 'The native continuation requires an existing manuscript.'))
  const worldGroupId = owner.project.enableMultiWorld ? resolveCanonicalOutlineAncestry(outline.id, byId).worldGroupId : null
  const contentRevision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })
  const lengthPlan = resolveProseLength(args)
  const approvalHash = await hashCanonicalValue({ expectedRevision: detail.expectedRevision, outline, contentRevision, lengthPlan })
  return { chapter, title: outline.title || detail.title, outline, worldGroupId, contentRevision, lengthPlan, approvalHash, existing,
    path: mcpChapterEditorPath(owner, outline.id) }
}

export function proseModelCategory(operation: Generate['operation']) {
  return operation === 'continue' ? 'chapter.continue' : 'chapter.content'
}

export async function generateMcpProse(
  owner: Owner, auth: McpAuthorization, args: Generate, expectedHash: string,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, ai: Pick<UseAIStreamReturn, 'start'>,
  onRunPrepared: (runId: number) => Promise<void>,
) {
  const approved = await previewMcpProseGeneration(owner, args)
  if (approved.approvalHash !== expectedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_bf3ada118d23cb1b06c03687', 'The saved chapter or registered context changed after approval.'))
  const assertMayDispatch = async () => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
  }
  await assertMayDispatch()
  const { scope } = owner
  const [rules, characters] = await Promise.all([
    readOwnedRows<CreativeRules>(scope, 'creativeRules', { owner: 'work' }),
    readOwnedRows<Character>(scope, 'characters', { owner: 'world' }),
  ])
  const perspective = characters.find(row => row.id === approved.chapter.perspectiveCharacterId)
  const perspectiveCharacterId = perspective?.id && isChapterPerspectiveCharacter(
    perspective, owner.project.enableMultiWorld, approved.worldGroupId,
  ) ? perspective.id : null
  let citedReferenceIds: number[] = []
  try {
    const value: unknown = JSON.parse(rules[0]?.citedReferenceIds || '[]')
    if (Array.isArray(value)) citedReferenceIds = value.filter((id): id is number => Number.isSafeInteger(id) && id > 0)
  } catch { /* Matches the editor when an older rule record has no readable explicit selection. */ }
  const authorInstruction = args.authorInstruction?.trim() ?? ''
  const chapterId = args.chapterId
  const outlineNodeId = approved.outline.id!
  const worldGroupId = approved.worldGroupId
  const assembly = await prepareProseGatewayAssemblyV1({ projectId: scope.projectId, scope, worldGroupId, chapterId, outlineNodeId,
    operation: args.operation, taskRequestV2: true, citedReferenceIds, perspectiveCharacterId, config: useAIConfigStore.getState().config,
    authorRequest: [authorInstruction, approved.outline.title, approved.outline.summary, approved.existing.slice(-2_000)].filter(Boolean).join('\n'),
    signal: auth.signal })
  await assertWorkspaceContentRevisionFreshV1(approved.contentRevision, { scope, worldGroupId })
  const informationBoundary = await buildChapterInformationBoundaryV1({ scope, chapterId, outlineNodeId, worldGroupId, perspectiveCharacterId })
  const request = buildChapterTaskRequestV2({ operation: args.operation, lengthPlan: approved.lengthPlan, chapterTitle: approved.outline.title,
    chapterSummary: approved.outline.summary, gatewayContext: assembly.text,
    existingContent: args.operation === 'continue' ? approved.existing : undefined,
    userHint: [buildInformationBoundaryInstructionV1(informationBoundary), authorInstruction].filter(Boolean).join('\n') })
  await assertMayDispatch()
  const task = await runProseLengthTaskV2({ scope, ai, onRunPrepared, assertMayDispatch, signal: auth.signal,
    task: { chapterId, chapterTitle: approved.title, worldGroupId, operation: args.operation, messages: request.messages, assembled: assembly,
      lengthPlan: approved.lengthPlan, contentRevision: approved.contentRevision, informationBoundary, temperature: request.modelOverride?.temperature,
      perspectiveFromChapter: true } })
  if (task.disposition !== 'raw-only') {
    await readAuthorizedWorkspace(auth)
    await publishProseLengthTaskCandidateV2({ scope, result: task })
  }
  return recoverMcpProseGeneration(owner, chapterId, task.runId)
}

export async function proseRun(owner: Owner, args: { chapterId: number; runId: number }) {
  const snapshot = await readAgentRunV1(owner.scope, args.runId).catch(() => { throw mcpUnavailable() })
  if (!isProseGenerationRunV4(snapshot) || snapshot.contract.scope.chapterIds?.[0] !== args.chapterId) throw mcpUnavailable()
  return snapshot
}

function nativeResponses(snapshot: Awaited<ReturnType<typeof proseRun>>) {
  return snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
    && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1 ? [event.payload.contentHash] : [])
}

export async function getMcpProseTask(owner: Owner, args: Task) {
  const chapter = await chapterFor(owner, args.chapterId)
  const runId = args.runId ?? await findLatestProseLengthTaskV2(owner.scope, args.chapterId)
  const detail = await describeMcpChapter(chapter)
  if (!runId) return { chapter: detail, task: null }
  const snapshot = await proseRun(owner, { chapterId: args.chapterId, runId })
  const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  const candidate = step?.candidateHash ? await readLatestProseGenerationCandidateV1({ scope: owner.scope, chapterId: args.chapterId, runId }) : null
  return { chapter: detail, task: { runId, generation: snapshot.projection.generation,
    lastSequence: snapshot.projection.lastSequence, state: snapshot.projection.state, receiptHash: snapshot.projection.terminalReceiptHash ?? null,
    originalResponses: nativeResponses(snapshot), executingInWindow: isProseLengthTaskExecutingV2(owner.scope, runId), candidate: candidate?.durable.candidateHash === step?.candidateHash && candidate
      ? { candidateHash: candidate.durable.candidateHash, operation: candidate.operation, disposition: candidate.taskLengthV2?.disposition,
        observedWords: candidate.taskLengthV2?.observation.measuredWords, manifestHash: candidate.durable.contextManifestHash } : null } }
}

export async function previewMcpProseControl(owner: Owner, args: Control, action: 'stop' | 'end' | 'resume') {
  const chapter = await chapterFor(owner, args.chapterId)
  const snapshot = await proseRun(owner, args)
  if (snapshot.projection.lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_8e315410aed499b02dbb870c', 'Read the exact current native chapter run sequence.'))
  const active = isProseLengthTaskExecutingV2(owner.scope, args.runId)
  if (action === 'stop' && !active) throw new McpActionError('conflict', new ProjectCopyText('/source_a7a938e0fa2124735fb69e70', 'This window has no active execution to stop.'))
  if (action !== 'stop' && active) throw new McpActionError('conflict', new ProjectCopyText('/source_dc992d73918470cd6466d97b', 'The native chapter task is currently running.'))
  const step = snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (action === 'end' && (step?.status === 'awaiting_confirmation' || ['completed', 'failed', 'cancelled'].includes(snapshot.projection.state))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_e0f9420181115f05c954319d', 'Decide any pending candidate separately. A terminal task cannot be ended again.'))
  }
  if (action === 'resume') {
    const stored = await readProseLengthTaskV2(owner.scope, args.runId).catch(() => { throw mcpUnavailable() })
    if (stored.snapshot.projection.lastSequence !== args.expectedLastSequence || !['planned', 'running'].includes(snapshot.projection.state)
      || step?.status === 'awaiting_confirmation') throw new McpActionError('conflict', new ProjectCopyText('/source_3e06ce30994345a42b272342', 'The native chapter checkpoint cannot resume at this sequence.'))
    return { chapter, operation: stored.root.operation }
  }
  return { chapter }
}

export async function stopMcpProse(owner: Owner, auth: McpAuthorization, args: Control) {
  await previewMcpProseControl(await readAuthorizedWorkspace(auth), args, 'stop')
  if (!stopProseLengthTaskV2(owner.scope, args.runId)) throw new McpActionError('conflict', new ProjectCopyText('/source_9a229b832b84a360968dd7e1', 'The active task already advanced.'))
  return { chapterId: args.chapterId, runId: args.runId, stopRequested: true }
}

export async function recoverMcpProseEnd(owner: Owner, args: { chapterId: number; runId: number }, operationId: string) {
  const snapshot = await proseRun(owner, args)
  if (snapshot.projection.state !== 'cancelled' || !snapshot.events.some(event => event.type === 'run.cancelled'
    && event.payload.reason === 'author-ended-prose-length-v2:' + operationId)) return undefined
  return getMcpProseTask(owner, args)
}

export async function endMcpProse(owner: Owner, auth: McpAuthorization, args: Control, operationId: string) {
  await previewMcpProseControl(owner, args, 'end')
  await endProseLengthTaskV2({ scope: owner.scope, runId: args.runId, expectedLastSequence: args.expectedLastSequence,
    authority: { operationId, assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) } })
  const result = await recoverMcpProseEnd(owner, args, operationId)
  if (!result) throw new ProjectCopyError('/source_cf215a04a5f759769d4f8169', 'The native chapter task closure could not be verified.')
  return result
}

export async function resumeMcpProse(owner: Owner, auth: McpAuthorization, args: Control,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, ai: Pick<UseAIStreamReturn, 'start'>) {
  await previewMcpProseControl(owner, args, 'resume')
  const assertMayDispatch = async () => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
  }
  await assertMayDispatch()
  const task = await runProseLengthTaskV2({ scope: owner.scope, runId: args.runId, ai, signal: auth.signal, assertMayDispatch })
  if (task.disposition !== 'raw-only') {
    await readAuthorizedWorkspace(auth)
    await publishProseLengthTaskCandidateV2({ scope: owner.scope, result: task })
  }
  return recoverMcpProseGeneration(owner, args.chapterId, args.runId)
}

export async function recoverMcpProseGeneration(owner: Owner, chapterId: number, runId: number) {
  const result = await getMcpProseTask(owner, { chapterId, runId })
  const status = result.task?.state
  const state = status === 'awaiting_confirmation' && result.task?.candidate ? 'candidate_ready'
    : status === 'failed' ? 'failed' : status === 'cancelled' ? 'cancelled' : 'needs_verification'
  return { state, result } as const
}

export async function requireMcpProseCandidate(owner: Owner, args: CandidateRef) {
  const chapter = await chapterFor(owner, args.chapterId)
  const snapshot = await proseRun(owner, args)
  const candidate = await readLatestProseGenerationCandidateV1({ scope: owner.scope, chapterId: args.chapterId, runId: args.runId })
  if (!candidate?.taskLengthV2 || candidate.durable.candidateHash !== args.candidateHash
    || candidate.durable.candidateHash !== snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]?.candidateHash
    || await hashCanonicalValue(candidate.outputText) !== candidate.outputTextHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_aecce91f6a038782aa0d6df3', 'Read the exact current native chapter candidate before requesting disclosure or a decision.'))
  }
  await assertProseTaskCandidateEvidenceV2({ scope: owner.scope, runId: args.runId, text: candidate.outputText, evidence: candidate.taskLengthV2 })
  return { candidate, chapter, snapshot }
}

export async function readMcpProseResponse(owner: Owner, args: Response) {
  const chapter = await chapterFor(owner, args.chapterId)
  const snapshot = await proseRun(owner, args)
  if (snapshot.projection.lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_4fc3ce7052ba70e28b431adf', 'Read the current chapter run sequence.'))
  if (!nativeResponses(snapshot).includes(args.responseHash)) throw mcpUnavailable()
  const body = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: args.responseHash })
  const row = JSON.parse(body) as Partial<ProseTaskRawResponseV2>
  if (row.version !== 'prose-task-response-v2' || row.runId !== args.runId || typeof row.response?.text !== 'string') throw mcpUnavailable()
  return { chapterId: args.chapterId, title: chapter.title, runId: args.runId, responseHash: args.responseHash, text: row.response.text,
    completion: row.response.completion }
}

export async function previewMcpProseRevision(owner: Owner, args: Revise) {
  const current = await requireMcpProseCandidate(owner, args)
  if (current.snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]?.status !== 'awaiting_confirmation'
    || args.draft === current.candidate.outputText || !normalizeProseForEditorV1(args.draft).trim()) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_4299bdf0cfeea0a425116a11', 'Provide a changed draft while the original native candidate is awaiting confirmation.'))
  }
  await assertWorkspaceContentRevisionFreshV1(current.candidate.contentRevision,
    { scope: owner.scope, worldGroupId: current.candidate.worldGroupId })
    .catch(() => { throw new McpActionError('conflict', new ProjectCopyText('/source_93e7f9c61aa04ca192f88a1b', 'The chapter context changed after this candidate was generated.')) })
  return current
}

export async function recoverMcpProseRevision(owner: Owner, operationId: string) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const revision = proof?.receipt.proseRevision
  if (!proof || !revision) return undefined
  await chapterFor(owner, revision.chapterId)
  const original = await proseRun(owner, revision)
  if (!original.events.some(event => event.type === 'candidate.revised' && event.payload.stepId === PROSE_GENERATION_STEP_ID_V1
    && event.payload.previousCandidateHash === revision.previousCandidateHash && event.payload.candidateHash === revision.candidateHash)) return undefined
  return { ...revision, snapshotId: proof.snapshotId }
}

export async function reviseMcpProse(owner: Owner, auth: McpAuthorization, args: Revise, operationId: string) {
  const { candidate } = await previewMcpProseRevision(owner, args)
  const assertCommitAuthority = () => assertWorkspaceCommitAuthority(auth)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_81efdaff0c2cf191484820d8'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority })
  const revised = await reviseProseGenerationCandidateV1({ scope: owner.scope, candidate, outputText: args.draft, authority: {
    assertCommitAuthority, recordRevision: candidateHash => writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: 0, changeCount: 1, postStateHash: candidateHash,
      proseRevision: { chapterId: args.chapterId, runId: args.runId, previousCandidateHash: args.candidateHash, candidateHash },
    }),
  } })
  const proof = await recoverMcpProseRevision(owner, operationId)
  if (!proof || revised.outputText !== args.draft || proof.candidateHash !== revised.durable.candidateHash) throw new ProjectCopyError('/source_58794e4765bedfa0f653f320', 'The native chapter revision could not be verified.')
  return proof
}

export async function previewMcpProseDecision(owner: Owner, args: Decide) {
  const found = await requireMcpProseCandidate(owner, args)
  const step = found.snapshot.projection.steps[PROSE_GENERATION_STEP_ID_V1]
  if (args.decision === 'reject') {
    if (step.status !== 'awaiting_confirmation' && step.status !== 'stale') throw new McpActionError('conflict', new ProjectCopyText('/source_b5782b13365a82715e9feda3', 'The draft has already been decided.'))
    return { ...found, contentHtml: null, afterReview: undefined }
  }
  if (step.status !== 'awaiting_confirmation' || found.candidate.taskLengthV2?.disposition === 'needs-attention') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_52f75bc13477000aeac55a89', 'Review the native author draft or repair its length in the chapter editor.'))
  }
  const draft = plainTextToHtml(normalizeProseForEditorV1(found.candidate.outputText))
  const contentHtml = found.candidate.operation === 'continue' ? found.chapter.content + draft : draft
  if (await hashChapterText(contentHtml) !== found.candidate.expectedContentHash
    || await hashChapterText(found.chapter.content) !== found.candidate.sourceTextHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_c5cd1256a08652c68a051a5b', 'The saved manuscript changed after this native candidate was generated.'))
  }
  const afterReview = await inspectMcpProsePostAdoption(owner, args.chapterId, contentHtml)
  return { ...found, contentHtml, afterReview }
}

export async function recoverMcpProseDecision(owner: Owner, auth: McpAuthorization, operationId: string, liveReview?: McpProsePostAdoptionReview) {
  const proof = await readMcpSnapshotAuthorProof(owner, operationId)
  const decision = proof?.receipt.proseDecision
  if (!proof || !decision || hashCanonicalValueInTransactionV1(decision) !== proof.receipt.postStateHash) return undefined
  await chapterFor(owner, decision.chapterId)
  const snapshot = await proseRun(owner, decision)
  const { postAdoption, ...receipt } = decision
  if (decision.decision === 'adopt') {
    if (!decision.receiptHash || snapshot.projection.terminalReceiptHash !== decision.receiptHash) return undefined
    const after = postAdoption && await settleMcpProsePostAdoption(owner, auth,
      { ...receipt, receiptHash: decision.receiptHash }, postAdoption, liveReview)
    return { state: 'committed' as const, result: { ...receipt, snapshotId: proof.snapshotId, ...(after && { postAdoption: after }) } }
  }
  if (snapshot.projection.state === 'failed' || snapshot.projection.state === 'cancelled') {
    return { state: 'cancelled' as const, result: { ...receipt, snapshotId: proof.snapshotId } }
  }
  return undefined
}

export async function decideMcpProse(owner: Owner, auth: McpAuthorization, args: Decide, operationId: string, approvedAfterReviewHash?: string) {
  const { candidate, contentHtml, afterReview } = await previewMcpProseDecision(owner, args)
  if (afterReview?.reviewHash !== approvedAfterReviewHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a488518f14f7295229e6495c', 'The after-chapter policy, budget or model connection changed. Review the chapter adoption again.'))
  }
  const assertCommitAuthority = afterReview ? assertMcpProsePostAdoptionAuthority(owner, auth, afterReview.plan)
    : (transaction?: Transaction) => assertWorkspaceCommitAuthority(auth, transaction)
  const snapshotId = await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_0548b508cbaaee3fd54fde33'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  const record = async (receiptHash: string | null, transaction: Transaction) => {
    const postAdoption = receiptHash && afterReview ? { plan: afterReview.plan, invalidation: await Dexie.Promise.resolve(
      invalidateChapterPostAdoptionDerivativesV1({ scope: owner.scope, chapterId: args.chapterId, transaction })) } : undefined
    const decision = { chapterId: args.chapterId, runId: args.runId, candidateHash: args.candidateHash, decision: args.decision, receiptHash,
      ...(postAdoption && { postAdoption }) }
    await writeMcpSnapshotEditReceipt(owner, auth, snapshotId, {
      operationId, changedRecords: receiptHash ? 1 : 0, changeCount: 1,
      postStateHash: hashCanonicalValueInTransactionV1(decision), proseDecision: decision,
    }, transaction)
  }
  if (contentHtml !== null) {
    await commitProseGenerationAdoptionV1({ scope: owner.scope, candidate, runId: args.runId, contentHtml,
      wordCount: countWords(htmlToPlainText(contentHtml)),
      authority: { operationId, assertCommitAuthority, tables: CHAPTER_POST_ADOPTION_INVALIDATION_TABLES_V1,
        recordDecision: (verification, transaction) => record(verification.receiptHash, transaction) } })
  } else {
    await rejectProseGenerationCandidateV1({ scope: owner.scope, candidate, runId: args.runId, authority: { assertCommitAuthority,
      recordDecision: (snapshot, transaction) => {
        if (snapshot.projection.state !== 'failed' && snapshot.projection.state !== 'cancelled') throw new ProjectCopyError('/source_1cd2d11caf525efcea091ae0', 'The native rejection did not settle.')
        return record(null, transaction)
      } } })
  }
  const outcome = await recoverMcpProseDecision(owner, auth, operationId, afterReview)
  if (!outcome) throw new ProjectCopyError('/source_36fabbb423d2f76fb20c1cda', 'The native chapter decision could not be verified.')
  return outcome
}
