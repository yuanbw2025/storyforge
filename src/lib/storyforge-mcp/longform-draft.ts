import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { getOrCreateAgentConversation, readActiveAgentConversationV1 } from '../agent/conversation-channel'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { db } from '../db/schema'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  continueLongformDraftV1, controlLongformDraftInWindowV1, createLongformDraftV1, DEFAULT_LONGFORM_DRAFT_CHAPTERS,
  DEFAULT_LONGFORM_DRAFT_CHAPTER_WORDS, describeLongformDraftV1, formatLongformDraftTextV1, hasActiveLongformDraftInWindowV1,
  isLongformDraft, listLongformDraftsV1, longformDraftOperationFingerprintV1, MAX_DRAFT_CHAPTERS,
  readLongformDraftDialogueV1, readLongformDraftOverviewV1, readLongformDraftStateV1,
  readLongformDraftV1, type LongformDraftTarget,
} from '../agent/run/longform-draft-durable'
import { adoptLongformDraftV1, endLongformDraftV1, readLongformDraftDecisionV1 } from '../agent/run/longform-draft-adoption'
import { chapterStep, describeLongformDraftModelV1, MAX_DRAFT_ATTEMPTS, PLAN_STEP, readLongformDraftStepV1,
  type LongformDraftModelReviewV1 } from '../agent/run/longform-draft-writing'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { hashMcpFile, type McpAttachments } from './attachments'
import { checkMcpMasterAuthoringGroup } from './master-authoring'
import { assertMcpOriginalAppendOwner } from './original-import'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_longform_draft_start']
type Part = McpToolArguments['storyforge_longform_draft_read']['part']
export type McpLongformDraftCommand = Extract<ParsedMcpTool, { name: 'storyforge_longform_draft_start' | 'storyforge_longform_draft_continue'
  | 'storyforge_longform_draft_read' | 'storyforge_longform_draft_control' | 'storyforge_longform_draft_adopt' }>
export type McpLongformDraftIntent = { conversationId: number; authorizationHash: string }

export const LONGFORM_AUTHOR_CONVERSATION_PURPOSE = 'master-authoring'
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_7a90c7d78c1d0cab506bacac', 'The draft, conversation or approved model changed. Review its current state again.'))
const defaults = { chapterCount: DEFAULT_LONGFORM_DRAFT_CHAPTERS, wordsPerChapter: DEFAULT_LONGFORM_DRAFT_CHAPTER_WORDS }

export async function checkMcpLongformGroup(owner: Owner, worldGroupId: number | null) {
  assertMcpOriginalAppendOwner(owner)
  await checkMcpMasterAuthoringGroup(owner, worldGroupId)
}

export async function listMcpLongformDrafts(owner: Owner, input: McpToolArguments['storyforge_longform_draft_list']) {
  const worldGroupId = input.worldGroupId ?? null
  await checkMcpLongformGroup(owner, worldGroupId)
  const conversation = await readActiveAgentConversationV1(owner.scope, LONGFORM_AUTHOR_CONVERSATION_PURPOSE, worldGroupId)
  const runs = conversation?.id ? await listLongformDraftsV1({ scope: owner.scope, conversationId: conversation.id, worldGroupId }) : []
  const matching = runs.filter(row => input.beforeRunId === undefined || row.id < input.beforeRunId)
  const drafts = matching.slice(0, 20)
  return { conversationId: conversation?.id ?? null, worldGroupId, defaults, maximumChapters: MAX_DRAFT_CHAPTERS,
    drafts, nextBeforeRunId: matching.length > drafts.length ? drafts[drafts.length - 1].id : null }
}

async function targetForRun(owner: Owner, runId: number) {
  const run = await db.agentRuns.get(runId)
  if (run?.projectId !== owner.scope.projectId || run.workId !== owner.scope.workId || run.conversationId == null) throw mcpUnavailable()
  const target = { scope: owner.scope, worldGroupId: run.worldGroupId ?? null, conversationId: run.conversationId }
  await checkMcpLongformGroup(owner, target.worldGroupId)
  const snapshot = await readAgentRunV1(owner.scope, runId)
  if (!isLongformDraft(snapshot, target)) throw mcpUnavailable()
  return { target, snapshot }
}

function disclosedDecision(decision: Awaited<ReturnType<typeof readLongformDraftDecisionV1>>) {
  if (!decision) return undefined
  const { fingerprint: _fingerprint, ...details } = decision
  return details
}

export async function getMcpLongformDraft(owner: Owner, runId: number) {
  const { target } = await targetForRun(owner, runId)
  const { snapshot, view } = await readLongformDraftOverviewV1(target, runId)
  const originals = snapshot.events.flatMap(event => {
    if (event.type !== 'evidence.artifact.recorded' || event.payload.artifactKind !== 'raw-response') return []
    const { stepId, attempt, contentHash } = event.payload
    if (!stepId) return []
    const chapter = stepId === PLAN_STEP ? null : Number(stepId.replace('longform-draft.chapter-', ''))
    return chapter === null || Number.isSafeInteger(chapter) && chapter >= 1 && chapterStep(chapter - 1) === stepId
      ? [{ chapter, attempt, contentHash }] : []
  })
  const outcome = view.state === 'adopted' || view.state === 'ended' && snapshot.projection.lastCheckpointHash
    ? disclosedDecision(await readLongformDraftDecisionV1(target, runId)) : undefined
  return { ...view, lastSequence: snapshot.projection.lastSequence, generation: snapshot.projection.generation,
    conversationId: target.conversationId, worldGroupId: target.worldGroupId, originals,
    activeInWindow: hasActiveLongformDraftInWindowV1(target, runId), ...(outcome && { outcome }) }
}

const modelReviews = () => Promise.all([describeLongformDraftModelV1('plan'), describeLongformDraftModelV1('chapter')])
type ReviewStage = Parameters<typeof describeLongformDraftModelV1>[0]
export const publicLongformModels = <Stage extends ReviewStage>(models: readonly LongformDraftModelReviewV1<Stage>[]) =>
  models.map(({ stage, provider, model, destination }) => ({ stage, provider, model, destination }))

async function prepareStart(owner: Owner, input: Start) {
  const worldGroupId = input.worldGroupId ?? null
  const chapterCount = input.chapterCount ?? defaults.chapterCount
  const wordsPerChapter = input.wordsPerChapter ?? defaults.wordsPerChapter
  if (chapterCount > MAX_DRAFT_CHAPTERS || !Number.isSafeInteger(chapterCount * wordsPerChapter)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_36cb465d43ee9b504de245bb', 'Use the native chapter and word-count limits.'))
  }
  await checkMcpLongformGroup(owner, worldGroupId)
  const conversation = await readActiveAgentConversationV1(owner.scope, LONGFORM_AUTHOR_CONVERSATION_PURPOSE, worldGroupId)
  const [dialogue, revision, workHash, models] = await Promise.all([
    readLongformDraftDialogueV1(owner.scope, conversation?.id), captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId }),
    hashCanonicalValue(owner.work), modelReviews(),
  ])
  const instruction = input.instruction?.trim() ?? ''
  if (!instruction && !dialogue.hasAuthorMessage) throw new McpActionError('invalid_input', new ProjectCopyText('/source_95fbba79409844a65c38b309', 'Add an instruction or use an existing author conversation.'))
  const review = { title: owner.work.title, conversationId: conversation?.id ?? null, worldGroupId, chapterCount, wordsPerChapter, instruction,
    plannedCalls: chapterCount + 1, maxModelCalls: (chapterCount + 1) * MAX_DRAFT_ATTEMPTS, models: publicLongformModels(models) }
  return { action: 'start' as const, review, workHash, contentRevision: revision.vectorHash, dialogueRevision: dialogue.revision, models }
}

async function artifactFor(target: LongformDraftTarget, runId: number, part: Part, signal: AbortSignal) {
  const { snapshot, authorization } = await readLongformDraftStateV1(target, runId)
  const fileBase = authorization.volumeTitle
  let text: string, filename: string, mime: string
  if (part.kind === 'manuscript') {
    const draft = await readLongformDraftV1(target, runId)
    if (!draft.chapters.length) throw mcpUnavailable()
    text = formatLongformDraftTextV1(draft.chapters)
    filename = fileBase + '.txt'
    mime = 'text/plain;charset=utf-8'
  } else if (part.kind === 'original') {
    const step = part.chapter === null ? PLAN_STEP : chapterStep(part.chapter - 1)
    const event = snapshot.events.find(row => row.type === 'evidence.artifact.recorded' && row.payload.artifactKind === 'raw-response'
      && row.payload.stepId === step && row.payload.attempt === part.attempt)
    if (event?.type !== 'evidence.artifact.recorded') throw mcpUnavailable()
    text = await readAgentRunArtifactExactV1({ projectId: target.scope.projectId, artifactKind: 'raw-response', contentHash: event.payload.contentHash })
    filename = fileBase + '-' + (part.chapter === null ? 'outline' : 'chapter-' + part.chapter) + '-attempt-' + part.attempt + '.json'
    mime = 'application/json;charset=utf-8'
  } else {
    const step = part.kind === 'outline' ? PLAN_STEP : chapterStep(part.chapter - 1)
    const item = await readLongformDraftStepV1(snapshot, step)
    if (!item) throw mcpUnavailable()
    text = item.text
    filename = fileBase + (part.kind === 'outline' ? '-outline.json' : '-chapter-' + part.chapter + '.txt')
    mime = (part.kind === 'outline' ? 'application/json' : 'text/plain') + ';charset=utf-8'
  }
  const blob = new Blob([text], { type: mime })
  return { blob, filename, sha256: await hashMcpFile(blob, signal) }
}

export async function prepareMcpLongformDraft(auth: McpAuthorization, owner: Owner, command: McpLongformDraftCommand) {
  if (command.name === 'storyforge_longform_draft_start') return prepareStart(owner, command.args)
  const { runId } = command.args
  const { target } = await targetForRun(owner, runId)
  const draft = await describeLongformDraftV1(target, runId)
  const review = { title: draft.title, runId, conversationId: target.conversationId, worldGroupId: target.worldGroupId,
    chapterCount: draft.chapterCount, readyCount: draft.readyCount }
  if (command.name === 'storyforge_longform_draft_control') {
    const { control } = command.args
    if (control.action === 'end') {
      if (control.expectedLastSequence !== draft.lastSequence || ['history', 'adopted', 'ended'].includes(draft.state) || hasActiveLongformDraftInWindowV1(target, runId)) throw changed()
    } else if (control.generation !== draft.generation || !hasActiveLongformDraftInWindowV1(target, runId)) throw changed()
    return { action: 'control' as const, review: { ...review, control: control.action }, target }
  }
  if (command.args.expectedLastSequence !== draft.lastSequence) throw changed()
  if (command.name === 'storyforge_longform_draft_adopt') {
    if (draft.state !== 'review' || draft.candidateHash !== command.args.candidateHash) throw changed()
    return { action: 'adopt' as const, review: { ...review, candidateHash: draft.candidateHash }, target }
  }
  if (command.name === 'storyforge_longform_draft_read') {
    const { blob, filename, sha256 } = await artifactFor(target, runId, command.args.part, auth.signal)
    return { action: 'read' as const, review: { ...review, artifact: { filename, size: blob.size, sha256 } }, target }
  }
  if (!['in-progress', 'paused'].includes(draft.state) || hasActiveLongformDraftInWindowV1(target, runId)) throw changed()
  const models = await modelReviews()
  const { authorization, local } = await readLongformDraftStateV1(target, runId)
  if (!local || models.some(model => model.routeHash !== authorization.models[model.stage].routeHash ||
    model.templateHash !== authorization.models[model.stage].templateHash)) throw changed()
  return { action: 'continue' as const, review: { ...review, models: publicLongformModels(models) }, target, models }
}

export type McpLongformDraftPreparation = Awaited<ReturnType<typeof prepareMcpLongformDraft>>

export async function checkMcpLongformModelAuthority<Stage extends ReviewStage>(auth: McpAuthorization,
  models: readonly LongformDraftModelReviewV1<Stage>[], actual?: LongformDraftModelReviewV1<Stage>) {
  await assertWorkspaceCommitAuthority(auth)
  const approved = actual ? models.filter(model => model.stage === actual.stage) : models
  if (!approved.length) throw changed()
  for (const model of approved) {
    if ((actual && actual.fingerprint !== model.fingerprint) || (await describeLongformDraftModelV1(model.stage)).fingerprint !== model.fingerprint) throw changed()
  }
  assertMcpAuthorization(auth)
}

export async function mcpLongformDraftRunResult(owner: Owner, runId: number): Promise<McpResult> {
  const result = await getMcpLongformDraft(owner, runId)
  const state = result.state === 'review' ? 'candidate_ready' : result.state === 'adopted' ? 'committed' : result.state === 'unresolved' ? 'needs_verification'
    : result.state === 'ended' ? 'cancelled' : result.activeInWindow ? 'running' : 'completed'
  return { state, result }
}

export async function recoverMcpLongformDraftStart(owner: Owner, intent: McpLongformDraftIntent, operationId: string, runId?: number) {
  const rows = runId == null ? await db.agentRuns.where('conversationId').equals(intent.conversationId).toArray() : [await db.agentRuns.get(runId)]
  for (const row of rows) {
    if (row?.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId || row.conversationId !== intent.conversationId || row.id == null ||
      !row.contractJson.includes(`"runtimeBindingHash":"${intent.authorizationHash}"`)) continue
    const { target } = await targetForRun(owner, row.id)
    const { authorization, local } = await readLongformDraftStateV1(target, row.id)
    if (local && authorization.operationFingerprint === await longformDraftOperationFingerprintV1(operationId)) {
      return mcpLongformDraftRunResult(owner, row.id)
    }
  }
  return undefined
}

export async function recoverMcpLongformDraftDecision(owner: Owner, runId: number, operationId: string) {
  const { target, snapshot } = await targetForRun(owner, runId)
  if (!['completed', 'cancelled'].includes(snapshot.projection.state) || !snapshot.projection.lastCheckpointHash) return undefined
  const outcome = await readLongformDraftDecisionV1(target, runId)
  if (outcome?.fingerprint !== await longformDraftOperationFingerprintV1(operationId)) return undefined
  return { state: 'committed' as const, result: await getMcpLongformDraft(owner, runId) }
}

export async function recoverMcpLongformDraftContinuation(owner: Owner, runId: number, operationId: string) {
  const { target } = await targetForRun(owner, runId)
  const { local, resumePayload } = await readLongformDraftStateV1(target, runId)
  if (!local || (resumePayload as { continuationFingerprint?: string }).continuationFingerprint !== await longformDraftOperationFingerprintV1(operationId)) return undefined
  return mcpLongformDraftRunResult(owner, runId)
}

export async function executeMcpLongformDraft(input: {
  auth: McpAuthorization; owner: Owner; command: McpLongformDraftCommand; prepared: McpLongformDraftPreparation; operationId: string
  attachments: McpAttachments; recordIntent(intent: McpLongformDraftIntent): Promise<void>; recordRun(runId: number): Promise<void>
}): Promise<McpResult> {
  const { auth, owner, command, prepared, operationId } = input
  if (command.name === 'storyforge_longform_draft_start' && prepared.action === 'start') {
    await checkMcpLongformModelAuthority(auth, prepared.models)
    const { worldGroupId, conversationId, instruction, chapterCount, wordsPerChapter } = prepared.review
    const current = await readActiveAgentConversationV1(owner.scope, LONGFORM_AUTHOR_CONVERSATION_PURPOSE, worldGroupId)
    if (conversationId != null && conversationId !== current?.id) throw changed()
    if ((await readLongformDraftDialogueV1(owner.scope, current?.id)).revision !== prepared.dialogueRevision) throw changed()
    const conversation = current ?? await getOrCreateAgentConversation({ ...owner.scope, scope: owner.scope, worldGroupId, purpose: LONGFORM_AUTHOR_CONVERSATION_PURPOSE,
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction) })
    const target = { scope: owner.scope, worldGroupId, conversationId: conversation.id! }
    const runId = await createLongformDraftV1(target, { instruction, chapterCount, wordsPerChapter, external: {
      operationId, dialogueRevision: prepared.dialogueRevision, workHash: prepared.workHash, contentRevision: prepared.contentRevision, models: prepared.models,
      assertAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction),
      recordIntent: authorizationHash => input.recordIntent({ conversationId: target.conversationId, authorizationHash }),
    } })
    await input.recordRun(runId)
    const overview = await describeLongformDraftV1(target, runId)
    await continueLongformDraftV1(target, runId, { expectedLastSequence: overview.lastSequence, signal: auth.signal,
      assertAuthority: () => assertWorkspaceCommitAuthority(auth), assertModelAuthority: model => checkMcpLongformModelAuthority(auth, prepared.models, model) })
    return mcpLongformDraftRunResult(owner, runId)
  }
  if (command.name === 'storyforge_longform_draft_continue' && prepared.action === 'continue') {
    await checkMcpLongformModelAuthority(auth, prepared.models)
    await continueLongformDraftV1(prepared.target, command.args.runId, { expectedLastSequence: command.args.expectedLastSequence, signal: auth.signal, operationId,
      assertAuthority: transaction => assertWorkspaceCommitAuthority(auth, transaction), assertModelAuthority: model => checkMcpLongformModelAuthority(auth, prepared.models, model) })
    return mcpLongformDraftRunResult(owner, command.args.runId)
  }
  if (command.name === 'storyforge_longform_draft_read' && prepared.action === 'read') {
    const { runId, part, expectedLastSequence } = command.args
    if ((await describeLongformDraftV1(prepared.target, runId)).lastSequence !== expectedLastSequence) throw changed()
    const file = await artifactFor(prepared.target, runId, part, auth.signal)
    if (file.sha256 !== prepared.review.artifact.sha256 || (await describeLongformDraftV1(prepared.target, runId)).lastSequence !== expectedLastSequence) throw changed()
    const attachment = await input.attachments.add(file.blob, file.filename, auth.signal, file.sha256)
    return { state: 'completed', result: { runId, part, attachment } }
  }
  const assertCommitAuthority = (transaction: Parameters<typeof assertWorkspaceCommitAuthority>[1]) => assertWorkspaceCommitAuthority(auth, transaction)
  if (command.name === 'storyforge_longform_draft_adopt' && prepared.action === 'adopt') {
    const { runId, candidateHash, expectedLastSequence } = command.args
    await adoptLongformDraftV1(prepared.target, runId, candidateHash, { operationId, expectedLastSequence, assertCommitAuthority })
    const committed = await recoverMcpLongformDraftDecision(owner, runId, operationId)
    if (!committed) throw new ProjectCopyError('/source_d70a9731a949214512e2d3ed', 'The original longform adoption receipt is unavailable.')
    return committed
  }
  if (command.name === 'storyforge_longform_draft_control' && prepared.action === 'control') {
    const { runId, control } = command.args
    if (control.action === 'end') {
      await endLongformDraftV1(prepared.target, runId, { operationId, expectedLastSequence: control.expectedLastSequence, assertCommitAuthority })
      return { state: 'committed', result: await getMcpLongformDraft(owner, runId) }
    }
    const draft = await describeLongformDraftV1(prepared.target, runId)
    if (draft.generation !== control.generation) throw changed()
    await assertWorkspaceCommitAuthority(auth)
    if (!controlLongformDraftInWindowV1(prepared.target, runId, control.action)) throw changed()
    return { state: 'completed', result: { runId, generation: draft.generation, requested: control.action } }
  }
  throw mcpUnavailable()
}
