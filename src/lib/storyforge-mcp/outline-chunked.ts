import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyText, type ProjectCopyFragment } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useOutlineStore } from '../../stores/outline'
import { hashCanonicalValue } from '../agent/run/hash'
import { withOutlineBatchWorkLockV1 } from '../ai/batch-outline-runner'
import { resolveRequestConfig } from '../ai/client'
import { isAIConfigReady } from '../ai/config-readiness'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { flushPendingEditsV1 } from '../authoring/pending-edit-coordinator'
import { executeChunkedOutlineSession } from '../outline/chunked-execution'
import {
  adoptChunkedOutlineSession, createChunkedOutlineSession, dismissChunkedOutlineSession, readChunkedOutlineOperation,
  readChunkedOutlineSession, recoverChunkedOutlineSession, saveChunkedOutlineSession, setChunkedOutlineFavorite,
  type ChunkedOutlineSession, type ChunkedOutlineWriteOptions,
} from '../outline/chunked-session'
import { DEFAULT_CHUNKED_CONFIG, divideChaptersIntoBlocks } from '../outline/generation-modes'
import { readOutlineGenerationRunStateV1 } from '../outline/harness'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { outlineMcpAuthority, readMcpOutlineTree } from './outline'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Start = McpToolArguments['storyforge_work_outline_chunked_start']
type Read = McpToolArguments['storyforge_work_outline_chunked_read']
type Change = McpToolArguments['storyforge_work_outline_chunked_change']
type Model = Awaited<ReturnType<typeof captureMcpModel>>
type Category = 'outline.chunked-direction' | 'outline.chapter'
type Operation = NonNullable<ChunkedOutlineWriteOptions['operation']>

const directionCategory = 'outline.chunked-direction'
const chapterCategory = 'outline.chapter'
const conflict = (message: string | ProjectCopyFragment = new ProjectCopyText('/source_7d9d3b5d0dc79b095e27f0bc', 'Read the original outline session and confirm its current progress.')) => new McpActionError('conflict', message)
const fingerprint = (operationId: string) => hashCanonicalValue({ chunkedOutlineOperation: operationId })
const active = new Map<number, { sessionId: string; controller: AbortController; done: Promise<void> }>()

export interface McpChunkedOutlineReview {
  action: 'start' | Change['decision']['kind'] | Read['part']['kind']
  volume: string
  chapters: number
  blockCount: number
  completedBlocks: number
  wordsPerChapter?: number
  narrativeEngine?: boolean
  instruction?: string
  content?: string
  favorite?: boolean
}

function makeReview(session: ChunkedOutlineSession, action: McpChunkedOutlineReview['action']): McpChunkedOutlineReview {
  return { action, volume: session.volumeTitle, chapters: session.totalChapters, blockCount: session.config.blockCount,
    completedBlocks: session.blocks.length }
}

function assertModelReady(owner: Owner, category: Category) {
  if (!isAIConfigReady(resolveRequestConfig(useAIConfigStore.getState().config, { category, projectId: owner.scope.projectId }).config)) {
    throw conflict(new ProjectCopyText('/source_0c100296981606a97cb7efcb', 'Configure a model for fine-grained chapter outlines in StoryForge.'))
  }
}

function requireChoice(session: ChunkedOutlineSession, choiceId: string) {
  const choice = session.choices.find(row => row.id === choiceId)
  if (session.phase !== 'choice' || !choice) throw conflict()
  return choice
}

async function readSession(owner: Owner, input: Pick<Read, 'volumeId' | 'sessionId' | 'expectedLastSequence'>) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const session = await readChunkedOutlineSession(owner.scope, { volumeId: input.volumeId, sessionId: input.sessionId, includeTerminal: true })
  if (!session) throw mcpUnavailable()
  if (session.sequence !== input.expectedLastSequence) throw conflict()
  return session
}

async function readBlock(session: ChunkedOutlineSession, runId: number) {
  const run = await readOutlineGenerationRunStateV1(session.scope, runId).catch(() => { throw mcpUnavailable() })
  if (run.candidate?.chunked?.sessionId !== session.sessionId) throw mcpUnavailable()
  return { ...run, candidate: run.candidate, block: run.candidate.chunked }
}

async function describe(session: ChunkedOutlineSession, checkActive = true) {
  const run = session.candidateRunId ? await readBlock(session, session.candidateRunId) : undefined
  const blocks = []
  for (let entry = run; entry; entry = entry.block.predecessorRunId ? await readBlock(session, entry.block.predecessorRunId) : undefined) {
    const matching = session.blocks.find(block => block.blockIndex === entry!.block.blockIndex)
    blocks.unshift({ blockIndex: entry.block.blockIndex, runId: entry.candidate.runId, candidateHash: entry.candidate.candidateHash,
      label: matching?.blockLabel, chapterRange: matching?.chapterRange.map(chapter => chapter + 1), titles: matching?.chapters.map(chapter => chapter.title) })
  }
  const saved = Array.isArray(run?.result) ? run.result.map(row => ({ id: row.id, title: row.title, parentId: row.parentId, order: row.order })) : undefined
  return { sessionId: session.sessionId, volumeId: session.volumeId, volume: session.volumeTitle, worldGroupId: session.worldGroupId,
    phase: session.phase, lastSequence: session.sequence, totalChapters: session.totalChapters, config: session.config, blocks,
    plannedBlocks: divideChaptersIntoBlocks(session.totalChapters, session.config.blockCount).filter(block => block.chapterCount > 0).length,
    choices: session.choices.map(choice => ({ choiceId: choice.id, title: choice.title, favorite: Boolean(session.favoriteIds?.includes(choice.id)) })),
    selectedChoiceId: session.selectedChoiceId, candidateHash: run?.candidate.candidateHash ?? null, receiptHash: run?.snapshot.projection.terminalReceiptHash ?? null,
    active: checkActive && active.get(session.scope.workId)?.sessionId === session.sessionId, unknownResponse: Boolean(session.awaitingDirectionResponse || session.awaitingChapterResponse), saved }
}

export async function getMcpChunkedOutline(owner: Owner, input: McpToolArguments['storyforge_work_outline_chunked_get']) {
  const tree = await readMcpOutlineTree(owner)
  if (!tree.rows.some(row => row.id === input.volumeId && row.type === 'volume')) throw mcpUnavailable()
  const session = await readChunkedOutlineSession(owner.scope, { ...input, includeTerminal: true })
  if (!session && input.sessionId) throw mcpUnavailable()
  return session ? describe(session) : { session: null }
}

export async function prepareMcpChunkedOutlineStart(owner: Owner, input: Start) {
  await flushPendingEditsV1()
  const tree = await readMcpOutlineTree(owner)
  const volume = tree.rows.find(row => row.id === input.volumeId && row.type === 'volume')
  if (!volume) throw mcpUnavailable()
  if (tree.expectedRevision !== input.expectedRevision) throw conflict(new ProjectCopyText('/source_b8d2cf188d05e4197ebefd3e', 'The saved outline changed. Read the current outline before starting.'))
  if (await readChunkedOutlineSession(owner.scope, { volumeId: input.volumeId })) throw conflict(new ProjectCopyText('/source_cd6fbf53f88e4465ebdd8555', 'Open the existing fine-grained outline session for this volume.'))
  const config = { ...DEFAULT_CHUNKED_CONFIG, blockCount: input.blockCount ?? DEFAULT_CHUNKED_CONFIG.blockCount,
    wordsPerChapter: input.wordsPerChapter ?? DEFAULT_CHUNKED_CONFIG.wordsPerChapter,
    enableNarrativeEngine: input.enableNarrativeEngine ?? DEFAULT_CHUNKED_CONFIG.enableNarrativeEngine }
  if (input.totalChapters < config.blockCount) throw new McpActionError('invalid_input', new ProjectCopyText('/source_d11b05ec8179124fcb3b04c9', 'The target chapter count must cover all selected blocks.'))
  assertModelReady(owner, directionCategory)
  const revision = await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId: volume.worldGroupId ?? null })
  const review: McpChunkedOutlineReview = { action: 'start', volume: volume.title, chapters: input.totalChapters, blockCount: config.blockCount,
    completedBlocks: 0, wordsPerChapter: config.wordsPerChapter, narrativeEngine: config.enableNarrativeEngine, instruction: input.instruction,
    content: volume.summary }
  return { review, config, revision, category: directionCategory, hash: await hashCanonicalValue({ revision, review }) }
}

export async function readMcpChunkedOutlinePart(owner: Owner, input: Read) {
  const session = await readSession(owner, input)
  const { part } = input
  const review = makeReview(session, part.kind)
  if (part.kind === 'direction') {
    const choice = session.choices.find(row => row.id === part.choiceId)
      ?? session.blocks.find(row => row.selectedChoiceId === part.choiceId)?.selectedChoice
    if (!choice) throw mcpUnavailable()
    return { review: { ...review, content: choice.description }, content: choice.description }
  }
  const { candidate, block } = await readBlock(session, part.runId)
  if (!session.blocks.some(row => row.blockIndex === block.blockIndex)) throw conflict()
  if (part.kind === 'candidate' && candidate.candidateHash !== part.candidateHash) throw conflict()
  const content = part.kind === 'candidate' ? candidate.output : block.rawOutput
  return { review: { ...review, content }, content }
}

export async function prepareMcpChunkedOutlineChange(owner: Owner, input: Change) {
  const session = await readSession(owner, input)
  const { decision } = input
  const review = makeReview(session, decision.kind)
  const running = active.get(owner.scope.workId)
  if (decision.kind === 'stop') {
    if (running?.sessionId !== session.sessionId || running.controller.signal.aborted) throw conflict(new ProjectCopyText('/source_bd59b5fade94fd678c73fafc', 'The original request is no longer active in this window.'))
    return { review, session }
  }
  if (running || session.phase === 'adopted' || session.phase === 'dismissed') throw conflict()
  let category: Category | undefined
  if (decision.kind === 'choose' || decision.kind === 'favorite') {
    review.content = requireChoice(session, decision.choiceId).description
    if (decision.kind === 'favorite') review.favorite = decision.favorite
    else category = chapterCategory
  } else if (decision.kind === 'regenerate') {
    if (session.phase !== 'choice' || session.awaitingDirectionResponse) throw conflict(new ProjectCopyText('/source_2e26efb5a41fe89d21c7a5e8', 'Wait for the original direction or select a direction that was already saved.'))
    category = directionCategory
  } else if (decision.kind === 'resume') {
    if (session.phase === 'chapters' && session.selectedChoiceId) {
      const inFlight = session.inFlightRunId && await readOutlineGenerationRunStateV1(session.scope, session.inFlightRunId)
      if (!inFlight || inFlight.candidate?.chunked?.sessionId !== session.sessionId) {
        if (session.awaitingChapterResponse || inFlight && !['failed', 'cancelled'].includes(inFlight.snapshot.projection.state)) {
          throw conflict(new ProjectCopyText('/source_78800f3e0914e7484e1d2007', 'The original model outcome is unknown. Inspect the native session before starting another model request.'))
        }
        category = chapterCategory
      }
    } else {
      if (!['ready', 'direction'].includes(session.phase) || session.awaitingDirectionResponse) throw conflict()
      category = directionCategory
    }
  } else if (decision.kind === 'adopt') {
    if (session.phase !== 'completed' || !session.candidateRunId) throw conflict()
    const { candidate } = await readBlock(session, session.candidateRunId)
    if (decision.candidateHash !== candidate.candidateHash) throw conflict()
    review.content = candidate.output
  }
  if (category) assertModelReady(owner, category)
  return { review, session, category }
}

async function recordedResult(session: ChunkedOutlineSession, operation: Operation): Promise<McpResult> {
  const result = await describe(session, false)
  const { outcome, action } = operation
  if (outcome === 'unknown') return { state: 'needs_verification', result, message: 'The original model outcome is unknown.' }
  if (outcome === 'failed') return { state: 'failed', result, message: 'The native generation stopped. Review the original session before resuming.' }
  if (outcome === 'stopped') return { state: action === 'stop' ? 'completed' : 'cancelled', result }
  if (action === 'adopt') return { state: result.receiptHash && result.saved ? 'committed' : 'needs_verification', result }
  return { state: action === 'favorite' || action === 'dismiss' ? 'completed' : 'candidate_ready', result }
}

export async function recoverMcpChunkedOutline(owner: Owner, operationId: string): Promise<McpResult | undefined> {
  assertMcpNarrativeWorkbenchOwner(owner)
  const session = await readChunkedOutlineOperation(owner.scope, await fingerprint(operationId))
  if (!session?.operation) return undefined
  if (!session.operation.outcome) return { state: 'needs_verification', result: await describe(session) }
  return recordedResult(session, session.operation)
}

async function runModel(owner: Owner, auth: McpAuthorization, session: ChunkedOutlineSession, options: ChunkedOutlineWriteOptions & { operation: Operation },
  category: Category, model: Model | undefined, choiceId?: string): Promise<McpResult> {
  const { operation } = options
  const resolution = resolveRequestConfig(useAIConfigStore.getState().config, { category, projectId: owner.scope.projectId })
  if (model?.category !== category || await hashMcpModelConfig(resolution.config) !== model.hash) throw conflict(new ProjectCopyText('/source_bf51d3944689b0e6e4c4edbe', 'Confirm the model for this native step.'))
  const controller = new AbortController()
  let release!: () => void
  const done = new Promise<void>(resolve => { release = resolve })
  active.set(owner.scope.workId, { sessionId: session.sessionId, controller, done })
  const firstChoice = session.choices[0]?.id
  const blockCount = session.blocks.length
  const beforeDispatch = async () => {
    await assertWorkspaceCommitAuthority(auth)
    await assertMcpModelUnchanged(model)
  }
  try {
    try {
      await executeChunkedOutlineSession(session, { ...options, beforeDispatch, stopAfterBlock: true, model: resolution,
        signal: AbortSignal.any([controller.signal, auth.signal]),
        reachedBoundary: value => category === chapterCategory ? value.blocks.length > blockCount
          : value.phase === 'choice' && !value.awaitingDirectionResponse && value.choices[0]?.id !== firstChoice,
        onChoiceNeeded: async (_choice, _stored, regenerate) => {
          if (choiceId) return { action: 'accept', choiceId }
          if (operation.action === 'regenerate') await regenerate()
          return { action: 'cancel' }
        },
      })
      await assertWorkspaceCommitAuthority(auth)
      // A response can be saved while the author confirms stopping. Preserve that response.
      const savedResponse = session.blocks.length > blockCount || Boolean(session.choices[0] && session.choices[0].id !== firstChoice)
      if (savedResponse) return recordedResult(session, { ...operation, outcome: 'saved' })
    } catch (error) {
      await assertWorkspaceCommitAuthority(auth)
      const recovered = await recoverChunkedOutlineSession(session, { ...options, operation: { ...operation, outcome: 'saved' } })
      if (recovered) return recordedResult(session, { ...operation, outcome: 'saved' })
      if (error instanceof McpActionError && !controller.signal.aborted) throw error
    }
    const outcome = controller.signal.aborted ? 'stopped' : session.awaitingChapterResponse || session.awaitingDirectionResponse ? 'unknown' : 'failed'
    if (outcome === 'stopped') {
      session.awaitingChapterResponse = false
      session.awaitingDirectionResponse = false
    }
    const settled = { ...operation, outcome } satisfies Operation
    session.error = outcome === 'unknown' ? getProjectCopy().text('/source_e06b5215dbfdc112440ce8e0') : outcome === 'failed' ? getProjectCopy().text('/source_9a6ab3e55f973ef360fa3c68') : undefined
    await saveChunkedOutlineSession(session, { ...options, operation: settled })
    return recordedResult(session, settled)
  } finally {
    active.delete(owner.scope.workId)
    release()
  }
}

export async function startMcpChunkedOutline(owner: Owner, auth: McpAuthorization, input: Start, operationId: string, approvedHash: string, model?: Model) {
  const key = await fingerprint(operationId)
  const authority = outlineMcpAuthority(auth, key)
  return withOutlineBatchWorkLockV1(owner.scope, async () => {
    const plan = await prepareMcpChunkedOutlineStart(owner, input)
    if (plan.hash !== approvedHash) throw conflict()
    await assertMcpModelUnchanged(model)
    const operation = { fingerprint: key, action: 'start' }
    const session = await createChunkedOutlineSession({ projectId: owner.scope.projectId, scope: owner.scope, volumeId: input.volumeId,
      config: plan.config, totalChapters: input.totalChapters, authorHint: input.instruction, expectedContentRevision: plan.revision }, { authority, operation })
    return runModel(owner, auth, session, { authority, operation }, directionCategory, model)
  }, conflict)
}

export async function changeMcpChunkedOutline(owner: Owner, auth: McpAuthorization, input: Change, operationId: string, model?: Model) {
  const key = await fingerprint(operationId)
  const authority = outlineMcpAuthority(auth, key)
  const { decision } = input
  const operation = { fingerprint: key, action: decision.kind }
  const saved = { authority, operation: { ...operation, outcome: 'saved' as const } }
  const apply = async (): Promise<McpResult> => {
    const { session, category } = await prepareMcpChunkedOutlineChange(owner, input)
    await authority.assertCommitAuthority()
    if (decision.kind === 'stop') {
      const current = active.get(owner.scope.workId)
      if (current?.sessionId !== session.sessionId || current.controller.signal.aborted) throw conflict()
      current.controller.abort()
      await current.done
      const stopped = await readChunkedOutlineSession(owner.scope, { volumeId: session.volumeId, sessionId: session.sessionId })
      if (!stopped || stopped.operation?.outcome !== 'stopped') throw conflict(new ProjectCopyText('/source_6aa257d1216ffdff0628cc3a', 'The original request settled before the stop completed.'))
      const proof = { ...operation, outcome: 'stopped' as const }
      await saveChunkedOutlineSession(stopped, { authority, operation: proof })
      return recordedResult(stopped, proof)
    }
    if (category) return runModel(owner, auth, session, { authority, operation }, category, model, decision.kind === 'choose' ? decision.choiceId : undefined)
    if (decision.kind === 'favorite') await setChunkedOutlineFavorite(session, decision.choiceId, decision.favorite, saved)
    if (decision.kind === 'adopt' || decision.kind === 'dismiss') {
      await saveChunkedOutlineSession(session, { authority, operation })
      if (decision.kind === 'adopt') {
        await adoptChunkedOutlineSession(session, saved)
        await useOutlineStore.getState().loadAll(owner.scope)
      } else {
        await recoverChunkedOutlineSession(session, { authority, operation })
        await dismissChunkedOutlineSession(session, saved)
      }
    }
    if (decision.kind === 'resume' && !await recoverChunkedOutlineSession(session, saved)) throw conflict()
    await authority.assertCommitAuthority()
    return recordedResult(session, saved.operation)
  }
  return decision.kind === 'stop' ? apply() : withOutlineBatchWorkLockV1(owner.scope, apply, conflict)
}
