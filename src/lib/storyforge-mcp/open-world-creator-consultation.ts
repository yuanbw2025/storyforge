import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { Transaction } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import {
  applyTextOpenWorldCreatorBriefSynthesisV1, generateTextOpenWorldCreatorBriefCandidateV1, listTextOpenWorldCreatorBriefRunsV1,
  prepareTextOpenWorldCreatorBriefCandidateRestoreV1, readTextOpenWorldCreatorBriefRunEvidenceV1, readTextOpenWorldCreatorBriefRunV1,
  readTextOpenWorldCreatorBriefSessionV1, readTextOpenWorldCreatorConsultationUsageV1, recoverLatestTextOpenWorldCreatorBriefSessionV1,
  recoverTextOpenWorldCreatorBriefCandidateV1, restoreTextOpenWorldCreatorBriefCandidateV1, saveTextOpenWorldCreatorBriefDraftV1, TEXT_OPEN_WORLD_CREATOR_BRIEF_MODEL_CATEGORY_V1,
  type TextOpenWorldCreatorBriefSessionV1,
} from '../open-world/creator-brief'
import { assertTextOpenWorldCreatorBriefLifecycleV1 } from '../open-world/creator-brief-lifecycle'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { effectiveWorkKind } from '../workspace/work-kind'
import { assertWorldSourcePurposeCasV1, prepareWorldSourcePurposeCasV1, worldSourcePurposeTransactionTablesV1 } from '../world-engine/source-purpose'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import { previewMcpOpenWorldCreatorDraftEdit, readMcpOpenWorldCreatorDraft, recoverMcpOpenWorldCreatorEdit } from './open-world-creator'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type List = McpToolArguments['storyforge_open_world_creator_consultation_list']
type Read = McpToolArguments['storyforge_open_world_creator_consultation_read']
type Generate = McpToolArguments['storyforge_open_world_creator_consultation_generate']
type Change = McpToolArguments['storyforge_open_world_creator_consultation_change']

export const MCP_CREATOR_CONSULTATION_CATEGORY = TEXT_OPEN_WORLD_CREATOR_BRIEF_MODEL_CATEGORY_V1
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_0a018889ecbd5f884c74c198', 'Read the current Creator consultation, draft and original Run again.'))

async function readSession(owner: Owner, conversationId?: number) {
  const session = conversationId === undefined ? await recoverLatestTextOpenWorldCreatorBriefSessionV1([owner.scope])
    : await readTextOpenWorldCreatorBriefSessionV1(owner.scope, conversationId)
  if (!session) return null
  const worldOwned = owner.project.workspacePurpose === 'world-engine' && session.sourceBinding.kind === 'world-release'
  const legacyOwned = owner.project.workspacePurpose === 'independent-work' && effectiveWorkKind(owner.work) === 'novel' && session.sourceBinding.kind === 'novel'
  if (!worldOwned && !legacyOwned) throw mcpUnavailable()
  return session
}

function conversationEvidence(session: TextOpenWorldCreatorBriefSessionV1) {
  return { conversationId: session.conversation.id, productionId: session.production.id, sourceBindingHash: session.sourceBindingHash,
    sourceKind: session.sourceBinding.kind, draft: session.draft, candidate: session.candidate, candidateRunId: session.candidateRunId,
    confirmedBriefHash: session.confirmedBrief?.briefHash ?? null }
}

async function describeRun(session: TextOpenWorldCreatorBriefSessionV1, runId: number, expectedRunSequence?: number) {
  const snapshot = await readTextOpenWorldCreatorBriefRunV1(session, runId).catch(() => { throw mcpUnavailable() })
  const { lastSequence, state } = snapshot.projection
  if (expectedRunSequence !== undefined && lastSequence !== expectedRunSequence) throw changed()
  const candidate = await recoverTextOpenWorldCreatorBriefCandidateV1({ scope: session.scope, runId })
  if (candidate && candidate.sourceBindingHash !== session.sourceBindingHash) throw mcpUnavailable()
  const evidence = await Promise.all(snapshot.events.map(async event => {
    if (event.type !== 'evidence.artifact.recorded') return null
    const { artifactKind, contentHash, attempt } = event.payload
    if (artifactKind !== 'raw-response' && artifactKind !== 'tool-result') return null
    if (artifactKind === 'tool-result') {
      // Other native tool-result envelopes can carry a transport handle.
      const raw = await readAgentRunArtifactExactV1({ projectId: session.scope.projectId, artifactKind, contentHash }).catch(() => undefined)
      if (!raw || JSON.parse(raw).version !== 'creation-model-observation-v1') return null
    }
    return { kind: artifactKind === 'raw-response' ? 'response' as const : 'observation' as const,
      attempt, eventSequence: event.sequence, evidenceHash: contentHash }
  }))
  if ((await readTextOpenWorldCreatorBriefRunV1(session, runId)).projection.lastSequence !== lastSequence) throw changed()
  const { contractHash, createdAt } = snapshot.run
  const summary = { runId, state, runSequence: lastSequence, createdAt, contractHash, candidateHash: candidate?.candidateHash ?? null,
    activeCandidate: !!candidate && session.candidateRunId === runId && session.candidate?.candidateHash === candidate.candidateHash,
    retainedCandidate: !!candidate && state === 'running', receipts: evidence.filter(item => item !== null),
    terminalReceiptHash: snapshot.projection.terminalReceiptHash ?? null }
  return { candidate, summary }
}

export async function listMcpCreatorConsultations(owner: Owner, input: List) {
  const session = await readSession(owner, input.conversationId)
  if (!session) {
    if (input.conversationId !== undefined) throw mcpUnavailable()
    return { conversationId: null, runs: [], nextBeforeRunId: null }
  }
  const available = (await listTextOpenWorldCreatorBriefRunsV1(session)).sort((a, b) => b.id! - a.id!)
  if (input.beforeRunId !== undefined && !available.some(run => run.id === input.beforeRunId)) throw mcpUnavailable()
  const selected = available.filter(run => run.id! < (input.beforeRunId ?? Infinity)).slice(0, 21)
  const usage = await readTextOpenWorldCreatorConsultationUsageV1(session)
  const runs = await Promise.all(selected.slice(0, 20).map(async row => {
    const { summary } = await describeRun(session, row.id!)
    return { ...summary, calls: usage.calls.filter(call => call.runId === row.id) }
  }))
  const current = await readSession(owner, session.conversation.id)
  if (current?.lastEventSequence !== session.lastEventSequence) throw changed()
  return { conversationId: session.conversation.id, productionId: session.production.id, title: session.draft.gameTitle,
    sequence: session.lastEventSequence, draftHash: await hashCanonicalValue(session.draft), sourceBindingHash: session.sourceBindingHash,
    sourceKind: session.sourceBinding.kind, snapshotHash: await hashCanonicalValue(conversationEvidence(session)),
    candidateRunId: session.candidateRunId, confirmedBriefHash: session.confirmedBrief?.briefHash ?? null,
    unresolvedRequests: usage.unresolvedRequests, runs, nextBeforeRunId: selected.length > 20 ? selected[19].id : null }
}

export async function readMcpCreatorConsultation(owner: Owner, input: Read) {
  const session = await readSession(owner, input.conversationId)
  if (!session) throw mcpUnavailable()
  const { evidence } = input
  const title = session.draft.gameTitle
  if (evidence.kind === 'conversation') {
    const data = conversationEvidence(session)
    if (session.lastEventSequence !== evidence.sequence || await hashCanonicalValue(data) !== evidence.snapshotHash) throw changed()
    return { title, value: JSON.stringify(data), filename: `storyforge-creator-conversation-${input.conversationId}.json`,
      summary: { sequence: evidence.sequence, snapshotHash: evidence.snapshotHash } }
  }
  const { runId, runSequence } = evidence
  const { candidate, summary } = await describeRun(session, runId, runSequence)
  const filename = `storyforge-creator-consultation-${runId}-${evidence.kind}.json`
  if (evidence.kind === 'candidate') {
    if (!candidate || candidate.candidateHash !== evidence.candidateHash) throw changed()
    return { title, value: JSON.stringify(candidate), filename, summary }
  }
  if (evidence.kind === 'run') {
    const detail = await readTextOpenWorldCreatorBriefRunEvidenceV1(session, runId)
    if (detail.snapshot.projection.lastSequence !== runSequence || (await readTextOpenWorldCreatorBriefRunV1(session, runId)).projection.lastSequence !== runSequence) throw changed()
    return { title, value: JSON.stringify(detail), filename, summary }
  }
  if (!summary.receipts.some(row => row.kind === evidence.kind && row.evidenceHash === evidence.evidenceHash)) throw changed()
  const value = await readAgentRunArtifactExactV1({ projectId: session.scope.projectId,
    artifactKind: evidence.kind === 'response' ? 'raw-response' : 'tool-result', contentHash: evidence.evidenceHash }).catch(() => { throw mcpUnavailable() })
  return { title, value, filename, summary: { ...summary, evidenceHash: evidence.evidenceHash }, exactHash: evidence.evidenceHash }
}

async function activeDraft(owner: Owner, input: { conversationId: number; sequence: number; draftHash: string }) {
  const current = await readMcpOpenWorldCreatorDraft(owner, input)
  if (current.session.sourceIssue || current.session.selection?.sourceKind !== 'world-release') throw mcpUnavailable()
  await assertTextOpenWorldCreatorBriefLifecycleV1({ scope: owner.scope, production: current.session.production, phase: 'revise' }).catch(() => { throw changed() })
  return { ...current, selection: current.session.selection }
}

export async function previewMcpCreatorConsultationGeneration(owner: Owner, input: Generate) {
  const current = await activeDraft(owner, input)
  const draft = input.draft ? (await previewMcpOpenWorldCreatorDraftEdit(owner, { ...input, draft: input.draft })).draft : current.session.draft
  const review = { source: current.session.sourceSummary, draft, followUp: input.followUp ?? null,
    priorSynthesis: current.session.candidate?.synthesis ?? null, maximumModelCalls: 2 }
  return { ...current, draft, review, reviewHash: await hashCanonicalValue(review) }
}

async function consultationAuthority(auth: McpAuthorization, selected: Awaited<ReturnType<typeof activeDraft>>, operationId: string) {
  const { selection, session } = selected
  const world = await prepareWorldSourcePurposeCasV1({ worldReleaseId: selection.localReleaseRecordId, expectedProjectId: session.scope.projectId,
    expectedWorldId: session.scope.worldId, purpose: 'text-open-world', proof: selection.preview.sourcePurpose })
  return { operationId, tables: worldSourcePurposeTransactionTablesV1(), assertMayCommit: async (transaction?: Transaction) => {
    await assertWorldSourcePurposeCasV1(world, transaction)
    await assertWorkspaceCommitAuthority(auth, transaction)
  } }
}

export async function recoverMcpCreatorConsultation(owner: Owner, conversationId: number, operationId: string) {
  const receipt = await recoverMcpOpenWorldCreatorEdit(owner, operationId)
  if (receipt?.conversationId !== conversationId) return undefined
  if (receipt.kind === 'candidate-saved') return { state: 'candidate_ready' as const, result: receipt }
  if (receipt.kind === 'draft-saved') return { state: 'committed' as const, result: receipt }
}

export async function readMcpCreatorConsultationOutcome(owner: Owner, conversationId: number, runId: number): Promise<McpResult> {
  const session = await readSession(owner, conversationId)
  if (!session) throw mcpUnavailable()
  const { summary } = await describeRun(session, runId)
  const result = { ...summary, conversationId, sequence: session.lastEventSequence, draftHash: await hashCanonicalValue(session.draft) }
  if (summary.state === 'failed' || summary.state === 'cancelled') return { state: summary.state, result }
  return { state: summary.activeCandidate ? 'candidate_ready' : 'needs_verification', result }
}

export async function generateMcpCreatorConsultation(owner: Owner, auth: McpAuthorization, input: Generate, operationId: string,
  reviewHash: string, model: McpCapturedModel | undefined, onRun: (runId: number) => Promise<void>) {
  const current = await previewMcpCreatorConsultationGeneration(owner, input)
  if (current.reviewHash !== reviewHash) throw changed()
  const modelConfig = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_a5bba6bda6e17c3e7e771369', 'Configure the native Creator consultation model in StoryForge.'))
  const authority = await consultationAuthority(auth, current, operationId)
  await generateTextOpenWorldCreatorBriefCandidateV1({ session: current.session, draft: current.draft, followUp: input.followUp,
    aiConfig: modelConfig, signal: auth.signal, authority: { ...authority, expectedSequence: input.sequence, onRun,
      assertMayDispatch: async actual => {
        await assertMcpActualModel([model], actual, MCP_CREATOR_CONSULTATION_CATEGORY)
        await authority.assertMayCommit()
      },
    },
  })
  const actual = await recoverMcpCreatorConsultation(await readAuthorizedWorkspace(auth), input.conversationId, operationId)
  if (actual?.state !== 'candidate_ready') throw new ProjectCopyError('/source_ddff987f4bc0967dcb1ba807', 'The original Creator consultation candidate could not be verified.')
  return actual
}

export async function previewMcpCreatorConsultationChange(owner: Owner, input: Change) {
  const current = await activeDraft(owner, input)
  const restore = { session: current.session, runId: input.runId, candidateHash: input.candidateHash,
    expectedSequence: input.sequence, expectedRunSequence: input.runSequence }
  if (input.action === 'restore') {
    const { candidate } = await prepareTextOpenWorldCreatorBriefCandidateRestoreV1(restore).catch(() => { throw changed() })
    return { ...current, action: input.action, restore, candidate, proposedDraft: current.session.draft } as const
  }
  const { candidate, summary } = await describeRun(current.session, input.runId, input.runSequence)
  if (!candidate || candidate.candidateHash !== input.candidateHash || !summary.activeCandidate) throw changed()
  const proposedDraft = applyTextOpenWorldCreatorBriefSynthesisV1(current.session.draft, candidate.synthesis)
  return { ...current, action: input.action, candidate, proposedDraft } as const
}

export async function applyMcpCreatorConsultationChange(owner: Owner, auth: McpAuthorization, input: Change, operationId: string) {
  const current = await previewMcpCreatorConsultationChange(owner, input)
  const authority = await consultationAuthority(auth, current, operationId)
  if (current.action === 'apply') {
    await saveTextOpenWorldCreatorBriefDraftV1({ session: current.session, draft: current.proposedDraft }, { ...authority, expectedSequence: input.sequence })
    const actual = await recoverMcpCreatorConsultation(await readAuthorizedWorkspace(auth), input.conversationId, operationId)
    if (actual?.state !== 'committed' || actual.result.draftHash !== await hashCanonicalValue(current.proposedDraft)) {
      throw new ProjectCopyError('/source_4d297e4231971ec50f8ea4ec', 'The original Creator draft adoption could not be verified.')
    }
    return actual
  }
  await restoreTextOpenWorldCreatorBriefCandidateV1(current.restore, authority)
  const actual = await recoverMcpCreatorConsultation(await readAuthorizedWorkspace(auth), input.conversationId, operationId)
  if (actual?.state !== 'candidate_ready') throw new ProjectCopyError('/source_8aff852ce2bb309d7d6b4687', 'The restored Creator consultation candidate could not be verified.')
  return actual
}
