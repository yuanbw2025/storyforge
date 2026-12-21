import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { useUserStyleStore } from '../../stores/user-style'
import {
  STYLE_LEARNING_STEP_ID_V1,
  abandonStyleLearningRunV1, adoptStyleLearningCandidateV1, generateStyleLearningCandidateV1, previewStyleLearningInputV1,
  readStyleLearningOriginalV1, readStyleLearningRunV1, rejectStyleLearningCandidateV1,
} from '../agent/run/style-learning-durable'
import { isStyleLearningChapter, parseStyleCalibrationFeedback, parseStyleRevisionPairs } from '../style/style-learning'
import type { AIConfig, Chapter, UserStyleProfile } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, hashMcpModelConfig, type captureMcpModel } from './model'
import { assertMcpNarrativeWorkbenchOwner } from './chapters'
import { styleProfileRevision } from './style-profile'

type Owner = WorkspaceOwnershipResolution
type Preview = McpToolArguments['storyforge_work_style_preview']
type Start = McpToolArguments['storyforge_work_style_start']
type Read = McpToolArguments['storyforge_work_style_read']
type Decide = McpToolArguments['storyforge_work_style_control']
export interface McpStyleReview {
  action: 'start' | 'candidate' | 'original' | 'adopt' | 'reject' | 'abandon'
  runId?: number
  chapters?: string[]
  sourcePairCount?: number
  profile?: string
  digest: string
}

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_5f8ca69deebd207a81e7c16e', 'The authorized Work’s style-learning input or run changed. Inspect it again.'))

export async function readMcpStyleStatus(owner: Owner) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const [chapters, profiles] = await Promise.all([
    readOwnedRows<Chapter>(owner.scope, 'chapters', { owner: 'work' }),
    readOwnedRows<UserStyleProfile>(owner.scope, 'userStyleProfiles', { owner: 'work' }),
  ])
  if (profiles.length > 1) throw changed()
  const profile = profiles[0]
  const pairs = parseStyleRevisionPairs(profile?.revisionPairs)
  return {
    chapters: chapters.filter(isStyleLearningChapter)
      .sort((left, right) => left.order - right.order)
      .map(chapter => ({ chapterId: chapter.id, title: chapter.title, status: chapter.status, wordCount: chapter.wordCount })),
    profile: profile ? { enabled: profile.enabled, sampleCount: profile.sampleCount, sampleWords: profile.sampleWords,
      revisionPairCount: pairs.length,
      samplePairs: pairs.map(pair => ({ pairId: pair.id, chapterId: pair.sourceChapterId ?? null,
        chapterTitle: pair.chapterTitle })),
      calibrationCount: parseStyleCalibrationFeedback(profile.calibrationFeedback).length, revision: await styleProfileRevision(profile) } : null,
  }
}

export async function previewMcpStyle(owner: Owner, input: Preview) {
  assertMcpNarrativeWorkbenchOwner(owner)
  const { baseline, inputHash } = await previewStyleLearningInputV1(owner.scope, input.chapterIds)
  const chapters = baseline.chapters.map(chapter => ({ chapterId: chapter.id, title: chapter.title, sampleWords: chapter.sampleWords }))
  return { inputHash, chapters, sourcePairCount: parseStyleRevisionPairs(baseline.profile.revisionPairs ?? undefined).length,
    calibrationCount: parseStyleCalibrationFeedback(baseline.profile.calibrationFeedback ?? undefined).length,
    sampleWords: baseline.sampleWords }
}

export async function reviewMcpStyleStart(owner: Owner, input: Start): Promise<McpStyleReview> {
  const preview = await previewMcpStyle(owner, input)
  if (preview.inputHash !== input.inputHash) throw changed()
  return { action: 'start', chapters: preview.chapters.map(chapter => chapter.title),
    sourcePairCount: preview.sourcePairCount, digest: preview.inputHash }
}

async function styleRun(owner: Owner, runId: number) {
  assertMcpNarrativeWorkbenchOwner(owner)
  return readStyleLearningRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
}

export async function readMcpStyleRun(owner: Owner, runId: number) {
  const { snapshot, candidate, adoptionPending, original } = await styleRun(owner, runId)
  const { state, lastSequence, terminalReceiptHash } = snapshot.projection
  const confirmation = snapshot.projection.steps[STYLE_LEARNING_STEP_ID_V1]?.confirmation
  const decision = state === 'completed' && terminalReceiptHash && confirmation === 'adopt' ? 'adopt'
    : state === 'cancelled' && confirmation === 'reject' ? 'reject'
    : state === 'cancelled' && snapshot.events.some(event => event.type === 'run.cancelled'
      && event.payload.reason === 'author-abandoned-style-learning-run') ? 'abandon' : null
  return { runId, state, lastSequence, decision,
    candidateHash: candidate?.candidateHash, profileHash: candidate?.resultHash, adoptionPending,
    originalHash: original?.type === 'evidence.artifact.recorded' ? original.payload.contentHash : undefined,
    receiptHash: terminalReceiptHash ?? null }
}

export async function startMcpStyle(owner: Owner, auth: McpAuthorization, input: Start,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunCreated: (runId: number) => Promise<void>) {
  await reviewMcpStyleStart(owner, input)
  const assertBeforeModel = async (config?: AIConfig) => {
    await readAuthorizedWorkspace(auth)
    await assertMcpModelUnchanged(model)
    if (!config || await hashMcpModelConfig(config) !== model?.hash) throw changed()
  }
  const native = await generateStyleLearningCandidateV1({ scope: owner.scope, chapterIds: input.chapterIds, expectedInputHash: input.inputHash,
    aiConfig: useAIConfigStore.getState().config, signal: auth.signal, assertBeforeModel, onRunCreated })
  const result = await readMcpStyleRun(await readAuthorizedWorkspace(auth), native.snapshot.run.id)
  if (result.candidateHash !== native.candidate.candidateHash) throw new ProjectCopyError('/source_9ca05804bd8b98d3ccfb73e8', 'The native style candidate could not be read back.')
  return result
}

export async function reviewMcpStyleRead(owner: Owner, input: Read): Promise<McpStyleReview> {
  const { candidate, original } = await styleRun(owner, input.runId)
  if (input.artifact.kind === 'candidate' && input.artifact.candidateHash === candidate?.candidateHash) {
    return { action: 'candidate', runId: input.runId, digest: candidate.candidateHash }
  }
  if (input.artifact.kind === 'original' && original?.type === 'evidence.artifact.recorded' && input.artifact.contentHash === original.payload.contentHash) {
    return { action: 'original', runId: input.runId, digest: input.artifact.contentHash }
  }
  throw changed()
}

export async function readMcpStyleArtifact(owner: Owner, input: Read) {
  await reviewMcpStyleRead(owner, input)
  if (input.artifact.kind === 'original') {
    const content = await readStyleLearningOriginalV1(owner.scope, input.runId, input.artifact.contentHash)
    return { content, mimeType: 'text/plain;charset=utf-8', filename: 'storyforge-style-original-' + input.runId + '.txt' }
  }
  const { candidate } = await styleRun(owner, input.runId)
  if (candidate?.candidateHash !== input.artifact.candidateHash) throw changed()
  return { content: candidate.result, mimeType: 'text/markdown;charset=utf-8', filename: 'storyforge-style-candidate-' + input.runId + '.md' }
}

export async function reviewMcpStyleDecision(owner: Owner, input: Decide): Promise<McpStyleReview> {
  const { snapshot, candidate, adoptionPending } = await styleRun(owner, input.runId)
  const { decision } = input
  const state = snapshot.projection.state
  if (snapshot.projection.lastSequence !== input.expectedLastSequence ||
    (decision.kind !== 'abandon' && candidate?.candidateHash !== decision.candidateHash)) throw changed()
  if (decision.kind === 'abandon' ? adoptionPending || !['running', 'paused', 'awaiting_confirmation'].includes(state)
    : decision.kind === 'reject' ? adoptionPending || !['running', 'awaiting_confirmation'].includes(state)
      : !['running', 'paused', 'awaiting_confirmation', 'verifying'].includes(state)) throw changed()
  return { action: decision.kind, runId: input.runId,
    digest: decision.kind === 'abandon' ? snapshot.projection.contractHash : decision.candidateHash,
    profile: decision.kind === 'adopt' ? candidate?.result : undefined }
}

export async function decideMcpStyle(owner: Owner, auth: McpAuthorization, input: Decide) {
  await reviewMcpStyleDecision(owner, input)
  await readAuthorizedWorkspace(auth)
  const { scope } = owner
  const { decision, runId } = input
  const expectedLastSequence = input.expectedLastSequence
  if (decision.kind === 'adopt') {
    await adoptStyleLearningCandidateV1({ scope, runId, expectedLastSequence, expectedCandidateHash: decision.candidateHash,
      authority: { signal: auth.signal, assertCurrent: () => assertWorkspaceCommitAuthority(auth) } })
    await useUserStyleStore.getState().loadProfile(scope)
  } else if (decision.kind === 'reject') {
    await rejectStyleLearningCandidateV1({ scope, runId, expectedLastSequence, expectedCandidateHash: decision.candidateHash })
  } else {
    await abandonStyleLearningRunV1({ scope, runId, expectedLastSequence })
  }
  return readMcpStyleRun(await readAuthorizedWorkspace(auth), runId)
}
