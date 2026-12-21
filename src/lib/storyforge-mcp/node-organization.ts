import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import {
  adoptChapterOrganizationSelection,
  parseChapterOrganizationOutput,
  persistChapterOrganizationCandidate,
  readChapterOrganizationNodeDecisionV1,
  selectAllChapterOrganizationCandidates,
  type ChapterOrganizationCandidate,
  type ChapterOrganizationRun,
} from '../agent/chapter-organization'
import { buildChapterOrganizationRunContractV1, hashChapterOrganizationPostStateForContractV2 } from '../agent/run/chapter-organization-durable'
import { hashCanonicalValueInTransactionV1 as hash } from '../agent/run/hash'
import { hashChapterText, normalizeChapterText } from '../ai/chapter-memory/text-normalization'
import { captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import { readOrganizationChapterRosterV1 } from '../node-authoring/chapter-source'
import type { AuthoringCandidateDomain } from '../node-authoring/contracts'
import { readChapterContinuityTargetsV1 } from '../node-authoring/domain-execution'
import { parseAgentEventPayload, type AgentEvent } from '../types'
import type { NodeOrganizationReceiptV1 } from '../types/snapshot'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { readOwnedRows } from '../workspace/scope'
import { McpActionError } from './authorization'

type Owner = WorkspaceOwnershipResolution
type Domain = Extract<AuthoringCandidateDomain, { kind: 'chapter-organization' }>
type NodeRef = { flowId: number; runId: number; nodeId: string; candidateHash: string }

const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_7217313e753e6f4acc8c159e', 'The original native chapter organization or its source changed.'))

const editableDomains = ['stateDiffs', 'facts', 'inventoryEvents', 'storyEvents', 'relations', 'foreshadowUpdates'] as const

export function readMcpNodeOrganization(owner: Owner, ref: Omit<NodeRef, 'candidateHash'>) {
  return readChapterOrganizationNodeDecisionV1(owner.scope, decision => decision.flowId === ref.flowId && decision.runId === ref.runId && decision.nodeId === ref.nodeId)
}

export async function recoverMcpNodeOrganizationProgress(owner: Owner, operationId: string) {
  const run = await readChapterOrganizationNodeDecisionV1(owner.scope, decision => decision.operationId === operationId)
  if (!run) return undefined
  const { flowId, runId, nodeId, written, inFlight } = run.candidate.nodeDecision!
  return { state: 'needs_verification' as const, result: { flowId, runId, nodeId, chapterId: run.candidate.chapterId,
    organization: { candidateEventId: run.event.id, conversationId: run.conversation.id, written, domainStatus: run.candidate.domainStatus,
      unresolvedDomain: inFlight, originalOperationId: operationId } } }
}

async function rereadChapter(owner: Owner, domain: Domain, worldGroupId: number | null) {
  const eligible = await readChapterContinuityTargetsV1(owner.scope, worldGroupId, '')
  const match = eligible.find(({ chapter }) => chapter.id === domain.chapterId)
  if (!match || await hashChapterText(match.chapter.content) !== domain.sourceTextHash) throw changed()
  return match.chapter
}

export async function prepareMcpNodeOrganizationDecision(owner: Owner, ref: NodeRef, input: {
  domain: Domain; draft: string; worldGroupId: number | null; resumeOperationId?: string; existing?: ChapterOrganizationRun
}) {
  const { domain, draft, worldGroupId, existing, resumeOperationId } = input
  const chapter = await rereadChapter(owner, domain, worldGroupId)
  if (existing) {
    const origin = existing.candidate.nodeDecision!
    if (resumeOperationId !== origin.operationId || origin.candidateHash !== ref.candidateHash || origin.inFlight) throw changed()
    return { candidate: existing.candidate, existingId: existing.event.id, previous: origin, contentRevision: null }
  }
  if (resumeOperationId) throw changed()
  let candidate: ChapterOrganizationCandidate
  try {
    const frozen = JSON.parse(domain.candidateJson) as ChapterOrganizationCandidate
    const edit = JSON.parse(draft) as ChapterOrganizationCandidate
    if (frozen.chapterId !== chapter.id || frozen.projectId !== owner.scope.projectId || frozen.worldGroupId !== worldGroupId
      || frozen.sourceTextHash !== domain.sourceTextHash || edit.chapterId !== frozen.chapterId || edit.projectId !== frozen.projectId
      || edit.worldGroupId !== worldGroupId || edit.sourceTextHash !== frozen.sourceTextHash) throw changed()
    if (hash(edit) === hash(frozen)) candidate = frozen
    else {
      const { characters, visibleRelations, foreshadows } = await readOrganizationChapterRosterV1(owner.scope, worldGroupId)
      const validated = parseChapterOrganizationOutput({ projectId: frozen.projectId, chapterId: frozen.chapterId, chapterTitle: chapter.title,
        worldGroupId, chapterText: normalizeChapterText(chapter.content), sourceTextHash: domain.sourceTextHash,
        characters, existingRelations: visibleRelations, foreshadows, budget: frozen.budget, createdAt: frozen.createdAt,
        raw: JSON.stringify({ ...Object.fromEntries(editableDomains.map(key => [key, edit[key]])),
          facts: edit.facts.map(row => ({ subject: row.subjectName, predicate: row.predicate, value: row.value, quote: row.sourceQuote, object: row.objectName })),
          storyline: edit.storyline }) })
      if (!validated || editableDomains.some(key => !Array.isArray(edit[key]) || edit[key].length !== validated[key].length)
        || (['progress', 'crossings', 'newArcs'] as const).some(key => (edit.storyline?.[key]?.length ?? 0) !== (validated.storyline?.[key]?.length ?? 0))) {
        throw new ProjectCopyError('/source_544743229885467807610d69', 'The saved draft contains an invalid target or manuscript quotation.')
      }
      candidate = validated
    }
  } catch (error) {
    if (error instanceof McpActionError) throw error
    throw new McpActionError('invalid_input', error instanceof Error ? error.message : new ProjectCopyText('/source_0a5e5717378ad0544f686b66', 'Review the saved organization draft.'))
  }
  if (!Object.values(selectAllChapterOrganizationCandidates(candidate)).some(indexes => indexes.length)) {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_413ac0e33a10939e3a658e29', 'Select a native organization candidate with changes to review.'))
  }
  return { candidate, existingId: undefined, previous: undefined,
    contentRevision: (await captureWorkspaceContentRevisionV1({ scope: owner.scope, worldGroupId })).vectorHash }
}

type Decision = Awaited<ReturnType<typeof prepareMcpNodeOrganizationDecision>>

async function readOriginalOrganizationConfirmation(owner: Owner, run: ChapterOrganizationRun) {
  const origin = run.candidate.nodeDecision!
  const events = await readOwnedRows<AgentEvent>(owner.scope, 'agentEvents', { owner: 'work' })
  for (const row of events) {
    if (row.kind !== 'confirmation' || row.conversationId !== run.conversation.id) continue
    const evidence = parseAgentEventPayload<{ operationId?: string; written?: typeof origin.written; domainStatus?: typeof run.candidate.domainStatus }>(row, {})
    if (evidence.operationId === origin.operationId && hash(evidence.written) === hash(origin.written)
      && hash(evidence.domainStatus) === hash(run.candidate.domainStatus)) return row
  }
}

export async function verifyMcpNodeOrganizationReceipt(owner: Owner, receipt: NodeOrganizationReceiptV1) {
  const run = await readChapterOrganizationNodeDecisionV1(owner.scope, decision => decision.operationId === receipt.originalOperationId)
  return run?.event.id === receipt.candidateEventId && run.conversation.id === receipt.conversationId
    && run.candidate.chapterId === receipt.chapterId && hash(run.candidate.domainStatus) === hash(receipt.domainStatus)
    && hash(run.candidate.nodeDecision?.written) === hash(receipt.written)
    && (await readOriginalOrganizationConfirmation(owner, run))?.id === receipt.confirmationEventId
}

export async function executeMcpNodeOrganizationDecision(owner: Owner, ref: NodeRef, domain: Domain, operationId: string, decision: Decision,
  assertMayWrite: () => Promise<void>): Promise<NodeOrganizationReceiptV1> {
  const { scope } = owner
  const worldGroupId = decision.candidate.worldGroupId
  const assertSource = async () => { await assertMayWrite(); await rereadChapter(owner, domain, worldGroupId) }
  await assertSource()
  let run = await readMcpNodeOrganization(owner, ref)
  if (run) {
    if (run.event.id !== decision.existingId || hash(run.candidate) !== hash(decision.candidate)) throw changed()
  } else {
    const revision = await captureWorkspaceContentRevisionV1({ scope, worldGroupId })
    if (decision.existingId || decision.contentRevision !== revision.vectorHash) throw changed()
    run = await persistChapterOrganizationCandidate({ ...decision.candidate, nodeDecision: { ...ref, operationId, inFlight: null, written: {} } }, { scope })
  }
  let confirmation = await readOriginalOrganizationConfirmation(owner, run)
  if (!confirmation) {
    const result = await adoptChapterOrganizationSelection({ run, selection: selectAllChapterOrganizationCandidates(run.candidate),
      authority: { operationId: run.candidate.nodeDecision!.operationId, assertMayWrite: assertSource, scope, checkpointNodeDecision: true } })
    run = result.run
    confirmation = await readOriginalOrganizationConfirmation(owner, run)
  }
  const { nodeDecision, chapterId, domainStatus } = run.candidate
  if (!confirmation?.id || !nodeDecision || nodeDecision.inFlight || Object.values(domainStatus).some(status => status === 'failed' || status === 'pending')) {
    throw new ProjectCopyError('/source_fae4cdfb450988975eda190f', 'The original organization decision needs verification.')
  }
  const postStateHash = await hashChapterOrganizationPostStateForContractV2({ scope, chapterId, contract: buildChapterOrganizationRunContractV1({
    projectId: scope.projectId, worldGroupId, chapterId, runtimeBindingHash: ref.candidateHash,
  }) })
  return { originalOperationId: nodeDecision.operationId, candidateEventId: run.event.id!, conversationId: run.conversation.id!,
    confirmationEventId: confirmation.id, chapterId, written: nodeDecision.written, domainStatus, postStateHash }
}
