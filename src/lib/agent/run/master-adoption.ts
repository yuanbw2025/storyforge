import { ProjectCopyDiagnosticError } from '../../../i18n/project-copy-value'
import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { ProjectCopyText, ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './owner-scope'
import { assertHistoryKeywordRefineReadyV1, adoptRestoredHistoryKeywordRefineCandidateV1, historyKeywordRefineCandidateMatchesDraftsV1 } from '../history-keyword-refine-copilot'
import { historyKeywordRefineTransactionTablesV1, type HistoryKeywordRefineSnapshotV1 } from '../../history/keyword-refine'
import { assertHistoryKeywordContentReadyV1, adoptRestoredHistoryKeywordContentCandidateV1, historyKeywordContentCandidateMatchesDraftsV1 } from '../history-keyword-content-copilot'
import { historyKeywordContentTransactionTablesV1, type HistoryKeywordContentSnapshotV1 } from '../../history/keyword-content'
import { assertHistoryKeywordSuggestionsReadyV1, adoptRestoredHistoryKeywordSuggestionsCandidateV1, historyKeywordSuggestionsCandidateMatchesDraftsV1 } from '../history-keyword-suggestions-copilot'
import { historyKeywordDraftTransactionTablesV1 } from '../../history/keyword-drafts'
import type { HistoryKeywordSuggestionsSnapshotV1 } from '../../history/keyword-suggestions'
import { adoptRestoredHistoryEventsCandidateV1, assertHistoryEventCandidateReadyV1, historyEventsCandidateMatchesBusinessV1 } from '../history-events-copilot'
import { historyEventCreationTransactionTablesV1, type HistoryEventCreationSnapshotV1 } from '../../history/event-creation-adoption'
import { adoptRestoredHistoryTextCandidateV1, assertHistoryTextCandidateReadyV1, historyTextCandidateMatchesBusinessV1, type HistoryTextSnapshotV1 } from '../history-text-copilot'
import { worldHistoryAdoptionTransactionTablesV1 } from '../../registry/adopt'
import { adoptRestoredPowerAuthoringCandidateV1, assertPowerAuthoringCandidateReadyV1, powerAuthoringCandidateMatchesBusinessV1, type PowerAuthoringCopilotSnapshotV1 } from '../power-authoring-copilot'
import { powerAuthoringTransactionTablesV1 } from '../../cultivation/power-authoring-adoption'
import Dexie, { type Transaction } from 'dexie'
import { detailedOutlineAuthoringPostStateMatchesV1, type DetailedOutlineAuthoringSnapshotV1 } from '../detailed-outline-authoring'
import { db } from '../../db/schema'
import { keepIntegrityReadAlive } from '../../db/transaction-integrity'
import type { OutlineNode } from '../../types'
import {
  assertMasterCandidateDependenciesAdoptedV1,
  assertMasterCreativeArtifactAdoptableV1,
  adoptMasterCandidate,
  refreshMasterCandidateStoresV1,
  type ExecutedMasterCandidate,
} from '../orchestrator'
import { appendAgentEvent } from '../conversations'
import { readOwnedRows, scopeTransactionTables } from '../../workspace/scope'
import { projectScopedTables } from '../../registry/lifecycle'
import {
  restoreMasterAgentCandidatesV1,
  type MasterAgentDurableCandidateV1,
} from './master-durable'
import { isMasterAgentRunWorkflowKindV1 } from '../workflow-catalog'
import {
  appendAgentRunEventV1,
  appendPrivilegedAgentRunEventInTransactionV1,
  readAgentRunV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { canonicalStringify, hashCanonicalValue, hashCanonicalValueInTransactionV1 } from './hash'
import { parseAgentRunEventV1 } from './event-schema'
import { adoptGeneratedOutlineItems } from '../../outline/adopt-generation'
import { parseCharacterCandidateDraft } from '../character-copilot'
import { parseOutlineCandidateDraft, type OutlineCopilotSnapshot } from '../outline-copilot'
import { parseProseCandidateDraft } from '../prose-copilot'
import { parseInspirationCandidateDraft } from '../inspiration-copilot'
import {
  parseStoryArcCandidateDraftForMutationV1,
  storyArcCandidateMatchesRowV1,
  type StoryArcCopilotSnapshot,
} from '../story-arc-copilot'
import {
  characterDrivenCandidateMatchesPlanV1,
  parseCharacterDrivenCandidateDraftV1,
} from '../character-driven-copilot'
import {
  characterRevisionCandidateMatchesBusinessStateV1,
  CharacterRevisionCopilotStaleError,
  repairPartialCharacterRevisionAdoptionV1,
  type CharacterRevisionCopilotSnapshotV1,
} from '../character-revision-copilot'
import {
  characterSupplementCandidateMatchesBusinessStateV1,
  type CharacterSupplementCopilotSnapshotV1,
} from '../character-supplement-copilot'
import {
  adoptRestoredCharacterLifecycleCandidateV1,
  characterLifecycleAdoptionTablesV1,
  CharacterLifecycleStaleError,
  parseCharacterLifecycleCandidateV1,
  type CharacterLifecycleSnapshotV1,
} from '../character-lifecycle-copilot'
import {
  parseStoryCoreCandidateDraft,
  storyCoreCandidateMatchesRowV1,
} from '../story-core-copilot'
import {
  creativeRulesCandidateMatchesRowV1,
  parseCreativeRulesCandidateDraftV1,
} from '../creative-rules-copilot'
import {
  parseWorldviewFieldCandidateDraft,
  worldviewFieldCandidateMatchesRowV1,
} from '../worldview-field-copilot'
import { parseStorylineProgressCandidateDraftV1 } from '../storyline-progress-copilot'
import { parseInspirationVersions } from '../../inspiration/workspace'
import { plainTextToHtml } from '../../utils/html'
import {
  beginAgentRunRecoveryV1,
  completeAgentRunRecoveryV1,
} from './checkpoint'
import { appendMasterAgentImpactReportV1 } from './master-impact'
import { readFreshMasterCandidateStepReceiptV1 } from './master-step-verification'
import {
  assertWorkspaceContentRevisionAfterOutlineAppendV1,
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
} from '../../authoring/content-revision'
import { maybeInjectHarnessFaultV1 } from '../dev-fault-injection'
import { assertContextGatewayCandidateAdoptableV1 } from '../../context-gateway/execution'
import { masterCandidateWriteTargetV1 } from './master-candidate-hash'
import { resolveAgentSkillV1 } from '../skill-registry'

export interface MasterAgentCandidateAdoptionRefV1 {
  scope: AgentRunOwnerScopeV1
  runId: number
  candidateEventId: number
  runtime?: ExecutedMasterCandidate
  worldGroupId?: number | null
  assertStoryCoreCommitAuthority?: () => Promise<void>
  assertStoryArcCommitAuthority?: () => Promise<void>
  assertCharacterLifecycleCommitAuthority?: () => Promise<void>
  external?: MasterAgentCandidateAuthorityV1
}

export interface MasterAgentCandidateAuthorityV1 {
  candidateHash: string
  expectedLastSequence: number
  operationFingerprint: string
  assertCommitAuthority(transaction: Transaction): Promise<void>
  assertReviewedAdoption?: (transaction: Transaction) => Promise<void>
}
export interface MasterAgentCandidateAdoptionResultV1 {
  message: string
  resultText?: ProjectCopyText
  adoptionHash: string
  snapshot: AgentRunSnapshotV1
}

interface ResolvedMasterCandidateV1 {
  snapshot: AgentRunSnapshotV1
  candidate: MasterAgentDurableCandidateV1
  stepId: string
}

export interface MasterAgentAdoptionDependenciesV1 {
  adopt?: typeof adoptMasterCandidate
  afterBusinessAdoption?: () => void | Promise<void>
}

async function resolveCandidate(
  input: MasterAgentCandidateAdoptionRefV1,
): Promise<ResolvedMasterCandidateV1> {
  const restored = await restoreMasterAgentCandidatesV1({ scope: input.scope, runId: input.runId })
  const candidate = restored.candidates.find(item => item.event.id === input.candidateEventId)
  if (!candidate) throw new SfProjectCopyError("/source_7d8da2dcae6827590a62b840", '主 Agent durable 候选不存在、越界或证据已损坏')
  const stepId = candidate.payload.runStepId
  if (!stepId) throw new SfProjectCopyError("/source_f8b78d10c827089cd81ba7d5", '主 Agent durable 候选缺少 runStepId')
  const step = restored.snapshot.projection.steps[stepId]
  if (!step || step.candidateHash !== candidate.payload.candidateHash) {
    throw new SfProjectCopyError("/source_0f86a7384144fdee926be450", '主 Agent durable 候选与 run ledger 不一致')
  }
  if (restored.snapshot.run.conversationId !== candidate.event.conversationId) {
    throw new SfProjectCopyError("/source_ea634527fcc48702043c994f", '主 Agent durable 候选与运行对话不一致')
  }
  if (
    input.worldGroupId !== undefined
    && (restored.snapshot.run.worldGroupId ?? null) !== input.worldGroupId
  ) {
    throw new SfProjectCopyError("/source_5dcbbcca27b5a9a3b145dcb9", '主 Agent durable 候选与当前世界组不一致，切换世界后不能继续操作旧候选')
  }
  return { snapshot: restored.snapshot, candidate, stepId }
}

function assertReviewedCandidate(ref: MasterAgentCandidateAdoptionRefV1, resolved: ResolvedMasterCandidateV1) {
  if (ref.external && (ref.external.candidateHash !== resolved.candidate.payload.candidateHash
    || ref.external.expectedLastSequence !== resolved.snapshot.projection.lastSequence)) throw new SfProjectCopyError('/source_778c82f50432f68f8d668335', '原候选或运行序号已变化，请重新核对。')
}

function startedFor(
  snapshot: AgentRunSnapshotV1,
  stepId: string,
  candidateHash: string,
): boolean {
  return snapshot.events.some(event => (
    event.type === 'adoption.started'
    && event.payload.stepId === stepId
    && event.payload.candidateHash === candidateHash
  ))
}

async function assertRequiredSemanticReviewFresh(
  resolved: ResolvedMasterCandidateV1,
): Promise<void> {
  const policy = resolved.snapshot.contract.candidateSemanticReviewPolicy
  if (!policy?.taskIds.includes(resolved.candidate.payload.taskId)) return
  const candidateHash = resolved.candidate.payload.candidateHash!
  const receipt = await keepIntegrityReadAlive(readFreshMasterCandidateStepReceiptV1({
    snapshot: resolved.snapshot,
    stepId: resolved.stepId,
    candidateHash,
    outputHash: hashCanonicalValueInTransactionV1(resolved.candidate.draft),
    semanticReview: resolved.candidate.payload.semanticReview,
    generator: resolved.candidate.payload.generator,
  }))
  if (!receipt) {
    throw new SfProjectCopyError("/source_8b77d2a3566f89959cdee6c7", '主 Agent durable 候选缺少 fresh 独立语义终验，重新执行并通过终验前不能采纳。')
  }
}

function masterCandidateGatewayScopeAxesV1(
  payload: MasterAgentDurableCandidateV1['payload'],
): { chapterId?: number | null; characterId?: number | null } {
  if (payload.agentId !== 'prose') return {}
  const chapterId = (payload.baseSnapshot as { chapterId?: unknown } | null)?.chapterId
  if (
    chapterId !== null
    && chapterId !== undefined
    && (!Number.isInteger(chapterId) || Number(chapterId) < 1)
  ) {
    throw new SfProjectCopyError("/source_b5ae7b9fc167fe7d42853cc2", '正文候选的 Gateway 章节作用域无效')
  }
  return {
    chapterId: chapterId == null ? null : Number(chapterId),
    characterId: payload.perspectiveCharacterId ?? null,
  }
}

async function assertRequiredContextGatewayFresh(
  input: MasterAgentCandidateAdoptionRefV1,
  resolved: ResolvedMasterCandidateV1,
): Promise<void> {
  const payload = resolved.candidate.payload
  await assertContextGatewayCandidateAdoptableV1({
    skill: resolveAgentSkillV1(payload.agentId, payload.skillId),
    writeTarget: masterCandidateWriteTargetV1(payload),
    scope: input.scope,
    worldGroupId: resolved.snapshot.run.worldGroupId ?? null,
    ...masterCandidateGatewayScopeAxesV1(payload),
    runId: resolved.snapshot.run.id,
    stepId: resolved.stepId,
    attempt: resolved.snapshot.projection.steps[resolved.stepId].attempt,
    candidateHash: payload.candidateHash!,
    contextManifestHash: payload.contextManifestHash,
    excludedResourceKinds: payload.skillId === 'character.supplement'
      && payload.characterSupplementRequest?.useEvidence === false
      ? ['chapter', 'fact', 'foreshadow']
      : undefined,
  })
}

export async function beginMasterAgentCandidateAdoptionV1(
  input: MasterAgentCandidateAdoptionRefV1,
): Promise<ResolvedMasterCandidateV1> {
  const resolved = await resolveCandidate(input)
  if (input.assertStoryCoreCommitAuthority && resolved.candidate.payload.skillId !== 'world-origin.story-core') throw new SfProjectCopyError('/source_7a9163342da64328e7dbad03', '原作者确认不适用于该领域候选。')
  if (input.assertStoryArcCommitAuthority && resolved.candidate.payload.skillId !== 'outline.story-arcs') throw new SfProjectCopyError('/source_7a9163342da64328e7dbad03', '原作者确认不适用于该领域候选。')
  if (input.assertCharacterLifecycleCommitAuthority && resolved.candidate.payload.skillId !== 'character.lifecycle') throw new SfProjectCopyError('/source_7a9163342da64328e7dbad03', '原作者确认不适用于该领域候选。')
  const assertCommitAuthority = input.assertStoryCoreCommitAuthority ?? input.assertStoryArcCommitAuthority ?? input.assertCharacterLifecycleCommitAuthority
  if (resolved.candidate.payload.skillId === 'world-origin.history-keyword-refine') await assertHistoryKeywordRefineReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordRefineSnapshotV1, draft: resolved.candidate.draft })
  if (resolved.candidate.payload.skillId === 'world-origin.history-keyword-content') await assertHistoryKeywordContentReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordContentSnapshotV1, draft: resolved.candidate.draft })
  if (resolved.candidate.payload.skillId === 'world-origin.history-keyword-suggestions') await assertHistoryKeywordSuggestionsReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordSuggestionsSnapshotV1, draft: resolved.candidate.draft })
  if (['world-origin.history-events', 'world-origin.history-event-refine'].includes(resolved.candidate.payload.skillId ?? '')) await assertHistoryEventCandidateReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryEventCreationSnapshotV1, draft: resolved.candidate.draft })
  if (resolved.candidate.payload.skillId === 'world-origin.history-text') await assertHistoryTextCandidateReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryTextSnapshotV1, draft: resolved.candidate.draft })
  if (isWorkAgentRunScopeV1(input.scope) && resolved.candidate.payload.skillId === 'world-origin.power-authoring') await assertPowerAuthoringCandidateReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as PowerAuthoringCopilotSnapshotV1, draft: resolved.candidate.draft })
  if (resolved.candidate.payload.contentRevision) {
    try {
      await assertWorkspaceContentRevisionFreshV1(
        resolved.candidate.payload.contentRevision,
        {
          scope: input.scope,
          worldGroupId: resolved.snapshot.run.worldGroupId ?? null,
        },
      )
    } catch (error) {
      const step = resolved.snapshot.projection.steps[resolved.stepId]
      if (step?.status === 'awaiting_confirmation') {
        await appendAgentRunEventV1({
          scope: input.scope,
          runId: input.runId,
          type: 'candidate.staled',
          payload: {
            stepId: resolved.stepId,
            candidateHash: resolved.candidate.payload.candidateHash!,
            reason: error instanceof Error ? error.message : 'content_revision_changed',
          },
          expectedLastSequence: resolved.snapshot.projection.lastSequence,
        })
      }
      throw ((sfErrorP04) => new SfProjectCopyError("/source_101b52d2eb19dafb483f9665", `主 Agent 候选已过期：${sfErrorP04}`, {p0: sfErrorP04}))(`${(error instanceof Error ? error.message : String(error))}`)
    }
  }
  await assertRequiredContextGatewayFresh(input, resolved)
  await assertRequiredSemanticReviewFresh(resolved)
  await assertMasterCandidateDependenciesAdoptedV1(
    resolved.candidate.event,
    resolved.candidate.payload,
    input.scope,
  )
  const candidateHash = resolved.candidate.payload.candidateHash!
  const step = resolved.snapshot.projection.steps[resolved.stepId]
  if (
    step.status === 'running'
    && step.confirmation === 'adopt'
    && startedFor(resolved.snapshot, resolved.stepId, candidateHash)
  ) return resolved
  if (step.status === 'succeeded' && step.adoptionHash) return resolved
  if (step.status !== 'awaiting_confirmation') {
    throw ((sfErrorP03) => new SfProjectCopyError("/source_414a947427c7b5126d6fba55", `主 Agent durable 候选当前状态 ${sfErrorP03} 不等待作者确认`, {p0: sfErrorP03}))(`${(step.status)}`)
  }
  const conversationId = resolved.snapshot.run.conversationId
  if (conversationId == null) throw new SfProjectCopyError("/source_36a61a12c8e79658df892669", '主 Agent durable run 缺少候选对话')
  const intentHash = hashCanonicalValueInTransactionV1({
    version: 1,
    kind: 'master-agent-adoption',
    candidateHash,
    taskId: resolved.candidate.payload.taskId,
  })
  maybeInjectHarnessFaultV1('adoption.before-intent')
  await db.transaction(
    'rw',
    scopeTransactionTables(db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents, ...(isWorkAgentRunScopeV1(input.scope) ? [] : [db.worldGroups])),
    async () => {
      await assertCommitAuthority?.()
      const snapshot = await appendAgentRunEventV1({
        scope: input.scope,
        runId: input.runId,
        type: 'confirmation.recorded',
        payload: {
          stepId: resolved.stepId,
          candidateHash,
          decision: 'adopt',
        },
        expectedLastSequence: resolved.snapshot.projection.lastSequence,
      })
      await appendAgentRunEventV1({
        scope: input.scope,
        runId: input.runId,
        type: 'adoption.started',
        payload: {
          stepId: resolved.stepId,
          candidateHash,
          intentHash,
        },
        expectedLastSequence: snapshot.projection.lastSequence,
      })
      await appendAgentEvent({
        projectId: input.scope.projectId,
        conversationId,
        kind: 'confirmation',
        content: getProjectCopy().text('/source_50f8d0326c19be53cc496806'),
        payload: {
          version: 1,
          runId: input.runId,
          candidateEventId: input.candidateEventId,
          decision: 'adopted',
          ...(input.external && { operationFingerprint: input.external.operationFingerprint, candidateHash }),
        },
        scope: input.scope,
      })
      await assertCommitAuthority?.()
    },
  )
  return resolveCandidate(input)
}

async function staleClosedFieldCandidateAfterSourceChangeV1(input: MasterAgentCandidateAdoptionRefV1, resolved: ResolvedMasterCandidateV1): Promise<void> {
  if (!['character.lifecycle', 'world-origin.power-authoring', 'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(resolved.candidate.payload.skillId!)) return
  const current = await readAgentRunV1(input.scope, input.runId), step = current.projection.steps[resolved.stepId]
  if (!step?.candidateHash || !['awaiting_confirmation', 'running'].includes(step.status) || step.candidateHash !== resolved.candidate.payload.candidateHash) return
  await appendAgentRunEventV1({ scope: input.scope, runId: input.runId, type: 'candidate.staled',
    payload: { stepId: resolved.stepId, candidateHash: step.candidateHash, reason: getProjectCopy().text('/source_a4adaf9fa371201c5b9df1f6') },
    expectedLastSequence: current.projection.lastSequence })
}

export async function commitMasterAgentCandidateAdoptionV1(input: MasterAgentCandidateAdoptionRefV1,
  dependencies: MasterAgentAdoptionDependenciesV1 = {}): Promise<MasterAgentCandidateAdoptionResultV1> {
  if (!input.external) return commitMasterCandidate(input, dependencies)
  const authority = input.external
  const source = await resolveCandidate(input)
  assertReviewedCandidate(input, source)
  // Existing domain adopters keep their own validation and child transactions.
  // Enlist the registered scope as in native adoption recovery, so a revoked
  // external decision cannot leave a confirmation, Canon write or ledger entry.
  const result = await db.transaction('rw', scopeTransactionTables(...projectScopedTables().map(spec => spec.table)), async transaction => {
    await authority.assertCommitAuthority(transaction)
    if (authority.assertReviewedAdoption) await authority.assertReviewedAdoption(transaction)
    return Dexie.Promise.resolve(commitMasterCandidate(input, dependencies, transaction)).then(async committed => {
      await authority.assertCommitAuthority(transaction)
      return committed
    })
  })
  if (isWorkAgentRunScopeV1(input.scope)) await refreshMasterCandidateStoresV1(input.scope, result.snapshot.run.worldGroupId ?? null)
  await reportMasterCandidateImpact(input, result.snapshot, source.candidate)
  return result
}

async function commitMasterCandidate(
  input: MasterAgentCandidateAdoptionRefV1,
  dependencies: MasterAgentAdoptionDependenciesV1 = {},
  externalTransaction?: Transaction,
): Promise<MasterAgentCandidateAdoptionResultV1> {
  let resolved = await resolveCandidate(input)
  assertReviewedCandidate(input, resolved)
  assertMasterCreativeArtifactAdoptableV1(resolved.candidate.payload)
  let step = resolved.snapshot.projection.steps[resolved.stepId]
  if (step.status === 'succeeded' && step.adoptionHash) {
    const resultText = new ProjectCopyText('/source_69a2b6206b8e5192f3a0558c', '候选已经完成采纳。')
    return {
      message: resultText.original,
      resultText,
      adoptionHash: step.adoptionHash,
      snapshot: resolved.snapshot,
    }
  }
  if (step.status === 'awaiting_confirmation') {
    resolved = await beginMasterAgentCandidateAdoptionV1(input)
    step = resolved.snapshot.projection.steps[resolved.stepId]
  }
  if (
    step.status !== 'running'
    || step.confirmation !== 'adopt'
  ) throw new SfProjectCopyError("/source_b9cececbf4b73ab09c1326e1", '主 Agent durable 候选尚未进入可提交采纳状态')

  // Confirmation and the business write are separate crash-recovery boundaries;
  // re-check freshness immediately before the only Canon mutation.
  try {
    if (resolved.candidate.payload.skillId === 'world-origin.history-keyword-refine') await assertHistoryKeywordRefineReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordRefineSnapshotV1, draft: resolved.candidate.draft })
  if (resolved.candidate.payload.skillId === 'world-origin.history-keyword-content') await assertHistoryKeywordContentReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordContentSnapshotV1, draft: resolved.candidate.draft })
    if (resolved.candidate.payload.skillId === 'world-origin.history-keyword-suggestions') await assertHistoryKeywordSuggestionsReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordSuggestionsSnapshotV1, draft: resolved.candidate.draft })
    if (['world-origin.history-events', 'world-origin.history-event-refine'].includes(resolved.candidate.payload.skillId ?? '')) await assertHistoryEventCandidateReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryEventCreationSnapshotV1, draft: resolved.candidate.draft })
  if (resolved.candidate.payload.skillId === 'world-origin.history-text') await assertHistoryTextCandidateReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryTextSnapshotV1, draft: resolved.candidate.draft })
    if (isWorkAgentRunScopeV1(input.scope) && resolved.candidate.payload.skillId === 'world-origin.power-authoring') await assertPowerAuthoringCandidateReadyV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as PowerAuthoringCopilotSnapshotV1, draft: resolved.candidate.draft })
    await assertRequiredContextGatewayFresh(input, resolved)
  } catch (error) {
    await staleClosedFieldCandidateAfterSourceChangeV1(input, resolved)
    throw error
  }

  if (!startedFor(resolved.snapshot, resolved.stepId, resolved.candidate.payload.candidateHash!)) {
    await appendAgentRunEventV1({
      scope: input.scope,
      runId: input.runId,
      type: 'adoption.started',
      payload: {
        stepId: resolved.stepId,
        candidateHash: resolved.candidate.payload.candidateHash!,
        intentHash: hashCanonicalValueInTransactionV1({
          version: 1,
          kind: 'master-agent-adoption',
          candidateHash: resolved.candidate.payload.candidateHash,
          taskId: resolved.candidate.payload.taskId,
        }),
      },
    })
    resolved = await resolveCandidate(input)
    step = resolved.snapshot.projection.steps[resolved.stepId]
  }

  await assertRequiredSemanticReviewFresh(resolved)
  let message: string
  let resultText: ProjectCopyText | undefined
  let adoptionHash: string
  let snapshot: AgentRunSnapshotV1
  if (['character.lifecycle', 'world-origin.power-authoring', 'world-origin.history-text', 'world-origin.history-events', 'world-origin.history-event-refine', 'world-origin.history-keyword-suggestions', 'world-origin.history-keyword-content', 'world-origin.history-keyword-refine'].includes(resolved.candidate.payload.skillId!)) {
    const isLifecycle = resolved.candidate.payload.skillId === 'character.lifecycle'
    const isRefine = resolved.candidate.payload.skillId === 'world-origin.history-keyword-refine'
    const isContent = resolved.candidate.payload.skillId === 'world-origin.history-keyword-content'
    const isSuggestions = resolved.candidate.payload.skillId === 'world-origin.history-keyword-suggestions'
    const isEvents = ['world-origin.history-events', 'world-origin.history-event-refine'].includes(resolved.candidate.payload.skillId ?? '')
    const isHistory = isEvents || resolved.candidate.payload.skillId === 'world-origin.history-text'
    const history = resolved.candidate.payload.baseSnapshot as HistoryTextSnapshotV1
    const power = resolved.candidate.payload.baseSnapshot as PowerAuthoringCopilotSnapshotV1
    const label = isLifecycle ? '' : resolved.candidate.payload.label
    const kind = isHistory ? '历史' : '力量'
    resultText = isLifecycle ? new ProjectCopyText('/source_3b1fab82f7174e1149a05705', '角色状态已按作者选择保存。')
      : isRefine ? new ProjectCopyText('/source_b5faa4096752d13d86f31e08', '原历史关键词所选字段已保存。')
      : isContent ? new ProjectCopyText('/source_3f70c48b92af379492bb9a30', '所选字段已采纳到关键词草稿，尚未自动新建正式词条。')
      : isSuggestions ? new ProjectCopyText('/source_ad0172013f0275934b04aa6e', '所选关键词建议已转入独立草稿，尚未成为正式设定。')
      : new ProjectCopyText('/source_9a0dfbb24169da2bae3799da', `${kind}设定“${label}”已按本次目标写入。`,
        { p0: isHistory ? 'history' : 'power', p1: label })
    message = resultText.original
    adoptionHash = await hashCanonicalValue({ version: 1, candidateHash: resolved.candidate.payload.candidateHash,
      evidence: { agentId: resolved.candidate.payload.agentId, candidateEventId: input.candidateEventId, message } })
    snapshot = await readAgentRunV1(input.scope, input.runId)
    const original = snapshot
    await db.transaction('rw', [...(isLifecycle ? characterLifecycleAdoptionTablesV1() : isRefine ? historyKeywordRefineTransactionTablesV1() : isContent ? historyKeywordContentTransactionTablesV1() : isSuggestions ? historyKeywordDraftTransactionTablesV1() : isEvents ? historyEventCreationTransactionTablesV1() : isHistory ? [...worldHistoryAdoptionTransactionTablesV1(), db.works] : powerAuthoringTransactionTablesV1(power.request.target.table)), db.agentRuns, db.agentRunEvents, db.agentEvents], () => {
      const transaction = Dexie.currentTransaction!
      // The domain adopter deliberately awaits native crypto. Anchor each
      // continuation in this original Dexie zone, so Run events cannot escape
      // into independent auto-committed transactions after the formal write.
      return Dexie.Promise.all([
        transaction.table(db.agentRuns.name).get(input.runId), transaction.table(db.agentEvents.name).get(input.candidateEventId),
      ]).then<unknown>(([current, event]) => {
        if (current?.lastSequence !== original.projection.lastSequence || current.projectionHash !== original.run.projectionHash
          || event?.content !== resolved.candidate.draft || event.payload !== resolved.candidate.event.payload) throw new SfProjectCopyError("/source_ed067164e639dc66b861a7b6", '原采纳请求或候选已变化。')
        maybeInjectHarnessFaultV1('adoption.before-write')
        if (isLifecycle) {
          if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError('/source_4b8311224982a13d35d3bc2d', '角色状态候选缺少作品归属。')
          const scope = input.scope
          return Dexie.Promise.resolve(input.assertCharacterLifecycleCommitAuthority?.()).then(() =>
            adoptRestoredCharacterLifecycleCandidateV1({ projectId: scope.projectId, scope,
              worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as CharacterLifecycleSnapshotV1,
              draft: resolved.candidate.draft, producerRunContractHash: original.run.contractHash,
              producerCandidateHash: resolved.candidate.payload.candidateHash, owner: { transaction } }))
        }
        return Dexie.Promise.resolve(isRefine ? adoptRestoredHistoryKeywordRefineCandidateV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordRefineSnapshotV1, draft: resolved.candidate.draft, owner: { transaction } }) : isContent ? adoptRestoredHistoryKeywordContentCandidateV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordContentSnapshotV1, draft: resolved.candidate.draft, owner: { transaction } }) : isSuggestions ? adoptRestoredHistoryKeywordSuggestionsCandidateV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryKeywordSuggestionsSnapshotV1, draft: resolved.candidate.draft, owner: { transaction } }) : isEvents ? adoptRestoredHistoryEventsCandidateV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: resolved.candidate.payload.baseSnapshot as HistoryEventCreationSnapshotV1, draft: resolved.candidate.draft, owner: { transaction } }) : isHistory ? adoptRestoredHistoryTextCandidateV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null, snapshot: history, draft: resolved.candidate.draft, owner: { transaction } }) : isWorkAgentRunScopeV1(input.scope) ? adoptRestoredPowerAuthoringCandidateV1({ scope: input.scope, worldGroupId: resolved.snapshot.run.worldGroupId ?? null,
          snapshot: power, draft: resolved.candidate.draft, owner: { transaction } }) : Promise.reject(new SfProjectCopyError("/source_ca8450379a43da3e23cad646", 'World 不接受作品力量目标。')))
      }).then(() => dependencies.afterBusinessAdoption ? Dexie.waitFor(dependencies.afterBusinessAdoption()) : undefined).then(() => {
        maybeInjectHarnessFaultV1('adoption.after-write')
        const envelope = { version: 1, runId: input.runId, generation: original.run.generation, projectId: input.scope.projectId,
          worldGroupId: original.run.worldGroupId, contractHash: original.run.contractHash, createdAt: Date.now() }
        return Dexie.Promise.resolve(appendPrivilegedAgentRunEventInTransactionV1(original, parseAgentRunEventV1({ ...envelope,
          sequence: original.projection.lastSequence + 1, type: 'adoption.committed', payload: { stepId: resolved.stepId,
            candidateHash: resolved.candidate.payload.candidateHash!, adoptionHash } }))).then(committed => {
          snapshot = committed
          return Dexie.Promise.resolve(appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({ ...envelope,
            sequence: snapshot.projection.lastSequence + 1, type: 'step.succeeded', payload: { stepId: resolved.stepId,
              attempt: original.projection.steps[resolved.stepId].attempt, outputHash: resolved.candidate.payload.candidateHash! } })))
        }).then(succeeded => Dexie.Promise.resolve(isLifecycle ? input.assertCharacterLifecycleCommitAuthority?.() : undefined)
          .then(() => { snapshot = succeeded }))
      })
    }).catch(async error => {
      if (error instanceof CharacterLifecycleStaleError || (error instanceof Error &&
        (error.message.includes('[PowerAuthoring] 原记录或引用已变化') || error.message.includes('[HistoryText] 原历史内容已变化') || error.message.includes('[HistoryEvents]') || error.message.includes('[HistoryKeywordSuggestions]') || error.message.includes('[HistoryKeywordContent]')))) await staleClosedFieldCandidateAfterSourceChangeV1(input, resolved)
      throw error
    })
  } else {
  const adopt = dependencies.adopt ?? adoptMasterCandidate
  maybeInjectHarnessFaultV1('adoption.before-write')
  message = await adopt({
    onResultText: notice => { resultText = notice },
    projectId: input.scope.projectId,
    scope: input.scope,
    worldGroupId: resolved.snapshot.run.worldGroupId ?? null,
    event: resolved.candidate.event,
    payload: resolved.candidate.payload,
    draft: resolved.candidate.draft,
    runtime: input.runtime,
    assertStoryCoreCommitAuthority: input.assertStoryCoreCommitAuthority,
    assertStoryArcCommitAuthority: input.assertStoryArcCommitAuthority,
    scopedCandidateTransaction: resolved.candidate.payload.agentId === 'inspiration'
      || resolved.candidate.payload.skillId === 'world-origin.creative-rules'
      || resolved.candidate.payload.skillId === 'outline.storyline-progress' ? externalTransaction : undefined,
    refreshStores: !input.external,
  })
  if (dependencies.afterBusinessAdoption) {
    const pending = dependencies.afterBusinessAdoption()
    if (input.external && pending) await Dexie.waitFor(pending)
    else await pending
  }
  maybeInjectHarnessFaultV1('adoption.after-write')
  adoptionHash = hashCanonicalValueInTransactionV1({
    version: 1,
    candidateHash: resolved.candidate.payload.candidateHash,
    evidence: {
      agentId: resolved.candidate.payload.agentId,
      candidateEventId: input.candidateEventId,
      message,
    },
  })
  if (externalTransaction) {
    // Both events are non-terminal. Keep their writes and projection hashes in
    // the original authorized transaction, as in the domain adoption path.
    const original = await readAgentRunV1(input.scope, input.runId)
    const candidateHash = resolved.candidate.payload.candidateHash!
    const stepId = resolved.stepId
    const envelope = { version: 1, runId: input.runId, generation: original.run.generation,
      projectId: input.scope.projectId, worldGroupId: original.run.worldGroupId,
      contractHash: original.run.contractHash, createdAt: Date.now() }
    const committed = await appendPrivilegedAgentRunEventInTransactionV1(original, parseAgentRunEventV1({
      ...envelope, sequence: original.projection.lastSequence + 1, type: 'adoption.committed',
      payload: { stepId, candidateHash, adoptionHash },
    }), undefined, externalTransaction)
    snapshot = await appendPrivilegedAgentRunEventInTransactionV1(committed, parseAgentRunEventV1({
      ...envelope, sequence: committed.projection.lastSequence + 1, type: 'step.succeeded',
      payload: { stepId, attempt: original.projection.steps[stepId].attempt, outputHash: candidateHash },
    }), undefined, externalTransaction)
  } else {
    snapshot = await readAgentRunV1(input.scope, input.runId)
    step = snapshot.projection.steps[resolved.stepId]
    await db.transaction(
      'rw',
      scopeTransactionTables(db.agentRuns, db.agentRunEvents),
      async () => {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: input.runId,
          type: 'adoption.committed',
          payload: {
            stepId: resolved.stepId,
            candidateHash: resolved.candidate.payload.candidateHash!,
            adoptionHash,
          },
          expectedLastSequence: snapshot.projection.lastSequence,
        })
        snapshot = await appendAgentRunEventV1({
          scope: input.scope,
          runId: input.runId,
          type: 'step.succeeded',
          payload: {
            stepId: resolved.stepId,
            attempt: step.attempt,
            outputHash: resolved.candidate.payload.candidateHash!,
          },
          expectedLastSequence: snapshot.projection.lastSequence,
        })
      },
    )
  }
  }

  if (!input.external) await reportMasterCandidateImpact(input, snapshot, resolved.candidate)
  return { message, ...(resultText ? { resultText } : {}), adoptionHash, snapshot }
}

async function reportMasterCandidateImpact(input: MasterAgentCandidateAdoptionRefV1, snapshot: AgentRunSnapshotV1, candidate: MasterAgentDurableCandidateV1) {
  try {
    await appendMasterAgentImpactReportV1({
      scope: input.scope,
      snapshot,
      candidate,
    })
  } catch (error) {
    const conversationId = snapshot.run.conversationId
    if (conversationId != null) {
      await appendAgentEvent({
        projectId: input.scope.projectId,
        conversationId,
        kind: 'error',
        role: 'system',
        content: getProjectCopy().text('/source_4384e99d87781e2f2c8d14a0', { p0: `${(error instanceof Error ? error.message : String(error))}` }),
        payload: {
          version: 1,
          kind: 'master-agent-impact-error',
          runId: input.runId,
          stepId: candidate.payload.runStepId,
        },
        scope: input.scope,
      })
    }
  }
}

export async function rejectMasterAgentCandidateV1(
  input: MasterAgentCandidateAdoptionRefV1,
  reason = getProjectCopy().text('/source_d086c3b7c969922f8bade7a8'),
): Promise<AgentRunSnapshotV1> {
  const resolved = await resolveCandidate(input)
  assertReviewedCandidate(input, resolved)
  if (input.assertStoryCoreCommitAuthority && resolved.candidate.payload.skillId !== 'world-origin.story-core') throw new SfProjectCopyError('/source_7a9163342da64328e7dbad03', '原作者确认不适用于该领域候选。')
  if (input.assertStoryArcCommitAuthority && resolved.candidate.payload.skillId !== 'outline.story-arcs') throw new SfProjectCopyError('/source_7a9163342da64328e7dbad03', '原作者确认不适用于该领域候选。')
  if (input.assertCharacterLifecycleCommitAuthority && resolved.candidate.payload.skillId !== 'character.lifecycle') throw new SfProjectCopyError('/source_7a9163342da64328e7dbad03', '原作者确认不适用于该领域候选。')
  const assertCommitAuthority = input.assertStoryCoreCommitAuthority ?? input.assertStoryArcCommitAuthority ?? input.assertCharacterLifecycleCommitAuthority
  const step = resolved.snapshot.projection.steps[resolved.stepId]
  if (step.status === 'failed' && step.confirmation === 'reject') return resolved.snapshot
  const stale = step.status === 'stale'
  if (step.status !== 'awaiting_confirmation' && !stale) {
    throw ((sfErrorP02) => new SfProjectCopyError("/source_bd65bf5859381ad8833635bb", `主 Agent durable 候选当前状态 ${sfErrorP02} 不能拒绝`, {p0: sfErrorP02}))(`${(step.status)}`)
  }
  const conversationId = resolved.snapshot.run.conversationId
  if (conversationId == null) throw new SfProjectCopyError("/source_36a61a12c8e79658df892669", '主 Agent durable run 缺少候选对话')
  let snapshot = resolved.snapshot
  await db.transaction(
    'rw',
    scopeTransactionTables(db.agentConversations, db.agentEvents, db.agentRuns, db.agentRunEvents, ...(isWorkAgentRunScopeV1(input.scope) ? [] : [db.worldGroups])),
    async transaction => {
      if (input.external) await input.external.assertCommitAuthority(transaction)
      await assertCommitAuthority?.()
      snapshot = stale
        ? await appendAgentRunEventV1({
            scope: input.scope,
            runId: input.runId,
            type: 'run.cancelled',
            payload: { reason: 'author-discarded-stale-master-candidate' },
            expectedLastSequence: snapshot.projection.lastSequence,
          })
        : await appendAgentRunEventV1({
            scope: input.scope,
            runId: input.runId,
            type: 'confirmation.recorded',
            payload: {
              stepId: resolved.stepId,
              candidateHash: resolved.candidate.payload.candidateHash!,
              decision: 'reject',
            },
            expectedLastSequence: snapshot.projection.lastSequence,
          })
      const taskStepIds = snapshot.contract.acceptance.filter(item => item.kind === 'output-present')
        .map(item => `master:${item.id.slice(0, -'.candidate'.length)}`)
      if (!stale && taskStepIds.length && taskStepIds.every(id => {
        const task = snapshot.projection.steps[id]
        return task?.status === 'succeeded' || (task?.status === 'failed' && task.confirmation === 'reject')
      })) {
        snapshot = await appendAgentRunEventV1({
          scope: input.scope, runId: input.runId, type: 'run.cancelled',
          payload: { reason: 'author-rejected-remaining-master-candidates' },
          expectedLastSequence: snapshot.projection.lastSequence,
        })
      }
      await appendAgentEvent({
        projectId: input.scope.projectId,
        conversationId,
        kind: 'confirmation',
        content: stale
          ? getProjectCopy().text('/source_72e1f33552068bb6b3071fc4')
          : reason.trim().slice(0, 1_000) || getProjectCopy().text('/source_3137842afbb9620fbca7df0d'),
        payload: {
          version: 1,
          runId: input.runId,
          candidateEventId: input.candidateEventId,
          decision: 'rejected',
          ...(input.external && { operationFingerprint: input.external.operationFingerprint, candidateHash: input.external.candidateHash }),
        },
        scope: input.scope,
      })
      await assertCommitAuthority?.()
      if (input.external) await input.external.assertCommitAuthority(transaction)
    },
  )
  return snapshot
}

function normalized(value: string): string {
  return value.normalize('NFKC').trim().toLocaleLowerCase('zh-CN')
}

async function businessAlreadyMatches(
  input: MasterAgentCandidateAdoptionRefV1,
  candidate: MasterAgentDurableCandidateV1,
): Promise<boolean> {
  const agentId = candidate.payload.agentId
  if (agentId === 'world-origin') {
    if (candidate.payload.skillId === 'world-origin.history-keyword-refine') return historyKeywordRefineCandidateMatchesDraftsV1({ scope: input.scope, worldGroupId: input.worldGroupId ?? null, snapshot: candidate.payload.baseSnapshot as HistoryKeywordRefineSnapshotV1, draft: candidate.draft })
    if (candidate.payload.skillId === 'world-origin.history-keyword-content') return historyKeywordContentCandidateMatchesDraftsV1({ scope: input.scope, worldGroupId: input.worldGroupId ?? null, snapshot: candidate.payload.baseSnapshot as HistoryKeywordContentSnapshotV1, draft: candidate.draft })
    if (candidate.payload.skillId === 'world-origin.history-keyword-suggestions') return historyKeywordSuggestionsCandidateMatchesDraftsV1({ scope: input.scope, worldGroupId: input.worldGroupId ?? null, snapshot: candidate.payload.baseSnapshot as HistoryKeywordSuggestionsSnapshotV1, draft: candidate.draft })
    if (['world-origin.history-events', 'world-origin.history-event-refine'].includes(candidate.payload.skillId ?? '')) return historyEventsCandidateMatchesBusinessV1({ scope: input.scope, worldGroupId: input.worldGroupId ?? null, snapshot: candidate.payload.baseSnapshot as HistoryEventCreationSnapshotV1, draft: candidate.draft })
    if (candidate.payload.skillId === 'world-origin.history-text') return historyTextCandidateMatchesBusinessV1({ scope: input.scope, worldGroupId: input.worldGroupId ?? null, snapshot: candidate.payload.baseSnapshot as HistoryTextSnapshotV1, draft: candidate.draft })
    if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_d48e3ff984c99227c90929f6", 'World 历史采纳不能读取作品目标。')
    if (candidate.payload.skillId === 'world-origin.power-authoring') return powerAuthoringCandidateMatchesBusinessV1({ scope: input.scope, worldGroupId: input.worldGroupId ?? null, snapshot: candidate.payload.baseSnapshot as PowerAuthoringCopilotSnapshotV1, draft: candidate.draft })
    if (candidate.payload.skillId === 'world-origin.worldview-field') {
      const parsed = parseWorldviewFieldCandidateDraft(candidate.draft)
      const rows = await readOwnedRows<any>(input.scope, 'worldviews', { owner: 'world' })
      const row = rows.find(item => (
        (item.worldGroupId ?? null) === (input.worldGroupId ?? null)
      )) ?? (input.worldGroupId == null ? rows[0] : undefined)
      return parsed.field === candidate.payload.worldviewField
        && worldviewFieldCandidateMatchesRowV1(parsed, row)
    }
    if (candidate.payload.skillId === 'world-origin.story-core') {
      const parsed = parseStoryCoreCandidateDraft(candidate.draft)
      const row = (await readOwnedRows<any>(input.scope, 'storyCores', { owner: 'work' }))[0]
      return parsed.field === candidate.payload.storyCoreField
        && storyCoreCandidateMatchesRowV1(parsed, row)
    }
    if (candidate.payload.skillId === 'world-origin.creative-rules') {
      const parsed = parseCreativeRulesCandidateDraftV1(candidate.draft)
      const row = (await readOwnedRows<any>(input.scope, 'creativeRules', { owner: 'work' }))[0]
      return parsed.field === candidate.payload.creativeRulesField
        && creativeRulesCandidateMatchesRowV1(parsed, row)
    }
    throw ((sfErrorP0) => new SfProjectCopyError("/source_ffef49144b517dcd4342969e", `世界领域候选使用了未登记的当前 Skill：${sfErrorP0}`, {p0: sfErrorP0}))(`${(candidate.payload.skillId)}`)
  }
  if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_1e3e97313cafd345a641d981", 'World 历史不能读取作品候选。')
  if (agentId === 'character') {
    if (candidate.payload.skillId === 'character.lifecycle') {
      const snapshot = candidate.payload.baseSnapshot as CharacterLifecycleSnapshotV1
      const parsed = parseCharacterLifecycleCandidateV1(candidate.draft, snapshot)
      const row = (await readOwnedRows<any>(input.scope, 'characters', { owner: 'world' }))
        .find(item => item.id === parsed.characterId)
      return Boolean(row
        && row.narrativeStatus === parsed.targetStatus
        && row.statusReason === parsed.reason
        && (row.statusEvidenceChapterId ?? null) === snapshot.request.evidenceChapterId
        && (row.statusEvidenceStoryArcId ?? null) === snapshot.request.evidenceStoryArcId)
    }
    if (candidate.payload.skillId === 'character.supplement') {
      return characterSupplementCandidateMatchesBusinessStateV1({
        scope: input.scope,
        snapshot: candidate.payload.baseSnapshot as CharacterSupplementCopilotSnapshotV1,
        draft: candidate.draft,
      })
    }
    const parsed = parseCharacterCandidateDraft(candidate.draft)
    const rows = await readOwnedRows<any>(input.scope, 'characters', { owner: 'world' })
    return rows.some(row => (
      normalized(row.name ?? '') === normalized(parsed.name)
      // adopt() intentionally omits empty-string fields to avoid erasing
      // existing values. Treat an omitted empty candidate field as equivalent
      // to the canonical empty value during terminal verification.
      && Object.entries(parsed).every(([field, value]) => (
        value === '' ? (row[field] ?? '') === '' : row[field] === value
      ))
      && row.isCrossWorld !== true
    ))
  }
  if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_1e3e97313cafd345a641d981", 'World 历史不能读取作品候选。')
  if (agentId === 'inspiration') {
    const mode = candidate.payload.mode ?? 'single'
    const expected = parseInspirationCandidateDraft(candidate.draft, mode)
    const rows = await readOwnedRows<any>(input.scope, 'inspirationWorkspaces', { owner: 'work' })
    const versions = parseInspirationVersions(rows[0]?.versions)
    const expectedHash = await hashCanonicalValue(expected)
    for (const version of versions) {
      try {
        if (version.mode === mode && await hashCanonicalValue(JSON.parse(version.resultJson)) === expectedHash) return true
      } catch {
        // Ignore malformed historical versions and continue checking later versions.
      }
    }
    return false
  }
  if (agentId === 'outline') {
    if (candidate.payload.skillId === 'outline.details') return detailedOutlineAuthoringPostStateMatchesV1(input.scope, candidate.payload.baseSnapshot as DetailedOutlineAuthoringSnapshotV1, candidate.draft)
    if (candidate.payload.skillId === 'outline.character-revision') {
      return characterRevisionCandidateMatchesBusinessStateV1({
        scope: input.scope,
        snapshot: candidate.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1,
        draft: candidate.draft,
      })
    }
    if (candidate.payload.skillId === 'outline.character-driven') {
      const planId = candidate.payload.characterDrivenPlanId
      if (planId == null) return false
      const expected = parseCharacterDrivenCandidateDraftV1(candidate.draft)
      const plan = (await readOwnedRows<any>(
        input.scope,
        'characterDrivenPlans',
        { owner: 'work' },
      )).find(row => row.id === planId)
      return characterDrivenCandidateMatchesPlanV1(expected, plan)
    }
    if (candidate.payload.skillId === 'outline.story-arcs') {
      const mutation = candidate.payload.storyArcMutationRequest ?? { operation: 'create' as const }
      const expected = parseStoryArcCandidateDraftForMutationV1(candidate.draft, candidate.payload.baseSnapshot as StoryArcCopilotSnapshot, mutation)
      const rows = await readOwnedRows<any>(input.scope, 'storyArcs', { owner: 'work' })
      return expected.every(item => rows.some(row => (mutation.operation === 'create' || row.id === mutation.targetArcId) && storyArcCandidateMatchesRowV1(item, row)))
    }
    if (candidate.payload.skillId === 'outline.storyline-progress') {
      const expected = parseStorylineProgressCandidateDraftV1(candidate.draft)
      if (expected.progress.length + expected.crossings.length + expected.newArcs.length === 0) return false
      const chapterId = candidate.payload.storylineProgressChapterId
      if (chapterId == null) return false
      const progressRows = await readOwnedRows<any>(input.scope, 'storylineProgress', { owner: 'work' })
      const crossingRows = await readOwnedRows<any>(input.scope, 'storylineCrossings', { owner: 'work' })
      const arcRows = await readOwnedRows<any>(input.scope, 'storyArcs', { owner: 'work' })
      const progressMatch = expected.progress.every(item => progressRows.some(row => (
        row.arcId === item.arcId
        && row.status === item.status
        && (row.currentStageId ?? null) === (item.currentStageId ?? null)
        && row.progressNote === item.progressNote
        && row.lastActiveChapterId === chapterId
        && row.evidenceQuote === item.evidenceQuote
      )))
      const crossingMatch = expected.crossings.every(item => crossingRows.some(row => (
        row.arcIdA === Math.min(item.arcIdA, item.arcIdB)
        && row.arcIdB === Math.max(item.arcIdA, item.arcIdB)
        && row.chapterId === chapterId
        && row.note === item.note
        && row.evidenceQuote === item.evidenceQuote
      )))
      const newArcMatch = expected.newArcs.every(item => arcRows.some(row => (
        normalized(row.name ?? '') === normalized(item.name)
        && row.type === item.arcType
        && row.description === item.description
      )))
      return progressMatch && crossingMatch && newArcMatch
    }
    const plan = await readOutlineRecoveryPlan(input, candidate)
    return plan.missing.length === 0
  }
  const text = parseProseCandidateDraft(candidate.draft)
  const outlineNodeId = candidate.payload.proseOutlineNodeId
  if (outlineNodeId == null) return false
  const chapter = (await readOwnedRows<any>(input.scope, 'chapters', { owner: 'work' }))
    .find(row => row.outlineNodeId === outlineNodeId)
  if (!chapter) return false
  const fragment = plainTextToHtml(text)
  return candidate.payload.proseOperation === 'continue'
    ? String(chapter.content ?? '').endsWith(fragment)
    : chapter.content === fragment
}

export async function isMasterAgentCandidateBusinessStateMatchingV1(
  input: MasterAgentCandidateAdoptionRefV1,
  candidate: MasterAgentDurableCandidateV1,
): Promise<boolean> {
  return businessAlreadyMatches(input, candidate)
}

class MasterRecoveryStaleError extends ProjectCopyDiagnosticError {}

async function readOutlineRecoveryPlan(input: MasterAgentCandidateAdoptionRefV1, candidate: MasterAgentDurableCandidateV1) {
  if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_444ccc84e29adf3ec32c2fe7", '大纲恢复需要作品作用域。')
  const mode = candidate.payload.outlineMode
  const base = candidate.payload.baseSnapshot as OutlineCopilotSnapshot
  if (!mode || !base || !Number.isInteger(base.startingOrder) || base.startingOrder < 0
    || typeof base.serialized !== 'string') throw new MasterRecoveryStaleError(new ProjectCopyText('/source_1c60f514a869a2e26f9ed617', '大纲候选缺少可恢复的冻结基线，已过期。'))
  const items = parseOutlineCandidateDraft(candidate.draft)
  const parentId = mode === 'volumes' ? null : (candidate.payload.outlineParentId ?? null)
  const type = mode === 'volumes' ? 'volume' as const : 'chapter' as const
  const worldGroupId = input.worldGroupId ?? null
  const rows = (await readOwnedRows<OutlineNode>(input.scope, 'outlineNodes', { owner: 'work' }))
    .filter(row => (row.worldGroupId ?? null) === worldGroupId)
  const matched = new Set<number>()
  const missing: Array<{ index: number; item: typeof items[number] }> = []
  for (const [index, item] of items.entries()) {
    const occupants = rows.filter(row => row.type === type && (row.parentId ?? null) === parentId
      && row.order === base.startingOrder + index)
    if (occupants.length === 0) {
      missing.push({ index, item })
      continue
    }
    const [row] = occupants
    if (occupants.length !== 1 || row.id == null || row.title !== item.title || row.summary !== item.summary) {
      throw new MasterRecoveryStaleError(new ProjectCopyText('/source_505d4a6ba74d7519f798f8de', '大纲目标标题、摘要或顺序已变化，停止补写过期候选。'))
    }
    matched.add(row.id)
  }
  return { base, rows, matched, missing, parentId, type }
}

async function repairPartialOutlineAdoption(
  input: MasterAgentCandidateAdoptionRefV1,
  resolved: ResolvedMasterCandidateV1,
): Promise<void> {
  if (!isWorkAgentRunScopeV1(input.scope)) throw new SfProjectCopyError("/source_444ccc84e29adf3ec32c2fe7", '大纲恢复需要作品作用域。')
  const { candidate } = resolved
  if (candidate.payload.agentId !== 'outline') return
  if (candidate.payload.skillId === 'outline.character-revision') {
    await repairPartialCharacterRevisionAdoptionV1({
      projectId: input.scope.projectId,
      scope: input.scope,
      worldGroupId: input.worldGroupId ?? null,
      snapshot: candidate.payload.baseSnapshot as CharacterRevisionCopilotSnapshotV1,
      draft: candidate.draft,
    })
    return
  }
  if (!candidate.payload.outlineMode) return
  const plan = await readOutlineRecoveryPlan(input, candidate)
  if (plan.missing.length === 0) return
  const withoutOwnAdditions = plan.rows.filter(row => row.id == null || !plan.matched.has(row.id))
    .map(({ id, parentId, type, title, summary, order, worldGroupId, updatedAt }) =>
      ({ id, parentId, type, title, summary, order, worldGroupId: worldGroupId ?? null, updatedAt }))
    .sort((left, right) => (left.id ?? 0) - (right.id ?? 0))
  if (canonicalStringify(withoutOwnAdditions) !== canonicalStringify(JSON.parse(plan.base.serialized))) {
    throw new MasterRecoveryStaleError(new ProjectCopyText('/source_172165f79b44b19893b7937c', '冻结大纲来源或目标顺序已变化，停止补写过期候选。'))
  }
  try {
    if (candidate.payload.contentRevision) {
      const started = resolved.snapshot.events.find(event => event.type === 'adoption.started'
        && event.payload.stepId === resolved.stepId && event.payload.candidateHash === candidate.payload.candidateHash)
      const ownRows = plan.rows.filter(row => row.id != null && plan.matched.has(row.id))
      const additions = await Dexie.waitFor(Promise.all(ownRows.map(async row => {
        if (!started || row.createdAt < started.createdAt || row.updatedAt !== row.createdAt || !row.ragDocumentId) {
          throw new MasterRecoveryStaleError(new ProjectCopyText('/source_00917560fffc8d9551bba3d4', '已有大纲行缺少精确写入证据，候选已过期。'))
        }
        return { id: row.id!, resourceUid: row.ragDocumentId, contentHash: await hashCanonicalValue(row) }
      })))
      await assertWorkspaceContentRevisionAfterOutlineAppendV1(candidate.payload.contentRevision, {
        scope: input.scope, worldGroupId: input.worldGroupId ?? null, additions,
      })
    }
  } catch (error) {
    throw new MasterRecoveryStaleError(error instanceof Error ? error.message : String(error))
  }
  for (const { index, item } of plan.missing) {
    const result = await adoptGeneratedOutlineItems({
      projectId: input.scope.projectId,
      workspaceScope: input.scope,
      worldGroupId: input.worldGroupId,
      parentId: plan.parentId,
      type: plan.type,
      items: [item],
      startingOrder: plan.base.startingOrder + index,
    })
    if (result.writtenCount !== 1 || result.skippedReasons.length > 0) {
      throw new SfProjectCopyError("/source_0286f597a36bf180de979c2e", '大纲部分采纳未能补齐缺项')
    }
  }
}

export interface MasterAgentAdoptionRecoveryResultV1 {
  recoveredRunIds: number[]
  failed: Array<{ runId: number; reason: string }>
}

/** Completes adoption.started runs after a host interruption without re-running generation. */
export async function recoverPendingMasterAgentAdoptionsV1(
  scope: AgentRunOwnerScopeV1,
): Promise<MasterAgentAdoptionRecoveryResultV1> {
  const result: MasterAgentAdoptionRecoveryResultV1 = { recoveredRunIds: [], failed: [] }
  const runs = (await (isWorkAgentRunScopeV1(scope) ? readOwnedRows<any>(scope, 'agentRuns', { owner: 'work' }) : readOwnedRows<any>(scope, 'agentRuns', { owner: 'world' })))
    .filter(run => run.id != null && run.conversationId != null && ['running', 'paused'].includes(run.status))
  for (const run of runs) {
    try {
      // The native V2 branch commits business state and confirmation atomically;
      // its explicit façade finishes terminal receipts without legacy reparsing.
      const candidateSnapshot = await readAgentRunV1(scope, run.id)
      if (candidateSnapshot.contract.version === 3 && candidateSnapshot.contract.executionBindings.length === 1
        && candidateSnapshot.contract.executionBindings[0].skillId === 'world-origin.worldview-field.v2') continue
      const restored = await restoreMasterAgentCandidatesV1({ scope, runId: run.id })
      if (!isMasterAgentRunWorkflowKindV1(restored.snapshot.contract.workflowKind)) continue
      let snapshot = restored.snapshot
      const pending = restored.candidates.find(candidate => {
        const step = snapshot.projection.steps[candidate.payload.runStepId!]
        return step?.confirmation === 'adopt'
          && step.status === 'running'
          && !step.adoptionHash
          && startedFor(snapshot, candidate.payload.runStepId!, candidate.payload.candidateHash!)
      })
      if (!pending) continue
      if (snapshot.projection.state === 'paused') {
        const recovery = await beginAgentRunRecoveryV1({
          scope,
          runId: run.id,
          expectedLastSequence: snapshot.projection.lastSequence,
        })
        snapshot = await completeAgentRunRecoveryV1({
          scope,
          runId: run.id,
          checkpointHash: recovery.checkpointHash,
          expectedLastSequence: recovery.snapshot.projection.lastSequence,
        })
      }
      const ref = {
        scope,
        runId: run.id,
        candidateEventId: pending.event.id!,
        worldGroupId: snapshot.run.worldGroupId ?? null,
      }
      const stepId = pending.payload.runStepId!
      const candidateHash = pending.payload.candidateHash!
      const intentHash = await hashCanonicalValue({
        version: 1, kind: 'master-agent-adoption', candidateHash, taskId: pending.payload.taskId,
      })
      const needsOutlineRepair = pending.payload.agentId === 'outline'
        && (pending.payload.outlineMode != null || pending.payload.skillId === 'outline.character-revision')
      if (needsOutlineRepair) {
        try {
          const resolved = { snapshot, candidate: pending, stepId }
          const revisionScope = { scope, worldGroupId: ref.worldGroupId }
          const before = pending.payload.outlineMode && !await businessAlreadyMatches(ref, pending)
            ? await captureWorkspaceContentRevisionV1(revisionScope) : null
          if (before) {
            try {
              await assertRequiredContextGatewayFresh(ref, resolved)
            } catch (error) {
              throw new MasterRecoveryStaleError(error instanceof Error ? error.message : String(error))
            }
          }
          const adoptionHash = await hashCanonicalValue({
            version: 1, candidateHash,
            evidence: { recovered: true, candidateEventId: pending.event.id },
          })
          await db.transaction('rw', scopeTransactionTables(...projectScopedTables().map(spec => spec.table)), async () => {
            const [current, event] = await Promise.all([db.agentRuns.get(run.id), db.agentEvents.get(ref.candidateEventId)])
            if (current?.lastSequence !== snapshot.projection.lastSequence || current.projectionHash !== snapshot.run.projectionHash
              || !event || event.content !== pending.draft || event.payload !== pending.event.payload
              || !snapshot.events.some(item => item.type === 'adoption.started'
                && item.payload.stepId === stepId && item.payload.candidateHash === candidateHash && item.payload.intentHash === intentHash)) {
              throw new SfProjectCopyError("/source_a7ef0c1a169c67516ce34e4b", '原采纳确认或恢复状态已变化。')
            }
            if (!await businessAlreadyMatches(ref, pending)) {
              if (pending.payload.outlineMode) {
                if (!before) throw new MasterRecoveryStaleError(new ProjectCopyText('/source_6d5383b13aaece630412abb6', '大纲目标已变化，不能补写过期候选。'))
                try {
                  await assertWorkspaceContentRevisionFreshV1(before, revisionScope)
                } catch (error) {
                  throw new MasterRecoveryStaleError(error instanceof Error ? error.message : String(error))
                }
              }
              await repairPartialOutlineAdoption(ref, resolved)
              if (!await businessAlreadyMatches(ref, pending)) throw new SfProjectCopyError("/source_aa238c200400a0e744d67e2c", '恢复后正式大纲与原采纳意图不一致。')
            }
            const envelope = {
              version: 1, runId: run.id, generation: snapshot.run.generation,
              projectId: scope.projectId, worldGroupId: ref.worldGroupId,
              contractHash: snapshot.run.contractHash, createdAt: Date.now(),
            }
            const committed = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, parseAgentRunEventV1({
              ...envelope, sequence: snapshot.projection.lastSequence + 1, type: 'adoption.committed',
              payload: { stepId, candidateHash, adoptionHash },
            }))
            await appendPrivilegedAgentRunEventInTransactionV1(committed, parseAgentRunEventV1({
              ...envelope, sequence: committed.projection.lastSequence + 1, type: 'step.succeeded',
              payload: { stepId, attempt: snapshot.projection.steps[stepId].attempt, outputHash: candidateHash },
            }))
          })
        } catch (error) {
          if (error instanceof MasterRecoveryStaleError || error instanceof CharacterRevisionCopilotStaleError) {
            await appendAgentRunEventV1({
              scope, runId: run.id, type: 'candidate.staled',
              payload: { stepId, candidateHash, reason: error.message },
              expectedLastSequence: snapshot.projection.lastSequence,
            })
          }
          throw error
        }
        result.recoveredRunIds.push(run.id)
        continue
      }
      if (!await businessAlreadyMatches(ref, pending)) {
        await commitMasterAgentCandidateAdoptionV1(ref)
      } else {
        const current = await readAgentRunV1(scope, run.id)
        const step = current.projection.steps[pending.payload.runStepId!]
        const adoptionHash = await hashCanonicalValue({
          version: 1,
          candidateHash: pending.payload.candidateHash,
          evidence: { recovered: true, candidateEventId: pending.event.id },
        })
        const committed = await appendAgentRunEventV1({
          scope,
          runId: run.id,
          type: 'adoption.committed',
          payload: {
            stepId: pending.payload.runStepId!,
            candidateHash: pending.payload.candidateHash!,
            adoptionHash,
          },
          expectedLastSequence: current.projection.lastSequence,
        })
        await appendAgentRunEventV1({
          scope,
          runId: run.id,
          type: 'step.succeeded',
          payload: {
            stepId: pending.payload.runStepId!,
            attempt: step.attempt,
            outputHash: pending.payload.candidateHash!,
          },
          expectedLastSequence: committed.projection.lastSequence,
        })
      }
      result.recoveredRunIds.push(run.id)
    } catch (error) {
      result.failed.push({ runId: run.id, reason: error instanceof Error ? error.message : String(error) })
    }
  }
  return result
}
