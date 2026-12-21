import { ProjectCopyText, projectCopyParts } from '../../i18n/project-copy-value'
import { flushSync } from 'react-dom'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { isChapterOrganizationCurrent, readLatestChapterOrganizationRun } from '../agent/chapter-organization'
import { CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1, hashChapterOrganizationCandidateV1,
  readChapterOrganizationStopV1 } from '../agent/run/chapter-organization-durable'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { ModelDispatchGuardRejectedV1 } from '../ai/codex-transport'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { findMountedChapterEditor } from '../editor/mounted-chapter-editor'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { STATE_CATEGORY_LABELS } from '../types/state-card'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChapterReviewTarget } from './chapter-review-target'
import { captureEditor } from './live-chapter-editor'
import { assertMcpActualModel, assertMcpModelUnchanged, type McpCapturedModel } from './model'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_work_chapter_organization_status']
type FocusRead = McpToolArguments['storyforge_work_chapter_organization_focus_get']
type FocusChange = McpToolArguments['storyforge_work_chapter_organization_focus_change']
type Start = McpToolArguments['storyforge_work_chapter_organization_start']
type Read = McpToolArguments['storyforge_work_chapter_organization_read']
const stepId = CHAPTER_ORGANIZATION_DURABLE_STEP_ID_V1
export const chapterOrganizationModelCategory = 'chapter.organize'
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_2b3b930fafb9e0e172a09bae', 'The native chapter organization, manuscript or its sources changed.'))

async function editorSource(auth: McpAuthorization, owner: Owner, chapterId: number) {
  const { chapter, worldGroupId } = await readMcpChapterReviewTarget(owner, chapterId)
  const capture = await captureEditor(auth, owner, chapterId)
  const selection = capture.surface.readOrganization()
  if (!selection?.ready || !capture.status.saved) throw new McpActionError('conflict', new ProjectCopyText('/source_84ddd35b1350e671f5c06143', 'Open and save the chapter in StoryForge before requesting organization.'))
  const [revision, existing] = await Promise.all([
    captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId }),
    readLatestChapterOrganizationRun({ scope: owner.scope, projectId: owner.scope.projectId, chapterId }),
  ])
  const expectedRevision = hash({
    chapterId, worldGroupId, chapterRevision: capture.status.savedChapterRevision,
    focusCardIds: selection.focusCardIds, vectorHash: revision.vectorHash,
    previousCandidate: existing && { eventId: existing.event.id, payload: existing.event.payload },
  })
  const readback = await captureEditor(auth, owner, chapterId)
  const latest = readback.surface.readOrganization()
  if (readback.surface !== capture.surface || !latest?.ready || readback.status.savedChapterRevision !== capture.status.savedChapterRevision
    || hash(latest.focusCardIds) !== hash(selection.focusCardIds)) throw changed()
  const reopen = existing && (Object.values(existing.candidate.domainStatus).some(status => status === 'pending' || status === 'failed')
    || !await isChapterOrganizationCurrent(existing.candidate, owner.scope))
    ? { runId: existing.candidate.durable?.runId, step: existing.candidate.durable?.stepId } : null
  return { surface: capture.surface, title: chapter.title, expectedRevision, worldGroupId,
    focusCardCount: latest.focusCardIds.length, busy: latest.busy, content: readback.chapter.content, reopen }
}

export async function readMcpChapterOrganizationRun(owner: Owner, { chapterId, runId }: { chapterId: number; runId: number }) {
  const { chapter } = await readMcpChapterReviewTarget(owner, chapterId)
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  const step = snapshot.projection.steps[stepId]
  if (!step || snapshot.contract.lineage || snapshot.contract.scope.chapterIds?.length !== 1
    || snapshot.contract.scope.chapterIds[0] !== chapterId) throw mcpUnavailable()
  const stored = await readLatestChapterOrganizationRun({ scope: owner.scope, projectId: owner.scope.projectId, chapterId, runId, durableStepId: stepId })
  const candidate = stored?.candidate.durable?.candidateHash === step.candidateHash ? stored?.candidate ?? null : null
  const originalResponses = snapshot.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.stepId === stepId
    && event.payload.artifactKind === 'raw-response' ? [{ responseHash: event.payload.contentHash, attempt: event.payload.attempt }] : [])
  const summary = { chapterId, runId, title: chapter.title, lastSequence: snapshot.projection.lastSequence,
    runState: snapshot.projection.state, stepState: step.status, attempt: step.attempt, candidateHash: step.candidateHash ?? null,
    receiptHash: snapshot.projection.terminalReceiptHash ?? null, originalResponses,
    modelStop: readChapterOrganizationStopV1(snapshot),
    selectionRevision: stored && candidate ? hash(stored.event.payload) : null,
    domainStatus: candidate?.domainStatus ?? null,
    adoption: candidate?.authorDecision ? { originalOperationId: candidate.authorDecision.operationId,
      written: candidate.authorDecision.written, applied: candidate.authorDecision.applied, errors: candidate.domainErrors } : null,
    current: candidate ? await isChapterOrganizationCurrent(candidate, owner.scope) : null }
  return { summary, candidate, stored, snapshot }
}

export async function getMcpChapterOrganizationStatus(auth: McpAuthorization, owner: Owner, input: Status) {
  const { chapter } = await readMcpChapterReviewTarget(owner, input.chapterId)
  const run = input.runId === undefined
    ? await readLatestChapterOrganizationRun({ scope: owner.scope, projectId: owner.scope.projectId, chapterId: input.chapterId, durableStepId: stepId })
    : null
  const runId = input.runId ?? run?.candidate.durable?.runId
  const latest = runId === undefined ? null : (await readMcpChapterOrganizationRun(owner, { chapterId: input.chapterId, runId })).summary
  const surface = findMountedChapterEditor(owner.scope)
  const editor = surface?.chapterId === input.chapterId && surface.readOrganization()?.ready
    ? await editorSource(auth, owner, input.chapterId).catch(error => {
      if (error instanceof McpActionError && error.state === 'conflict') return null
      throw error
    }) : null
  return { chapterId: input.chapterId, title: chapter.title, latest, editor: editor && {
    expectedRevision: editor.expectedRevision, focusCardCount: editor.focusCardCount, busy: editor.busy,
  } }
}

async function currentFocus(auth: McpAuthorization, owner: Owner, chapterId: number) {
  const { surface, status } = await captureEditor(auth, owner, chapterId)
  const visible = surface.readOrganization()?.focusCards
  if (!visible) throw mcpUnavailable()
  const cards = [...visible].sort((left, right) => left.id - right.id)
  const revision = hash({ editorRevision: status.revision, cards })
  return { surface, title: status.title, cards, revision }
}

export async function readMcpChapterOrganizationFocus(auth: McpAuthorization, owner: Owner, input: FocusRead) {
  const { title, cards, revision } = await currentFocus(auth, owner, input.chapterId)
  const available = cards.filter(card => card.id > (input.afterCardId ?? 0))
  const page = available.slice(0, 80)
  return { chapterId: input.chapterId, title, revision, cards: page,
    manualCount: cards.filter(card => card.selection === 'manual').length,
    nextAfterCardId: available.length > page.length ? page[page.length - 1]?.id ?? null : null }
}

async function checkedFocus(auth: McpAuthorization, owner: Owner, input: FocusChange) {
  const focus = await currentFocus(auth, owner, input.chapterId)
  if (focus.revision !== input.expectedRevision) throw changed()
  const card = focus.cards.find(card => card.id === input.cardId)
  if (!card) throw mcpUnavailable()
  if (card.selection !== (input.selected ? 'available' : 'manual')) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_fccc27b173b8d7450fc71f5c', 'Add an available card or remove a manually included card in the current chapter.'))
  }
  return { ...focus, card }
}

export async function previewMcpChapterOrganizationFocus(auth: McpAuthorization, owner: Owner, input: FocusChange) {
  const { title, card } = await checkedFocus(auth, owner, input)
  return { title, field: { label: new ProjectCopyText('/source_3fcb6322cbd700f1cb371123', '整理关注卡'), value: projectCopyParts([STATE_CATEGORY_LABELS[card.category], ' · ', card.entityName, ' · ', input.selected ? new ProjectCopyText('/source_87cd6dfa6f25b3db039f8df5', '未勾选') : new ProjectCopyText('/source_2632c55208f8b2ae01f928dc', '手动追加')]),
    proposed: input.selected ? new ProjectCopyText('/source_4f7c6e4d41e0f2c681416d14', '手动追加到本章整理') : new ProjectCopyText('/source_b61a6969861d44aa0c40d60e', '移除本章的手动追加'), currentView: true as const } }
}

export async function applyMcpChapterOrganizationFocus(auth: McpAuthorization, owner: Owner, input: FocusChange) {
  const { surface } = await checkedFocus(auth, owner, input)
  assertMcpAuthorization(auth)
  if (!flushSync(() => surface.setOrganizationFocus(input.cardId, input.selected))) throw changed()
  const observed = await currentFocus(auth, owner, input.chapterId).catch(() => null)
  assertMcpAuthorization(auth)
  const card = observed?.cards.find(card => card.id === input.cardId)
  if (!card || observed?.surface !== surface || (card.selection === 'manual') !== input.selected) {
    return { state: 'needs_verification' as const, message: 'Open the original editor to verify the chapter focus change.' }
  }
  return { state: 'completed' as const, result: { chapterId: input.chapterId, revision: observed.revision, card } }
}

export async function previewMcpChapterOrganization(auth: McpAuthorization, owner: Owner, input: Start) {
  const editor = await editorSource(auth, owner, input.chapterId)
  if (editor.busy || editor.expectedRevision !== input.expectedRevision) throw changed()
  const existing = input.mode === 'run' ? editor.reopen : null
  if (existing && (existing.step !== stepId || !existing.runId)) throw mcpUnavailable()
  return { usesModel: !existing, review: { label: new ProjectCopyText('/source_e9477608b29892a38122bac6', '整理本章'), value: ((p0, p1) => new ProjectCopyText('/source_737aadf020beb0fea52333d2', `${p0} · 整理关注卡 ${p1} 张`, { p0, p1 }))(editor.title, editor.focusCardCount),
    proposed: existing?.runId ? ((p0) => new ProjectCopyText('/source_79bd4f3acbaa0fd57276bef0', `打开原整理候选 #${p0}`, { p0 }))(existing.runId) : new ProjectCopyText('/source_1260de97a82446f959af38d3', '按已保存的正文和当前关注卡整理一次') } }
}

export async function recoverMcpChapterOrganization(owner: Owner, chapterId: number, runId: number) {
  const { summary, candidate } = await readMcpChapterOrganizationRun(owner, { chapterId, runId })
  if (summary.modelStop === 'before_dispatch') return { state: 'cancelled' as const, result: summary }
  if (summary.modelStop === 'result_unknown') return { state: 'needs_verification' as const, result: summary,
    message: 'StoryForge stopped waiting. The original model request entered dispatch and its result is unknown.' }
  return { state: summary.receiptHash ? 'committed' as const
    : candidate?.authorDecision ? 'needs_verification' as const
    : candidate && summary.stepState === 'awaiting_confirmation' ? 'candidate_ready' as const
    : 'needs_verification' as const, result: summary }
}

export async function startMcpChapterOrganization(auth: McpAuthorization, owner: Owner, input: Start,
  model: McpCapturedModel | undefined, onRunPrepared: (runId: number) => Promise<void>, stop?: AbortSignal) {
  const stoppedBeforeRun = () => ({
    state: 'cancelled' as const, result: { chapterId: input.chapterId, runId: null, modelStop: 'before_dispatch' },
  })
  if (stop?.aborted) return stoppedBeforeRun()
  const expected = await editorSource(auth, owner, input.chapterId)
  if (expected.busy || expected.expectedRevision !== input.expectedRevision) throw changed()
  const existing = input.mode === 'run' ? expected.reopen : null
  if (existing) {
    if (existing.step !== stepId || !existing.runId) throw mcpUnavailable()
  } else await assertMcpModelUnchanged(model)
  const assertMayPersist = () => assertWorkspaceCommitAuthority(auth)
  await assertMayPersist()
  const signal = stop ? AbortSignal.any([auth.signal, stop]) : auth.signal
  let runId: number | null
  let preparedRunId: number | null = null
  try {
    runId = await expected.surface.runOrganization(input.mode === 'rerun', {
      scope: owner.scope, signal, assertMayPersist,
      async onRunPrepared(runId, kind) {
        if (kind === 'opened') {
          const current = await editorSource(auth, await readAuthorizedWorkspace(auth), input.chapterId)
          if (!existing || existing.runId !== runId || current.expectedRevision !== input.expectedRevision
            || current.surface !== expected.surface) throw changed()
        } else if (existing) throw changed()
        preparedRunId = runId
        await onRunPrepared(runId)
      },
      async beforeModelDispatch(config, content) {
        const current = await editorSource(auth, await readAuthorizedWorkspace(auth), input.chapterId)
        if (current.expectedRevision !== input.expectedRevision || current.surface !== expected.surface
          || await hashChapterText(content) !== await hashChapterText(current.content)) throw changed()
        await assertMcpActualModel([model], config, chapterOrganizationModelCategory)
        await assertMayPersist()
      },
    })
  } catch (error) {
    if (preparedRunId == null && !auth.signal.aborted
      && (stop?.aborted || error instanceof DOMException && error.name === 'AbortError')) return stoppedBeforeRun()
    throw error instanceof ModelDispatchGuardRejectedV1 ? error.cause : error
  }
  if (runId == null && stop?.aborted) return stoppedBeforeRun()
  if (runId == null) throw mcpUnavailable()
  return recoverMcpChapterOrganization(await readAuthorizedWorkspace(auth), input.chapterId, runId)
}

export async function readMcpChapterOrganizationAttachment(owner: Owner, input: Read) {
  const { summary, candidate } = await readMcpChapterOrganizationRun(owner, input)
  if (summary.lastSequence !== input.expectedLastSequence) throw changed()
  const { part } = input
  let content: string
  if (part.kind === 'candidate') {
    if (!candidate || summary.candidateHash !== part.hash || await hashChapterOrganizationCandidateV1(candidate) !== part.hash) throw changed()
    content = JSON.stringify(candidate, null, 2)
  } else {
    if (!summary.originalResponses.some(response => response.responseHash === part.hash)) throw mcpUnavailable()
    content = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: part.hash })
  }
  const isCandidate = part.kind === 'candidate'
  return { summary, content, contentHash: hash(content), mimeType: isCandidate ? 'application/json' : 'text/plain;charset=utf-8',
    filename: `storyforge-chapter-organization-${input.runId}.${isCandidate ? 'json' : 'txt'}` }
}
