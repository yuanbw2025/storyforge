import { ProjectCopyError as SfProjectCopyError } from "../../../i18n/project-copy-value"
import type {
  GenerationNodeShadowTrace,
  PreparedGenerationNode,
} from '../../generation/generation-node'
import type {
  AgentRunEventPayloadByTypeV1,
  AgentRunEventTypeV1,
  AgentRunProjectionV1,
  AnyAgentRunEventV1,
  ContextManifestV1,
  WorkspaceScope,
} from '../../types'
import type { ChatMessage } from '../../types'
import { db } from '../../db/schema'
import { scopeTransactionTables } from '../../workspace/scope'
import {
  appendAgentRunEventV1,
  type AgentRunSnapshotV1,
} from './event-store'
import { canonicalStringify, hashCanonicalValue } from './hash'
import { recordAgentRunArtifactV1 } from '../../memory/artifact-store'

export interface GenerationNodeDurableTraceV1 extends GenerationNodeShadowTrace {
  readonly runId: number
  readonly stepId: string
  readonly events: readonly AnyAgentRunEventV1[]
  readonly traceErrors: readonly string[]
  /** Retain rejected output without inventing an adoptable candidate/manifest. */
  preserveRejectedResponse: (output: unknown) => Promise<void>
  commitCandidate: <T>(input: {
    output: unknown
    candidateHash: string
    requiresConfirmation: boolean
    persistCandidate: () => Promise<T>
  }) => Promise<T>
  projection: () => AgentRunProjectionV1
}

function failureCode(phase: 'model' | 'gate' | 'adoption', error: unknown): string {
  if (phase === 'gate') return 'generation_gate_blocked'
  if (phase === 'adoption') return 'generation_adoption_failed'
  if (error instanceof Error && error.name === 'AbortError') return 'generation_cancelled'
  return 'generation_model_failed'
}

/**
 * Adapts an already-created durable run to the existing GenerationNode trace
 * port. It records hashes and lifecycle evidence only; prompts and model output
 * remain in their established UI/session owner.
 */
export function createGenerationNodeDurableTraceV1(input: {
  scope: WorkspaceScope
  snapshot: AgentRunSnapshotV1
  stepId: string
  manifest?: ContextManifestV1
  /** Required-Gateway adapters persist exact preflight after step.started and before model.requested. */
  beforeModelEvidence?: (input: {
    snapshot: AgentRunSnapshotV1
    prepared: PreparedGenerationNode
    messages: ChatMessage[]
  }) => Promise<AgentRunSnapshotV1>
  /** Required-Gateway adapters finalize ContextManifestV3 after response and before candidate.persisted. */
  afterModelRespondedEvidence?: (input: {
    snapshot: AgentRunSnapshotV1
    output: unknown
    candidateHash: string
  }) => Promise<AgentRunSnapshotV1>
  now?: () => number
}): GenerationNodeDurableTraceV1 {
  if (input.snapshot.run.id == null) throw new SfProjectCopyError("/source_615897028c3e4ec2a4664a00", 'Durable trace 缺少持久化 runId')
  if (input.snapshot.projection.state !== 'planned') {
    throw new SfProjectCopyError("/source_8075a8c03117e285ce58a823", 'Durable trace 只能绑定尚未执行的 planned run')
  }
  if (input.manifest) {
    if (input.beforeModelEvidence || input.afterModelRespondedEvidence) {
      throw new SfProjectCopyError("/source_626077d9f98142eb9db49200", 'Durable trace 不得同时使用旧 ContextManifestV1 与 Gateway evidence hooks')
    }
    if (input.manifest.runId !== input.snapshot.run.id || input.manifest.stepId !== input.stepId) {
      throw new SfProjectCopyError("/source_49f35a90acd3bfd4f05bfe4a", 'Durable trace 的 Context Manifest 与 run/step 不匹配')
    }
    if (
      input.manifest.scope.projectId !== input.snapshot.run.projectId
      || input.manifest.scope.worldGroupId !== (input.snapshot.run.worldGroupId ?? null)
    ) {
      throw new SfProjectCopyError("/source_4d7fc021ef8ee9394379f0c5", 'Durable trace 的 Context Manifest 与 run scope 不匹配')
    }
  }

  let snapshot = input.snapshot
  let modelOutputHash: string | null = null
  const traceErrors: string[] = []
  const now = input.now ?? Date.now

  const append = async <T extends AgentRunEventTypeV1>(
    type: T,
    payload: AgentRunEventPayloadByTypeV1[T],
  ) => {
    snapshot = await appendAgentRunEventV1({
      scope: input.scope,
      runId: snapshot.run.id,
      type,
      payload,
      expectedLastSequence: snapshot.projection.lastSequence,
      now: now(),
    })
  }

  return {
    runId: snapshot.run.id,
    stepId: input.stepId,
    get events() {
      return [...snapshot.events]
    },
    get traceErrors() {
      return [...traceErrors]
    },
    async beforeModel({ prepared, messages }: { prepared: PreparedGenerationNode; messages: ChatMessage[] }) {
      await append('step.scheduled', { stepId: input.stepId })
      await append('step.started', { stepId: input.stepId, attempt: 1 })
      if (input.beforeModelEvidence) {
        snapshot = await input.beforeModelEvidence({ snapshot, prepared, messages })
      }
      if (input.manifest) {
        await append('context.assembled', {
          stepId: input.stepId,
          attempt: 1,
          manifestHash: input.manifest.manifestHash,
        })
      }
      await append('model.requested', {
        stepId: input.stepId,
        attempt: 1,
        bindingHash: await hashCanonicalValue({
          nodeId: prepared.nodeId,
          kind: prepared.kind,
          editableInput: prepared.editableInput,
          messages,
        }),
      })
    },
    async modelResponded(output: unknown) {
      modelOutputHash = await hashCanonicalValue(output)
      await append('model.responded', {
        stepId: input.stepId,
        attempt: 1,
        outputHash: modelOutputHash,
      })
    },
    async preserveRejectedResponse(output: unknown) {
      const recorded = await recordAgentRunArtifactV1({
        scope: input.scope,
        runId: snapshot.run.id!,
        artifactKind: 'raw-response',
        content: typeof output === 'string' ? output : canonicalStringify(output),
        stepId: input.stepId,
        attempt: 1,
        expectedLastSequence: snapshot.projection.lastSequence,
        now: now(),
      })
      snapshot = recorded.snapshot
    },
    async stepSucceeded(output: unknown) {
      const outputHash = modelOutputHash ?? await hashCanonicalValue(output)
      await append('step.succeeded', { stepId: input.stepId, attempt: 1, outputHash })
    },
    async commitCandidate<T>({
      output,
      candidateHash,
      requiresConfirmation,
      persistCandidate,
    }: {
      output: unknown
      candidateHash: string
      requiresConfirmation: boolean
      persistCandidate: () => Promise<T>
    }): Promise<T> {
      const outputHash = await hashCanonicalValue(output)
      if (input.afterModelRespondedEvidence) {
        if (modelOutputHash && modelOutputHash !== outputHash) {
          throw new SfProjectCopyError("/source_2f13f133ca33397de6da18a1", '同一 Gateway attempt 的模型响应已经冻结，不能以不同输出重试候选事务')
        }
        let nextSnapshot = snapshot
        if (!modelOutputHash) {
          nextSnapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'model.responded',
            payload: {
              stepId: input.stepId,
              attempt: 1,
              outputHash,
            },
            expectedLastSequence: snapshot.projection.lastSequence,
            now: now(),
          })
          nextSnapshot = await input.afterModelRespondedEvidence({
            snapshot: nextSnapshot,
            output,
            candidateHash,
          })
          // Response and exact Gateway evidence intentionally survive a failed
          // candidate transaction. Advance the local CAS cursor now so a retry
          // only replays the candidate body + candidate.persisted transaction.
          snapshot = nextSnapshot
          modelOutputHash = outputHash
        }
        const committed = await db.transaction(
          'rw',
          scopeTransactionTables(
            db.agentConversations,
            db.agentEvents,
            db.agentRuns,
            db.agentRunEvents,
          ),
          async () => {
            const persisted = await persistCandidate()
            const committedSnapshot = await appendAgentRunEventV1({
              scope: input.scope,
              runId: snapshot.run.id,
              type: 'candidate.persisted',
              payload: {
                stepId: input.stepId,
                attempt: 1,
                candidateHash,
                requiresConfirmation,
              },
              expectedLastSequence: nextSnapshot.projection.lastSequence,
              now: now(),
            })
            return { persisted, nextSnapshot: committedSnapshot }
          },
        )
        snapshot = committed.nextSnapshot
        return committed.persisted
      }
      const committed = await db.transaction(
        'rw',
        scopeTransactionTables(
          db.agentConversations,
          db.agentEvents,
          db.agentRuns,
          db.agentRunEvents,
        ),
        async () => {
          let nextSnapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'model.responded',
            payload: {
              stepId: input.stepId,
              attempt: 1,
              outputHash,
            },
            expectedLastSequence: snapshot.projection.lastSequence,
            now: now(),
          })
          const persisted = await persistCandidate()
          nextSnapshot = await appendAgentRunEventV1({
            scope: input.scope,
            runId: snapshot.run.id,
            type: 'candidate.persisted',
            payload: {
              stepId: input.stepId,
              attempt: 1,
              candidateHash,
              requiresConfirmation,
            },
            expectedLastSequence: nextSnapshot.projection.lastSequence,
            now: now(),
          })
          return { persisted, nextSnapshot }
        },
      )
      snapshot = committed.nextSnapshot
      modelOutputHash = outputHash
      return committed.persisted
    },
    async stepFailed({ phase, error }) {
      await append('step.failed', {
        stepId: input.stepId,
        attempt: 1,
        code: failureCode(phase, error),
        retryable: phase !== 'adoption',
      })
    },
    onTraceError(error: unknown) {
      traceErrors.push(error instanceof Error ? error.message : String(error))
    },
    projection() {
      return snapshot.projection
    },
  }
}
