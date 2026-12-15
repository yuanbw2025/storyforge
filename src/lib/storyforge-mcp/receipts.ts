import Dexie, { type Table } from 'dexie'
import type { McpToolArguments } from '../../../scripts/storyforge-mcp/catalog.mjs'
import { workspaceReceiptOutsideScope } from './workspace-receipt-scope'

const RETENTION_MS = 24 * 60 * 60 * 1000
// V1 only adds metadata to the legacy row. A future incompatible format must
// preserve the request index and leave a non-executable status for older readers.
const RECEIPT_SCHEMA_VERSION = 1

export type McpState = 'available' | 'not_available' | 'invalid_input' | 'conflict' |
  'awaiting_author' | 'running' | 'candidate_ready' | 'committed' | 'completed' |
  'cancelled' | 'failed' | 'needs_verification' | 'application_unavailable'

export interface McpResult {
  state: McpState
  message?: string
  operationId?: string
  result?: object
}

export interface McpBackupFolderEntry {
  fileName: string
  byteSize: number
  sourceSha256: string
  workspaceUid: string
}

export interface McpBackupFolderReceipt {
  originalOperationId: string
  entries: McpBackupFolderEntry[]
  committedWorkspaceUids?: string[]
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
  schemaVersion?: number
  actionSchemaHash?: string
  result?: object
  message?: string
  nativeWorkspaceUid?: string
  nativePromptImport?: import('./prompt-library').ImportReceipt
  nativeLibraryOpen?: true
  nativeWorkspacePackageHash?: string
  nativeSourceSha256?: string
  nativeFolderRestore?: { originalOperationId: string; handle: FileSystemDirectoryHandle }
  nativeBackupFolder?: McpBackupFolderReceipt
  nativeFolderPermission?: import('./folder-snapshot').McpFolderPermissionOrigin
  nativeFolderChapterDeletion?: import('./folder-chapter-deletion').McpFolderChapterDeletionOrigin
  nativeCommunityReceipt?: import('./community-works').McpCommunityReceipt
  nativeCreatorChange?: import('./community-creator').McpCreatorReceipt
  nativeLfgChange?: import('./community-recruitment').McpCommunityRecruitmentReceipt
  nativeLfgRoom?: { applicationId: string; releaseHash: string }
  nativeOnlineRoom?: import('./online-room').McpOnlineRoomOperation
  nativeFeedback?: import('./feedback').McpFeedbackReceipt
  nativeCloudBackupRevision?: string
  nativeReferenceId?: number
  nativeReferenceAnalysisResult?: Pick<McpResult, 'state' | 'message' | 'result'>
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
  nativeAdventureDecision?: 'adopt' | 'discard'
  nativeAdventurePackage?: { releaseHash: string; candidateHash: string }
  nativeChatReplyDecision?: 'adopt' | 'discard'
  nativeChatSourceTask?: McpToolArguments['storyforge_chat_authoring_source_run_get']['task']
  nativeChatNarrativeOption?: McpToolArguments['storyforge_chat_player_narrative_select']['optionKey']
  nativeChatVisualOperation?: import('./chat-visuals').McpChatVisualOperation
  nativeChatReleaseUpgrade?: import('./chat-upgrade').McpChatUpgradeWitness
  nativeTableDesk?: import('./ttrpg-desks').DeskProof
  nativeTtrpgViewer?: { role: 'player' | 'host'; viewerKey: string }
  nativeTtrpgScripted?: import('./ttrpg-scripted').ScriptedTableWitness
  nativeScriptedKp?: import('./ttrpg-scripted-kp').ScriptedKpWitness
  nativeScriptedDecision?: import('./ttrpg-scripted-decision').ScriptedDecisionWitness
  nativeScriptedMedia?: import('./ttrpg-scripted-media').ScriptedMediaWitness
  nativeFactRun?: import('./fact-runs').FactRunWitness
  nativeTtrpgDesign?: import('./ttrpg-design').DesignWitness
  nativeTtrpgCampaignProposal?: import('./ttrpg-campaign-proposals').TtrpgCampaignProposalWitness
  nativeTtrpgCampaignDesignHash?: string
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
  nativeCandidateDraft?: import('./candidate-draft-save').McpCandidateDraftReceipt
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
  nativeAdaptationReceiptRequired?: true
  nativeDocumentSessionId?: number
  nativeDocumentChunkIndex?: number
  nativeDocumentCandidateHash?: string
  nativeDocumentReviewedResultHash?: string
  nativeDocumentSourceTextHash?: string
  nativeDocumentParseBound?: true
  nativeAtlasPaintTarget?: McpToolArguments['storyforge_world_map_paint_state']
  nativeAtlasPaintTemporary?: true
}

// These are local operation records. They contain no credentials, backup
// contents or model prompts and are outside the project database and backup.
const journal = new Dexie('storyforge-external-mcp')
journal.version(1).stores({
  receipts: 'id, &[scopeKey+name+requestKey], expiresAt',
})
const receipts: Table<McpReceipt, string> = journal.table('receipts')

type NewReceipt = Pick<McpReceipt, 'scopeKey' | 'name' | 'requestKey' | 'inputHash'> & { actionSchemaHash: string }

export function supportsMcpReceipt(row: McpReceipt): boolean {
  // Unversioned rows from earlier builds use the same receipt body as V1.
  if (row.schemaVersion === undefined) return row.actionSchemaHash === undefined
  return row.schemaVersion === RECEIPT_SCHEMA_VERSION
    && typeof row.actionSchemaHash === 'string' && /^[a-f0-9]{64}$/.test(row.actionSchemaHash)
}

export function mcpPendingSchemaIssue(row: McpReceipt, actionSchemaHash?: string): McpResult | undefined {
  if (row.state === 'awaiting_author' && row.actionSchemaHash && row.actionSchemaHash !== actionSchemaHash) {
    return { state: 'needs_verification', operationId: row.id,
      message: 'This unapproved operation uses a different tool schema. Review a new request in this StoryForge version.' }
  }
}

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
      schemaVersion: RECEIPT_SCHEMA_VERSION,
    }
    await receipts.add(row)
    return row
  })
}

/** Status lookups retain an incompatible row's original ID so it cannot look like a missing operation. */
export async function readMcpReceiptForStatus(scopeKey: string, id: string): Promise<McpReceipt | undefined> {
  const row = await receipts.get(id)
  return row?.scopeKey === scopeKey && row.expiresAt > Date.now() ? row : undefined
}

export async function readMcpReceipt(scopeKey: string, id: string): Promise<McpReceipt | undefined> {
  const row = await readMcpReceiptForStatus(scopeKey, id)
  return row && supportsMcpReceipt(row) ? row : undefined
}

/** Lookup for the original setup request. Callers must prove the hosted seat before using the row. */
export async function readMcpOnlineRoomSetupReceipt(id: string, ownerKey: string): Promise<McpReceipt | undefined> {
  const row = await receipts.get(id)
  const operation = row?.nativeOnlineRoom
  return row && supportsMcpReceipt(row) && row.expiresAt > Date.now() && row.name === 'storyforge_ttrpg_online_room_connect' &&
    operation?.kind === 'setup' && operation.setup?.scopeKey === ownerKey &&
    (row.state === 'running' || row.state === 'needs_verification' || row.state === 'committed') ? row : undefined
}

export async function readMcpReceiptByRequest(scopeKey: string, name: string, requestKey: string, now = Date.now()): Promise<McpReceipt | undefined> {
  const row = await receipts.where('[scopeKey+name+requestKey]').equals([scopeKey, name, requestKey]).first()
  return row && row.expiresAt > now ? row : undefined
}

type ReceiptUpdate = Partial<Pick<McpReceipt, 'state' | 'message' | 'result' | 'nativeWorkspaceUid' |
  'nativeLibraryOpen' | 'nativeWorkspacePackageHash' | 'nativeStyleDecision' | 'nativeSourceSha256' | 'nativeFolderRestore' |
  'nativeBackupFolder' |
  'nativeFolderPermission' | 'nativeFolderChapterDeletion' | 'nativeCommunityReceipt' | 'nativeFeedback' |
  'nativeCloudBackupRevision' | 'nativeSnapshotId' | 'nativeReferenceId' | 'nativeReferenceAnalysisResult' | 'nativeCoverAdoption' |
  'nativeLongformDraftIntent' | 'nativeSourceDeclarationHash' | 'nativeOriginalChapterCount' | 'nativeVolumeUid' |
  'nativeDerivedRelease' | 'nativeForeshadowDecision' | 'nativeCultivationProgressDecision' | 'nativeTimelineSelection' |
  'nativeInventorySelection' | 'nativeEmotionDecision' | 'nativeSceneVerificationGroupId' |
  'nativeSceneVerificationReportId' | 'nativeImpactAuthorReview' | 'nativeImpactHandoff' | 'nativeImpactPatchDecision' |
  'nativeImpactRegenerationDecision' | 'nativeChapterMemoryDecision' | 'nativeScreenplayRecoveryOperationId' |
  'nativeMotionRecoveryOperationId' | 'nativeComicRecoveryOperationId' | 'nativeCandidateDraft' | 'nativeComicImageRequest' | 'nativeChapterOpening' |
  'nativeEditorHistory' | 'nativeEditorSelection' | 'nativeProseChapterId' | 'nativeParentRunId' | 'nativeRunId' |
  'nativeNodeRunControl' | 'nativeHistoryDraftGroupId' | 'nativeHistoryRunChange' | 'nativeWorldOriginRunChange' |
  'nativeGeographyConcept' | 'nativeOutlineBatch' | 'nativeNodeId' | 'nativeLayoutHash' | 'nativeAdaptationWorkCode' | 'nativeAdaptationReceiptRequired' |
  'nativeDocumentSessionId' | 'nativeDocumentChunkIndex' | 'nativeDocumentCandidateHash' | 'nativeDocumentReviewedResultHash' |
  'nativeDocumentSourceTextHash' | 'nativeDocumentParseBound' |
  'nativeAtlasPaintTarget' | 'nativeAtlasPaintTemporary' | 'nativeMapAdoptionOrigin' | 'nativeMapRecovery' | 'nativeCharacterRelationResumeOperationId' |
  'nativeAdventurePackage' | 'nativeTtrpgScripted' | 'nativeScriptedKp' | 'nativeScriptedDecision' |
  'nativeScriptedMedia' | 'nativeScriptedContinuation' | 'nativeTtrpgChoice' | 'nativeTtrpgEffect' |
  'nativeTtrpgIntentRejection' | 'nativeTtrpgModelCancellation' | 'nativeAvgAssemblyPlanHash' | 'nativeOpenWorldCreatorStartCommandId' |
  'nativeCreatorConversationId' | 'nativeCreatorMediaStage' | 'nativeOpenWorldPendingCommand' | 'nativeCreatorChange' | 'nativeLfgChange' |
  'nativeLfgRoom' | 'nativeOnlineRoom' | 'nativeProductionId' | 'nativeBuildId' |
  'nativeRuntimeSessionId' | 'nativeAdventureDecision' | 'nativeChatReplyDecision' | 'nativeChatNarrativeOption' |
  'nativeChatVisualOperation' | 'nativeChatReleaseUpgrade' | 'nativeTableDesk' | 'nativeTtrpgViewer' | 'nativeTtrpgKp' |
  'nativeTtrpgHosting' | 'nativeTtrpgContinuation' | 'nativeTtrpgStage' | 'nativeTtrpgIntentOrigin' |
  'nativeTtrpgIntentAdoption' | 'nativeTtrpgIntentClarification' | 'nativeTtrpgEpochKey' | 'nativeTtrpgManualResume' |
  'nativeTtrpgStartBaseSequence' | 'nativeTtrpgRisk' | 'nativeTtrpgSettlement' | 'nativeChatSourceTask' |
  'nativeFactRun' |
  'nativeTtrpgDesign' | 'nativeTtrpgCampaignProposal' | 'nativeTtrpgCampaignDesignHash' | 'nativeWorkshopInstall'>>

export async function updateMcpReceipt(input: {
  id: string
  scopeKey: string
  expectedState: McpState
  /** null binds approval to an original unversioned receipt with no action hash. */
  expectedActionSchemaHash?: string | null
  patch: ReceiptUpdate
}): Promise<McpReceipt | undefined> {
  return journal.transaction('rw', receipts, async () => {
    const row = await readMcpReceipt(input.scopeKey, input.id)
    if (!row || row.state !== input.expectedState
      || (input.expectedActionSchemaHash !== undefined && (row.actionSchemaHash ?? null) !== input.expectedActionSchemaHash)) return
    const now = Date.now()
    const next = { ...row, ...input.patch, updatedAt: now, expiresAt: now + RETENTION_MS }
    // The journal may change in another window while the author reviews a request.
    if (row.state === 'awaiting_author' && (next.state === 'running' || next.state === 'cancelled')
      && (workspaceReceiptOutsideScope(row) || workspaceReceiptOutsideScope(next))) return
    await receipts.put(next)
    return next
  })
}

export async function recordMcpBackupFolderCommit(scopeKey: string, originalOperationId: string, workspaceUid: string) {
  return journal.transaction('rw', receipts, async () => {
    const row = await readMcpReceipt(scopeKey, originalOperationId)
    const folder = row?.nativeBackupFolder
    if (!row || row.name !== 'storyforge_project_import_backup_folder' || folder?.originalOperationId !== row.id
      || !folder.entries.some(entry => entry.workspaceUid === workspaceUid)) return false
    const committed = folder.committedWorkspaceUids ?? []
    if (committed.includes(workspaceUid)) return true
    const now = Date.now()
    await receipts.put({ ...row, updatedAt: now, expiresAt: now + RETENTION_MS,
      nativeBackupFolder: { ...folder, committedWorkspaceUids: [...committed, workspaceUid] } })
    return true
  })
}

export function mcpReceiptResult(row: McpReceipt): McpResult {
  if (!supportsMcpReceipt(row)) {
    return { state: 'needs_verification', operationId: row.id,
      message: 'This receipt uses an incompatible StoryForge format. Keep the operation ID and check it in a compatible version.' }
  }
  let result = row.result
  // Older stage receipts persisted the local original's name in the reply.
  if (row.name === 'storyforge_open_world_creator_media_stage' && result && 'fileName' in result) {
    const { fileName: _localName, ...publicResult } = result
    result = publicResult
  }
  return {
    state: row.state,
    operationId: row.id,
    ...(row.message ? { message: row.message } : {}),
    ...(result ? { result } : {}),
  }
}
