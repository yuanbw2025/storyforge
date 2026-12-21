import { ProjectCopyText as NativeText, captureProjectCopyParameter as copyArgument } from '../../i18n/project-copy-value'
import { getProjectCopy } from '../../i18n/project-copy-browser'
import type { LangCode } from '../../i18n/catalog'
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { requireFixedBudgetValueV1 } from '../agent/finite-budget'
import {
  acceptAgentRunContract,
  appendAgentRunEventV1,
  allocateInMemoryAgentRunIdV1,
  createContextManifestFromAssemblyV1,
  createContextManifestV2FromV1,
  createAgentRunV1,
  createGenerationNodeDurableTraceV1,
  createGenerationNodeShadowTraceV1,
  hashCanonicalValue,
  readAgentRunV1,
  type AgentRunSnapshotV1,
  type GenerationNodeDurableTraceV1,
  type GenerationNodeShadowTraceV1,
} from '../agent/run'
import {
  finalizeContextGatewayAttemptEvidenceV1,
  recordContextGatewayPreflightEvidenceV1,
  type ContextGatewayPreflightEvidenceV1,
} from '../context-gateway/attempt-evidence'
import {
  assertAgentSkillBindingMatchesAssemblyV2,
  createAgentSkillExecutionBindingV2,
} from '../agent/execution-binding'
import {
  getAgentSkillV1,
  resolveAgentSkillContextSourceKeysV1,
} from '../agent/skill-registry'
import { appendAgentEvent, getOrCreateAgentConversation } from '../agent/conversations'
import { db } from '../db/schema'
import type { GenerationNodeShadowTrace } from '../generation/generation-node'
import {
  assertWorkspaceContentRevisionFreshV1,
  captureWorkspaceContentRevisionV1,
  type WorkspaceContentRevisionVectorV1,
} from '../authoring/content-revision'
import type { AssembleContextResult } from '../registry/types'
import { resolveScope } from '../workspace/scope'
import type {
  AgentExecutionBoundaryV1,
  AgentRunContractV3,
  AgentSkillExecutionBindingV2,
  WorkspaceScope,
} from '../types'
import type { OutlineGenerationRequest } from './generation-request'
import {
  encodeGenerationOperation,
  outlineGenerationModuleKey,
} from './generation-request'
import {
  OUTLINE_GENERATION_CONVERSATION_PURPOSE,
  OUTLINE_BATCH_MEMBER_PAYLOAD_TYPE_V1,
  OUTLINE_GENERATION_STARTED_PAYLOAD_TYPE_V1,
  OUTLINE_GENERATION_TERMINAL_VERIFIER_V1,
  persistOutlineGenerationCandidateV1,
  type OutlineGenerationBatchRefV1,
  type OutlineGenerationAuthorityV1,
  type ChunkedOutlineCandidateRefV1,
  type OutlineGenerationCandidateV1,
} from './candidate-lifecycle'
import { outlineGatewayExecutionFromAssemblyV1 } from './gateway-context'

export * from './candidate-lifecycle'

function targetOutlineNodeId(request: OutlineGenerationRequest): number | undefined {
  if (request.kind === 'single-chapter') return request.chapterId
  if (request.kind === 'single-volume' || request.kind === 'chapters') return request.volumeId
  return undefined
}

function writeFields(request: OutlineGenerationRequest): string[] {
  if (request.kind === 'single-chapter' || request.kind === 'single-volume') return ['summary']
  return ['parentId', 'type', 'title', 'summary', 'order']
}

function outlineSkillId(request: OutlineGenerationRequest): 'outline.volumes' | 'outline.chapters' {
  return request.kind === 'volumes' || request.kind === 'single-volume'
    ? 'outline.volumes'
    : 'outline.chapters'
}

export function resolveOutlineGenerationSourceKeysV2(input: {
  request: OutlineGenerationRequest
  hasPriorOutlineCandidate?: boolean
}): string[] {
  const skill = getAgentSkillV1(outlineSkillId(input.request), 'outline')
  return resolveAgentSkillContextSourceKeysV1(skill, {
    includeOptional: input.hasPriorOutlineCandidate === true,
  })
}

export async function resolveOutlineGenerationExecutionBindingV2(input: {
  request: OutlineGenerationRequest
  priorOutlineCandidateText?: string
  executionBoundary?: AgentExecutionBoundaryV1
}): Promise<AgentSkillExecutionBindingV2> {
  const skill = getAgentSkillV1(outlineSkillId(input.request), 'outline')
  const priorText = input.priorOutlineCandidateText?.trim() ?? ''
  return createAgentSkillExecutionBindingV2(skill, {
    optionalContextActivations: priorText ? [{
      sourceKey: 'priorOutlineCandidate',
      reasonCode: 'prior-outline-candidate',
      boundaryHash: await hashCanonicalValue(priorText),
    }] : [],
    writeTargets: (input.executionBoundary ?? 'formal') === 'formal' ? [{
      table: 'outlineNodes',
      fields: writeFields(input.request),
      mode: 'author-confirmed',
    }] : [],
  })
}

async function outlineRunContract(input: {
  projectId: number
  worldGroupId: number | null
  request: OutlineGenerationRequest
  assembled: AssembleContextResult
  priorOutlineCandidateText?: string
  executionBoundary: AgentExecutionBoundaryV1
  binding?: AgentSkillExecutionBindingV2
}): Promise<AgentRunContractV3> {
  const stepId = encodeGenerationOperation(input.request)
  const outlineNodeId = targetOutlineNodeId(input.request)
  const binding = input.binding ?? await resolveOutlineGenerationExecutionBindingV2({
    request: input.request,
    priorOutlineCandidateText: input.priorOutlineCandidateText,
    executionBoundary: input.executionBoundary,
  })
  assertAgentSkillBindingMatchesAssemblyV2(binding, input.assembled, ((p0) => new NativeText('/source_bcbfea9c532a3f713bd732e6', `大纲 ${p0}`, { p0 }))(copyArgument(stepId)))
  return {
    version: 3,
    executionBoundary: input.executionBoundary,
    objective: `生成${outlineGenerationModuleKey(input.request) === 'outline.volume' ? '卷纲' : '章纲'}候选：${stepId}`,
    workflowKind: input.executionBoundary === 'formal' ? 'long-running-resumable' : 'direct-generation',
    scope: {
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      outlineNodeIds: outlineNodeId == null ? undefined : [outlineNodeId],
    },
    permissions: {
      contextSourceKeys: [...binding.contextSourceKeys],
      writeTargets: binding.writeTargets.map(target => ({ ...target, fields: [...target.fields] })),
    },
    executionBindings: [{ stepId, ...binding }],
    budget: {
      maxModelCalls: 1,
      maxToolCalls: 0,
      maxInputTokens: input.assembled.inputBudget,
      maxOutputTokens: requireFixedBudgetValueV1(binding.maxOutputTokens),
      maxAttemptsPerStep: 1,
    },
    acceptance: input.executionBoundary === 'formal' ? [
      { id: 'outline.output', kind: 'output-present', required: true },
      { id: 'outline.confirmed', kind: 'author-confirmed', required: true },
      { id: 'outline.adopted', kind: 'adoption-committed', required: true },
      { id: 'outline.post-state', kind: 'post-state-matches', required: true },
    ] : [
      { id: 'outline.output', kind: 'output-present', required: true },
    ],
    verificationPlan: input.executionBoundary === 'formal' ? [{
      id: 'outline.terminal',
      kind: 'terminal',
      verifier: OUTLINE_GENERATION_TERMINAL_VERIFIER_V1,
      criterionIds: [
        'outline.output',
        'outline.confirmed',
        'outline.adopted',
        'outline.post-state',
      ],
    }] : [{
      id: 'outline.shadow-terminal',
      kind: 'terminal',
      verifier: 'shadow-output-presence-v1',
      criterionIds: ['outline.output'],
    }],
    failurePolicy: {
      onProtocolError: 'fail',
      onVerificationFailure: 'fail',
      onStaleInput: 'pause-for-author',
    },
  }
}

async function outlineManifest(input: {
  runId: number
  projectId: number
  worldGroupId: number | null
  request: OutlineGenerationRequest
  assembled: AssembleContextResult
  binding: AgentSkillExecutionBindingV2
}) {
  const outlineNodeId = targetOutlineNodeId(input.request)
  return createContextManifestFromAssemblyV1({
    runId: input.runId,
    stepId: encodeGenerationOperation(input.request),
    attempt: 1,
    projectId: input.projectId,
    worldGroupId: input.worldGroupId,
    declaredSourceKeys: input.binding.contextSourceKeys,
    assembled: input.assembled,
    boundary: outlineNodeId == null ? undefined : { outlineNodeId },
    readerVersion: 'assemble-context-v1',
  })
}

export async function createOutlineGenerationShadowTraceV1(input: {
  projectId: number
  worldGroupId: number | null
  request: OutlineGenerationRequest
  assembled: AssembleContextResult
  priorOutlineCandidateText?: string
  binding?: AgentSkillExecutionBindingV2
  executionBoundary?: AgentExecutionBoundaryV1
}): Promise<GenerationNodeShadowTraceV1> {
  const runId = allocateInMemoryAgentRunIdV1()
  const stepId = encodeGenerationOperation(input.request)
  const executionBoundary = input.executionBoundary ?? 'evaluation'
  const binding = input.binding ?? await resolveOutlineGenerationExecutionBindingV2({
    ...input,
    executionBoundary,
  })
  const acceptedContract = await acceptAgentRunContract(await outlineRunContract({
    ...input,
    executionBoundary,
    binding,
  }))
  const manifest = await outlineManifest({
    runId,
    projectId: input.projectId,
    worldGroupId: input.worldGroupId,
    request: input.request,
    assembled: input.assembled,
    binding,
  })
  return createGenerationNodeShadowTraceV1({ runId, stepId, acceptedContract, manifest })
}

export interface OutlineGenerationTraceV1 extends GenerationNodeShadowTrace {
  readonly executionBoundary: AgentExecutionBoundaryV1
  readonly adoptable: boolean
  readonly mode: 'durable-shadow' | 'shadow-only'
  readonly shadow: GenerationNodeShadowTraceV1
  readonly durable?: GenerationNodeDurableTraceV1
  readonly initializationError?: string
  readonly traceErrors: readonly string[]
  persistCandidate: (output: string, chunked?: ChunkedOutlineCandidateRefV1) => Promise<OutlineGenerationCandidateV1 | null>
  terminateRun: (input: { status: 'failed' | 'cancelled'; code: string; operationFingerprint?: string }) => Promise<void>
}

export type OutlineGenerationTraceFaultBoundaryV1 =
  | 'trace-initialization'
  | 'before-model-evidence'
  | 'candidate-persistence'

function composeOutlineTraces(input: {
  shadow: GenerationNodeShadowTraceV1
  durable?: GenerationNodeDurableTraceV1
  scope?: WorkspaceScope
  conversationId?: number
  request: OutlineGenerationRequest
  batch?: OutlineGenerationBatchRefV1
  contentRevision?: WorkspaceContentRevisionVectorV1
  parserLocale?: LangCode
  initializationError?: string
  executionBoundary: AgentExecutionBoundaryV1
  faultInjector?: (boundary: OutlineGenerationTraceFaultBoundaryV1) => void | Promise<void>
}): OutlineGenerationTraceV1 {
  const diagnostics: string[] = input.initializationError ? [input.initializationError] : []
  const traces: GenerationNodeShadowTrace[] = [input.shadow]
  if (input.durable) traces.push(input.durable)
  let persistedCandidate: OutlineGenerationCandidateV1 | null = null
  let pendingModelOutput: unknown
  const strict = input.executionBoundary === 'formal'
  const notify = async (action: (trace: GenerationNodeShadowTrace) => Promise<void>) => {
    for (const trace of traces) {
      try {
        await action(trace)
      } catch (error) {
        diagnostics.push(error instanceof Error ? error.message : String(error))
        try {
          trace.onTraceError?.(error)
        } catch {
          // Trace diagnostics must not replace the generation result.
        }
        if (strict) throw error
      }
    }
  }
  return {
    executionBoundary: input.executionBoundary,
    adoptable: strict && Boolean(input.durable),
    mode: input.durable ? 'durable-shadow' : 'shadow-only',
    shadow: input.shadow,
    durable: input.durable,
    initializationError: input.initializationError,
    get traceErrors() {
      return [...diagnostics]
    },
    async beforeModel(value) {
      if (input.faultInjector && !import.meta.env.PROD) {
        await input.faultInjector('before-model-evidence')
      }
      await notify(trace => trace.beforeModel(value))
    },
    // Durable model.responded is committed together with the candidate body.
    // The in-memory shadow still observes the response immediately.
    modelResponded: value => {
      pendingModelOutput = value
      return notify(trace => trace === input.durable
        ? Promise.resolve()
        : trace.modelResponded(value))
    },
    async candidateReady(output: unknown) {
      if (typeof output !== 'string') return
      if (!input.durable || !input.scope || input.conversationId == null) {
        if (strict) throw new SfProjectCopyError("/source_fe8427c7a3cb12c6481b811a", '正式大纲运行缺少 durable candidate store')
        return
      }
      try {
        if (input.faultInjector && !import.meta.env.PROD) {
          await input.faultInjector('candidate-persistence')
        }
        persistedCandidate = await persistOutlineGenerationCandidateV1({
          scope: input.scope,
          conversationId: input.conversationId,
          request: input.request,
          durable: input.durable,
          output,
          parserLocale: input.parserLocale,
          batch: input.batch,
          contentRevision: input.contentRevision,
        })
      } catch (error) {
        diagnostics.push(error instanceof Error ? error.message : String(error))
        try {
          input.durable.onTraceError?.(error)
        } catch {
          // Candidate tracing remains behavior-neutral until the durable path is authoritative.
        }
        if (strict) throw error
      }
    },
    // The H0 shadow remains behavior-neutral. Durable outline runs do not
    // succeed until the persisted candidate has been confirmed and adopted.
    stepSucceeded: value => notify(trace => trace === input.shadow
      ? trace.stepSucceeded(value)
      : Promise.resolve()),
    stepFailed: value => notify(async trace => {
      // Successful candidates commit model.responded atomically with the
      // candidate body. A deterministic gate rejection has no candidate, so
      // persist its response hash immediately before the failure evidence.
      if (trace === input.durable && value.phase === 'gate') {
        await trace.modelResponded(pendingModelOutput)
        await input.durable.preserveRejectedResponse(pendingModelOutput)
      }
      await trace.stepFailed(value)
    }),
    async persistCandidate(output: string, chunked?: ChunkedOutlineCandidateRefV1) {
      if (!output.trim()) return null
      if (!input.durable || !input.scope || input.conversationId == null) {
        if (strict) throw new SfProjectCopyError("/source_fe8427c7a3cb12c6481b811a", '正式大纲运行缺少 durable candidate store')
        return null
      }
      if (persistedCandidate?.output === output) return persistedCandidate
      if (input.faultInjector && !import.meta.env.PROD) {
        await input.faultInjector('candidate-persistence')
      }
      persistedCandidate = await persistOutlineGenerationCandidateV1({
        scope: input.scope,
        conversationId: input.conversationId,
        request: input.request,
        durable: input.durable,
        output,
        parserLocale: input.parserLocale,
        chunked,
        batch: input.batch,
        contentRevision: input.contentRevision,
      })
      return persistedCandidate
    },
    async terminateRun({ status, code, operationFingerprint }) {
      if (!input.durable || !input.scope) return
      const projection = (await readAgentRunV1(input.scope, input.durable.runId)).projection
      if (['completed', 'failed', 'cancelled', 'recovery_required'].includes(projection.state)) return
      await appendAgentRunEventV1({
        scope: input.scope,
        runId: input.durable.runId,
        type: status === 'cancelled' ? 'run.cancelled' : 'run.failed',
        payload: status === 'cancelled'
          ? { reason: code.trim().slice(0, 200) || 'outline_generation_cancelled', ...(operationFingerprint && { operationFingerprint }) }
          : { code: code.trim().slice(0, 160) || 'outline_generation_failed', retryable: false },
        expectedLastSequence: projection.lastSequence,
      })
    },
    onTraceError(error: unknown) {
      diagnostics.push(error instanceof Error ? error.message : String(error))
    },
  }
}

export async function createOutlineGenerationTraceV1(input: {
  projectId: number
  scope?: WorkspaceScope
  worldGroupId: number | null
  request: OutlineGenerationRequest
  assembled: AssembleContextResult
  priorOutlineCandidateText?: string
  batch?: OutlineGenerationBatchRefV1
  chunkedStart?: Pick<ChunkedOutlineCandidateRefV1, 'sessionId' | 'blockIndex'>
  contentRevision?: WorkspaceContentRevisionVectorV1
  parserLocale?: LangCode
  durable?: boolean
  executionBoundary?: AgentExecutionBoundaryV1
  authority?: OutlineGenerationAuthorityV1
  /** Development/test-only deterministic interruption hook. */
  faultInjector?: (boundary: OutlineGenerationTraceFaultBoundaryV1) => void | Promise<void>
}): Promise<OutlineGenerationTraceV1> {
  const executionBoundary = input.executionBoundary ?? 'formal'
  const binding = await resolveOutlineGenerationExecutionBindingV2({ ...input, executionBoundary })
  assertAgentSkillBindingMatchesAssemblyV2(binding, input.assembled, ((p0) => new NativeText('/source_bcbfea9c532a3f713bd732e6', `大纲 ${p0}`, { p0 }))(copyArgument(encodeGenerationOperation(input.request))))
  const shadow = await createOutlineGenerationShadowTraceV1({ ...input, executionBoundary, binding })
  const durableEnabled = input.durable ?? true
  if (!durableEnabled) {
    if (executionBoundary === 'formal') {
      throw new SfProjectCopyError("/source_64c3b3e9053ce1dcf9723a99", '正式大纲运行必须启用 durable Harness，已阻止模型调用。')
    }
    return composeOutlineTraces({
      shadow,
      request: input.request,
      batch: input.batch,
      executionBoundary,
      faultInjector: input.faultInjector,
    })
  }

  let created: AgentRunSnapshotV1 | null = null
  let scope: WorkspaceScope | null = null
  try {
    if (input.faultInjector && !import.meta.env.PROD) {
      await input.faultInjector('trace-initialization')
    }
    scope = await resolveScope({ projectId: input.projectId, scope: input.scope })
    const resolvedScope = scope
    const contentRevision = input.contentRevision ?? (executionBoundary === 'formal'
      ? await captureWorkspaceContentRevisionV1({
          scope,
          worldGroupId: input.worldGroupId,
        })
      : undefined)
    if (contentRevision) {
      await assertWorkspaceContentRevisionFreshV1(contentRevision, {
        scope,
        worldGroupId: input.worldGroupId,
      })
    }
    const conversation = await getOrCreateAgentConversation({
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      purpose: OUTLINE_GENERATION_CONVERSATION_PURPOSE,
      title: '大纲生成记录',
      scope,
      assertCommitAuthority: input.authority?.assertCommitAuthority,
    })
    if (conversation.id == null) throw new SfProjectCopyError("/source_b7bd9cbf10502f56589ffb2d", '大纲生成对话缺少持久化 ID')
    const conversationId = conversation.id
    const batch = input.batch
    const chunked = input.chunkedStart
    const operationFingerprint = input.authority?.operationFingerprint
    created = await createAgentRunV1({
      scope,
      worldGroupId: input.worldGroupId,
      conversationId,
      contract: await outlineRunContract({ ...input, executionBoundary, binding }),
      ...((batch || chunked || input.authority) && { initialize: {
        tables: [db.agentConversations, db.agentEvents],
        async record(snapshot, transaction) {
          await input.authority?.assertCommitAuthority(transaction)
          if (batch || chunked || operationFingerprint) await appendAgentEvent({ scope: resolvedScope, projectId: resolvedScope.projectId, conversationId,
            durableRunId: snapshot.run.id, kind: 'task', content: getProjectCopy().text('/source_2d992d7bd2e5ba85cac65227'),
            payload: { version: 1, type: batch ? OUTLINE_BATCH_MEMBER_PAYLOAD_TYPE_V1 : OUTLINE_GENERATION_STARTED_PAYLOAD_TYPE_V1,
              runId: snapshot.run.id, operation: encodeGenerationOperation(input.request),
              ...(batch && { batch }), ...(chunked && { chunked }), ...(operationFingerprint && { operationFingerprint }) } })
          if (batch) await input.authority?.assertCommitAuthority(transaction)
          return snapshot
        },
      } }),
    })
    const manifestV1 = await outlineManifest({
      runId: created.run.id,
      projectId: input.projectId,
      worldGroupId: input.worldGroupId,
      request: input.request,
      assembled: input.assembled,
      binding,
    })
    const gatewayExecution = outlineGatewayExecutionFromAssemblyV1(input.assembled)
    if (executionBoundary === 'formal' && !gatewayExecution) {
      throw new SfProjectCopyError("/source_c50148e36e97a1343c642b07", '正式大纲运行缺少 required Context Gateway 执行结果，已阻止模型调用。')
    }
    const baseManifest = gatewayExecution
      ? await createContextManifestV2FromV1({ manifest: manifestV1, scope: resolvedScope })
      : null
    let preflight: ContextGatewayPreflightEvidenceV1 | null = null
    const durable = createGenerationNodeDurableTraceV1({
      scope: resolvedScope,
      snapshot: created,
      stepId: encodeGenerationOperation(input.request),
      ...(gatewayExecution && baseManifest ? {
        beforeModelEvidence: async ({ snapshot, messages }) => {
          const recorded = await recordContextGatewayPreflightEvidenceV1({
            scope: resolvedScope,
            runId: snapshot.run.id!,
            stepId: encodeGenerationOperation(input.request),
            attempt: 1,
            contextPacket: gatewayExecution.contextPacket,
            selector: gatewayExecution.selector,
            renderedRequest: messages,
            sourceSnapshots: gatewayExecution.sourceSnapshots,
            toolTranscript: gatewayExecution.toolTranscript,
            expectedLastSequence: snapshot.projection.lastSequence,
          })
          preflight = recorded.evidence
          return recorded.snapshot
        },
        afterModelRespondedEvidence: async ({ snapshot, output, candidateHash }) => {
          if (!preflight) throw new SfProjectCopyError("/source_77031523635a2ce8d5dd4d04", '大纲 Gateway 缺少模型调用前的 exact preflight 证据。')
          const finalized = await finalizeContextGatewayAttemptEvidenceV1({
            scope: resolvedScope,
            runId: snapshot.run.id!,
            stepId: encodeGenerationOperation(input.request),
            attempt: 1,
            baseManifest,
            preflight,
            selector: gatewayExecution.selector,
            sufficiency: gatewayExecution.sufficiency,
            retrievalTrace: gatewayExecution.retrievalTrace,
            gatewayVersionHash: gatewayExecution.contextPacket.gatewayVersionHash,
            policyHash: gatewayExecution.contextPacket.policyHash,
            rawResponse: output,
            candidateHash,
            expectedLastSequence: snapshot.projection.lastSequence,
          })
          return finalized.snapshot
        },
      } : { manifest: manifestV1 }),
    })
    return composeOutlineTraces({
      shadow,
      durable,
      scope,
      conversationId: conversation.id,
      request: input.request,
      batch: input.batch,
      contentRevision,
      parserLocale: input.parserLocale,
      executionBoundary,
      faultInjector: input.faultInjector,
    })
  } catch (error) {
    const initializationError = error instanceof Error ? error.message : String(error)
    if (created && scope) {
      await appendAgentRunEventV1({
        scope,
        runId: created.run.id,
        type: 'run.failed',
        payload: { code: 'trace_initialization_failed', retryable: true },
        expectedLastSequence: created.projection.lastSequence,
      }).catch(() => undefined)
    }
    if (executionBoundary === 'formal') throw error
    return composeOutlineTraces({
      shadow,
      request: input.request,
      batch: input.batch,
      initializationError,
      executionBoundary,
      faultInjector: input.faultInjector,
    })
  }
}
