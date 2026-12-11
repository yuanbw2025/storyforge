import { isProjectMcpTool, listMcpTools, parseMcpTool, type McpToolArguments, type ParsedMcpTool } from '../../../scripts/storyforge-mcp/catalog.mjs'
import type { ClientAccountWindow } from '../account/client-account'
import type { McpAccountReview } from './account'
import type { McpClientUpdateReview } from './client-update'
import type { PreparedMcpLiveChapterEditor } from './live-chapter-editor'
import type { McpVoiceTranscript } from './longform-voice'
import type { observeMcpVoice } from './native-voice'
import { allowsMcpWorkshopTools, isMcpWorkshopToolName, parseMcpWorkshopToolArgs } from '../../../scripts/storyforge-mcp/workshop-tools.mjs'
import { useAIConfigStore } from '../../stores/ai-config'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { createPortableResourceUidV1 } from '../context-gateway/resource-uid'
import { createProjectJSONBlob } from '../export/json-file'
import { generateWorkCode, generateWorkspaceUid } from '../memory/identity'
import type { TextOpenWorldCreatorBriefAcknowledgementsV1 } from '../open-world/creator-brief'
import type { TextOpenWorldCreatorPreflightAcknowledgementV1 } from '../open-world/creator-production-preflight'
import type { TextOpenWorldCreatorPublicationAcknowledgementV1 } from '../open-world/creator-release'
import { isTextOpenWorldExperienceFeedbackConfirmedV1, type TextOpenWorldExperienceFeedbackDraftV1 } from '../open-world/experience-feedback-form'
import { creatorQualityChecksComplete, type McpCreatorQualityChecks } from './open-world-creator-quality-checks'
import { isMcpProductPlaytestConfirmed, type McpProductPlaytestAttestation } from './production-playtest-attestation'
import type { WorldPackageManifest } from '../types/world-sharing'
import { indicateMapChanged } from '../world-map/update-events'
import type { McpAuthorWindow } from './author-window'
import type { describeMcpTextChanges } from './author-text'
import type { previewMcpAppearance } from './appearance'
import type { McpModelConnectionDraft, McpModelSettingsReview } from './model-settings'
import type { McpUsageClearReview } from './usage-clear'
import type { McpGitHubConnectionDraft, PreparedMcpDeviceCloudBackupControl } from './device-cloud-backup'
import type { CommunityGalleryReader } from './community-gallery'
import type { PreparedMcpCommunitySubmission, PreparedMcpCommunityAction } from './community-works'
import type { McpLfgChangeReview, McpLfgRoomReview } from './community-recruitment'
import type { McpOnlineSetupReview, McpOnlineCommandReview, McpOnlineConnectionReview, McpOnlineManagementReview, McpOnlineRoomOperation } from './online-room'
import type { McpFeedbackActionReview, McpFeedbackReportReview, McpFeedbackReceipt } from './feedback'
import type { FeedbackImage } from '../feedback/attachments'
import { beginNativeClipboardTextWrite } from '../clipboard'
import type { McpPromptAssetReview } from './prompt-assets'
import type { McpPromptWorkflowReview } from './prompt-workflows'
import type { McpStyleReview } from './style-learning'
import type { McpStyleProfileReview } from './style-profile'
import type { McpReferenceAnalysisReview, McpReferenceSourceReview, PreparedMcpReferenceSource } from './reference-analysis'
import type { McpStyleCalibrationDrafts, McpStyleCalibrationReview } from './style-calibration'
import type { McpBuiltinExampleReview } from './builtin-examples'
import type { McpAtlasPaintCandidates, PreparedMcpAtlasPaint } from './atlas-paint'
import type { PreparedMcpAtlasReference } from './atlas-reference'
import {
  assertMcpAuthorization, assertWorkspaceCommitAuthority, describeMcpWorkspace, McpActionError, mcpUnavailable,
  readAuthorizedWorkspace, type McpAuthorization,
} from './authorization'
import { hashMcpFile, McpAttachments } from './attachments'
import { importMcpBackup, prepareMcpBackup, readMcpWorkspaceByUid, type PreparedMcpBackup } from './backup'
import type { PreparedMcpDocument } from './document-import'
import { assertMcpModelUnchanged, captureMcpModel } from './model'
import type { PreparedMcpOriginal } from './original-import'
import type { OutlineReview } from './outline'
import type { DetailedSceneReview } from './scene-outline'
import type { PreparedMcpWorldPackage } from './world-sharing'
import type { PreparedMcpWorkspacePackage } from './workspace-package'
import type { prepareMcpWorldviewGeneration } from './worldview'
import { getOrStartMcpReceipt, mcpReceiptResult, readMcpOnlineRoomSetupReceipt, readMcpReceipt, readMcpReceiptByRequest, updateMcpReceipt, type McpReceipt, type McpResult } from './receipts'
import {
  ensureMapRevision, nativeMapRun, readMcpMap, readMcpMapNode, readNativeMapCandidate, worldMapMcpPath,
} from './world-map'

import type { UseAIStreamReturn } from '../../hooks/useAIStream'
import type { PreparedMcpComicMedia } from './comic-media'
import type { PreparedMcpMotionMedia } from './motion-media'
import type { PreparedMcpMotionNovel } from './motion-create'
import type { CultivationProgressConsent } from './cultivation-progress'
import type { ImpactHandoffConsent } from './impact-handoff'
import type { TownPlayerConsent } from './town-player'
import type { AdventurePlayerConsent } from './adventure-player'
import type { AdventureAuthorReviewConsent, PreparedMcpAdventureMediaReplacement } from './adventure-author-review'
import type { AdventureContentRevisionConsent, PreparedMcpAdventureContentRevision } from './adventure-content-revision'
import type { AdventureVisualConsent } from './adventure-visual-review'
import type { McpAvgAudioObservation } from './avg-media-stage'
import type { PreparedMcpAdventurePackage, prepareMcpAdventurePackageExport, previewMcpAdventurePackageRemoval } from './adventure-package'
import type { TownAuthoringConsent } from './town-authoring'
import type { ChatAuthoringConsent, PreparedMcpChatCard } from './chat-authoring'
import type { ChatConsultationConsent } from './chat-consultation'
import type { ChatBuildConsent } from './chat-author-build'
import type { ChatExperienceExportConsent, PreparedMcpChatExperience } from './chat-experience'
import type { ChatUpgradeConsent } from './chat-upgrade'
import type { AvgAuthoringConsent } from './avg-authoring'
import type { PreparedMcpAvgAuthorMedia } from './avg-authoring-media'
import type { TownBuildConsent } from './town-author-build'
import type { McpOpenWorldCreatorPreflight } from './open-world-creator-plan'
import type { McpCreatorMediaAcknowledgement, PreparedMcpCreatorMedia } from './open-world-creator-media'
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
import type { PreparedMcpFolderRestore } from './folder-restore'
import type { WorldOriginRunKind } from './world-origin-runs'
import type { McpOutlineBatchReview, OutlineBatchChangeReview, OutlineBatchRecovery, OutlineBatchStartReview } from './outline-batch'
import type { McpOutlineGenerationReview, OutlineGenerationStartReview } from './outline-generation'
import type { McpSceneOutlineBatchReview } from './scene-outline-batch'
import type { McpChunkedOutlineReview } from './outline-chunked'
import type { McpChapterOpeningIntent, McpChapterOpeningReview } from './chapter-opening'
import type { McpSelectionEditReview } from './selection-edit'

type RequestedCommand = Extract<ParsedMcpTool, { args: { requestKey: string } }> | McpWorkshopWorkflowCommand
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
type PreparedImport = PreparedMcpBackup | PreparedMcpOriginal | PreparedMcpWorldPackage | PreparedMcpAtlasReference
  | PreparedMcpDocument | PreparedMcpAtlasPaint | PreparedMcpWorkspacePackage | PreparedMcpComicMedia | PreparedMcpAdventurePackage | PreparedMcpAvgAuthorMedia | PreparedMcpCreatorMedia
  | PreparedMcpWorkCover | PreparedMcpReferenceSource | PreparedMcpWorkshopPackage | PreparedMcpChatCard | PreparedMcpChatExperience | PreparedMcpMotionMedia | PreparedMcpMotionNovel
  | PreparedMcpAdventureContentRevision | PreparedMcpAdventureMediaReplacement
type AdventurePackageConsent = Awaited<ReturnType<typeof prepareMcpAdventurePackageExport>>['review']
  | Awaited<ReturnType<typeof previewMcpAdventurePackageRemoval>>
type PackageConsent = Pick<WorldPackageManifest, 'authorName' | 'attribution' | 'license' | 'allowedUses' | 'contentWarnings' | 'releaseHash'>
type AtlasConsent = Pick<McpToolArguments['storyforge_world_map_atlas_png'], 'style' | 'symbols' | 'geometry' | 'layers' | 'textScale' | 'artHash'>
type ShortNovelConsent = Pick<McpToolArguments['storyforge_short_novel_candidate_generate'], 'stage' | 'authorInstruction' | 'chapterKey' | 'issueKey'> & {
  path: string
  sourceHash?: string
}
type WorldviewConsent = {
  field: string
  mode?: string
  worldGroupName?: string
  sourceHash?: string
  instruction?: string
  draft?: string
  revisedDraft?: string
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
  hash?: string
  candidateResult?: object
  characterMatches?: { id: number; name: string }[]
}
type AuthorTextConsent = {
  query?: string
  replacement?: string
  targets?: string[]
  replacementUndo?: { snapshotId: number }
  worldGroupName?: string
  caseSensitive?: boolean
  changes?: ReturnType<typeof describeMcpTextChanges>
  protectedNames?: string[]
  unchanged?: boolean
  comparePolish?: { warnings: { quote: string; reason: string }[] }
  field?: { label: string; value?: string; proposed?: string; remove?: true }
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
}
type ProductBriefConsent = {
  productType: string
  source: string
  releaseHash: string
  license?: string
  authorName?: string
  attribution?: string
  contentWarnings?: string[]
  brief?: object
  previewHash?: string
}
type ProductStartConsent = {
  briefHash: string
  sourcePlanHash: string
  budget?: object
  avgBuild?: { buildId: number; expectedBuildRevision: number; planHash: string }
  publicProviders?: { image: { model: string; destination: string | null } | null; relay: string | null;
    voice?: { model: string; destination: string } | null; music?: { model: string; destination: string } | null }
}
type ProductPublishConsent = { buildNumber: number; releaseVersion: number; packageHash: string; adoptionIntentHash: string; label?: string }
type ProductRuntimeConsent = { kind: 'release' | 'preview'; productType: string; label: string; sourceHash: string;
  runtimeSourceHash: string; worldGroupId?: number | null }
type ProductBlockerConsent = Awaited<ReturnType<typeof import('./production-blocker').previewMcpProductionBlocker>>['review']
type ProductResumeConsent = Awaited<ReturnType<typeof import('./production-pause').checkMcpProductionResume>>['review']
type ProductTaskEvidenceConsent = Awaited<ReturnType<typeof import('./production-evidence').readMcpProductionTaskEvidence>>['review']
type ProductQualityConsent = Awaited<ReturnType<typeof import('./production-quality').readMcpProductionQualityReceipt>>['review']
type ProductPlaytestConsent = import('./production-quality').McpProductPlaytestReview
type ProductPerformanceConsent = import('./production-quality').McpProductionPerformanceReview
type ProductMediaConsent = import('./production-quality').McpProductionMediaReview
type OpenWorldExperienceFeedbackConsent = import('./open-world-experience-feedback').McpOpenWorldExperienceFeedbackReview
type TtrpgProductionOriginalConsent = import('./ttrpg-production-original').McpTtrpgOriginalReview
type TtrpgProductionRevisionConsent = Awaited<ReturnType<typeof import('./ttrpg-production-revision').reviewMcpTtrpgRevision>>
  | ({ kind: 'source' } & Awaited<ReturnType<typeof import('./ttrpg-production-revision').readMcpTtrpgRevisionSource>>['summary'])
type OpenWorldPlayerConsent = { location: string; label: string; description: string; baseSequence: number; quantity?: number;
  subject?: string; price?: { amount: number; currency: string }; branchCount?: number;
  media?: { mimeType: string; byteSize: number; assetHash: string } }
type OpenWorldCreatorConsent = { label: string; worldName?: string; releaseHash?: string; license?: string; warnings?: string[];
  draftHash?: string; sequence?: number; changes?: string[]; draft?: object; briefHash?: string;
  briefRevision?: number; productBoundary?: object; confirmBrief?: boolean; confirmPreflight?: boolean;
  preflight?: object; plan?: { rightsBasis: string; rightsNote: string; planHash: string; sourcePlanHash: string; taskCount: number };
  buildNumber?: number; evidence?: { kind: string; hash: string }; run?: object;
  quality?: import('./open-world-creator-quality').McpCreatorQualityReview;
  visual?: Awaited<ReturnType<typeof import('./open-world-creator-visual').checkMcpCreatorVisualConfirmation>>['review'];
  media?: Awaited<ReturnType<typeof import('./open-world-creator-media').previewMcpCreatorMediaPlan>>;
  rebuild?: Awaited<ReturnType<typeof import('./open-world-creator-recovery').previewMcpCreatorRebuild>>;
  pausedResume?: Awaited<ReturnType<typeof import('./open-world-creator-pause').checkMcpCreatorResume>>['review'];
  editControl?: Awaited<ReturnType<typeof import('./open-world-creator-edit').checkMcpCreatorEditControl>>['review'];
  publication?: Awaited<ReturnType<typeof import('./open-world-creator-release').previewMcpCreatorPublication>> & { label: string } }
type OpenWorldCreatorAcknowledgements = { brief?: TextOpenWorldCreatorBriefAcknowledgementsV1; preflight?: TextOpenWorldCreatorPreflightAcknowledgementV1;
  quality?: McpCreatorQualityChecks;
  media?: McpCreatorMediaAcknowledgement;
  repair?: boolean;
  edit?: import('./open-world-creator-edit').McpCreatorEditAcknowledgement;
  publication?: TextOpenWorldCreatorPublicationAcknowledgementV1 }
type AvgActionConsent = { scene?: string; text?: string; baseSequence: number;
  action: 'reach-beat' | 'choose' | 'item' | 'history' | 'media' | 'checkpoint' | 'fork' | 'save-delete'; entryCount?: number; branchCount?: number }
type ChatPlayerConsent = import('./chat-player').ChatPlayerReview
type TtrpgOpenConsent = import('./ttrpg-open').TtrpgOpenReview
type TtrpgScriptedConsent = import('./ttrpg-scripted').ScriptedTableReview
type TtrpgSaveConsent = import('./ttrpg-saves').TtrpgSaveReview
type FactConsent = {
  subject: string; predicate: string; value: string; quote?: string;
  decision?: McpToolArguments['storyforge_fact_decide']['decision']; conflicts?: { factId?: number; value: string; locked: boolean }[]
}
type LocationConsent = import('./locations').LocationReview
type GeographyConsent = import('./geography').McpGeographyReview
type GeographyPreviewConsent = import('./geography-preview').McpGeographyPreviewReview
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
  downstream?: { policy: string; tasks: string[]; models: { category: string; model: string; provider: string; destination: string }[] } }
type SceneGenerationConsent = { mode: 'scenes' | 'enhanced'; summary?: string; draft?: string; revisedDraft?: string; decision?: 'adopt' | 'reject' }
type AdaptationActionConsent = { stage: string; instruction?: string; manifestHash?: string; sourceUnits?: { key: string; label: string }[];
  targets?: string[]; decision?: 'adopt' | 'reject'; draft?: string; replaceDownstream?: boolean; recovery?: boolean;
  publication?: { label: string; version: number; sceneCount?: number; pageCount?: number; warnings: string[] }; episodeNumber?: number;
  sourceCount?: number; promptVersionHash?: string; provider?: string; visualInspection?: boolean; visualReviewPath?: string;
  rights?: McpToolArguments['storyforge_comic_media_upload']['rights']; image?: Blob;
  imageGeneration?: { warnings: string[]; count: number; width: number; height: number; regenerate: boolean; sentReferences: number } }
const APPROVAL_TIME_MS = 5 * 60 * 1000
const MAX_PENDING_APPROVALS = 8

function requiresAuthorFile(command: RequestedCommand) {
  const { name } = command
  return name === 'storyforge_project_import_backup' || name === 'storyforge_project_import_original'
    || name === 'storyforge_work_append_original' || name === 'storyforge_project_import_world_package'
    || name === 'storyforge_world_source_attach' || name === 'storyforge_world_map_reference_import'
    || name === 'storyforge_document_import_prepare' || name === 'storyforge_project_import_workspace_package'
    || name === 'storyforge_world_map_paint_import' || name === 'storyforge_comic_media_upload' || name === 'storyforge_motion_media_upload'
    || name === 'storyforge_adventure_package_import' || name === 'storyforge_avg_authoring_media_import' || name === 'storyforge_open_world_creator_media_stage'
    || name === 'storyforge_work_cover_upload'
    || name === 'storyforge_chat_authoring_card_import'
    || name === 'storyforge_chat_experience_import'
    || name === 'storyforge_workshop_install_file'
    || name === 'storyforge_document_reference_analysis_prepare'
    || name === 'storyforge_workspace_create_motion_drama_from_file'
    || (name === 'storyforge_adventure_author_content_revise' && !command.args.revisions)
    || (name === 'storyforge_adventure_author_media_revise' && command.args.change.kind === 'upload-replacement')
}

interface PendingRequest {
  command: RequestedCommand
  receipt: McpReceipt
  title: string
  target?: string
  mapPath?: string
  mapAdoptionOrigin?: string
  model?: Awaited<ReturnType<typeof captureMcpModel>>
  chatVisualModel?: Awaited<ReturnType<typeof import('./chat-visuals').prepareMcpChatVisualGeneration>>['model']
  chatReviewer?: Awaited<ReturnType<typeof captureMcpModel>>
  appearance?: Awaited<ReturnType<typeof previewMcpAppearance>>
  account?: McpAccountReview
  clientUpdate?: McpClientUpdateReview
  liveEditor?: PreparedMcpLiveChapterEditor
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
  builtinExample?: McpBuiltinExampleReview
  builtinExampleApprovalHash?: string
  workCoverImage?: string
  coverImageReview?: McpCoverImageReview
  reviewedCoverRouteHash?: string
  shortNovel?: ShortNovelConsent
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
  authorText?: AuthorTextConsent
  workNoteApprovalRevision?: string
  replacementUndoReviewHash?: string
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
  comic?: AdaptationActionConsent
  motion?: AdaptationActionConsent
  motionReviewHash?: string
  motionNativeReviewHash?: string
  comicReviewHash?: string
  comicImageReview?: Awaited<ReturnType<typeof import('./comic-media').previewMcpComicImageGeneration>>
  snapshot?: SnapshotConsent
  atlasPaint?: AtlasPaintConsent
  productBrief?: ProductBriefConsent
  productStart?: ProductStartConsent
  productPublish?: ProductPublishConsent
  productRuntime?: ProductRuntimeConsent
  productBlocker?: ProductBlockerConsent
  productResume?: ProductResumeConsent
  productTaskEvidence?: ProductTaskEvidenceConsent
  productQuality?: ProductQualityConsent
  productPlaytest?: ProductPlaytestConsent
  productPlaytestAttestation?: McpProductPlaytestAttestation
  productPerformance?: ProductPerformanceConsent
  productMedia?: ProductMediaConsent
  ttrpgProductionOriginal?: TtrpgProductionOriginalConsent
  ttrpgProductionRevision?: TtrpgProductionRevisionConsent
  openWorldPlayer?: OpenWorldPlayerConsent
  openWorldExperienceFeedback?: OpenWorldExperienceFeedbackConsent
  openWorldExperienceFeedbackDraft?: TextOpenWorldExperienceFeedbackDraftV1
  openWorldCreator?: OpenWorldCreatorConsent
  openWorldCreatorConsultationHash?: string
  openWorldCreatorStart?: { productionId: number; commandId: string }
  openWorldCreatorImages?: Awaited<ReturnType<typeof import('./open-world-creator-visual').checkMcpCreatorVisualConfirmation>>['originals']
  avgAction?: AvgActionConsent
  avgAuthoring?: AvgAuthoringConsent
  avgAudition?: { validate: (observation: McpAvgAudioObservation) => void; observation?: McpAvgAudioObservation }
  avgMediaRecovery?: { expectedRecoveryHash: string; openedImages: Set<string>; viewed: Set<string> }
  avgVisualPreparationHash?: string
  avgImageRetentionHash?: string
  townPlayer?: TownPlayerConsent
  adventurePlayer?: AdventurePlayerConsent
  adventureAuthorReview?: AdventureAuthorReviewConsent
  adventureAuthorReviewRevision?: string
  adventureContentRevision?: AdventureContentRevisionConsent
  adventureVisual?: AdventureVisualConsent
  adventureImagesRead?: Set<string>
  adventurePackage?: AdventurePackageConsent
  townAuthoring?: TownAuthoringConsent
  townBuild?: TownBuildConsent
  chatAuthoring?: ChatAuthoringConsent
  chatSourceContextHash?: string
  chatConsultation?: ChatConsultationConsent
  chatBuild?: ChatBuildConsent
  chatExperience?: ChatExperienceExportConsent
  chatUpgrade?: ChatUpgradeConsent
  chatPlayer?: ChatPlayerConsent
  ttrpgOpen?: TtrpgOpenConsent
  ttrpgScripted?: TtrpgScriptedConsent
  ttrpgScriptedWitness?: import('./ttrpg-scripted').ScriptedTableWitness
  ttrpgSave?: TtrpgSaveConsent
  ttrpgHostingModels?: import('./ttrpg-open').McpTtrpgHostingModels
  productProviderHash?: string
  sharing?: PackageConsent
  file?: PreparedImport
  fileSelection?: symbol
  folderSnapshotHandle?: FileSystemDirectoryHandle
  folderBinding?: { current: FileSystemDirectoryHandle | null; selected?: FileSystemDirectoryHandle }
  folderReviewPaths?: string[]
  folderProposedText?: string
  folderRestore?: PreparedMcpFolderRestore
  cloudBackupRestore?: import('./cloud-backup').PreparedMcpCloudBackupRestore
  cloudBackupUpload?: import('./cloud-backup-upload').PreparedMcpCloudBackupUpload
  cloudBackupControl?: PreparedMcpDeviceCloudBackupControl
  cloudBackupEndWaiting?: ReturnType<typeof import('./cloud-backup-upload').reviewMcpCloudBackupEndWaiting>
  communitySubmission?: PreparedMcpCommunitySubmission
  communityAction?: PreparedMcpCommunityAction
  communityLfgChange?: McpLfgChangeReview
  communityLfgRoom?: McpLfgRoomReview
  onlineSetup?: McpOnlineSetupReview
  onlineCommand?: McpOnlineCommandReview
  onlineConnection?: McpOnlineConnectionReview
  onlineManagement?: McpOnlineManagementReview
  feedbackReport?: McpFeedbackReportReview
  feedbackDiagnostics?: string
  feedbackAction?: McpFeedbackActionReview
  feedbackImages?: FeedbackImage[]
}

export interface McpApproval {
  operationId: string
  name: RequestedCommand['name']
  title: string
  target?: string
  mapPath?: string
  model?: { model: string; provider: string; destination: string }
  mapMode?: 'voronoi' | 'atlas'
  candidate?: { runId: number; hash: string }
  creation?: { product: string; description?: string; targetWordCount?: number; chatMode?: 'classic' | 'story-preview' }
  worldRevision?: { hash: string; sections?: string[] }
  format?: string
  view?: string
  search?: { query: string; kind?: string }
  metadata?: { title: string; description: string }
  production?: { action: string; expectedStateRevision: number }
  productBlocker?: ProductBlockerConsent
  productResume?: ProductResumeConsent
  productTaskEvidence?: ProductTaskEvidenceConsent
  productQuality?: ProductQualityConsent
  productPlaytest?: ProductPlaytestConsent
  productPerformance?: ProductPerformanceConsent
  productMedia?: ProductMediaConsent
  ttrpgProductionOriginal?: TtrpgProductionOriginalConsent
  ttrpgProductionRevision?: TtrpgProductionRevisionConsent
  derivation?: { worldName: string; publish: boolean; sourcePreviewHash: string }
  atlas?: AtlasConsent
  shortNovel?: ShortNovelConsent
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
  productBrief?: ProductBriefConsent
  productStart?: ProductStartConsent
  productPublish?: ProductPublishConsent
  productRuntime?: ProductRuntimeConsent
  openWorldPlayer?: OpenWorldPlayerConsent
  openWorldExperienceFeedback?: OpenWorldExperienceFeedbackConsent
  openWorldCreator?: OpenWorldCreatorConsent
  avgAction?: AvgActionConsent
  avgAuthoring?: AvgAuthoringConsent
  townPlayer?: TownPlayerConsent
  adventurePlayer?: AdventurePlayerConsent
  adventureAuthorReview?: AdventureAuthorReviewConsent
  adventureContentRevision?: AdventureContentRevisionConsent
  selectAdventureContentRevisionFile?: boolean
  adventureVisual?: AdventureVisualConsent['review']
  adventurePackage?: AdventurePackageConsent
  townAuthoring?: TownAuthoringConsent
  townBuild?: TownBuildConsent
  chatAuthoring?: ChatAuthoringConsent
  chatConsultation?: ChatConsultationConsent
  chatBuild?: ChatBuildConsent
  chatExperience?: ChatExperienceExportConsent
  chatUpgrade?: ChatUpgradeConsent
  chatPlayer?: ChatPlayerConsent
  ttrpgOpen?: TtrpgOpenConsent
  ttrpgScripted?: TtrpgScriptedConsent
  ttrpgSave?: TtrpgSaveConsent
  appearance?: Awaited<ReturnType<typeof previewMcpAppearance>>
  account?: McpAccountReview
  clientUpdate?: McpClientUpdateReview
  liveEditor?: PreparedMcpLiveChapterEditor['review']
  modelSettings?: McpModelSettingsReview
  usageClear?: McpUsageClearReview
  promptAsset?: McpPromptAssetReview
  promptWorkflow?: McpPromptWorkflowReview
  styleLearning?: McpStyleReview
  styleProfile?: McpStyleProfileReview
  referenceAnalysis?: McpReferenceAnalysisReview
  referenceSource?: McpReferenceSourceReview
  styleCalibration?: McpStyleCalibrationReview
  builtinExample?: McpBuiltinExampleReview
  workCoverImage?: string
  coverImageReview?: McpCoverImageReview
  sharing?: PackageConsent
  folderBinding?: { currentName?: string; selectedName?: string }
  folderReviewPaths?: string[]
  folderProposedText?: string
  folderRestore?: PreparedMcpFolderRestore['preview']
  cloudBackupRestore?: import('./cloud-backup').PreparedMcpCloudBackupRestore['review']
  cloudBackupUpload?: import('./cloud-backup-upload').PreparedMcpCloudBackupUpload['review']
  cloudBackupControl?: PreparedMcpDeviceCloudBackupControl['review']
  cloudBackupEndWaiting?: ReturnType<typeof import('./cloud-backup-upload').reviewMcpCloudBackupEndWaiting>
  communitySubmission?: PreparedMcpCommunitySubmission['review']
  communityAction?: PreparedMcpCommunityAction['review']
  communityLfgChange?: McpLfgChangeReview
  communityLfgRoom?: McpLfgRoomReview
  onlineSetup?: McpOnlineSetupReview
  onlineCommand?: McpOnlineCommandReview
  onlineConnection?: McpOnlineConnectionReview
  onlineManagement?: McpOnlineManagementReview
  feedbackReport?: McpFeedbackReportReview
  feedbackDiagnostics?: string
  feedbackAction?: McpFeedbackActionReview
  feedbackImages?: FeedbackImage[]
  file?: Omit<PreparedMcpBackup, 'data'> | Omit<PreparedMcpOriginal, 'original'> | Omit<PreparedMcpWorldPackage, 'wire'>
    | Omit<PreparedMcpAtlasReference, 'layout'> | Omit<PreparedMcpDocument, 'file' | 'extracted'>
    | (Omit<PreparedMcpAtlasPaint, 'art' | 'oldArtHash'> & { image: string })
    | Omit<PreparedMcpWorkspacePackage, 'pkg'> | (Omit<PreparedMcpComicMedia, 'data'> & { image: Blob }) | Omit<PreparedMcpAdventurePackage, 'candidate'>
    | Omit<PreparedMcpAvgAuthorMedia, 'data'> | Omit<PreparedMcpCreatorMedia, 'data'>
    | (Omit<PreparedMcpMotionMedia, 'data'> & { media: Blob })
    | Omit<PreparedMcpMotionNovel, 'source'>
    | Omit<PreparedMcpAdventureContentRevision, 'revisions' | 'reviewed'>
    | (Omit<PreparedMcpAdventureMediaReplacement, 'file' | 'revision'> & { image: Blob })
    | PreparedMcpWorkCover | Omit<PreparedMcpReferenceSource, 'plan'> | Omit<PreparedMcpWorkshopPackage, 'bytes'> | PreparedMcpChatCard | PreparedMcpChatExperience
}

function modelPreview(model: McpApproval['model']): McpApproval['model'] {
  if (model) return { model: model.model, provider: model.provider, destination: model.destination }
}

function filePreview(file: PreparedImport): NonNullable<McpApproval['file']> {
  if (file.kind === 'work-cover' || file.kind === 'chat-card' || file.kind === 'chat-experience') return file
  if (file.kind === 'adventure-content-revision') {
    const { revisions: _revisions, reviewed: _reviewed, ...preview } = file
    return preview
  }
  if (file.kind === 'adventure-media-replacement') {
    const { file: image, revision: _revision, ...preview } = file
    return { ...preview, image }
  }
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
    const { file: _file, extracted: _extracted, ...preview } = file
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
  if (file.kind === 'adventure-package') {
    const { candidate: _candidate, ...preview } = file
    return preview
  }
  if (file.kind === 'avg-author-media' || file.kind === 'creator-media') {
    const { data: _data, ...preview } = file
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

export interface McpPerformanceLabActivity {
  operationId: string
  title: string
  buildNumber: number
  durationMs: number
  progress: import('../product-production/in-app-browser-performance-lab').InAppBrowserPerformanceLabProgressV1 | null
  stopping: boolean
}

export class McpApplication {
  private readonly pending = new Map<string, PendingRequest>()
  private readonly creatorPreflights = new Map<string, McpOpenWorldCreatorPreflight>()
  private readonly creatorCalibrationFailures = new Map<string, { productionId: number; buildId: number;
    diagnostic: import('../open-world/creator-quality-calibration').TextOpenWorldCreatorCalibrationOutputFailureV1 }>()
  private readonly executing = new Set<string>()
  private readonly extensionToolWaits = new Map<string, { controller: AbortController; done: Promise<McpResult> }>()
  private readonly voiceActivities = new Map<string, Pick<ReturnType<typeof observeMcpVoice>, 'read' | 'stop'> & { done: Promise<void> }>()
  private longformVoiceCapture?: { transcript?: McpVoiceTranscript }
  private performanceLab?: { activity: McpPerformanceLabActivity; controller: AbortController; done: Promise<McpResult> }
  private readonly productMediaScans = new Map<string, { controller: AbortController; done: Promise<McpResult>;
    progress: { completed: number; total: number } }>()
  private readonly attachments = new McpAttachments()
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

  private approvedCreatorPreflight(operationId: string) {
    const reviewed = this.creatorPreflights.get(operationId)
    if (!reviewed) throw new McpActionError('conflict', 'Confirm the native model and budget in this authorized window before previewing a Build.')
    return reviewed
  }

  private async readCreatorCalibrationFailure(owner: Awaited<ReturnType<typeof readAuthorizedWorkspace>>,
    input: McpToolArguments['storyforge_open_world_creator_calibration_failure_read']) {
    const retained = this.creatorCalibrationFailures.get(input.calibrationOperationId)
    if (!retained || retained.productionId !== input.productionId || retained.buildId !== input.buildId
      || retained.diagnostic.outputHash !== input.outputHash) throw mcpUnavailable()
    const { requireOwnedCreatorBuild } = await import('./open-world-creator-build')
    const build = await requireOwnedCreatorBuild(owner, input)
    if (build.packageHash !== retained.diagnostic.buildPackageHash) throw mcpUnavailable()
    const { serializeTextOpenWorldCreatorCalibrationFailuresV1 } = await import('../open-world/creator-quality-calibration')
    const blob = new Blob([serializeTextOpenWorldCreatorCalibrationFailuresV1([retained.diagnostic])], { type: 'application/json;charset=utf-8' })
    return { blob, buildNumber: build.buildNumber, contentHash: await hashMcpFile(blob, this.auth.signal) }
  }

  private async withProseStream(action: (stream: Pick<UseAIStreamReturn, 'start'>) => Promise<McpResult>) {
    if (this.proseStreamActive) throw new McpActionError('conflict', 'This authorized window already has an active chapter task.')
    this.proseStreamActive = true
    try { return await action(this.proseStream) }
    finally { this.proseStreamActive = false }
  }

  private async withProductPerformanceLab(owner: Awaited<ReturnType<typeof readAuthorizedWorkspace>>,
    input: McpToolArguments['storyforge_product_production_performance_start'], reviewed: ProductPerformanceConsent, operationId: string) {
    if (this.performanceLab) throw new McpActionError('conflict', 'This window already has an active browser performance lab.')
    const host = this.performanceSurface?.getHost()
    if (!host?.isConnected) throw mcpUnavailable()
    if (Date.now() + reviewed.durationMs >= this.auth.expiresAt) {
      throw new McpActionError('conflict', 'Authorize the StoryForge window again to give the full browser measurement time to finish.')
    }
    const controller = new AbortController()
    const revoke = () => controller.abort()
    this.auth.signal.addEventListener('abort', revoke, { once: true })
    if (this.auth.signal.aborted) revoke()
    const activity: McpPerformanceLabActivity = { operationId, title: reviewed.title, buildNumber: reviewed.buildNumber,
      durationMs: reviewed.durationMs, progress: null, stopping: false }
    const done: Promise<McpResult> = Promise.resolve().then(async () => {
      const { runMcpProductionPerformance, recoverMcpProductionPerformance } = await import('./production-quality')
      try {
        return await runMcpProductionPerformance(owner, { ...this.auth, signal: controller.signal }, input, reviewed, operationId, host, progress => {
          active.activity = { ...active.activity, progress }
          this.performanceSurface?.onActivity(active.activity)
        })
      } catch (error) {
        if (!controller.signal.aborted || this.auth.signal.aborted) throw error
        const actual = await recoverMcpProductionPerformance(await readAuthorizedWorkspace(this.auth), input, operationId)
        return actual ? { state: 'committed', result: actual } : { state: 'cancelled' }
      }
    })
    const active = { activity, controller, done }
    this.performanceLab = active
    this.performanceSurface?.onActivity(active.activity)
    try { return await done }
    finally {
      this.auth.signal.removeEventListener('abort', revoke)
      if (this.performanceLab === active) {
        this.performanceLab = undefined
        this.performanceSurface?.onActivity(null)
      }
    }
  }

  private async withProductMediaScan(owner: Awaited<ReturnType<typeof readAuthorizedWorkspace>>,
    input: McpToolArguments['storyforge_product_production_media_verify'], reviewed: ProductMediaConsent, operationId: string) {
    const controller = new AbortController()
    const signal = AbortSignal.any([controller.signal, this.auth.signal])
    const progress = { completed: 0, total: reviewed.assetCount }
    const done = (async (): Promise<McpResult> => {
      const { verifyMcpProductionMedia, recoverMcpProductionMedia } = await import('./production-quality')
      try {
        const result = await verifyMcpProductionMedia(owner, { ...this.auth, signal }, input, reviewed, operationId, completed => {
          progress.completed = completed
        })
        return { state: 'committed', result }
      } catch (error) {
        if (!controller.signal.aborted || this.auth.signal.aborted) throw error
        const actual = await recoverMcpProductionMedia(await readAuthorizedWorkspace(this.auth), input, operationId)
        return actual ? { state: 'committed', result: actual } : { state: 'cancelled' }
      }
    })()
    this.productMediaScans.set(operationId, { controller, done, progress })
    try { return await done }
    finally { this.productMediaScans.delete(operationId) }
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
    private readonly performanceSurface?: {
      getHost: () => HTMLElement | null
      onActivity: (activity: McpPerformanceLabActivity | null) => void
    },
  ) {}

  dispose() {
    this.performanceLab?.controller.abort()
    this.longformVoiceCapture = undefined
    for (const voice of this.voiceActivities.values()) voice.stop()
    for (const scan of this.productMediaScans.values()) scan.controller.abort()
    this.pending.clear()
    this.creatorCalibrationFailures.clear()
    this.attachments.clear()
    this.atlasPaintCandidates?.clear()
    this.styleCalibrationDrafts?.clear()
    this.publishApprovals()
  }

  async readVisualApprovalImage(id: string, key: string) {
    const pending = this.pending.get(id)
    if (!pending || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    const creatorAsset = pending.openWorldCreatorImages?.find(item => item.artifactKey === key)
    const adventureAsset = pending.adventureVisual?.originals.find(item => item.assetKey === key)
    if (!creatorAsset && !adventureAsset) throw mcpUnavailable()
    const owner = await readAuthorizedWorkspace(this.auth)
    const blob = adventureAsset
      ? await (await import('./adventure-visual-review')).readMcpAdventureVisualImageBytes(owner, adventureAsset)
      : await (await import('./open-world-creator-visual')).readMcpCreatorVisualImageBytes(owner, creatorAsset!)
    assertMcpAuthorization(this.auth)
    if (this.pending.get(id) !== pending) throw mcpUnavailable()
    if (adventureAsset) pending.adventureImagesRead?.add(key)
    return blob
  }

  async readAvgApprovalAudio(id: string) {
    const pending = this.pending.get(id)
    if (pending?.command.name !== 'storyforge_avg_authoring_media_candidate_stage'
      || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.executing.has(id)) throw mcpUnavailable()
    const { previewMcpAvgMediaStage } = await import('./avg-media-stage')
    const { action, review } = await previewMcpAvgMediaStage(await readAuthorizedWorkspace(this.auth), pending.command.args)
    if (!action.prepareAudition || review.artifact.hash !== pending.avgAuthoring?.artifact?.hash) throw mcpUnavailable()
    const { source, validate } = await action.prepareAudition()
    assertMcpAuthorization(this.auth)
    if (this.pending.get(id) !== pending || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) throw mcpUnavailable()
    pending.avgAudition = { validate }
    return source
  }

  observeAvgApprovalAudio(id: string, proof: McpAvgAudioObservation | null) {
    const audition = this.pending.get(id)?.avgAudition
    if (!audition || this.executing.has(id) || this.auth.signal.aborted) return false
    audition.observation = undefined
    if (!proof) return false
    try { audition.validate(proof) } catch { return false }
    audition.observation = proof
    return true
  }

  async readAvgMediaRecoveryApprovalOriginal(id: string, kind: 'voice' | 'image', requirementKey: string) {
    const pending = this.pending.get(id)
    if (!pending || (pending.command.name !== 'storyforge_avg_authoring_voice_recovery_prepare' && pending.command.name !== 'storyforge_avg_authoring_image_recovery_prepare')
      || !pending.avgMediaRecovery
      || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.executing.has(id)) throw mcpUnavailable()
    const { readMcpAvgMediaRecoveryOriginal } = await import('./avg-media-recovery')
    const media = await readMcpAvgMediaRecoveryOriginal(await readAuthorizedWorkspace(this.auth), pending.command.args, kind, requirementKey)
    await readAuthorizedWorkspace(this.auth)
    if (this.pending.get(id) !== pending || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now() || this.executing.has(id)) throw mcpUnavailable()
    if (kind === 'image') pending.avgMediaRecovery.openedImages.add(requirementKey)
    else pending.avgMediaRecovery.viewed.add(`voice:${requirementKey}`)
    return media
  }

  observeAvgMediaRecoveryApprovalImage(id: string, requirementKey: string) {
    const pending = this.pending.get(id)
    if (!pending?.avgMediaRecovery?.openedImages.has(requirementKey) || pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()
      || this.executing.has(id) || this.auth.signal.aborted) return false
    pending.avgMediaRecovery.viewed.add(`image:${requirementKey}`)
    return true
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
    this.onApprovals([...this.pending.values()].map(({ command, receipt, title, target, mapPath, model, chatVisualModel, appearance, account, clientUpdate, liveEditor, modelSettings, usageClear, promptAsset, promptWorkflow, styleLearning, styleProfile, referenceAnalysis, referenceSource, styleCalibration, builtinExample, workCoverImage, coverImageReview, shortNovel, shortNovelExpansion, workspaceDeletion, worldWorkSelection, workshop, extensionChange, extensionRecord, extensionTool, extensionAi, extensionPublication, extensionPublicationRead, workshopWorkflow, longformDraft, longformBook, longformConversation, longformCandidate, worldview, adaptation, document, authorText, outline, outlineGeneration, outlineBatch, detailedScene, sceneOutlineBatch, chunkedOutline, chapterOpening, sceneGeneration, selectionEdit, prose, fact, knowledge, inventory, inventoryExtraction, stateCard, emotionBeat, sceneVerification, chapterImpact, impactHandoff, impactPatch, impactRebuild, impactRegeneration, consistencyAudit, qualityReview, inspiration, creativeRules, chapterMemory, chapterMemoryGeneration, location, geography, geographyPreview, codex, codexCategory, codexProduction, character, characterDriven, storyArc, nodeFlow, history, historyDraft, historyAnalysis, historyText, worldOriginRun, foreshadow, foreshadowSuggestion, cultivationProgress, storyTimeline, storyTimelineExtraction, worldStructure, worldMapManual, worldMapRecovery, powerManual, worldRules, locationExtraction, screenplay, comic, comicImageReview, motion, snapshot, atlasPaint, productBrief, productStart, productPublish, productRuntime, productBlocker, productResume, productTaskEvidence, productQuality, productPlaytest, productPerformance, productMedia, ttrpgProductionOriginal, ttrpgProductionRevision, openWorldPlayer, openWorldExperienceFeedback, openWorldCreator, avgAction, avgAuthoring, adventurePlayer, adventureAuthorReview, adventureContentRevision, adventureVisual, adventurePackage, townPlayer, townAuthoring, townBuild, chatAuthoring, chatConsultation, chatBuild, chatExperience, chatUpgrade, chatPlayer, ttrpgOpen, ttrpgScripted, ttrpgSave, sharing, folderBinding, folderReviewPaths, folderProposedText, folderRestore, cloudBackupRestore, cloudBackupUpload, cloudBackupControl, cloudBackupEndWaiting, communitySubmission, communityAction, communityLfgChange, communityLfgRoom, onlineSetup, onlineCommand, onlineConnection, onlineManagement, feedbackReport, feedbackDiagnostics, feedbackAction, feedbackImages, file }) => ({
      operationId: receipt.id, name: command.name, title, target, mapPath,
      model: modelPreview(model ?? chatVisualModel ?? comicImageReview?.model),
      mapMode: command.name === 'storyforge_world_map_generate' ? command.args.mode : undefined,
      candidate: 'candidateHash' in command.args && 'runId' in command.args ? { runId: command.args.runId, hash: command.args.candidateHash } : undefined,
      creation: command.name === 'storyforge_workspace_create' ? {
        product: command.args.product, description: command.args.description, targetWordCount: command.args.targetWordCount,
        chatMode: command.args.product === 'character-interaction' ? command.args.chatMode ?? 'classic' : undefined,
      } : undefined,
      worldRevision: 'revisionHash' in command.args ? {
        hash: command.args.revisionHash, sections: 'sections' in command.args ? command.args.sections : undefined,
      } : command.name === 'storyforge_short_novel_release_publish' ? { hash: command.args.previewHash } : undefined,
      format: 'format' in command.args ? command.args.format : undefined,
      view: command.name === 'storyforge_workspace_open' ? command.args.page : undefined,
      search: command.name === 'storyforge_workspace_search' ? { query: command.args.query, kind: command.args.kind } : undefined,
      metadata: command.name === 'storyforge_workspace_update_metadata'
        ? { title: command.args.title, description: command.args.description } : undefined,
      production: command.name === 'storyforge_product_production_control'
        ? { action: command.args.action, expectedStateRevision: command.args.expectedStateRevision } : undefined,
      productBlocker,
      productResume,
      productTaskEvidence,
      productQuality,
      productPlaytest,
      productPerformance,
      productMedia,
      openWorldExperienceFeedback,
      ttrpgProductionOriginal,
      ttrpgProductionRevision,
      derivation: command.name === 'storyforge_work_world_derive' ? {
        worldName: command.args.targetName ?? (target ? target + ' · 世界' : ''), publish: command.args.publish === true,
        sourcePreviewHash: command.args.sourcePreviewHash,
      } : undefined,
      atlas: command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export' ? command.args : undefined,
      shortNovel,
      worldview,
      adaptation,
      document,
      authorText,
      snapshot,
      atlasPaint,
      productBrief,
      productStart,
      productPublish,
      productRuntime,
      openWorldPlayer,
      openWorldCreator,
      avgAction,
      avgAuthoring,
      adventurePlayer,
      adventureAuthorReview,
      adventureContentRevision,
      selectAdventureContentRevisionFile: command.name === 'storyforge_adventure_author_content_revise' && !command.args.revisions,
      adventureVisual: adventureVisual?.review,
      adventurePackage,
      townPlayer,
      townAuthoring,
      townBuild,
      chatAuthoring,
      chatConsultation,
      chatBuild,
      chatExperience,
      chatUpgrade,
      chatPlayer,
      ttrpgOpen,
      ttrpgScripted,
      ttrpgSave,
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
      modelSettings,
      usageClear,
      promptAsset,
      promptWorkflow,
      styleLearning,
      styleProfile,
      referenceAnalysis,
      referenceSource,
      styleCalibration,
      builtinExample,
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
      folderBinding: folderBinding && { currentName: folderBinding.current?.name, selectedName: folderBinding.selected?.name },
      folderReviewPaths,
      folderProposedText,
      folderRestore: folderRestore?.preview,
      cloudBackupRestore: cloudBackupRestore?.review,
      cloudBackupUpload: cloudBackupUpload?.review,
      cloudBackupControl: cloudBackupControl?.review,
      cloudBackupEndWaiting,
      communitySubmission: communitySubmission?.review,
      communityAction: communityAction?.review,
      communityLfgChange,
      communityLfgRoom,
      onlineSetup,
      onlineCommand,
      onlineConnection,
      onlineManagement,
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
      const command = parseMcpTool(this.auth.capability, name, args, this.auth.product)
      if (!command.ok) return { state: command.state, message: command.message }
      const managesOperation = name === 'storyforge_operation_get' || name === 'storyforge_operation_cancel'
      if (this.auth.communityRecruitment && managesOperation) {
        const { assertMcpCommunityRecruitmentAccess } = await import('./community-recruitment')
        assertMcpCommunityRecruitmentAccess(this.auth)
      }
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
          const { inspectMcpWorkspaceDeletion } = await import('./workspace-deletion')
          result = { state: 'available', result: await inspectMcpWorkspaceDeletion(this.auth, command.args.target) }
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
          result = { state: 'available', result: (await readMcpWorkspaceFolderCheck(owner!, this.auth)).status }
          break
        }
        case 'storyforge_device_examples_list':
        case 'storyforge_device_example_saves':
        case 'storyforge_device_example_state': {
          const native = await import('./builtin-examples')
          const example = command.name === 'storyforge_device_examples_list' ? await native.listMcpBuiltinExamples(this.auth)
            : command.name === 'storyforge_device_example_saves' ? await native.listMcpBuiltinExampleSaves(this.auth, command.args.exampleId)
              : await native.readMcpBuiltinExampleState(this.auth, command.args)
          result = { state: 'available', result: example }
          break
        }
        case 'storyforge_device_example_checkpoint_list': {
          const { listMcpBuiltinExampleCheckpoints } = await import('./builtin-examples')
          result = { state: 'available', result: await listMcpBuiltinExampleCheckpoints(this.auth, command.args) }
          break
        }
        case 'storyforge_device_example_media_list': {
          const { listMcpBuiltinExampleMedia } = await import('./builtin-examples')
          result = { state: 'available', result: await listMcpBuiltinExampleMedia(this.auth, command.args) }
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
        case 'storyforge_world_map_atlas_describe': {
          const { describeMcpAtlas } = await import('./atlas')
          result = { state: 'available', result: await describeMcpAtlas(owner!, command.args) }
          break
        }
        case 'storyforge_world_map_paint_state': {
          const { describeMcpPaintState } = await import('./atlas-paint')
          result = { state: 'available', result: await describeMcpPaintState(owner!, command.args) }
          break
        }
        case 'storyforge_work_release_list': {
          const { listMcpWorkReleases } = await import('./product-exports')
          result = { state: 'available', result: await listMcpWorkReleases(owner!, command.args.beforeVersion) }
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
        case 'storyforge_work_chapter_list': {
          const { listMcpChapters } = await import('./chapters')
          result = { state: 'available', result: await listMcpChapters(owner!, command.args.afterChapterId) }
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
        case 'storyforge_work_chapter_after_status': {
          const { getMcpChapterAfterStatus } = await import('./chapter-after')
          result = { state: 'available', result: await getMcpChapterAfterStatus(owner!, command.args) }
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
        case 'storyforge_ttrpg_online_room_status': {
          const { readMcpOnlineRoom } = await import('./online-room')
          result = { state: 'available', result: await readMcpOnlineRoom(this.auth, command.args) }
          break
        }
        case 'storyforge_ttrpg_online_room_events': {
          const { readMcpOnlineRoomEvents } = await import('./online-room')
          result = { state: 'available', result: await readMcpOnlineRoomEvents(this.auth, command.args) }
          break
        }
        case 'storyforge_ttrpg_online_room_members': {
          const { readMcpOnlineMembers } = await import('./online-room')
          result = { state: 'available', result: await readMcpOnlineMembers(this.auth, command.args) }
          break
        }
        case 'storyforge_community_lfg_discover': {
          const { discoverMcpCommunityLfg } = await import('./community-recruitment')
          result = { state: 'available', result: await discoverMcpCommunityLfg(this.auth, command.args) }
          break
        }
        case 'storyforge_community_lfg_my_activity': {
          const { readMcpCommunityLfgActivity } = await import('./community-recruitment')
          result = { state: 'available', result: await readMcpCommunityLfgActivity(this.auth) }
          break
        }
        case 'storyforge_community_lfg_host_status': {
          const { readMcpCommunityLfgHost } = await import('./community-recruitment')
          result = { state: 'available', result: await readMcpCommunityLfgHost(this.auth, command.args.postId) }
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
        case 'storyforge_product_catalog_list': {
          const { listMcpProductCatalog } = await import('./production')
          result = { state: 'available', result: listMcpProductCatalog() }
          break
        }
        case 'storyforge_product_production_source_list': {
          const { listMcpProductSources } = await import('./production')
          result = { state: 'available', result: await listMcpProductSources(owner!, this.auth, command.args) }
          break
        }
        case 'storyforge_product_production_start_preview': {
          const { readMcpProductionStart } = await import('./production')
          result = { state: 'available', result: await readMcpProductionStart(owner!, command.args.productionId) }
          break
        }
        case 'storyforge_product_production_progress': {
          const { readMcpProductionProgress } = await import('./production')
          result = { state: 'available', result: await readMcpProductionProgress(owner!, command.args) }
          break
        }
        case 'storyforge_product_production_release_preview': {
          const { previewMcpProductPublication } = await import('./production')
          result = { state: 'available', result: await previewMcpProductPublication(owner!, command.args) }
          break
        }
        case 'storyforge_product_runtime_list': {
          const { listMcpRuntimes } = await import('./runtime')
          result = { state: 'available', result: await listMcpRuntimes(owner!, command.args.beforeSessionId) }
          break
        }
        case 'storyforge_product_runtime_get': {
          const { readMcpRuntime } = await import('./runtime')
          result = { state: 'available', result: await readMcpRuntime(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_avg_authoring_get': {
          const { readMcpAvgDraft } = await import('./avg-authoring')
          result = { state: 'available', result: (await readMcpAvgDraft(owner!)).summary }
          break
        }
        case 'storyforge_avg_authoring_sound_get': {
          const { readMcpAvgSoundDraft } = await import('./avg-authoring')
          result = { state: 'available', result: await readMcpAvgSoundDraft(owner!) }
          break
        }
        case 'storyforge_avg_authoring_voice_get': {
          const { readMcpAvgVoiceDraft } = await import('./avg-authoring')
          result = { state: 'available', result: await readMcpAvgVoiceDraft(owner!) }
          break
        }
        case 'storyforge_avg_authoring_voice_recovery_options': {
          const { readMcpAvgVoiceRecoveryOptions } = await import('./avg-media-recovery')
          result = { state: 'available', result: await readMcpAvgVoiceRecoveryOptions(owner!, command.args) }
          break
        }
        case 'storyforge_avg_authoring_image_recovery_options': {
          const { readMcpAvgImageRecoveryOptions } = await import('./avg-media-recovery')
          result = { state: 'available', result: await readMcpAvgImageRecoveryOptions(owner!, command.args) }
          break
        }
        case 'storyforge_avg_authoring_media_list': {
          const { listMcpAvgAuthorMedia } = await import('./avg-authoring-media')
          result = { state: 'available', result: await listMcpAvgAuthorMedia(owner!, command.args.beforeId) }
          break
        }
        case 'storyforge_avg_authoring_media_candidate_list': {
          const { listMcpAvgMediaCandidates } = await import('./avg-media-candidates')
          result = { state: 'available', result: await listMcpAvgMediaCandidates(owner!, command.args) }
          break
        }
        case 'storyforge_avg_authoring_prototype_evidence': {
          const { readMcpAvgPrototypeEvidence } = await import('./avg-prototype')
          result = { state: 'available', result: await readMcpAvgPrototypeEvidence(owner!, command.args) }
          break
        }
        case 'storyforge_avg_authoring_assembly_inputs': {
          const { listMcpAvgAssemblyInputs } = await import('./avg-assembly-input')
          result = { state: 'available', result: await listMcpAvgAssemblyInputs(owner!, command.args) }
          break
        }
        case 'storyforge_avg_player_view': {
          const { readMcpAvgPlayback } = await import('./avg-player')
          result = { state: 'available', result: await readMcpAvgPlayback(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_avg_player_media_list': {
          const { listMcpAvgMedia } = await import('./avg-media')
          result = { state: 'available', result: await listMcpAvgMedia(owner!, command.args) }
          break
        }
        case 'storyforge_avg_player_checkpoint_list': {
          const { listMcpAvgCheckpoints } = await import('./avg-save-data')
          result = { state: 'available', result: await listMcpAvgCheckpoints(owner!, command.args) }
          break
        }
        case 'storyforge_avg_player_save_delete_preview': {
          const { getMcpAvgSaveRemoval } = await import('./avg-save-data')
          result = { state: 'available', result: (await getMcpAvgSaveRemoval(owner!, command.args.sessionId)).summary }
          break
        }
        case 'storyforge_open_world_player_view': {
          const { readMcpOpenWorldPlayer } = await import('./open-world-player')
          result = { state: 'available', result: await readMcpOpenWorldPlayer(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_player_media_list': {
          const { listMcpOpenWorldPlayerMedia } = await import('./open-world-player-media')
          result = { state: 'available', result: await listMcpOpenWorldPlayerMedia(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_open_world_player_experience':
        case 'storyforge_device_example_experience': {
          const { readMcpOpenWorldExperience } = await import('./open-world-experience-feedback')
          const { readAuthorizedMcpOpenWorldPlayer } = await import('./open-world-player')
          const experienceOwner = command.name === 'storyforge_device_example_experience'
            ? await readAuthorizedMcpOpenWorldPlayer(this.auth, command.args) : owner!
          result = { state: 'available', result: await readMcpOpenWorldExperience(experienceOwner, command.args) }
          break
        }
        case 'storyforge_open_world_player_tutorial_get':
        case 'storyforge_device_example_tutorial_get': {
          const { readMcpOpenWorldTutorial } = await import('./open-world-tutorial')
          result = { state: 'available', result: await readMcpOpenWorldTutorial(this.auth, command.args) }
          break
        }
        case 'storyforge_open_world_player_pending': {
          const { readMcpOpenWorldPending } = await import('./open-world-player')
          result = { state: 'available', result: await readMcpOpenWorldPending(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_open_world_player_model_status': {
          const { readMcpOpenWorldPlayerModelStatus } = await import('./open-world-player-model')
          result = { state: 'available', result: await readMcpOpenWorldPlayerModelStatus(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_player_director_get': {
          const { readMcpOpenWorldDirectorPreference } = await import('./open-world-director')
          result = { state: 'available', result: await readMcpOpenWorldDirectorPreference(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_open_world_player_saves': {
          const { listMcpOpenWorldSaves } = await import('./open-world-saves')
          result = { state: 'available', result: await listMcpOpenWorldSaves(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_open_world_player_head_inspect': {
          const { inspectMcpOpenWorldRuntimeHead } = await import('./open-world-saves')
          result = { state: 'available', result: await inspectMcpOpenWorldRuntimeHead(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_open_world_player_checkpoint_list': {
          const { listMcpOpenWorldCheckpoints } = await import('./open-world-saves')
          result = { state: 'available', result: await listMcpOpenWorldCheckpoints(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_player_checkpoint_inspect': {
          const { inspectMcpOpenWorldCheckpoint } = await import('./open-world-saves')
          result = { state: 'available', result: await inspectMcpOpenWorldCheckpoint(owner!, command.args.sessionId, command.args.checkpointId) }
          break
        }
        case 'storyforge_open_world_player_save_delete_preview': {
          const { getMcpOpenWorldSaveDeletion } = await import('./open-world-saves')
          result = { state: 'available', result: (await getMcpOpenWorldSaveDeletion(owner!, command.args.sessionId)).summary }
          break
        }
        case 'storyforge_open_world_player_migration_preview': {
          const { getMcpOpenWorldMigration } = await import('./open-world-migration')
          result = { state: 'available', result: (await getMcpOpenWorldMigration(owner!, command.args)).preview }
          break
        }
        case 'storyforge_open_world_creator_source_list': {
          const { listMcpOpenWorldCreatorSources } = await import('./open-world-creator')
          result = { state: 'available', result: await listMcpOpenWorldCreatorSources(owner!) }
          break
        }
        case 'storyforge_open_world_creator_source_inspect': {
          const { getMcpOpenWorldCreatorSource } = await import('./open-world-creator')
          result = { state: 'available', result: await getMcpOpenWorldCreatorSource(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_get': {
          const { readLatestMcpOpenWorldCreator, readMcpOpenWorldCreator } = await import('./open-world-creator')
          result = { state: 'available', result: command.args.conversationId === undefined ? await readLatestMcpOpenWorldCreator(owner!)
            : (await readMcpOpenWorldCreator(owner!, command.args.conversationId)).summary }
          break
        }
        case 'storyforge_open_world_creator_consultation_list': {
          const { listMcpCreatorConsultations } = await import('./open-world-creator-consultation')
          result = { state: 'available', result: await listMcpCreatorConsultations(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_protagonists': {
          const { listMcpOpenWorldCreatorProtagonists } = await import('./open-world-creator')
          result = { state: 'available', result: await listMcpOpenWorldCreatorProtagonists(owner!, command.args.conversationId) }
          break
        }
        case 'storyforge_open_world_creator_preflight': {
          const { readMcpOpenWorldCreatorPreflight } = await import('./open-world-creator-plan')
          result = { state: 'available', result: (await readMcpOpenWorldCreatorPreflight(owner!, command.args)).summary }
          break
        }
        case 'storyforge_open_world_creator_plan_preview': {
          const { previewMcpOpenWorldCreatorPlan } = await import('./open-world-creator-plan')
          const plan = await previewMcpOpenWorldCreatorPlan(owner!, command.args, this.approvedCreatorPreflight(command.args.preflightOperationId))
          result = { state: 'available', result: plan.result }
          break
        }
        case 'storyforge_open_world_creator_artifacts': {
          const { listMcpOpenWorldCreatorArtifacts } = await import('./open-world-creator-artifacts')
          result = { state: 'available', result: await listMcpOpenWorldCreatorArtifacts(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_task_evidence': {
          const { listMcpOpenWorldCreatorTaskEvidence } = await import('./open-world-creator-artifacts')
          result = { state: 'available', result: await listMcpOpenWorldCreatorTaskEvidence(owner!, command.args, this.auth.signal) }
          break
        }
        case 'storyforge_open_world_creator_quality': {
          const { readMcpOpenWorldCreatorQuality } = await import('./open-world-creator-release')
          result = { state: 'available', result: (await readMcpOpenWorldCreatorQuality(owner!, command.args, this.auth.signal)).summary }
          break
        }
        case 'storyforge_open_world_creator_calibration_preview': {
          const { readMcpCreatorCalibrationPreview } = await import('./open-world-creator-quality')
          result = { state: 'available', result: await readMcpCreatorCalibrationPreview(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_release_preview': {
          const { previewMcpCreatorPublication } = await import('./open-world-creator-release')
          result = { state: 'available', result: await previewMcpCreatorPublication(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_play_preview': {
          const { readMcpCreatorPlayPreview } = await import('./open-world-creator-preview')
          result = { state: 'available', result: await readMcpCreatorPlayPreview(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_visual_review': {
          const { readMcpCreatorVisualReview } = await import('./open-world-creator-visual')
          result = { state: 'available', result: await readMcpCreatorVisualReview(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_media_workspace': {
          const { readMcpCreatorMediaWorkspace } = await import('./open-world-creator-media')
          result = { state: 'available', result: await readMcpCreatorMediaWorkspace(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_media_plan': {
          const { previewMcpCreatorMediaPlan } = await import('./open-world-creator-media')
          result = { state: 'available', result: await previewMcpCreatorMediaPlan(owner!, this.auth, command.args) }
          break
        }
        case 'storyforge_open_world_creator_rebuild_preview': {
          const { previewMcpCreatorRebuild } = await import('./open-world-creator-recovery')
          result = { state: 'available', result: await previewMcpCreatorRebuild(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_paused_options': {
          const { readMcpCreatorPausedOptions } = await import('./open-world-creator-pause')
          result = { state: 'available', result: await readMcpCreatorPausedOptions(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_edit_target': {
          const { readMcpCreatorEditTarget } = await import('./open-world-creator-edit')
          result = { state: 'available', result: await readMcpCreatorEditTarget(owner!, command.args) }
          break
        }
        case 'storyforge_open_world_creator_edit_state': {
          const { readMcpCreatorEditState } = await import('./open-world-creator-edit')
          result = { state: 'available', result: await readMcpCreatorEditState(owner!, command.args) }
          break
        }
        case 'storyforge_adventure_author_review_list': {
          const { listMcpAdventureAuthorReview } = await import('./adventure-author-review')
          result = { state: 'available', result: await listMcpAdventureAuthorReview(owner!, command.args) }
          break
        }
        case 'storyforge_adventure_author_visual_review': {
          const { readMcpAdventureVisualReview } = await import('./adventure-visual-review')
          result = { state: 'available', result: await readMcpAdventureVisualReview(owner!, command.args) }
          break
        }
        case 'storyforge_adventure_player_view': {
          const { getMcpAdventurePlayer } = await import('./adventure-player')
          result = { state: 'available', result: await getMcpAdventurePlayer(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_adventure_player_map': {
          const { getMcpAdventureMap } = await import('./adventure-save-data')
          result = { state: 'available', result: await getMcpAdventureMap(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_adventure_player_media_list': {
          const { listMcpAdventureMedia } = await import('./adventure-save-data')
          result = { state: 'available', result: await listMcpAdventureMedia(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_adventure_player_checkpoint_list': {
          const { listMcpAdventureCheckpoints } = await import('./adventure-save-data')
          result = { state: 'available', result: await listMcpAdventureCheckpoints(owner!, command.args) }
          break
        }
        case 'storyforge_adventure_player_checkpoint_inspect': {
          const { inspectMcpAdventureCheckpoint } = await import('./adventure-save-data')
          result = { state: 'available', result: (await inspectMcpAdventureCheckpoint(owner!, command.args)).summary }
          break
        }
        case 'storyforge_adventure_player_save_delete_preview': {
          const { getMcpAdventureSaveRemoval } = await import('./adventure-save-data')
          result = { state: 'available', result: (await getMcpAdventureSaveRemoval(owner!, command.args.sessionId)).summary }
          break
        }
        case 'storyforge_adventure_player_model_list': {
          const { listMcpAdventureModels } = await import('./adventure-model')
          result = { state: 'available', result: await listMcpAdventureModels(owner!, command.args) }
          break
        }
        case 'storyforge_adventure_player_model_get': {
          const { getMcpAdventureModel } = await import('./adventure-model')
          result = await getMcpAdventureModel(owner!, command.args)
          break
        }
        case 'storyforge_adventure_package_list': {
          const { listMcpAdventurePackages } = await import('./adventure-package')
          result = { state: 'available', result: await listMcpAdventurePackages(owner!, command.args) }
          break
        }
        case 'storyforge_adventure_package_delete_preview': {
          const { getMcpAdventurePackageRemoval } = await import('./adventure-package')
          result = { state: 'available', result: await getMcpAdventurePackageRemoval(owner!, command.args.releaseId) }
          break
        }
        case 'storyforge_town_authoring_get': {
          const { readMcpTownDraft } = await import('./town-authoring')
          result = { state: 'available', result: (await readMcpTownDraft(owner!)).summary }
          break
        }
        case 'storyforge_chat_authoring_get': {
          const { readMcpChatAuthoring } = await import('./chat-authoring')
          result = { state: 'available', result: (await readMcpChatAuthoring(owner!)).summary }
          break
        }
        case 'storyforge_chat_authoring_source_run_get': {
          const { getMcpChatSourceRun } = await import('./chat-source-authoring')
          result = await getMcpChatSourceRun(owner!, command.args.task, command.args.runId)
          break
        }
        case 'storyforge_chat_authoring_consult_get': {
          const { getMcpChatConsultation } = await import('./chat-consultation')
          result = await getMcpChatConsultation(owner!, command.args.runId)
          break
        }
        case 'storyforge_chat_author_build_get': {
          const { getMcpChatAuthorBuild } = await import('./chat-author-build')
          result = { state: 'available', result: await getMcpChatAuthorBuild(owner!, command.args.productionId) }
          break
        }
        case 'storyforge_town_authoring_consult_get': {
          const { getMcpTownConsult } = await import('./town-consultation')
          result = { state: 'available', result: (await getMcpTownConsult(owner!, command.args.runId)).result }
          break
        }
        case 'storyforge_town_author_build_get': {
          const { getMcpTownAuthorBuild } = await import('./town-author-build')
          result = { state: 'available', result: await getMcpTownAuthorBuild(owner!, command.args.productionId) }
          break
        }
        case 'storyforge_town_player_view': {
          const { readMcpTownView } = await import('./town-player')
          result = { state: 'available', result: await readMcpTownView(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_town_player_checkpoint_list': {
          const { listMcpTownCheckpoints } = await import('./town-player')
          result = { state: 'available', result: await listMcpTownCheckpoints(owner!, command.args) }
          break
        }
        case 'storyforge_town_player_save_delete_preview': {
          const { getMcpTownSaveRemoval } = await import('./town-save-data')
          result = { state: 'available', result: (await getMcpTownSaveRemoval(owner!, command.args.sessionId)).summary }
          break
        }
        case 'storyforge_town_player_media_list': {
          const { listMcpTownMedia } = await import('./town-save-data')
          result = { state: 'available', result: await listMcpTownMedia(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_town_player_reply_get': {
          const { getMcpTownReply } = await import('./town-conversation')
          result = await getMcpTownReply(owner!, command.args.sessionId, command.args.runId)
          break
        }
        case 'storyforge_town_player_director_get': {
          const { getMcpTownDirector } = await import('./town-director')
          result = await getMcpTownDirector(owner!, command.args.sessionId, command.args.runId)
          break
        }
        case 'storyforge_chat_player_view': {
          const { readMcpChatPlayer } = await import('./chat-player')
          result = { state: 'available', result: await readMcpChatPlayer(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_chat_player_upgrade_preview': {
          const { getMcpChatUpgrade } = await import('./chat-upgrade')
          result = { state: 'available', result: await getMcpChatUpgrade(owner!, command.args) }
          break
        }
        case 'storyforge_chat_player_draft_get': {
          const { getMcpChatDraft } = await import('./chat-draft')
          result = { state: 'available', result: await getMcpChatDraft(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_chat_player_checkpoint_list': {
          const { listMcpChatCheckpoints } = await import('./chat-player')
          result = { state: 'available', result: await listMcpChatCheckpoints(owner!, command.args) }
          break
        }
        case 'storyforge_chat_player_reply_get': {
          const { getMcpChatReply } = await import('./chat-reply')
          result = await getMcpChatReply(owner!, command.args.sessionId, command.args.runId)
          break
        }
        case 'storyforge_chat_player_narrative_get': {
          const { getMcpChatNarrative } = await import('./chat-narrative')
          result = await getMcpChatNarrative(owner!, command.args.sessionId, command.args.runId)
          break
        }
        case 'storyforge_chat_player_records_list': {
          const { listMcpChatRecords } = await import('./chat-records')
          result = { state: 'available', result: await listMcpChatRecords(owner!, command.args) }
          break
        }
        case 'storyforge_chat_player_memory_run_get': {
          const { getMcpChatMemoryRun } = await import('./chat-memory-model')
          result = await getMcpChatMemoryRun(owner!, command.args.sessionId, command.args.runId)
          break
        }
        case 'storyforge_chat_player_scene_get': {
          const { getMcpChatScene } = await import('./chat-scenes')
          result = { state: 'available', result: await getMcpChatScene(owner!, command.args) }
          break
        }
        case 'storyforge_chat_player_save_delete_preview': {
          const { getMcpChatSaveRemoval } = await import('./chat-saves')
          result = { state: 'available', result: (await getMcpChatSaveRemoval(owner!, command.args.sessionId)).summary }
          break
        }
        case 'storyforge_chat_player_media_list': {
          const { listMcpChatMedia } = await import('./chat-media')
          result = { state: 'available', result: await listMcpChatMedia(owner!, command.args) }
          break
        }
        case 'storyforge_chat_player_media_preview': {
          const { previewMcpChatVisuals } = await import('./chat-visuals')
          result = { state: 'available', result: await previewMcpChatVisuals(owner!, command.args) }
          break
        }
        case 'storyforge_chat_player_voice_get': {
          const { getMcpChatVoice } = await import('./chat-voice')
          result = { state: 'available', result: await getMcpChatVoice(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_chat_player_voice_session_get': {
          const { getMcpChatVoiceSession } = await import('./chat-live-voice')
          result = { state: 'available', result: await getMcpChatVoiceSession(this.auth, owner!, command.args) }
          break
        }
        case 'storyforge_ttrpg_scripted_table_catalog': {
          const { readMcpScriptedTableCatalog } = await import('./ttrpg-scripted')
          result = { state: 'available', result: await readMcpScriptedTableCatalog(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_ttrpg_scripted_kp_get': {
          const { getMcpScriptedKp } = await import('./ttrpg-scripted-kp')
          result = await getMcpScriptedKp(owner!, command.args)
          break
        }
        case 'storyforge_ttrpg_scripted_decision_get': {
          const { getMcpScriptedDecision } = await import('./ttrpg-scripted-decision')
          result = await getMcpScriptedDecision(owner!, this.auth, command.args)
          break
        }
        case 'storyforge_ttrpg_scripted_continuation_options': {
          const { listMcpScriptedContinuationReleases } = await import('./ttrpg-scripted-continuation')
          result = { state: 'available', result: await listMcpScriptedContinuationReleases(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_ttrpg_open_table_catalog': {
          const { listMcpTtrpgOpenSeats } = await import('./ttrpg-open')
          result = { state: 'available', result: await listMcpTtrpgOpenSeats(owner!, command.args.sessionId) }
          break
        }
        case 'storyforge_ttrpg_open_checkpoint_list': {
          const { listMcpTtrpgCheckpoints } = await import('./ttrpg-saves')
          result = { state: 'available', result: await listMcpTtrpgCheckpoints(owner!, command.args) }
          break
        }
        case 'storyforge_product_production_list': {
          const { listMcpProductions } = await import('./production')
          result = { state: 'available', result: await listMcpProductions(owner!, command.args) }
          break
        }
        case 'storyforge_product_production_get': {
          const { readMcpProduction } = await import('./production')
          result = { state: 'available', result: await readMcpProduction(owner!, command.args.productionId) }
          break
        }
        case 'storyforge_product_production_blocker_options': {
          const { readMcpProductionBlocker } = await import('./production-blocker')
          result = { state: 'available', result: await readMcpProductionBlocker(owner!, command.args) }
          break
        }
        case 'storyforge_product_production_paused_get': {
          const { readMcpProductionPausedOptions } = await import('./production-pause')
          result = { state: 'available', result: await readMcpProductionPausedOptions(owner!, command.args) }
          break
        }
        case 'storyforge_product_production_task_evidence': {
          const { listMcpProductionTaskEvidence } = await import('./production-evidence')
          result = { state: 'available', result: await listMcpProductionTaskEvidence(owner!, command.args, this.auth.signal) }
          break
        }
        case 'storyforge_product_production_quality': {
          const { listMcpProductionQuality } = await import('./production-quality')
          result = { state: 'available', result: await listMcpProductionQuality(owner!, command.args) }
          break
        }
        case 'storyforge_product_production_repair_candidates': {
          const { readMcpProductionRepairCandidates } = await import('./production-blocker')
          result = { state: 'available', result: await readMcpProductionRepairCandidates(owner!, command.args) }
          break
        }
        case 'storyforge_ttrpg_production_original_options': {
          const { readMcpTtrpgOriginalOptions } = await import('./ttrpg-production-original')
          result = { state: 'available', result: await readMcpTtrpgOriginalOptions(owner!, command.args) }
          break
        }
        case 'storyforge_ttrpg_production_revision_options': {
          const { readMcpTtrpgRevisionOptions } = await import('./ttrpg-production-revision')
          result = { state: 'available', result: await readMcpTtrpgRevisionOptions(owner!, command.args) }
          break
        }
        case 'storyforge_ttrpg_production_revision_preview': {
          const { previewMcpTtrpgRevision } = await import('./ttrpg-production-revision')
          result = { state: 'available', result: await previewMcpTtrpgRevision(owner!, command.args) }
          break
        }
        case 'storyforge_product_release_list': {
          const { listMcpProductReleases } = await import('./production')
          result = { state: 'available', result: await listMcpProductReleases(owner!, command.args) }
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
    if (!this.auth.onlineRoom?.memberId) throw mcpUnavailable()
    const { readMcpOnlineRoomSetupScope, recoverMcpOnlineOperation } = await import('./online-room')
    const owner = await readMcpOnlineRoomSetupScope(this.auth)
    const setup = owner && await readMcpOnlineRoomSetupReceipt(id, owner)
    if (!setup || setup.nativeOnlineRoom?.kind !== 'setup') throw mcpUnavailable()
    const actual = await recoverMcpOnlineOperation(this.auth, setup.nativeOnlineRoom).catch(() => undefined)
    if (!actual) throw mcpUnavailable()
    if (setup.state !== 'committed') await updateMcpReceipt({ id, scopeKey: setup.scopeKey, expectedState: setup.state,
      patch: { state: 'committed', result: actual, message: undefined } })
    return { state: 'committed', operationId: id, result: actual }
  }

  private async findOperation(id: string) {
    const inWindow = await readMcpReceipt(this.auth.scopeKey, id)
    if (inWindow && !isProjectMcpTool(inWindow.name)) return undefined
    if (!this.auth.onlineRoom || (inWindow?.name === 'storyforge_ttrpg_online_room_connection' &&
      inWindow.state === 'completed' && (inWindow.result as { state?: string } | undefined)?.state === 'left')) return inWindow
    const { isMcpRoomAcceptance, readMcpOnlineRoomJournalScope } = await import('./online-room')
    const seatKey = inWindow ? undefined : await readMcpOnlineRoomJournalScope(this.auth, undefined, true)
    const row = inWindow ?? (seatKey ? await readMcpReceipt(seatKey, id) : undefined)
    if (row && !isProjectMcpTool(row.name)) return undefined
    if (row) await readMcpOnlineRoomJournalScope(this.auth, undefined, isMcpRoomAcceptance(row.nativeOnlineRoom))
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
    const voice = this.voiceActivities.get(row.id)
    if (row.state === 'running' && voice) {
      return { ...result, result: voice.read() }
    }
    const performance = this.performanceLab?.activity
    if (row.name === 'storyforge_product_production_performance_start' && row.state === 'running' && performance?.operationId === row.id) {
      return { ...result, result: performance }
    }
    const mediaScan = this.productMediaScans.get(row.id)
    if (row.state === 'running' && mediaScan) return { ...result, result: { progress: mediaScan.progress } }
    const changesChapterStatus = row.name === 'storyforge_work_chapter_status_change'
    if ((row.name === 'storyforge_work_note_change' || changesChapterStatus) && ['running', 'needs_verification', 'failed'].includes(row.state)) {
      if (this.executing.has(row.id)) return result
      await readAuthorizedWorkspace(this.auth)
      const { recoverMcpWorkEdit } = await import('./work-edit-receipts')
      const edit = await recoverMcpWorkEdit(this.auth, row.id)
      if (edit && (edit.change === 'set-chapter-status') === changesChapterStatus) {
        const committed = { state: 'committed' as const, result: edit, message: undefined }
        await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state, patch: committed })
        return { ...committed, operationId: row.id }
      }
    }
    if ((row.name === 'storyforge_work_editor_history' || row.name === 'storyforge_work_editor_replace_selection')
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
    if (row.nativeOnlineRoom && (row.state === 'running' || row.state === 'needs_verification')) {
      if (this.executing.has(row.id)) return result
      const { recoverMcpOnlineOperation } = await import('./online-room')
      const actual = await recoverMcpOnlineOperation(this.auth, row.nativeOnlineRoom).catch(() => undefined)
      assertMcpAuthorization(this.auth)
      if (!actual) return { ...result, state: 'needs_verification' }
      const confirmed = await updateMcpReceipt({ scopeKey: row.scopeKey, id: row.id, expectedState: row.state,
        patch: { state: 'committed', result: actual, message: undefined } })
      return confirmed ? mcpReceiptResult(confirmed) : result
    }
    if (row.nativeLfgRoom && row.state === 'completed' && row.result) {
      const { readMcpLfgPreparedRoomResult } = await import('./community-recruitment')
      return { ...result, result: readMcpLfgPreparedRoomResult(this.auth, row.result) }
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
    if (row.name === 'storyforge_extension_publication_apply' && row.nativeExtensionOwner && row.state !== 'awaiting_author') {
      const { readMcpExtensionPublicationReceipt } = await import('./workshop-publication')
      const actual = await readMcpExtensionPublicationReceipt(this.auth, row.nativeExtensionOwner, row.id)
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
    if (row.name === 'storyforge_world_work_select' && row.state !== 'awaiting_author') {
      const { readMcpWorldWorkSelection } = await import('./world-works')
      const actual = await readMcpWorldWorkSelection(this.auth, row.id, true)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
      if (row.state === 'committed' || row.state === 'running' && !this.executing.has(row.id)) {
        return { state: 'needs_verification', operationId: row.id, message: 'No native world work selection receipt is available.' }
      }
      return result
    }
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
      if (file) result.result = { ...file.preview, sha256: file.digest, size: file.byteSize }
      if (pending?.folderRestore) result.result = { ...pending.folderRestore.preview, sourceSha256: pending.folderRestore.sourceSha256 }
      if (row.createdAt + APPROVAL_TIME_MS <= Date.now()) {
        return { ...result, state: 'cancelled', message: 'The author confirmation has expired.' }
      }
      return result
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
    if (row.name === 'storyforge_device_example_start' && row.nativeExampleId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpBuiltinExampleStart } = await import('./builtin-examples')
      const native = await recoverMcpBuiltinExampleStart(this.auth, row.nativeExampleId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_device_example_action' && row.nativeExampleId && row.nativeRuntimeSessionId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpBuiltinExampleAction } = await import('./builtin-examples')
      const native = await recoverMcpBuiltinExampleAction(this.auth, row.nativeExampleId, row.nativeRuntimeSessionId, row.id)
      if (native) return { ...native, operationId: row.id }
    }
    if ((row.name === 'storyforge_device_example_checkpoint_save' || row.name === 'storyforge_device_example_fork') &&
      row.nativeExampleId && row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpBuiltinExampleSave } = await import('./builtin-examples')
      const native = await recoverMcpBuiltinExampleSave(this.auth, row.nativeExampleId, row.nativeRuntimeSessionId, row.id,
        row.name === 'storyforge_device_example_fork')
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
      if (action) return { ...await recoverMcpCultivationProgress(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action), operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_work_story_timeline_generate' || row.name === 'storyforge_work_story_timeline_resume' ||
        row.name === 'storyforge_work_story_timeline_adopt' || row.name === 'storyforge_work_story_timeline_abandon')) {
      const { recoverMcpStoryTimelineExtraction } = await import('./story-timeline-extraction')
      const action = row.name === 'storyforge_work_story_timeline_adopt' ? 'adopt'
        : row.name === 'storyforge_work_story_timeline_abandon' ? 'abandon' : 'extract'
      return { ...await recoverMcpStoryTimelineExtraction(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action,
        row.nativeTimelineSelection), operationId: row.id }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)
      && (row.name === 'storyforge_work_foreshadow_generate' || row.name === 'storyforge_work_foreshadow_candidate_decide' || row.name === 'storyforge_work_foreshadow_abandon')) {
      const { recoverMcpForeshadowSuggestion } = await import('./foreshadow-suggestions')
      const action = row.name === 'storyforge_work_foreshadow_generate' ? 'generate' : row.nativeForeshadowDecision
      if (action) return { ...await recoverMcpForeshadowSuggestion(await readAuthorizedWorkspace(this.auth), row.nativeRunId, action), operationId: row.id }
    }
    if (row.name === 'storyforge_world_map_manual_change' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpWorldMapManual } = await import('./world-map-manual')
      const result = await recoverMcpWorldMapManual(await readAuthorizedWorkspace(this.auth), row.id)
      if (result) return { state: 'committed', result, operationId: row.id }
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
        row.nativeEmotionDecision), operationId: row.id }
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
      const { recoverMcpProseDecision } = await import('./prose')
      const decision = await recoverMcpProseDecision(await readAuthorizedWorkspace(this.auth), row.id)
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
    if (row.nativeProductionId && row.nativeBuildId && (row.name === 'storyforge_product_production_run' || row.name === 'storyforge_open_world_creator_run')
      && ['running', 'needs_verification'].includes(row.state)) {
      const { readMcpProductionProgress } = await import('./production')
      const native = await readMcpProductionProgress(await readAuthorizedWorkspace(this.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }).catch(() => undefined)
      if (native) return this.executing.has(row.id) ? { ...result, result: native } : {
        state: 'needs_verification', operationId: row.id, result: native,
        message: 'Read the native Build projection before requesting any continuation.',
      }
    }
    if (!['running', 'needs_verification'].includes(row.state) || this.executing.has(row.id)) return result
    if (row.name === 'storyforge_world_map_paint_adopt' && row.nativeAtlasPaintTarget) {
      const { readMcpAdoptedPaint } = await import('./atlas-paint')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpAdoptedPaint(owner, row.nativeAtlasPaintTarget, row.id).catch(() => undefined)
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
    if (row.name === 'storyforge_work_chapter_save' || row.name === 'storyforge_work_text_replace_apply') {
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
    if (row.name === 'storyforge_work_outline_write') {
      const { recoverMcpOutlineWrite } = await import('./outline')
      const actual = await recoverMcpOutlineWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_work_scene_outline_write') {
      const { recoverMcpSceneWrite } = await import('./scene-outline')
      const actual = await recoverMcpSceneWrite(await readAuthorizedWorkspace(this.auth), row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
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
    if (row.name === 'storyforge_screenplay_candidate_decide' && row.nativeRunId) {
      const { recoverMcpScreenplayDecision } = await import('./screenplay')
      const actual = await recoverMcpScreenplayDecision(await readAuthorizedWorkspace(this.auth), row.nativeRunId,
        row.nativeScreenplayRecoveryOperationId ?? row.id)
      if (actual) return { ...actual, operationId: row.id }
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
      const { readMcpPreparedDocument } = await import('./document-import')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpPreparedDocument(owner, row.id.slice(3), row.nativeSourceSha256, this.auth.signal).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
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
        const actual = await api.recoverMcpDocumentCandidate(owner, sessionId, chunkIndex, row.nativeDocumentSourceTextHash)
          .catch(() => undefined)
        if (actual) return { state: 'candidate_ready', operationId: row.id, result: actual }
      }
      if (row.name === 'storyforge_document_import_candidate_adopt' && row.nativeDocumentCandidateHash) {
        const actual = await api.recoverMcpDocumentAdoption(owner, { sessionId, chunkIndex, candidateHash: row.nativeDocumentCandidateHash })
          .catch(() => undefined)
        if (actual) return { state: 'committed', operationId: row.id, result: actual }
      }
    }
    if (row.name === 'storyforge_adaptation_create' && row.nativeAdaptationWorkCode) {
      const { readMcpCreatedAdaptation } = await import('./adaptation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpCreatedAdaptation(owner, row.nativeAdaptationWorkCode).catch(() => undefined)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeRunId && (row.name === 'storyforge_short_novel_candidate_adopt' || row.name === 'storyforge_short_novel_candidate_reject')) {
      const { recoverMcpShortNovelDecision } = await import('./short-novel')
      const native = await recoverMcpShortNovelDecision(await readAuthorizedWorkspace(this.auth), { ...row, nativeRunId: row.nativeRunId })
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
    if (row.name === 'storyforge_product_production_brief_save') {
      const { recoverMcpProductionBrief } = await import('./production')
      const native = await recoverMcpProductionBrief(await readAuthorizedWorkspace(this.auth), row.id, row.nativeProductionId)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeProductionId && row.name === 'storyforge_product_production_authorize') {
      const { recoverMcpProductionStart } = await import('./production')
      const native = await recoverMcpProductionStart(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeProductionId && row.name === 'storyforge_product_production_publish') {
      const { recoverMcpProductPublication } = await import('./production')
      const native = await recoverMcpProductPublication(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_publish') {
      const { recoverMcpProductPublication } = await import('./production')
      const native = await recoverMcpProductPublication(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id, row.nativeBuildId)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_quality_change') {
      const { recoverMcpCreatorQualityChange } = await import('./open-world-creator-quality')
      const native = await recoverMcpCreatorQualityChange(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.nativeBuildId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_play') {
      const { recoverMcpCreatorPreviewPlay } = await import('./open-world-creator-preview')
      const native = await recoverMcpCreatorPreviewPlay(await readAuthorizedWorkspace(this.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_visual_confirm') {
      const { recoverMcpCreatorVisualConfirmation } = await import('./open-world-creator-visual')
      const native = await recoverMcpCreatorVisualConfirmation(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.nativeBuildId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_open_world_creator_media_stage' && !this.executing.has(row.id)) {
      const { recoverMcpCreatorMediaStage } = await import('./open-world-creator-media')
      const native = await recoverMcpCreatorMediaStage(await readAuthorizedWorkspace(this.auth), row)
      if (native) {
        const { blobObjectId: _blobId, ...result } = native
        return { state: 'committed', operationId: row.id, result }
      }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_media_start') {
      const { recoverMcpCreatorMediaStart } = await import('./open-world-creator-media')
      const native = await recoverMcpCreatorMediaStart(await readAuthorizedWorkspace(this.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_rebuild') {
      const { recoverMcpCreatorRebuild } = await import('./open-world-creator-recovery')
      const native = await recoverMcpCreatorRebuild(await readAuthorizedWorkspace(this.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_open_world_creator_resume') {
      const { recoverMcpCreatorResume } = await import('./open-world-creator-pause')
      const native = await recoverMcpCreatorResume(await readAuthorizedWorkspace(this.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.id)
      if (native) return native
    }
    if (row.nativeProductionId && row.nativeBuildId && row.nativeRunId
      && (row.name === 'storyforge_open_world_creator_edit_generate' || row.name === 'storyforge_open_world_creator_edit_control')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { readMcpCreatorEditState, recoverMcpCreatorEditIntakeClosure } = await import('./open-world-creator-edit')
      const owner = await readAuthorizedWorkspace(this.auth)
      const exact = {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId, runId: row.nativeRunId,
      }
      if (row.nativeCreatorEditIntakeClosure && row.name === 'storyforge_open_world_creator_edit_control') {
        const terminal = await recoverMcpCreatorEditIntakeClosure(owner, exact, row.nativeCreatorEditIntakeClosure)
        if (terminal) return { ...terminal, operationId: row.id }
      }
      const result = await readMcpCreatorEditState(owner, exact)
      return { state: row.name === 'storyforge_open_world_creator_edit_generate' && result.candidateHash ? 'candidate_ready' : 'needs_verification',
        operationId: row.id, result }
    }
    if (row.name === 'storyforge_product_runtime_create') {
      const { recoverMcpRuntimeCreation } = await import('./runtime')
      const native = await recoverMcpRuntimeCreation(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_product_production_preview_open' && row.nativeProductionId && row.nativeBuildId) {
      const { recoverMcpProductPreview } = await import('./runtime')
      const native = await recoverMcpProductPreview(await readAuthorizedWorkspace(this.auth),
        { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if ((row.name === 'storyforge_avg_authoring_save' || row.name === 'storyforge_avg_authoring_world_select'
      || row.name === 'storyforge_avg_authoring_editor_save' || row.name === 'storyforge_avg_authoring_sound_change'
      || row.name === 'storyforge_avg_authoring_voice_change' || row.name === 'storyforge_avg_authoring_image_retain') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgDraftChange } = await import('./avg-authoring')
      const native = await recoverMcpAvgDraftChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_avg_authoring_media_import' && row.nativeSourceSha256 &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgAuthorMedia } = await import('./avg-authoring-media')
      const actual = await recoverMcpAvgAuthorMedia(await readAuthorizedWorkspace(this.auth), row.id, row.nativeSourceSha256)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_avg_authoring_assembly_prepare' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgAssemblyPreparation } = await import('./avg-assembly')
      const native = await recoverMcpAvgAssemblyPreparation(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if ((row.name === 'storyforge_avg_authoring_voice_recovery_prepare' || row.name === 'storyforge_avg_authoring_image_recovery_prepare')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgVoiceRecovery, recoverMcpAvgImageRecovery } = await import('./avg-media-recovery')
      const recover = row.name === 'storyforge_avg_authoring_image_recovery_prepare' ? recoverMcpAvgImageRecovery : recoverMcpAvgVoiceRecovery
      const native = await recover(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if ((row.name === 'storyforge_avg_authoring_visual_processing_save' || row.name === 'storyforge_avg_authoring_visual_restart_prepare')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgVisualPreparation } = await import('./avg-visual-preparation')
      const native = await recoverMcpAvgVisualPreparation(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_avg_authoring_visual_retain' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgVisualRetention } = await import('./avg-visual-preparation')
      const native = await recoverMcpAvgVisualRetention(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_avg_authoring_assembly_start' && row.nativeProductionId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgAssemblyStart } = await import('./avg-assembly')
      const native = await recoverMcpAvgAssemblyStart(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id)
      if (native) return { ...native, operationId: row.id }
    }
    if ((row.name === 'storyforge_avg_authoring_assembly_input_stage' || row.name === 'storyforge_avg_authoring_media_candidate_stage' ||
      row.name === 'storyforge_avg_authoring_design_proposal_stage' ||
      row.name === 'storyforge_avg_authoring_assembly_candidate_adopt') &&
      row.nativeProductionId && row.nativeBuildId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./avg-assembly-input')
      const adopt = row.name === 'storyforge_avg_authoring_assembly_candidate_adopt'
      const recover = adopt ? native.recoverMcpAvgAssemblyAdoption : native.recoverMcpAvgAssemblyStage
      const actual = await recover(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.nativeBuildId, row.id)
      if (actual) return { state: adopt ? 'committed' : 'candidate_ready', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_avg_authoring_design_proposal_refuse' && row.nativeProductionId && row.nativeBuildId && !this.executing.has(row.id)) {
      const { recoverMcpAvgDesignRefusal } = await import('./avg-design-proposals')
      const actual = await recoverMcpAvgDesignRefusal(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.nativeBuildId, row.id)
      if (actual) return { ...actual, operationId: row.id }
    }
    if (row.name === 'storyforge_adventure_author_media_revise' && row.nativeProductionId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAdventureMediaRevision } = await import('./adventure-author-review')
      const actual = await recoverMcpAdventureMediaRevision(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id, row.nativeSourceSha256)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_adventure_author_content_revise' && row.nativeProductionId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAdventureContentRevision } = await import('./adventure-content-revision')
      const actual = await recoverMcpAdventureContentRevision(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id)
      if (actual) return { state: 'committed', operationId: row.id,
        result: { ...actual, ...(row.nativeSourceSha256 ? { sourceSha256: row.nativeSourceSha256 } : {}) } }
    }
    if (row.name === 'storyforge_adventure_author_visual_confirm' && row.nativeProductionId && row.nativeBuildId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAdventureVisualConfirmation } = await import('./adventure-visual-review')
      const actual = await recoverMcpAdventureVisualConfirmation(await readAuthorizedWorkspace(this.auth),
        { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_product_production_playtest_confirm' && row.nativeProductionId && row.nativeBuildId
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpProductionPlaytest } = await import('./production-quality')
      const actual = await recoverMcpProductionPlaytest(await readAuthorizedWorkspace(this.auth),
        { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_product_production_performance_start' && row.nativeProductionId && row.nativeBuildId) {
      const { recoverMcpProductionPerformance } = await import('./production-quality')
      const actual = await recoverMcpProductionPerformance(await readAuthorizedWorkspace(this.auth),
        { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.name === 'storyforge_product_production_media_verify' && row.nativeProductionId && row.nativeBuildId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpProductionMedia } = await import('./production-quality')
      const actual = await recoverMcpProductionMedia(await readAuthorizedWorkspace(this.auth),
        { productionId: row.nativeProductionId, buildId: row.nativeBuildId }, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if ((row.name === 'storyforge_avg_authoring_assembly_compile' || row.name === 'storyforge_avg_authoring_assembly_preview_play') &&
      row.nativeProductionId && row.nativeBuildId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./avg-assembly-preview')
      const owner = await readAuthorizedWorkspace(this.auth)
      const build = { productionId: row.nativeProductionId, buildId: row.nativeBuildId }
      const actual = row.name === 'storyforge_avg_authoring_assembly_preview_play' ? await native.recoverMcpAvgAssemblyPreviewPlay(owner, build, row.id)
        : row.nativeAvgAssemblyPlanHash && await native.recoverMcpAvgAssemblyCompile(owner, { ...build, planHash: row.nativeAvgAssemblyPlanHash })
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if ((row.name === 'storyforge_avg_authoring_prototype_route_confirm' || row.name === 'storyforge_avg_authoring_prototype_media_verify') &&
      row.nativeProductionId && row.nativeBuildId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./avg-prototype')
      const recover = row.name === 'storyforge_avg_authoring_prototype_route_confirm' ? native.recoverMcpAvgPrototypeRoute : native.recoverMcpAvgPrototypeMedia
      const actual = await recover(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.nativeBuildId, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && row.name === 'storyforge_open_world_player_model_start' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldPlayerModel } = await import('./open-world-player-model')
      return { ...await recoverMcpOpenWorldPlayerModel(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeRunId), operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_open_world_player_action' || row.name === 'storyforge_open_world_player_model_apply') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldAction } = await import('./open-world-player')
      const native = await recoverMcpOpenWorldAction(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id,
        row.nativeOpenWorldDirector && { runId: row.nativeRunId })
      if (native) return { state: native.phase === 'terminal' ? 'committed' : 'needs_verification', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_resume' && row.nativeOpenWorldPendingCommand &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldResume } = await import('./open-world-player')
      const native = await recoverMcpOpenWorldResume(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeOpenWorldPendingCommand)
      if (native) return { state: native.phase === 'terminal' ? 'committed' : 'needs_verification', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_head_repair' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldRuntimeHeadRepair } = await import('./open-world-saves')
      const native = await recoverMcpOpenWorldRuntimeHeadRepair(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_open_world_player_checkpoint_save' || row.name === 'storyforge_open_world_player_fork') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const native = await import('./open-world-saves')
      const recover = row.name === 'storyforge_open_world_player_fork' ? native.recoverMcpOpenWorldFork : native.recoverMcpOpenWorldCheckpoint
      const actual = await recover(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_migrate' &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldMigration } = await import('./open-world-migration')
      const actual = await recoverMcpOpenWorldMigration(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (actual) return { state: 'committed', operationId: row.id, result: actual }
    }
    if ((row.name === 'storyforge_open_world_creator_open' || row.name === 'storyforge_open_world_creator_draft_save' ||
      row.name === 'storyforge_open_world_creator_brief_confirm') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldCreatorEdit } = await import('./open-world-creator')
      const actual = await recoverMcpOpenWorldCreatorEdit(await readAuthorizedWorkspace(this.auth), row.id)
      const expected = { storyforge_open_world_creator_open: 'opened', storyforge_open_world_creator_draft_save: 'draft-saved',
        storyforge_open_world_creator_brief_confirm: 'brief-confirmed' }[row.name]
      if (actual && actual.kind === expected) {
        return { state: 'committed', operationId: row.id, result: actual }
      }
    }
    if (row.nativeCreatorConversationId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_open_world_creator_consultation_generate' || row.name === 'storyforge_open_world_creator_consultation_change')) {
      const native = await import('./open-world-creator-consultation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await native.recoverMcpCreatorConsultation(owner, row.nativeCreatorConversationId, row.id)
      if (actual) return { ...actual, operationId: row.id }
      if (row.name === 'storyforge_open_world_creator_consultation_generate' && row.nativeRunId) {
        return { ...await native.readMcpCreatorConsultationOutcome(owner, row.nativeCreatorConversationId, row.nativeRunId), operationId: row.id }
      }
    }
    if (row.name === 'storyforge_open_world_creator_start' && row.nativeProductionId && row.nativeOpenWorldCreatorStartCommandId &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpOpenWorldCreatorStart } = await import('./open-world-creator-plan')
      const result = await recoverMcpOpenWorldCreatorStart(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.nativeOpenWorldCreatorStartCommandId)
      if (result) return { state: 'committed', operationId: row.id, result }
    }
    if (['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      if (row.nativeRuntimeSessionId && row.name === 'storyforge_open_world_player_checkpoint_repair') {
        const { recoverMcpOpenWorldCheckpointRepair } = await import('./open-world-saves')
        const actual = await recoverMcpOpenWorldCheckpointRepair(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
        if (actual) return { state: 'committed', operationId: row.id, result: actual }
      }
      if (row.name === 'storyforge_open_world_player_checkpoint_delete' || row.name === 'storyforge_open_world_player_save_delete') {
        const { recoverMcpOpenWorldSaveDeletion } = await import('./open-world-saves')
        const actual = await recoverMcpOpenWorldSaveDeletion(await readAuthorizedWorkspace(this.auth), row.id)
        if (actual) return { state: 'committed', operationId: row.id, result: actual }
      }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_avg_player_action') {
      const { recoverMcpAvgAction } = await import('./avg-player')
      const native = await recoverMcpAvgAction(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_avg_player_checkpoint_save' || row.name === 'storyforge_avg_player_fork') &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgCheckpoint, recoverMcpAvgFork } = await import('./avg-save-data')
      const recover = row.name === 'storyforge_avg_player_fork' ? recoverMcpAvgFork : recoverMcpAvgCheckpoint
      const native = await recover(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_avg_player_save_delete' && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpAvgSaveRemoval } = await import('./avg-save-data')
      const native = await recoverMcpAvgSaveRemoval(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_adventure_player_action') {
      const { recoverMcpAdventureAction } = await import('./adventure-player')
      const native = await recoverMcpAdventureAction(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_adventure_player_checkpoint_save' ||
      row.name === 'storyforge_adventure_player_checkpoint_repair' || row.name === 'storyforge_adventure_player_fork')) {
      const { recoverMcpAdventureCheckpoint, recoverMcpAdventureFork } = await import('./adventure-save-data')
      const recover = row.name === 'storyforge_adventure_player_fork' ? recoverMcpAdventureFork : recoverMcpAdventureCheckpoint
      const native = await recover(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_adventure_player_save_delete') {
      const { recoverMcpAdventureSaveRemoval } = await import('./adventure-save-data')
      const native = await recoverMcpAdventureSaveRemoval(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_adventure_package_import' && row.nativeAdventurePackage && !this.executing.has(row.id)) {
      const { recoverMcpAdventurePackageImport } = await import('./adventure-package')
      const native = await recoverMcpAdventurePackageImport(await readAuthorizedWorkspace(this.auth), row.nativeAdventurePackage, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_adventure_package_delete' && !this.executing.has(row.id)) {
      const { recoverMcpAdventurePackageRemoval } = await import('./adventure-package')
      const native = await recoverMcpAdventurePackageRemoval(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_adventure_player_model_start' || row.name === 'storyforge_adventure_player_model_decide' ||
        row.name === 'storyforge_adventure_player_model_cancel')) {
      const { getMcpAdventureModel } = await import('./adventure-model')
      const native = await getMcpAdventureModel(await readAuthorizedWorkspace(this.auth), { sessionId: row.nativeRuntimeSessionId, runId: row.nativeRunId })
      if (row.name === 'storyforge_adventure_player_model_start') return { ...native, operationId: row.id }
      const expected = row.nativeAdventureDecision === 'adopt' ? 'committed' : 'cancelled'
      return { ...native, state: native.state === expected ? expected : 'needs_verification', operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_town_player_action') {
      const { recoverMcpTownAction } = await import('./town-player')
      const native = await recoverMcpTownAction(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_town_player_checkpoint_save' || row.name === 'storyforge_town_player_fork')) {
      const { recoverMcpTownCheckpoint, recoverMcpTownFork } = await import('./town-player')
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = row.name === 'storyforge_town_player_checkpoint_save'
        ? await recoverMcpTownCheckpoint(owner, row.nativeRuntimeSessionId, row.id) : await recoverMcpTownFork(owner, row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_town_authoring_brief_prepare') {
      const { recoverMcpTownBrief } = await import('./town-authoring')
      const native = await recoverMcpTownBrief(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeProductionId && row.name === 'storyforge_town_author_build_revise') {
      const { recoverMcpTownBuildRevision } = await import('./town-author-build')
      const native = await recoverMcpTownBuildRevision(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_town_authoring_save' || row.name === 'storyforge_town_authoring_world_select' ||
      row.name === 'storyforge_town_authoring_source_save' || row.name === 'storyforge_town_authoring_consult_adopt' ||
      row.name === 'storyforge_town_authoring_consult_archive') {
      const { recoverMcpTownDraftChange } = await import('./town-authoring')
      const native = await recoverMcpTownDraftChange(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_chat_authoring_save' || row.name === 'storyforge_chat_authoring_world_select' ||
      row.name === 'storyforge_chat_authoring_source_review_confirm' || row.name === 'storyforge_chat_authoring_card_import' ||
      (row.name === 'storyforge_chat_authoring_source_edit' && row.nativeRunId === undefined)) {
      const { recoverMcpChatAuthoring } = await import('./chat-authoring')
      const native = await recoverMcpChatAuthoring(await readAuthorizedWorkspace(this.auth), row.id)
      if (native && (row.name !== 'storyforge_chat_authoring_card_import' ||
        (row.nativeSourceSha256 && native.importedCard?.origin.contentHash === row.nativeSourceSha256))) {
        return { state: 'committed', operationId: row.id, result: native }
      }
    }
    if (row.nativeChatSourceTask && row.nativeRunId && (row.name === 'storyforge_chat_authoring_source_run_start' ||
      row.name === 'storyforge_chat_authoring_source_run_control' || row.name === 'storyforge_chat_authoring_source_edit')) {
      const native = await import('./chat-source-authoring')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (row.name === 'storyforge_chat_authoring_source_edit') {
        const proof = await native.recoverMcpChatSourceAdoption(owner, row.nativeChatSourceTask, row.nativeRunId, row.id)
        if (proof) return { state: 'committed', operationId: row.id, result: proof }
      } else if (row.name === 'storyforge_chat_authoring_source_run_control') {
        const ended = await native.recoverMcpChatSourceEnd(owner, row.nativeChatSourceTask, row.nativeRunId, row.id)
        if (ended) return { ...ended, operationId: row.id }
      } else return { ...await native.getMcpChatSourceRun(owner, row.nativeChatSourceTask, row.nativeRunId), operationId: row.id }
    }
    if (row.nativeRunId && !this.executing.has(row.id) && (row.name === 'storyforge_chat_authoring_consult_adopt' ||
      row.name === 'storyforge_chat_authoring_consult_end' || row.name === 'storyforge_chat_authoring_consult_generate')) {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chat-consultation')
      if (row.name === 'storyforge_chat_authoring_consult_adopt') {
        const result = await native.recoverMcpChatConsultationAdoption(owner, row.nativeRunId, row.id)
        if (result) return { state: 'committed', operationId: row.id, result }
      } else if (row.name === 'storyforge_chat_authoring_consult_end') {
        const result = await native.recoverMcpChatConsultationEnd(owner, row.nativeRunId, row.id)
        if (result) return { ...result, operationId: row.id }
      } else if (['running', 'needs_verification'].includes(row.state)) {
        const result = await native.getMcpChatConsultation(owner, row.nativeRunId)
        return { ...result, operationId: row.id }
      }
    }
    if (row.nativeProductionId && !this.executing.has(row.id) &&
      (row.name === 'storyforge_chat_author_situation_confirm' || row.name === 'storyforge_chat_author_media_confirm')) {
      const { recoverMcpChatBuildDecision } = await import('./chat-author-build')
      const native = await recoverMcpChatBuildDecision(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id,
        row.name === 'storyforge_chat_author_situation_confirm' ? 'confirm-chat-situation' : 'confirm-chat-media')
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_chat_experience_import' && row.nativeSourceSha256 &&
      (row.state === 'running' || row.state === 'needs_verification') && !this.executing.has(row.id)) {
      const { recoverMcpChatExperienceInstall } = await import('./chat-experience')
      const native = await recoverMcpChatExperienceInstall(await readAuthorizedWorkspace(this.auth), row.id, row.nativeSourceSha256)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_chat_player_upgrade_copy' && row.nativeChatReleaseUpgrade &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChatUpgrade } = await import('./chat-upgrade')
      const native = await recoverMcpChatUpgrade(await readAuthorizedWorkspace(this.auth), row.nativeChatReleaseUpgrade, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRunId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_town_authoring_consult_generate' || row.name === 'storyforge_town_authoring_consult_end')) {
      const { getMcpTownConsult } = await import('./town-consultation')
      const native = await getMcpTownConsult(await readAuthorizedWorkspace(this.auth), row.nativeRunId)
      const state = row.name === 'storyforge_town_authoring_consult_end' && native.state !== 'cancelled' ? 'needs_verification' : native.state
      return { ...native, state, operationId: row.id }
    }
    if (row.name === 'storyforge_town_player_save_delete') {
      const { recoverMcpTownSaveRemoval } = await import('./town-save-data')
      const native = await recoverMcpTownSaveRemoval(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_town_player_send' || row.name === 'storyforge_town_player_conversation_integrate')) {
      const { recoverMcpTownSend, recoverMcpTownIntegration } = await import('./town-conversation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = row.name === 'storyforge_town_player_send' ? await recoverMcpTownSend(owner, row.nativeRuntimeSessionId, row.id)
        : await recoverMcpTownIntegration(owner, row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRunId && row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_town_player_reply_generate' || row.name === 'storyforge_town_player_reply_decide' || row.name === 'storyforge_town_player_reply_end')) {
      const { getMcpTownReply } = await import('./town-conversation')
      const native = await getMcpTownReply(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeRunId)
      const expected = row.nativeChatReplyDecision === 'adopt' ? 'committed' : 'cancelled'
      return { ...native, ...(row.name !== 'storyforge_town_player_reply_generate' && native.state !== expected ? { state: 'needs_verification' as const } : {}), operationId: row.id }
    }
    if (row.nativeRunId && row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_town_player_director_generate' || row.name === 'storyforge_town_player_director_decide' || row.name === 'storyforge_town_player_director_end')) {
      const { getMcpTownDirector } = await import('./town-director')
      const native = await getMcpTownDirector(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeRunId)
      const expected = row.nativeChatReplyDecision === 'adopt' ? 'committed' : 'cancelled'
      return { ...native, ...(row.name !== 'storyforge_town_player_director_generate' && native.state !== expected ? { state: 'needs_verification' as const } : {}), operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_chat_player_send' ||
      row.name === 'storyforge_chat_player_draft_send' && ['running', 'needs_verification'].includes(row.state))) {
      const { recoverMcpChatSend } = await import('./chat-player')
      const native = await recoverMcpChatSend(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && ['running', 'needs_verification'].includes(row.state)
      && (row.name === 'storyforge_chat_player_draft_save' || row.name === 'storyforge_chat_player_voice_session_control')) {
      const { recoverMcpChatDraftSave } = await import('./chat-draft')
      const native = await recoverMcpChatDraftSave(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_chat_player_checkpoint_save' || row.name === 'storyforge_chat_player_fork')) {
      const { recoverMcpChatCheckpoint, recoverMcpChatFork } = await import('./chat-player')
      const recover = row.name === 'storyforge_chat_player_fork' ? recoverMcpChatFork : recoverMcpChatCheckpoint
      const native = await recover(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && row.name === 'storyforge_chat_player_reply_generate'
      && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !this.executing.has(row.id)) {
      const { getMcpChatReply } = await import('./chat-reply')
      const native = await getMcpChatReply(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeRunId)
      return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && row.nativeChatReplyDecision && row.name === 'storyforge_chat_player_reply_decide'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { getMcpChatReply } = await import('./chat-reply')
      const native = await getMcpChatReply(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeRunId)
      if (native.state === (row.nativeChatReplyDecision === 'adopt' ? 'committed' : 'cancelled')) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_chat_player_narrative_compare' || row.name === 'storyforge_chat_player_narrative_resume_review' ||
        row.name === 'storyforge_chat_player_narrative_select' || row.name === 'storyforge_chat_player_narrative_cancel')) {
      const { getMcpChatNarrative, recoverMcpChatNarrativeTrigger } = await import('./chat-narrative')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (row.nativeRunId) {
        const native = await getMcpChatNarrative(owner, row.nativeRuntimeSessionId, row.nativeRunId)
        if (row.name === 'storyforge_chat_player_narrative_compare' || row.name === 'storyforge_chat_player_narrative_resume_review' ||
          (row.name === 'storyforge_chat_player_narrative_cancel' && native.state === 'cancelled') ||
          (row.name === 'storyforge_chat_player_narrative_select' && native.state === 'committed' && native.result &&
            'optionKey' in native.result && native.result.optionKey === row.nativeChatNarrativeOption)) return { ...native, operationId: row.id }
      } else if (row.name === 'storyforge_chat_player_narrative_compare') {
        const native = await recoverMcpChatNarrativeTrigger(owner, row.nativeRuntimeSessionId, row.id)
        if (native) return { state: 'needs_verification', result: native, operationId: row.id }
      }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_chat_player_memory_change' && ['running', 'needs_verification'].includes(row.state)) {
      const { recoverMcpChatMemoryChange } = await import('./chat-records')
      const native = await recoverMcpChatMemoryChange(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', result: native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && ['running', 'needs_verification', 'candidate_ready'].includes(row.state) && !this.executing.has(row.id) &&
      (row.name === 'storyforge_chat_player_memory_generate' || row.name === 'storyforge_chat_player_memory_review_resume' ||
        row.name === 'storyforge_chat_player_memory_candidate_record' || row.name === 'storyforge_chat_player_memory_run_cancel')) {
      const { getMcpChatMemoryRun } = await import('./chat-memory-model')
      const native = await getMcpChatMemoryRun(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeRunId)
      if (row.name === 'storyforge_chat_player_memory_generate' || row.name === 'storyforge_chat_player_memory_review_resume' ||
        row.name === 'storyforge_chat_player_memory_candidate_record' && native.state === 'committed' ||
        row.name === 'storyforge_chat_player_memory_run_cancel' && native.state === 'cancelled') return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.name === 'storyforge_chat_player_scene_change' && ['running', 'needs_verification'].includes(row.state)) {
      const { recoverMcpChatSceneChange } = await import('./chat-scenes')
      const native = await recoverMcpChatSceneChange(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', result: native, operationId: row.id }
    }
    if (row.name === 'storyforge_chat_player_save_delete') {
      const { recoverMcpChatSaveRemoval } = await import('./chat-saves')
      const native = await recoverMcpChatSaveRemoval(await readAuthorizedWorkspace(this.auth), row.id)
      if (native) return { state: 'committed', result: native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgScripted && row.name === 'storyforge_ttrpg_scripted_table_change'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpScriptedTableChange } = await import('./ttrpg-scripted')
      const native = await recoverMcpScriptedTableChange(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id, row.nativeTtrpgScripted)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && row.nativeScriptedKp
      && (row.name === 'storyforge_ttrpg_scripted_kp_generate' || row.name === 'storyforge_ttrpg_scripted_kp_decide')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpScriptedKp } = await import('./ttrpg-scripted-kp')
      const native = await recoverMcpScriptedKp(await readAuthorizedWorkspace(this.auth), this.auth, row.nativeRuntimeSessionId, row.nativeRunId, row.nativeScriptedKp)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeRunId && row.nativeScriptedDecision
      && (row.name === 'storyforge_ttrpg_scripted_decision_generate' || row.name === 'storyforge_ttrpg_scripted_decision_decide')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpScriptedDecision } = await import('./ttrpg-scripted-decision')
      const native = await recoverMcpScriptedDecision(await readAuthorizedWorkspace(this.auth), this.auth, row.nativeRunId, row.nativeScriptedDecision)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeScriptedMedia && row.name === 'storyforge_ttrpg_scripted_media_change'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpScriptedMediaChange } = await import('./ttrpg-scripted-media')
      const result = await recoverMcpScriptedMediaChange(await readAuthorizedWorkspace(this.auth), row.id, row.nativeScriptedMedia)
      if (result) return { state: 'committed', result, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeScriptedContinuation && row.name === 'storyforge_ttrpg_scripted_continuation_create'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpScriptedContinuation } = await import('./ttrpg-scripted-continuation')
      const native = await recoverMcpScriptedContinuation(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeScriptedContinuation)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_discussion_send'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgOpenMessage } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgOpenMessage(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer, row.id)
      if (native) return { state: 'committed', result: native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_manual_propose'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgManualAction } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgManualAction(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer.viewerKey, row.id)
      if (native) return { state: native.operationKey ? 'committed' : 'needs_verification', result: native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgManualResume && row.name === 'storyforge_ttrpg_open_manual_resume'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgManualResume } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgManualResume(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgManualResume.epochKey)
      if (native && native.proposalSequence > row.nativeTtrpgManualResume.baseSequence) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgRisk && row.name === 'storyforge_ttrpg_open_risk_decide'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgRiskDecision } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgRiskDecision(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer, row.nativeTtrpgRisk)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgChoice
      && (row.name === 'storyforge_ttrpg_open_private_choice_disclose' || row.name === 'storyforge_ttrpg_open_consequence_choose')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgChoice } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgChoice(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer, row.nativeTtrpgChoice)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgEffect
      && (row.name === 'storyforge_ttrpg_open_effect_propose' || row.name === 'storyforge_ttrpg_open_effect_decide')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgEffect } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgEffect(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer, row.nativeTtrpgEffect)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_chat_player_media_generate' && row.nativeRuntimeSessionId && row.nativeChatVisualOperation &&
      ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpChatVisualOperation } = await import('./chat-visuals')
      const native = await recoverMcpChatVisualOperation(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeChatVisualOperation)
      return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgSettlement && row.name === 'storyforge_ttrpg_open_settle'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgOpenSettlement } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgOpenSettlement(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        { ...row.nativeTtrpgViewer, ...row.nativeTtrpgSettlement })
      const settled = native.status === 'completed' || native.nextStepKind === 'narration'
      if (native.advanced) return { state: settled ? 'committed' : 'needs_verification', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgSettlement && row.name === 'storyforge_ttrpg_open_host_narrate'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgHostNarration } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgHostNarration(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgSettlement.operationKey, row.nativeTtrpgSettlement.frozenPlanHash)
      if (native && native.eventSequence > row.nativeTtrpgSettlement.baseSequence) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgKp
      && (row.name === 'storyforge_ttrpg_open_kp_generate' || row.name === 'storyforge_ttrpg_open_kp_adopt')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgKp } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgKp(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgKp)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgHosting && row.name === 'storyforge_ttrpg_open_hosting_change'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgHosting } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgHosting(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.id, row.nativeTtrpgHosting)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgContinuation && row.name === 'storyforge_ttrpg_open_continuation_start'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgContinuation } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgContinuation(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer, row.nativeTtrpgContinuation)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgStage && row.name === 'storyforge_ttrpg_open_stage_change'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgStageChange } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgStageChange(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer, row.nativeTtrpgStage)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentOrigin && row.name === 'storyforge_ttrpg_open_intent_generate'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgIntentGeneration } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgIntentGeneration(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentOrigin)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentAdoption && row.name === 'storyforge_ttrpg_open_intent_adopt'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgIntentAdoption } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgIntentAdoption(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentAdoption)
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentRejection && row.name === 'storyforge_ttrpg_open_intent_reject'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgIntentRejection } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgIntentRejection(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentRejection)
      if (native) return { state: native.reconciled ? 'committed' : 'needs_verification', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgModelCancellation && row.name === 'storyforge_ttrpg_open_model_cancel'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgModelCancellation } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgModelCancellation(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgModelCancellation)
      if (native) return { state: native.reconciled ? 'committed' : 'needs_verification', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgIntentClarification && row.name === 'storyforge_ttrpg_open_intent_clarify'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgIntentClarification } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgIntentClarification(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer.viewerKey, row.nativeTtrpgIntentClarification)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgEpochKey && row.name === 'storyforge_ttrpg_open_finish_turn'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgFinishTurn } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgFinishTurn(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId,
        row.nativeTtrpgViewer, row.nativeTtrpgEpochKey, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_safety_change'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgSafety } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgSafety(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.name === 'storyforge_ttrpg_open_seat_claim'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgSeatClaim } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgSeatClaim(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.nativeRuntimeSessionId && row.nativeTtrpgViewer && row.nativeTtrpgStartBaseSequence !== undefined && row.name === 'storyforge_ttrpg_open_start'
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgTableStart } = await import('./ttrpg-open')
      const native = await recoverMcpTtrpgTableStart(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.nativeTtrpgViewer,
        { submissionKey: row.id, baseSequence: row.nativeTtrpgStartBaseSequence })
      if (native) return { ...native, operationId: row.id }
    }
    if (row.nativeRuntimeSessionId && (row.name === 'storyforge_ttrpg_open_checkpoint_save' || row.name === 'storyforge_ttrpg_open_fork')
      && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      const { recoverMcpTtrpgCheckpoint, recoverMcpTtrpgFork } = await import('./ttrpg-saves')
      const recover = row.name === 'storyforge_ttrpg_open_checkpoint_save' ? recoverMcpTtrpgCheckpoint : recoverMcpTtrpgFork
      const native = await recover(await readAuthorizedWorkspace(this.auth), row.nativeRuntimeSessionId, row.id)
      if (native) return { state: 'committed', operationId: row.id, result: native }
    }
    if (row.name === 'storyforge_project_import_workspace_package' || row.name === 'storyforge_project_import_folder') {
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
    } else if (row.nativeWorkspaceUid && row.name === 'storyforge_workspace_create') {
      const generic = await readMcpWorkspaceByUid(row.nativeWorkspaceUid).catch(() => undefined)
      if (generic) {
        const actual = generic.work.kind === 'avg' ? await (await import('./avg-authoring')).recoverMcpAvgCreation(row.nativeWorkspaceUid).catch(() => undefined)
          : generic.work.kind === 'ai-town' ? await (await import('./town-authoring')).recoverMcpTownCreation(row.nativeWorkspaceUid).catch(() => undefined)
            : generic.work.kind === 'character-interaction' ? await (await import('./chat-authoring')).recoverMcpChatCreation(row.nativeWorkspaceUid).catch(() => undefined)
              : { workspace: generic, path: '/home/data?project=' + generic.projectId }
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
    if (row.nativeProductionId && row.nativeBuildId && row.name === 'storyforge_product_production_resolve_blocker') {
      const { recoverMcpProductionBlocker } = await import('./production-blocker')
      const actual = await recoverMcpProductionBlocker(await readAuthorizedWorkspace(this.auth), {
        productionId: row.nativeProductionId, buildId: row.nativeBuildId,
      }, row.id)
      if (actual) return actual
    }
    if (row.nativeProductionId && ['running', 'needs_verification'].includes(row.state) && !this.executing.has(row.id)) {
      if (row.name === 'storyforge_product_production_resume' && row.nativeBuildId) {
        const { recoverMcpProductionResume } = await import('./production-pause')
        const actual = await recoverMcpProductionResume(await readAuthorizedWorkspace(this.auth), {
          productionId: row.nativeProductionId, buildId: row.nativeBuildId,
        }, row.id)
        if (actual) return actual
      }
      if (row.name === 'storyforge_ttrpg_production_original_retain' && row.nativeBuildId && row.nativeTtrpgOriginalCapture) {
        const { recoverMcpTtrpgOriginalCapture } = await import('./ttrpg-production-original')
        const actual = await recoverMcpTtrpgOriginalCapture(await readAuthorizedWorkspace(this.auth), {
          productionId: row.nativeProductionId, buildId: row.nativeBuildId,
        }, row.nativeTtrpgOriginalCapture, row.id).catch(() => undefined)
        if (actual) return actual
      }
      if (row.name === 'storyforge_ttrpg_production_original_book') {
        const { recoverMcpTtrpgOriginalBook } = await import('./ttrpg-production-original')
        const actual = await recoverMcpTtrpgOriginalBook(await readAuthorizedWorkspace(this.auth), row.nativeProductionId, row.id)
        if (actual) return actual
      }
      if (row.name === 'storyforge_ttrpg_production_revision_apply' && row.nativeBuildId && row.nativeTtrpgProductionRevisionKind) {
        const { recoverMcpTtrpgRevision } = await import('./ttrpg-production-revision')
        const actual = await recoverMcpTtrpgRevision(await readAuthorizedWorkspace(this.auth), {
          productionId: row.nativeProductionId, buildId: row.nativeBuildId,
        }, row.nativeTtrpgProductionRevisionKind, row.id)
        if (actual) return actual
      }
    }
    if (row.nativeProductionId && !['storyforge_open_world_creator_resume', 'storyforge_product_production_resolve_blocker',
      'storyforge_ttrpg_production_original_book', 'storyforge_ttrpg_production_revision_apply', 'storyforge_product_production_resume'].includes(row.name)) {
      const { readMcpProductionControl } = await import('./production')
      const owner = await readAuthorizedWorkspace(this.auth)
      const actual = await readMcpProductionControl(owner, row.nativeProductionId, row.id)
      if (actual) return actual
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

  private async queue(command: RequestedCommand): Promise<McpResult> {
    const inputHash = await hashCanonicalValue(command.args)
    let scopeKey = this.auth.scopeKey
    if (command.name === 'storyforge_ttrpg_online_room_command' || command.name === 'storyforge_ttrpg_online_room_manage') {
      const { readMcpOnlineRoomJournalScope } = await import('./online-room')
      scopeKey = await readMcpOnlineRoomJournalScope(this.auth, command.args) ?? scopeKey
    }
    let workspaceDeletion: McpWorkspaceDeletionReview | undefined
    let worldWorkSelection: McpWorldWorkSelectionReview | undefined
    let usageClear: McpUsageClearReview | undefined
    let clientUpdate: McpClientUpdateReview | undefined
    let liveEditor: PreparedMcpLiveChapterEditor | undefined
    let workshopWorkflow: McpWorkshopWorkflowPreparation | undefined
    const isLiveEditorCommand = command.name === 'storyforge_work_editor_read_selection' || command.name === 'storyforge_work_editor_history'
      || command.name === 'storyforge_work_editor_replace_selection'
    if (command.name === 'storyforge_extension_workflow_copy') {
      const { prepareMcpWorkshopWorkflow } = await import('./workshop-workflows')
      workshopWorkflow = await prepareMcpWorkshopWorkflow(this.auth, command.args.toolName)
    }
    const prior = command.name === 'storyforge_workspace_delete' || command.name === 'storyforge_world_work_select'
      || command.name === 'storyforge_device_usage_clear' || command.name === 'storyforge_device_update_control' || isLiveEditorCommand || scopeKey !== this.auth.scopeKey
      ? await readMcpReceiptByRequest(this.auth.scopeKey, command.name, command.args.requestKey) : undefined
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
    if (isLiveEditorCommand && (!prior || prior.state === 'awaiting_author' && prior.inputHash === inputHash && !this.pending.has(prior.id))) {
      const { prepareMcpLiveChapterEditor } = await import('./live-chapter-editor')
      liveEditor = await prepareMcpLiveChapterEditor(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
    }
    const row = prior ?? await getOrStartMcpReceipt({
      scopeKey, name: command.name, requestKey: command.args.requestKey, inputHash,
    })
    if (row.inputHash !== inputHash) {
      return { state: 'conflict', message: 'This request key is already bound to different input.' }
    }
    if (row.state !== 'awaiting_author' || this.pending.has(row.id) || row.createdAt + APPROVAL_TIME_MS <= Date.now()) {
      return this.inspect(row)
    }
    for (const [id, pending] of this.pending) {
      if (pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) this.pending.delete(id)
    }
    if (this.pending.size >= MAX_PENDING_APPROVALS) {
      throw new McpActionError('conflict', 'Review the pending requests in StoryForge before adding another.')
    }
    const title = workshopWorkflow ? 'Copy Workshop workflow' : listMcpTools(this.auth.capability, this.auth.product).find(tool => tool.name === command.name)!.title
    const pending: PendingRequest = { command, receipt: row, title, workshopWorkflow, clientUpdate, liveEditor,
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
    if (command.name === 'storyforge_chat_player_voice_session_control') {
      const { prepareMcpChatVoiceSession } = await import('./chat-live-voice')
      const { native, speech, voice } = await prepareMcpChatVoiceSession(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      const { kind } = command.args.action
      const actions = { listen: '使用当前设备的麦克风和浏览器识别。识别文字须单独确认才会进入输入框。',
        finish: '结束当前录音并在应用内核对识别文字。', speak: '在此设备上朗读这条当前玩家可见的角色对白。',
        stop: '停止当前朗读或放弃当前录音。', pause: '暂停当前角色朗读。', resume: '继续当前角色朗读。',
        'discard-transcript': '放弃以下尚未填写的识别文字。',
        'confirm-transcript': '将以下文字追加到此存档、此听众的未发送草稿。' }
      pending.target = native.view.title
      pending.authorText = { field: { label: '角色聊天语音', proposed: actions[kind],
        value: speech?.spoken ?? (kind === 'confirm-transcript' || kind === 'discard-transcript' ? voice.transcript : undefined) } }
    }
    if (command.name === 'storyforge_chat_player_voice_transcript_read') {
      const { readMcpChatVoiceTranscript } = await import('./chat-live-voice')
      const transcript = await readMcpChatVoiceTranscript(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = transcript.title
      pending.authorText = { field: { label: '本次麦克风识别文字', value: transcript.text,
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
    if (command.name === 'storyforge_world_work_select') {
      const { prepareMcpWorldWorkSelection } = await import('./world-works')
      pending.worldWorkSelection = worldWorkSelection
        ?? await prepareMcpWorldWorkSelection(this.auth, command.args.selection, command.args.expectedRevision)
      pending.target = pending.worldWorkSelection.targetTitle
    }
    if (command.name === 'storyforge_library_open') {
      const { checkMcpLibraryItem } = await import('./library')
      const { item } = await checkMcpLibraryItem(command.args)
      pending.target = item.title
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
    if (command.name === 'storyforge_project_folder_bind' || command.name === 'storyforge_project_folder_clear') {
      const { previewMcpFolderBinding } = await import('./folder-snapshot')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.folderBinding = { current: await previewMcpFolderBinding(owner,
        command.name === 'storyforge_project_folder_bind' ? command.args.expectedBound : true) }
    }
    if (command.name === 'storyforge_project_import_folder') pending.folderBinding = { current: null }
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
    if (command.name === 'storyforge_device_example_start') {
      const { previewMcpBuiltinExampleStart } = await import('./builtin-examples')
      const { approvalHash, review } = await previewMcpBuiltinExampleStart(this.auth, command.args)
      pending.builtinExample = review
      pending.builtinExampleApprovalHash = approvalHash
    }
    if (command.name === 'storyforge_device_example_action') {
      const { previewMcpBuiltinExampleAction } = await import('./builtin-examples')
      pending.builtinExample = await previewMcpBuiltinExampleAction(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_example_checkpoint_save' || command.name === 'storyforge_device_example_fork') {
      const { previewMcpBuiltinExampleSave } = await import('./builtin-examples')
      pending.builtinExample = await previewMcpBuiltinExampleSave(this.auth, command.args)
    }
    if (command.name === 'storyforge_device_example_history') {
      const { readMcpBuiltinExampleHistory } = await import('./builtin-examples')
      pending.builtinExample = (await readMcpBuiltinExampleHistory(this.auth, command.args)).review
    }
    if (command.name === 'storyforge_device_example_media_read') {
      const { previewMcpBuiltinExampleMedia } = await import('./builtin-examples')
      pending.builtinExample = await previewMcpBuiltinExampleMedia(this.auth, command.args)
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
    if (command.name === 'storyforge_workspace_update_metadata') {
      const { assertMcpWorkspaceMetadataRevision } = await import('./workspace')
      const owner = await readAuthorizedWorkspace(this.auth)
      assertMcpWorkspaceMetadataRevision(owner, command.args.expectedUpdatedAt)
      pending.target = owner.project.workspacePurpose === 'world-engine' ? owner.world.name : owner.work.title
    }
    if (command.name === 'storyforge_workspace_create') {
      pending.target = command.args.title
      if (command.args.chatMode !== undefined && command.args.product !== 'character-interaction') {
        throw new McpActionError('invalid_input', 'Character chat mode applies only to a character chat workspace.')
      }
      if (command.args.product === 'character-interaction') (await import('./chat-authoring')).checkMcpChatCreation(command.args)
      if (command.args.product === 'ai-town') (await import('./town-authoring')).checkMcpTownCreation(command.args)
      if (command.args.product === 'avg') (await import('./avg-authoring')).checkMcpAvgCreation(command.args)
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
    if (command.name === 'storyforge_work_layout_change') {
      const { previewMcpWorkPanelLayout } = await import('./work-panel-layout')
      const { panel, collapsed, width, stacked } = previewMcpWorkPanelLayout(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
      const { change } = command.args
      const current = stacked ? '已展开 · 窄屏排列' : `已展开 · ${width} px`
      pending.authorText = { field: { label: panel === 'chapters' ? '章节侧栏' : '大纲侧栏',
        value: collapsed ? '已收起' : current,
        proposed: change.kind === 'resize' ? `调整为 ${change.width} px` : change.kind === 'expand' ? '展开侧栏' : '收起侧栏' } }
    }
    if (command.name === 'storyforge_work_chapter_save') {
      const { describeMcpTextChanges, previewMcpChapterSave } = await import('./author-text')
      const { detail, change, unchanged, comparison, comparisonHash } = await previewMcpChapterSave(await readAuthorizedWorkspace(this.auth), command.args)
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
    if (command.name === 'storyforge_ttrpg_online_room_connect') {
      const { prepareMcpOnlineSetup } = await import('./online-room')
      pending.onlineSetup = await prepareMcpOnlineSetup(this.auth, command.args)
    }
    if (command.name === 'storyforge_ttrpg_online_room_command') {
      const { prepareMcpOnlineCommand } = await import('./online-room')
      pending.onlineCommand = await prepareMcpOnlineCommand(this.auth, command.args)
    }
    if (command.name === 'storyforge_ttrpg_online_room_connection') {
      const { prepareMcpOnlineConnection } = await import('./online-room')
      pending.onlineConnection = await prepareMcpOnlineConnection(this.auth, command.args)
    }
    if (command.name === 'storyforge_ttrpg_online_room_manage') {
      const { prepareMcpOnlineManagement } = await import('./online-room')
      pending.onlineManagement = await prepareMcpOnlineManagement(this.auth, command.args)
    }
    if (command.name === 'storyforge_community_lfg_change') {
      const { prepareMcpLfgChange } = await import('./community-recruitment')
      pending.communityLfgChange = await prepareMcpLfgChange(this.auth, command.args)
    }
    if (command.name === 'storyforge_community_lfg_prepare_room') {
      const { prepareMcpLfgRoom } = await import('./community-recruitment')
      pending.communityLfgRoom = await prepareMcpLfgRoom(this.auth, command.args)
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
    await this.prepareGameReview(command, pending)
    await this.prepareRuntimeAndReleaseReview(command, pending)
    assertMcpAuthorization(this.auth)
    this.pending.set(row.id, pending)
    this.publishApprovals()
    return { state: 'awaiting_author', operationId: row.id }
  }

  private async prepareManuscriptAndNodeReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    const { receipt: row } = pending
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
      pending.document = { target, ...selection }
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
        const { characterMatches, approvalHash } = await api.reviewMcpDocumentCharacterTargets(original)
        pending.document.candidateResult = candidate.result
        pending.document.characterMatches = characterMatches
        pending.documentApprovalHash = approvalHash
      }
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
      const { readMcpDocumentRevision } = await import('./document-import')
      const session = await readMcpDocumentRevision(await readAuthorizedWorkspace(this.auth), command.args)
      if (session.status === 'done') throw new McpActionError('conflict', 'This native import already completed.')
      pending.document = { target: session.importTarget, filename: session.filename }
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
      const { requireMcpScreenplayCandidate } = await import('./screenplay')
      const { candidate } = await requireMcpScreenplayCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash }
    }
    if (command.name === 'storyforge_screenplay_candidate_decide') {
      const { previewMcpScreenplayDecision } = await import('./screenplay')
      const reviewed = await previewMcpScreenplayDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.screenplay = { stage: reviewed.current.candidate.stage, manifestHash: reviewed.current.candidate.sourceManifestHash,
        decision: command.args.decision, draft: JSON.stringify(reviewed.payload, null, 2), replaceDownstream: reviewed.replaceDownstream,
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
      || command.name === 'storyforge_work_character_revision_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./character-revision-run')
      if (command.name === 'storyforge_work_character_revision_start') {
        pending.characterDriven = (await native.previewMcpCharacterRevisionStart(owner, command.args)).review
        pending.model = await captureMcpModel(native.characterRevisionModelCategory, owner.scope.projectId)
      } else if (command.name === 'storyforge_work_character_revision_read') {
        pending.characterDriven = (await native.readMcpCharacterRevisionAttachment(owner, command.args)).review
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
    if (command.name === 'storyforge_work_chapter_after_candidate_read') {
      const { readMcpChapterAfterCandidate } = await import('./chapter-after')
      const candidate = await readMcpChapterAfterCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: candidate.chapter.title }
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
      const { candidate, chapter } = await previewMcpProseDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.prose = { title: chapter.title, operation: candidate.operation === 'continue' ? 'continue' : 'generate',
        action: command.args.decision, draft: candidate.outputText }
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
    if (command.name === 'storyforge_comic_candidate_read') {
      const { requireMcpComicCandidate } = await import('./comic')
      const { candidate } = await requireMcpComicCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: candidate.stage, manifestHash: candidate.sourceManifestHash }
    }
    if (command.name === 'storyforge_comic_response_read') {
      const { readMcpComicResponse } = await import('./comic')
      const response = await readMcpComicResponse(await readAuthorizedWorkspace(this.auth), command.args)
      pending.comic = { stage: response.stage! }
    }
    if (command.name === 'storyforge_comic_candidate_decide') {
      const { previewMcpComicDecision } = await import('./comic')
      const comicOwner = await readAuthorizedWorkspace(this.auth)
      const { current, payload, visualInspection } = await previewMcpComicDecision(comicOwner, command.args)
      pending.comic = { stage: current.candidate.stage, manifestHash: current.candidate.sourceManifestHash,
        decision: command.args.decision, draft: JSON.stringify(payload, null, 2), recovery: !!command.args.recoverOperationId,
        targets: [...current.candidate.targetPageKeys, ...current.candidate.targetPanelKeys, ...current.candidate.targetIssueKeys],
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
      const { requireMcpMotionCandidate } = await import('./motion')
      const { candidate } = await requireMcpMotionCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: candidate.stage, episodeNumber: candidate.episodeNumber, manifestHash: candidate.sourceManifestHash }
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
      const { current, payload } = await previewMcpMotionDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: current.candidate.stage, episodeNumber: current.candidate.episodeNumber, manifestHash: current.candidate.sourceManifestHash,
        decision: command.args.decision, draft: JSON.stringify(payload, null, 2), recovery: !!command.args.recoverOperationId,
      }
    }
    if (command.name === 'storyforge_motion_prompt_pack_compile') {
      const { prepareMcpMotionPack } = await import('./motion')
      const pack = await prepareMcpMotionPack(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'compile-prompt-pack', episodeNumber: command.args.episodeNumber, targets: pack.shots, manifestHash: pack.manifestHash,
        provider: command.args.provider }
    }
    if (command.name === 'storyforge_motion_prompt_pack_read') {
      const { readMcpMotionPack } = await import('./motion')
      const { metadata } = await readMcpMotionPack(await readAuthorizedWorkspace(this.auth), command.args)
      pending.motion = { stage: 'read-prompt-pack', episodeNumber: metadata.episodeNumber, provider: metadata.provider }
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
      pending.target = [pending.target, node.name].filter(Boolean).join(' / ')
      pending.mapPath = worldMapMcpPath(owner)
    }
    if (command.name === 'storyforge_world_map_generate') pending.model = await captureMcpModel('geography.world-map')
    if (command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export') {
      const { checkMcpAtlasArtifact } = await import('./atlas')
      await checkMcpAtlasArtifact(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_world_map_paint_import' || command.name === 'storyforge_world_map_paint_generate'
      || command.name === 'storyforge_world_map_paint_remove') {
      const api = await import('./atlas-paint')
      const owner = await readAuthorizedWorkspace(this.auth)
      const target = api.mcpPaintTarget(command.args)
      const current = await api.describeMcpPaintState(owner, target)
      if (command.name === 'storyforge_world_map_paint_remove' && current.artHash !== command.args.artHash) {
        throw new McpActionError('conflict', 'The cached artwork changed. Read the atlas again.')
      }
      pending.atlasPaint = { ...target, oldArtHash: current.artHash }
      if (command.name === 'storyforge_world_map_paint_generate') pending.model = await api.captureMcpAtlasImageModel()
    }
    if (command.name === 'storyforge_world_map_paint_read' || command.name === 'storyforge_world_map_paint_adopt'
      || command.name === 'storyforge_world_map_paint_reject') {
      const candidate = (await this.atlasPaintSession()).get(command.args)
      const owner = await readAuthorizedWorkspace(this.auth)
      const node = await readMcpMapNode(owner, candidate.target.worldNodeId)
      pending.target = [pending.target, node.name].filter(Boolean).join(' / ')
      pending.mapPath = worldMapMcpPath(owner)
      pending.atlasPaint = { ...candidate.target, candidateHash: candidate.candidateHash, oldArtHash: candidate.oldArtHash,
        image: command.name === 'storyforge_world_map_paint_adopt' ? candidate.art.image : undefined }
      if (command.name === 'storyforge_world_map_paint_adopt') {
        if (candidate.staleAtReceipt) throw new McpActionError('conflict', 'The original map changed while the image provider was generating.')
        if (candidate.art.version !== 2) throw new McpActionError('not_available', 'Use the native map view to display a legacy package temporarily.')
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
    if (command.name === 'storyforge_short_novel_candidate_generate') {
      const { checkMcpShortNovelGeneration } = await import('./short-novel')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { category, path, chapterTitle } = await checkMcpShortNovelGeneration(owner, command.args)
      pending.model = await captureMcpModel(category)
      pending.target = [owner.work.title, chapterTitle].filter(Boolean).join(' / ')
      pending.shortNovel = { ...command.args, path }
    }
    if (command.name === 'storyforge_short_novel_candidate_read' || command.name === 'storyforge_short_novel_candidate_adopt'
      || command.name === 'storyforge_short_novel_candidate_reject') {
      const { checkMcpShortNovelAdoption, checkMcpShortNovelCandidate } = await import('./short-novel')
      const check = command.name === 'storyforge_short_novel_candidate_adopt' ? checkMcpShortNovelAdoption : checkMcpShortNovelCandidate
      const { metadata } = await check(await readAuthorizedWorkspace(this.auth), command.args)
      pending.shortNovel = { stage: metadata.stage, path: metadata.path,
        chapterKey: metadata.chapterKey ?? undefined, issueKey: metadata.issueKey ?? undefined }
    }
    if (command.name === 'storyforge_product_release_export') {
      const { checkMcpProductRelease } = await import('./production')
      const release = await checkMcpProductRelease(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, release.label + ' (v' + release.version + ')'].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_adventure_package_export') {
      const { prepareMcpAdventurePackageExport } = await import('./adventure-package')
      pending.adventurePackage = (await prepareMcpAdventurePackageExport(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_adventure_author_review_read') {
      const { previewMcpAdventureAuthorReview } = await import('./adventure-author-review')
      const { review, revision } = await previewMcpAdventureAuthorReview(await readAuthorizedWorkspace(this.auth), command.args)
      pending.adventureAuthorReview = review
      pending.adventureAuthorReviewRevision = revision
    }
    if (command.name === 'storyforge_adventure_author_media_revise') {
      const { previewMcpAdventureMediaRevision } = await import('./adventure-author-review')
      const { review, revision } = await previewMcpAdventureMediaRevision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.adventureAuthorReview = review
      pending.adventureAuthorReviewRevision = revision
    }
    if (command.name === 'storyforge_adventure_author_content_revise') {
      const { checkMcpAdventureContentRevisionBase, previewMcpAdventureContentRevision } = await import('./adventure-content-revision')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.args.revisions) {
        const { review, reviewed } = await previewMcpAdventureContentRevision(owner, command.args)
        pending.adventureContentRevision = review
        pending.adventureAuthorReviewRevision = reviewed
      } else {
        const { production, build } = await checkMcpAdventureContentRevisionBase(owner, command.args)
        pending.target = [production.title, `Build ${build.buildNumber}`].join(' · ')
      }
    }
    if (command.name === 'storyforge_adventure_author_visual_confirm') {
      const { checkMcpAdventureVisualConfirmation } = await import('./adventure-visual-review')
      pending.adventureVisual = await checkMcpAdventureVisualConfirmation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.adventureImagesRead = new Set()
    }
    if (command.name === 'storyforge_adventure_package_delete') {
      const { previewMcpAdventurePackageRemoval } = await import('./adventure-package')
      pending.adventurePackage = await previewMcpAdventurePackageRemoval(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_product_production_consult' || command.name === 'storyforge_product_production_brief_preview'
      || command.name === 'storyforge_product_production_brief_save') {
      const api = await import('./production')
      const owner = await readAuthorizedWorkspace(this.auth)
      const draft = command.name === 'storyforge_product_production_brief_save'
        ? (await api.checkMcpProductionBriefSave(owner, this.auth, command.args)).draft
        : command.name === 'storyforge_product_production_brief_preview'
          ? await api.previewMcpProductionBrief(owner, this.auth, command.args) : undefined
      const selected = draft?.selected ?? (await api.checkMcpProductSource(owner, this.auth, command.args)).selected
      pending.productBrief = {
        productType: command.args.productType, source: selected.label, releaseHash: selected.hash, license: selected.license,
        authorName: selected.authorName, attribution: selected.attribution, contentWarnings: selected.contentWarnings,
        brief: draft?.brief, previewHash: draft?.previewHash,
      }
      if ('title' in command.args) pending.target = command.args.title
    }
    if (command.name === 'storyforge_product_production_authorize') {
      const { checkMcpProductionStart } = await import('./production')
      const { details, start } = await checkMcpProductionStart(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = details.production.title
      pending.model = await captureMcpModel('product-production')
      pending.productStart = {
        briefHash: command.args.briefHash, sourcePlanHash: command.args.sourcePlanHash,
        budget: 'productionBudget' in start ? start.productionBudget : undefined,
      }
    }
    if (command.name === 'storyforge_product_production_run') {
      const { checkMcpProductionRun } = await import('./production')
      const owner = await readAuthorizedWorkspace(this.auth)
      const proposal = await checkMcpProductionRun(owner, command.args)
      pending.target = proposal.title
      pending.model = await captureMcpModel('product-production', proposal.avgBuild ? owner.scope.projectId : undefined)
      pending.productProviderHash = proposal.providerHash
      const { briefHash, sourcePlanHash, budget, publicProviders, avgBuild } = proposal
      pending.productStart = { briefHash, sourcePlanHash, budget, publicProviders, avgBuild }
    }
    if (command.name === 'storyforge_product_production_publish') {
      const { checkMcpProductPublication } = await import('./production')
      const preview = await checkMcpProductPublication(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = preview.title
      const { buildNumber, releaseVersion, packageHash, adoptionIntentHash } = preview
      pending.productPublish = { buildNumber, releaseVersion, packageHash, adoptionIntentHash, label: command.args.label }
    }
    if (command.name === 'storyforge_product_runtime_create') {
      const { checkMcpRuntimeCreation } = await import('./runtime')
      const { release, runtimeSourceHash } = await checkMcpRuntimeCreation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = command.args.title
      pending.productRuntime = { kind: 'release', productType: release.productType, label: release.label, sourceHash: release.contentHash,
        runtimeSourceHash, worldGroupId: command.args.worldGroupId }
    }
    if (command.name === 'storyforge_product_production_preview_open') {
      const { checkMcpProductPreview } = await import('./runtime')
      const preview = await checkMcpProductPreview(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = preview.title
      pending.productRuntime = { kind: 'preview', productType: preview.productType, label: `Build #${preview.buildNumber}`,
        sourceHash: preview.previewHash, runtimeSourceHash: preview.packageHash, worldGroupId: preview.worldGroupId }
    }
    if (command.name === 'storyforge_avg_authoring_read' || command.name === 'storyforge_avg_authoring_save' ||
      command.name === 'storyforge_avg_authoring_world_choices' || command.name === 'storyforge_avg_authoring_world_select' ||
      command.name === 'storyforge_avg_authoring_editor_read' || command.name === 'storyforge_avg_authoring_editor_save') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./avg-authoring')
      switch (command.name) {
        case 'storyforge_avg_authoring_read': pending.avgAuthoring = (await native.readMcpAvgDraft(owner, command.args)).review; break
        case 'storyforge_avg_authoring_save': pending.avgAuthoring = (await native.previewMcpAvgDraftSave(owner, command.args)).review; break
        case 'storyforge_avg_authoring_world_choices': pending.avgAuthoring = (await native.readMcpAvgWorldChoices(owner, command.args)).review; break
        case 'storyforge_avg_authoring_world_select': pending.avgAuthoring = (await native.previewMcpAvgWorldSelection(owner, command.args)).review; break
        case 'storyforge_avg_authoring_editor_read': pending.avgAuthoring = (await native.readMcpAvgEditor(owner, command.args)).review; break
        case 'storyforge_avg_authoring_editor_save': pending.avgAuthoring = (await native.previewMcpAvgEditorSave(owner, command.args)).review; break
      }
    }
    if (command.name === 'storyforge_avg_authoring_sound_change') {
      const { previewMcpAvgSoundDraft } = await import('./avg-authoring')
      pending.avgAuthoring = (await previewMcpAvgSoundDraft(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_voice_change') {
      const { previewMcpAvgVoiceDraft } = await import('./avg-authoring')
      pending.avgAuthoring = (await previewMcpAvgVoiceDraft(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_voice_recovery_prepare' || command.name === 'storyforge_avg_authoring_image_recovery_prepare') {
      const { previewMcpAvgVoiceRecovery, previewMcpAvgImageRecovery } = await import('./avg-media-recovery')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, expectedRecoveryHash } = command.name === 'storyforge_avg_authoring_image_recovery_prepare'
        ? await previewMcpAvgImageRecovery(owner, command.args) : await previewMcpAvgVoiceRecovery(owner, command.args)
      pending.avgAuthoring = review
      pending.avgMediaRecovery = { expectedRecoveryHash, openedImages: new Set(), viewed: new Set() }
    }
    if (command.name === 'storyforge_avg_authoring_visual_processing_save' || command.name === 'storyforge_avg_authoring_visual_restart_prepare') {
      const { previewMcpAvgVisualProcessing, previewMcpAvgVisualRestart } = await import('./avg-visual-preparation')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, expectedHash } = command.name === 'storyforge_avg_authoring_visual_processing_save'
        ? await previewMcpAvgVisualProcessing(owner, command.args) : await previewMcpAvgVisualRestart(owner, command.args)
      pending.avgAuthoring = review
      pending.avgVisualPreparationHash = expectedHash
    }
    if (command.name === 'storyforge_avg_authoring_image_retain' || command.name === 'storyforge_avg_authoring_visual_retain') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, expectedHash } = command.name === 'storyforge_avg_authoring_image_retain'
        ? await (await import('./avg-authoring')).previewMcpAvgImageRetention(owner, command.args)
        : await (await import('./avg-visual-preparation')).previewMcpAvgVisualRetention(owner, command.args)
      pending.avgAuthoring = review
      pending.avgImageRetentionHash = expectedHash
    }
    if (command.name === 'storyforge_avg_authoring_assembly_prepare') {
      const { previewMcpAvgAssemblyPreparation } = await import('./avg-assembly')
      pending.avgAuthoring = (await previewMcpAvgAssemblyPreparation(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_media_import' || command.name === 'storyforge_avg_authoring_media_read') {
      const native = await import('./avg-authoring-media')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.avgAuthoring = command.name === 'storyforge_avg_authoring_media_import'
        ? (await native.previewMcpAvgAuthorMediaImport(owner, command.args)).review : (await native.previewMcpAvgAuthorMediaRead(owner, command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_media_candidate_read') {
      const { previewMcpAvgMediaCandidate } = await import('./avg-media-candidates')
      pending.avgAuthoring = (await previewMcpAvgMediaCandidate(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_media_candidate_stage') {
      const { previewMcpAvgMediaStage } = await import('./avg-media-stage')
      pending.avgAuthoring = (await previewMcpAvgMediaStage(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_design_proposal_read' || command.name === 'storyforge_avg_authoring_design_proposal_stage') {
      const native = await import('./avg-design-proposals')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.avgAuthoring = command.name === 'storyforge_avg_authoring_design_proposal_read'
        ? (await native.previewMcpAvgDesignProposal(owner, command.args)).review : (await native.previewMcpAvgDesignStage(owner, command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_design_proposal_refuse') {
      const { previewMcpAvgDesignRefusal } = await import('./avg-design-proposals')
      pending.avgAuthoring = (await previewMcpAvgDesignRefusal(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_prototype_route_confirm' || command.name === 'storyforge_avg_authoring_prototype_media_verify') {
      const native = await import('./avg-prototype')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.avgAuthoring = command.name === 'storyforge_avg_authoring_prototype_route_confirm'
        ? (await native.previewMcpAvgPrototypeRoute(owner, command.args)).review : (await native.previewMcpAvgPrototypeMedia(owner, command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_assembly_brief_read' || command.name === 'storyforge_avg_authoring_assembly_start') {
      const native = await import('./avg-assembly')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.avgAuthoring = command.name === 'storyforge_avg_authoring_assembly_brief_read'
        ? (await native.readMcpAvgAssemblyBrief(owner, command.args)).review : (await native.previewMcpAvgAssemblyStart(owner, command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_assembly_candidate_read' ||
      command.name === 'storyforge_avg_authoring_assembly_candidate_adopt') {
      const native = await import('./avg-assembly-input')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.avgAuthoring = command.name === 'storyforge_avg_authoring_assembly_input_stage'
        ? (await native.previewMcpAvgAssemblyInput(owner, command.args)).review : (await native.readMcpAvgAssemblyCandidate(owner, command.args)).review
    }
    if (command.name === 'storyforge_avg_authoring_assembly_compile' || command.name === 'storyforge_avg_authoring_assembly_preview_read' ||
      command.name === 'storyforge_avg_authoring_assembly_preview_play') {
      const native = await import('./avg-assembly-preview')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.avgAuthoring = command.name === 'storyforge_avg_authoring_assembly_compile'
        ? (await native.previewMcpAvgAssemblyCompile(owner, command.args)).review : (await native.readMcpAvgAssemblyPreview(owner, command.args)).review
    }
    if (command.name === 'storyforge_adventure_player_open' || command.name === 'storyforge_avg_player_open' || command.name === 'storyforge_town_player_open') {
      const { prepareMcpProductPlayerOpen } = await import('./product-player-open')
      const { runtime } = await prepareMcpProductPlayerOpen(await readAuthorizedWorkspace(this.auth), command.name, command.args)
      pending.target = runtime.title
    }
    if (command.name === 'storyforge_ttrpg_player_open') {
      const { prepareMcpTtrpgPlayerOpen } = await import('./ttrpg-player-open')
      const { runtime } = await prepareMcpTtrpgPlayerOpen(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = runtime.title
    }
    if (command.name === 'storyforge_ttrpg_scripted_table_read' || command.name === 'storyforge_ttrpg_scripted_table_change') {
      const native = await import('./ttrpg-scripted')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_ttrpg_scripted_table_read') {
        pending.ttrpgScripted = (await native.prepareMcpScriptedTableRead(owner, command.args)).review
      } else {
        const { review, witness } = await native.prepareMcpScriptedTableChange(owner, command.args)
        pending.ttrpgScripted = review
        pending.ttrpgScriptedWitness = witness
      }
    }
    if (command.name === 'storyforge_ttrpg_scripted_character_options') {
      const { prepareMcpScriptedCharacterOptions } = await import('./ttrpg-scripted')
      pending.ttrpgScripted = (await prepareMcpScriptedCharacterOptions(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_ttrpg_scripted_media_list' || command.name === 'storyforge_ttrpg_scripted_media_read') {
      const native = await import('./ttrpg-scripted-media')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.ttrpgScripted = (command.name === 'storyforge_ttrpg_scripted_media_list'
        ? await native.prepareMcpScriptedMediaList(owner, command.args) : await native.prepareMcpScriptedMediaRead(owner, command.args)).review
    }
    if (command.name === 'storyforge_ttrpg_scripted_media_change') {
      const { prepareMcpScriptedMediaChange } = await import('./ttrpg-scripted-media')
      pending.ttrpgScripted = (await prepareMcpScriptedMediaChange(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_ttrpg_scripted_kp_generate' || command.name === 'storyforge_ttrpg_scripted_kp_read'
      || command.name === 'storyforge_ttrpg_scripted_kp_decide') {
      const native = await import('./ttrpg-scripted-kp')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_ttrpg_scripted_kp_generate') {
        const { review, model } = await native.previewMcpScriptedKpStart(owner, command.args)
        pending.ttrpgScripted = review
        pending.model = model
      } else {
        pending.ttrpgScripted = (command.name === 'storyforge_ttrpg_scripted_kp_read'
          ? await native.prepareMcpScriptedKpRead(owner, command.args) : await native.prepareMcpScriptedKpDecision(owner, command.args)).review
      }
    }
    if (command.name === 'storyforge_ttrpg_scripted_decision_generate' || command.name === 'storyforge_ttrpg_scripted_decision_read'
      || command.name === 'storyforge_ttrpg_scripted_decision_decide') {
      const native = await import('./ttrpg-scripted-decision')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_ttrpg_scripted_decision_generate') {
        const { review, model } = await native.previewMcpScriptedDecisionStart(owner, command.args)
        pending.ttrpgScripted = review
        pending.model = model
      } else {
        pending.ttrpgScripted = (command.name === 'storyforge_ttrpg_scripted_decision_read'
          ? await native.prepareMcpScriptedDecisionRead(owner, this.auth, command.args)
          : await native.prepareMcpScriptedDecisionChoice(owner, this.auth, command.args)).review
      }
    }
    if (command.name === 'storyforge_ttrpg_scripted_continuation_preview' || command.name === 'storyforge_ttrpg_scripted_continuation_create') {
      const { prepareMcpScriptedContinuation } = await import('./ttrpg-scripted-continuation')
      pending.ttrpgScripted = (await prepareMcpScriptedContinuation(await readAuthorizedWorkspace(this.auth), command.args)).review
    }
    if (command.name === 'storyforge_open_world_player_open') {
      const { prepareMcpOpenWorldPlayerOpen } = await import('./open-world-player')
      const { runtime } = await prepareMcpOpenWorldPlayerOpen(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = runtime.title
    }
    if (command.name === 'storyforge_open_world_player_action') {
      const { checkMcpOpenWorldAction } = await import('./open-world-player')
      const { runtime, review } = await checkMcpOpenWorldAction(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = runtime.title
      pending.openWorldPlayer = review
    }
    if (command.name === 'storyforge_open_world_player_media_read') {
      const { previewMcpOpenWorldPlayerMedia } = await import('./open-world-player-media')
      const { runtime, review } = await previewMcpOpenWorldPlayerMedia(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = runtime.title
      pending.openWorldPlayer = review
    }
    if (command.name === 'storyforge_open_world_player_resume') {
      const { checkMcpOpenWorldResume } = await import('./open-world-player')
      const { current, review } = await checkMcpOpenWorldResume(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = current.title
      pending.openWorldPlayer = review
    }
    if (command.name === 'storyforge_open_world_player_model_start') {
      const native = await import('./open-world-player-model')
      const owner = await readAuthorizedWorkspace(this.auth)
      const review = await native.previewMcpOpenWorldPlayerModel(owner, command.args)
      pending.target = review.runtime.title
      pending.model = await captureMcpModel(native.openWorldPlayerModelCategory(command.args.target.kind), owner.scope.projectId)
      pending.authorText = { field: { label: review.kind === 'memory' ? `保存长期记忆 · ${review.label}` : review.label,
        value: review.kind === 'dialogue' && review.recentDialogue.length ? JSON.stringify(review.recentDialogue, null, 2) : review.digest,
        proposed: review.kind === 'memory' ? JSON.stringify({ dialogue: review.dialogue, terminalCommandIds: review.terminalCommandIds }, null, 2)
          : 'utterance' in review ? review.utterance : undefined } }
    }
    if (command.name === 'storyforge_open_world_player_model_read') {
      const { previewMcpOpenWorldPlayerModelRead } = await import('./open-world-player-model')
      const { runtime, run, digest, presentation } = await previewMcpOpenWorldPlayerModelRead(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = runtime.title
      const label = command.args.artifact.kind === 'presentation' ? '读取原生表现' : '读取模型原答'
      pending.authorText = { field: { label: `${label} · #${run.runId}`, value: digest, proposed: presentation && JSON.stringify(presentation, null, 2) } }
    }
    if (command.name === 'storyforge_open_world_player_experience_feedback_export'
      || command.name === 'storyforge_device_example_experience_feedback_export') {
      const { previewMcpOpenWorldExperienceFeedback } = await import('./open-world-experience-feedback')
      const { readAuthorizedMcpOpenWorldPlayer } = await import('./open-world-player')
      const owner = await readAuthorizedMcpOpenWorldPlayer(this.auth, command.args)
      const review = await previewMcpOpenWorldExperienceFeedback(owner, command.args)
      pending.openWorldExperienceFeedback = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_open_world_player_tutorial_change' || command.name === 'storyforge_device_example_tutorial_change') {
      const { previewMcpOpenWorldTutorial } = await import('./open-world-tutorial')
      const review = await previewMcpOpenWorldTutorial(this.auth, command.args)
      const actions = { pause: '暂停全部自动提示', resume: '恢复自动提示', reset: '清除已完成与跳过记录并恢复自动提示' }
      const { action } = command.args
      const channel = review.runtimeChannel === 'release' ? '已发布产品的本机教程' : 'Build 预览的本机教程'
      pending.target = review.title
      if (typeof action !== 'string' && review.step) {
        pending.authorText = { field: { label: `${channel} · ${review.step.title}`, value: review.step.body,
          proposed: action.kind === 'complete' ? '确认已了解这项教程' : '跳过这项教程' } }
      } else if (typeof action === 'string') {
        pending.authorText = { field: { label: channel,
          value: `已完成 ${review.completedCount} 项，已跳过 ${review.skippedCount} 项，自动提示${review.suppressAutomatic ? '已暂停' : '已开启'}。`,
          proposed: actions[action] } }
      }
    }
    if (command.name === 'storyforge_open_world_player_model_apply') {
      const { previewMcpOpenWorldPlayerIntentAction } = await import('./open-world-player-model')
      const { runtime, review } = await previewMcpOpenWorldPlayerIntentAction(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = runtime.title
      pending.openWorldPlayer = review
    }
    if ((command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_model_apply') && command.args.consultDirector) {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./open-world-director')
      await native.requireMcpOpenWorldDirectorPreference(owner, command.args.sessionId, command.args.runtimeSourceHash)
      pending.model = await captureMcpModel(native.openWorldDirectorModelCategory, owner.scope.projectId)
      pending.authorText = { field: { label: '叙事导演', value: '游戏规则判定至少有两个合法的非主线候选时，导演可能调用一次所列模型。' } }
    }
    if (command.name === 'storyforge_open_world_player_director_change') {
      const { previewMcpOpenWorldDirectorPreference } = await import('./open-world-director')
      const preference = await previewMcpOpenWorldDirectorPreference(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = preference.title
      pending.authorText = { field: { label: '此作品在本机的叙事导演', value: preference.enabled ? '开启' : '关闭', proposed: command.args.enabled ? '开启' : '关闭' } }
    }
    if (command.name === 'storyforge_open_world_player_head_repair') {
      const { previewMcpOpenWorldRuntimeHeadRepair } = await import('./open-world-saves')
      const { summary, review } = await previewMcpOpenWorldRuntimeHeadRepair(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = summary.title
      pending.openWorldPlayer = review
    }
    if (command.name === 'storyforge_open_world_player_checkpoint_save' || command.name === 'storyforge_open_world_player_fork') {
      const native = await import('./open-world-saves')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { save, review } = command.name === 'storyforge_open_world_player_checkpoint_save'
        ? await native.previewMcpOpenWorldSave(owner, command.args) : await native.previewMcpOpenWorldFork(owner, command.args)
      pending.target = save.session.title
      pending.openWorldPlayer = review
    }
    if (command.name === 'storyforge_open_world_player_migrate') {
      const { previewMcpOpenWorldMigration } = await import('./open-world-migration')
      const { title, review } = await previewMcpOpenWorldMigration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = title
      pending.openWorldPlayer = review
    }
  }

  private async prepareGameReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    if (command.name === 'storyforge_open_world_player_checkpoint_delete' || command.name === 'storyforge_open_world_player_checkpoint_repair' ||
      command.name === 'storyforge_open_world_player_save_delete') {
      const native = await import('./open-world-saves')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { save, review } = command.name === 'storyforge_open_world_player_save_delete'
        ? await native.previewMcpOpenWorldSaveDeletion(owner, command.args)
        : await native.previewMcpOpenWorldCheckpointChange(owner, command.args,
          command.name === 'storyforge_open_world_player_checkpoint_repair' ? 'repair' : 'remove')
      pending.target = save.session.title
      pending.openWorldPlayer = review
    }
    if (command.name === 'storyforge_open_world_creator_open') {
      const { previewMcpOpenWorldCreatorStart } = await import('./open-world-creator')
      pending.openWorldCreator = await previewMcpOpenWorldCreatorStart(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_open_world_creator_draft_read' || command.name === 'storyforge_open_world_creator_draft_save') {
      const native = await import('./open-world-creator')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_open_world_creator_draft_read') {
        const { summary } = await native.readMcpOpenWorldCreatorDraft(owner, command.args)
        pending.openWorldCreator = { label: summary.title, draftHash: summary.draftHash, sequence: summary.sequence }
      } else {
        const { summary, draft, changes, proposedHash } = await native.previewMcpOpenWorldCreatorDraftEdit(owner, command.args)
        pending.openWorldCreator = { label: summary.title, draftHash: proposedHash, sequence: summary.sequence, changes, draft }
      }
    }
    if (command.name === 'storyforge_open_world_creator_brief_confirm') {
      const { previewMcpOpenWorldCreatorConfirmation } = await import('./open-world-creator')
      const { session, summary, productBoundary } = await previewMcpOpenWorldCreatorConfirmation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: summary.title, worldName: session.sourceSummary.label,
        releaseHash: session.selection?.sourceKind === 'world-release' ? session.selection.expectedReleaseHash : undefined,
        draftHash: summary.draftHash, sequence: summary.sequence, draft: session.draft, productBoundary, confirmBrief: true }
    }
    if (command.name === 'storyforge_open_world_creator_brief_read') {
      const { readMcpOpenWorldCreatorOriginalBrief } = await import('./open-world-creator')
      const { brief } = await readMcpOpenWorldCreatorOriginalBrief(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: brief.draft.gameTitle, briefRevision: brief.revision, briefHash: brief.briefHash }
    }
    if (command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_read' ||
      command.name === 'storyforge_open_world_creator_consultation_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./open-world-creator-consultation')
      if (command.name === 'storyforge_open_world_creator_consultation_generate') {
        const { review, reviewHash, summary } = await native.previewMcpCreatorConsultationGeneration(owner, command.args)
        pending.target = summary.title
        pending.openWorldCreatorConsultationHash = reviewHash
        pending.model = await captureMcpModel(native.MCP_CREATOR_CONSULTATION_CATEGORY, owner.scope.projectId)
        pending.authorText = { field: { label: '本次会谈的世界来源、草稿与补充', value: JSON.stringify(review, null, 2) } }
      } else if (command.name === 'storyforge_open_world_creator_consultation_read') {
        const original = await native.readMcpCreatorConsultation(owner, command.args)
        pending.target = original.title
        pending.authorText = { field: { label: '本次披露的原会谈证据', value: original.value } }
      } else {
        const prepared = await native.previewMcpCreatorConsultationChange(owner, command.args)
        pending.target = prepared.summary.title
        pending.authorText = { field: { label: 'Creator 会谈候选', value: JSON.stringify(prepared.candidate, null, 2),
          proposed: prepared.action === 'apply' ? JSON.stringify(prepared.proposedDraft, null, 2) : '在原会谈中恢复已留存候选。' } }
      }
    }
    if (command.name === 'storyforge_open_world_creator_preflight_confirm') {
      const { previewMcpOpenWorldCreatorPreflightConfirmation } = await import('./open-world-creator-plan')
      const { brief, summary } = await previewMcpOpenWorldCreatorPreflightConfirmation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: brief.draft.gameTitle, briefRevision: brief.revision, briefHash: brief.briefHash,
        preflight: summary, confirmPreflight: true }
    }
    if (command.name === 'storyforge_open_world_creator_start') {
      const { previewMcpOpenWorldCreatorPlan } = await import('./open-world-creator-plan')
      const { commandId, result } = await previewMcpOpenWorldCreatorPlan(await readAuthorizedWorkspace(this.auth), command.args,
        this.approvedCreatorPreflight(command.args.preflightOperationId))
      pending.openWorldCreatorStart = { productionId: result.productionId, commandId }
      pending.openWorldCreator = { label: result.title, releaseHash: result.sourceReleaseHash, preflight: result.preflight,
        plan: { planHash: result.planHash, sourcePlanHash: result.sourcePlanHash, rightsBasis: result.rightsBasis,
          rightsNote: result.rightsNote, taskCount: result.tasks.length } }
    }
    if (command.name === 'storyforge_open_world_creator_build_evidence') {
      const { readMcpOpenWorldCreatorBuildEvidence } = await import('./open-world-creator-build')
      const result = await readMcpOpenWorldCreatorBuildEvidence(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: result.title, buildNumber: result.buildNumber, evidence: { kind: result.kind, hash: result.evidenceHash } }
    }
    if (command.name === 'storyforge_open_world_creator_run') {
      const { checkMcpOpenWorldCreatorRun } = await import('./open-world-creator-build')
      const { review } = await checkMcpOpenWorldCreatorRun(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: review.title, buildNumber: review.buildNumber, run: review }
    }
    if (command.name === 'storyforge_open_world_creator_artifact_read') {
      const { previewMcpOpenWorldCreatorArtifact } = await import('./open-world-creator-artifacts')
      const { title, buildNumber, artifact } = await previewMcpOpenWorldCreatorArtifact(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: title, buildNumber, evidence: { kind: `${artifact.label} · v${artifact.version}`, hash: artifact.contentHash } }
    }
    if (command.name === 'storyforge_open_world_creator_task_evidence_read') {
      const { readMcpOpenWorldCreatorTaskEvidence } = await import('./open-world-creator-artifacts')
      const { blob: _blob, filename: _filename, ...review } = await readMcpOpenWorldCreatorTaskEvidence(await readAuthorizedWorkspace(this.auth), command.args, this.auth.signal)
      pending.productTaskEvidence = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_product_production_task_evidence_read') {
      const { readMcpProductionTaskEvidence } = await import('./production-evidence')
      const { review } = await readMcpProductionTaskEvidence(await readAuthorizedWorkspace(this.auth), command.args, this.auth.signal)
      pending.productTaskEvidence = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_product_production_quality_read') {
      const { readMcpProductionQualityReceipt } = await import('./production-quality')
      const { review } = await readMcpProductionQualityReceipt(await readAuthorizedWorkspace(this.auth), command.args, this.auth.signal)
      pending.productQuality = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_product_production_playtest_confirm') {
      const { previewMcpProductionPlaytest } = await import('./production-quality')
      const review = await previewMcpProductionPlaytest(await readAuthorizedWorkspace(this.auth), command.args)
      pending.productPlaytest = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_product_production_performance_start') {
      const { previewMcpProductionPerformance } = await import('./production-quality')
      const review = await previewMcpProductionPerformance(await readAuthorizedWorkspace(this.auth), command.args)
      pending.productPerformance = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_product_production_media_verify') {
      const { previewMcpProductionMedia } = await import('./production-quality')
      const review = await previewMcpProductionMedia(await readAuthorizedWorkspace(this.auth), command.args)
      pending.productMedia = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_open_world_creator_quality_read') {
      const { readMcpOpenWorldCreatorQuality } = await import('./open-world-creator-release')
      const { summary } = await readMcpOpenWorldCreatorQuality(await readAuthorizedWorkspace(this.auth), command.args, this.auth.signal)
      pending.openWorldCreator = { label: 'Creator quality workbench', buildNumber: summary.buildNumber,
        evidence: { kind: 'Creator quality', hash: summary.snapshotHash } }
    }
    if (command.name === 'storyforge_open_world_creator_issue_export') {
      const { readMcpCreatorIssueExport } = await import('./open-world-creator-quality')
      const { filename, label, buildNumber, contentHash } = await readMcpCreatorIssueExport(await readAuthorizedWorkspace(this.auth), command.args, this.auth.signal)
      pending.openWorldCreator = { label, buildNumber, evidence: { kind: filename, hash: contentHash } }
    }
    if (command.name === 'storyforge_open_world_creator_calibration_failure_read') {
      const { buildNumber, contentHash } = await this.readCreatorCalibrationFailure(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: 'Creator calibration', buildNumber,
        evidence: { kind: 'Calibration failure response', hash: contentHash } }
    }
    if (command.name === 'storyforge_open_world_creator_quality_change') {
      const { checkMcpCreatorQualityChange } = await import('./open-world-creator-quality')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review, summary } = await checkMcpCreatorQualityChange(owner, command.args, this.auth.signal)
      pending.openWorldCreator = { label: 'Creator quality', buildNumber: summary.buildNumber, quality: review,
        evidence: { kind: 'Quality snapshot', hash: summary.snapshotHash } }
      if (review.kind === 'calibrate' && !review.reuseReceiptHash) {
        const { TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1 } = await import('../open-world/creator-quality-calibration')
        pending.model = await captureMcpModel(TEXT_OPEN_WORLD_CREATOR_CALIBRATION_CATEGORY_V1, owner.scope.projectId)
      }
    }
    if (command.name === 'storyforge_open_world_creator_publish') {
      const { checkMcpCreatorPublication } = await import('./open-world-creator-release')
      const { preview } = await checkMcpCreatorPublication(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: preview.title, buildNumber: preview.buildNumber,
        publication: { ...preview, label: command.args.label } }
    }
    if (command.name === 'storyforge_open_world_creator_play') {
      const { checkMcpCreatorPlay } = await import('./open-world-creator-preview')
      const preview = await checkMcpCreatorPlay(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: preview.title, buildNumber: preview.buildNumber, run: preview }
    }
    if (command.name === 'storyforge_open_world_creator_visual_read') {
      const { checkMcpCreatorVisualImage } = await import('./open-world-creator-visual')
      const { asset, buildNumber } = await checkMcpCreatorVisualImage(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: asset.alt, buildNumber, evidence: { kind: asset.artifactKey, hash: asset.contentHash } }
    }
    if (command.name === 'storyforge_open_world_creator_visual_confirm') {
      const { checkMcpCreatorVisualConfirmation } = await import('./open-world-creator-visual')
      const { review, originals } = await checkMcpCreatorVisualConfirmation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: 'Creator visual review', buildNumber: review.buildNumber, visual: review }
      pending.openWorldCreatorImages = originals
    }
    if (command.name === 'storyforge_open_world_creator_media_stage') {
      const { checkMcpCreatorMediaStage } = await import('./open-world-creator-media')
      const { workspace, slot } = await checkMcpCreatorMediaStage(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: slot.altText, buildNumber: workspace.buildNumber,
        evidence: { kind: slot.artifactKey, hash: workspace.mediaRequirementsHash } }
    }
    if (command.name === 'storyforge_open_world_creator_media_start') {
      const { checkMcpCreatorMediaStart } = await import('./open-world-creator-media')
      const { summary } = await checkMcpCreatorMediaStart(await readAuthorizedWorkspace(this.auth), this.auth, command.args)
      pending.openWorldCreator = { label: 'Creator media', buildNumber: summary.buildNumber, media: summary }
    }
    if (command.name === 'storyforge_open_world_creator_rebuild') {
      const { checkMcpCreatorRebuild } = await import('./open-world-creator-recovery')
      const { summary } = await checkMcpCreatorRebuild(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: 'Creator', buildNumber: summary.baseBuildNumber, rebuild: summary }
    }
    if (command.name === 'storyforge_open_world_creator_resume') {
      const { checkMcpCreatorResume } = await import('./open-world-creator-pause')
      const { review } = await checkMcpCreatorResume(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: review.title, buildNumber: review.buildNumber, pausedResume: review }
    }
    if (command.name === 'storyforge_open_world_creator_edit_basis_read') {
      const { readMcpCreatorEditBasis } = await import('./open-world-creator-edit')
      const { summary } = await readMcpCreatorEditBasis(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: summary.target.artifactKey, buildNumber: summary.buildNumber,
        evidence: { kind: 'Editable field values', hash: summary.baseDraftHash } }
    }
    if (command.name === 'storyforge_open_world_creator_edit_evidence') {
      const { checkMcpCreatorEditEvidence } = await import('./open-world-creator-edit')
      const { summary } = await checkMcpCreatorEditEvidence(await readAuthorizedWorkspace(this.auth), command.args)
      pending.openWorldCreator = { label: summary.target?.artifactKey ?? 'Creator edit',
        evidence: { kind: command.args.kind, hash: command.args.evidenceHash } }
    }
    if (command.name === 'storyforge_open_world_creator_edit_generate') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { checkMcpCreatorEditGeneration } = await import('./open-world-creator-edit')
      const { review, summary } = await checkMcpCreatorEditGeneration(owner, command.args)
      pending.openWorldCreator = { label: summary.target.artifactKey, buildNumber: summary.buildNumber, run: review }
      if (command.args.edit.mode === 'agent') {
        const { TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1 } = await import('../open-world/creator-artifact-edit')
        pending.model = await captureMcpModel(TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1, owner.scope.projectId)
      }
    }
    if (command.name === 'storyforge_open_world_creator_edit_control') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { checkMcpCreatorEditControl } = await import('./open-world-creator-edit')
      const { review } = await checkMcpCreatorEditControl(owner, command.args)
      pending.openWorldCreator = { label: review.target?.artifactKey ?? 'Creator edit', editControl: review }
      if (review.sendsModel) {
        const { TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1 } = await import('../open-world/creator-artifact-edit')
        pending.model = await captureMcpModel(TEXT_OPEN_WORLD_CREATOR_ARTIFACT_EDIT_CATEGORY_V1, owner.scope.projectId)
      }
    }
    if (command.name === 'storyforge_avg_player_action') {
      const { checkMcpAvgAction } = await import('./avg-player')
      const { view, text } = await checkMcpAvgAction(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.avgAction = { text, scene: view.scene?.title, baseSequence: view.baseSequence, action: command.args.action.type }
    }
    if (command.name === 'storyforge_avg_player_history') {
      const { readMcpAvgHistory } = await import('./avg-player')
      const { entries, throughSequence, view } = await readMcpAvgHistory(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.avgAction = { scene: view.scene?.title, baseSequence: throughSequence, action: 'history', entryCount: entries.length }
    }
    if (command.name === 'storyforge_avg_player_media_read') {
      const { previewMcpAvgMedia } = await import('./avg-media')
      const { review, title } = await previewMcpAvgMedia(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = title
      pending.avgAction = { ...review, action: 'media' }
    }
    if (command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork' || command.name === 'storyforge_avg_player_save_delete') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./avg-save-data')
      switch (command.name) {
        case 'storyforge_avg_player_checkpoint_save': pending.avgAction = (await native.previewMcpAvgCheckpoint(owner, command.args)).review; break
        case 'storyforge_avg_player_fork': pending.avgAction = (await native.previewMcpAvgFork(owner, command.args)).review; break
        case 'storyforge_avg_player_save_delete': pending.avgAction = (await native.previewMcpAvgSaveRemoval(owner, command.args)).review; break
      }
    }
    if (command.name === 'storyforge_town_player_action' || command.name === 'storyforge_town_player_history') {
      const { checkMcpTownAction, readMcpTownHistory } = await import('./town-player')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.townPlayer = command.name === 'storyforge_town_player_action'
        ? (await checkMcpTownAction(owner, command.args)).review : (await readMcpTownHistory(owner, command.args)).review
    }
    if (command.name === 'storyforge_town_player_checkpoint_save' || command.name === 'storyforge_town_player_fork') {
      const { checkMcpTownCheckpoint, checkMcpTownFork } = await import('./town-player')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.townPlayer = command.name === 'storyforge_town_player_checkpoint_save'
        ? (await checkMcpTownCheckpoint(owner, command.args)).review : (await checkMcpTownFork(owner, command.args)).review
    }
    if (command.name === 'storyforge_adventure_player_action' || command.name === 'storyforge_adventure_player_history') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { previewMcpAdventureAction, readMcpAdventureHistory } = await import('./adventure-player')
      pending.adventurePlayer = command.name === 'storyforge_adventure_player_action'
        ? (await previewMcpAdventureAction(owner, command.args)).review : (await readMcpAdventureHistory(owner, command.args)).review
    }
    if (command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair' ||
      command.name === 'storyforge_adventure_player_fork' || command.name === 'storyforge_adventure_player_save_delete' ||
      command.name === 'storyforge_adventure_player_media_read') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./adventure-save-data')
      switch (command.name) {
        case 'storyforge_adventure_player_checkpoint_save': pending.adventurePlayer = (await native.previewMcpAdventureCheckpoint(owner, command.args)).review; break
        case 'storyforge_adventure_player_checkpoint_repair': pending.adventurePlayer = (await native.previewMcpAdventureRepair(owner, command.args)).review; break
        case 'storyforge_adventure_player_fork': pending.adventurePlayer = (await native.previewMcpAdventureFork(owner, command.args)).review; break
        case 'storyforge_adventure_player_save_delete': pending.adventurePlayer = (await native.previewMcpAdventureSaveRemoval(owner, command.args)).review; break
        case 'storyforge_adventure_player_media_read': pending.adventurePlayer = (await native.previewMcpAdventureMedia(owner, command.args)).review; break
      }
    }
    if (command.name === 'storyforge_adventure_player_model_start' || command.name === 'storyforge_adventure_player_model_candidate_read' ||
      command.name === 'storyforge_adventure_player_model_response_read' || command.name === 'storyforge_adventure_player_model_decide' ||
      command.name === 'storyforge_adventure_player_model_cancel') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./adventure-model')
      if (command.name === 'storyforge_adventure_player_model_start') {
        const { review, category } = await native.previewMcpAdventureModelStart(owner, command.args)
        pending.adventurePlayer = review
        pending.model = await captureMcpModel(category, owner.scope.projectId)
      } else if (command.name === 'storyforge_adventure_player_model_response_read') {
        pending.adventurePlayer = (await native.readMcpAdventureModelResponse(owner, command.args)).review
      } else if (command.name === 'storyforge_adventure_player_model_cancel') {
        pending.adventurePlayer = await native.previewMcpAdventureModelCancel(owner, command.args)
      } else {
        pending.adventurePlayer = (await native.readMcpAdventureModelCandidate(owner, command.args)).review
      }
    }
    if (command.name === 'storyforge_chat_authoring_read' || command.name === 'storyforge_chat_authoring_save' ||
      command.name === 'storyforge_chat_authoring_world_select' || command.name === 'storyforge_chat_authoring_source_review_confirm' ||
      command.name === 'storyforge_chat_authoring_world_choices' || command.name === 'storyforge_chat_authoring_source_options' ||
      command.name === 'storyforge_chat_authoring_source_review_read') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chat-authoring')
      if (command.name === 'storyforge_chat_authoring_read') pending.chatAuthoring = (await native.readMcpChatAuthoring(owner, command.args)).consent
      else if (command.name === 'storyforge_chat_authoring_save') pending.chatAuthoring = (await native.previewMcpChatAuthoringSave(owner, command.args)).consent
      else if (command.name === 'storyforge_chat_authoring_world_select') pending.chatAuthoring = (await native.previewMcpChatWorldSelection(owner, command.args)).consent
      else if (command.name === 'storyforge_chat_authoring_source_review_confirm') pending.chatAuthoring = (await native.previewMcpChatSourceReview(owner, command.args)).consent
      else {
        const kind = command.name === 'storyforge_chat_authoring_world_choices' ? 'world-choices' :
          command.name === 'storyforge_chat_authoring_source_options' ? 'source-options' : 'source-review'
        pending.chatAuthoring = (await native.readMcpChatAuthoringDisclosure(owner, command.args, kind)).consent
      }
    }
    if (command.name === 'storyforge_chat_authoring_card_import') {
      const { previewMcpChatCardImport } = await import('./chat-authoring')
      pending.chatAuthoring = (await previewMcpChatCardImport(await readAuthorizedWorkspace(this.auth), command.args)).consent
    }
    if (command.name === 'storyforge_chat_authoring_source_run_start' || command.name === 'storyforge_chat_authoring_source_run_read' ||
      command.name === 'storyforge_chat_authoring_source_run_control' || command.name === 'storyforge_chat_authoring_source_edit' ||
      command.name === 'storyforge_chat_authoring_source_state_read') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chat-source-authoring')
      if (command.name === 'storyforge_chat_authoring_source_run_start') {
        const { title, label, review, contextHash } = await native.previewMcpChatSourceStart(owner, command.args)
        pending.target = title
        pending.chatSourceContextHash = contextHash
        pending.model = await captureMcpModel(native.mcpChatSourceModelCategory(command.args.action.task), owner.scope.projectId)
        pending.authorText = { field: { label, value: JSON.stringify(review, null, 2) } }
      } else if (command.name === 'storyforge_chat_authoring_source_run_read') {
        const read = await native.readMcpChatSourceOutput(owner, command.args)
        pending.target = read.title
        pending.authorText = { field: { label: `${read.label} · #${read.summary.runId}`, value: read.value } }
      } else if (command.name === 'storyforge_chat_authoring_source_state_read') {
        const read = await native.readMcpChatSourceState(owner, command.args)
        pending.target = read.title
        pending.authorText = { field: { label: read.kind === 'role-profiles' ? '已保存的人物整理' : '已确认的事实与知情范围', value: read.value } }
      } else {
        const { title, label, review } = command.name === 'storyforge_chat_authoring_source_edit' ? await native.previewMcpChatSourceEdit(owner, command.args)
          : await native.previewMcpChatSourceControl(owner, command.args)
        pending.target = title
        pending.authorText = { field: { label, value: JSON.stringify(review, null, 2),
          ...(command.name === 'storyforge_chat_authoring_source_run_control' && { proposed: command.args.action === 'end' ? '结束本次资料整理。' : '恢复已经留存的原结果。' }) } }
      }
    }
    if (command.name === 'storyforge_chat_experience_import' || command.name === 'storyforge_chat_experience_export') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { assertMcpChatExperienceOwner, previewMcpChatExperienceExport } = await import('./chat-experience')
      assertMcpChatExperienceOwner(owner)
      pending.target = owner.work.title
      if (command.name === 'storyforge_chat_experience_export') pending.chatExperience = await previewMcpChatExperienceExport(owner, command.args)
    }
    if (command.name === 'storyforge_chat_player_upgrade_copy') {
      const { previewMcpChatUpgrade } = await import('./chat-upgrade')
      pending.chatUpgrade = await previewMcpChatUpgrade(await readAuthorizedWorkspace(this.auth), command.args)
    }
    if (command.name === 'storyforge_chat_player_open') {
      const { prepareMcpChatPlayerPath } = await import('./chat-player')
      const { view } = await prepareMcpChatPlayerPath(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
    }
    if (command.name === 'storyforge_chat_authoring_consult_generate' || command.name === 'storyforge_chat_authoring_consult_candidate_read' ||
      command.name === 'storyforge_chat_authoring_consult_response_read' || command.name === 'storyforge_chat_authoring_consult_adopt' ||
      command.name === 'storyforge_chat_authoring_consult_recover' || command.name === 'storyforge_chat_authoring_consult_end' ||
      command.name === 'storyforge_chat_authoring_consult_legacy_read') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chat-consultation')
      if (command.name === 'storyforge_chat_authoring_consult_generate') {
        pending.chatConsultation = (await native.previewMcpChatConsultation(owner, command.args)).consent
        pending.model = await captureMcpModel(native.MCP_CHAT_CONSULT_CATEGORY, owner.scope.projectId)
      } else if (command.name === 'storyforge_chat_authoring_consult_response_read') {
        pending.chatConsultation = (await native.readMcpChatConsultationResponse(owner, command.args)).consent
      } else if (command.name === 'storyforge_chat_authoring_consult_legacy_read') {
        pending.chatConsultation = (await native.readMcpChatConsultationLegacy(owner, command.args)).consent
      } else if (command.name === 'storyforge_chat_authoring_consult_recover' || command.name === 'storyforge_chat_authoring_consult_end') {
        pending.chatConsultation = await native.readMcpChatConsultationRecovery(owner, command.args, command.name === 'storyforge_chat_authoring_consult_end')
      } else pending.chatConsultation = (await native.readMcpChatConsultationCandidate(owner, command.args)).consent
    }
    if (command.name === 'storyforge_chat_author_build_read' || command.name === 'storyforge_chat_author_build_asset_read' ||
      command.name === 'storyforge_chat_author_situation_read' || command.name === 'storyforge_chat_author_situation_confirm' ||
      command.name === 'storyforge_chat_author_media_review' || command.name === 'storyforge_chat_author_media_review_asset' ||
      command.name === 'storyforge_chat_author_media_confirm') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./chat-author-build')
      switch (command.name) {
        case 'storyforge_chat_author_build_read': pending.chatBuild = (await native.readMcpChatAuthorBuild(owner, command.args)).consent; break
        case 'storyforge_chat_author_build_asset_read': pending.chatBuild = (await native.previewMcpChatAuthorBuildAsset(owner, command.args)).consent; break
        case 'storyforge_chat_author_situation_read': pending.chatBuild = (await native.readMcpChatOpeningGate(owner, command.args)).consent; break
        case 'storyforge_chat_author_situation_confirm': pending.chatBuild = (await native.previewMcpChatOpeningConfirmation(owner, command.args)).consent; break
        case 'storyforge_chat_author_media_review': pending.chatBuild = (await native.readMcpChatMediaGate(owner, command.args)).consent; break
        case 'storyforge_chat_author_media_review_asset': pending.chatBuild = (await native.readMcpChatMediaGateAsset(owner, command.args)).consent; break
        case 'storyforge_chat_author_media_confirm': pending.chatBuild = (await native.previewMcpChatMediaConfirmation(owner, command.args)).consent; break
      }
    }
    if (command.name === 'storyforge_town_authoring_read' || command.name === 'storyforge_town_authoring_save') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { previewMcpTownDraftSave, readMcpTownDraft } = await import('./town-authoring')
      pending.townAuthoring = command.name === 'storyforge_town_authoring_save'
        ? (await previewMcpTownDraftSave(owner, command.args)).review : (await readMcpTownDraft(owner, command.args)).review
    }
    if (command.name === 'storyforge_town_authoring_world_select' || command.name === 'storyforge_town_authoring_sources' ||
      command.name === 'storyforge_town_authoring_source_save') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./town-authoring')
      if (command.name === 'storyforge_town_authoring_world_select') {
        pending.townAuthoring = (await native.previewMcpTownWorldSelection(owner, command.args)).review
      } else if (command.name === 'storyforge_town_authoring_source_save') {
        pending.townAuthoring = (await native.previewMcpTownSourceSelection(owner, command.args)).review
      } else {
        pending.townAuthoring = (await native.readMcpTownSourceChoices(owner, command.args)).current.review
      }
    }
    if (command.name === 'storyforge_town_authoring_brief_preview' || command.name === 'storyforge_town_authoring_brief_prepare') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { previewMcpTownBrief } = await import('./town-authoring')
      const native = await previewMcpTownBrief(owner, command.args)
      pending.target = native.current.summary.title
      pending.productBrief = native.review
    }
    if (command.name === 'storyforge_town_authoring_consult_generate' || command.name === 'storyforge_town_authoring_consult_candidate_read' ||
      command.name === 'storyforge_town_authoring_consult_response_read' || command.name === 'storyforge_town_authoring_consult_adopt' ||
      command.name === 'storyforge_town_authoring_consult_end' || command.name === 'storyforge_town_authoring_consult_history' ||
      command.name === 'storyforge_town_authoring_consult_archive') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./town-consultation')
      if (command.name === 'storyforge_town_authoring_consult_generate') {
        pending.townAuthoring = (await native.previewMcpTownConsult(owner, command.args)).review
        const { AI_TOWN_CONSULT_MODEL_CATEGORY_V1 } = await import('../ai-town/consultation')
        pending.model = await captureMcpModel(AI_TOWN_CONSULT_MODEL_CATEGORY_V1, owner.scope.projectId)
      } else if (command.name === 'storyforge_town_authoring_consult_response_read') {
        pending.townAuthoring = (await native.readMcpTownConsultResponse(owner, command.args)).review
      } else if (command.name === 'storyforge_town_authoring_consult_end') {
        pending.townAuthoring = await native.previewMcpTownConsultEnd(owner, command.args)
      } else if (command.name === 'storyforge_town_authoring_consult_history') {
        pending.townAuthoring = (await native.readMcpTownConsultHistory(owner, command.args)).review
      } else if (command.name === 'storyforge_town_authoring_consult_archive') {
        pending.townAuthoring = (await native.previewMcpTownConsultArchive(owner, command.args)).review
      } else pending.townAuthoring = (await native.readMcpTownConsultCandidate(owner, command.args)).review
    }
    if (command.name === 'storyforge_town_author_build_read' || command.name === 'storyforge_town_author_build_asset' ||
      command.name === 'storyforge_town_author_build_revise') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const native = await import('./town-author-build')
      if (command.name === 'storyforge_town_author_build_read') pending.townBuild = (await native.readMcpTownBuildPanel(owner, command.args)).review
      else if (command.name === 'storyforge_town_author_build_asset') pending.townBuild = (await native.previewMcpTownBuildAsset(owner, command.args)).review
      else pending.townBuild = (await native.previewMcpTownBuildRevision(owner, command.args)).review
    }
    if (command.name === 'storyforge_town_player_save_delete' || command.name === 'storyforge_town_player_media_read') {
      const { previewMcpTownSaveRemoval, previewMcpTownMedia } = await import('./town-save-data')
      const owner = await readAuthorizedWorkspace(this.auth)
      pending.townPlayer = command.name === 'storyforge_town_player_save_delete'
        ? (await previewMcpTownSaveRemoval(owner, command.args)).review : (await previewMcpTownMedia(owner, command.args)).review
    }
    if (command.name === 'storyforge_town_player_send' || command.name === 'storyforge_town_player_conversation_integrate' ||
      command.name === 'storyforge_town_player_reply_generate' || command.name === 'storyforge_town_player_reply_read' ||
      command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end') {
      const native = await import('./town-conversation')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_town_player_send') pending.townPlayer = (await native.previewMcpTownSend(owner, command.args)).review
      else if (command.name === 'storyforge_town_player_conversation_integrate') pending.townPlayer = (await native.previewMcpTownIntegrate(owner, command.args)).review
      else if (command.name === 'storyforge_town_player_reply_generate') {
        pending.townPlayer = (await native.previewMcpTownReply(owner, command.args)).review
        pending.model = await captureMcpModel(native.TOWN_REPLY_MODEL_CATEGORY, owner.scope.projectId)
      } else if (command.name === 'storyforge_town_player_reply_end') pending.townPlayer = await native.previewMcpTownReplyEnd(owner, command.args)
      else pending.townPlayer = (await native.readMcpTownReplyCandidate(owner, command.args)).review
    }
    if (command.name === 'storyforge_town_player_director_generate' || command.name === 'storyforge_town_player_director_candidate_read' ||
      command.name === 'storyforge_town_player_director_response_read' || command.name === 'storyforge_town_player_director_decide' ||
      command.name === 'storyforge_town_player_director_end') {
      const native = await import('./town-director')
      const owner = await readAuthorizedWorkspace(this.auth)
      if (command.name === 'storyforge_town_player_director_generate') {
        pending.townPlayer = (await native.previewMcpTownDirector(owner, command.args)).review
        pending.model = await captureMcpModel(native.TOWN_DIRECTOR_MODEL_CATEGORY, owner.scope.projectId)
      } else if (command.name === 'storyforge_town_player_director_response_read') pending.townPlayer = (await native.readMcpTownDirectorResponse(owner, command.args)).review
      else if (command.name === 'storyforge_town_player_director_end') pending.townPlayer = await native.previewMcpTownDirectorEnd(owner, command.args)
      else pending.townPlayer = (await native.readMcpTownDirectorCandidate(owner, command.args)).review
    }
    if (command.name === 'storyforge_chat_player_history' || command.name === 'storyforge_chat_player_send') {
      const { readMcpChatHistory, checkMcpChatSend } = await import('./chat-player')
      const { view, review } = command.name === 'storyforge_chat_player_history'
        ? await readMcpChatHistory(await readAuthorizedWorkspace(this.auth), command.args)
        : await checkMcpChatSend(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_draft_read' || command.name === 'storyforge_chat_player_draft_save' || command.name === 'storyforge_chat_player_draft_send') {
      const { prepareMcpChatDraftRead, prepareMcpChatDraftSave, prepareMcpChatDraftSend } = await import('./chat-draft')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { view, review } = command.name === 'storyforge_chat_player_draft_read' ? await prepareMcpChatDraftRead(owner, command.args)
        : command.name === 'storyforge_chat_player_draft_save' ? await prepareMcpChatDraftSave(owner, command.args) : await prepareMcpChatDraftSend(owner, command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_checkpoint_save' || command.name === 'storyforge_chat_player_fork') {
      const { checkMcpChatCheckpoint, checkMcpChatFork } = await import('./chat-player')
      const { view, review } = command.name === 'storyforge_chat_player_fork'
        ? await checkMcpChatFork(await readAuthorizedWorkspace(this.auth), command.args)
        : await checkMcpChatCheckpoint(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_reply_generate') {
      const { previewMcpChatReply, CHAT_REPLY_MODEL_CATEGORY } = await import('./chat-reply')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { view, participant, playerMessage, maxOutputTokens } = await previewMcpChatReply(owner, command.args)
      pending.model = await captureMcpModel(CHAT_REPLY_MODEL_CATEGORY, owner.scope.projectId)
      pending.target = view.title
      pending.chatPlayer = { action: 'generate-reply', scene: view.scene?.title, baseSequence: view.baseSequence,
        text: playerMessage.text, audience: [participant.name], maxOutputTokens }
    }
    if (command.name === 'storyforge_chat_player_reply_read' || command.name === 'storyforge_chat_player_reply_decide') {
      const { readMcpChatReplyCandidate } = await import('./chat-reply')
      const { view, review } = await readMcpChatReplyCandidate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_narrative_compare') {
      const { prepareMcpChatNarrativeCompare } = await import('./chat-narrative')
      const { view, review, model, reviewer } = await prepareMcpChatNarrativeCompare(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
      pending.model = model
      pending.chatReviewer = reviewer
    }
    if (command.name === 'storyforge_chat_player_narrative_read' || command.name === 'storyforge_chat_player_narrative_select') {
      const { readMcpChatNarrativeOptions } = await import('./chat-narrative')
      const { view, review } = await readMcpChatNarrativeOptions(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_narrative_resume_review' || command.name === 'storyforge_chat_player_narrative_cancel') {
      const { prepareMcpChatNarrativeResume, prepareMcpChatNarrativeCancel, captureMcpChatNarrativeReviewer } = await import('./chat-narrative')
      const owner = await readAuthorizedWorkspace(this.auth)
      const prepared = command.name === 'storyforge_chat_player_narrative_resume_review'
        ? await prepareMcpChatNarrativeResume(owner, command.args) : await prepareMcpChatNarrativeCancel(owner, command.args)
      pending.target = prepared.view.title
      pending.chatPlayer = prepared.review
      if ('dispatch' in prepared && prepared.dispatch) pending.model = await captureMcpChatNarrativeReviewer(owner)
    }
  }

  private async prepareRuntimeAndReleaseReview(command: RequestedCommand, pending: PendingRequest): Promise<void> {
    if (command.name === 'storyforge_chat_player_records_read' || command.name === 'storyforge_chat_player_memory_change') {
      const { readMcpChatRecord, prepareMcpChatMemoryChange } = await import('./chat-records')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { view, review } = command.name === 'storyforge_chat_player_records_read'
        ? await readMcpChatRecord(owner, command.args) : await prepareMcpChatMemoryChange(owner, command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_memory_generate') {
      const { prepareMcpChatMemoryGeneration } = await import('./chat-memory-model')
      const { view, review, model, reviewer } = await prepareMcpChatMemoryGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
      pending.model = model
      pending.chatReviewer = reviewer
    }
    if (command.name === 'storyforge_chat_player_memory_candidate_read' || command.name === 'storyforge_chat_player_memory_candidate_record') {
      const { prepareMcpChatMemoryCandidate } = await import('./chat-memory-model')
      const { native, review } = await prepareMcpChatMemoryCandidate(await readAuthorizedWorkspace(this.auth), command.args,
        command.name === 'storyforge_chat_player_memory_candidate_record')
      pending.target = native.view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_memory_review_resume' || command.name === 'storyforge_chat_player_memory_run_cancel') {
      const { prepareMcpChatMemoryReviewResume, prepareMcpChatMemoryRunCancel, captureMcpChatMemoryReviewer } = await import('./chat-memory-model')
      const owner = await readAuthorizedWorkspace(this.auth)
      const prepared = command.name === 'storyforge_chat_player_memory_review_resume'
        ? await prepareMcpChatMemoryReviewResume(owner, command.args) : await prepareMcpChatMemoryRunCancel(owner, command.args)
      pending.target = prepared.view.title
      pending.chatPlayer = prepared.review
      if ('dispatch' in prepared && prepared.dispatch) pending.model = await captureMcpChatMemoryReviewer(owner)
    }
    if (command.name === 'storyforge_chat_player_scene_change') {
      const { prepareMcpChatSceneChange } = await import('./chat-scenes')
      const { native, review } = await prepareMcpChatSceneChange(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = native.view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_save_delete') {
      const { prepareMcpChatSaveRemoval } = await import('./chat-saves')
      const { native, review } = await prepareMcpChatSaveRemoval(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = native.view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_media_read' || command.name === 'storyforge_chat_player_voice_change') {
      const owner = await readAuthorizedWorkspace(this.auth)
      const { view, review } = command.name === 'storyforge_chat_player_media_read'
        ? await (await import('./chat-media')).prepareMcpChatMediaRead(owner, command.args)
        : await (await import('./chat-voice')).prepareMcpChatVoiceChange(owner, command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_chat_player_media_generate') {
      const { prepareMcpChatVisualGeneration } = await import('./chat-visuals')
      const { view, review, model } = await prepareMcpChatVisualGeneration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
      pending.chatVisualModel = model
    }
    if (command.name === 'storyforge_chat_player_media_auto') {
      const { prepareMcpChatVisualAuto } = await import('./chat-visuals')
      const { view, review } = await prepareMcpChatVisualAuto(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = view.title
      pending.chatPlayer = review
    }
    if (command.name === 'storyforge_ttrpg_open_seat_claim') {
      const { previewMcpTtrpgSeatClaim } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgSeatClaim(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_start') {
      const { previewMcpTtrpgTableStart } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgTableStart(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_continuation_options' || command.name === 'storyforge_ttrpg_open_continuation_start') {
      const { readMcpTtrpgContinuationOptions, previewMcpTtrpgContinuation } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_continuation_options'
        ? await readMcpTtrpgContinuationOptions(owner, command.args)
        : await previewMcpTtrpgContinuation(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_stage_options' || command.name === 'storyforge_ttrpg_open_stage_change') {
      const { readMcpTtrpgStageOptions, previewMcpTtrpgStageChange } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_stage_options'
        ? await readMcpTtrpgStageOptions(owner, command.args)
        : await previewMcpTtrpgStageChange(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_intent_generate') {
      const { previewMcpTtrpgIntentGenerate } = await import('./ttrpg-open')
      const { review, model } = await previewMcpTtrpgIntentGenerate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
      pending.model = model
    }
    if (command.name === 'storyforge_ttrpg_open_intent_review' || command.name === 'storyforge_ttrpg_open_intent_adopt') {
      const { readMcpTtrpgIntentReview, previewMcpTtrpgIntentAdoption } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_intent_review'
        ? await readMcpTtrpgIntentReview(owner, command.args) : await previewMcpTtrpgIntentAdoption(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_intent_clarify') {
      const { previewMcpTtrpgIntentClarification } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgIntentClarification(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_intent_reject') {
      const { previewMcpTtrpgIntentRejection } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgIntentRejection(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_model_cancel') {
      const { previewMcpTtrpgModelCancellation } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgModelCancellation(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_checkpoint_save' || command.name === 'storyforge_ttrpg_open_fork') {
      const { previewMcpTtrpgCheckpoint, previewMcpTtrpgFork } = await import('./ttrpg-saves')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_checkpoint_save'
        ? await previewMcpTtrpgCheckpoint(owner, command.args) : await previewMcpTtrpgFork(owner, command.args)
      pending.target = review.title
      pending.ttrpgSave = review
    }
    if (command.name === 'storyforge_ttrpg_open_table_read' || command.name === 'storyforge_ttrpg_open_discussion_read') {
      const { readMcpTtrpgOpenTable, readMcpTtrpgOpenDiscussion } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_table_read'
        ? await readMcpTtrpgOpenTable(owner, command.args)
        : await readMcpTtrpgOpenDiscussion(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_discussion_send') {
      const { previewMcpTtrpgOpenMessage } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgOpenMessage(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_manual_catalog' || command.name === 'storyforge_ttrpg_open_manual_propose') {
      const { readMcpTtrpgManualCatalog, previewMcpTtrpgManualAction } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_manual_catalog'
        ? await readMcpTtrpgManualCatalog(owner, command.args)
        : await previewMcpTtrpgManualAction(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_manual_resume') {
      const { previewMcpTtrpgManualResume } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgManualResume(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_risk_decide') {
      const { previewMcpTtrpgRiskDecision } = await import('./ttrpg-open')
      const review = await previewMcpTtrpgRiskDecision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_private_choice_preview' || command.name === 'storyforge_ttrpg_open_private_choice_disclose'
      || command.name === 'storyforge_ttrpg_open_consequence_choose') {
      const { previewMcpTtrpgPrivateChoice, previewMcpTtrpgConsequenceChoice } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_consequence_choose'
        ? await previewMcpTtrpgConsequenceChoice(owner, command.args) : await previewMcpTtrpgPrivateChoice(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_effect_review' || command.name === 'storyforge_ttrpg_open_effect_propose'
      || command.name === 'storyforge_ttrpg_open_effect_decide') {
      const { previewMcpTtrpgEffect, previewMcpTtrpgEffectDecision } = await import('./ttrpg-open')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_open_effect_decide'
        ? await previewMcpTtrpgEffectDecision(owner, command.args) : await previewMcpTtrpgEffect(owner, command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_settle') {
      const { previewMcpTtrpgOpenSettlement } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgOpenSettlement(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_host_narrate') {
      const { previewMcpTtrpgHostNarration } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgHostNarration(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_kp_generate') {
      const { previewMcpTtrpgKpGenerate } = await import('./ttrpg-open')
      const { review, model } = await previewMcpTtrpgKpGenerate(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
      pending.model = model
    }
    if (command.name === 'storyforge_ttrpg_open_kp_adopt') {
      const { previewMcpTtrpgKpAdopt } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgKpAdopt(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_kp_response_read') {
      const { readMcpTtrpgKpOriginal } = await import('./ttrpg-open')
      const { review } = await readMcpTtrpgKpOriginal(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_hosting_change') {
      const { previewMcpTtrpgHosting } = await import('./ttrpg-open')
      const { review, models } = await previewMcpTtrpgHosting(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
      pending.ttrpgHostingModels = models
    }
    if (command.name === 'storyforge_ttrpg_open_finish_turn') {
      const { previewMcpTtrpgFinishTurn } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgFinishTurn(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_ttrpg_open_safety_change') {
      const { previewMcpTtrpgSafety } = await import('./ttrpg-open')
      const { review } = await previewMcpTtrpgSafety(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = review.title
      pending.ttrpgOpen = review
    }
    if (command.name === 'storyforge_product_production_control') {
      const { checkMcpProductionRevision } = await import('./production')
      const production = await checkMcpProductionRevision(await readAuthorizedWorkspace(this.auth), command.args)
      pending.target = [pending.target, production.title].filter(Boolean).join(' / ')
    }
    if (command.name === 'storyforge_product_production_resolve_blocker') {
      const { previewMcpProductionBlocker } = await import('./production-blocker')
      const { review } = await previewMcpProductionBlocker(await readAuthorizedWorkspace(this.auth), command.args)
      pending.productBlocker = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_product_production_resume') {
      const { checkMcpProductionResume } = await import('./production-pause')
      const { review } = await checkMcpProductionResume(await readAuthorizedWorkspace(this.auth), command.args)
      pending.productResume = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_ttrpg_production_original_retain' || command.name === 'storyforge_ttrpg_production_original_book'
      || command.name === 'storyforge_ttrpg_production_original_read') {
      const original = await import('./ttrpg-production-original')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { review } = command.name === 'storyforge_ttrpg_production_original_retain' ? await original.prepareMcpTtrpgOriginalRetain(owner, command.args)
        : command.name === 'storyforge_ttrpg_production_original_book' ? await original.prepareMcpTtrpgOriginalBook(owner, command.args)
          : await original.readMcpTtrpgOriginal(owner, command.args)
      pending.ttrpgProductionOriginal = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_ttrpg_production_original_query') {
      const { prepareMcpTtrpgOriginalQuery } = await import('./ttrpg-production-original')
      const { review } = await prepareMcpTtrpgOriginalQuery(await readAuthorizedWorkspace(this.auth), command.args)
      pending.ttrpgProductionOriginal = review
      pending.target = review.title
    }
    if (command.name === 'storyforge_ttrpg_production_revision_source' || command.name === 'storyforge_ttrpg_production_revision_apply') {
      const revision = await import('./ttrpg-production-revision')
      const owner = await readAuthorizedWorkspace(this.auth)
      const review = command.name === 'storyforge_ttrpg_production_revision_source'
        ? { kind: 'source' as const, ...(await revision.readMcpTtrpgRevisionSource(owner, command.args)).summary }
        : await revision.reviewMcpTtrpgRevision(owner, command.args)
      pending.ttrpgProductionRevision = review
      pending.target = review.title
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
    if (command.name === 'storyforge_world_release_open_product') {
      const { prepareMcpWorldProductHandoff } = await import('./world-release')
      const owner = await readAuthorizedWorkspace(this.auth)
      const { productLabel, releaseLabel, releaseVersion, handoff } = await prepareMcpWorldProductHandoff(owner, this.auth, command.args)
      pending.target = `${owner.world.name} · v${releaseVersion} ${releaseLabel} · ${productLabel} · ${handoff.worldContentHash.slice(0, 12)}`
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

  async selectImportFile(id: string, file: File) {
    assertMcpAuthorization(this.auth)
    const pending = this.pending.get(id)
    if (!pending || !requiresAuthorFile(pending.command)) throw mcpUnavailable()
    const selection = Symbol()
    pending.fileSelection = selection
    pending.file = undefined
    this.publishApprovals()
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
      case 'storyforge_adventure_package_import': {
        if (pending.command.name !== 'storyforge_adventure_package_import') throw mcpUnavailable()
        const { prepareMcpAdventurePackageFile } = await import('./adventure-package')
        prepared = await prepareMcpAdventurePackageFile(await readAuthorizedWorkspace(this.auth), this.auth, pending.command.args, file)
        break
      }
      case 'storyforge_adventure_author_content_revise': {
        if (pending.command.name !== 'storyforge_adventure_author_content_revise') throw mcpUnavailable()
        const { prepareMcpAdventureContentRevisionFile } = await import('./adventure-content-revision')
        prepared = await prepareMcpAdventureContentRevisionFile(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_adventure_author_media_revise': {
        if (pending.command.name !== 'storyforge_adventure_author_media_revise') throw mcpUnavailable()
        const { prepareMcpAdventureMediaReplacement } = await import('./adventure-author-review')
        prepared = await prepareMcpAdventureMediaReplacement(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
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
      case 'storyforge_avg_authoring_media_import': {
        if (pending.command.name !== 'storyforge_avg_authoring_media_import') throw mcpUnavailable()
        const { prepareMcpAvgAuthorMedia } = await import('./avg-authoring-media')
        prepared = await prepareMcpAvgAuthorMedia(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
        break
      }
      case 'storyforge_chat_authoring_card_import': {
        if (pending.command.name !== 'storyforge_chat_authoring_card_import') throw mcpUnavailable()
        const { prepareMcpChatCardImport } = await import('./chat-authoring')
        prepared = await prepareMcpChatCardImport(await readAuthorizedWorkspace(this.auth), pending.command.args, file)
        break
      }
      case 'storyforge_chat_experience_import': {
        if (pending.command.name !== 'storyforge_chat_experience_import') throw mcpUnavailable()
        const { prepareMcpChatExperience } = await import('./chat-experience')
        prepared = await prepareMcpChatExperience(await readAuthorizedWorkspace(this.auth), this.auth, pending.command.args, file)
        break
      }
      case 'storyforge_open_world_creator_media_stage': {
        if (pending.command.name !== 'storyforge_open_world_creator_media_stage') throw mcpUnavailable()
        const { prepareMcpCreatorMedia } = await import('./open-world-creator-media')
        prepared = await prepareMcpCreatorMedia(await readAuthorizedWorkspace(this.auth), pending.command.args, file, this.auth.signal)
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
      case 'storyforge_document_import_prepare':
        prepared = await (await import('./document-import')).prepareMcpDocument(file, this.auth.signal)
        break
      case 'storyforge_document_reference_analysis_prepare':
        prepared = await (await import('./reference-analysis')).prepareMcpReferenceSource(file, this.auth.signal)
        break
      default: prepared = await (await import('./original-import')).prepareMcpOriginal(file, this.auth.signal)
    }
    assertMcpAuthorization(this.auth)
    if (this.pending.get(id) !== pending || pending.fileSelection !== selection) return
    pending.file = prepared
    this.publishApprovals()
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
      pending.folderRestore = undefined
      pending.fileSelection = selection
      this.publishApprovals()
      const { prepareMcpFolderRestore } = await import('./folder-restore')
      const restore = await prepareMcpFolderRestore(this.auth, selected)
      if (this.pending.get(id) !== pending || pending.fileSelection !== selection) return
      pending.folderRestore = restore
    }
    pending.folderBinding.selected = selected
    this.publishApprovals()
  }

  async cancel(id: string): Promise<McpResult> {
    assertMcpAuthorization(this.auth)
    const target = await this.findOperation(id)
    if (!target) throw mcpUnavailable()
    const voice = this.voiceActivities.get(id)
    if (voice) {
      await readAuthorizedWorkspace(this.auth)
      voice.stop()
      await voice.done.catch(() => undefined)
      return this.getOperation(id)
    }
    const lab = this.performanceLab
    if (target.name === 'storyforge_product_production_performance_start' && lab?.activity.operationId === id) {
      await readAuthorizedWorkspace(this.auth)
      lab.activity = { ...lab.activity, stopping: true }
      this.performanceSurface?.onActivity(lab.activity)
      lab.controller.abort()
      const result = await lab.done.catch(() => undefined)
      await readAuthorizedWorkspace(this.auth)
      return result ? { ...result, operationId: id } : this.getOperation(id)
    }
    const mediaScan = this.productMediaScans.get(id)
    if (mediaScan) {
      await readAuthorizedWorkspace(this.auth)
      mediaScan.controller.abort()
      const result = await mediaScan.done.catch(() => undefined)
      await readAuthorizedWorkspace(this.auth)
      return result ? { ...result, operationId: id } : this.getOperation(id)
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
    const active = this.extensionToolWaits.get(id)
    if (!active) return this.getOperation(id)
    active.controller.abort()
    const result = await active.done.catch(() => undefined)
    await readAuthorizedWorkspace(this.auth)
    return result ? { ...result, operationId: id } : this.getOperation(id)
  }

  async approve(id: string, visualInspectionConfirmed = false, creatorAcknowledgements?: OpenWorldCreatorAcknowledgements,
    modelConnectionDraft?: McpModelConnectionDraft, referenceRightsConfirmed = false, extensionToolToken?: string,
    githubConnectionDraft?: McpGitHubConnectionDraft, communityRightsConfirmed = false, feedbackFollowupConfirmed = false,
    productPlaytestAttestation?: McpProductPlaytestAttestation,
    openWorldExperienceFeedbackDraft?: TextOpenWorldExperienceFeedbackDraftV1): Promise<void> {
    assertMcpAuthorization(this.auth)
    const pending = this.pending.get(id)
    if (!pending || this.executing.has(id)) return
    const { command, file } = pending
    const { scopeKey } = pending.receipt
    if (pending.receipt.createdAt + APPROVAL_TIME_MS <= Date.now()) { await this.cancel(id); return }
    if (requiresAuthorFile(command) && !file) return
    if (file?.kind === 'chat-experience' && file.preview.blocked) return
    if (command.name === 'storyforge_document_reference_analysis_prepare' && !referenceRightsConfirmed) return
    if (command.name === 'storyforge_community_work_submit' && !communityRightsConfirmed) return
    if (pending.feedbackReport && ((pending.feedbackImages?.length ?? 0) !== pending.feedbackReport.screenshotCount
      || pending.feedbackReport.followup && !feedbackFollowupConfirmed)) return
    if (command.name === 'storyforge_project_folder_bind' && !pending.folderBinding?.selected) return
    if (command.name === 'storyforge_project_import_folder' &&
      (!pending.folderRestore || pending.folderRestore.preview.alreadyExists)) return
    if (command.name === 'storyforge_device_model_connection_edit' && !modelConnectionDraft) return
    if (command.name === 'storyforge_device_cloud_backup_control' && command.args.change.kind === 'connect' && !githubConnectionDraft?.token.trim()) return
    if ((pending.comic?.visualInspection || pending.openWorldCreator?.visual || pending.chatBuild?.pictures) && !visualInspectionConfirmed) return
    if (pending.adventureVisual && (!visualInspectionConfirmed
      || pending.adventureVisual.originals.some(asset => !pending.adventureImagesRead?.has(asset.assetKey)))) return
    if (pending.productPlaytest && !isMcpProductPlaytestConfirmed(pending.productPlaytest.review, productPlaytestAttestation)) return
    if (pending.openWorldExperienceFeedback && !isTextOpenWorldExperienceFeedbackConfirmedV1(openWorldExperienceFeedbackDraft)) return
    if (pending.avgAuthoring?.artifact?.requiresAudition && !pending.avgAudition?.observation) return
    if (pending.avgAuthoring?.mediaRecovery?.items.some(item => item.retained
      && !pending.avgMediaRecovery?.viewed.has(`${item.kind}:${item.requirementKey}`))) return
    const briefReview = creatorAcknowledgements?.brief
    const budgetReview = creatorAcknowledgements?.preflight
    const publicationReview = creatorAcknowledgements?.publication
    if (pending.openWorldCreator?.confirmBrief && !(briefReview?.sourceIdentityReviewed &&
      briefReview.productBoundaryReviewed && briefReview.unresolvedItemsClosed && briefReview.directPublishWorkflowReviewed)) return
    if (pending.openWorldCreator?.confirmPreflight && !(budgetReview?.credentialPolicyReviewed && budgetReview.providerAndModelReviewed &&
      budgetReview.priceAndBudgetReviewed && budgetReview.mediaCostBoundaryReviewed)) return
    if (pending.openWorldCreator?.publication && !(publicationReview?.sourceAndRightsReviewed && publicationReview.buildAndQualityReviewed &&
      publicationReview.immutableReleaseReviewed && publicationReview.publishNow)) return
    if (pending.openWorldCreator?.quality && !creatorQualityChecksComplete(pending.openWorldCreator.quality.kind, creatorAcknowledgements?.quality ?? {})) return
    const mediaReview = creatorAcknowledgements?.media
    if (pending.openWorldCreator?.media && !(mediaReview?.completeBundle && mediaReview.rightsAndProvenance && mediaReview.costAndProvider && mediaReview.oldBuildImmutable)) return
    if (pending.openWorldCreator?.rebuild?.kind === 'artifact-repair' && creatorAcknowledgements?.repair !== true) return
    const editReview = pending.openWorldCreator?.editControl
    if (editReview && (editReview.warnings.some(warning => !creatorAcknowledgements?.edit?.warningCodes?.includes(warning.code))
      || (editReview.decision.kind === 'abandon-unknown' && creatorAcknowledgements?.edit?.possibleCharge !== true))) return
    if (pending.productPlaytest) pending.productPlaytestAttestation = productPlaytestAttestation
    if (pending.openWorldExperienceFeedback) pending.openWorldExperienceFeedbackDraft = openWorldExperienceFeedbackDraft
    this.executing.add(id)
    const identify = {
      ...(pending.outlineBatchRecovery ? { nativeOutlineBatch: pending.outlineBatchRecovery } : {}),
      ...(pending.chapterOpeningIntent ? { nativeChapterOpening: pending.chapterOpeningIntent } : {}),
      ...(command.name === 'storyforge_extension_change' || command.name === 'storyforge_extension_ai_start'
        || command.name === 'storyforge_extension_ai_change' || command.name === 'storyforge_extension_tool_start'
        ? { nativeExtensionOwner: command.args.owner } : {}),
      ...(command.name === 'storyforge_extension_publication_apply' ? {
        nativeExtensionOwner: command.args.selection.kind === 'world-semantics' ? 'world' as const : 'work' as const,
      } : {}),
      ...(pending.workshopWorkflow ? { nativeExtensionWorkflow: true as const } : {}),
      ...(file?.kind === 'workshop-package' ? { nativeWorkshopInstall: [{
        pluginId: file.preview.pluginId, version: file.preview.version, digest: file.digest,
      }] } : {}),
      ...(pending.workshop?.kind === 'uninstall' ? { nativeWorkshopRemoval: pending.workshop.package } : {}),
      ...(command.name === 'storyforge_adventure_package_import' && file?.kind === 'adventure-package' ? {
        nativeAdventurePackage: { releaseHash: file.preview.releaseHash, candidateHash: file.preview.candidateHash },
      } : {}),
      ...(command.name === 'storyforge_project_import_backup' || command.name === 'storyforge_project_import_original' || command.name === 'storyforge_project_import_world_package'
        || command.name === 'storyforge_workspace_create' || command.name === 'storyforge_work_world_derive'
        || command.name === 'storyforge_workspace_create_motion_drama' || command.name === 'storyforge_workspace_create_motion_drama_from_file'
        || command.name === 'storyforge_project_snapshot_restore' || command.name === 'storyforge_project_cloud_backup_restore'
        || command.name === 'storyforge_device_cloud_backup_restore'
        ? { nativeWorkspaceUid: generateWorkspaceUid() } : {}),
      ...(file ? { nativeSourceSha256: file.digest } : {}),
      ...(command.name === 'storyforge_document_reference_analysis_prepare' ? { nativeReferenceId: command.args.referenceId } : {}),
      ...(command.name === 'storyforge_work_cover_image_adopt'
        ? { nativeCoverAdoption: { draftId: command.args.draftId, operationKey: crypto.randomUUID() } } : {}),
      ...(command.name === 'storyforge_work_cover_image_recover' ? { nativeRunId: command.args.runId } : {}),
      ...(file?.kind === 'creator-media' ? { nativeCreatorMediaStage: { artifactKey: file.preview.artifactKey, slotKey: file.preview.slotKey,
        mediaRequirementsHash: file.preview.mediaRequirementsHash, fileName: file.fileName } } : {}),
      ...(file?.kind === 'workspace-package' ? {
        nativeWorkspaceUid: file.preview.workspaceUid, nativeWorkspacePackageHash: file.preview.packageHash,
      } : {}),
      ...(pending.folderRestore ? { nativeWorkspaceUid: pending.folderRestore.preview.workspaceUid,
        nativeWorkspacePackageHash: pending.folderRestore.preview.packageHash, nativeSourceSha256: pending.folderRestore.sourceSha256 } : {}),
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
      ...(command.name === 'storyforge_work_text_replace_undo' ? { nativeSnapshotId: command.args.snapshotId } : {}),
      ...(command.name === 'storyforge_world_map_paint_adopt' && pending.atlasPaint ? {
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
      ...(command.name === 'storyforge_document_import_parse_next' || command.name === 'storyforge_document_import_candidate_adopt'
        ? { nativeDocumentSessionId: command.args.sessionId, nativeDocumentChunkIndex: command.args.chunkIndex } : {}),
      ...(command.name === 'storyforge_document_import_cancel' ? { nativeDocumentSessionId: command.args.sessionId } : {}),
      ...(command.name === 'storyforge_document_import_parse_next' ? { nativeDocumentSourceTextHash: command.args.sourceTextHash } : {}),
      ...(command.name === 'storyforge_document_import_candidate_adopt' ? { nativeDocumentCandidateHash: command.args.candidateHash } : {}),
      ...('productionId' in command.args ? { nativeProductionId: command.args.productionId } : {}),
      ...(pending.openWorldCreatorStart ? { nativeProductionId: pending.openWorldCreatorStart.productionId,
        nativeOpenWorldCreatorStartCommandId: pending.openWorldCreatorStart.commandId } : {}),
      ...(command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_change'
        ? { nativeCreatorConversationId: command.args.conversationId } : {}),
      ...(command.name === 'storyforge_ttrpg_production_original_retain' && pending.ttrpgProductionOriginal ? {
        nativeBuildId: command.args.buildId, nativeTtrpgOriginalCapture: { taskKey: pending.ttrpgProductionOriginal.taskKey,
          runId: pending.ttrpgProductionOriginal.runId, attempt: pending.ttrpgProductionOriginal.attempt },
      } : {}),
      ...(command.name === 'storyforge_ttrpg_production_revision_apply' ? { nativeBuildId: command.args.buildId,
        nativeTtrpgProductionRevisionKind: command.args.change.kind } : {}),
      ...(command.name === 'storyforge_open_world_creator_edit_control' &&
        (command.args.decision.kind === 'cancel-intake' || command.args.decision.kind === 'abandon-unknown') ? {
          nativeCreatorEditIntakeClosure: { kind: command.args.decision.kind, intakeHash: command.args.decision.intakeHash,
            expectedSequence: command.args.expectedSequence },
        } : {}),
      ...(command.name === 'storyforge_product_production_run' || command.name === 'storyforge_product_production_resolve_blocker' ||
        command.name === 'storyforge_product_production_resume' || command.name === 'storyforge_product_production_playtest_confirm' ||
        command.name === 'storyforge_product_production_performance_start' || command.name === 'storyforge_product_production_preview_open' ||
        command.name === 'storyforge_product_production_media_verify' ||
        command.name === 'storyforge_open_world_creator_run' ||
        command.name === 'storyforge_open_world_creator_publish' || command.name === 'storyforge_open_world_creator_quality_change' ||
        command.name === 'storyforge_open_world_creator_play' ||
        command.name === 'storyforge_open_world_creator_visual_confirm' ||
        command.name === 'storyforge_adventure_author_visual_confirm' ||
        command.name === 'storyforge_open_world_creator_media_stage' || command.name === 'storyforge_open_world_creator_media_start' ||
        command.name === 'storyforge_open_world_creator_rebuild' || command.name === 'storyforge_open_world_creator_resume' ||
        command.name === 'storyforge_open_world_creator_edit_generate' || command.name === 'storyforge_open_world_creator_edit_control' ||
        command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_media_candidate_stage' ||
        command.name === 'storyforge_avg_authoring_design_proposal_stage' || command.name === 'storyforge_avg_authoring_design_proposal_refuse' ||
        command.name === 'storyforge_avg_authoring_assembly_candidate_adopt' || command.name === 'storyforge_avg_authoring_assembly_compile' ||
        command.name === 'storyforge_avg_authoring_assembly_preview_play' || command.name === 'storyforge_avg_authoring_prototype_route_confirm' ||
        command.name === 'storyforge_avg_authoring_prototype_media_verify' ? { nativeBuildId: command.args.buildId } : {}),
      ...(command.name === 'storyforge_avg_authoring_assembly_compile' ? { nativeAvgAssemblyPlanHash: command.args.planHash } : {}),
      ...(command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_resume'
        || command.name === 'storyforge_open_world_player_model_start' || command.name === 'storyforge_open_world_player_model_apply'
        || command.name === 'storyforge_avg_player_action' || command.name === 'storyforge_adventure_player_action' || command.name === 'storyforge_town_player_action' || command.name === 'storyforge_chat_player_send'
        || command.name === 'storyforge_open_world_player_checkpoint_save' || command.name === 'storyforge_open_world_player_fork'
        || command.name === 'storyforge_open_world_player_migrate'
        || command.name === 'storyforge_open_world_player_checkpoint_repair' || command.name === 'storyforge_open_world_player_checkpoint_delete'
        || command.name === 'storyforge_open_world_player_save_delete' || command.name === 'storyforge_open_world_player_head_repair'
        || command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork'
        || command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair'
        || command.name === 'storyforge_adventure_player_fork'
        || command.name === 'storyforge_adventure_player_model_start' || command.name === 'storyforge_adventure_player_model_decide'
        || command.name === 'storyforge_adventure_player_model_cancel'
        || command.name === 'storyforge_town_player_checkpoint_save' || command.name === 'storyforge_town_player_fork'
        || command.name === 'storyforge_town_player_send' || command.name === 'storyforge_town_player_conversation_integrate'
        || command.name === 'storyforge_town_player_reply_generate' || command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end'
        || command.name === 'storyforge_town_player_director_generate' || command.name === 'storyforge_town_player_director_decide' || command.name === 'storyforge_town_player_director_end'
        || command.name === 'storyforge_chat_player_checkpoint_save' || command.name === 'storyforge_chat_player_fork' || command.name === 'storyforge_chat_player_reply_generate'
        || command.name === 'storyforge_chat_player_reply_decide' || command.name === 'storyforge_ttrpg_open_discussion_send'
        || command.name === 'storyforge_ttrpg_open_manual_propose' || command.name === 'storyforge_ttrpg_open_manual_resume' || command.name === 'storyforge_ttrpg_open_risk_decide'
        || command.name === 'storyforge_ttrpg_open_private_choice_disclose' || command.name === 'storyforge_ttrpg_open_consequence_choose'
        || command.name === 'storyforge_ttrpg_open_effect_propose' || command.name === 'storyforge_ttrpg_open_effect_decide'
        || command.name === 'storyforge_ttrpg_open_settle' || command.name === 'storyforge_ttrpg_open_host_narrate' || command.name === 'storyforge_ttrpg_open_finish_turn'
        || command.name === 'storyforge_ttrpg_open_kp_generate' || command.name === 'storyforge_ttrpg_open_kp_adopt' || command.name === 'storyforge_ttrpg_open_hosting_change'
        || command.name === 'storyforge_ttrpg_open_safety_change' || command.name === 'storyforge_ttrpg_open_seat_claim' || command.name === 'storyforge_ttrpg_open_start'
        || command.name === 'storyforge_ttrpg_open_continuation_start' || command.name === 'storyforge_ttrpg_open_stage_change'
        || command.name === 'storyforge_ttrpg_open_intent_generate' || command.name === 'storyforge_ttrpg_open_intent_adopt'
        || command.name === 'storyforge_ttrpg_open_intent_clarify' || command.name === 'storyforge_ttrpg_open_intent_reject'
        || command.name === 'storyforge_ttrpg_open_model_cancel'
        || command.name === 'storyforge_ttrpg_open_checkpoint_save' || command.name === 'storyforge_ttrpg_open_fork'
        ? { nativeRuntimeSessionId: command.args.sessionId } : {}),
      ...(command.name === 'storyforge_open_world_player_resume' ? { nativeOpenWorldPendingCommand: {
        commandId: command.args.commandId, requestFingerprint: command.args.requestFingerprint } } : {}),
      ...(command.name === 'storyforge_chat_player_narrative_compare' || command.name === 'storyforge_chat_player_memory_change' || command.name === 'storyforge_chat_player_scene_change' ||
        command.name === 'storyforge_chat_player_media_generate' || command.name === 'storyforge_chat_player_memory_generate' ||
        command.name === 'storyforge_chat_player_draft_save' || command.name === 'storyforge_chat_player_draft_send' ||
        (command.name === 'storyforge_chat_player_voice_session_control' && command.args.action.kind === 'confirm-transcript')
        ? { nativeRuntimeSessionId: command.args.sessionId } : {}),
      ...(command.name === 'storyforge_chat_player_memory_review_resume' || command.name === 'storyforge_chat_player_memory_candidate_record' ||
        command.name === 'storyforge_chat_player_memory_run_cancel' ? { nativeRuntimeSessionId: command.args.sessionId, nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_chat_player_narrative_resume_review' || command.name === 'storyforge_chat_player_narrative_select' ||
        command.name === 'storyforge_chat_player_narrative_cancel' ? {
          nativeRuntimeSessionId: command.args.sessionId, nativeRunId: command.args.runId,
          ...(command.name === 'storyforge_chat_player_narrative_select' && { nativeChatNarrativeOption: command.args.optionKey }),
        } : {}),
      ...(command.name === 'storyforge_chat_authoring_source_run_start' ? { nativeChatSourceTask: command.args.action.task } : {}),
      ...(command.name === 'storyforge_chat_authoring_source_run_control' ? { nativeChatSourceTask: command.args.task } : {}),
      ...(command.name === 'storyforge_chat_authoring_source_edit' && 'runId' in command.args.action ? {
        nativeRunId: command.args.action.runId, nativeChatSourceTask: command.args.action.kind === 'adopt-role-profile' ? 'role-profile' as const : 'source-unit-confirmation' as const,
      } : {}),
      ...(command.name === 'storyforge_adventure_player_model_decide' ? { nativeAdventureDecision: command.args.decision } : {}),
      ...(command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end'
        ? { nativeRunId: command.args.runId, nativeChatReplyDecision: command.name === 'storyforge_town_player_reply_end' ? 'discard' as const : command.args.decision } : {}),
      ...(command.name === 'storyforge_town_player_director_decide' || command.name === 'storyforge_town_player_director_end'
        ? { nativeRunId: command.args.runId, nativeChatReplyDecision: command.name === 'storyforge_town_player_director_end' ? 'discard' as const : command.args.decision } : {}),
      ...(command.name === 'storyforge_town_authoring_consult_end' ? { nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_screenplay_candidate_decide' ? { nativeScreenplayRecoveryOperationId: command.args.recoverOperationId } : {}),
      ...(pending.comicImageReview ? { nativeComicImageRequest: { hash: pending.comicImageReview.requestHash, count: pending.comicImageReview.count } } : {}),
      ...(command.name === 'storyforge_comic_candidate_decide' ? { nativeComicRecoveryOperationId: command.args.recoverOperationId } : {}),
      ...(command.name === 'storyforge_motion_candidate_decide' ? { nativeMotionRecoveryOperationId: command.args.recoverOperationId } : {}),
      ...(command.name === 'storyforge_product_production_brief_save' && command.args.existing
        ? { nativeProductionId: command.args.existing.productionId } : {}),
      ...((command.name === 'storyforge_work_prose_generate' || command.name === 'storyforge_work_prose_task_resume'
        || command.name === 'storyforge_work_prose_task_end') ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_prose_selection_start' || command.name === 'storyforge_work_prose_selection_change'
        ? { nativeProseChapterId: command.args.chapterId, ...(command.name === 'storyforge_work_prose_selection_change' && { nativeRunId: command.args.runId }) } : {}),
      ...(command.name === 'storyforge_work_chapter_after_candidate_adopt' ? {
        nativeProseChapterId: command.args.chapterId, nativeParentRunId: command.args.parentRunId, nativeRunId: command.args.childRunId,
      } : {}),
      ...(command.name === 'storyforge_work_foreshadow_candidate_decide' || command.name === 'storyforge_work_foreshadow_abandon'
        ? { nativeRunId: command.args.runId, nativeForeshadowDecision: command.name === 'storyforge_work_foreshadow_abandon' ? 'abandon' as const : command.args.decision.action } : {}),
      ...(command.name === 'storyforge_work_cultivation_progress_decide' || command.name === 'storyforge_work_cultivation_progress_abandon'
        ? { nativeRunId: command.args.runId, nativeCultivationProgressDecision: command.name === 'storyforge_work_cultivation_progress_abandon' ? 'abandon' as const : command.args.decision.action } : {}),
      ...(command.name === 'storyforge_work_story_timeline_adopt' ? { nativeTimelineSelection: {
        candidateHash: command.args.candidateHash, selectedIndexes: command.args.selectedIndexes,
      } } : {}),
      ...((command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_model_apply') && command.args.consultDirector
        ? { nativeOpenWorldDirector: true as const } : {}),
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
      ...(command.name === 'storyforge_work_consistency_start' || command.name === 'storyforge_work_consistency_resume'
        ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise'
        ? { nativeProseChapterId: command.args.chapterId } : {}),
      ...(command.name === 'storyforge_work_quality_abandon'
        ? { nativeProseChapterId: command.args.chapterId, nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_work_inspiration_run_change' || command.name === 'storyforge_work_creative_rules_run_change'
        ? { nativeRunId: command.args.runId } : {}),
      ...(command.name === 'storyforge_character_lifecycle_decide' ? { nativeCharacterLifecycleDecision: command.args.decision } : {}),
      ...(command.name === 'storyforge_character_relation_extract_change' && command.args.decision.kind === 'resume'
        ? { nativeCharacterRelationResumeOperationId: command.args.decision.originalOperationId } : {}),
      ...(command.name === 'storyforge_device_example_start' && command.args.journey.kind === 'new' ? { nativeExampleId: command.args.exampleId } : {}),
      ...(command.name === 'storyforge_device_example_action' || command.name === 'storyforge_device_example_checkpoint_save' ||
        command.name === 'storyforge_device_example_fork'
        ? { nativeExampleId: command.args.exampleId, nativeRuntimeSessionId: command.args.sessionId } : {}),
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
    const update = (patch: Parameters<typeof updateMcpReceipt>[0]['patch']) =>
      updateMcpReceipt({ id, scopeKey, expectedState: 'running', patch })
    let geographyClipboard: ReturnType<typeof beginNativeClipboardTextWrite> | undefined
    let clipboardWritten = false
    let voiceStarted = false
    try {
      // Start the browser permission check on the author's click. Supply the exact bytes after validating the saved revision.
      if (command.name === 'storyforge_geography_image_prompt_copy') geographyClipboard = beginNativeClipboardTextWrite()
      const started = await updateMcpReceipt({
        id, scopeKey, expectedState: 'awaiting_author',
        patch: { state: 'running', ...identify },
      })
      this.pending.delete(id)
      this.publishApprovals()
      if (!started) return
      const clipboard = geographyClipboard
      if (command.name === 'storyforge_geography_image_prompt_copy' && clipboard) {
        const { readMcpMapImagePrompt } = await import('./geography-preview')
        const owner = await readAuthorizedWorkspace(this.auth)
        const { file, review } = await readMcpMapImagePrompt(owner, command.args.worldGroupId ?? null, command.args.expectedRevision)
        const sha256 = await hashMcpFile(file, this.auth.signal)
        await assertWorkspaceCommitAuthority(this.auth)
        clipboard.supply(new Blob([file], { type: 'text/plain' }))
        await clipboard.written.catch(() => {
          throw new Error('StoryForge could not write to the clipboard in this window.')
        })
        clipboardWritten = true
        const result = { sourceRevision: review.revision, sha256, bytes: file.size, copied: true }
        if (!await update({ state: 'completed', result })) throw new Error('Clipboard result could not be recorded.')
        return
      }
      if (command.name === 'storyforge_work_editor_read_selection' || command.name === 'storyforge_work_editor_history'
        || command.name === 'storyforge_work_editor_replace_selection') {
        if (!pending.liveEditor) throw mcpUnavailable()
        const approved = pending.liveEditor
        const operations = await import('./live-chapter-editor')
        if (command.name !== 'storyforge_work_editor_read_selection') {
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
      if (command.name === 'storyforge_work_layout_change') {
        const { applyMcpWorkPanelLayout } = await import('./work-panel-layout')
        const result = applyMcpWorkPanelLayout(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
        await update({ state: 'completed', result })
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
      if (command.name === 'storyforge_chat_player_voice_session_control') {
        const operations = await import('./chat-live-voice')
        const prepared = await operations.prepareMcpChatVoiceSession(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
        const { kind } = command.args.action
        if (kind !== 'listen' && kind !== 'speak') {
          await update(await operations.controlMcpChatVoiceSession(this.auth, prepared, kind, id))
          return
        }
        const active = operations.startMcpChatVoiceSession(this.auth, prepared, kind)
        voiceStarted = true
        await this.recordLiveVoice(id, active, update, async text => {
          const transcript = operations.readMcpChatVoiceOutcome(prepared, text)
          return transcript && { awaitingConfirmation: true, ...transcript }
        }, prepared.speech?.ref)
        return
      }
      if (command.name === 'storyforge_chat_player_voice_transcript_read') {
        const { readMcpChatVoiceTranscript } = await import('./chat-live-voice')
        const transcript = await readMcpChatVoiceTranscript(this.auth, await readAuthorizedWorkspace(this.auth), command.args)
        const attachment = await this.attachments.add(transcript.blob, transcript.filename, this.auth.signal, transcript.sha256)
        await update({ state: 'completed', result: { sessionId: command.args.sessionId, attachment } })
        return
      }
      if (command.name === 'storyforge_ttrpg_online_room_connect' || command.name === 'storyforge_ttrpg_online_room_command'
        || command.name === 'storyforge_ttrpg_online_room_connection' || command.name === 'storyforge_ttrpg_online_room_manage') {
        const operations = await import('./online-room')
        const record = async (nativeOnlineRoom: McpOnlineRoomOperation) => {
          assertMcpAuthorization(this.auth)
          if (!await update({ nativeOnlineRoom })) throw mcpUnavailable()
        }
        let outcome: McpResult
        if (command.name === 'storyforge_ttrpg_online_room_connect' && pending.onlineSetup) {
          outcome = await operations.connectMcpOnlineRoom(this.auth, command.args, pending.onlineSetup, record)
        } else if (command.name === 'storyforge_ttrpg_online_room_command' && pending.onlineCommand) {
          outcome = await operations.sendMcpOnlineCommand(this.auth, command.args, pending.onlineCommand, 'mcp.' + id.slice(3), record)
        } else if (command.name === 'storyforge_ttrpg_online_room_connection' && pending.onlineConnection) {
          outcome = await operations.changeMcpOnlineConnection(this.auth, command.args, pending.onlineConnection)
        } else if (command.name === 'storyforge_ttrpg_online_room_manage' && pending.onlineManagement) {
          outcome = await operations.manageMcpOnlineRoom(this.auth, command.args, pending.onlineManagement, 'mcp.' + id.slice(3), record)
        } else throw mcpUnavailable()
        await update({ state: outcome.state, result: outcome.result, message: outcome.message })
        return
      }
      if (command.name === 'storyforge_community_lfg_change') {
        if (!pending.communityLfgChange) throw mcpUnavailable()
        const { sendMcpLfgChange } = await import('./community-recruitment')
        const result = await sendMcpLfgChange(this.auth, command.args, pending.communityLfgChange, started, async nativeLfgChange => {
          assertMcpAuthorization(this.auth)
          if (!await update({ nativeLfgChange })) throw mcpUnavailable()
        })
        await update({ state: 'committed', result })
        return
      }
      if (command.name === 'storyforge_community_lfg_prepare_room') {
        if (!pending.communityLfgRoom) throw mcpUnavailable()
        const { prepareMcpLfgRoomEntry } = await import('./community-recruitment')
        await this.window.withSavedAuthorState(async () => { assertMcpAuthorization(this.auth) })
        if (!await update({ nativeLfgRoom: { applicationId: command.args.applicationId, releaseHash: command.args.releaseHash } })) throw mcpUnavailable()
        const entry = await prepareMcpLfgRoomEntry(this.auth, command.args, pending.communityLfgRoom)
        await this.navigateToNativeView(entry.opened.path, { state: entry.state })
        await update({ state: 'completed', result: entry.opened })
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
        const { state, result, message } = await this.execute(pending, started, false, undefined, undefined, undefined, githubConnectionDraft)
        await update({ state, result, message })
        return
      }
      if (command.name === 'storyforge_world_rules_draft_retry' || command.name === 'storyforge_world_rules_draft_discard'
        || command.name === 'storyforge_world_rules_read' && command.args.part === 'draft') {
        // These author actions target the exact draft that the normal save barrier is holding.
        const { state, result, message } = await this.window.withLiveAuthorState(() => this.execute(pending, started, false))
        await update({ state, result, message })
        return
      }
      const { state, result, message } = command.name === 'storyforge_product_production_run' || command.name === 'storyforge_open_world_creator_run' || command.name === 'storyforge_motion_generate' || command.name === 'storyforge_comic_generate' || command.name === 'storyforge_comic_media_generate' || command.name === 'storyforge_work_prose_generate'
        || command.name === 'storyforge_product_production_performance_start' || command.name === 'storyforge_product_production_media_verify'
        || command.name === 'storyforge_work_prose_task_resume' || command.name === 'storyforge_work_chapter_after_run'
        || command.name === 'storyforge_work_foreshadow_generate'
        || command.name === 'storyforge_work_cultivation_progress_generate'
        || command.name === 'storyforge_town_player_reply_generate'
        || command.name === 'storyforge_town_player_director_generate'
        || command.name === 'storyforge_adventure_player_model_start'
        || command.name === 'storyforge_work_story_timeline_generate' || command.name === 'storyforge_work_story_timeline_resume'
        || command.name === 'storyforge_work_inventory_generate' || command.name === 'storyforge_work_inventory_resume'
        || command.name === 'storyforge_work_emotion_generate'
        || command.name === 'storyforge_scene_verify_generate'
        || command.name === 'storyforge_device_model_connection_test' || command.name === 'storyforge_device_model_metadata_refresh'
        || command.name === 'storyforge_device_codex_control' || command.name === 'storyforge_device_example_start'
        || (command.name === 'storyforge_device_example_action' && command.args.perform.kind === 'text-open-world')
        || (command.name === 'storyforge_open_world_creator_edit_generate' && command.args.edit.mode === 'agent')
        || (command.name === 'storyforge_open_world_creator_edit_control' && pending.openWorldCreator?.editControl?.sendsModel === true)
        || (command.name === 'storyforge_open_world_creator_quality_change' && command.args.change.kind === 'calibrate' && !command.args.change.reuseReceiptHash)
        || command.name === 'storyforge_work_memory_generate' || command.name === 'storyforge_work_style_start'
        || command.name === 'storyforge_work_style_calibration_start'
        || command.name === 'storyforge_document_reference_analysis_resume'
        || command.name === 'storyforge_document_reference_derived_start'
        || command.name === 'storyforge_open_world_player_model_start'
        || command.name === 'storyforge_work_cover_image_generate'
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
        || command.name === 'storyforge_work_consistency_start'
        || command.name === 'storyforge_work_quality_start' || command.name === 'storyforge_work_quality_revise'
        || command.name === 'storyforge_work_inspiration_start'
        || command.name === 'storyforge_work_creative_rules_run_start'
        || (command.name === 'storyforge_ttrpg_scripted_media_change' && command.args.change.kind !== 'cancel')
        || isWorldOriginRunCommand(command, 'start')
        || (isWorldOriginRunCommand(command, 'change') && command.args.change.kind === 'resume')
        || ((command.name === 'storyforge_codex_production_start' || command.name === 'storyforge_codex_production_control')
          && Boolean(pending.codexProduction?.modelCategory || pending.codexProduction?.recoverySource === 'provider-receipt'))
        || (command.name === 'storyforge_device_update_control' && command.args.action !== 'install')
        // Flush author edits before execution and release the window lock so
        // authors can still use the native pause or stop-waiting controls.
        ? await this.window.withSavedAuthorState(async () => { assertMcpAuthorization(this.auth) }).then(() =>
          this.execute(pending, started, visualInspectionConfirmed, creatorAcknowledgements, undefined, extensionToolToken))
        : await this.window.withSavedAuthorState(() => this.execute(pending, started, visualInspectionConfirmed, creatorAcknowledgements, modelConnectionDraft))
      await update({ state, result, message })
    } catch (error) {
      const row = await readMcpReceipt(scopeKey, id)
      const direct = issue(error)
      const interruptedOnlineRequest = Boolean((row?.nativeFeedback || row?.nativeLfgChange || row?.nativeLfgRoom || row?.nativeOnlineRoom)
        && (this.auth.signal.aborted || this.auth.expiresAt <= Date.now()))
      const needVerification = Boolean(row?.nativeRunId || row?.nativeWorkspaceUid || row?.nativeProductionId || row?.nativeVolumeUid || row?.nativeLongformDraftIntent || row?.nativeOutlineBatch || row?.nativeChapterOpening
        || row?.nativeSourceDeclarationHash || row?.nativeLayoutHash || row?.nativeAdaptationWorkCode || row?.nativeDocumentSessionId || row?.nativeRuntimeSessionId || row?.nativeComicImageRequest
        || command.name === 'storyforge_work_outline_generation_start' || command.name === 'storyforge_work_scene_outline_batch_start'
        || command.name === 'storyforge_work_outline_chunked_start' || command.name === 'storyforge_work_outline_chunked_change'
        || row?.nativeAdventurePackage || row?.nativeExampleId || row?.nativeWorkshopInstall || row?.nativeWorkshopRemoval
        || command.name === 'storyforge_device_prompt_asset_change' || command.name === 'storyforge_device_workflow_change'
        || command.name === 'storyforge_work_style_start' || command.name === 'storyforge_work_style_control'
        || command.name === 'storyforge_work_style_profile_change'
        || command.name === 'storyforge_document_reference_analysis_activate'
        || command.name === 'storyforge_document_reference_edit' || command.name === 'storyforge_document_reference_remove'
        || command.name === 'storyforge_document_reference_analysis_discard'
        || command.name === 'storyforge_document_reference_derived_start' || command.name === 'storyforge_document_reference_derived_decide'
        || command.name === 'storyforge_open_world_player_model_start' || command.name === 'storyforge_open_world_player_model_apply'
        || command.name === 'storyforge_document_reference_analysis_prepare' || command.name === 'storyforge_document_reference_analysis_resume'
        || command.name === 'storyforge_work_style_calibration_start' || command.name === 'storyforge_work_style_calibration_save'
        || command.name === 'storyforge_open_world_creator_open' || command.name === 'storyforge_open_world_creator_draft_save'
        || command.name === 'storyforge_open_world_creator_brief_confirm'
        || command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_change'
        || command.name === 'storyforge_document_import_prepare' || command.name === 'storyforge_work_chapter_save'
        || command.name === 'storyforge_work_editor_history' || command.name === 'storyforge_work_editor_replace_selection'
        || command.name === 'storyforge_story_core_field_save'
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
        || command.name === 'storyforge_project_snapshot_create'
        || command.name === 'storyforge_project_auto_snapshot_retry' || command.name === 'storyforge_project_cloud_backup_upload'
        || row?.nativeCommunityReceipt || row?.nativeFeedback || row?.nativeLfgChange || row?.nativeLfgRoom || row?.nativeOnlineRoom
        || command.name === 'storyforge_work_cover_upload' || command.name === 'storyforge_work_cover_remove'
        || command.name === 'storyforge_work_cover_image_adopt' || command.name === 'storyforge_work_cover_image_recover'
        || command.name === 'storyforge_project_folder_snapshot_save'
        || command.name === 'storyforge_project_folder_sync'
        || command.name === 'storyforge_project_folder_resolve_project' || command.name === 'storyforge_project_folder_file_adopt'
        || command.name === 'storyforge_project_snapshot_delete' || command.name === 'storyforge_world_map_paint_generate'
        || command.name === 'storyforge_world_map_paint_adopt' || command.name === 'storyforge_world_map_paint_remove'
        || command.name === 'storyforge_short_novel_release_publish' || command.name === 'storyforge_product_production_brief_save'
        || command.name === 'storyforge_short_novel_expand'
        || command.name === 'storyforge_workspace_delete' || command.name === 'storyforge_world_work_select' || command.name === 'storyforge_device_usage_clear'
        || command.name === 'storyforge_device_account_control'
        || command.name === 'storyforge_device_update_control'
        || command.name === 'storyforge_product_runtime_create' || command.name === 'storyforge_product_production_preview_open'
        || command.name === 'storyforge_town_player_action'
        || command.name === 'storyforge_avg_authoring_save' || command.name === 'storyforge_avg_authoring_world_select'
        || command.name === 'storyforge_avg_authoring_editor_save' || command.name === 'storyforge_avg_authoring_sound_change'
        || command.name === 'storyforge_avg_authoring_voice_change' || command.name === 'storyforge_avg_authoring_voice_recovery_prepare'
        || command.name === 'storyforge_avg_authoring_image_recovery_prepare'
        || command.name === 'storyforge_avg_authoring_visual_processing_save' || command.name === 'storyforge_avg_authoring_visual_restart_prepare'
        || command.name === 'storyforge_avg_authoring_image_retain' || command.name === 'storyforge_avg_authoring_visual_retain'
        || command.name === 'storyforge_avg_authoring_assembly_prepare'
        || command.name === 'storyforge_avg_authoring_assembly_start'
        || command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_media_candidate_stage'
        || command.name === 'storyforge_avg_authoring_design_proposal_stage' || command.name === 'storyforge_avg_authoring_design_proposal_refuse'
        || command.name === 'storyforge_avg_authoring_assembly_candidate_adopt'
        || command.name === 'storyforge_avg_authoring_assembly_compile' || command.name === 'storyforge_avg_authoring_assembly_preview_play'
        || command.name === 'storyforge_avg_authoring_prototype_route_confirm' || command.name === 'storyforge_avg_authoring_prototype_media_verify'
        || command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork' || command.name === 'storyforge_avg_player_save_delete'
        || command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair'
        || command.name === 'storyforge_adventure_player_fork' || command.name === 'storyforge_adventure_player_save_delete'
        || command.name === 'storyforge_adventure_package_delete'
        || command.name === 'storyforge_town_player_send' || command.name === 'storyforge_town_player_conversation_integrate'
        || command.name === 'storyforge_town_player_reply_generate' || command.name === 'storyforge_town_player_reply_decide' || command.name === 'storyforge_town_player_reply_end'
        || command.name === 'storyforge_town_player_director_generate' || command.name === 'storyforge_town_player_director_decide' || command.name === 'storyforge_town_player_director_end'
        || command.name === 'storyforge_town_player_checkpoint_save' || command.name === 'storyforge_town_player_fork'
        || command.name === 'storyforge_town_player_save_delete' || command.name === 'storyforge_town_authoring_save'
        || command.name === 'storyforge_chat_player_save_delete' || command.name === 'storyforge_chat_player_scene_change'
        || command.name === 'storyforge_chat_player_draft_save' || command.name === 'storyforge_chat_player_draft_send'
        || command.name === 'storyforge_chat_authoring_save' || command.name === 'storyforge_chat_authoring_world_select'
        || command.name === 'storyforge_chat_authoring_source_review_confirm'
        || command.name === 'storyforge_chat_authoring_source_run_start' || command.name === 'storyforge_chat_authoring_source_run_control'
        || command.name === 'storyforge_chat_authoring_source_edit'
        || command.name === 'storyforge_chat_authoring_card_import'
        || command.name === 'storyforge_chat_experience_import'
        || command.name === 'storyforge_chat_player_upgrade_copy'
        || command.name === 'storyforge_chat_authoring_consult_generate' || command.name === 'storyforge_chat_authoring_consult_adopt'
        || command.name === 'storyforge_chat_authoring_consult_recover' || command.name === 'storyforge_chat_authoring_consult_end'
        || command.name === 'storyforge_chat_author_situation_confirm' || command.name === 'storyforge_chat_author_media_confirm'
        || command.name === 'storyforge_chat_player_voice_change' || command.name === 'storyforge_chat_player_media_generate'
        || command.name === 'storyforge_chat_player_memory_change' || command.name === 'storyforge_chat_player_narrative_compare'
        || command.name === 'storyforge_chat_player_memory_generate' || command.name === 'storyforge_chat_player_memory_review_resume'
        || command.name === 'storyforge_chat_player_memory_candidate_record' || command.name === 'storyforge_chat_player_memory_run_cancel'
        || command.name === 'storyforge_chat_player_narrative_select' || command.name === 'storyforge_chat_player_narrative_resume_review'
        || command.name === 'storyforge_town_authoring_world_select' || command.name === 'storyforge_town_authoring_source_save'
        || command.name === 'storyforge_town_authoring_brief_prepare' || command.name === 'storyforge_town_authoring_consult_adopt'
        || command.name === 'storyforge_town_authoring_consult_archive' || command.name === 'storyforge_town_authoring_consult_generate')
        && !(error instanceof McpActionError)
      await update(clipboardWritten || voiceStarted || needVerification || interruptedOnlineRequest ? { state: 'needs_verification', message: 'Check the native result before retrying.' } : {
        state: direct.state, message: direct.message,
      })
      if (!this.auth.signal.aborted) this.onFailure(error instanceof Error ? error.message : String(error))
    } finally {
      geographyClipboard?.cancel()
      this.executing.delete(id)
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
    creatorAcknowledgements?: OpenWorldCreatorAcknowledgements, modelConnectionDraft?: McpModelConnectionDraft,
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
      if (command.args.product === 'character-interaction') {
        const { createMcpChatWorkspace } = await import('./chat-authoring')
        return { state: 'committed', result: await createMcpChatWorkspace(command.args, this.auth, row.nativeWorkspaceUid!) }
      }
      if (command.args.product === 'ai-town') {
        const { createMcpTownWorkspace } = await import('./town-authoring')
        return { state: 'committed', result: await createMcpTownWorkspace(command.args, this.auth, row.nativeWorkspaceUid!) }
      }
      if (command.args.product === 'avg') {
        const { createMcpAvgWorkspace } = await import('./avg-authoring')
        return { state: 'committed', result: await createMcpAvgWorkspace(command.args, this.auth, row.nativeWorkspaceUid!) }
      }
      const { createMcpWorkspace } = await import('./workspace')
      return { state: 'committed', result: await createMcpWorkspace(this.auth, row.nativeWorkspaceUid!, command.args) }
    }
    if (command.name === 'storyforge_library_open') {
      const { openMcpLibraryItem } = await import('./library')
      const item = await openMcpLibraryItem(this.auth, command.args)
      await this.navigateToNativeView(item.path)
      return { state: 'completed', result: { item } }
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
    if (command.name === 'storyforge_device_example_start') {
      const { startMcpBuiltinExample } = await import('./builtin-examples')
      if (!pending.builtinExampleApprovalHash) throw mcpUnavailable()
      return { state: command.args.journey.kind === 'new' ? 'committed' : 'completed',
        result: await startMcpBuiltinExample(this.auth, command.args, row.id, pending.builtinExampleApprovalHash) }
    }
    if (command.name === 'storyforge_device_example_action') {
      const { applyMcpBuiltinExampleAction } = await import('./builtin-examples')
      return applyMcpBuiltinExampleAction(this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_device_example_checkpoint_save' || command.name === 'storyforge_device_example_fork') {
      const { changeMcpBuiltinExampleSave } = await import('./builtin-examples')
      return { state: 'committed', result: await changeMcpBuiltinExampleSave(this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_device_example_history') {
      const { readMcpBuiltinExampleHistory } = await import('./builtin-examples')
      const { entries, paging } = await readMcpBuiltinExampleHistory(this.auth, command.args)
      const { exampleId, sessionId } = command.args
      const attachment = await this.attachments.add(new Blob([JSON.stringify(entries)], { type: 'application/json' }),
        `storyforge-${exampleId}-${sessionId}-history.json`, this.auth.signal)
      return { state: 'completed', result: { ...paging, attachment } }
    }
    if (command.name === 'storyforge_device_example_media_read') {
      const { readMcpBuiltinExampleMedia } = await import('./builtin-examples')
      const { blob, asset, filename } = await readMcpBuiltinExampleMedia(this.auth, command.args)
      return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
        attachment: await this.attachments.add(blob, filename, this.auth.signal, asset.assetHash) } }
    }
    if (command.name === 'storyforge_open_world_player_experience_feedback_export'
      || command.name === 'storyforge_device_example_experience_feedback_export') {
      const { exportMcpOpenWorldExperienceFeedback } = await import('./open-world-experience-feedback')
      const { readAuthorizedMcpOpenWorldPlayer } = await import('./open-world-player')
      const owner = await readAuthorizedMcpOpenWorldPlayer(this.auth, command.args)
      const { blob, filename, feedbackHash, throughSequence } = await exportMcpOpenWorldExperienceFeedback(owner, command.args, pending.openWorldExperienceFeedbackDraft)
      await readAuthorizedMcpOpenWorldPlayer(this.auth, command.args)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, feedbackHash, throughSequence,
        summaryHash: command.args.summaryHash, attachment } }
    }
    if (command.name === 'storyforge_open_world_player_tutorial_change' || command.name === 'storyforge_device_example_tutorial_change') {
      const { changeMcpOpenWorldTutorial } = await import('./open-world-tutorial')
      const result = await changeMcpOpenWorldTutorial(this.auth, command.args)
      return { state: result.changed ? 'committed' : 'completed', result }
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
      if (pending.atlasPaint?.oldArtHash === undefined) throw mcpUnavailable()
      return { state: 'candidate_ready', result: await session.generate(this.auth, owner, target, row.id, pending.atlasPaint.oldArtHash, pending.model) }
    }
    if (command.name === 'storyforge_world_map_paint_read') {
      const { describeMcpPaintCandidate, exportMcpAtlasPaintCandidate } = await import('./atlas-paint')
      const candidate = (await this.atlasPaintSession()).get(command.args)
      const { blob, filename } = exportMcpAtlasPaintCandidate(candidate)
      return { state: 'completed', result: { ...describeMcpPaintCandidate(candidate),
        attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_world_map_paint_adopt') {
      return { state: 'committed', result: await (await this.atlasPaintSession()).adopt(this.auth, owner, command.args, row.id) }
    }
    if (command.name === 'storyforge_world_map_paint_reject') {
      return { state: 'cancelled', result: (await this.atlasPaintSession()).reject(command.args) }
    }
    if (command.name === 'storyforge_world_map_paint_remove') {
      const { removeMcpAtlasPaint } = await import('./atlas-paint')
      return { state: 'committed', result: await removeMcpAtlasPaint(owner, this.auth, command.args) }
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
    if (command.name === 'storyforge_work_scene_outline_write') {
      const { writeMcpSceneOutline } = await import('./scene-outline')
      return { state: 'committed', result: await writeMcpSceneOutline(owner, this.auth, row.id, command.args) }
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
      if (!pending.screenplayReviewHash) throw mcpUnavailable()
      const result = await generateMcpScreenplay(owner, this.auth, command.args, pending.screenplayReviewHash, pending.model, async nativeRunId => {
        const started = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!started) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result }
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
      const { metadata, blob } = await discloseMcpScreenplayCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const ext = command.args.format === 'candidate' ? '.json' : '.txt'
      return { state: 'completed', result: { ...metadata,
        attachment: await this.attachments.add(blob, 'storyforge-screenplay-' + metadata.runId + ext, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_screenplay_candidate_decide') {
      return (await import('./screenplay')).decideMcpScreenplay(owner, this.auth, command.args, row.id)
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
      return (await import('./story-timeline-extraction')).abandonMcpStoryTimelineExtraction(owner, this.auth, command.args)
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
      return (await import('./foreshadow-suggestions')).decideMcpForeshadowSuggestion(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_foreshadow_abandon') {
      return (await import('./foreshadow-suggestions')).abandonMcpForeshadowSuggestion(owner, this.auth, command.args)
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
      return (await import('./cultivation-progress')).decideMcpCultivationProgress(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_work_cultivation_progress_abandon') {
      return (await import('./cultivation-progress')).abandonMcpCultivationProgress(owner, this.auth, command.args)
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
      return resumeMcpReferenceAnalysis(owner, this.auth, command.args, pending.model)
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
    if (command.name === 'storyforge_work_emotion_decide') return (await import('./emotion-beat-generation')).decideMcpEmotionCandidate(owner, this.auth, command.args)
    if (command.name === 'storyforge_work_emotion_abandon') return (await import('./emotion-beat-generation')).abandonMcpEmotionRun(owner, this.auth, command.args)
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
      return (await import('./prose')).decideMcpProse(owner, this.auth, command.args, row.id)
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
    if (command.name === 'storyforge_comic_candidate_read') {
      const { requireMcpComicCandidate } = await import('./comic')
      const { metadata, candidate, authorPayload } = await requireMcpComicCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ candidate, authorPayload })], { type: 'application/json' })
      return { state: 'completed', result: { ...metadata,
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
      return (await import('./comic')).decideMcpComic(owner, this.auth, command.args, row.id, visualInspectionConfirmed)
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
      const { requireMcpMotionCandidate } = await import('./motion')
      const { metadata, candidate, authorPayload } = await requireMcpMotionCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify({ candidate, authorPayload })], { type: 'application/json' })
      return { state: 'completed', result: { ...metadata,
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
      return (await import('./motion')).decideMcpMotion(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_motion_prompt_pack_compile') {
      const { compileMcpMotionPack } = await import('./motion')
      return { state: 'committed', result: await compileMcpMotionPack(owner, this.auth, command.args, row.id) }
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
      return { state: 'committed', result: await createMcpDocumentImport(owner, this.auth, file, command.args.target, row.id.slice(3)) }
    }
    if (command.name === 'storyforge_document_import_parse_next') {
      const { parseMcpDocumentNext } = await import('./document-import')
      return { state: 'candidate_ready', result: await parseMcpDocumentNext(owner, this.auth, command.args, pending.model) }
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
      if (!pending.documentApprovalHash) throw mcpUnavailable()
      return { state: 'committed', result: await adoptMcpDocumentCandidate(owner, this.auth, command.args, pending.documentApprovalHash) }
    }
    if (command.name === 'storyforge_document_import_cancel') {
      const { cancelMcpDocument } = await import('./document-import')
      return { state: 'committed', result: await cancelMcpDocument(owner, this.auth, command.args) }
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
    if (command.name === 'storyforge_short_novel_candidate_generate') {
      const { generateMcpShortNovel } = await import('./short-novel')
      const generated = await generateMcpShortNovel(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const updated = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!updated) throw mcpUnavailable()
      })
      return { state: 'candidate_ready', result: generated }
    }
    if (command.name === 'storyforge_short_novel_candidate_read') {
      const { checkMcpShortNovelCandidate } = await import('./short-novel')
      const { candidate, metadata } = await checkMcpShortNovelCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(candidate, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: {
        ...metadata, attachment: await this.attachments.add(blob, 'short-novel-candidate-' + metadata.runId + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_short_novel_candidate_adopt' || command.name === 'storyforge_short_novel_candidate_reject') {
      const { decideMcpShortNovelCandidate } = await import('./short-novel')
      return decideMcpShortNovelCandidate(owner, this.auth, command.args, command.name === 'storyforge_short_novel_candidate_adopt' ? 'adopt' : 'reject')
    }
    if (command.name === 'storyforge_adaptation_create') {
      if (!row.nativeAdaptationWorkCode) throw mcpUnavailable()
      const { createMcpAdaptation } = await import('./adaptation')
      return { state: 'committed', result: await createMcpAdaptation(owner, this.auth, row.nativeAdaptationWorkCode, command.args) }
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
    if (command.name === 'storyforge_workspace_update_metadata') {
      const { updateMcpWorkspaceMetadata } = await import('./workspace')
      return { state: 'committed', result: await updateMcpWorkspaceMetadata(this.auth, owner, command.args) }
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
    if (command.name === 'storyforge_work_export_text' || command.name === 'storyforge_work_release_export') {
      const api = await import('./product-exports')
      const file = command.name === 'storyforge_work_export_text'
        ? await api.exportMcpManuscript(owner, command.args.format)
        : await api.exportMcpWorkRelease(owner, command.args)
      const { blob, filename, ...readback } = file
      assertMcpAuthorization(this.auth)
      return { state: 'completed', result: {
        ...readback, attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_world_revision_freeze') {
      const { freezeMcpWorldRevision } = await import('./world-release')
      return { state: 'committed', result: await freezeMcpWorldRevision(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_world_release_publish') {
      const { publishMcpWorldRevision } = await import('./world-release')
      return { state: 'committed', result: await publishMcpWorldRevision(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_world_release_open_product') {
      const { flushPendingEditsV1 } = await import('../authoring/pending-edit-coordinator')
      const { prepareMcpWorldProductHandoff } = await import('./world-release')
      await flushPendingEditsV1()
      const { handoff, path } = await prepareMcpWorldProductHandoff(owner, this.auth, command.args)
      await assertWorkspaceCommitAuthority(this.auth)
      await this.navigateToNativeView(path)
      return { state: 'completed', result: { handoff, path } }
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
    if (command.name === 'storyforge_product_release_export') {
      const { exportMcpProductRelease } = await import('./production')
      const { blob, filename, ...release } = await exportMcpProductRelease(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: {
        ...release, attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_adventure_author_review_read') {
      const { readMcpAdventureAuthorReview } = await import('./adventure-author-review')
      if (!pending.adventureAuthorReviewRevision) throw mcpUnavailable()
      const { blob, filename } = await readMcpAdventureAuthorReview(owner, command.args, pending.adventureAuthorReviewRevision)
      await readAuthorizedWorkspace(this.auth)
      const { buildId, artifactKey, version, contentHash, panel } = command.args
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, panel === 'media' ? contentHash : undefined)
      return { state: 'completed', result: { buildId, artifactKey, version, contentHash, attachment } }
    }
    if (command.name === 'storyforge_adventure_author_media_revise') {
      const { applyMcpAdventureMediaRevision } = await import('./adventure-author-review')
      if (!pending.adventureAuthorReviewRevision) throw mcpUnavailable()
      const selected = file?.kind === 'adventure-media-replacement' ? file : undefined
      if (selected && selected.digest !== row.nativeSourceSha256) throw mcpUnavailable()
      const result = await applyMcpAdventureMediaRevision(owner, this.auth, command.args, row.id, pending.adventureAuthorReviewRevision, selected)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_adventure_author_content_revise') {
      const { applyMcpAdventureContentRevision } = await import('./adventure-content-revision')
      const selected = file?.kind === 'adventure-content-revision' ? file : undefined
      const reviewed = selected?.reviewed ?? pending.adventureAuthorReviewRevision
      if (!reviewed || (selected && selected.digest !== row.nativeSourceSha256)) throw mcpUnavailable()
      const result = await applyMcpAdventureContentRevision(owner, this.auth, command.args, row.id, reviewed, selected)
      return { state: 'committed', result: { ...result, ...(selected ? { sourceSha256: selected.digest } : {}) } }
    }
    if (command.name === 'storyforge_adventure_author_visual_confirm') {
      const { recordMcpAdventureVisualConfirmation } = await import('./adventure-visual-review')
      if (!pending.adventureVisual || !visualInspectionConfirmed) throw mcpUnavailable()
      const result = await recordMcpAdventureVisualConfirmation(owner, this.auth, command.args, row.id)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_adventure_package_export') {
      const { exportMcpAdventurePackage } = await import('./adventure-package')
      const { blob, filename, ...release } = await exportMcpAdventurePackage(owner, this.auth, command.args, pending.adventurePackage?.candidateHash ?? undefined)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...release, attachment: await this.attachments.add(blob, filename, this.auth.signal) } }
    }
    if (command.name === 'storyforge_adventure_package_import') {
      if (file?.kind !== 'adventure-package') throw mcpUnavailable()
      const { importMcpAdventurePackage } = await import('./adventure-package')
      return { state: 'committed', result: await importMcpAdventurePackage(owner, this.auth, file, row.id) }
    }
    if (command.name === 'storyforge_adventure_package_delete') {
      const { removeMcpAdventurePackage } = await import('./adventure-package')
      return { state: 'committed', result: await removeMcpAdventurePackage(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_product_production_consult') {
      const { consultMcpProduction } = await import('./production')
      const { suggestionSetHash, worldContentHash, sourcePurposeHash, ...selection } = await consultMcpProduction(owner, this.auth, command.args)
      const published = { ...selection, suggestionSetHash, worldContentHash, sourcePurposeHash }
      const blob = new Blob([JSON.stringify(published, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { suggestionSetHash, worldContentHash, sourcePurposeHash,
        attachment: await this.attachments.add(blob, 'storyforge-product-source-options.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_product_production_brief_preview') {
      const { previewMcpProductionBrief } = await import('./production')
      const { brief, briefHash, previewHash } = await previewMcpProductionBrief(owner, this.auth, command.args)
      if (previewHash !== pending.productBrief?.previewHash) throw new McpActionError('conflict', 'The native Brief changed after review.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(brief, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: { briefHash, previewHash,
        attachment: await this.attachments.add(blob, 'storyforge-product-brief.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_product_production_brief_save') {
      const { saveMcpProductionBrief } = await import('./production')
      return saveMcpProductionBrief(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_product_production_authorize') {
      const { authorizeMcpProductionStart } = await import('./production')
      return authorizeMcpProductionStart(owner, this.auth, command.args, row.id, pending.model)
    }
    if (command.name === 'storyforge_product_production_run') {
      const { runMcpProduction } = await import('./production')
      const result = await runMcpProduction(owner, this.auth, command.args, pending.model, pending.productProviderHash)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_product_production_publish') {
      const { publishMcpProduct } = await import('./production')
      return publishMcpProduct(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_product_runtime_create') {
      const { createMcpRuntime } = await import('./runtime')
      return { state: 'committed', result: await createMcpRuntime(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_product_production_preview_open') {
      const { openMcpProductPreview } = await import('./runtime')
      return { state: 'committed', result: await openMcpProductPreview(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_avg_authoring_read' || command.name === 'storyforge_avg_authoring_save' ||
      command.name === 'storyforge_avg_authoring_world_choices' || command.name === 'storyforge_avg_authoring_world_select' ||
      command.name === 'storyforge_avg_authoring_editor_read' || command.name === 'storyforge_avg_authoring_editor_save') {
      const native = await import('./avg-authoring')
      switch (command.name) {
        case 'storyforge_avg_authoring_save': return { state: 'committed', result: await native.saveMcpAvgDraft(owner, this.auth, command.args, row.id) }
        case 'storyforge_avg_authoring_world_select': {
          const source = pending.avgAuthoring?.source
          if (!source) throw mcpUnavailable()
          return { state: 'committed', result: await native.selectMcpAvgWorld(owner, this.auth, command.args, row.id, source.purposeHash) }
        }
        case 'storyforge_avg_authoring_read': {
          const { settings, ...summary } = await native.discloseMcpAvgDraft(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([JSON.stringify(settings)], { type: 'application/json' }),
            'storyforge-avg-authoring-settings.json', this.auth.signal)
          return { state: 'completed', result: { ...summary, attachment } }
        }
        case 'storyforge_avg_authoring_world_choices': {
          const { page, review } = await native.readMcpAvgWorldChoices(owner, command.args)
          if (review.choices.hash !== pending.avgAuthoring?.choices?.hash) throw new McpActionError('conflict', 'The native world choices changed after review.')
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([JSON.stringify(page.choices)], { type: 'application/json' }),
            'storyforge-avg-worlds.json', this.auth.signal)
          return { state: 'completed', result: { nextBeforeChoiceKey: page.nextBeforeChoiceKey, attachment } }
        }
        case 'storyforge_avg_authoring_editor_read': {
          const { json, editor } = await native.readMcpAvgEditor(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([json], { type: 'application/json' }),
            'storyforge-avg-workbench.json', this.auth.signal, editor.hash)
          return { state: 'completed', result: { ...editor, attachment } }
        }
        case 'storyforge_avg_authoring_editor_save': {
          const editor = pending.avgAuthoring?.editor
          if (!editor) throw mcpUnavailable()
          return { state: 'committed', result: await native.saveMcpAvgEditor(owner, this.auth, command.args, row.id, editor.hash) }
        }
      }
    }
    if (command.name === 'storyforge_avg_authoring_assembly_prepare') {
      const { prepareMcpAvgAssembly } = await import('./avg-assembly')
      return { state: 'committed', result: await prepareMcpAvgAssembly(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_avg_authoring_sound_change') {
      const { saveMcpAvgSoundDraft } = await import('./avg-authoring')
      const hash = pending.avgAuthoring?.soundDraft?.confirmationHash
      if (!hash) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpAvgSoundDraft(owner, this.auth, command.args, row.id, hash) }
    }
    if (command.name === 'storyforge_avg_authoring_voice_change') {
      const { saveMcpAvgVoiceDraft } = await import('./avg-authoring')
      const hash = pending.avgAuthoring?.voiceDraft?.confirmationHash
      if (!hash) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpAvgVoiceDraft(owner, this.auth, command.args, row.id, hash) }
    }
    if (command.name === 'storyforge_avg_authoring_voice_recovery_prepare') {
      if (!pending.avgMediaRecovery) throw mcpUnavailable()
      const { prepareMcpAvgVoiceRecovery } = await import('./avg-media-recovery')
      return { state: 'committed', result: await prepareMcpAvgVoiceRecovery(owner, this.auth, command.args, row.id,
        pending.avgMediaRecovery.expectedRecoveryHash) }
    }
    if (command.name === 'storyforge_avg_authoring_image_recovery_prepare') {
      if (!pending.avgMediaRecovery) throw mcpUnavailable()
      const { prepareMcpAvgImageRecovery } = await import('./avg-media-recovery')
      return { state: 'committed', result: await prepareMcpAvgImageRecovery(owner, this.auth, command.args, row.id,
        pending.avgMediaRecovery.expectedRecoveryHash) }
    }
    if (command.name === 'storyforge_avg_authoring_visual_processing_save' || command.name === 'storyforge_avg_authoring_visual_restart_prepare') {
      if (!pending.avgVisualPreparationHash) throw mcpUnavailable()
      const { saveMcpAvgVisualPreparation } = await import('./avg-visual-preparation')
      return saveMcpAvgVisualPreparation(owner, this.auth, command.args, row.id, pending.avgVisualPreparationHash)
    }
    if (command.name === 'storyforge_avg_authoring_image_retain' || command.name === 'storyforge_avg_authoring_visual_retain') {
      if (!pending.avgImageRetentionHash) throw mcpUnavailable()
      const retain = command.name === 'storyforge_avg_authoring_image_retain'
        ? (await import('./avg-authoring')).retainMcpAvgImageStage : (await import('./avg-visual-preparation')).retainMcpAvgVisualStage
      return { state: 'committed', result: await retain(owner, this.auth, command.args, row.id, pending.avgImageRetentionHash) }
    }
    if (command.name === 'storyforge_avg_authoring_media_import') {
      if (file?.kind !== 'avg-author-media') throw mcpUnavailable()
      const { importMcpAvgAuthorMedia } = await import('./avg-authoring-media')
      return { state: 'committed', result: await importMcpAvgAuthorMedia(owner, this.auth, command.args, file, row.id) }
    }
    if (command.name === 'storyforge_avg_authoring_media_read') {
      const { readMcpAvgAuthorMedia } = await import('./avg-authoring-media')
      const { asset, blob, filename } = await readMcpAvgAuthorMedia(owner, this.auth, command.args)
      return { state: 'completed', result: { asset, attachment: await this.attachments.add(blob, filename, this.auth.signal, asset.blobContentHash) } }
    }
    if (command.name === 'storyforge_avg_authoring_media_candidate_read') {
      const { discloseMcpAvgMediaCandidate } = await import('./avg-media-candidates')
      const { asset, candidate, audioReview, blob, filename } = await discloseMcpAvgMediaCandidate(owner, this.auth, command.args)
      return { state: 'completed', result: { asset, candidate, ...(audioReview ? { audioReview } : {}),
        attachment: await this.attachments.add(blob, filename, this.auth.signal, asset.blobContentHash) } }
    }
    if (command.name === 'storyforge_avg_authoring_media_candidate_stage') {
      const { stageMcpAvgMediaCandidate } = await import('./avg-media-stage')
      const artifact = pending.avgAuthoring?.artifact
      if (!artifact) throw mcpUnavailable()
      return stageMcpAvgMediaCandidate(owner, this.auth, command.args, row.id, artifact.hash, pending.avgAudition?.observation)
    }
    if (command.name === 'storyforge_avg_authoring_design_proposal_read') {
      const { readMcpAvgDesignProposal } = await import('./avg-design-proposals')
      const { blob, filename, expectedSha256, ...original } = await readMcpAvgDesignProposal(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...original, attachment: await this.attachments.add(blob, filename, this.auth.signal, expectedSha256) } }
    }
    if (command.name === 'storyforge_avg_authoring_design_proposal_stage') {
      const { stageMcpAvgDesignProposal } = await import('./avg-design-proposals')
      const artifact = pending.avgAuthoring?.artifact
      if (!artifact) throw mcpUnavailable()
      return stageMcpAvgDesignProposal(owner, this.auth, command.args, row.id, artifact.hash)
    }
    if (command.name === 'storyforge_avg_authoring_design_proposal_refuse') {
      const { refuseMcpAvgDesignProposal } = await import('./avg-design-proposals')
      return refuseMcpAvgDesignProposal(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_avg_authoring_prototype_route_confirm') {
      const { confirmMcpAvgPrototypeRoute } = await import('./avg-prototype')
      return { state: 'committed', result: await confirmMcpAvgPrototypeRoute(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_avg_authoring_prototype_media_verify') {
      const { verifyMcpAvgPrototypeMedia } = await import('./avg-prototype')
      return verifyMcpAvgPrototypeMedia(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_adventure_player_open' || command.name === 'storyforge_avg_player_open' || command.name === 'storyforge_town_player_open') {
      const { flushPendingEditsV1 } = await import('../authoring/pending-edit-coordinator')
      const { hasActiveBeforeUnloadWarning } = await import('../../hooks/useBeforeUnload')
      const { prepareMcpProductPlayerOpen, readMcpOpenedProductPlayer } = await import('./product-player-open')
      await flushPendingEditsV1()
      const reviewedOwner = await readAuthorizedWorkspace(this.auth)
      const approved = await prepareMcpProductPlayerOpen(reviewedOwner, command.name, command.args)
      if (hasActiveBeforeUnloadWarning()) throw new McpActionError('conflict', 'Save the pending edits in this StoryForge window before opening the player.')
      await this.navigateToNativeView(approved.path)
      const result = await readMcpOpenedProductPlayer(reviewedOwner, approved,
        () => !this.auth.signal.aborted && this.isNativeViewOpen(approved.path))
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_ttrpg_player_open') {
      const { flushPendingEditsV1 } = await import('../authoring/pending-edit-coordinator')
      const { hasActiveBeforeUnloadWarning } = await import('../../hooks/useBeforeUnload')
      const { prepareMcpTtrpgPlayerOpen, readMcpOpenedTtrpgPlayer } = await import('./ttrpg-player-open')
      await flushPendingEditsV1()
      const reviewedOwner = await readAuthorizedWorkspace(this.auth)
      const approved = await prepareMcpTtrpgPlayerOpen(reviewedOwner, command.args)
      if (hasActiveBeforeUnloadWarning()) throw new McpActionError('conflict', 'Save the pending edits in this StoryForge window before opening the tabletop.')
      await this.navigateToNativeView(approved.path)
      const result = await readMcpOpenedTtrpgPlayer(reviewedOwner, approved,
        () => !this.auth.signal.aborted && this.isNativeViewOpen(approved.path))
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_open_world_player_open') {
      const { flushPendingEditsV1 } = await import('../authoring/pending-edit-coordinator')
      const { prepareMcpOpenWorldPlayerOpen, readMcpOpenedOpenWorldPlayer } = await import('./open-world-player')
      await flushPendingEditsV1()
      const reviewedOwner = await readAuthorizedWorkspace(this.auth)
      const approved = await prepareMcpOpenWorldPlayerOpen(reviewedOwner, command.args)
      await this.navigateToNativeView(approved.path)
      const result = await readMcpOpenedOpenWorldPlayer(reviewedOwner, approved,
        () => !this.auth.signal.aborted && this.isNativeViewOpen(approved.path))
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_open_world_player_action' || command.name === 'storyforge_open_world_player_model_apply') {
      const director = command.args.consultDirector ? { model: pending.model, onRunCreated: async (nativeRunId: number) => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      } } : undefined
      if (command.name === 'storyforge_open_world_player_action') {
        const { executeMcpOpenWorldAction } = await import('./open-world-player')
        return executeMcpOpenWorldAction(owner, this.auth, command.args, row.id, director)
      }
      const { applyMcpOpenWorldPlayerIntent } = await import('./open-world-player-model')
      return applyMcpOpenWorldPlayerIntent(owner, this.auth, command.args, row.id, director)
    }
    if (command.name === 'storyforge_open_world_player_director_change') {
      const { saveMcpOpenWorldDirectorPreference } = await import('./open-world-director')
      const result = await saveMcpOpenWorldDirectorPreference(owner, this.auth, command.args)
      return { state: result.changed ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_open_world_player_resume') {
      const { resumeMcpOpenWorldCommand } = await import('./open-world-player')
      return { state: 'committed', result: await resumeMcpOpenWorldCommand(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_open_world_player_model_start') {
      const { startMcpOpenWorldPlayerModel } = await import('./open-world-player-model')
      return startMcpOpenWorldPlayerModel(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_open_world_player_model_read') {
      const { discloseMcpOpenWorldPlayerModel } = await import('./open-world-player-model')
      const { digest, blob, filename } = await discloseMcpOpenWorldPlayerModel(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, digest, attachment } }
    }
    if (command.name === 'storyforge_open_world_player_media_read') {
      const { readMcpOpenWorldPlayerMedia } = await import('./open-world-player-media')
      const { runtime, asset, blob, filename } = await readMcpOpenWorldPlayerMedia(owner, this.auth, command.args)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, asset.assetHash)
      return { state: 'completed', result: { ...runtime, slotKey: command.args.slotKey, asset, attachment } }
    }
    if (command.name === 'storyforge_open_world_player_head_repair') {
      const { repairMcpOpenWorldRuntimeHead } = await import('./open-world-saves')
      return { state: 'committed', result: await repairMcpOpenWorldRuntimeHead(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_player_checkpoint_save') {
      const { saveMcpOpenWorldCheckpoint } = await import('./open-world-saves')
      return { state: 'committed', result: await saveMcpOpenWorldCheckpoint(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_player_fork') {
      const { forkMcpOpenWorldSave } = await import('./open-world-saves')
      return { state: 'committed', result: await forkMcpOpenWorldSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_player_migrate') {
      const { migrateMcpOpenWorldSave } = await import('./open-world-migration')
      return { state: 'committed', result: await migrateMcpOpenWorldSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_player_checkpoint_repair') {
      const { repairMcpOpenWorldCheckpoint } = await import('./open-world-saves')
      return { state: 'committed', result: await repairMcpOpenWorldCheckpoint(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_player_checkpoint_delete') {
      const { deleteMcpOpenWorldCheckpoint } = await import('./open-world-saves')
      return { state: 'committed', result: await deleteMcpOpenWorldCheckpoint(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_player_save_delete') {
      const { deleteMcpOpenWorldSave } = await import('./open-world-saves')
      return { state: 'committed', result: await deleteMcpOpenWorldSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_creator_open') {
      const { startMcpOpenWorldCreator } = await import('./open-world-creator')
      return startMcpOpenWorldCreator(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_open_world_creator_draft_read') {
      const { readMcpOpenWorldCreatorDraft } = await import('./open-world-creator')
      const { summary, session } = await readMcpOpenWorldCreatorDraft(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(session.draft)], { type: 'application/json' }),
        'storyforge-open-world-creator-draft.json', this.auth.signal)
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_draft_save') {
      const { saveMcpOpenWorldCreatorDraft } = await import('./open-world-creator')
      return { state: 'committed', result: await saveMcpOpenWorldCreatorDraft(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_creator_brief_confirm') {
      if (!creatorAcknowledgements?.brief) throw mcpUnavailable()
      const { confirmMcpOpenWorldCreatorBrief } = await import('./open-world-creator')
      return { state: 'committed', result: await confirmMcpOpenWorldCreatorBrief(owner, this.auth, command.args, row.id, creatorAcknowledgements.brief) }
    }
    if (command.name === 'storyforge_open_world_creator_brief_read') {
      const { readMcpOpenWorldCreatorOriginalBrief } = await import('./open-world-creator')
      const { brief, row: original } = await readMcpOpenWorldCreatorOriginalBrief(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([original.briefJson], { type: 'application/json' }),
        'storyforge-open-world-creator-brief.json', this.auth.signal)
      return { state: 'completed', result: { revision: brief.revision, briefHash: brief.briefHash,
        sourceBindingHash: brief.sourceBindingHash, candidateRunId: original.candidateRunId, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_consultation_generate' || command.name === 'storyforge_open_world_creator_consultation_read' ||
      command.name === 'storyforge_open_world_creator_consultation_change') {
      const native = await import('./open-world-creator-consultation')
      if (command.name === 'storyforge_open_world_creator_consultation_generate') {
        const approved = pending.openWorldCreatorConsultationHash
        if (!approved) throw mcpUnavailable()
        return native.generateMcpCreatorConsultation(owner, this.auth, command.args, row.id, approved, pending.model, async nativeRunId => {
          await assertWorkspaceCommitAuthority(this.auth)
          if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
        })
      }
      if (command.name === 'storyforge_open_world_creator_consultation_change') return native.applyMcpCreatorConsultationChange(owner, this.auth, command.args, row.id)
      const original = await native.readMcpCreatorConsultation(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([original.value], { type: 'application/json' }), original.filename, this.auth.signal, original.exactHash)
      return { state: 'completed', result: { conversationId: command.args.conversationId, ...original.summary, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_preflight_confirm') {
      if (!creatorAcknowledgements?.preflight) throw mcpUnavailable()
      const { confirmMcpOpenWorldCreatorPreflight } = await import('./open-world-creator-plan')
      const { approval, result } = await confirmMcpOpenWorldCreatorPreflight(owner, this.auth, command.args, creatorAcknowledgements.preflight)
      this.creatorPreflights.set(row.id, approval)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_open_world_creator_start') {
      const { startMcpOpenWorldCreatorBuild } = await import('./open-world-creator-plan')
      const result = await startMcpOpenWorldCreatorBuild(owner, this.auth, command.args, this.approvedCreatorPreflight(command.args.preflightOperationId))
      this.creatorPreflights.delete(command.args.preflightOperationId)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_open_world_creator_build_evidence') {
      const { readMcpOpenWorldCreatorBuildEvidence } = await import('./open-world-creator-build')
      const { content, kind, evidenceHash, buildNumber } = await readMcpOpenWorldCreatorBuildEvidence(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: 'application/json' }),
        `storyforge-open-world-${kind}.json`, this.auth.signal)
      return { state: 'completed', result: { evidenceHash, kind, buildNumber, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_run') {
      const { runMcpOpenWorldCreatorBuild } = await import('./open-world-creator-build')
      return { state: 'completed', result: await runMcpOpenWorldCreatorBuild(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_open_world_creator_artifact_read') {
      const { readMcpOpenWorldCreatorArtifact } = await import('./open-world-creator-artifacts')
      const { artifact, buildNumber, blob, filename, blobHash } = await readMcpOpenWorldCreatorArtifact(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { buildNumber, artifactKey: artifact.artifactKey, version: artifact.version, contentHash: artifact.contentHash,
        attachment: await this.attachments.add(blob, filename, this.auth.signal, blobHash) } }
    }
    if (command.name === 'storyforge_open_world_creator_task_evidence_read') {
      const { readMcpOpenWorldCreatorTaskEvidence } = await import('./open-world-creator-artifacts')
      const { blob, filename, ...review } = await readMcpOpenWorldCreatorTaskEvidence(owner, command.args, this.auth.signal)
      if (!pending.productTaskEvidence || canonicalStringify(review) !== canonicalStringify(pending.productTaskEvidence))
        throw new McpActionError('conflict', 'The native task evidence changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { ...review,
        attachment: await this.attachments.add(blob, filename, this.auth.signal, review.contentHash) } }
    }
    if (command.name === 'storyforge_open_world_creator_quality_read') {
      const { readMcpOpenWorldCreatorQuality } = await import('./open-world-creator-release')
      const { blob, summary } = await readMcpOpenWorldCreatorQuality(owner, command.args, this.auth.signal)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, 'storyforge-open-world-creator-quality.json', this.auth.signal, summary.snapshotHash)
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_issue_export') {
      const { readMcpCreatorIssueExport } = await import('./open-world-creator-quality')
      const { blob, filename, issueReceiptHash, waiverReceiptHash, contentHash } = await readMcpCreatorIssueExport(owner, command.args, this.auth.signal)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, contentHash)
      return { state: 'completed', result: { issueReceiptHash, waiverReceiptHash, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_calibration_failure_read') {
      const { blob, contentHash } = await this.readCreatorCalibrationFailure(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, 'text-open-world-calibration-failures.json', this.auth.signal, contentHash)
      return { state: 'completed', result: { calibrationOperationId: command.args.calibrationOperationId, outputHash: command.args.outputHash, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_quality_change') {
      if (!creatorAcknowledgements?.quality) throw mcpUnavailable()
      const { applyMcpCreatorQualityChange } = await import('./open-world-creator-quality')
      try {
        const result = await applyMcpCreatorQualityChange(owner, this.auth, command.args, row.id, creatorAcknowledgements.quality, pending.model)
        return { state: 'committed', result }
      } catch (error) {
        if (command.args.change.kind !== 'calibrate' || command.args.change.reuseReceiptHash) throw error
        const { TextOpenWorldCreatorCalibrationOutputErrorV1 } = await import('../open-world/creator-quality-calibration')
        if (!(error instanceof TextOpenWorldCreatorCalibrationOutputErrorV1)) throw error
        await readAuthorizedWorkspace(this.auth)
        if (this.creatorCalibrationFailures.size >= 8) this.creatorCalibrationFailures.delete(this.creatorCalibrationFailures.keys().next().value!)
        const { productionId, buildId } = command.args
        this.creatorCalibrationFailures.set(row.id, { productionId, buildId, diagnostic: error.diagnostic })
        return { state: 'failed', message: 'The calibration response could not be parsed. Request its original diagnostic in this connection.',
          result: { productionId, buildId, outputHash: error.diagnostic.outputHash } }
      }
    }
    if (command.name === 'storyforge_open_world_creator_publish') {
      if (!creatorAcknowledgements?.publication) throw mcpUnavailable()
      const { publishMcpCreatorRelease } = await import('./open-world-creator-release')
      return publishMcpCreatorRelease(owner, this.auth, command.args, row.id, creatorAcknowledgements.publication)
    }
    if (command.name === 'storyforge_open_world_creator_play') {
      const { startMcpCreatorPreview } = await import('./open-world-creator-preview')
      return { state: 'committed', result: await startMcpCreatorPreview(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_open_world_creator_visual_read') {
      const { readMcpCreatorVisualImage } = await import('./open-world-creator-visual')
      const { blob, asset, filename } = await readMcpCreatorVisualImage(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, asset.contentHash)
      return { state: 'completed', result: { artifactKey: asset.artifactKey, contentHash: asset.contentHash, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_visual_confirm') {
      const { recordMcpCreatorVisualConfirmation } = await import('./open-world-creator-visual')
      const result = await recordMcpCreatorVisualConfirmation(owner, this.auth, command.args, row.id, visualInspectionConfirmed)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_open_world_creator_media_stage') {
      if (file?.kind !== 'creator-media') throw mcpUnavailable()
      const { stageMcpCreatorMedia } = await import('./open-world-creator-media')
      return { state: 'committed', result: await stageMcpCreatorMedia(owner, this.auth, command.args, file, row) }
    }
    if (command.name === 'storyforge_open_world_creator_media_start') {
      if (!creatorAcknowledgements?.media) throw mcpUnavailable()
      const { startMcpCreatorMedia } = await import('./open-world-creator-media')
      return { state: 'committed', result: await startMcpCreatorMedia(owner, this.auth, command.args, row.id, creatorAcknowledgements.media) }
    }
    if (command.name === 'storyforge_open_world_creator_rebuild') {
      const { authorizeMcpCreatorRebuild } = await import('./open-world-creator-recovery')
      return { state: 'committed', result: await authorizeMcpCreatorRebuild(owner, this.auth, command.args, row.id, creatorAcknowledgements?.repair) }
    }
    if (command.name === 'storyforge_open_world_creator_resume') {
      const { resumeMcpCreator } = await import('./open-world-creator-pause')
      return resumeMcpCreator(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_open_world_creator_edit_basis_read') {
      const { readMcpCreatorEditBasis } = await import('./open-world-creator-edit')
      const { summary, basis } = await readMcpCreatorEditBasis(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(basis)], { type: 'application/json' }),
        'storyforge-open-world-editable-fields.json', this.auth.signal)
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_edit_evidence') {
      const { readMcpCreatorEditEvidence } = await import('./open-world-creator-edit')
      const { content, mimeType, filename, summary } = await readMcpCreatorEditEvidence(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([content], { type: mimeType }), filename, this.auth.signal)
      return { state: 'completed', result: { ...summary, evidenceHash: command.args.evidenceHash, kind: command.args.kind, attachment } }
    }
    if (command.name === 'storyforge_open_world_creator_edit_generate') {
      const { generateMcpCreatorEdit } = await import('./open-world-creator-edit')
      let recordedRun: number | undefined
      const result = await generateMcpCreatorEdit(owner, this.auth, command.args, async nativeRunId => {
        if (recordedRun === nativeRunId) return
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
        recordedRun = nativeRunId
      }, pending.model)
      return { state: 'candidate_ready', result }
    }
    if (command.name === 'storyforge_open_world_creator_edit_control') {
      const { applyMcpCreatorEditControl } = await import('./open-world-creator-edit')
      return applyMcpCreatorEditControl(owner, this.auth, command.args, creatorAcknowledgements?.edit, pending.model)
    }
    if (command.name === 'storyforge_avg_authoring_assembly_brief_read') {
      const { readMcpAvgAssemblyBrief } = await import('./avg-assembly')
      const { brief } = await readMcpAvgAssemblyBrief(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob(['{"brief":', brief.briefJson, ',"sourcePlan":', brief.sourcePlanJson, '}'],
        { type: 'application/json' }), 'storyforge-avg-workbench-brief.json', this.auth.signal)
      return { state: 'completed', result: { productionId: brief.productionId, briefRevision: brief.revision,
        briefHash: brief.briefHash, sourcePlanHash: brief.sourcePlanHash, attachment } }
    }
    if (command.name === 'storyforge_avg_authoring_assembly_start') {
      const { startMcpAvgAssembly } = await import('./avg-assembly')
      return startMcpAvgAssembly(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_avg_authoring_assembly_input_stage' || command.name === 'storyforge_avg_authoring_assembly_candidate_read' ||
      command.name === 'storyforge_avg_authoring_assembly_candidate_adopt') {
      const native = await import('./avg-assembly-input')
      switch (command.name) {
        case 'storyforge_avg_authoring_assembly_input_stage': {
          const artifact = pending.avgAuthoring?.artifact
          if (!artifact) throw mcpUnavailable()
          return { state: 'candidate_ready', result: await native.stageMcpAvgAssemblyInput(owner, this.auth, command.args, row.id, artifact.hash) }
        }
        case 'storyforge_avg_authoring_assembly_candidate_adopt':
          return { state: 'committed', result: await native.adoptMcpAvgAssemblyCandidate(owner, this.auth, command.args, row.id) }
        case 'storyforge_avg_authoring_assembly_candidate_read': {
          const { row, review } = await native.readMcpAvgAssemblyCandidate(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([row.payloadJson], { type: 'application/json' }),
            `storyforge-${row.artifactKey}-v${row.version}.json`, this.auth.signal, row.contentHash)
          return { state: 'completed', result: { buildId: row.buildId, artifactKey: row.artifactKey, version: row.version,
            candidateHash: review.artifact.hash, declaration: review.artifact.declaration, attachment } }
        }
      }
    }
    if (command.name === 'storyforge_avg_authoring_assembly_compile' || command.name === 'storyforge_avg_authoring_assembly_preview_read' ||
      command.name === 'storyforge_avg_authoring_assembly_preview_play') {
      const native = await import('./avg-assembly-preview')
      switch (command.name) {
        case 'storyforge_avg_authoring_assembly_compile': return native.compileMcpAvgAssembly(owner, this.auth, command.args)
        case 'storyforge_avg_authoring_assembly_preview_play':
          return { state: 'committed', result: await native.playMcpAvgAssemblyPreview(owner, this.auth, command.args, row.id) }
        case 'storyforge_avg_authoring_assembly_preview_read': {
          const { build } = await native.readMcpAvgAssemblyPreview(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([build.previewManifestJson], { type: 'application/json' }),
            'storyforge-avg-workbench-preview.json', this.auth.signal)
          return { state: 'completed', result: { buildId: build.id, previewHash: build.previewHash, packageHash: build.packageHash, attachment } }
        }
      }
    }
    if (command.name === 'storyforge_avg_player_action') {
      const { applyMcpAvgAction } = await import('./avg-player')
      return { state: 'committed', result: await applyMcpAvgAction(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_avg_player_history') {
      const { readMcpAvgHistory } = await import('./avg-player')
      const { entries, throughSequence, nextBeforeIndex } = await readMcpAvgHistory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(entries)], { type: 'application/json' }),
        `storyforge-avg-history-${command.args.sessionId}.json`, this.auth.signal)
      return { state: 'completed', result: { throughSequence, nextBeforeIndex, attachment } }
    }
    if (command.name === 'storyforge_avg_player_media_read') {
      const { readMcpAvgMedia } = await import('./avg-media')
      const { blob, asset, filename } = await readMcpAvgMedia(owner, this.auth, command.args)
      return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
        attachment: await this.attachments.add(blob, filename, this.auth.signal, asset.assetHash) } }
    }
    if (command.name === 'storyforge_avg_player_checkpoint_save' || command.name === 'storyforge_avg_player_fork' || command.name === 'storyforge_avg_player_save_delete') {
      const native = await import('./avg-save-data')
      switch (command.name) {
        case 'storyforge_avg_player_checkpoint_save': return { state: 'committed', result: await native.saveMcpAvgCheckpoint(owner, this.auth, command.args, row.id) }
        case 'storyforge_avg_player_fork': return { state: 'committed', result: await native.forkMcpAvgSave(owner, this.auth, command.args, row.id) }
        case 'storyforge_avg_player_save_delete': return { state: 'committed', result: await native.removeMcpAvgSave(owner, this.auth, command.args, row.id) }
      }
    }
    if (command.name === 'storyforge_chat_authoring_save') {
      const { saveMcpChatAuthoring } = await import('./chat-authoring')
      return { state: 'committed', result: await saveMcpChatAuthoring(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_authoring_world_select') {
      const { selectMcpChatWorld } = await import('./chat-authoring')
      const approvedPurpose = pending.chatAuthoring?.source?.purposeHash
      if (!approvedPurpose) throw mcpUnavailable()
      return { state: 'committed', result: await selectMcpChatWorld(owner, this.auth, command.args, row.id, approvedPurpose) }
    }
    if (command.name === 'storyforge_chat_authoring_source_review_confirm') {
      const { confirmMcpChatSourceReview } = await import('./chat-authoring')
      return { state: 'committed', result: await confirmMcpChatSourceReview(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_authoring_card_import') {
      const { importMcpChatCard } = await import('./chat-authoring')
      if (file?.kind !== 'chat-card') throw mcpUnavailable()
      return { state: 'committed', result: await importMcpChatCard(owner, this.auth, command.args, file, row.id) }
    }
    if (command.name === 'storyforge_chat_experience_import') {
      const { importMcpChatExperience } = await import('./chat-experience')
      if (file?.kind !== 'chat-experience' || file.digest !== row.nativeSourceSha256) throw mcpUnavailable()
      return { state: 'committed', result: await importMcpChatExperience(owner, this.auth, file, row.id) }
    }
    if (command.name === 'storyforge_chat_experience_export') {
      const { exportMcpChatExperience } = await import('./chat-experience')
      const { filename, blob, ...result } = await exportMcpChatExperience(owner, this.auth, command.args)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal)
      return { state: 'completed', result: { ...result, attachment } }
    }
    if (command.name === 'storyforge_chat_player_upgrade_copy') {
      const { copyMcpChatUpgrade } = await import('./chat-upgrade')
      const { sessionId, targetReleaseId, targetReleaseHash, planHash } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeChatReleaseUpgrade: { sessionId, targetReleaseId, targetReleaseHash, planHash } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await copyMcpChatUpgrade(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_open') {
      const { flushPendingEditsV1 } = await import('../authoring/pending-edit-coordinator')
      const { prepareMcpChatPlayerPath } = await import('./chat-player')
      await flushPendingEditsV1()
      const opened = await prepareMcpChatPlayerPath(await readAuthorizedWorkspace(this.auth), command.args)
      await this.navigateToNativeView(opened.path)
      return { state: 'completed', result: opened }
    }
    if (command.name === 'storyforge_chat_authoring_read' || command.name === 'storyforge_chat_authoring_world_choices' ||
      command.name === 'storyforge_chat_authoring_source_options' || command.name === 'storyforge_chat_authoring_source_review_read') {
      const native = await import('./chat-authoring')
      const disclosure = pending.chatAuthoring?.disclosure
      const result = command.name === 'storyforge_chat_authoring_read'
        ? { data: await native.discloseMcpChatAuthoring(owner, command.args), suffix: 'settings' }
        : disclosure ? { data: (await native.readMcpChatAuthoringDisclosure(owner, command.args, disclosure.kind, disclosure.hash)).data, suffix: disclosure.kind }
          : undefined
      if (!result) throw mcpUnavailable()
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(result.data)], { type: 'application/json' }),
        `storyforge-chat-authoring-${result.suffix}.json`, this.auth.signal)
      return { state: 'completed', result: { expectedRevision: command.args.expectedRevision, attachment } }
    }
    if (command.name === 'storyforge_chat_authoring_consult_generate' || command.name === 'storyforge_chat_authoring_consult_adopt' ||
      command.name === 'storyforge_chat_authoring_consult_end' || command.name === 'storyforge_chat_authoring_consult_recover') {
      const native = await import('./chat-consultation')
      const bindRun = async (nativeRunId: number) => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      }
      if (command.name === 'storyforge_chat_authoring_consult_generate') {
        const approvedContext = pending.chatConsultation?.contextHash
        if (!approvedContext) throw mcpUnavailable()
        return native.generateMcpChatConsultation(owner, this.auth, command.args, approvedContext, pending.model, bindRun)
      }
      if (command.name === 'storyforge_chat_authoring_consult_recover') return native.recoverMcpChatConsultation(owner, this.auth, command.args)
      await bindRun(command.args.runId)
      if (command.name === 'storyforge_chat_authoring_consult_end') return native.endMcpChatConsultation(owner, this.auth, command.args, row.id)
      return { state: 'committed', result: await native.adoptMcpChatConsultation(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_authoring_source_run_start' || command.name === 'storyforge_chat_authoring_source_run_read' ||
      command.name === 'storyforge_chat_authoring_source_run_control' || command.name === 'storyforge_chat_authoring_source_edit' ||
      command.name === 'storyforge_chat_authoring_source_state_read') {
      const native = await import('./chat-source-authoring')
      if (command.name === 'storyforge_chat_authoring_source_run_start') {
        const contextHash = pending.chatSourceContextHash
        if (!contextHash) throw mcpUnavailable()
        return native.startMcpChatSourceRun(owner, this.auth, command.args, contextHash, pending.model, async nativeRunId => {
          await assertWorkspaceCommitAuthority(this.auth)
          if (!await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })) throw mcpUnavailable()
        })
      }
      if (command.name === 'storyforge_chat_authoring_source_run_control') return native.controlMcpChatSourceRun(owner, this.auth, command.args, row.id)
      if (command.name === 'storyforge_chat_authoring_source_edit') return { state: 'committed', result: await native.editMcpChatSource(owner, this.auth, command.args, row.id) }
      if (command.name === 'storyforge_chat_authoring_source_state_read') {
        const read = await native.readMcpChatSourceState(owner, command.args)
        await readAuthorizedWorkspace(this.auth)
        const attachment = await this.attachments.add(new Blob([read.value], { type: 'application/json' }),
          `storyforge-chat-${read.kind}.json`, this.auth.signal, read.hash)
        return { state: 'completed', result: { kind: read.kind, revision: read.revision, attachment } }
      }
      const read = await native.readMcpChatSourceOutput(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([read.value], { type: read.mime }), read.filename, this.auth.signal,
        command.args.output === 'candidate' ? undefined : command.args.expectedHash)
      return { state: 'completed', result: { ...read.summary, output: command.args.output, attachment } }
    }
    if (command.name === 'storyforge_chat_authoring_consult_candidate_read' || command.name === 'storyforge_chat_authoring_consult_response_read' ||
      command.name === 'storyforge_chat_authoring_consult_legacy_read') {
      const native = await import('./chat-consultation')
      if (command.name === 'storyforge_chat_authoring_consult_response_read') {
        const { original } = await native.readMcpChatConsultationResponse(owner, command.args)
        await readAuthorizedWorkspace(this.auth)
        const { runId, responseHash } = command.args
        const attachment = await this.attachments.add(new Blob([original], { type: 'text/plain' }),
          `storyforge-chat-consultation-${runId}.txt`, this.auth.signal, responseHash)
        return { state: 'completed', result: { runId, responseHash, attachment } }
      }
      const { data, summary, filename } = command.name === 'storyforge_chat_authoring_consult_candidate_read'
        ? { data: (await native.readMcpChatConsultationCandidate(owner, command.args)).candidate,
          summary: { runId: command.args.runId, candidateHash: command.args.candidateHash }, filename: `storyforge-chat-consultation-${command.args.runId}.json` }
        : await native.readMcpChatConsultationLegacy(owner, command.args).then(history => ({
          data: history.turns, summary: { nextBeforeTurnId: history.nextBeforeTurnId }, filename: 'storyforge-chat-older-consultations.json',
        }))
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }), filename, this.auth.signal)
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_chat_author_situation_confirm' || command.name === 'storyforge_chat_author_media_confirm') {
      if (command.name === 'storyforge_chat_author_media_confirm' && !visualInspectionConfirmed) throw mcpUnavailable()
      const { confirmMcpChatBuildDecision } = await import('./chat-author-build')
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeProductionId: command.args.productionId } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await confirmMcpChatBuildDecision(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_author_build_asset_read' || command.name === 'storyforge_chat_author_media_review_asset') {
      const native = await import('./chat-author-build')
      const { original, asset, filename } = command.name === 'storyforge_chat_author_build_asset_read'
        ? await native.readMcpChatAuthorBuildAsset(owner, command.args) : await native.readMcpChatMediaGateAsset(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(original, filename, this.auth.signal, asset.blobContentHash)
      return { state: 'completed', result: { buildId: command.args.buildId, asset, attachment } }
    }
    if (command.name === 'storyforge_chat_author_build_read' || command.name === 'storyforge_chat_author_situation_read' || command.name === 'storyforge_chat_author_media_review') {
      const native = await import('./chat-author-build')
      const { data } = command.name === 'storyforge_chat_author_build_read' ? await native.readMcpChatAuthorBuild(owner, command.args)
        : command.name === 'storyforge_chat_author_situation_read' ? await native.readMcpChatOpeningGate(owner, command.args)
          : await native.readMcpChatMediaGate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }),
        `storyforge-chat-build-${command.args.buildId}-${command.name.slice('storyforge_chat_author_'.length)}.json`, this.auth.signal)
      return { state: 'completed', result: { buildId: command.args.buildId, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_read') {
      const { discloseMcpTownDraft } = await import('./town-authoring')
      const data = await discloseMcpTownDraft(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(data)], { type: 'application/json' }),
        `storyforge-town-authoring-${data.draftId}.json`, this.auth.signal)
      return { state: 'completed', result: { draftId: data.draftId, expectedRevision: data.expectedRevision, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_save') {
      const { saveMcpTownDraft } = await import('./town-authoring')
      return { state: 'committed', result: await saveMcpTownDraft(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_authoring_world_select') {
      const { selectMcpTownWorld } = await import('./town-authoring')
      const purposeHash = pending.townAuthoring?.source?.purposeHash
      if (!purposeHash) throw mcpUnavailable()
      return { state: 'committed', result: await selectMcpTownWorld(owner, this.auth, command.args, row.id, purposeHash) }
    }
    if (command.name === 'storyforge_town_authoring_sources') {
      const { readMcpTownSourceChoices } = await import('./town-authoring')
      const { current, catalog } = await readMcpTownSourceChoices(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(catalog)], { type: 'application/json' }),
        `storyforge-town-world-sources-${current.worldReleaseId}.json`, this.auth.signal)
      return { state: 'completed', result: { worldReleaseId: current.worldReleaseId, worldReleaseHash: current.worldReleaseHash, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_source_save') {
      const { saveMcpTownSourceSelection } = await import('./town-authoring')
      return { state: 'committed', result: await saveMcpTownSourceSelection(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_authoring_brief_preview') {
      const { previewMcpTownBrief } = await import('./town-authoring')
      const approvedBriefHash = pending.productBrief?.previewHash
      if (!approvedBriefHash) throw mcpUnavailable()
      const { current, brief, briefHash } = await previewMcpTownBrief(owner, { ...command.args, briefHash: approvedBriefHash })
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(brief)], { type: 'application/json' }),
        `storyforge-town-brief-${current.summary.draftId}.json`, this.auth.signal)
      return { state: 'completed', result: { briefHash, sourceWorldHash: current.worldReleaseHash, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_brief_prepare') {
      const { prepareMcpTownBrief } = await import('./town-authoring')
      return { state: 'committed', result: await prepareMcpTownBrief(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_authoring_consult_generate') {
      const { generateMcpTownConsult } = await import('./town-consultation')
      return generateMcpTownConsult(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_town_authoring_consult_candidate_read') {
      const { readMcpTownConsultCandidate } = await import('./town-consultation')
      const { candidate } = await readMcpTownConsultCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(candidate)], { type: 'application/json' }),
        `storyforge-town-consult-candidate-${command.args.runId}.json`, this.auth.signal)
      return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_consult_response_read') {
      const { readMcpTownConsultResponse } = await import('./town-consultation')
      const { original } = await readMcpTownConsultResponse(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([original], { type: 'text/plain' }),
        `storyforge-town-consult-response-${command.args.runId}.txt`, this.auth.signal, command.args.responseHash)
      return { state: 'completed', result: { runId: command.args.runId, responseHash: command.args.responseHash, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_consult_adopt') {
      const { adoptMcpTownConsult } = await import('./town-consultation')
      return { state: 'committed', result: await adoptMcpTownConsult(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_authoring_consult_end') {
      const { endMcpTownConsult } = await import('./town-consultation')
      return endMcpTownConsult(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_town_authoring_consult_history') {
      const { readMcpTownConsultHistory } = await import('./town-consultation')
      const { turns, nextBeforeTurnId } = await readMcpTownConsultHistory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(turns)], { type: 'application/json' }),
        'storyforge-town-authoring-history.json', this.auth.signal)
      return { state: 'completed', result: { nextBeforeTurnId, attachment } }
    }
    if (command.name === 'storyforge_town_authoring_consult_archive') {
      const { archiveMcpTownConsult } = await import('./town-consultation')
      return { state: 'committed', result: await archiveMcpTownConsult(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_author_build_read') {
      const { readMcpTownBuildPanel } = await import('./town-author-build')
      const { original } = await readMcpTownBuildPanel(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(original)], { type: 'application/json' }),
        `storyforge-town-build-${command.args.buildId}-${command.args.page}.json`, this.auth.signal)
      return { state: 'completed', result: { productionId: command.args.productionId, buildId: command.args.buildId, attachment } }
    }
    if (command.name === 'storyforge_town_author_build_asset') {
      const { readMcpTownBuildAsset } = await import('./town-author-build')
      const { original, filename } = await readMcpTownBuildAsset(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(original, filename, this.auth.signal, command.args.assetHash)
      return { state: 'completed', result: { buildId: command.args.buildId, assetKey: command.args.assetKey, assetHash: command.args.assetHash, attachment } }
    }
    if (command.name === 'storyforge_town_author_build_revise') {
      const { reviseMcpTownBuild } = await import('./town-author-build')
      return { state: 'committed', result: await reviseMcpTownBuild(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_player_action') {
      const { applyMcpTownAction } = await import('./town-player')
      return { state: 'committed', result: await applyMcpTownAction(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_adventure_player_action') {
      const { applyMcpAdventureAction } = await import('./adventure-player')
      return { state: 'committed', result: await applyMcpAdventureAction(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_adventure_player_history') {
      const { readMcpAdventureHistory } = await import('./adventure-player')
      const { entries, throughSequence, nextBeforeCommandId } = await readMcpAdventureHistory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(entries)], { type: 'application/json' }),
        `storyforge-adventure-journal-${command.args.sessionId}.json`, this.auth.signal)
      return { state: 'completed', result: { throughSequence, nextBeforeCommandId, attachment } }
    }
    if (command.name === 'storyforge_adventure_player_model_start' || command.name === 'storyforge_adventure_player_model_candidate_read' ||
      command.name === 'storyforge_adventure_player_model_response_read' || command.name === 'storyforge_adventure_player_model_decide' ||
      command.name === 'storyforge_adventure_player_model_cancel') {
      const native = await import('./adventure-model')
      switch (command.name) {
        case 'storyforge_adventure_player_model_start': return native.startMcpAdventureModel(owner, this.auth, command.args, pending.model, async nativeRunId => {
          const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
          if (!saved) throw mcpUnavailable()
        })
        case 'storyforge_adventure_player_model_decide': return native.decideMcpAdventureModel(owner, this.auth, command.args)
        case 'storyforge_adventure_player_model_cancel': return native.cancelMcpAdventureModel(owner, this.auth, command.args)
        case 'storyforge_adventure_player_model_candidate_read': {
          const { candidate } = await native.readMcpAdventureModelCandidate(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          return { state: 'completed', result: candidate }
        }
        case 'storyforge_adventure_player_model_response_read': {
          const { text } = await native.readMcpAdventureModelResponse(owner, command.args)
          await readAuthorizedWorkspace(this.auth)
          const attachment = await this.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
            `storyforge-adventure-model-${command.args.runId}.txt`, this.auth.signal)
          return { state: 'completed', result: { runId: command.args.runId, responseHash: command.args.responseHash, attachment } }
        }
      }
    }
    if (command.name === 'storyforge_adventure_player_checkpoint_save' || command.name === 'storyforge_adventure_player_checkpoint_repair' ||
      command.name === 'storyforge_adventure_player_fork' || command.name === 'storyforge_adventure_player_save_delete' ||
      command.name === 'storyforge_adventure_player_media_read') {
      const native = await import('./adventure-save-data')
      switch (command.name) {
        case 'storyforge_adventure_player_checkpoint_save': return { state: 'committed', result: await native.saveMcpAdventureCheckpoint(owner, this.auth, command.args, row.id) }
        case 'storyforge_adventure_player_checkpoint_repair': return { state: 'committed', result: await native.repairMcpAdventureCheckpoint(owner, this.auth, command.args, row.id) }
        case 'storyforge_adventure_player_fork': return { state: 'committed', result: await native.forkMcpAdventureSave(owner, this.auth, command.args, row.id) }
        case 'storyforge_adventure_player_save_delete': return { state: 'committed', result: await native.removeMcpAdventureSave(owner, this.auth, command.args, row.id) }
        case 'storyforge_adventure_player_media_read': {
          const { blob, asset, filename } = await native.readMcpAdventureMedia(owner, this.auth, command.args)
          return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
            attachment: await this.attachments.add(blob, filename, this.auth.signal, asset.assetHash) } }
        }
      }
    }
    if (command.name === 'storyforge_town_player_history') {
      const { summary, entry } = await (await import('./town-player')).readMcpTownHistory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(entry)], { type: 'application/json' })
      return { state: 'completed', result: { sessionId: summary.sessionId, nextBeforeDay: entry.nextBeforeDay,
        attachment: await this.attachments.add(blob, `storyforge-town-records-${summary.sessionId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_town_player_checkpoint_save') {
      const { saveMcpTownCheckpoint } = await import('./town-player')
      return { state: 'committed', result: await saveMcpTownCheckpoint(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_player_fork') {
      const { forkMcpTownSave } = await import('./town-player')
      return { state: 'committed', result: await forkMcpTownSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_player_save_delete') {
      const { removeMcpTownSave } = await import('./town-save-data')
      return { state: 'committed', result: await removeMcpTownSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_player_media_read') {
      const { blob, asset, filename } = await (await import('./town-save-data')).readMcpTownMedia(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: { sessionId: command.args.sessionId, assetKey: asset.assetKey, assetHash: asset.assetHash,
        attachment: await this.attachments.add(blob, filename, this.auth.signal, asset.assetHash) } }
    }
    if (command.name === 'storyforge_town_player_send') {
      const { sendMcpTownMessage } = await import('./town-conversation')
      return { state: 'committed', result: await sendMcpTownMessage(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_player_conversation_integrate') {
      const { integrateMcpTownMessage } = await import('./town-conversation')
      return { state: 'committed', result: await integrateMcpTownMessage(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_town_player_reply_generate') {
      const { generateMcpTownReply } = await import('./town-conversation')
      return generateMcpTownReply(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_town_player_reply_read') {
      const { artifact } = await (await import('./town-conversation')).readMcpTownReplyCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: artifact }
    }
    if (command.name === 'storyforge_town_player_reply_decide') {
      return (await import('./town-conversation')).decideMcpTownReply(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_town_player_reply_end') {
      return (await import('./town-conversation')).endMcpTownReply(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_town_player_director_generate') {
      const { generateMcpTownDirector } = await import('./town-director')
      return generateMcpTownDirector(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_town_player_director_candidate_read' || command.name === 'storyforge_town_player_director_response_read') {
      const native = await import('./town-director')
      const original = command.name === 'storyforge_town_player_director_response_read'
      const content = command.name === 'storyforge_town_player_director_response_read' ? (await native.readMcpTownDirectorResponse(owner, command.args)).original
        : JSON.stringify((await native.readMcpTownDirectorCandidate(owner, command.args)).candidate)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([content], { type: original ? 'text/plain;charset=utf-8' : 'application/json' })
      return { state: 'completed', result: { sessionId: command.args.sessionId, runId: command.args.runId,
        attachment: await this.attachments.add(blob, original ? 'storyforge-town-director-response.txt' : 'storyforge-town-director-candidate.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_town_player_director_decide') {
      return (await import('./town-director')).decideMcpTownDirector(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_town_player_director_end') {
      return (await import('./town-director')).endMcpTownDirector(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_chat_player_history') {
      const { view, messages, nextBeforeSequence } = await (await import('./chat-player')).readMcpChatHistory(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(messages)], { type: 'application/json' })
      return { state: 'completed', result: { ...view, nextBeforeSequence, count: messages.length,
        attachment: await this.attachments.add(blob, `storyforge-chat-history-${view.sessionId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_chat_player_send') {
      const { applyMcpChatSend } = await import('./chat-player')
      return { state: 'committed', result: await applyMcpChatSend(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_draft_read') {
      const { prepareMcpChatDraftRead } = await import('./chat-draft')
      const { projection } = await prepareMcpChatDraftRead(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
      return { state: 'completed', result: { sessionId: projection.sessionId, revision: projection.revision,
        attachment: await this.attachments.add(blob, `storyforge-chat-draft-${projection.sessionId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_chat_player_draft_save') {
      const { saveMcpChatDraft } = await import('./chat-draft')
      return { state: 'committed', result: await saveMcpChatDraft(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_draft_send') {
      const { sendMcpChatDraft } = await import('./chat-draft')
      return { state: 'committed', result: await sendMcpChatDraft(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_checkpoint_save') {
      const { saveMcpChatCheckpoint } = await import('./chat-player')
      return { state: 'committed', result: await saveMcpChatCheckpoint(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_fork') {
      const { forkMcpChatSave } = await import('./chat-player')
      return { state: 'committed', result: await forkMcpChatSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_reply_generate') {
      const { generateMcpChatReply } = await import('./chat-reply')
      return generateMcpChatReply(owner, this.auth, command.args, pending.model, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_chat_player_reply_read') {
      const { candidate } = await (await import('./chat-reply')).readMcpChatReplyCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([candidate.text], { type: 'text/plain;charset=utf-8' })
      return { state: 'completed', result: { runId: candidate.runId, candidateHash: candidate.candidateHash,
        participantKey: candidate.participantKey, audienceKeys: candidate.audienceKeys, replyToSequence: candidate.replyToSequence,
        attachment: await this.attachments.add(blob, `storyforge-chat-reply-${candidate.runId}.txt`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_chat_player_reply_decide') {
      const { applyMcpChatReplyDecision } = await import('./chat-reply')
      return applyMcpChatReplyDecision(owner, this.auth, command.args, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRunId, nativeChatReplyDecision: command.args.decision } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_chat_player_narrative_compare') {
      const { generateMcpChatNarrativeCompare } = await import('./chat-narrative')
      return generateMcpChatNarrativeCompare(owner, this.auth, command.args, row.id, pending.model, pending.chatReviewer, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_chat_player_narrative_read') {
      const { readMcpChatNarrativeOptions } = await import('./chat-narrative')
      const { candidate, projection } = await readMcpChatNarrativeOptions(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(projection.options)], { type: 'application/json' })
      return { state: 'completed', result: { runId: candidate.runId, candidateHash: candidate.candidateHash,
        attachment: await this.attachments.add(blob, `storyforge-chat-options-${candidate.runId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_chat_player_narrative_select') {
      const { chooseMcpChatNarrativeOption } = await import('./chat-narrative')
      return chooseMcpChatNarrativeOption(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_chat_player_narrative_resume_review') {
      const { resumeMcpChatNarrativeReview } = await import('./chat-narrative')
      return resumeMcpChatNarrativeReview(owner, this.auth, command.args, pending.model)
    }
    if (command.name === 'storyforge_chat_player_narrative_cancel') {
      const { cancelMcpChatNarrative } = await import('./chat-narrative')
      return cancelMcpChatNarrative(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_chat_player_records_read') {
      const { readMcpChatRecord } = await import('./chat-records')
      const { projection, view } = await readMcpChatRecord(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const kind = command.args.record.kind
      const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
      return { state: 'completed', result: { kind, sessionId: view.sessionId, baseSequence: view.baseSequence,
        attachment: await this.attachments.add(blob, `storyforge-chat-${kind}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_chat_player_memory_change') {
      const { changeMcpChatMemory } = await import('./chat-records')
      return { state: 'committed', result: await changeMcpChatMemory(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_memory_generate') {
      const { generateMcpChatMemory } = await import('./chat-memory-model')
      return generateMcpChatMemory(owner, this.auth, command.args, pending.model, pending.chatReviewer, async nativeRunId => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_chat_player_memory_candidate_read') {
      const { prepareMcpChatMemoryCandidate } = await import('./chat-memory-model')
      const { projection } = await prepareMcpChatMemoryCandidate(owner, command.args)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
      return { state: 'completed', result: { runId: command.args.runId, candidateHash: command.args.candidateHash,
        attachment: await this.attachments.add(blob, `storyforge-chat-memory-${command.args.runId}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_chat_player_memory_candidate_record') {
      const { recordMcpChatMemoryCandidate } = await import('./chat-memory-model')
      return recordMcpChatMemoryCandidate(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_chat_player_memory_review_resume') {
      const { resumeMcpChatMemoryReview } = await import('./chat-memory-model')
      return resumeMcpChatMemoryReview(owner, this.auth, command.args, pending.model)
    }
    if (command.name === 'storyforge_chat_player_memory_run_cancel') {
      const { cancelMcpChatMemoryRun } = await import('./chat-memory-model')
      return cancelMcpChatMemoryRun(owner, this.auth, command.args)
    }
    if (command.name === 'storyforge_chat_player_scene_change') {
      const { changeMcpChatScene } = await import('./chat-scenes')
      return { state: 'committed', result: await changeMcpChatScene(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_save_delete') {
      const { removeMcpChatSave } = await import('./chat-saves')
      return { state: 'committed', result: await removeMcpChatSave(owner, this.auth, command.args, row.id) }
    }
    if (command.name === 'storyforge_chat_player_media_read') {
      const { readMcpChatMedia } = await import('./chat-media')
      const { blob, filename, ...result } = await readMcpChatMedia(owner, this.auth, command.args)
      return { state: 'completed', result: { ...result,
        attachment: await this.attachments.add(blob, filename, this.auth.signal, result.assetHash) } }
    }
    if (command.name === 'storyforge_chat_player_media_generate') {
      const { generateMcpChatVisuals } = await import('./chat-visuals')
      const visuals = pending.chatPlayer?.visuals
      if (!visuals) throw mcpUnavailable()
      return generateMcpChatVisuals(owner, this.auth, command.args,
        { model: pending.chatVisualModel, expectedCount: (visuals.slots?.length ?? 0) + (visuals.recoverable ?? 0) }, async nativeChatVisualOperation => {
          const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeChatVisualOperation } })
          if (!saved) throw mcpUnavailable()
        })
    }
    if (command.name === 'storyforge_chat_player_media_auto') {
      const { changeMcpChatVisualAuto } = await import('./chat-visuals')
      return { state: 'committed', result: await changeMcpChatVisualAuto(owner, this.auth, command.args) }
    }
    if (command.name === 'storyforge_chat_player_voice_change') {
      const { changeMcpChatVoice } = await import('./chat-voice')
      return { state: 'committed', result: await changeMcpChatVoice(this.auth, command.args) }
    }
    if (command.name === 'storyforge_ttrpg_open_table_read' || command.name === 'storyforge_ttrpg_open_discussion_read') {
      const { readMcpTtrpgOpenTable, readMcpTtrpgOpenDiscussion } = await import('./ttrpg-open')
      const { review, projection } = command.name === 'storyforge_ttrpg_open_table_read'
        ? await readMcpTtrpgOpenTable(owner, command.args)
        : await readMcpTtrpgOpenDiscussion(owner, command.args)
      const approved = pending.ttrpgOpen
      if (!approved || review.name !== approved.name || review.title !== approved.title || review.count !== approved.count)
        throw new McpActionError('conflict', 'The selected tabletop seat or result changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(projection)], { type: 'application/json' })
      return { state: 'completed', result: { sessionId: command.args.sessionId, role: review.role, part: review.part,
        baseSequence: review.baseSequence, ...(review.part === 'discussion' && 'earlierCursor' in projection
          && { count: review.count, earlierCursor: projection.earlierCursor }),
        attachment: await this.attachments.add(blob, `storyforge-ttrpg-${review.part}-${review.role}.json`, this.auth.signal) } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_table_read') {
      const { prepareMcpScriptedTableRead } = await import('./ttrpg-scripted')
      const checked = await prepareMcpScriptedTableRead(owner, command.args)
      if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(checked.review)) {
        throw new McpActionError('conflict', 'The selected scripted tabletop view changed after author review.')
      }
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(checked.view)], { type: 'application/json' }),
        'storyforge-ttrpg-scripted-table.json', this.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, role: checked.review.role, baseSequence: checked.review.sequence, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_table_change') {
      const { executeMcpScriptedTableChange } = await import('./ttrpg-scripted')
      const { ttrpgScripted: review, ttrpgScriptedWitness: witness } = pending
      if (!review || !witness) throw mcpUnavailable()
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeRuntimeSessionId: command.args.sessionId, nativeTtrpgScripted: witness } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await executeMcpScriptedTableChange(owner, this.auth, command.args, row.id, review, witness) }
    }
    if (command.name === 'storyforge_ttrpg_scripted_character_options') {
      const { prepareMcpScriptedCharacterOptions } = await import('./ttrpg-scripted')
      const { review, build } = await prepareMcpScriptedCharacterOptions(owner, command.args)
      if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(review))
        throw new McpActionError('conflict', 'The selected scripted character changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(build)], { type: 'application/json' }),
        'storyforge-scripted-character-builder.json', this.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, actorKey: build.actorKey, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_media_list' || command.name === 'storyforge_ttrpg_scripted_media_read') {
      const native = await import('./ttrpg-scripted-media')
      const approved = pending.ttrpgScripted
      if (!approved) throw mcpUnavailable()
      if (command.name === 'storyforge_ttrpg_scripted_media_list') {
        const checked = await native.prepareMcpScriptedMediaList(owner, command.args)
        if (canonicalStringify(checked.review) !== canonicalStringify(approved))
          throw new McpActionError('conflict', 'The selected tabletop media listing changed after author review.')
        await readAuthorizedWorkspace(this.auth)
        const attachment = await this.attachments.add(new Blob([JSON.stringify(checked.listing)], { type: 'application/json' }),
          'storyforge-scripted-tabletop-media.json', this.auth.signal)
        return { state: 'completed', result: { sessionId: command.args.sessionId, baseSequence: command.args.baseSequence, attachment } }
      }
      const { blob, filename, asset } = await native.readMcpScriptedMedia(owner, this.auth, command.args, approved)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal)
      if (attachment.sha256 !== asset.contentHash) {
        this.attachments.release(attachment.id)
        throw new McpActionError('conflict', 'The original tabletop image content hash changed.')
      }
      return { state: 'completed', result: { sessionId: command.args.sessionId, asset, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_media_change') {
      const { executeMcpScriptedMediaChange } = await import('./ttrpg-scripted-media')
      const approved = pending.ttrpgScripted
      if (!approved) throw mcpUnavailable()
      return executeMcpScriptedMediaChange(owner, this.auth, command.args, row.id, approved, async nativeScriptedMedia => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRuntimeSessionId: command.args.sessionId, nativeScriptedMedia } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_ttrpg_scripted_kp_generate' || command.name === 'storyforge_ttrpg_scripted_kp_decide') {
      const { executeMcpScriptedKpStart, executeMcpScriptedKpDecision } = await import('./ttrpg-scripted-kp')
      const review = pending.ttrpgScripted
      if (!review) throw mcpUnavailable()
      const { sessionId, seat } = command.args
      const nativeScriptedKp = command.name === 'storyforge_ttrpg_scripted_kp_decide'
        ? { seat, decision: command.args.decision, candidateHash: command.args.candidateHash } : { seat }
      const bind = async (nativeRunId: number) => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRuntimeSessionId: sessionId, nativeRunId, nativeScriptedKp } })
        if (!saved) throw mcpUnavailable()
      }
      if (command.name === 'storyforge_ttrpg_scripted_kp_generate') {
        return executeMcpScriptedKpStart(owner, this.auth, command.args, review, pending.model, bind)
      }
      await bind(command.args.runId)
      return executeMcpScriptedKpDecision(owner, this.auth, command.args, review)
    }
    if (command.name === 'storyforge_ttrpg_scripted_kp_read') {
      const { prepareMcpScriptedKpRead } = await import('./ttrpg-scripted-kp')
      const checked = await prepareMcpScriptedKpRead(owner, command.args)
      if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(checked.review))
        throw new McpActionError('conflict', 'The selected scripted narration evidence changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([checked.content], { type: checked.mime }), checked.file, this.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, runId: command.args.runId, artifact: command.args.artifact, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_decision_generate' || command.name === 'storyforge_ttrpg_scripted_decision_decide') {
      const native = await import('./ttrpg-scripted-decision')
      const review = pending.ttrpgScripted
      if (!review) throw mcpUnavailable()
      const bind = async (nativeRunId: number, nativeScriptedDecision: import('./ttrpg-scripted-decision').ScriptedDecisionWitness) => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRuntimeSessionId: nativeScriptedDecision.sessionId, nativeRunId, nativeScriptedDecision } })
        if (!saved) throw mcpUnavailable()
      }
      return command.name === 'storyforge_ttrpg_scripted_decision_generate'
        ? native.executeMcpScriptedDecisionStart(owner, this.auth, command.args, row.id, review, pending.model, bind)
        : native.executeMcpScriptedDecisionChoice(owner, this.auth, command.args, review, bind)
    }
    if (command.name === 'storyforge_ttrpg_scripted_decision_read') {
      const { prepareMcpScriptedDecisionRead } = await import('./ttrpg-scripted-decision')
      const checked = await prepareMcpScriptedDecisionRead(owner, this.auth, command.args)
      if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(checked.review))
        throw new McpActionError('conflict', 'The selected scripted decision evidence changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([checked.content], { type: checked.mime }), checked.file, this.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, startOperationId: command.args.startOperationId,
        artifact: command.args.artifact, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_continuation_preview') {
      const { prepareMcpScriptedContinuation } = await import('./ttrpg-scripted-continuation')
      const { review, plan, target } = await prepareMcpScriptedContinuation(owner, command.args)
      if (!pending.ttrpgScripted || canonicalStringify(pending.ttrpgScripted) !== canonicalStringify(review))
        throw new McpActionError('conflict', 'The scripted continuation plan changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([JSON.stringify(plan)], { type: 'application/json' }),
        'storyforge-scripted-continuation-plan.json', this.auth.signal)
      return { state: 'completed', result: { sessionId: command.args.sessionId, target, planHash: plan.planHash, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_scripted_continuation_create') {
      const { executeMcpScriptedContinuation } = await import('./ttrpg-scripted-continuation')
      if (!pending.ttrpgScripted) throw mcpUnavailable()
      const result = await executeMcpScriptedContinuation(owner, this.auth, command.args, pending.ttrpgScripted, async nativeScriptedContinuation => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeRuntimeSessionId: command.args.sessionId, nativeScriptedContinuation } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_discussion_send') {
      const { sendMcpTtrpgOpenMessage } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await sendMcpTtrpgOpenMessage(owner, this.auth, command.args, row.id, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_manual_catalog') {
      const { review, catalog } = await (await import('./ttrpg-open')).readMcpTtrpgManualCatalog(owner, command.args)
      const approved = pending.ttrpgOpen
      if (!approved || review.name !== approved.name || review.count !== approved.count)
        throw new McpActionError('conflict', 'The selected player’s native action catalog changed.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(catalog)], { type: 'application/json' })
      return { state: 'completed', result: { sessionId: command.args.sessionId, actorKey: catalog.actorKey, basisHash: catalog.basisHash,
        canPropose: catalog.canPropose, attachment: await this.attachments.add(blob, 'storyforge-ttrpg-manual-actions.json', this.auth.signal) } }
    }
    if (command.name === 'storyforge_ttrpg_open_manual_propose') {
      const { proposeMcpTtrpgManualAction } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey: command.args.viewerKey } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await proposeMcpTtrpgManualAction(owner, this.auth, command.args, row.id, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_manual_resume') {
      const { resumeMcpTtrpgManualAction } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey, epochKey, baseSequence } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgManualResume: { epochKey, baseSequence } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await resumeMcpTtrpgManualAction(owner, this.auth, command.args, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_risk_decide') {
      const { decideMcpTtrpgRisk } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey, operationKey, actorKey, riskHash, decision } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgRisk: { operationKey, actorKey, riskHash, decision } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await decideMcpTtrpgRisk(owner, this.auth, command.args, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_private_choice_preview') {
      const { previewMcpTtrpgPrivateChoice } = await import('./ttrpg-open')
      const { review, projection } = await previewMcpTtrpgPrivateChoice(owner, command.args)
      if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
        throw new McpActionError('conflict', 'The reviewed tabletop disclosure changed.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result: projection }
    }
    if (command.name === 'storyforge_ttrpg_open_private_choice_disclose' || command.name === 'storyforge_ttrpg_open_consequence_choose') {
      const { mcpTtrpgChoiceProof, saveMcpTtrpgChoice } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgChoice: mcpTtrpgChoiceProof(command.args) } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpTtrpgChoice(owner, this.auth, command.args, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_effect_review') {
      const { previewMcpTtrpgEffect } = await import('./ttrpg-open')
      const { review, result } = await previewMcpTtrpgEffect(owner, command.args)
      if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
        throw new McpActionError('conflict', 'The reviewed tabletop effect changed.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_effect_propose' || command.name === 'storyforge_ttrpg_open_effect_decide') {
      const { mcpTtrpgEffectProof, saveMcpTtrpgEffect } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      const role = command.name === 'storyforge_ttrpg_open_effect_propose' ? command.args.role : 'player'
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgEffect: mcpTtrpgEffectProof(command.args) } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await saveMcpTtrpgEffect(owner, this.auth, command.args, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_settle') {
      const { settleMcpTtrpgOpenAction } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey, operationKey, frozenPlanHash, baseSequence } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgSettlement: { operationKey, frozenPlanHash, baseSequence } } })
      if (!saved) throw mcpUnavailable()
      const result = await settleMcpTtrpgOpenAction(owner, this.auth, command.args, pending.ttrpgOpen)
      return { state: result.advanced ? 'committed' : 'completed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_host_narrate') {
      const { narrateMcpTtrpgOpenAction } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey, operationKey, frozenPlanHash, baseSequence } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'host', viewerKey }, nativeTtrpgSettlement: { operationKey, frozenPlanHash, baseSequence } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await narrateMcpTtrpgOpenAction(owner, this.auth, command.args, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_kp_generate' || command.name === 'storyforge_ttrpg_open_kp_adopt') {
      const { generateMcpTtrpgKp, adoptMcpTtrpgKp } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      const bind = async (nativeTtrpgKp: import('./ttrpg-open').McpTtrpgKpOperation) => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgKp } })
        if (!saved) throw mcpUnavailable()
      }
      return command.name === 'storyforge_ttrpg_open_kp_generate'
        ? generateMcpTtrpgKp(owner, this.auth, command.args, pending.ttrpgOpen, pending.model, bind)
        : adoptMcpTtrpgKp(owner, this.auth, command.args, pending.ttrpgOpen, bind)
    }
    if (command.name === 'storyforge_ttrpg_open_kp_response_read') {
      const { readMcpTtrpgKpOriginal } = await import('./ttrpg-open')
      const { report, review, text } = await readMcpTtrpgKpOriginal(owner, command.args)
      if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
        throw new McpActionError('conflict', 'The selected tabletop response changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([text], { type: 'text/plain' })
      return { state: 'completed', result: { ...report,
        attachment: await this.attachments.add(blob, `storyforge-tabletop-kp-${report.runId}.txt`, this.auth.signal, report.rawResponseHash) } }
    }
    if (command.name === 'storyforge_ttrpg_open_hosting_change') {
      const { changeMcpTtrpgHosting } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey, epochKey, baseSequence, change } = command.args
      const nativeTtrpgHosting = { kind: change.kind, epochKey, baseSequence,
        ...(change.kind !== 'delegate' && { delegationSequence: change.delegationSequence }) }
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgHosting } })
      if (!saved) throw mcpUnavailable()
      return changeMcpTtrpgHosting(owner, this.auth, command.args, pending.ttrpgOpen, pending.ttrpgHostingModels, row.id)
    }
    if (command.name === 'storyforge_ttrpg_open_continuation_options') {
      const { readMcpTtrpgContinuationOptions } = await import('./ttrpg-open')
      const { result, review } = await readMcpTtrpgContinuationOptions(owner, command.args)
      if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
        throw new McpActionError('conflict', 'The native tabletop continuation options changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_continuation_start') {
      const { startMcpTtrpgContinuation } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey } = command.args
      const result = await startMcpTtrpgContinuation(owner, this.auth, command.args, pending.ttrpgOpen, async nativeTtrpgContinuation => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgContinuation } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_stage_options') {
      const { readMcpTtrpgStageOptions } = await import('./ttrpg-open')
      const { result, review } = await readMcpTtrpgStageOptions(owner, command.args)
      if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
        throw new McpActionError('conflict', 'The native tabletop stage changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_stage_change') {
      const { changeMcpTtrpgStage } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey } = command.args
      const result = await changeMcpTtrpgStage(owner, this.auth, command.args, pending.ttrpgOpen, async nativeTtrpgStage => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgStage } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_intent_generate') {
      const { generateMcpTtrpgIntent } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      return generateMcpTtrpgIntent(owner, this.auth, command.args, pending.ttrpgOpen, pending.model, row.id, async nativeTtrpgIntentOrigin => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentOrigin } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_ttrpg_open_intent_review') {
      const { readMcpTtrpgIntentReview } = await import('./ttrpg-open')
      const { result, review } = await readMcpTtrpgIntentReview(owner, command.args)
      if (!pending.ttrpgOpen || canonicalStringify(review) !== canonicalStringify(pending.ttrpgOpen))
        throw new McpActionError('conflict', 'The original tabletop action routing changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      return { state: 'completed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_intent_adopt') {
      const { adoptMcpTtrpgIntent } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      return adoptMcpTtrpgIntent(owner, this.auth, command.args, pending.ttrpgOpen, async nativeTtrpgIntentAdoption => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentAdoption } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_ttrpg_open_intent_reject') {
      const { rejectMcpTtrpgIntent } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      return rejectMcpTtrpgIntent(owner, this.auth, command.args, pending.ttrpgOpen, async nativeTtrpgIntentRejection => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentRejection } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_ttrpg_open_model_cancel') {
      const { cancelMcpTtrpgModelRequest } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      return cancelMcpTtrpgModelRequest(owner, this.auth, command.args, pending.ttrpgOpen, async nativeTtrpgModelCancellation => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgModelCancellation } })
        if (!saved) throw mcpUnavailable()
      })
    }
    if (command.name === 'storyforge_ttrpg_open_intent_clarify') {
      const { clarifyMcpTtrpgIntent } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { viewerKey } = command.args
      const result = await clarifyMcpTtrpgIntent(owner, this.auth, command.args, pending.ttrpgOpen, async nativeTtrpgIntentClarification => {
        const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
          patch: { nativeTtrpgViewer: { role: 'player', viewerKey }, nativeTtrpgIntentClarification } })
        if (!saved) throw mcpUnavailable()
      })
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_ttrpg_open_finish_turn') {
      const { finishMcpTtrpgTurn } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey, epochKey } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgEpochKey: epochKey } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await finishMcpTtrpgTurn(owner, this.auth, command.args, row.id, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_safety_change') {
      const { changeMcpTtrpgSafety } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await changeMcpTtrpgSafety(owner, this.auth, command.args, row.id, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_seat_claim') {
      const { claimMcpTtrpgSeat } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey } } })
      if (!saved) throw mcpUnavailable()
      return { state: 'committed', result: await claimMcpTtrpgSeat(owner, this.auth, command.args, row.id, pending.ttrpgOpen) }
    }
    if (command.name === 'storyforge_ttrpg_open_start') {
      const { startMcpTtrpgTable } = await import('./ttrpg-open')
      if (!pending.ttrpgOpen) throw mcpUnavailable()
      const { role, viewerKey, baseSequence } = command.args
      const saved = await updateMcpReceipt({ id: row.id, scopeKey: row.scopeKey, expectedState: 'running',
        patch: { nativeTtrpgViewer: { role, viewerKey }, nativeTtrpgStartBaseSequence: baseSequence } })
      if (!saved) throw mcpUnavailable()
      return startMcpTtrpgTable(owner, this.auth, command.args, row.id, pending.ttrpgOpen)
    }
    if (command.name === 'storyforge_ttrpg_open_checkpoint_save' || command.name === 'storyforge_ttrpg_open_fork') {
      const { saveMcpTtrpgCheckpoint, forkMcpTtrpgSave } = await import('./ttrpg-saves')
      if (!pending.ttrpgSave) throw mcpUnavailable()
      const result = command.name === 'storyforge_ttrpg_open_checkpoint_save'
        ? await saveMcpTtrpgCheckpoint(owner, this.auth, command.args, row.id, pending.ttrpgSave)
        : await forkMcpTtrpgSave(owner, this.auth, command.args, row.id, pending.ttrpgSave)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_product_production_control') {
      const { controlMcpProduction } = await import('./production')
      return controlMcpProduction(this.auth, owner, row.id, command.args)
    }
    if (command.name === 'storyforge_product_production_resolve_blocker') {
      const { resolveMcpProductionBlocker } = await import('./production-blocker')
      if (!pending.productBlocker) throw mcpUnavailable()
      return resolveMcpProductionBlocker(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_product_production_resume') {
      if (!pending.productResume) throw mcpUnavailable()
      const { resumeMcpProduction } = await import('./production-pause')
      return resumeMcpProduction(owner, this.auth, command.args, row.id)
    }
    if (command.name === 'storyforge_product_production_task_evidence_read') {
      const { readMcpProductionTaskEvidence } = await import('./production-evidence')
      const { blob, filename, review } = await readMcpProductionTaskEvidence(owner, command.args, this.auth.signal)
      if (!pending.productTaskEvidence || canonicalStringify(review) !== canonicalStringify(pending.productTaskEvidence))
        throw new McpActionError('conflict', 'The native task evidence changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, review.contentHash)
      return { state: 'completed', result: { ...review, attachment } }
    }
    if (command.name === 'storyforge_product_production_quality_read') {
      const { readMcpProductionQualityReceipt } = await import('./production-quality')
      const { blob, filename, review } = await readMcpProductionQualityReceipt(owner, command.args, this.auth.signal)
      if (!pending.productQuality || canonicalStringify(review) !== canonicalStringify(pending.productQuality)) {
        throw new McpActionError('conflict', 'The native quality receipt changed after author review.')
      }
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(blob, filename, this.auth.signal, review.contentHash)
      return { state: 'completed', result: { ...review, attachment } }
    }
    if (command.name === 'storyforge_product_production_playtest_confirm') {
      if (!pending.productPlaytest || !pending.productPlaytestAttestation) throw mcpUnavailable()
      const { confirmMcpProductionPlaytest } = await import('./production-quality')
      const result = await confirmMcpProductionPlaytest(owner, this.auth, command.args,
        pending.productPlaytest, pending.productPlaytestAttestation, row.id)
      return { state: 'committed', result }
    }
    if (command.name === 'storyforge_product_production_performance_start') {
      if (!pending.productPerformance) throw mcpUnavailable()
      return this.withProductPerformanceLab(owner, command.args, pending.productPerformance, row.id)
    }
    if (command.name === 'storyforge_product_production_media_verify') {
      if (!pending.productMedia) throw mcpUnavailable()
      return this.withProductMediaScan(owner, command.args, pending.productMedia, row.id)
    }
    if (command.name === 'storyforge_ttrpg_production_original_retain' || command.name === 'storyforge_ttrpg_production_original_book'
      || command.name === 'storyforge_ttrpg_production_original_read') {
      if (!pending.ttrpgProductionOriginal) throw mcpUnavailable()
      const original = await import('./ttrpg-production-original')
      if (command.name === 'storyforge_ttrpg_production_original_retain') return original.retainMcpTtrpgOriginal(owner, this.auth, command.args, row.id)
      if (command.name === 'storyforge_ttrpg_production_original_book')
        return original.bookMcpTtrpgOriginal(owner, this.auth, command.args, row.id, pending.ttrpgProductionOriginal)
      const content = await original.readMcpTtrpgOriginal(owner, command.args)
      if (canonicalStringify(content.review) !== canonicalStringify(pending.ttrpgProductionOriginal))
        throw new McpActionError('conflict', 'The selected tabletop response changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const draft = command.args.view === 'author-draft'
      const blob = new Blob([content.text], { type: draft ? 'application/json' : 'text/plain;charset=utf-8' })
      const attachment = await this.attachments.add(blob, 'storyforge-tabletop-original-' + content.summary.originalRunId + (draft ? '.json' : '.txt'),
        this.auth.signal, draft ? undefined : content.summary.rawResponseHash)
      return { state: 'completed', result: { ...content.summary, view: command.args.view, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_production_original_query') {
      if (!pending.ttrpgProductionOriginal) throw mcpUnavailable()
      const { queryMcpTtrpgOriginal } = await import('./ttrpg-production-original')
      const original = await queryMcpTtrpgOriginal(owner, this.auth, command.args, pending.ttrpgProductionOriginal)
      if (original.status === 'unbound') return { state: 'completed', result: original }
      const { text, ...summary } = original
      const attachment = text ? await this.attachments.add(new Blob([text], { type: 'text/plain;charset=utf-8' }),
        `storyforge-tabletop-local-${command.args.runId}.txt`, this.auth.signal) : null
      return { state: 'completed', result: { ...summary, attachment } }
    }
    if (command.name === 'storyforge_ttrpg_production_revision_source' || command.name === 'storyforge_ttrpg_production_revision_apply') {
      if (!pending.ttrpgProductionRevision) throw mcpUnavailable()
      const revision = await import('./ttrpg-production-revision')
      if (command.name === 'storyforge_ttrpg_production_revision_apply') return revision.applyMcpTtrpgRevision(owner, this.auth, command.args, row.id)
      const source = await revision.readMcpTtrpgRevisionSource(owner, command.args)
      if (canonicalStringify({ kind: 'source', ...source.summary }) !== canonicalStringify(pending.ttrpgProductionRevision))
        throw new McpActionError('conflict', 'The selected tabletop source changed after author review.')
      await readAuthorizedWorkspace(this.auth)
      const attachment = await this.attachments.add(new Blob([source.authorDraftJson], { type: 'application/json' }),
        `storyforge-${source.summary.artifactKey}-${source.summary.version}.json`, this.auth.signal)
      return { state: 'completed', result: { ...source.summary, attachment } }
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
    if (command.name === 'storyforge_project_export_backup') {
      const { exportProjectJSON } = await import('../export/json-export')
      const data = await exportProjectJSON(owner.scope.projectId)
      assertMcpAuthorization(this.auth)
      return { state: 'completed', result: {
        attachment: await this.attachments.add(createProjectJSONBlob(data), owner.project.workspaceUid + '.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_project_export_workspace_package') {
      const { exportWorkspacePackageFromProjectV1 } = await import('../memory/workspace-projection')
      const pkg = await exportWorkspacePackageFromProjectV1(owner.scope.projectId)
      await readAuthorizedWorkspace(this.auth)
      const blob = new Blob([JSON.stringify(pkg, null, 2)], { type: 'application/json' })
      return { state: 'completed', result: {
        packageHash: pkg.packageHash, files: pkg.files.length,
        attachment: await this.attachments.add(blob, owner.project.workspaceUid + '.storyforge.json', this.auth.signal),
      } }
    }
    if (command.name === 'storyforge_world_map_atlas_png' || command.name === 'storyforge_world_map_basemap_export') {
      const { exportMcpAtlas } = await import('./atlas')
      const { blob, filename, ...readback } = await exportMcpAtlas(owner, this.auth, command.name === 'storyforge_world_map_atlas_png'
        ? { format: 'png', input: command.args } : { format: 'basemap-json', input: command.args })
      return { state: 'completed', result: {
        ...readback, attachment: await this.attachments.add(blob, filename, this.auth.signal),
      } }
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
      const assertModelConfirmed = async () => {
        await assertMcpModelUnchanged(pending.model)
        await assertWorkspaceCommitAuthority(this.auth)
      }
      await assertModelConfirmed()
      const generated = await run.generateWorldMapConfigCandidateV1({
        ...target, atlasDraft: command.args.mode === 'atlas', aiConfig: useAIConfigStore.getState().config,
        onDurableBoundary: async (boundary, snapshot) => {
          if (boundary !== 'model.requested') return
          await updateMcpReceipt({
            id: row.id, scopeKey: row.scopeKey, expectedState: 'running', patch: { nativeRunId: snapshot.run.id },
          })
          await assertModelConfirmed()
        },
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
