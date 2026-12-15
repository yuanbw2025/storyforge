import type { CreativeArtifactV1 } from './creative-reliability'
import { revalidateDetailedOutlineCreativeDraftV1 } from './detailed-outline-copilot'
import { revalidateStoryArcCreativeDraftV1 } from './story-arc-copilot'
import { revalidateOutlineCreativeDraftV1 } from './outline-copilot'
import { revalidateProseCreativeDraftV1 } from './prose-copilot'
import type { MasterCandidatePayload } from './orchestrator'
import { prepareMasterPostAdoptionWithWorldviewV2, publishMasterContinuationWithWorldviewV2,
  runMasterWithWorldviewV2, verifyMasterWithWorldviewV2 } from './run/master-worldview-v2'
import type { AgentRunSnapshotV1 } from './run/event-store'
import { isWorkAgentRunScopeV1, type AgentRunOwnerScopeV1 } from './run/owner-scope'

export function revalidateMasterConversationCandidateV1(input: {
  draft: string
  creativeArtifact: CreativeArtifactV1
  payload: Readonly<Record<string, unknown>>
}): CreativeArtifactV1 {
  const payload = input.payload as unknown as MasterCandidatePayload
  if (payload.skillId === 'outline.details' && payload.narrativeBrief) return revalidateDetailedOutlineCreativeDraftV1({ raw: input.draft, operation: 'enhanced', narrativeBrief: payload.narrativeBrief, previousArtifact: input.creativeArtifact })
  if (payload.skillId === 'outline.story-arcs' && payload.storyArcKind) {
    return revalidateStoryArcCreativeDraftV1({
      draft: input.draft,
      snapshot: payload.baseSnapshot as Parameters<typeof revalidateStoryArcCreativeDraftV1>[0]['snapshot'],
      kind: payload.storyArcKind,
      mutation: payload.storyArcMutationRequest,
      previousArtifact: input.creativeArtifact,
    })
  }
  if (payload.agentId === 'outline' && payload.outlineMode) {
    return revalidateOutlineCreativeDraftV1({
      draft: input.draft,
      snapshot: payload.baseSnapshot as Parameters<typeof revalidateOutlineCreativeDraftV1>[0]['snapshot'],
      previousArtifact: input.creativeArtifact,
    })
  }
  if (payload.agentId === 'prose' && payload.informationBoundary) {
    return revalidateProseCreativeDraftV1({
      draft: input.draft,
      informationBoundary: payload.informationBoundary,
      previousArtifact: input.creativeArtifact,
    })
  }
  return input.creativeArtifact
}

export async function advanceMasterConversationCandidateV1(input: Parameters<typeof runMasterWithWorldviewV2>[0] & {
  snapshot: AgentRunSnapshotV1; adoptedEventId: number
}) {
  if (input.snapshot.projection.state !== 'running' || !Object.values(input.snapshot.projection.steps).some(step => step.status === 'scheduled')) return []
  const { snapshot, adoptedEventId, ...options } = input
  const next = await runMasterWithWorldviewV2({ ...options, runId: snapshot.run.id })
  return next.candidates.filter(item => item.event.id != null && item.event.id !== adoptedEventId && item.runtime != null)
}

export async function settleMasterConversationPhaseV1(input: {
  scope: AgentRunOwnerScopeV1; runId: number; signal?: AbortSignal; assertMayDispatch?: () => Promise<void>
}) {
  const verification = await verifyMasterWithWorldviewV2(input)
  if (!verification.accepted) return { verification, continued: false, downstream: [] as string[] }
  const scope = input.scope
  if (!isWorkAgentRunScopeV1(scope)) return { verification, continued: false, downstream: [] as string[] }
  const continued = await publishMasterContinuationWithWorldviewV2(scope, input.runId)
  try {
    const downstream = await prepareMasterPostAdoptionWithWorldviewV2({ ...input, scope })
    return { verification, continued, downstream }
  } catch (error) {
    const detail = error instanceof Error ? error.message : String(error)
    return { verification, continued, downstream: [], downstreamError: detail }
  }
}
