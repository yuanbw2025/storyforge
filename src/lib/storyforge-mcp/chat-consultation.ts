import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import Dexie from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { readAgentRunV1 } from '../agent/run/event-store'
import { hashCanonicalValue } from '../agent/run/hash'
import { sha256Text } from '../ai/chapter-memory/text-normalization'
import { readChatConsultationContextV2, type ChatConsultationContextV2, type ChatConsultationRequestV2 } from '../character-interaction/consultation-context'
import { adoptChatConsultationV2, cancelChatConsultationV2, CHAT_CONSULTATION_MODEL_CATEGORY_V2, CHAT_CONSULTATION_SKILL_V2,
  CHAT_CONSULTATION_STEP_V2, generateChatConsultationV2, readChatConsultationAdoptionV2, readChatConsultationV2,
  readLatestChatConsultationV2, recoverChatConsultationV2 } from '../character-interaction/consultation-harness'
import { readSavedChatConsultationEvidenceV1 } from '../character-interaction/consultation-evidence'
import type { ChatConsultationProductionEvidenceV1 } from '../character-interaction/consultation-harness'
import type { ChatPlanChangeV1 } from '../character-interaction/consultation-plan'
import type { ChatConversationTurnV1 } from '../character-interaction/draft-service'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorldSourcePurposeCasV1, prepareWorldSourcePurposeCasV1, worldSourcePurposeTransactionTablesV1 } from '../world-engine/source-purpose'
import { assertWorkspaceCommitAuthority, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { readMcpChatAuthoring } from './chat-authoring'
import { assertMcpActualModel, readMcpConfirmedModelConfig, type McpCapturedModel } from './model'
import type { McpResult } from './receipts'

type Owner = WorkspaceOwnershipResolution
type Generate = McpToolArguments['storyforge_chat_authoring_consult_generate']
type Run = McpToolArguments['storyforge_chat_authoring_consult_recover']
type Candidate = McpToolArguments['storyforge_chat_authoring_consult_candidate_read']
type Response = McpToolArguments['storyforge_chat_authoring_consult_response_read']
type Adopt = McpToolArguments['storyforge_chat_authoring_consult_adopt']
type Legacy = McpToolArguments['storyforge_chat_authoring_consult_legacy_read']

export const MCP_CHAT_CONSULT_CATEGORY = CHAT_CONSULTATION_MODEL_CATEGORY_V2
const changed = () => new McpActionError('conflict', new ProjectCopyText('/source_7d3c93638fdb5c1d60f31302', 'Read the current character chat draft and original consultation before proceeding.'))

export interface ChatConsultationConsent {
  title: string
  revision: number
  runId?: number
  question?: string
  contextHash?: string
  priorRunId?: number
  history?: ChatConsultationContextV2['history']
  fragments?: Array<{ key: string; value: string }>
  answer?: string
  changes?: Array<ChatPlanChangeV1 & { before: string | number | undefined }>
  responseHash?: string
  frozen?: { productionId: number; total: number; rows: ChatConsultationProductionEvidenceV1[]; evidenceHash: string }
  legacyTurns?: number
}

export async function readMcpChatConsultationEvidence(owner: Owner, input: McpToolArguments['storyforge_chat_author_consultation_evidence_read']) {
  if (owner.work.kind !== 'character-interaction') throw mcpUnavailable()
  const data = await readSavedChatConsultationEvidenceV1(owner.scope, input.productionId).catch(() => { throw mcpUnavailable() })
  if (!data) throw mcpUnavailable()
  if (data.stateRevision !== input.expectedStateRevision || data.briefRevision !== input.briefRevision ||
    data.briefHash !== input.briefHash || data.sourcePlanHash !== input.sourcePlanHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_fb2223dbafd89b681c689e34', 'Read the current saved chat production and frozen source plan again.'))
  }
  const { productionId, total, rows, title, briefRevision } = data
  const evidenceHash = await hashCanonicalValue(data)
  const consent: ChatConsultationConsent = { title, revision: briefRevision, frozen: { productionId, total, rows, evidenceHash } }
  return { data, consent, evidenceHash }
}

export async function previewMcpChatConsultation(owner: Owner, input: Generate) {
  const { draft, summary } = await readMcpChatAuthoring(owner, input)
  const latest = await readLatestChatConsultationV2(owner.scope)
  if (latest && ['pending', 'unknown', 'ready', 'stale'].includes(latest.status)) {
    const run = await readAgentRunV1(owner.scope, latest.runId)
    if (['planned', 'running', 'paused', 'awaiting_confirmation', 'verifying'].includes(run.projection.state)) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_4c7482b8cb07e2fa0c430a83', 'Recover or end the original consultation before sending a new question.'))
    }
  }
  const request: ChatConsultationRequestV2 = { draftRevision: draft.revision, question: input.question, priorRunId: input.priorRunId ?? null,
    source: input.source ? { ...input.source, draftRevision: draft.revision } : null }
  const context = await readChatConsultationContextV2(owner.scope, request).catch(() => {
    throw new McpActionError('invalid_input', new ProjectCopyText('/source_1bd1d0b0756b4c73f63836fd', 'The selected source fragments or prior consultation do not belong to this draft.'))
  })
  const contextHash = await hashCanonicalValue(context)
  const consent: ChatConsultationConsent = { title: summary.title, revision: summary.revision, question: context.question, contextHash,
    priorRunId: input.priorRunId, history: context.history,
    fragments: context.source?.fragments.map(fragment => ({ key: fragment.fragmentKey, value: fragment.valueJson })) }
  return { request, consent }
}

async function readRun(owner: Owner, runId: number, expectedSequence?: number) {
  const { summary: draft } = await readMcpChatAuthoring(owner)
  const snapshot = await readAgentRunV1(owner.scope, runId).catch(() => { throw mcpUnavailable() })
  if (snapshot.run.productRuntimeSessionId != null || snapshot.run.productBuildId != null ||
    !snapshot.contract.executionBindings?.some(binding => binding.stepId === CHAT_CONSULTATION_STEP_V2 && binding.skillId === CHAT_CONSULTATION_SKILL_V2)) {
    throw mcpUnavailable()
  }
  const { state: runState, lastSequence, terminalReceiptHash } = snapshot.projection
  if (expectedSequence !== undefined && expectedSequence !== lastSequence) throw changed()
  const view = await readChatConsultationV2(owner.scope, runId)
  if (lastSequence !== (await readAgentRunV1(owner.scope, runId)).projection.lastSequence) throw changed()
  const original = view.result?.artifact.originalText
  const responseHash = original === undefined ? null : await sha256Text(original)
  const candidateSaved = snapshot.events.some(event => event.type === 'candidate.persisted' && event.payload.candidateHash === view.candidateHash)
  const candidate = candidateSaved ? view.result?.candidate ?? null : null
  const summary = { runId, status: view.status, runState, lastSequence, expectedRevision: draft.expectedRevision, responseHash,
    candidateHash: candidate ? view.candidateHash : null, candidateFields: candidate?.changes.map(change => change.field) ?? [],
    hasRetainedFailure: !!view.failure, receiptHash: terminalReceiptHash ?? null }
  const consent: ChatConsultationConsent = { title: draft.title, revision: draft.revision, runId }
  return { snapshot, view, candidate, original, summary, consent }
}

export async function getMcpChatConsultation(owner: Owner, runId?: number): Promise<McpResult> {
  if (runId === undefined) {
    await readMcpChatAuthoring(owner)
    const latest = await readLatestChatConsultationV2(owner.scope)
    if (!latest) return { state: 'available', result: { runId: null } }
    runId = latest.runId
  }
  const { summary } = await readRun(owner, runId)
  if (summary.runState === 'cancelled' || summary.runState === 'failed') return { state: summary.runState, result: summary }
  if (summary.status === 'adopted') {
    const proof = await readChatConsultationAdoptionV2(owner.scope, runId)
    if (proof) return { state: 'committed', result: { ...summary, fields: proof.fields, appliedRevision: proof.revision, postStateHash: proof.postStateHash } }
  }
  if (summary.status === 'ready' && summary.candidateHash) return { state: 'candidate_ready', result: summary }
  return { state: 'needs_verification', result: summary }
}

export async function generateMcpChatConsultation(owner: Owner, auth: McpAuthorization, input: Generate,
  approvedContext: string, model: McpCapturedModel | undefined, onRun: (id: number) => Promise<void>) {
  const { request, consent } = await previewMcpChatConsultation(owner, input)
  if (approvedContext !== consent.contextHash) throw changed()
  const config = await readMcpConfirmedModelConfig([model], new ProjectCopyText('/source_f6a1ea245edaad59a2712900', 'Configure a usable character chat authoring model in StoryForge.'))
  const view = await generateChatConsultationV2({ scope: owner.scope, request, config, signal: auth.signal,
    onBoundary: async (point, runId) => { if (point === 'prepared') await onRun(runId) },
    assertDispatch: async actual => {
      const refreshed = await readAuthorizedWorkspace(auth)
      await readMcpChatAuthoring(refreshed, input)
      if (await hashCanonicalValue(await readChatConsultationContextV2(refreshed.scope, request)) !== approvedContext) throw changed()
      await assertMcpActualModel([model], actual, MCP_CHAT_CONSULT_CATEGORY)
      await assertWorkspaceCommitAuthority(auth)
    },
  })
  return getMcpChatConsultation(await readAuthorizedWorkspace(auth), view.runId)
}

export async function readMcpChatConsultationCandidate(owner: Owner, input: Candidate | Adopt) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  if (!run.candidate || run.summary.candidateHash !== input.candidateHash) throw changed()
  const selected = 'fields' in input ? input.fields : undefined
  const changes = run.candidate.changes.filter(change => !selected || selected.includes(change.field))
  if ('expectedRevision' in input && (input.expectedRevision !== run.summary.expectedRevision || run.summary.status !== 'ready' ||
    changes.length !== selected?.length)) throw changed()
  const consent: ChatConsultationConsent = { ...run.consent, answer: run.candidate.answer,
    changes: changes.map(change => ({ ...change, before: run.view.context?.plan[change.field] })) }
  return { ...run, consent }
}

export async function readMcpChatConsultationResponse(owner: Owner, input: Response) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  if (run.original === undefined || run.summary.responseHash !== input.responseHash) throw mcpUnavailable()
  return { original: run.original, consent: { ...run.consent, responseHash: input.responseHash } }
}

export async function readMcpChatConsultationRecovery(owner: Owner, input: Run, end = false) {
  const run = await readRun(owner, input.runId, input.expectedLastSequence)
  const adopted = run.snapshot.events.some(event => event.type === 'adoption.committed')
  if (['completed', 'failed', 'cancelled'].includes(run.summary.runState) ||
    (end ? adopted : !adopted && (run.summary.status !== 'pending' || run.original === undefined && !run.view.failure))) throw changed()
  return run.consent
}

export async function recoverMcpChatConsultation(owner: Owner, auth: McpAuthorization, input: Run) {
  await readMcpChatConsultationRecovery(owner, input)
  await recoverChatConsultationV2(owner.scope, input.runId, { expectedLastSequence: input.expectedLastSequence,
    assertCurrent: () => assertWorkspaceCommitAuthority(auth) })
  return getMcpChatConsultation(await readAuthorizedWorkspace(auth), input.runId)
}

function endReason(operationId: string) { return getProjectCopy().text('/source_6e89d282c3ea1b54ff916027', { p0: operationId }) }

export async function endMcpChatConsultation(owner: Owner, auth: McpAuthorization, input: Run, operationId: string) {
  await readMcpChatConsultationRecovery(owner, input, true)
  await cancelChatConsultationV2(owner.scope, input.runId, { expectedLastSequence: input.expectedLastSequence, reason: endReason(operationId),
    assertCommit: transaction => assertWorkspaceCommitAuthority(auth, transaction) })
  return getMcpChatConsultation(await readAuthorizedWorkspace(auth), input.runId)
}

export async function recoverMcpChatConsultationEnd(owner: Owner, runId: number, operationId: string) {
  const { snapshot, summary } = await readRun(owner, runId)
  if (summary.runState === 'cancelled' && snapshot.events.some(event => event.type === 'run.cancelled' && event.payload.reason === endReason(operationId))) {
    return { state: 'cancelled' as const, result: summary }
  }
}

export async function recoverMcpChatConsultationAdoption(owner: Owner, runId: number, operationId: string) {
  await readRun(owner, runId)
  const proof = await readChatConsultationAdoptionV2(owner.scope, runId).catch(() => undefined)
  if (proof?.operationId !== operationId) return undefined
  const { operationId: _, ...result } = proof
  return { runId, ...result }
}

export async function adoptMcpChatConsultation(owner: Owner, auth: McpAuthorization, input: Adopt, operationId: string) {
  const run = await readMcpChatConsultationCandidate(owner, input)
  const { draft } = await readMcpChatAuthoring(owner, input)
  const witness = run.view.context?.source && draft.worldReleaseId ? await prepareWorldSourcePurposeCasV1({ worldReleaseId: draft.worldReleaseId,
    expectedProjectId: owner.scope.projectId, expectedWorldId: owner.scope.worldId, purpose: 'character-interaction', proof: draft.sourcePurpose }) : undefined
  await adoptChatConsultationV2({ scope: owner.scope, runId: input.runId, expectedCandidateHash: input.candidateHash, fields: input.fields,
    authority: { operationId, expectedLastSequence: input.expectedLastSequence, tables: witness ? worldSourcePurposeTransactionTablesV1() : [],
      assertCommit: async transaction => {
        if (witness) await Dexie.waitFor(assertWorldSourcePurposeCasV1(witness, transaction))
        await assertWorkspaceCommitAuthority(auth, transaction)
      },
    },
  })
  const actual = await recoverMcpChatConsultationAdoption(await readAuthorizedWorkspace(auth), input.runId, operationId)
  if (!actual) throw new ProjectCopyError('/source_361443327af41b30e5b90354', 'The original character chat consultation adoption could not be verified.')
  return actual
}

export async function readMcpChatConsultationLegacy(owner: Owner, input: Legacy) {
  const { draft, summary } = await readMcpChatAuthoring(owner, input)
  const original = JSON.parse(draft.conversationJson) as ChatConversationTurnV1[]
  const before = input.beforeTurnId === undefined ? original.length : original.findIndex(turn => turn.id === input.beforeTurnId)
  if (before < 0) throw mcpUnavailable()
  const start = Math.max(0, before - 30)
  const turns = original.slice(start, before).map(({ id, question, answer, error, createdAt, archived }) => ({ id, question, answer, error, createdAt, archived }))
  return { turns, nextBeforeTurnId: start > 0 ? turns[0]?.id : null,
    consent: { title: summary.title, revision: summary.revision, legacyTurns: turns.length } satisfies ChatConsultationConsent }
}
