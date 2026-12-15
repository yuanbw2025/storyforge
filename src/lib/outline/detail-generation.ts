import { getLang } from '../../i18n'
import { captureDetailSceneInstructionsV1, assertDetailSceneInstructionsCurrentV1, type DetailSceneInstructionsV1 } from '../../i18n/detail-generation'
import { detailGenerationTranslatorV1 } from '../../i18n/detail-generation-source'
import { DetailUiErrorV1 } from '../../i18n/detail-ui-source'
import { buildDetailedOutlineAuthoringPromptV1 } from '../agent/detailed-outline-authoring'
import { createDetailedOutlineCreativeArtifactV1 } from '../agent/detailed-outline-copilot'
import type { CreativeQualityModeV1 } from '../agent/creative-reliability'
import { streamRegisteredAIEntryV1 } from '../agent/formal-ai-entry'
import { hashCanonicalValue } from '../agent/run/hash'
import {
  beginDetailedOutlineGenerationGatewayStepV1,
  createDetailedOutlineGenerationDurableRunV1,
  DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1,
  DETAILED_OUTLINE_GENERATION_STEP_ID_V1,
  failDetailedOutlineGenerationStepV1,
  finalizeDetailedOutlineGenerationGatewayStepV1,
  hashDetailedOutlineSourceSummaryV1,
  persistDetailedOutlineGenerationCandidateV1,
  recordDetailedOutlineGenerationCandidateV1,
  type DetailedOutlineGenerationCandidateV1,
  type DetailedOutlineGenerationOperationV1,
} from '../agent/run/detailed-outline-generation-durable'
import { resolveRequestConfig } from '../ai/client'
import { assertWorkspaceContentRevisionFreshV1, captureWorkspaceContentRevisionV1 } from '../authoring/content-revision'
import type { AIConfig, ChatMessage, DetailedOutline, WorkspaceScope } from '../types'
import { prepareDetailedOutlineGatewayAssemblyV1 } from './detail-gateway-context'

interface DetailGenerationRequest {
  scope: WorkspaceScope
  worldGroupId: number | null
  outlineNodeId: number
  operation: DetailedOutlineGenerationOperationV1
  chapterTitle: string
  chapterSummary: string
  currentDetailed?: DetailedOutline
  config: AIConfig
  qualityMode: CreativeQualityModeV1
  signal?: AbortSignal
  instructions?: DetailSceneInstructionsV1
  dispatch?: (messages: ChatMessage[], beforeModelDispatch: () => Promise<void>) => Promise<string>
  authority?: { onRunPrepared: (runId: number) => Promise<void>; assertMayDispatch: () => Promise<void> }
}

export function detailedOutlineUserRequest(operation: DetailedOutlineGenerationOperationV1, chapterTitle: string, instructions?: DetailSceneInstructionsV1) {
  const t = detailGenerationTranslatorV1(instructions?.locale ?? getLang(), instructions?.messages)
  return t(operation === 'scenes' ? 'requestSceneContext' : 'requestEnhanced', { title: chapterTitle })
}

async function dispatchDetailedOutline(request: DetailGenerationRequest, messages: ChatMessage[], beforeModelDispatch: () => Promise<void>) {
  const projectId = request.scope.projectId
  const stream = request.operation === 'scenes'
    ? streamRegisteredAIEntryV1(messages, request.config, { formalEntryId: 'outline.detail.scene', category: 'detail.scene', projectId }, request.signal, { beforeModelDispatch })
    : streamRegisteredAIEntryV1(messages, request.config, { formalEntryId: 'outline.detail.enhance', category: 'detail.enhance', projectId }, request.signal, { beforeModelDispatch })
  let output = ''
  for await (const part of stream) output += part
  return output
}

export async function runDetailedOutlineGenerationV1(request: DetailGenerationRequest) {
  const { scope, worldGroupId, outlineNodeId, operation, config, authority, chapterTitle, chapterSummary } = request
  const { projectId } = scope
  const instructions = request.instructions ?? await captureDetailSceneInstructionsV1(getLang())
  const beforeModelDispatch = async () => {
    await assertDetailSceneInstructionsCurrentV1(instructions, operation)
    await authority?.assertMayDispatch()
  }
  await authority?.assertMayDispatch()
  const contentRevision = await captureWorkspaceContentRevisionV1({ scope, worldGroupId })
  const assembled = await prepareDetailedOutlineGatewayAssemblyV1({
    locale: instructions.locale, projectId, scope, worldGroupId, outlineNodeId, operation, config, signal: request.signal,
    authorRequest: detailedOutlineUserRequest(operation, chapterTitle, instructions),
  })
  await assertWorkspaceContentRevisionFreshV1(contentRevision, { scope, worldGroupId })
  const { messages, narrativeBrief } = buildDetailedOutlineAuthoringPromptV1({
    operation, chapterTitle, chapterSummary, assembled, instructions, currentDetailed: request.currentDetailed,
  })
  await assertDetailSceneInstructionsCurrentV1(instructions, operation)
  let snapshot = await createDetailedOutlineGenerationDurableRunV1({ scope, worldGroupId, outlineNodeId, operation, instructionLocale: instructions.locale })
  await authority?.onRunPrepared(snapshot.run.id)
  const sourceSummaryHash = await hashDetailedOutlineSourceSummaryV1(chapterSummary)
  const begun = await beginDetailedOutlineGenerationGatewayStepV1({
    scope, snapshot, worldGroupId, outlineNodeId, assembled, messages,
    binding: { operation, sourceSummaryHash, promptHash: await hashCanonicalValue(messages) },
  })
  snapshot = begun.snapshot
  let output = ''
  const startedAt = Date.now()
  try {
    await authority?.assertMayDispatch()
    output = await (request.dispatch ? request.dispatch(messages, beforeModelDispatch) : dispatchDetailedOutline(request, messages, beforeModelDispatch))
    if (!output.trim()) throw new DetailUiErrorV1('errorModelEmpty')
  } catch (error) {
    await failDetailedOutlineGenerationStepV1({
      scope, snapshot, code: output.trim() ? 'invalid_output_contract' : 'empty_or_cancelled_output',
      retryable: !authority,
    })
    throw error
  }
  const finalized = await finalizeDetailedOutlineGenerationGatewayStepV1({ scope, snapshot, attempt: begun.attempt, output })
  snapshot = finalized.snapshot
  const category = operation === 'scenes' ? 'detail.scene' : 'detail.enhance'
  const { provider, model } = resolveRequestConfig(config, { category }).config
  const creativeArtifact = await createDetailedOutlineCreativeArtifactV1({
    raw: output, operation, narrativeBrief, qualityMode: request.qualityMode, modelIdentity: { provider, model },
    inputText: messages.map(message => message.content).join('\n'), durationMs: Math.max(0, Date.now() - startedAt),
  })
  const outputHash = await hashCanonicalValue(output)
  const candidate: DetailedOutlineGenerationCandidateV1 = {
    version: 1, type: DETAILED_OUTLINE_GENERATION_CANDIDATE_TYPE_V1,
    projectId, outlineNodeId, worldGroupId, operation, sourceSummaryHash, output, outputHash,
    contextManifestHash: finalized.manifest.manifestHash, gatewayEvidenceVersion: 3, contentRevision, creativeArtifact,
    narrativeBrief, workspaceScope: scope, createdAt: Date.now(),
    durable: { runId: snapshot.run.id, stepId: DETAILED_OUTLINE_GENERATION_STEP_ID_V1, attempt: 1, candidateHash: outputHash },
  }
  const persisted = await persistDetailedOutlineGenerationCandidateV1({ scope, candidate })
  const verified = await recordDetailedOutlineGenerationCandidateV1({ scope, snapshot, candidate })
  return { candidate, eventId: persisted.event.id!, snapshot: verified }
}
