import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments, ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { getOrCreateAgentConversation, readActiveAgentConversationV1 } from '../agent/conversation-channel'
import { hashCanonicalValue } from '../agent/run/hash'
import { adoptLongformBookV1 } from '../agent/run/longform-book-adoption'
import { createLongformBookV1, endLongformBookV1, inspectLongformBookV1, listLongformBooksV1, readBookOperationProofV1,
  type BookCommitAuthority, type BookInspection } from '../agent/run/longform-book-durable'
import { continueLongformBookV1 } from '../agent/run/longform-book-runner'
import { controlLongformDraftInWindowV1, formatLongformDraftTextV1, longformDraftControlTokenV1, longformDraftOperationFingerprintV1,
  readLongformDraftDialogueV1, type LongformDraftTarget } from '../agent/run/longform-draft-durable'
import { describeLongformDraftModelV1, LONGFORM_BOOK_MODELS, MAX_DRAFT_ATTEMPTS, readLongformDraftStepV1,
  type BookModelStage } from '../agent/run/longform-draft-writing'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { db } from '../db/schema'
import { BOOK_PROSE_EXPANSIONS, DEFAULT_BOOK_CHAPTER_WORDS, DEFAULT_BOOK_WORDS, planBookSize } from '../longform/book-draft-contract'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { hashMcpFile, type McpAttachments } from './attachments'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { checkMcpLongformGroup, checkMcpLongformModelAuthority, LONGFORM_AUTHOR_CONVERSATION_PURPOSE, publicLongformModels,
  type McpLongformDraftIntent } from './longform-draft'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_longform_book_start']
type List = McpToolArguments['storyforge_longform_book_list']
type Get = McpToolArguments['storyforge_longform_book_get']
type Part = McpToolArguments['storyforge_longform_book_read']['part']
export type McpLongformBookCommand = Extract<ParsedMcpTool, { name: 'storyforge_longform_book_start' | 'storyforge_longform_book_continue'
  | 'storyforge_longform_book_read' | 'storyforge_longform_book_control' | 'storyforge_longform_book_adopt' }>

const defaults = { targetWords: DEFAULT_BOOK_WORDS, chapterWords: DEFAULT_BOOK_CHAPTER_WORDS }
const evidencePageSize = 30
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_213dd06657800f5b00d65f6f', 'The full-book revision, conversation, or approved model changed. Review the current state again.'))
const readConversation = (owner: Owner, worldGroupId: number | null) => readActiveAgentConversationV1(owner.scope, LONGFORM_AUTHOR_CONVERSATION_PURPOSE, worldGroupId)
const modelReviews = () => Promise.all((Object.keys(LONGFORM_BOOK_MODELS) as BookModelStage[]).map(stage => describeLongformDraftModelV1(stage)))

export async function listMcpLongformBooks(owner: Owner, input: List) {
  const worldGroupId = input.worldGroupId ?? null
  await checkMcpLongformGroup(owner, worldGroupId)
  const conversation = await readConversation(owner, worldGroupId)
  const runs = conversation?.id ? await listLongformBooksV1({ scope: owner.scope, worldGroupId, conversationId: conversation.id }) : []
  const matching = runs.filter(run => input.beforeRunId === undefined || run.id < input.beforeRunId)
  const books = matching.slice(0, 20)
  return { worldGroupId, conversationId: conversation?.id ?? null, defaults, books,
    nextBeforeRunId: matching.length > books.length ? books[books.length - 1].id : null }
}

async function inspectBook(owner: Owner, runId: number) {
  const run = await db.agentRuns.get(runId)
  if (run?.projectId !== owner.scope.projectId || run.workId !== owner.scope.workId || run.conversationId == null) throw mcpUnavailable()
  const target: LongformDraftTarget = { scope: owner.scope, worldGroupId: run.worldGroupId ?? null, conversationId: run.conversationId }
  await checkMcpLongformGroup(owner, target.worldGroupId)
  const book = await inspectLongformBookV1(target, runId).catch(() => { throw mcpUnavailable() })
  return { target, book }
}

function bookView(target: LongformDraftTarget, book: BookInspection) {
  const { chapters, design: _design, outlines: _outlines, ...summary } = book.view
  return { ...summary, revision: book.revision, chapterWords: book.setup?.authorization.chapterWords ?? null,
    conversationId: target.conversationId, worldGroupId: target.worldGroupId, currentSectionRunId: book.current.run.id,
    activeInWindow: longformDraftControlTokenV1(target, book.root.run.id) !== undefined,
    receiptHash: book.view.state === 'adopted' ? book.current.projection.terminalReceiptHash ?? null : null,
    availableChapters: chapters.length,
    sections: book.sections.map((section, index) => ({ sectionRunId: section.run.id, volume: index || null,
      state: section.projection.state, receiptHash: section.projection.terminalReceiptHash ?? null })) }
}

function bookEvidence(book: BookInspection) {
  return book.sections.flatMap(section => section.events.flatMap(event => {
    if (event.type !== 'evidence.artifact.recorded' || !event.payload.stepId) return []
    const { stepId, attempt, contentHash, artifactKind } = event.payload
    if (artifactKind === 'raw-response') return [{ kind: 'original', sectionRunId: section.run.id, stepId, attempt, contentHash }]
    if (artifactKind === 'tool-result' && section.projection.steps[stepId]?.candidateHash === contentHash) {
      return [{ kind: 'candidate', sectionRunId: section.run.id, stepId, attempt, contentHash }]
    }
    return []
  }))
}

export async function getMcpLongformBook(owner: Owner, input: Get) {
  const { target, book } = await inspectBook(owner, input.runId)
  const offset = input.evidenceOffset ?? 0
  const all = bookEvidence(book)
  const evidence = all.slice(offset, offset + evidencePageSize)
  return { ...bookView(target, book), evidence, evidenceTotal: all.length,
    nextEvidenceOffset: offset + evidence.length < all.length ? offset + evidence.length : null }
}

async function prepareStart(owner: Owner, input: Start) {
  const targetWords = input.targetWords ?? defaults.targetWords, chapterWords = input.chapterWords ?? defaults.chapterWords
  let size: ReturnType<typeof planBookSize>
  try { size = planBookSize(targetWords, chapterWords) }
  catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_d56e934c6f106563cc08db9e', 'Use the native full-book word and volume limits.')) }
  const worldGroupId = input.worldGroupId ?? null
  await checkMcpLongformGroup(owner, worldGroupId)
  const conversation = await readConversation(owner, worldGroupId)
  const [dialogue, content, workHash, models] = await Promise.all([
    readLongformDraftDialogueV1(owner.scope, conversation?.id), captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId }),
    hashCanonicalValue(owner.work), modelReviews(),
  ])
  const instruction = input.instruction?.trim() ?? ''
  if (!instruction && !dialogue.hasAuthorMessage) throw new McpActionError('invalid_input', new ProjectCopyText('/source_95fbba79409844a65c38b309', 'Add an instruction or use an existing author conversation.'))
  const review = { title: owner.work.title, conversationId: conversation?.id ?? null, worldGroupId, instruction,
    chapterCount: size.chapterCount, volumeCount: size.volumes.length, targetWords, wordsPerChapter: chapterWords,
    plannedCalls: size.expectedCalls, maxModelCalls: (size.expectedCalls + BOOK_PROSE_EXPANSIONS * size.chapterCount) * MAX_DRAFT_ATTEMPTS,
    models: publicLongformModels(models) }
  return { action: 'start' as const, review, dialogueRevision: dialogue.revision, contentRevision: content.vectorHash, workHash, models }
}

async function bookFile(book: BookInspection, part: Part, signal: AbortSignal) {
  let text: string, filename: string, mime: string
  if (part.kind === 'manuscript') {
    if (!book.view.chapters.length) throw mcpUnavailable()
    text = formatLongformDraftTextV1(book.view.chapters)
    filename = book.view.title + '.txt'
    mime = 'text/plain;charset=utf-8'
  } else {
    const section = book.sections.find(item => item.run.id === part.sectionRunId)
    if (!section) throw mcpUnavailable()
    const name = 'storyforge-book-' + book.root.run.id + '-' + section.run.id + '-' + part.stepId
    if (part.kind === 'original') {
      if (!section.events.some(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
        && event.payload.stepId === part.stepId && event.payload.attempt === part.attempt && event.payload.contentHash === part.contentHash)) throw mcpUnavailable()
      text = await readAgentRunArtifactExactV1({ projectId: section.run.projectId, artifactKind: 'raw-response', contentHash: part.contentHash })
      filename = name + '-attempt-' + part.attempt + '.json'
      mime = 'application/json;charset=utf-8'
    } else {
      const candidate = await readLongformDraftStepV1(section, part.stepId)
      if (!candidate) throw mcpUnavailable()
      const prose = part.stepId.startsWith('longform-book.prose-')
      text = candidate.text
      filename = name + (prose ? '.txt' : '.json')
      mime = prose ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8'
    }
  }
  const blob = new Blob([text], { type: mime })
  return { blob, filename, sha256: await hashMcpFile(blob, signal) }
}

export async function prepareMcpLongformBook(auth: McpAuthorization, owner: Owner, command: McpLongformBookCommand) {
  if (command.name === 'storyforge_longform_book_start') return prepareStart(owner, command.args)
  const { runId } = command.args
  const { target, book } = await inspectBook(owner, runId)
  const { view, revision, setup } = book
  const review = { title: view.title, runId, conversationId: target.conversationId, worldGroupId: target.worldGroupId,
    chapterCount: view.chapterCount, readyCount: view.completedChapters, volumeCount: view.volumeCount, targetWords: view.targetWords, savedWords: view.savedWords }
  const token = longformDraftControlTokenV1(target, runId)
  if (command.name === 'storyforge_longform_book_control') {
    const { control } = command.args
    if (control.action === 'end') {
      if (token || control.expectedRevision !== revision || ['history', 'adopted', 'ended'].includes(view.state)) throw changed()
    } else if (!token) throw changed()
    return { action: 'control' as const, target, token, review: { ...review, control: control.action } }
  }
  if (command.args.expectedRevision !== revision) throw changed()
  if (command.name === 'storyforge_longform_book_adopt') {
    if (token || view.state !== 'review' || view.candidateHash !== command.args.candidateHash) throw changed()
    return { action: 'adopt' as const, target, review: { ...review, candidateHash: view.candidateHash } }
  }
  if (command.name === 'storyforge_longform_book_read') {
    const { blob, filename, sha256 } = await bookFile(book, command.args.part, auth.signal)
    return { action: 'read' as const, target, review: { ...review, artifact: { filename, size: blob.size, sha256 } } }
  }
  if (token || !setup?.local || !['in-progress', 'paused'].includes(view.state)) throw changed()
  const models = await modelReviews()
  if (models.some(model => model.routeHash !== setup.authorization.models[model.stage].routeHash
    || model.templateHash !== setup.authorization.models[model.stage].templateHash)) throw changed()
  return { action: 'continue' as const, target, models, review: { ...review, models: publicLongformModels(models) } }
}

export type McpLongformBookPreparation = Awaited<ReturnType<typeof prepareMcpLongformBook>>

function resultFromBook(target: LongformDraftTarget, book: BookInspection): McpResult {
  const result = bookView(target, book)
  const state = result.activeInWindow ? 'running' : result.state === 'review' ? 'candidate_ready' : result.state === 'adopted' ? 'committed'
    : result.state === 'ended' ? 'cancelled' : result.state === 'unresolved' ? 'needs_verification' : 'completed'
  return { state, result }
}

export async function recoverMcpLongformBookStart(owner: Owner, intent: McpLongformDraftIntent, operationId: string, runId?: number) {
  const rows = runId == null ? await db.agentRuns.where('conversationId').equals(intent.conversationId).toArray() : [await db.agentRuns.get(runId)]
  for (const row of rows) {
    if (row?.projectId !== owner.scope.projectId || row.workId !== owner.scope.workId || row.conversationId !== intent.conversationId || row.id == null
      || !row.contractJson.includes(`"runtimeBindingHash":"${intent.authorizationHash}"`)) continue
    const { target, book } = await inspectBook(owner, row.id)
    if (book.setup?.local && book.setup.authorization.operationFingerprint === await longformDraftOperationFingerprintV1(operationId)) {
      return resultFromBook(target, book)
    }
  }
  return undefined
}

export async function recoverMcpLongformBookOperation(owner: Owner, runId: number, operationId: string) {
  const { target, book } = await inspectBook(owner, runId)
  const proof = await readBookOperationProofV1(target, book, operationId)
  if (!proof) return undefined
  const { bookOperation, receiptHash } = proof
  if (bookOperation.kind === 'continue') return resultFromBook(target, book)
  const { fingerprint: _fingerprint, ...outcome } = bookOperation
  return { state: 'committed' as const, result: { ...bookView(target, book), outcome: { ...outcome, ...(receiptHash && { receiptHash }) } } }
}

export async function executeMcpLongformBook(input: {
  auth: McpAuthorization; owner: Owner; command: McpLongformBookCommand; prepared: McpLongformBookPreparation; operationId: string
  attachments: McpAttachments; recordIntent(intent: McpLongformDraftIntent): Promise<void>; recordRun(runId: number): Promise<void>
}): Promise<McpResult> {
  const { auth, owner, command, prepared, operationId } = input
  const assertAuthority: BookCommitAuthority['assertAuthority'] = async transaction => {
    if (transaction) guardMcpTransaction(auth, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  }
  if (command.name === 'storyforge_longform_book_start' && prepared.action === 'start') {
    const live = await prepareStart(owner, command.args)
    if (live.workHash !== prepared.workHash || live.contentRevision !== prepared.contentRevision || live.dialogueRevision !== prepared.dialogueRevision
      || live.review.conversationId !== prepared.review.conversationId) throw changed()
    await checkMcpLongformModelAuthority(auth, prepared.models)
    const { worldGroupId, instruction, targetWords, wordsPerChapter } = prepared.review
    const conversation = await getOrCreateAgentConversation({ ...owner.scope, scope: owner.scope, worldGroupId,
      purpose: LONGFORM_AUTHOR_CONVERSATION_PURPOSE, assertCommitAuthority: assertAuthority })
    if (live.review.conversationId != null && conversation.id !== live.review.conversationId) throw changed()
    const target = { scope: owner.scope, worldGroupId, conversationId: conversation.id! }
    const runId = await createLongformBookV1(target, { instruction, targetWords, chapterWords: wordsPerChapter, external: {
      operationId, dialogueRevision: prepared.dialogueRevision, workHash: prepared.workHash, contentRevision: prepared.contentRevision,
      models: prepared.models, assertAuthority,
      recordIntent: authorizationHash => input.recordIntent({ conversationId: target.conversationId, authorizationHash }),
    } })
    await input.recordRun(runId)
    const initial = await inspectLongformBookV1(target, runId)
    await continueLongformBookV1(target, runId, { expectedRevision: initial.revision, signal: auth.signal, assertAuthority,
      assertModelAuthority: model => checkMcpLongformModelAuthority(auth, prepared.models, model) })
    return resultFromBook(target, await inspectLongformBookV1(target, runId))
  }
  if (command.name === 'storyforge_longform_book_continue' && prepared.action === 'continue') {
    const { runId, expectedRevision } = command.args
    await checkMcpLongformModelAuthority(auth, prepared.models)
    await continueLongformBookV1(prepared.target, runId, { expectedRevision, operationId, signal: auth.signal, assertAuthority,
      assertModelAuthority: model => checkMcpLongformModelAuthority(auth, prepared.models, model) })
    return resultFromBook(prepared.target, await inspectLongformBookV1(prepared.target, runId))
  }
  if (command.name === 'storyforge_longform_book_read' && prepared.action === 'read') {
    const { runId, part, expectedRevision } = command.args
    const before = await inspectLongformBookV1(prepared.target, runId)
    if (before.revision !== expectedRevision) throw changed()
    const file = await bookFile(before, part, auth.signal)
    if (file.sha256 !== prepared.review.artifact.sha256 || (await inspectLongformBookV1(prepared.target, runId)).revision !== expectedRevision) throw changed()
    const attachment = await input.attachments.add(file.blob, file.filename, auth.signal, file.sha256)
    try { await assertAuthority() } catch (error) { input.attachments.release(attachment.id); throw error }
    return { state: 'completed', result: { runId, part, attachment } }
  }
  if (command.name === 'storyforge_longform_book_control' && prepared.action === 'control') {
    const { runId, control } = command.args
    await assertAuthority()
    if (control.action !== 'end') {
      if (!prepared.token || !controlLongformDraftInWindowV1(prepared.target, runId, control.action, prepared.token)) throw changed()
      return { state: 'completed', result: { runId, requested: control.action } }
    }
    await endLongformBookV1(prepared.target, runId, { operationId, expectedRevision: control.expectedRevision, assertAuthority })
    const result = await recoverMcpLongformBookOperation(owner, runId, operationId)
    if (!result) throw new ProjectCopyError('/source_19fdb254897173b20076c9a3', 'The native full-book end receipt is unavailable.')
    return result
  }
  if (command.name === 'storyforge_longform_book_adopt' && prepared.action === 'adopt') {
    const { runId, candidateHash, expectedRevision } = command.args
    await adoptLongformBookV1(prepared.target, runId, candidateHash, { operationId, expectedRevision, assertAuthority })
    const result = await recoverMcpLongformBookOperation(owner, runId, operationId)
    if (!result) throw new ProjectCopyError('/source_c9a1776618880007889cd179', 'The native full-book adoption receipt is unavailable.')
    return result
  }
  throw mcpUnavailable()
}
