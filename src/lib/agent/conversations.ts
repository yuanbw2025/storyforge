import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './run/owner-scope'
import type { LangCode } from '../../i18n/catalog'
import { masterGenerationTranslator } from '../../i18n/master-generation'
import { masterMessageViewV1 } from '../../i18n/master-message-presentation'
import { appendAgentEvent } from './conversation-channel'
export { getOrCreateAgentConversation, readAgentEvents, appendAgentEvent } from './conversation-channel'
import Dexie, { type Table, type Transaction } from 'dexie'
import { db } from '../db/schema'
import type {
  AgentEvent,
} from '../types'
import {
  assertRecordInScope,
  resolveScope,
  scopeTransactionTables,
} from '../workspace/scope'
import type { WorkspaceScope } from '../types/world-ownership'
import { hashCanonicalValue } from './run/hash'
import {
  appendPrivilegedAgentRunEventInTransactionV1,
  readVerifiedAgentRunInTransactionV1,
} from './run/event-store'
import { parseAgentRunEventV1 } from './run/event-schema'
import type { MasterCandidatePayload } from './orchestrator'
import { parseCreativeArtifactV1, type CreativeArtifactV1 } from './creative-reliability'
import {
  contextManifestHashForStepAttemptV1,
  createMasterCandidateStepReceiptV1,
} from './run/master-step-verification'
import { computeMasterCandidateHashV1 } from './run/master-candidate-hash'

export async function updateAgentEventCandidate(
  eventId: number,
  projectId: number,
  content: string,
  scope?: AgentRunOwnerScopeV1,
  options?: {
    creativeArtifact?: CreativeArtifactV1
    revalidateCreativeArtifact?: (input: {
      creativeArtifact: CreativeArtifactV1
      payload: Readonly<Record<string, unknown>>
    }) => CreativeArtifactV1
    refreshOutputHash?: boolean
    revisionProof?: {
      tables?: readonly Table[]
      expectedLastSequence?: number
      expectedCandidateHash?: string
      assertCommitAuthority: (transaction: Transaction) => Promise<void>
      recordRevision: (candidateHash: string, transaction: Transaction) => Promise<void>
    }
  },
): Promise<string | null> {
  const event = await db.agentEvents.get(eventId)
  const resolved = scope ?? await resolveScope({ projectId })
  if (!event || !(isWorkAgentRunScopeV1(resolved) ? await assertRecordInScope(resolved, 'agentEvents', event, { owner: 'work' }) : await assertRecordInScope(resolved, 'agentEvents', event, { owner: 'world' })) || event.kind !== 'candidate') {
    throw new SfProjectCopyError("/source_116a8c754a21fc997573db38", '待更新的 Agent 候选不存在。')
  }
  let payload: Record<string, unknown> | null = null
  try {
    const parsed = JSON.parse(event.payload) as unknown
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      payload = parsed as Record<string, unknown>
    }
  } catch {
    payload = null
  }
  if (payload?.skillId === 'world-origin.worldview-field.v2') {
    if (options?.revisionProof) throw new SfProjectCopyError('/source_c38de4afcd2c1741b46d96ea', '长篇世界观候选修订使用专属确认凭据。')
    if (!scope || !isWorkAgentRunScopeV1(scope) || scope.projectId !== projectId) throw new SfProjectCopyError("/source_b83e275fd3447ec8d4d9d209", '新世界基座编辑需要原作品作用域。')
    const { reviseWorldviewMasterCandidateV2 } = await import('./run/worldview-field-v2-durable')
    return reviseWorldviewMasterCandidateV2({scope,eventId,draft:content})
  }
  if (payload && options?.revalidateCreativeArtifact && payload.creativeArtifact) {
    payload = {
      ...payload,
      creativeArtifact: parseCreativeArtifactV1(options.revalidateCreativeArtifact({
        creativeArtifact: parseCreativeArtifactV1(payload.creativeArtifact),
        payload,
      })),
    }
  } else if (payload && options?.creativeArtifact) {
    payload = {
      ...payload,
      creativeArtifact: parseCreativeArtifactV1(options.creativeArtifact),
    }
  }
  if (payload && options?.refreshOutputHash) {
    if (typeof payload.outputHash !== 'string') {
      throw new SfProjectCopyError("/source_eb3c82329a8f3d8573d2f608", '该候选不支持刷新 outputHash。')
    }
    payload = { ...payload, outputHash: await hashCanonicalValue(content) }
  }

  if (
    !payload
    || typeof payload.runId !== 'number'
    || typeof payload.runStepId !== 'string'
    || typeof payload.candidateHash !== 'string'
    || event.durableRunId !== payload.runId
  ) {
    throw new SfProjectCopyError("/source_4d2c5ed275ea0f5cb23bc43e", '该候选缺少当前 durable Harness 绑定，不能进入正式修订流程。')
  }
  {
    const previousCandidateHash = payload.candidateHash
    const {
      candidateHash: _oldHash,
      semanticReview: _staleSemanticReview,
      ...withoutHash
    } = payload
    const candidateHash = options?.refreshOutputHash
      ? await hashCanonicalValue({ draft: content, payload: withoutHash })
      : await computeMasterCandidateHashV1(
          withoutHash as unknown as MasterCandidatePayload,
          content,
        )
    const revisedPayload = { ...withoutHash, candidateHash }
    const nextPayload = JSON.stringify(revisedPayload)
    await db.transaction(
      'rw',
      scopeTransactionTables(db.agentEvents, db.agentRuns, db.agentRunEvents,
        ...(isWorkAgentRunScopeV1(resolved) ? [] : [db.worldGroups]),
        ...(options?.revisionProof ? [db.snapshots, db.agentConversations, ...(options.revisionProof.tables ?? [])] : [])),
      async transaction => {
        const durableRunId = event.durableRunId ?? payload!.runId as number
        let snapshot = await readVerifiedAgentRunInTransactionV1(resolved, durableRunId)
        const stepId = payload!.runStepId as string
        const step = snapshot.projection.steps[stepId]
        if (!step || step.status !== 'awaiting_confirmation' || step.candidateHash !== previousCandidateHash) {
          throw new SfProjectCopyError("/source_8267dd7093648275c1cba888", '待更新的 durable 候选不在等待确认状态。')
        }
        const proof = options?.revisionProof
        if ((proof?.expectedLastSequence !== undefined && proof.expectedLastSequence !== snapshot.projection.lastSequence)
          || (proof?.expectedCandidateHash !== undefined && proof.expectedCandidateHash !== previousCandidateHash)) throw new SfProjectCopyError('/source_1429cc71b0fc1d0a13211067', '原候选或运行序号已变化。')
        if (proof) await proof.assertCommitAuthority(transaction)
        if (step.verificationReceiptHash) {
          const staleEvent = parseAgentRunEventV1({
            version: 1,
            runId: snapshot.run.id,
            sequence: snapshot.projection.lastSequence + 1,
            generation: snapshot.projection.generation,
            projectId: snapshot.run.projectId,
            worldGroupId: snapshot.run.worldGroupId ?? null,
            contractHash: snapshot.run.contractHash,
            type: 'step.verification.staled',
            createdAt: Date.now(),
            payload: {
              stepId,
              previousReceiptHash: step.verificationReceiptHash,
              reason: 'author_revised_candidate',
            },
          })
          snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, staleEvent)
        }
        const runEvent = parseAgentRunEventV1({
          version: 1,
          runId: snapshot.run.id,
          sequence: snapshot.projection.lastSequence + 1,
          generation: snapshot.projection.generation,
          projectId: snapshot.run.projectId,
          worldGroupId: snapshot.run.worldGroupId ?? null,
          contractHash: snapshot.run.contractHash,
          type: 'candidate.revised',
          createdAt: Date.now(),
          payload: {
            stepId,
            attempt: step.attempt,
            previousCandidateHash,
            candidateHash,
          },
        })
        snapshot = await appendPrivilegedAgentRunEventInTransactionV1(snapshot, runEvent)
        if (await db.agentEvents.update(eventId, { content, payload: nextPayload }) !== 1) throw new SfProjectCopyError('/source_61eae05d4b1f1cc5bbb90558', '待更新的 Agent 候选已经移除。')
        const contextManifestHash = contextManifestHashForStepAttemptV1(snapshot, stepId, step.attempt)
        const semanticReviewRequired = snapshot.contract.candidateSemanticReviewPolicy
          ?.taskIds.includes(payload!.taskId as string) === true
        if (
          snapshot.contract.dependencyReceiptPolicy?.requiredForJoin
          && contextManifestHash
          && !semanticReviewRequired
        ) {
          let receipt = null
          try {
            receipt = await Dexie.waitFor(createMasterCandidateStepReceiptV1({
              payload: revisedPayload as unknown as MasterCandidatePayload,
              draft: content,
              attempt: step.attempt,
              contextManifestHash,
              acceptedAt: Date.now(),
              verifierSetVersion: snapshot.contract.dependencyReceiptPolicy.verifierSetVersion,
            }))
          } catch {
            // Invalid author edits remain editable candidates but cannot feed a downstream join.
          }
          if (receipt) {
            const acceptedEvent = parseAgentRunEventV1({
              version: 1,
              runId: snapshot.run.id,
              sequence: snapshot.projection.lastSequence + 1,
              generation: snapshot.projection.generation,
              projectId: snapshot.run.projectId,
              worldGroupId: snapshot.run.worldGroupId ?? null,
              contractHash: snapshot.run.contractHash,
              type: 'step.verification.accepted',
              createdAt: Date.now(),
              payload: { receipt },
            })
            await appendPrivilegedAgentRunEventInTransactionV1(snapshot, acceptedEvent)
          }
        }
        if (proof) {
          await proof.recordRevision(candidateHash, transaction)
          await proof.assertCommitAuthority(transaction)
        }
      },
    )
    return nextPayload
  }

}

/** Explicit author summary replaces earlier dialogue only in planning context; original events remain intact. */
export async function saveLongformPlanningSummaryV1(input: { projectId: number; conversationId: number; scope: WorkspaceScope; summary: string;
  operationFingerprint?: string; authority?: import('./conversation-channel').AgentConversationWriteAuthorityV1 }) {
  const summary = input.summary.trim()
  if (!summary) throw new SfProjectCopyError("/source_b0f141caa8800055816b836c", '请填写需求摘要。')
  const { operationFingerprint, ...target } = input
  return appendAgentEvent({ ...target, kind: 'message', role: 'user', content: summary,
    payload: { type: 'longform-planning-summary-v1', authorConfirmed: true, ...(operationFingerprint && { operationFingerprint }) } })
}
export function buildLongformPlanningDialogueV1(events: AgentEvent[], locale?: LangCode): string {
  const t = masterGenerationTranslator(locale ?? 'zh-CN')
  const summary = [...events].reverse().find(event => {
    if (event.kind !== 'message' || event.role !== 'user') return false
    try { const payload = JSON.parse(event.payload); return payload.type === 'longform-planning-summary-v1' && payload.authorConfirmed === true } catch { return false }
  })
  return events.filter(event => event.kind === 'message' && (!summary || event.sequence >= summary.sequence))
    .map(event => `${event.id === summary?.id ? t('confirmedHistorySummary') : event.role ?? 'assistant'}: ${locale === undefined ? event.content : masterMessageViewV1(locale, event).body}`).join('\n')
}

/** Pending drafts are conversation material, never confirmed project context. */
export function buildPendingCandidateDiscussionV1(events: AgentEvent[], locale?: LangCode): string {
  const t = masterGenerationTranslator(locale ?? 'zh-CN')
  const resolved = new Set(events.filter(event => event.kind === 'confirmation').map(event => {
    try { return JSON.parse(event.payload).candidateEventId as number } catch { return undefined }
  }))
  return events.filter(event => event.kind === 'candidate' && !resolved.has(event.id))
    .map(event => {
      return t('pendingCandidateHeader', { id: String(event.id) }) + event.content
    }).join('\n')
}
