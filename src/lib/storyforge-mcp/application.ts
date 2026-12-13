import { isProjectMcpTool, listMcpTools, parseMcpTool, type McpToolArguments, type ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { ClientAccountWindow } from '../account/client-account'
import type { McpAccountReview } from './account'
import type { McpClientUpdateReview } from './client-update'
import type { McpLibraryOpenReview } from './library'
import type { CandidateDraftSaveCommand, CandidateDraftSaveTool, McpCandidateDraftSaveReview, prepareMcpCandidateDraftSave } from './candidate-draft-save'
import type { PreparedMcpLiveChapterEditor } from './live-chapter-editor'
import type { McpVoiceTranscript } from './longform-voice'
import type { observeMcpVoice } from './native-voice'
import { allowsMcpWorkshopTools, isMcpWorkshopToolName, parseMcpWorkshopToolArgs, workshopToolInputSchema } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { hashCanonicalValue } from '../agent/run/hash'
import { createPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { generateWorkCode, generateWorkspaceUid } from '../memory/identity'
import type { WorldPackageManifest } from '../types/world-sharing'
import { indicateMapChanged } from '../world-map/update-events'
import { trackDesktopMcpApproval, type McpAuthorWindow } from './author-window'
import type { describeMcpTextChanges } from './author-text'
import type { previewMcpAppearance } from './appearance'
import type { McpModelConnectionDraft, McpModelSettingsReview } from './model-settings'
import type { McpUsageClearReview } from './usage-clear'
import type { McpGitHubConnectionDraft, PreparedMcpDeviceCloudBackupControl } from './device-cloud-backup'
import type { CommunityGalleryReader } from './community-gallery'
import type { PreparedMcpCommunitySubmission, PreparedMcpCommunityAction } from './community-works'
import type { McpFeedbackActionReview, McpFeedbackReportReview, McpFeedbackReceipt } from './feedback'
import type { FeedbackImage } from '../feedback/attachments'
import { beginNativeClipboardTextWrite } from '../clipboard'
import type { McpPromptAssetReview } from './prompt-assets'
import type { McpPromptWorkflowReview } from './prompt-workflows'
import type { McpStyleReview } from './style-learning'
import type { McpStyleProfileReview } from './style-profile'
import type { McpReferenceAnalysisReview, McpReferenceSourceReview, PreparedMcpReferenceSource } from './reference-analysis'
import type { McpStyleCalibrationDrafts, McpStyleCalibrationReview } from './style-calibration'
import type { McpAtlasPaintCandidates, PreparedMcpAtlasPaint } from './atlas-paint'
import type { PreparedMcpAtlasReference } from './atlas-reference'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { hashMcpFile, McpAttachments } from './attachments'
import { importMcpBackup, prepareMcpBackup, readMcpWorkspaceByUid, type PreparedMcpBackup } from './backup'
import type { PreparedMcpDocument, PreparedMcpDocumentOriginalRestore } from './document-import'
import { assertMcpActualModel, captureMcpModel, readMcpConfirmedModelConfig } from './model'
import type { PreparedMcpOriginal } from './original-import'
import type { ImportedAdaptationReview, PreparedMcpImportedAdaptationFile } from './imported-adaptation'
import type { OutlineReview } from './outline'
import type { DetailedSceneReview } from './scene-outline'
import type { PreparedMcpWorldPackage } from './world-sharing'
import type { PreparedMcpWorkspacePackage } from './workspace-package'
import type { prepareMcpWorldviewGeneration } from './worldview'
import {
  getOrStartMcpReceipt, mcpPendingSchemaIssue, mcpReceiptResult, readMcpReceipt, readMcpReceiptByRequest,
  readMcpReceiptForStatus, supportsMcpReceipt, updateMcpReceipt, type McpReceipt, type McpResult,
} from './receipts'
import {
  ensureMapRevision, nativeMapRun, readMcpMap, readMcpMapNode, readNativeMapCandidate, worldMapMcpPath,
} from './world-map'

import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import type { PreparedMcpComicMedia } from './comic-media'
import type { PreparedMcpMotionMedia } from './motion-media'
import type { PreparedMcpMotionNovel } from './motion-create'
import type { CultivationProgressConsent } from './cultivation-progress'
import type { ImpactHandoffConsent } from './impact-handoff'
import type { PreparedMcpWorkCover } from './work-cover'
import type { McpCoverImageReview } from './work-cover-image'
import type { McpShortNovelExpansionReview } from './short-novel-expansion'
import type { McpWorkspaceDeletionReview } from './workspace-deletion'
import type { McpWorldWorkSelectionReview } from './world-works'
import type { McpWorkshopReview, PreparedMcpWorkshopPackage } from './workshop'
import type { McpExtensionChangePreparation } from './workshop-scope'
import type { McpExtensionAiPreparation } from './workshop-ai'
import type { McpExtensionPublicationPreview, McpExtensionPublicationRead } from './workshop-publication'
import type { McpExtensionRecordPreparation } from './workshop-records'
import type { McpExtensionToolPreparation } from './workshop-tools'
import type { McpWorkshopWorkflowCommand, McpWorkshopWorkflowPreparation } from './workshop-workflows'
import { readMcpWorkshopSafeModeReceipt } from './workshop-safe-mode'
import type { McpLongformDraftCommand, McpLongformDraftPreparation } from './longform-draft'
import type { McpLongformBookCommand, McpLongformBookPreparation } from './longform-book'
import type { McpLongformConversationCommand, McpLongformConversationPreparation } from './longform-conversation'
import type { McpLongformCandidatePreparation } from './longform-candidates'
import type { McpFolderRestoreOrigin, PreparedMcpFolderRestore } from './folder-restore'
import type { McpFolderChapterDeletionOrigin, ReviewedMcpFolderChapterDeletion } from './folder-chapter-deletion'
import type { WorldOriginRunKind } from './world-origin-runs'
import type { McpOutlineBatchReview, OutlineBatchChangeReview, OutlineBatchRecovery, OutlineBatchStartReview } from './outline-batch'
import type { McpOutlineGenerationReview, OutlineGenerationStartReview } from './outline-generation'
import type { McpSceneOutlineBatchReview } from './scene-outline-batch'
import type { McpChunkedOutlineReview } from './outline-chunked'
import type { McpChapterOpeningIntent, McpChapterOpeningReview } from './chapter-opening'
import type { McpSelectionEditReview } from './selection-edit'

type RequestedCommand = Extract<ParsedMcpTool, { args: { requestKey: string } }> | McpWorkshopWorkflowCommand

const liveEditorCommandNames = [
  'storyforge_work_editor_read_selection', 'storyforge_work_editor_history', 'storyforge_work_editor_replace_selection',
  'storyforge_work_editor_format', 'storyforge_work_editor_mode_change', 'storyforge_work_editor_insert_text',
  'storyforge_work_editor_position_change', 'storyforge_work_editor_context_read',
] as const satisfies readonly RequestedCommand['name'][]

function isLiveEditorCommand(command: RequestedCommand): command is
  Extract<RequestedCommand, { name: typeof liveEditorCommandNames[number] }> {
  return liveEditorCommandNames.some(name => name === command.name)
}

const candidateDraftSaveTools: readonly CandidateDraftSaveTool[] = [
  'storyforge_short_novel_candidate_draft_save', 'storyforge_screenplay_candidate_draft_save',
  'storyforge_comic_candidate_draft_save', 'storyforge_motion_candidate_draft_save',
]

function isCandidateDraftSaveTool(name: string): name is CandidateDraftSaveTool {
  return candidateDraftSaveTools.some(tool => tool === name)
}

function isCandidateDraftSaveCommand(command: RequestedCommand): command is CandidateDraftSaveCommand {
  return isCandidateDraftSaveTool(command.name)
}
type WorldOriginRunAction = 'start' | 'read' | 'change'
type WorldOriginRunName<Action extends WorldOriginRunAction | 'status'> =
  `storyforge_history_${Exclude<WorldOriginRunKind, 'power'>}_run_${Action}` | `storyforge_world_power_run_${Action}`
type WorldOriginRunCommand<Action extends WorldOriginRunAction = WorldOriginRunAction> =
  Extract<RequestedCommand, { name: WorldOriginRunName<Action> }>

function worldOriginRunKind(name: WorldOriginRunName<WorldOriginRunAction | 'status'>): WorldOriginRunKind {
  if (name.startsWith('storyforge_world_power_')) return 'power'
  if (name.startsWith('storyforge_history_keyword_')) return 'keyword'
  if (name.startsWith('storyforge_history_event_')) return 'event'
  return 'text'
}

function isWorldOriginRunName<Action extends WorldOriginRunAction>(name: string, action: Action): name is WorldOriginRunCommand<Action>['name'] {
  return name === `storyforge_history_text_run_${action}` || name === `storyforge_history_event_run_${action}`
    || name === `storyforge_history_keyword_run_${action}` || name === `storyforge_world_power_run_${action}`
}

function isWorldOriginRunCommand<Action extends WorldOriginRunAction>(command: RequestedCommand, action: Action): command is WorldOriginRunCommand<Action> {
  return isWorldOriginRunName(command.name, action)
}

const longformDraftCommands = new Set<RequestedCommand['name']>([
  'storyforge_longform_draft_start', 'storyforge_longform_draft_continue', 'storyforge_longform_draft_read',
  'storyforge_longform_draft_control', 'storyforge_longform_draft_adopt',
])
function isLongformDraftCommand(command: RequestedCommand): command is McpLongformDraftCommand {
  return longformDraftCommands.has(command.name)
}
const longformBookCommands = new Set<RequestedCommand['name']>([
  'storyforge_longform_book_start', 'storyforge_longform_book_continue', 'storyforge_longform_book_read',
  'storyforge_longform_book_control', 'storyforge_longform_book_adopt',
])
function isLongformBookCommand(command: RequestedCommand): command is McpLongformBookCommand {
  return longformBookCommands.has(command.name)
}
const longformConversationCommands = new Set<RequestedCommand['name']>([
  'storyforge_longform_conversation_read', 'storyforge_longform_conversation_send', 'storyforge_longform_conversation_summary',
  'storyforge_longform_conversation_start', 'storyforge_longform_conversation_stop', 'storyforge_longform_conversation_resume',
])
function isLongformConversationCommand(command: RequestedCommand): command is McpLongformConversationCommand {
  return longformConversationCommands.has(command.name)
}
type PreparedImport = PreparedMcpBackup
    | PreparedMcpOriginal
    | PreparedMcpImportedAdaptationFile
    | PreparedMcpWorldPackage
    | PreparedMcpAtlasReference
    | PreparedMcpDocument
    | PreparedMcpDocumentOriginalRestore
    | PreparedMcpAtlasPaint
    | PreparedMcpWorkspacePackage
    | PreparedMcpComicMedia
    | PreparedMcpWorkCover
    | PreparedMcpReferenceSource
    | PreparedMcpWorkshopPackage
    | PreparedMcpMotionMedia
    | PreparedMcpMotionNovel
type PackageConsent = Pick<WorldPackageManifest, 'authorName' | 'attribution' | 'license' | 'allowedUses' | 'contentWarnings' | 'releaseHash'>
type AtlasConsent = Pick<McpToolArguments['storyforge_world_map_atlas_png'], 'style' | 'symbols' | 'geometry' | 'layers' | 'textScale' | 'artHash'>
  & Pick<McpToolArguments['storyforge_world_map_basemap_export'], 'artworkState'>
type ShortNovelConsent = Pick<McpToolArguments['storyforge_short_novel_candidate_generate'], 'stage' | 'authorInstruction' | 'chapterKey' | 'issueKey'> & {
  path: string
  sourceHash?: string
  workbenchInput?: string
  runId?: number
  original?: string
  workingDraft?: string | null
  proposed?: string
  taskAction?: McpToolArguments['storyforge_short_novel_task_change']['action']
}
type WorldviewConsent = {
  field: string
  mode?: string
  worldGroupName?: string
  sourceHash?: string
  instruction?: string
  draft?: string
  revisedDraft?: string
  authorEdit?: { before: string; after: string }
}
const worldviewDecisions = {
  storyforge_worldview_candidate_revise: 'revise',
  storyforge_worldview_candidate_adopt: 'adopt',
  storyforge_worldview_candidate_reject: 'reject',
} as const
type AdaptationConsent = {
  medium: McpToolArguments['storyforge_adaptation_create']['target']['medium']
  hash: string
  labels: string[]
  unitCount: number
  writtenChapterCount?: number
  title?: string
  targetSpec?: object
}
type DocumentConsent = {
  target?: 'project' | 'reference'
  worldGroupName?: string
  depth?: 'quick' | 'deep'
  filename?: string
  chunkIndex?: number
  charCount?: number
  manualChunkChars?: number
  hasReviewedEdits?: boolean
  hash?: string
  candidateResult?: object
  responseExcerpt?: string
  characterMatches?: { id: number; name: string }[]
  cleanup?: { logCount: number; originalBytes: number | null }
}
type AuthorTextFieldConsent = { label: string; value?: string; proposed?: string; remove?: true; currentView?: true }
type EntityRenameConsent = {
  target: McpToolArguments['storyforge_work_entity_rename_preview']['entity']
  workTitle: string
  oldName: string
  newName: string
  snapshotId?: number
  impact?: Pick<import('../editor/entity-rename').EntityRenamePreview,
    'chapterReplacementCount' | 'structuredCounts' | 'manualReview' | 'warnings'>
}
type AuthorTextConsent = {
  query?: string
  replacement?: string
  targets?: string[]
  replacementUndo?: { snapshotId: number }
  worldGroupName?: string
  caseSensitive?: boolean
  wholeWord?: boolean
  useRegex?: boolean
  manuscript?: Awaited<ReturnType<typeof import('./manuscript-replace').describeMcpManuscriptReplaceTarget>>
  entityRename?: EntityRenameConsent
  changes?: ReturnType<typeof describeMcpTextChanges>
  protectedNames?: string[]
  unchanged?: boolean
  comparePolish?: { warnings: { quote: string; reason: string }[] }
  markdownMode?: 'reading' | 'source' | 'editing'
  field?: AuthorTextFieldConsent
  fields?: AuthorTextFieldConsent[]
  generation?: Pick<McpToolArguments['storyforge_story_core_generate'], 'mode'> & { instruction?: string }
  candidateDecision?: McpToolArguments['storyforge_story_core_candidate_decide']['decision']
}
type SnapshotConsent = {
  label: string
  type?: 'auto' | 'manual'
  size?: number
  createdAt?: number
  sourceSha256?: string
  problem?: string | null
  maintenance?: string[]
}
type AtlasPaintConsent = McpToolArguments['storyforge_world_map_paint_state'] & {
  oldArtHash?: string | null
  candidateHash?: string
  image?: string
  temporary?: boolean
  cacheDamage?: 'invalid-entry' | 'unreadable-image'
  modeChange?: { from: 'procedural' | 'artwork'; to: McpToolArguments['storyforge_world_map_paint_mode_change']['mode'] }
}
type FactConsent = {
  subject: string; predicate: string; value: string; quote?: string;
  decision?: McpToolArguments['storyforge_fact_decide']['decision']; conflicts?: { factId?: number; value: string; locked: boolean }[]
}
type LocationConsent = import('./locations').LocationReview
type GeographyConsent = import('./geography').McpGeographyReview
type GeographyPreviewConsent = import('./geography-preview').McpGeographyPreviewReview
type TextComparisonCopyConsent = import('./text-comparison').McpTextComparisonCopyReview
type CodexConsent = import('./codex').McpCodexReview
type CodexCategoryConsent = import('./codex-categories').McpCodexCategoryReview
type CharacterConsent = import('./characters').CharacterReview
type StoryArcConsent = import('./story-arcs').StoryArcReview
type NodeFlowConsent = import('./node-flows').NodeFlowReview
type HistoryConsent = import('./history').HistoryReview
type HistoryDraftConsent = import('./history-drafts').HistoryDraftReview
type HistoryAnalysisConsent = import('./history-analysis').HistoryAnalysisReview
type HistoryTextConsent = import('./history-text').McpHistoryTextReview
type WorldOriginRunConsent = import('./world-origin-runs').McpWorldOriginRunReview
type ForeshadowConsent = import('./foreshadow').ForeshadowReview
type ForeshadowSuggestionConsent = { title: string; sources?: string[]; rows?: object[]; decision?: 'adopt' | 'reject' | 'abandon' }
type StoryTimelineConsent = import('./story-timeline').StoryTimelineReview
type StoryTimelineExtractionConsent = import('./story-timeline-extraction').StoryTimelineExtractionReview
type KnowledgeConsent = import('./knowledge').KnowledgeReview
type InventoryConsent = import('./inventory').InventoryReview
type InventoryExtractionConsent = import('./inventory-extraction').InventoryExtractionReview
type StateCardConsent = import('./state-cards').StateCardReview
type EmotionBeatConsent = import('./emotion-beats').EmotionBeatReview
type SceneVerificationConsent = import('./scene-verification').SceneVerificationReview
type ChapterImpactConsent = import('./chapter-impact').ChapterImpactReview
type ImpactPatchConsent = import('./impact-patch').ImpactPatchConsent
type ImpactRebuildConsent = import('./impact-rebuild').ImpactRebuildConsent
type ChapterMemoryConsent = import('./chapter-memory').ChapterMemoryConsent
type ChapterMemoryGenerationConsent = import('./chapter-memory-generation').ChapterMemoryGenerationConsent
type WorldStructureConsent = import('./world-structure').WorldStructureReview
type WorldMapManualConsent = import('./world-map-manual').McpWorldMapManualReview
type WorldMapRecoveryConsent = import('./world-map-recovery').McpWorldMapRecoveryReview
type LocationExtractionConsent = import('./location-extraction').LocationExtractionReview
type CodexProductionConsent = import('./codex-production').CodexProductionReview
type ProseConsent = { title: string; path?: string; operation?: 'generate' | 'continue';
  instruction?: string; draft?: string; action?: 'adopt' | 'reject' | 'revise'; control?: 'stop' | 'end' | 'resume';
  lengthPlan?: Awaited<ReturnType<typeof import('./prose').previewMcpProseGeneration>>['lengthPlan']; replacing?: boolean;
  downstream?: { policy: string; tasks: string[]; models: { category: string; model: string; provider: string; destination: string }[];
    reason?: string | null; estimate?: import('../prose/post-adoption-policy').PostAdoptionAuthorizationSnapshotV1['estimate'] } }
type SceneGenerationConsent = { mode: 'scenes' | 'enhanced'; summary?: string; draft?: string; revisedDraft?: string; decision?: 'adopt' | 'reject' }
type AdaptationActionConsent = { stage: string; instruction?: string; manifestHash?: string; sourceUnits?: { key: string; label: string }[];
  targets?: string[]; decision?: 'adopt' | 'reject'; draft?: string; replaceDownstream?: boolean; recovery?: boolean;
  publication?: { label: string; version: number; sceneCount?: number; pageCount?: number; warnings: string[] }; episodeNumber?: number;
  sourceCount?: number; promptVersionHash?: string; provider?: string; visualInspection?: boolean; visualReviewPath?: string;
  providerProfile?: { id: string; label: string };
  rights?: McpToolArguments['storyforge_comic_media_upload']['rights']; image?: Blob;
  imageGeneration?: { warnings: string[]; count: number; width: number; height: number; regenerate: boolean; sentReferences: number } }
const APPROVAL_TIME_MS = 5 * 60 * 1000
const MAX_PENDING_APPROVALS = 8

function requiresAuthorFile(command: RequestedCommand) {
  const { name } = command
  return name === 'storyforge_project_import_backup' || name === 'storyforge_project_import_original'
    || name === 'storyforge_work_append_original' || name === 'storyforge_project_import_world_package'
    || name === 'storyforge_world_source_attach' || name === 'storyforge_world_map_reference_import'
    || name === 'storyforge_document_import_prepare' || name === 'storyforge_document_import_original_restore'
    || name === 'storyforge_project_import_workspace_package'
    || name === 'storyforge_world_map_paint_import' || name === 'storyforge_comic_media_upload' || name === 'storyforge_motion_media_upload'
    || name === 'storyforge_work_cover_upload'
    || name === 'storyforge_workshop_install_file'
    || name === 'storyforge_document_reference_analysis_prepare'
    || name === 'storyforge_workspace_create_motion_drama_from_file'
    || (name === 'storyforge_workspace_create_adaptation_from_original' && command.args.creation.source === 'file')
}

function usesAuthorPastedText(command: RequestedCommand) {
  return (command.name === 'storyforge_document_import_prepare' || command.name === 'storyforge_document_import_original_restore'
    || command.name === 'storyforge_project_import_original'
    || command.name === 'storyforge_work_append_original') && command.args.source === 'paste'
}

interface PendingRequest {
  libraryOpen?: McpLibraryOpenReview
  candidateDraftSave?: Pick<Awaited<ReturnType<typeof prepareMcpCandidateDraftSave>>, 'native' | 'review' | 'reviewHash'>
  command: RequestedCommand
  importedAdaptation?: ImportedAdaptationReview
  receipt: McpReceipt
  title: string
  target?: string
  mapPath?: string
  mapAdoptionOrigin?: string
  model?: Awaited<ReturnType<typeof captureMcpModel>>
  appearance?: Awaited<ReturnType<typeof previewMcpAppearance>>
  account?: McpAccountReview
  clientUpdate?: McpClientUpdateReview
  liveEditor?: PreparedMcpLiveChapterEditor
  comparisonClipboard?: TextComparisonCopyConsent
  editorSettingLookupHash?: string
  modelSettings?: McpModelSettingsReview
  usageClear?: McpUsageClearReview
  promptAsset?: McpPromptAssetReview
  promptWorkflow?: McpPromptWorkflowReview
  styleLearning?: McpStyleReview
  styleProfile?: McpStyleProfileReview
  referenceAnalysis?: McpReferenceAnalysisReview
  referenceRecordReviewHash?: string
  referenceSource?: McpReferenceSourceReview
  styleCalibration?: McpStyleCalibrationReview
  workCoverImage?: string
  coverImageReview?: McpCoverImageReview
  reviewedCoverRouteHash?: string
  shortNovel?: ShortNovelConsent
  shortNovelReviewHash?: string
  shortNovelAuthoring?: import('./short-novel-authoring').ShortNovelAuthoringReview
  shortNovelAuthoringHash?: string
  shortNovelExpansion?: McpShortNovelExpansionReview
  workspaceDeletion?: McpWorkspaceDeletionReview
  worldWorkSelection?: McpWorldWorkSelectionReview
  workshop?: McpWorkshopReview
  extensionChange?: McpExtensionChangePreparation
  extensionRecord?: McpExtensionRecordPreparation
  extensionTool?: McpExtensionToolPreparation
  extensionAi?: McpExtensionAiPreparation
  extensionPublication?: McpExtensionPublicationPreview
  extensionPublicationRead?: McpExtensionPublicationRead
  workshopWorkflow?: McpWorkshopWorkflowPreparation
  longformDraft?: McpLongformDraftPreparation
  longformBook?: McpLongformBookPreparation
  longformConversation?: McpLongformConversationPreparation
  longformCandidate?: McpLongformCandidatePreparation
  worldview?: WorldviewConsent
  worldviewGeneration?: Awaited<ReturnType<typeof prepareMcpWorldviewGeneration>>
  adaptation?: AdaptationConsent
  document?: DocumentConsent
  documentApprovalHash?: string
  documentReviewedResultHash?: string
  authorText?: AuthorTextConsent
  workNoteApprovalRevision?: string
  chapterPerspectiveApproval?: Awaited<ReturnType<typeof import('./chapter-perspective').prepareMcpChapterPerspective>>['approval']
  replacementUndoReviewHash?: string
  manuscriptReplacement?: Awaited<ReturnType<typeof import('./manuscript-replace').prepareMcpManuscriptReplacement>>
  entityRenamePreview?: Awaited<ReturnType<typeof import('./entity-rename').prepareMcpEntityRename>>
  entityRenameUndo?: Awaited<ReturnType<typeof import('./entity-rename').prepareMcpEntityRenameUndo>>
  outline?: OutlineReview
  outlineReviewHash?: string
  outlineGeneration?: McpOutlineGenerationReview
  outlineGenerationStart?: OutlineGenerationStartReview
  outlineGenerationChangeHash?: string
  outlineBatch?: McpOutlineBatchReview
  outlineBatchStart?: OutlineBatchStartReview
  outlineBatchChange?: OutlineBatchChangeReview
  outlineBatchRecovery?: OutlineBatchRecovery
  detailedScene?: DetailedSceneReview
  outlineWorkshopPromptHash?: string
  narrativeCompileSealPlan?: Awaited<ReturnType<typeof import('./narrative-compilation').prepareMcpNarrativeCompilationSeal>>
  chapterCoordination?: Awaited<ReturnType<typeof import('./chapter-coordination').prepareMcpChapterCoordination>>
  sceneOutlineBatch?: McpSceneOutlineBatchReview
  sceneOutlineBatchStartHash?: string
  chunkedOutline?: McpChunkedOutlineReview
  chunkedOutlineStartHash?: string
  chapterOpening?: McpChapterOpeningReview
  chapterOpeningIntent?: McpChapterOpeningIntent
  chapterOpeningHash?: string
  chapterComparisonHash?: string
  sceneGeneration?: SceneGenerationConsent
  prose?: ProseConsent
  selectionEdit?: McpSelectionEditReview
  fact?: FactConsent
  location?: LocationConsent
  geography?: GeographyConsent
  geographyPreview?: GeographyPreviewConsent
  geographyChange?: import('./geography').McpGeographyPreparation
  codex?: CodexConsent
  codexApprovalHash?: string
  codexCategory?: CodexCategoryConsent
  codexCategoryChange?: import('./codex-categories').McpCodexCategoryPreparation
  codexProduction?: CodexProductionConsent
  character?: CharacterConsent
  characterDriven?: import('./character-driven').McpCharacterDrivenReview
  characterDrivenApprovalHash?: string
  characterApprovalHash?: string
  storyArc?: StoryArcConsent
  storyArcApprovalHash?: string
  nodeFlow?: NodeFlowConsent
  nodeFlowApprovalHash?: string
  nodeRunModels?: import('./node-runs').NodeModelApproval[]
  history?: HistoryConsent
  historyDraft?: HistoryDraftConsent
  historyAnalysis?: HistoryAnalysisConsent
  historyText?: HistoryTextConsent
  worldOriginRun?: WorldOriginRunConsent
  worldOriginRunStart?: import('./world-origin-runs').WorldOriginRunStartReview
  worldOriginRunChange?: import('./world-origin-runs').WorldOriginRunChangeReview
  historyDraftChange?: Awaited<ReturnType<typeof import('./history-drafts').prepareMcpHistoryDraftChange>>
  historyApprovalHash?: string
  foreshadow?: ForeshadowConsent
  foreshadowApprovalHash?: string
  foreshadowSuggestion?: ForeshadowSuggestionConsent
  cultivationProgress?: CultivationProgressConsent
  storyTimeline?: StoryTimelineConsent
  storyTimelineApprovalHash?: string
  storyTimelineExtraction?: StoryTimelineExtractionConsent
  worldStructure?: WorldStructureConsent
  worldMapManual?: WorldMapManualConsent
  worldMapRecovery?: WorldMapRecoveryConsent
  worldStructureApprovalHash?: string
  worldMapManualApprovalHash?: string
  powerManual?: import('./power-manual').McpPowerManualReview
  powerManualApproval?: { hash: string; stageId?: string }
  worldRules?: import('./world-rules').McpWorldRulesReview
  worldRulesApproval?: { hash: string; nodeId?: string }
  locationExtraction?: LocationExtractionConsent
  screenplay?: AdaptationActionConsent
  screenplayReviewHash?: string
  adaptationReopenReviewHash?: string
  adaptationPlanningReviewHash?: string
  adaptationIssueReviewHash?: string
  adaptationAuthorReviewHash?: string
  comicEditorReviewHash?: string
  comicQualityReviewHash?: string
  comicDraftExportHash?: string
  comicMediaRemovalReviewHash?: string
  comicSubjectReviewHash?: string
  proseApprovalHash?: string
  selectionEditApprovalHash?: string
  factApprovalHash?: string
  knowledge?: KnowledgeConsent
  knowledgeApprovalHash?: string
  inventory?: InventoryConsent
  inventoryApprovalHash?: string
  inventoryExtraction?: InventoryExtractionConsent
  stateCard?: StateCardConsent
  stateCardApprovalHash?: string
  emotionBeat?: EmotionBeatConsent
  sceneVerification?: SceneVerificationConsent
  chapterImpact?: ChapterImpactConsent
  impactHandoff?: ImpactHandoffConsent
  impactPatch?: ImpactPatchConsent
  impactRebuild?: ImpactRebuildConsent
  impactRegeneration?: import('./impact-regeneration').McpImpactRegenerationReview
  consistencyAudit?: import('./consistency-audit').McpConsistencyAuditReview
  qualityReview?: import('./quality-review').McpQualityReviewApproval
  qualityRecheckModel?: Awaited<ReturnType<typeof captureMcpModel>>
  inspiration?: import('./inspiration').McpInspirationApproval
  inspirationApprovalHash?: string
  creativeRules?: import('./creative-rules').McpCreativeRulesApproval
  creativeRulesApprovalHash?: string
  chapterMemory?: ChapterMemoryConsent
  chapterMemoryForeshadowHash?: string
  chapterMemoryGeneration?: ChapterMemoryGenerationConsent
  nativeImpactAuthorReview?: McpReceipt['nativeImpactAuthorReview']
  locationApprovalHash?: string
  chapterAfterApprovalHash?: string
  chapterOrganizationReadHash?: string
  chapterOrganizationAdoptionHash?: string
  proseAfterReviewHash?: string
  comic?: AdaptationActionConsent
  motion?: AdaptationActionConsent
  motionReviewHash?: string
  motionNativeReviewHash?: string
  comicReviewHash?: string
  comicImageReview?: Awaited<ReturnType<typeof import('./comic-media').previewMcpComicImageGeneration>>
  snapshot?: SnapshotConsent
  atlasPaint?: AtlasPaintConsent
  sharing?: PackageConsent
  file?: PreparedImport
  fileSelection?: symbol
  folderSnapshotHandle?: FileSystemDirectoryHandle
  folderBinding?: {
    current: FileSystemDirectoryHandle | null
    selected?: FileSystemDirectoryHandle
    permission?: import('./folder-snapshot').McpFolderPermissionOrigin
  }
  folderReviewPaths?: string[]
  folderProposedText?: string
  folderChapterDeletion?: ReviewedMcpFolderChapterDeletion
  folderRestore?: PreparedMcpFolderRestore
  folderRestoreOrigin?: McpFolderRestoreOrigin
  cloudBackupRestore?: import('./cloud-backup').PreparedMcpCloudBackupRestore
  cloudBackupUpload?: import('./cloud-backup-upload').PreparedMcpCloudBackupUpload
  cloudBackupControl?: PreparedMcpDeviceCloudBackupControl
  cloudBackupEndWaiting?: ReturnType<typeof import('./cloud-backup-upload').reviewMcpCloudBackupEndWaiting>
  communitySubmission?: PreparedMcpCommunitySubmission
  communityAction?: PreparedMcpCommunityAction
  feedbackReport?: McpFeedbackReportReview
  feedbackDiagnostics?: string
  feedbackAction?: McpFeedbackActionReview
  feedbackImages?: FeedbackImage[]
}

export interface McpApproval {
  importedAdaptation?: ImportedAdaptationReview
  operationId: string
  name: RequestedCommand['name']
  title: string
  target?: string
  libraryOpen?: { destination: McpLibraryOpenReview['destination']; activeWorkTitle?: string }
  mapPath?: string
  model?: { model: string; provider: string; destination: string }
  mapMode?: 'voronoi' | 'atlas'
  candidate?: { runId: number; hash: string }
  candidateDraftSave?: McpCandidateDraftSaveReview
  creation?: { product: string; description?: string; targetWordCount?: number }
  worldRevision?: { hash: string; sections?: string[] }
  format?: string
  view?: string
  search?: { query: string; kind?: string }
  metadata?: { title?: string; description?: string }
  derivation?: { worldName: string; publish: boolean; sourcePreviewHash: string }
  atlas?: AtlasConsent
  shortNovel?: ShortNovelConsent
  shortNovelAuthoring?: import('./short-novel-authoring').ShortNovelAuthoringReview
  shortNovelExpansion?: McpShortNovelExpansionReview
  workspaceDeletion?: McpWorkspaceDeletionReview
  worldWorkSelection?: McpWorldWorkSelectionReview
  workshop?: McpWorkshopReview
  extensionChange?: McpExtensionChangePreparation['review']
  extensionRecord?: McpExtensionRecordPreparation['review']
  extensionTool?: McpExtensionToolPreparation['review']
  extensionAi?: McpExtensionAiPreparation['review']
  extensionPublication?: McpExtensionPublicationPreview
  extensionPublicationRead?: McpExtensionPublicationRead
  workshopWorkflow?: McpWorkshopWorkflowPreparation['review']
  longformDraft?: McpLongformDraftPreparation['review']
  longformBook?: McpLongformBookPreparation['review']
  longformConversation?: McpLongformConversationPreparation['review']
  longformCandidate?: McpLongformCandidatePreparation['review']
  worldview?: WorldviewConsent
  adaptation?: AdaptationConsent
  document?: DocumentConsent
  pastedImport?: boolean
  authorText?: AuthorTextConsent
  outline?: OutlineReview
  outlineGeneration?: McpOutlineGenerationReview
  outlineBatch?: McpOutlineBatchReview
  detailedScene?: DetailedSceneReview
  chapterOpening?: McpChapterOpeningReview
  chunkedOutline?: McpChunkedOutlineReview
  sceneOutlineBatch?: McpSceneOutlineBatchReview
  sceneGeneration?: SceneGenerationConsent
  prose?: ProseConsent
  selectionEdit?: McpSelectionEditReview
  fact?: FactConsent
  knowledge?: KnowledgeConsent
  inventory?: InventoryConsent
  inventoryExtraction?: InventoryExtractionConsent
  stateCard?: StateCardConsent
  emotionBeat?: EmotionBeatConsent
  sceneVerification?: SceneVerificationConsent
  chapterImpact?: ChapterImpactConsent
  impactHandoff?: ImpactHandoffConsent
  impactPatch?: ImpactPatchConsent
  impactRebuild?: ImpactRebuildConsent
  impactRegeneration?: import('./impact-regeneration').McpImpactRegenerationReview
  consistencyAudit?: import('./consistency-audit').McpConsistencyAuditReview
  qualityReview?: import('./quality-review').McpQualityReviewApproval
  inspiration?: import('./inspiration').McpInspirationApproval
  creativeRules?: import('./creative-rules').McpCreativeRulesApproval
  chapterMemory?: ChapterMemoryConsent
  chapterMemoryGeneration?: ChapterMemoryGenerationConsent
  location?: LocationConsent
  geography?: GeographyConsent
  geographyPreview?: GeographyPreviewConsent
  codex?: CodexConsent
  codexCategory?: CodexCategoryConsent
  codexProduction?: CodexProductionConsent
  character?: CharacterConsent
  storyArc?: StoryArcConsent
  characterDriven?: import('./character-driven').McpCharacterDrivenReview
  nodeFlow?: NodeFlowConsent
  history?: HistoryConsent
  historyDraft?: HistoryDraftConsent
  historyAnalysis?: HistoryAnalysisConsent
  historyText?: HistoryTextConsent
  worldOriginRun?: WorldOriginRunConsent
  foreshadow?: ForeshadowConsent
  foreshadowSuggestion?: ForeshadowSuggestionConsent
  cultivationProgress?: CultivationProgressConsent
  storyTimeline?: StoryTimelineConsent
  storyTimelineExtraction?: StoryTimelineExtractionConsent
  worldStructure?: WorldStructureConsent
  worldMapManual?: WorldMapManualConsent
  worldMapRecovery?: WorldMapRecoveryConsent
  powerManual?: import('./power-manual').McpPowerManualReview
  worldRules?: import('./world-rules').McpWorldRulesReview
  locationExtraction?: LocationExtractionConsent
  screenplay?: AdaptationActionConsent
  comic?: AdaptationActionConsent
  motion?: AdaptationActionConsent
  snapshot?: SnapshotConsent
  atlasPaint?: AtlasPaintConsent
  appearance?: Awaited<ReturnType<typeof previewMcpAppearance>>
  account?: McpAccountReview
  clientUpdate?: McpClientUpdateReview
  liveEditor?: PreparedMcpLiveChapterEditor['review']
  comparisonClipboard?: TextComparisonCopyConsent
  modelSettings?: McpModelSettingsReview
  usageClear?: McpUsageClearReview
  promptAsset?: McpPromptAssetReview
  promptWorkflow?: McpPromptWorkflowReview
  styleLearning?: McpStyleReview
  styleProfile?: McpStyleProfileReview
  referenceAnalysis?: McpReferenceAnalysisReview
  referenceSource?: McpReferenceSourceReview
  styleCalibration?: McpStyleCalibrationReview
  workCoverImage?: string
  coverImageReview?: McpCoverImageReview
  sharing?: PackageConsent
  folderBinding?: { currentName?: string; selectedName?: string; permissionMode?: 'read' | 'readwrite' }
  folderReviewPaths?: string[]
  folderProposedText?: string
  folderChapterDeletion?: ReviewedMcpFolderChapterDeletion['review']
  folderRestore?: PreparedMcpFolderRestore['preview']
  cloudBackupRestore?: import('./cloud-backup').PreparedMcpCloudBackupRestore['review']
  cloudBackupUpload?: import('./cloud-backup-upload').PreparedMcpCloudBackupUpload['review']
  cloudBackupControl?: PreparedMcpDeviceCloudBackupControl['review']
  cloudBackupEndWaiting?: ReturnType<typeof import('./cloud-backup-upload').reviewMcpCloudBackupEndWaiting>
  communitySubmission?: PreparedMcpCommunitySubmission['review']
  communityAction?: PreparedMcpCommunityAction['review']
  feedbackReport?: McpFeedbackReportReview
  feedbackDiagnostics?: string
  feedbackAction?: McpFeedbackActionReview
  feedbackImages?: FeedbackImage[]
  file?: Omit<PreparedMcpBackup, 'data'>
    | Omit<PreparedMcpOriginal, 'original'>
    | Omit<PreparedMcpImportedAdaptationFile, 'source'>
    | Omit<PreparedMcpWorldPackage, 'wire'>
    | Omit<PreparedMcpAtlasReference, 'layout'>
    | Omit<PreparedMcpDocument, 'file' | 'extracted' | 'fileHash'>
    | Omit<PreparedMcpDocumentOriginalRestore, 'file' | 'session' | 'archiveRevision'>
    | (Omit<PreparedMcpAtlasPaint, 'art' | 'oldArtHash'> & { image: string })
    | Omit<PreparedMcpWorkspacePackage, 'pkg'>
    | (Omit<PreparedMcpComicMedia, 'data'> & { image: Blob })
    | (Omit<PreparedMcpMotionMedia, 'data'> & { media: Blob })
    | Omit<PreparedMcpMotionNovel, 'source'>
    | PreparedMcpWorkCover
    | Omit<PreparedMcpReferenceSource, 'plan'>
    | Omit<PreparedMcpWorkshopPackage, 'bytes'>
}

function modelPreview(model: McpApproval['model']): McpApproval['model'] {
  if (model) return { model: model.model, provider: model.provider, destination: model.destination }
}

function filePreview(file: PreparedImport): NonNullable<McpApproval['file']> {
  if (file.kind === 'work-cover') return file
  if (file.kind === 'workshop-package') {
    const { bytes: _bytes, ...preview } = file
    return preview
  }
  if (file.kind === 'reference-source') {
    const { plan: _plan, ...preview } = file
    return preview
  }
  if (file.kind === 'backup') {
    const { data: _data, ...preview } = file
    return preview
  }
  if (file.kind === 'world-package') {
    const { wire: _wire, ...preview } = file
    return preview
  }
  if (file.kind === 'atlas-reference') {
    const { layout: _layout, ...preview } = file
    return preview
  }
  if (file.kind === 'document') {
    const { file: _file, extracted: _extracted, fileHash: _fileHash, ...preview } = file
    return preview
  }
  if (file.kind === 'document-original-restore') {
    const { file: _file, session: _session, archiveRevision: _archiveRevision, ...preview } = file
    return preview
  }
  if (file.kind === 'atlas-paint') {
    const { art, oldArtHash: _oldArtHash, ...preview } = file
    return { ...preview, image: art.image }
  }
  if (file.kind === 'workspace-package') {
    const { pkg: _pkg, ...preview } = file
    return preview
  }
  if (file.kind === 'comic-media') {
    const { data, ...preview } = file
    return { ...preview, image: new Blob([data], { type: preview.preview.mimeType }) }
  }
  if (file.kind === 'motion-media') {
    const { data, ...preview } = file
    return { ...preview, media: new Blob([data], { type: preview.preview.mimeType }) }
  }
  if (file.kind === 'motion-novel') {
    const { source: _source, ...preview } = file
    return preview
  }
  if (file.kind === 'adaptation-original') {
    const { source: _source, ...preview } = file
    return preview
  }
  const { original: _original, ...preview } = file
  return preview
}

function issue(error: unknown): McpResult {
  return error instanceof McpActionError
    ? { state: error.state, message: error.message }
    : { state: 'failed', message: 'The native StoryForge action failed. Review the application for details.' }
}

export class McpApplication {
  private readonly pending = new Map<string, PendingRequest>()
  private readonly executing = new Set<string>()
  private readonly extensionToolWaits = new Map<string, { controller: AbortController; done: Promise<McpResult> }>()
  private readonly voiceActivities = new Map<string, Pick<ReturnType<typeof observeMcpVoice>, 'read' | 'stop'> & { done: Promise<void> }>()
  private longformVoiceCapture?: { transcript?: McpVoiceTranscript }
  private readonly attachments = new McpAttachments()
  private readonly cancellableRequests = new Map<string, { controller: AbortController; settled: Promise<void> }>()
  private readonly coverImageRequests = new Map<number, { controller: AbortController; settled: Promise<void> }>()
  private proseStreamActive = false
  private chapterAfterActive = false

  private async recordLiveVoice(id: string, activity: ReturnType<typeof observeMcpVoice>,
    update: (outcome: McpResult) => Promise<McpReceipt | undefined>,
    onTranscript: (text: string) => Promise<Record<string, unknown> | undefined>,
    source: Record<string, unknown> | undefined) {
    const finish = async (): Promise<McpResult> => {
      const outcome = await activity.done
      const { identity } = activity
      if (outcome.kind === 'cancelled' || this.auth.signal.aborted) return { state: 'cancelled', result: identity }
      if (outcome.kind === 'failed') return { state: 'failed', message: 'Review the native voice status in StoryForge.' }
      if (outcome.kind === 'played') return { state: 'completed', result: { ...identity, played: true, source } }
      const transcript = await onTranscript(outcome.text)
      if (!transcript || this.auth.signal.aborted) return { state: 'cancelled', result: identity }
      return { state: 'completed', result: { ...identity, ...transcript } }
    }
    const done = finish().then(async outcome => {
      if (!await update(outcome)) throw Error('The original voice receipt could not be written.')
    })
    this.voiceActivities.set(id, { read: activity.read, stop: activity.stop, done })
    try { await done } finally { this.voiceActivities.delete(id) }
  }


  private async withProseStream(action: (stream: Pick<UseAIStreamReturn, 'start'>) => Promise<McpResult>) {
    if (this.proseStreamActive) throw new McpActionError('conflict', 'This authorized window already has an active chapter task.')
    this.proseStreamActive = true
    try { return await action(this.proseStream) }
    finally { this.proseStreamActive = false }
  }


  private atlasPaintCandidates?: McpAtlasPaintCandidates
  private styleCalibrationDrafts?: McpStyleCalibrationDrafts

  private async calibrationSession() {
    const { McpStyleCalibrationDrafts } = await import('./style-calibration')
    return this.styleCalibrationDrafts ??= new McpStyleCalibrationDrafts()
  }

  private async atlasPaintSession() {
    const { McpAtlasPaintCandidates } = await import('./atlas-paint')
    return this.atlasPaintCandidates ??= new McpAtlasPaintCandidates()
  }

  constructor(
    readonly auth: McpAuthorization,
    private readonly window: McpAuthorWindow,
    private readonly onApprovals: (approvals: McpApproval[]) => void,
    private readonly onFailure: (message: string) => void,
    private readonly navigate: (path: string, options?: { state: { onlineHandoffKey: string } }) => void | Promise<void>,
    private readonly proseStream: Pick<UseAIStreamReturn, 'start'>,
    private readonly communityGallery?: CommunityGalleryReader,
    private readonly accountWindow?: ClientAccountWindow | null,
    private readonly updateBrowserToken?: string,
  ) {}

  dispose() {
    this.longformVoiceCapture = undefined
    for (const voice of this.voiceActivities.values()) voice.stop()
    this.pending.clear()
    this.attachments.clear()
    for (const request of this.cancellableRequests.values()) request.controller.abort()
    this.atlasPaintCandidates?.clear()
    this.styleCalibrationDrafts?.clear()
    this.publishApprovals()
  }






  async addFeedbackImages(id: string, files: readonly File[]) {
    assertMcpAuthorization(this.auth)
    const request = this.pending.get(id)
    if (!request?.feedbackReport || this.executing.has(id) || request.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    const previous = request.feedbackImages ?? []
    if (previous.length + files.length > request.feedbackReport.screenshotCount) {
      throw new McpActionError('invalid_input', 'Select the number of screenshots shown in the feedback request.')
    }
    const { readFeedbackImages } = await import('../feedback/attachments')
    const added = await readFeedbackImages(files, previous)
    assertMcpAuthorization(this.auth)
    if (this.pending.get(id) !== request || (request.feedbackImages && request.feedbackImages !== previous) ||
      this.executing.has(id) || request.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    request.feedbackImages = [...previous, ...added]
    this.publishApprovals()
  }

  removeFeedbackImage(id: string, index: number) {
    assertMcpAuthorization(this.auth)
    const request = this.pending.get(id)
    if (!request?.feedbackImages?.[index] || this.executing.has(id) || request.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    request.feedbackImages = request.feedbackImages.filter((_, position) => position !== index)
    this.publishApprovals()
  }

  private publishApprovals() {
    this.onApprovals([...this.pending.values()].map(({ command, receipt, title, target, libraryOpen, mapPath, model, appearance, account, clientUpdate, liveEditor, comparisonClipboard, modelSettings, usageClear, promptAsset, promptWorkflow, styleLearning, styleProfile, referenceAnalysis, referenceSource, styleCalibration, workCoverImage, coverImageReview, candidateDraftSave, shortNovel, shortNovelAuthoring, shortNovelExpansion, workspaceDeletion, worldWorkSelection, workshop, extensionChange, extensionRecord, extensionTool, extensionAi, extensionPublication, extensionPublicationRead, workshopWorkflow, longformDraft, longformBook, longformConversation, longformCandidate, worldview, adaptation, importedAdaptation, document, authorText, outline, outlineGeneration, outlineBatch, detailedScene, sceneOutlineBatch, chunkedOutline, chapterOpening, sceneGeneration, selectionEdit, prose, fact, knowledge, inventory, inventoryExtraction, stateCard, emotionBeat, sceneVerification, chapterImpact, impactHandoff, impactPatch, impactRebuild, impactRegeneration, consistencyAudit, qualityReview, inspiration, creativeRules, chapterMemory, chapterMemoryGeneration, location, geography, geographyPreview, codex, codexCategory, codexProduction, character, characterDriven, storyArc, nodeFlow, history, historyDraft, historyAnalysis, historyText, worldOriginRun, foreshadow, foreshadowSuggestion, cultivationProgress, storyTimeline, storyTimelineExtraction, worldStructure, worldMapManual, worldMapRecovery, powerManual, worldRules, locationExtraction, screenplay, comic, comicImageReview, motion, snapshot, atlasPaint, sharing, folderBinding, folderReviewPaths, folderProposedText, folderChapterDeletion, folderRestore, cloudBackupRestore, cloudBackupUpload, cloudBackupControl, cloudBackupEndWaiting, communitySubmission, communityAction, feedbackReport, feedbackDiagnostics, feedbackAction, feedbackImages, file }) => ({
      operationId: receipt.id, name: command.name, title, target, mapPath,
      pastedImport: usesAuthorPastedText(command) || undefined,
      libraryOpen: libraryOpen && { destination: libraryOpen.destination,
        activeWorkTitle: libraryOpen.item.itemType === 'world' ? libraryOpen.row.work.title : undefined },
      model: modelPreview(model ?? comicImageReview?.model),
      mapMode: command.name === 'storyforge_world_map_generate' ? command.args.mode : undefined,
      candidate: 'candidateHash' in command.args && 'runId' in command.args ? { runId: command.args.runId, hash: command.args.candidateHash } : undefined,
      candidateDraftSave: candidateDraftSave?.review,
      creation: command.name === 'storyforge_workspace_create' ? {
        product: command.args.product, description: command.args.description, targetWordCount: command.args.targetWordCount,
      } : undefined,
      worldRevision: 'revisionHash' in command.args ? {
        hash: command.args.revisionHash, sections: 'sections' in command.args ? command.args.sections : undefined,
      } : command.name === 'storyforge_short_novel_release_publish' ? { hash: command.args.previewHash } : undefined,
      format: 'format' in command.args && typeof command.args.format === 'string' ? command.args.format : undefined,
      view: command.name === 'storyforge_workspace_open' ? command.args.page : undefined,
      search: command.name === 'storyforge_workspace_search' ? { query: command.args.query, kind: command.args.kind } : undefined,
      metadata: command.name === 'storyforge_workspace_update_metadata'
        ? { title: command.args.title, description: command.args.description } : undefined,
      derivation: command.name === 'storyforge_work_world_derive' ? {
        worldName: command.args.targetName ?? (target ? target + ' · 世界' : ''), publish: command.args.publish === true,
        sourcePreviewHash: command.args.sourcePreviewHash,
      } : undefined,
      atlas: command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export' ? command.args : undefined,
      shortNovel,
      shortNovelAuthoring,
      worldview,
      adaptation,
      importedAdaptation,
      document,
      authorText,
      snapshot,
      atlasPaint,
      outline,
      outlineGeneration,
      outlineBatch,
      detailedScene,
      sceneOutlineBatch,
      chunkedOutline,
      chapterOpening,
      sceneGeneration,
      prose,
      selectionEdit,
      fact,
      knowledge,
      inventory,
      inventoryExtraction,
      stateCard,
      emotionBeat,
      sceneVerification,
      chapterImpact,
      impactHandoff,
      impactPatch,
      impactRebuild,
      impactRegeneration,
      consistencyAudit,
      qualityReview,
      inspiration,
      creativeRules,
      chapterMemory,
      chapterMemoryGeneration,
      location,
      geography,
      geographyPreview,
      codex,
      codexCategory,
      codexProduction,
      character,
      characterDriven,
      storyArc,
      nodeFlow,
      history,
      historyDraft,
      historyAnalysis,
      historyText,
      worldOriginRun,
      foreshadow,
      foreshadowSuggestion,
      cultivationProgress,
      storyTimeline,
      storyTimelineExtraction,
      worldStructure,
      worldMapManual,
      worldMapRecovery,
      powerManual,
      worldRules,
      locationExtraction,
      screenplay,
      comic,
      motion,
      appearance,
      account,
      clientUpdate,
      liveEditor: liveEditor?.review,
      comparisonClipboard,
      modelSettings,
      usageClear,
      promptAsset,
      promptWorkflow,
      styleLearning,
      styleProfile,
      referenceAnalysis,
      referenceSource,
      styleCalibration,
      workCoverImage,
      coverImageReview,
      shortNovelExpansion,
      workspaceDeletion,
      worldWorkSelection,
      workshop,
      extensionChange: extensionChange?.review,
      extensionRecord: extensionRecord?.review,
      extensionTool: extensionTool?.review,
      extensionAi: extensionAi?.review,
      extensionPublication,
      extensionPublicationRead,
      workshopWorkflow: workshopWorkflow?.review,
      longformDraft: longformDraft?.review,
      longformBook: longformBook?.review,
      longformConversation: longformConversation?.review,
      longformCandidate: longformCandidate?.review,
      folderBinding: folderBinding && { currentName: folderBinding.current?.name, selectedName: folderBinding.selected?.name,
        permissionMode: folderBinding.permission?.mode },
      folderReviewPaths,
      folderProposedText,
      folderChapterDeletion: folderChapterDeletion?.review,
      folderRestore: folderRestore?.preview,
      cloudBackupRestore: cloudBackupRestore?.review,
      cloudBackupUpload: cloudBackupUpload?.review,
      cloudBackupControl: cloudBackupControl?.review,
      cloudBackupEndWaiting,
      communitySubmission: communitySubmission?.review,
      communityAction: communityAction?.review,
      feedbackReport,
      feedbackDiagnostics,
      feedbackAction,
      feedbackImages,
      sharing,
      file: file && filePreview(file),
    })))
  }

  async dispatch(name: string, args: unknown): Promise<McpResult> {
    try {
      assertMcpAuthorization(this.auth)
      if (isMcpWorkshopToolName(name)) {
        if (!allowsMcpWorkshopTools(this.auth.capability, this.auth.product)) throw mcpUnavailable()
        const workflowArgs = parseMcpWorkshopToolArgs(args)
        if (!workflowArgs) return { state: 'invalid_input', message: 'Arguments do not match the published tool schema.' }
        const owner = this.auth.workspace && await readAuthorizedWorkspace(this.auth)
        const result = await this.queue({ ok: true, name: 'storyforge_extension_workflow_copy', args: { ...workflowArgs, toolName: name } })
        if (owner) await readAuthorizedWorkspace(this.auth)
        else assertMcpAuthorization(this.auth)
        return result
      }
      const parsed = parseMcpTool(this.auth.capability, name, args, this.auth.product, this.auth.narrativePreview)
      if (!parsed.ok) return { state: parsed.state, message: parsed.message }
      const command = parsed.name === 'storyforge_operation_find'
        ? { ok: true, name: 'storyforge_operation_get', args: { operationId: await this.findOperationIdByRequest(parsed.args) } } as const
        : parsed
      const managesOperation = command.name === 'storyforge_operation_get' || command.name === 'storyforge_operation_cancel'
      if (this.auth.capability === 'device-community-works' && managesOperation) {
        const { assertMcpCommunityDeviceAccount } = await import('./community-works')
        await assertMcpCommunityDeviceAccount(this.auth)
      }
      if (this.auth.product === 'independent.shortform' && (command.name === 'storyforge_operation_get' || command.name === 'storyforge_short_novel_expand')) {
        const receipt = await this.readTransitionReceipt(command)
        if (receipt) return receipt
      }
      if (this.auth.product === 'world-engine' && (command.name === 'storyforge_operation_get' || command.name === 'storyforge_world_work_select')) {
        const receipt = await this.readWorldWorkTransitionReceipt(command)
        if (receipt) return receipt
      }
      const owner = this.auth.workspace && this.auth.capability !== 'workspace-lifecycle' ? await readAuthorizedWorkspace(this.auth) : undefined
      let result: McpResult
      switch (command.name) {
        case 'storyforge_operation_get': result = await this.getOperation(command.args.operationId); break
        case 'storyforge_operation_cancel': result = await this.cancel(command.args.operationId); break
        case 'storyforge_extension_tool_stop_wait': result = await this.stopExtensionToolWait(command.args.operationId); break
        case 'storyforge_device_account_status': {
          const { readMcpAccountWindow } = await import('./account')
          result = { state: 'available', result: await readMcpAccountWindow(this.auth, this.accountWindow) }
          break
        }
        case 'storyforge_device_account_privacy': {
          const { readMcpClientPrivacy } = await import('./account')
          result = { state: 'available', result: readMcpClientPrivacy(this.auth, this.accountWindow) }
          break
        }
        case 'storyforge_device_update_status': {
          const { readMcpClientUpdate } = await import('./client-update')
          result = { state: 'available', result: await readMcpClientUpdate(this.auth, this.updateBrowserToken) }
          break
        }
        case 'storyforge_library_list': {
          const { listMcpLibrary } = await import('./library')
          result = { state: 'available', result: await listMcpLibrary(command.args) }
          break
        }
        case 'storyforge_workshop_status': {
          const { mcpWorkshopStatus } = await import('./workshop')
          result = { state: 'available', result: mcpWorkshopStatus(this.auth) }
          break
        }
        case 'storyforge_workshop_catalog': {
          const { listMcpWorkshopCatalog } = await import('./workshop')
          result = { state: 'available', result: await listMcpWorkshopCatalog(this.auth, command.args) }
          break
        }
        case 'storyforge_workshop_installed': {
          const { listMcpWorkshopPackages } = await import('./workshop')
          result = { state: 'available', result: await listMcpWorkshopPackages(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_scope': {
          const { listMcpExtensionScope } = await import('./workshop-scope')
          result = { state: 'available', result: await listMcpExtensionScope(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_history': {
          const { listMcpExtensionHistory } = await import('./workshop-scope')
          result = { state: 'available', result: await listMcpExtensionHistory(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_records': {
          const { listMcpExtensionRecords } = await import('./workshop-records')
          result = { state: 'available', result: await listMcpExtensionRecords(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_tool_runs': {
          const { listMcpExtensionToolRuns } = await import('./workshop-tools')
          result = { state: 'available', result: await listMcpExtensionToolRuns(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_tool_get': {
          const { getMcpExtensionToolRun } = await import('./workshop-tools')
          result = { state: 'available', result: await getMcpExtensionToolRun(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_ai_runs': {
          const { listMcpExtensionAiRuns } = await import('./workshop-ai')
          result = { state: 'available', result: await listMcpExtensionAiRuns(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_ai_get': {
          const { getMcpExtensionAiRun } = await import('./workshop-ai')
          result = { state: 'available', result: await getMcpExtensionAiRun(this.auth, command.args) }
          break
        }
        case 'storyforge_extension_publication_preview': {
          const { previewMcpExtensionPublication } = await import('./workshop-publication')
          result = { state: 'available', result: await previewMcpExtensionPublication(this.auth, command.args) }
          break
        }
        case 'storyforge_workspace_deletion_preview': {
          const { describeMcpWorkspaceDeletion, inspectMcpWorkspaceDeletion } = await import('./workspace-deletion')
          result = { state: 'available', result: describeMcpWorkspaceDeletion(await inspectMcpWorkspaceDeletion(this.auth, command.args.target)) }
          break
        }
        case 'storyforge_workspace_deletion_receipt': {
          const { findMcpWorkspaceDeletion } = await import('./workspace-deletion')
          const actual = await findMcpWorkspaceDeletion(this.auth, command.args.operationId)
          if (!actual) throw mcpUnavailable()
          result = { state: 'committed', operationId: command.args.operationId, result: actual }
          break
        }
        case 'storyforge_short_novel_expansion_preview': {
          const { inspectMcpShortNovelExpansion } = await import('./short-novel-expansion')
          result = { state: 'available', result: await inspectMcpShortNovelExpansion(owner!) }
          break
        }
        case 'storyforge_longform_draft_list': {
          const { listMcpLongformDrafts } = await import('./longform-draft')
          result = { state: 'available', result: await listMcpLongformDrafts(owner!, command.args) }
          break
        }
        case 'storyforge_longform_book_list': {
          const { listMcpLongformBooks } = await import('./longform-book')
          result = { state: 'available', result: await listMcpLongformBooks(owner!, command.args) }
          break
        }
        case 'storyforge_longform_book_get': {
          const { getMcpLongformBook } = await import('./longform-book')
          result = { state: 'available', result: await getMcpLongformBook(owner!, command.args) }
          await assertWorkspaceCommitAuthority(this.auth)
          break
        }
        case 'storyforge_longform_conversation_status': {
          const { getMcpLongformConversation } = await import('./longform-conversation')
          result = { state: 'available', result: await getMcpLongformConversation(owner!, command.args) }
          await assertWorkspaceCommitAuthority(this.auth)
          break
        }
        case 'storyforge_longform_voice_status': {
          const { readMcpLongformVoice } = await import('./longform-voice')
          result = { state: 'available', result: await readMcpLongformVoice(this.auth, owner!, command.args) }
          break
        }
        case 'storyforge_longform_conversation_run': {
          const { getMcpLongformConversationRun } = await import('./longform-conversation')
          result = { state: 'available', result: await getMcpLongformConversationRun(owner!, command.args) }
          await assertWorkspaceCommitAuthority(this.auth)
          break
        }
        case 'storyforge_longform_candidate_get': {
          const { getMcpLongformCandidate } = await import('./longform-candidates')
          result = { state: 'available', result: await getMcpLongformCandidate(owner!, command.args) }
          await assertWorkspaceCommitAuthority(this.auth)
          break
        }
        case 'storyforge_longform_draft_get': {
          const { getMcpLongformDraft } = await import('./longform-draft')
          result = { state: 'available', result: await getMcpLongformDraft(owner!, command.args.runId) }
          break
        }
        case 'storyforge_work_cover_get': {
          const { describeMcpWorkCover } = await import('./work-cover')
          result = { state: 'available', result: await describeMcpWorkCover(owner!, this.auth) }
          break
        }
        case 'storyforge_work_cover_image_get': {
          const { readMcpCoverImageCard } = await import('./work-cover-image')
          result = { state: 'available', result: await readMcpCoverImageCard(owner!) }
          break
        }
        case 'storyforge_work_cover_image_run': {
          const { readMcpCoverImageRun } = await import('./work-cover-image')
          result = { state: 'available', result: await readMcpCoverImageRun(owner!, command.args.runId) }
          break
        }
        case 'storyforge_work_task_center_list':
        case 'storyforge_work_task_center_get': {
          const native = await import('./task-center')
          result = { state: 'available', result: command.name === 'storyforge_work_task_center_list' ?
            await native.listMcpWorkTasks(owner!, command.args) : await native.readMcpWorkTask(owner!, command.args) }
          break
        }
        case 'storyforge_project_folder_snapshot_get': {
          const { readMcpFolderSnapshot } = await import('./folder-snapshot')
          result = { state: 'available', result: await readMcpFolderSnapshot(owner!, this.auth) }
          break
        }
        case 'storyforge_project_folder_check': {
          const { readMcpWorkspaceFolderCheck } = await import('./folder-sync')
          const folderOwner = owner ?? await readAuthorizedWorkspace(this.auth)
          result = { state: 'available', result: (await readMcpWorkspaceFolderCheck(folderOwner, this.auth)).status }
          break
        }
        case 'storyforge_device_appearance_get': {
          const { describeMcpAppearance } = await import('./appearance')
          result = { state: 'available', result: await describeMcpAppearance() }
          break
        }
        case 'storyforge_device_model_config_get': {
          const { describeMcpModelSettings } = await import('./model-settings')
          result = { state: 'available', result: await describeMcpModelSettings(this.auth) }
          break
        }
        case 'storyforge_device_prompt_asset_list': {
          const { listMcpPromptAssets } = await import('./prompt-assets')
          result = { state: 'available', result: await listMcpPromptAssets(this.auth, command.args) }
          break
        }
        case 'storyforge_device_workflow_list': {
          const { listMcpPromptWorkflows } = await import('./prompt-workflows')
          result = { state: 'available', result: await listMcpPromptWorkflows(this.auth, command.args) }
          break
        }
        case 'storyforge_work_style_status': {
          const { readMcpStyleStatus } = await import('./style-learning')
          result = { state: 'available', result: await readMcpStyleStatus(owner!) }
          break
        }
        case 'storyforge_work_style_preview': {
          const { previewMcpStyle } = await import('./style-learning')
          result = { state: 'available', result: await previewMcpStyle(owner!, command.args) }
          break
        }
        case 'storyforge_work_style_calibration_preview': {
          const { previewMcpStyleCalibration } = await import('./style-calibration')
          result = { state: 'available', result: await previewMcpStyleCalibration(owner!, command.args) }
          break
        }
        case 'storyforge_work_style_run': {
          const { readMcpStyleRun } = await import('./style-learning')
          result = { state: 'available', result: await readMcpStyleRun(owner!, command.args.runId) }
          break
        }
        case 'storyforge_device_model_usage': {
          const { readMcpModelUsage } = await import('./model-settings')
          result = { state: 'available', result: await readMcpModelUsage(this.auth, command.args) }
          break
        }
        case 'storyforge_device_usage_clear_preview': {
          const { inspectMcpUsageClear } = await import('./usage-clear')
          result = { state: 'available', result: await inspectMcpUsageClear(this.auth, command.args.target) }
          break
        }
        case 'storyforge_device_codex_status': {
          const { readMcpCodexStatus } = await import('./model-settings')
          result = { state: 'available', result: await readMcpCodexStatus(this.auth) }
          break
        }
        case 'storyforge_workspace_get': result = { state: 'available', result: describeMcpWorkspace(owner!) }; break
        case 'storyforge_work_info_get': {
          const { getMcpWorkInfo } = await import('./work-info')
          result = { state: 'available', result: getMcpWorkInfo(owner!) }
          break
        }
        case 'storyforge_workspace_section_list': {
          const { listMcpProjectSections } = await import('./project-sections')
          result = { state: 'available', result: listMcpProjectSections(owner!) }
          break
        }
        case 'storyforge_world_work_list': {
          const { listMcpWorldWorks } = await import('./world-works')
          result = { state: 'available', result: await listMcpWorldWorks(this.auth, command.args.offset ?? 0) }
          break
        }
        case 'storyforge_world_work_receipt': {
          const { readMcpWorldWorkSelection } = await import('./world-works')
          const actual = await readMcpWorldWorkSelection(this.auth, command.args.operationId)
          if (!actual) throw mcpUnavailable()
          result = { state: 'committed', operationId: command.args.operationId, result: actual }
          break
        }
        case 'storyforge_world_map_get': result = { state: 'available', result: await readMcpMap(owner!, command.args) }; break
        case 'storyforge_world_map_view_status': {
          const { readMcpMapView } = await import('./world-map-view')
          result = { state: 'available', result: await readMcpMapView(this.auth, owner!) }
          break
        }
        case 'storyforge_world_map_atlas_describe': {
          const { describeMcpAtlas } = await import('./atlas')
          result = { state: 'available', result: await describeMcpAtlas(owner!, command.args) }
          break
        }
        case 'storyforge_world_map_paint_state': {
          const { describeMcpPaintState } = await import('./atlas-paint')
          const state = await describeMcpPaintState(owner!, command.args)
          result = { state: 'available', result: { ...state, pendingCandidates: (await this.atlasPaintSession()).list(owner!, command.args) } }
          break
        }
        case 'storyforge_world_map_paint_cache_status': {
          const { describeMcpAtlasCache } = await import('./atlas-cache')
          result = { state: 'available', result: await describeMcpAtlasCache(owner!, command.args) }
          break
        }
        case 'storyforge_work_release_list': {
          const { listMcpWorkReleases } = await import('./product-exports')
          result = { state: 'available', result: await listMcpWorkReleases(owner!, command.args.beforeVersion) }
          break
        }
        case 'storyforge_longform_completion_preview': {
          const { inspectMcpLongformCompletion } = await import('./longform-completion')
          result = { state: 'available', result: await inspectMcpLongformCompletion(owner!) }
          break
        }
        case 'storyforge_adaptation_source_options': {
          const { listMcpAdaptationSourceOptions } = await import('./adaptation')
          result = { state: 'available', result: await listMcpAdaptationSourceOptions(owner!, command.args) }
          break
        }
        case 'storyforge_adaptation_source_preview': {
          const { previewMcpAdaptationSource } = await import('./adaptation')
          result = { state: 'available', result: await previewMcpAdaptationSource(owner!, command.args) }
          break
        }
        case 'storyforge_adaptation_get': {
          const { readMcpAdaptation } = await import('./adaptation')
          result = { state: 'available', result: await readMcpAdaptation(owner!, command.args.offset) }
          break
        }
        case 'storyforge_adaptation_source_sync_preview': {
          const { previewMcpAdaptationSync } = await import('./adaptation-source-sync')
          result = { state: 'available', result: (await previewMcpAdaptationSync(owner!, command.args)).summary }
          break
        }
        case 'storyforge_worldview_fields': {
          const { listMcpWorldviewFields } = await import('./worldview')
          result = { state: 'available', result: await listMcpWorldviewFields(owner!, command.args) }
          break
        }
        case 'storyforge_worldview_candidate_get': {
          const { getMcpWorldviewCandidate } = await import('./worldview')
          result = { state: 'available', result: (await getMcpWorldviewCandidate(owner!, command.args.runId)).status }
          break
        }
        case 'storyforge_short_novel_release_preview': {
          const { previewMcpShortNovelRelease } = await import('./short-novel')
          result = { state: 'available', result: await previewMcpShortNovelRelease(owner!) }
          break
        }
        case 'storyforge_short_novel_get': {
          const { readMcpShortNovelStatus } = await import('./short-novel')
          result = { state: 'available', result: await readMcpShortNovelStatus(owner!) }
          break
        }
        case 'storyforge_short_novel_task_get': {
          const { readMcpShortNovelTask } = await import('./short-novel')
          result = { state: 'available', result: await readMcpShortNovelTask(owner!, command.args.runId) }
          break
        }
        case 'storyforge_work_chapter_list': {
          const { listMcpChapters } = await import('./chapters')
          result = { state: 'available', result: await listMcpChapters(owner!, command.args.afterChapterId) }
          break
        }
        case 'storyforge_work_chapter_perspective_get': {
          const { getMcpChapterPerspective } = await import('./chapter-perspective')
          result = { state: 'available', result: await getMcpChapterPerspective(owner!, command.args.chapterId) }
          break
        }
        case 'storyforge_work_note_list': {
          const { listMcpWorkNotes } = await import('./work-notes')
          result = { state: 'available', result: await listMcpWorkNotes(this.auth, owner!, command.args) }
          break
        }
        case 'storyforge_work_note_get': {
          const { getMcpWorkNote } = await import('./work-notes')
          result = { state: 'available', result: await getMcpWorkNote(this.auth, owner!, command.args.target) }
          break
        }
        case 'storyforge_work_editor_status': {
          const { readMcpLiveChapterEditor } = await import('./live-chapter-editor')
          result = { state: 'available', result: await readMcpLiveChapterEditor(this.auth, owner!) }
          break
        }
        case 'storyforge_work_text_comparison_list': {
          const { listMcpTextComparisons } = await import('./text-comparison')
          result = { state: 'available', result: listMcpTextComparisons(owner!) }
          break
        }
        case 'storyforge_work_markdown_source_list': {
          const { listMcpMarkdownSources } = await import('./markdown-source')
          result = { state: 'available', result: listMcpMarkdownSources(owner!) }
          break
        }
        case 'storyforge_work_layout_get': {
          const { readMcpWorkPanelLayout } = await import('./work-panel-layout')
          result = { state: 'available', result: readMcpWorkPanelLayout(this.auth, owner!, command.args.panel) }
          break
        }
        case 'storyforge_story_core_fields': {
          const { listMcpStoryCoreFields } = await import('./story-core')
          result = { state: 'available', result: await listMcpStoryCoreFields(owner!) }
          break
        }
        case 'storyforge_story_core_generation_source': {
          const { getMcpStoryCoreSource } = await import('./story-core-generation')
          result = { state: 'available', result: await getMcpStoryCoreSource(owner!, command.args.worldGroupId) }
          break
        }
        case 'storyforge_story_core_task_get': {
          const { getMcpStoryCoreRun } = await import('./story-core-generation')
          result = { state: 'available', result: (await getMcpStoryCoreRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_outline_list': {
          const { listMcpOutline } = await import('./outline')
          result = { state: 'available', result: await listMcpOutline(owner!, command.args.afterNodeId) }
          break
        }
        case 'storyforge_work_outline_generation_get': {
          const { getMcpOutlineGeneration } = await import('./outline-generation')
          result = { state: 'available', result: await getMcpOutlineGeneration(owner!, command.args.runId) }
          break
        }
        case 'storyforge_work_outline_batch_get': {
          const { describeMcpOutlineBatch } = await import('./outline-batch')
          result = { state: 'available', result: await describeMcpOutlineBatch(owner!, command.args.batchGroupId) }
          break
        }
        case 'storyforge_work_scene_outline_get': {
          const { getMcpSceneOutline } = await import('./scene-outline')
          result = { state: 'available', result: await getMcpSceneOutline(owner!, command.args.nodeId) }
          break
        }
        case 'storyforge_work_scene_outline_workshop_get': {
          const { getMcpOutlineWorkshop } = await import('./outline-workshop')
          result = { state: 'available', result: await getMcpOutlineWorkshop(owner!, command.args.nodeId) }
          break
        }
        case 'storyforge_work_scene_outline_coordination_get': {
          const { getMcpChapterCoordination } = await import('./chapter-coordination')
          result = { state: 'available', result: await getMcpChapterCoordination(owner!, command.args.chapterId) }
          break
        }
        case 'storyforge_work_scene_outline_candidate_get': {
          const { getMcpSceneCandidate } = await import('./scene-generation')
          result = { state: 'available', result: await getMcpSceneCandidate(owner!, command.args.nodeId) }
          break
        }
        case 'storyforge_work_outline_chunked_get': {
          const { getMcpChunkedOutline } = await import('./outline-chunked')
          result = { state: 'available', result: await getMcpChunkedOutline(owner!, command.args) }
          break
        }
        case 'storyforge_work_scene_outline_batch_get': {
          const { getMcpSceneOutlineBatch } = await import('./scene-outline-batch')
          result = { state: 'available', result: await getMcpSceneOutlineBatch(owner!, command.args.runId) }
          break
        }
        case 'storyforge_screenplay_status': {
          const { readMcpScreenplayStatus } = await import('./screenplay')
          result = { state: 'available', result: await readMcpScreenplayStatus(owner!) }
          break
        }
        case 'storyforge_screenplay_candidate_get': {
          const { readMcpScreenplayCandidate } = await import('./screenplay')
          result = { state: 'available', result: await readMcpScreenplayCandidate(owner!, command.args.runId) }
          break
        }
        case 'storyforge_screenplay_task_get': {
          const { readMcpScreenplayTask } = await import('./screenplay')
          result = { state: 'available', result: await readMcpScreenplayTask(owner!, command.args.runId) }
          break
        }
        case 'storyforge_screenplay_release_preview': {
          const { previewMcpScreenplayRelease } = await import('./screenplay')
          result = { state: 'available', result: await previewMcpScreenplayRelease(owner!, command.args) }
          break
        }
        case 'storyforge_location_list': {
          const { listMcpLocations } = await import('./locations')
          result = { state: 'available', result: await listMcpLocations(owner!, command.args.afterLocationId) }
          break
        }
        case 'storyforge_geography_preview_status': {
          const { getMcpGeographyPreview } = await import('./geography-preview')
          result = { state: 'available', result: await getMcpGeographyPreview(owner!, this.auth, command.args.worldGroupId ?? null) }
          break
        }
        case 'storyforge_geography_get': {
          const { getMcpGeography } = await import('./geography')
          result = { state: 'available', result: await getMcpGeography(owner!, command.args) }
          break
        }
        case 'storyforge_codex_catalog': {
          const { getMcpCodexCatalog } = await import('./codex')
          result = { state: 'available', result: await getMcpCodexCatalog(owner!, command.args) }
          break
        }
        case 'storyforge_codex_production_status': {
          const { getMcpCodexProduction } = await import('./codex-production')
          result = { state: 'available', result: await getMcpCodexProduction(owner!, command.args.target) }
          break
        }
        case 'storyforge_codex_entries': {
          const { listMcpCodexEntries } = await import('./codex')
          result = { state: 'available', result: await listMcpCodexEntries(owner!, command.args) }
          break
        }
        case 'storyforge_places_links': {
          const { listMcpPlaceLinks } = await import('./codex')
          result = { state: 'available', result: await listMcpPlaceLinks(owner!, command.args) }
          break
        }
        case 'storyforge_work_character_driven_list': {
          const { describeMcpCharacterDrivenPlans } = await import('./character-driven')
          result = { state: 'available', result: await describeMcpCharacterDrivenPlans(owner!) }
          break
        }
        case 'storyforge_work_character_driven_run_source':
        case 'storyforge_work_character_driven_run_get': {
          const native = await import('./character-driven-run')
          result = { state: 'available', result: command.name === 'storyforge_work_character_driven_run_source'
            ? await native.describeMcpCharacterDrivenSource(owner!, command.args)
            : (await native.getMcpCharacterDrivenRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_character_revision_source':
        case 'storyforge_work_character_revision_get': {
          const native = await import('./character-revision-run')
          result = { state: 'available', result: command.name === 'storyforge_work_character_revision_source'
            ? await native.describeMcpCharacterRevisionSource(owner!, command.args)
            : (await native.getMcpCharacterRevisionRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_character_list': {
          const { listMcpCharacters } = await import('./characters')
          result = { state: 'available', result: await listMcpCharacters(owner!, command.args.afterCharacterId) }
          break
        }
        case 'storyforge_character_lifecycle_source':
        case 'storyforge_character_lifecycle_get': {
          const native = await import('./character-lifecycle')
          result = { state: 'available', result: command.name === 'storyforge_character_lifecycle_source' ?
            await native.getMcpCharacterLifecycleSource(owner!, command.args) : (await native.readMcpCharacterLifecycleRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_character_supplement_source':
        case 'storyforge_character_supplement_get': {
          const native = await import('./character-supplement')
          result = { state: 'available', result: command.name === 'storyforge_character_supplement_source'
            ? await native.describeMcpCharacterSupplementSource(owner!, command.args)
            : (await native.readMcpCharacterSupplementRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_storyline_progress_source':
        case 'storyforge_work_storyline_progress_get': {
          const native = await import('./storyline-progress')
          const value = command.name === 'storyforge_work_storyline_progress_source'
            ? await native.describeMcpStorylineProgressSource(owner!, command.args)
            : (await native.readMcpStorylineProgressRun(owner!, command.args.runId)).summary
          result = { state: 'available', result: value }
          break
        }
        case 'storyforge_character_generation_source':
        case 'storyforge_character_generation_get': {
          const native = await import('./character-generation')
          result = { state: 'available', result: command.name === 'storyforge_character_generation_source'
            ? await native.describeMcpCharacterGeneration(owner!, command.args.worldGroupId)
            : (await native.readMcpCharacterGenerationRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_character_relation_list': {
          const { listMcpCharacterRelations } = await import('./character-relations')
          result = { state: 'available', result: await listMcpCharacterRelations(owner!, command.args.afterRelationId) }
          break
        }
        case 'storyforge_character_relation_graph_source': {
          const { describeMcpRelationshipGraph } = await import('./character-relations')
          result = { state: 'available', result: await describeMcpRelationshipGraph(owner!, command.args.worldGroupId) }
          break
        }
        case 'storyforge_character_relation_extract_source':
        case 'storyforge_character_relation_extract_get': {
          const native = await import('./character-relation-extract')
          result = { state: 'available', result: command.name === 'storyforge_character_relation_extract_source'
            ? await native.describeMcpRelationExtractionSource(owner!, command.args.worldGroupId)
            : (await native.getMcpRelationExtractionRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_story_arc_list': {
          const { listMcpStoryArcs } = await import('./story-arcs')
          result = { state: 'available', result: await listMcpStoryArcs(owner!, command.args.afterArcId) }
          break
        }
        case 'storyforge_story_arc_source': {
          const { getMcpStoryArcSource } = await import('./story-arc-generation')
          result = { state: 'available', result: await getMcpStoryArcSource(owner!, command.args.worldGroupId) }
          break
        }
        case 'storyforge_story_arc_run_get': {
          const { getMcpStoryArcRun } = await import('./story-arc-generation')
          result = { state: 'available', result: (await getMcpStoryArcRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_node_catalog': {
          const { listMcpNodeCatalog } = await import('./node-flows')
          result = { state: 'available', result: listMcpNodeCatalog(owner!, command.args.afterTemplateId, command.args.includeExperimental) }
          break
        }
        case 'storyforge_node_flow_list': {
          const { listMcpNodeFlows } = await import('./node-flows')
          result = { state: 'available', result: await listMcpNodeFlows(owner!, command.args.afterFlowId) }
          break
        }
        case 'storyforge_node_flow_active': {
          const { readMcpActiveNodeWorkspace } = await import('./node-workspace')
          result = { state: 'available', result: await readMcpActiveNodeWorkspace(owner!) }
          break
        }
        case 'storyforge_node_context_catalog': {
          const { getMcpNodeContextCatalog } = await import('./node-flows')
          result = { state: 'available', result: await getMcpNodeContextCatalog(owner!, command.args) }
          break
        }
        case 'storyforge_node_prompt_catalog': {
          const { getMcpNodePromptCatalog } = await import('./node-flows')
          result = { state: 'available', result: await getMcpNodePromptCatalog(owner!, command.args) }
          break
        }
        case 'storyforge_node_character_targets': {
          const { getMcpNodeCharacterTargets } = await import('./node-flows')
          result = { state: 'available', result: await getMcpNodeCharacterTargets(owner!, command.args) }
          break
        }
        case 'storyforge_node_quality_revision_source': {
          const { getMcpNodeQualityRevisionSource } = await import('./node-flows')
          result = { state: 'available', result: await getMcpNodeQualityRevisionSource(owner!, command.args) }
          break
        }
        case 'storyforge_node_legacy_workflow_preview': {
          const { previewMcpLegacyWorkflowCopy } = await import('./node-flows')
          result = { state: 'available', result: await previewMcpLegacyWorkflowCopy(owner!, command.args) }
          break
        }
        case 'storyforge_node_run_list': {
          const { listMcpNodeRuns } = await import('./node-flows')
          result = { state: 'available', result: await listMcpNodeRuns(owner!, command.args.flowId, command.args.afterRunId) }
          break
        }
        case 'storyforge_node_run_plan': {
          const { getMcpNodeRunPlan } = await import('./node-runs')
          result = { state: 'available', result: (await getMcpNodeRunPlan(owner!, command.args)).detail }
          break
        }
        case 'storyforge_node_run_resume_plan': {
          const { getMcpNodeResumePlan } = await import('./node-runs')
          result = { state: 'available', result: (await getMcpNodeResumePlan(owner!, command.args)).detail }
          break
        }
        case 'storyforge_node_run_control_status': {
          const { getMcpNodeRunControl } = await import('./node-run-control')
          result = { state: 'available', result: (await getMcpNodeRunControl(owner!, command.args)).status }
          break
        }
        case 'storyforge_node_candidate_get': {
          const { getMcpNodeCandidate } = await import('./node-candidates')
          result = { state: 'available', result: (await getMcpNodeCandidate(owner!, command.args)).summary }
          break
        }
        case 'storyforge_history_text_get': {
          const { describeMcpHistoryText } = await import('./history-text')
          result = { state: 'available', result: await describeMcpHistoryText(owner!, command.args.worldGroupId ?? null) }
          break
        }
        case 'storyforge_history_event_run_source': {
          const { describeMcpHistoryEventSource } = await import('./history-event-authoring')
          result = { state: 'available', result: await describeMcpHistoryEventSource(owner!, command.args) }
          break
        }
        case 'storyforge_history_keyword_run_source': {
          const { describeMcpHistoryKeywordSource } = await import('./history-keyword-authoring')
          result = { state: 'available', result: await describeMcpHistoryKeywordSource(owner!, command.args) }
          break
        }
        case 'storyforge_world_rules_state': {
          const { describeMcpWorldRules } = await import('./world-rules')
          result = { state: 'available', result: await describeMcpWorldRules(owner!, command.args) }
          break
        }
        case 'storyforge_world_power_list': {
          const { listMcpPowerRecords } = await import('./power-authoring')
          result = { state: 'available', result: await listMcpPowerRecords(owner!, command.args) }
          break
        }
        case 'storyforge_world_power_run_source': {
          const { describeMcpPowerRunSource } = await import('./power-authoring')
          result = { state: 'available', result: await describeMcpPowerRunSource(owner!, command.args) }
          break
        }
        case 'storyforge_history_text_run_status':
        case 'storyforge_history_event_run_status':
        case 'storyforge_history_keyword_run_status':
        case 'storyforge_world_power_run_status': {
          const { describeMcpWorldOriginRun } = await import('./world-origin-runs')
          result = { state: 'available', result: await describeMcpWorldOriginRun(owner!, worldOriginRunKind(command.name), command.args.target) }
          break
        }
        case 'storyforge_history_analysis_source': {
          const { getMcpHistoryAnalysisSource } = await import('./history-analysis')
          result = { state: 'available', result: await getMcpHistoryAnalysisSource(owner!, command.args) }
          break
        }
        case 'storyforge_history_analysis_status': {
          const { getMcpHistoryAnalysisStatus } = await import('./history-analysis')
          result = { state: 'available', result: await getMcpHistoryAnalysisStatus(owner!, command.args.target) }
          break
        }
        case 'storyforge_history_drafts_list': {
          const { listMcpHistoryDrafts } = await import('./history-drafts')
          result = { state: 'available', result: await listMcpHistoryDrafts(owner!, command.args.worldGroupId) }
          break
        }
        case 'storyforge_history_list': {
          const { listMcpHistory } = await import('./history')
          result = { state: 'available', result: await listMcpHistory(owner!, command.args.kind, command.args.afterItemId) }
          break
        }
        case 'storyforge_work_foreshadow_list': {
          const { listMcpForeshadows } = await import('./foreshadow')
          result = { state: 'available', result: await listMcpForeshadows(owner!, command.args) }
          break
        }
        case 'storyforge_work_foreshadow_source': {
          const { getMcpForeshadowSuggestionSource } = await import('./foreshadow-suggestions')
          result = { state: 'available', result: await getMcpForeshadowSuggestionSource(owner!) }
          break
        }
        case 'storyforge_work_foreshadow_run_get': {
          const { getMcpForeshadowSuggestionRun } = await import('./foreshadow-suggestions')
          result = { state: 'available', result: (await getMcpForeshadowSuggestionRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_cultivation_progress_list': {
          const { listMcpCultivationProgress } = await import('./cultivation-progress')
          result = { state: 'available', result: await listMcpCultivationProgress(owner!, command.args) }
          break
        }
        case 'storyforge_work_cultivation_progress_source': {
          const { getMcpCultivationProgressSource } = await import('./cultivation-progress')
          result = { state: 'available', result: await getMcpCultivationProgressSource(owner!, command.args.chapterId) }
          break
        }
        case 'storyforge_work_cultivation_progress_run_get': {
          const { getMcpCultivationProgressRun } = await import('./cultivation-progress')
          result = { state: 'available', result: (await getMcpCultivationProgressRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_story_timeline_list': {
          const { listMcpStoryTimeline } = await import('./story-timeline')
          result = { state: 'available', result: await listMcpStoryTimeline(owner!, command.args) }
          break
        }
        case 'storyforge_work_story_timeline_source': {
          const { getMcpStoryTimelineExtractionSource } = await import('./story-timeline-extraction')
          result = { state: 'available', result: await getMcpStoryTimelineExtractionSource(owner!) }
          break
        }
        case 'storyforge_work_story_timeline_run_get': {
          const { getMcpStoryTimelineExtractionRun } = await import('./story-timeline-extraction')
          result = { state: 'available', result: (await getMcpStoryTimelineExtractionRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_world_structure_generation_source': {
          const { readMcpWorldGroupGenerationSource } = await import('./world-group-generation')
          result = { state: 'available', result: await readMcpWorldGroupGenerationSource(owner!, command.args.target) }
          break
        }
        case 'storyforge_world_structure_generation_status': {
          const { getMcpWorldGroupGeneration } = await import('./world-group-generation')
          result = { state: 'available', result: await getMcpWorldGroupGeneration(owner!, command.args.target) }
          break
        }
        case 'storyforge_world_structure_list': {
          const { listMcpWorldStructure } = await import('./world-structure')
          result = { state: 'available', result: await listMcpWorldStructure(owner!, command.args) }
          break
        }
        case 'storyforge_location_extraction_status': {
          const { getMcpLocationExtraction } = await import('./location-extraction')
          result = { state: 'available', result: await getMcpLocationExtraction(owner!, command.args.runId) }
          break
        }
        case 'storyforge_scene_verify_source': {
          const { getMcpSceneVerificationSource } = await import('./scene-verification')
          result = { state: 'available', result: (await getMcpSceneVerificationSource(owner!, command.args)).summary }
          break
        }
        case 'storyforge_scene_verify_report_status': {
          const { getMcpSceneReport } = await import('./scene-verification')
          result = { state: 'available', result: (await getMcpSceneReport(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_consistency_source':
        case 'storyforge_work_consistency_get': {
          const native = await import('./consistency-audit')
          result = { state: 'available', result: command.name === 'storyforge_work_consistency_source'
            ? await native.describeMcpConsistencyAuditSource(owner!, command.args)
            : (await native.readMcpConsistencyAuditRun(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_quality_source':
        case 'storyforge_work_quality_get': {
          const native = await import('./quality-review')
          result = { state: 'available', result: command.name === 'storyforge_work_quality_source'
            ? await native.describeMcpQualitySource(owner!, command.args)
            : (await native.readMcpQualityRun(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_inspiration_list':
        case 'storyforge_work_inspiration_run_get': {
          const native = await import('./inspiration')
          result = { state: 'available', result: command.name === 'storyforge_work_inspiration_list'
            ? await native.listMcpInspiration(owner!, command.args) : (await native.getMcpInspirationRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_inspiration_prompt_status': {
          const { describeMcpInspirationPrompt } = await import('./inspiration-prompt')
          result = { state: 'available', result: await describeMcpInspirationPrompt(owner!, command.args) }
          break
        }
        case 'storyforge_work_creative_rules_status': {
          const { describeMcpCreativeRules } = await import('./creative-rules')
          result = { state: 'available', result: await describeMcpCreativeRules(owner!) }
          break
        }
        case 'storyforge_work_creative_rules_run_source':
        case 'storyforge_work_creative_rules_run_get': {
          const native = await import('./creative-rules-run')
          result = { state: 'available', result: command.name === 'storyforge_work_creative_rules_run_source'
            ? await native.describeMcpCreativeRulesSource(owner!, command.args) : (await native.getMcpCreativeRulesRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_impact_status': {
          const { readMcpChapterImpact } = await import('./chapter-impact')
          result = { state: 'available', result: (await readMcpChapterImpact(owner!, command.args.chapterId)).summary }
          break
        }
        case 'storyforge_work_impact_handoff_source': {
          const { getMcpImpactHandoffSource } = await import('./impact-handoff')
          result = { state: 'available', result: (await getMcpImpactHandoffSource(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_impact_handoff_status': {
          const { getMcpImpactHandoffStatus } = await import('./impact-handoff')
          result = { state: 'available', result: (await getMcpImpactHandoffStatus(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_impact_stale_preview': {
          const { getMcpImpactStalePreview } = await import('./chapter-impact')
          result = { state: 'available', result: (await getMcpImpactStalePreview(owner!, command.args.chapterId)).summary }
          break
        }
        case 'storyforge_work_impact_patch_target': {
          const { readMcpImpactPatchTarget } = await import('./impact-patch')
          result = { state: 'available', result: (await readMcpImpactPatchTarget(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_impact_patch_status': {
          const { getMcpImpactPatch } = await import('./impact-patch')
          result = { state: 'available', result: (await getMcpImpactPatch(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_impact_rebuild_source': {
          const { readMcpImpactRebuildSource } = await import('./impact-rebuild')
          result = { state: 'available', result: (await readMcpImpactRebuildSource(owner!, command.args.chapterId)).summary }
          break
        }
        case 'storyforge_work_impact_rebuild_status': {
          const { readMcpImpactRebuildRun } = await import('./impact-rebuild')
          result = { state: 'available', result: (await readMcpImpactRebuildRun(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_impact_regeneration_source': {
          const { describeMcpImpactRegenerationSource } = await import('./impact-regeneration')
          result = { state: 'available', result: await describeMcpImpactRegenerationSource(owner!, command.args) }
          break
        }
        case 'storyforge_work_impact_regeneration_status': {
          const { describeMcpImpactRegenerationRun } = await import('./impact-regeneration')
          result = { state: 'available', result: await describeMcpImpactRegenerationRun(owner!, command.args) }
          break
        }
        case 'storyforge_work_memory_status': {
          const { readMcpChapterMemory } = await import('./chapter-memory')
          result = { state: 'available', result: (await readMcpChapterMemory(owner!, command.args.chapterId)).summary }
          break
        }
        case 'storyforge_work_memory_source': {
          const { getMcpChapterMemorySource } = await import('./chapter-memory-generation')
          result = { state: 'available', result: await getMcpChapterMemorySource(owner!, command.args.chapterId) }
          break
        }
        case 'storyforge_work_memory_run_get': {
          const { getMcpChapterMemoryRun } = await import('./chapter-memory-generation')
          result = { state: 'available', result: (await getMcpChapterMemoryRun(owner!, command.args)).summary }
          break
        }
        case 'storyforge_work_emotion_status': {
          const { readMcpEmotionBeatStatus } = await import('./emotion-beats')
          result = { state: 'available', result: (await readMcpEmotionBeatStatus(owner!, command.args.chapterId)).summary }
          break
        }
        case 'storyforge_work_emotion_source': {
          const { getMcpEmotionGenerationSource } = await import('./emotion-beat-generation')
          result = { state: 'available', result: await getMcpEmotionGenerationSource(owner!, command.args.chapterId) }
          break
        }
        case 'storyforge_work_emotion_run_get': {
          const { getMcpEmotionRun } = await import('./emotion-beat-generation')
          result = { state: 'available', result: (await getMcpEmotionRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_state_list': {
          const { listMcpStateCards } = await import('./state-cards')
          result = { state: 'available', result: await listMcpStateCards(owner!, command.args.afterCardId) }
          break
        }
        case 'storyforge_work_state_export_status': {
          const { previewMcpStateExport } = await import('./state-cards')
          result = { state: 'available', result: (await previewMcpStateExport(owner!)).summary }
          break
        }
        case 'storyforge_work_inventory_list': {
          const { listMcpInventory } = await import('./inventory')
          result = { state: 'available', result: await listMcpInventory(owner!, command.args) }
          break
        }
        case 'storyforge_work_inventory_totals': {
          const { readMcpInventoryTotals } = await import('./inventory')
          result = { state: 'available', result: await readMcpInventoryTotals(owner!, command.args) }
          break
        }
        case 'storyforge_work_inventory_source': {
          const { getMcpInventoryExtractionSource } = await import('./inventory-extraction')
          result = { state: 'available', result: await getMcpInventoryExtractionSource(owner!, command.args.range) }
          break
        }
        case 'storyforge_work_inventory_run_get': {
          const { getMcpInventoryExtractionRun } = await import('./inventory-extraction')
          result = { state: 'available', result: (await getMcpInventoryExtractionRun(owner!, command.args.runId)).summary }
          break
        }
        case 'storyforge_work_knowledge_list': {
          const { listMcpKnowledge } = await import('./knowledge')
          result = { state: 'available', result: await listMcpKnowledge(owner!, command.args) }
          break
        }
        case 'storyforge_work_knowledge_projection_status': {
          const { projectMcpChapterKnowledge } = await import('./knowledge')
          result = { state: 'available', result: (await projectMcpChapterKnowledge(owner!, command.args)).summary }
          break
        }
        case 'storyforge_fact_list': {
          const { listMcpFacts } = await import('./facts')
          result = { state: 'available', result: await listMcpFacts(owner!, command.args) }
          break
        }
        case 'storyforge_work_chapter_organization_status': {
          const { getMcpChapterOrganizationStatus } = await import('./chapter-organization')
          result = { state: 'available', result: await getMcpChapterOrganizationStatus(this.auth, owner!, command.args) }
          break
        }
        case 'storyforge_work_chapter_organization_focus_get': {
          const { readMcpChapterOrganizationFocus } = await import('./chapter-organization')
          result = { state: 'available', result: await readMcpChapterOrganizationFocus(this.auth, owner!, command.args) }
          break
        }
        case 'storyforge_work_chapter_after_status': {
          const { getMcpChapterAfterStatus } = await import('./chapter-after')
          result = { state: 'available', result: await getMcpChapterAfterStatus(owner!, command.args) }
          break
        }
        case 'storyforge_work_chapter_after_settings_get': {
          const { getMcpChapterAfterSettings } = await import('./chapter-after-settings')
          result = { state: 'available', result: getMcpChapterAfterSettings(owner!) }
          break
        }
        case 'storyforge_work_prose_selection_get': {
          const { getMcpSelectionEdit } = await import('./selection-edit')
          result = { state: 'available', result: await getMcpSelectionEdit(owner!, command.args) }
          break
        }
        case 'storyforge_work_prose_task_get': {
          const { getMcpProseTask } = await import('./prose')
          result = { state: 'available', result: await getMcpProseTask(owner!, command.args) }
          break
        }
        case 'storyforge_comic_media_list': {
          const { listMcpComicMedia } = await import('./comic-media')
          result = { state: 'available', result: await listMcpComicMedia(owner!) }
          break
        }
        case 'storyforge_comic_status': {
          const { readMcpComicStatus } = await import('./comic')
          result = { state: 'available', result: await readMcpComicStatus(owner!) }
          break
        }
        case 'storyforge_comic_release_preview': {
          const { previewMcpComicRelease } = await import('./comic')
          result = { state: 'available', result: await previewMcpComicRelease(owner!, command.args) }
          break
        }
        case 'storyforge_comic_task_get': {
          const { readMcpComicTask } = await import('./comic')
          result = { state: 'available', result: await readMcpComicTask(owner!, command.args.runId) }
          break
        }
        case 'storyforge_motion_status': {
          const { readMcpMotionStatus } = await import('./motion')
          result = { state: 'available', result: await readMcpMotionStatus(owner!) }
          break
        }
        case 'storyforge_motion_media_list': {
          const { listMcpMotionMedia } = await import('./motion-media')
          result = { state: 'available', result: await listMcpMotionMedia(owner!, command.args) }
          break
        }
        case 'storyforge_motion_task_get': {
          const { readMcpMotionTask } = await import('./motion')
          result = { state: 'available', result: await readMcpMotionTask(owner!, command.args.runId) }
          break
        }
        case 'storyforge_motion_release_preview': {
          const { previewMcpMotionRelease } = await import('./motion')
          result = { state: 'available', result: await previewMcpMotionRelease(owner!, command.args) }
          break
        }
        case 'storyforge_work_text_replace_targets': {
          const { listMcpTextReplacementTargets } = await import('./author-text')
          result = { state: 'available', result: listMcpTextReplacementTargets(owner!) }
          break
        }
        case 'storyforge_work_text_replace_history': {
          const { listMcpTextReplacementHistory } = await import('./author-text')
          result = { state: 'available', result: await listMcpTextReplacementHistory(owner!, command.args.beforeSnapshotId) }
          break
        }
        case 'storyforge_work_entity_rename_list': {
          const { listMcpEntityRenameTargets } = await import('./entity-rename')
          result = { state: 'available', result: await listMcpEntityRenameTargets(owner!, command.args) }
          break
        }
        case 'storyforge_work_entity_rename_history': {
          const { listMcpEntityRenameHistory } = await import('./entity-rename')
          result = { state: 'available', result: await listMcpEntityRenameHistory(owner!, command.args.beforeSnapshotId) }
          break
        }
        case 'storyforge_device_feedback_list': {
          const { listMcpFeedback } = await import('./feedback')
          result = { state: 'available', result: listMcpFeedback(this.auth) }
          break
        }
        case 'storyforge_device_feedback_get': {
          const { readMcpFeedback } = await import('./feedback')
          result = { state: 'available', result: readMcpFeedback(this.auth, command.args.feedbackId) }
          break
        }
        case 'storyforge_community_publications_list':
        case 'storyforge_community_publication_get':
        case 'storyforge_community_publication_contents':
        case 'storyforge_community_publication_read': {
          const { readMcpCommunityGallery } = await import('./community-gallery')
          result = await readMcpCommunityGallery(this.auth, this.communityGallery, command)
          break
        }
        case 'storyforge_community_work_preview': {
          const { previewMcpCommunityWork } = await import('./community-works')
          result = { state: 'available', result: await previewMcpCommunityWork(this.auth, command.args.selection) }
          break
        }
        case 'storyforge_device_community_works_list': {
          const { listMcpCommunitySubmissions } = await import('./community-works')
          result = { state: 'available', result: await listMcpCommunitySubmissions(this.auth) }
          break
        }
        case 'storyforge_device_community_works_get': {
          const { getMcpCommunitySubmission } = await import('./community-works')
          result = { state: 'available', result: await getMcpCommunitySubmission(this.auth, command.args.submissionId) }
          break
        }
        case 'storyforge_device_cloud_backup_status': {
          const { readMcpDeviceCloudBackupSettings } = await import('./device-cloud-backup')
          result = { state: 'available', result: await readMcpDeviceCloudBackupSettings(this.auth) }
          break
        }
        case 'storyforge_device_cloud_backup_list': {
          const { listMcpAccountCloudBackups } = await import('./device-cloud-backup')
          result = { state: 'available', result: await listMcpAccountCloudBackups(this.auth, command.args.page) }
          break
        }
        case 'storyforge_device_cloud_backup_revisions': {
          const { listMcpAccountCloudBackupRevisions } = await import('./device-cloud-backup')
          result = { state: 'available', result: await listMcpAccountCloudBackupRevisions(this.auth, command.args.backupRef) }
          break
        }
        case 'storyforge_project_cloud_backup_status': {
          const { readMcpCloudBackupStatus } = await import('./cloud-backup')
          result = { state: 'available', result: readMcpCloudBackupStatus(owner!) }
          break
        }
        case 'storyforge_project_cloud_backup_revisions': {
          const { listMcpCloudBackupRevisions } = await import('./cloud-backup')
          result = { state: 'available', result: await listMcpCloudBackupRevisions(owner!, this.auth) }
          break
        }
        case 'storyforge_project_auto_snapshot_status': {
          const { readMcpAutomaticSnapshotStatus } = await import('./snapshots')
          result = { state: 'available', result: await readMcpAutomaticSnapshotStatus(owner!) }
          break
        }
        case 'storyforge_project_snapshot_list': {
          const { listMcpSnapshots } = await import('./snapshots')
          result = { state: 'available', result: await listMcpSnapshots(owner!, command.args.beforeSnapshotId) }
          break
        }
        case 'storyforge_project_snapshot_get': {
          const { readMcpSnapshot } = await import('./snapshots')
          result = { state: 'available', result: (await readMcpSnapshot(owner!, command.args.snapshotId, this.auth.signal)).detail }
          break
        }
        case 'storyforge_document_import_list': {
          const { listMcpDocumentImports } = await import('./document-import')
          result = { state: 'available', result: await listMcpDocumentImports(owner!, command.args.beforeSessionId) }
          break
        }
        case 'storyforge_document_import_get': {
          const { getMcpDocumentImport } = await import('./document-import')
          result = { state: 'available', result: await getMcpDocumentImport(owner!, command.args) }
          break
        }
        case 'storyforge_document_reference_list': {
          const { listMcpDocumentReferences } = await import('./document-import')
          result = { state: 'available', result: await listMcpDocumentReferences(owner!, command.args.afterReferenceId) }
          break
        }
        case 'storyforge_document_reference_analysis_list': {
          const { listMcpReferenceAnalyses } = await import('./reference-analysis')
          result = { state: 'available', result: await listMcpReferenceAnalyses(owner!, command.args) }
          break
        }
        case 'storyforge_document_reference_analysis_get': {
          const { getMcpReferenceAnalysis } = await import('./reference-analysis')
          result = { state: 'available', result: await getMcpReferenceAnalysis(owner!, command.args) }
          break
        }
        case 'storyforge_document_reference_derived_status': {
          const { readMcpReferenceDerivedStatus } = await import('./reference-derived')
          result = { state: 'available', result: await readMcpReferenceDerivedStatus(owner!, command.args) }
          break
        }
        case 'storyforge_work_run_list': {
          const { listMcpWorkRuns } = await import('./runs')
          result = { state: 'available', result: await listMcpWorkRuns(owner!, command.args.beforeRunId) }
          break
        }
        case 'storyforge_work_run_get': {
          const { readMcpWorkRun } = await import('./runs')
          result = { state: 'available', result: await readMcpWorkRun(owner!, command.args.runId) }
          break
        }
        case 'storyforge_work_world_preview': {
          const { previewMcpNovelWorld } = await import('./derivation')
          result = { state: 'available', result: (await previewMcpNovelWorld(owner!, this.auth)).publicPreview }
          break
        }
        case 'storyforge_world_release_list': {
          const { listMcpWorldReleases } = await import('./world-release')
          result = { state: 'available', result: await listMcpWorldReleases(owner!, this.auth, command.args.beforeVersion) }
          break
        }
        case 'storyforge_world_release_describe': {
          const { describeMcpWorldRelease } = await import('./world-release')
          result = { state: 'available', result: await describeMcpWorldRelease(owner!, this.auth, command.args) }
          break
        }
        case 'storyforge_world_release_search': {
          const { searchMcpWorldRelease } = await import('./world-release')
          result = { state: 'available', result: await searchMcpWorldRelease(owner!, this.auth, command.args) }
          break
        }
        case 'storyforge_world_source_list': {
          const { listMcpWorldSources } = await import('./world-sharing')
          result = { state: 'available', result: await listMcpWorldSources(owner!, command.args.afterReceiptId) }
          break
        }
        case 'storyforge_world_revision_list': {
          const { listMcpWorldRevisions } = await import('./world-release')
          result = { state: 'available', result: await listMcpWorldRevisions(owner!, command.args.beforeRevision) }
          break
        }
        case 'storyforge_world_revision_compare': {
          const { compareMcpWorldRevisions } = await import('./world-release')
          result = { state: 'available', result: await compareMcpWorldRevisions(owner!, this.auth, command.args) }
          break
        }
        case 'storyforge_world_revision_preview': {
          const { previewMcpWorldRevision } = await import('./world-release')
          result = { state: 'available', result: await previewMcpWorldRevision(owner!, command.args) }
          break
        }
        case 'storyforge_world_narrative_compile_preview': {
          const { previewMcpNarrativeCompilation } = await import('./narrative-compilation')
          result = { state: 'available', result: await previewMcpNarrativeCompilation(owner!, this.auth, command.args) }
          break
        }
        case 'storyforge_world_narrative_compile_list': {
          const { listMcpNarrativeCompilations } = await import('./narrative-compilation')
          result = { state: 'available', result: await listMcpNarrativeCompilations(owner!, this.auth, command.args.beforeRunId) }
          break
        }
        case 'storyforge_world_narrative_compile_get': {
          const { getMcpNarrativeCompilation } = await import('./narrative-compilation')
          result = { state: 'available', result: await getMcpNarrativeCompilation(owner!, this.auth, command.args.runId) }
          break
        }
        case 'storyforge_attachment_read': result = { state: 'available', result: await this.attachments.read(command.args) }; break
        case 'storyforge_attachment_release': result = { state: 'completed', result: this.attachments.release(command.args.attachmentId) }; break
        default: result = await this.queue(command)
      }
      if (owner) await readAuthorizedWorkspace(this.auth)
      else assertMcpAuthorization(this.auth)
      return result
    } catch (error) {
      return issue(error)
    }
  }

  private async getOperation(id: string): Promise<McpResult> {
    const row = await this.findOperation(id)
    if (row) return this.inspect(row)
    if (this.auth.capability === 'device-usage-maintenance') {
      const { findMcpUsageClear } = await import('./usage-clear')
      const native = await findMcpUsageClear(this.auth, id)
      if (native) return { state: 'committed', operationId: id, result: native }
    }
    throw mcpUnavailable()
  }

  private async findOperationIdByRequest({ toolName, originalRequestKey }: McpToolArguments['storyforge_operation_find']) {
    const isWorkshop = isMcpWorkshopToolName(toolName)
    const workshopCopy = 'storyforge_extension_workflow_copy'
    if (isWorkshop) {
      if (!allowsMcpWorkshopTools(this.auth.capability, this.auth.product)) throw mcpUnavailable()
    } else if (toolName === workshopCopy || !this.receiptActionDefinition(toolName)) {
      throw mcpUnavailable()
    }

    const name = isWorkshop ? workshopCopy : toolName
    const row = await readMcpReceiptByRequest(this.auth.scopeKey, name, originalRequestKey)
    if (!row || (isWorkshop && row.inputHash !== await hashCanonicalValue({ requestKey: originalRequestKey, toolName }))) {
      throw mcpUnavailable()
    }
    return row.id
  }

  private async findOperation(id: string) {
    const row = await readMcpReceiptForStatus(this.auth.scopeKey, id)
    if (!row || !isProjectMcpTool(row.name)) return undefined
    if (row.name === 'storyforge_extension_publication_apply' && row.nativeExtensionOwner === 'work') return undefined
    if (row.name === 'storyforge_workspace_section_open') {
      const { COMMUNITY_SECTION_ID } = await import('./project-sections')
      const retiredInput = { requestKey: row.requestKey, sectionId: COMMUNITY_SECTION_ID }
      if (row.inputHash === await hashCanonicalValue(retiredInput)) return undefined
    }
    return row
  }

  private async readTransitionReceipt(command: Extract<ParsedMcpTool, { name: 'storyforge_operation_get' | 'storyforge_short_novel_expand' }>) {
    const row = command.name === 'storyforge_operation_get' ? await readMcpReceipt(this.auth.scopeKey, command.args.operationId)
      : await readMcpReceiptByRequest(this.auth.scopeKey, command.name, command.args.requestKey)
    if (row?.name !== 'storyforge_short_novel_expand' || row.state === 'awaiting_author') return undefined
    const access = 'short-novel-expansion-receipt'
    await readAuthorizedWorkspace(this.auth, access)
    if (command.name === 'storyforge_short_novel_expand' && row.inputHash !== await hashCanonicalValue(command.args)) {
      return { state: 'conflict', message: 'This request key is already bound to different input.' } as const
    }
    const result = await this.inspect(row)
    await readAuthorizedWorkspace(this.auth, access)
    return result
  }

  private async readWorldWorkTransitionReceipt(
    command: Extract<ParsedMcpTool, { name: 'storyforge_operation_get' | 'storyforge_world_work_select' }>,
  ): Promise<McpResult | undefined> {
    const row = command.name === 'storyforge_operation_get' ? await readMcpReceipt(this.auth.scopeKey, command.args.operationId)
      : await readMcpReceiptByRequest(this.auth.scopeKey, command.name, command.args.requestKey)
    if (row?.name !== 'storyforge_world_work_select' || row.state === 'awaiting_author') return undefined
    const result = await this.inspect(row)
    if (result.state !== 'committed') return undefined
    if (command.name === 'storyforge_world_work_select' && row.inputHash !== await hashCanonicalValue(command.args)) {
      return { state: 'conflict', message: 'This request key is already bound to different input.' }
    }
    assertMcpAuthorization(this.auth)
    return result
  }

  private async inspect(row: McpReceipt): Promise<McpResult> {
    const result = mcpReceiptResult(row)
    if (!supportsMcpReceipt(row)) return result
    if (row.state === 'awaiting_author' && row.actionSchemaHash) {
      const definition = this.receiptActionDefinition(row.name)
      const issue = mcpPendingSchemaIssue(row, definition && await hashCanonicalValue(definition.inputSchema))
      if (issue) return issue
    }
    if (row.nativeFolderPermission && (row.state === 'running' || row.state === 'needs_verification')) {
      if (this.executing.has(row.id)) return result
      const { readMcpFolderPermissionResult } = await import('./folder-snapshot')
      const actual = await readMcpFolderPermissionResult(await readAuthorizedWorkspace(this.auth), this.auth, row.nativeFolderPermission)
      if (actual?.granted) {
        const observed = { state: 'completed' as const, result: actual, message: undefined }
        await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: observed })
        return { ...observed, operationId: row.id }
      }
      return { state: 'needs_verification', operationId: row.id, result: actual,
        message: 'Check the browser permission for the original bound directory before continuing.' }
    }
    const voice = this.voiceActivities.get(row.id)
    if (row.state === 'running' && voice) {
      return { ...result, result: voice.read() }
    }
    const editsNotes = row.name === 'storyforge_work_note_change'
    const changesChapterStatus = row.name === 'storyforge_work_chapter_status_change'
    const changesChapterPerspective = row.name === 'storyforge_work_chapter_perspective_change'
    const changesChapterAfterSettings = row.name === 'storyforge_work_chapter_after_settings_change'
    const acknowledgesSceneSummary = row.name === 'storyforge_work_scene_outline_acknowledge_summary'
    const alignsChapterCoordination = row.name === 'storyforge_work_scene_outline_coordination_apply'
    const completesLongform = row.name === 'storyforge_longform_completion_commit'
    const updatesWorkInfo = row.name === 'storyforge_work_info_update'
    const updatesWorkspaceMetadata = row.name === 'storyforge_workspace_update_metadata'
    const reusesDocumentInProject = row.name === 'storyforge_document_import_apply_to_project'
    const adoptsDocumentCodex = row.name === 'storyforge_document_import_codex_adopt'
    const restoresDocumentOriginal = row.name === 'storyforge_document_import_original_restore'
    const clearsDocument = row.name === 'storyforge_document_import_clear'
    if ((editsNotes || changesChapterStatus || changesChapterPerspective || changesChapterAfterSettings || acknowledgesSceneSummary || alignsChapterCoordination
      || completesLongform || updatesWorkInfo || updatesWorkspaceMetadata || reusesDocumentInProject || adoptsDocumentCodex
      || restoresDocumentOriginal || clearsDocument)
      && ['running', 'needs_verification', 'failed'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      await readAuthorizedWorkspace(this.auth)
      const { recoverMcpWorkEdit } = await import('./work-edit-receipts')
      const edit = await recoverMcpWorkEdit(this.auth, row.id)
      if (edit && ((editsNotes && 'note' in edit)
        || (changesChapterStatus && edit.change === 'set-chapter-status')
        || (changesChapterPerspective && edit.change === 'set-chapter-perspective')
        || (changesChapterAfterSettings && edit.change === 'set-chapter-after-settings')
        || (acknowledgesSceneSummary && edit.change === 'acknowledge-scene-summary')
        || (alignsChapterCoordination && edit.change === 'align-outline-and-beats')
        || (completesLongform && edit.change === 'complete-longform')
        || (updatesWorkInfo && edit.change === 'set-work-info')
        || (updatesWorkspaceMetadata && edit.change === 'set-workspace-metadata')
        || (reusesDocumentInProject && edit.change === 'reuse-document-in-project')
        || (adoptsDocumentCodex && edit.change === 'adopt-document-codex')
        || (restoresDocumentOriginal && edit.change === 'restore-document-original')
        || (clearsDocument && edit.change === 'clear-document-import'))) {
        const committed = { state: 'committed' as const, result: edit, message: undefined }
        await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state, patch: committed })
        return { ...committed, operationId: row.id }
      }
    }
    if (row.name === 'storyforge_document_import_apply_to_reference' && !this.executing.has(row.id) &&
      ['running', 'needs_verification', 'failed'].includes(row.state)) {
      const { recoverMcpDocumentReferenceReuse } = await import('./document-reuse')
      const actual = await recoverMcpDocumentReferenceReuse(await readAuthorizedWorkspace(this.auth), this.auth, row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if ((row.name === 'storyforge_work_editor_history' || row.name === 'storyforge_work_editor_replace_selection'
      || row.name === 'storyforge_work_editor_format' || row.name === 'storyforge_work_editor_insert_text')
      && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      if (row.nativeEditorHistory) {
        const { recoverMcpLiveChapterEdit } = await import('./live-chapter-editor')
        const actual = await recoverMcpLiveChapterEdit(this.auth, await readAuthorizedWorkspace(this.auth), row.nativeEditorHistory)
        if (actual) {
          const state = row.nativeEditorHistory.savedEditorResult ? 'completed' : 'committed'
          await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state,
            patch: { state, result: actual, message: undefined } })
          return { state, operationId: row.id, result: actual }
        }
      }
      return { ...result, state: 'needs_verification', message: 'The native chapter save has not been verified for this operation.' }
    }
    if (row.name === 'storyforge_work_editor_position_change' && row.state === 'running' && !this.executing.has(row.id)) {
      return { ...result, state: 'needs_verification', message: 'Read the current native chapter selection before retrying.' }
    }
    if (row.name === 'storyforge_world_map_view_change' && row.state === 'running' && !this.executing.has(row.id)) {
      return { ...result, state: 'needs_verification', message: 'Read the current map view before retrying the original action.' }
    }
    if (row.name === 'storyforge_device_update_control' && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      const { readMcpClientUpdateReceipt } = await import('./client-update')
      const native = await readMcpClientUpdateReceipt(this.auth, this.updateBrowserToken, row.id).catch(() => undefined)
      assertMcpAuthorization(this.auth)
      if (native && native.state !== 'needs_verification') {
        await updateMcpReceipt({ scopeKey: this.auth.scopeKey, id: row.id, expectedState: row.state,
          patch: { state: native.state, result: native.result, message: native.message } })
      }
      return native ?? { state: 'needs_verification', operationId: row.id, message: 'No native receipt could confirm the original update operation.' }
    }
    if (row.name === 'storyforge_device_usage_clear' && row.state !== 'awaiting_author' && row.state !== 'cancelled') {
      if (this.executing.has(row.id)) return result
      const { findMcpUsageClear } = await import('./usage-clear')
      const native = await findMcpUsageClear(this.auth, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
      if (row.state === 'committed' || row.state === 'running') {
        return { state: 'needs_verification', operationId: row.id, message: 'No native usage clear receipt is available.' }
      }
      return result
    }
    if (row.nativeFeedback) {
      if (this.executing.has(row.id)) return result
      const { inspectMcpFeedbackReceipt } = await import('./feedback')
      return inspectMcpFeedbackReceipt(this.auth, row.id)
    }
    if (row.nativeCommunityReceipt) {
      const { assertMcpCommunityReceiptAccount, recoverMcpCommunityReceipt } = await import('./community-works')
      await assertMcpCommunityReceiptAccount(this.auth, row.nativeCommunityReceipt)
      if (this.executing.has(row.id) || !['running', 'needs_verification'].includes(row.state)) return result
      const actual = await recoverMcpCommunityReceipt(this.auth, row.nativeCommunityReceipt).catch(() => undefined)
      await assertMcpCommunityReceiptAccount(this.auth, row.nativeCommunityReceipt)
      if (!actual) return { state: 'needs_verification', operationId: row.id, message: 'Check the original community result in StoryForge.' }
      const recovered = await updateMcpReceipt({ scopeKey: this.auth.scopeKey, id: row.id, expectedState: row.state,
        patch: { state: 'committed', result: actual, message: undefined } })
      return recovered ? mcpReceiptResult(recovered) : result
    }
    if ((row.name === 'storyforge_work_outline_chunked_start' || row.name === 'storyforge_work_outline_chunked_change')
      && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      if (row.state === 'running') {
        const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (persisted && persisted.state !== 'running') return this.inspect(persisted)
      }
      const { recoverMcpChunkedOutline } = await import('./outline-chunked')
      const actual = await recoverMcpChunkedOutline(await readAuthorizedWorkspace(this.auth), row.id)
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, operationId: row.id }
      if (row.state === 'needs_verification') return result
    }
    if (row.name === 'storyforge_work_chapter_open' && row.nativeChapterOpening && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      if (row.state === 'running') {
        const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (persisted && persisted.state !== 'running') return this.inspect(persisted)
      }
      const { isMcpChapterEditorMounted, readMcpChapterOpening } = await import('./chapter-opening')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpChapterOpening(owner, row.nativeChapterOpening)
      await assertWorkspaceCommitAuthority(this.auth)
      if (!actual) return { state: 'needs_verification', operationId: row.id, message: 'Verify the original chapter before repeating the opening.' }
      const editorOpened = row.nativeChapterOpening.openEditor && this.isNativeViewOpen(actual.path)
        && isMcpChapterEditorMounted(owner, actual.chapter.chapterId)
      const state = row.nativeChapterOpening.openEditor && !editorOpened ? 'needs_verification' : actual.created ? 'committed' : 'completed'
      const readback = { ...actual, editorOpened }
      if (state !== 'needs_verification') await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
        patch: { state, message: undefined, result: readback } })
      return { state, operationId: row.id, result: readback }
    }
    const sceneBatchStart = row.name === 'storyforge_work_scene_outline_batch_start'
    if ((sceneBatchStart || row.name === 'storyforge_work_scene_outline_batch_change') && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      if (row.state === 'running') {
        const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (persisted && persisted.state !== 'running') return this.inspect(persisted)
      }
      const { recoverMcpSceneOutlineBatch } = await import('./scene-outline-batch')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = sceneBatchStart || row.nativeRunId
        ? await recoverMcpSceneOutlineBatch(owner, row.id, sceneBatchStart ? undefined : row.nativeRunId) : undefined
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, operationId: row.id, message: actual.message ?? row.message }
      if (row.state === 'needs_verification') return result
    }
    const outlineStart = row.name === 'storyforge_work_outline_generation_start'
    if ((outlineStart || row.name === 'storyforge_work_outline_generation_change') && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      if (row.state === 'running') {
        const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (persisted && persisted.state !== 'running') return this.inspect(persisted)
      }
      const { recoverMcpOutlineGeneration } = await import('./outline-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = outlineStart || row.nativeRunId
        ? await recoverMcpOutlineGeneration(owner, row.id, outlineStart ? undefined : row.nativeRunId) : undefined
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, operationId: row.id, message: actual.message ?? row.message }
      if (row.state === 'needs_verification') return result
    }
    if (row.nativeOutlineBatch && ['running', 'needs_verification'].includes(row.state)) {
      const executing = this.executing.has(row.id)
      if (!executing && row.state === 'running') {
        const current = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (current && current.state !== 'running') return this.inspect(current)
      }
      const { recoverMcpOutlineBatch } = await import('./outline-batch')
      const actual = await recoverMcpOutlineBatch(await readAuthorizedWorkspace(this.auth), row.id, row.nativeOutlineBatch, executing)
      if (actual) return { ...actual, message: actual.message ?? row.message, operationId: row.id }
      if (row.state === 'running' && executing) return { ...result, result: { batchGroupId: row.nativeOutlineBatch.batchGroupId } }
      if (row.state === 'needs_verification') return result
    }
    if (row.nativeLongformCandidate && row.nativeRunId && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      const { recoverMcpLongformCandidateOperation } = await import('./longform-candidates')
      const ref = row.nativeLongformCandidate
      const actual = await recoverMcpLongformCandidateOperation(await readAuthorizedWorkspace(this.auth), { runId: row.nativeRunId,
        candidateEventId: ref.eventId, worldGroupId: ref.worldGroupId }, row.id, ref.change)
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.nativeConversationGroupId !== undefined && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      const { recoverMcpLongformConversationOperation } = await import('./longform-conversation')
      const actual = await recoverMcpLongformConversationOperation(await readAuthorizedWorkspace(this.auth), row.nativeConversationGroupId, row.id, row.nativeRunId)
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, state: actual.state === 'running' ? 'needs_verification' : actual.state, operationId: row.id }
    }
    if (row.name === 'storyforge_extension_tool_start' && row.nativeExtensionOwner && row.state !== 'awaiting_author') {
      if (this.executing.has(row.id)) return result
      const { recoverMcpExtensionToolOperation } = await import('./workshop-tools')
      const actual = await recoverMcpExtensionToolOperation(this.auth, row.nativeExtensionOwner, row.id)
      if (actual) return { ...actual, operationId: row.id }
      if (row.state === 'running') return { state: 'needs_verification', operationId: row.id, message: 'No verified Workshop tool run was found.' }
      return result
    }
    if (row.name === 'storyforge_extension_publication_apply' && row.nativeExtensionOwner === 'world' && row.state !== 'awaiting_author') {
      const { readMcpExtensionPublicationReceipt } = await import('./workshop-publication')
      const actual = await readMcpExtensionPublicationReceipt(this.auth, row.id)
      if (actual) return { state: actual.changed ? 'committed' : 'completed', operationId: row.id, result: actual }
      if (row.state === 'running' && !this.executing.has(row.id)) {
        return { state: 'needs_verification', operationId: row.id, message: 'No committed Workshop contribution was found.' }
      }
      return result
    }
    if (row.nativeExtensionOwner && (row.name === 'storyforge_extension_ai_start' || row.name === 'storyforge_extension_ai_change')
      && row.state !== 'awaiting_author') {
      const { recoverMcpExtensionAiOperation } = await import('./workshop-ai')
      const actual = await recoverMcpExtensionAiOperation(this.auth, row.nativeExtensionOwner, row.id)
      if (actual) return { ...actual, operationId: row.id }
      if (row.state === 'running' && !this.executing.has(row.id)) {
        return { state: 'needs_verification', operationId: row.id, message: 'No committed Workshop task operation was found.' }
      }
      return result
    }
    if (row.name === 'storyforge_workshop_safe_mode' && ['running', 'completed', 'needs_verification'].includes(row.state)) {
      const actual = readMcpWorkshopSafeModeReceipt(row.id)
      if (actual) return { ...actual, operationId: row.id }
      if (this.executing.has(row.id)) return result
      return { state: 'not_available', operationId: row.id, message: 'Check this safe mode operation in the original StoryForge tab.' }
    }
    if (row.nativeExtensionWorkflow && ['running', 'needs_verification', 'failed', 'not_available', 'conflict'].includes(row.state)
      && !this.executing.has(row.id)) {
      const { readMcpWorkshopWorkflowReceipt } = await import('./workshop-workflows')
      const actual = await readMcpWorkshopWorkflowReceipt(this.auth, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      if (row.state === 'running') {
        return { state: 'needs_verification', operationId: row.id, message: 'No committed native Workshop workflow was found.' }
      }
    }
    if (row.nativeExtensionOwner && ['running', 'needs_verification', 'failed', 'not_available'].includes(row.state)
      && !this.executing.has(row.id)) {
      const { readMcpExtensionChangeReceipt } = await import('./workshop-scope')
      const actual = await readMcpExtensionChangeReceipt(this.auth, row.nativeExtensionOwner, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      if (row.state === 'running') {
        return { state: 'needs_verification', operationId: row.id, message: 'No committed native plugin operation was found.' }
      }
    }
    if (row.nativeWorkshopInstall && ['running', 'needs_verification', 'conflict'].includes(row.state) && !this.executing.has(row.id)) {
      const { readMcpWorkshopInstallation } = await import('./workshop')
      const actual = await readMcpWorkshopInstallation(this.auth, row.nativeWorkshopInstall)
      if (row.state === 'conflict') return { ...result, result: actual }
      return actual.missing.length
        ? { state: 'needs_verification', operationId: row.id, result: actual, message: 'Check the installed and missing Workshop packages before retrying.' }
        : { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeWorkshopRemoval && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { readMcpWorkshopRemoval } = await import('./workshop')
      const actual = await readMcpWorkshopRemoval(this.auth, row.nativeWorkshopRemoval)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      return { state: 'needs_verification', operationId: row.id, message: 'The original Workshop package is still installed.' }
    }
    if (['running', 'needs_verification'].includes(row.state)
      && (row.name === 'storyforge_longform_book_start' && row.nativeLongformDraftIntent
        || row.nativeRunId && (row.name === 'storyforge_longform_book_continue'
          || row.name === 'storyforge_longform_book_adopt' || row.name === 'storyforge_longform_book_control'))) {
      const inFlight = this.executing.has(row.id)
      if (inFlight && (row.name === 'storyforge_longform_book_control' || row.name === 'storyforge_longform_book_adopt')) return result
      const native = await import('./longform-book')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = row.name === 'storyforge_longform_book_start' && row.nativeLongformDraftIntent
        ? await native.recoverMcpLongformBookStart(owner, row.nativeLongformDraftIntent, row.id, row.nativeRunId)
        : await native.recoverMcpLongformBookOperation(owner, row.nativeRunId!, row.id)
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, operationId: row.id,
        state: row.state === 'running' && actual.state === 'completed' && inFlight ? 'running' : actual.state }
      if (inFlight) return result
      const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
      if (persisted && persisted.state !== row.state) return mcpReceiptResult(persisted)
    }
    if ((row.name === 'storyforge_longform_draft_start' || row.name === 'storyforge_longform_draft_continue')
      && ['running', 'needs_verification'].includes(row.state) && (row.nativeRunId || row.nativeLongformDraftIntent)) {
      const native = await import('./longform-draft')
      const owner = await readAuthorizedWorkspace(this.auth)
      let actual: McpResult | undefined
      if (row.nativeRunId && row.name === 'storyforge_longform_draft_continue') {
        actual = await native.recoverMcpLongformDraftContinuation(owner, row.nativeRunId, row.id)
      } else if (row.nativeLongformDraftIntent) {
        actual = await native.recoverMcpLongformDraftStart(owner, row.nativeLongformDraftIntent, row.id, row.nativeRunId)
      }
      if (actual) return { ...actual, operationId: row.id,
        state: row.state === 'running' && actual.state === 'completed' && this.executing.has(row.id) ? 'running' : actual.state }
    }
    if (row.nativeRunId && (row.name === 'storyforge_longform_draft_adopt' || row.name === 'storyforge_longform_draft_control')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpLongformDraftDecision } = await import('./longform-draft')
      const actual = await recoverMcpLongformDraftDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_workspace_delete' && row.state !== 'awaiting_author') {
      if (row.state === 'running' && this.executing.has(row.id)) return result
      const { findMcpWorkspaceDeletion } = await import('./workspace-deletion')
      const actual = await findMcpWorkspaceDeletion(this.auth, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      if (row.state === 'committed' || row.state === 'running') {
        return { state: 'needs_verification', operationId: row.id, message: 'No native deletion receipt is available.' }
      }
      return result
    }
    if (row.name === 'storyforge_project_folder_missing_chapters_delete' && row.nativeFolderChapterDeletion) {
      if (this.executing.has(row.id)) return result
      await readAuthorizedWorkspace(this.auth)
      const { readMcpFolderChapterDeletion } = await import('./folder-chapter-deletion')
      const originalId = row.nativeFolderChapterDeletion.originalOperationId
      if (row.state === 'conflict' && originalId !== row.id) return result
      const actual = await readMcpFolderChapterDeletion(this.auth, originalId, row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_library_open' && row.nativeLibraryOpen && row.state !== 'awaiting_author') {
      if (row.state === 'running' && this.executing.has(row.id)) return result
      const { recoverMcpLibraryOpen } = await import('./library')
      const actual = await recoverMcpLibraryOpen(this.auth, row.id)
      if (actual) return { ...actual, operationId: row.id, ...(!actual.result.viewOpened && {
        message: 'StoryForge saved the selection. The requested view still needs confirmation.',
      }) }
      if (['running', 'committed', 'completed'].includes(row.state)) {
        return { state: 'needs_verification', operationId: row.id, message: 'No native library selection receipt is available.' }
      }
      return result
    }
    if (row.name === 'storyforge_world_work_select' && row.state !== 'awaiting_author') {
      const { readMcpWorldWorkSelection } = await import('./world-works')
      const actual = await readMcpWorldWorkSelection(this.auth, row.id, true)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      if (row.state === 'committed' || row.state === 'running' && !this.executing.has(row.id)) {
        return { state: 'needs_verification', operationId: row.id, message: 'No native world work selection receipt is available.' }
      }
      return result
    }
    if (row.name === 'storyforge_world_map_paint_generate' && row.state === 'needs_verification' && row.result) return result
    if (row.state === 'candidate_ready' && (row.name === 'storyforge_world_map_paint_generate' || row.name === 'storyforge_world_map_paint_import')
      && !this.atlasPaintCandidates?.has(row.id)) {
      return { state: 'not_available', operationId: row.id, message: 'The authoring session’s map art candidate is unavailable.' }
    }
    if (row.name === 'storyforge_work_style_calibration_start' && row.state === 'candidate_ready' && !this.styleCalibrationDrafts?.has(row.id)) {
      return { state: 'not_available', operationId: row.id, message: 'The calibration draft is available only in its original authoring session.' }
    }
    if (row.state === 'awaiting_author') {
      const pending = this.pending.get(row.id)
      const file = pending?.file
      if (file) result.result = file.kind === 'adaptation-original'
        ? { characters: file.preview.characters, sha256: file.digest, size: file.byteSize }
        : { ...file.preview, sha256: file.digest, size: file.byteSize }
      if (pending?.folderRestore) result.result = { ...pending.folderRestore.preview, sourceSha256: pending.folderRestore.selected.sourceSha256 }
      if (row.createdAt + APPROVAL_TIME_MS <= Date.now()) {
        return { ...result, state: 'cancelled', message: 'The author confirmation has expired.' }
      }
      return result
    }
    if (row.name === 'storyforge_workspace_create_adaptation_from_original'
      && ['running', 'needs_verification', 'failed', 'conflict'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      const { recoverMcpImportedAdaptation } = await import('./imported-adaptation')
      return await recoverMcpImportedAdaptation(this.auth, row) ?? result
    }
    const attachment = (result.result as { attachment?: { id: string } } | undefined)?.attachment
    if (attachment && !this.attachments.has(attachment.id)) {
      return { state: 'not_available', operationId: row.id, message: 'The attachment is no longer available to this connection.' }
    }
    if (row.name === 'storyforge_device_prompt_asset_change' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpPromptAssetChange } = await import('./prompt-assets')
      const native = await recoverMcpPromptAssetChange(this.auth, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_device_workflow_change' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpPromptWorkflowChange } = await import('./prompt-workflows')
      const native = await recoverMcpPromptWorkflowChange(this.auth, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if ((row.name === 'storyforge_work_cover_upload' || row.name === 'storyforge_work_cover_remove') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpWorkCoverChange } = await import('./work-cover')
      const native = await recoverMcpWorkCoverChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_work_cover_image_adopt' && row.nativeCoverAdoption &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCoverImageAdoption } = await import('./work-cover-image')
      const { draftId, operationKey } = row.nativeCoverAdoption
      const native = await recoverMcpCoverImageAdoption(await readAuthorizedWorkspace(this.auth), draftId, operationKey)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_short_novel_expand' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpShortNovelExpansion } = await import('./short-novel-expansion')
      const actual = await recoverMcpShortNovelExpansion(await readAuthorizedWorkspace(this.auth, 'short-novel-expansion-receipt'), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeRunId && (row.name === 'storyforge_work_cover_image_generate' || row.name === 'storyforge_work_cover_image_recover') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { mcpCoverImageRunResult } = await import('./work-cover-image')
      return { ...await mcpCoverImageRunResult(await readAuthorizedWorkspace(this.auth), row.nativeRunId), operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_work_style_start' || row.name === 'storyforge_work_style_control') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { readMcpStyleRun } = await import('./style-learning')
      const native = await readMcpStyleRun(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      const decision = row.nativeStyleDecision
      const settled = decision && native.decision === decision.kind &&
        (decision.kind === 'abandon' || decision.candidateHash === native.candidateHash)
      const state = row.name === 'storyforge_work_style_start' && native.candidateHash ? 'candidate_ready'
        : settled ? (native.decision === 'adopt' ? 'committed' : 'completed') : 'needs_verification'
      return { state, operationId: row.id, result: native }
    }
    if ((row.name === 'storyforge_work_style_profile_change' || row.name === 'storyforge_work_style_calibration_save') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpStyleProfileChange } = await import('./style-profile')
      const native = await recoverMcpStyleProfileChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRunId && row.nativeReferenceDerivedOperation &&
      (row.name === 'storyforge_document_reference_derived_start' || row.name === 'storyforge_document_reference_derived_decide') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpReferenceDerived } = await import('./reference-derived')
      return { ...await recoverMcpReferenceDerived(await readAuthorizedWorkspace(this.auth), row.nativeReferenceDerivedOperation, row.nativeRunId, row.id), operationId: row.id }
    }
    if (row.name === 'storyforge_document_reference_analysis_activate' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpReferenceActivation } = await import('./reference-analysis')
      const native = await recoverMcpReferenceActivation(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_document_reference_analysis_prepare' && row.nativeReferenceId && row.nativeSourceSha256 &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpReferenceSource } = await import('./reference-analysis')
      const native = await recoverMcpReferenceSource(await readAuthorizedWorkspace(this.auth), row.nativeReferenceId, row.id, row.nativeSourceSha256)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_document_reference_analysis_resume' && row.nativeReferenceId && row.nativeRunId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const owner = await readAuthorizedWorkspace(this.auth)
      if (row.nativeReferenceAnalysisResult) return { ...row.nativeReferenceAnalysisResult, operationId: row.id }
      const { getMcpReferenceAnalysis } = await import('./reference-analysis')
      const native = await getMcpReferenceAnalysis(owner, { referenceId: row.nativeReferenceId, runId: row.nativeRunId })
      return { state: 'needs_verification', operationId: row.id, result: native,
        message: 'The operation receipt was interrupted. Inspect the saved native analysis before continuing.' }
    }
    if (row.name === 'storyforge_short_novel_candidate_generate' && row.nativeRunId
      && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !this.executing.has(row.id)) {
      const { readMcpShortNovelGeneration } = await import('./short-novel')
      const native = await readMcpShortNovelGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.name === 'storyforge_worldview_field_generate' && row.nativeRunId
      && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !this.executing.has(row.id)) {
      const { getMcpWorldviewCandidate } = await import('./worldview')
      const current = await getMcpWorldviewCandidate(await readAuthorizedWorkspace(this.auth), row.nativeRunId).catch(() => undefined)
      if (current) return {
        state: current.status.candidateHash ? 'candidate_ready' : current.status.runState === 'cancelled' ? 'cancelled' : 'needs_verification',
        result: current.status, operationId: row.id,
      }
    }
    if (row.name === 'storyforge_work_scene_outline_generate' && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpSceneGeneration } = await import('./scene-generation')
      const native = await recoverMcpSceneGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.name === 'storyforge_screenplay_generate' && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpScreenplayGeneration } = await import('./screenplay')
      const native = await recoverMcpScreenplayGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_location_extraction_generate' || row.name === 'storyforge_location_extraction_resume'
      || row.name === 'storyforge_location_extraction_decide' || row.name === 'storyforge_location_extraction_end')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpLocationExtraction } = await import('./location-extraction')
      const result = await recoverMcpLocationExtraction(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_character_create' || row.name === 'storyforge_character_update' || row.name === 'storyforge_character_remove') {
      const { recoverMcpCharacterChange } = await import('./characters')
      const result = await recoverMcpCharacterChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_document_reference_edit' || row.name === 'storyforge_document_reference_remove'
      || row.name === 'storyforge_document_reference_analysis_discard') {
      const { recoverMcpReferenceRecord } = await import('./reference-records')
      const result = await recoverMcpReferenceRecord(await readAuthorizedWorkspace(this.auth), row.id,
        row.name === 'storyforge_document_reference_edit' ? 'edit' : 'remove')
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_character_lifecycle_generate' || row.name === 'storyforge_character_lifecycle_decide') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCharacterLifecycleRun } = await import('./character-lifecycle')
      const actual = await recoverMcpCharacterLifecycleRun(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.nativeCharacterLifecycleDecision)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_character_supplement_start' || row.name === 'storyforge_character_supplement_change')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./character-supplement')
      const owner = await readAuthorizedWorkspace(this.auth)
      const result = await (row.name === 'storyforge_character_supplement_start'
        ? native.recoverMcpCharacterSupplementStart(owner, row.nativeRunId)
        : native.recoverMcpCharacterSupplementDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_work_storyline_progress_start' || row.name === 'storyforge_work_storyline_progress_change')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./storyline-progress')
      const owner = await readAuthorizedWorkspace(this.auth)
      const result = await (row.name === 'storyforge_work_storyline_progress_start'
        ? native.recoverMcpStorylineProgressStart(owner, row.nativeRunId)
        : native.recoverMcpStorylineProgressDecision(owner, this.auth, row.nativeRunId, row.id)).catch(() => undefined)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_character_generation_start' || row.name === 'storyforge_character_generation_change')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./character-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const result = await (row.name === 'storyforge_character_generation_start'
        ? native.recoverMcpCharacterGenerationStart(owner, row.nativeRunId)
        : native.recoverMcpCharacterGenerationDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_character_driven_change' || row.name === 'storyforge_work_character_driven_remove'
      || row.name === 'storyforge_work_character_driven_adopt_volumes') {
      const { recoverMcpCharacterDrivenChange } = await import('./character-driven')
      const result = await recoverMcpCharacterDrivenChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_work_character_driven_run_start' || row.name === 'storyforge_work_character_driven_run_change')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./character-driven-run')
      const owner = await readAuthorizedWorkspace(this.auth)
      const result = await (row.name === 'storyforge_work_character_driven_run_start'
        ? native.recoverMcpCharacterDrivenStart(owner, row.nativeRunId)
        : native.recoverMcpCharacterDrivenDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_work_character_revision_start' || row.name === 'storyforge_work_character_revision_change')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./character-revision-run')
      const owner = await readAuthorizedWorkspace(this.auth)
      const result = await (row.name === 'storyforge_work_character_revision_start'
        ? native.recoverMcpCharacterRevisionStart(owner, row.nativeRunId)
        : native.recoverMcpCharacterRevisionDecision(owner, row.nativeRunId, row.id)).catch(() => undefined)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_character_lifecycle_revise' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCharacterLifecycleRevision } = await import('./character-lifecycle')
      const actual = await recoverMcpCharacterLifecycleRevision(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_character_relation_create' || row.name === 'storyforge_character_relation_update' || row.name === 'storyforge_character_relation_remove') {
      const { recoverMcpRelationChange } = await import('./character-relations')
      const result = await recoverMcpRelationChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_character_relation_extract_start' || row.name === 'storyforge_character_relation_extract_change')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpRelationExtraction } = await import('./character-relation-extract')
      const operation = row.name === 'storyforge_character_relation_extract_change' ? row.nativeCharacterRelationResumeOperationId ?? row.id : undefined
      const result = await recoverMcpRelationExtraction(await readAuthorizedWorkspace(this.auth), row.nativeRunId, operation).catch(() => undefined)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_story_arc_create' || row.name === 'storyforge_story_arc_update' || row.name === 'storyforge_story_arc_stage_edit' || row.name === 'storyforge_story_arc_remove') {
      const { recoverMcpStoryArcChange } = await import('./story-arcs')
      const result = await recoverMcpStoryArcChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_node_flow_create' || row.name === 'storyforge_node_flow_edit' || row.name === 'storyforge_node_flow_remove'
      || row.name === 'storyforge_node_legacy_workflow_copy') {
      const { recoverMcpNodeFlowChange } = await import('./node-flows')
      const result = await recoverMcpNodeFlowChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if ((row.name === 'storyforge_node_run_start' || row.name === 'storyforge_node_run_model_start' || row.name === 'storyforge_node_run_resume')
      && !this.executing.has(row.id)) {
      const { recoverMcpLocalNodeRun } = await import('./node-runs')
      const result = await recoverMcpLocalNodeRun(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_node_run_recover') {
      const { recoverMcpNodeRecoveryReceipt } = await import('./node-runs')
      const result = await recoverMcpNodeRecoveryReceipt(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_node_run_control' && row.nativeNodeRunControl && ['running', 'needs_verification'].includes(row.state)
      && !this.executing.has(row.id)) {
      const { readMcpNodeRunStopReceipt } = await import('./node-run-control')
      const actual = await readMcpNodeRunStopReceipt(await readAuthorizedWorkspace(this.auth), row.nativeNodeRunControl, row.id)
      if (actual) {
        await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: { state: 'committed', result: actual, message: undefined } })
        return { state: 'committed', result: actual, operationId: row.id }
      }
      return { ...result, state: 'needs_verification', operationId: row.id, message: 'The original stop receipt has not been verified.' }
    }
    if (row.name === 'storyforge_node_candidate_revise' || row.name === 'storyforge_node_candidate_decide') {
      const { recoverMcpNodeCandidateChange } = await import('./node-candidates')
      const recoverOrganization = row.name === 'storyforge_node_candidate_decide' && !this.executing.has(row.id)
      const result = await recoverMcpNodeCandidateChange(await readAuthorizedWorkspace(this.auth), row.id, recoverOrganization)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_history_text_save' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpHistoryTextSave } = await import('./history-text')
      const actual = await recoverMcpHistoryTextSave(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if ((isWorldOriginRunName(row.name, 'start') || isWorldOriginRunName(row.name, 'change')) && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpWorldOriginRun } = await import('./world-origin-runs')
      const change = row.nativeWorldOriginRunChange ?? row.nativeHistoryRunChange ?? row.nativeHistoryTextRunChange
      const actual = await recoverMcpWorldOriginRun(await readAuthorizedWorkspace(this.auth), worldOriginRunKind(row.name), row.nativeRunId, row.id, change)
      if (actual) {
        if (change?.action === 'stop') {
          await assertWorkspaceCommitAuthority(this.auth)
          await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
            patch: { state: actual.state, result: actual.result, message: actual.message } })
        }
        return { ...actual, operationId: row.id }
      }
    }
    if ((row.name === 'storyforge_history_analysis_start' || row.name === 'storyforge_history_analysis_control') && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpHistoryAnalysis } = await import('./history-analysis')
      const actual = await recoverMcpHistoryAnalysis(await readAuthorizedWorkspace(this.auth), row.nativeRunId,
        row.name === 'storyforge_history_analysis_control' ? row.id : undefined)
      return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_history_drafts_change' && row.nativeHistoryDraftGroupId !== undefined
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpHistoryDraftChange } = await import('./history-drafts')
      const actual = await recoverMcpHistoryDraftChange(await readAuthorizedWorkspace(this.auth), row.id, row.nativeHistoryDraftGroupId)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_history_create' || row.name === 'storyforge_history_edit' || row.name === 'storyforge_history_remove') {
      const { recoverMcpHistoryChange } = await import('./history')
      const result = await recoverMcpHistoryChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_foreshadow_write') {
      const { recoverMcpForeshadowWrite } = await import('./foreshadow')
      const result = await recoverMcpForeshadowWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_story_timeline_write') {
      const { recoverMcpStoryTimelineChange } = await import('./story-timeline')
      const result = await recoverMcpStoryTimelineChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_cultivation_progress_remove') {
      const { recoverMcpCultivationProgressRemove } = await import('./cultivation-progress')
      const result = await recoverMcpCultivationProgressRemove(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_cultivation_progress_context') {
      const { recoverMcpCultivationProgressContext } = await import('./cultivation-progress')
      const result = await recoverMcpCultivationProgressContext(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_work_cultivation_progress_generate' || row.name === 'storyforge_work_cultivation_progress_decide' || row.name === 'storyforge_work_cultivation_progress_abandon')) {
      const { recoverMcpCultivationProgress } = await import('./cultivation-progress')
      const action = row.name === 'storyforge_work_cultivation_progress_generate' ? 'generate' : row.nativeCultivationProgressDecision
      if (action) return { ...await recoverMcpCultivationProgress(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action, row.id), operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_work_story_timeline_generate' || row.name === 'storyforge_work_story_timeline_resume' ||
        row.name === 'storyforge_work_story_timeline_adopt' || row.name === 'storyforge_work_story_timeline_abandon')) {
      const { recoverMcpStoryTimelineExtraction } = await import('./story-timeline-extraction')
      const action = row.name === 'storyforge_work_story_timeline_adopt' ? 'adopt'
        : row.name === 'storyforge_work_story_timeline_abandon' ? 'abandon' : 'extract'
      return { ...await recoverMcpStoryTimelineExtraction(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action,
        row.nativeTimelineSelection, row.id), operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)
      && (row.name === 'storyforge_work_foreshadow_generate' || row.name === 'storyforge_work_foreshadow_candidate_decide' || row.name === 'storyforge_work_foreshadow_abandon')) {
      const { recoverMcpForeshadowSuggestion } = await import('./foreshadow-suggestions')
      const action = row.name === 'storyforge_work_foreshadow_generate' ? 'generate' : row.nativeForeshadowDecision
      if (action) return { ...await recoverMcpForeshadowSuggestion(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action, row.id), operationId: row.id }
    }
    if (row.name === 'storyforge_world_map_manual_change' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpWorldMapManual } = await import('./world-map-manual')
      const result = await recoverMcpWorldMapManual(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification', 'failed'].includes(row.state)
      && !this.executing.has(row.id)) {
      if (row.name === 'storyforge_world_structure_generation_start') {
        const { recoverMcpWorldGroupGenerationStart } = await import('./world-group-generation')
        const outcome = await recoverMcpWorldGroupGenerationStart(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
        return { ...outcome, operationId: row.id }
      }
      if (row.name === 'storyforge_world_structure_generation_change') {
        const { recoverMcpWorldGroupGenerationDecision } = await import('./world-group-generation')
        const outcome = await recoverMcpWorldGroupGenerationDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
        if (outcome) return { ...outcome, operationId: row.id }
      }
    }
    if (row.name === 'storyforge_world_structure_change') {
      const { recoverMcpWorldStructure } = await import('./world-structure')
      const result = await recoverMcpWorldStructure(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_world_power_change' || row.name === 'storyforge_world_power_remove') {
      const { recoverMcpPowerManual } = await import('./power-manual')
      const result = await recoverMcpPowerManual(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_world_rules_change' || row.name === 'storyforge_world_rules_remove' || row.name === 'storyforge_world_rules_draft_retry') {
      const { recoverMcpWorldRulesChange } = await import('./world-rules')
      const result = await recoverMcpWorldRulesChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_location_write') {
      const { recoverMcpLocationChange } = await import('./locations')
      const result = await recoverMcpLocationChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_geography_concept_generate' && row.nativeGeographyConcept && !this.executing.has(row.id)
      && ['running', 'needs_verification', 'failed'].includes(row.state)) {
      const { recoverMcpGeographyConcept } = await import('./geography-preview')
      const actual = await recoverMcpGeographyConcept(await readAuthorizedWorkspace(this.auth), this.auth, row.id, row.nativeGeographyConcept)
        .catch(() => undefined)
      if (actual) return { state: 'candidate_ready', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_geography_change' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpGeographyChange } = await import('./geography')
      const actual = await recoverMcpGeographyChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', result: actual, operationId: row.id }
      return { state: 'needs_verification', message: 'The native geography receipt has not been found.', operationId: row.id }
    }
    if (row.name === 'storyforge_codex_entry_change' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCodexEntryChange } = await import('./codex')
      const actual = await recoverMcpCodexEntryChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', result: actual, operationId: row.id }
      return { state: 'needs_verification', operationId: row.id, message: 'The native Codex receipt has not been found.' }
    }
    if (row.name === 'storyforge_codex_category_change' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCodexCategoryChange } = await import('./codex-categories')
      const actual = await recoverMcpCodexCategoryChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', result: actual, operationId: row.id }
      return { state: 'needs_verification', operationId: row.id, message: 'The native Codex category receipt has not been found.' }
    }
    if ((row.name === 'storyforge_codex_production_start' || row.name === 'storyforge_codex_production_control') && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCodexProduction } = await import('./codex-production')
      const actual = await recoverMcpCodexProduction(await readAuthorizedWorkspace(this.auth), row, row.nativeRunId,
        row.name === 'storyforge_codex_production_start')
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_work_inventory_generate' || row.name === 'storyforge_work_inventory_resume' ||
        row.name === 'storyforge_work_inventory_adopt' || row.name === 'storyforge_work_inventory_abandon')) {
      const { recoverMcpInventoryExtraction } = await import('./inventory-extraction')
      const action = row.name === 'storyforge_work_inventory_adopt' ? 'adopt' : row.name === 'storyforge_work_inventory_abandon' ? 'abandon' : 'extract'
      return { ...await recoverMcpInventoryExtraction(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action,
        row.nativeInventorySelection), operationId: row.id }
    }
    if (row.nativeSceneVerificationReportId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_scene_verify_generate' || row.name === 'storyforge_scene_verify_stop')) {
      const { recoverMcpSceneVerification } = await import('./scene-verification')
      const result = await recoverMcpSceneVerification(await readAuthorizedWorkspace(this.auth), { worldGroupId: row.nativeSceneVerificationGroupId },
        row.nativeSceneVerificationReportId)
      if (result && (row.name !== 'storyforge_scene_verify_stop' || result.state === 'cancelled')) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_impact_review' && row.nativeImpactAuthorReview && row.nativeRunId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpImpactReview } = await import('./chapter-impact')
      const result = await recoverMcpImpactReview(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.nativeImpactAuthorReview)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if ((row.name === 'storyforge_work_impact_handoff_start' || row.name === 'storyforge_work_impact_handoff_complete') &&
      row.nativeImpactHandoff && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpImpactHandoff } = await import('./impact-handoff')
      const action = row.name === 'storyforge_work_impact_handoff_start' ? 'start' : 'complete'
      return { ...await recoverMcpImpactHandoff(await readAuthorizedWorkspace(this.auth), row.nativeImpactHandoff.chapterId,
        row.nativeRunId, action, row.nativeImpactHandoff.targetHash), operationId: row.id }
    }
    if (row.name === 'storyforge_work_impact_stale_apply') {
      const { recoverMcpImpactStale } = await import('./chapter-impact')
      const result = await recoverMcpImpactStale(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_memory_review' || row.name === 'storyforge_work_memory_foreshadow') {
      const { recoverMcpChapterReconciliation } = await import('./chapter-memory')
      const result = await recoverMcpChapterReconciliation(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && row.nativeProseChapterId && !this.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
      (row.name === 'storyforge_work_memory_generate' || row.name === 'storyforge_work_memory_decide' || row.name === 'storyforge_work_memory_abandon')) {
      const { recoverMcpChapterMemoryRun } = await import('./chapter-memory-generation')
      return { ...await recoverMcpChapterMemoryRun(await readAuthorizedWorkspace(this.auth), {
        chapterId: row.nativeProseChapterId, runId: row.nativeRunId,
      }, row.nativeChapterMemoryDecision ?? 'generate'), operationId: row.id }
    }
    if (row.nativeRunId && row.nativeProseChapterId && !this.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
      (row.name === 'storyforge_work_impact_patch_create' || row.name === 'storyforge_work_impact_patch_decide')) {
      const { recoverMcpImpactPatch } = await import('./impact-patch')
      try {
        const result = await recoverMcpImpactPatch(await readAuthorizedWorkspace(this.auth), { chapterId: row.nativeProseChapterId,
          runId: row.nativeRunId, candidateHash: row.nativeImpactPatchDecision?.candidateHash }, row.nativeImpactPatchDecision?.decision)
        return { ...result, operationId: row.id }
      } catch (error) {
        if (!(error instanceof McpActionError) || error.state !== 'not_available') throw error
      }
    }
    if (row.nativeRunId && row.nativeProseChapterId && !this.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
      (row.name === 'storyforge_work_impact_rebuild_start' || row.name === 'storyforge_work_impact_rebuild_resume')) {
      const { recoverMcpImpactRebuild } = await import('./impact-rebuild')
      return { ...await recoverMcpImpactRebuild(await readAuthorizedWorkspace(this.auth), {
        chapterId: row.nativeProseChapterId, runId: row.nativeRunId,
      }), operationId: row.id }
    }
    if (row.nativeRunId && row.nativeProseChapterId && !this.executing.has(row.id) && ['running', 'needs_verification'].includes(row.state) &&
      (row.name === 'storyforge_work_impact_regeneration_start' || row.name === 'storyforge_work_impact_regeneration_decide')) {
      const { recoverMcpImpactRegeneration } = await import('./impact-regeneration')
      return { ...await recoverMcpImpactRegeneration(await readAuthorizedWorkspace(this.auth), {
        chapterId: row.nativeProseChapterId, runId: row.nativeRunId,
      }, row.nativeImpactRegenerationDecision), operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_work_emotion_generate' || row.name === 'storyforge_work_emotion_decide' || row.name === 'storyforge_work_emotion_abandon')) {
      const { recoverMcpEmotionGeneration } = await import('./emotion-beat-generation')
      const action = row.name === 'storyforge_work_emotion_generate' ? 'generate' : row.name === 'storyforge_work_emotion_decide' ? 'decide' : 'abandon'
      return { ...await recoverMcpEmotionGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action,
        row.nativeEmotionDecision, row.id), operationId: row.id }
    }
    if (row.name === 'storyforge_work_emotion_write') {
      const { recoverMcpEmotionBeatChange } = await import('./emotion-beats')
      const result = await recoverMcpEmotionBeatChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_state_write') {
      const { recoverMcpStateChange } = await import('./state-cards')
      const result = await recoverMcpStateChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inventory_write') {
      const { recoverMcpInventoryChange } = await import('./inventory')
      const result = await recoverMcpInventoryChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_knowledge_create' || row.name === 'storyforge_work_knowledge_decide') {
      const { recoverMcpKnowledgeWrite } = await import('./knowledge')
      const result = await recoverMcpKnowledgeWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_fact_decide') {
      const { recoverMcpFactDecision } = await import('./facts')
      const outcome = await recoverMcpFactDecision(await readAuthorizedWorkspace(this.auth), row.id)
      if (outcome) return { ...outcome, operationId: row.id }
    }
    if (row.nativeRunId && row.nativeProseChapterId && (row.name === 'storyforge_work_consistency_start' || row.name === 'storyforge_work_consistency_resume')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpConsistencyAudit } = await import('./consistency-audit')
      const result = await recoverMcpConsistencyAudit(await readAuthorizedWorkspace(this.auth), { chapterId: row.nativeProseChapterId, runId: row.nativeRunId })
      return { ...result, operationId: row.id }
    }
    if (row.nativeRunId && row.nativeProseChapterId && !this.executing.has(row.id) && ['running', 'needs_verification', 'failed'].includes(row.state)
      && (row.name === 'storyforge_work_quality_start' || row.name === 'storyforge_work_quality_revise')) {
      const { recoverMcpQualityRun } = await import('./quality-review')
      const kind = row.name === 'storyforge_work_quality_start' ? 'review' : 'revision'
      const result = await recoverMcpQualityRun(await readAuthorizedWorkspace(this.auth), { chapterId: row.nativeProseChapterId, runId: row.nativeRunId, kind })
      return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_quality_decide') {
      const { recoverMcpQualityDecision } = await import('./quality-review')
      const result = await recoverMcpQualityDecision(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_quality_abandon' && row.nativeRunId && row.nativeProseChapterId) {
      const { recoverMcpQualityAbandon } = await import('./quality-review')
      const result = await recoverMcpQualityAbandon(await readAuthorizedWorkspace(this.auth), { chapterId: row.nativeProseChapterId, runId: row.nativeRunId }, row.id)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inspiration_fragment_change') {
      const { recoverMcpInspirationFragment } = await import('./inspiration')
      const result = await recoverMcpInspirationFragment(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inspiration_version_apply') {
      const { recoverMcpInspirationAdoption } = await import('./inspiration-adoption')
      const result = await recoverMcpInspirationAdoption(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inspiration_prompt_change') {
      const { recoverMcpInspirationPromptChange } = await import('./inspiration-prompt')
      const result = await recoverMcpInspirationPromptChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inspiration_prompt_draft_change' && row.state !== 'committed' && !this.executing.has(row.id)) {
      const { recoverMcpInspirationPromptDraftChange } = await import('./inspiration-prompt')
      const result = recoverMcpInspirationPromptDraftChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) {
        await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
          patch: { state: 'committed', result, message: undefined } })
        return { state: 'committed', result, operationId: row.id }
      }
    }
    if (row.name === 'storyforge_work_creative_rules_write') {
      const { recoverMcpCreativeRulesWrite } = await import('./creative-rules')
      const result = await recoverMcpCreativeRulesWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_creative_rules_run_start' && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpCreativeRulesRun } = await import('./creative-rules-run')
      const result = await recoverMcpCreativeRulesRun(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_creative_rules_run_change' && row.nativeRunId && !this.executing.has(row.id)) {
      const { recoverMcpCreativeRulesDecision } = await import('./creative-rules-run')
      const result = await recoverMcpCreativeRulesDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inspiration_start' && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpInspirationStart } = await import('./inspiration')
      const result = await recoverMcpInspirationStart(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_inspiration_run_change' && row.nativeRunId && !this.executing.has(row.id)) {
      const { recoverMcpInspirationCandidate } = await import('./inspiration')
      const result = await recoverMcpInspirationCandidate(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_chapter_organization_start' && row.nativeRunId && row.nativeProseChapterId
      && ['running', 'needs_verification', 'failed'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChapterOrganization } = await import('./chapter-organization')
      return { ...await recoverMcpChapterOrganization(await readAuthorizedWorkspace(this.auth), row.nativeProseChapterId, row.nativeRunId), operationId: row.id }
    }
    if (row.name === 'storyforge_work_chapter_organization_adopt' && row.nativeRunId && row.nativeProseChapterId
      && ['running', 'needs_verification', 'failed'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChapterOrganizationAdoption } = await import('./chapter-organization-adoption')
      const actual = await recoverMcpChapterOrganizationAdoption(await readAuthorizedWorkspace(this.auth),
        { chapterId: row.nativeProseChapterId, runId: row.nativeRunId }, row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_work_chapter_after_candidate_adopt' && row.nativeRunId && row.nativeParentRunId && row.nativeProseChapterId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChapterAfterAdoption } = await import('./chapter-after')
      const result = await recoverMcpChapterAfterAdoption(await readAuthorizedWorkspace(this.auth),
        { chapterId: row.nativeProseChapterId, parentRunId: row.nativeParentRunId, childRunId: row.nativeRunId }, row.id)
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_chapter_after_run' && row.nativeRunId && row.nativeParentRunId && row.nativeProseChapterId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChapterAfter } = await import('./chapter-after')
      return { ...await recoverMcpChapterAfter(await readAuthorizedWorkspace(this.auth),
        { chapterId: row.nativeProseChapterId, parentRunId: row.nativeParentRunId }, row.nativeRunId), operationId: row.id }
    }
    if (row.name === 'storyforge_work_chapter_after_skip' && row.nativeRunId && row.nativeParentRunId && row.nativeProseChapterId
      && ['running', 'needs_verification', 'failed'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChapterAfterSkip } = await import('./chapter-after')
      const actual = await recoverMcpChapterAfterSkip(await readAuthorizedWorkspace(this.auth),
        { chapterId: row.nativeProseChapterId, parentRunId: row.nativeParentRunId, childRunId: row.nativeRunId }, row.id)
      if (actual) {
        await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state,
          patch: { ...actual, message: undefined } })
        return { ...actual, operationId: row.id }
      }
      if (row.state === 'running') return { ...result, state: 'needs_verification', message: 'No native skip has been verified for this request.' }
    }
    if ((row.name === 'storyforge_work_prose_selection_start' || row.name === 'storyforge_work_prose_selection_change')
      && row.nativeRunId && row.nativeProseChapterId && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      if (row.state === 'running') {
        const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (persisted && persisted.state !== 'running') return this.inspect(persisted)
      }
      const { recoverMcpSelectionEdit } = await import('./selection-edit')
      const actual = await recoverMcpSelectionEdit(await readAuthorizedWorkspace(this.auth), row.nativeProseChapterId, row.nativeRunId,
        row.name === 'storyforge_work_prose_selection_change' ? row.id : undefined)
      await assertWorkspaceCommitAuthority(this.auth)
      if (actual) return { ...actual, operationId: row.id }
      if (row.state === 'needs_verification') return result
    }
    if ((row.name === 'storyforge_work_prose_generate' || row.name === 'storyforge_work_prose_task_resume') && row.nativeRunId && row.nativeProseChapterId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpProseGeneration } = await import('./prose')
      return { ...await recoverMcpProseGeneration(await readAuthorizedWorkspace(this.auth), row.nativeProseChapterId, row.nativeRunId), operationId: row.id }
    }
    if (row.name === 'storyforge_work_prose_task_end' && row.nativeProseChapterId && row.nativeRunId) {
      const { recoverMcpProseEnd } = await import('./prose')
      const result = await recoverMcpProseEnd(await readAuthorizedWorkspace(this.auth),
        { chapterId: row.nativeProseChapterId, runId: row.nativeRunId }, row.id)
      if (result) return { state: 'cancelled', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_prose_candidate_revise') {
      const { recoverMcpProseRevision } = await import('./prose')
      const result = await recoverMcpProseRevision(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'candidate_ready', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_prose_candidate_decide') {
      if (this.executing.has(row.id)) return result
      const { recoverMcpProseDecision } = await import('./prose')
      const decision = await recoverMcpProseDecision(await readAuthorizedWorkspace(this.auth), this.auth, row.id)
      if (decision) return { ...decision, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_generate' && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpComicGeneration } = await import('./comic')
      return { ...await recoverMcpComicGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRunId), operationId: row.id }
    }
    if (row.name === 'storyforge_motion_generate' && row.nativeRunId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpMotionGeneration } = await import('./motion')
      const result = await recoverMcpMotionGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      return { ...result, operationId: row.id }
    }
    const verifyTemporaryPaint = row.nativeAtlasPaintTemporary && row.state === 'committed'
    if ((!verifyTemporaryPaint && !['running', 'needs_verification'].includes(row.state)) || this.executing.has(row.id)) return result
    if (row.name === 'storyforge_world_map_paint_cache_clear' && row.nativeAtlasPaintTarget) {
      const { recoverMcpAtlasCacheClear } = await import('./atlas-cache')
      const actual = await recoverMcpAtlasCacheClear(await readAuthorizedWorkspace(this.auth), row.nativeAtlasPaintTarget, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_world_map_paint_adopt' && row.nativeAtlasPaintTarget) {
      const { readMcpAdoptedPaint } = await import('./atlas-paint')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpAdoptedPaint(owner, row.nativeAtlasPaintTarget, row.id).catch(() => undefined)
      if (verifyTemporaryPaint) return actual ? result : { state: 'not_available', operationId: row.id,
        message: 'The temporary artwork is no longer selected in this author window.' }
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeRunId && (row.name === 'storyforge_story_core_generate' || row.name === 'storyforge_story_core_candidate_decide')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpStoryCoreRun } = await import('./story-core-generation')
      const result = await recoverMcpStoryCoreRun(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.name === 'storyforge_story_core_candidate_decide')
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_story_core_candidate_revise') {
      const { recoverMcpStoryCoreRevision } = await import('./story-core-generation')
      const result = await recoverMcpStoryCoreRevision(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_story_arc_generate' || row.name === 'storyforge_story_arc_candidate_decide')) {
      const { recoverMcpStoryArcRun } = await import('./story-arc-generation')
      const result = await recoverMcpStoryArcRun(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.name === 'storyforge_story_arc_candidate_decide')
      if (result) return { ...result, operationId: row.id }
    }
    if (row.name === 'storyforge_story_arc_candidate_revise') {
      const { recoverMcpStoryArcRevision } = await import('./story-arc-generation')
      const result = await recoverMcpStoryArcRevision(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_story_core_field_save') {
      const { recoverMcpStoryCoreSave } = await import('./story-core')
      const result = await recoverMcpStoryCoreSave(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_worldview_field_save') {
      const { recoverMcpWorldviewSave } = await import('./worldview')
      const result = await recoverMcpWorldviewSave(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_work_chapter_save' || row.name === 'storyforge_work_text_replace_apply'
      || row.name === 'storyforge_work_manuscript_replace_apply') {
      if (this.executing.has(row.id)) return result
      if (row.state === 'running') {
        const persisted = await readMcpReceipt(this.auth.scopeKey, row.id)
        if (persisted && persisted.state !== 'running') return this.inspect(persisted)
      }
      const { readMcpCommittedTextEdit } = await import('./author-text')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpCommittedTextEdit(owner, row.id).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_work_text_replace_undo' && row.nativeSnapshotId) {
      if (this.executing.has(row.id)) return result
      const { readMcpTextReplacementUndo } = await import('./author-text')
      const actual = await readMcpTextReplacementUndo(await readAuthorizedWorkspace(this.auth), row.nativeSnapshotId, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_work_entity_rename_apply' || row.name === 'storyforge_work_entity_rename_undo' && row.nativeSnapshotId) {
      if (this.executing.has(row.id)) return result
      const api = await import('./entity-rename')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = row.name === 'storyforge_work_entity_rename_apply' ? await api.recoverMcpEntityRename(owner, row.id)
        : await api.recoverMcpEntityRenameUndo(owner, row.nativeSnapshotId!, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_work_outline_write') {
      const { recoverMcpOutlineWrite } = await import('./outline')
      const actual = await recoverMcpOutlineWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_short_novel_authoring_write') {
      const { recoverMcpShortNovelAuthoring } = await import('./short-novel-authoring')
      const actual = await recoverMcpShortNovelAuthoring(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_work_scene_outline_write') {
      const { recoverMcpSceneWrite } = await import('./scene-outline')
      const actual = await recoverMcpSceneWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_work_scene_outline_workshop_change' && ['running', 'needs_verification'].includes(row.state)
      && !this.executing.has(row.id)) {
      const { recoverMcpOutlineWorkshopAdoption } = await import('./outline-workshop')
      await readAuthorizedWorkspace(this.auth)
      const actual = await recoverMcpOutlineWorkshopAdoption(this.auth, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_world_narrative_compile_start' || row.name === 'storyforge_world_narrative_compile_control'
      || row.name === 'storyforge_world_narrative_compile_seal') {
      if (row.state === 'needs_verification' && row.result) return result
      const { recoverMcpNarrativeCompilation } = await import('./narrative-compilation')
      const actual = await recoverMcpNarrativeCompilation(await readAuthorizedWorkspace(this.auth), this.auth, row)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_work_scene_outline_candidate_decide') {
      const { recoverMcpSceneDecision } = await import('./scene-generation')
      const actual = await recoverMcpSceneDecision(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_work_scene_outline_candidate_revise') {
      const { recoverMcpSceneRevision } = await import('./scene-generation')
      const actual = await recoverMcpSceneRevision(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'candidate_ready', operationId: row.id, result: actual }
    }
    if (isCandidateDraftSaveTool(row.name) && row.nativeCandidateDraft) {
      const { recoverMcpCandidateDraftSave } = await import('./candidate-draft-save')
      const actual = await recoverMcpCandidateDraftSave(await readAuthorizedWorkspace(this.auth), row.id, row.nativeCandidateDraft)
      await readAuthorizedWorkspace(this.auth)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_screenplay_candidate_decide' && row.nativeRunId) {
      const { recoverMcpScreenplayDecision } = await import('./screenplay')
      const actual = await recoverMcpScreenplayDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId,
        row.nativeScreenplayRecoveryOperationId ?? row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_screenplay_task_close' && row.nativeRunId) {
      const { recoverMcpScreenplayTaskClose } = await import('./screenplay')
      const result = await recoverMcpScreenplayTaskClose(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { state: 'cancelled', result, operationId: row.id }
    }
    if (row.name === 'storyforge_screenplay_start') {
      const { recoverMcpScreenplayStart } = await import('./screenplay')
      const result = await recoverMcpScreenplayStart(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_screenplay_scene_status' || row.name === 'storyforge_screenplay_release_publish') {
      const api = await import('./screenplay')
      const recover = row.name === 'storyforge_screenplay_scene_status' ? api.recoverMcpScreenplaySceneStatus : api.recoverMcpScreenplayRelease
      const result = await recover(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_screenplay_scene_edit') {
      const { recoverMcpScreenplaySceneEdit } = await import('./screenplay-editor')
      const result = await recoverMcpScreenplaySceneEdit(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_adaptation_reopen') {
      const { recoverMcpAdaptationReopen } = await import('./adaptation-reopen')
      const result = await recoverMcpAdaptationReopen(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_adaptation_source_sync') {
      const { recoverMcpAdaptationSync } = await import('./adaptation-source-sync')
      const result = await recoverMcpAdaptationSync(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_adaptation_planning_save') {
      const { recoverMcpAdaptationPlanning } = await import('./adaptation-planning')
      const result = await recoverMcpAdaptationPlanning(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_adaptation_issue_dismiss') {
      const { recoverMcpAdaptationDismissal } = await import('./adaptation-review')
      const result = await recoverMcpAdaptationDismissal(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_editor_apply') {
      const { recoverMcpComicEditorChange } = await import('./comic-editor')
      const result = await recoverMcpComicEditorChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_visual_subject_change') {
      const { recoverMcpComicVisualSubjectChange } = await import('./comic-subjects')
      const result = await recoverMcpComicVisualSubjectChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_adaptation_author_review') {
      const { recoverMcpAdaptationAuthorReview } = await import('./adaptation-author-review')
      const result = await recoverMcpAdaptationAuthorReview(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_episode_set' || row.name === 'storyforge_motion_prompt_pack_compile') {
      const api = await import('./motion')
      const recover = row.name === 'storyforge_motion_episode_set' ? api.recoverMcpMotionEpisode : api.recoverMcpMotionPack
      const result = await recover(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_manual_save') {
      const { recoverMcpMotionManualSave } = await import('./motion-manual')
      const result = await recoverMcpMotionManualSave(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_media_upload' || row.name === 'storyforge_motion_media_select' || row.name === 'storyforge_motion_material_remove') {
      const { recoverMcpMotionMedia } = await import('./motion-media')
      const result = await recoverMcpMotionMedia(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_review_decide') {
      const { recoverMcpMotionReviewDecision } = await import('./motion-review')
      const result = await recoverMcpMotionReviewDecision(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_prompt_edit') {
      const { recoverMcpMotionPrompt } = await import('./motion-prompt')
      const result = await recoverMcpMotionPrompt(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_media_generate' && row.nativeComicImageRequest
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { readMcpComicGeneratedImages } = await import('./comic-media')
      const saved = await readMcpComicGeneratedImages(await readAuthorizedWorkspace(this.auth),
        row.nativeComicImageRequest.hash, row.nativeComicImageRequest.count)
      if (saved) return { state: 'candidate_ready', result: saved, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_media_upload' || row.name === 'storyforge_comic_media_select') {
      const { recoverMcpComicMedia } = await import('./comic-media')
      const result = await recoverMcpComicMedia(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_media_remove') {
      const { recoverMcpComicMediaRemoval } = await import('./comic-media')
      const result = await recoverMcpComicMediaRemoval(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_start' || row.name === 'storyforge_comic_release_publish') {
      const api = await import('./comic')
      const recover = row.name === 'storyforge_comic_start' ? api.recoverMcpComicStart : api.recoverMcpComicRelease
      const result = await recover(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_task_stop_waiting' && row.nativeRunId) {
      const { recoverMcpComicStop } = await import('./comic')
      const result = await recoverMcpComicStop(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { state: 'completed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_task_recover' && row.nativeRunId) {
      const { readMcpComicCandidateRecovery } = await import('./comic')
      const result = await readMcpComicCandidateRecovery(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { state: 'candidate_ready', result, operationId: row.id }
    }
    if (row.name === 'storyforge_comic_candidate_decide' && row.nativeRunId) {
      const { recoverMcpComicDecision } = await import('./comic')
      const outcome = await recoverMcpComicDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId,
        row.nativeComicRecoveryOperationId ?? row.id)
      if (outcome) return { ...outcome, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_candidate_decide' && row.nativeRunId) {
      const { recoverMcpMotionDecision } = await import('./motion')
      const outcome = await recoverMcpMotionDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId,
        row.nativeMotionRecoveryOperationId ?? row.id)
      if (outcome) return { ...outcome, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_task_stop_waiting' && row.nativeRunId) {
      const { recoverMcpMotionStop } = await import('./motion')
      const result = await recoverMcpMotionStop(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { state: 'completed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_task_recover' && row.nativeRunId) {
      const { readMcpMotionCandidateRecovery } = await import('./motion')
      const result = await readMcpMotionCandidateRecovery(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (result) return { state: 'candidate_ready', result, operationId: row.id }
    }
    if (row.name === 'storyforge_motion_release_publish') {
      const { recoverMcpMotionRelease } = await import('./motion')
      const result = await recoverMcpMotionRelease(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.name === 'storyforge_project_auto_snapshot_retry' && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      const { readMcpCreatedSnapshot } = await import('./snapshots')
      const owner = await readAuthorizedWorkspace(this.auth)
      const snapshot = await readMcpCreatedSnapshot(owner, row.id, this.auth.signal, 'auto').catch(() => undefined)
      if (snapshot) return { state: 'committed', operationId: row.id, result: snapshot }
    }
    if (row.name === 'storyforge_project_snapshot_create') {
      const { readMcpCreatedSnapshot } = await import('./snapshots')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpCreatedSnapshot(owner, row.id, this.auth.signal).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_document_import_prepare' && row.nativeSourceSha256) {
      if (this.executing.has(row.id) || !['running', 'needs_verification', 'failed'].includes(row.state)) return result
      const { readMcpPreparedDocument } = await import('./document-import')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpPreparedDocument(owner, row.id.slice(3), row.nativeSourceSha256, this.auth.signal).catch(() => undefined)
      if (actual) {
        const committed = { state: 'committed' as const, result: actual, message: undefined }
        await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: committed })
        return { ...committed, operationId: row.id }
      }
    }
    if (row.name === 'storyforge_document_import_reference_analysis_start' && row.nativeDocumentSessionId) {
      if (row.state === 'needs_verification' && row.result) return result
      const { recoverMcpImportedReferenceAnalysis } = await import('./document-import')
      const actual = await recoverMcpImportedReferenceAnalysis(await readAuthorizedWorkspace(this.auth), row.nativeDocumentSessionId, row.id)
        .catch(() => undefined)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_document_import_cancel' && row.nativeDocumentSessionId) {
      const { readMcpCancelledDocument } = await import('./document-import')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpCancelledDocument(owner, row.nativeDocumentSessionId).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeDocumentSessionId && row.nativeDocumentChunkIndex !== undefined) {
      const api = await import('./document-import')
      const owner = await readAuthorizedWorkspace(this.auth)
      const sessionId = row.nativeDocumentSessionId, chunkIndex = row.nativeDocumentChunkIndex
      if (row.name === 'storyforge_document_import_parse_next' && row.nativeDocumentSourceTextHash) {
        if (row.state === 'needs_verification' && row.result) return result
        const actual = await api.recoverMcpDocumentAttempt(owner, { sessionId, chunkIndex, sourceTextHash: row.nativeDocumentSourceTextHash },
          row.nativeDocumentParseBound ? row.id : undefined).catch(() => undefined)
        if (actual && (row.nativeDocumentParseBound || actual.state === 'candidate_ready')) return { ...actual, operationId: row.id }
      }
      if (row.name === 'storyforge_document_import_candidate_adopt' && row.nativeDocumentCandidateHash) {
        if (this.executing.has(row.id) || !['running', 'needs_verification', 'failed'].includes(row.state)) return result
        try {
          const actual = await api.recoverMcpDocumentAdoption(owner, { sessionId, chunkIndex, candidateHash: row.nativeDocumentCandidateHash },
            row.nativeDocumentReviewedResultHash ? { reviewedResultHash: row.nativeDocumentReviewedResultHash, operationId: row.id } : undefined)
          if (actual) {
            const committed = { state: 'committed' as const, result: actual, message: undefined }
            await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: row.state, patch: committed })
            return { ...committed, operationId: row.id }
          }
        } catch (error) {
          if (error instanceof McpActionError && error.state === 'conflict') return { ...issue(error), operationId: row.id }
        }
      }
    }
    if (row.name === 'storyforge_adaptation_create' && row.nativeAdaptationWorkCode) {
      if (this.executing.has(row.id) || (row.state === 'committed' && row.result)) return result
      const { recoverMcpAdaptationCreation, readMcpCreatedAdaptation } = await import('./adaptation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const receipt = await recoverMcpAdaptationCreation(this.auth, row.id, row.nativeAdaptationWorkCode)
      if (receipt) return { state: 'committed', operationId: row.id, result: receipt }
      if (!row.nativeAdaptationReceiptRequired) {
        const legacy = await readMcpCreatedAdaptation(owner, row.nativeAdaptationWorkCode).catch(() => undefined)
        if (legacy) return { state: 'committed', operationId: row.id, result: legacy }
      }
    }
    if (row.nativeRunId && (row.name === 'storyforge_short_novel_candidate_adopt' || row.name === 'storyforge_short_novel_candidate_reject')) {
      const { recoverMcpShortNovelDecision } = await import('./short-novel')
      const native = await recoverMcpShortNovelDecision(await readAuthorizedWorkspace(this.auth), { ...row, nativeRunId: row.nativeRunId })
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRunId && row.name === 'storyforge_short_novel_task_change') {
      const { recoverMcpShortNovelTaskChange } = await import('./short-novel')
      const native = await recoverMcpShortNovelTaskChange(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRunId && (row.name === 'storyforge_worldview_candidate_revise' || row.name === 'storyforge_worldview_candidate_adopt'
      || row.name === 'storyforge_worldview_candidate_reject')) {
      const { recoverMcpWorldviewDecision } = await import('./worldview')
      const native = await recoverMcpWorldviewDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id, worldviewDecisions[row.name])
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRunId && row.name === 'storyforge_worldview_run_end') {
      const { recoverMcpWorldviewEnd } = await import('./worldview')
      const native = await recoverMcpWorldviewEnd(await readAuthorizedWorkspace(this.auth), row.nativeRunId, row.id)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.name === 'storyforge_project_import_folder') {
      if (this.executing.has(row.id) || row.state === 'committed' && !row.nativeFolderRestore) return result
      const { mcpFolderRestoreOrigin, readMcpFolderRestoreCheckpoint } = await import('./folder-restore')
      const origin = mcpFolderRestoreOrigin(row)
      if (row.state === 'conflict' && origin?.operationId !== row.id) return result
      const actual = origin && await readMcpFolderRestoreCheckpoint(this.auth, origin, row.id)
      if (actual) return { ...actual, operationId: row.id }
    } else if (row.name === 'storyforge_project_import_workspace_package') {
      if (row.nativeWorkspaceUid && row.nativeWorkspacePackageHash && row.nativeSourceSha256) {
        const { readMcpPendingWorkspacePackage, readMcpWorkspacePackageImport } = await import('./workspace-package')
        const actual = await readMcpWorkspacePackageImport(row.nativeWorkspaceUid, row.nativeWorkspacePackageHash,
          row.nativeSourceSha256, row.id).catch(() => undefined)
        if (actual) return { state: 'committed', operationId: row.id, result: actual }
        const staged = await readMcpPendingWorkspacePackage(row.nativeWorkspaceUid, row.nativeWorkspacePackageHash,
          row.nativeSourceSha256, row.id).catch(() => undefined)
        if (staged) return { state: 'needs_verification', operationId: row.id, result: staged }
      }
    } else if (row.nativeWorkspaceUid && row.name === 'storyforge_work_world_derive') {
      const { readMcpDerivedWorld } = await import('./derivation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpDerivedWorld(owner, row.nativeWorkspaceUid, row.nativeDerivedRelease === true).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    } else if (row.name === 'storyforge_project_import_world_package' && row.nativeWorkspaceUid && row.nativeSourceDeclarationHash && row.nativeSourceSha256) {
      const { readMcpWorldPackageImport } = await import('./world-sharing')
      const actual = await readMcpWorldPackageImport(row.nativeWorkspaceUid, row.nativeSourceDeclarationHash, row.nativeSourceSha256).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    } else if (row.nativeWorkspaceUid && row.name === 'storyforge_project_import_original' && row.nativeOriginalChapterCount && row.nativeSourceSha256) {
      const { readMcpOriginalImport } = await import('./original-import')
      const actual = await readMcpOriginalImport(row.nativeWorkspaceUid, row.nativeOriginalChapterCount, row.nativeSourceSha256).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    } else if (row.name === 'storyforge_project_cloud_backup_upload' && row.nativeSourceSha256 && ['running', 'needs_verification'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      const { recoverMcpCloudBackupUpload } = await import('./cloud-backup-upload')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await recoverMcpCloudBackupUpload(owner, this.auth, row.id, row.nativeSourceSha256).catch(() => undefined)
      if (actual) {
        assertMcpAuthorization(this.auth)
        await updateMcpReceipt({ scopeKey: this.auth.scopeKey, id: row.id, expectedState: row.state,
          patch: { state: 'committed', result: actual, message: undefined } })
        return { state: 'committed', operationId: row.id, result: actual }
      }
    } else if ((row.name === 'storyforge_project_cloud_backup_restore' || row.name === 'storyforge_device_cloud_backup_restore')
      && row.nativeWorkspaceUid && row.nativeCloudBackupRevision && row.nativeSourceSha256) {
      const workspace = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
      if (workspace) return { state: 'committed', operationId: row.id, result: {
        workspace, revision: row.nativeCloudBackupRevision, sourceSha256: row.nativeSourceSha256, path: '/home/data?project=' + workspace.projectId,
      } }
    } else if (row.name === 'storyforge_project_snapshot_restore' && row.nativeWorkspaceUid && row.nativeSnapshotId && row.nativeSourceSha256) {
      const workspace = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
      if (workspace) return { state: 'committed', operationId: row.id, result: {
        workspace, snapshotId: row.nativeSnapshotId, sourceSha256: row.nativeSourceSha256, path: '/home/data?project=' + workspace.projectId,
      } }
    } else if (row.name === 'storyforge_workspace_create_motion_drama' || row.name === 'storyforge_workspace_create_motion_drama_from_file') {
      if (row.nativeWorkspaceUid && row.nativeAdaptationWorkCode) {
        const { recoverMcpMotionCreation } = await import('./motion-create')
        const actual = await recoverMcpMotionCreation(row.nativeWorkspaceUid, row.nativeAdaptationWorkCode).catch(() => undefined)
        if (actual) return { state: 'committed', operationId: row.id, result: actual }
      }
    } else if (row.nativeWorkspaceUid) {
      const workspace = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
      if (workspace) return { state: 'committed', operationId: row.id, result: {
        workspace, ...(row.nativeSourceSha256 ? { sourceSha256: row.nativeSourceSha256 } : {}), path: '/home/data?project=' + workspace.projectId,
      } }
    }
    if (row.name === 'storyforge_world_source_attach' && row.nativeSourceDeclarationHash && row.nativeSourceSha256) {
      const { readMcpWorldSource } = await import('./world-sharing')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpWorldSource(owner, row.nativeSourceDeclarationHash).catch(() => undefined)
      if (actual) {
        const { wire: _wire, ...source } = actual
        return { state: 'committed', operationId: row.id, result: { ...source, sourceSha256: row.nativeSourceSha256 } }
      }
    }
    if (row.name === 'storyforge_world_map_reference_import' && row.nativeNodeId && row.nativeLayoutHash && row.nativeSourceSha256) {
      const { readMcpAtlasReference } = await import('./atlas-reference')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpAtlasReference(owner, row.nativeNodeId, row.nativeLayoutHash).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: { ...actual, sourceSha256: row.nativeSourceSha256 } }
    }
    if (row.nativeVolumeUid && row.nativeOriginalChapterCount && row.nativeSourceSha256) {
      const { readMcpOriginalAppend } = await import('./original-import')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpOriginalAppend(owner, row.nativeVolumeUid, row.nativeOriginalChapterCount, row.nativeSourceSha256)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeRunId && row.nativeNodeId && row.nativeMapRecovery && row.name === 'storyforge_world_map_recover') {
      if (this.executing.has(row.id)) return mcpReceiptResult(row)
      const { recoverMcpWorldMapRecovery } = await import('./world-map-recovery')
      const recovered = await recoverMcpWorldMapRecovery(await readAuthorizedWorkspace(this.auth),
        { requestKey: row.id, worldNodeId: row.nativeNodeId, runId: row.nativeRunId,
          expectedLastSequence: row.nativeMapRecovery.expectedLastSequence, change: row.nativeMapRecovery.change },
        row.nativeMapRecovery.worldGroupId, row.id).catch(() => undefined)
      return recovered ? { ...recovered, operationId: row.id }
        : { state: 'needs_verification', operationId: row.id, message: 'The native map recovery event has not been found.' }
    }
    if (row.nativeRunId && row.nativeNodeId) {
      const owner = await readAuthorizedWorkspace(this.auth)
      const path = worldMapMcpPath(owner)
      if (row.name === 'storyforge_world_map_reject') {
        const { readWorldMapConfigRejectionV1 } = await import('../agent/run/world-map-config-durable')
        const actual = await readWorldMapConfigRejectionV1({ scope: owner.scope, worldNodeId: row.nativeNodeId,
          runId: row.nativeRunId, operationId: row.id }).catch(() => undefined)
        return actual ? { state: 'cancelled', operationId: row.id,
          result: { ...nativeMapRun(actual.snapshot), path, candidateHash: actual.candidateHash } }
          : { state: 'needs_verification', operationId: row.id, message: 'The original map rejection was not found in the native run.' }
      }
      if (row.name === 'storyforge_world_map_adopt') {
        const { readWorldMapConfigAdoptionV1 } = await import('../agent/run/world-map-config-durable')
        const actual = await readWorldMapConfigAdoptionV1({ scope: owner.scope, worldNodeId: row.nativeNodeId,
          runId: row.nativeRunId, operationId: row.nativeMapAdoptionOrigin ?? row.id }).catch(() => undefined)
        return actual ? { state: 'committed', operationId: row.id,
          result: { ...nativeMapRun(actual.snapshot), path, candidateHash: actual.candidate.candidateHash, receiptHash: actual.receiptHash } }
          : { state: 'needs_verification', operationId: row.id, message: 'The original map adoption receipt was not found in the native run.' }
      }
      const { readAgentRunV1 } = await import('../agent/run/event-store')
      const node = await readMcpMapNode(owner, row.nativeNodeId)
      const run = await readAgentRunV1(owner.scope, row.nativeRunId).catch(() => undefined)
      if (run?.projection.state === 'failed') {
        return { state: 'failed', operationId: row.id, result: { ...nativeMapRun(run), path } }
      }
      if (run?.projection.state === 'cancelled') {
        return { state: 'cancelled', operationId: row.id, result: { ...nativeMapRun(run), path } }
      }
      if (run?.projection.state === 'completed' && run.projection.terminalReceiptHash) {
        return { state: 'committed', operationId: row.id, result: { ...nativeMapRun(run), path } }
      }
      if (row.name === 'storyforge_world_map_generate') {
        const candidate = await readNativeMapCandidate(owner, node)
        if (candidate?.snapshot.run.id === row.nativeRunId) {
          return { state: 'candidate_ready', operationId: row.id, result: {
            ...nativeMapRun(candidate.snapshot), candidateHash: candidate.candidate.candidateHash, nodeId: node.id, path,
          } }
        }
      }
    }
    return { state: 'needs_verification', operationId: row.id, message: 'Check the native StoryForge result before attempting this action again.' }
  }

  private receiptActionDefinition(name: string) {
    if (name === 'storyforge_extension_workflow_copy') {
      return { title: 'Copy Workshop workflow', inputSchema: workshopToolInputSchema }
    }
    return listMcpTools(this.auth.capability, this.auth.product, this.auth.narrativePreview).find(tool => tool.name === name)
  }

  private async queue(command: RequestedCommand): Promise<McpResult> {
    const definition = this.receiptActionDefinition(command.name)
    if (!definition) throw mcpUnavailable()
    if (command.name === 'storyforge_workspace_section_open') {
      const { COMMUNITY_SECTION_ID } = await import('./project-sections')
      if (command.args.sectionId === COMMUNITY_SECTION_ID) throw mcpUnavailable()
    }
    const [inputHash, actionSchemaHash] = await Promise.all([
      hashCanonicalValue(command.args), hashCanonicalValue(definition.inputSchema),
    ])
    const scopeKey = this.auth.scopeKey
    const prior = await readMcpReceiptByRequest(scopeKey, command.name, command.args.requestKey)
    const requestIssue = (row: McpReceipt): McpResult | undefined => {
      if (!supportsMcpReceipt(row)) return mcpReceiptResult(row)
      if (row.inputHash !== inputHash) return { state: 'conflict', message: 'This request key is already bound to different input.' }
      return mcpPendingSchemaIssue(row, actionSchemaHash)
    }
    const priorIssue = prior && requestIssue(prior)
    if (priorIssue) return priorIssue
    let workspaceDeletion: McpWorkspaceDeletionReview | undefined
    let worldWorkSelection: McpWorldWorkSelectionReview | undefined
    let usageClear: McpUsageClearReview | undefined
    let clientUpdate: McpClientUpdateReview | undefined
    let liveEditor: PreparedMcpLiveChapterEditor | undefined
    let workshopWorkflow: McpWorkshopWorkflowPreparation | undefined
    if (command.name === 'storyforge_extension_workflow_copy') {
      const { prepareMcpWorkshopWorkflow } = await import('./workshop-workflows')
      workshopWorkflow = await prepareMcpWorkshopWorkflow(this.auth, command.args.toolName)
    }
    if (!prior && command.name === 'storyforge_workspace_delete') {
      const { inspectMcpWorkspaceDeletion } = await import('./workspace-deletion')
      workspaceDeletion = await inspectMcpWorkspaceDeletion(this.auth, command.args.target, command.args.expectedRevision)
    }
    if (!prior && command.name === 'storyforge_world_work_select') {
      const { prepareMcpWorldWorkSelection } = await import('./world-works')
      worldWorkSelection = await prepareMcpWorldWorkSelection(this.auth, command.args.selection, command.args.expectedRevision)
    }
    if (!prior && command.name === 'storyforge_device_usage_clear') {
      const { inspectMcpUsageClear } = await import('./usage-clear')
      usageClear = await inspectMcpUsageClear(this.auth, command.args.target, command.args.expectedRevision)
    }
    if ((!prior || prior.state === 'awaiting_author') && command.name === 'storyforge_device_update_control') {
      const { reviewMcpClientUpdate } = await import('./client-update')
      clientUpdate = await reviewMcpClientUpdate(this.auth, this.updateBrowserToken, command.args)
    }
    if (isLiveEditorCommand(command) && (!prior || prior.state === 'awaiting_author' && prior.inputHash === inputHash && !this.pending.has(prior.id))) {
      const { prepareMcpLiveChapterEditor } = await import('./live-chapter-editor')
      liveEditor = await prepareMcpLiveChapterEditor(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
    }
    const row = prior ?? await getOrStartMcpReceipt({
      scopeKey, name: command.name, requestKey: command.args.requestKey, inputHash, actionSchemaHash,
    })
    const issue = requestIssue(row)
    if (issue) return issue
    if (row.state !== 'awaiting_author' || this.pending.has(row.id) || row.createdAt + APPROVAL_TIME_MS <= Date.now()) {
      return this.inspect(row)
    }
    for (const [id, pending] of this.pending) {
      if (pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) this.pending.delete(id)
    }
    if (this.pending.size >= MAX_PENDING_APPROVALS) {
      throw new McpActionError('conflict', 'Review the pending requests in StoryForge before adding another.')
    }
    const pending: PendingRequest = { command, receipt: row, title: definition.title, workshopWorkflow, clientUpdate, liveEditor,
      target: workshopWorkflow?.review.workTitle ?? this.auth.workspace?.title }
    if (command.name === 'storyforge_extension_open') {
      const { openMcpExtensionScope } = await import('./workshop-scope')
      pending.target = (await openMcpExtensionScope(this.auth, command.args)).title
    }
    if (command.name === 'storyforge_extension_change') {
      const { prepareMcpExtensionChange } = await import('./workshop-scope')
      pending.extensionChange = await prepareMcpExtensionChange(this.auth, command.args)
      pending.target = pending.extensionChange.review.scopeTitle
    }
    if (command.name === 'storyforge_extension_record_read') {
      const { prepareMcpExtensionRecord } = await import('./workshop-records')
      pending.extensionRecord = await prepareMcpExtensionRecord(this.auth, command.args)
      pending.target = pending.extensionRecord.review.title
    }
    if (command.name === 'storyforge_extension_tool_start') {
      const { prepareMcpExtensionToolStart } = await import('./workshop-tools')
      pending.extensionTool = await prepareMcpExtensionToolStart(this.auth, command.args)
    }
    if (command.name === 'storyforge_extension_tool_read' || command.name === 'storyforge_extension_tool_task') {
      const { prepareMcpExtensionToolRunAction } = await import('./workshop-tools')
      pending.extensionTool = await prepareMcpExtensionToolRunAction(this.auth, command.args)
    }
    if (command.name === 'storyforge_extension_ai_start') {
      const { prepareMcpExtensionAiStart } = await import('./workshop-ai')
      const review = await prepareMcpExtensionAiStart(this.auth, command.args)
      pending.extensionAi = review
      pending.model = review.model
    }
    if (command.name === 'storyforge_extension_ai_read' || command.name === 'storyforge_extension_ai_change') {
      const { prepareMcpExtensionAiRunAction } = await import('./workshop-ai')
      pending.extensionAi = await prepareMcpExtensionAiRunAction(this.auth, command.args)
    }
    if (command.name === 'storyforge_extension_publication_apply') {
      const { prepareMcpExtensionPublication } = await import('./workshop-publication')
      pending.extensionPublication = await prepareMcpExtensionPublication(this.auth, command.args)
      pending.target = pending.extensionPublication.scopeTitle
    }
    if (command.name === 'storyforge_extension_publication_read') {
      const { prepareMcpExtensionPublicationRead } = await import('./workshop-publication')
      pending.extensionPublicationRead = await prepareMcpExtensionPublicationRead(this.auth, command.args)
    }
    if (command.name === 'storyforge_workshop_open' || command.name === 'storyforge_workshop_community_catalog'
      || command.name === 'storyforge_workshop_install_file' || command.name === 'storyforge_workshop_install_catalog'
      || command.name === 'storyforge_workshop_uninstall' || command.name === 'storyforge_workshop_safe_mode') {
      const { reviewMcpWorkshopRequest } = await import('./workshop')
      pending.workshop = await reviewMcpWorkshopRequest(this.auth, command)
    }
    if (isLongformDraftCommand(command)) {
      const { prepareMcpLongformDraft } = await import('./longform-draft')
      pending.longformDraft = await prepareMcpLongformDraft(this.auth, await readAuthorizedWorkspace(this.auth), command)
      pending.target = pending.longformDraft.review.title
    }
    if (isLongformBookCommand(command)) {
      const { prepareMcpLongformBook } = await import('./longform-book')
      pending.longformBook = await prepareMcpLongformBook(this.auth, await readAuthorizedWorkspace(this.auth), command)
      pending.target = pending.longformBook.review.title
    }
    if (isLongformConversationCommand(command)) {
      const { prepareMcpLongformConversation } = await import('./longform-conversation')
      const prepared = await prepareMcpLongformConversation(this.auth, await readAuthorizedWorkspace(this.auth), command)
      pending.longformConversation = prepared
      pending.target = prepared.review.title
      if (prepared.action === 'send') pending.model = prepared.model
    }
    if (command.name === 'storyforge_longform_voice_change') {
      const { prepareMcpLongformVoice } = await import('./longform-voice')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { status, speech } = await prepareMcpLongformVoice(this.auth, owner, command.args)
      const input = status.inputMode === 'browser' ? '浏览器语音识别' : '助手设置中已配置的识别服务'
      const output = status.outputMode === 'browser' ? '浏览器朗读' : '助手设置中已配置的合成服务'
      const { kind } = command.args.action
      const actions = { listen: `使用当前设备麦克风，录音由${input}处理。识别文字进入当前输入框供编辑。`,
        finish: `结束录音，由${input}识别并填写当前输入框。`,
        speak: `使用${output}播放所选内容（${speech?.ref.characters ?? 0} 字符）。`,
        stop: '停止当前朗读或放弃当前录音。',
        'open-settings': '打开本机助手与语音设置。打开时停止当前语音。', 'close-settings': '关闭助手与语音设置。' }
      pending.target = owner.work.title
      pending.authorText = { field: { label: '炉娘语音', value: speech?.text, proposed: actions[kind] } }
    }
    if (command.name === 'storyforge_longform_voice_transcript_read') {
      const { readMcpVoiceTranscript } = await import('./longform-voice')
      const owner = await readAuthorizedWorkspace(this.auth)
      const transcript = await readMcpVoiceTranscript(this.auth, owner, command.args, this.longformVoiceCapture?.transcript)
      pending.target = owner.work.title
      pending.authorText = { field: { label: '本次麦克风识别文字', value: await transcript.blob.text(),
        proposed: '将这份识别文字交给当前 MCP 连接。' } }
    }
    if (command.name === 'storyforge_longform_candidate_change') {
      const { prepareMcpLongformCandidate } = await import('./longform-candidates')
      pending.longformCandidate = await prepareMcpLongformCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = pending.longformCandidate.review.title
    }
    if (command.name === 'storyforge_workspace_delete') {
      const { inspectMcpWorkspaceDeletion } = await import('./workspace-deletion')
      pending.workspaceDeletion = workspaceDeletion ?? await inspectMcpWorkspaceDeletion(this.auth, command.args.target, command.args.expectedRevision)
      pending.target = pending.workspaceDeletion.title
    }
    if (command.name === 'storyforge_project_folder_missing_chapters_delete') {
      const { recoverOperationId, expectedPlanHash } = command.args
      const owner = await readAuthorizedWorkspace(this.auth)
      const { reviewMcpFolderChapterDeletion } = await import('./folder-chapter-deletion')
      let origin: McpFolderChapterDeletionOrigin | undefined
      if (recoverOperationId) {
        const original = await this.findOperation(recoverOperationId)
        if (!original || original.name !== command.name || !supportsMcpReceipt(original)
          || this.executing.has(recoverOperationId) || original.nativeFolderChapterDeletion?.originalOperationId !== recoverOperationId) {
          throw mcpUnavailable()
        }
        origin = original.nativeFolderChapterDeletion
      }
      pending.folderChapterDeletion = await reviewMcpFolderChapterDeletion(owner, this.auth, expectedPlanHash, origin)
      pending.target = owner.project.name + ' · ' + pending.folderChapterDeletion.handle.name
    }
    if (command.name === 'storyforge_world_work_select') {
      const { prepareMcpWorldWorkSelection } = await import('./world-works')
      pending.worldWorkSelection = worldWorkSelection
        ?? await prepareMcpWorldWorkSelection(this.auth, command.args.selection, command.args.expectedRevision)
      pending.target = pending.worldWorkSelection.targetTitle
    }
    if (command.name === 'storyforge_library_open') {
      const { checkMcpLibraryItem } = await import('./library')
      pending.libraryOpen = await checkMcpLibraryItem(command.args)
      pending.target = pending.libraryOpen.item.title
    }
    if (command.name === 'storyforge_short_novel_expand') {
      const { inspectMcpShortNovelExpansion } = await import('./short-novel-expansion')
      pending.shortNovelExpansion = await inspectMcpShortNovelExpansion(await readAuthorizedWorkspace(this.auth), command.args.expectedRevision)
      pending.target = pending.shortNovelExpansion.title
    }
    if (command.name === 'storyforge_work_cover_export' || command.name === 'storyforge_work_cover_upload' ||
      command.name === 'storyforge_work_cover_remove') {
      const native = await import('./work-cover')
      const owner = await readAuthorizedWorkspace(this.auth)
      const checked = native.checkMcpWorkCover(owner, command.args.expectedUpdatedAt)
      if (command.name === 'storyforge_work_cover_export') await native.readMcpWorkCover(owner, this.auth, command.args)
      pending.target = checked.title
      pending.workCoverImage = owner.work.coverImage
    }
    switch (command.name) {
      case 'storyforge_work_cover_image_generate': {
        const native = await import('./work-cover-image')
        const { routeHash, review } = await native.previewMcpCoverImageGeneration(await readAuthorizedWorkspace(this.auth), command.args)
        pending.reviewedCoverRouteHash = routeHash
        pending.coverImageReview = review
        break
      }
      case 'storyforge_work_cover_image_read': {
        const native = await import('./work-cover-image')
        pending.coverImageReview = await native.previewMcpCoverImageRead(await readAuthorizedWorkspace(this.auth), command.args.artifact)
        break
      }
      case 'storyforge_work_cover_image_adopt':
      case 'storyforge_work_cover_image_select': {
        const native = await import('./work-cover-image')
        pending.coverImageReview = await native.previewMcpCoverImageChoice(await readAuthorizedWorkspace(this.auth), command.args,
          command.name === 'storyforge_work_cover_image_adopt' ? 'adopt' : 'select')
        break
      }
      case 'storyforge_work_cover_image_recover': {
        const native = await import('./work-cover-image')
        pending.coverImageReview = await native.previewMcpCoverImageRecovery(await readAuthorizedWorkspace(this.auth), command.args)
        break
      }
      case 'storyforge_work_cover_image_stop': {
        const native = await import('./work-cover-image')
        pending.coverImageReview = await native.previewMcpCoverImageStop(await readAuthorizedWorkspace(this.auth), command.args,
          this.coverImageRequests.has(command.args.runId))
        break
      }
    }
    if (command.name === 'storyforge_work_task_center_open') {
      const { previewMcpOpenWorkTask } = await import('./task-center')
      pending.target = (await previewMcpOpenWorkTask(await readAuthorizedWorkspace(this.auth), command.args)).title
    }
    if (command.name === 'storyforge_project_folder_snapshot_save') {
      const { previewMcpFolderSnapshot } = await import('./folder-snapshot')
      const current = await readAuthorizedWorkspace(this.auth)
      pending.folderSnapshotHandle = await previewMcpFolderSnapshot(current, this.auth, command.args.expectedSha256)
      pending.target = current.work.title + ' · ' + pending.folderSnapshotHandle.name
    }
    if (command.name === 'storyforge_project_folder_reauthorize') {
      const { previewMcpFolderPermission } = await import('./folder-snapshot')
      const { handle, ...permission } = await previewMcpFolderPermission(await readAuthorizedWorkspace(this.auth), command.args.mode)
      pending.folderBinding = { current: handle, permission }
    }
    if (command.name === 'storyforge_project_folder_bind' || command.name === 'storyforge_project_folder_clear') {
      const { previewMcpFolderBinding } = await import('./folder-snapshot')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.folderBinding = { current: await previewMcpFolderBinding(owner,
        command.name === 'storyforge_project_folder_bind' ? command.args.expectedBound : true) }
    }
    if (command.name === 'storyforge_project_import_folder') {
      const { assertMcpMemoryWorkspaceEnabled } = await import('./folder-sync')
      assertMcpMemoryWorkspaceEnabled()
      const originalId = command.args.recoverOperationId
      if (originalId) {
        const row = await this.findOperation(originalId)
        if (!row || !supportsMcpReceipt(row) || this.executing.has(row.id)
          || row.state === 'awaiting_author' || row.state === 'cancelled') throw mcpUnavailable()
        const { mcpFolderRestoreOrigin, readMcpFolderRestoreCheckpoint } = await import('./folder-restore')
        const origin = mcpFolderRestoreOrigin(row)
        if (origin?.operationId !== originalId) throw mcpUnavailable()
        const actual = await readMcpFolderRestoreCheckpoint(this.auth, origin)
        if (actual?.state !== 'needs_verification') throw mcpUnavailable()
        pending.folderRestoreOrigin = origin
      }
      pending.folderBinding = { current: null }
    }
    if (command.name === 'storyforge_project_folder_check_read' || command.name === 'storyforge_project_folder_sync' ||
      command.name === 'storyforge_project_folder_resolve_project' || command.name === 'storyforge_project_folder_file_candidates' ||
      command.name === 'storyforge_project_folder_file_adopt') {
      const native = await import('./folder-sync')
      const owner = await readAuthorizedWorkspace(this.auth)
      const writes = command.name !== 'storyforge_project_folder_check_read' && command.name !== 'storyforge_project_folder_file_candidates'
      const { expectedPlanHash } = command.args
      const { handle, report } = await native.readMcpWorkspaceFolderCheck(owner, this.auth, expectedPlanHash, writes)
      pending.folderSnapshotHandle = handle
      pending.target = owner.work.title + ' · ' + handle.name
      if (command.name === 'storyforge_project_folder_file_candidates' || command.name === 'storyforge_project_folder_file_adopt') {
        const includeConflicts = command.name === 'storyforge_project_folder_file_candidates' ? !!command.args.includeConflicts
          : command.args.strategy === 'files-win-conflicts'
        const { candidateSet } = await native.readMcpWorkspaceFolderCandidates(owner, this.auth, expectedPlanHash, handle, includeConflicts)
        if (writes && (candidateSet.blockedDocumentIds.length || !candidateSet.candidates.length))
          throw new McpActionError('conflict', 'Resolve the blocked documents or select a native plan with adoptable file changes.')
        pending.folderReviewPaths = candidateSet.candidates.map(candidate => candidate.relativePath)
        pending.folderProposedText = JSON.stringify(candidateSet.candidates.map(({ relativePath, patch }) => ({ relativePath, patch })), null, 2)
      } else {
        const selected = command.name === 'storyforge_project_folder_resolve_project' ? ['project-changed', 'file-missing', 'conflict']
          : ['project-changed', 'file-missing']
        pending.folderReviewPaths = report.plan.items.filter(item => writes ? selected.includes(item.changeKind) : item.changeKind !== 'clean')
          .map(item => item.relativePath)
      }
    }
    if (command.name === 'storyforge_device_appearance_set') {
      const { previewMcpAppearance } = await import('./appearance')
      pending.appearance = await previewMcpAppearance(command.args)
    }
    if (command.name === 'storyforge_device_account_control') {
      const { reviewMcpAccountAction } = await import('./account')
      pending.account = await reviewMcpAccountAction(this.auth, this.accountWindow, command.args)
    }
    if (command.name === 'storyforge_device_model_config_change') {
      const { previewMcpModelSettings } = await import('./model-settings')
      pending.modelSettings = await previewMcpModelSettings(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_usage_clear') {
      const { inspectMcpUsageClear } = await import('./usage-clear')
      pending.usageClear = usageClear ?? await inspectMcpUsageClear(this.auth, command.args.target, command.args.expectedRevision)
    }
    if (command.name === 'storyforge_device_prompt_asset_change') {
      const { previewMcpPromptAssetChange } = await import('./prompt-assets')
      pending.promptAsset = await previewMcpPromptAssetChange(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_prompt_asset_read') {
      const { previewMcpPromptAssetRead } = await import('./prompt-assets')
      pending.promptAsset = await previewMcpPromptAssetRead(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_workflow_change') {
      const { previewMcpPromptWorkflowChange } = await import('./prompt-workflows')
      pending.promptWorkflow = await previewMcpPromptWorkflowChange(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_workflow_read') {
      const { previewMcpPromptWorkflowRead } = await import('./prompt-workflows')
      pending.promptWorkflow = await previewMcpPromptWorkflowRead(this.auth, command.args)
    }
    if (command.name === 'storyforge_work_style_start' || command.name === 'storyforge_work_style_read' ||
      command.name === 'storyforge_work_style_control') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./style-learning')
      if (command.name === 'storyforge_work_style_start') {
        pending.styleLearning = await native.reviewMcpStyleStart(owner, command.args)
        pending.model = await captureMcpModel('style.learn', owner.scope.projectId)
      } else if (command.name === 'storyforge_work_style_read') pending.styleLearning = await native.reviewMcpStyleRead(owner, command.args)
      else pending.styleLearning = await native.reviewMcpStyleDecision(owner, command.args)
    }
    if (command.name === 'storyforge_work_style_profile_read' || command.name === 'storyforge_work_style_profile_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./style-profile')
      pending.styleProfile = command.name === 'storyforge_work_style_profile_read'
        ? await native.previewMcpStyleProfileRead(owner, command.args) : await native.previewMcpStyleProfileChange(owner, command.args)
    }
    if (command.name === 'storyforge_document_reference_analysis_prepare') {
      const { previewMcpReferenceSource } = await import('./reference-analysis')
      pending.referenceSource = await previewMcpReferenceSource(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_read'
      || command.name === 'storyforge_document_reference_derived_decide') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./reference-derived')
      const label = command.args.mode === 'summary' ? '参考综合分析' : '参考角色聚合'
      if (command.name === 'storyforge_document_reference_derived_start') {
        const review = await native.previewMcpReferenceDerivedStart(owner, command.args)
        pending.target = review.title
        pending.model = await captureMcpModel(native.referenceDerivedModelCategory(command.args.mode), owner.scope.projectId)
        pending.authorText = { field: { label, value: JSON.stringify({ ...review, resume: command.args.resume }, null, 2) } }
      } else {
        const review = command.name === 'storyforge_document_reference_derived_read'
          ? await native.previewMcpReferenceDerivedRead(owner, command.args)
          : await native.previewMcpReferenceDerivedDecision(owner, this.auth, command.args)
        pending.target = review.title
        const action = command.name === 'storyforge_document_reference_derived_read'
          ? { candidate: '披露候选', original: '披露原答' }[command.args.artifact.kind]
          : { adopt: '采纳候选', reject: '拒绝候选', abandon: '放弃运行' }[command.args.decision.kind]
        pending.authorText = { field: { label: `${label} · ${action} · #${command.args.runId}`, value: review.digest, proposed: review.candidate } }
      }
    }
    if (command.name === 'storyforge_document_reference_read') {
      const { readMcpReferenceRecord } = await import('./reference-records')
      const record = await readMcpReferenceRecord(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = record.value.title
      pending.authorText = { field: { label: '项目参考', value: JSON.stringify(record.value, null, 2) } }
      pending.referenceRecordReviewHash = record.valueHash
    }
    if (command.name === 'storyforge_document_reference_imported_read') {
      const { readMcpImportedReferenceRecord } = await import('./reference-records')
      const owner = await readAuthorizedWorkspace(this.auth)
      const record = await readMcpImportedReferenceRecord(owner, command.args)
      const labels = { worldview: '世界观', characters: '角色', outline: '大纲' }
      pending.target = record.value.title
      pending.authorText = { field: { label: record.sections.map(section => labels[section]).join('、'),
        value: JSON.stringify(record.value, null, 2) } }
      pending.referenceRecordReviewHash = record.valueHash
    }
    if (command.name === 'storyforge_document_reference_edit') {
      const { prepareMcpReferenceRecordEdit } = await import('./reference-records')
      const record = await prepareMcpReferenceRecordEdit(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = record.value.title
      pending.authorText = { field: { label: '项目参考', value: JSON.stringify(record.value, null, 2),
        proposed: JSON.stringify(command.args.changes, null, 2) } }
      pending.referenceRecordReviewHash = record.reviewHash
    }
    if (command.name === 'storyforge_document_reference_remove' || command.name === 'storyforge_document_reference_analysis_discard') {
      const { prepareMcpReferenceRemoval } = await import('./reference-records')
      const reviewed = await prepareMcpReferenceRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = reviewed.value.title
      pending.authorText = { field: { label: '项目参考', value: JSON.stringify(reviewed.value, null, 2) } }
      pending.referenceRecordReviewHash = reviewed.reviewHash
    }
    if (command.name === 'storyforge_document_reference_analysis_read' || command.name === 'storyforge_document_reference_analysis_activate' ||
      command.name === 'storyforge_document_reference_analysis_resume') {
      const { previewMcpReferenceAnalysis } = await import('./reference-analysis')
      const owner = await readAuthorizedWorkspace(this.auth)
      const action = command.name === 'storyforge_document_reference_analysis_read' ? 'read'
        : command.name === 'storyforge_document_reference_analysis_resume' ? 'resume' : 'activate'
      pending.referenceAnalysis = await previewMcpReferenceAnalysis(owner, command.args, action)
      if (action === 'resume') pending.model = await captureMcpModel('reference.analysis', owner.scope.projectId)
    }
    if (command.name === 'storyforge_work_style_calibration_start' || command.name === 'storyforge_work_style_calibration_read' ||
      command.name === 'storyforge_work_style_calibration_save') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const session = await this.calibrationSession()
      if (command.name === 'storyforge_work_style_calibration_start') {
        const { reviewMcpStyleCalibrationStart } = await import('./style-calibration')
        pending.styleCalibration = await reviewMcpStyleCalibrationStart(owner, command.args)
        pending.model = await captureMcpModel('style.calibrate', owner.scope.projectId)
      } else if (command.name === 'storyforge_work_style_calibration_read') pending.styleCalibration = session.reviewRead(owner, command.args)
      else pending.styleCalibration = await session.reviewSave(owner, command.args)
    }
    if (command.name === 'storyforge_device_model_connection_test') {
      const { previewMcpModelConnection } = await import('./model-settings')
      pending.modelSettings = await previewMcpModelConnection(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_model_connection_edit') {
      const { previewMcpModelConnectionEdit } = await import('./model-settings')
      pending.modelSettings = await previewMcpModelConnectionEdit(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_model_metadata_refresh') {
      const { previewMcpModelMetadata } = await import('./model-settings')
      pending.modelSettings = await previewMcpModelMetadata(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_codex_control') {
      const { previewMcpCodexControl } = await import('./model-settings')
      pending.modelSettings = await previewMcpCodexControl(this.auth, command.args)
    }
    if (command.name === 'storyforge_workspace_open') {
      const { mcpWorkspaceView } = await import('./workspace')
      mcpWorkspaceView(await readAuthorizedWorkspace(this.auth), command.args.page)
    }
    if (command.name === 'storyforge_workspace_section_open') {
      const { resolveMcpProjectSection } = await import('./project-sections')
      pending.target = resolveMcpProjectSection(await readAuthorizedWorkspace(this.auth), command.args.sectionId).label
    }
    if (command.name === 'storyforge_workspace_update_metadata') {
      const { checkMcpWorkspaceMetadataChange } = await import('./workspace')
      const owner = await readAuthorizedWorkspace(this.auth)
      checkMcpWorkspaceMetadataChange(owner, command.args)
      pending.target = owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title
    }
    if (command.name === 'storyforge_work_info_update' || command.name === 'storyforge_work_info_description_read') {
      const { prepareMcpWorkInfoUpdate, readMcpWorkInfoDescription } = await import('./work-info')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.target = owner.work.title
      pending.authorText = command.name === 'storyforge_work_info_update'
        ? { fields: prepareMcpWorkInfoUpdate(owner, command.args) }
        : { field: { label: '作品简介', value: readMcpWorkInfoDescription(owner, command.args.expectedUpdatedAt) } }
    }
    if (command.name === 'storyforge_workspace_create') {
      pending.target = command.args.title
    }
    if (command.name === 'storyforge_workspace_create_adaptation_from_original') {
      const { prepareMcpImportedAdaptation } = await import('./imported-adaptation')
      pending.importedAdaptation = await prepareMcpImportedAdaptation(this.auth, command.args.creation)
      pending.target = pending.importedAdaptation.title
    }
    if (command.name === 'storyforge_workspace_create_motion_drama' || command.name === 'storyforge_workspace_create_motion_drama_from_file') {
      const { checkMotionCreationTarget, checkMotionCreationSource } = await import('./motion-create')
      const targetSpec = checkMotionCreationTarget(command.args)
      const source = command.name === 'storyforge_workspace_create_motion_drama' ? checkMotionCreationSource(command.args.source) : undefined
      pending.target = command.args.title
      pending.motion = { stage: 'create', targets: [`${command.args.title} · 原著`, command.args.title],
        draft: JSON.stringify({ targetSpec, source }, null, 2) }
    }
    if (command.name === 'storyforge_work_append_original') {
      const { assertMcpOriginalAppendOwner } = await import('./original-import')
      const owner = await readAuthorizedWorkspace(this.auth)
      assertMcpOriginalAppendOwner(owner)
      pending.target = owner.work.title
    }
    if (command.name === 'storyforge_story_core_field_read' || command.name === 'storyforge_story_core_field_save') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { previewMcpStoryCoreSave, readMcpStoryCoreField } = await import('./story-core')
      const read = command.name === 'storyforge_story_core_field_save' ? await previewMcpStoryCoreSave(owner, command.args)
        : await readMcpStoryCoreField(owner, command.args)
      pending.authorText = { field: { label: read.label, value: read.witness.value,
        proposed: command.name === 'storyforge_story_core_field_save' ? command.args.value : undefined } }
    }
    if (command.name === 'storyforge_story_core_generate') {
      const { previewMcpStoryCoreGeneration, STORY_CORE_MCP_MODEL } = await import('./story-core-generation')
      const target = await previewMcpStoryCoreGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: { label: [target.label, target.source.group?.name].filter(Boolean).join(' · '), value: target.witness.value },
        generation: { mode: command.args.mode, instruction: command.args.authorInstruction } }
      pending.model = await captureMcpModel(STORY_CORE_MCP_MODEL)
    }
    if (command.name === 'storyforge_story_core_candidate_read' || command.name === 'storyforge_story_core_candidate_revise'
      || command.name === 'storyforge_story_core_candidate_decide') {
      const { previewMcpStoryCoreCandidateChange, readMcpStoryCoreCandidate } = await import('./story-core-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const current = command.name === 'storyforge_story_core_candidate_read' ? await readMcpStoryCoreCandidate(owner, command.args)
        : await previewMcpStoryCoreCandidateChange(owner, command.args)
      pending.authorText = { field: { label: current.candidate.payload.label, value: current.draft.value,
        proposed: command.name === 'storyforge_story_core_candidate_revise' ? command.args.value : undefined },
        candidateDecision: command.name === 'storyforge_story_core_candidate_decide' ? command.args.decision : undefined }
    }
    if (command.name === 'storyforge_story_core_response_read') {
      const { readMcpStoryCoreResponse } = await import('./story-core-generation')
      const { field } = await readMcpStoryCoreResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: { label: field } }
    }
    if (command.name === 'storyforge_work_chapter_open') {
      const { bindMcpChapterOpening, prepareMcpChapterOpen } = await import('./chapter-opening')
      const plan = await prepareMcpChapterOpen(await readAuthorizedWorkspace(this.auth), command.args)
      pending.chapterOpening = plan.review
      pending.chapterOpeningIntent = bindMcpChapterOpening(plan.review)
      pending.chapterOpeningHash = plan.hash
    }
    if (command.name === 'storyforge_work_chapter_organization_focus_change') {
      const { previewMcpChapterOrganizationFocus } = await import('./chapter-organization')
      const { title, field } = await previewMcpChapterOrganizationFocus(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = title
      pending.authorText = { field }
    }
    if (command.name === 'storyforge_work_layout_change') {
      const { previewMcpWorkPanelLayout } = await import('./work-panel-layout')
      const { panel, collapsed, width, stacked } = previewMcpWorkPanelLayout(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      const { change } = command.args
      const current = stacked ? '已展开 · 窄屏排列' : `已展开 · ${width} px`
      pending.authorText = { field: { label: panel === 'chapters' ? '章节侧栏' : '大纲侧栏',
        value: collapsed ? '已收起' : current,
        proposed: change.kind === 'resize' ? `调整为 ${change.width} px` : change.kind === 'expand' ? '展开侧栏' : '收起侧栏' } }
    }
    if (command.name === 'storyforge_world_map_view_change' || command.name === 'storyforge_world_map_view_export_png') {
      const { reviewMcpMapViewChange, reviewMcpMapViewExport } = await import('./world-map-view')
      const owner = await readAuthorizedWorkspace(this.auth)
      const field = command.name === 'storyforge_world_map_view_change'
        ? await reviewMcpMapViewChange(this.auth, owner, command.args)
        : await reviewMcpMapViewExport(this.auth, owner, command.args)
      pending.authorText = { field: { ...field, currentView: true } }
    }
    if (command.name === 'storyforge_world_map_view_offshore_read') {
      const { reviewMcpMapOffshoreLocations } = await import('./world-map-view')
      const field = await reviewMcpMapOffshoreLocations(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: { ...field, currentView: true } }
    }
    if (command.name === 'storyforge_work_chapter_save') {
      const { describeMcpTextChanges, previewMcpChapterSave } = await import('./author-text')
      const { detail, change, unchanged, comparison, comparisonHash } = await previewMcpChapterSave(await readAuthorizedWorkspace(this.auth), this.auth, command.args)
      pending.target = [pending.target, detail.title].filter(Boolean).join(' / ')
      pending.chapterComparisonHash = comparisonHash
      pending.authorText = unchanged ? { unchanged } : { changes: describeMcpTextChanges([change]), comparePolish: comparison && { warnings: comparison.warnings } }
    }
    if (command.name === 'storyforge_device_feedback_submit') {
      const { prepareMcpFeedbackReport } = await import('./feedback')
      pending.feedbackReport = await prepareMcpFeedbackReport(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_feedback_diagnostics') {
      const { previewMcpFeedbackDiagnostics } = await import('./feedback')
      pending.feedbackDiagnostics = await previewMcpFeedbackDiagnostics(this.auth)
    }
    if (command.name === 'storyforge_device_feedback_action') {
      const { prepareMcpFeedbackAction } = await import('./feedback')
      pending.feedbackAction = prepareMcpFeedbackAction(this.auth, command.args.action)
    }
    if (command.name === 'storyforge_community_work_submit') {
      const { prepareMcpCommunitySubmission } = await import('./community-works')
      pending.communitySubmission = await prepareMcpCommunitySubmission(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_community_works_action') {
      const { prepareMcpCommunityAction } = await import('./community-works')
      pending.communityAction = await prepareMcpCommunityAction(this.auth, command.args)
    }
    if (command.name === 'storyforge_project_cloud_backup_upload') {
      const { prepareMcpCloudBackupUpload } = await import('./cloud-backup-upload')
      pending.cloudBackupUpload = await prepareMcpCloudBackupUpload(await readAuthorizedWorkspace(this.auth), this.auth)
    }
    if (command.name === 'storyforge_project_cloud_backup_end_waiting') {
      const { reviewMcpCloudBackupEndWaiting } = await import('./cloud-backup-upload')
      pending.cloudBackupEndWaiting = reviewMcpCloudBackupEndWaiting(await readAuthorizedWorkspace(this.auth), command.args.reference)
    }
    if (command.name === 'storyforge_device_cloud_backup_control') {
      const { reviewMcpDeviceCloudBackupControl } = await import('./device-cloud-backup')
      pending.cloudBackupControl = await reviewMcpDeviceCloudBackupControl(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_cloud_backup_restore') {
      const { prepareMcpAccountCloudBackupRestore } = await import('./device-cloud-backup')
      pending.cloudBackupRestore = await prepareMcpAccountCloudBackupRestore(this.auth, command.args.backupRef, command.args.revision)
    }
    if (command.name === 'storyforge_project_cloud_backup_restore') {
      const { prepareMcpCloudBackupRestore } = await import('./cloud-backup')
      pending.cloudBackupRestore = await prepareMcpCloudBackupRestore(await readAuthorizedWorkspace(this.auth), this.auth, command.args.revision)
    }
    if (command.name === 'storyforge_project_auto_snapshot_retry') {
      const { requireMcpAutomaticRetry } = await import('./snapshots')
      const { AUTHOR_AUTO_BACKUP_LABEL } = await import('../../stores/backup')
      const status = await requireMcpAutomaticRetry(await readAuthorizedWorkspace(this.auth), command.args.expectedRevision)
      pending.snapshot = { label: AUTHOR_AUTO_BACKUP_LABEL, type: 'auto', problem: status.problem, maintenance: status.maintenance }
    }
    if (command.name === 'storyforge_project_snapshot_create') pending.snapshot = { label: command.args.label }
    if (command.name === 'storyforge_project_snapshot_export' || command.name === 'storyforge_project_snapshot_restore'
      || command.name === 'storyforge_project_snapshot_delete') {
      const { requireMcpSnapshot } = await import('./snapshots')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.snapshot = (await requireMcpSnapshot(owner, command.args, this.auth.signal)).detail
    }
    await this.prepareManuscriptAndNodeReview(command, pending)
    await this.prepareWorldAndContinuityReview(command, pending)
    await this.prepareProductionReview(command, pending)
    await this.prepareWorldReleaseReview(command, pending)
    assertMcpAuthorization(this.auth)
    this.pending.set(row.id, pending)
    this.publishApprovals()
    return { state: 'awaiting_author', operationId: row.id }
  }

  private async prepareManuscriptAndNodeReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    const { receipt: row } = pending
    if (command.name === 'storyforge_work_entity_rename_preview') {
      const { describeMcpEntityRenameTarget } = await import('./entity-rename')
      const owner = await readAuthorizedWorkspace(this.auth)
      const entity = await describeMcpEntityRenameTarget(owner, command.args.entity)
      pending.authorText = { entityRename: { target: command.args.entity, workTitle: owner.work.title, oldName: entity.name,
        newName: command.args.newName.normalize('NFKC').trim() } }
    }
    if (command.name === 'storyforge_work_entity_rename_apply') {
      const { previewOperationId, previewHash, entity, newName } = command.args
      const original = await readMcpReceipt(this.auth.scopeKey, previewOperationId)
      if (original?.name !== 'storyforge_work_entity_rename_preview' || original.state !== 'completed') throw mcpUnavailable()
      if ((original.result as { previewHash?: string } | undefined)?.previewHash !== previewHash
        || original.inputHash !== await hashCanonicalValue({ requestKey: original.requestKey, entity, newName })) {
        throw new McpActionError('conflict', 'Use the exact name and target of the approved entity rename preview.')
      }
      const api = await import('./entity-rename')
      const owner = await readAuthorizedWorkspace(this.auth)
      const preview = await api.prepareMcpEntityRename(owner, this.auth, command.args)
      pending.entityRenamePreview = preview
      const { chapterReplacementCount, structuredCounts, manualReview, warnings } = preview
      pending.authorText = { entityRename: { target: entity, workTitle: owner.work.title, oldName: preview.entity.name, newName: preview.newName,
        impact: { chapterReplacementCount, structuredCounts, manualReview, warnings } },
      changes: api.describeMcpEntityRenameChanges(preview.changes) }
    }
    if (command.name === 'storyforge_work_entity_rename_undo') {
      const api = await import('./entity-rename')
      const owner = await readAuthorizedWorkspace(this.auth)
      const saved = await api.prepareMcpEntityRenameUndo(owner, this.auth, command.args)
      pending.entityRenameUndo = saved
      pending.authorText = { entityRename: { target: saved.patch.entity, workTitle: owner.work.title,
        oldName: saved.patch.newName, newName: saved.patch.oldName, snapshotId: saved.snapshotId },
      changes: api.describeMcpEntityRenameChanges(saved.patch.changes, 'undo') }
    }
    if (command.name === 'storyforge_work_manuscript_replace_preview' || command.name === 'storyforge_work_manuscript_replace_apply') {
      const api = await import('./manuscript-replace')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { query, replacement, target, caseSensitive, wholeWord, useRegex } = command.args
      pending.authorText = { query, replacement, caseSensitive, wholeWord, useRegex,
        manuscript: await api.describeMcpManuscriptReplaceTarget(owner, target) }
      if (command.name === 'storyforge_work_manuscript_replace_apply') {
        const { requestKey: _applyKey, previewOperationId, previewHash, ...request } = command.args
        const original = await readMcpReceipt(this.auth.scopeKey, previewOperationId)
        const preview = original?.result as { previewHash?: unknown; sourceRevision?: unknown } | undefined
        if (original?.name !== 'storyforge_work_manuscript_replace_preview' || original.state !== 'completed'
          || typeof preview?.sourceRevision !== 'string') throw mcpUnavailable()
        if (preview.previewHash !== previewHash
          || original.inputHash !== await hashCanonicalValue({ requestKey: original.requestKey, ...request })) {
          throw new McpActionError('conflict', 'Use exactly the query, scope and replacement of the approved manuscript preview.')
        }
        pending.manuscriptReplacement = await api.prepareMcpManuscriptReplacement(
          owner, this.auth, request, preview.sourceRevision, previewHash)
        const { describeMcpTextChanges } = await import('./author-text')
        pending.authorText.changes = describeMcpTextChanges(pending.manuscriptReplacement.changes)
      }
    }
    if (command.name === 'storyforge_work_text_replace_preview' || command.name === 'storyforge_work_text_replace_apply') {
      const api = await import('./author-text')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { query, replacement, targets, caseSensitive } = command.args
      const worldGroupName = await api.checkMcpReplacementTarget(owner, command.args)
      pending.authorText = { query, replacement, targets, worldGroupName, caseSensitive }
      if (command.name === 'storyforge_work_text_replace_apply') {
        const { preview } = await api.checkMcpTextReplacement(owner, command.args)
        pending.authorText.changes = api.describeMcpTextChanges(preview.changes)
        pending.authorText.protectedNames = preview.protectedNames
      }
    }
    if (command.name === 'storyforge_work_text_replace_undo') {
      const { prepareMcpTextReplacementUndo, describeMcpTextChanges } = await import('./author-text')
      const { receipt, reviewHash } = await prepareMcpTextReplacementUndo(await readAuthorizedWorkspace(this.auth), command.args)
      pending.replacementUndoReviewHash = reviewHash
      pending.authorText = { replacementUndo: { snapshotId: receipt.snapshotId },
        changes: describeMcpTextChanges(receipt.changes).map(change => ({ ...change, before: change.after, after: change.before })) }
    }
    if (command.name === 'storyforge_document_import_prepare') {
      const { checkMcpDocumentTarget } = await import('./document-import')
      const { kind: target, ...selection } = await checkMcpDocumentTarget(await readAuthorizedWorkspace(this.auth), command.args.target)
      pending.document = { target, ...selection, manualChunkChars: command.args.manualChunkChars }
    }
    if (command.name === 'storyforge_document_import_original_restore') {
      const { checkMcpDocumentOriginalRestore } = await import('./document-import')
      const session = await checkMcpDocumentOriginalRestore(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = { target: session.importTarget, filename: session.filename, hash: session.originalSha256 }
    }
    if (command.name === 'storyforge_document_import_parse_next') {
      const { checkMcpDocumentNext } = await import('./document-import')
      const { session, chunk } = await checkMcpDocumentNext(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = { target: session.importTarget, filename: session.filename, chunkIndex: chunk.index,
        charCount: chunk.charCount, hash: chunk.sourceTextHash }
      pending.model = await captureMcpModel('import.parse-chunk')
    }
    if (command.name === 'storyforge_document_import_candidate_read' || command.name === 'storyforge_document_import_candidate_adopt') {
      const api = await import('./document-import')
      const original = await api.readMcpDocumentCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      const { session, candidate } = original
      pending.document = { target: session.importTarget, filename: session.filename, chunkIndex: candidate.chunkIndex,
        hash: candidate.candidateHash }
      if (command.name === 'storyforge_document_import_candidate_adopt') {
        if (session.chunks[candidate.chunkIndex]?.durableParse?.confirmation) {
          throw new McpActionError('conflict', 'The native chunk already has an author confirmation. Read its import status.')
        }
        const reviewed = await api.prepareMcpDocumentCandidateAdoption(original, command.args.reviewedResult)
        pending.document.hasReviewedEdits = command.args.reviewedResult !== undefined
        pending.document.candidateResult = reviewed.reviewedResult
        pending.document.characterMatches = reviewed.characterMatches
        pending.documentApprovalHash = reviewed.approvalHash
        pending.documentReviewedResultHash = reviewed.reviewedResultHash
      }
    }
    if (command.name === 'storyforge_document_import_response_export') {
      const { readMcpDocumentResponse } = await import('./document-import')
      const response = await readMcpDocumentResponse(await readAuthorizedWorkspace(this.auth), command.args, this.auth.signal)
      pending.document = { filename: response.filename, chunkIndex: command.args.chunkIndex, hash: response.sha256, responseExcerpt: response.excerpt }
    }
    if (command.name === 'storyforge_document_import_original_export') {
      const { readMcpOriginalDocument } = await import('./document-import')
      const { session, file: original } = await readMcpOriginalDocument(await readAuthorizedWorkspace(this.auth), command.args.sessionId, this.auth.signal)
      const hash = session.sourceSha256 ?? await hashMcpFile(original.blob, this.auth.signal)
      if (command.args.expectedSha256 !== undefined && command.args.expectedSha256 !== hash) {
        throw new McpActionError('conflict', 'The document does not match the requested original file digest.')
      }
      pending.document = { filename: original.filename, hash }
    }
    if (command.name === 'storyforge_document_import_cancel') {
      const { checkMcpDocumentCancellation } = await import('./document-import')
      const session = await checkMcpDocumentCancellation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = { target: session.importTarget, filename: session.filename }
    }
    if (command.name === 'storyforge_document_import_clear') {
      const { prepareMcpDocumentCleanup } = await import('./document-import')
      const reviewed = await prepareMcpDocumentCleanup(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = { target: reviewed.session.importTarget, filename: reviewed.session.filename,
        cleanup: { logCount: reviewed.impact.logCount, originalBytes: reviewed.impact.original?.size ?? null } }
      pending.documentApprovalHash = reviewed.reviewHash
    }
    if (command.name === 'storyforge_document_import_reference_analysis_start') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { checkMcpImportedReferenceAnalysis } = await import('./document-import')
      const { session, depth, title } = await checkMcpImportedReferenceAnalysis(owner, command.args)
      pending.document = { target: 'reference', filename: session.filename, depth }
      pending.target = [pending.target, title].filter(Boolean).join(' / ')
      if (depth === 'deep') pending.model = await captureMcpModel('reference.analysis', owner.scope.projectId)
    }
    if (command.name === 'storyforge_document_import_apply_to_project') {
      const { prepareMcpDocumentProjectReuse } = await import('./document-reuse')
      const reviewed = await prepareMcpDocumentProjectReuse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = reviewed.consent
      pending.documentApprovalHash = reviewed.reviewHash
    }
    if (command.name === 'storyforge_document_import_apply_to_reference') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { prepareMcpDocumentReferenceReuse } = await import('./document-reuse')
      const reviewed = await prepareMcpDocumentReferenceReuse(owner, this.auth, command.args)
      pending.document = reviewed.consent
      pending.documentApprovalHash = reviewed.reviewHash
      if (command.args.depth === 'deep') pending.model = await captureMcpModel('reference.analysis', owner.scope.projectId)
    }
    if (command.name === 'storyforge_document_import_codex_review' || command.name === 'storyforge_document_import_codex_adopt') {
      const { prepareMcpDocumentCodexReview } = await import('./document-codex-review')
      const { document, reviewHash } = await prepareMcpDocumentCodexReview(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = { target: 'project', filename: document.filename, worldGroupName: document.worldGroupName,
        hash: reviewHash, candidateResult: document }
      pending.documentApprovalHash = reviewHash
    }
    if (command.name === 'storyforge_document_import_report_export') {
      const { readMcpDocumentReport } = await import('./document-import')
      const { session } = await readMcpDocumentReport(await readAuthorizedWorkspace(this.auth), command.args)
      pending.document = { target: session.target, filename: session.title }
    }
    if (command.name === 'storyforge_work_world_derive') {
      const { checkMcpNovelWorldPreview } = await import('./derivation')
      const { preview } = await checkMcpNovelWorldPreview(await readAuthorizedWorkspace(this.auth), this.auth, command.args.sourcePreviewHash)
      pending.target = preview.workTitle
    }
    if (command.name === 'storyforge_work_chapter_read') {
      const { readMcpChapter } = await import('./chapters')
      const { detail } = await readMcpChapter(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, detail.title].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_work_note_read') {
      const { readMcpWorkNote } = await import('./work-notes')
      const note = await readMcpWorkNote(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: { label: note.label, value: note.text } }
    }
    if (command.name === 'storyforge_work_chapter_status_change') {
      const { prepareMcpChapterStatus } = await import('./chapter-status')
      const preview = await prepareMcpChapterStatus(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: preview }
    }
    if (command.name === 'storyforge_work_chapter_perspective_change') {
      const { prepareMcpChapterPerspective } = await import('./chapter-perspective')
      const { field, approval } = await prepareMcpChapterPerspective(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field }
      pending.chapterPerspectiveApproval = approval
    }
    if (command.name === 'storyforge_longform_completion_commit') {
      const { inspectMcpLongformCompletion } = await import('./longform-completion')
      const preview = await inspectMcpLongformCompletion(await readAuthorizedWorkspace(this.auth), command.args.expectedContentHash)
      pending.authorText = { field: { label: preview.title,
        value: `${preview.chapterCount} 个章纲 · ${preview.words.toLocaleString()} 字 · 目标 ${preview.targetWordCount.toLocaleString()} 字`,
        proposed: '我已核对全书目标、结局、卷章覆盖与必要修订，确认当前作品可以交付。',
      } }
    }
    if (command.name === 'storyforge_work_note_change') {
      const { prepareMcpWorkNoteChange } = await import('./work-notes')
      const prepared = await prepareMcpWorkNoteChange(this.auth, await readAuthorizedWorkspace(this.auth), command.args.change)
      pending.authorText = { field: prepared.review }
      pending.workNoteApprovalRevision = prepared.revision
    }
    if (command.name === 'storyforge_work_outline_read') {
      const { readMcpOutline } = await import('./outline')
      const detail = await readMcpOutline(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, detail.title].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_work_outline_write') {
      const { previewMcpOutlineWrite } = await import('./outline')
      const { review, reviewHash } = await previewMcpOutlineWrite(await readAuthorizedWorkspace(this.auth), command.args)
      pending.outline = review
      pending.outlineReviewHash = reviewHash
    }
    if (command.name === 'storyforge_work_outline_generation_start' || command.name === 'storyforge_work_outline_generation_read'
      || command.name === 'storyforge_work_outline_generation_change') {
      const api = await import('./outline-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_outline_generation_start') {
        pending.outlineGenerationStart = await api.prepareMcpOutlineGenerationStart(owner, command.args)
        pending.outlineGeneration = pending.outlineGenerationStart.review
        pending.model = await captureMcpModel(pending.outlineGenerationStart.category, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_outline_generation_change') {
        const { review, hash } = await api.prepareMcpOutlineGenerationChange(owner, command.args)
        pending.outlineGeneration = review
        pending.outlineGenerationChangeHash = hash
      } else pending.outlineGeneration = (await api.readMcpOutlineGenerationPart(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_outline_batch_start' || command.name === 'storyforge_work_outline_batch_read'
      || command.name === 'storyforge_work_outline_batch_change') {
      const api = await import('./outline-batch')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_outline_batch_start') {
        pending.outlineBatchStart = await api.prepareMcpOutlineBatchStart(owner, command.args)
        pending.outlineBatch = pending.outlineBatchStart.review
        pending.outlineBatchRecovery = { batchGroupId: api.mcpOutlineBatchId(row.id) }
        pending.model = await captureMcpModel(pending.outlineBatchStart.modelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_outline_batch_change') {
        pending.outlineBatchChange = await api.prepareMcpOutlineBatchChange(owner, command.args)
        pending.outlineBatch = pending.outlineBatchChange.review
        pending.outlineBatchRecovery = { batchGroupId: command.args.batchGroupId, decision: command.args.decision,
          runIds: pending.outlineBatchChange.selected.map(run => run.runId) }
      } else pending.outlineBatch = (await api.readMcpOutlineBatchPart(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_scene_outline_read') {
      const { readMcpSceneOutline } = await import('./scene-outline')
      const { meta } = await readMcpSceneOutline(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, meta.chapterTitle].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_work_scene_outline_workshop_read' || command.name === 'storyforge_work_scene_outline_workshop_change'
      || command.name === 'storyforge_work_scene_outline_workshop_generate') {
      const api = await import('./outline-workshop')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_scene_outline_workshop_read') {
        const { title, part } = await api.readMcpOutlineWorkshopPart(owner, command.args)
        pending.target = [pending.target, title].filter(Boolean).join(' / ')
        pending.authorText = { field: { label: '披露工坊中的原始内容', value: part.content, currentView: true } }
      } else if (command.name === 'storyforge_work_scene_outline_workshop_change') {
        const { current, field } = await api.prepareMcpOutlineWorkshopChange(owner, command.args)
        pending.target = [pending.target, current.summary.chapterTitle].filter(Boolean).join(' / ')
        pending.authorText = { field }
      } else {
        const { current, fields, promptHash, category } = await api.prepareMcpOutlineWorkshopGeneration(owner, command.args)
        pending.target = [pending.target, current.summary.chapterTitle].filter(Boolean).join(' / ')
        pending.authorText = { fields }
        pending.outlineWorkshopPromptHash = promptHash
        pending.model = await captureMcpModel(category, owner.scope.projectId)
      }
    }
    if (command.name === 'storyforge_work_editor_settings_search') {
      const { prepareMcpEditorSettingLookup } = await import('./editor-setting-lookup')
      const preview = await prepareMcpEditorSettingLookup(await readAuthorizedWorkspace(this.auth), command.args)
      const { content } = preview
      pending.editorSettingLookupHash = preview.hash
      pending.target = [pending.target, content.chapterTitle, content.worldGroupName].filter(Boolean).join(' / ')
      pending.authorText = { field: { label: content.query, value: content.results.map(match => match.name).join('\n') } }
    }
    if (command.name === 'storyforge_work_text_comparison_copy') {
      const { prepareMcpTextComparisonCopy } = await import('./text-comparison')
      pending.comparisonClipboard = prepareMcpTextComparisonCopy(await readAuthorizedWorkspace(this.auth), command.args).review
    }
    if (command.name === 'storyforge_work_markdown_source_copy' || command.name === 'storyforge_work_markdown_source_view'
      || command.name === 'storyforge_work_markdown_source_edit_open') {
      const { readMcpEditableMarkdownSource, readMcpMarkdownSource } = await import('./markdown-source')
      const owner = await readAuthorizedWorkspace(this.auth)
      const source = command.name === 'storyforge_work_markdown_source_edit_open'
        ? readMcpEditableMarkdownSource(owner, command.args).source : readMcpMarkdownSource(owner, command.args)
      pending.authorText = { field: { label: source.label, value: source.value, currentView: true },
        ...(command.name === 'storyforge_work_markdown_source_view' && { markdownMode: command.args.mode }),
        ...(command.name === 'storyforge_work_markdown_source_edit_open' && { markdownMode: 'editing' }) }
    }
    if (command.name === 'storyforge_work_scene_outline_acknowledge_summary') {
      const { prepareMcpSceneSummaryReview } = await import('./scene-outline')
      const { label, review } = await prepareMcpSceneSummaryReview(await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: { label, value: review.previousSummary, proposed: review.summary } }
    }
    if (command.name === 'storyforge_work_scene_outline_coordination_apply') {
      const { prepareMcpChapterCoordination } = await import('./chapter-coordination')
      const plan = await prepareMcpChapterCoordination(await readAuthorizedWorkspace(this.auth), command.args)
      pending.chapterCoordination = plan
      pending.authorText = { field: { label: plan.label, value: JSON.stringify(plan.direction.before, null, 2),
        proposed: JSON.stringify(plan.direction.after, null, 2) } }
    }
    if (command.name === 'storyforge_work_scene_outline_write') {
      const { previewMcpSceneWrite } = await import('./scene-outline')
      pending.detailedScene = await previewMcpSceneWrite(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_read'
      || command.name === 'storyforge_work_outline_chunked_change') {
      const api = await import('./outline-chunked')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_outline_chunked_start') {
        const plan = await api.prepareMcpChunkedOutlineStart(owner, command.args)
        pending.chunkedOutline = plan.review
        pending.chunkedOutlineStartHash = plan.hash
        pending.model = await captureMcpModel(plan.category, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_outline_chunked_change') {
        const plan = await api.prepareMcpChunkedOutlineChange(owner, command.args)
        pending.chunkedOutline = plan.review
        if (plan.category) pending.model = await captureMcpModel(plan.category, owner.scope.projectId)
      } else pending.chunkedOutline = (await api.readMcpChunkedOutlinePart(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_scene_outline_batch_start' || command.name === 'storyforge_work_scene_outline_batch_read'
      || command.name === 'storyforge_work_scene_outline_batch_change') {
      const api = await import('./scene-outline-batch')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_scene_outline_batch_start') {
        const plan = await api.prepareMcpSceneOutlineBatchStart(owner, command.args)
        pending.sceneOutlineBatch = plan.review
        pending.sceneOutlineBatchStartHash = plan.hash
        if (plan.eligible.length) pending.model = await captureMcpModel('detail.enhance', owner.scope.projectId)
      } else if (command.name === 'storyforge_work_scene_outline_batch_change') {
        pending.sceneOutlineBatch = (await api.prepareMcpSceneOutlineBatchChange(owner, command.args)).review
      } else pending.sceneOutlineBatch = (await api.readMcpSceneOutlineBatchPart(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_scene_outline_generate') {
      const { previewMcpSceneGeneration } = await import('./scene-generation')
      const { node } = await previewMcpSceneGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, node.title].filter(Boolean).join(' / ')
      pending.sceneGeneration = { mode: command.args.mode, summary: node.summary }
      pending.model = await captureMcpModel(command.args.mode === 'scenes' ? 'detail.scene' : 'detail.enhance')
    }
    if (command.name === 'storyforge_work_scene_outline_candidate_read' || command.name === 'storyforge_work_scene_outline_candidate_decide') {
      const { requireMcpSceneCandidate } = await import('./scene-generation')
      const { outline, candidate, status } = await requireMcpSceneCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, outline.chapterTitle].filter(Boolean).join(' / ')
      const decision = command.name === 'storyforge_work_scene_outline_candidate_decide' ? command.args.decision : undefined
      if (decision === 'adopt' && !status.adoptable) throw new McpActionError('invalid_input', 'Repair the native candidate before adopting it.')
      pending.sceneGeneration = { mode: candidate.operation, decision, draft: decision ? candidate.output : undefined }
    }
    if (command.name === 'storyforge_work_scene_outline_candidate_revise') {
      const { previewMcpSceneRevision } = await import('./scene-generation')
      const { outline, candidate } = await previewMcpSceneRevision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, outline.chapterTitle].filter(Boolean).join(' / ')
      pending.sceneGeneration = { mode: candidate.operation, draft: candidate.output, revisedDraft: command.args.draft }
    }
    if (command.name === 'storyforge_work_scene_outline_response_read') {
      const { readMcpSceneResponse } = await import('./scene-generation')
      const response = await readMcpSceneResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, response.title].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_screenplay_generate') {
      const { prepareMcpScreenplayGeneration } = await import('./screenplay')
      const { screenplayStageModelCategoryV1 } = await import('../screenplay/durable-production')
      const prepared = await prepareMcpScreenplayGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = prepared.review
      pending.screenplayReviewHash = prepared.reviewHash
      pending.model = await captureMcpModel(screenplayStageModelCategoryV1(command.args.stage))
    }
    if (command.name === 'storyforge_screenplay_start') {
      const { prepareMcpScreenplayStart } = await import('./screenplay')
      const approved = await prepareMcpScreenplayStart(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = { stage: 'start-production', manifestHash: approved.root.activeSourceManifestHash, targets: approved.targets }
    }
    if (command.name === 'storyforge_screenplay_scene_edit') {
      const { prepareMcpScreenplaySceneEdit } = await import('./screenplay-editor')
      const prepared = await prepareMcpScreenplaySceneEdit(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = prepared.review
      pending.screenplayReviewHash = prepared.reviewHash
    }
    if (command.name === 'storyforge_screenplay_scene_read' || command.name === 'storyforge_screenplay_scene_status') {
      const api = await import('./screenplay')
      const owner = await readAuthorizedWorkspace(this.auth)
      const scene = command.name === 'storyforge_screenplay_scene_status'
        ? await api.previewMcpScreenplaySceneStatus(owner, command.args)
        : await api.requireMcpScreenplayScene(owner, command.args)
      pending.target = [pending.target, scene.location].filter(Boolean).join(' / ')
      pending.screenplay = { stage: command.name === 'storyforge_screenplay_scene_status' ? command.args.status : 'read-scene',
        targets: [scene.stableKey + ' / ' + scene.revision],
      }
    }
    if (command.name === 'storyforge_screenplay_release_publish') {
      const { checkMcpScreenplayRelease } = await import('./screenplay')
      const draft = await checkMcpScreenplayRelease(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = { stage: 'publish', manifestHash: draft.sourceManifestHash, publication: draft }
    }
    if (command.name === 'storyforge_screenplay_candidate_read') {
      const { prepareMcpScreenplayCandidateRead } = await import('./screenplay')
      const { candidate, workingDraft, intent, reviewHash } = await prepareMcpScreenplayCandidateRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplayReviewHash = reviewHash
      pending.screenplay = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash,
        targets: ['#' + command.args.runId, candidate.candidateHash],
        draft: workingDraft?.text ?? (command.args.format === 'frozen-author-payload' ? JSON.stringify(intent?.authorPayload, null, 2) : undefined) }
    }
    if (command.name === 'storyforge_screenplay_task_close') {
      const { previewMcpScreenplayTaskClose } = await import('./screenplay')
      const task = await previewMcpScreenplayTaskClose(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = { stage: task.stage, targets: ['#' + task.runId] }
    }
    if (command.name === 'storyforge_screenplay_candidate_decide') {
      const { previewMcpScreenplayDecision } = await import('./screenplay')
      const reviewed = await previewMcpScreenplayDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplayReviewHash = reviewed.reviewHash
      pending.screenplay = { stage: reviewed.current.candidate.stage, manifestHash: reviewed.current.candidate.sourceManifestHash,
        decision: command.args.decision, draft: JSON.stringify(reviewed.payload, null, 2), replaceDownstream: reviewed.replaceDownstream,
        targets: ['#' + command.args.runId, reviewed.current.candidate.candidateHash],
        recovery: command.args.recoverOperationId !== undefined,
      }
    }
    if (command.name === 'storyforge_character_read') {
      const { readMcpCharacter } = await import('./characters')
      const character = await readMcpCharacter(await readAuthorizedWorkspace(this.auth), command.args)
      pending.character = { label: character.name, before: { roleWeight: character.roleWeight, moralAxis: character.moralAxis, orderAxis: character.orderAxis } }
    }
    if (command.name === 'storyforge_character_create' || command.name === 'storyforge_character_update') {
      const { previewMcpCharacterChange } = await import('./characters')
      const { review, approvalHash } = await previewMcpCharacterChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.character = review
      pending.characterApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_character_remove') {
      const { prepareMcpCharacterRemoval } = await import('./character-removal')
      const { review, approvalHash } = await prepareMcpCharacterRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.character = review
      pending.characterApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_character_relation_graph_read') {
      const { readMcpRelationshipGraph } = await import('./character-relations')
      pending.character = (await readMcpRelationshipGraph(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_character_relation_read') {
      const { readMcpCharacterRelation } = await import('./character-relations')
      const row = await readMcpCharacterRelation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.character = { label: row.label, before: { fromCharacterId: row.fromCharacterId, toCharacterId: row.toCharacterId, relationType: row.relationType } }
    }
    if (command.name === 'storyforge_character_relation_extract_start' || command.name === 'storyforge_character_relation_extract_read'
      || command.name === 'storyforge_character_relation_extract_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-relation-extract')
      if (command.name === 'storyforge_character_relation_extract_start') {
        pending.character = (await native.previewMcpRelationExtractionStart(owner, command.args)).review
        pending.model = await captureMcpModel(native.characterRelationModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_character_relation_extract_read') {
        pending.character = (await native.readMcpRelationExtractionAttachment(owner, command.args)).review
      } else pending.character = (await native.previewMcpRelationExtractionDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_character_lifecycle_generate') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-lifecycle')
      const { review } = await native.previewMcpCharacterLifecycle(owner, command.args)
      pending.character = { label: review.title, before: { narrativeStatus: review.currentStatus },
        after: { narrativeStatus: review.targetStatus, ...(command.args.authorInstruction && { instruction: command.args.authorInstruction }) },
        links: review.evidence.map(item => ({ field: item.table, id: item.id, title: item.title })) }
      pending.model = await captureMcpModel(native.CHARACTER_LIFECYCLE_MCP_MODEL, owner.scope.projectId)
    }
    if (command.name === 'storyforge_character_generation_start' || command.name === 'storyforge_character_generation_read'
      || command.name === 'storyforge_character_generation_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-generation')
      if (command.name === 'storyforge_character_generation_start') {
        pending.character = (await native.previewMcpCharacterGeneration(owner, command.args)).review
        pending.model = await captureMcpModel(native.characterGenerationModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_character_generation_read') {
        pending.character = (await native.readMcpCharacterGenerationAttachment(owner, command.args)).review
      } else pending.character = (await native.previewMcpCharacterGenerationDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_character_supplement_start' || command.name === 'storyforge_character_supplement_read'
      || command.name === 'storyforge_character_supplement_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-supplement')
      if (command.name === 'storyforge_character_supplement_start') {
        pending.character = (await native.previewMcpCharacterSupplementStart(owner, command.args)).review
        pending.model = await captureMcpModel(native.characterSupplementModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_character_supplement_read') {
        pending.character = (await native.readMcpCharacterSupplementAttachment(owner, command.args)).review
      } else pending.character = (await native.previewMcpCharacterSupplementDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_storyline_progress_start' || command.name === 'storyforge_work_storyline_progress_read'
      || command.name === 'storyforge_work_storyline_progress_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./storyline-progress')
      if (command.name === 'storyforge_work_storyline_progress_start') {
        pending.character = (await native.previewMcpStorylineProgressStart(owner, command.args)).review
        pending.model = await captureMcpModel(native.storylineProgressModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_storyline_progress_read') {
        pending.character = (await native.readMcpStorylineProgressAttachment(owner, command.args)).review
      } else pending.character = (await native.previewMcpStorylineProgressDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_character_driven_read') {
      const { prepareMcpCharacterDrivenRead } = await import('./character-driven')
      pending.characterDriven = (await prepareMcpCharacterDrivenRead(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_work_character_driven_run_start' || command.name === 'storyforge_work_character_driven_run_read'
      || command.name === 'storyforge_work_character_driven_run_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-driven-run')
      if (command.name === 'storyforge_work_character_driven_run_start') {
        pending.characterDriven = (await native.previewMcpCharacterDrivenStart(owner, command.args)).review
        pending.model = await captureMcpModel(native.characterDrivenModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_character_driven_run_read') {
        pending.characterDriven = (await native.readMcpCharacterDrivenRunAttachment(owner, command.args)).review
      } else pending.characterDriven = (await native.previewMcpCharacterDrivenDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_character_revision_start' || command.name === 'storyforge_work_character_revision_read'
      || command.name === 'storyforge_work_character_revision_plan_copy' || command.name === 'storyforge_work_character_revision_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-revision-run')
      if (command.name === 'storyforge_work_character_revision_start') {
        pending.characterDriven = (await native.previewMcpCharacterRevisionStart(owner, command.args)).review
        pending.model = await captureMcpModel(native.characterRevisionModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_character_revision_read') {
        pending.characterDriven = (await native.readMcpCharacterRevisionAttachment(owner, command.args)).review
      } else if (command.name === 'storyforge_work_character_revision_plan_copy') {
        pending.characterDriven = (await native.prepareMcpCharacterRevisionPlanCopy(owner, command.args)).review
      } else pending.characterDriven = (await native.previewMcpCharacterRevisionDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_character_driven_change' || command.name === 'storyforge_work_character_driven_remove'
      || command.name === 'storyforge_work_character_driven_adopt_volumes') {
      const { previewMcpCharacterDrivenChange } = await import('./character-driven')
      const change = command.name === 'storyforge_work_character_driven_change' ? command.args.change
        : command.name === 'storyforge_work_character_driven_remove' ? { action: 'remove-plan' as const, planId: command.args.planId }
          : { action: 'adopt-volumes' as const, planId: command.args.planId, volumeIndexes: command.args.volumeIndexes }
      const prepared = await previewMcpCharacterDrivenChange(await readAuthorizedWorkspace(this.auth), { expectedRevision: command.args.expectedRevision, change })
      pending.characterDriven = prepared.review
      pending.characterDrivenApprovalHash = prepared.approvalHash
    }
    if (command.name === 'storyforge_character_lifecycle_candidate_read' || command.name === 'storyforge_character_lifecycle_revise' ||
      command.name === 'storyforge_character_lifecycle_decide' || command.name === 'storyforge_character_lifecycle_response_read') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-lifecycle')
      if (command.name === 'storyforge_character_lifecycle_response_read') {
        const run = await native.readMcpCharacterLifecycleRun(owner, command.args.runId, command.args.expectedLastSequence)
        if (!run.responses.some(item => item.responseHash === command.args.responseHash)) throw mcpUnavailable()
        pending.character = { label: '#' + run.summary.target.characterId, before: { responseHash: command.args.responseHash } }
      } else if (command.name === 'storyforge_character_lifecycle_candidate_read') {
        const current = await native.readMcpCharacterLifecycleCandidate(owner, command.args)
        pending.character = { label: current.candidate.payload.label, before: { ...current.draft } }
      } else {
        const current = await native.previewMcpCharacterLifecycleDecision(owner, command.args)
        pending.character = { label: current.candidate.payload.label, before: { ...current.draft }, after: current.proposed ?
          { ...current.proposed } : command.name === 'storyforge_character_lifecycle_decide' ? { decision: command.args.decision } : undefined }
      }
    }
    if (command.name === 'storyforge_character_relation_create' || command.name === 'storyforge_character_relation_update') {
      const { previewMcpRelationChange } = await import('./character-relations')
      const { review, approvalHash } = await previewMcpRelationChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.character = review
      pending.characterApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_character_relation_remove') {
      const { previewMcpRelationRemoval } = await import('./character-relations')
      const { review, approvalHash } = await previewMcpRelationRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.character = review
      pending.characterApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_story_arc_read') {
      const { readMcpStoryArc } = await import('./story-arcs')
      const { arc } = await readMcpStoryArc(await readAuthorizedWorkspace(this.auth), command.args)
      pending.storyArc = { label: arc.name }
    }
    if (command.name === 'storyforge_story_arc_create' || command.name === 'storyforge_story_arc_update' || command.name === 'storyforge_story_arc_stage_edit') {
      const { previewMcpStoryArcChange } = await import('./story-arcs')
      const { review, approvalHash } = await previewMcpStoryArcChange(await readAuthorizedWorkspace(this.auth), command.args, row.id)
      pending.storyArc = review
      pending.storyArcApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_story_arc_remove') {
      const { previewMcpStoryArcRemoval } = await import('./story-arcs')
      const { review, approvalHash } = await previewMcpStoryArcRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.storyArc = review
      pending.storyArcApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_node_flow_read') {
      const { readMcpNodeFlow } = await import('./node-flows')
      const row = await readMcpNodeFlow(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = { label: row.name }
    }
    if (command.name === 'storyforge_node_flow_open') {
      const { describeMcpNodeFlowView } = await import('./node-flows')
      const view = await describeMcpNodeFlowView(await readAuthorizedWorkspace(this.auth), command.args.flowId, command.args.expectedRevision)
      pending.nodeFlow = { label: view.name, group: view.group?.name }
    }
    if (command.name === 'storyforge_node_flow_create' || command.name === 'storyforge_node_flow_edit') {
      const { previewMcpNodeFlowCreate, getMcpNodeFlowEditApproval } = await import('./node-flows')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, approvalHash } = command.name === 'storyforge_node_flow_create' ? await previewMcpNodeFlowCreate(owner, command.args)
        : await getMcpNodeFlowEditApproval(owner, command.args, row.id)
      pending.nodeFlow = review
      pending.nodeFlowApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_node_flow_remove') {
      const { previewMcpNodeFlowRemoval } = await import('./node-flows')
      const { review, approvalHash } = await previewMcpNodeFlowRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = review
      pending.nodeFlowApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_node_legacy_workflow_copy') {
      const { reviewMcpLegacyWorkflowCopy } = await import('./node-flows')
      const { review } = await reviewMcpLegacyWorkflowCopy(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = review
    }
    if (command.name === 'storyforge_node_run_read') {
      const { readMcpNodeRunPart } = await import('./node-flows')
      const result = await readMcpNodeRunPart(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = { label: result.flow.name, action: result.part }
    }
    if (command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start') {
      const { previewMcpNodeRun } = await import('./node-runs')
      const modelExecution = command.name === 'storyforge_node_run_model_start'
      const result = await previewMcpNodeRun(await readAuthorizedWorkspace(this.auth), command.args, modelExecution)
      pending.nodeFlow = result.review
      if (modelExecution) pending.nodeRunModels = result.models
    }
    if (command.name === 'storyforge_node_run_recover') {
      const { previewMcpNodeRunRecovery } = await import('./node-runs')
      pending.nodeFlow = (await previewMcpNodeRunRecovery(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_node_run_resume') {
      const { previewMcpNodeRunResume } = await import('./node-runs')
      const result = await previewMcpNodeRunResume(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = result.review
      pending.nodeRunModels = result.models
    }
    if (command.name === 'storyforge_node_run_control') {
      const { previewMcpNodeRunControl } = await import('./node-run-control')
      pending.nodeFlow = await previewMcpNodeRunControl(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_node_candidate_read') {
      const { readMcpNodeCandidate } = await import('./node-candidates')
      const { node, candidate } = await readMcpNodeCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = { label: node.title, draft: candidate.output }
    }
    if (command.name === 'storyforge_node_candidate_revise' || command.name === 'storyforge_node_candidate_decide') {
      const { previewMcpNodeCandidateChange } = await import('./node-candidates')
      const { review, approvalHash } = await previewMcpNodeCandidateChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.nodeFlow = review
      pending.nodeFlowApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_history_text_read' || command.name === 'storyforge_history_text_save') {
      const api = await import('./history-text')
      const owner = await readAuthorizedWorkspace(this.auth)
      const prepared = command.name === 'storyforge_history_text_read' ? await api.readMcpHistoryText(owner, command.args)
        : await api.prepareMcpHistoryTextSave(owner, command.args)
      pending.historyText = prepared.review
    }
    if (command.name === 'storyforge_world_power_record_read') {
      const { readMcpPowerRecord } = await import('./power-authoring')
      const { review, group } = await readMcpPowerRecord(await readAuthorizedWorkspace(this.auth), command.args)
      pending.worldOriginRun = { action: 'source', kind: 'power', mode: 'power', label: '原生力量记录', group, power: review }
    }
    if (command.name === 'storyforge_world_power_change' || command.name === 'storyforge_world_power_remove') {
      const { previewMcpPowerManual } = await import('./power-manual')
      const { review, approvalHash, stageId } = await previewMcpPowerManual(await readAuthorizedWorkspace(this.auth), command.args)
      pending.powerManual = review
      pending.powerManualApproval = { hash: approvalHash, stageId }
    }
    if (command.name === 'storyforge_world_rules_read' || command.name === 'storyforge_world_rules_change' || command.name === 'storyforge_world_rules_remove'
      || command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard') {
      const rules = await import('./world-rules')
      const owner = await readAuthorizedWorkspace(this.auth)
      const plan = command.name === 'storyforge_world_rules_read' ? await rules.prepareMcpWorldRulesRead(owner, command.args)
        : command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
          ? await rules.prepareMcpWorldRulesDraft(owner, command.args, command.name === 'storyforge_world_rules_draft_retry' ? 'retry-draft' : 'discard-draft')
          : await rules.previewMcpWorldRulesChange(owner, command.args)
      pending.worldRules = plan.review
      pending.worldRulesApproval = { hash: plan.approvalHash, nodeId: 'nodeId' in plan ? plan.nodeId : undefined }
    }
    if (isWorldOriginRunCommand(command, 'start') || isWorldOriginRunCommand(command, 'change') || isWorldOriginRunCommand(command, 'read')) {
      const api = await import('./world-origin-runs')
      const owner = await readAuthorizedWorkspace(this.auth)
      const kind = worldOriginRunKind(command.name)
      if (isWorldOriginRunCommand(command, 'start')) {
        pending.worldOriginRunStart = await api.prepareMcpWorldOriginRunStart(owner, command.args)
        pending.worldOriginRun = pending.worldOriginRunStart.review
      } else if (isWorldOriginRunCommand(command, 'change')) {
        pending.worldOriginRunChange = await api.prepareMcpWorldOriginRunChange(owner, kind, command.args)
        pending.worldOriginRun = pending.worldOriginRunChange.review
      } else pending.worldOriginRun = (await api.readMcpWorldOriginRunPart(owner, kind, command.args)).review
      const category = pending.worldOriginRunStart?.modelCategory ?? pending.worldOriginRunChange?.modelCategory
      if (category) pending.model = await captureMcpModel(category)
    }
    if (command.name === 'storyforge_history_analysis_start' || command.name === 'storyforge_history_analysis_read'
      || command.name === 'storyforge_history_analysis_control') {
      const native = await import('./history-analysis')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_history_analysis_start') {
        pending.historyAnalysis = await native.prepareMcpHistoryAnalysisStart(owner, command.args)
        pending.model = await captureMcpModel(native.mcpHistoryAnalysisModelCategory(command.args.mode), owner.scope.projectId)
      } else if (command.name === 'storyforge_history_analysis_read') {
        pending.historyAnalysis = (await native.readMcpHistoryAnalysisPart(owner, command.args)).review
      } else pending.historyAnalysis = await native.prepareMcpHistoryAnalysisControl(owner, command.args)
    }
    if (command.name === 'storyforge_history_drafts_read' || command.name === 'storyforge_history_drafts_change') {
      const native = await import('./history-drafts')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_history_drafts_read') pending.historyDraft = (await native.readMcpHistoryDrafts(owner, command.args)).review
      else {
        pending.historyDraftChange = await native.prepareMcpHistoryDraftChange(owner, command.args)
        pending.historyDraft = pending.historyDraftChange.review
      }
    }
  }

  private async prepareWorldAndContinuityReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    if (command.name === 'storyforge_history_read') {
      const { readMcpHistory } = await import('./history')
      const item = await readMcpHistory(await readAuthorizedWorkspace(this.auth), command.args)
      pending.history = { kind: command.args.kind, action: 'read', label: 'title' in item ? item.title : item.keyword }
    }
    if (command.name === 'storyforge_history_create' || command.name === 'storyforge_history_edit' || command.name === 'storyforge_history_remove') {
      const { previewMcpHistoryChange } = await import('./history')
      const { review, approvalHash } = await previewMcpHistoryChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.history = review
      pending.historyApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_work_foreshadow_read') {
      const { readMcpForeshadow } = await import('./foreshadow')
      const { review } = await readMcpForeshadow(await readAuthorizedWorkspace(this.auth), command.args)
      pending.foreshadow = review
    }
    if (command.name === 'storyforge_work_foreshadow_write') {
      const { previewMcpForeshadowWrite } = await import('./foreshadow')
      const { review, approvalHash } = await previewMcpForeshadowWrite(await readAuthorizedWorkspace(this.auth), command.args)
      pending.foreshadow = review
      pending.foreshadowApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_work_story_timeline_read') {
      const { readMcpStoryTimelineEvent } = await import('./story-timeline')
      const { review } = await readMcpStoryTimelineEvent(await readAuthorizedWorkspace(this.auth), command.args)
      pending.storyTimeline = review
    }
    if (command.name === 'storyforge_work_story_timeline_write') {
      const { previewMcpStoryTimelineChange } = await import('./story-timeline')
      const { review, approvalHash } = await previewMcpStoryTimelineChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.storyTimeline = review
      pending.storyTimelineApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume') {
      const { STORY_TIMELINE_MODEL_CATEGORY, previewMcpStoryTimelineExtraction } = await import('./story-timeline-extraction')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.storyTimelineExtraction = await previewMcpStoryTimelineExtraction(owner, command.args)
      pending.model = await captureMcpModel(STORY_TIMELINE_MODEL_CATEGORY, owner.scope.projectId)
    }
    if (command.name === 'storyforge_work_story_timeline_adopt' || command.name === 'storyforge_work_story_timeline_abandon' ||
      command.name === 'storyforge_work_story_timeline_candidate_read' || command.name === 'storyforge_work_story_timeline_response_read') {
      const native = await import('./story-timeline-extraction')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_story_timeline_adopt') {
        pending.storyTimelineExtraction = await native.previewMcpStoryTimelineAdoption(owner, command.args)
      } else if (command.name === 'storyforge_work_story_timeline_abandon') {
        const { title, candidateHash } = await native.previewMcpStoryTimelineAbandon(owner, command.args)
        pending.storyTimelineExtraction = { title, action: 'abandon', revision: candidateHash ?? undefined }
      } else if (command.name === 'storyforge_work_story_timeline_candidate_read') {
        const { summary } = await native.readMcpStoryTimelineCandidate(owner, command.args)
        pending.storyTimelineExtraction = { title: summary.title, action: 'candidate', revision: command.args.candidateHash }
      } else {
        const { summary } = await native.readMcpStoryTimelineResponse(owner, command.args)
        pending.storyTimelineExtraction = { title: summary.title, action: 'response', revision: command.args.responseHash }
      }
    }
    if (command.name === 'storyforge_work_foreshadow_generate') {
      const { FORESHADOW_MODEL_CATEGORY, previewMcpForeshadowGeneration } = await import('./foreshadow-suggestions')
      const owner = await readAuthorizedWorkspace(this.auth)
      const source = await previewMcpForeshadowGeneration(owner, command.args)
      pending.model = await captureMcpModel(FORESHADOW_MODEL_CATEGORY, owner.scope.projectId)
      pending.foreshadowSuggestion = { title: source.title, sources: source.sources }
    }
    if (command.name === 'storyforge_work_foreshadow_candidate_read' || command.name === 'storyforge_work_foreshadow_candidate_decide') {
      const { previewMcpForeshadowDecision, readMcpForeshadowCandidate } = await import('./foreshadow-suggestions')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_foreshadow_candidate_read') {
        const { summary } = await readMcpForeshadowCandidate(owner, command.args)
        pending.foreshadowSuggestion = { title: summary.title }
      } else {
        const { summary, selected } = await previewMcpForeshadowDecision(owner, command.args)
        pending.foreshadowSuggestion = { title: summary.title, rows: selected, decision: command.args.decision.action }
      }
    }
    if (command.name === 'storyforge_work_foreshadow_response_read' || command.name === 'storyforge_work_foreshadow_abandon') {
      const { readMcpForeshadowResponse, previewMcpForeshadowAbandon } = await import('./foreshadow-suggestions')
      const owner = await readAuthorizedWorkspace(this.auth)
      const summary = command.name === 'storyforge_work_foreshadow_response_read' ? (await readMcpForeshadowResponse(owner, command.args)).summary
        : await previewMcpForeshadowAbandon(owner, command.args)
      pending.foreshadowSuggestion = { title: summary.title,
        decision: command.name === 'storyforge_work_foreshadow_abandon' ? 'abandon' : undefined }
    }
    if (command.name === 'storyforge_work_cultivation_progress_generate') {
      const { CULTIVATION_PROGRESS_MODEL_CATEGORY, previewMcpCultivationProgressGeneration } = await import('./cultivation-progress')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { title, chapterTitle, sources, sourceHash } = await previewMcpCultivationProgressGeneration(owner, command.args)
      pending.model = await captureMcpModel(CULTIVATION_PROGRESS_MODEL_CATEGORY, owner.scope.projectId)
      pending.cultivationProgress = { title, chapterTitle, sources, revision: sourceHash }
    }
    if (command.name === 'storyforge_work_cultivation_progress_context') {
      const { previewMcpCultivationProgressContext } = await import('./cultivation-progress')
      pending.cultivationProgress = previewMcpCultivationProgressContext(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_work_cultivation_progress_read' || command.name === 'storyforge_work_cultivation_progress_remove') {
      const { readMcpCultivationProgressRecord } = await import('./cultivation-progress')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { event } = await readMcpCultivationProgressRecord(owner, command.args)
      pending.cultivationProgress = { title: owner.work.title, chapterTitle: event.sourceChapterTitle, event,
        revision: command.args.expectedRevision, decision: command.name === 'storyforge_work_cultivation_progress_remove' ? 'remove' : undefined }
    }
    if (command.name === 'storyforge_work_cultivation_progress_candidate_read' || command.name === 'storyforge_work_cultivation_progress_response_read' ||
      command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon') {
      const native = await import('./cultivation-progress')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_cultivation_progress_decide') {
        const { summary, rows } = await native.previewMcpCultivationProgressDecision(owner, command.args)
        pending.cultivationProgress = { title: summary.title, chapterTitle: summary.chapterTitle, rows,
          revision: command.args.candidateHash, decision: command.args.decision.action }
      } else if (command.name === 'storyforge_work_cultivation_progress_abandon') {
        const { title, chapterTitle } = await native.previewMcpCultivationProgressAbandon(owner, command.args)
        pending.cultivationProgress = { title, chapterTitle, decision: 'abandon' }
      } else {
        const { summary } = command.name === 'storyforge_work_cultivation_progress_candidate_read'
          ? await native.readMcpCultivationProgressCandidate(owner, command.args) : await native.readMcpCultivationProgressResponse(owner, command.args)
        pending.cultivationProgress = { title: summary.title, chapterTitle: summary.chapterTitle,
          revision: 'responseHash' in command.args ? command.args.responseHash : command.args.candidateHash }
      }
    }
    if (command.name === 'storyforge_world_structure_generation_start' || command.name === 'storyforge_world_structure_generation_read'
      || command.name === 'storyforge_world_structure_generation_change') {
      const native = await import('./world-group-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_world_structure_generation_start') {
        const { title, field } = await native.previewMcpWorldGroupGenerationStart(owner, command.args)
        pending.target = title
        pending.authorText = { field }
        pending.model = await captureMcpModel(native.worldGroupModelCategory(command.args.target), owner.scope.projectId)
      } else if (command.name === 'storyforge_world_structure_generation_change') {
        const { title, fields } = await native.previewMcpWorldGroupGenerationDecision(owner, command.args)
        pending.target = title
        pending.authorText = { fields }
      } else {
        const { summary } = await native.readMcpWorldGroupGenerationPart(owner, command.args)
        pending.authorText = { field: { label: command.args.part.kind === 'candidate' ? '世界候选' : '模型原答',
          value: `原任务 #${summary.runId} · ${command.args.part.hash}` } }
      }
    }
    if (command.name === 'storyforge_world_structure_read') {
      const { readMcpWorldStructureRecord } = await import('./world-structure')
      pending.worldStructure = (await readMcpWorldStructureRecord(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_world_structure_change') {
      const { previewMcpWorldStructure } = await import('./world-structure')
      const { review, approvalHash } = await previewMcpWorldStructure(await readAuthorizedWorkspace(this.auth), command.args)
      pending.worldStructure = review
      pending.worldStructureApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_world_structure_select_group') {
      const { previewMcpWorldGroupSelection } = await import('./world-structure')
      pending.worldStructure = await previewMcpWorldGroupSelection(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_story_arc_generate') {
      const { previewMcpStoryArcGeneration, STORY_ARC_MCP_MODEL } = await import('./story-arc-generation')
      const target = await previewMcpStoryArcGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.storyArc = { label: target.label, worldGroup: target.source.group?.name, generation: {
        operation: command.args.action.operation, stage: target.stage, instruction: command.args.authorInstruction,
      } }
      pending.model = await captureMcpModel(STORY_ARC_MCP_MODEL)
    }
    if (command.name === 'storyforge_story_arc_candidate_read' || command.name === 'storyforge_story_arc_candidate_revise'
      || command.name === 'storyforge_story_arc_candidate_decide') {
      const { readMcpStoryArcCandidate, previewMcpStoryArcCandidateChange } = await import('./story-arc-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { candidate } = command.name === 'storyforge_story_arc_candidate_read' ? await readMcpStoryArcCandidate(owner, command.args)
        : await previewMcpStoryArcCandidateChange(owner, command.args)
      pending.storyArc = { label: candidate.payload.label, draft: candidate.draft,
        revisedDraft: command.name === 'storyforge_story_arc_candidate_revise' ? command.args.draft : undefined,
        decision: command.name === 'storyforge_story_arc_candidate_decide' ? command.args.decision : undefined }
    }
    if (command.name === 'storyforge_story_arc_response_read') {
      const { readMcpStoryArcResponse } = await import('./story-arc-generation')
      await readMcpStoryArcResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.storyArc = { label: 'Run #' + command.args.runId + ' · ' + command.args.responseHash }
    }
    if (command.name === 'storyforge_location_read') {
      const { readMcpLocation } = await import('./locations')
      pending.location = (await readMcpLocation(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_location_write') {
      const { previewMcpLocationChange } = await import('./locations')
      const { review, approvalHash } = await previewMcpLocationChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.location = review
      pending.locationApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_geography_concept_generate') {
      const { prepareMcpGeographyConcept } = await import('./geography-preview')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.geographyPreview = (await prepareMcpGeographyConcept(owner, command.args.worldGroupId ?? null, command.args.expectedRevision)).review
      pending.model = await captureMcpModel('geography.concept-map', owner.scope.projectId)
    }
    if (command.name === 'storyforge_geography_concept_export') {
      const { readMcpGeographySvg } = await import('./geography-preview')
      pending.geographyPreview = (await readMcpGeographySvg(await readAuthorizedWorkspace(this.auth), this.auth,
        command.args.worldGroupId ?? null, command.args.sha256)).review
    }
    if (command.name === 'storyforge_geography_image_prompt_export' || command.name === 'storyforge_geography_image_prompt_copy') {
      const { readMcpMapImagePrompt } = await import('./geography-preview')
      const { file, review } = await readMcpMapImagePrompt(await readAuthorizedWorkspace(this.auth),
        command.args.worldGroupId ?? null, command.args.expectedRevision)
      pending.geographyPreview = review
      if (command.name === 'storyforge_geography_image_prompt_copy') {
        pending.authorText = { field: { label: '地理图像提示词', value: await file.text() } }
      }
    }
    if (command.name === 'storyforge_geography_read') {
      const { readMcpGeography } = await import('./geography')
      pending.geography = (await readMcpGeography(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_geography_change') {
      const { prepareMcpGeographyChange } = await import('./geography')
      pending.geographyChange = await prepareMcpGeographyChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.geography = pending.geographyChange.review
    }
    if (command.name === 'storyforge_codex_entry_read') {
      const { readMcpCodexEntry } = await import('./codex')
      pending.codex = (await readMcpCodexEntry(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_codex_entry_change') {
      const { prepareMcpCodexEntryChange } = await import('./codex')
      const { review, approvalHash } = await prepareMcpCodexEntryChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.codex = review
      pending.codexApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_codex_category_read') {
      const { readMcpCodexCategory } = await import('./codex-categories')
      pending.codexCategory = (await readMcpCodexCategory(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_codex_category_change') {
      const { prepareMcpCodexCategoryChange } = await import('./codex-categories')
      pending.codexCategoryChange = await prepareMcpCodexCategoryChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.codexCategory = pending.codexCategoryChange.review
    }
    if (command.name === 'storyforge_codex_production_start' || command.name === 'storyforge_codex_production_read'
      || command.name === 'storyforge_codex_production_control') {
      const native = await import('./codex-production')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.codexProduction = command.name === 'storyforge_codex_production_start'
        ? await native.previewMcpCodexProductionStart(owner, command.args)
        : command.name === 'storyforge_codex_production_read' ? (await native.readMcpCodexProductionPart(owner, command.args)).review
          : await native.previewMcpCodexProductionControl(owner, command.args)
      if (pending.codexProduction.modelCategory) pending.model = await captureMcpModel(pending.codexProduction.modelCategory)
    }
    if (command.name === 'storyforge_location_extraction_generate' || command.name === 'storyforge_location_extraction_resume') {
      const { previewMcpLocationExtraction } = await import('./location-extraction')
      pending.locationExtraction = await previewMcpLocationExtraction(await readAuthorizedWorkspace(this.auth), command.args)
      pending.model = await captureMcpModel('location.extract')
    }
    if (command.name === 'storyforge_location_extraction_candidate_read') {
      const { readMcpExtractedLocations } = await import('./location-extraction')
      const { rows } = await readMcpExtractedLocations(await readAuthorizedWorkspace(this.auth), command.args)
      pending.locationExtraction = { action: 'read-candidate', runId: command.args.runId, rows }
    }
    if (command.name === 'storyforge_location_extraction_response_read') {
      const { readMcpLocationResponse } = await import('./location-extraction')
      const response = await readMcpLocationResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.locationExtraction = { action: 'read-response', runId: command.args.runId, callIndex: response.callIndex }
    }
    if (command.name === 'storyforge_location_extraction_decide') {
      const { previewMcpLocationDecision } = await import('./location-extraction')
      pending.locationExtraction = await previewMcpLocationDecision(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_location_extraction_end') {
      const { previewMcpLocationEnd } = await import('./location-extraction')
      pending.locationExtraction = await previewMcpLocationEnd(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume') {
      const { INVENTORY_MODEL_CATEGORY, previewMcpInventoryExtraction } = await import('./inventory-extraction')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.inventoryExtraction = await previewMcpInventoryExtraction(owner, command.args)
      pending.model = await captureMcpModel(INVENTORY_MODEL_CATEGORY, owner.scope.projectId)
    }
    if (command.name === 'storyforge_work_inventory_adopt' || command.name === 'storyforge_work_inventory_abandon' ||
      command.name === 'storyforge_work_inventory_candidate_read' || command.name === 'storyforge_work_inventory_response_read') {
      const native = await import('./inventory-extraction')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_inventory_adopt') {
        pending.inventoryExtraction = await native.previewMcpInventoryAdoption(owner, command.args)
      } else if (command.name === 'storyforge_work_inventory_abandon') {
        const { title, candidateHash } = await native.previewMcpInventoryAbandon(owner, command.args)
        pending.inventoryExtraction = { title, action: 'abandon', revision: candidateHash ?? undefined }
      } else if (command.name === 'storyforge_work_inventory_candidate_read') {
        const { summary } = await native.readMcpInventoryCandidate(owner, command.args)
        pending.inventoryExtraction = { title: summary.title, action: 'candidate', revision: command.args.candidateHash }
      } else {
        const { summary } = await native.readMcpInventoryResponse(owner, command.args)
        pending.inventoryExtraction = { title: summary.title, action: 'response', revision: command.args.responseHash }
      }
    }
    if (command.name === 'storyforge_work_inventory_read') {
      const { readMcpInventoryMovement } = await import('./inventory')
      pending.inventory = (await readMcpInventoryMovement(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_work_impact_read' || command.name === 'storyforge_work_impact_review') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chapter-impact')
      if (command.name === 'storyforge_work_impact_read') pending.chapterImpact = (await native.previewMcpChapterImpact(owner, command.args)).review
      else {
        const preview = await native.previewMcpImpactReview(owner, command.args)
        pending.chapterImpact = preview.review
        pending.nativeImpactAuthorReview = preview.binding
      }
    }
    if (command.name === 'storyforge_work_impact_stale_apply') {
      const { previewMcpImpactStaleApply } = await import('./chapter-impact')
      pending.chapterImpact = (await previewMcpImpactStaleApply(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_work_impact_handoff_start' || command.name === 'storyforge_work_impact_handoff_complete' ||
      command.name === 'storyforge_work_impact_handoff_plan_read') {
      const native = await import('./impact-handoff')
      const owner = await readAuthorizedWorkspace(this.auth)
      const current = command.name === 'storyforge_work_impact_handoff_start' ? await native.previewMcpImpactHandoffStart(owner, command.args)
        : command.name === 'storyforge_work_impact_handoff_complete' ? await native.previewMcpImpactHandoffComplete(owner, command.args)
          : await native.readMcpImpactHandoffPlan(owner, command.args)
      pending.impactHandoff = current.consent
    }
    if (command.name === 'storyforge_work_impact_patch_create' || command.name === 'storyforge_work_impact_patch_candidate_read'
      || command.name === 'storyforge_work_impact_patch_decide') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./impact-patch')
      pending.impactPatch = command.name === 'storyforge_work_impact_patch_create'
        ? (await native.previewMcpImpactPatchCreate(owner, command.args)).review
        : (await native.previewMcpImpactPatch(owner, command.args, command.name === 'storyforge_work_impact_patch_decide' ? command.args.decision : 'read')).review
    }
    if (command.name === 'storyforge_work_impact_rebuild_start' || command.name === 'storyforge_work_impact_rebuild_resume') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./impact-rebuild')
      pending.impactRebuild = command.name === 'storyforge_work_impact_rebuild_start' ? (await native.previewMcpImpactRebuild(owner, command.args)).review
        : (await native.previewMcpImpactRebuildResume(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_chapter_organization_start') {
      const native = await import('./chapter-organization')
      const owner = await readAuthorizedWorkspace(this.auth)
      const prepared = await native.previewMcpChapterOrganization(this.auth, owner, command.args)
      pending.authorText = { field: prepared.review }
      if (prepared.usesModel) pending.model = await captureMcpModel(native.chapterOrganizationModelCategory, owner.scope.projectId)
    }
    if (command.name === 'storyforge_work_chapter_organization_read') {
      const { readMcpChapterOrganizationAttachment } = await import('./chapter-organization')
      const source = await readMcpChapterOrganizationAttachment(await readAuthorizedWorkspace(this.auth), command.args)
      pending.chapterOrganizationReadHash = source.contentHash
      pending.authorText = { field: {
        label: command.args.part.kind === 'candidate' ? '整理本章候选' : '整理本章模型原答',
        value: source.summary.title + ' · 原任务 #' + source.summary.runId, proposed: '分享这次整理的原文件',
      } }
    }
    if (command.name === 'storyforge_work_chapter_organization_adopt') {
      if (command.args.decision.kind === 'resume') {
        const original = await this.findOperation(command.args.decision.originalOperationId)
        if (original?.name !== command.name || original.nativeRunId !== command.args.runId
          || original.nativeProseChapterId !== command.args.chapterId) throw mcpUnavailable()
      }
      const { previewMcpChapterOrganizationAdoption } = await import('./chapter-organization-adoption')
      const source = await previewMcpChapterOrganizationAdoption(await readAuthorizedWorkspace(this.auth), command.args)
      pending.chapterOrganizationAdoptionHash = source.approvalHash
      pending.authorText = { fields: source.fields, candidateDecision: 'adopt' }
      pending.target = source.summary.title
    }
    if (command.name === 'storyforge_work_consistency_start' || command.name === 'storyforge_work_consistency_read' || command.name === 'storyforge_work_consistency_resume') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./consistency-audit')
      if (command.name === 'storyforge_work_consistency_start') {
        const prepared = await native.previewMcpConsistencyAuditStart(owner, command.args)
        pending.consistencyAudit = prepared.review
        pending.model = await captureMcpModel(prepared.modelCategory, owner.scope.projectId)
      } else pending.consistencyAudit = (command.name === 'storyforge_work_consistency_read'
        ? await native.readMcpConsistencyAuditAttachment(owner, command.args) : await native.previewMcpConsistencyAuditResume(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise' || command.name === 'storyforge_work_quality_read'
      || command.name === 'storyforge_work_quality_decide' || command.name === 'storyforge_work_quality_abandon') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./quality-review')
      if (command.name === 'storyforge_work_quality_start') {
        const prepared = await native.previewMcpQualityStart(owner, command.args)
        pending.qualityReview = prepared.review
        pending.model = await captureMcpModel(prepared.modelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_quality_revise') {
        const prepared = await native.previewMcpQualityRevision(owner, command.args)
        const [model, recheckModel] = await Promise.all([captureMcpModel('review.revise', owner.scope.projectId), captureMcpModel('review.quality', owner.scope.projectId)])
        const { provider, model: modelName, destination } = recheckModel
        pending.qualityReview = { ...prepared.review, recheckModel: { provider, model: modelName, destination } }
        pending.model = model
        pending.qualityRecheckModel = recheckModel
      } else if (command.name === 'storyforge_work_quality_read') pending.qualityReview = (await native.readMcpQualityAttachment(owner, command.args)).review
      else if (command.name === 'storyforge_work_quality_decide') pending.qualityReview = (await native.previewMcpQualityDecision(owner, command.args)).review
      else pending.qualityReview = (await native.previewMcpQualityAbandon(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_inspiration_start' || command.name === 'storyforge_work_inspiration_fragment_change'
      || command.name === 'storyforge_work_inspiration_run_change' || command.name === 'storyforge_work_inspiration_read'
      || command.name === 'storyforge_work_inspiration_version_export' || command.name === 'storyforge_work_inspiration_run_read') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./inspiration')
      if (command.name === 'storyforge_work_inspiration_start') {
        const prepared = await native.previewMcpInspirationStart(owner, command.args)
        pending.inspiration = prepared.review
        pending.inspirationApprovalHash = prepared.approvalHash
        pending.model = await captureMcpModel(native.inspirationMcpModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_inspiration_fragment_change') pending.inspiration = (await native.previewMcpInspirationFragment(owner, command.args)).review
      else if (command.name === 'storyforge_work_inspiration_run_change') pending.inspiration = (await native.previewMcpInspirationCandidate(owner, command.args)).review
      else if (command.name === 'storyforge_work_inspiration_read' || command.name === 'storyforge_work_inspiration_version_export') {
        const prepared = command.name === 'storyforge_work_inspiration_read' ? await native.readMcpInspirationItem(owner, command.args.item)
          : await native.exportMcpInspirationVersion(owner, command.args)
        pending.inspiration = prepared.review
        pending.inspirationApprovalHash = prepared.previewHash
      }
      else pending.inspiration = (await native.readMcpInspirationRunArtifact(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_inspiration_version_apply') {
      const { previewMcpInspirationAdoption } = await import('./inspiration-adoption')
      const prepared = await previewMcpInspirationAdoption(await readAuthorizedWorkspace(this.auth), command.args)
      pending.inspiration = prepared.review
      pending.inspirationApprovalHash = prepared.approvalHash
    }
    if (command.name === 'storyforge_work_inspiration_prompt_read' || command.name === 'storyforge_work_inspiration_prompt_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./inspiration-prompt')
      pending.inspiration = (command.name === 'storyforge_work_inspiration_prompt_read'
        ? await native.readMcpInspirationPrompt(owner, command.args) : await native.previewMcpInspirationPromptChange(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_inspiration_prompt_draft_change') {
      const { previewMcpInspirationPromptDraftChange } = await import('./inspiration-prompt')
      pending.inspiration = (await previewMcpInspirationPromptDraftChange(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_work_creative_rules_read' || command.name === 'storyforge_work_creative_rules_write') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./creative-rules')
      pending.creativeRules = (command.name === 'storyforge_work_creative_rules_read'
        ? await native.prepareMcpCreativeRulesRead(owner, command.args) : await native.prepareMcpCreativeRulesWrite(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_creative_rules_run_start' || command.name === 'storyforge_work_creative_rules_run_read'
      || command.name === 'storyforge_work_creative_rules_run_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./creative-rules-run')
      if (command.name === 'storyforge_work_creative_rules_run_start') {
        const prepared = await native.previewMcpCreativeRulesRun(owner, command.args)
        pending.creativeRules = prepared.review
        pending.creativeRulesApprovalHash = prepared.approvalHash
        pending.model = await captureMcpModel(native.creativeRulesMcpModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_creative_rules_run_read') pending.creativeRules = (await native.readMcpCreativeRulesRunArtifact(owner, command.args)).review
      else pending.creativeRules = (await native.previewMcpCreativeRulesCandidate(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_impact_regeneration_start' || command.name === 'storyforge_work_impact_regeneration_read'
      || command.name === 'storyforge_work_impact_regeneration_decide') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./impact-regeneration')
      if (command.name === 'storyforge_work_impact_regeneration_start') {
        const prepared = await native.prepareMcpImpactRegenerationStart(owner, command.args)
        pending.impactRegeneration = prepared.review
        pending.model = await captureMcpModel(prepared.modelCategory, owner.scope.projectId)
      } else pending.impactRegeneration = command.name === 'storyforge_work_impact_regeneration_read'
        ? (await native.prepareMcpImpactRegenerationRead(owner, command.args)).review
        : (await native.prepareMcpImpactRegenerationDecision(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_memory_read' || command.name === 'storyforge_work_memory_review') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chapter-memory')
      pending.chapterMemory = command.name === 'storyforge_work_memory_read' ? (await native.previewMcpChapterMemory(owner, command.args)).review
        : (await native.previewMcpChapterReconciliation(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_memory_foreshadow') {
      const { previewMcpChapterReconciliationForeshadow } = await import('./chapter-memory')
      const preview = await previewMcpChapterReconciliationForeshadow(await readAuthorizedWorkspace(this.auth), command.args)
      pending.chapterMemory = preview.review
      pending.chapterMemoryForeshadowHash = preview.approvalHash
    }
    if (command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_memory_response_read' ||
      command.name === 'storyforge_work_memory_candidate_read' || command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chapter-memory-generation')
      if (command.name === 'storyforge_work_memory_generate') {
        pending.chapterMemoryGeneration = await native.previewMcpChapterMemoryGeneration(owner, command.args)
        pending.model = await captureMcpModel(native.CHAPTER_MEMORY_CATEGORY, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_memory_response_read') pending.chapterMemoryGeneration = (await native.readMcpChapterMemoryResponse(owner, command.args)).review
      else if (command.name === 'storyforge_work_memory_abandon') pending.chapterMemoryGeneration = await native.previewMcpChapterMemoryAbandon(owner, command.args)
      else pending.chapterMemoryGeneration = (await native.previewMcpChapterMemoryCandidate(owner, command.args,
        command.name === 'storyforge_work_memory_decide' ? command.args.decision : 'candidate')).review
    }
    if (command.name === 'storyforge_scene_verify_generate' || command.name === 'storyforge_scene_verify_report_read' || command.name === 'storyforge_scene_verify_stop') {
      const native = await import('./scene-verification')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_scene_verify_generate') {
        const { SCENE_VERIFY_CATEGORY } = await import('../scene-verification')
        pending.sceneVerification = (await native.previewMcpSceneVerification(owner, command.args)).review
        pending.model = await captureMcpModel(SCENE_VERIFY_CATEGORY, owner.scope.projectId)
      } else if (command.name === 'storyforge_scene_verify_report_read') pending.sceneVerification = (await native.readMcpSceneReport(owner, command.args)).review
      else pending.sceneVerification = (await native.previewMcpSceneStop(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_emotion_generate') {
      const { EMOTION_BEAT_MODEL_CATEGORY, previewMcpEmotionGeneration } = await import('./emotion-beat-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const source = await previewMcpEmotionGeneration(owner, command.args)
      pending.emotionBeat = { title: source.title, action: 'generate', sources: source.contextSources }
      pending.model = await captureMcpModel(EMOTION_BEAT_MODEL_CATEGORY, owner.scope.projectId)
    }
    if (command.name === 'storyforge_work_emotion_candidate_read' || command.name === 'storyforge_work_emotion_response_read' ||
      command.name === 'storyforge_work_emotion_decide' || command.name === 'storyforge_work_emotion_abandon') {
      const native = await import('./emotion-beat-generation')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_emotion_decide') pending.emotionBeat = await native.previewMcpEmotionDecision(owner, command.args)
      else if (command.name === 'storyforge_work_emotion_abandon') {
        const { title } = await native.previewMcpEmotionAbandon(owner, command.args)
        pending.emotionBeat = { title, action: 'abandon' }
      } else if (command.name === 'storyforge_work_emotion_candidate_read') {
        const { summary } = await native.readMcpEmotionCandidate(owner, command.args)
        pending.emotionBeat = { title: summary.title, action: 'read', revision: command.args.candidateHash }
      } else {
        const { summary } = await native.readMcpEmotionResponse(owner, command.args)
        pending.emotionBeat = { title: summary.title, action: 'read', revision: command.args.responseHash }
      }
    }
    if (command.name === 'storyforge_work_emotion_read' || command.name === 'storyforge_work_emotion_write') {
      const { readMcpEmotionBeat, previewMcpEmotionBeatChange } = await import('./emotion-beats')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_work_emotion_read'
        ? await readMcpEmotionBeat(owner, command.args) : await previewMcpEmotionBeatChange(owner, command.args)
      pending.emotionBeat = review
    }
    if (command.name === 'storyforge_work_state_read' || command.name === 'storyforge_work_state_write' || command.name === 'storyforge_work_state_export') {
      const native = await import('./state-cards')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_state_read') pending.stateCard = (await native.readMcpStateCard(owner, command.args)).review
      else if (command.name === 'storyforge_work_state_export') pending.stateCard = (await native.previewMcpStateExport(owner, command.args.expectedRevision)).review
      else {
        const { review, approvalHash } = await native.previewMcpStateChange(owner, command.args)
        pending.stateCard = review
        pending.stateCardApprovalHash = approvalHash
      }
    }
    if (command.name === 'storyforge_work_inventory_write') {
      const { previewMcpInventoryChange } = await import('./inventory')
      const { review, approvalHash } = await previewMcpInventoryChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.inventory = review
      pending.inventoryApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_work_knowledge_create' || command.name === 'storyforge_work_knowledge_decide') {
      const { previewMcpKnowledgeWrite } = await import('./knowledge')
      const { review, approvalHash } = await previewMcpKnowledgeWrite(await readAuthorizedWorkspace(this.auth), command.args)
      pending.knowledge = review
      pending.knowledgeApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_work_knowledge_read') {
      const { readMcpKnowledge } = await import('./knowledge')
      pending.knowledge = (await readMcpKnowledge(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_work_knowledge_projection_read') {
      const { projectMcpChapterKnowledge } = await import('./knowledge')
      const { summary } = await projectMcpChapterKnowledge(await readAuthorizedWorkspace(this.auth), command.args, command.args.expectedRevision)
      pending.knowledge = { action: 'projection', character: summary.characterName, chapter: summary.chapterTitle, count: summary.count }
    }
    if (command.name === 'storyforge_fact_read' || command.name === 'storyforge_fact_decide') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { previewMcpFactDecision, readMcpFact } = await import('./facts')
      const read = await readMcpFact(owner, command.args)
      pending.fact = { subject: read.fact.subjectName, predicate: read.fact.predicate, value: read.fact.value, quote: read.fact.sourceQuote }
      if (command.name === 'storyforge_fact_decide') {
        const verified = await previewMcpFactDecision(owner, command.args)
        pending.factApprovalHash = verified.approvalHash
        pending.fact.decision = command.args.decision
        pending.fact.conflicts = verified.conflicts.map(fact => ({ factId: fact.id, value: fact.value, locked: fact.locked }))
      }
    }
    if (command.name === 'storyforge_work_chapter_after_candidate_adopt') {
      const { previewMcpChapterAfterAdoption } = await import('./chapter-after')
      const preview = await previewMcpChapterAfterAdoption(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: preview.current.chapter.title, action: 'adopt', draft: JSON.stringify(preview.reviewed, null, 2) }
    }
    if (command.name === 'storyforge_work_chapter_after_response_read') {
      const { readMcpChapterAfterResponse } = await import('./chapter-after')
      const { chapter } = await readMcpChapterAfterResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: chapter.title }
    }
  }

  private async prepareProductionReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    if (isCandidateDraftSaveCommand(command)) {
      const { prepareMcpCandidateDraftSave } = await import('./candidate-draft-save')
      const { native, review, reviewHash } = await prepareMcpCandidateDraftSave(await readAuthorizedWorkspace(this.auth), command)
      pending.candidateDraftSave = { native, review, reviewHash }
      return
    }
    if (command.name === 'storyforge_work_chapter_after_candidate_read') {
      const { readMcpChapterAfterCandidate } = await import('./chapter-after')
      const candidate = await readMcpChapterAfterCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: candidate.chapter.title }
    }
    if (command.name === 'storyforge_work_chapter_after_settings_change') {
      const { prepareMcpChapterAfterSettings } = await import('./chapter-after-settings')
      pending.authorText = { fields: prepareMcpChapterAfterSettings(await readAuthorizedWorkspace(this.auth), command.args) }
    }
    if (command.name === 'storyforge_work_chapter_after_skip') {
      const { previewMcpChapterAfterSkip } = await import('./chapter-after')
      const { chapter, child } = await previewMcpChapterAfterSkip(await readAuthorizedWorkspace(this.auth), command.args)
      pending.authorText = { field: { label: chapter.title, value: `章后建议运行 #${child.run.id}`, proposed: '本次不运行', currentView: true } }
    }
    if (command.name === 'storyforge_work_chapter_after_run') {
      const { previewMcpChapterAfter } = await import('./chapter-after')
      const review = await previewMcpChapterAfter(await readAuthorizedWorkspace(this.auth), command.args)
      pending.chapterAfterApprovalHash = review.approvalHash
      pending.prose = { title: review.chapter.title, downstream: { policy: review.settings.policy, tasks: review.settings.taskTypes,
        models: review.models.map(({ category, model, provider, destination }) => ({ category, model, provider, destination })) } }
    }
    if (command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_work_prose_selection_read'
      || command.name === 'storyforge_work_prose_selection_change') {
      const api = await import('./selection-edit')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_work_prose_selection_start') {
        const plan = await api.prepareMcpSelectionStart(owner, this.auth, command.args)
        pending.selectionEdit = plan.review
        pending.selectionEditApprovalHash = plan.hash
        pending.model = await captureMcpModel(plan.category, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_prose_selection_change') {
        pending.selectionEdit = (await api.prepareMcpSelectionChange(owner, this.auth, command.args)).review
      } else pending.selectionEdit = (await api.readMcpSelectionPart(owner, command.args)).review
    }
    if (command.name === 'storyforge_work_prose_generate') {
      const { previewMcpProseGeneration, proseModelCategory } = await import('./prose')
      const review = await previewMcpProseGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: review.title, path: review.path, operation: command.args.operation,
        instruction: command.args.authorInstruction, lengthPlan: review.lengthPlan, replacing: command.args.operation === 'generate' && Boolean(review.existing.trim()) }
      pending.proseApprovalHash = review.approvalHash
      pending.model = await captureMcpModel(proseModelCategory(command.args.operation))
    }
    if (command.name === 'storyforge_work_prose_task_stop' || command.name === 'storyforge_work_prose_task_resume'
      || command.name === 'storyforge_work_prose_task_end') {
      const { previewMcpProseControl, proseModelCategory } = await import('./prose')
      const action = command.name === 'storyforge_work_prose_task_stop' ? 'stop' : command.name === 'storyforge_work_prose_task_end' ? 'end' : 'resume'
      const review = await previewMcpProseControl(await readAuthorizedWorkspace(this.auth), command.args, action)
      pending.prose = { title: review.chapter.title, control: action }
      if (action === 'resume' && review.operation) pending.model = await captureMcpModel(proseModelCategory(review.operation))
    }
    if (command.name === 'storyforge_work_prose_candidate_read') {
      const { requireMcpProseCandidate } = await import('./prose')
      const { chapter } = await requireMcpProseCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: chapter.title }
    }
    if (command.name === 'storyforge_work_prose_response_read') {
      const { readMcpProseResponse } = await import('./prose')
      const { title } = await readMcpProseResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title }
    }
    if (command.name === 'storyforge_work_prose_candidate_revise') {
      const { previewMcpProseRevision } = await import('./prose')
      const { chapter, candidate } = await previewMcpProseRevision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: chapter.title, operation: candidate.operation === 'continue' ? 'continue' : 'generate',
        action: 'revise', draft: command.args.draft }
    }
    if (command.name === 'storyforge_work_prose_candidate_decide') {
      const { previewMcpProseDecision } = await import('./prose')
      const { candidate, chapter, afterReview } = await previewMcpProseDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.proseAfterReviewHash = afterReview?.reviewHash
      pending.prose = { title: chapter.title, operation: candidate.operation === 'continue' ? 'continue' : 'generate',
        action: command.args.decision, draft: candidate.outputText, downstream: afterReview?.display }
    }
    if (command.name === 'storyforge_comic_media_generate') {
      const { previewMcpComicImageGeneration } = await import('./comic-media')
      const review = await previewMcpComicImageGeneration(await readAuthorizedWorkspace(this.auth), command.args, pending.receipt.id)
      pending.comicImageReview = review
      pending.comic = { stage: 'comic-media-generate', targets: [review.targetKey], rights: command.args.rights,
        imageGeneration: { warnings: review.capabilityWarnings, count: review.count, ...review.providerSize,
          regenerate: command.args.regenerate === true, sentReferences: review.transmittedReferenceAssetKeys.length } }
    }
    if (command.name === 'storyforge_comic_media_upload') {
      const { requireMcpComicMediaTarget } = await import('./comic-media')
      const target = await requireMcpComicMediaTarget(await readAuthorizedWorkspace(this.auth), command.args.target)
      pending.comic = { stage: 'comic-media-upload', targets: [target.key + ' / ' + target.revision], rights: command.args.rights }
    }
    if (command.name === 'storyforge_comic_media_select') {
      const { previewMcpComicMediaSelection, readMcpComicMedia } = await import('./comic-media')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { asset, target } = await previewMcpComicMediaSelection(owner, command.args)
      const { blob } = await readMcpComicMedia(owner, command.args)
      pending.comic = { stage: 'comic-media-select', targets: [target.key + ' / ' + target.revision, asset.stableKey], image: blob }
    }
    if (command.name === 'storyforge_comic_media_read') {
      const { readMcpComicMedia } = await import('./comic-media')
      const { metadata } = await readMcpComicMedia(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: 'comic-media-read', targets: [metadata.assetKey + ' / ' + metadata.contentHash] }
    }
    if (command.name === 'storyforge_comic_media_remove') {
      const { prepareMcpComicMediaRemoval } = await import('./comic-media')
      const { review, reviewHash } = await prepareMcpComicMediaRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: 'remove-media', manifestHash: command.args.manifestHash, targets: [review.asset.stableKey],
        draft: JSON.stringify({ original: review.original, selectedPanels: review.selectedPanels.map(panel => panel.stableKey),
          selectedSubjects: review.selectedSubjects.map(subject => subject.stableKey),
          referenceImages: review.references.map(asset => asset.stableKey) }, null, 2) }
      pending.comicMediaRemovalReviewHash = reviewHash
    }
    if (command.name === 'storyforge_comic_quality_read') {
      const { prepareMcpComicQualityRead } = await import('./comic')
      const { report, reviewHash } = await prepareMcpComicQualityRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: 'read-quality', manifestHash: command.args.manifestHash, draft: JSON.stringify(report, null, 2) }
      pending.comicQualityReviewHash = reviewHash
    }
    if (command.name === 'storyforge_comic_draft_export') {
      const { prepareMcpComicDraftExport } = await import('./comic-draft-export')
      const { summary, reviewHash } = await prepareMcpComicDraftExport(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = summary.filename
      pending.comic = { stage: summary.format, manifestHash: summary.manifestHash,
        targets: [summary.pageCount + ' pages / ' + summary.panelCount + ' panels'] }
      pending.comicDraftExportHash = reviewHash
    }
    if (command.name === 'storyforge_comic_visual_subject_read') {
      const { prepareMcpComicVisualSubjectRead } = await import('./comic-subjects')
      const { evidence, reviewHash } = await prepareMcpComicVisualSubjectRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: 'read-visual-subject', manifestHash: evidence.manifestHash,
        targets: evidence.selected ? [evidence.selected.stableKey] : undefined, draft: JSON.stringify(evidence, null, 2) }
      pending.comicSubjectReviewHash = reviewHash
    }
    if (command.name === 'storyforge_comic_visual_subject_change') {
      const { prepareMcpComicVisualSubjectChange } = await import('./comic-subjects')
      const { review, reviewHash } = await prepareMcpComicVisualSubjectChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: `${command.args.change.kind}-visual-subject`, manifestHash: command.args.manifestHash,
        draft: JSON.stringify({ subject: review.selected, proposed: review.draft, panels: review.panels.map(panel => panel.stableKey),
          ownedReferenceImages: review.assets.map(asset => asset.stableKey), referencedBy: review.images?.references.map(asset => asset.stableKey),
          clearReferences: review.clearReferences }, null, 2) }
      pending.comicSubjectReviewHash = reviewHash
    }
    if (command.name === 'storyforge_comic_start') {
      const { prepareMcpComicStart } = await import('./comic')
      const ready = await prepareMcpComicStart(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: 'start-production', manifestHash: ready.root.activeSourceManifestHash, targets: ready.targetPageKeys }
    }
    if (command.name === 'storyforge_comic_release_publish') {
      const { checkMcpComicRelease } = await import('./comic')
      const review = await checkMcpComicRelease(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: review.tier, manifestHash: review.sourceManifestHash, publication: review }
    }
    if (command.name === 'storyforge_comic_generate') {
      const { prepareMcpComicGeneration } = await import('./comic')
      const prepared = await prepareMcpComicGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: command.args.stage, manifestHash: command.args.manifestHash, instruction: command.args.authorInstruction,
        sourceUnits: prepared.sourceUnits, targets: prepared.targets }
      pending.comicReviewHash = prepared.readbackHash
      pending.model = await captureMcpModel('comic.' + command.args.stage)
    }
    if (command.name === 'storyforge_comic_task_stop_waiting') {
      const { previewMcpComicStop } = await import('./comic')
      const task = await previewMcpComicStop(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: 'stop-waiting', targets: [task.stage!, '#' + task.runId] }
    }
    if (command.name === 'storyforge_comic_task_recover') {
      const { previewMcpComicCandidateRecovery } = await import('./comic')
      const candidate = await previewMcpComicCandidateRecovery(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash,
        targets: ['#' + command.args.runId, candidate.candidateHash] }
    }
    if (command.name === 'storyforge_comic_candidate_read') {
      const { prepareMcpComicCandidateRead } = await import('./comic')
      const { candidate, workingDraft, reviewHash } = await prepareMcpComicCandidateRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comicReviewHash = reviewHash
      pending.comic = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash,
        targets: ['#' + command.args.runId, candidate.candidateHash], draft: workingDraft?.text }
    }
    if (command.name === 'storyforge_comic_response_read') {
      const { readMcpComicResponse } = await import('./comic')
      const response = await readMcpComicResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: response.stage! }
    }
    if (command.name === 'storyforge_comic_candidate_decide') {
      const { previewMcpComicDecision } = await import('./comic')
      const comicOwner = await readAuthorizedWorkspace(this.auth)
      const { current, payload, visualInspection, reviewHash } = await previewMcpComicDecision(comicOwner, command.args)
      pending.comicReviewHash = reviewHash
      pending.comic = { stage: current.candidate.stage, manifestHash: current.candidate.sourceManifestHash,
        decision: command.args.decision, draft: JSON.stringify(payload, null, 2), recovery: !!command.args.recoverOperationId,
        targets: ['#' + command.args.runId, current.candidate.candidateHash, ...current.candidate.targetPageKeys, ...current.candidate.targetPanelKeys, ...current.candidate.targetIssueKeys],
        replaceDownstream: command.args.allowReplaceDownstream, visualInspection,
        visualReviewPath: visualInspection ? '/comic/preview?work=' + comicOwner.scope.workId : undefined }
    }
    if (command.name === 'storyforge_motion_episode_set') {
      const { prepareMcpMotionEpisode } = await import('./motion')
      await prepareMcpMotionEpisode(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'select-episode', episodeNumber: command.args.episodeNumber }
    }
    if (command.name === 'storyforge_motion_manual_read' || command.name === 'storyforge_motion_manual_save') {
      const { prepareMcpMotionManualReview } = await import('./motion-manual')
      const { result, proposed, requiresReplacement, reviewHash } = await prepareMcpMotionManualReview(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: result.stage, episodeNumber: result.episodeNumber, manifestHash: result.manifestHash,
        replaceDownstream: command.name === 'storyforge_motion_manual_save' && requiresReplacement,
        draft: JSON.stringify({ current: result.editable, localDraft: result.authorDraft, affectedRecords: result.affectedRecords,
          ...(proposed === undefined ? {} : { proposed }) }, null, 2) }
      pending.motionNativeReviewHash = reviewHash
    }
    if (command.name === 'storyforge_motion_media_upload' || command.name === 'storyforge_motion_media_select' || command.name === 'storyforge_motion_material_remove') {
      const { prepareMcpMotionMediaChange } = await import('./motion-media')
      const change = command.name === 'storyforge_motion_media_upload' ? { action: 'upload', args: command.args } as const
        : command.name === 'storyforge_motion_media_select' ? { action: 'select', args: command.args } as const
          : { action: 'remove', args: command.args } as const
      const { summary, reviewHash } = await prepareMcpMotionMediaChange(await readAuthorizedWorkspace(this.auth), change)
      pending.motion = { stage: 'reference-' + change.action, episodeNumber: change.args.episodeNumber, manifestHash: change.args.manifestHash,
        targets: summary.label ? [summary.label] : undefined, draft: JSON.stringify(summary, null, 2),
        ...(change.action === 'upload' && { rights: change.args.rights, instruction: change.args.note }) }
      pending.motionNativeReviewHash = reviewHash
    }
    if (command.name === 'storyforge_motion_media_read') {
      const { readMcpMotionMedia } = await import('./motion-media')
      const { blob, metadata } = await readMcpMotionMedia(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'reference-read', targets: [metadata.referenceKey, metadata.contentHash],
        ...(metadata.mimeType.startsWith('image/') && { image: blob }), instruction: metadata.note }
    }
    if (command.name === 'storyforge_motion_quality_report') {
      const { readMcpMotionQuality } = await import('./motion-review')
      const { report, reportHash } = await readMcpMotionQuality(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'quality-report', episodeNumber: report.episodeNumber, manifestHash: command.args.manifestHash,
        draft: JSON.stringify(report, null, 2) }
      pending.motionNativeReviewHash = reportHash
    }
    if (command.name === 'storyforge_motion_review_decide') {
      const { prepareMcpMotionReviewDecision } = await import('./motion-review')
      const { issue, hash } = await prepareMcpMotionReviewDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'quality-' + command.args.status, episodeNumber: issue.episodeNumber, manifestHash: command.args.manifestHash,
        targets: [issue.stableKey], draft: JSON.stringify({ issue, status: command.args.status }, null, 2) }
      pending.motionNativeReviewHash = hash
    }
    if (command.name === 'storyforge_motion_prompt_read') {
      const { readMcpMotionPrompt } = await import('./motion-prompt')
      const { output, promptHash } = await readMcpMotionPrompt(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: output.stage, episodeNumber: output.episodeNumber, promptVersionHash: output.resolved.contentHash,
        targets: [output.overrideScope, output.resolved.source], draft: JSON.stringify({ effectivePrompt: output.resolved.instruction,
          localInstruction: output.authorInstruction, historyCount: output.history.length }, null, 2) }
      pending.motionNativeReviewHash = promptHash
    }
    if (command.name === 'storyforge_motion_prompt_edit') {
      const { prepareMcpMotionPromptEdit } = await import('./motion-prompt')
      const { output, proposed, reviewHash } = await prepareMcpMotionPromptEdit(await readAuthorizedWorkspace(this.auth), command.args)
      const action = command.args.change.kind
      pending.motion = { stage: output.stage, episodeNumber: output.episodeNumber, promptVersionHash: output.resolved.contentHash,
        targets: [output.overrideScope, action], draft: JSON.stringify({ currentOverride: output.override?.instruction ?? null, currentInstruction: output.authorInstruction,
          proposed, affectedPacks: action === 'set-instruction' ? 0 : output.affectedPacks }, null, 2) }
      pending.motionNativeReviewHash = reviewHash
    }
    if (command.name === 'storyforge_motion_generate') {
      const { prepareMcpMotionGeneration } = await import('./motion')
      const { motionDramaStageModelCategoryV1 } = await import('../motion-drama/durable-production')
      const prepared = await prepareMcpMotionGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: command.args.stage, episodeNumber: command.args.episodeNumber, manifestHash: command.args.manifestHash,
        instruction: prepared.authorInstruction, sourceCount: prepared.sourceCount, promptVersionHash: prepared.promptVersionHash,
      }
      pending.motionReviewHash = prepared.reviewHash
      pending.model = await captureMcpModel(motionDramaStageModelCategoryV1(command.args.stage))
    }
    if (command.name === 'storyforge_motion_candidate_read') {
      const { prepareMcpMotionCandidateRead } = await import('./motion')
      const { candidate, workingDraft, reviewHash } = await prepareMcpMotionCandidateRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motionNativeReviewHash = reviewHash
      pending.motion = { stage: candidate.stage, episodeNumber: candidate.episodeNumber, manifestHash: candidate.sourceManifestHash,
        targets: ['#' + command.args.runId, candidate.candidateHash], draft: workingDraft?.text }
    }
    if (command.name === 'storyforge_motion_response_read') {
      const { readMcpMotionResponse } = await import('./motion')
      const { stage } = await readMcpMotionResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: stage! }
    }
    if (command.name === 'storyforge_motion_task_stop_waiting') {
      const { previewMcpMotionStop } = await import('./motion')
      const task = await previewMcpMotionStop(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'stop-waiting', targets: [task.stage!, '#' + task.runId], episodeNumber: task.candidate?.episodeNumber }
    }
    if (command.name === 'storyforge_motion_task_recover') {
      const { previewMcpMotionRecoveredCandidate } = await import('./motion')
      const task = await previewMcpMotionRecoveredCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: task.stage!, targets: ['#' + task.runId, '#' + task.lastSequence, command.args.candidateHash],
        episodeNumber: task.candidate?.episodeNumber, manifestHash: task.candidate?.manifestHash }
    }
    if (command.name === 'storyforge_motion_candidate_decide') {
      const { previewMcpMotionDecision } = await import('./motion')
      const { current, payload, replaceDownstream, reviewHash } = await previewMcpMotionDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motionNativeReviewHash = reviewHash
      pending.motion = { stage: current.candidate.stage, episodeNumber: current.candidate.episodeNumber, manifestHash: current.candidate.sourceManifestHash,
        targets: ['#' + command.args.runId, current.candidate.candidateHash], decision: command.args.decision,
        draft: JSON.stringify(payload, null, 2), replaceDownstream, recovery: !!command.args.recoverOperationId,
      }
    }
    if (command.name === 'storyforge_motion_prompt_pack_compile') {
      const { prepareMcpMotionPack } = await import('./motion')
      const pack = await prepareMcpMotionPack(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motionNativeReviewHash = pack.reviewHash
      pending.motion = { stage: 'compile-prompt-pack', episodeNumber: command.args.episodeNumber, targets: pack.shots, manifestHash: pack.manifestHash,
        provider: command.args.provider, providerProfile: pack.providerProfile }
    }
    if (command.name === 'storyforge_motion_prompt_pack_read') {
      const { readMcpMotionPack } = await import('./motion')
      const { metadata } = await readMcpMotionPack(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'read-prompt-pack', episodeNumber: metadata.episodeNumber, provider: metadata.provider, providerProfile: metadata.providerProfile }
    }
    if (command.name === 'storyforge_motion_prompt_pack_shot_copy') {
      const { prepareMcpMotionPackShotCopy } = await import('./motion')
      const { review } = await prepareMcpMotionPackShotCopy(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motionNativeReviewHash = await hashCanonicalValue(review)
      pending.motion = { stage: 'copy-shot-prompt', episodeNumber: review.episodeNumber,
        targets: ['v' + review.version, '#' + review.shotNumber, review.shotKey], provider: 'Seedance', providerProfile: review.providerProfile }
    }
    if (command.name === 'storyforge_motion_release_publish') {
      const { checkMcpMotionRelease } = await import('./motion')
      const preview = await checkMcpMotionRelease(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'publish', manifestHash: preview.sourceManifestHash, publication: preview,
        targets: preview.episodes.map(episode => String(episode)), provider: preview.providers.join(' / '), instruction: preview.tier }
    }
    if (command.name === 'storyforge_world_map_recover') {
      const { prepareMcpWorldMapRecovery } = await import('./world-map-recovery')
      pending.worldMapRecovery = await prepareMcpWorldMapRecovery(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_world_map_manual_change') {
      const { previewMcpWorldMapManual } = await import('./world-map-manual')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, approvalHash } = await previewMcpWorldMapManual(owner, command.args)
      pending.worldMapManual = review
      pending.worldMapManualApprovalHash = approvalHash
      pending.mapPath = worldMapMcpPath(owner)
    }
    if ('worldNodeId' in command.args) {
      const owner = await readAuthorizedWorkspace(this.auth)
      const node = await readMcpMapNode(owner, command.args.worldNodeId)
      if ('expectedRevision' in command.args) await ensureMapRevision(node, command.args.expectedRevision)
      if (command.name === 'storyforge_world_map_reference_import' && !node.mapConfigJSON) throw mcpUnavailable()
      if (command.name === 'storyforge_world_map_candidate_read') {
        const { requireMcpMapCandidate } = await import('./world-map')
        await requireMcpMapCandidate(owner, command.args)
      }
      if (command.name === 'storyforge_world_map_reject' || command.name === 'storyforge_world_map_adopt') {
        const current = await readNativeMapCandidate(owner, node)
        if (current?.snapshot.run.id !== command.args.runId || current.candidate.candidateHash !== command.args.candidateHash) {
          throw new McpActionError('conflict', 'Read the exact pending map candidate before asking for an author decision.')
        }
        if (command.name === 'storyforge_world_map_adopt') pending.mapAdoptionOrigin = current.adoptionOperationId ?? pending.receipt.id
      }
      if (command.name === 'storyforge_world_map_generate') pending.model = await captureMcpModel('geography.world-map', owner.scope.projectId)
      pending.target = [pending.target, node.name].filter(Boolean).join(' / ')
      pending.mapPath = worldMapMcpPath(owner)
    }
    if (command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export') {
      const { checkMcpAtlasArtifact } = await import('./atlas')
      const { view } = await checkMcpAtlasArtifact(await readAuthorizedWorkspace(this.auth), command.name === 'storyforge_world_map_atlas_png'
        ? { format: 'png', input: command.args } : { format: 'basemap-json', input: command.args })
      pending.target = [pending.target, view.nodeName].filter(Boolean).join(' / ')
      pending.mapPath = view.path
    }
    if (command.name === 'storyforge_world_map_paint_mode_change') {
      const { mcpPaintTarget, prepareMcpPaintMode } = await import('./atlas-paint')
      const { current, status } = await prepareMcpPaintMode(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, current.view.nodeName].filter(Boolean).join(' / ')
      pending.mapPath = current.view.path
      pending.atlasPaint = { ...mcpPaintTarget(command.args), modeChange: { from: status.displayMode, to: command.args.mode } }
    }
    if (command.name === 'storyforge_world_map_paint_cache_clear') {
      const { prepareMcpAtlasCacheClear } = await import('./atlas-cache')
      const { mcpPaintTarget } = await import('./atlas-paint')
      const { view, cache } = await prepareMcpAtlasCacheClear(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, view.nodeName].filter(Boolean).join(' / ')
      pending.mapPath = view.path
      pending.atlasPaint = { ...mcpPaintTarget(command.args), cacheDamage: cache.reason }
    }
    if (command.name === 'storyforge_world_map_paint_import' || command.name === 'storyforge_world_map_paint_generate'
      || command.name === 'storyforge_world_map_paint_remove') {
      const api = await import('./atlas-paint')
      const owner = await readAuthorizedWorkspace(this.auth)
      const target = api.mcpPaintTarget(command.args)
      const current = await api.describeMcpPaintState(owner, target)
      if (command.name === 'storyforge_world_map_paint_remove' && current.artHash !== command.args.artHash
        && current.temporaryArtwork?.artHash !== command.args.artHash) {
        throw new McpActionError('conflict', 'The selected artwork changed. Read the atlas again.')
      }
      pending.atlasPaint = { ...target, oldArtHash: current.artHash }
      if (command.name === 'storyforge_world_map_paint_generate') pending.model = await api.captureMcpAtlasImageModel()
    }
    if (command.name === 'storyforge_world_map_paint_read' || command.name === 'storyforge_world_map_paint_adopt'
      || command.name === 'storyforge_world_map_paint_reject') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const candidate = (await this.atlasPaintSession()).get(owner, command.args)
      const node = await readMcpMapNode(owner, candidate.target.worldNodeId)
      pending.target = [pending.target, node.name].filter(Boolean).join(' / ')
      pending.mapPath = worldMapMcpPath(owner)
      pending.atlasPaint = { ...candidate.target, candidateHash: candidate.candidateHash, oldArtHash: candidate.oldArtHash,
        image: command.name === 'storyforge_world_map_paint_adopt' ? candidate.art.image : undefined,
        temporary: candidate.art.version === 1 }
      if (command.name === 'storyforge_world_map_paint_adopt') {
        if (candidate.staleAtReceipt) throw new McpActionError('conflict', 'The original map changed while the image provider was generating.')
        const { checkMcpPaintBasis } = await import('./atlas-paint')
        await checkMcpPaintBasis(owner, candidate.target, candidate.oldArtHash)
      }
    }
    if (command.name === 'storyforge_world_release_read') {
      const { describeMcpWorldRelease } = await import('./world-release')
      const description = await describeMcpWorldRelease(await readAuthorizedWorkspace(this.auth), this.auth, command.args)
      pending.target = [pending.target, description.identity.releaseLabel, command.args.resourceKey].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_work_release_export') {
      const { authorizeMcpWorkExport } = await import('./product-exports')
      const { release } = await authorizeMcpWorkExport(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, release.label + ' (v' + release.version + ')'].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_adaptation_create') {
      const { checkMcpAdaptationCreation } = await import('./adaptation')
      const { source, target } = await checkMcpAdaptationCreation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = source.sourceTitle
      pending.adaptation = {
        medium: target.medium, hash: source.sourceHash, title: command.args.title, targetSpec: target.targetSpec,
        labels: source.units.map(unit => unit.label), unitCount: source.unitCount, writtenChapterCount: source.writtenChapterCount,
      }
    }
    if (command.name === 'storyforge_adaptation_source_read') {
      const { checkMcpAdaptationRead } = await import('./adaptation')
      const { root, labels } = await checkMcpAdaptationRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.adaptation = { medium: root.medium, hash: root.activeSourceManifestHash, labels, unitCount: labels.length }
    }
    if (command.name === 'storyforge_adaptation_source_sync') {
      const { prepareMcpAdaptationSync } = await import('./adaptation-source-sync')
      const { summary } = await prepareMcpAdaptationSync(await readAuthorizedWorkspace(this.auth), command.args)
      const review = { stage: 'source-sync', manifestHash: summary.manifestHash, replaceDownstream: summary.draftReset.length > 0,
        draft: JSON.stringify({ changes: summary.changes, draftReset: summary.draftReset, currentManifestVersion: summary.manifestVersion,
          existingReleaseHashes: summary.releaseHashes }, null, 2) }
      if (summary.medium === 'motion-drama') pending.motion = review
      else if (summary.medium === 'comic') pending.comic = review
      else pending.screenplay = review
    }
    if (command.name === 'storyforge_adaptation_reopen') {
      const { prepareMcpAdaptationReopen } = await import('./adaptation-reopen')
      const { root, releases, reviewHash } = await prepareMcpAdaptationReopen(await readAuthorizedWorkspace(this.auth), command.args.adaptationRevision)
      const review = { stage: 'reopen-review', manifestHash: root.activeSourceManifestHash,
        targets: releases.map(release => 'v' + release.version + ' ' + release.label) }
      if (root.medium === 'screenplay') pending.screenplay = review
      else pending.comic = review
      pending.adaptationReopenReviewHash = reviewHash
    }
    if (command.name === 'storyforge_adaptation_planning_read' || command.name === 'storyforge_adaptation_planning_save') {
      const { prepareMcpAdaptationPlanning } = await import('./adaptation-planning')
      const { root, result, effects, proposal, reviewHash } = await prepareMcpAdaptationPlanning(await readAuthorizedWorkspace(this.auth), command.args)
      const review = { stage: result.stage, manifestHash: result.manifestHash,
        replaceDownstream: command.name === 'storyforge_adaptation_planning_save' && effects.requiresReplacement,
        draft: JSON.stringify({ current: result.value, authorDraft: result.authorDraft,
          affectedRecords: result.affectedRecords, ...(proposal !== undefined && { proposed: proposal }) }, null, 2) }
      if (root.medium === 'screenplay') pending.screenplay = review
      else pending.comic = review
      pending.adaptationPlanningReviewHash = reviewHash
    }
    if (command.name === 'storyforge_adaptation_issue_read' || command.name === 'storyforge_adaptation_issue_dismiss') {
      const { prepareMcpAdaptationIssue } = await import('./adaptation-review')
      const dismiss = command.name === 'storyforge_adaptation_issue_dismiss'
      const { evidence, reviewHash } = await prepareMcpAdaptationIssue(await readAuthorizedWorkspace(this.auth), command.args, dismiss)
      const review = { stage: dismiss ? 'dismiss-review-finding' : 'read-review-finding', manifestHash: evidence.manifestHash,
        targets: [evidence.issue.stableKey], draft: JSON.stringify({ issue: evidence.issue, authorReason: evidence.authorReason,
          ...(dismiss && command.args.reason && { proposedAuthorReason: command.args.reason }) }, null, 2) }
      if (evidence.medium === 'screenplay') pending.screenplay = review
      else pending.comic = review
      pending.adaptationIssueReviewHash = reviewHash
    }
    if (command.name === 'storyforge_comic_page_read') {
      const { prepareMcpComicPageRead } = await import('./comic-editor')
      const { evidence, reviewHash } = await prepareMcpComicPageRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comicEditorReviewHash = reviewHash
      pending.comic = { stage: 'read-page', manifestHash: evidence.manifestHash, targets: [evidence.page.stableKey],
        draft: JSON.stringify(evidence, null, 2) }
    }
    if (command.name === 'storyforge_comic_editor_apply') {
      const { prepareMcpComicEditorChange } = await import('./comic-editor')
      const { review, reviewHash } = await prepareMcpComicEditorChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comicEditorReviewHash = reviewHash
      pending.comic = { stage: command.args.change.kind, manifestHash: command.args.manifestHash,
        replaceDownstream: command.args.change.kind === 'delete-page', draft: JSON.stringify(review, null, 2) }
    }
    if (command.name === 'storyforge_adaptation_author_review') {
      const { prepareMcpAdaptationAuthorReview } = await import('./adaptation-author-review')
      const { review, reviewHash } = await prepareMcpAdaptationAuthorReview(await readAuthorizedWorkspace(this.auth), command.args)
      const selection = { stage: review.category, manifestHash: command.args.manifestHash, targets: [review.target.stableKey],
        draft: JSON.stringify(review, null, 2) }
      if (review.medium === 'comic') pending.comic = selection
      else pending.screenplay = selection
      pending.adaptationAuthorReviewHash = reviewHash
    }
    if (command.name === 'storyforge_worldview_field_save') {
      const { previewMcpWorldviewSave } = await import('./worldview')
      const review = await previewMcpWorldviewSave(await readAuthorizedWorkspace(this.auth), command.args)
      pending.worldview = { field: review.label, worldGroupName: review.worldGroupName,
        authorEdit: { before: review.beforeText, after: review.afterText } }
    }
    if (command.name === 'storyforge_worldview_field_read' || command.name === 'storyforge_worldview_field_generate') {
      const api = await import('./worldview')
      const owner = await readAuthorizedWorkspace(this.auth)
      const generation = command.name === 'storyforge_worldview_field_generate' ? await api.prepareMcpWorldviewGeneration(owner, command.args) : undefined
      const field = generation?.current ?? await api.readMcpWorldviewField(owner, command.args)
      if (generation) {
        pending.model = await captureMcpModel(generation.category)
        pending.worldviewGeneration = generation
      }
      pending.worldview = {
        field: field.spec.aiGeneration.label, worldGroupName: field.worldGroupName, sourceHash: field.sourceHash,
        mode: command.name === 'storyforge_worldview_field_generate' ? command.args.mode : undefined,
        instruction: generation?.request,
      }
    }
    if (command.name === 'storyforge_worldview_candidate_read' || command.name === 'storyforge_worldview_candidate_revise'
      || command.name === 'storyforge_worldview_candidate_adopt' || command.name === 'storyforge_worldview_candidate_reject') {
      const api = await import('./worldview')
      const current = await api.checkMcpWorldviewCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      if (command.name === 'storyforge_worldview_candidate_revise') api.checkMcpWorldviewRevision(current, command.args.draft)
      pending.worldview = {
        field: current.candidate.payload.label, mode: current.status.operation, worldGroupName: current.worldGroupName,
        draft: current.candidate.draft,
        revisedDraft: command.name === 'storyforge_worldview_candidate_revise' ? command.args.draft : undefined,
      }
    }
    if (command.name === 'storyforge_worldview_run_received_read' || command.name === 'storyforge_worldview_run_end') {
      const { checkMcpWorldviewRun } = await import('./worldview')
      const current = await checkMcpWorldviewRun(await readAuthorizedWorkspace(this.auth), command.args, command.name === 'storyforge_worldview_run_end')
      pending.worldview = { field: current.status.field, mode: current.status.operation, worldGroupName: current.worldGroupName }
    }
    if (command.name === 'storyforge_short_novel_release_publish') {
      const { requireMcpShortNovelPublish } = await import('./short-novel')
      const owner = await readAuthorizedWorkspace(this.auth)
      await requireMcpShortNovelPublish(owner, command.args)
      pending.target = [owner.work.title, command.args.label].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_short_novel_authoring_read' || command.name === 'storyforge_short_novel_authoring_write') {
      const { prepareMcpShortNovelAuthoring } = await import('./short-novel-authoring')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, reviewHash } = await prepareMcpShortNovelAuthoring(owner, command.args)
      pending.target = owner.work.title
      pending.shortNovelAuthoring = review
      pending.shortNovelAuthoringHash = reviewHash
    }
    if (command.name === 'storyforge_short_novel_candidate_generate') {
      const { checkMcpShortNovelGeneration } = await import('./short-novel')
      const { owner, generation } = await this.window.withSavedAuthorState(async () => {
        const owner = await readAuthorizedWorkspace(this.auth)
        return { owner, generation: await checkMcpShortNovelGeneration(owner, command.args) }
      })
      const { category, path, chapterTitle, workbenchInput } = generation
      pending.model = await captureMcpModel(category, owner.scope.projectId)
      pending.target = [owner.work.title, chapterTitle].filter(Boolean).join(' / ')
      pending.shortNovel = { ...command.args, path, workbenchInput }
    }
    if (command.name === 'storyforge_short_novel_candidate_read' || command.name === 'storyforge_short_novel_candidate_adopt'
      || command.name === 'storyforge_short_novel_candidate_reject') {
      const api = await import('./short-novel')
      const owner = await readAuthorizedWorkspace(this.auth)
      const candidate: Awaited<ReturnType<typeof api.checkMcpShortNovelCandidate>>
        & Partial<Pick<Awaited<ReturnType<typeof api.checkMcpShortNovelAdoption>>, 'authorPayload' | 'workingDraft' | 'reviewHash'>> =
        command.name === 'storyforge_short_novel_candidate_adopt' ? await api.checkMcpShortNovelAdoption(owner, command.args)
        : command.name === 'storyforge_short_novel_candidate_read' ? await api.prepareMcpShortNovelCandidateRead(owner, command.args)
          : await api.checkMcpShortNovelCandidate(owner, command.args)
      const { metadata } = candidate
      pending.shortNovel = { stage: metadata.stage, path: metadata.path, runId: metadata.runId,
        chapterKey: metadata.chapterKey ?? undefined, issueKey: metadata.issueKey ?? undefined,
        ...(candidate.authorPayload !== undefined && { original: JSON.stringify(candidate.candidate.payload, null, 2),
          proposed: JSON.stringify(candidate.authorPayload, null, 2) }),
        ...(candidate.workingDraft !== undefined && (command.name !== 'storyforge_short_novel_candidate_read' || command.args.includeWorkingDraft)
          && { workingDraft: candidate.workingDraft?.text ?? null }),
      }
      pending.shortNovelReviewHash = candidate.reviewHash
    }
    if (command.name === 'storyforge_short_novel_task_change') {
      const { prepareMcpShortNovelTaskChange } = await import('./short-novel')
      const { runId, stage, path, reviewHash, authorPayload } = await prepareMcpShortNovelTaskChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.shortNovel = { runId, stage, path, taskAction: command.args.action,
        ...(authorPayload !== undefined && { proposed: JSON.stringify(authorPayload, null, 2) }) }
      pending.shortNovelReviewHash = reviewHash
    }
  }

  private async prepareWorldReleaseReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    if (command.name === 'storyforge_world_narrative_query_options' || command.name === 'storyforge_world_narrative_query'
      || command.name === 'storyforge_world_narrative_query_read') {
      const { prepareMcpNarrativeQuery } = await import('./world-narrative-query')
      const release = await prepareMcpNarrativeQuery(await readAuthorizedWorkspace(this.auth), this.auth, command.args)
      const { projection } = command.args
      const views = { canon: '已发生内容', 'author-plan': '作者计划', development: '发展与承诺', character: '角色认知' }
      const axes = { occurred: '发生时点', valid: '有效时点', acquired: '获知时点' }
      const filters = command.name === 'storyforge_world_narrative_query' ? command.args.filters : undefined
      pending.target = [pending.target, release.label].filter(Boolean).join(' / ')
      pending.authorText = { fields: [
        { label: '封存版本', value: `v${release.version}\n${release.contentHash}` },
        { label: '叙事视角', value: views[projection.kind] },
        ...(projection.kind === 'character' ? [
          { label: '角色', value: projection.characterKey },
          { label: '获知截止', value: `${projection.timelineKey} · ${projection.tick}` },
        ] : []),
        ...(filters ? [
          ...(filters.text ? [{ label: '关键词', value: filters.text }] : []),
          ...(filters.entityKey ? [{ label: '实体', value: filters.entityKey }] : []),
          ...(filters.storyArcKey ? [{ label: '故事线', value: filters.storyArcKey }] : []),
          ...(filters.time ? [{ label: axes[filters.time.axis], value: `${filters.time.timelineKey} · ${filters.time.tick}` }] : []),
          ...(filters.expandCausal ? [{ label: '因果展开', value: '沿已确认的因果展开一步' }] : []),
          ...(filters.cursor ? [{ label: '分页', value: '继续同一查询的下一页' }] : []),
        ] : []),
        ...(command.name === 'storyforge_world_narrative_query_options' && command.args.kind
          ? [{ label: '筛选项类型', value: command.args.kind }] : []),
        ...(command.name === 'storyforge_world_narrative_query_read' ? [
          { label: '原文条目', value: command.args.semanticId },
          { label: '条目修订校验值', value: command.args.revisionHash },
        ] : []),
      ] }
    }
    if (command.name === 'storyforge_world_narrative_compile_start' || command.name === 'storyforge_world_narrative_compile_control'
      || command.name === 'storyforge_world_narrative_compile_seal' || command.name === 'storyforge_world_narrative_compile_read') {
      const api = await import('./narrative-compilation')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_world_narrative_compile_start') {
        const input = await api.previewMcpNarrativeCompilation(owner, this.auth, command.args)
        if (input.inputHash !== command.args.expectedInputHash) throw new McpActionError('conflict', 'Preview the current native compilation input again.')
        pending.authorText = { fields: [
          { label: '捕获语义范围', value: input.sections.map(section => section.label).join('、') },
          { label: '作品来源', value: input.includeWorkSources ? owner.work.title : '仅世界草稿' },
          { label: '编译输入校验值', value: input.inputHash },
          { label: '编译记录数', value: String(input.recordCount) },
          ...(input.base ? [{ label: '比较基准', value: input.base.label + '\n' + input.base.revisionHash }] : []),
        ] }
      } else if (command.name === 'storyforge_world_narrative_compile_control') {
        const task = await api.prepareMcpNarrativeCompilationControl(owner, this.auth, command.args)
        pending.target = [pending.target, '#' + task.runId].filter(Boolean).join(' / ')
        pending.authorText = { field: { label: command.args.action === 'resume' ? '继续原编译任务' : '取消原编译任务',
          value: task.inputHash + '\n' + `${task.attempt}/${task.maxAttempts}` } }
      } else if (command.name === 'storyforge_world_narrative_compile_seal') {
        const plan = await api.prepareMcpNarrativeCompilationSeal(owner, this.auth, command.args)
        pending.narrativeCompileSealPlan = plan
        pending.authorText = { fields: [
          { label: '本机世界修订', proposed: command.args.label },
          { label: '已编译内容校验值', value: plan.contentHash },
          { label: '原编译回执', value: plan.receiptHash },
          ...(plan.parent ? [{ label: '父修订', value: plan.parent.label + '\n' + plan.parent.revisionHash }] : []),
        ] }
      } else {
        const part = await api.readMcpNarrativeCompilationPart(owner, this.auth, command.args)
        const partLabels = { receipt: '原编译回执', manifest: '原生叙事世界清单', update: '原生修改影响与分片复用报告' }
        pending.target = [pending.target, '#' + command.args.runId].filter(Boolean).join(' / ')
        pending.authorText = { field: { label: partLabels[part.kind], value: part.hash } }
      }
    }
    if (command.name === 'storyforge_world_revision_freeze') {
      const { previewMcpWorldRevision } = await import('./world-release')
      const preview = await previewMcpWorldRevision(await readAuthorizedWorkspace(this.auth), command.args)
      if (preview.revisionHash !== command.args.revisionHash) {
        throw new McpActionError('conflict', 'The world draft changed. Preview it again before requesting a seal.')
      }
      pending.target = [pending.target, command.args.label].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_world_release_publish') {
      const { checkMcpWorldRevision } = await import('./world-release')
      const revision = await checkMcpWorldRevision(await readAuthorizedWorkspace(this.auth), this.auth, command.args)
      pending.target = [pending.target, command.args.label ?? revision.label].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_world_release_export_package') {
      const { checkMcpWorldPackageRelease } = await import('./world-sharing')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { release, attribution } = await checkMcpWorldPackageRelease(owner, this.auth, command.args)
      const { authorName, license, allowedUses, contentWarnings, releaseHash } = command.args
      pending.target = [release.identity.worldName, release.identity.releaseLabel].filter(Boolean).join(' / ')
      pending.sharing = { authorName, attribution, license, allowedUses, contentWarnings: contentWarnings ?? [], releaseHash }
    }
    if (command.name === 'storyforge_world_source_attach') {
      const { assertWorldDraft } = await import('./world-release')
      assertWorldDraft(await readAuthorizedWorkspace(this.auth))
    }
    if (command.name === 'storyforge_world_source_export') {
      const { readMcpWorldSource } = await import('./world-sharing')
      const { declaration } = await readMcpWorldSource(await readAuthorizedWorkspace(this.auth), command.args.declarationHash)
      pending.target = declaration.name
      pending.sharing = declaration
    }
  }

  private beginImportSelection(pending: PendingRequest) {
    const selection = Symbol()
    pending.fileSelection = selection
    pending.file = undefined
    this.publishApprovals()
    return selection
  }

  private finishImportSelection(pending: PendingRequest, selection: symbol, prepared: PreparedImport) {
    assertMcpAuthorization(this.auth)
    if (this.pending.get(pending.receipt.id) !== pending || pending.fileSelection !== selection || this.executing.has(pending.receipt.id)) return
    pending.file = prepared
    if (prepared.kind === 'document' && pending.document?.target === 'project') {
      pending.document.worldGroupName = prepared.review.worldGroupName
    }
    this.publishApprovals()
  }

  clearPastedImport(id: string) {
    const pending = this.pending.get(id)
    if (!pending?.fileSelection || !usesAuthorPastedText(pending.command) || this.executing.has(id)) return
    pending.fileSelection = undefined
    pending.file = undefined
    this.publishApprovals()
  }

  async selectPastedImport(id: string, text: string) {
    assertMcpAuthorization(this.auth)
    const pending = this.pending.get(id)
    if (!pending || !usesAuthorPastedText(pending.command) || this.executing.has(id)) throw mcpUnavailable()
    const selection = this.beginImportSelection(pending)
    const { command } = pending
    const prepared = command.name === 'storyforge_document_import_original_restore'
      ? await (await import('./document-import')).prepareMcpDocumentOriginalRestore(await readAuthorizedWorkspace(this.auth), command.args, text, this.auth.signal)
      : command.name === 'storyforge_document_import_prepare'
        ? await (await import('./document-import')).prepareMcpDocument(await readAuthorizedWorkspace(this.auth), command.args.target, text, this.auth.signal)
      : await (await import('./original-import')).prepareMcpOriginal(text, this.auth.signal)
    this.finishImportSelection(pending, selection, prepared)
  }

  async selectImportFile(id: string, file: File) {
    assertMcpAuthorization(this.auth)
    const pending = this.pending.get(id)
    if (!pending || !requiresAuthorFile(pending.command) || usesAuthorPastedText(pending.command) || this.executing.has(id)) throw mcpUnavailable()
    const selection = this.beginImportSelection(pending)
    const name = pending.command.name
    let prepared: PreparedImport
    switch (name) {
      case 'storyforge_workshop_install_file':
        prepared = await (await import('./workshop')).prepareMcpWorkshopPackage(this.auth, file)
        break
      case 'storyforge_work_cover_upload': {
        if (pending.command.name !== 'storyforge_work_cover_upload') throw mcpUnavailable()
        const { prepareMcpWorkCover } = await import('./work-cover')
        prepared = await prepareMcpWorkCover(await readAuthorizedWorkspace(this.auth), this.auth, pending.command.args.expectedUpdatedAt, file)
        break
      }
      case 'storyforge_comic_media_upload': {
        if (pending.command.name !== 'storyforge_comic_media_upload') throw mcpUnavailable()
        const { prepareMcpComicMediaFile } = await import('./comic-media')
        prepared = await prepareMcpComicMediaFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_motion_media_upload': {
        if (pending.command.name !== 'storyforge_motion_media_upload') throw mcpUnavailable()
        const { prepareMcpMotionMediaFile } = await import('./motion-media')
        prepared = await prepareMcpMotionMediaFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_workspace_create_motion_drama_from_file': {
        if (pending.command.name !== 'storyforge_workspace_create_motion_drama_from_file') throw mcpUnavailable()
        const { prepareMcpMotionCreationFile } = await import('./motion-create')
        prepared = await prepareMcpMotionCreationFile(this.auth, file)
        break
      }
      case 'storyforge_workspace_create_adaptation_from_original': {
        const { prepareMcpImportedAdaptationFile } = await import('./imported-adaptation')
        prepared = await prepareMcpImportedAdaptationFile(this.auth, file)
        break
      }
      case 'storyforge_world_map_paint_import': {
        if (pending.command.name !== 'storyforge_world_map_paint_import') throw mcpUnavailable()
        const { prepareMcpAtlasPaintFile } = await import('./atlas-paint')
        prepared = await prepareMcpAtlasPaintFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_project_import_backup':
        prepared = await prepareMcpBackup(file)
        break
      case 'storyforge_project_import_workspace_package':
        if (pending.command.name !== 'storyforge_project_import_workspace_package') throw mcpUnavailable()
        prepared = await (await import('./workspace-package')).prepareMcpWorkspacePackage(file, this.auth.signal, pending.command.args.recoverOperationId)
        break
      case 'storyforge_project_import_world_package':
      case 'storyforge_world_source_attach':
        prepared = await (await import('./world-sharing')).prepareMcpWorldPackage(file, name === 'storyforge_project_import_world_package')
        break
      case 'storyforge_world_map_reference_import':
        prepared = await (await import('./atlas-reference')).prepareMcpAtlasReference(file)
        break
      case 'storyforge_document_import_prepare': {
        if (pending.command.name !== 'storyforge_document_import_prepare') throw mcpUnavailable()
        const { prepareMcpDocument } = await import('./document-import')
        prepared = await prepareMcpDocument(await readAuthorizedWorkspace(this.auth), pending.command.args.target, file, this.auth.signal)
        break
      }
      case 'storyforge_document_import_original_restore': {
        if (pending.command.name !== 'storyforge_document_import_original_restore') throw mcpUnavailable()
        const { prepareMcpDocumentOriginalRestore } = await import('./document-import')
        prepared = await prepareMcpDocumentOriginalRestore(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_document_reference_analysis_prepare':
        prepared = await (await import('./reference-analysis')).prepareMcpReferenceSource(file, this.auth.signal)
        break
      default: prepared = await (await import('./original-import')).prepareMcpOriginal(file, this.auth.signal)
    }
    this.finishImportSelection(pending, selection, prepared)
  }

  async selectFolderBinding(id: string, selected: FileSystemDirectoryHandle) {
    assertMcpAuthorization(this.auth)
    const pending = this.pending.get(id)
    if (!pending?.folderBinding || !['storyforge_project_folder_bind', 'storyforge_project_import_folder'].includes(pending.command.name) || this.executing.has(id)) {
      throw mcpUnavailable()
    }
    if (pending.command.name === 'storyforge_project_import_folder') {
      const selection = Symbol()
      pending.folderBinding.selected = undefined
      pending.folderBinding.current = null
      pending.folderRestore = undefined
      pending.fileSelection = selection
      this.publishApprovals()
      const { prepareMcpFolderRestore } = await import('./folder-restore')
      const restore = await prepareMcpFolderRestore(this.auth, selected, pending.folderRestoreOrigin)
      if (this.pending.get(id) !== pending || pending.fileSelection !== selection) return
      pending.folderRestore = restore
      pending.folderBinding.current = restore.previousBinding
    }
    pending.folderBinding.selected = selected
    this.publishApprovals()
  }

  async cancel(id: string): Promise<McpResult> {
    assertMcpAuthorization(this.auth)
    const target = await this.findOperation(id)
    if (!target) throw mcpUnavailable()
    if (!supportsMcpReceipt(target)) return mcpReceiptResult(target)
    const active = this.cancellableRequests.get(id)
    if (active) {
      await readAuthorizedWorkspace(this.auth)
      active.controller.abort()
      await active.settled
      return this.getOperation(id)
    }
    const voice = this.voiceActivities.get(id)
    if (voice) {
      await readAuthorizedWorkspace(this.auth)
      voice.stop()
      await voice.done.catch(() => undefined)
      return this.getOperation(id)
    }
    const row = await updateMcpReceipt({
      id, scopeKey: target.scopeKey, expectedState: 'awaiting_author', patch: { state: 'cancelled' },
    })
    if (!row) return this.getOperation(id)
    this.pending.delete(id)
    this.publishApprovals()
    return mcpReceiptResult(row)
  }

  private async withExtensionToolWait(id: string, execute: (signal: AbortSignal) => Promise<McpResult>) {
    const controller = new AbortController()
    const done = execute(controller.signal)
    this.extensionToolWaits.set(id, { controller, done })
    try { return await done }
    finally { this.extensionToolWaits.delete(id) }
  }

  private async stopExtensionToolWait(id: string): Promise<McpResult> {
    const row = await this.findOperation(id)
    if (!row || (row.name !== 'storyforge_extension_tool_start' && row.name !== 'storyforge_extension_tool_task')) throw mcpUnavailable()
    await readAuthorizedWorkspace(this.auth)
    if (!supportsMcpReceipt(row)) return mcpReceiptResult(row)
    const active = this.extensionToolWaits.get(id)
    if (!active) return this.getOperation(id)
    active.controller.abort()
    const result = await active.done.catch(() => undefined)
    await readAuthorizedWorkspace(this.auth)
    return result ? { ...result, operationId: id } : this.getOperation(id)
  }

  async approve(id: string, {
    visualInspectionConfirmed = false, modelConnectionDraft, referenceRightsConfirmed = false,
    extensionToolToken, githubConnectionDraft, communityRightsConfirmed = false, feedbackFollowupConfirmed = false,
    characterReferencesConfirmed = false,
  }: {
    visualInspectionConfirmed?: boolean
    characterReferencesConfirmed?: boolean
    modelConnectionDraft?: McpModelConnectionDraft
    referenceRightsConfirmed?: boolean
    extensionToolToken?: string
    githubConnectionDraft?: McpGitHubConnectionDraft
    communityRightsConfirmed?: boolean
    feedbackFollowupConfirmed?: boolean
  } = {}): Promise<void> {
    assertMcpAuthorization(this.auth)
    const pending = this.pending.get(id)
    if (!pending || this.executing.has(id)) return
    const { command, file } = pending
    const { scopeKey } = pending.receipt
    if (pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) { await this.cancel(id); return }
    if (requiresAuthorFile(command) && !file) return
    if (command.name === 'storyforge_document_reference_analysis_prepare' && !referenceRightsConfirmed) return
    if (command.name === 'storyforge_community_work_submit' && !communityRightsConfirmed) return
    if (pending.feedbackReport && ((pending.feedbackImages?.length ?? 0) !== pending.feedbackReport.screenshotCount
      || pending.feedbackReport.followup && !feedbackFollowupConfirmed)) return
    if (command.name === 'storyforge_project_folder_bind' && !pending.folderBinding?.selected) return
    if (command.name === 'storyforge_project_import_folder' &&
      (!pending.folderRestore || pending.folderRestore.preview.alreadyExists && !pending.folderRestore.preview.resumePhase)) return
    if (command.name === 'storyforge_device_model_connection_edit' && !modelConnectionDraft) return
    if (command.name === 'storyforge_device_cloud_backup_control' && command.args.change.kind === 'connect' && !githubConnectionDraft?.token.trim()) return
    if (pending.comic?.visualInspection && !visualInspectionConfirmed) return
    if (pending.character?.otherWorkReferences?.length && !characterReferencesConfirmed) return
    const folderRestore = pending.folderRestore
    const folderIdentity = folderRestore?.origin ?? folderRestore?.selected
    const importedAdaptation = pending.importedAdaptation
    const identify = {
      ...(pending.folderBinding?.permission ? { nativeFolderPermission: pending.folderBinding.permission } : {}),
      ...(pending.libraryOpen ? { nativeLibraryOpen: true as const } : {}),
      ...(pending.candidateDraftSave ? { nativeCandidateDraft: pending.candidateDraftSave.native } : {}),
      ...(pending.outlineBatchRecovery ? { nativeOutlineBatch: pending.outlineBatchRecovery } : {}),
      ...(pending.chapterOpeningIntent ? { nativeChapterOpening: pending.chapterOpeningIntent } : {}),
      ...(command.name === 'storyforge_extension_change' || command.name === 'storyforge_extension_ai_start'
        || command.name === 'storyforge_extension_ai_change' || command.name === 'storyforge_extension_tool_start'
        ? { nativeExtensionOwner: command.args.owner } : {}),
      ...(command.name === 'storyforge_extension_publication_apply' ? {
        nativeExtensionOwner: 'world' as const,
      } : {}),
      ...(pending.workshopWorkflow ? { nativeExtensionWorkflow: true as const } : {}),
      ...(file?.kind === 'workshop-package' ? { nativeWorkshopInstall: [{
        pluginId: file.preview.pluginId, version: file.preview.version, digest: file.digest,
      }] } : {}),
      ...(pending.workshop?.kind === 'uninstall' ? { nativeWorkshopRemoval: pending.workshop.package } : {}),
      ...(command.name === 'storyforge_project_import_backup' || command.name === 'storyforge_project_import_original' || command.name === 'storyforge_project_import_world_package'
        || command.name === 'storyforge_workspace_create' || command.name === 'storyforge_work_world_derive'
        || command.name === 'storyforge_workspace_create_motion_drama' || command.name === 'storyforge_workspace_create_motion_drama_from_file'
        || command.name === 'storyforge_project_snapshot_restore' || command.name === 'storyforge_project_cloud_backup_restore'
        || command.name === 'storyforge_device_cloud_backup_restore'
        ? { nativeWorkspaceUid: generateWorkspaceUid() } : {}),
      ...(file ? { nativeSourceSha256: file.digest } : {}),
      ...(importedAdaptation ? {
        nativeWorkspaceUid: importedAdaptation.staged?.workspaceUid ?? generateWorkspaceUid(),
        nativeAdaptationWorkCode: importedAdaptation.staged?.workCode ?? generateWorkCode(),
        ...(importedAdaptation.original ? { nativeSourceSha256: importedAdaptation.original.digest } : {}),
      } : {}),
      ...(command.name === 'storyforge_document_reference_analysis_prepare' ? { nativeReferenceId: command.args.referenceId } : {}),
      ...(command.name === 'storyforge_document_reference_analysis_resume'
        ? { nativeReferenceId: command.args.referenceId, nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_work_cover_image_adopt'
        ? { nativeCoverAdoption: { draftId: command.args.draftId, operationKey: crypto.randomUUID() } } : {}),
      ...(command.name === 'storyforge_work_cover_image_recover' ? { nativeRunId: command.args.runId } : {}),
      ...(file?.kind === 'workspace-package' ? {
        nativeWorkspaceUid: file.preview.workspaceUid, nativeWorkspacePackageHash: file.preview.packageHash,
      } : {}),
      ...(folderRestore && folderIdentity ? { nativeWorkspaceUid: folderIdentity.workspaceUid,
        nativeWorkspacePackageHash: folderIdentity.packageHash, nativeSourceSha256: folderIdentity.sourceSha256,
        nativeFolderRestore: { originalOperationId: folderRestore.origin?.operationId ?? id, handle: folderRestore.handle },
      } : {}),
      ...(pending.folderChapterDeletion ? { nativeFolderChapterDeletion: {
        originalOperationId: pending.folderChapterDeletion.origin?.originalOperationId ?? id,
        handle: pending.folderChapterDeletion.handle,
      } } : {}),
      ...(pending.cloudBackupRestore ? { nativeCloudBackupRevision: pending.cloudBackupRestore.review.revision,
        nativeSourceSha256: pending.cloudBackupRestore.review.sourceSha256 } : {}),
      ...(pending.cloudBackupUpload ? { nativeSourceSha256: pending.cloudBackupUpload.review.sourceSha256 } : {}),
      ...((pending.communitySubmission || pending.communityAction) ? {
        nativeCommunityReceipt: pending.communitySubmission?.receipt ?? pending.communityAction?.receipt,
      } : {}),
      ...(command.name === 'storyforge_geography_concept_generate' ? { nativeGeographyConcept: {
        worldGroupId: command.args.worldGroupId ?? null, sourceRevision: command.args.expectedRevision,
      } } : {}),
      ...(command.name === 'storyforge_project_snapshot_restore' ? {
        nativeSnapshotId: command.args.snapshotId, nativeSourceSha256: command.args.sourceSha256,
      } : {}),
      ...(command.name === 'storyforge_work_text_replace_undo' || command.name === 'storyforge_work_entity_rename_undo'
        ? { nativeSnapshotId: command.args.snapshotId } : {}),
      ...((command.name === 'storyforge_world_map_paint_adopt' || command.name === 'storyforge_world_map_paint_cache_clear') && pending.atlasPaint ? {
        ...(pending.atlasPaint.temporary ? { nativeAtlasPaintTemporary: true as const } : {}),
        nativeAtlasPaintTarget: {
          worldNodeId: pending.atlasPaint.worldNodeId, expectedRevision: pending.atlasPaint.expectedRevision,
          style: pending.atlasPaint.style, symbols: pending.atlasPaint.symbols, geometry: pending.atlasPaint.geometry,
        },
      } : {}),
      ...(file?.kind === 'world-package' ? { nativeSourceDeclarationHash: file.preview.declaration.declarationHash } : {}),
      ...(file?.kind === 'atlas-reference' ? { nativeLayoutHash: file.preview.referenceHash } : {}),
      ...(file?.kind === 'original' ? { nativeOriginalChapterCount: file.preview.chapterCount } : {}),
      ...(command.name === 'storyforge_work_append_original' ? { nativeVolumeUid: createPortableResourceUidV1('outline-node') } : {}),
      ...(command.name === 'storyforge_work_world_derive' ? { nativeDerivedRelease: command.args.publish === true } : {}),
      ...(command.name === 'storyforge_adaptation_create' || command.name === 'storyforge_workspace_create_motion_drama'
        || command.name === 'storyforge_workspace_create_motion_drama_from_file' ? { nativeAdaptationWorkCode: generateWorkCode() } : {}),
      ...(command.name === 'storyforge_adaptation_create' ? { nativeAdaptationReceiptRequired: true as const } : {}),
      ...(command.name === 'storyforge_document_import_parse_next' || command.name === 'storyforge_document_import_candidate_adopt'
        ? { nativeDocumentSessionId: command.args.sessionId, nativeDocumentChunkIndex: command.args.chunkIndex } : {}),
      ...(command.name === 'storyforge_document_import_cancel' || command.name === 'storyforge_document_import_reference_analysis_start'
        || command.name === 'storyforge_document_import_apply_to_reference'
        ? { nativeDocumentSessionId: command.args.sessionId } : {}),
      ...(command.name === 'storyforge_document_import_parse_next'
        ? { nativeDocumentSourceTextHash: command.args.sourceTextHash, nativeDocumentParseBound: true as const } : {}),
      ...(command.name === 'storyforge_document_import_candidate_adopt' ? { nativeDocumentCandidateHash: command.args.candidateHash,
        nativeDocumentReviewedResultHash: pending.documentReviewedResultHash } : {}),
      ...(command.name === 'storyforge_screenplay_candidate_decide' ? { nativeScreenplayRecoveryOperationId: command.args.recoverOperationId } : {}),
      ...(pending.comicImageReview ? { nativeComicImageRequest: { hash: pending.comicImageReview.requestHash, count: pending.comicImageReview.count } } : {}),
      ...(command.name === 'storyforge_comic_candidate_decide' ? { nativeComicRecoveryOperationId: command.args.recoverOperationId } : {}),
      ...(command.name === 'storyforge_motion_candidate_decide' ? { nativeMotionRecoveryOperationId: command.args.recoverOperationId } : {}),
      ...((command.name === 'storyforge_work_prose_generate' || command.name === 'storyforge_work_prose_task_resume'
        || command.name === 'storyforge_work_prose_task_end') ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_work_prose_selection_change'
        ? { nativeProseChapterId: command.args.chapterId, ...(command.name === 'storyforge_work_prose_selection_change' && { nativeRunId: command.args.runId }) } : {}),
      ...(command.name === 'storyforge_work_chapter_after_candidate_adopt' || command.name === 'storyforge_work_chapter_after_skip' ? {
        nativeProseChapterId: command.args.chapterId, nativeParentRunId: command.args.parentRunId, nativeRunId: command.args.childRunId,
      } : {}),
      ...(command.name === 'storyforge_work_foreshadow_candidate_decide' || command.name === 'storyforge_work_foreshadow_abandon'
        ? { nativeRunId: command.args.runId, nativeForeshadowDecision: command.name === 'storyforge_work_foreshadow_abandon' ? 'abandon' as const : command.args.decision.action } : {}),
      ...(command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon'
        ? { nativeRunId: command.args.runId, nativeCultivationProgressDecision: command.name === 'storyforge_work_cultivation_progress_abandon' ? 'abandon' as const : command.args.decision.action } : {}),
      ...(command.name === 'storyforge_work_story_timeline_adopt' ? { nativeTimelineSelection: {
        candidateHash: command.args.candidateHash, selectedIndexes: command.args.selectedIndexes,
      } } : {}),
      ...(command.name === 'storyforge_work_inventory_adopt' ? { nativeInventorySelection: {
        candidateHash: command.args.candidateHash, selectedIndexes: command.args.selectedIndexes,
      } } : {}),
      ...(command.name === 'storyforge_work_emotion_decide' ? { nativeEmotionDecision: { candidateHash: command.args.candidateHash,
        decision: command.args.decision } } : {}),
      ...(command.name === 'storyforge_scene_verify_generate' || command.name === 'storyforge_scene_verify_stop' ? {
        nativeSceneVerificationGroupId: command.args.worldGroupId ?? null,
        nativeSceneVerificationReportId: command.name === 'storyforge_scene_verify_generate' ? id : command.args.reportId,
      } : {}),
      ...(command.name === 'storyforge_work_impact_review' ? { nativeImpactAuthorReview: pending.nativeImpactAuthorReview } : {}),
      ...(command.name === 'storyforge_work_impact_handoff_start' || command.name === 'storyforge_work_impact_handoff_complete'
        ? { nativeImpactHandoff: { chapterId: command.args.chapterId, targetHash: pending.impactHandoff!.revision },
          ...(command.name === 'storyforge_work_impact_handoff_complete' ? { nativeRunId: command.args.runId } : {}) } : {}),
      ...(command.name === 'storyforge_work_impact_patch_create' || command.name === 'storyforge_work_impact_patch_decide'
        || command.name === 'storyforge_work_impact_rebuild_start' || command.name === 'storyforge_work_impact_rebuild_resume'
        || command.name === 'storyforge_work_impact_regeneration_start' || command.name === 'storyforge_work_impact_regeneration_decide'
        || command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon'
        ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_impact_patch_decide' ? { nativeImpactPatchDecision: {
        candidateHash: command.args.candidateHash, decision: command.args.decision,
      } } : {}),
      ...(command.name === 'storyforge_work_impact_regeneration_decide' ? {
        nativeRunId: command.args.runId, nativeImpactRegenerationDecision: command.args.decision,
      } : {}),
      ...(command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon' ? {
        nativeChapterMemoryDecision: command.name === 'storyforge_work_memory_decide' ? command.args.decision : 'abandon' as const,
      } : {}),
      ...(command.name === 'storyforge_work_style_control' ? { nativeStyleDecision: command.args.decision } : {}),
      ...(command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_decide'
        ? { nativeReferenceDerivedOperation: { referenceId: command.args.referenceId, analysisRunId: command.args.analysisRunId, mode: command.args.mode,
          ...(command.name === 'storyforge_document_reference_derived_decide' && { decision: command.args.decision }) } } : {}),
      ...(command.name === 'storyforge_work_chapter_organization_start'
        || command.name === 'storyforge_work_consistency_start' || command.name === 'storyforge_work_consistency_resume'
        ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_chapter_organization_adopt'
        ? { nativeProseChapterId: command.args.chapterId, nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise'
        ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_quality_abandon'
        ? { nativeProseChapterId: command.args.chapterId, nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_work_inspiration_run_change' || command.name === 'storyforge_work_creative_rules_run_change'
        ? { nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_character_lifecycle_decide' ? { nativeCharacterLifecycleDecision: command.args.decision } : {}),
      ...(command.name === 'storyforge_character_relation_extract_change' && command.args.decision.kind === 'resume'
        ? { nativeCharacterRelationResumeOperationId: command.args.decision.originalOperationId } : {}),
      ...(command.name === 'storyforge_work_chapter_after_run' ? {
        nativeProseChapterId: command.args.chapterId, nativeParentRunId: command.args.parentRunId,
      } : {}),
      ...('worldNodeId' in command.args ? { nativeNodeId: command.args.worldNodeId } : {}),
      ...(pending.mapAdoptionOrigin ? { nativeMapAdoptionOrigin: pending.mapAdoptionOrigin } : {}),
      ...(command.name === 'storyforge_world_map_recover' && pending.worldMapRecovery ? {
        nativeMapRecovery: { worldGroupId: pending.worldMapRecovery.worldGroupId, expectedLastSequence: command.args.expectedLastSequence,
          change: command.args.change },
      } : {}),
      ...('runId' in command.args && command.name !== 'storyforge_short_novel_candidate_read' ? { nativeRunId: command.args.runId } : {}),
      ...(isLongformConversationCommand(command) ? { nativeConversationGroupId: command.args.worldGroupId ?? null } : {}),
      ...(command.name === 'storyforge_history_drafts_change' ? { nativeHistoryDraftGroupId: command.args.worldGroupId ?? null } : {}),
      ...(isWorldOriginRunCommand(command, 'change') ? { nativeRunId: command.args.runId,
        nativeWorldOriginRunChange: { action: command.args.change.kind, sequence: command.args.expectedLastSequence } } : {}),
      ...(command.name === 'storyforge_longform_candidate_change' ? { nativeLongformCandidate: { eventId: command.args.candidateEventId,
        worldGroupId: command.args.worldGroupId, change: command.args.change.kind } } : {}),
    }
    const finishDesktopApproval = trackDesktopMcpApproval(id, command.name === 'storyforge_device_update_control' && command.args.action === 'install')
    if (!finishDesktopApproval) {
      this.onFailure('StoryForge is preparing to restart. Review the operation when the window is ready.')
      return
    }
    this.executing.add(id)
    const update = (patch: Parameters<typeof updateMcpReceipt>[0]['patch']) =>
      updateMcpReceipt({ id, scopeKey, expectedState: 'running', patch })
    const clipboardCommand = command.name === 'storyforge_geography_image_prompt_copy' || command.name === 'storyforge_work_text_comparison_copy'
      || command.name === 'storyforge_motion_prompt_pack_shot_copy' || command.name === 'storyforge_work_character_revision_plan_copy'
      || command.name === 'storyforge_work_markdown_source_copy'
      ? command : undefined
    let nativeClipboard: ReturnType<typeof beginNativeClipboardTextWrite> | undefined
    let clipboardWritten = false
    let localViewChanged = false
    let voiceStarted = false
    const controller = command.name === 'storyforge_world_map_paint_generate' || command.name === 'storyforge_work_chapter_organization_start'
      || command.name === 'storyforge_world_structure_generation_start'
      || command.name === 'storyforge_work_scene_outline_workshop_generate'
      || command.name === 'storyforge_screenplay_generate'
      || command.name === 'storyforge_short_novel_candidate_generate'
      || command.name === 'storyforge_document_reference_analysis_resume'
      || command.name === 'storyforge_document_import_parse_next'
      || command.name === 'storyforge_document_import_reference_analysis_start'
      || command.name === 'storyforge_document_import_apply_to_reference'
      || command.name === 'storyforge_world_narrative_compile_start'
      || command.name === 'storyforge_world_narrative_compile_control' && command.args.action === 'resume'
      ? new AbortController() : undefined
    let settleRequest = () => {}
    if (controller) {
      const settled = new Promise<void>(resolve => { settleRequest = resolve })
      this.cancellableRequests.set(id, { controller, settled })
    }
    try {
      // Start the browser permission check on the author's click. Supply the exact bytes after validating the saved revision.
      if (clipboardCommand) nativeClipboard = beginNativeClipboardTextWrite()
      const started = await updateMcpReceipt({
        id, scopeKey, expectedState: 'awaiting_author',
        expectedActionSchemaHash: pending.receipt.actionSchemaHash ?? null,
        patch: { state: 'running', ...identify },
      })
      this.pending.delete(id)
      this.publishApprovals()
      if (!started) return
      if (command.name === 'storyforge_project_folder_reauthorize') {
        const { current: handle, permission } = pending.folderBinding ?? {}
        if (!handle || !permission) throw mcpUnavailable()
        const { requestMcpFolderPermission } = await import('./folder-snapshot')
        const result = await requestMcpFolderPermission(await readAuthorizedWorkspace(this.auth), this.auth, { ...permission, handle })
        if (!await update({ state: result.granted ? 'completed' : 'not_available', result,
          message: result.granted ? undefined : 'The browser did not grant the requested directory access.' })) {
          throw Error('The directory permission result could not be recorded.')
        }
        return
      }
      if (nativeClipboard && clipboardCommand) {
        const owner = await readAuthorizedWorkspace(this.auth)
        let file: Blob
        let source: Record<string, unknown>
        let checkSource: (() => void | Promise<void>) | undefined
        if (clipboardCommand.name === 'storyforge_geography_image_prompt_copy') {
          const { readMcpMapImagePrompt } = await import('./geography-preview')
          const approved = await readMcpMapImagePrompt(owner, clipboardCommand.args.worldGroupId ?? null, clipboardCommand.args.expectedRevision)
          file = approved.file
          source = { sourceRevision: approved.review.revision }
        } else if (clipboardCommand.name === 'storyforge_work_text_comparison_copy') {
          const { prepareMcpTextComparisonCopy, readMcpTextComparisonCopy } = await import('./text-comparison')
          const { args } = clipboardCommand
          file = prepareMcpTextComparisonCopy(owner, args).file
          source = { sourceRevision: args.expectedRevision, comparisonId: args.comparisonId, side: args.side }
          checkSource = () => { readMcpTextComparisonCopy(owner, args) }
        } else if (clipboardCommand.name === 'storyforge_work_markdown_source_copy') {
          const { readMcpMarkdownSource } = await import('./markdown-source')
          const { args } = clipboardCommand
          file = new Blob([readMcpMarkdownSource(owner, args).value], { type: 'text/plain' })
          source = { sourceId: args.sourceId, sourceRevision: args.expectedRevision }
          checkSource = () => { readMcpMarkdownSource(owner, args) }
        } else if (clipboardCommand.name === 'storyforge_work_character_revision_plan_copy') {
          const { prepareMcpCharacterRevisionPlanCopy } = await import('./character-revision-run')
          const { args } = clipboardCommand
          const readReviewedPlan = async () => {
            const current = await prepareMcpCharacterRevisionPlanCopy(owner, args)
            if (current.review.originalText !== pending.characterDriven?.originalText) {
              throw new McpActionError('conflict', 'The character-revision plan changed during author review.')
            }
            return current
          }
          const approved = await readReviewedPlan()
          file = approved.file
          source = approved.source
          checkSource = async () => {
            await readReviewedPlan()
            await assertWorkspaceCommitAuthority(this.auth)
          }
        } else {
          const { prepareMcpMotionPackShotCopy } = await import('./motion')
          const approved = await prepareMcpMotionPackShotCopy(owner, clipboardCommand.args)
          if (await hashCanonicalValue(approved.review) !== pending.motionNativeReviewHash) {
            throw new McpActionError('conflict', 'The Seedance pack or shot changed during author review.')
          }
          const { providerProfile, ...identity } = approved.review
          file = approved.file
          source = { ...identity, provider: 'seedance', providerProfileId: providerProfile.id }
          checkSource = () => approved.assertCurrent(this.auth)
        }
        const sha256 = await hashMcpFile(file, this.auth.signal)
        await assertWorkspaceCommitAuthority(this.auth)
        await checkSource?.()
        nativeClipboard.supply(new Blob([file], { type: 'text/plain' }))
        await nativeClipboard.written.catch(() => {
          throw new Error('StoryForge could not write to the clipboard in this window.')
        })
        clipboardWritten = true
        const result = { ...source, sha256, bytes: file.size, copied: true }
        if (!await update({ state: 'completed', result })) throw new Error('Clipboard result could not be recorded.')
        return
      }
      if (command.name === 'storyforge_work_markdown_source_view') {
        const { applyMcpMarkdownSourceView, readMcpMarkdownSource } = await import('./markdown-source')
        const owner = await readAuthorizedWorkspace(this.auth)
        const { status, original } = await applyMcpMarkdownSourceView(owner, this.auth, command.args)
        localViewChanged = status.revision !== command.args.expectedRevision
        const attachment = original && await this.attachments.add(original, 'storyforge-markdown-source.md', this.auth.signal, undefined, async () => {
          await assertWorkspaceCommitAuthority(this.auth)
          readMcpMarkdownSource(owner, { ...command.args, expectedRevision: status.revision })
        })
        if (!await update({ state: 'completed', result: { ...status, ...(attachment && { attachment }) } })) {
          throw new Error('The native Markdown view result could not be recorded.')
        }
        return
      }
      if (command.name === 'storyforge_work_markdown_source_edit_open') {
        const { openMcpMarkdownEditor } = await import('./markdown-source')
        const outcome = await this.window.withLiveAuthorState(async () =>
          openMcpMarkdownEditor(await readAuthorizedWorkspace(this.auth), this.auth, command.args))
        localViewChanged = true
        if (!await update(outcome)) throw new Error('The native Markdown editor result could not be recorded.')
        return
      }
      if (isLiveEditorCommand(command)) {
        if (!pending.liveEditor) throw mcpUnavailable()
        const approved = pending.liveEditor
        const operations = await import('./live-chapter-editor')
        if (command.name === 'storyforge_work_editor_mode_change') {
          const outcome = await this.window.withLiveAuthorState(async () => operations.applyMcpLiveChapterMode(this.auth,
            await readAuthorizedWorkspace(this.auth), command.args, approved))
          await update({ state: outcome.state, result: outcome.result, message: outcome.message })
        } else if (command.name === 'storyforge_work_editor_position_change') {
          const outcome = await this.window.withLiveAuthorState(async () => operations.applyMcpLiveChapterPosition(this.auth,
            await readAuthorizedWorkspace(this.auth), command.args, approved))
          if (!await update(outcome)) throw new Error('Native chapter position receipt could not be recorded.')
        } else if (command.name === 'storyforge_work_editor_context_read') {
          const { packet, chapterId, operation } = await operations.readMcpLiveChapterContext(this.auth,
            await readAuthorizedWorkspace(this.auth), command.args, approved)
          const file = new Blob([JSON.stringify(packet, null, 2)], { type: 'application/json' })
          const attachment = await this.attachments.add(file, `storyforge-chapter-${chapterId}-context-${operation}.json`, this.auth.signal)
          try {
            if (!await update({ state: 'completed', result: { chapterId, operation, packetHash: packet.packetHash,
              contentHash: packet.contentHash, sourceCount: packet.sourceRefs.length, attachment } })) {
              throw new Error('Native chapter context receipt could not be recorded.')
            }
          } catch (error) {
            this.attachments.release(attachment.id)
            throw error
          }
        } else if (command.name !== 'storyforge_work_editor_read_selection') {
          const outcome = await this.window.withLiveAuthorState(async () => operations.applyMcpLiveChapterEdit(this.auth,
            await readAuthorizedWorkspace(this.auth), command.args, approved, async nativeEditorHistory => {
              if (!await update({ nativeEditorHistory })) throw new Error('Native editor save receipt write failed.')
            }))
          await update({ state: outcome.state, result: outcome.result, message: outcome.message })
        } else {
          const owner = await readAuthorizedWorkspace(this.auth)
          const { text, savedSelection, ...selection } = await operations.readMcpLiveChapterSelection(this.auth, owner, command.args)
          const attachment = await this.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
            `storyforge-chapter-${selection.chapterId}-selection.txt`, this.auth.signal)
          await update({ state: 'completed', nativeEditorSelection: savedSelection, result: { ...selection, attachment,
            ...(savedSelection && { savedTarget: { kind: 'approved-editor-selection', operationId: id } }) } })
        }
        return
      }
      if (command.name === 'storyforge_work_chapter_organization_focus_change') {
        const { applyMcpChapterOrganizationFocus } = await import('./chapter-organization')
        const result = await applyMcpChapterOrganizationFocus(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
        localViewChanged = true
        if (!await update(result)) throw new Error('Native chapter focus receipt could not be recorded.')
        return
      }
      if (command.name === 'storyforge_work_layout_change') {
        const { applyMcpWorkPanelLayout } = await import('./work-panel-layout')
        const result = applyMcpWorkPanelLayout(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
        await update({ state: 'completed', result })
        return
      }
      if (command.name === 'storyforge_world_map_view_change') {
        const { applyMcpMapViewChange } = await import('./world-map-view')
        const outcome = await this.window.withLiveAuthorState(async () =>
          applyMcpMapViewChange(this.auth, await readAuthorizedWorkspace(this.auth), command.args))
        if (!await update(outcome)) throw new Error('Native map view receipt could not be recorded.')
        return
      }
      if (command.name === 'storyforge_longform_voice_change') {
        const operations = await import('./longform-voice')
        const owner = await readAuthorizedWorkspace(this.auth)
        const prepared = await operations.prepareMcpLongformVoice(this.auth, owner, command.args)
        const { kind } = command.args.action
        if (kind !== 'listen' && kind !== 'speak') {
          const result = operations.controlMcpLongformVoice(this.auth, prepared, kind)
          await update({ state: 'completed', result })
          return
        }
        const active = operations.startMcpLongformVoice(this.auth, prepared, kind)
        voiceStarted = true
        const capture: { transcript?: McpVoiceTranscript } | undefined = kind === 'listen' ? {} : undefined
        if (capture) this.longformVoiceCapture = capture
        await this.recordLiveVoice(id, active, update, async text => {
          const transcript = await operations.makeMcpVoiceTranscript(id, active.session, text, this.auth.signal)
          if (capture && this.longformVoiceCapture === capture) capture.transcript = transcript
          return { recognized: true, characters: transcript.characters, transcriptHash: transcript.sha256 }
        }, prepared.speech?.ref)
        return
      }
      if (command.name === 'storyforge_longform_voice_transcript_read') {
        const { readMcpVoiceTranscript } = await import('./longform-voice')
        const owner = await readAuthorizedWorkspace(this.auth)
        const transcript = await readMcpVoiceTranscript(this.auth, owner, command.args, this.longformVoiceCapture?.transcript)
        const attachment = await this.attachments.add(transcript.blob, transcript.filename, this.auth.signal, transcript.sha256)
        await update({ state: 'completed', result: { attachment, operationId: transcript.operationId, conversationId: transcript.conversationId } })
        return
      }
      if (command.name === 'storyforge_device_feedback_submit' || command.name === 'storyforge_device_feedback_action') {
        const record = async (nativeFeedback: McpFeedbackReceipt) => {
          assertMcpAuthorization(this.auth)
          if (!await update({ nativeFeedback })) throw mcpUnavailable()
        }
        if (command.name === 'storyforge_device_feedback_submit') {
          if (!pending.feedbackReport) throw mcpUnavailable()
          const { sendMcpFeedbackReport } = await import('./feedback')
          const result = await sendMcpFeedbackReport(this.auth, command.args, pending.feedbackReport,
            { images: pending.feedbackImages ?? [], followupConfirmed: feedbackFollowupConfirmed }, id, record)
          await update({ state: 'committed', result })
        } else {
          if (!pending.feedbackAction) throw mcpUnavailable()
          const { applyMcpFeedbackAction } = await import('./feedback')
          const { state, result, message } = await applyMcpFeedbackAction(this.auth, pending.feedbackAction, record)
          await update({ state, result, message })
        }
        return
      }
      if (command.name === 'storyforge_community_work_submit') {
        const prepared = pending.communitySubmission
        if (!prepared || prepared.receipt.kind !== 'submission') throw mcpUnavailable()
        const source = prepared.receipt
        const { sendMcpCommunitySubmission } = await import('./community-works')
        // Flush the actual author workspace before re-reading the approved bytes. Upload does not block the editor.
        await this.window.withSavedAuthorState(async () => { await assertWorkspaceCommitAuthority(this.auth) })
        const result = await sendMcpCommunitySubmission(this.auth, command.args, prepared, communityRightsConfirmed, async uploadSessionId => {
          if (!await update({ nativeCommunityReceipt: { ...source, uploadSessionId } })) throw mcpUnavailable()
        })
        await update({ state: 'committed', result })
        return
      }
      if (command.name === 'storyforge_device_community_works_action') {
        if (!pending.communityAction) throw mcpUnavailable()
        const { executeMcpCommunityAction } = await import('./community-works')
        const result = await executeMcpCommunityAction(this.auth, command.args, pending.communityAction)
        await update({ state: 'committed', result })
        return
      }
      if (command.name === 'storyforge_device_cloud_backup_control') {
        const { state, result, message } = await this.execute(pending, started, false, undefined, undefined, githubConnectionDraft)
        await update({ state, result, message })
        return
      }
      if (command.name === 'storyforge_world_map_paint_reject') {
        await this.window.withSavedAuthorState(async () => {
          const session = await this.atlasPaintSession()
          const owner = await readAuthorizedWorkspace(this.auth)
          await session.reject(owner, command.args, async result => {
            await readMcpMapNode(owner, result.worldNodeId)
            await assertWorkspaceCommitAuthority(this.auth)
            if (!await update({ state: 'cancelled', result })) throw Error('The atlas rejection receipt could not be saved.')
          })
        })
        return
      }
      if (command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
        || command.name === 'storyforge_world_rules_read' && command.args.part === 'draft') {
        // These author actions target the exact draft that the normal save barrier is holding.
        const { state, result, message } = await this.window.withLiveAuthorState(() => this.execute(pending, started, false))
        await update({ state, result, message })
        return
      }
      const { state, result, message } = command.name === 'storyforge_motion_generate' || command.name === 'storyforge_comic_generate' || command.name === 'storyforge_comic_media_generate' || command.name === 'storyforge_work_prose_generate'
        || command.name === 'storyforge_work_prose_task_resume' || command.name === 'storyforge_work_chapter_after_run'
        || (command.name === 'storyforge_work_prose_candidate_decide' && pending.prose?.downstream?.policy === 'auto-with-budget'
          && !pending.prose.downstream.reason)
        || command.name === 'storyforge_work_foreshadow_generate'
        || command.name === 'storyforge_work_cultivation_progress_generate'
        || command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume'
        || command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume'
        || command.name === 'storyforge_work_emotion_generate'
        || command.name === 'storyforge_scene_verify_generate'
        || command.name === 'storyforge_device_model_connection_test' || command.name === 'storyforge_device_model_metadata_refresh'
        || command.name === 'storyforge_device_codex_control'
        || command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_style_start'
        || command.name === 'storyforge_work_style_calibration_start'
        || command.name === 'storyforge_document_reference_analysis_resume'
        || command.name === 'storyforge_document_import_parse_next'
        || command.name === 'storyforge_document_import_reference_analysis_start' && pending.document?.depth === 'deep'
        || command.name === 'storyforge_document_import_apply_to_reference' && pending.document?.depth === 'deep'
        || command.name === 'storyforge_document_reference_derived_start'
        || command.name === 'storyforge_work_cover_image_generate' || command.name === 'storyforge_world_map_paint_generate'
        || command.name === 'storyforge_longform_draft_start' || command.name === 'storyforge_longform_draft_continue'
        || command.name === 'storyforge_longform_book_start' || command.name === 'storyforge_longform_book_continue'
        || command.name === 'storyforge_longform_conversation_send' || command.name === 'storyforge_longform_conversation_start'
        || command.name === 'storyforge_longform_conversation_resume'
        || (command.name === 'storyforge_longform_candidate_change' && command.args.change.kind === 'adopt')
        || command.name === 'storyforge_story_arc_generate'
        || command.name === 'storyforge_work_character_driven_run_start'
        || command.name === 'storyforge_work_character_revision_start'
        || command.name === 'storyforge_character_relation_extract_start'
        || command.name === 'storyforge_character_lifecycle_generate'
        || command.name === 'storyforge_character_supplement_start'
        || command.name === 'storyforge_work_storyline_progress_start'
        || command.name === 'storyforge_character_generation_start'
        || command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start' || command.name === 'storyforge_node_run_resume'
        || command.name === 'storyforge_node_run_control'
        || command.name === 'storyforge_extension_ai_start' || command.name === 'storyforge_extension_tool_start'
        || command.name === 'storyforge_extension_tool_task'
        || command.name === 'storyforge_history_analysis_start'
        || command.name === 'storyforge_work_outline_batch_start' || command.name === 'storyforge_work_outline_generation_start'
        || command.name === 'storyforge_work_scene_outline_batch_start'
        || command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_change' && Boolean(pending.model)
        || command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_geography_concept_generate'
        || command.name === 'storyforge_work_impact_regeneration_start'
        || command.name === 'storyforge_work_chapter_organization_start' || command.name === 'storyforge_work_consistency_start'
        || command.name === 'storyforge_world_structure_generation_start'
        || command.name === 'storyforge_work_scene_outline_workshop_generate'
        || command.name === 'storyforge_world_narrative_compile_start'
        || command.name === 'storyforge_world_narrative_compile_control' && command.args.action === 'resume'
        || command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise'
        || command.name === 'storyforge_work_inspiration_start'
        || command.name === 'storyforge_work_creative_rules_run_start'
        || isWorldOriginRunCommand(command, 'start')
        || (isWorldOriginRunCommand(command, 'change') && command.args.change.kind === 'resume')
        || ((command.name === 'storyforge_codex_production_start' || command.name === 'storyforge_codex_production_control')
          && Boolean(pending.codexProduction?.modelCategory || pending.codexProduction?.recoverySource === 'provider-receipt'))
        || (command.name === 'storyforge_device_update_control' && command.args.action !== 'install')
        // Flush author edits before execution and release the window lock so
        // authors can still use the native pause or stop-waiting controls.
        ? await this.window.withSavedAuthorState(async () => { assertMcpAuthorization(this.auth) }).then(() =>
          this.execute(pending, started, visualInspectionConfirmed, undefined, extensionToolToken))
        : await this.window.withSavedAuthorState(() => this.execute(pending, started, visualInspectionConfirmed, modelConnectionDraft))
      await update({ state, result, message })
    } catch (error) {
      const row = await readMcpReceipt(scopeKey, id)
      const direct = issue(error)
      const interruptedFeedback = Boolean(row?.nativeFeedback
        && (this.auth.signal.aborted || this.auth.expiresAt <= Date.now()))
      const needVerification = Boolean(row?.nativeRunId || row?.nativeWorkspaceUid || row?.nativeVolumeUid || row?.nativeLongformDraftIntent || row?.nativeOutlineBatch || row?.nativeChapterOpening
        || row?.nativeLibraryOpen
        || row?.nativeSourceDeclarationHash || row?.nativeLayoutHash || row?.nativeAdaptationWorkCode || row?.nativeDocumentSessionId || row?.nativeComicImageRequest
        || command.name === 'storyforge_work_outline_generation_start' || command.name === 'storyforge_work_scene_outline_batch_start'
        || command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_change'
        || row?.nativeWorkshopInstall || row?.nativeWorkshopRemoval
        || command.name === 'storyforge_device_prompt_asset_change' || command.name === 'storyforge_device_workflow_change'
        || command.name === 'storyforge_work_style_start' || command.name === 'storyforge_work_style_control'
        || command.name === 'storyforge_work_style_profile_change'
        || command.name === 'storyforge_document_reference_analysis_activate'
        || command.name === 'storyforge_document_reference_edit' || command.name === 'storyforge_document_reference_remove'
        || command.name === 'storyforge_document_reference_analysis_discard'
        || command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_decide'
        || command.name === 'storyforge_document_reference_analysis_prepare' || command.name === 'storyforge_document_reference_analysis_resume'
        || command.name === 'storyforge_work_style_calibration_start' || command.name === 'storyforge_work_style_calibration_save'
        || command.name === 'storyforge_document_import_prepare' || command.name === 'storyforge_document_import_apply_to_project'
        || command.name === 'storyforge_document_import_apply_to_reference' || command.name === 'storyforge_document_import_clear'
        || command.name === 'storyforge_document_import_original_restore'
        || command.name === 'storyforge_document_import_codex_adopt'
        || command.name === 'storyforge_work_chapter_save'
        || command.name === 'storyforge_work_editor_history' || command.name === 'storyforge_work_editor_replace_selection'
        || command.name === 'storyforge_work_editor_format' || command.name === 'storyforge_work_editor_mode_change'
        || command.name === 'storyforge_work_editor_insert_text' || command.name === 'storyforge_work_editor_position_change'
        || command.name === 'storyforge_world_map_view_change'
        || command.name === 'storyforge_story_core_field_save'
        || command.name === 'storyforge_worldview_field_save'
        || command.name === 'storyforge_story_core_candidate_revise'
        || command.name === 'storyforge_work_outline_write'
        || command.name === 'storyforge_work_scene_outline_write'
        || command.name === 'storyforge_fact_decide'
        || command.name === 'storyforge_work_knowledge_create' || command.name === 'storyforge_work_knowledge_decide'
        || command.name === 'storyforge_work_inventory_write'
        || command.name === 'storyforge_work_state_write'
        || command.name === 'storyforge_work_impact_stale_apply'
        || command.name === 'storyforge_work_impact_handoff_start' || command.name === 'storyforge_work_impact_handoff_complete'
        || command.name === 'storyforge_work_memory_review'
        || command.name === 'storyforge_work_memory_foreshadow'
        || command.name === 'storyforge_work_emotion_write'
        || command.name === 'storyforge_work_emotion_generate' || command.name === 'storyforge_work_emotion_decide' || command.name === 'storyforge_work_emotion_abandon'
        || command.name === 'storyforge_scene_verify_generate' || command.name === 'storyforge_scene_verify_stop'
        || command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume'
        || command.name === 'storyforge_work_inventory_adopt' || command.name === 'storyforge_work_inventory_abandon'
        || command.name === 'storyforge_location_write'
        || command.name === 'storyforge_geography_change'
        || command.name === 'storyforge_codex_entry_change'
        || command.name === 'storyforge_codex_category_change'
        || command.name === 'storyforge_character_create' || command.name === 'storyforge_character_update' || command.name === 'storyforge_character_remove'
        || command.name === 'storyforge_character_lifecycle_revise'
        || command.name === 'storyforge_work_character_driven_change' || command.name === 'storyforge_work_character_driven_remove'
        || command.name === 'storyforge_work_character_driven_adopt_volumes'
        || command.name === 'storyforge_character_relation_create' || command.name === 'storyforge_character_relation_update' || command.name === 'storyforge_character_relation_remove'
        || command.name === 'storyforge_story_arc_create' || command.name === 'storyforge_story_arc_update' || command.name === 'storyforge_story_arc_stage_edit' || command.name === 'storyforge_story_arc_remove'
        || command.name === 'storyforge_node_flow_create' || command.name === 'storyforge_node_flow_edit' || command.name === 'storyforge_node_flow_remove'
        || command.name === 'storyforge_node_legacy_workflow_copy' || command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start'
        || command.name === 'storyforge_node_run_recover' || command.name === 'storyforge_node_run_resume' || command.name === 'storyforge_node_run_control'
        || command.name === 'storyforge_node_candidate_revise' || command.name === 'storyforge_node_candidate_decide'
        || command.name === 'storyforge_history_drafts_change' || command.name === 'storyforge_history_text_save'
        || isWorldOriginRunCommand(command, 'start') || isWorldOriginRunCommand(command, 'change')
        || command.name === 'storyforge_history_create' || command.name === 'storyforge_history_edit' || command.name === 'storyforge_history_remove'
        || command.name === 'storyforge_work_foreshadow_write'
        || command.name === 'storyforge_work_cultivation_progress_remove' || command.name === 'storyforge_work_cultivation_progress_generate'
        || command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon'
        || command.name === 'storyforge_work_cultivation_progress_context'
        || command.name === 'storyforge_work_story_timeline_write'
        || command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume'
        || command.name === 'storyforge_work_story_timeline_adopt' || command.name === 'storyforge_work_story_timeline_abandon'
        || command.name === 'storyforge_world_structure_change'
        || command.name === 'storyforge_world_map_manual_change'
        || command.name === 'storyforge_world_power_change' || command.name === 'storyforge_world_power_remove'
        || command.name === 'storyforge_world_rules_change' || command.name === 'storyforge_world_rules_remove'
        || command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
        || command.name === 'storyforge_story_arc_generate' || command.name === 'storyforge_story_arc_candidate_decide' || command.name === 'storyforge_story_arc_candidate_revise'
        || command.name === 'storyforge_comic_media_upload' || command.name === 'storyforge_comic_media_select' || command.name === 'storyforge_comic_media_remove'
        || command.name === 'storyforge_comic_start' || command.name === 'storyforge_comic_release_publish'
        || command.name === 'storyforge_screenplay_start'
        || command.name === 'storyforge_adaptation_reopen' || command.name === 'storyforge_adaptation_source_sync'
        || command.name === 'storyforge_adaptation_planning_save'
        || command.name === 'storyforge_adaptation_issue_dismiss'
        || command.name === 'storyforge_comic_editor_apply'
        || command.name === 'storyforge_comic_visual_subject_change'
        || command.name === 'storyforge_adaptation_author_review'
        || command.name === 'storyforge_screenplay_scene_edit'
        || command.name === 'storyforge_screenplay_scene_status' || command.name === 'storyforge_screenplay_release_publish'
        || command.name === 'storyforge_motion_episode_set' || command.name === 'storyforge_motion_prompt_pack_compile'
        || command.name === 'storyforge_motion_manual_save' || command.name === 'storyforge_motion_media_upload'
        || command.name === 'storyforge_motion_media_select' || command.name === 'storyforge_motion_material_remove' || command.name === 'storyforge_motion_review_decide'
        || command.name === 'storyforge_motion_prompt_edit'
        || command.name === 'storyforge_motion_release_publish'
        || command.name === 'storyforge_work_text_replace_apply' || command.name === 'storyforge_work_text_replace_undo'
        || command.name === 'storyforge_work_manuscript_replace_apply'
        || command.name === 'storyforge_work_entity_rename_apply' || command.name === 'storyforge_work_entity_rename_undo'
        || command.name === 'storyforge_project_snapshot_create'
        || command.name === 'storyforge_project_auto_snapshot_retry' || command.name === 'storyforge_project_cloud_backup_upload'
        || row?.nativeCommunityReceipt || row?.nativeFeedback
        || command.name === 'storyforge_work_cover_upload' || command.name === 'storyforge_work_cover_remove'
        || command.name === 'storyforge_work_cover_image_adopt' || command.name === 'storyforge_work_cover_image_recover'
        || command.name === 'storyforge_project_folder_snapshot_save' || command.name === 'storyforge_project_folder_reauthorize'
        || command.name === 'storyforge_project_folder_sync'
        || command.name === 'storyforge_project_folder_resolve_project' || command.name === 'storyforge_project_folder_file_adopt'
        || command.name === 'storyforge_project_folder_missing_chapters_delete'
        || command.name === 'storyforge_project_snapshot_delete' || command.name === 'storyforge_world_map_paint_generate'
        || command.name === 'storyforge_world_map_paint_adopt' || command.name === 'storyforge_world_map_paint_remove'
        || command.name === 'storyforge_world_map_paint_mode_change' || command.name === 'storyforge_world_map_paint_cache_clear'
        || command.name === 'storyforge_short_novel_release_publish'
        || command.name === 'storyforge_longform_completion_commit'
        || command.name === 'storyforge_work_info_update' || command.name === 'storyforge_workspace_update_metadata'
        || command.name === 'storyforge_short_novel_authoring_write'
        || command.name === 'storyforge_short_novel_expand'
        || command.name === 'storyforge_workspace_delete' || command.name === 'storyforge_world_work_select' || command.name === 'storyforge_device_usage_clear'
        || command.name === 'storyforge_device_account_control'
        || command.name === 'storyforge_device_update_control')
        && !(error instanceof McpActionError)
      await update(clipboardWritten || localViewChanged || voiceStarted || needVerification || interruptedFeedback ? { state: 'needs_verification', message: 'Check the native result before retrying.' } : {
        state: direct.state, message: direct.message,
      })
      if (!this.auth.signal.aborted) this.onFailure(error instanceof Error ? error.message : String(error))
    } finally {
      nativeClipboard?.cancel()
      this.executing.delete(id)
      finishDesktopApproval()
      if (controller) {
        this.cancellableRequests.delete(id)
        settleRequest()
      }
    }
  }

  private isNativeViewOpen(path: string) {
    const basePath = import.meta.env.BASE_URL.replace(/\/$/, '')
    return location.pathname + location.search === basePath + path
  }

  private async navigateToNativeView(path: string, options?: { state: { onlineHandoffKey: string } }) {
    assertMcpAuthorization(this.auth)
    await this.navigate(path, options)
    if (!this.isNativeViewOpen(path)) {
      throw new McpActionError('conflict', 'The connected window did not open the requested application view.')
    }
  }

  private async execute(pending: PendingRequest, row: McpReceipt, visualInspectionConfirmed: boolean,
    modelConnectionDraft?: McpModelConnectionDraft,
    extensionToolToken?: string, githubConnectionDraft?: McpGitHubConnectionDraft): Promise<McpResult> {
    assertMcpAuthorization(this.auth)
    const { command, file } = pending
    if (command.name === 'storyforge_device_feedback_diagnostics') {
      const { previewMcpFeedbackDiagnostics } = await import('./feedback')
      const confirmed = await previewMcpFeedbackDiagnostics(this.auth)
      if (confirmed !== pending.feedbackDiagnostics) {
        throw new McpActionError('conflict', 'StoryForge’s diagnostic summary changed. Request a new author review.')
      }
      const attachment = await this.attachments.add(new Blob([confirmed], { type: 'application/json' }),
        'storyforge-failure-summary.json', this.auth.signal)
      return { state: 'completed', result: { attachment } }
    }
    if (command.name === 'storyforge_device_cloud_backup_control') {
      if (!pending.cloudBackupControl) throw mcpUnavailable()
      const { controlMcpDeviceCloudBackup } = await import('./device-cloud-backup')
      return { state: 'committed', result: await controlMcpDeviceCloudBackup(this.auth, pending.cloudBackupControl, githubConnectionDraft) }
    }
    if (command.name === 'storyforge_device_cloud_backup_restore') {
      if (!row.nativeWorkspaceUid || !pending.cloudBackupRestore) throw mcpUnavailable()
      const { restoreMcpAccountCloudBackup } = await import('./device-cloud-backup')
      return { state: 'committed', result: await restoreMcpAccountCloudBackup(this.auth, pending.cloudBackupRestore, row.nativeWorkspaceUid) }
    }
    if (command.name === 'storyforge_project_import_backup') {
      if (file?.kind !== 'backup' || !row.nativeWorkspaceUid) throw mcpUnavailable()
      const workspace = await importMcpBackup(this.auth, file, row.nativeWorkspaceUid)
      return { state: 'committed', result: {
        workspace, sourceSha256: file.digest, path: '/home/data?project=' + workspace.projectId,
      } }
    }
    if (command.name === 'storyforge_project_import_workspace_package') {
      if (file?.kind !== 'workspace-package') throw mcpUnavailable()
      const { importMcpWorkspacePackage } = await import('./workspace-package')
      return { state: 'committed', result: await importMcpWorkspacePackage(this.auth, file, row.id) }
    }
    if (command.name === 'storyforge_project_import_original') {
      if (file?.kind !== 'original' || !row.nativeWorkspaceUid) throw mcpUnavailable()
      const { importMcpOriginal } = await import('./original-import')
      return { state: 'committed', result: await importMcpOriginal(this.auth, file, row.nativeWorkspaceUid) }
    }
    if (command.name === 'storyforge_project_import_folder') {
      if (!pending.folderRestore) throw mcpUnavailable()
      const { importMcpFolder } = await import('./folder-restore')
      return { state: 'committed', result: await importMcpFolder(this.auth, pending.folderRestore, row.id) }
    }
    if (command.name === 'storyforge_project_import_world_package') {
      if (file?.kind !== 'world-package' || !row.nativeWorkspaceUid) throw mcpUnavailable()
      const { importMcpWorldPackage } = await import('./world-sharing')
      return { state: 'committed', result: await importMcpWorldPackage(this.auth, file, row.nativeWorkspaceUid) }
    }
    if (command.name === 'storyforge_workspace_create_motion_drama' || command.name === 'storyforge_workspace_create_motion_drama_from_file') {
      const { createMcpMotionWorkspace } = await import('./motion-create')
      const source = command.name === 'storyforge_workspace_create_motion_drama' ? command.args.source : file?.kind === 'motion-novel' ? file.source : undefined
      if (!row.nativeWorkspaceUid || !row.nativeAdaptationWorkCode || !source) throw mcpUnavailable()
      return { state: 'committed', result: await createMcpMotionWorkspace(this.auth, command.args, source, row.nativeWorkspaceUid, row.nativeAdaptationWorkCode) }
    }
    if (command.name === 'storyforge_workspace_create') {
      const { createMcpWorkspace } = await import('./workspace')
      return { state: 'committed', result: await createMcpWorkspace(this.auth, row.nativeWorkspaceUid!, command.args) }
    }
    if (command.name === 'storyforge_workspace_create_adaptation_from_original') {
      if (!pending.importedAdaptation) throw mcpUnavailable()
      const { createMcpImportedAdaptation } = await import('./imported-adaptation')
      return createMcpImportedAdaptation(this.auth, row, pending.importedAdaptation, file?.kind === 'adaptation-original' ? file.source : undefined)
    }
    if (command.name === 'storyforge_library_open') {
      if (!pending.libraryOpen || !row.nativeLibraryOpen) throw mcpUnavailable()
      const { selectMcpLibraryItem, confirmMcpLibraryViewOpened } = await import('./library')
      const selected = await selectMcpLibraryItem(this.auth, pending.libraryOpen, row)
      await this.navigateToNativeView(selected.result.item.path)
      return confirmMcpLibraryViewOpened(this.auth, row.id)
    }
    if (command.name === 'storyforge_workshop_open') {
      const { openMcpWorkshop } = await import('./workshop')
      const result = openMcpWorkshop(this.auth, command.args)
      await this.navigateToNativeView(result.path)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_workshop_safe_mode') {
      if (pending.workshop?.kind !== 'safe-mode') throw mcpUnavailable()
      const { changeMcpWorkshopSafeMode } = await import('./workshop')
      return changeMcpWorkshopSafeMode(this.auth, pending.workshop, row)
    }
    if (command.name === 'storyforge_workshop_community_catalog') {
      if (pending.workshop?.kind !== 'read-catalog') throw mcpUnavailable()
      const { listMcpWorkshopCatalog } = await import('./workshop')
      return { state: 'completed', result: await listMcpWorkshopCatalog(this.auth, command.args, pending.workshop.address) }
    }
    if (command.name === 'storyforge_workshop_install_file') {
      if (file?.kind !== 'workshop-package' || !row.nativeWorkshopInstall) throw mcpUnavailable()
      const { installMcpWorkshopFile } = await import('./workshop')
      return { state: 'committed', result: await installMcpWorkshopFile(this.auth, file) }
    }
    if (command.name === 'storyforge_workshop_install_catalog') {
      const { prepareMcpWorkshopCatalogInstall, installMcpWorkshopCatalog } = await import('./workshop')
      const plan = await prepareMcpWorkshopCatalogInstall(this.auth, command.args)
      const linked = await updateMcpReceipt({ id: row.id, scopeKey: this.auth.scopeKey, expectedState: 'running',
        patch: { nativeWorkshopInstall: plan.expected } })
      if (!linked) throw mcpUnavailable()
      return { state: 'committed', result: await installMcpWorkshopCatalog(this.auth, plan) }
    }
    if (command.name === 'storyforge_workshop_uninstall') {
      if (!row.nativeWorkshopRemoval) throw mcpUnavailable()
      const { uninstallMcpWorkshopPackage } = await import('./workshop')
      return { state: 'committed', result: await uninstallMcpWorkshopPackage(this.auth, row.nativeWorkshopRemoval) }
    }
    if (command.name === 'storyforge_extension_open') {
      const { openMcpExtensionScope } = await import('./workshop-scope')
      const result = await openMcpExtensionScope(this.auth, command.args)
      await this.navigateToNativeView(result.path)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_extension_change') {
      if (!pending.extensionChange) throw mcpUnavailable()
      const { changeMcpExtensionScope } = await import('./workshop-scope')
      return { state: 'committed', result: await changeMcpExtensionScope(this.auth, command.args, pending.extensionChange, row) }
    }
    if (command.name === 'storyforge_extension_record_read') {
      if (!pending.extensionRecord) throw mcpUnavailable()
      const { readMcpExtensionRecord } = await import('./workshop-records')
      const { scope, plugin, record, blob, sha256, filename } = await readMcpExtensionRecord(this.auth, command.args, pending.extensionRecord)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, sha256)
      try { await assertWorkspaceCommitAuthority(this.auth) }
      catch (error) { this.attachments.release(attachment.id); throw error }
      return { state: 'completed', result: { scope, plugin, record, attachment } }
    }
    if (command.name === 'storyforge_extension_tool_start') {
      if (pending.extensionTool?.kind !== 'start') throw mcpUnavailable()
      const approved = pending.extensionTool
      const { startMcpExtensionTool } = await import('./workshop-tools')
      return this.withExtensionToolWait(row.id, signal => startMcpExtensionTool(this.auth, command.args, approved, row, extensionToolToken, signal))
    }
    if (command.name === 'storyforge_extension_tool_read') {
      if (pending.extensionTool?.kind !== 'read') throw mcpUnavailable()
      const { readMcpExtensionToolResult } = await import('./workshop-tools')
      const { run, blob, filename, sha256 } = await readMcpExtensionToolResult(this.auth, command.args, pending.extensionTool)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, sha256)
      try { await assertWorkspaceCommitAuthority(this.auth) }
      catch (error) { this.attachments.release(attachment.id); throw error }
      return { state: 'completed', result: { run, attachment } }
    }
    if (command.name === 'storyforge_extension_tool_task') {
      if (pending.extensionTool?.kind !== 'task') throw mcpUnavailable()
      const approved = pending.extensionTool
      const { changeMcpExtensionToolTask } = await import('./workshop-tools')
      return this.withExtensionToolWait(row.id, signal => changeMcpExtensionToolTask(this.auth, command.args, approved, extensionToolToken, signal))
    }
    if (command.name === 'storyforge_extension_ai_start') {
      if (pending.extensionAi?.kind !== 'start') throw mcpUnavailable()
      const { startMcpExtensionAi } = await import('./workshop-ai')
      return startMcpExtensionAi(this.auth, command.args, pending.extensionAi, row)
    }
    if (command.name === 'storyforge_extension_ai_read') {
      if (pending.extensionAi?.kind !== 'run') throw mcpUnavailable()
      const { readMcpExtensionAiContent } = await import('./workshop-ai')
      const { run, blob, filename, sha256 } = await readMcpExtensionAiContent(this.auth, command.args, pending.extensionAi)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, sha256)
      return { state: 'completed', result: { run, attachment } }
    }
    if (command.name === 'storyforge_extension_ai_change') {
      if (pending.extensionAi?.kind !== 'run') throw mcpUnavailable()
      const { changeMcpExtensionAi } = await import('./workshop-ai')
      return changeMcpExtensionAi(this.auth, command.args, pending.extensionAi, row)
    }
    if (command.name === 'storyforge_extension_publication_apply') {
      if (!pending.extensionPublication) throw mcpUnavailable()
      const { applyMcpExtensionPublication } = await import('./workshop-publication')
      const result = await applyMcpExtensionPublication(this.auth, command.args, pending.extensionPublication, row)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_extension_publication_read') {
      if (!pending.extensionPublicationRead) throw mcpUnavailable()
      const { exportMcpExtensionPublication } = await import('./workshop-publication')
      const { publication, contentHash, changedSincePublication, blob, filename } = await exportMcpExtensionPublication(this.auth, command.args, pending.extensionPublicationRead)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, pending.extensionPublicationRead.sha256)
      try { await assertWorkspaceCommitAuthority(this.auth) }
      catch (error) { this.attachments.release(attachment.id); throw error }
      return { state: 'completed', result: { publication, contentHash, changedSincePublication, attachment } }
    }
    if (command.name === 'storyforge_extension_workflow_copy') {
      if (!pending.workshopWorkflow) throw mcpUnavailable()
      const { copyMcpWorkshopWorkflow } = await import('./workshop-workflows')
      const result = await copyMcpWorkshopWorkflow(this.auth, command.args.toolName, pending.workshopWorkflow, row)
      await this.navigateToNativeView(result.path)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_device_appearance_set') {
      const { setMcpAppearance } = await import('./appearance')
      return { state: 'committed', result: await setMcpAppearance(this.auth, command.args) }
    }
    if (command.name === 'storyforge_device_account_control') {
      if (!pending.account) throw mcpUnavailable()
      const { executeMcpAccountAction } = await import('./account')
      return executeMcpAccountAction(this.auth, this.accountWindow, command.args)
    }
    if (command.name === 'storyforge_device_update_control') {
      if (!pending.clientUpdate) throw mcpUnavailable()
      const { executeMcpClientUpdate } = await import('./client-update')
      return executeMcpClientUpdate(this.auth, this.updateBrowserToken, command.args, row.id)
    }
    if (command.name === 'storyforge_device_model_config_change') {
      const { changeMcpModelSettings } = await import('./model-settings')
      return { state: 'committed', result: await changeMcpModelSettings(this.auth, command.args) }
    }
    if (command.name === 'storyforge_device_usage_clear') {
      if (!pending.usageClear) throw mcpUnavailable()
      const { commitMcpUsageClear } = await import('./usage-clear')
      return { state: 'committed', result: await commitMcpUsageClear(this.auth, pending.usageClear, row) }
    }
    if (command.name === 'storyforge_device_prompt_asset_change') {
      const { changeMcpPromptAsset } = await import('./prompt-assets')
      return { state: 'committed', result: await changeMcpPromptAsset(this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_device_prompt_asset_read') {
      const { readMcpPromptAsset } = await import('./prompt-assets')
      const { template, content, filename } = await readMcpPromptAsset(this.auth, command.args)
      const attachment = await this.attachments.add(new Blob([content], { type: 'application/json' }), filename, this.auth.signal)
      return { state: 'completed', result: { template, attachment } }
    }
    if (command.name === 'storyforge_device_workflow_change') {
      const { changeMcpPromptWorkflow } = await import('./prompt-workflows')
      return { state: 'committed', result: await changeMcpPromptWorkflow(this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_device_workflow_read') {
      const { readMcpPromptWorkflow } = await import('./prompt-workflows')
      const { workflow, content, filename } = await readMcpPromptWorkflow(this.auth, command.args)
      const attachment = await this.attachments.add(new Blob([content], { type: 'application/json' }), filename, this.auth.signal)
      return { state: 'completed', result: { workflow, attachment } }
    }
    if (command.name === 'storyforge_device_model_connection_test') {
      const { testMcpModelConnection } = await import('./model-settings')
      return testMcpModelConnection(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_model_connection_edit') {
      if (!modelConnectionDraft) throw mcpUnavailable()
      const { editMcpModelConnection } = await import('./model-settings')
      return { state: 'committed', result: await editMcpModelConnection(this.auth, command.args, modelConnectionDraft) }
    }
    if (command.name === 'storyforge_device_model_metadata_refresh') {
      const { refreshMcpModelMetadata } = await import('./model-settings')
      return refreshMcpModelMetadata(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_codex_control') {
      const { controlMcpCodexConnection } = await import('./model-settings')
      return controlMcpCodexConnection(this.auth, command.args)
    }
    if (command.name === 'storyforge_project_folder_missing_chapters_delete') {
      if (!pending.folderChapterDeletion) throw mcpUnavailable()
      const { commitMcpFolderChapterDeletion } = await import('./folder-chapter-deletion')
      const owner = await readAuthorizedWorkspace(this.auth)
      return { state: 'committed', result: await commitMcpFolderChapterDeletion(owner, this.auth,
        command.args.expectedPlanHash, pending.folderChapterDeletion, row) }
    }
    if (command.name === 'storyforge_workspace_delete') {
      if (!pending.workspaceDeletion) throw mcpUnavailable()
      const { runMcpWorkspaceDeletion } = await import('./workspace-deletion')
      const result = await runMcpWorkspaceDeletion(this.auth, pending.workspaceDeletion, row)
      if (!result) return { state: 'cancelled', message: 'The author cancelled the native deletion.' }
      const { useProjectStore } = await import('../../stores/project')
      const projects = useProjectStore.getState()
      if (projects.currentProjectId === result.projectId && result.activeWorkId === null) projects.setCurrentProject(null)
      await projects.loadProjects()
      if (result.deleted === 'workspace') await this.navigateToNativeView('/home/data')
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_world_work_select') {
      if (!pending.worldWorkSelection) throw mcpUnavailable()
      const { commitMcpWorldWorkSelection } = await import('./world-works')
      const result = await commitMcpWorldWorkSelection(this.auth, pending.worldWorkSelection, row)
      const { useProjectStore } = await import('../../stores/project')
      await useProjectStore.getState().loadProjects()
      await this.navigateToNativeView(result.path)
      return { state: 'committed', result }
    }
    const owner = await readAuthorizedWorkspace(this.auth)
    if (isCandidateDraftSaveCommand(command)) {
      if (!pending.candidateDraftSave || !row.nativeCandidateDraft) throw mcpUnavailable()
      const { saveMcpCandidateDraft } = await import('./candidate-draft-save')
      return { state: 'committed', result: await saveMcpCandidateDraft(owner, this.auth, command, row.id, pending.candidateDraftSave.reviewHash) }
    }
    if (command.name === 'storyforge_longform_candidate_change') {
      if (!pending.longformCandidate) throw mcpUnavailable()
      const { executeMcpLongformCandidate } = await import('./longform-candidates')
      return executeMcpLongformCandidate(this.auth, owner, command.args, pending.longformCandidate, row.id)
    }
    if (isLongformConversationCommand(command)) {
      if (!pending.longformConversation) throw mcpUnavailable()
      const { executeMcpLongformConversation } = await import('./longform-conversation')
      return executeMcpLongformConversation({ auth: this.auth, owner, command, prepared: pending.longformConversation, operationId: row.id,
        attachments: this.attachments, recordRun: async nativeRunId => {
          if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) {
            throw new Error('The native authoring run could not be linked to this conversation operation.')
          }
        } })
    }
    if (isLongformDraftCommand(command) || isLongformBookCommand(command)) {
      const persist = async (patch: Parameters<typeof updateMcpReceipt>[0]['patch']) => {
        const linked = await updateMcpReceipt({ id: row.id, scopeKey: this.auth.scopeKey, expectedState: 'running', patch })
        if (!linked) throw new Error('The native draft operation could not be linked to its receipt.')
      }
      const connection = { auth: this.auth, owner, operationId: row.id, attachments: this.attachments,
        recordIntent: (nativeLongformDraftIntent: NonNullable<McpReceipt['nativeLongformDraftIntent']>) => persist({ nativeLongformDraftIntent }),
        recordRun: (nativeRunId: number) => persist({ nativeRunId }) }
      if (isLongformBookCommand(command)) {
        if (!pending.longformBook) throw mcpUnavailable()
        const { executeMcpLongformBook } = await import('./longform-book')
        return executeMcpLongformBook({ ...connection, command, prepared: pending.longformBook })
      }
      if (!pending.longformDraft) throw mcpUnavailable()
      const { executeMcpLongformDraft } = await import('./longform-draft')
      return executeMcpLongformDraft({ ...connection, command, prepared: pending.longformDraft })
    }
    if (command.name === 'storyforge_work_cover_export') {
      const { readMcpWorkCover } = await import('./work-cover')
      const { blob, filename } = await readMcpWorkCover(owner, this.auth, command.args)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, command.args.coverHash)
      return { state: 'completed', result: { workId: owner.scope.workId, attachment } }
    }
    if (command.name === 'storyforge_short_novel_expand') {
      const { expandMcpShortNovel } = await import('./short-novel-expansion')
      const result = await expandMcpShortNovel(owner, this.auth, command.args.expectedRevision, row.id)
      const { useProjectStore } = await import('../../stores/project')
      await useProjectStore.getState().loadProjects()
      await this.navigateToNativeView(result.path)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_work_cover_upload' || command.name === 'storyforge_work_cover_remove') {
      const { saveMcpWorkCover } = await import('./work-cover')
      if (command.name === 'storyforge_work_cover_upload' && file?.kind !== 'work-cover') throw mcpUnavailable()
      const result = await saveMcpWorkCover(owner, this.auth, command.args.expectedUpdatedAt, row.id, file?.kind === 'work-cover' ? file : undefined)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    switch (command.name) {
      case 'storyforge_work_cover_image_generate': {
        const native = await import('./work-cover-image')
        if (!pending.reviewedCoverRouteHash) throw mcpUnavailable()
        return native.runMcpCoverImageGeneration(owner, this.auth, command.args, pending.reviewedCoverRouteHash, async (runId, controller) => {
          const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: runId } })
          if (!saved) throw mcpUnavailable()
          let settle = () => {}
          const settled = new Promise<void>(resolve => { settle = resolve })
          this.coverImageRequests.set(runId, { controller, settled })
          return () => { this.coverImageRequests.delete(runId); settle() }
        })
      }
      case 'storyforge_work_cover_image_read': {
        const native = await import('./work-cover-image')
        const { artifact } = command.args
        const { blob, filename } = await native.readMcpCoverImageArtifact(owner, artifact)
        await readAuthorizedWorkspace(this.auth)
        const expectedHash = artifact.kind === 'candidate-image' ? artifact.blobHash : artifact.kind === 'draft' ? artifact.briefHash : artifact.contentHash
        const attachment = await this.attachments.add(blob, filename, this.auth.signal, expectedHash)
        return { state: 'completed', result: { attachment } }
      }
      case 'storyforge_work_cover_image_select': {
        const native = await import('./work-cover-image')
        return { state: 'committed', result: await native.selectMcpCoverImage(owner, this.auth, command.args) }
      }
      case 'storyforge_work_cover_image_adopt': {
        if (!row.nativeCoverAdoption) throw mcpUnavailable()
        const native = await import('./work-cover-image')
        return { state: 'committed', result: await native.adoptMcpCoverImage(owner, this.auth, command.args, row.nativeCoverAdoption.operationKey) }
      }
      case 'storyforge_work_cover_image_recover': {
        const native = await import('./work-cover-image')
        return native.repairMcpCoverImage(owner, this.auth, command.args)
      }
      case 'storyforge_work_cover_image_stop': {
        const native = await import('./work-cover-image')
        return native.stopMcpCoverImage(owner, this.auth, command.args, this.coverImageRequests.get(command.args.runId))
      }
    }
    if (command.name === 'storyforge_work_task_center_open') {
      const { previewMcpOpenWorkTask } = await import('./task-center')
      const { path, task } = await previewMcpOpenWorkTask(owner, command.args)
      await this.navigateToNativeView(path)
      return { state: 'completed', result: { path, task } }
    }
    if (command.name === 'storyforge_project_folder_snapshot_save') {
      const { saveMcpFolderSnapshot } = await import('./folder-snapshot')
      if (!pending.folderSnapshotHandle) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpFolderSnapshot(owner, this.auth,
        command.args.expectedSha256, pending.folderSnapshotHandle) }
    }
    if (command.name === 'storyforge_project_folder_bind' || command.name === 'storyforge_project_folder_clear') {
      const { changeMcpFolderBinding } = await import('./folder-snapshot')
      if (!pending.folderBinding) throw mcpUnavailable()
      return { state: 'committed', result: await changeMcpFolderBinding(owner, this.auth,
        pending.folderBinding.current, pending.folderBinding.selected ?? null) }
    }
    if (command.name === 'storyforge_project_folder_check_read' || command.name === 'storyforge_project_folder_sync' ||
      command.name === 'storyforge_project_folder_resolve_project' || command.name === 'storyforge_project_folder_file_candidates' ||
      command.name === 'storyforge_project_folder_file_adopt') {
      if (!pending.folderSnapshotHandle) throw mcpUnavailable()
      const native = await import('./folder-sync')
      const { expectedPlanHash } = command.args
      if (command.name === 'storyforge_project_folder_sync' || command.name === 'storyforge_project_folder_resolve_project' ||
        command.name === 'storyforge_project_folder_file_adopt') {
        const mode = command.name === 'storyforge_project_folder_file_adopt' ? command.args.strategy
          : command.name === 'storyforge_project_folder_resolve_project' ? 'project-wins' : 'sync'
        return { state: 'committed', result: await native.syncMcpWorkspaceFolder(owner, this.auth,
          expectedPlanHash, pending.folderSnapshotHandle, mode) }
      }
      const { handle, report, status } = await native.readMcpWorkspaceFolderCheck(owner, this.auth, expectedPlanHash)
      if (!await handle.isSameEntry(pending.folderSnapshotHandle)) throw mcpUnavailable()
      const candidates = command.name === 'storyforge_project_folder_file_candidates'
        ? await native.readMcpWorkspaceFolderCandidates(owner, this.auth, expectedPlanHash, handle, !!command.args.includeConflicts) : undefined
      const attachment = await this.attachments.add(new Blob([JSON.stringify(candidates ?? report)], { type: 'application/json' }),
        candidates ? 'storyforge-workspace-folder-candidates.json' : 'storyforge-workspace-folder-check.json', this.auth.signal)
      try { native.assertMcpMemoryWorkspaceEnabled() }
      catch (error) { this.attachments.release(attachment.id); throw error }
      return { state: 'completed', result: { ...status, attachment } }
    }
    if (command.name === 'storyforge_world_map_paint_generate' || command.name === 'storyforge_world_map_paint_import') {
      const { mcpPaintTarget } = await import('./atlas-paint')
      const session = await this.atlasPaintSession()
      const target = mcpPaintTarget(command.args)
      if (command.name === 'storyforge_world_map_paint_import') {
        if (file?.kind !== 'atlas-paint') throw mcpUnavailable()
        return { state: 'candidate_ready', result: await session.import(this.auth, owner, target, row.id, file) }
      }
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal || pending.atlasPaint?.oldArtHash === undefined) throw mcpUnavailable()
      return session.generate(this.auth, owner, target, row.id, pending.atlasPaint.oldArtHash, pending.model, signal)
    }
    if (command.name === 'storyforge_world_map_paint_read') {
      const { describeMcpPaintCandidate, exportMcpAtlasPaintCandidate } = await import('./atlas-paint')
      const candidate = (await this.atlasPaintSession()).get(owner, command.args)
      await readMcpMapNode(owner, candidate.target.worldNodeId)
      const { blob, filename } = exportMcpAtlasPaintCandidate(candidate)
      return { state: 'completed', result: { ...describeMcpPaintCandidate(candidate),
        attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_world_map_paint_adopt') {
      return { state: 'committed', result: await (await this.atlasPaintSession()).adopt(this.auth, owner, command.args, row.id) }
    }
    if (command.name === 'storyforge_world_map_paint_cache_clear') {
      const { applyMcpAtlasCacheClear } = await import('./atlas-cache')
      return { state: 'committed', result: await applyMcpAtlasCacheClear(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_world_map_paint_remove') {
      const { removeMcpAtlasPaint } = await import('./atlas-paint')
      return { state: 'committed', result: await removeMcpAtlasPaint(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_world_map_paint_mode_change') {
      const { applyMcpPaintMode } = await import('./atlas-paint')
      return { state: 'committed', result: await applyMcpPaintMode(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_work_append_original') {
      if (file?.kind !== 'original' || !row.nativeVolumeUid) throw mcpUnavailable()
      const { appendMcpOriginal } = await import('./original-import')
      return { state: 'committed', result: await appendMcpOriginal(this.auth, owner, file, row.nativeVolumeUid) }
    }
    if (command.name === 'storyforge_story_core_field_read') {
      const { readMcpStoryCoreField } = await import('./story-core')
      const { field, witness, path } = await readMcpStoryCoreField(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      if (witness.value === undefined) return { state: 'completed', result: { field, path, present: false, recordId: witness.recordId } }
      const blob = new Blob([witness.value], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { field, path, present: true, recordId: witness.recordId, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, 'storyforge-story-' + field + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_story_core_field_save') {
      const { saveMcpStoryCoreField } = await import('./story-core')
      const result = await saveMcpStoryCoreField(owner, this.auth, command.args, row.id)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_story_core_generate') {
      const { generateMcpStoryCore } = await import('./story-core-generation')
      const result = await generateMcpStoryCore(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_story_core_candidate_read') {
      const { readMcpStoryCoreCandidate } = await import('./story-core-generation')
      const { candidate, draft, summary } = await readMcpStoryCoreCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([candidate.draft], { type: 'application/json' })
      return { state: 'completed', result: { runId: summary.runId, field: draft.field, candidateHash: command.args.candidateHash,
        attachment: await this.attachments.add(blob, 'storyforge-story-candidate-' + draft.field + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_story_core_response_read') {
      const { readMcpStoryCoreResponse } = await import('./story-core-generation')
      const { original, field } = await readMcpStoryCoreResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([original.raw], { type: 'text/plain;charset=utf-8' })
      const { responseHash, attempt } = original
      return { state: 'completed', result: { runId: command.args.runId, field, responseHash, attempt,
        attachment: await this.attachments.add(blob, 'storyforge-story-original-' + field + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_story_core_candidate_revise') {
      const { reviseMcpStoryCoreCandidate } = await import('./story-core-generation')
      return { state: 'committed', result: await reviseMcpStoryCoreCandidate(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_story_core_candidate_decide') {
      const { decideMcpStoryCoreCandidate } = await import('./story-core-generation')
      return decideMcpStoryCoreCandidate(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_chapter_open') {
      if (!row.nativeChapterOpening || !pending.chapterOpeningHash) throw mcpUnavailable()
      const { waitForMcpChapterEditor, openMcpChapter } = await import('./chapter-opening')
      const result = await openMcpChapter(owner, this.auth, command.args, row.nativeChapterOpening, pending.chapterOpeningHash)
      if (!row.nativeChapterOpening.openEditor) return { state: result.created ? 'committed' : 'completed', result: { ...result, editorOpened: false } }
      await this.navigateToNativeView(result.path)
      const mounted = await waitForMcpChapterEditor(owner, result.chapter.chapterId, () => !this.auth.signal.aborted && this.isNativeViewOpen(result.path))
      assertMcpAuthorization(this.auth)
      if (!mounted) {
        return { state: 'needs_verification', message: 'Waiting for the requested native chapter editor.', result: { ...result, editorOpened: false } }
      }
      return { state: result.created ? 'committed' : 'completed', result: { ...result, editorOpened: true } }
    }
    if (command.name === 'storyforge_work_chapter_save') {
      const { saveMcpChapter } = await import('./author-text')
      return { state: 'committed', result: await saveMcpChapter(owner, this.auth, row.id, command.args, pending.chapterComparisonHash) }
    }
    if (command.name === 'storyforge_work_outline_read') {
      const { readMcpOutline } = await import('./outline')
      const { summary, ...node } = await readMcpOutline(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([summary], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { node,
        attachment: await this.attachments.add(blob, 'storyforge-outline-' + node.nodeId + '.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_outline_write') {
      const { writeMcpOutline } = await import('./outline')
      if (!pending.outlineReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await writeMcpOutline(owner, this.auth, row.id, command.args, pending.outlineReviewHash) }
    }
    if (command.name === 'storyforge_work_outline_generation_start') {
      const { startMcpOutlineGeneration } = await import('./outline-generation')
      if (!pending.outlineGenerationStart) throw mcpUnavailable()
      return startMcpOutlineGeneration(owner, this.auth, command.args, row.id, pending.outlineGenerationStart, pending.model)
    }
    if (command.name === 'storyforge_work_outline_generation_read') {
      const { readMcpOutlineGenerationPart } = await import('./outline-generation')
      const part = await readMcpOutlineGenerationPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([part.content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
        attachment: await this.attachments.add(blob, `storyforge-outline-${command.args.runId}-${command.args.part.kind}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_outline_generation_change') {
      const { changeMcpOutlineGeneration } = await import('./outline-generation')
      if (!pending.outlineGenerationChangeHash) throw mcpUnavailable()
      return changeMcpOutlineGeneration(owner, this.auth, command.args, row.id, pending.outlineGenerationChangeHash)
    }
    if (command.name === 'storyforge_work_outline_batch_start') {
      const { startMcpOutlineBatch } = await import('./outline-batch')
      if (!pending.outlineBatchStart || !row.nativeOutlineBatch) throw mcpUnavailable()
      return startMcpOutlineBatch(owner, this.auth, command.args, pending.outlineBatchStart, pending.model, row.nativeOutlineBatch.batchGroupId)
    }
    if (command.name === 'storyforge_work_outline_batch_read') {
      const { readMcpOutlineBatchPart } = await import('./outline-batch')
      const part = await readMcpOutlineBatchPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([part.content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { batchGroupId: command.args.batchGroupId, runId: command.args.runId, part: command.args.part,
        attachment: await this.attachments.add(blob, `storyforge-outline-${command.args.runId}-${command.args.part.kind}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_outline_batch_change') {
      const { changeMcpOutlineBatch } = await import('./outline-batch')
      if (!pending.outlineBatchChange) throw mcpUnavailable()
      return changeMcpOutlineBatch(owner, this.auth, command.args, row.id, pending.outlineBatchChange)
    }
    if (command.name === 'storyforge_work_scene_outline_read') {
      const { readMcpSceneOutline } = await import('./scene-outline')
      const { meta, content } = await readMcpSceneOutline(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(content)], { type: 'application/json' })
      return { state: 'completed', result: { ...meta,
        attachment: await this.attachments.add(blob, 'storyforge-scene-outline-' + meta.nodeId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_scene_outline_workshop_read') {
      const { readMcpOutlineWorkshopPart } = await import('./outline-workshop')
      const { part } = await readMcpOutlineWorkshopPart(owner, command.args)
      const { content, ...reference } = part
      const json = part.kind === 'prompt'
      const blob = new Blob([content], { type: json ? 'application/json' : 'text/plain;charset=utf-8' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { nodeId: command.args.nodeId, part: reference,
        attachment: await this.attachments.add(blob, `storyforge-workshop-${command.args.nodeId}-${part.kind}.${json ? 'json' : 'txt'}`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_scene_outline_workshop_change') {
      const { changeMcpOutlineWorkshop } = await import('./outline-workshop')
      return changeMcpOutlineWorkshop(owner, this.auth, command.args, row)
    }
    if (command.name === 'storyforge_work_scene_outline_workshop_generate') {
      const { runMcpOutlineWorkshop } = await import('./outline-workshop')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal || !pending.outlineWorkshopPromptHash) throw mcpUnavailable()
      return runMcpOutlineWorkshop(owner, this.auth, command.args, pending.outlineWorkshopPromptHash, pending.model, signal)
    }
    if (command.name === 'storyforge_work_scene_outline_write') {
      const { writeMcpSceneOutline } = await import('./scene-outline')
      return { state: 'committed', result: await writeMcpSceneOutline(owner, this.auth, row.id, command.args) }
    }
    if (command.name === 'storyforge_work_scene_outline_acknowledge_summary') {
      const { commitMcpSceneSummaryReview } = await import('./scene-outline')
      return { state: 'committed', result: await commitMcpSceneSummaryReview(owner, this.auth, command.args, row) }
    }
    if (command.name === 'storyforge_work_scene_outline_coordination_apply') {
      const { applyMcpChapterCoordination } = await import('./chapter-coordination')
      if (!pending.chapterCoordination) throw mcpUnavailable()
      return { state: 'committed', result: await applyMcpChapterCoordination(owner, this.auth, command.args, pending.chapterCoordination, row) }
    }
    if (command.name === 'storyforge_work_outline_chunked_start') {
      const { startMcpChunkedOutline } = await import('./outline-chunked')
      if (!pending.chunkedOutlineStartHash) throw mcpUnavailable()
      return startMcpChunkedOutline(owner, this.auth, command.args, row.id, pending.chunkedOutlineStartHash, pending.model)
    }
    if (command.name === 'storyforge_work_outline_chunked_read') {
      const { readMcpChunkedOutlinePart } = await import('./outline-chunked')
      const { content } = await readMcpChunkedOutlinePart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { sessionId: command.args.sessionId, volumeId: command.args.volumeId, part: command.args.part.kind,
        attachment: await this.attachments.add(blob, `storyforge-fine-outline-${command.args.volumeId}-${command.args.part.kind}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_outline_chunked_change') {
      const { changeMcpChunkedOutline } = await import('./outline-chunked')
      return changeMcpChunkedOutline(owner, this.auth, command.args, row.id, pending.model)
    }
    if (command.name === 'storyforge_work_scene_outline_batch_start') {
      const { startMcpSceneOutlineBatch } = await import('./scene-outline-batch')
      if (!pending.sceneOutlineBatchStartHash) throw mcpUnavailable()
      return startMcpSceneOutlineBatch(owner, this.auth, command.args, row.id, pending.sceneOutlineBatchStartHash, pending.model)
    }
    if (command.name === 'storyforge_work_scene_outline_batch_read') {
      const { readMcpSceneOutlineBatchPart } = await import('./scene-outline-batch')
      const part = await readMcpSceneOutlineBatchPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([part.content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: command.args.runId, nodeId: command.args.nodeId, part: command.args.part.kind,
        attachment: await this.attachments.add(blob, `storyforge-scene-outline-${command.args.nodeId}-${command.args.part.kind}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_scene_outline_batch_change') {
      const { changeMcpSceneOutlineBatch } = await import('./scene-outline-batch')
      return changeMcpSceneOutlineBatch(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_scene_outline_generate') {
      const { generateMcpSceneCandidate } = await import('./scene-generation')
      const result = await generateMcpSceneCandidate(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!started) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_work_scene_outline_candidate_read') {
      const { requireMcpSceneCandidate } = await import('./scene-generation')
      const { candidate, status } = await requireMcpSceneCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([candidate.output], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { ...status,
        attachment: await this.attachments.add(blob, 'storyforge-scene-candidate-' + status.runId + '.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_scene_outline_candidate_revise') {
      const { reviseMcpSceneCandidate } = await import('./scene-generation')
      return { state: 'candidate_ready', result: await reviseMcpSceneCandidate(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_scene_outline_candidate_decide') {
      return (await import('./scene-generation')).decideMcpSceneCandidate(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_scene_outline_response_read') {
      const { readMcpSceneResponse } = await import('./scene-generation')
      const { content, ...details } = await readMcpSceneResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { ...details,
        attachment: await this.attachments.add(blob, 'storyforge-scene-model-response-' + details.runId + '.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_screenplay_generate') {
      const { generateMcpScreenplay } = await import('./screenplay')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal || !pending.screenplayReviewHash) throw mcpUnavailable()
      return generateMcpScreenplay(owner, this.auth, command.args, pending.screenplayReviewHash, pending.model, signal, async nativeRunId => {
        const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!started) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_screenplay_start') {
      const { startMcpScreenplay } = await import('./screenplay')
      return { state: 'committed', result: await startMcpScreenplay(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_screenplay_scene_read') {
      const { requireMcpScreenplayScene } = await import('./screenplay')
      const scene = await requireMcpScreenplayScene(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(scene)], { type: 'application/json' })
      return { state: 'completed', result: { sceneId: scene.id, revision: scene.revision,
        attachment: await this.attachments.add(blob, 'storyforge-screenplay-scene-' + scene.id + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_screenplay_scene_status') {
      const { updateMcpScreenplaySceneStatus } = await import('./screenplay')
      return { state: 'committed', result: await updateMcpScreenplaySceneStatus(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_screenplay_scene_edit') {
      const { editMcpScreenplayScene } = await import('./screenplay-editor')
      if (!pending.screenplayReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await editMcpScreenplayScene(owner, this.auth, command.args, pending.screenplayReviewHash, row.id) }
    }
    if (command.name === 'storyforge_screenplay_release_publish') {
      const { publishMcpScreenplay } = await import('./screenplay')
      return { state: 'committed', result: await publishMcpScreenplay(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_screenplay_candidate_read') {
      const { discloseMcpScreenplayCandidate } = await import('./screenplay')
      if (!pending.screenplayReviewHash) throw mcpUnavailable()
      const { metadata, blob } = await discloseMcpScreenplayCandidate(owner, command.args, pending.screenplayReviewHash)
      await readAuthorizedWorkspace(this.auth)
      const ext = command.args.format === 'model-response' ? '.txt' : '.json'
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-screenplay-' + metadata.runId + ext, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_screenplay_candidate_decide') {
      if (!pending.screenplayReviewHash) throw mcpUnavailable()
      return (await import('./screenplay')).decideMcpScreenplay(owner, this.auth, command.args, row.id, pending.screenplayReviewHash)
    }
    if (command.name === 'storyforge_screenplay_task_close') {
      const { closeMcpScreenplayTask } = await import('./screenplay')
      return { state: 'cancelled', result: await closeMcpScreenplayTask(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_motion_episode_set') {
      const { setMcpMotionEpisode } = await import('./motion')
      return { state: 'committed', result: await setMcpMotionEpisode(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_character_read') {
      const { readMcpCharacter } = await import('./characters')
      const row = await readMcpCharacter(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(row)], { type: 'application/json' })
      return { state: 'completed', result: { characterId: row.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, 'storyforge-character-' + row.id + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_character_create' || command.name === 'storyforge_character_update') {
      const { writeMcpCharacter } = await import('./characters')
      if (!pending.characterApprovalHash) throw mcpUnavailable()
      const result = await writeMcpCharacter(owner, this.auth, command.args, row.id, pending.characterApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_character_remove') {
      const { removeMcpCharacter } = await import('./character-removal')
      if (!pending.characterApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await removeMcpCharacter(owner, this.auth, command.args, row.id, pending.characterApprovalHash) }
    }
    if (command.name === 'storyforge_work_character_driven_read') {
      const { prepareMcpCharacterDrivenRead } = await import('./character-driven')
      const { content } = await prepareMcpCharacterDrivenRead(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const { planId, expectedRevision } = command.args
      const attachment = await this.attachments.add(new Blob([content], { type: 'application/json' }),
        `storyforge-character-driven-plan-${planId}.json`, this.auth.signal)
      return { state: 'completed', result: { planId, expectedRevision, attachment } }
    }
    if (command.name === 'storyforge_work_character_driven_run_start') {
      const { startMcpCharacterDrivenRun } = await import('./character-driven-run')
      return startMcpCharacterDrivenRun(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_character_driven_run_read') {
      const { readMcpCharacterDrivenRunAttachment } = await import('./character-driven-run')
      const { content, type, filename } = await readMcpCharacterDrivenRunAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_character_driven_run_change') {
      const { decideMcpCharacterDrivenRun } = await import('./character-driven-run')
      return decideMcpCharacterDrivenRun(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_character_revision_start') {
      const { startMcpCharacterRevision } = await import('./character-revision-run')
      return startMcpCharacterRevision(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_character_revision_read') {
      const { readMcpCharacterRevisionAttachment } = await import('./character-revision-run')
      const { content, type, filename } = await readMcpCharacterRevisionAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_character_revision_change') {
      const { decideMcpCharacterRevision } = await import('./character-revision-run')
      return decideMcpCharacterRevision(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_character_driven_change' || command.name === 'storyforge_work_character_driven_remove'
      || command.name === 'storyforge_work_character_driven_adopt_volumes') {
      const { applyMcpCharacterDrivenChange } = await import('./character-driven')
      if (!pending.characterDrivenApprovalHash) throw mcpUnavailable()
      const change = command.name === 'storyforge_work_character_driven_change' ? command.args.change
        : command.name === 'storyforge_work_character_driven_remove' ? { action: 'remove-plan' as const, planId: command.args.planId }
          : { action: 'adopt-volumes' as const, planId: command.args.planId, volumeIndexes: command.args.volumeIndexes }
      const result = await applyMcpCharacterDrivenChange(owner, this.auth, { expectedRevision: command.args.expectedRevision, change }, row.id, pending.characterDrivenApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_character_lifecycle_generate') {
      const { startMcpCharacterLifecycle } = await import('./character-lifecycle')
      const result = await startMcpCharacterLifecycle(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_character_generation_start') {
      const { startMcpCharacterGeneration } = await import('./character-generation')
      return startMcpCharacterGeneration(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_character_generation_read') {
      const { readMcpCharacterGenerationAttachment } = await import('./character-generation')
      const { content, type, filename } = await readMcpCharacterGenerationAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_character_generation_change') {
      const { decideMcpCharacterGeneration } = await import('./character-generation')
      return decideMcpCharacterGeneration(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_character_supplement_start') {
      const { startMcpCharacterSupplement } = await import('./character-supplement')
      return startMcpCharacterSupplement(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_character_supplement_read') {
      const { readMcpCharacterSupplementAttachment } = await import('./character-supplement')
      const { content, type, filename } = await readMcpCharacterSupplementAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_character_supplement_change') {
      const { decideMcpCharacterSupplement } = await import('./character-supplement')
      return decideMcpCharacterSupplement(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_storyline_progress_start') {
      const { startMcpStorylineProgress } = await import('./storyline-progress')
      return startMcpStorylineProgress(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_storyline_progress_read') {
      const { readMcpStorylineProgressAttachment } = await import('./storyline-progress')
      const { content, type, filename } = await readMcpStorylineProgressAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_storyline_progress_change') {
      const { decideMcpStorylineProgress } = await import('./storyline-progress')
      return decideMcpStorylineProgress(owner, this.auth, command.args, row)
    }
    if (command.name === 'storyforge_character_lifecycle_candidate_read' || command.name === 'storyforge_character_lifecycle_response_read' ||
      command.name === 'storyforge_character_lifecycle_revise' || command.name === 'storyforge_character_lifecycle_decide') {
      const native = await import('./character-lifecycle')
      switch (command.name) {
        case 'storyforge_character_lifecycle_candidate_read': {
          const current = await native.readMcpCharacterLifecycleCandidate(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([current.candidate.draft], { type: 'application/json' }),
            'storyforge-character-lifecycle-candidate.json', this.auth.signal)
          return { state: 'completed', result: { ...current.summary, attachment } }
        }
        case 'storyforge_character_lifecycle_response_read': {
          const current = await native.readMcpCharacterLifecycleRun(owner, command.args.runId, command.args.expectedLastSequence)
          const original = current.responses.find(item => item.responseHash === command.args.responseHash)
          if (!original) throw mcpUnavailable()
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([original.raw], { type: 'text/plain;charset=utf-8' }),
            'storyforge-character-lifecycle-response.txt', this.auth.signal)
          return { state: 'completed', result: { runId: command.args.runId, responseHash: original.responseHash, attachment } }
        }
        case 'storyforge_character_lifecycle_revise':
          return { state: 'committed', result: await native.reviseMcpCharacterLifecycle(owner, this.auth, command.args, row.id) }
        case 'storyforge_character_lifecycle_decide': return native.decideMcpCharacterLifecycle(owner, this.auth, command.args)
      }
    }
    if (command.name === 'storyforge_character_relation_graph_read') {
      const { readMcpRelationshipGraph } = await import('./character-relations')
      const { projection, expectedRevision } = await readMcpRelationshipGraph(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const file = new Blob([JSON.stringify(projection, null, 2)], { type: 'application/json' })
      const attachment = await this.attachments.add(file, `storyforge-relationship-graph-${projection.worldGroupId ?? 'workspace'}.json`, this.auth.signal)
      return { state: 'completed', result: { worldGroupId: projection.worldGroupId, expectedRevision, attachment } }
    }
    if (command.name === 'storyforge_character_relation_read') {
      const { readMcpCharacterRelation } = await import('./character-relations')
      const row = await readMcpCharacterRelation(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(row)], { type: 'application/json' })
      return { state: 'completed', result: { relationId: row.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, 'storyforge-relationship-' + row.id + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_character_relation_extract_start') {
      const { startMcpRelationExtraction } = await import('./character-relation-extract')
      return startMcpRelationExtraction(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_character_relation_extract_read') {
      const { readMcpRelationExtractionAttachment } = await import('./character-relation-extract')
      const { content, type, filename } = await readMcpRelationExtractionAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_character_relation_extract_change') {
      const { decideMcpRelationExtraction } = await import('./character-relation-extract')
      return decideMcpRelationExtraction(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_character_relation_create' || command.name === 'storyforge_character_relation_update') {
      const { writeMcpCharacterRelation } = await import('./character-relations')
      if (!pending.characterApprovalHash) throw mcpUnavailable()
      const result = await writeMcpCharacterRelation(owner, this.auth, command.args, row.id, pending.characterApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_character_relation_remove') {
      const { removeMcpCharacterRelation } = await import('./character-relations')
      if (!pending.characterApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await removeMcpCharacterRelation(owner, this.auth, command.args, row.id, pending.characterApprovalHash) }
    }
    if (command.name === 'storyforge_story_arc_read') {
      const { readMcpStoryArc } = await import('./story-arcs')
      const original = await readMcpStoryArc(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
      return { state: 'completed', result: { arcId: original.arc.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, 'storyforge-story-arc-' + original.arc.id + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_story_arc_create' || command.name === 'storyforge_story_arc_update' || command.name === 'storyforge_story_arc_stage_edit') {
      const { writeMcpStoryArc } = await import('./story-arcs')
      if (!pending.storyArcApprovalHash) throw mcpUnavailable()
      const result = await writeMcpStoryArc(owner, this.auth, command.args, row.id, pending.storyArcApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_story_arc_remove') {
      const { removeMcpStoryArc } = await import('./story-arcs')
      if (!pending.storyArcApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await removeMcpStoryArc(owner, this.auth, command.args, row.id, pending.storyArcApprovalHash) }
    }
    if (command.name === 'storyforge_node_flow_read') {
      const { readMcpNodeFlow, nativeNodeJsonForDisclosure } = await import('./node-flows')
      const flow = await readMcpNodeFlow(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ ...flow, graphJson: nativeNodeJsonForDisclosure(flow.graphJson) })], { type: 'application/json' })
      return { state: 'completed', result: { flowId: flow.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, 'storyforge-node-flow-' + flow.id + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_node_flow_open') {
      const { openMcpNodeWorkspace } = await import('./node-workspace')
      return openMcpNodeWorkspace(owner, this.auth, command.args, path => this.navigateToNativeView(path), path => this.isNativeViewOpen(path))
    }
    if (command.name === 'storyforge_node_flow_create' || command.name === 'storyforge_node_flow_edit') {
      const { writeMcpNodeFlow } = await import('./node-flows')
      if (!pending.nodeFlowApprovalHash) throw mcpUnavailable()
      const result = await writeMcpNodeFlow(owner, this.auth, command.args, row.id, pending.nodeFlowApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_node_flow_remove') {
      const { removeMcpNodeFlow } = await import('./node-flows')
      if (!pending.nodeFlowApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await removeMcpNodeFlow(owner, this.auth, command.args, row.id, pending.nodeFlowApprovalHash) }
    }
    if (command.name === 'storyforge_node_legacy_workflow_copy') {
      const { copyMcpLegacyWorkflow } = await import('./node-flows')
      return { state: 'committed', result: await copyMcpLegacyWorkflow(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_node_run_read') {
      const { readMcpNodeRunPart } = await import('./node-flows')
      const result = await readMcpNodeRunPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([result.content], { type: 'application/json' })
      return { state: 'completed', result: { runId: result.row.id, part: result.part, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, `storyforge-node-run-${result.row.id}-${result.part}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_node_run_start' || command.name === 'storyforge_node_run_model_start') {
      const { startMcpNodeRun } = await import('./node-runs')
      if (command.name === 'storyforge_node_run_model_start' && !pending.nodeRunModels?.length) throw mcpUnavailable()
      return startMcpNodeRun(owner, this.auth, command.args, row.id, pending.nodeRunModels)
    }
    if (command.name === 'storyforge_node_run_recover') {
      const { recoverMcpNodeRun } = await import('./node-runs')
      return { state: 'committed', result: await recoverMcpNodeRun(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_node_run_resume') {
      const { resumeMcpNodeRun } = await import('./node-runs')
      if (!pending.nodeRunModels) throw mcpUnavailable()
      return resumeMcpNodeRun(owner, this.auth, command.args, row.id, pending.nodeRunModels)
    }
    if (command.name === 'storyforge_node_run_control') {
      const { controlMcpNodeRun } = await import('./node-run-control')
      const { flowId, runId, executionId } = command.args
      if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeNodeRunControl: { flowId, runId, executionId } } })) throw mcpUnavailable()
      return controlMcpNodeRun(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_node_candidate_read') {
      const { readMcpNodeCandidate } = await import('./node-candidates')
      const { candidate, summary } = await readMcpNodeCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([candidate.output], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { ...summary,
        attachment: await this.attachments.add(blob, 'storyforge-node-candidate-' + summary.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_node_candidate_revise' || command.name === 'storyforge_node_candidate_decide') {
      const { applyMcpNodeCandidateChange } = await import('./node-candidates')
      if (!pending.nodeFlowApprovalHash) throw mcpUnavailable()
      return applyMcpNodeCandidateChange(owner, this.auth, command.args, row.id, pending.nodeFlowApprovalHash)
    }
    if (command.name === 'storyforge_history_text_read') {
      const { readMcpHistoryText } = await import('./history-text')
      const { original } = await readMcpHistoryText(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { recordId: original.recordId, expectedRevision: original.expectedRevision,
        attachment: await this.attachments.add(new Blob([JSON.stringify(original)], { type: 'application/json' }),
          'storyforge-history-text-' + original.recordId + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_history_text_save') {
      const { saveMcpHistoryText } = await import('./history-text')
      return { state: 'committed', result: await saveMcpHistoryText(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_world_rules_read') {
      const { prepareMcpWorldRulesRead } = await import('./world-rules')
      const plan = await prepareMcpWorldRulesRead(owner, command.args)
      if (plan.approvalHash !== pending.worldRulesApproval?.hash) throw new McpActionError('conflict', 'The original rules or manifest changed after review.')
      await readAuthorizedWorkspace(this.auth)
      const type = command.args.part === 'manifest' ? 'text/plain;charset=utf-8' : 'application/json;charset=utf-8'
      return { state: 'completed', result: { part: command.args.part, expectedRevision: plan.expectedRevision, estimatedTokens: plan.estimatedTokens,
        attachment: await this.attachments.add(new Blob([plan.content], { type }), plan.filename, this.auth.signal) } }
    }
    if (command.name === 'storyforge_world_rules_change' || command.name === 'storyforge_world_rules_remove') {
      const { applyMcpWorldRulesChange } = await import('./world-rules')
      const approval = pending.worldRulesApproval
      if (!approval) throw mcpUnavailable()
      const result = await applyMcpWorldRulesChange(owner, this.auth, command.args, row.id, approval.hash, approval.nodeId)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard') {
      const rules = await import('./world-rules')
      const approval = pending.worldRulesApproval
      if (!approval) throw mcpUnavailable()
      if (command.name === 'storyforge_world_rules_draft_retry') return { state: 'committed',
        result: await rules.retryMcpWorldRulesDraft(owner, this.auth, command.args, row.id, approval.hash) }
      return { state: 'completed', result: await rules.discardMcpWorldRulesDraft(owner, this.auth, command.args, approval.hash) }
    }
    if (command.name === 'storyforge_world_power_record_read') {
      const { readMcpPowerRecord } = await import('./power-authoring')
      const { content } = await readMcpPowerRecord(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const { table, recordId } = command.args
      const blob = new Blob([content], { type: 'application/json;charset=utf-8' })
      return { state: 'completed', result: { table, recordId,
        attachment: await this.attachments.add(blob, `storyforge-${table}-${recordId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_world_power_change' || command.name === 'storyforge_world_power_remove') {
      const { applyMcpPowerManual } = await import('./power-manual')
      const approval = pending.powerManualApproval
      if (!approval) throw mcpUnavailable()
      const result = await applyMcpPowerManual(owner, this.auth, command.args, row.id, approval.hash, approval.stageId)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (isWorldOriginRunCommand(command, 'start')) {
      if (!pending.worldOriginRunStart) throw mcpUnavailable()
      const { startMcpWorldOriginRun } = await import('./world-origin-runs')
      return startMcpWorldOriginRun(owner, this.auth, command.args, pending.worldOriginRunStart, pending.model, row.id, async nativeRunId => {
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      })
    }
    if (isWorldOriginRunCommand(command, 'read')) {
      const { readMcpWorldOriginRunPart } = await import('./world-origin-runs')
      const kind = worldOriginRunKind(command.name)
      const { content } = await readMcpWorldOriginRunPart(owner, kind, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
        attachment: await this.attachments.add(blob, `storyforge-${kind === 'power' ? 'power' : 'history'}-${command.args.runId}-${command.args.part.kind}.txt`, this.auth.signal) } }
    }
    if (isWorldOriginRunCommand(command, 'change')) {
      if (!pending.worldOriginRunChange) throw mcpUnavailable()
      const { changeMcpWorldOriginRun } = await import('./world-origin-runs')
      return changeMcpWorldOriginRun(owner, this.auth, worldOriginRunKind(command.name),
        command.args, pending.worldOriginRunChange, pending.model, row.id)
    }
    if (command.name === 'storyforge_history_analysis_start') {
      const { startMcpHistoryAnalysis } = await import('./history-analysis')
      return startMcpHistoryAnalysis(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_history_analysis_read') {
      const { readMcpHistoryAnalysisPart } = await import('./history-analysis')
      const part = await readMcpHistoryAnalysisPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
        attachment: await this.attachments.add(new Blob([part.content], { type: 'text/plain;charset=utf-8' }),
          'storyforge-history-' + command.args.part.kind + '-' + command.args.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_history_analysis_control') {
      const { executeMcpHistoryAnalysisControl } = await import('./history-analysis')
      return executeMcpHistoryAnalysisControl(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_history_drafts_read') {
      const { readMcpHistoryDrafts } = await import('./history-drafts')
      const { current } = await readMcpHistoryDrafts(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(current.value)], { type: 'application/json' })
      return { state: 'completed', result: { revision: current.revision, attachment: await this.attachments.add(blob,
        'storyforge-history-keyword-drafts.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_history_drafts_change') {
      if (!pending.historyDraftChange) throw mcpUnavailable()
      const { applyMcpHistoryDraftChange } = await import('./history-drafts')
      return { state: 'committed', result: await applyMcpHistoryDraftChange(owner, this.auth, command.args, row.id, pending.historyDraftChange) }
    }
    if (command.name === 'storyforge_history_read') {
      const { readMcpHistory } = await import('./history')
      const item = await readMcpHistory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(item)], { type: 'application/json' })
      return { state: 'completed', result: { kind: command.args.kind, itemId: item.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, `storyforge-history-${command.args.kind}-${item.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_history_create' || command.name === 'storyforge_history_edit' || command.name === 'storyforge_history_remove') {
      const { applyMcpHistoryChange } = await import('./history')
      if (!pending.historyApprovalHash) throw mcpUnavailable()
      const result = await applyMcpHistoryChange(owner, this.auth, command.args, row.id, pending.historyApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_foreshadow_read') {
      const { readMcpForeshadow } = await import('./foreshadow')
      const { row: original } = await readMcpForeshadow(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
      return { state: 'completed', result: { foreshadowId: original.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, `storyforge-foreshadow-${original.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_foreshadow_write') {
      const { writeMcpForeshadow } = await import('./foreshadow')
      if (!pending.foreshadowApprovalHash) throw mcpUnavailable()
      const result = await writeMcpForeshadow(owner, this.auth, command.args, row.id, pending.foreshadowApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_story_timeline_read') {
      const { readMcpStoryTimelineEvent } = await import('./story-timeline')
      const { row: original } = await readMcpStoryTimelineEvent(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
      return { state: 'completed', result: { eventId: original.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, `storyforge-story-timeline-${original.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_story_timeline_write') {
      const { writeMcpStoryTimeline } = await import('./story-timeline')
      if (!pending.storyTimelineApprovalHash) throw mcpUnavailable()
      const result = await writeMcpStoryTimeline(owner, this.auth, command.args, row.id, pending.storyTimelineApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume') {
      const { extractMcpStoryTimeline } = await import('./story-timeline-extraction')
      return extractMcpStoryTimeline(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_story_timeline_adopt') {
      return (await import('./story-timeline-extraction')).adoptMcpStoryTimelineExtraction(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_story_timeline_abandon') {
      return (await import('./story-timeline-extraction')).abandonMcpStoryTimelineExtraction(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_story_timeline_candidate_read' || command.name === 'storyforge_work_story_timeline_response_read') {
      const { readMcpStoryTimelineCandidate, readMcpStoryTimelineResponse } = await import('./story-timeline-extraction')
      const native = command.name === 'storyforge_work_story_timeline_candidate_read'
        ? await readMcpStoryTimelineCandidate(owner, command.args) : await readMcpStoryTimelineResponse(owner, command.args)
      const isOriginal = 'original' in native
      const blob = new Blob([isOriginal ? native.original : JSON.stringify(native.candidate)],
        { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...native.summary, attachment: await this.attachments.add(blob,
        isOriginal ? 'storyforge-story-timeline-response.txt' : 'storyforge-story-timeline-candidate.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_foreshadow_generate') {
      const { generateMcpForeshadowSuggestions } = await import('./foreshadow-suggestions')
      return generateMcpForeshadowSuggestions(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_foreshadow_candidate_read' || command.name === 'storyforge_work_foreshadow_response_read') {
      const { readMcpForeshadowCandidate, readMcpForeshadowResponse } = await import('./foreshadow-suggestions')
      const native = command.name === 'storyforge_work_foreshadow_candidate_read'
        ? await readMcpForeshadowCandidate(owner, command.args) : await readMcpForeshadowResponse(owner, command.args)
      const isOriginal = 'original' in native
      const content = isOriginal ? native.original : JSON.stringify(native.candidate)
      const blob = new Blob([content], { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...native.summary, attachment: await this.attachments.add(blob,
        isOriginal ? 'storyforge-foreshadow-response.txt' : 'storyforge-foreshadow-candidate.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_foreshadow_candidate_decide') {
      return (await import('./foreshadow-suggestions')).decideMcpForeshadowSuggestion(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_foreshadow_abandon') {
      return (await import('./foreshadow-suggestions')).abandonMcpForeshadowSuggestion(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_cultivation_progress_generate') {
      const { generateMcpCultivationProgress } = await import('./cultivation-progress')
      return generateMcpCultivationProgress(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_cultivation_progress_remove') {
      const { removeMcpCultivationProgress } = await import('./cultivation-progress')
      return { state: 'committed', result: await removeMcpCultivationProgress(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_cultivation_progress_context') {
      const { saveMcpCultivationProgressContext } = await import('./cultivation-progress')
      const result = await saveMcpCultivationProgressContext(owner, this.auth, command.args, row.id)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_cultivation_progress_read' || command.name === 'storyforge_work_cultivation_progress_candidate_read' ||
      command.name === 'storyforge_work_cultivation_progress_response_read') {
      const native = await import('./cultivation-progress')
      let result: object
      let blob: Blob
      let name: string
      if (command.name === 'storyforge_work_cultivation_progress_read') {
        const { event, path } = await native.readMcpCultivationProgressRecord(owner, command.args)
        result = { eventId: command.args.eventId, expectedRevision: command.args.expectedRevision, path }
        blob = new Blob([JSON.stringify(event)], { type: 'application/json' })
        name = `storyforge-cultivation-progress-${event.id}.json`
      } else if (command.name === 'storyforge_work_cultivation_progress_candidate_read') {
        const { candidate, summary } = await native.readMcpCultivationProgressCandidate(owner, command.args)
        result = summary
        blob = new Blob([JSON.stringify(candidate)], { type: 'application/json' })
        name = 'storyforge-cultivation-progress-candidate.json'
      } else {
        const { original, summary } = await native.readMcpCultivationProgressResponse(owner, command.args)
        result = summary
        blob = new Blob([original], { type: 'text/plain;charset=utf-8' })
        name = 'storyforge-cultivation-progress-response.txt'
      }
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...result, attachment: await this.attachments.add(blob, name, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_cultivation_progress_decide') {
      return (await import('./cultivation-progress')).decideMcpCultivationProgress(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_cultivation_progress_abandon') {
      return (await import('./cultivation-progress')).abandonMcpCultivationProgress(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_world_structure_generation_start') {
      const { startMcpWorldGroupGeneration } = await import('./world-group-generation')
      return startMcpWorldGroupGeneration(this.auth, owner, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      }, this.cancellableRequests.get(row.id)?.controller.signal)
    }
    if (command.name === 'storyforge_world_structure_generation_read') {
      const { readMcpWorldGroupGenerationPart } = await import('./world-group-generation')
      const { summary, content, filename, mimeType, contentHash } = await readMcpWorldGroupGenerationPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: mimeType }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: summary.runId, contentHash, attachment } }
    }
    if (command.name === 'storyforge_world_structure_generation_change') {
      const { applyMcpWorldGroupGenerationDecision } = await import('./world-group-generation')
      return applyMcpWorldGroupGenerationDecision(this.auth, owner, command.args, row.id)
    }
    if (command.name === 'storyforge_world_structure_read') {
      const { row: original, path } = await (await import('./world-structure')).readMcpWorldStructureRecord(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(original)], { type: 'application/json' })
      return { state: 'completed', result: { kind: command.args.kind, itemId: original.id, expectedRevision: command.args.expectedRevision, path,
        attachment: await this.attachments.add(blob, `storyforge-world-${command.args.kind}-${original.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_world_map_recover') {
      if (!pending.worldMapRecovery) throw mcpUnavailable()
      const { executeMcpWorldMapRecovery } = await import('./world-map-recovery')
      return executeMcpWorldMapRecovery(owner, this.auth, command.args, pending.worldMapRecovery, row.id)
    }
    if (command.name === 'storyforge_world_map_manual_change') {
      if (!pending.worldMapManualApprovalHash) throw mcpUnavailable()
      const { applyMcpWorldMapManual } = await import('./world-map-manual')
      return { state: 'committed', result: await applyMcpWorldMapManual(owner, this.auth, command.args, row.id, pending.worldMapManualApprovalHash) }
    }
    if (command.name === 'storyforge_world_structure_change') {
      const { applyMcpWorldStructure } = await import('./world-structure')
      if (!pending.worldStructureApprovalHash) throw mcpUnavailable()
      const result = await applyMcpWorldStructure(owner, this.auth, command.args, row.id, pending.worldStructureApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_world_structure_select_group') {
      const { selectMcpWorldGroup } = await import('./world-structure')
      return { state: 'completed', result: await selectMcpWorldGroup(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_story_arc_generate') {
      const { generateMcpStoryArc } = await import('./story-arc-generation')
      return generateMcpStoryArc(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_story_arc_candidate_read') {
      const { readMcpStoryArcCandidate } = await import('./story-arc-generation')
      const { candidate } = await readMcpStoryArcCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const artifact = candidate.payload.creativeArtifact
      const review = artifact && { status: artifact.status, issueCodes: artifact.issues.map(issue => issue.code) }
      const blob = new Blob([JSON.stringify({ draft: candidate.draft, review })], { type: 'application/json' })
      return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash,
        attachment: await this.attachments.add(blob, 'storyforge-arc-candidate-' + command.args.runId + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_story_arc_response_read') {
      const { readMcpStoryArcResponse } = await import('./story-arc-generation')
      const { raw, responseHash, attempt } = await readMcpStoryArcResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: command.args.runId, responseHash, attempt,
        attachment: await this.attachments.add(blob, 'storyforge-arc-original-' + command.args.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_story_arc_candidate_revise') {
      const { reviseMcpStoryArcCandidate } = await import('./story-arc-generation')
      return { state: 'committed', result: await reviseMcpStoryArcCandidate(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_story_arc_candidate_decide') {
      const { decideMcpStoryArcCandidate } = await import('./story-arc-generation')
      return decideMcpStoryArcCandidate(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_location_read') {
      const { readMcpLocation } = await import('./locations')
      const { row: location } = await readMcpLocation(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(location)], { type: 'application/json' })
      return { state: 'completed', result: { locationId: location.id, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(blob, 'storyforge-location-' + location.id + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_location_write') {
      const { writeMcpLocation } = await import('./locations')
      if (!pending.locationApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await writeMcpLocation(owner, this.auth, command.args, row.id, pending.locationApprovalHash) }
    }
    if (command.name === 'storyforge_geography_concept_generate') {
      const { generateMcpGeographyConcept } = await import('./geography-preview')
      return { state: 'candidate_ready', result: await generateMcpGeographyConcept(owner, this.auth, row.id,
        command.args.worldGroupId ?? null, command.args.expectedRevision, pending.model?.hash) }
    }
    if (command.name === 'storyforge_geography_concept_export') {
      const { readMcpGeographySvg } = await import('./geography-preview')
      const { file, sha256 } = await readMcpGeographySvg(owner, this.auth, command.args.worldGroupId ?? null, command.args.sha256)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { sha256, attachment: await this.attachments.add(file, 'storyforge-concept-map.svg', this.auth.signal, sha256) } }
    }
    if (command.name === 'storyforge_geography_image_prompt_export') {
      const { readMcpMapImagePrompt } = await import('./geography-preview')
      const { file } = await readMcpMapImagePrompt(owner, command.args.worldGroupId ?? null, command.args.expectedRevision)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { attachment: await this.attachments.add(file, 'storyforge-map-image-prompt.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_geography_read') {
      const { readMcpGeography } = await import('./geography')
      const { original } = await readMcpGeography(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const bytes = new Blob([JSON.stringify(original)], { type: 'application/json' })
      return { state: 'completed', result: { recordId: original.recordId, expectedRevision: command.args.expectedRevision,
        attachment: await this.attachments.add(bytes, `storyforge-geography-${original.recordId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_geography_change') {
      if (!pending.geographyChange) throw mcpUnavailable()
      const { writeMcpGeography } = await import('./geography')
      return { state: 'committed', result: await writeMcpGeography(owner, this.auth, pending.geographyChange, row.id) }
    }
    if (command.name === 'storyforge_codex_entry_read') {
      const { readMcpCodexEntry } = await import('./codex')
      const { entry, category, review } = await readMcpCodexEntry(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ entry, category })], { type: 'application/json' })
      return { state: 'completed', result: { entryId: entry.id, expectedRevision: command.args.expectedRevision, path: review.path,
        attachment: await this.attachments.add(blob, `storyforge-codex-entry-${entry.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_codex_entry_change') {
      if (!pending.codexApprovalHash) throw mcpUnavailable()
      const { writeMcpCodexEntry } = await import('./codex')
      return { state: 'committed', result: await writeMcpCodexEntry(owner, this.auth, command.args, row.id, pending.codexApprovalHash) }
    }
    if (command.name === 'storyforge_codex_category_read') {
      const { readMcpCodexCategory } = await import('./codex-categories')
      const { row: category, path } = await readMcpCodexCategory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(category)], { type: 'application/json' })
      return { state: 'completed', result: { categoryId: category.id, categoryRevision: command.args.expectedRevision, path,
        attachment: await this.attachments.add(blob, `storyforge-codex-category-${category.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_codex_category_change') {
      if (!pending.codexCategoryChange) throw mcpUnavailable()
      const { writeMcpCodexCategory } = await import('./codex-categories')
      return { state: 'committed', result: await writeMcpCodexCategory(owner, this.auth, command.args, pending.codexCategoryChange, row.id) }
    }
    if (command.name === 'storyforge_codex_production_start') {
      if (!pending.codexProduction) throw mcpUnavailable()
      const { startMcpCodexProduction } = await import('./codex-production')
      return startMcpCodexProduction(owner, this.auth, command.args, pending.codexProduction, pending.model, row, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_codex_production_read') {
      const { readMcpCodexProductionPart } = await import('./codex-production')
      const part = await readMcpCodexProductionPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { runId: command.args.runId, part: command.args.part,
        attachment: await this.attachments.add(new Blob([part.content], { type: part.type }), part.name, this.auth.signal) } }
    }
    if (command.name === 'storyforge_codex_production_control') {
      const { controlMcpCodexProduction } = await import('./codex-production')
      return controlMcpCodexProduction(owner, this.auth, command.args, row, pending.model)
    }
    if (command.name === 'storyforge_location_extraction_generate' || command.name === 'storyforge_location_extraction_resume') {
      const { runMcpLocationExtraction } = await import('./location-extraction')
      const result = await runMcpLocationExtraction(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_location_extraction_candidate_read') {
      const { readMcpExtractedLocations } = await import('./location-extraction')
      const { candidate, rows } = await readMcpExtractedLocations(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ candidateHash: candidate.candidateHash, locations: rows })], { type: 'application/json' })
      return { state: 'completed', result: { runId: command.args.runId, count: rows.length, candidateHash: candidate.candidateHash,
        attachment: await this.attachments.add(blob, 'storyforge-location-candidates-' + command.args.runId + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_location_extraction_response_read') {
      const { readMcpLocationResponse } = await import('./location-extraction')
      const { raw, callIndex } = await readMcpLocationResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([raw], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: command.args.runId, callIndex, responseHash: command.args.responseHash,
        attachment: await this.attachments.add(blob, 'storyforge-location-response-' + command.args.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_location_extraction_decide' || command.name === 'storyforge_location_extraction_end') {
      const { decideMcpLocationExtraction } = await import('./location-extraction')
      return decideMcpLocationExtraction(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_fact_read') {
      const { readMcpFact } = await import('./facts')
      const { fact, metadata } = await readMcpFact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(fact)], { type: 'application/json' })
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-fact-' + command.args.factId + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume') {
      const { extractMcpInventory } = await import('./inventory-extraction')
      return extractMcpInventory(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_inventory_adopt') return (await import('./inventory-extraction')).adoptMcpInventoryExtraction(owner, this.auth, command.args)
    if (command.name === 'storyforge_work_inventory_abandon') return (await import('./inventory-extraction')).abandonMcpInventoryExtraction(owner, this.auth, command.args)
    if (command.name === 'storyforge_work_inventory_candidate_read' || command.name === 'storyforge_work_inventory_response_read') {
      const { readMcpInventoryCandidate, readMcpInventoryResponse } = await import('./inventory-extraction')
      const native = command.name === 'storyforge_work_inventory_candidate_read'
        ? await readMcpInventoryCandidate(owner, command.args) : await readMcpInventoryResponse(owner, command.args)
      const isOriginal = 'original' in native
      const blob = new Blob([isOriginal ? native.original : JSON.stringify(native.candidate)],
        { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...native.summary, attachment: await this.attachments.add(blob,
        isOriginal ? 'storyforge-inventory-response.txt' : 'storyforge-inventory-candidate.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_inventory_read') {
      const { readMcpInventoryMovement } = await import('./inventory')
      const { row: movement, meta } = await readMcpInventoryMovement(owner, command.args)
      const blob = new Blob([JSON.stringify(movement)], { type: 'application/json' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...meta, attachment: await this.attachments.add(blob,
        `storyforge-item-movement-${movement.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_impact_read') {
      const { previewMcpChapterImpact } = await import('./chapter-impact')
      const { graph, plan, reviews, summary } = await previewMcpChapterImpact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ graph, plan, reviews })], { type: 'application/json' })
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(blob,
        `storyforge-chapter-${command.args.chapterId}-impact.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_impact_review') {
      const { recordMcpImpactReview } = await import('./chapter-impact')
      const result = await recordMcpImpactReview(owner, this.auth, command.args, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_work_impact_handoff_start') {
      const { startMcpImpactHandoff } = await import('./impact-handoff')
      return startMcpImpactHandoff(owner, this.auth, command.args, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_impact_handoff_complete') {
      return (await import('./impact-handoff')).completeMcpImpactHandoff(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_impact_handoff_plan_read') {
      const { summary, output } = await (await import('./impact-handoff')).readMcpImpactHandoffPlan(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([JSON.stringify(output)], { type: 'application/json' }),
        'storyforge-impact-post-correction-plan.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_impact_stale_apply') {
      const { applyMcpImpactStale } = await import('./chapter-impact')
      return { state: 'committed', result: await applyMcpImpactStale(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_impact_patch_create') {
      const { createMcpImpactPatch } = await import('./impact-patch')
      const result = await createMcpImpactPatch(owner, this.auth, command.args, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_work_impact_patch_candidate_read') {
      const { previewMcpImpactPatch } = await import('./impact-patch')
      const { candidate, summary } = await previewMcpImpactPatch(owner, command.args, 'read')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([JSON.stringify(candidate)], { type: 'application/json' }),
        `storyforge-impact-patch-${command.args.runId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_impact_patch_decide') return (await import('./impact-patch')).decideMcpImpactPatch(owner, this.auth, command.args)
    if (command.name === 'storyforge_work_impact_rebuild_start' || command.name === 'storyforge_work_impact_rebuild_resume') {
      const { executeMcpImpactRebuild } = await import('./impact-rebuild')
      return executeMcpImpactRebuild(owner, this.auth, command.args, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_chapter_organization_start') {
      const { startMcpChapterOrganization } = await import('./chapter-organization')
      return startMcpChapterOrganization(this.auth, owner, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      }, this.cancellableRequests.get(row.id)?.controller.signal)
    }
    if (command.name === 'storyforge_work_chapter_organization_read') {
      const { readMcpChapterOrganizationAttachment } = await import('./chapter-organization')
      const read = async () => {
        const source = await readMcpChapterOrganizationAttachment(await readAuthorizedWorkspace(this.auth), command.args)
        if (source.contentHash !== pending.chapterOrganizationReadHash) throw new McpActionError('conflict', 'The native organization result changed during author review.')
        return source
      }
      const { content, mimeType, filename, summary } = await read()
      const blob = new Blob([content], { type: mimeType })
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, undefined, async () => { await read() })
      return { state: 'completed', result: { chapterId: summary.chapterId, runId: summary.runId, attachment } }
    }
    if (command.name === 'storyforge_work_chapter_organization_adopt') {
      if (!pending.chapterOrganizationAdoptionHash) throw mcpUnavailable()
      const { adoptMcpChapterOrganization } = await import('./chapter-organization-adoption')
      return adoptMcpChapterOrganization(owner, this.auth, command.args, row.id, pending.chapterOrganizationAdoptionHash)
    }
    if (command.name === 'storyforge_work_consistency_start') {
      const { startMcpConsistencyAudit } = await import('./consistency-audit')
      return startMcpConsistencyAudit(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_consistency_read') {
      const { readMcpConsistencyAuditAttachment } = await import('./consistency-audit')
      const { content, type, filename } = await readMcpConsistencyAuditAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { chapterId: command.args.chapterId, runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_consistency_resume') {
      const { resumeMcpConsistencyAudit } = await import('./consistency-audit')
      return resumeMcpConsistencyAudit(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise') {
      const native = await import('./quality-review')
      const onRunPrepared = async (nativeRunId: number) => {
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      }
      return command.name === 'storyforge_work_quality_start'
        ? native.startMcpQualityReview(owner, this.auth, command.args, pending.model, onRunPrepared)
        : native.startMcpQualityRevision(owner, this.auth, command.args, pending.model, pending.qualityRecheckModel, pending.qualityReview?.contentHash, onRunPrepared)
    }
    if (command.name === 'storyforge_work_quality_read') {
      const { readMcpQualityAttachment } = await import('./quality-review')
      const { content, type, filename } = await readMcpQualityAttachment(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type }), filename, this.auth.signal)
      return { state: 'completed', result: { chapterId: command.args.chapterId, runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_quality_decide') {
      const { decideMcpQualityRevision } = await import('./quality-review')
      return decideMcpQualityRevision(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_quality_abandon') {
      const { abandonMcpQualityRevision } = await import('./quality-review')
      return abandonMcpQualityRevision(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_inspiration_fragment_change') {
      const { changeMcpInspirationFragment } = await import('./inspiration')
      return { state: 'committed', result: await changeMcpInspirationFragment(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_inspiration_read' || command.name === 'storyforge_work_inspiration_run_read') {
      const native = await import('./inspiration')
      const artifact = command.name === 'storyforge_work_inspiration_read'
        ? await native.readMcpInspirationItem(owner, command.args.item) : await native.readMcpInspirationRunArtifact(owner, command.args)
      if ('previewHash' in artifact && artifact.previewHash !== pending.inspirationApprovalHash) throw new McpActionError('conflict', 'The exact inspiration attachment changed. Review the new source.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([artifact.content], { type: artifact.type }), artifact.filename, this.auth.signal)
      return { state: 'completed', result: { attachment } }
    }
    if (command.name === 'storyforge_work_inspiration_version_export') {
      const { exportMcpInspirationVersion } = await import('./inspiration')
      const original = await exportMcpInspirationVersion(owner, command.args)
      if (original.previewHash !== pending.inspirationApprovalHash) throw new McpActionError('conflict', 'The native inspiration export changed. Review the new file.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([original.content], { type: original.type }), original.filename, this.auth.signal)
      return { state: 'completed', result: { attachment } }
    }
    if (command.name === 'storyforge_work_inspiration_version_apply') {
      const { applyMcpInspirationVersion } = await import('./inspiration-adoption')
      const result = await applyMcpInspirationVersion(owner, this.auth, command.args, row.id, pending.inspirationApprovalHash)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_work_inspiration_prompt_read') {
      const { readMcpInspirationPrompt } = await import('./inspiration-prompt')
      const { content } = await readMcpInspirationPrompt(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: 'application/json' }), 'storyforge-inspiration-prompt.json', this.auth.signal)
      return { state: 'completed', result: { attachment } }
    }
    if (command.name === 'storyforge_work_inspiration_prompt_change') {
      const { changeMcpInspirationPrompt } = await import('./inspiration-prompt')
      return { state: 'committed', result: await changeMcpInspirationPrompt(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_inspiration_prompt_draft_change') {
      const { changeMcpInspirationPromptDraft } = await import('./inspiration-prompt')
      return { state: 'committed', result: await changeMcpInspirationPromptDraft(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_inspiration_start') {
      const { startMcpInspiration } = await import('./inspiration')
      return startMcpInspiration(owner, this.auth, command.args, pending.inspirationApprovalHash, pending.model, async nativeRunId => {
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_inspiration_run_change') {
      const { decideMcpInspirationCandidate } = await import('./inspiration')
      return decideMcpInspirationCandidate(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_creative_rules_read') {
      const { prepareMcpCreativeRulesRead } = await import('./creative-rules')
      const result = await prepareMcpCreativeRulesRead(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([result.content], { type: 'application/json' }), 'storyforge-creative-rules.json', this.auth.signal)
      return { state: 'completed', result: { recordId: result.review.recordId, attachment } }
    }
    if (command.name === 'storyforge_work_creative_rules_write') {
      const { writeMcpCreativeRules } = await import('./creative-rules')
      return { state: 'committed', result: await writeMcpCreativeRules(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_creative_rules_run_start') {
      const { startMcpCreativeRulesRun } = await import('./creative-rules-run')
      return startMcpCreativeRulesRun(owner, this.auth, command.args, pending.creativeRulesApprovalHash, pending.model, async nativeRunId => {
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_creative_rules_run_read') {
      const { readMcpCreativeRulesRunArtifact } = await import('./creative-rules-run')
      const result = await readMcpCreativeRulesRunArtifact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([result.content], { type: result.type }), result.filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_creative_rules_run_change') {
      const { decideMcpCreativeRulesRun } = await import('./creative-rules-run')
      return decideMcpCreativeRulesRun(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_impact_regeneration_start') {
      const { startMcpImpactRegeneration } = await import('./impact-regeneration')
      return startMcpImpactRegeneration(owner, this.auth, command.args, pending.model, async nativeRunId => {
        if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_impact_regeneration_read') {
      const { prepareMcpImpactRegenerationRead } = await import('./impact-regeneration')
      const { content, mimeType } = await prepareMcpImpactRegenerationRead(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const part = command.args.part.kind
      const attachment = await this.attachments.add(new Blob([content], { type: mimeType }),
        `storyforge-impact-rebuild-${command.args.runId}-${part}.${part === 'response' ? 'txt' : 'json'}`, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, part, attachment } }
    }
    if (command.name === 'storyforge_work_impact_regeneration_decide') {
      const { decideMcpImpactRegeneration } = await import('./impact-regeneration')
      return decideMcpImpactRegeneration(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_memory_read') {
      const { previewMcpChapterMemory } = await import('./chapter-memory')
      const { summary, artifact } = await previewMcpChapterMemory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([JSON.stringify(artifact)], { type: 'application/json' }),
        `storyforge-chapter-${command.args.chapterId}-memory.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_memory_review') {
      const { saveMcpChapterReconciliation } = await import('./chapter-memory')
      const result = await saveMcpChapterReconciliation(owner, this.auth, command.args, row.id)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_memory_foreshadow') {
      const { saveMcpChapterReconciliationForeshadow } = await import('./chapter-memory')
      const result = await saveMcpChapterReconciliationForeshadow(owner, this.auth, command.args, row.id, pending.chapterMemoryForeshadowHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_memory_generate') {
      const { generateMcpChapterMemory } = await import('./chapter-memory-generation')
      return generateMcpChapterMemory(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_style_start') {
      const { startMcpStyle } = await import('./style-learning')
      const result = await startMcpStyle(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_work_style_read') {
      const { readMcpStyleArtifact } = await import('./style-learning')
      const { content, mimeType, filename } = await readMcpStyleArtifact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: mimeType }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_work_style_control') {
      const { decideMcpStyle } = await import('./style-learning')
      return { state: command.args.decision.kind === 'adopt' ? 'committed' : 'completed',
        result: await decideMcpStyle(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_work_style_profile_read') {
      const { readMcpStyleProfile } = await import('./style-profile')
      const { content, filename } = await readMcpStyleProfile(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: 'application/json' }), filename, this.auth.signal)
      return { state: 'completed', result: { attachment } }
    }
    if (command.name === 'storyforge_work_style_profile_change') {
      const { changeMcpStyleProfile } = await import('./style-profile')
      return { state: 'committed', result: await changeMcpStyleProfile(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_document_reference_analysis_read') {
      const { discloseMcpReferenceAnalysis } = await import('./reference-analysis')
      const blob = await discloseMcpReferenceAnalysis(owner, this.auth, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, `reference-analysis-${command.args.runId}.json`, this.auth.signal)
      return { state: 'completed', result: { referenceId: command.args.referenceId, runId: command.args.runId, attachment } }
    }
    if (command.name === 'storyforge_document_reference_derived_start') {
      const { startMcpReferenceDerived } = await import('./reference-derived')
      const result = await startMcpReferenceDerived(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_document_reference_derived_read') {
      const { readMcpReferenceDerivedArtifact } = await import('./reference-derived')
      const { content, digest, filename, mimeType } = await readMcpReferenceDerivedArtifact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: mimeType }), filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, digest, attachment } }
    }
    if (command.name === 'storyforge_document_reference_derived_decide') {
      const { decideMcpReferenceDerived } = await import('./reference-derived')
      const result = await decideMcpReferenceDerived(owner, this.auth, command.args, row.id)
      return { state: command.args.decision.kind === 'adopt' ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_document_reference_analysis_activate') {
      const { commitMcpReferenceActivation } = await import('./reference-analysis')
      return { state: 'committed', result: await commitMcpReferenceActivation(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_document_reference_read') {
      const { readMcpReferenceRecord } = await import('./reference-records')
      const { value, valueHash } = await readMcpReferenceRecord(owner, command.args)
      if (valueHash !== pending.referenceRecordReviewHash) throw new McpActionError('conflict', 'The bookshelf record changed during review.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { referenceId: value.referenceId, updatedAt: value.updatedAt, valueHash,
        attachment: await this.attachments.add(blob, `reference-${value.referenceId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_document_reference_imported_read') {
      const { readMcpImportedReferenceRecord } = await import('./reference-records')
      const readReviewed = async () => {
        const record = await readMcpImportedReferenceRecord(await readAuthorizedWorkspace(this.auth), command.args)
        if (record.valueHash !== pending.referenceRecordReviewHash) {
          throw new McpActionError('conflict', 'The imported reference content changed during author review.')
        }
        return record
      }
      const { sections, value, valueHash } = await readReviewed()
      const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { referenceId: value.referenceId, updatedAt: value.updatedAt, sections, valueHash,
        attachment: await this.attachments.add(blob, `reference-${value.referenceId}-imported.json`, this.auth.signal,
          undefined, async () => { await readReviewed() }) } }
    }
    if (command.name === 'storyforge_document_reference_edit') {
      const { editMcpReferenceRecord } = await import('./reference-records')
      if (!pending.referenceRecordReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await editMcpReferenceRecord(owner, this.auth, command.args, row.id, pending.referenceRecordReviewHash) }
    }
    if (command.name === 'storyforge_document_reference_remove' || command.name === 'storyforge_document_reference_analysis_discard') {
      const { removeMcpReferenceRecord } = await import('./reference-records')
      if (!pending.referenceRecordReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await removeMcpReferenceRecord(owner, this.auth, command.args, row.id, pending.referenceRecordReviewHash) }
    }
    if (command.name === 'storyforge_document_reference_analysis_prepare') {
      if (file?.kind !== 'reference-source') throw mcpUnavailable()
      const { saveMcpReferenceSource } = await import('./reference-analysis')
      return { state: 'committed', result: await saveMcpReferenceSource(owner, this.auth, command.args, file, row.id) }
    }
    if (command.name === 'storyforge_document_reference_analysis_resume') {
      const { resumeMcpReferenceAnalysis } = await import('./reference-analysis')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal) throw new Error('The bookshelf request lost its cancellation control.')
      const result = await resumeMcpReferenceAnalysis(owner, this.auth, command.args, pending.model, signal)
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeReferenceAnalysisResult: result } })
      if (!saved) throw new Error('The native bookshelf result could not be recorded.')
      return result
    }
    if (command.name === 'storyforge_work_style_calibration_start') {
      const session = await this.calibrationSession()
      return { state: 'candidate_ready', result: await session.start(owner, this.auth, command.args, row.id, pending.model) }
    }
    if (command.name === 'storyforge_work_style_calibration_read') {
      const { text, filename } = (await this.calibrationSession()).readArtifact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }), filename, this.auth.signal)
      return { state: 'completed', result: { attachment } }
    }
    if (command.name === 'storyforge_work_style_calibration_save') {
      const session = await this.calibrationSession()
      return { state: 'committed', result: await session.save(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_memory_candidate_read' || command.name === 'storyforge_work_memory_response_read') {
      const native = await import('./chapter-memory-generation')
      if (command.name === 'storyforge_work_memory_candidate_read') {
        const { candidate, summary } = await native.previewMcpChapterMemoryCandidate(owner, command.args, 'candidate')
        await readAuthorizedWorkspace(this.auth)
        return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([JSON.stringify(candidate)], { type: 'application/json' }),
          `storyforge-chapter-memory-candidate-${command.args.runId}.json`, this.auth.signal) } }
      }
      const { original, summary } = await native.readMcpChapterMemoryResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([original], { type: 'text/plain;charset=utf-8' }),
        `storyforge-chapter-memory-response-${command.args.runId}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_memory_decide' || command.name === 'storyforge_work_memory_abandon')
      return (await import('./chapter-memory-generation')).decideMcpChapterMemory(owner, this.auth, command.args)
    if (command.name === 'storyforge_scene_verify_generate') {
      const { runMcpSceneVerification } = await import('./scene-verification')
      return runMcpSceneVerification(owner, this.auth, command.args, row.id, pending.model)
    }
    if (command.name === 'storyforge_scene_verify_stop') return (await import('./scene-verification')).stopMcpSceneVerification(owner, this.auth, command.args)
    if (command.name === 'storyforge_scene_verify_report_read') {
      const { readMcpSceneReport } = await import('./scene-verification')
      const { report, summary } = await readMcpSceneReport(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([report], { type: 'text/markdown;charset=utf-8' }),
        'storyforge-scene-research.md', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_emotion_generate') {
      const { generateMcpEmotionBeats } = await import('./emotion-beat-generation')
      return generateMcpEmotionBeats(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_emotion_decide') return (await import('./emotion-beat-generation')).decideMcpEmotionCandidate(owner, this.auth, command.args, row.id)
    if (command.name === 'storyforge_work_emotion_abandon') return (await import('./emotion-beat-generation')).abandonMcpEmotionRun(owner, this.auth, command.args, row.id)
    if (command.name === 'storyforge_work_emotion_candidate_read' || command.name === 'storyforge_work_emotion_response_read') {
      const { readMcpEmotionCandidate, readMcpEmotionResponse } = await import('./emotion-beat-generation')
      const native = command.name === 'storyforge_work_emotion_candidate_read'
        ? await readMcpEmotionCandidate(owner, command.args) : await readMcpEmotionResponse(owner, command.args)
      const isOriginal = 'original' in native
      const blob = new Blob([isOriginal ? native.original : JSON.stringify(native.candidate)],
        { type: isOriginal ? 'text/plain;charset=utf-8' : 'application/json' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...native.summary, attachment: await this.attachments.add(blob,
        isOriginal ? 'storyforge-emotion-beat-response.txt' : 'storyforge-emotion-beat-candidate.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_emotion_read') {
      const { readMcpEmotionBeat } = await import('./emotion-beats')
      const { card, summary } = await readMcpEmotionBeat(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([JSON.stringify(card)], { type: 'application/json' }),
        `storyforge-emotion-beat-${card.id}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_emotion_write') {
      const { writeMcpEmotionBeat } = await import('./emotion-beats')
      const result = await writeMcpEmotionBeat(owner, this.auth, command.args, row.id)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_state_read') {
      const { readMcpStateCard } = await import('./state-cards')
      const original = await readMcpStateCard(owner, command.args)
      const fieldFile = command.args.view === 'fields-original'
      const blob = new Blob([fieldFile ? original.original : JSON.stringify(original.row)], { type: 'application/json;charset=utf-8' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...original.meta, attachment: await this.attachments.add(blob,
        fieldFile ? `state-card-original-${command.args.cardId}.json` : `storyforge-state-card-${command.args.cardId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_state_export') {
      const { exportMcpStateCards } = await import('./state-cards')
      const { summary, text, filename } = await exportMcpStateCards(owner, command.args.expectedRevision)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...summary, attachment: await this.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
        filename, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_state_write') {
      const { writeMcpStateCard } = await import('./state-cards')
      if (!pending.stateCardApprovalHash) throw mcpUnavailable()
      const result = await writeMcpStateCard(owner, this.auth, command.args, row.id, pending.stateCardApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_inventory_write') {
      const { writeMcpInventory } = await import('./inventory')
      if (!pending.inventoryApprovalHash) throw mcpUnavailable()
      const result = await writeMcpInventory(owner, this.auth, command.args, row.id, pending.inventoryApprovalHash)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_work_knowledge_create' || command.name === 'storyforge_work_knowledge_decide') {
      const { writeMcpKnowledge } = await import('./knowledge')
      if (!pending.knowledgeApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await writeMcpKnowledge(owner, this.auth, command.args, row.id, pending.knowledgeApprovalHash) }
    }
    if (command.name === 'storyforge_work_knowledge_read' || command.name === 'storyforge_work_knowledge_projection_read') {
      const { readMcpKnowledge, projectMcpChapterKnowledge } = await import('./knowledge')
      const original = command.name === 'storyforge_work_knowledge_read'
        ? await readMcpKnowledge(owner, command.args)
        : await projectMcpChapterKnowledge(owner, command.args, command.args.expectedRevision)
      const event = 'event' in original
      const blob = new Blob([JSON.stringify(event ? original.event : original.value)], { type: 'application/json' })
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...event ? original.meta : original.summary,
        attachment: await this.attachments.add(blob, event ? 'storyforge-knowledge-event.json' : 'storyforge-chapter-knowledge.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_fact_decide') {
      const { decideMcpFact } = await import('./facts')
      if (!pending.factApprovalHash) throw mcpUnavailable()
      return decideMcpFact(owner, this.auth, command.args, row.id, pending.factApprovalHash)
    }
    if (command.name === 'storyforge_work_chapter_after_candidate_adopt') {
      const { adoptMcpChapterAfter } = await import('./chapter-after')
      return adoptMcpChapterAfter(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_chapter_after_response_read') {
      const { readMcpChapterAfterResponse } = await import('./chapter-after')
      const { original, attempt, stepId } = await readMcpChapterAfterResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([original], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { chapterId: command.args.chapterId, runId: command.args.childRunId,
        responseHash: command.args.responseHash, attempt, stepId,
        attachment: await this.attachments.add(blob, 'storyforge-chapter-after-original-' + command.args.childRunId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_chapter_after_candidate_read') {
      const { readMcpChapterAfterCandidate } = await import('./chapter-after')
      const { candidate } = await readMcpChapterAfterCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(candidate)], { type: 'application/json' })
      return { state: 'completed', result: { chapterId: candidate.chapterId, runId: command.args.childRunId, candidateHash: command.args.candidateHash,
        attachment: await this.attachments.add(blob, 'storyforge-chapter-organization-' + command.args.childRunId + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_chapter_after_settings_change') {
      const { commitMcpChapterAfterSettings } = await import('./chapter-after-settings')
      return { state: 'committed', result: await commitMcpChapterAfterSettings(this.auth, owner, command.args, row) }
    }
    if (command.name === 'storyforge_work_chapter_after_skip') {
      const { skipMcpChapterAfter } = await import('./chapter-after')
      return skipMcpChapterAfter(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_chapter_after_run') {
      const { runMcpChapterAfter } = await import('./chapter-after')
      if (!pending.chapterAfterApprovalHash) throw mcpUnavailable()
      if (this.chapterAfterActive) throw new McpActionError('conflict', 'This authorized window already has an active after-chapter task.')
      this.chapterAfterActive = true
      try {
        return await runMcpChapterAfter(owner, this.auth, command.args, pending.chapterAfterApprovalHash, async nativeRunId => {
          const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
          if (!saved) throw mcpUnavailable()
        })
      } finally { this.chapterAfterActive = false }
    }
    if (command.name === 'storyforge_work_prose_selection_start') {
      if (!pending.selectionEditApprovalHash) throw mcpUnavailable()
      const { startMcpSelectionEdit } = await import('./selection-edit')
      return startMcpSelectionEdit(owner, this.auth, command.args, pending.selectionEditApprovalHash, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_work_prose_selection_read') {
      const { readMcpSelectionPart } = await import('./selection-edit')
      const { content } = await readMcpSelectionPart(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: command.args.runId, part: command.args.part.kind,
        attachment: await this.attachments.add(blob, `storyforge-selection-${command.args.runId}-${command.args.part.kind}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_prose_selection_change') {
      const { changeMcpSelectionEdit } = await import('./selection-edit')
      return changeMcpSelectionEdit(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_work_prose_generate') {
      if (!pending.proseApprovalHash) throw mcpUnavailable()
      const { generateMcpProse } = await import('./prose')
      const approvalHash = pending.proseApprovalHash
      return this.withProseStream(stream => generateMcpProse(owner, this.auth, command.args, approvalHash, pending.model, stream, async nativeRunId => {
        const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!updated) throw mcpUnavailable()
      }))
    }
    if (command.name === 'storyforge_work_prose_task_stop') {
      const { stopMcpProse } = await import('./prose')
      return { state: 'completed', result: await stopMcpProse(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_work_prose_task_end') {
      const { endMcpProse } = await import('./prose')
      return { state: 'cancelled', result: await endMcpProse(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_prose_task_resume') {
      const { resumeMcpProse } = await import('./prose')
      return this.withProseStream(stream => resumeMcpProse(owner, this.auth, command.args, pending.model, stream))
    }
    if (command.name === 'storyforge_work_prose_candidate_read') {
      const { requireMcpProseCandidate } = await import('./prose')
      const { candidate } = await requireMcpProseCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([candidate.outputText], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { chapterId: candidate.chapterId, runId: candidate.durable.runId,
        candidateHash: candidate.durable.candidateHash, disposition: candidate.taskLengthV2?.disposition,
        attachment: await this.attachments.add(blob, 'storyforge-chapter-candidate-' + candidate.durable.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_prose_response_read') {
      const { readMcpProseResponse } = await import('./prose')
      const { text, ...metadata } = await readMcpProseResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([text], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-chapter-original-' + metadata.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_work_prose_candidate_revise') {
      const { reviseMcpProse } = await import('./prose')
      return { state: 'candidate_ready', result: await reviseMcpProse(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_work_prose_candidate_decide') {
      return (await import('./prose')).decideMcpProse(owner, this.auth, command.args, row.id, pending.proseAfterReviewHash)
    }
    if (command.name === 'storyforge_comic_media_generate') {
      const review = pending.comicImageReview
      if (!review || row.nativeComicImageRequest?.hash !== review.requestHash) throw mcpUnavailable()
      const { generateMcpComicImages } = await import('./comic-media')
      return { state: 'candidate_ready', result: await generateMcpComicImages(owner, this.auth, command.args, row.id, review.requestHash, review.modelHash) }
    }
    if (command.name === 'storyforge_comic_media_upload') {
      if (file?.kind !== 'comic-media') throw mcpUnavailable()
      const { uploadMcpComicMedia } = await import('./comic-media')
      return { state: 'committed', result: await uploadMcpComicMedia(owner, this.auth, row.id, command.args, file) }
    }
    if (command.name === 'storyforge_comic_media_read') {
      const { readMcpComicMedia } = await import('./comic-media')
      const { metadata, blob, fileName } = await readMcpComicMedia(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...metadata, attachment: await this.attachments.add(blob, fileName, this.auth.signal, metadata.contentHash) } }
    }
    if (command.name === 'storyforge_comic_media_select') {
      const { selectMcpComicMedia } = await import('./comic-media')
      return { state: 'committed', result: await selectMcpComicMedia(owner, this.auth, row.id, command.args) }
    }
    if (command.name === 'storyforge_comic_media_remove') {
      const { removeMcpComicMedia } = await import('./comic-media')
      if (!pending.comicMediaRemovalReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await removeMcpComicMedia(owner, this.auth, row.id, command.args, pending.comicMediaRemovalReviewHash) }
    }
    if (command.name === 'storyforge_comic_quality_read') {
      const { prepareMcpComicQualityRead } = await import('./comic')
      const { root, report, reviewHash } = await prepareMcpComicQualityRead(owner, command.args)
      if (reviewHash !== pending.comicQualityReviewHash) throw new McpActionError('conflict', 'The native quality report changed during author review.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { adaptationRevision: root.revision, pageCount: report.pageCount, issueCount: report.issues.length,
        canStoryboardRelease: report.canStoryboardRelease, canVisualRelease: report.canVisualRelease,
        attachment: await this.attachments.add(blob, `comic-quality-r${root.revision}.json`, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_comic_draft_export') {
      if (!pending.comicDraftExportHash) throw mcpUnavailable()
      const { exportMcpComicDraft } = await import('./comic-draft-export')
      const { blob, summary, assertCurrent } = await exportMcpComicDraft(this.auth, command.args, pending.comicDraftExportHash)
      const attachment = await this.attachments.add(blob, summary.filename, this.auth.signal, undefined, assertCurrent)
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_comic_visual_subject_change') {
      const { changeMcpComicVisualSubject } = await import('./comic-subjects')
      if (!pending.comicSubjectReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await changeMcpComicVisualSubject(owner, this.auth, command.args, pending.comicSubjectReviewHash, row.id) }
    }
    if (command.name === 'storyforge_comic_visual_subject_read') {
      const { prepareMcpComicVisualSubjectRead } = await import('./comic-subjects')
      const { evidence, reviewHash } = await prepareMcpComicVisualSubjectRead(owner, command.args)
      if (reviewHash !== pending.comicSubjectReviewHash) throw new McpActionError('conflict', 'The native visual subjects or their source choices changed during author review.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
      const { adaptationRevision, manifestHash, subjects, selected } = evidence
      return { state: 'completed', result: { adaptationRevision, manifestHash, subjectCount: subjects.length, subjectId: selected?.id,
        attachment: await this.attachments.add(blob, 'comic-visual-subjects.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_comic_start') {
      const { startMcpComic } = await import('./comic')
      return { state: 'committed', result: await startMcpComic(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_comic_release_publish') {
      const { publishMcpComic } = await import('./comic')
      return { state: 'committed', result: await publishMcpComic(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_comic_generate') {
      const { generateMcpComic } = await import('./comic')
      if (!pending.comicReviewHash) throw mcpUnavailable()
      const result = await generateMcpComic(owner, this.auth, command.args, pending.comicReviewHash, pending.model, async nativeRunId => {
        const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!started) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_comic_task_stop_waiting') {
      const { stopMcpComicTask } = await import('./comic')
      return { state: 'completed', result: await stopMcpComicTask(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_comic_task_recover') {
      const { restoreMcpComicCandidate } = await import('./comic')
      return { state: 'candidate_ready', result: await restoreMcpComicCandidate(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_comic_candidate_read') {
      const { prepareMcpComicCandidateRead } = await import('./comic')
      const { metadata, candidate, authorPayload, workingDraft, reviewHash } = await prepareMcpComicCandidateRead(owner, command.args)
      if (reviewHash !== pending.comicReviewHash) throw new McpActionError('conflict', 'The native comic candidate or working draft changed during disclosure.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ candidate, authorPayload, ...(command.args.includeWorkingDraft && { workingDraft }) })], { type: 'application/json' })
      return { state: 'completed', result: { ...metadata,
        ...(workingDraft && { workingDraftHash: workingDraft.draftHash }),
        attachment: await this.attachments.add(blob, 'storyforge-comic-candidate-' + metadata.runId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_comic_response_read') {
      const { readMcpComicResponse } = await import('./comic')
      const { content, ...metadata } = await readMcpComicResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-comic-model-response-' + metadata.runId + '.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_comic_candidate_decide') {
      if (!pending.comicReviewHash) throw mcpUnavailable()
      return (await import('./comic')).decideMcpComic(owner, this.auth, command.args, row.id, visualInspectionConfirmed, pending.comicReviewHash)
    }
    if (command.name === 'storyforge_motion_generate') {
      const { generateMcpMotion } = await import('./motion')
      if (!pending.motionReviewHash) throw mcpUnavailable()
      const result = await generateMcpMotion(owner, this.auth, command.args, pending.motionReviewHash, pending.model, async nativeRunId => {
        const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!started) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_motion_task_stop_waiting') {
      const { stopMcpMotionTask } = await import('./motion')
      return { state: 'completed', result: await stopMcpMotionTask(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_motion_task_recover') {
      const { restoreMcpMotionCandidate } = await import('./motion')
      return { state: 'candidate_ready', result: await restoreMcpMotionCandidate(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_motion_candidate_read') {
      const { prepareMcpMotionCandidateRead } = await import('./motion')
      const { metadata, candidate, authorPayload, workingDraft, reviewHash } = await prepareMcpMotionCandidateRead(owner, command.args)
      if (reviewHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', 'The native motion-drama candidate or draft changed during disclosure approval.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ candidate, authorPayload, ...(command.args.includeWorkingDraft && { workingDraft }) })], { type: 'application/json' })
      return { state: 'completed', result: { ...metadata,
        ...(workingDraft && { workingDraftHash: workingDraft.draftHash }),
        attachment: await this.attachments.add(blob, 'storyforge-motion-candidate-' + metadata.runId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_motion_response_read') {
      const { readMcpMotionResponse } = await import('./motion')
      const { content, ...metadata } = await readMcpMotionResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-motion-model-response-' + metadata.runId + '.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_motion_candidate_decide') {
      if (!pending.motionNativeReviewHash) throw mcpUnavailable()
      return (await import('./motion')).decideMcpMotion(owner, this.auth, command.args, row.id, pending.motionNativeReviewHash)
    }
    if (command.name === 'storyforge_motion_prompt_pack_compile') {
      const { compileMcpMotionPack } = await import('./motion')
      if (!pending.motionNativeReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await compileMcpMotionPack(owner, this.auth, command.args, row.id, pending.motionNativeReviewHash) }
    }
    if (command.name === 'storyforge_motion_prompt_pack_read') {
      const { readMcpMotionPack } = await import('./motion')
      const { metadata, content } = await readMcpMotionPack(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: 'application/json' })
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-motion-pack-' + metadata.packId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_motion_release_publish') {
      const { publishMcpMotion } = await import('./motion')
      return { state: 'committed', result: await publishMcpMotion(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_motion_manual_save') {
      const { saveMcpMotionManualStage } = await import('./motion-manual')
      if (!pending.motionNativeReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpMotionManualStage(owner, this.auth, command.args, pending.motionNativeReviewHash, row.id) }
    }
    if (command.name === 'storyforge_motion_manual_read') {
      const { prepareMcpMotionManualReview } = await import('./motion-manual')
      const { result, reviewHash } = await prepareMcpMotionManualReview(owner, command.args)
      if (reviewHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', 'The native motion-drama stage changed during author review.')
      await readAuthorizedWorkspace(this.auth)
      const { editable: _editable, authorDraft: _draft, records, ...summary } = result
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { ...summary, recordCount: records.length,
        attachment: await this.attachments.add(blob, `motion-${result.stage}-episode-${result.episodeNumber}-r${result.productionRevision}.json`, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_motion_media_upload' || command.name === 'storyforge_motion_media_select' || command.name === 'storyforge_motion_material_remove') {
      const { changeMcpMotionMedia } = await import('./motion-media')
      if (!pending.motionNativeReviewHash) throw mcpUnavailable()
      const change = command.name === 'storyforge_motion_media_upload' ? { action: 'upload', args: command.args } as const
        : command.name === 'storyforge_motion_media_select' ? { action: 'select', args: command.args } as const
          : { action: 'remove', args: command.args } as const
      return { state: 'committed', result: await changeMcpMotionMedia(owner, this.auth, change, row.id, pending.motionNativeReviewHash,
        file?.kind === 'motion-media' ? file : undefined) }
    }
    if (command.name === 'storyforge_motion_media_read') {
      const { readMcpMotionMedia } = await import('./motion-media')
      const { blob, fileName, metadata } = await readMcpMotionMedia(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...metadata, attachment: await this.attachments.add(blob, fileName, this.auth.signal) } }
    }
    if (command.name === 'storyforge_motion_quality_report') {
      const { readMcpMotionQuality } = await import('./motion-review')
      const result = await readMcpMotionQuality(owner, command.args)
      if (result.reportHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', 'The native motion-drama quality report changed during approval.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { reportHash: result.reportHash, episodeNumber: result.report.episodeNumber,
        attachment: await this.attachments.add(blob, `motion-quality-episode-${result.report.episodeNumber}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_motion_review_decide') {
      const { decideMcpMotionReview } = await import('./motion-review')
      if (!pending.motionNativeReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await decideMcpMotionReview(owner, this.auth, command.args, row.id, pending.motionNativeReviewHash) }
    }
    if (command.name === 'storyforge_motion_prompt_read') {
      const { readMcpMotionPrompt } = await import('./motion-prompt')
      const { output, promptHash } = await readMcpMotionPrompt(owner, command.args)
      if (promptHash !== pending.motionNativeReviewHash) throw new McpActionError('conflict', 'The native motion-drama prompt changed during approval.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ ...output, promptHash }, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { promptHash, resolvedFrom: output.resolved.source, historyCount: output.history.length,
        attachment: await this.attachments.add(blob, `motion-prompt-${output.stage}-${output.overrideScope}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_motion_prompt_edit') {
      const { editMcpMotionPrompt } = await import('./motion-prompt')
      if (!pending.motionNativeReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await editMcpMotionPrompt(owner, this.auth, command.args, row.id, pending.motionNativeReviewHash) }
    }
    if (command.name === 'storyforge_work_entity_rename_preview') {
      const { previewMcpEntityRename } = await import('./entity-rename')
      const { preview, previewHash } = await previewMcpEntityRename(owner, this.auth, command.args)
      const approved = pending.authorText?.entityRename
      if (!approved || preview.entity.name !== approved.oldName || preview.newName !== approved.newName) {
        throw new McpActionError('conflict', 'The selected entity changed after the author reviewed it.')
      }
      const { baseline: _baseline, ...details } = preview
      const result = { previewHash, entity: preview.entity, newName: preview.newName, blockers: preview.blockers,
        changedRecords: preview.changes.length, chapterReplacements: preview.chapterReplacementCount, manualReviewCount: preview.manualReview.length }
      const blob = new Blob([JSON.stringify({ ...details, previewHash })], { type: 'application/json' })
      const attachment = await this.attachments.add(blob, 'storyforge-entity-rename-preview.json', this.auth.signal, undefined,
        async () => { await readAuthorizedWorkspace(this.auth) })
      return { state: 'completed', result: { ...result, attachment } }
    }
    if (command.name === 'storyforge_work_entity_rename_apply') {
      if (!pending.entityRenamePreview) throw mcpUnavailable()
      const { applyMcpEntityRename } = await import('./entity-rename')
      return { state: 'committed', result: await applyMcpEntityRename(owner, this.auth, row.id, command.args, pending.entityRenamePreview) }
    }
    if (command.name === 'storyforge_work_entity_rename_undo') {
      if (!pending.entityRenameUndo) throw mcpUnavailable()
      const { undoMcpEntityRename } = await import('./entity-rename')
      return { state: 'committed', result: await undoMcpEntityRename(owner, this.auth, row.id, command.args, pending.entityRenameUndo) }
    }
    if (command.name === 'storyforge_work_manuscript_replace_preview') {
      const api = await import('./manuscript-replace')
      const { describeMcpTextChanges } = await import('./author-text')
      const { matches, changes, ...details } = await api.previewMcpManuscriptReplacement(owner, this.auth, command.args)
      const result = { ...details, matchedChapters: matches.length, changedRecords: changes.length,
        changeCount: changes.reduce((sum, change) => sum + change.count, 0) }
      const blob = new Blob([JSON.stringify({ ...result, matches, changes: describeMcpTextChanges(changes) })], { type: 'application/json' })
      const attachment = await this.attachments.add(blob, 'storyforge-manuscript-replacement-preview.json', this.auth.signal,
        undefined, () => api.assertMcpManuscriptSource(owner, this.auth, command.args, details.sourceRevision))
      return { state: 'completed', result: { ...result, attachment } }
    }
    if (command.name === 'storyforge_work_manuscript_replace_apply') {
      if (!pending.manuscriptReplacement) throw mcpUnavailable()
      const { applyMcpManuscriptReplacement } = await import('./manuscript-replace')
      return { state: 'committed', result: await applyMcpManuscriptReplacement(owner, this.auth, row.id, command.args, pending.manuscriptReplacement) }
    }
    if (command.name === 'storyforge_work_text_replace_preview') {
      const { previewMcpTextReplacement, describeMcpTextChanges } = await import('./author-text')
      const { preview, ...details } = await previewMcpTextReplacement(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({
        ...details, changes: describeMcpTextChanges(preview.changes), protectedNames: preview.protectedNames,
      })], { type: 'application/json' })
      return { state: 'completed', result: { ...details,
        attachment: await this.attachments.add(blob, 'storyforge-replacement-preview.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_text_replace_apply') {
      const { applyMcpTextReplacement } = await import('./author-text')
      return { state: 'committed', result: await applyMcpTextReplacement(owner, this.auth, row.id, command.args) }
    }
    if (command.name === 'storyforge_work_text_replace_undo') {
      if (!pending.replacementUndoReviewHash) throw mcpUnavailable()
      const { undoMcpTextReplacement } = await import('./author-text')
      return { state: 'committed', result: await undoMcpTextReplacement(owner, this.auth, row.id, command.args, pending.replacementUndoReviewHash) }
    }
    if (command.name === 'storyforge_project_auto_snapshot_retry') {
      const { retryMcpAutomaticSnapshot } = await import('./snapshots')
      return { state: 'committed', result: await retryMcpAutomaticSnapshot(owner, this.auth, row.id, command.args.expectedRevision) }
    }
    if (command.name === 'storyforge_project_snapshot_create') {
      const { createMcpSnapshot } = await import('./snapshots')
      return { state: 'committed', result: await createMcpSnapshot(owner, this.auth, row.id, command.args.label) }
    }
    if (command.name === 'storyforge_project_cloud_backup_upload') {
      if (!pending.cloudBackupUpload) throw mcpUnavailable()
      const { uploadMcpCloudBackup } = await import('./cloud-backup-upload')
      return { state: 'committed', result: await uploadMcpCloudBackup(owner, this.auth, row.id, pending.cloudBackupUpload) }
    }
    if (command.name === 'storyforge_project_cloud_backup_end_waiting') {
      const { endMcpCloudBackupWaiting } = await import('./cloud-backup-upload')
      return { state: 'committed', result: await endMcpCloudBackupWaiting(owner, this.auth, command.args.reference) }
    }
    if (command.name === 'storyforge_project_cloud_backup_restore') {
      if (!row.nativeWorkspaceUid || !pending.cloudBackupRestore) throw mcpUnavailable()
      const { restoreMcpCloudBackup } = await import('./cloud-backup')
      return { state: 'committed', result: await restoreMcpCloudBackup(owner, this.auth, pending.cloudBackupRestore, row.nativeWorkspaceUid) }
    }
    if (command.name === 'storyforge_project_snapshot_restore') {
      if (!row.nativeWorkspaceUid) throw mcpUnavailable()
      const { restoreMcpSnapshot } = await import('./snapshots')
      return { state: 'committed', result: await restoreMcpSnapshot(owner, this.auth, command.args, row.nativeWorkspaceUid) }
    }
    if (command.name === 'storyforge_project_snapshot_export') {
      const { requireMcpSnapshot } = await import('./snapshots')
      const { blob, detail } = await requireMcpSnapshot(owner, command.args, this.auth.signal)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...detail,
        attachment: await this.attachments.add(blob, 'storyforge-snapshot-' + detail.snapshotId + '.json', this.auth.signal, detail.sourceSha256),
      } }
    }
    if (command.name === 'storyforge_project_snapshot_delete') {
      const { deleteMcpSnapshot } = await import('./snapshots')
      return { state: 'committed', result: await deleteMcpSnapshot(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_document_import_prepare') {
      if (file?.kind !== 'document') throw mcpUnavailable()
      const { createMcpDocumentImport } = await import('./document-import')
      return { state: 'committed', result: await createMcpDocumentImport(owner, this.auth, file, command.args, row.id.slice(3)) }
    }
    if (command.name === 'storyforge_document_import_original_restore') {
      if (file?.kind !== 'document-original-restore' || row.nativeSourceSha256 !== file.digest) throw mcpUnavailable()
      const { applyMcpDocumentOriginalRestore } = await import('./document-import')
      return { state: 'committed', result: await applyMcpDocumentOriginalRestore(owner, this.auth, command.args, file, row) }
    }
    if (command.name === 'storyforge_document_import_parse_next') {
      const { parseMcpDocumentNext } = await import('./document-import')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal) throw new Error('The document parse lost its cancellation control.')
      return parseMcpDocumentNext(owner, this.auth, command.args, pending.model, row.id, signal)
    }
    if (command.name === 'storyforge_document_import_candidate_read') {
      const { readMcpDocumentCandidate } = await import('./document-import')
      const { candidate } = await readMcpDocumentCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { sessionId: candidate.sessionId, chunkIndex: candidate.chunkIndex,
        candidateHash: candidate.candidateHash,
        attachment: await this.attachments.add(blob, 'document-candidate-' + candidate.runId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_document_import_candidate_adopt') {
      const { adoptMcpDocumentCandidate } = await import('./document-import')
      if (!pending.documentApprovalHash || !row.nativeDocumentReviewedResultHash) throw mcpUnavailable()
      return { state: 'committed', result: await adoptMcpDocumentCandidate(owner, this.auth, command.args, pending.documentApprovalHash,
        { operationId: row.id, reviewedResultHash: row.nativeDocumentReviewedResultHash }) }
    }
    if (command.name === 'storyforge_document_import_apply_to_project') {
      const { applyMcpDocumentToProject } = await import('./document-reuse')
      if (!pending.documentApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await applyMcpDocumentToProject(owner, this.auth, command.args, row, pending.documentApprovalHash) }
    }
    if (command.name === 'storyforge_document_import_apply_to_reference') {
      const { applyMcpDocumentToReference } = await import('./document-reuse')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal || !pending.documentApprovalHash) throw mcpUnavailable()
      return applyMcpDocumentToReference(owner, this.auth, command.args, row, pending.model, pending.documentApprovalHash, signal)
    }
    if (command.name === 'storyforge_document_import_codex_review') {
      const { prepareMcpDocumentCodexReview } = await import('./document-codex-review')
      const { document, reviewHash } = await prepareMcpDocumentCodexReview(owner, command.args)
      if (pending.documentApprovalHash !== reviewHash) {
        throw new McpActionError('conflict', 'The native document review changed. Review it again before disclosing it.')
      }
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(document, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { sessionId: document.sessionId, updatedAt: document.updatedAt,
        worldGroupId: document.worldGroupId, reviewHash, candidateCount: document.candidates.length,
        attachment: await this.attachments.add(blob, 'document-codex-review-' + document.sessionId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_document_import_codex_adopt') {
      const { adoptMcpDocumentCodex } = await import('./document-codex-review')
      if (!pending.documentApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await adoptMcpDocumentCodex(owner, this.auth, command.args, row, pending.documentApprovalHash) }
    }
    if (command.name === 'storyforge_document_import_reference_analysis_start') {
      const { startMcpImportedReferenceAnalysis } = await import('./document-import')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal) throw new Error('The imported bookshelf analysis lost its cancellation control.')
      return startMcpImportedReferenceAnalysis(owner, this.auth, command.args, row.id, pending.model, signal)
    }
    if (command.name === 'storyforge_document_import_response_export') {
      const { readMcpDocumentResponse } = await import('./document-import')
      const response = await readMcpDocumentResponse(owner, command.args, this.auth.signal)
      if (pending.document?.hash !== response.sha256) throw new McpActionError('conflict', 'The original document response changed. Review it again.')
      await readAuthorizedWorkspace(this.auth)
      const { sessionId, chunkIndex, runId } = command.args
      const attachment = await this.attachments.add(response.file, 'document-response-' + runId + '.txt', this.auth.signal, response.sha256)
      return { state: 'completed', result: { sessionId, chunkIndex, runId, attachment } }
    }
    if (command.name === 'storyforge_document_import_cancel') {
      const { cancelMcpDocument } = await import('./document-import')
      return { state: 'committed', result: await cancelMcpDocument(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_document_import_clear') {
      const { clearMcpDocument } = await import('./document-import')
      if (!pending.documentApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await clearMcpDocument(owner, this.auth, command.args, row, pending.documentApprovalHash) }
    }
    if (command.name === 'storyforge_document_import_report_export') {
      const { session, report } = await (await import('./document-import')).readMcpDocumentReport(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([report], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { session,
        attachment: await this.attachments.add(blob, 'storyforge-import-' + session.sessionId + '-report.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_document_import_original_export') {
      const { readMcpOriginalDocument } = await import('./document-import')
      const { session, file: original } = await readMcpOriginalDocument(owner, command.args.sessionId, this.auth.signal)
      if (!pending.document?.hash || original.filename !== pending.document.filename) {
        throw new McpActionError('conflict', 'The original file changed. Request a new author confirmation.')
      }
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { session,
        attachment: await this.attachments.add(original.blob, original.filename, this.auth.signal, pending.document.hash),
      } }
    }
    if (command.name === 'storyforge_work_world_derive') {
      if (!row.nativeWorkspaceUid) throw mcpUnavailable()
      const { deriveMcpNovelWorld } = await import('./derivation')
      return { state: 'committed', result: await deriveMcpNovelWorld(this.auth, owner, row.nativeWorkspaceUid, command.args) }
    }
    if (command.name === 'storyforge_worldview_field_read') {
      const { readMcpWorldviewField } = await import('./worldview')
      const { spec, sourceHash, worldGroupId, value } = await readMcpWorldviewField(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ field: spec.field, value, sourceHash, worldGroupId }, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { field: spec.field, sourceHash, worldGroupId,
        attachment: await this.attachments.add(blob, 'worldview-' + spec.field + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_worldview_field_save') {
      const { saveMcpWorldviewField } = await import('./worldview')
      const result = await saveMcpWorldviewField(owner, this.auth, command.args, row.id)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_worldview_field_generate') {
      if (!pending.worldviewGeneration) throw mcpUnavailable()
      const { generateMcpWorldviewCandidate } = await import('./worldview')
      const generated = await generateMcpWorldviewCandidate(owner, this.auth, command.args, pending.worldviewGeneration, pending.model, async nativeRunId => {
        const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!updated) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result: generated }
    }
    if (command.name === 'storyforge_worldview_candidate_read') {
      const { checkMcpWorldviewCandidate } = await import('./worldview')
      const { status, candidate } = await checkMcpWorldviewCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([candidate.draft], { type: 'application/json' })
      return { state: 'completed', result: { ...status,
        attachment: await this.attachments.add(blob, 'worldview-candidate-' + status.runId + '.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_worldview_run_received_read') {
      const { readMcpWorldviewResponse } = await import('./worldview')
      const { text, ...receipt } = await readMcpWorldviewResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([text], { type: 'text/plain' })
      return { state: 'completed', result: { ...receipt,
        attachment: await this.attachments.add(blob, 'worldview-model-response-' + receipt.runId + '.txt', this.auth.signal) } }
    }
    if (command.name === 'storyforge_worldview_run_end') {
      const { endMcpWorldviewRun } = await import('./worldview')
      return endMcpWorldviewRun(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_worldview_candidate_revise' || command.name === 'storyforge_worldview_candidate_adopt'
      || command.name === 'storyforge_worldview_candidate_reject') {
      const { decideMcpWorldviewCandidate } = await import('./worldview')
      return decideMcpWorldviewCandidate(owner, this.auth, command.args, worldviewDecisions[command.name], row.id,
        command.name === 'storyforge_worldview_candidate_revise' ? command.args.draft : undefined)
    }
    if (command.name === 'storyforge_short_novel_release_publish') {
      const { publishMcpShortNovel } = await import('./short-novel')
      return { state: 'committed', result: await publishMcpShortNovel(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_short_novel_authoring_read') {
      const { prepareMcpShortNovelAuthoring } = await import('./short-novel-authoring')
      const { data, review, reviewHash } = await prepareMcpShortNovelAuthoring(owner, command.args)
      if (reviewHash !== pending.shortNovelAuthoringHash) {
        throw new McpActionError('conflict', 'The short-novel form or draft changed during author approval.')
      }
      await assertWorkspaceCommitAuthority(this.auth)
      const blob = new Blob([review.detail], { type: 'application/json' })
      const attachment = await this.attachments.add(blob, 'short-novel-' + data.stage + '.json', this.auth.signal)
      try { await assertWorkspaceCommitAuthority(this.auth) }
      catch (error) { this.attachments.release(attachment.id); throw error }
      return { state: 'completed', result: { stage: data.stage, sourceHash: data.sourceHash, productionRevision: data.productionRevision, attachment } }
    }
    if (command.name === 'storyforge_short_novel_authoring_write') {
      if (!pending.shortNovelAuthoringHash) throw mcpUnavailable()
      const { writeMcpShortNovelAuthoring } = await import('./short-novel-authoring')
      return { state: 'committed', result: await writeMcpShortNovelAuthoring(owner, this.auth, command.args, row.id, pending.shortNovelAuthoringHash) }
    }
    if (command.name === 'storyforge_short_novel_candidate_generate') {
      const { generateMcpShortNovel } = await import('./short-novel')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      const workbenchInput = pending.shortNovel?.workbenchInput
      if (!signal || workbenchInput === undefined) throw mcpUnavailable()
      return generateMcpShortNovel(owner, this.auth, command.args, workbenchInput, pending.model, signal, async nativeRunId => {
        const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!updated) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_short_novel_candidate_read') {
      const { prepareMcpShortNovelCandidateRead } = await import('./short-novel')
      const { candidate, metadata, workingDraft, reviewHash } = await prepareMcpShortNovelCandidateRead(owner, command.args)
      if (reviewHash !== pending.shortNovelReviewHash) throw new McpActionError('conflict', 'The candidate draft changed during author approval.')
      await assertWorkspaceCommitAuthority(this.auth)
      const blob = new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' })
      const attachment = await this.attachments.add(blob, 'short-novel-candidate-' + metadata.runId + '.json', this.auth.signal)
      let draft
      try {
        if (workingDraft) {
          const raw = new Blob([workingDraft.text], { type: 'text/plain;charset=utf-8' })
          const original = await this.attachments.add(raw, 'short-novel-working-draft-' + metadata.runId + '.txt', this.auth.signal)
          draft = { draftHash: workingDraft.draftHash, attachment: original }
        }
        await assertWorkspaceCommitAuthority(this.auth)
        return { state: 'completed', result: { ...metadata, attachment,
          ...(command.args.includeWorkingDraft && { workingDraft: draft ?? null }) } }
      } catch (error) {
        this.attachments.release(attachment.id)
        if (draft) this.attachments.release(draft.attachment.id)
        throw error
      }
    }
    if (command.name === 'storyforge_short_novel_candidate_adopt' || command.name === 'storyforge_short_novel_candidate_reject') {
      const { decideMcpShortNovelCandidate } = await import('./short-novel')
      return decideMcpShortNovelCandidate(owner, this.auth, command.name === 'storyforge_short_novel_candidate_adopt'
        ? { decision: 'adopt', input: command.args, reviewHash: pending.shortNovelReviewHash }
        : { decision: 'reject', input: command.args }, row.id)
    }
    if (command.name === 'storyforge_short_novel_task_change') {
      const { changeMcpShortNovelTask } = await import('./short-novel')
      return changeMcpShortNovelTask(owner, this.auth, command.args, row.id, pending.shortNovelReviewHash)
    }
    if (command.name === 'storyforge_adaptation_create') {
      if (!row.nativeAdaptationWorkCode) throw mcpUnavailable()
      const { createMcpAdaptation } = await import('./adaptation')
      return { state: 'committed', result: await createMcpAdaptation(owner, this.auth, row.nativeAdaptationWorkCode, command.args, row) }
    }
    if (command.name === 'storyforge_adaptation_reopen') {
      const { reopenMcpAdaptation } = await import('./adaptation-reopen')
      if (!pending.adaptationReopenReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await reopenMcpAdaptation(owner, this.auth, command.args.adaptationRevision, pending.adaptationReopenReviewHash, row.id) }
    }
    if (command.name === 'storyforge_adaptation_planning_save') {
      const { saveMcpAdaptationPlanning } = await import('./adaptation-planning')
      if (!pending.adaptationPlanningReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpAdaptationPlanning(owner, this.auth, command.args, pending.adaptationPlanningReviewHash, row.id) }
    }
    if (command.name === 'storyforge_adaptation_planning_read') {
      const { prepareMcpAdaptationPlanning } = await import('./adaptation-planning')
      const { result, reviewHash } = await prepareMcpAdaptationPlanning(owner, command.args)
      if (reviewHash !== pending.adaptationPlanningReviewHash) throw new McpActionError('conflict', 'The selected native planning changed during author review.')
      await readAuthorizedWorkspace(this.auth)
      const { value: _value, records, authorDraft: _authorDraft, ...summary } = result
      const blob = new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { ...summary, recordCount: records.length,
        attachment: await this.attachments.add(blob, `adaptation-${result.stage}-r${result.adaptationRevision}.json`, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_adaptation_issue_dismiss') {
      const { dismissMcpAdaptationIssue } = await import('./adaptation-review')
      if (!pending.adaptationIssueReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await dismissMcpAdaptationIssue(owner, this.auth, command.args, pending.adaptationIssueReviewHash, row.id) }
    }
    if (command.name === 'storyforge_adaptation_issue_read') {
      const { prepareMcpAdaptationIssue } = await import('./adaptation-review')
      const { evidence, reviewHash } = await prepareMcpAdaptationIssue(owner, command.args)
      if (reviewHash !== pending.adaptationIssueReviewHash) throw new McpActionError('conflict', 'The selected native finding changed during author review.')
      await readAuthorizedWorkspace(this.auth)
      const { issue, issueHash, medium } = evidence
      const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { medium, issueId: issue.id, issueHash, status: issue.status,
        attachment: await this.attachments.add(blob, `adaptation-issue-${issue.id}.json`, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_comic_editor_apply') {
      const { applyMcpComicEditorChange } = await import('./comic-editor')
      if (!pending.comicEditorReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await applyMcpComicEditorChange(owner, this.auth, command.args, pending.comicEditorReviewHash, row.id) }
    }
    if (command.name === 'storyforge_comic_page_read') {
      const { prepareMcpComicPageRead } = await import('./comic-editor')
      const { evidence, reviewHash } = await prepareMcpComicPageRead(owner, command.args)
      if (reviewHash !== pending.comicEditorReviewHash) throw new McpActionError('conflict', 'The state of the selected comic page changed during author review.')
      await readAuthorizedWorkspace(this.auth)
      const { page, panels, adaptationId, adaptationRevision, manifestHash } = evidence
      const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { adaptationId, adaptationRevision, manifestHash, pageId: page.id, revision: page.revision,
        panelCount: panels.length, attachment: await this.attachments.add(blob, `comic-page-${page.id}-r${page.revision}.json`, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_adaptation_author_review') {
      const { confirmMcpAdaptationAuthorReview } = await import('./adaptation-author-review')
      if (!pending.adaptationAuthorReviewHash) throw mcpUnavailable()
      return { state: 'committed', result: await confirmMcpAdaptationAuthorReview(owner, this.auth, command.args, pending.adaptationAuthorReviewHash, row.id) }
    }
    if (command.name === 'storyforge_adaptation_source_read') {
      const { readMcpAdaptationSource } = await import('./adaptation')
      const evidence = await readMcpAdaptationSource(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const { units, ...source } = evidence
      const blob = new Blob([JSON.stringify(evidence, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { ...source, units: units.length,
        attachment: await this.attachments.add(blob, 'adaptation-source-v' + evidence.manifestVersion + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_adaptation_source_sync') {
      const { syncMcpAdaptationSource } = await import('./adaptation-source-sync')
      return { state: 'committed', result: await syncMcpAdaptationSource(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_workspace_open') {
      const { mcpWorkspaceView } = await import('./workspace')
      const path = mcpWorkspaceView(owner, command.args.page)
      await this.navigateToNativeView(path)
      return { state: 'completed', result: { path, projectId: owner.scope.projectId } }
    }
    if (command.name === 'storyforge_workspace_section_open') {
      const { resolveMcpProjectSection, verifyMcpProjectSection } = await import('./project-sections')
      const section = resolveMcpProjectSection(owner, command.args.sectionId)
      if (section.label !== pending.target) {
        throw new McpActionError('conflict', 'The requested project section changed. Request a new author review.')
      }
      await readAuthorizedWorkspace(this.auth)
      await this.navigateToNativeView(section.path)
      return verifyMcpProjectSection(this.auth, owner, section, () => this.isNativeViewOpen(section.path))
    }
    if (command.name === 'storyforge_workspace_update_metadata') {
      const { updateMcpWorkspaceMetadata } = await import('./workspace')
      return { state: 'committed', result: await updateMcpWorkspaceMetadata(this.auth, owner, command.args, row) }
    }
    if (command.name === 'storyforge_work_info_update') {
      const { commitMcpWorkInfo } = await import('./work-info')
      return { state: 'committed', result: await commitMcpWorkInfo(this.auth, owner, command.args, row) }
    }
    if (command.name === 'storyforge_work_info_description_read') {
      const { readMcpWorkInfoDescription } = await import('./work-info')
      const { expectedUpdatedAt } = command.args
      const text = readMcpWorkInfoDescription(owner, expectedUpdatedAt)
      const attachment = await this.attachments.add(new Blob([text], { type: 'text/markdown;charset=utf-8' }),
        `storyforge-work-${owner.scope.workId}-description.md`, this.auth.signal)
      try {
        readMcpWorkInfoDescription(await readAuthorizedWorkspace(this.auth), expectedUpdatedAt)
        return { state: 'completed', result: { workId: owner.scope.workId, expectedUpdatedAt, attachment } }
      } catch (error) {
        this.attachments.release(attachment.id)
        throw error
      }
    }
    if (command.name === 'storyforge_workspace_search') {
      const { searchHomeWorkspace } = await import('../home/search')
      const { items, truncated } = await searchHomeWorkspace(owner, command.args.query, command.args.kind ?? 'all')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(items)], { type: 'application/json' })
      return { state: 'completed', result: {
        count: items.length, truncated, attachment: await this.attachments.add(blob, 'storyforge-search.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_editor_settings_search') {
      const { prepareMcpEditorSettingLookup } = await import('./editor-setting-lookup')
      const { content, hash } = await prepareMcpEditorSettingLookup(owner, command.args)
      if (hash !== pending.editorSettingLookupHash) throw new McpActionError('conflict', 'The native setting matches changed. Review a fresh search.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: {
        chapterId: content.chapterId, worldGroupId: content.worldGroupId, count: content.results.length,
        attachment: await this.attachments.add(new Blob([JSON.stringify(content)], { type: 'application/json' }),
          'storyforge-chapter-settings-' + content.chapterId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_chapter_read') {
      const { exportMcpChapter } = await import('./chapters')
      const { blob, filename, detail } = await exportMcpChapter(owner, command.args)
      assertMcpAuthorization(this.auth)
      return { state: 'completed', result: {
        chapter: detail, attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_note_read') {
      const { readMcpWorkNote } = await import('./work-notes')
      const { detail, text } = await readMcpWorkNote(this.auth, owner, command.args)
      const id = detail.kind === 'sticky' ? detail.noteId : detail.chapterId
      const attachment = await this.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
        `storyforge-${detail.kind}-note-${id}.txt`, this.auth.signal)
      return { state: 'completed', result: { note: detail, attachment } }
    }
    if (command.name === 'storyforge_work_note_change') {
      if (!pending.workNoteApprovalRevision) throw mcpUnavailable()
      const { commitMcpWorkNoteChange } = await import('./work-notes')
      return { state: 'committed', result: await commitMcpWorkNoteChange(this.auth, owner, command.args.change, pending.workNoteApprovalRevision, row) }
    }
    if (command.name === 'storyforge_work_chapter_status_change') {
      const { commitMcpChapterStatus } = await import('./chapter-status')
      return { state: 'committed', result: await commitMcpChapterStatus(this.auth, owner, command.args, row) }
    }
    if (command.name === 'storyforge_work_chapter_perspective_change') {
      if (!pending.chapterPerspectiveApproval) throw mcpUnavailable()
      const { commitMcpChapterPerspective } = await import('./chapter-perspective')
      return { state: 'committed', result: await commitMcpChapterPerspective(this.auth, owner, command.args, pending.chapterPerspectiveApproval, row) }
    }
    if (command.name === 'storyforge_longform_completion_commit') {
      const { commitMcpLongformCompletion } = await import('./longform-completion')
      return { state: 'committed', result: await commitMcpLongformCompletion(this.auth, owner, command.args.expectedContentHash, row) }
    }
    if (command.name === 'storyforge_work_release_export') {
      const { authorizeMcpWorkExport, exportMcpWorkRelease } = await import('./product-exports')
      const { blob, filename, ...readback } = await exportMcpWorkRelease(owner, command.args)
      assertMcpAuthorization(this.auth)
      return { state: 'completed', result: {
        ...readback, attachment: await this.attachments.add(blob, filename, this.auth.signal, undefined, async () => {
          await authorizeMcpWorkExport(await readAuthorizedWorkspace(this.auth), command.args)
        }),
      } }
    }
    if (command.name === 'storyforge_world_narrative_compile_start') {
      const { startMcpNarrativeCompilation } = await import('./narrative-compilation')
      const signal = this.cancellableRequests.get(row.id)?.controller.signal
      if (!signal) throw mcpUnavailable()
      return startMcpNarrativeCompilation(owner, this.auth, command.args, row, signal)
    }
    if (command.name === 'storyforge_world_narrative_compile_control') {
      const { controlMcpNarrativeCompilation } = await import('./narrative-compilation')
      const { runId } = command.args
      const bound = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: runId } })
      if (!bound) throw mcpUnavailable()
      return controlMcpNarrativeCompilation(owner, this.auth, command.args, bound, this.cancellableRequests.get(row.id)?.controller.signal)
    }
    if (command.name === 'storyforge_world_narrative_compile_read') {
      const { readMcpNarrativeCompilationPart } = await import('./narrative-compilation')
      const { content, kind, hash } = await readMcpNarrativeCompilationPart(owner, this.auth, command.args, true)
      if (content === undefined) throw mcpUnavailable()
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { runId: command.args.runId, kind, hash,
        attachment: await this.attachments.add(new Blob([content], { type: 'application/json' }),
          `storyforge-narrative-compilation-${command.args.runId}-${kind}.json`, this.auth.signal, hash,
          async () => { await readAuthorizedWorkspace(this.auth) }) } }
    }
    if (command.name === 'storyforge_world_narrative_compile_seal') {
      if (!pending.narrativeCompileSealPlan) throw mcpUnavailable()
      const { sealMcpNarrativeCompilation } = await import('./narrative-compilation')
      return sealMcpNarrativeCompilation(owner, this.auth, command.args, pending.narrativeCompileSealPlan, row)
    }
    if (command.name === 'storyforge_world_revision_freeze') {
      const { freezeMcpWorldRevision } = await import('./world-release')
      return { state: 'committed', result: await freezeMcpWorldRevision(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_world_release_publish') {
      const { publishMcpWorldRevision } = await import('./world-release')
      return { state: 'committed', result: await publishMcpWorldRevision(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_world_narrative_query_options' || command.name === 'storyforge_world_narrative_query'
      || command.name === 'storyforge_world_narrative_query_read') {
      const api = await import('./world-narrative-query')
      if (command.name === 'storyforge_world_narrative_query_read') {
        const { blob, ...readback } = await api.readMcpNarrativeQueryOriginals(owner, this.auth, command.args)
        const attachment = await this.attachments.add(blob, 'world-narrative-evidence-' + command.args.releaseId + '.json',
          this.auth.signal, undefined, async () => {
            await api.prepareMcpNarrativeQuery(await readAuthorizedWorkspace(this.auth), this.auth, command.args)
          })
        return { state: 'completed', result: { ...readback, attachment } }
      }
      const result = command.name === 'storyforge_world_narrative_query_options'
        ? await api.listMcpNarrativeQueryOptions(owner, this.auth, command.args)
        : await api.runMcpNarrativeQuery(owner, this.auth, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_world_source_attach') {
      if (file?.kind !== 'world-package') throw mcpUnavailable()
      const { attachMcpWorldSource } = await import('./world-sharing')
      return { state: 'committed', result: await attachMcpWorldSource(owner, this.auth, file) }
    }
    if (command.name === 'storyforge_world_release_export_package' || command.name === 'storyforge_world_source_export') {
      const api = await import('./world-sharing')
      const { blob, filename, ...source } = command.name === 'storyforge_world_release_export_package'
        ? await api.exportMcpWorldPackage(owner, this.auth, command.args)
        : await api.exportMcpWorldSource(owner, this.auth, command.args.declarationHash)
      return { state: 'completed', result: {
        ...source, attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_world_release_read') {
      const { readMcpWorldRelease } = await import('./world-release')
      const { content, ...readback } = await readMcpWorldRelease(owner, this.auth, command.args)
      assertMcpAuthorization(this.auth)
      const blob = new Blob([content], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: {
        ...readback, attachment: await this.attachments.add(blob, 'world-release-' + command.args.releaseId + '.txt', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_work_export_text' || command.name === 'storyforge_project_export_backup'
      || command.name === 'storyforge_project_export_workspace_package') {
      const { exportMcpLiveWorkspace } = await import('./product-exports')
      const { blob, filename, ...readback } = await exportMcpLiveWorkspace(owner, command)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, undefined, async () => {
        await readAuthorizedWorkspace(this.auth)
      })
      return { state: 'completed', result: { ...readback, attachment } }
    }
    if (command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export') {
      const { exportMcpAtlas } = await import('./atlas')
      const { blob, filename, assertCurrent, ...readback } = await exportMcpAtlas(owner, this.auth, command.name === 'storyforge_world_map_atlas_png'
        ? { format: 'png', input: command.args } : { format: 'basemap-json', input: command.args })
      return { state: 'completed', result: {
        ...readback, attachment: await this.attachments.add(blob, filename, this.auth.signal, undefined, assertCurrent),
      } }
    }
    if (command.name === 'storyforge_world_map_view_export_png') {
      const { exportMcpMapView } = await import('./world-map-view')
      const { blob, filename, assertCurrent, view } = await exportMcpMapView(this.auth, owner, command.args)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, undefined, assertCurrent)
      return { state: 'completed', result: { view, attachment } }
    }
    if (command.name === 'storyforge_world_map_view_offshore_read') {
      const { readMcpMapOffshoreLocations } = await import('./world-map-view')
      const { summary, blob, filename, assertCurrent } = await readMcpMapOffshoreLocations(this.auth, owner, command.args)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, undefined, assertCurrent)
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_world_map_reference_import') {
      if (file?.kind !== 'atlas-reference') throw mcpUnavailable()
      const { importMcpAtlasReference } = await import('./atlas-reference')
      return { state: 'committed', result: await importMcpAtlasReference(owner, this.auth, file, command.args) }
    }
    if (command.name === 'storyforge_world_map_candidate_read') {
      const { requireMcpMapCandidate } = await import('./world-map')
      const candidate = await requireMcpMapCandidate(owner, command.args)
      const { format, worldNodeId } = command.args
      const output = format === 'png'
        ? await (await import('../world-map/png-export')).createSavedMapPng(candidate.mapConfig)
        : { blob: new Blob([candidate.mapConfigJSON], { type: 'application/json' }), filename: 'world-map-candidate-' + worldNodeId + '.json' }
      await requireMcpMapCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      return { state: 'completed', result: {
        candidateHash: candidate.candidateHash, mapConfigHash: candidate.mapConfigHash, contextManifestHash: candidate.contextManifestHash,
        attachment: await this.attachments.add(output.blob, output.filename, this.auth.signal, format === 'json' ? candidate.mapConfigHash : undefined),
      } }
    }
    if (command.name !== 'storyforge_world_map_export_native' && command.name !== 'storyforge_world_map_generate'
      && command.name !== 'storyforge_world_map_adopt' && command.name !== 'storyforge_world_map_reject') throw mcpUnavailable()
    const node = await readMcpMapNode(owner, command.args.worldNodeId)
    const path = worldMapMcpPath(owner)
    if ('expectedRevision' in command.args) await ensureMapRevision(node, command.args.expectedRevision)
    if (command.name === 'storyforge_world_map_export_native') {
      if (!node.mapConfigJSON) throw mcpUnavailable()
      const config = node.mapConfigJSON
      const output = command.args.format === 'png'
        ? await (await import('../world-map/png-export')).createSavedMapPng(JSON.parse(config))
        : { blob: new Blob([config], { type: 'application/json' }), filename: 'world-map-' + node.id + '.json' }
      await ensureMapRevision(await readMcpMapNode(owner, node.id), command.args.expectedRevision)
      assertMcpAuthorization(this.auth)
      return { state: 'completed', result: {
        attachment: await this.attachments.add(output.blob, output.filename, this.auth.signal), path, revision: command.args.expectedRevision,
      } }
    }
    const run = await import('../agent/run/world-map-config-durable')
    const target = { scope: owner.scope, worldGroupId: node.worldGroupId ?? null, worldNodeId: node.id }
    const current = await readNativeMapCandidate(owner, node)
    if (command.name === 'storyforge_world_map_generate') {
      if (current) throw new McpActionError('conflict', 'Resolve the existing map candidate in StoryForge first.')
      const recoverable = await run.readRecoverableWorldMapConfigRunV1(target)
      if (recoverable) throw new McpActionError('conflict', 'Review the existing map run in StoryForge before starting another.')
      const { expectedRevision, mode } = command.args
      const aiConfig = await readMcpConfirmedModelConfig([pending.model], 'Configure the confirmed StoryForge model for map generation.')
      await assertWorkspaceCommitAuthority(this.auth)
      const generated = await run.generateWorldMapConfigCandidateV1({
        ...target, atlasDraft: mode === 'atlas', aiConfig, signal: this.auth.signal,
        authorizeModelDispatch: async config => {
          await assertMcpActualModel([pending.model], config, 'geography.world-map')
          const currentOwner = await readAuthorizedWorkspace(this.auth)
          await ensureMapRevision(await readMcpMapNode(currentOwner, node.id), expectedRevision)
          await assertWorkspaceCommitAuthority(this.auth)
        },
        onDurableBoundary: async (boundary, snapshot) => {
          if (boundary !== 'model.requested') return
          await updateMcpReceipt({
            id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: snapshot.run.id },
          })
        },
      }).catch(error => {
        if (error instanceof run.WorldMapConfigRunConflictV1) throw new McpActionError('conflict', error.message)
        throw error
      })
      indicateMapChanged(owner.scope.projectId)
      return { state: 'candidate_ready', result: {
        ...nativeMapRun(generated.snapshot), nodeId: node.id, path,
        candidateHash: generated.candidate.candidateHash,
        contextManifestHash: generated.candidate.contextManifestHash,
        mapConfigHash: generated.candidate.mapConfigHash,
      } }
    }
    const { runId, candidateHash } = command.args
    if (!current || current.snapshot.run.id !== runId || current.candidate.candidateHash !== candidateHash) {
      throw new McpActionError('conflict', 'The specified candidate is no longer pending for this world node.')
    }
    assertMcpAuthorization(this.auth)
    if (command.name === 'storyforge_world_map_reject') {
      const snapshot = await run.rejectWorldMapConfigCandidateV1({ ...target, runId, authority: {
        operationId: row.id, worldNodeId: node.id, candidateHash,
        assertMayCommit: transaction => assertWorkspaceCommitAuthority(this.auth, transaction),
      } })
      indicateMapChanged(owner.scope.projectId)
      return { state: 'cancelled', result: { ...nativeMapRun(snapshot), path, candidateHash } }
    }
    if (!pending.mapAdoptionOrigin || current.adoptionOperationId && current.adoptionOperationId !== pending.mapAdoptionOrigin) {
      throw new McpActionError('conflict', 'The native map adoption intent changed after review.')
    }
    const adopted = await run.adoptWorldMapConfigCandidateV1({ ...target, runId, authorOperationId: pending.mapAdoptionOrigin,
      assertCommitAuthority: transaction => assertWorkspaceCommitAuthority(this.auth, transaction) })
    indicateMapChanged(owner.scope.projectId)
    return { state: 'committed', result: {
      ...nativeMapRun(adopted.snapshot), path, candidateHash, receiptHash: adopted.receiptHash,
    } }
  }
}
