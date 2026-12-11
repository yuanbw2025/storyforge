import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { readAgentRunV1, type AgentRunSnapshotV1 } from '../agent/run/event-store'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from '../agent/run/hash'
import {
  adoptShortNovelCandidateV1, generateShortNovelCandidateV1, listShortNovelTasksV1, readPendingShortNovelCandidateV1,
  readShortNovelCandidateByRunV1, readShortNovelDecisionEvidenceV1, readShortNovelRunSourceV1,
  rejectShortNovelCandidateV1, shortNovelModelCategoryV1,
  ShortNovelRunConflictError, type ShortNovelStructuredCandidateV1,
} from '../agent/run/short-novel-durable'
import { readShortAuthorDraft } from '../short-novel/author-drafts'
import {
  buildShortNovelManuscriptSnapshotV1, inspectShortNovelCompletionV1, listShortNovelReleasesV1, publishShortNovelReleaseV1,
  readShortNovelProductionV1, shortNovelPlanHashV1, ShortNovelCandidateConflictError, ShortNovelPublicationConflictError,
} from '../short-novel/service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertMcpAuthorization, assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpModelUnchanged, type captureMcpModel } from './model'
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
  if (current?.revision !== production.revision) throw new McpActionError('conflict', 'The short novel changed during the status read.')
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
type ShortNovelCandidate = Pick<McpToolArguments['storyforge_short_novel_candidate_read'], 'runId' | 'candidateHash'>

export async function checkMcpShortNovelGeneration(owner: WorkspaceOwnershipResolution, input: GenerateShortNovel) {
  assertShortNovel(owner)
  if (Boolean(input.chapterKey) !== ['chapter-draft', 'targeted-rewrite'].includes(input.stage)
    || Boolean(input.issueKey) !== (input.stage === 'targeted-rewrite')) {
    throw new McpActionError('invalid_input', 'Supply a chapter key for chapter drafting or rewriting, and an issue key for rewriting.')
  }
  const { production, manuscript } = await readShortNovelRunSourceV1({
    ...input, scope: owner.scope, artifactKind: input.stage, existingOnly: true,
  }).catch(() => { throw new McpActionError('conflict', 'Review this stage’s prerequisites and target in StoryForge.') })
  const currentSourceHash = shortNovelSourceHash(production, manuscript.manuscriptHash)
  if (currentSourceHash !== input.sourceHash || production.phase === 'complete') {
    throw new McpActionError('conflict', 'Read the current short novel state before requesting generation.')
  }
  if ((await listShortNovelTasksV1(owner.scope)).length) {
    throw new McpActionError('conflict', 'Review the existing short-novel candidate or run before starting another.')
  }
  return {
    productionRevision: production.revision, manuscriptHash: manuscript.manuscriptHash,
    category: shortNovelModelCategoryV1(input.stage), path: shortNovelPath(owner, input.stage),
    chapterTitle: manuscript.chapters.find(chapter => chapter.stableKey === input.chapterKey)?.title,
  }
}

export async function generateMcpShortNovel(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: GenerateShortNovel,
  model: Awaited<ReturnType<typeof captureMcpModel>> | undefined, onRunCreated: (runId: number) => Promise<void>,
) {
  const source = await checkMcpShortNovelGeneration(owner, input)
  try {
    const { snapshot, candidate } = await generateShortNovelCandidateV1({
      scope: owner.scope, artifactKind: input.stage, chapterKey: input.chapterKey, issueKey: input.issueKey,
      authorInstruction: input.authorInstruction, aiConfig: useAIConfigStore.getState().config, signal: auth.signal,
      authority: {
        productionRevision: source.productionRevision, manuscriptHash: source.manuscriptHash, onRunCreated,
        assertMayRequestModel: async () => {
          await assertMcpModelUnchanged(model)
          await readAuthorizedWorkspace(auth)
        },
      },
    })
    return candidateMetadata(owner, snapshot, candidate)
  } catch (error) {
    if (error instanceof ShortNovelRunConflictError) throw new McpActionError('conflict', error.message)
    throw error
  }
}

export async function checkMcpShortNovelCandidate(owner: WorkspaceOwnershipResolution, input: ShortNovelCandidate) {
  assertShortNovel(owner)
  const pending = await readShortNovelCandidateByRunV1(owner.scope, input.runId).catch(() => { throw mcpUnavailable() })
  if (!pending) throw mcpUnavailable()
  if (pending.candidate.candidateHash !== input.candidateHash) throw new McpActionError('conflict', 'Read the exact pending candidate again.')
  return { ...pending, metadata: candidateMetadata(owner, pending.snapshot, pending.candidate) }
}

async function assertMcpUneditedShortNovelCandidate(owner: WorkspaceOwnershipResolution, candidate: ShortNovelStructuredCandidateV1) {
  const key = 'candidate:' + candidate.modelOutputHash + ':' + candidate.productionRevision
  const draft = await readShortAuthorDraft(owner.scope, key, true)
  if (draft === null) return
  try {
    if (canonicalStringify(JSON.parse(draft)) === canonicalStringify(candidate.payload)) return
  } catch { /* The author can fix the unfinished draft in the workbench. */ }
  throw new McpActionError('conflict', 'The author edited this candidate. Review the edited draft in the short-novel workbench.')
}

export async function checkMcpShortNovelAdoption(owner: WorkspaceOwnershipResolution, input: ShortNovelCandidate) {
  const pending = await checkMcpShortNovelCandidate(owner, input)
  const [production, manuscript] = await Promise.all([
    readShortNovelProductionV1(owner.scope), buildShortNovelManuscriptSnapshotV1(owner.scope),
  ])
  if (production?.revision !== pending.candidate.productionRevision || production.phase === 'complete'
    || manuscript.manuscriptHash !== pending.candidate.manuscriptHash) {
    throw new McpActionError('conflict', 'The short novel changed. Review the pending candidate in StoryForge.')
  }
  await assertMcpUneditedShortNovelCandidate(owner, pending.candidate)
  return pending
}

export async function decideMcpShortNovelCandidate(
  owner: WorkspaceOwnershipResolution, auth: McpAuthorization, input: ShortNovelCandidate, decision: 'adopt' | 'reject',
): Promise<McpResult> {
  const pending = decision === 'adopt'
    ? await checkMcpShortNovelAdoption(owner, input) : await checkMcpShortNovelCandidate(owner, input)
  const target = {
    scope: owner.scope, runId: input.runId, expectedCandidateHash: input.candidateHash,
    assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth),
  }
  try {
    if (decision === 'reject') {
      const confirmed = await rejectShortNovelCandidateV1(target)
      return { state: 'cancelled', result: { ...pending.metadata, nativeState: confirmed.projection.state } }
    }
    const adopted = await adoptShortNovelCandidateV1({
      ...target, assertAuthorDraftUnchanged: async () => {
        await assertMcpUneditedShortNovelCandidate(owner, pending.candidate)
        assertMcpAuthorization(auth)
      },
    })
    const production = await readShortNovelProductionV1(owner.scope)
    if (!production || adopted.snapshot.projection.terminalReceiptHash !== adopted.receiptHash) {
      throw Error('The adopted short-novel state could not be verified.')
    }
    return { state: 'committed', result: { ...pending.metadata, nativeState: adopted.snapshot.projection.state,
      receiptHash: adopted.receiptHash, currentProductionRevision: production.revision, phase: production.phase } }
  } catch (error) {
    if (error instanceof ShortNovelRunConflictError || error instanceof ShortNovelCandidateConflictError) {
      throw new McpActionError('conflict', error.message)
    }
    throw error
  }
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
  const { snapshot, candidate, confirmation, authorPayloadHash } = evidence
  const inputHash = await hashCanonicalValue({ requestKey: row.requestKey, runId: row.nativeRunId, candidateHash: candidate.candidateHash })
  if (inputHash !== row.inputHash) return undefined
  const nativeState = snapshot.projection.state
  const result = { ...candidateMetadata(owner, snapshot, candidate), nativeState }
  if (row.name === 'storyforge_short_novel_candidate_reject' && nativeState === 'cancelled' && confirmation === 'reject') {
    return { state: 'cancelled', result }
  }
  const { terminalReceiptHash } = snapshot.projection
  if (row.name === 'storyforge_short_novel_candidate_adopt' && nativeState === 'completed' && confirmation === 'adopt'
    && authorPayloadHash === candidate.payloadHash && terminalReceiptHash) {
    return { state: 'committed', result: { ...result, receiptHash: terminalReceiptHash } }
  }
  return undefined
}

export async function previewMcpShortNovelRelease(owner: WorkspaceOwnershipResolution) {
  assertShortNovel(owner)
  const production = await readShortNovelProductionV1(owner.scope)
  if (!production) throw mcpUnavailable()
  const report = await inspectShortNovelCompletionV1(owner.scope, { existingOnly: true })
  const current = await readShortNovelProductionV1(owner.scope)
  if (production.revision !== current?.revision) throw new McpActionError('conflict', 'The production changed during its publication preview.')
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
    throw new McpActionError('conflict', 'Review the current short novel publication status and its blockers.')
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
      throw new Error('The published short novel could not be verified.')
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
