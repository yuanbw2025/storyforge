import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { flushCandidateDraftsV1 } from '../agent/candidate-draft-coordinator'
import { appendAgentEvent, updateAgentEventCandidate } from '../agent/conversations'
import { creativeArtifactCanAdoptV1 } from '../agent/creative-reliability'
import { advanceMasterConversationCandidateV1, revalidateMasterConversationCandidateV1, settleMasterConversationPhaseV1 } from '../agent/master-conversation-candidates'
import { bindMasterCopilotStopV1, claimMasterCopilotScope, isMasterCopilotScopeBusy, readVisibleCandidateDraft, releaseMasterCopilotScope } from '../agent/master-copilot-session'
import { readLatestChapterPostAdoptionRunV1 } from '../agent/run/chapter-post-adoption-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import { isMasterAgentCandidateBusinessStateMatchingV1, type MasterAgentCandidateAuthorityV1 } from '../agent/run/master-adoption'
import { restoreMasterAgentCandidatesV1 } from '../agent/run/master-durable'
import { adoptMasterWithWorldviewV2, rejectMasterWithWorldviewV2, worldviewCandidateAuthorityFromMasterV1 } from '../agent/run/master-worldview-v2'
import { isWorldviewFieldRunV2, isWorldviewMasterCandidateBusinessStateMatchingV2, restoreWorldviewFieldMasterV2, reviseWorldviewMasterCandidateV2 } from '../agent/run/worldview-field-v2-durable'
import { readWorldviewCandidateV2 } from '../agent/worldview-expansion-runtime'
import { parseAgentEventPayload, type Chapter } from '../types'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, type McpAuthorization } from './authorization'
import { fingerprintMcpAuthoringRoutes, readMcpLongformConversationSnapshot, readOwnedMcpLongformConversationRun } from './longform-conversation'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Candidate = McpToolArguments['storyforge_longform_candidate_get']
type Change = McpToolArguments['storyforge_longform_candidate_change']
export type LongformCandidateChangeKind = Change['change']['kind']

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_bbf8cf9d20b89db7cdc11f79', 'The saved candidate or run revision changed. Review the native candidate again.'))
const operationFingerprint = (operationId: string) => hashCanonicalValue({ purpose: 'longform-conversation-candidate', operationId })

async function readCandidate(owner: Owner, input: Candidate) {
  const source = await readMcpLongformConversationSnapshot(owner, input.worldGroupId ?? null)
  const stored = source.events.find(event => event.id === input.candidateEventId && event.kind === 'candidate' && event.durableRunId === input.runId)
  if (!stored) throw mcpUnavailable()
  const run = await readOwnedMcpLongformConversationRun(owner, source, input.runId)
  try {
    const worldview = isWorldviewFieldRunV2(run) ? await restoreWorldviewFieldMasterV2(owner.scope, input.runId) : undefined
    const { snapshot, candidates } = worldview ?? await restoreMasterAgentCandidatesV1({ scope: owner.scope, runId: input.runId })
    const candidate = candidates.find(item => item.event.id === stored.id)
    const step = candidate?.payload.runStepId ? snapshot.projection.steps[candidate.payload.runStepId] : undefined
    if (!candidate || !step?.candidateHash || candidate.payload.candidateHash !== step.candidateHash
      || candidate.event.payload !== stored.payload || candidate.draft !== stored.content
      || snapshot.run.conversationId !== source.conversation?.id || (snapshot.run.worldGroupId ?? null) !== source.worldGroupId) throw mcpUnavailable()
    return { source, snapshot, candidate, step, worldviewRoot: worldview?.root }
  } catch { throw mcpUnavailable() }
}

type NativeCandidate = Awaited<ReturnType<typeof readCandidate>>

function candidateView({ snapshot, candidate, step, worldviewRoot }: NativeCandidate) {
  const artifact = candidate.payload.creativeArtifact
  const canAdopt = candidate.payload.worldviewFieldV2?.disposition !== 'needs-attention' && (!artifact || creativeArtifactCanAdoptV1(artifact))
  const allowed = step.status === 'awaiting_confirmation'
    ? canAdopt ? ['edit', 'adopt', 'reject'] : ['edit', 'reject']
    : step.status === 'stale' && !worldviewRoot ? ['reject'] : []
  return { runId: snapshot.run.id, candidateEventId: candidate.event.id!, label: candidate.payload.label, skillId: candidate.payload.skillId,
    stepId: step.stepId, lastSequence: snapshot.projection.lastSequence, candidateHash: step.candidateHash!, state: step.status,
    runState: snapshot.projection.state, adoptionHash: step.adoptionHash ?? null, confirmation: step.confirmation ?? null,
    terminalReceiptHash: snapshot.projection.terminalReceiptHash ?? null, allowed }
}

export async function getMcpLongformCandidate(owner: Owner, input: Candidate) {
  return candidateView(await readCandidate(owner, input))
}

function assertCandidateReview(input: Change, native: NativeCandidate) {
  const view = candidateView(native)
  if (view.candidateHash !== input.candidateHash || view.lastSequence !== input.expectedLastSequence || !view.allowed.includes(input.change.kind)) throw changed()
}

export async function prepareMcpLongformCandidate(owner: Owner, input: Change) {
  const current = await readCandidate(owner, input)
  assertCandidateReview(input, current)
  if (isMasterCopilotScopeBusy(current.source.scopeKey)) throw changed()
  if (input.change.kind === 'edit' && input.change.draft === current.candidate.draft) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_1d7fb55db73abab38c26488c', 'The submitted draft already matches the saved candidate.'))
  }
  if (input.change.kind === 'edit' && current.worldviewRoot) {
    try {
      const draft = readWorldviewCandidateV2(current.worldviewRoot, input.change.draft)
      if (draft.field !== current.worldviewRoot.task.targetField) throw new ProjectCopyError('/source_ec88bc82554c7490401107bc', 'The target field changed.')
    }
    catch { throw new McpActionError('invalid_input', new ProjectCopyText('/source_091cdca23e2e1b7c6ea1be43', 'Supply the native JSON draft for this exact worldview field.')) }
  }
  const title = owner.work.title
  const review = { ...candidateView(current), title, action: input.change.kind,
    text: input.change.kind === 'edit' ? input.change.draft : current.candidate.draft,
    reason: input.change.kind === 'reject' ? input.change.reason : undefined }
  return { review, routes: input.change.kind === 'adopt' ? await fingerprintMcpAuthoringRoutes() : undefined }
}

export type McpLongformCandidatePreparation = Awaited<ReturnType<typeof prepareMcpLongformCandidate>>

async function chapterPostState(owner: Owner, current: NativeCandidate) {
  const { candidate, snapshot } = current
  if (candidate.payload.agentId !== 'prose' || !candidate.payload.proseOutlineNodeId) return
  const chapters = await readOwnedRows<Chapter>(owner.scope, 'chapters', { owner: 'work' })
  const chapter = chapters.find(row => row.outlineNodeId === candidate.payload.proseOutlineNodeId)
  if (!chapter?.id) return
  const child = await readLatestChapterPostAdoptionRunV1({ scope: owner.scope, chapterId: chapter.id })
  return { chapterId: chapter.id, title: chapter.title, wordCount: chapter.wordCount,
    postAdoptionRun: child?.contract.lineage?.parent.runId === snapshot.run.id ? { runId: child.run.id, state: child.projection.state,
      parentReceiptHash: child.contract.lineage.parent.receiptHash } : null }
}

export async function recoverMcpLongformCandidateOperation(owner: Owner, input: Candidate, operationId: string, change: LongformCandidateChangeKind): Promise<McpResult | undefined> {
  const current = await readCandidate(owner, input)
  const fingerprint = await operationFingerprint(operationId)
  const decision = { edit: 'revised', adopt: 'adopted', reject: 'rejected' }[change]
  const proof = current.source.events.find(event => {
    if (event.kind !== (change === 'edit' ? 'task' : 'confirmation')) return false
    const payload = parseAgentEventPayload<{ operationFingerprint?: string; operationId?: string; candidateEventId?: number; decision?: string }>(event, {})
    return (payload.operationFingerprint ?? payload.operationId) === fingerprint && payload.candidateEventId === input.candidateEventId
      && payload.decision === decision && (event.durableRunId == null || event.durableRunId === input.runId)
  })
  if (!proof || change === 'adopt' && !current.step.adoptionHash) return undefined
  const { candidateHash } = parseAgentEventPayload<{ candidateHash?: string }>(proof, {})
  const result = { ...candidateView(current), action: change, appliedCandidateHash: candidateHash ?? current.step.candidateHash,
    authorEventId: proof.id!, recordedAt: proof.createdAt }
  if (change !== 'adopt') return { state: 'completed', result }
  const chapter = await chapterPostState(owner, current)
  const liveStateMatches = await (current.worldviewRoot
    ? isWorldviewMasterCandidateBusinessStateMatchingV2(current.worldviewRoot, current.candidate.draft)
    : isMasterAgentCandidateBusinessStateMatchingV1({ scope: owner.scope, runId: input.runId,
      candidateEventId: input.candidateEventId, worldGroupId: current.source.worldGroupId }, current.candidate)).catch(() => false)
  return { state: 'committed', result: { ...result, liveStateMatches, ...(chapter && { chapter }),
    pendingPlanEventId: current.source.pending?.event.id ?? null } }
}

export async function executeMcpLongformCandidate(auth: McpAuthorization, owner: Owner, input: Change, prepared: McpLongformCandidatePreparation,
  operationId: string): Promise<McpResult> {
  const initial = await readCandidate(owner, input)
  assertCandidateReview(input, initial)
  const scopeKey = initial.source.scopeKey
  const controller = new AbortController()
  const signal = AbortSignal.any([auth.signal, controller.signal])
  const external: MasterAgentCandidateAuthorityV1 = { candidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
    operationFingerprint: await operationFingerprint(operationId), async assertCommitAuthority(transaction) {
      guardMcpTransaction(auth, transaction)
      await assertWorkspaceCommitAuthority(auth, transaction)
    } }
  const scopeOwner = claimMasterCopilotScope(scopeKey)
  if (!scopeOwner) throw changed()
  if (input.change.kind === 'adopt') bindMasterCopilotStopV1(scopeKey, scopeOwner, controller)
  let followupPending = false
  try {
    await flushCandidateDraftsV1(scopeKey + ':conversation:')
    const current = await readCandidate(owner, input)
    assertCandidateReview(input, current)
    const conversationId = current.source.conversation!.id!
    if (readVisibleCandidateDraft(`${scopeKey}:conversation:${conversationId}:candidate:${input.candidateEventId}`)) throw changed()
    const ref = { scope: owner.scope, runId: input.runId, candidateEventId: input.candidateEventId, worldGroupId: current.source.worldGroupId, external }
    await assertWorkspaceCommitAuthority(auth)
    if (input.change.kind === 'edit') {
      const { draft } = input.change
      if (current.worldviewRoot) {
        await reviseWorldviewMasterCandidateV2({ scope: owner.scope, eventId: input.candidateEventId, draft, authority: worldviewCandidateAuthorityFromMasterV1(external) })
      } else {
        await updateAgentEventCandidate(input.candidateEventId, owner.scope.projectId, draft, owner.scope, {
          revalidateCreativeArtifact: artifact => revalidateMasterConversationCandidateV1({ draft, ...artifact }),
          revisionProof: { expectedCandidateHash: input.candidateHash, expectedLastSequence: input.expectedLastSequence,
            assertCommitAuthority: external.assertCommitAuthority, async recordRevision(candidateHash) {
              await appendAgentEvent({ ...owner.scope, scope: owner.scope, conversationId, durableRunId: input.runId,
                kind: 'task', content: getProjectCopy().text('/source_9f2ef10007c57f4719b24ced'), payload: { candidateEventId: input.candidateEventId, decision: 'revised',
                  operationFingerprint: external.operationFingerprint, candidateHash } })
            } },
        })
      }
    } else if (input.change.kind === 'reject') {
      await rejectMasterWithWorldviewV2(ref, input.change.reason)
    } else {
      const assertMayDispatch = async () => {
        signal.throwIfAborted()
        await assertWorkspaceCommitAuthority(auth)
        if (prepared.routes !== await fingerprintMcpAuthoringRoutes()) throw changed()
      }
      await assertMayDispatch()
      const adoption = await adoptMasterWithWorldviewV2(ref)
      await advanceMasterConversationCandidateV1({ scope: owner.scope, worldGroupId: ref.worldGroupId, snapshot: adoption.snapshot,
        adoptedEventId: input.candidateEventId, signal, authority: { assertMayDispatch } }).catch(() => { followupPending = true })
      const settled = await settleMasterConversationPhaseV1({ scope: owner.scope, runId: input.runId, signal, assertMayDispatch })
      followupPending ||= !!settled.downstreamError || !settled.verification.accepted
    }
  } finally {
    releaseMasterCopilotScope(scopeKey, scopeOwner)
  }
  await assertWorkspaceCommitAuthority(auth)
  const committed = await recoverMcpLongformCandidateOperation(owner, input, operationId, input.change.kind)
  if (!committed) throw new ProjectCopyError('/source_8310c8abcba8302ad3ebc77b', 'The native candidate operation receipt is unavailable.')
  return followupPending ? { ...committed, message: 'Check the original StoryForge run for remaining authoring or chapter tasks.' } : committed
}
