import Dexie, { type Table } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'

const RETENTION_MS = 24 * 60 * 60 * 1000

export type McpState = 'available' | 'not_available' | 'invalid_input' | 'conflict' |
  'awaiting_author' | 'running' | 'candidate_ready' | 'committed' | 'completed' |
  'cancelled' | 'failed' | 'needs_verification' | 'application_unavailable'

export interface McpResult {
  state: McpState
  message?: string
  operationId?: string
  result?: object
}

export interface McpReceipt {
  id: string
  scopeKey: string
  name: string
  requestKey: string
  inputHash: string
  state: McpState
  createdAt: number
  updatedAt: number
  expiresAt: number
  build: string
  result?: object
  message?: string
  nativeWorkspaceUid?: string
  nativeWorkspacePackageHash?: string
  nativeSourceSha256?: string
  nativeCommunityReceipt?: import('./community-works').McpCommunityReceipt
  nativeLfgChange?: import('./community-recruitment').McpCommunityRecruitmentReceipt
  nativeLfgRoom?: { applicationId: string; releaseHash: string }
  nativeOnlineRoom?: import('./online-room').McpOnlineRoomOperation
  nativeFeedback?: import('./feedback').McpFeedbackReceipt
  nativeCloudBackupRevision?: string
  nativeReferenceId?: number
  nativeSnapshotId?: number
  nativeCoverAdoption?: { draftId: number; operationKey: string }
  nativeLongformDraftIntent?: import('./longform-draft').McpLongformDraftIntent
  nativeConversationGroupId?: number | null
  nativeHistoryDraftGroupId?: number | null
  nativeGeographyConcept?: { worldGroupId: number | null; sourceRevision: string }
  nativeHistoryTextRunChange?: import('./world-origin-runs').WorldOriginRunRecovery
  nativeHistoryRunChange?: import('./world-origin-runs').WorldOriginRunRecovery
  nativeWorldOriginRunChange?: import('./world-origin-runs').WorldOriginRunRecovery
  nativeOutlineBatch?: import('./outline-batch').OutlineBatchRecovery
  nativeLongformCandidate?: { eventId: number; worldGroupId?: number; change: import('./longform-candidates').LongformCandidateChangeKind }
  nativeWorkshopInstall?: import('../extensions/store').ExtensionPackageIdentity[]
  nativeWorkshopRemoval?: import('./workshop').McpWorkshopRemoval
  nativeExtensionOwner?: import('../extensions/types').ExtensionOwner
  nativeExtensionWorkflow?: true
  nativeSourceDeclarationHash?: string
  nativeOriginalChapterCount?: number
  nativeVolumeUid?: string
  nativeDerivedRelease?: boolean
  nativeProductionId?: number
  nativeBuildId?: number
  nativeAvgAssemblyPlanHash?: string
  nativeOpenWorldCreatorStartCommandId?: string
  nativeCreatorConversationId?: number
  nativeCreatorMediaStage?: { artifactKey: string; slotKey: string; mediaRequirementsHash: string; fileName: string }
  nativeCreatorEditIntakeClosure?: import('./open-world-creator-edit').McpCreatorEditIntakeClosure
  nativeRuntimeSessionId?: number
  nativeOpenWorldPendingCommand?: { commandId: string; requestFingerprint: string }
  nativeOpenWorldDirector?: true
  nativeStyleDecision?: McpToolArguments['storyforge_work_style_control']['decision']
  nativeReferenceDerivedOperation?: import('./reference-derived').McpReferenceDerivedOperation
  nativeCharacterLifecycleDecision?: McpToolArguments['storyforge_character_lifecycle_decide']['decision']
  nativeCharacterRelationResumeOperationId?: string
  nativeExampleId?: McpToolArguments['storyforge_device_example_start']['exampleId']
  nativeAdventureDecision?: 'adopt' | 'discard'
  nativeAdventurePackage?: { releaseHash: string; candidateHash: string }
  nativeChatReplyDecision?: 'adopt' | 'discard'
  nativeChatSourceTask?: McpToolArguments['storyforge_chat_authoring_source_run_get']['task']
  nativeChatNarrativeOption?: McpToolArguments['storyforge_chat_player_narrative_select']['optionKey']
  nativeChatVisualOperation?: import('./chat-visuals').McpChatVisualOperation
  nativeChatReleaseUpgrade?: import('./chat-upgrade').McpChatUpgradeWitness
  nativeTtrpgViewer?: { role: 'player' | 'host'; viewerKey: string }
  nativeTtrpgScripted?: import('./ttrpg-scripted').ScriptedTableWitness
  nativeScriptedKp?: import('./ttrpg-scripted-kp').ScriptedKpWitness
  nativeScriptedDecision?: import('./ttrpg-scripted-decision').ScriptedDecisionWitness
  nativeScriptedMedia?: import('./ttrpg-scripted-media').ScriptedMediaWitness
  nativeScriptedContinuation?: import('./ttrpg-scripted-continuation').ScriptedContinuationWitness
  nativeTtrpgKp?: import('./ttrpg-open').McpTtrpgKpOperation
  nativeTtrpgHosting?: import('./ttrpg-open').McpTtrpgHostingOperation
  nativeTtrpgContinuation?: import('./ttrpg-open').McpTtrpgContinuation
  nativeTtrpgStage?: import('../ttrpg/open-table-service').TtrpgOpenTableStageProofV1
  nativeTtrpgIntentOrigin?: import('../ttrpg/open-table-service').TtrpgOpenTableIntentOriginV1
  nativeTtrpgIntentAdoption?: import('./ttrpg-open').McpTtrpgIntentAdoption
  nativeTtrpgIntentRejection?: import('./ttrpg-open').McpTtrpgIntentRejection
  nativeTtrpgModelCancellation?: import('./ttrpg-open').McpTtrpgModelCancellation
  nativeTtrpgOriginalCapture?: import('./ttrpg-production-original').McpTtrpgOriginalCapture
  nativeTtrpgProductionRevisionKind?: McpToolArguments['storyforge_ttrpg_production_revision_apply']['change']['kind']
  nativeTtrpgIntentClarification?: import('../ttrpg/open-table-service').TtrpgOpenTableClarificationProofV1
  nativeTtrpgEpochKey?: string
  nativeTtrpgManualResume?: { epochKey: string; baseSequence: number }
  nativeTtrpgStartBaseSequence?: number
  nativeForeshadowDecision?: 'adopt' | 'reject' | 'abandon'
  nativeCultivationProgressDecision?: 'adopt' | 'reject' | 'abandon'
  nativeTimelineSelection?: { candidateHash: string; selectedIndexes: number[] }
  nativeInventorySelection?: { candidateHash: string; selectedIndexes: number[] }
  nativeEmotionDecision?: { candidateHash: string; decision: 'adopt' | 'reject' }
  nativeSceneVerificationGroupId?: number | null
  nativeSceneVerificationReportId?: string
  nativeImpactAuthorReview?: import('../agent/run/impact-review-durable').FrozenImpactAuthorReviewV1
  nativeImpactHandoff?: { chapterId: number; targetHash: string }
  nativeImpactPatchDecision?: { candidateHash: string; decision: 'adopt' | 'reject' }
  nativeImpactRegenerationDecision?: McpToolArguments['storyforge_work_impact_regeneration_decide']['decision']
  nativeChapterMemoryDecision?: 'adopt' | 'reject' | 'abandon'
  nativeTtrpgRisk?: { operationKey: string; actorKey: string; riskHash: string; decision: 'approve' | 'reject' }
  nativeTtrpgChoice?: import('./ttrpg-open').McpTtrpgChoiceProof
  nativeTtrpgEffect?: import('./ttrpg-open').McpTtrpgEffectProof
  nativeTtrpgSettlement?: { operationKey: string; frozenPlanHash: string; baseSequence: number }
  nativeScreenplayRecoveryOperationId?: string
  nativeMotionRecoveryOperationId?: string
  nativeComicRecoveryOperationId?: string
  nativeComicImageRequest?: { hash: string; count: number }
  nativeChapterOpening?: import('./chapter-opening').McpChapterOpeningIntent
  // Retain the persisted key for existing undo/redo receipts.
  nativeEditorHistory?: import('./live-chapter-editor').McpEditorSaveIntent
  nativeEditorSelection?: import('./live-chapter-editor').McpSavedEditorSelection
  nativeProseChapterId?: number
  nativeParentRunId?: number
  nativeRunId?: number
  nativeNodeRunControl?: { flowId: number; runId: number; executionId: string }
  nativeNodeId?: number
  nativeMapAdoptionOrigin?: string
  nativeMapRecovery?: { worldGroupId: number | null; expectedLastSequence: number;
    change: McpToolArguments['storyforge_world_map_recover']['change'] }
  nativeLayoutHash?: string
  nativeAdaptationWorkCode?: string
  nativeDocumentSessionId?: number
  nativeDocumentChunkIndex?: number
  nativeDocumentCandidateHash?: string
  nativeDocumentSourceTextHash?: string
  nativeAtlasPaintTarget?: McpToolArguments['storyforge_world_map_paint_state']
}

// These are local operation records. They contain no credentials, backup
// contents or model prompts and are outside the project database and backup.
const journal = new Dexie('storyforge-external-mcp')
journal.version(1).stores({
  receipts: 'id, &[scopeKey+name+requestKey], expiresAt',
})
const receipts: Table<McpReceipt, string> = journal.table('receipts')

type NewReceipt = Pick<McpReceipt, 'scopeKey' | 'name' | 'requestKey' | 'inputHash'>

export async function getOrStartMcpReceipt(input: NewReceipt): Promise<McpReceipt> {
  return journal.transaction('rw', receipts, async () => {
    const now = Date.now()
    await receipts.where('expiresAt').belowOrEqual(now).delete()
    const existing = await readMcpReceiptByRequest(input.scopeKey, input.name, input.requestKey, now)
    if (existing) return existing
    const row: McpReceipt = {
      ...input, id: 'op_' + crypto.randomUUID(), state: 'awaiting_author',
      createdAt: now, updatedAt: now, expiresAt: now + RETENTION_MS,
      build: typeof __STORYFORGE_BUILD_SHA__ === 'undefined' ? 'local' : __STORYFORGE_BUILD_SHA__,
    }
    await receipts.add(row)
    return row
  })
}

export async function readMcpReceipt(scopeKey: string, id: string): Promise<McpReceipt | undefined> {
  const row = await receipts.get(id)
  return row?.scopeKey === scopeKey && row.expiresAt > Date.now() ? row : undefined
}

/** Lookup for the original setup request. Callers must prove the hosted seat before using the row. */
export async function readMcpOnlineRoomSetupReceipt(id: string, ownerKey: string): Promise<McpReceipt | undefined> {
  const row = await receipts.get(id)
  const operation = row?.nativeOnlineRoom
  return row && row.expiresAt > Date.now() && row.name === 'storyforge_ttrpg_online_room_connect' &&
    operation?.kind === 'setup' && operation.setup?.scopeKey === ownerKey &&
    (row.state === 'running' || row.state === 'needs_verification' || row.state === 'committed') ? row : undefined
}

export async function readMcpReceiptByRequest(scopeKey: string, name: string, requestKey: string, now = Date.now()): Promise<McpReceipt | undefined> {
  const row = await receipts.where('[scopeKey+name+requestKey]').equals([scopeKey, name, requestKey]).first()
  return row && row.expiresAt > now ? row : undefined
}

type ReceiptUpdate = Partial<Pick<McpReceipt, 'state' | 'message' | 'result' | 'nativeWorkspaceUid' | 'nativeWorkspacePackageHash' | 'nativeAdventurePackage' |
  'nativeTtrpgScripted' | 'nativeScriptedKp' | 'nativeScriptedDecision' | 'nativeScriptedMedia' | 'nativeScriptedContinuation' | 'nativeTtrpgChoice' | 'nativeTtrpgEffect' | 'nativeTtrpgIntentRejection' | 'nativeTtrpgModelCancellation' |
  'nativeAvgAssemblyPlanHash' | 'nativeOpenWorldCreatorStartCommandId' | 'nativeCreatorConversationId' | 'nativeCreatorMediaStage' | 'nativeOpenWorldPendingCommand' | 'nativeStyleDecision' | 'nativeExampleId' |
  'nativeSourceSha256' | 'nativeCommunityReceipt' | 'nativeLfgChange' | 'nativeLfgRoom' | 'nativeOnlineRoom' | 'nativeFeedback' | 'nativeCloudBackupRevision' | 'nativeSnapshotId' | 'nativeReferenceId' | 'nativeCoverAdoption' | 'nativeLongformDraftIntent' |
  'nativeSourceDeclarationHash' | 'nativeOriginalChapterCount' | 'nativeVolumeUid' | 'nativeDerivedRelease' | 'nativeProductionId' | 'nativeBuildId' | 'nativeRuntimeSessionId' | 'nativeAdventureDecision' | 'nativeChatReplyDecision' | 'nativeChatNarrativeOption' | 'nativeChatVisualOperation' | 'nativeChatReleaseUpgrade' | 'nativeTtrpgViewer' | 'nativeTtrpgKp' | 'nativeTtrpgHosting' | 'nativeTtrpgContinuation' | 'nativeTtrpgStage' | 'nativeTtrpgIntentOrigin' | 'nativeTtrpgIntentAdoption' | 'nativeTtrpgIntentClarification' | 'nativeTtrpgEpochKey' | 'nativeTtrpgManualResume' | 'nativeTtrpgStartBaseSequence' | 'nativeForeshadowDecision' | 'nativeCultivationProgressDecision' | 'nativeTimelineSelection' | 'nativeInventorySelection' | 'nativeEmotionDecision' | 'nativeSceneVerificationGroupId' | 'nativeSceneVerificationReportId' | 'nativeImpactAuthorReview' | 'nativeImpactHandoff' | 'nativeImpactPatchDecision' | 'nativeImpactRegenerationDecision' | 'nativeChapterMemoryDecision' | 'nativeTtrpgRisk' | 'nativeTtrpgSettlement' | 'nativeScreenplayRecoveryOperationId' | 'nativeMotionRecoveryOperationId' | 'nativeComicRecoveryOperationId' | 'nativeComicImageRequest' |
  'nativeChapterOpening' | 'nativeEditorHistory' | 'nativeEditorSelection' | 'nativeProseChapterId' | 'nativeParentRunId' | 'nativeRunId' | 'nativeChatSourceTask' | 'nativeNodeRunControl' | 'nativeHistoryDraftGroupId' | 'nativeHistoryRunChange' | 'nativeWorldOriginRunChange' | 'nativeGeographyConcept' | 'nativeOutlineBatch' | 'nativeNodeId' | 'nativeLayoutHash' | 'nativeAdaptationWorkCode' | 'nativeDocumentSessionId' |
  'nativeDocumentChunkIndex' | 'nativeDocumentCandidateHash' | 'nativeDocumentSourceTextHash' | 'nativeAtlasPaintTarget' | 'nativeMapAdoptionOrigin' | 'nativeMapRecovery' | 'nativeCharacterRelationResumeOperationId' | 'nativeWorkshopInstall'>>

export async function updateMcpReceipt(input: {
  id: string
  scopeKey: string
  expectedState: McpState
  patch: ReceiptUpdate
}): Promise<McpReceipt | undefined> {
  return journal.transaction('rw', receipts, async () => {
    const row = await readMcpReceipt(input.scopeKey, input.id)
    if (!row || row.state !== input.expectedState) return
    const now = Date.now()
    const next = { ...row, ...input.patch, updatedAt: now, expiresAt: now + RETENTION_MS }
    await receipts.put(next)
    return next
  })
}

export function mcpReceiptResult(row: McpReceipt): McpResult {
  return {
    state: row.state,
    operationId: row.id,
    ...(row.message ? { message: row.message } : {}),
    ...(row.result ? { result: row.result } : {}),
  }
}
