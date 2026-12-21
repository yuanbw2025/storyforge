import type { ProjectCopyFragment } from '../../../i18n/project-copy-value'
import type { McpToolArguments } from '../../../../scripts/storyforge-mcp/catalog.mjs'
import type { McpAccountReview } from '../account'
import type { McpClientUpdateReview } from '../client-update'
import type { McpLibraryOpenReview } from '../library'
import type { McpCandidateDraftSaveReview, prepareMcpCandidateDraftSave } from '../candidate-draft-save'
import type { PreparedMcpLiveChapterEditor } from '../live-chapter-editor'
import type { TextOpenWorldCreatorBriefAcknowledgementsV1 } from '../../open-world/creator-brief'
import type { TextOpenWorldCreatorPreflightAcknowledgementV1 } from '../../open-world/creator-production-preflight'
import type { TextOpenWorldCreatorPublicationAcknowledgementV1 } from '../../open-world/creator-release'
import type { TextOpenWorldExperienceFeedbackDraftV1 } from '../../open-world/experience-feedback-form'
import type { McpCreatorQualityChecks } from '../open-world-creator-quality-checks'
import type { McpProductPlaytestAttestation } from '../production-playtest-attestation'
import type { WorldPackageManifest } from '../../types/world-sharing'
import type { describeMcpTextChanges } from '../author-text'
import type { previewMcpAppearance, previewMcpMemoryPreference } from '../appearance'
import type { McpModelSettingsReview } from '../model-settings'
import type { McpUsageClearReview } from '../usage-clear'
import type { PreparedMcpDeviceCloudBackupControl } from '../device-cloud-backup'
import type { PreparedMcpCommunitySubmission, PreparedMcpCommunityAction } from '../community-works'
import type { McpCreatorReview } from '../community-creator'
import type { McpLfgChangeReview, McpLfgRoomReview } from '../community-recruitment'
import type { McpOnlineSetupReview, McpOnlineCommandReview, McpOnlineConnectionReview, McpOnlineManagementReview } from '../online-room'
import type { McpFeedbackActionReview, McpFeedbackReportReview } from '../feedback'
import type { FeedbackImage } from '../../feedback/attachments'
import type { McpPromptAssetReview } from '../prompt-assets'
import type { McpPromptWorkflowReview } from '../prompt-workflows'
import type { McpStyleReview } from '../style-learning'
import type { McpStyleProfileReview } from '../style-profile'
import type { McpReferenceAnalysisReview, McpReferenceSourceReview, PreparedMcpReferenceSource } from '../reference-analysis'
import type { McpStyleCalibrationReview } from '../style-calibration'
import type { PreparedMcpAtlasPaint } from '../atlas-paint'
import type { PreparedMcpAtlasReference } from '../atlas-reference'
import type { PreparedMcpBackup } from '../backup'
import type { PreparedMcpBackupFolder } from '../backup-folder'
import type { PreparedMcpDocument, PreparedMcpDocumentOriginalRestore } from '../document-import'
import type { captureMcpModel } from '../model'
import type { PreparedMcpOriginal } from '../original-import'
import type { ImportedAdaptationReview, PreparedMcpImportedAdaptationFile } from '../imported-adaptation'
import type { OutlineReview } from '../outline'
import type { DetailedSceneReview } from '../scene-outline'
import type { PreparedMcpWorldPackage } from '../world-sharing'
import type { PreparedMcpWorkspacePackage } from '../workspace-package'
import type { prepareMcpWorldviewGeneration } from '../worldview'
import type { McpReceipt } from '../receipts'
import type { PreparedMcpComicMedia } from '../comic-media'
import type { PreparedMcpMotionMedia } from '../motion-media'
import type { PreparedMcpMotionNovel } from '../motion-create'
import type { CultivationProgressConsent } from '../cultivation-progress'
import type { ImpactHandoffConsent } from '../impact-handoff'
import type { TownPlayerConsent } from '../town-player'
import type { AdventurePlayerConsent } from '../adventure-player'
import type { AdventureAuthorReviewConsent, PreparedMcpAdventureMediaReplacement } from '../adventure-author-review'
import type { AdventureContentRevisionConsent, PreparedMcpAdventureContentRevision } from '../adventure-content-revision'
import type { AdventureVisualConsent } from '../adventure-visual-review'
import type { McpAvgAudioObservation } from '../avg-media-stage'
import type { PreparedMcpAdventurePackage, prepareMcpAdventurePackageExport, previewMcpAdventurePackageRemoval } from '../adventure-package'
import type { TownAuthoringConsent } from '../town-authoring'
import type { ChatAuthoringConsent, PreparedMcpChatCard } from '../chat-authoring'
import type { ChatConsultationConsent } from '../chat-consultation'
import type { ChatBuildConsent } from '../chat-author-build'
import type { ChatExperienceExportConsent, PreparedMcpChatExperience } from '../chat-experience'
import type { ChatUpgradeConsent } from '../chat-upgrade'
import type { AvgAuthoringConsent } from '../avg-authoring'
import type { PreparedMcpAvgAuthorMedia } from '../avg-authoring-media'
import type { TownBuildConsent } from '../town-author-build'
import type { McpCreatorMediaAcknowledgement, PreparedMcpCreatorMedia } from '../open-world-creator-media'
import type { PreparedMcpWorkCover } from '../work-cover'
import type { McpCoverImageReview } from '../work-cover-image'
import type { McpShortNovelExpansionReview } from '../short-novel-expansion'
import type { McpWorkspaceDeletionReview } from '../workspace-deletion'
import type { McpWorldWorkSelectionReview } from '../world-works'
import type { McpWorkshopReview, PreparedMcpWorkshopPackage } from '../workshop'
import type { McpExtensionChangePreparation } from '../workshop-scope'
import type { McpExtensionAiPreparation } from '../workshop-ai'
import type { McpExtensionPublicationPreview, McpExtensionPublicationRead } from '../workshop-publication'
import type { McpExtensionRecordPreparation } from '../workshop-records'
import type { McpExtensionToolPreparation } from '../workshop-tools'
import type { McpWorkshopWorkflowPreparation } from '../workshop-workflows'
import type { McpLongformDraftPreparation } from '../longform-draft'
import type { McpLongformBookPreparation } from '../longform-book'
import type { McpLongformConversationPreparation } from '../longform-conversation'
import type { McpLongformCandidatePreparation } from '../longform-candidates'
import type { McpFolderRestoreOrigin, PreparedMcpFolderRestore } from '../folder-restore'
import type { ReviewedMcpFolderChapterDeletion } from '../folder-chapter-deletion'
import type { McpOutlineBatchReview, OutlineBatchChangeReview, OutlineBatchRecovery, OutlineBatchStartReview } from '../outline-batch'
import type { McpOutlineGenerationReview, OutlineGenerationStartReview } from '../outline-generation'
import type { McpSceneOutlineBatchReview } from '../scene-outline-batch'
import type { McpChunkedOutlineReview } from '../outline-chunked'
import type { McpChapterOpeningIntent, McpChapterOpeningReview } from '../chapter-opening'
import type { McpSelectionEditReview } from '../selection-edit'
import type { RequestedCommand } from './commands'

export type PreparedImport = PreparedMcpBackup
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
    | PreparedMcpAdventurePackage
    | PreparedMcpAvgAuthorMedia
    | PreparedMcpCreatorMedia
    | PreparedMcpChatCard
    | PreparedMcpChatExperience
    | PreparedMcpAdventureContentRevision
    | PreparedMcpAdventureMediaReplacement
type AdventurePackageConsent = Awaited<ReturnType<typeof prepareMcpAdventurePackageExport>>['review']
  | Awaited<ReturnType<typeof previewMcpAdventurePackageRemoval>>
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
// Only the local approval view consumes these fields. Original author strings
// are never interpreted as translation keys or classified by their content.
type ConsentText = string | ProjectCopyFragment
type AuthorTextFieldConsent = { label: ConsentText; value?: ConsentText; proposed?: ConsentText; remove?: true; currentView?: true }
type EntityRenameConsent = {
  target: McpToolArguments['storyforge_work_entity_rename_preview']['entity']
  workTitle: string
  oldName: string
  newName: string
  snapshotId?: number
  impact?: Pick<import('../../editor/entity-rename').EntityRenamePreview,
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
  manuscript?: Awaited<ReturnType<typeof import('../manuscript-replace').describeMcpManuscriptReplaceTarget>>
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
  revisionBaseHash?: string
  avgBuild?: { buildId: number; expectedBuildRevision: number; planHash: string }
  publicProviders?: { image: { model: string; destination: string | null } | null; relay: string | null;
    voice?: { model: string; destination: string } | null; music?: { model: string; destination: string } | null }
}
type ProductPublishConsent = { buildNumber: number; releaseVersion: number; packageHash: string; adoptionIntentHash: string; label?: string }
type ProductRuntimeConsent = { kind: 'release' | 'preview'; productType: string; label: string; sourceHash: string;
  runtimeSourceHash: string; worldGroupId?: number | null }
type ProductBlockerConsent = Awaited<ReturnType<typeof import('../production-blocker').previewMcpProductionBlocker>>['review']
type ProductResumeConsent = Awaited<ReturnType<typeof import('../production-pause').checkMcpProductionResume>>['review']
type ProductTaskEvidenceConsent = Awaited<ReturnType<typeof import('../production-evidence').readMcpProductionTaskEvidence>>['review']
type ProductQualityConsent = Awaited<ReturnType<typeof import('../production-quality').readMcpProductionQualityReceipt>>['review']
type ProductPlaytestConsent = import('../production-quality').McpProductPlaytestReview
export type ProductPerformanceConsent = import('../production-quality').McpProductionPerformanceReview
export type ProductMediaConsent = import('../production-quality').McpProductionMediaReview
type OpenWorldExperienceFeedbackConsent = import('../open-world-experience-feedback').McpOpenWorldExperienceFeedbackReview
type TtrpgProductionOriginalConsent = import('../ttrpg-production-original').McpTtrpgOriginalReview
type TtrpgProductionRevisionConsent = Awaited<ReturnType<typeof import('../ttrpg-production-revision').reviewMcpTtrpgRevision>>
  | ({ kind: 'source' } & Awaited<ReturnType<typeof import('../ttrpg-production-revision').readMcpTtrpgRevisionSource>>['summary'])
type OpenWorldPlayerConsent = { location: string; label: string; description: string; baseSequence: number; quantity?: number;
  subject?: string; price?: { amount: number; currency: string }; branchCount?: number;
  archiveCounts?: { events: number; checkpoints: number }
  media?: { mimeType: string; byteSize: number; assetHash: string } }
type OpenWorldCreatorConsent = { label: ConsentText; worldName?: string; releaseHash?: string; license?: string; warnings?: string[];
  draftHash?: string; sequence?: number; changes?: string[]; draft?: object; briefHash?: string;
  briefRevision?: number; productBoundary?: object; confirmBrief?: boolean; confirmPreflight?: boolean;
  preflight?: object; plan?: { rightsBasis: string; rightsNote: string; planHash: string; sourcePlanHash: string; taskCount: number };
  buildNumber?: number; evidence?: { kind: ConsentText; hash: string }; run?: object;
  quality?: import('../open-world-creator-quality').McpCreatorQualityReview;
  visual?: Awaited<ReturnType<typeof import('../open-world-creator-visual').checkMcpCreatorVisualConfirmation>>['review'];
  media?: Awaited<ReturnType<typeof import('../open-world-creator-media').checkMcpCreatorMediaStart>>['summary'];
  rebuild?: Awaited<ReturnType<typeof import('../open-world-creator-recovery').previewMcpCreatorRebuild>>;
  pausedResume?: Awaited<ReturnType<typeof import('../open-world-creator-pause').checkMcpCreatorResume>>['review'];
  editProposal?: Awaited<ReturnType<typeof import('../open-world-creator-edit').checkMcpCreatorEditGeneration>>['review'];
  editControl?: Awaited<ReturnType<typeof import('../open-world-creator-edit').checkMcpCreatorEditControl>>['review'];
  publication?: Awaited<ReturnType<typeof import('../open-world-creator-release').previewMcpCreatorPublication>> & { label: string } }
export type OpenWorldCreatorAcknowledgements = { brief?: TextOpenWorldCreatorBriefAcknowledgementsV1; preflight?: TextOpenWorldCreatorPreflightAcknowledgementV1;
  quality?: McpCreatorQualityChecks;
  media?: McpCreatorMediaAcknowledgement;
  repair?: boolean;
  edit?: import('../open-world-creator-edit').McpCreatorEditAcknowledgement;
  publication?: TextOpenWorldCreatorPublicationAcknowledgementV1 }
type AvgActionConsent = { scene?: string; text?: string; baseSequence: number;
  action: 'reach-beat' | 'choose' | 'item' | 'history' | 'media' | 'checkpoint' | 'fork' | 'save-delete'; entryCount?: number; branchCount?: number }
type ChatPlayerConsent = import('../chat-player').ChatPlayerReview
type TtrpgOpenConsent = import('../ttrpg-open').TtrpgOpenReview
type TtrpgScriptedConsent = import('../ttrpg-scripted').ScriptedTableReview
type TtrpgCampaignProposalConsent = import('../ttrpg-campaign-proposals').TtrpgCampaignProposalReview
type TtrpgSaveConsent = import('../ttrpg-saves').TtrpgSaveReview
type FactConsent = {
  subject: string; predicate: string; value: string; quote?: string;
  decision?: McpToolArguments['storyforge_fact_decide']['decision']; conflicts?: { factId?: number; value: string; locked: boolean }[]
}
type LocationConsent = import('../locations').LocationReview
type GeographyConsent = import('../geography').McpGeographyReview
type GeographyPreviewConsent = import('../geography-preview').McpGeographyPreviewReview
type TextComparisonCopyConsent = import('../text-comparison').McpTextComparisonCopyReview
type CodexConsent = import('../codex').McpCodexReview
type CodexCategoryConsent = import('../codex-categories').McpCodexCategoryReview
type CharacterConsent = import('../characters').CharacterReview
type StoryArcConsent = import('../story-arcs').StoryArcReview
type NodeFlowConsent = import('../node-flows').NodeFlowReview
type HistoryConsent = import('../history').HistoryReview
type HistoryDraftConsent = import('../history-drafts').HistoryDraftReview
type HistoryAnalysisConsent = import('../history-analysis').HistoryAnalysisReview
type HistoryTextConsent = import('../history-text').McpHistoryTextReview
type WorldOriginRunConsent = import('../world-origin-runs').McpWorldOriginRunReview
type ForeshadowConsent = import('../foreshadow').ForeshadowReview
type ForeshadowSuggestionConsent = { title: string; sources?: string[]; rows?: object[]; decision?: 'adopt' | 'reject' | 'abandon' }
type StoryTimelineConsent = import('../story-timeline').StoryTimelineReview
type StoryTimelineExtractionConsent = import('../story-timeline-extraction').StoryTimelineExtractionReview
type KnowledgeConsent = import('../knowledge').KnowledgeReview
type InventoryConsent = import('../inventory').InventoryReview
type InventoryExtractionConsent = import('../inventory-extraction').InventoryExtractionReview
type StateCardConsent = import('../state-cards').StateCardReview
type EmotionBeatConsent = import('../emotion-beats').EmotionBeatReview
type SceneVerificationConsent = import('../scene-verification').SceneVerificationReview
type ChapterImpactConsent = import('../chapter-impact').ChapterImpactReview
type ImpactPatchConsent = import('../impact-patch').ImpactPatchConsent
type ImpactRebuildConsent = import('../impact-rebuild').ImpactRebuildConsent
type ChapterMemoryConsent = import('../chapter-memory').ChapterMemoryConsent
type ChapterMemoryGenerationConsent = import('../chapter-memory-generation').ChapterMemoryGenerationConsent
type WorldStructureConsent = import('../world-structure').WorldStructureReview
type WorldMapManualConsent = import('../world-map-manual').McpWorldMapManualReview
type WorldMapRecoveryConsent = import('../world-map-recovery').McpWorldMapRecoveryReview
type LocationExtractionConsent = import('../location-extraction').LocationExtractionReview
type CodexProductionConsent = import('../codex-production').CodexProductionReview
type ProseConsent = { title: string; path?: string; operation?: 'generate' | 'continue';
  instruction?: string; draft?: string; action?: 'adopt' | 'reject' | 'revise'; control?: 'stop' | 'end' | 'resume';
  lengthPlan?: Awaited<ReturnType<typeof import('../prose').previewMcpProseGeneration>>['lengthPlan']; replacing?: boolean;
  downstream?: { policy: string; tasks: string[]; models: { category: string; model: string; provider: string; destination: string }[];
    reason?: string | null; estimate?: import('../../prose/post-adoption-policy').PostAdoptionAuthorizationSnapshotV1['estimate'] } }
type SceneGenerationConsent = { mode: 'scenes' | 'enhanced'; summary?: string; draft?: string; revisedDraft?: string; decision?: 'adopt' | 'reject' }
type AdaptationActionConsent = { stage: string; instruction?: string; manifestHash?: string; sourceUnits?: { key: string; label: string }[];
  targets?: string[]; decision?: 'adopt' | 'reject'; draft?: string; replaceDownstream?: boolean; recovery?: boolean;
  publication?: { label: string; version: number; sceneCount?: number; pageCount?: number; warnings: string[] }; episodeNumber?: number;
  sourceCount?: number; promptVersionHash?: string; provider?: string; visualInspection?: boolean; visualReviewPath?: string;
  providerProfile?: { id: string; label: string };
  rights?: McpToolArguments['storyforge_comic_media_upload']['rights']; image?: Blob;
  imageGeneration?: { warnings: string[]; count: number; width: number; height: number; regenerate: boolean; sentReferences: number } }

export interface PendingRequest {
  ttrpgAudioConsent?: import('../ttrpg-audio').AudioConsent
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
  chatVisualModel?: Awaited<ReturnType<typeof import('../chat-visuals').prepareMcpChatVisualGeneration>>['model']
  chatReviewer?: Awaited<ReturnType<typeof captureMcpModel>>
  appearance?: Awaited<ReturnType<typeof previewMcpAppearance | typeof previewMcpMemoryPreference>>
  account?: McpAccountReview
  clientUpdate?: McpClientUpdateReview
  liveEditor?: PreparedMcpLiveChapterEditor
  comparisonClipboard?: TextComparisonCopyConsent
  editorSettingLookupHash?: string
  modelSettings?: McpModelSettingsReview
  usageClear?: McpUsageClearReview
  experiment?: import('../workflow-experiment').ExperimentReview
  libraryChange?: import('../prompt-library').LibraryChangeReview
  libraryExport?: Awaited<ReturnType<typeof import('../prompt-workflows').prepareMcpLibraryExport>>['review']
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
  shortNovelAuthoring?: import('../short-novel-authoring').ShortNovelAuthoringReview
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
  chapterPerspectiveApproval?: Awaited<ReturnType<typeof import('../chapter-perspective').prepareMcpChapterPerspective>>['approval']
  replacementUndoReviewHash?: string
  manuscriptReplacement?: Awaited<ReturnType<typeof import('../manuscript-replace').prepareMcpManuscriptReplacement>>
  entityRenamePreview?: Awaited<ReturnType<typeof import('../entity-rename').prepareMcpEntityRename>>
  entityRenameUndo?: Awaited<ReturnType<typeof import('../entity-rename').prepareMcpEntityRenameUndo>>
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
  narrativeCompileSealPlan?: Awaited<ReturnType<typeof import('../narrative-compilation').prepareMcpNarrativeCompilationSeal>>
  chapterCoordination?: Awaited<ReturnType<typeof import('../chapter-coordination').prepareMcpChapterCoordination>>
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
  geographyChange?: import('../geography').McpGeographyPreparation
  codex?: CodexConsent
  codexApprovalHash?: string
  codexCategory?: CodexCategoryConsent
  codexCategoryChange?: import('../codex-categories').McpCodexCategoryPreparation
  codexProduction?: CodexProductionConsent
  character?: CharacterConsent
  characterDriven?: import('../character-driven').McpCharacterDrivenReview
  characterDrivenApprovalHash?: string
  characterApprovalHash?: string
  storyArc?: StoryArcConsent
  storyArcApprovalHash?: string
  nodeFlow?: NodeFlowConsent
  experimentRevision?: string
  nodeFlowApprovalHash?: string
  nodeRunModels?: import('../node-runs').NodeModelApproval[]
  history?: HistoryConsent
  historyDraft?: HistoryDraftConsent
  historyAnalysis?: HistoryAnalysisConsent
  historyText?: HistoryTextConsent
  worldOriginRun?: WorldOriginRunConsent
  worldOriginRunStart?: import('../world-origin-runs').WorldOriginRunStartReview
  worldOriginRunChange?: import('../world-origin-runs').WorldOriginRunChangeReview
  historyDraftChange?: Awaited<ReturnType<typeof import('../history-drafts').prepareMcpHistoryDraftChange>>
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
  powerManual?: import('../power-manual').McpPowerManualReview
  powerManualApproval?: { hash: string; stageId?: string }
  worldRules?: import('../world-rules').McpWorldRulesReview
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
  impactRegeneration?: import('../impact-regeneration').McpImpactRegenerationReview
  consistencyAudit?: import('../consistency-audit').McpConsistencyAuditReview
  qualityReview?: import('../quality-review').McpQualityReviewApproval
  qualityRecheckModel?: Awaited<ReturnType<typeof captureMcpModel>>
  inspiration?: import('../inspiration').McpInspirationApproval
  inspirationApprovalHash?: string
  creativeRules?: import('../creative-rules').McpCreativeRulesApproval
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
  comicImageReview?: Awaited<ReturnType<typeof import('../comic-media').previewMcpComicImageGeneration>>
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
  openWorldCreatorImages?: Awaited<ReturnType<typeof import('../open-world-creator-visual').checkMcpCreatorVisualConfirmation>>['originals']
  avgAction?: AvgActionConsent
  avgFamilyConsent?: import('../avg-authoring').AvgFamilyConsent
  avgAuthoring?: AvgAuthoringConsent
  avgAudition?: { validate: (observation: McpAvgAudioObservation) => void; observation?: McpAvgAudioObservation }
  avgMediaRecovery?: { expectedRecoveryHash: string; openedImages: Set<string>; viewed: Set<string> }
  openWorldArchiveHash?: string
  avgReferenceObserved?: string
  avgVisualPreparationHash?: string
  avgImageRetentionHash?: string
  townPlayer?: TownPlayerConsent
  adventurePlayer?: AdventurePlayerConsent
  adventureAuthorReview?: AdventureAuthorReviewConsent
  adventureAuthorReviewRevision?: string
  adventureContentRevision?: AdventureContentRevisionConsent
  adventureVisual?: AdventureVisualConsent
  visualImages?: { opened: Set<string>; viewed: Set<string> }
  adventurePackage?: AdventurePackageConsent
  factRunReviewHash?: string
  retrievalReviewHash?: string
  ttrpgDraftReviewHash?: string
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
  ttrpgCampaignProposal?: TtrpgCampaignProposalConsent
  ttrpgScriptedWitness?: import('../ttrpg-scripted').ScriptedTableWitness
  ttrpgSave?: TtrpgSaveConsent
  ttrpgHostingModels?: import('../ttrpg-open').McpTtrpgHostingModels
  productProviderHash?: string
  sharing?: PackageConsent
  file?: PreparedImport
  fileSelection?: symbol
  folderSnapshotHandle?: FileSystemDirectoryHandle
  folderBinding?: {
    current: FileSystemDirectoryHandle | null
    selected?: FileSystemDirectoryHandle
    permission?: import('../folder-snapshot').McpFolderPermissionOrigin
  }
  folderReviewPaths?: string[]
  folderProposedText?: string
  folderChapterDeletion?: ReviewedMcpFolderChapterDeletion
  folderRestore?: PreparedMcpFolderRestore
  folderRestoreOrigin?: McpFolderRestoreOrigin
  backupFolder?: PreparedMcpBackupFolder
  cloudBackupRestore?: import('../cloud-backup').PreparedMcpCloudBackupRestore
  cloudBackupUpload?: import('../cloud-backup-upload').PreparedMcpCloudBackupUpload
  cloudBackupControl?: PreparedMcpDeviceCloudBackupControl
  cloudBackupEndWaiting?: ReturnType<typeof import('../cloud-backup-upload').reviewMcpCloudBackupEndWaiting>
  communitySubmission?: PreparedMcpCommunitySubmission
  communityAction?: PreparedMcpCommunityAction
  communityCreator?: McpCreatorReview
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
  creation?: { product: string; description?: string; targetWordCount?: number; chatMode?: 'classic' | 'story-preview'; tabletopFormat?: 'scripted' | 'open' }
  worldRevision?: { hash: string; sections?: string[] }
  format?: string
  view?: string
  search?: { query: string; kind?: string }
  metadata?: { title?: string; description?: string }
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
  shortNovelAuthoring?: import('../short-novel-authoring').ShortNovelAuthoringReview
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
  impactRegeneration?: import('../impact-regeneration').McpImpactRegenerationReview
  consistencyAudit?: import('../consistency-audit').McpConsistencyAuditReview
  qualityReview?: import('../quality-review').McpQualityReviewApproval
  inspiration?: import('../inspiration').McpInspirationApproval
  creativeRules?: import('../creative-rules').McpCreativeRulesApproval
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
  characterDriven?: import('../character-driven').McpCharacterDrivenReview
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
  powerManual?: import('../power-manual').McpPowerManualReview
  worldRules?: import('../world-rules').McpWorldRulesReview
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
  ttrpgCampaignProposal?: TtrpgCampaignProposalConsent
  ttrpgSave?: TtrpgSaveConsent
  appearance?: Awaited<ReturnType<typeof previewMcpAppearance | typeof previewMcpMemoryPreference>>
  account?: McpAccountReview
  clientUpdate?: McpClientUpdateReview
  liveEditor?: PreparedMcpLiveChapterEditor['review']
  comparisonClipboard?: TextComparisonCopyConsent
  modelSettings?: McpModelSettingsReview
  usageClear?: McpUsageClearReview
  experiment?: import('../workflow-experiment').ExperimentReview
  libraryChange?: import('../prompt-library').LibraryChangeReview
  libraryExport?: Awaited<ReturnType<typeof import('../prompt-workflows').prepareMcpLibraryExport>>['review']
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
  backupFolder?: PreparedMcpBackupFolder['review']
  cloudBackupRestore?: import('../cloud-backup').PreparedMcpCloudBackupRestore['review']
  cloudBackupUpload?: import('../cloud-backup-upload').PreparedMcpCloudBackupUpload['review']
  cloudBackupControl?: PreparedMcpDeviceCloudBackupControl['review']
  cloudBackupEndWaiting?: ReturnType<typeof import('../cloud-backup-upload').reviewMcpCloudBackupEndWaiting>
  communitySubmission?: PreparedMcpCommunitySubmission['review']
  communityAction?: PreparedMcpCommunityAction['review']
  communityCreator?: McpCreatorReview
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
  file?: Omit<PreparedMcpBackup, 'data'>
    | Omit<PreparedMcpOriginal, 'original'>
    | Omit<PreparedMcpImportedAdaptationFile, 'source'>
    | Omit<PreparedMcpWorldPackage, 'wire'>
    | Omit<PreparedMcpAtlasReference, 'layout'>
    | Omit<PreparedMcpDocument, 'file' | 'extracted' | 'fileHash'>
    | Omit<PreparedMcpDocumentOriginalRestore, 'file' | 'session' | 'archiveRevision'>
    | (Omit<PreparedMcpAtlasPaint, 'art' | 'oldArtHash'> & { image: string })
    | Omit<PreparedMcpWorkspacePackage, 'pkg'> | (Omit<PreparedMcpComicMedia, 'data'> & { image: Blob }) | Omit<PreparedMcpAdventurePackage, 'candidate'>
    | Omit<PreparedMcpAvgAuthorMedia, 'data'> | (Omit<PreparedMcpCreatorMedia, 'data'> & { image: Blob })
    | (Omit<PreparedMcpMotionMedia, 'data'> & { media: Blob })
    | Omit<PreparedMcpMotionNovel, 'source'>
    | Omit<PreparedMcpAdventureContentRevision, 'revisions' | 'reviewed'>
    | (Omit<PreparedMcpAdventureMediaReplacement, 'file' | 'revision'> & { image: Blob })
    | PreparedMcpWorkCover | Omit<PreparedMcpReferenceSource, 'plan'> | Omit<PreparedMcpWorkshopPackage, 'bytes'> | PreparedMcpChatCard | PreparedMcpChatExperience
}

export interface McpPerformanceLabActivity {
  operationId: string
  title: string
  buildNumber: number
  durationMs: number
  progress: import('../../product-production/in-app-browser-performance-lab').InAppBrowserPerformanceLabProgressV1 | null
  stopping: boolean
}
