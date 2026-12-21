import { getProjectCopy } from '../../i18n/project-copy-browser'
import { ProjectCopyError, ProjectCopyText } from '../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { useBackupStore } from '../../stores/backup'
import { useAIConfigStore } from '../../stores/ai-config'
import {
  authorizeChapterPostAdoptionV1, beginChapterPostAdoptionOrganizationAdoptionV1, CHAPTER_POST_ADOPTION_STEP_IDS_V1,
  commitChapterPostAdoptionOrganizationV1, readChapterPostAdoptionChainStatusV1, rejectChapterPostAdoptionAuthorizationV1,
  rejectChapterPostAdoptionOrganizationAdoptionV1,
  verifyChapterPostAdoptionRunV1, type ChapterPostAdoptionDurableEvidenceV1,
} from '../agent/run/chapter-post-adoption-durable'
import { adoptChapterOrganizationSelection, readLatestChapterOrganizationRun,
  type ChapterOrganizationCandidate, type ChapterOrganizationSelection } from '../agent/chapter-organization'
import { hashChapterOrganizationCandidateV1 } from '../agent/run/chapter-organization-durable'
import { readLatestProseGenerationCandidateV1 } from '../agent/run/prose-generation-durable'
import { hashCanonicalValue } from '../agent/run/hash'
import { AgentRunStoreError } from '../agent/run/event-store'
import { buildChapterPostAdoptionResumePlanV1 } from '../agent/run/chapter-post-adoption-resume'
import { readAgentRunArtifactExactV1 } from '../memory/artifact-store'
import { hashChapterText } from '../ai/chapter-memory/text-normalization'
import { readWorkPostAdoptionSettingsV1 } from '../prose/post-adoption-policy'
import { prepareChapterPostAdoptionV1, runChapterPostAdoptionV1 } from '../prose/post-adoption-runner'
import type { AgentEvent } from '../types'
import type { AgentRunProjectionV1 } from '../types/agent-run'
import { readOwnedRows } from '../workspace/scope'
import { htmlToPlainText } from '../utils/html'
import type { WorkspaceOwnershipResolution } from '../workspace/ownership'
import { assertWorkspaceCommitAuthority, guardMcpTransaction, McpActionError, mcpUnavailable, readAuthorizedWorkspace, type McpAuthorization } from './authorization'
import { authorRunCancellationFingerprint, hasAuthorRunCancellation } from './author-run-cancellation'
import { readMcpChapter } from './chapters'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import { chapterFor, proseRun } from './prose'

type Owner = WorkspaceOwnershipResolution
type Status = McpToolArguments['storyforge_work_chapter_after_status']
type Response = McpToolArguments['storyforge_work_chapter_after_response_read']
type Adopt = McpToolArguments['storyforge_work_chapter_after_candidate_adopt']
type CandidateRef = McpToolArguments['storyforge_work_chapter_after_candidate_read']
type Run = McpToolArguments['storyforge_work_chapter_after_run']
type Skip = McpToolArguments['storyforge_work_chapter_after_skip']

function chapterAfterStepsSucceeded(projection: AgentRunProjectionV1) {
  return Object.values(projection.steps).every(step => step.status === 'succeeded')
}

async function readChain(owner: Owner, args: Status) {
  const chapter = await chapterFor(owner, args.chapterId)
  const parent = await proseRun(owner, { chapterId: args.chapterId, runId: args.parentRunId })
  const chain = await readChapterPostAdoptionChainStatusV1({ scope: owner.scope, chapterId: args.chapterId, parentRunId: args.parentRunId })
  return { chapter, parent, chain }
}

export async function getMcpChapterAfterStatus(owner: Owner, args: Status) {
  const { chain, parent } = await readChain(owner, args)
  const settings = await readWorkPostAdoptionSettingsV1(owner.scope)
  const child = chain.child?.projection
  return { chapterId: args.chapterId, parentRunId: args.parentRunId,
    parentReceiptHash: parent.projection.terminalReceiptHash ?? null, state: chain.state, policy: settings.policy,
    taskTypes: settings.taskTypes, childRunId: chain.child?.run.id ?? null, lastSequence: child?.lastSequence ?? null,
    receiptHash: child?.terminalReceiptHash ?? null,
    originalResponses: chain.child?.events.flatMap(event => event.type === 'evidence.artifact.recorded' && event.payload.artifactKind === 'raw-response'
      ? [{ responseHash: event.payload.contentHash, stepId: event.payload.stepId, attempt: event.payload.attempt }] : []) ?? [],
    steps: Object.entries(child?.steps ?? {}).map(([stepId, step]) => ({
      stepId, status: step.status, attempt: step.attempt, candidateHash: step.candidateHash ?? null,
    })) }
}

export async function previewMcpChapterAfterSkip(owner: Owner, args: Skip) {
  const { chapter, parent, chain } = await readChain(owner, args)
  const child = chain.child
  if (child?.run.id !== args.childRunId || child.contract.scope.chapterIds?.[0] !== args.chapterId) throw mcpUnavailable()
  const step = child.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization]
  const authorization = child.contract.automationAuthorization
  if (chain.state !== 'downstream-suggested' || !authorization || authorization.mode !== 'author-confirmed'
    || step?.candidateHash !== authorization.taskKey || child.projection.lastSequence !== args.expectedLastSequence
    || parent.projection.terminalReceiptHash !== args.parentReceiptHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_19891653338c309988e74b90', 'Read the current pending after-chapter suggestion before requesting a skip.'))
  }
  return { chapter, child }
}

export async function recoverMcpChapterAfterSkip(owner: Owner, args: Pick<Skip, 'chapterId' | 'parentRunId' | 'childRunId'>, operationId: string) {
  const { chain } = await readChain(owner, args)
  const child = chain.child
  if (child?.run.id !== args.childRunId || child.contract.scope.chapterIds?.[0] !== args.chapterId
    || child.projection.state !== 'cancelled' || !hasAuthorRunCancellation(child.events, operationId)
    || child.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.authorization]?.confirmation !== 'reject'
    || !child.projection.memorySettlement?.receiptHash) return undefined
  return { state: 'cancelled' as const, result: {
    chapterId: args.chapterId, parentRunId: args.parentRunId, childRunId: args.childRunId,
    lastSequence: child.projection.lastSequence, chainState: 'downstream-skipped',
    settlementReceiptHash: child.projection.memorySettlement.receiptHash,
  } }
}

export async function skipMcpChapterAfter(owner: Owner, auth: McpAuthorization, args: Skip, operationId: string) {
  const { child } = await previewMcpChapterAfterSkip(owner, args)
  let guarded = false
  try {
    await rejectChapterPostAdoptionAuthorizationV1({
      scope: owner.scope, snapshot: child, operationFingerprint: authorRunCancellationFingerprint(operationId),
      assertCommitAuthority(transaction) {
        if (!guarded) {
          guardMcpTransaction(auth, transaction)
          guarded = true
        }
        return assertWorkspaceCommitAuthority(auth, transaction)
      },
    })
  } catch (error) {
    if (error instanceof AgentRunStoreError && ['sequence_conflict', 'post_adoption_stale'].includes(error.code)) {
      throw new McpActionError('conflict', error.message)
    }
    throw error
  }
  const actual = await recoverMcpChapterAfterSkip(await readAuthorizedWorkspace(auth), args, operationId)
  if (!actual) throw new ProjectCopyError('/source_0882e2aeb9c550f332e46dce', 'The native after-chapter skip could not be verified.')
  return actual
}

export async function readMcpChapterAfterCandidate(owner: Owner, args: CandidateRef) {
  const { chain, chapter } = await readChain(owner, args)
  if (chain.state === 'upstream-invalid' || chain.child?.run.id !== args.childRunId) throw mcpUnavailable()
  const step = chain.child.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  const stored = await readLatestChapterOrganizationRun({ projectId: owner.scope.projectId, chapterId: args.chapterId, runId: args.childRunId })
  if (!stored?.candidate.durable || step?.candidateHash !== args.candidateHash || stored.candidate.durable.candidateHash !== args.candidateHash
    || await hashChapterOrganizationCandidateV1(stored.candidate) !== args.candidateHash) throw mcpUnavailable()
  return { chapter, snapshot: chain.child, ...stored }
}

export async function previewMcpChapterAfterAdoption(owner: Owner, args: Adopt) {
  const current = await readMcpChapterAfterCandidate(owner, args)
  if (current.snapshot.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]?.status !== 'awaiting_confirmation') {
    throw new McpActionError('conflict', new ProjectCopyText('/source_16465357b2b833efcc0d0dcd', 'Review the original organization candidate before starting a new author decision.'))
  }
  const { candidate } = current
  const available = { stateDiffs: candidate.stateDiffs, facts: candidate.facts, inventoryEvents: candidate.inventoryEvents,
    storyEvents: candidate.storyEvents, relations: candidate.relations, foreshadowUpdates: candidate.foreshadowUpdates,
    storylineProgress: candidate.storyline?.progress ?? [], storylineCrossings: candidate.storyline?.crossings ?? [],
    newStoryArcs: candidate.storyline?.newArcs ?? [] }
  const selection: ChapterOrganizationSelection = { stateDiffs: [], facts: [], inventoryEvents: [], storyEvents: [], relations: [],
    foreshadowUpdates: [], ...args.selection }
  const reviewed = Object.entries(available).flatMap(([name, rows]) => {
    const indices = selection[name as keyof ChapterOrganizationSelection] ?? []
    if (new Set(indices).size !== indices.length || indices.some(index => index >= rows.length)) {
      throw new McpActionError('invalid_input', new ProjectCopyText('/source_1f2a70e7045cc400e74080e0', 'Select distinct row indices from the exact original organization candidate.'))
    }
    return indices.length ? [{ domain: name, rows: indices.map(index => rows[index]) }] : []
  })
  if (!reviewed.length) throw new McpActionError('invalid_input', new ProjectCopyText('/source_6e5ecc1274183cf2cc73e56a', 'Select at least one actual organization candidate row.'))
  return { current, selection, reviewed }
}

export async function recoverMcpChapterAfterAdoption(owner: Owner, args: Status & { childRunId: number }, operationId: string) {
  const { chain } = await readChain(owner, args)
  if (chain.child?.run.id !== args.childRunId) throw mcpUnavailable()
  const run = await readLatestChapterOrganizationRun({ projectId: owner.scope.projectId, chapterId: args.chapterId, runId: args.childRunId })
  if (!run?.candidate.durable) return undefined
  const confirmation = (await readOwnedRows<AgentEvent>(owner.scope, 'agentEvents', { owner: 'work' })).find(event => {
    if (event.conversationId !== run.conversation.id || event.kind !== 'confirmation') return false
    try { return JSON.parse(event.payload).operationId === operationId } catch { return false }
  })
  const step = chain.child.projection.steps[CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization]
  if (!confirmation || !step || !['succeeded', 'failed'].includes(step.status)) return undefined
  const { written, domainStatus } = JSON.parse(confirmation.payload) as {
    written: Record<string, number>; domainStatus: ChapterOrganizationCandidate['domainStatus']
  }
  const failedDomains = Object.entries(domainStatus).filter(([, status]) => status === 'failed').map(([domain]) => domain)
  const succeeded = !failedDomains.length && step.status === 'succeeded' && step.candidateHash === run.candidate.durable.candidateHash
  const receiptHash = succeeded ? chain.child.projection.terminalReceiptHash ?? null : null
  const awaitingReceipt = succeeded && chapterAfterStepsSucceeded(chain.child.projection) && !receiptHash
  return { state: succeeded && !awaitingReceipt ? 'committed' as const : 'needs_verification' as const, result: {
    chapterId: args.chapterId, parentRunId: args.parentRunId, childRunId: args.childRunId,
    candidateHash: run.candidate.durable.candidateHash, written, domainStatus, failedDomains,
    receiptHash,
  } }
}

export async function adoptMcpChapterAfter(owner: Owner, auth: McpAuthorization, args: Adopt, operationId: string) {
  const { current, selection } = await previewMcpChapterAfterAdoption(owner, args)
  const assertMayWrite = async () => {
    await assertWorkspaceCommitAuthority(auth)
    const latest = await chapterFor(owner, args.chapterId)
    if (await hashChapterText(latest.content) !== current.candidate.sourceTextHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_60f61a9521b70b77556e2132', 'The chapter changed after organization was approved.'))
    }
  }
  await assertMayWrite()
  await useBackupStore.getState().createSnapshot(owner.scope.projectId, getProjectCopy().text('/source_24cf24785b263e338834a664'), 'manual', owner.project.workspaceUid,
    { assertCommitAuthority: () => assertWorkspaceCommitAuthority(auth) })
  await assertMayWrite()
  const started = await beginChapterPostAdoptionOrganizationAdoptionV1({ scope: owner.scope, runId: args.childRunId, candidateHash: args.candidateHash })
  const result = await adoptChapterOrganizationSelection({ run: current, selection, authority: { operationId, assertMayWrite } })
  if (Object.keys(result.run.candidate.domainErrors).length) {
    await rejectChapterPostAdoptionOrganizationAdoptionV1({ scope: owner.scope, snapshot: started, candidateHash: args.candidateHash })
  } else {
    const candidate = result.run.candidate as ChapterOrganizationCandidate & { durable: ChapterPostAdoptionDurableEvidenceV1 }
    const accepted = await commitChapterPostAdoptionOrganizationV1({ scope: owner.scope, runId: args.childRunId, candidate, written: result.written })
    if (chapterAfterStepsSucceeded(accepted.projection)) await verifyChapterPostAdoptionRunV1({ scope: owner.scope, runId: args.childRunId })
  }
  const outcome = await recoverMcpChapterAfterAdoption(owner, args, operationId)
  if (!outcome) throw new ProjectCopyError('/source_bebe1b46abd24991f2d5f423', 'The native organization decision needs verification.')
  return outcome
}

export async function readMcpChapterAfterResponse(owner: Owner, args: Response) {
  const { chain, chapter } = await readChain(owner, args)
  if (chain.child?.run.id !== args.childRunId) throw mcpUnavailable()
  if (chain.child.projection.lastSequence !== args.expectedLastSequence) throw new McpActionError('conflict', new ProjectCopyText('/source_a4e1c6ef7f183092bb000e9e', 'Read the current native child sequence.'))
  const reference = chain.child.events.find(event => event.type === 'evidence.artifact.recorded'
    && event.payload.artifactKind === 'raw-response' && event.payload.contentHash === args.responseHash)
  if (reference?.type !== 'evidence.artifact.recorded') throw mcpUnavailable()
  const original = await readAgentRunArtifactExactV1({ projectId: owner.scope.projectId, artifactKind: 'raw-response', contentHash: args.responseHash })
  return { chapter, original, stepId: reference.payload.stepId, attempt: reference.payload.attempt }
}

export async function previewMcpChapterAfter(owner: Owner, args: Run) {
  const { chapter, detail } = await readMcpChapter(owner, args)
  const { parent, chain } = await readChain(owner, args)
  const candidate = await readLatestProseGenerationCandidateV1({ scope: owner.scope, chapterId: args.chapterId, runId: args.parentRunId })
  if (chain.state === 'upstream-invalid' || !candidate || parent.projection.state !== 'completed'
    || parent.projection.terminalReceiptHash !== args.parentReceiptHash
    || await hashChapterText(chapter.content ?? '') !== candidate.expectedContentHash) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_2880e5aa48e43b7ee404731d', 'The current manuscript must match the confirmed parent chapter receipt.'))
  }
  const plan = chain.child ? buildChapterPostAdoptionResumePlanV1(chain.child) : undefined
  if (chain.child?.projection.state === 'completed' || chain.state === 'downstream-skipped'
    || chain.state === 'downstream-awaiting-confirmation' && !plan?.nextStepId
    || plan && chain.state !== 'downstream-suggested' && !plan.canResume) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_f384321217183df91a336905', 'The native downstream chain is already settled or requires a separate candidate decision.'))
  }
  const settings = await readWorkPostAdoptionSettingsV1(owner.scope)
  if (settings.policy === 'off') throw new McpActionError('conflict', new ProjectCopyText('/source_ca9012b3b8d20ecfb2e33e52', 'The author has disabled native after-chapter tasks for this Work.'))
  const models = await Promise.all([
    ...(settings.taskTypes.includes('organization') ? [captureMcpModel('chapter.organize', owner.scope.projectId)] : []),
    ...(settings.taskTypes.includes('memory') ? [captureMcpModel('chapter.memory', owner.scope.projectId)] : []),
  ])
  const original = chain.child?.contract.automationAuthorization
  if (original && original.settingsHash !== await hashCanonicalValue(settings)) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a38aa3dc70db0f42f8156e60', 'The native Work policy changed after preparing the downstream chain.'))
  }
  if (original?.modelRoutes?.some(route => !models.some(model =>
    model.category === (route.taskType === 'memory' ? 'chapter.memory' : 'chapter.organize')
      && model.model === route.model && model.provider === route.provider))) {
    throw new McpActionError('conflict', new ProjectCopyText('/source_a78636bf292e11a6a7b3cdec', 'The current model route differs from the native downstream authorization.'))
  }
  const approvalHash = await hashCanonicalValue({ revision: detail.expectedRevision, receiptHash: args.parentReceiptHash, settings,
    childRunId: chain.child?.run.id ?? null, childSequence: chain.child?.projection.lastSequence ?? null, models: models.map(model => model.hash) })
  return { chapter, candidate, chain, settings, models, approvalHash }
}

export async function recoverMcpChapterAfter(owner: Owner, args: Status, childRunId: number) {
  const result = await getMcpChapterAfterStatus(owner, args)
  if (result.childRunId !== childRunId) throw new McpActionError('conflict', new ProjectCopyText('/source_aecf5b506814087a7f7ca287', 'The native chapter child run is no longer the linked version.'))
  if (result.state === 'downstream-completed') return { state: 'completed' as const, result }
  if (result.steps.some(step => step.stepId === CHAPTER_POST_ADOPTION_STEP_IDS_V1.organization && step.status === 'awaiting_confirmation')) {
    return { state: 'candidate_ready' as const, result }
  }
  return { state: 'needs_verification' as const, result }
}

export async function runMcpChapterAfter(owner: Owner, auth: McpAuthorization, args: Run, approvedHash: string,
  onRunPrepared: (runId: number) => Promise<void>) {
  const reviewed = await previewMcpChapterAfter(owner, args)
  if (reviewed.approvalHash !== approvedHash) throw new McpActionError('conflict', new ProjectCopyText('/source_9b88aed7833dad0c6b0a57bb', 'The downstream scope, Work policy or model route changed after approval.'))
  const settingsHash = await hashCanonicalValue(reviewed.settings)
  const guard = async () => {
    const current = await readAuthorizedWorkspace(auth)
    if (await hashCanonicalValue(await readWorkPostAdoptionSettingsV1(current.scope)) !== settingsHash) {
      throw new McpActionError('conflict', new ProjectCopyText('/source_17eba53d5ef8fe7f961411e0', 'The author changed the downstream Work policy.'))
    }
    await Promise.all(reviewed.models.map(assertMcpModelUnchanged))
  }
  await guard()
  const aiConfig = useAIConfigStore.getState().config
  const task = { chapterId: args.chapterId, chapterTitle: reviewed.chapter.title, chapterContent: reviewed.chapter.content,
    chapterPlainText: htmlToPlainText(reviewed.chapter.content), parent: { runId: args.parentRunId, receiptHash: args.parentReceiptHash,
      artifactHash: reviewed.candidate.expectedContentHash } }
  let child = reviewed.chain.child
  if (!child) {
    const prepared = await prepareChapterPostAdoptionV1({ project: owner.project, scope: owner.scope, aiConfig, task })
    child = prepared.snapshot
    if (!child) throw new McpActionError('conflict', prepared.reason ?? new ProjectCopyText('/source_7da1b54838d168b41f8eadc3', 'The native after-chapter policy stopped preparation.'))
  }
  await onRunPrepared(child.run.id)
  await guard()
  const authorized = await authorizeChapterPostAdoptionV1({ scope: owner.scope, snapshot: child, source: 'author-click' })
  await runChapterPostAdoptionV1({ project: owner.project, scope: owner.scope, aiConfig, task: { ...task, resumeRunId: authorized.run.id },
    signal: auth.signal, assertMayDispatch: guard, assertMayCommitMemory: () => assertWorkspaceCommitAuthority(auth) })
  return recoverMcpChapterAfter(owner, args, child.run.id)
}
