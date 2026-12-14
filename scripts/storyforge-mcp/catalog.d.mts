import type { CommunityWorldLicense, WorldPackageUse } from '../../src/lib/types/world-sharing'
import type { AuthorWorldQueryPageInputV1 } from '../../src/lib/context-gateway/world-query-client'
import type { AtlasLayers } from '../../src/lib/world-map/atlas/layers'
import type { AtlasSymbolStyle } from '../../src/lib/world-map/atlas/symbols'
import type { AtlasViewStyle } from '../../src/lib/world-map/atlas/view-style'
import type { ShortNovelArtifactKindV1 } from '../../src/lib/short-novel/prompts'
import type { AdaptationAuthorReviewTargetV1, AdaptationPlanningStageV1, AdaptationSourceSelectionV1, ComicEditorChangeV1,
  ComicPageEditorReferenceV1, ComicTargetSpecV1, ComicVisualSubjectChangeV1, ComicVisualSubjectReferenceV1,
  MotionDramaTargetSpecV1, ScreenplayTargetSpecV1 } from '../../src/lib/types'
import type { TemporalFact } from '../../src/lib/types/temporal-fact'
import type { ChapterOrganizationSelection } from '../../src/lib/agent/chapter-organization'
import type { TextAdventureProductionBriefDraftV1 } from '../../src/lib/adventure/production-brief'
import type { ProductProductionBriefDraftInputV3 } from '../../src/lib/product-production/consultation'
import type { StoryArc, StoryStage } from '../../src/lib/types/story-arc'
import type { CharacterRelation } from '../../src/lib/types/character-relation'
import type { HistoricalKeyword, HistoricalTimelineEvent } from '../../src/lib/types/history'
import type { PowerAuthoringTargetV1, PowerStageFieldV1 } from '../../src/lib/cultivation/power-authoring-contract'
import type { CultivationStage } from '../../src/lib/types/cultivation'
import type { WorldGroup, WorldGroupLink } from '../../src/lib/types/world-group'
import type { TtrpgOpenTableMessageRequestV1 } from '../../src/lib/ttrpg/open-table-conversation'
import type { TtrpgOpenRuleRequestV1 } from '../../src/lib/ttrpg/open-rule-request-contract'
import type { TtrpgSessionConsentPolicyV2, TtrpgSessionParticipantRecordV2 } from '../../src/lib/types/ttrpg-product'
import type { Foreshadow } from '../../src/lib/types/foreshadow'
import type { KnowledgeAction, KnowledgeEventStatus } from '../../src/lib/types/knowledge-ledger'
import type { StateField } from '../../src/lib/types/state-card'
import type { EmotionBeat } from '../../src/lib/types/emotion-beat'
import type { SceneVerificationInput } from '../../src/lib/scene-verification'
import type { TextOpenWorldCreatorFullPlaytestAssessmentV1, TextOpenWorldCreatorFullPlaytestCriterionV1,
  TextOpenWorldCreatorIssueCategoryV1, TextOpenWorldCreatorSemanticWaiverV1 } from '../../src/lib/open-world/creator-quality-contract'
import type { TextOpenWorldVisualDecisionV1 } from '../../src/lib/open-world/creator-visual-review-contract'
import type { TextOpenWorldCreatorMediaRightsBasisV1 } from '../../src/lib/open-world/creator-media-contract'
import type { TextOpenWorldCreatorEditPatchOperationV1 } from '../../src/lib/open-world/creator-artifact-edit-contract'
import type { CharacterLifecycleTaskInputV1 } from '../../src/lib/agent/character-lifecycle-copilot'
import type { WorkspaceDeletionTargetV1 } from '../../src/lib/types/project'
import type { Json } from '../../src/lib/extensions/types'
import type { UnifiedParseResult } from '../../src/lib/types/import-session-data'
import type { OnlineRoomCommandKindV1 } from '../../src/lib/online/room-authority'
import type { ScreenplayScene } from '../../src/lib/types/screenplay'
import type { NoteColor } from '../../src/lib/types/note'
import type { ChapterStatus } from '../../src/lib/types/outline'
import type { ResolvedPostAdoptionSettingsV1 } from '../../src/lib/prose/post-adoption-policy'

type WorkNoteTarget = { kind: 'chapter-author'; chapterId: number } | { kind: 'sticky'; noteId: number }
type ShortNovelAuthoringStage = Extract<ShortNovelArtifactKindV1, 'brief' | 'story-design' | 'scene-plan' | 'continuity-review'>
type ShortNovelAuthoringChange =
  | { type: Exclude<ShortNovelAuthoringStage, 'scene-plan'>; value: Record<string, Json> }
  | { type: 'scene-plan'; value: Record<string, Json>[] }
  | { type: 'decide-issue'; issueKey: string; decision: 'resolved' | 'dismissed' }
  | { type: 'reopen' }
type WorkNoteChange =
  | { kind: 'save-chapter-author'; chapterId: number; expectedRevision: string; text: string }
  | { kind: 'create-sticky'; chapterId?: number; text: string; color?: NoteColor }
  | { kind: 'update-sticky'; noteId: number; expectedRevision: string; text?: string; color?: NoteColor; pinned?: boolean }
  | { kind: 'delete-sticky'; noteId: number; expectedRevision: string }

type CreatorEditKey = { productionId: number; buildId: number; snapshotHash: string; artifactKey: string; entityIdentity: string | null }

type CreatorMediaPlanInput = { productionId: number; buildId: number; mediaRequirementsHash: string;
  media: { mode: 'author-import'; imports: Array<{ artifactKey: string; stagedOperationId: string; contentHash: string }>;
    source: string; license: string; rightsBasis: TextOpenWorldCreatorMediaRightsBasisV1; rightsNote: string }
    | { mode: 'provider-generate'; maximumCostUsd: number; providerBoundAt?: number } }

export type McpGrantScope = 'library' | 'project-create' | 'project-import' | 'workspace-read' | 'workspace-author' | 'workspace-lifecycle' | 'device-appearance' | 'device-memory-workspace' | 'device-account' | 'device-client-update' | 'device-model-config' | 'device-usage-maintenance' | 'device-cloud-backup' | 'device-community-works' | 'community-works-discovery' | 'community-creator' | 'community-lfg-discovery' | 'community-lfg-account' | 'workspace-ttrpg-online' | 'device-feedback' | 'device-prompt-assets' | 'device-workshop'
export const MCP_GRANT_SCOPES: readonly McpGrantScope[]

type RequestKey = { requestKey: string }
type CandidateDraftSave = RequestKey & { runId: number; candidateHash: string; expectedDraftHash: string | null; text: string }
type SelectedCandidateDraftSave = CandidateDraftSave & { selectedKeys?: string[] }
type ChatSourceTask = 'source-suggestions' | 'role-profile' | 'source-units' | 'source-units-review' | 'source-unit-confirmation'
type ChatSourceSelection = { projectionHash: string; fragmentKeys: string[] }
type ChatSourceActorSelection = ChatSourceSelection & { actorKey: string }
type ChatSourceJson = Record<string, Json>
type ChatSourceRunHead = { task: ChatSourceTask; runId: number; expectedLastSequence: number }
type TtrpgProductionRevisionAnchor = { artifactKey: 'ttrpg.open.source-facts' | 'ttrpg.open.rule-system' | 'ttrpg.open.situation-layer'; sourceHash: string }
type ScreenplaySceneReference = { sceneId: number; revision: number }
type ScreenplaySceneEdit = { kind: 'create-from-card'; cardKey: string }
  | (ScreenplaySceneReference & { kind: 'save'; patch: Partial<Pick<ScreenplayScene, 'planSectionKey' | 'episodeNumber' | 'sceneNumber'
    | 'intExt' | 'location' | 'timeOfDay' | 'summary' | 'estimatedSeconds' | 'blocks'>> })
  | (ScreenplaySceneReference & { kind: 'duplicate' })
  | (ScreenplaySceneReference & { kind: 'split'; blockIndex: number })
  | (ScreenplaySceneReference & { kind: 'merge'; next: ScreenplaySceneReference })
  | { kind: 'reorder'; ordered: ScreenplaySceneReference[] }
  | (ScreenplaySceneReference & { kind: 'delete' })
type InventoryExtractionRange = { mode: 'all' } | { mode: 'range'; startOrdinal: number; endOrdinal: number }
type RuntimeSaveHead = { baseSequence: number; baseStateHash: string }
type RuntimePlayerOpen = RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string }
type ScriptedTableHead = RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string; rosterHash: string }
type ScriptedTableHuman = { role: 'player' | 'host'; viewerKey: string }
type ScriptedSeat = ScriptedTableHuman | { role: 'owner' }
type ScriptedKpRun = { sessionId: number; seat: ScriptedTableHuman; runId: number }
type ScriptedDecisionRun = { sessionId: number; seat: ScriptedSeat; startOperationId: string }
type TtrpgCampaignDesignHead = { productionId: number; expectedStateRevision: number; briefHash: string; designHash: string }
type TtrpgCampaignProposalRun = { startOperationId: string; expectedLastSequence: number }
type ScriptedContinuation = ScriptedTableHead & { targetProductReleaseId: number; targetContentHash: string;
  seat: { role: 'owner' } | { role: 'host'; viewerKey: string } }
type TtrpgEffectPrimitive = import('../../src/lib/types').TtrpgEffectPrimitiveV2
type TtrpgItemEffect = Extract<TtrpgEffectPrimitive, { family: 'item' }>
type ScriptedEffect = Exclude<TtrpgEffectPrimitive, TtrpgItemEffect> |
  (Omit<TtrpgItemEffect, 'operation'> & { operation: Exclude<TtrpgItemEffect['operation'], 'item.equip'> })
type ScriptedTableChange =
  { kind: 'configure-seat'; seatKey: string; expectedRevision: number;
    settings: Partial<Pick<TtrpgSessionParticipantRecordV2, 'controller' | 'assignmentState' | 'activation' | 'substitutionPolicy'>> &
      { consent?: Partial<Omit<TtrpgSessionConsentPolicyV2, 'safetyBoundariesAccepted'>> } }
  | { kind: 'session-zero'; acceptedItemKeys: string[]; characterKeys: string[] }
  | { kind: 'character-build'; actorKey: string; name: string; description: string; attributes: Record<string, number>;
    identity?: Partial<Omit<import('../../src/lib/types').TtrpgCharacterSheetV2['identity'], 'name' | 'relationships' | 'worldBindings'>> }
  | { kind: 'character-grow'; actorKey: string; growth: { kind: 'attribute' | 'skill'; targetKey: string } | { kind: 'level' | 'rank' } }
  | { kind: 'scene-open'; sceneKey: string }
  | { kind: 'action'; actorKey: string; actionKey: string | null; targetKey: string | null; text: string }
  | { kind: 'intent-disposition'; actorKey: string; actionKey: string | null; targetKey: string | null; text: string; reason: string;
    disposition: 'cancelled' | 'queued/deferred' | 'interrupted' }
  | { kind: 'respond'; actionSequence: number; actionReceiptKey: string; response: 'speak' | 'act-narratively' | 'decline'; audience: 'party' | 'gm-only'; text?: string }
  | { kind: 'choose-consequence'; choiceKey: string; effectKey: string }
  | { kind: 'gm-effect-apply'; actionSequence: number; reason: string; audience: 'party' | 'public' | 'gm' | 'actor';
    effects: ScriptedEffect[] }
  | { kind: 'gm-effect-propose'; actionSequence: number; ownerActorKey: string; reason: string;
    effects: ScriptedEffect[] }
  | { kind: 'gm-narration'; actionSequence: number; narration: { source: 'human'; text: string } | { source: 'rules' } }
  | { kind: 'gm-clue'; clueKey: string; actorKey: string; visibility: 'private' | 'party' }
  | { kind: 'gm-rest'; rest: 'short-rest' | 'long-rest' }
  | { kind: 'gm-campaign-start'; title?: string }
  | { kind: 'gm-campaign-complete'; sessionKey: string; publicSupplement?: string;
    memory?: { audience: 'party' | 'gm-only'; summary: string } | { audience: 'actor'; actorKey: string; summary: string } }
  | { kind: 'gm-campaign-roster'; actorKey: string; status: 'active' | 'reserve' | 'retired'; reason: string }
  | { kind: 'gm-campaign-supplement'; title: string; sourceRef: string; contentHash?: string }
  | { kind: 'gm-campaign-world-candidate'; category: 'character' | 'location' | 'faction' | 'artifact' | 'event' | 'lore'; summary: string }
  | { kind: 'gm-campaign-world-decision'; candidateKey: string; status: 'approved-for-world-review' | 'rejected' }
  | { kind: 'gm-campaign-version-plan'; rulePackContentHash: string; campaignKey: string; notes: string }
  | { kind: 'inventory'; operation: { kind: 'grant'; definitionRef: string; recipient: string }
    | { kind: 'transfer'; instanceId: string; recipient: string }
    | { kind: 'use' | 'equip' | 'unequip' | 'attune' | 'repair' | 'damage' | 'remove'; instanceId: string } }
  | { kind: 'tabletop'; operation: import('../../src/lib/ttrpg/runtime-state').TtrpgTabletopOperationV1 }
  | { kind: 'safety'; status: 'active' | 'paused'; reason?: string }
  | { kind: 'ending'; endingKey: string }
type CharacterLifecycleSource = CharacterLifecycleTaskInputV1 & { worldGroupId?: number }
type PowerRecord = { table: PowerAuthoringTargetV1['table']; worldGroupId?: number }
type CharacterLifecycleCandidateRef = RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string }
type OpenWorldCreatorPreflight = { conversationId: number; briefHash: string; resourceProfile?: 'standard-v1' | 'bounded-repair-v1';
  pricing?: { mode: 'catalog' | 'local-zero' } | { mode: 'manual'; manual: { inputUsdPerMillionTokens: number | null;
    outputUsdPerMillionTokens: number | null; sourceLabel: string; asOf: string; accountZeroCostConfirmed?: boolean } } }
type OpenWorldCreatorPlan = { conversationId: number; preflightOperationId: string; rightsBasis: 'author-owned' | 'licensed' | 'public-domain'; rightsNote: string }
type CheckpointList = { sessionId: number; beforeCheckpointId?: number }
type CheckpointSave = RequestKey & RuntimeSaveHead & { sessionId: number; name: string }
type RuntimeSaveBranch = RequestKey & { sessionId: number; source:
  { kind: 'checkpoint'; checkpointId: number; checkpointHash: string } | ({ kind: 'head' } & RuntimeSaveHead) }
type ForeshadowFields = Partial<Pick<Foreshadow, 'name' | 'type' | 'status' | 'description' | 'notes' | 'plantChapterId' |
  'resolveChapterId' | 'expectedResolveChapterId' | 'importance'>> & { echoChapterIds?: number[] }
type StoryTimelineFields = { title?: string; storyTime?: string; description?: string; importance?: 1 | 2 | 3; chapterId?: number | null }
type WorldNode = { worldNodeId: number }
type Candidate = WorldNode & { runId: number; candidateHash: string }
type WorldviewField = { field: string; worldGroupId?: number }
type StoryCoreField = { field: string }
type StoryCoreRun = { runId: number; expectedLastSequence: number }
type StoryCoreCandidate = StoryCoreRun & { candidateHash: string }
type WorldviewCandidate = { runId: number; candidateHash: string }
type ExpectedRevision = { expectedRevision: string }
type LocationFields = { name: string; tags: string[]; description: string; significance: string }
type LocationChange = { type: 'add'; parentId: number | null; fields: Partial<LocationFields> & Pick<LocationFields, 'name'> }
  | { type: 'edit'; locationId: number; fields: Partial<LocationFields> }
  | { type: 'move'; locationId: number; parentId: number | null }
  | { type: 'remove'; locationId: number }
type LocationRun = { runId: number; expectedLastSequence: number }
type LocationCandidate = LocationRun & { candidateHash: string }
type GeographyNodeFields = Pick<import('../../src/lib/types/geography').Location, 'name' | 'type' | 'description' | 'significance'>
type GeographyChange = { action: 'overview'; overview: string }
  | { action: 'add'; parentId: string | null; fields: Partial<GeographyNodeFields> & Pick<GeographyNodeFields, 'name'> }
  | { action: 'edit'; nodeId: string; fields: Partial<GeographyNodeFields> }
  | { action: 'move'; nodeId: string; parentId: string | null }
  | { action: 'remove'; nodeId: string }
type CodexCategorySelector = { kind: 'category'; categoryId: number } | { kind: 'built-in'; key: string }
type CodexProductionTarget = { categoryId: number; worldGroupId?: number; mode: 'extract' | 'enrich' }
type CodexCategoryFields = Pick<import('../../src/lib/types/codex').CodexCategory, 'name' | 'icon' | 'parentId' | 'hidden' | 'order'>
  & { fieldDefinitions: import('../../src/lib/types/codex').CodexFieldDef[] }
type CodexCategoryChange = { action: 'add'; domain: import('../../src/lib/types/codex').CodexDomain;
  fields: Partial<CodexCategoryFields> & Pick<CodexCategoryFields, 'name'> }
  | { action: 'edit'; category: CodexCategorySelector; expectedRevision: string; fields: Partial<CodexCategoryFields> }
  | { action: 'remove'; categoryId: number; expectedRevision: string }
type CodexEntryFields = {
  name: string; icon: string; summary: string; description: string; attributes: Record<string, string>; references: Record<string, number[]>;
  tags: string[]; importance: number; importantLocationId: number | null; cultivation: { systemId: number | null; stageId: string | null }
}
type CodexEntryChange = { action: 'add'; category: CodexCategorySelector; categoryRevision: string; fields: Partial<CodexEntryFields> & Pick<CodexEntryFields, 'name'> }
  | { action: 'edit'; entryId: number; expectedRevision: string; fields: Partial<CodexEntryFields> }
  | { action: 'remove'; entryId: number; expectedRevision: string }
type CharacterFields = Record<string, string | number | boolean | null>
type CharacterAxes = Pick<import('../../src/lib/types/character').Character, 'roleWeight' | 'moralAxis' | 'orderAxis'>
type RelationFields = Pick<CharacterRelation, 'fromCharacterId' | 'toCharacterId' | 'relationType' | 'label' | 'description' | 'isBidirectional'>
type StoryArcFields = Pick<StoryArc, 'name' | 'type' | 'description'>
type StoryStageFields = Omit<StoryStage, 'id'>
type StoryStagePatch = Partial<Omit<StoryStageFields, 'startVolume' | 'endVolume' | 'turningPoint'> & {
  startVolume: number | null; endVolume: number | null; turningPoint: string | null
}>
type StoryStageEdit = { kind: 'add'; stage: StoryStageFields }
  | { kind: 'patch'; stageId: string; patch: StoryStagePatch }
  | { kind: 'remove'; stageId: string }
  | { kind: 'repair'; stageJson: string }
type StoryArcModelAction = { operation: 'create' } | (ExpectedRevision & { arcId: number } & (
  { operation: 'expand' | 'rewrite' | 'polish' | 'replan' }
  | { operation: 'append-events' | 'sort-events'; stageId: string }))
type StoryArcRun = { runId: number; expectedLastSequence: number }
type StoryArcCandidate = StoryArcRun & { candidateHash: string }
type NodePosition = { x: number; y: number }
type NodeGraphPreset = { kind: 'blank' | 'overview' | 'creation-chain' } | { kind: 'official'; templateId: string }
type NodeGraphEdit = { kind: 'rename'; name: string; description?: string }
  | { kind: 'apply-official-template'; templateId: string }
  | { kind: 'add-node'; templateId: string; position?: NodePosition }
  | { kind: 'move-node'; nodeId: string; position: NodePosition }
  | { kind: 'remove-node'; nodeId: string }
  | { kind: 'rename-node'; nodeId: string; title: string }
  | { kind: 'favorite-node'; nodeId: string; favorite: boolean }
  | { kind: 'configure-context'; nodeId: string; selection: import('../../src/lib/node-authoring/project-context').AuthoringProjectContextSelection }
  | { kind: 'bind-character'; nodeId: string; target: (ExpectedRevision & { documentId: string }) | null }
  | { kind: 'configure-prompt'; nodeId: string; change: { kind: 'bind'; templateId: number; templateRevision: string }
    | { kind: 'edit'; fields: import('../../src/lib/node-authoring/prompt-control-config').AuthoringPromptControlEdit } }
  | { kind: 'configure-quality-revision'; nodeId: string; reportHash: string; selectedIssueIds: string[]; additionalParagraphs: number[]; protectedQuotes: string[] }
  | { kind: 'set-parameter'; nodeId: string; parameter: string; value: string | number | boolean }
  | { kind: 'connect'; sourceNodeId: string; sourcePortId: string; targetNodeId: string; targetPortId: string }
  | { kind: 'disconnect'; edgeId: string }
  | { kind: 'viewport'; position: NodePosition; zoom: number }
  | { kind: 'auto-layout' }
  | { kind: 'align-selection'; nodeIds: string[]; axis: 'x' | 'y' }
  | { kind: 'group-selection'; nodeIds: string[]; title?: string }
  | { kind: 'copy-selection'; nodeIds: string[] }
type HistoryKind = 'event' | 'keyword'
type HistoryAnalysisMode = 'consult' | 'storm'
type HistoryAnalysisTarget = { worldGroupId?: number; mode: HistoryAnalysisMode; targetKind: HistoryKind; targetId: number }
type CommonHistoryField = 'era' | 'description' | 'conceptNote' | 'consultPrompt' | 'stormPrompt' | 'relatedChapterIds' | 'customTimeRange' | 'location'
type HistoryEventFields = Pick<HistoricalTimelineEvent, CommonHistoryField | 'title' | 'year' | 'date' | 'impact' | 'source' | 'isHistorical'>
type HistoryKeywordFields = Pick<HistoricalKeyword, CommonHistoryField | 'keyword' | 'category'>
type HistoryFields = { kind: 'event'; fields: HistoryEventFields } | { kind: 'keyword'; fields: HistoryKeywordFields }
type HistoryResultClear = { aiConsult?: null; aiBrainstorm?: null }
type HistoryFieldChanges = { kind: 'event'; fields: Partial<HistoryEventFields> & HistoryResultClear }
  | { kind: 'keyword'; fields: Partial<HistoryKeywordFields> & HistoryResultClear }
type HistoryDraftFields = Partial<Omit<import('../../src/lib/history/keyword-drafts').HistoryKeywordDraftV1, 'draftId' | 'selected' | 'deleted'>>
type HistoryDraftChange = { kind: 'add'; values: HistoryDraftFields }
  | { kind: 'edit'; draftId: string; values: HistoryDraftFields }
  | { kind: 'select'; draftId: string; selected: boolean }
  | { kind: 'delete' | 'restore'; draftId: string }
  | { kind: 'clear-selection' }
  | { kind: 'create-keywords'; allowSameNames?: boolean }
type HistoryDraftRevision = { worldGroupId?: number; expectedRevision: number | null }
type WorldStructureKind = 'group' | 'link'
type WorldGroupFields = Pick<WorldGroup, 'name' | 'description' | 'icon' | 'color' | 'entryCondition' | 'exitCondition'
  | 'plannedChapterCount' | 'powerRestriction' | 'takeawayRules'> & { type: Exclude<WorldGroup['type'], 'primary'> }
type WorldLinkFields = Pick<WorldGroupLink, 'fromGroupId' | 'toGroupId' | 'linkType' | 'name' | 'description' | 'bidirectional'>
type WorldStructureChange = { action: 'enable' }
  | { action: 'disable' }
  | { action: 'create-group'; fields: WorldGroupFields }
  | { action: 'edit-group'; itemId: number; fields: Partial<WorldGroupFields> }
  | { action: 'remove-group'; itemId: number }
  | { action: 'reorder-groups'; groupIds: number[] }
  | { action: 'create-link'; fields: WorldLinkFields }
  | { action: 'edit-link'; itemId: number; fields: Partial<WorldLinkFields> }
  | { action: 'remove-link'; itemId: number }
type SceneFields = {
  title: string; summary: string; characterIds: number[]; location: string; conflict: string
  pace: 'slow' | 'medium' | 'fast' | 'climax'; estimatedWords: number; notes: string
  entryState: string; goal: string; keyChoice: string; outcome: string; exitState: string; sceneFunction: string
}
type ProseLength = { mode: 'automatic' } | { mode: 'exact' | 'approximate'; words: number }
  | { mode: 'range'; minWords: number; maxWords: number } | { mode: 'at-least'; minWords: number } | { mode: 'at-most'; maxWords: number }
type ScreenplayStage = 'source-analysis' | 'causal-graph' | 'adaptation-brief' | 'decision-pass' | 'beat-sheet'
  | 'scene-card' | 'scene-draft' | 'grounding-review' | 'dramaturgy-review' | 'targeted-rewrite'
type ComicMediaTarget = { kind: 'panel' | 'subject'; id: number; revision: number }
type ComicMediaAsset = { assetKey: string; contentHash: string }
type ComicMediaRights = { commercialUse: 'allowed' | 'restricted' | 'unknown'; redistribution: 'allowed' | 'restricted' | 'unknown';
  attribution: string; declaration: string }
type ComicStage = 'source-analysis' | 'causal-graph' | 'adaptation-brief' | 'decision-pass' | 'script-adaptation'
  | 'page-rhythm' | 'panel-plan' | 'visual-bible' | 'image-request' | 'visual-continuity-review' | 'targeted-repair' | 'page-review'
type MotionStage = 'series-bible' | 'asset-bible' | 'episode-outline' | 'episode-script' | 'shot-design' | 'image-prompts' | 'video-prompts' | 'quality-review'
type MotionProvider = 'seedance' | 'runway' | 'ltx' | 'generic'
type MotionRevision = { adaptationRevision: number; productionRevision: number; manifestHash: string; episodeNumber: number }
type MotionReferenceTarget = { kind: 'material'; subjectKey: string }
  | { kind: 'frame'; shotKey: string; role: 'start-frame' | 'key-frame' | 'end-frame' }
type MotionReference = { referenceKey: string; contentHash: string }
type MotionPromptSlot = MotionRevision & { stage: MotionStage; overrideScope: 'work' | 'episode' }
type MotionPromptChange = { kind: 'save'; instruction: string } | { kind: 'restore'; historyKey: string }
  | { kind: 'reset' } | { kind: 'set-instruction'; instruction: string }
type TextReplacement = { query: string; replacement: string; targets: string[]; worldGroupId?: number; caseSensitive?: boolean }
type ManuscriptFind = { query: string; caseSensitive?: boolean; wholeWord?: boolean; useRegex?: boolean; target:
  { kind: 'book' } | { kind: 'chapter'; chapterId: number } | { kind: 'occurrence'; chapterId: number; occurrenceIndex: number } }
type EntityRenameInput = { entity: import('../../src/lib/editor/entity-rename').EntityRenameTarget; newName: string }
type SnapshotIdentity = { snapshotId: number; sourceSha256: string }
type AtlasPaintCandidate = { candidateId: string; candidateHash: string }
type AtlasView = WorldNode & ExpectedRevision & {
  style: AtlasViewStyle
  symbols: AtlasSymbolStyle
  geometry?: 'automatic' | 'saved-reference'
}
type Release = { releaseId: number; releaseHash: string }
type WorldNarrativeQuery = RequestKey & Release & { projection: { kind: 'canon' | 'author-plan' | 'development' }
  | { kind: 'character'; characterKey: string; timelineKey: string; tick: string } }
type Revision = { revisionId: number; revisionHash: string }
type Sections = { sections?: ('foundation' | 'characters' | 'narrative' | 'outline')[] }
type ReleaseExportFormat = 'json' | 'markdown' | 'text' | 'fountain' | 'fdx' | 'print-html' | 'png-zip' | 'webp-zip' | 'cbz' | 'pdf' | 'material-zip'
type ProductType = 'ttrpg' | 'character-interaction' | 'ai-town' | 'text-adventure' | 'avg' | 'text-open-world'
type StudioProduct = Exclude<ProductType, 'text-open-world'>
type SelectedProductSource = Release & { productType: StudioProduct; sourceDeclarationHash?: string }
type NativeProductSetup = { product: 'ttrpg'; confirmDefaultMappings: boolean }
  | { product: 'character-interaction' | 'ai-town' | 'avg'; useSavedSettings: true }
  | { product: 'text-adventure'; confirmDesign: boolean; design?: Omit<TextAdventureProductionBriefDraftV1, 'confirmAll'> }
type ProductBriefRequest = SelectedProductSource & Pick<ProductProductionBriefDraftInputV3, 'suggestionKey' | 'scale' |
  'qualityProfile' | 'visualLevel' | 'audioLevel' | 'playerRole' | 'openingSituation' | 'requiredFacts' |
  'forbiddenChanges' | 'contentBoundaries'> & {
    title: string
    sourceSelection: NonNullable<ProductProductionBriefDraftInputV3['sourceSelection']>
    setup: NativeProductSetup
  }
type LibraryKind = 'world' | 'longform' | 'short-novel' | 'screenplay' | 'comic' | 'motion-drama' | 'ttrpg' | 'character-interaction' | 'ai-town' | 'avg'
export type McpAppearanceChange = { setting: 'language'; value: 'zh-CN' | 'en' }
  | { setting: 'theme'; value: string }
  | { setting: 'workspaceOpacity'; value: number | null }
  | { setting: 'inputArea'; key: string; value: { width: number; height: number } | null }
  | { setting: 'openTablePreview'; value: boolean }
  | { setting: 'narrationRate'; value: number }
  | { setting: 'narratorVoice'; value: import('../../src/lib/ttrpg/narration-listening-preferences').TtrpgNarratorVoiceV1 }
  | { setting: 'avgReader'; property: Exclude<keyof import('../../src/lib/avg/reader-preferences').AvgReaderPreferencesV1, 'auto' | 'fast'>; value: number | boolean | null }
  | { setting: 'editorTypography'; property: keyof import('../../src/lib/editor-typography').EditorTypography; value: string }
type AdaptationTarget = ({ medium: 'screenplay' } & Partial<Pick<ScreenplayTargetSpecV1, 'format' | 'targetMinutesPerEpisode'>> & { episodeCount?: number })
  | ({ medium: 'comic' } & Partial<Omit<ComicTargetSpecV1, 'format' | 'imageCapabilityRequirement'>>)
  | ({ medium: 'motion-drama' } & Partial<Pick<MotionDramaTargetSpecV1, 'episodeCount' | 'targetSecondsPerEpisode' |
    'aspectRatio' | 'narrativeMode' | 'audience' | 'artDirection'>>)
type MotionTargetSettings = Omit<Extract<AdaptationTarget, { medium: 'motion-drama' }>, 'medium'>

export interface McpToolArguments {
  storyforge_work_style_calibration_preview: { profileRevision: string; sourceText: string }
  storyforge_work_style_calibration_start: RequestKey & McpToolArguments['storyforge_work_style_calibration_preview'] & { inputHash: string }
  storyforge_work_style_calibration_read: RequestKey & { draftId: string; draftHash: string; part: 'draft' | 'original' }
  storyforge_work_style_calibration_save: RequestKey & { draftId: string; draftHash: string; profileRevision: string; resultText?: string;
    save: { kind: 'feedback'; verdict: 'closer' | 'needs-adjustment'; note: string } | { kind: 'pair'; note: string } }
  storyforge_work_style_status: Record<string, never>
  storyforge_work_style_profile_read: RequestKey & { expectedRevision: string }
  storyforge_work_style_profile_change: RequestKey & { expectedRevision: string; edit:
    | { kind: 'text'; text: string } | { kind: 'enabled'; enabled: boolean } | { kind: 'note'; pairId: string; note: string }
    | { kind: 'remove-pair'; pairId: string } | { kind: 'clear' } }
  storyforge_work_style_preview: { chapterIds: number[] }
  storyforge_work_style_start: RequestKey & { chapterIds: number[]; inputHash: string }
  storyforge_work_style_run: { runId: number }
  storyforge_work_style_read: RequestKey & { runId: number; artifact:
    { kind: 'candidate'; candidateHash: string } | { kind: 'original'; contentHash: string } }
  storyforge_work_style_control: RequestKey & { runId: number; expectedLastSequence: number; decision:
    { kind: 'adopt' | 'reject'; candidateHash: string } | { kind: 'abandon' } }
  storyforge_library_list: { query?: string; kind?: LibraryKind; status?: 'drafting' | 'ongoing' | 'paused' | 'completed';
    order?: 'recent' | 'title'; offset?: number }
  storyforge_work_cover_get: Record<string, never>
  storyforge_short_novel_expansion_preview: Record<string, never>
  storyforge_longform_draft_list: { worldGroupId?: number; beforeRunId?: number }
  storyforge_longform_draft_get: { runId: number }
  storyforge_longform_draft_start: RequestKey & { worldGroupId?: number; instruction?: string; chapterCount?: number; wordsPerChapter?: number }
  storyforge_longform_draft_continue: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_longform_draft_read: RequestKey & { runId: number; expectedLastSequence: number; part:
    { kind: 'outline' } | { kind: 'manuscript' } | { kind: 'chapter'; chapter: number } | { kind: 'original'; chapter: number | null; attempt: number } }
  storyforge_longform_draft_control: RequestKey & { runId: number; control:
    { action: 'pause-after-step' | 'stop-current-request'; generation: number } | { action: 'end'; expectedLastSequence: number } }
  storyforge_longform_draft_adopt: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_longform_book_list: { worldGroupId?: number; beforeRunId?: number }
  storyforge_longform_completion_preview: Record<string, never>
  storyforge_longform_completion_commit: RequestKey & { expectedContentHash: string }
  storyforge_longform_book_get: { runId: number; evidenceOffset?: number }
  storyforge_longform_book_start: RequestKey & { worldGroupId?: number; instruction?: string; targetWords?: number; chapterWords?: number }
  storyforge_longform_book_continue: RequestKey & { runId: number; expectedRevision: string }
  storyforge_longform_book_read: McpToolArguments['storyforge_longform_book_continue'] & { part: { kind: 'manuscript' }
    | { kind: 'candidate'; sectionRunId: number; stepId: string }
    | { kind: 'original'; sectionRunId: number; stepId: string; attempt: number; contentHash: string } }
  storyforge_longform_book_control: RequestKey & { runId: number; control: { action: 'pause-after-step' | 'stop-current-request' }
    | { action: 'end'; expectedRevision: string } }
  storyforge_longform_book_adopt: McpToolArguments['storyforge_longform_book_continue'] & { candidateHash: string }
  storyforge_longform_conversation_status: { worldGroupId?: number; beforeSequence?: number }
  storyforge_longform_conversation_read: RequestKey & { worldGroupId?: number; expectedRevision: string; eventId: number }
  storyforge_longform_conversation_send: RequestKey & { worldGroupId?: number; expectedRevision: string; request: string;
    mode: { kind: 'plan' } | { kind: 'discussion'; source: 'none' | 'worldview' | 'characters' | 'story-core' } }
  storyforge_longform_conversation_summary: RequestKey & { worldGroupId?: number; expectedRevision: string; summary: string }
  storyforge_longform_conversation_start: RequestKey & { worldGroupId?: number; expectedRevision: string; proposalEventId: number }
  storyforge_longform_conversation_stop: RequestKey & { worldGroupId?: number }
  storyforge_longform_conversation_run: { runId: number; worldGroupId?: number }
  storyforge_longform_conversation_resume: RequestKey & McpToolArguments['storyforge_longform_conversation_run'] & { expectedRevision: string; expectedLastSequence: number }
  storyforge_longform_voice_status: { worldGroupId?: number; eventId?: number }
  storyforge_longform_voice_change: RequestKey & ExpectedRevision & { worldGroupId?: number;
    action: { kind: 'listen' | 'finish' | 'stop' | 'open-settings' | 'close-settings' } | { kind: 'speak'; eventId: number; sourceHash: string } }
  storyforge_longform_voice_transcript_read: RequestKey & { worldGroupId?: number; operationId: string; transcriptHash: string }
  storyforge_longform_candidate_get: { runId: number; candidateEventId: number; worldGroupId?: number }
  storyforge_longform_candidate_change: RequestKey & McpToolArguments['storyforge_longform_candidate_get'] & { expectedLastSequence: number; candidateHash: string;
    change: { kind: 'edit'; draft: string } | { kind: 'adopt' } | { kind: 'reject'; reason?: string } }
  storyforge_short_novel_expand: RequestKey & { expectedRevision: string }
  storyforge_work_cover_export: RequestKey & { expectedUpdatedAt: number; coverHash: string }
  storyforge_work_cover_upload: RequestKey & { expectedUpdatedAt: number }
  storyforge_work_cover_remove: RequestKey & { expectedUpdatedAt: number }
  storyforge_work_cover_image_get: Record<string, never>
  storyforge_work_cover_image_run: { runId: number }
  storyforge_work_cover_image_generate: RequestKey & { expectedWorkUpdatedAt: number; expectedDraftRevision: number | null; prompt: string }
  storyforge_work_cover_image_read: RequestKey & { artifact:
    { kind: 'candidate-image'; assetId: number; blobHash: string } | { kind: 'draft'; draftId: number; briefHash: string } |
    { kind: 'retained-response' | 'provider-receipt' | 'input-manifest'; runId: number; contentHash: string } }
  storyforge_work_cover_image_select: RequestKey & { draftId: number; expectedDraftRevision: number; expectedWorkUpdatedAt: number; assetId: number; blobHash: string }
  storyforge_work_cover_image_adopt: McpToolArguments['storyforge_work_cover_image_select']
  storyforge_work_cover_image_stop: RequestKey & { runId: number; expectedRevision: string }
  storyforge_work_cover_image_recover: McpToolArguments['storyforge_work_cover_image_stop'] & { recovery: { kind: 'materialize' } |
    { kind: 'repair'; draftId: number; expectedDraftRevision: number; expectedWorkUpdatedAt: number } }
  storyforge_work_task_center_list: { filter?: 'all' | 'attention' | 'running' | 'done'; offset?: number }
  storyforge_work_task_center_get: { runId: number; beforeSequence?: number }
  storyforge_work_task_center_open: RequestKey & { runId: number; expectedLastSequence: number; view: 'task' | 'workbench' }
  storyforge_character_lifecycle_source: CharacterLifecycleSource
  storyforge_character_lifecycle_generate: RequestKey & CharacterLifecycleSource & { sourceHash: string; authorInstruction?: string }
  storyforge_character_lifecycle_get: { runId: number }
  storyforge_character_lifecycle_candidate_read: CharacterLifecycleCandidateRef
  storyforge_character_lifecycle_response_read: RequestKey & { runId: number; expectedLastSequence: number; responseHash: string }
  storyforge_character_lifecycle_revise: CharacterLifecycleCandidateRef & { fields: { reason?: string; ending?: string; activeChapterRange?: string } }
  storyforge_character_lifecycle_decide: CharacterLifecycleCandidateRef & { decision: 'adopt' | 'reject' }
  storyforge_project_folder_snapshot_get: Record<string, never>
  storyforge_project_folder_snapshot_save: RequestKey & { expectedSha256: string | null }
  storyforge_project_folder_bind: RequestKey & { expectedBound: boolean }
  storyforge_project_folder_reauthorize: RequestKey & { mode: 'read' | 'readwrite' }
  storyforge_project_folder_clear: RequestKey
  storyforge_project_folder_check: Record<string, never>
  storyforge_project_folder_check_read: RequestKey & { expectedPlanHash: string }
  storyforge_project_folder_sync: RequestKey & { expectedPlanHash: string }
  storyforge_project_folder_resolve_project: RequestKey & { expectedPlanHash: string }
  storyforge_project_folder_file_candidates: RequestKey & { expectedPlanHash: string; includeConflicts?: boolean }
  storyforge_project_folder_file_adopt: RequestKey & { expectedPlanHash: string; strategy: 'file-changes' | 'files-win-conflicts' }
  storyforge_project_folder_missing_chapters_delete: RequestKey & { expectedPlanHash: string; recoverOperationId?: string }
  storyforge_library_open: RequestKey & { itemType: 'work' | 'world'; itemId: number; workspaceUid: string;
    expectedUpdatedAt: number; destination?: 'workbench' | 'versions' }
  storyforge_device_memory_workspace_get: Record<string, never>
  storyforge_device_memory_workspace_set: RequestKey & ExpectedRevision & { enabled: boolean }
  storyforge_device_appearance_get: Record<string, never>
  storyforge_device_appearance_set: RequestKey & { expectedRevision: string; change: McpAppearanceChange }
  storyforge_device_account_status: Record<string, never>
  storyforge_device_account_privacy: Record<string, never>
  storyforge_device_account_control: RequestKey & { expectedRevision: string; action: 'open-login' | 'open-existing-work' | 'sign-out' }
  storyforge_device_update_status: Record<string, never>
  storyforge_device_update_control: RequestKey & { expectedRevision: string; action: 'check' | 'download' | 'install' }
  storyforge_device_prompt_asset_list: { moduleKey?: string; scope?: 'user' | 'system'; offset?: number }
  storyforge_device_prompt_asset_read: RequestKey & { templateId: number; expectedRevision: string }
  storyforge_device_prompt_asset_change: RequestKey & { change:
    | { kind: 'create'; content: Record<string, unknown> }
    | { kind: 'replace'; templateId: number; expectedRevision: string; content: Record<string, unknown> }
    | { kind: 'clone'; templateId: number; expectedRevision: string; name?: string }
    | { kind: 'activate' | 'restore-default' | 'delete'; templateId: number; expectedRevision: string } }
  storyforge_device_prompt_genres: Record<string, never>
  storyforge_device_prompt_library_change: RequestKey & { change:
    | { kind: 'genre'; genreId: string; expectedRevision: string }
    | { kind: 'templates' | 'workflows'; source: { attachmentId: string } | { json: string } }
  }
  storyforge_device_prompt_export_all: RequestKey & { library: 'templates' | 'workflows' }
  storyforge_device_workflow_list: { scope?: 'user' | 'system'; offset?: number }
  storyforge_device_workflow_read: RequestKey & { workflowId: number; expectedRevision: string }
  storyforge_device_workflow_change: RequestKey & { change:
    | { kind: 'create'; content: Record<string, unknown> }
    | { kind: 'replace'; workflowId: number; expectedRevision: string; content: Record<string, unknown> }
    | { kind: 'clone'; workflowId: number; expectedRevision: string; name?: string }
    | { kind: 'delete'; workflowId: number; expectedRevision: string } }
  storyforge_device_model_config_get: Record<string, never>
  storyforge_device_model_usage: { projectId?: number; since?: number; detail?: { offset?: number; limit?: number; revision?: string } }
  storyforge_device_usage_clear_preview: { target: import('../../src/lib/ai/usage-log').AIUsageClearTarget }
  storyforge_device_usage_clear: RequestKey & McpToolArguments['storyforge_device_usage_clear_preview'] & { expectedRevision: string }
  storyforge_device_codex_status: Record<string, never>
  storyforge_device_codex_control: RequestKey & { expectedRevision: string;
    action: { kind: 'login' } | { kind: 'disconnect'; connectionRevision: string } }
  storyforge_device_model_connection_test: RequestKey & { expectedRevision: string }
  storyforge_device_model_connection_edit: RequestKey & { expectedRevision: string; connection: 'chat' | 'embedding' }
  storyforge_device_model_metadata_refresh: RequestKey & { expectedRevision: string;
    metadata: { kind: 'models'; offset?: number } | { kind: 'capacity' } }
  storyforge_device_model_config_change: RequestKey & { expectedRevision: string; change:
    | { kind: 'preset-create'; name: string } | { kind: 'preset-rename'; presetId: string; name: string }
    | { kind: 'preset-apply' | 'preset-update' | 'preset-delete'; presetId: string }
    | { kind: 'task-route'; taskKind: string; presetId: string | null }
    | { kind: 'atlas-image'; connection: { presetId: string; protocol: 'agnes' | 'openai-edit' | 'gemini-interactions'
        model: string; capability: 'unknown' | 'text' | 'vision' | 'text-to-image' | 'reference-image' } | null }
    | { kind: 'cover-preset'; presetId: string | null }
    | { kind: 'temperature'; value: number }
    | { kind: 'team-budget'; profile: 'economy' | 'balanced' | 'expanded' | 'service-capacity' }
    | { kind: 'embedding-enabled'; enabled: boolean }
    | { kind: 'remember-credential'; enabled: boolean }
    | { kind: 'usage-rate'; value: number } }
  storyforge_workspace_get: Record<string, never>
  storyforge_workshop_status: Record<string, never>
  storyforge_workshop_safe_mode: RequestKey & { enabled: boolean; expectedSafeMode: boolean }
  storyforge_workshop_open: RequestKey & { page: 'discover' | 'installed'; enablePreview?: boolean }
  storyforge_workshop_catalog: { query?: string; kind?: 'feature' | 'content' | 'bundle'; offset?: number }
  storyforge_workshop_community_catalog: RequestKey & McpToolArguments['storyforge_workshop_catalog'] & { address: string }
  storyforge_workshop_installed: { pluginId?: string; offset?: number }
  storyforge_workshop_install_file: RequestKey
  storyforge_workshop_install_catalog: RequestKey & { source: { kind: 'official' } | { kind: 'community'; address: string };
    expectedRevision: string; pluginId: string; version: string; digest: string }
  storyforge_workshop_uninstall: RequestKey & { packageId: number; digest: string }
  storyforge_extension_scope: { owner: 'work' | 'world'; offset?: number }
  storyforge_extension_history: { owner: 'work' | 'world'; profileId: number; offset?: number }
  storyforge_extension_records: { owner: 'work' | 'world'; profileId: number; afterRecordId?: number }
  storyforge_extension_record_read: RequestKey & { owner: 'work' | 'world'; profileId: number; recordId: number;
    expectedGeneration: number; expectedRevision: number }
  storyforge_extension_tool_runs: { owner: 'work' | 'world'; beforeRunId?: number }
  storyforge_extension_tool_get: { owner: 'work' | 'world'; runId: number }
  storyforge_extension_tool_start: RequestKey & { owner: 'work' | 'world'; profileId: number; expectedProfileRevision: number;
    connectorId: string; tool: string; input: Record<string, Json> }
  storyforge_extension_tool_read: RequestKey & McpToolArguments['storyforge_extension_tool_get'] & { expectedSequence: number }
  storyforge_extension_tool_task: McpToolArguments['storyforge_extension_tool_read'] & { action: 'query' | 'cancel' }
  storyforge_extension_tool_stop_wait: { operationId: string }
  storyforge_extension_ai_runs: { owner: 'work' | 'world'; beforeRunId?: number }
  storyforge_extension_ai_get: { owner: 'work' | 'world'; runId: number }
  storyforge_extension_ai_start: RequestKey & { owner: 'work' | 'world'; profileId: number; expectedProfileRevision: number;
    taskId: string; recordKey: string; instruction: string }
  storyforge_extension_ai_read: RequestKey & McpToolArguments['storyforge_extension_ai_get'] & { expectedSequence: number;
    content: 'response' | 'draft' | 'adopted' }
  storyforge_extension_ai_change: RequestKey & McpToolArguments['storyforge_extension_ai_get'] & { expectedSequence: number;
    change: { kind: 'edit'; draft: string } | { kind: 'adopt'; authorText?: string } | { kind: 'discard' } | { kind: 'stop' } }
  storyforge_extension_publication_preview: { profileId: number; expectedProfileRevision: number; selection:
    { kind: 'world-semantics'; semanticId: string; recordKeys: string[] } | { kind: 'rule-pack'; ruleId: string } }
  storyforge_extension_publication_apply: RequestKey & McpToolArguments['storyforge_extension_publication_preview'] & { expectedPreviewHash: string }
  storyforge_extension_publication_read: RequestKey & { owner: 'work' | 'world'; publicationOperationId: string }
  storyforge_extension_open: RequestKey & { owner: 'work' | 'world'; page: 'installed' | 'workbench' | 'tools' | 'ai' }
  storyforge_extension_change: RequestKey & { owner: 'work' | 'world'; expectedRevision: string; change:
    { kind: 'enable'; packageId: number; digest: string } | { kind: 'disable'; profileId: number }
    | { kind: 'upgrade'; profileId: number; packageId: number; digest: string }
    | { kind: 'restore'; profileId: number; generation: number } }
  storyforge_world_work_list: { offset?: number }
  storyforge_world_work_select: RequestKey & { expectedRevision: string; selection:
    { kind: 'create'; title: string } | { kind: 'activate'; workId: number } }
  storyforge_world_work_receipt: { operationId: string }
  storyforge_workspace_deletion_preview: { target: WorkspaceDeletionTargetV1 }
  storyforge_workspace_delete: RequestKey & { target: WorkspaceDeletionTargetV1; expectedRevision: string }
  storyforge_workspace_deletion_receipt: { operationId: string }
  storyforge_workspace_open: RequestKey & { page: 'workbench' | 'settings' | 'versions' | 'backups' | 'map' | 'geography' }
  storyforge_workspace_section_list: Record<string, never>
  storyforge_workspace_section_open: RequestKey & { sectionId: string }
  storyforge_workspace_search: RequestKey & { query: string; kind?: 'all' | 'works' | 'worlds' | 'chapters' | 'characters' | 'settings' }
  storyforge_workspace_update_metadata: RequestKey & { expectedUpdatedAt: number; title?: string; description?: string }
  storyforge_work_info_get: Record<string, never>
  storyforge_work_info_description_read: RequestKey & { expectedUpdatedAt: number }
  storyforge_work_info_update: RequestKey & { expectedUpdatedAt: number;
    patch: { title?: string; description?: string; genres?: string[]; targetWordCount?: number } }
  storyforge_workspace_create: RequestKey & {
    product: 'longform' | 'short-novel' | 'world-engine' | 'character-interaction' | 'ai-town' | 'avg' | 'ttrpg'
    title: string
    description?: string
    targetWordCount?: number
    tabletopFormat?: 'scripted' | 'open'
    chatMode?: 'classic' | 'story-preview'
  }
  storyforge_workspace_create_motion_drama: RequestKey & { title: string; target?: MotionTargetSettings; source: { mode: 'premise' | 'manuscript'; text: string } }
  storyforge_workspace_create_motion_drama_from_file: RequestKey & { title: string; target?: MotionTargetSettings }
  storyforge_workspace_create_adaptation_from_original: RequestKey & { creation:
    | { source: 'text'; title: string; target: Exclude<AdaptationTarget, { medium: 'motion-drama' }>; text: string }
    | { source: 'file'; title: string; target: Exclude<AdaptationTarget, { medium: 'motion-drama' }> }
    | { source: 'resume'; operationId: string }
  }
  storyforge_project_import_backup: RequestKey
  storyforge_project_import_workspace_package: RequestKey & { recoverOperationId?: string }
  storyforge_project_import_folder: RequestKey & { recoverOperationId?: string }
  storyforge_project_import_backup_folder: RequestKey & { recoverOperationId?: string }
  storyforge_project_import_original: RequestKey & { source?: 'file' | 'paste' }
  storyforge_project_import_world_package: RequestKey
  storyforge_work_append_original: McpToolArguments['storyforge_project_import_original']
  storyforge_document_import_list: { beforeSessionId?: number }
  storyforge_document_import_get: { sessionId: number; offset?: number }
  storyforge_document_import_prepare: McpToolArguments['storyforge_project_import_original'] & {
    target: { kind: 'project'; worldGroupId?: number } | { kind: 'reference'; depth?: 'quick' | 'deep' }; manualChunkChars?: number
  }
  storyforge_document_import_parse_next: RequestKey & { sessionId: number; chunkIndex: number; sourceTextHash: string }
  storyforge_document_import_candidate_read: RequestKey & { sessionId: number; chunkIndex: number; candidateHash: string }
  storyforge_document_import_response_export: RequestKey & { sessionId: number; chunkIndex: number; runId: number }
  storyforge_document_import_candidate_adopt: McpToolArguments['storyforge_document_import_candidate_read'] & {
    reviewedResult?: Omit<UnifiedParseResult, 'codexCandidates'>
  }
  storyforge_document_import_reference_analysis_start: RequestKey & { sessionId: number; expectedUpdatedAt: number }
  storyforge_document_import_apply_to_project: RequestKey & { sessionId: number; expectedUpdatedAt: number; worldGroupId?: number }
  storyforge_document_import_apply_to_reference: RequestKey & { sessionId: number; expectedUpdatedAt: number; depth: 'quick' | 'deep'; recoverOperationId?: string }
  storyforge_document_import_codex_review: RequestKey & { sessionId: number; expectedUpdatedAt: number; worldGroupId?: number }
  storyforge_document_import_codex_adopt: McpToolArguments['storyforge_document_import_codex_review'] & {
    selection: 'all' | Array<{ index: number; categoryRef?: string; name?: string; summary?: string; description?: string }>
  }
  storyforge_document_import_cancel: RequestKey & { sessionId: number; expectedUpdatedAt: number }
  storyforge_document_import_clear: RequestKey & { sessionId: number; expectedUpdatedAt: number }
  storyforge_document_import_report_export: RequestKey & { sessionId: number; expectedUpdatedAt: number }
  storyforge_document_import_original_export: RequestKey & { sessionId: number; expectedSha256?: string }
  storyforge_document_import_original_restore: McpToolArguments['storyforge_project_import_original'] & { sessionId: number; expectedUpdatedAt: number }
  storyforge_document_reference_list: { afterReferenceId?: number }
  storyforge_document_reference_read: RequestKey & { referenceId: number; expectedUpdatedAt: number }
  storyforge_document_reference_imported_read: McpToolArguments['storyforge_document_reference_read'] & {
    sections?: ('worldview' | 'characters' | 'outline')[]
  }
  storyforge_document_reference_edit: McpToolArguments['storyforge_document_reference_read'] & { changes: { title?: string; author?: string;
    type?: 'story' | 'style' | 'historical'; note?: string } }
  storyforge_document_reference_remove: McpToolArguments['storyforge_document_reference_read']
  storyforge_document_reference_analysis_list: { referenceId: number; offset?: number }
  storyforge_document_reference_analysis_prepare: RequestKey & { referenceId: number; expectedUpdatedAt: number; depth: 'quick' | 'deep';
    sourceKind: 'own-work' | 'authorized' | 'public-domain' | 'research' | 'unknown';
    usageScope: 'analysis-only' | 'creative-reference' | 'continuation-authorized'; rightsNote?: string }
  storyforge_document_reference_analysis_get: { referenceId: number; runId: number }
  storyforge_document_reference_analysis_read: RequestKey & { referenceId: number; runId: number; expectedRevision: string }
  storyforge_document_reference_analysis_activate: McpToolArguments['storyforge_document_reference_analysis_read']
  storyforge_document_reference_analysis_resume: McpToolArguments['storyforge_document_reference_analysis_read']
  storyforge_document_reference_analysis_discard: McpToolArguments['storyforge_document_reference_read'] & { runId: number; expectedRunUpdatedAt: number }
  storyforge_document_reference_derived_status: { referenceId: number; analysisRunId: number; mode: 'summary' | 'characters'; runId?: number }
  storyforge_document_reference_derived_start: RequestKey & Omit<McpToolArguments['storyforge_document_reference_derived_status'], 'runId'> & {
    inputHash: string; resume?: { runId: number; expectedLastSequence: number } }
  storyforge_document_reference_derived_read: RequestKey & Required<McpToolArguments['storyforge_document_reference_derived_status']> & {
    artifact: { kind: 'candidate'; candidateHash: string } | { kind: 'original'; contentHash: string } }
  storyforge_document_reference_derived_decide: RequestKey & Required<McpToolArguments['storyforge_document_reference_derived_status']> & {
    expectedLastSequence: number; decision: { kind: 'adopt'; candidateHash: string; resumeOperationId?: string }
      | { kind: 'reject'; candidateHash: string } | { kind: 'abandon' } }
  storyforge_project_export_backup: RequestKey
  storyforge_project_export_workspace_package: RequestKey
  storyforge_project_cloud_backup_status: Record<string, never>
  storyforge_project_cloud_backup_revisions: Record<string, never>
  storyforge_project_cloud_backup_restore: RequestKey & { revision?: string }
  storyforge_project_cloud_backup_upload: RequestKey
  storyforge_project_cloud_backup_end_waiting: RequestKey & { reference: string }
  storyforge_community_publications_list: { kind?: 'novel' | 'book-analysis'; q?: string; offset?: number }
  storyforge_community_publication_get: { slug: string }
  storyforge_community_publication_contents: { slug: string; offset?: number; limit?: number;
    selection: { kind: 'chapters' } | { kind: 'entries'; dimension: number } }
  storyforge_community_publication_read: { slug: string;
    selection: { kind: 'chapter'; index: number } | { kind: 'entry'; dimension: number; index: number } | { kind: 'commentary' };
    continuation?: { part: number; offset: number; revision: { id: string; sha256: string };
      source: { slug: string; section: number; entry: number } } }
  storyforge_community_work_preview: { selection: { kind: 'novel'; chapterIds: number[]; includeDescription?: boolean; includeGenres?: boolean }
    | { kind: 'book-analysis'; referenceId: number; runId: number; chunkIndices: number[]; dimensions: string[]; authorCommentary?: string } }
  storyforge_community_work_submit: McpToolArguments['storyforge_community_work_preview'] & RequestKey & {
    expectedSha256: string; publicPenName: string; license: 'all-rights-reserved' | 'cc-by-4.0' }
  storyforge_device_community_works_list: Record<string, never>
  storyforge_device_community_works_get: { submissionId: string }
  storyforge_device_community_works_action: RequestKey & { submissionId: string; sha256: string; expectedUpdatedAt: string;
    action: { kind: 'withdraw' } | { kind: 'appeal'; reason: string } }
  storyforge_community_creator_status: { beforeReleaseId?: number; releaseId?: number; listingOffset?: number }
  storyforge_community_creator_preview: Release
  storyforge_community_creator_submit: RequestKey & Release & { expectedBundleHash: string; revision?: { listingId: string; expectedUpdatedAt: number }
    title: string; summary: string; amountMinor: number; allowRemix: boolean; requiresAttribution: boolean }
  storyforge_community_creator_withdraw: RequestKey & Release & { listingId: string; expectedUpdatedAt: number }
  storyforge_community_lfg_discover: { locale?: string; releaseHash?: string; includeFull?: boolean }
  storyforge_community_lfg_my_activity: Record<string, never>
  storyforge_community_lfg_host_status: { postId: string }
  storyforge_community_lfg_change: RequestKey & { recoverOperationId?: string; action:
    | { kind: 'profile'; handle: string; displayName: string; locale: string; timeZone: string; ageBand: 'unknown' | 'minor' | 'adult' }
    | { kind: 'create'; releaseHash: string; title: string; summary: string; locale: string; timeZone: string; startsAt: number;
      durationMinutes: number; playerCapacity: number; waitlistCapacity: number; audience: 'all-ages' | 'adult-only' }
    | { kind: 'apply'; postId: string; characterPreference: string; note: string }
    | { kind: 'decide'; postId: string; applicationId: string; decision: 'accept' | 'decline' }
    | { kind: 'close'; postId: string; status: 'closed' | 'cancelled' }
    | { kind: 'attendance'; postId: string; applicationId: string; status: 'confirmed' | 'no-show' }
    | { kind: 'promote'; postId: string; absentApplicationId: string; replacementApplicationId: string }
    | { kind: 'bind'; postId: string; releaseHash: string; roomId: string; bindings: { applicationId: string; actorKey: string }[] } }
  storyforge_community_lfg_prepare_room: RequestKey & { applicationId: string; releaseHash: string }
  storyforge_ttrpg_online_room_status: { sessionId?: number; roomId?: string }
  storyforge_ttrpg_online_room_events: { sessionId: number; roomId: string; afterSequence?: number; limit?: number }
  storyforge_ttrpg_online_room_members: { sessionId: number; roomId: string }
  storyforge_ttrpg_online_room_manage: RequestKey & { sessionId: number; roomId: string; expectedCursor: number;
    action: import('../../src/lib/online/room-management').OnlineRoomManagementAction }
  storyforge_ttrpg_online_room_connect: RequestKey & { sessionId: number; roomId: string; mode: 'create' | 'join' | 'resume' }
  storyforge_ttrpg_online_room_command: RequestKey & { sessionId: number; roomId: string;
    expectedCursor: number; kind: OnlineRoomCommandKindV1; actorKey?: string | null; payload: Record<string, unknown> }
  storyforge_ttrpg_online_room_connection: RequestKey & { sessionId: number; roomId: string; action: 'recover' | 'leave' }
  storyforge_device_feedback_list: Record<string, never>
  storyforge_device_feedback_get: { feedbackId: string }
  storyforge_device_feedback_diagnostics: RequestKey
  storyforge_device_feedback_submit: RequestKey & { screenshotCount?: number; followup?: boolean; recoverOperationId?: string;
    form: { title: string; module: string; description: string; expected: string; extra?: string } & (
      { kind: 'bug'; steps: string; actual: string; browser?: string; model?: string; includeDiagnostics?: boolean }
      | { kind: 'feature'; requestType?: '功能改进' | '新增功能' | '体验优化' | '其他'; workflow?: string; workaround?: string; references?: string }) }
  storyforge_device_feedback_action: RequestKey & { action: { kind: 'refresh-inbox' }
    | { kind: 'refresh' | 'mark-read' | 'stop-followup' | 'clear-unavailable'; feedbackId: string; expectedRevision: string } }
  storyforge_device_cloud_backup_status: Record<string, never>
  storyforge_device_cloud_backup_list: { page?: number }
  storyforge_device_cloud_backup_revisions: { backupRef: string }
  storyforge_device_cloud_backup_restore: RequestKey & { backupRef: string; revision?: string }
  storyforge_device_cloud_backup_control: RequestKey & ExpectedRevision & { change: { kind: 'connect' } | { kind: 'disconnect' } | { kind: 'automatic'; enabled: boolean } }
  storyforge_project_auto_snapshot_status: Record<string, never>
  storyforge_project_auto_snapshot_retry: RequestKey & ExpectedRevision
  storyforge_project_snapshot_list: { beforeSnapshotId?: number }
  storyforge_project_snapshot_get: { snapshotId: number }
  storyforge_project_snapshot_create: RequestKey & { label: string }
  storyforge_project_snapshot_restore: RequestKey & SnapshotIdentity
  storyforge_project_snapshot_export: RequestKey & SnapshotIdentity
  storyforge_project_snapshot_delete: RequestKey & SnapshotIdentity
  storyforge_work_export_text: RequestKey & { format: 'markdown' | 'text' }
  storyforge_work_chapter_list: { afterChapterId?: number }
  storyforge_work_editor_status: Record<string, never>
  storyforge_work_text_comparison_list: Record<string, never>
  storyforge_work_text_comparison_copy: RequestKey & ExpectedRevision & { comparisonId: string; side: 'original' | 'candidate' }
  storyforge_work_markdown_source_list: Record<string, never>
  storyforge_work_markdown_source_copy: RequestKey & ExpectedRevision & { sourceId: string }
  storyforge_work_markdown_source_view: McpToolArguments['storyforge_work_markdown_source_copy'] & { mode: 'reading' | 'source' }
  storyforge_work_markdown_source_edit_open: McpToolArguments['storyforge_work_markdown_source_copy']
  storyforge_work_editor_mode_change: RequestKey & { chapterId: number; expectedEditorRevision: string; mode: 'richtext' | 'preview' | 'source' }
  storyforge_work_editor_position_change: RequestKey & { chapterId: number; expectedEditorRevision: string;
    target: import('../../src/lib/editor/mounted-chapter-editor').ChapterEditorPositionTarget }
  storyforge_work_editor_read_selection: RequestKey & { chapterId: number; expectedEditorRevision: string }
  storyforge_work_editor_context_read: RequestKey & { chapterId: number; expectedEditorRevision: string;
    operation: import('../../src/lib/editor/mounted-chapter-editor').ChapterContextPreviewOperation }
  storyforge_work_editor_settings_search: RequestKey & ExpectedRevision & { chapterId: number; query: string;
    tab?: 'all' | 'codex' | 'character' | 'worldRule' }
  storyforge_work_editor_history: RequestKey & { chapterId: number; expectedEditorRevision: string; action: 'undo' | 'redo' }
  storyforge_work_editor_replace_selection: RequestKey & { chapterId: number; expectedEditorRevision: string; replacement: string }
  storyforge_work_editor_insert_text: RequestKey & { chapterId: number; expectedEditorRevision: string; text: string }
  storyforge_work_editor_format: RequestKey & { chapterId: number; expectedEditorRevision: string;
    format: { kind: 'bold' | 'italic' | 'strike' | 'inline-code' | 'paragraph' | 'bullet-list' | 'ordered-list' | 'blockquote'
      | 'code-block' | 'horizontal-rule' | 'hard-break' | 'indent-list' | 'outdent-list' }
      | { kind: 'heading'; level: 1 | 2 | 3 | 4 | 5 | 6 }
      | { kind: 'text-color' | 'background-color'; color: string | null } }
  storyforge_work_layout_get: { panel: 'outline' | 'chapters' }
  storyforge_work_layout_change: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_layout_get'] & {
    change: { kind: 'expand' | 'collapse' } | { kind: 'resize'; width: number } }
  storyforge_work_chapter_read: RequestKey & ExpectedRevision & { chapterId: number; format: 'html' | 'markdown' | 'text' }
  storyforge_work_chapter_perspective_get: { chapterId: number }
  storyforge_work_chapter_perspective_change: RequestKey & ExpectedRevision & { chapterId: number; characterId: number | null }
  storyforge_work_chapter_open: RequestKey & ExpectedRevision & { outlineNodeId: number; openEditor?: boolean }
  storyforge_work_chapter_save: RequestKey & ExpectedRevision & { chapterId: number; workflow?: 'compare-polish'; body: { format: 'text' | 'markdown'; content: string } }
  storyforge_work_chapter_status_change: RequestKey & ExpectedRevision & { chapterId: number; status: ChapterStatus }
  storyforge_work_note_list: { filter?: { kind: 'all' | 'work' } | { kind: 'chapter'; chapterId: number };
    cursor?: { afterNoteId: number; expectedRevision: string } }
  storyforge_work_note_get: { target: WorkNoteTarget }
  storyforge_work_note_read: RequestKey & ExpectedRevision & { target: WorkNoteTarget }
  storyforge_work_note_change: RequestKey & { change: WorkNoteChange }
  storyforge_story_core_fields: Record<string, never>
  storyforge_story_core_field_read: RequestKey & ExpectedRevision & StoryCoreField
  storyforge_story_core_field_save: McpToolArguments['storyforge_story_core_field_read'] & { value: string }
  storyforge_story_core_generation_source: { worldGroupId?: number }
  storyforge_story_core_generate: RequestKey & ExpectedRevision & StoryCoreField & { worldGroupId?: number; sourceHash: string;
    mode: 'expand' | 'rewrite' | 'polish'; authorInstruction?: string }
  storyforge_story_core_task_get: { runId: number }
  storyforge_story_core_candidate_read: RequestKey & StoryCoreCandidate
  storyforge_story_core_response_read: RequestKey & StoryCoreRun & { responseHash: string }
  storyforge_story_core_candidate_revise: RequestKey & StoryCoreCandidate & { value: string }
  storyforge_story_core_candidate_decide: RequestKey & StoryCoreCandidate & { decision: 'adopt' | 'reject' }
  storyforge_work_outline_list: { afterNodeId?: number }
  storyforge_work_outline_read: RequestKey & ExpectedRevision & { nodeId: number }
  storyforge_work_outline_review: RequestKey & ExpectedRevision & { action:
    { kind: 'diagnose'; volumeId: number; question?: string; instruction?: string }
    | { kind: 'rewrite'; attachmentId: string; issueId: string; suggestion?: string }
    | { kind: 'apply'; attachmentId: string; changeIds: string[] } }
  storyforge_work_outline_write: RequestKey & ExpectedRevision & { change:
    | { type: 'add'; kind: 'volume' | 'arc' | 'storyBlock' | 'chapter'; parentId: number | null; title: string; summary: string; worldGroupId?: number }
    | { type: 'edit'; nodeId: number; title: string; summary: string }
    | { type: 'move'; nodeId: number; parentId: number | null; position: number }
    | { type: 'reorder'; nodeIds: number[] }
    | { type: 'remove' | 'clear-volume-chapters'; nodeId: number } }
  storyforge_work_outline_generation_get: { runId?: number }
  storyforge_work_outline_generation_start: RequestKey & ExpectedRevision & { instruction?: string;
    prompt?: McpToolArguments['storyforge_history_text_run_start']['prompt'];
    target: { kind: 'volumes' } | { kind: 'single-volume'; volumeId: number } |
      { kind: 'chapters'; volumeId: number } | { kind: 'single-chapter'; chapterId: number } }
  storyforge_work_outline_generation_read: McpToolArguments['storyforge_history_text_run_read']
  storyforge_work_outline_generation_change: RequestKey & { runId: number; expectedLastSequence: number;
    decision: { kind: 'adopt' | 'reject'; candidateHash: string } | { kind: 'stop' } }
  storyforge_work_outline_batch_get: { batchGroupId?: string }
  storyforge_work_outline_batch_start: RequestKey & ExpectedRevision & { volumeIds?: number[]; instruction?: string;
    prompt?: McpToolArguments['storyforge_history_text_run_start']['prompt'] }
  storyforge_work_outline_batch_read: McpToolArguments['storyforge_history_text_run_read'] & { batchGroupId: string }
  storyforge_work_outline_batch_change: RequestKey & ExpectedRevision & { batchGroupId: string; decision: 'adopt' | 'reject' | 'stop' }
  storyforge_work_outline_chunked_get: { volumeId: number; sessionId?: string }
  storyforge_work_outline_chunked_start: RequestKey & ExpectedRevision & { volumeId: number; totalChapters: number;
    blockCount?: number; wordsPerChapter?: number; enableNarrativeEngine?: boolean; instruction?: string }
  storyforge_work_outline_chunked_read: RequestKey & { volumeId: number; sessionId: string; expectedLastSequence: number;
    part: { kind: 'direction'; choiceId: string } | { kind: 'candidate'; runId: number; candidateHash: string }
      | { kind: 'response'; runId: number } }
  storyforge_work_outline_chunked_change: RequestKey & { volumeId: number; sessionId: string; expectedLastSequence: number;
    decision: { kind: 'choose'; choiceId: string } | { kind: 'favorite'; choiceId: string; favorite: boolean }
      | { kind: 'regenerate' | 'resume' | 'stop' | 'dismiss' } | { kind: 'adopt'; candidateHash: string } }
  storyforge_work_scene_outline_get: { nodeId: number }
  storyforge_work_scene_outline_read: RequestKey & ExpectedRevision & { nodeId: number }
  storyforge_work_scene_outline_acknowledge_summary: RequestKey & ExpectedRevision & { nodeId: number }
  storyforge_work_scene_outline_coordination_get: { chapterId: number }
  storyforge_work_scene_outline_coordination_apply: RequestKey & ExpectedRevision & { chapterId: number; priority: 'outline' | 'beats' }
  storyforge_work_scene_outline_workshop_get: { nodeId: number }
  storyforge_work_scene_outline_workshop_read: RequestKey & { nodeId: number; expectedRevision: string; part: {
    kind: 'draft' | 'prompt' | 'confirmed' | 'attempt'; hash: string
  } }
  storyforge_work_scene_outline_workshop_generate: RequestKey & { nodeId: number; expectedRevision: string; messageEdits?: string[] }
  storyforge_work_scene_outline_workshop_change: RequestKey & { nodeId: number; expectedRevision: string; change:
    | { kind: 'open' } | { kind: 'close' } | { kind: 'adopt' }
    | { kind: 'retry-source' | 'preview-prompt' | 'dismiss-prompt' | 'confirm-step' | 'stop' }
    | { kind: 'set-transparent'; enabled: boolean }
    | { kind: 'edit-draft'; text: string }
    | { kind: 'restore-attempt'; index: number }
    | { kind: 'rewind'; stage: 'scan' | 'motivation' | 'collision' | 'quality' | 'scenes' }
  }
  storyforge_work_scene_outline_batch_get: { runId?: number }
  storyforge_work_scene_outline_batch_start: RequestKey & ExpectedRevision & { nodeIds?: number[] }
  storyforge_work_scene_outline_batch_read: RequestKey & { runId: number; expectedLastSequence: number; nodeId: number;
    part: { kind: 'candidate'; candidateHash: string } | { kind: 'response' } }
  storyforge_work_scene_outline_batch_change: RequestKey & { runId: number; expectedLastSequence: number;
    decision: { kind: 'adopt' | 'reject'; nodeId: number; candidateHash: string } | { kind: 'stop' } }
  storyforge_work_scene_outline_write: RequestKey & ExpectedRevision & { nodeId: number; change:
    | { type: 'add'; scene: Partial<SceneFields> & Pick<SceneFields, 'title'> }
    | { type: 'edit'; sceneId: string; fields: Partial<SceneFields> }
    | { type: 'remove'; sceneId: string } }
  storyforge_character_list: { afterCharacterId?: number }
  storyforge_character_read: RequestKey & ExpectedRevision & { characterId: number }
  storyforge_character_create: RequestKey & ExpectedRevision & { name: string; axes: CharacterAxes; fields?: CharacterFields }
  storyforge_character_generation_source: { worldGroupId?: number }
  storyforge_character_generation_start: RequestKey & ExpectedRevision & { worldGroupId?: number; authorInstruction?: string;
    dimensions?: import('../../src/lib/character/character-dimensions').CharacterDimensionKey[];
    prompt?: { parameterValues?: Record<string, unknown>; systemOverride?: string; userOverride?: string } }
  storyforge_character_generation_get: { runId: number }
  storyforge_character_generation_read: McpToolArguments['storyforge_work_character_driven_run_read']
  storyforge_character_generation_change: McpToolArguments['storyforge_work_character_driven_run_change']
  storyforge_character_update: McpToolArguments['storyforge_character_read'] & { fields: CharacterFields }
  storyforge_character_remove: McpToolArguments['storyforge_character_read']
  storyforge_character_supplement_source: { characterId: number; worldGroupId?: number }
  storyforge_character_supplement_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_character_supplement_source'] & {
    dimensions: import('../../src/lib/character/character-dimensions').CharacterDimensionKey[]; useEvidence: boolean; authorInstruction?: string }
  storyforge_character_supplement_get: { runId: number }
  storyforge_character_supplement_read: McpToolArguments['storyforge_work_character_driven_run_read']
  storyforge_character_supplement_change: McpToolArguments['storyforge_work_character_driven_run_change']
  storyforge_work_storyline_progress_source: { chapterId: number; worldGroupId?: number }
  storyforge_work_storyline_progress_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_storyline_progress_source']
  storyforge_work_storyline_progress_get: { runId: number }
  storyforge_work_storyline_progress_read: McpToolArguments['storyforge_work_character_driven_run_read']
  storyforge_work_storyline_progress_change: McpToolArguments['storyforge_work_character_driven_run_change']
  storyforge_character_relation_list: { afterRelationId?: number }
  storyforge_character_relation_graph_source: { worldGroupId?: number }
  storyforge_character_relation_graph_read: RequestKey & ExpectedRevision & { worldGroupId?: number }
  storyforge_character_relation_read: RequestKey & ExpectedRevision & { relationId: number }
  storyforge_character_relation_create: RequestKey & ExpectedRevision & { fields: RelationFields }
  storyforge_character_relation_update: McpToolArguments['storyforge_character_relation_read'] & { fields: Partial<RelationFields> }
  storyforge_character_relation_remove: McpToolArguments['storyforge_character_relation_read']
  storyforge_character_relation_extract_source: { worldGroupId?: number }
  storyforge_character_relation_extract_start: RequestKey & ExpectedRevision & { worldGroupId?: number; authorInstruction?: string }
  storyforge_character_relation_extract_get: { runId: number }
  storyforge_character_relation_extract_read: McpToolArguments['storyforge_work_character_driven_run_read']
  storyforge_character_relation_extract_change: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string;
    decision: { kind: 'adopt'; indexes: number[] } | { kind: 'resume'; originalOperationId: string } | { kind: 'reject' } }
  storyforge_story_arc_list: { afterArcId?: number }
  storyforge_story_arc_read: RequestKey & ExpectedRevision & { arcId: number }
  storyforge_story_arc_create: RequestKey & ExpectedRevision & { fields: StoryArcFields; worldGroupId?: number }
  storyforge_story_arc_update: McpToolArguments['storyforge_story_arc_read'] & { fields: Partial<StoryArcFields> }
  storyforge_story_arc_remove: McpToolArguments['storyforge_story_arc_read']
  storyforge_story_arc_stage_edit: McpToolArguments['storyforge_story_arc_read'] & { edit: StoryStageEdit }
  storyforge_story_arc_source: { worldGroupId?: number }
  storyforge_story_arc_generate: RequestKey & { worldGroupId?: number; sourceHash: string; action: StoryArcModelAction; authorInstruction: string }
  storyforge_story_arc_run_get: Pick<StoryArcRun, 'runId'>
  storyforge_story_arc_candidate_read: RequestKey & StoryArcCandidate
  storyforge_story_arc_response_read: RequestKey & StoryArcRun & { responseHash: string }
  storyforge_story_arc_candidate_revise: RequestKey & StoryArcCandidate & { draft: string }
  storyforge_story_arc_candidate_decide: RequestKey & StoryArcCandidate & { decision: 'adopt' | 'reject' }
  storyforge_node_catalog: { afterTemplateId?: string; includeExperimental?: boolean }
  storyforge_node_flow_list: { afterFlowId?: number }
  storyforge_node_flow_active: Record<string, never>
  storyforge_node_flow_open: RequestKey & ExpectedRevision & { flowId: number }
  storyforge_node_context_catalog: ExpectedRevision & { flowId: number; nodeId: string; catalog: 'registered' | 'exact'; afterFieldKey?: string; catalogRevision?: string }
  storyforge_node_character_targets: ExpectedRevision & { flowId: number; nodeId: string; afterDocumentId?: string; catalogRevision?: string }
  storyforge_node_prompt_catalog: ExpectedRevision & { flowId: number; nodeId: string; query?: string; afterTemplateId?: number; catalogRevision?: string }
  storyforge_node_quality_revision_source: ExpectedRevision & { flowId: number; nodeId: string }
  storyforge_node_flow_read: RequestKey & ExpectedRevision & { flowId: number }
  storyforge_node_flow_create: RequestKey & ExpectedRevision & { worldGroupId?: number; preset: NodeGraphPreset }
  storyforge_node_flow_edit: McpToolArguments['storyforge_node_flow_read'] & { edit: NodeGraphEdit }
  storyforge_node_flow_remove: McpToolArguments['storyforge_node_flow_read']
  storyforge_node_workflow_experiment: RequestKey & McpToolArguments['storyforge_node_legacy_workflow_preview'] & {
    previousAttachmentId?: string; stepId?: string
    change: { kind: 'run'; userInput?: string } | { kind: 'skip' } | { kind: 'edit'; output: string }
  }
  storyforge_node_legacy_workflow_preview: { workflowId: number; workflowRevision: string; worldGroupId?: number }
  storyforge_node_legacy_workflow_copy: RequestKey & McpToolArguments['storyforge_node_legacy_workflow_preview'] & { previewHash: string }
  storyforge_node_run_list: { flowId: number; afterRunId?: number }
  storyforge_node_run_plan: ExpectedRevision & { flowId: number; targetNodeId?: string;
    rerun?: ExpectedRevision & { mode: 'stale' | 'target'; runId: number } }
  storyforge_node_run_start: RequestKey & McpToolArguments['storyforge_node_run_plan'] & { planHash: string }
  storyforge_node_run_model_start: McpToolArguments['storyforge_node_run_start']
  storyforge_node_run_recover: RequestKey & ExpectedRevision & { flowId: number; flowRevision: string; runId: number }
  storyforge_node_run_resume_plan: Omit<McpToolArguments['storyforge_node_run_recover'], 'requestKey'>
  storyforge_node_run_resume: McpToolArguments['storyforge_node_run_recover'] & { planHash: string }
  storyforge_node_run_control_status: { flowId: number; runId: number }
  storyforge_node_run_control: RequestKey & McpToolArguments['storyforge_node_run_control_status'] & { executionId: string; action: 'pause' | 'cancel' }
  storyforge_node_run_read: RequestKey & ExpectedRevision & { flowId: number; runId: number; part: 'inputs' | 'results' | 'plan' | 'graph' }
  storyforge_node_candidate_get: ExpectedRevision & { flowId: number; runId: number; nodeId: string }
  storyforge_node_candidate_read: RequestKey & McpToolArguments['storyforge_node_candidate_get'] & { candidateHash: string }
  storyforge_node_candidate_revise: McpToolArguments['storyforge_node_candidate_read'] & { draft?: string; variantIndex?: number }
  storyforge_node_candidate_decide: McpToolArguments['storyforge_node_candidate_read'] & { decision: 'adopt' | 'reject'; resumeOperationId?: string }
  storyforge_history_text_get: { worldGroupId?: number }
  storyforge_history_text_read: RequestKey & ExpectedRevision & { worldGroupId?: number; fields: ('overview' | 'eraSystem')[] }
  storyforge_history_text_save: RequestKey & ExpectedRevision & { worldGroupId?: number; fields: Partial<Record<'overview' | 'eraSystem', string>> }
  storyforge_history_text_run_status: { target: { runId: number } | { worldGroupId?: number; beforeRunId?: number } }
  storyforge_history_text_run_start: RequestKey & ExpectedRevision & { worldGroupId?: number; field: 'overview' | 'eraSystem' | 'joint';
    mode: 'expand' | 'rewrite' | 'polish'; instruction?: string; prompt?: { parameterValues?: Record<string, unknown>; systemOverride?: string; userOverride?: string } }
  storyforge_history_text_run_read: RequestKey & LocationRun & { part: { kind: 'candidate'; candidateHash: string } | { kind: 'response'; artifactHash: string } }
  storyforge_history_text_run_change: RequestKey & LocationRun & { change: { kind: 'edit'; candidateHash: string; draft: string }
    | { kind: 'adopt'; candidateHash: string } | { kind: 'reject'; candidateHash: string } | { kind: 'stop' } | { kind: 'resume' } | { kind: 'end' } }
  storyforge_history_event_run_source: { worldGroupId?: number; afterItemId?: number; expectedRevision?: string }
  storyforge_history_event_run_status: McpToolArguments['storyforge_history_text_run_status']
  storyforge_history_event_run_start: RequestKey & ExpectedRevision & { worldGroupId?: number; instruction?: string;
    prompt?: McpToolArguments['storyforge_history_text_run_start']['prompt']; generation: { mode: 'from-empty' | 'supplement'; count: number }
    | { mode: 'bridge'; count: number; anchorIds: [number, number] }
    | { mode: 'refine'; targetId: number; fields: ('title' | 'era' | 'date' | 'description' | 'impact')[] } }
  storyforge_history_event_run_read: McpToolArguments['storyforge_history_text_run_read']
  storyforge_history_event_run_change: McpToolArguments['storyforge_history_text_run_change']
  storyforge_history_keyword_run_source: { worldGroupId?: number; keywordId?: number }
  storyforge_history_keyword_run_status: McpToolArguments['storyforge_history_text_run_status']
  storyforge_history_keyword_run_start: RequestKey & ExpectedRevision & { worldGroupId?: number; instruction?: string;
    prompt?: McpToolArguments['storyforge_history_text_run_start']['prompt']; keywordTask: { kind: 'suggestions'; count: number }
    | ({ kind: 'content' } & import('../../src/lib/history/keyword-content').HistoryKeywordContentRequestV1)
    | ({ kind: 'refine' } & import('../../src/lib/history/keyword-refine').HistoryKeywordRefineRequestV1) }
  storyforge_history_keyword_run_read: McpToolArguments['storyforge_history_text_run_read']
  storyforge_history_keyword_run_change: McpToolArguments['storyforge_history_text_run_change']
  storyforge_work_character_driven_list: Record<string, never>
  storyforge_work_character_driven_read: RequestKey & ExpectedRevision & { planId: number }
  storyforge_work_character_driven_remove: McpToolArguments['storyforge_work_character_driven_read']
  storyforge_work_character_driven_adopt_volumes: McpToolArguments['storyforge_work_character_driven_read'] & { volumeIndexes: number[] }
  storyforge_work_character_driven_run_source: { planId: number; worldGroupId?: number }
  storyforge_work_character_driven_run_start: RequestKey & ExpectedRevision & { planId: number; worldGroupId?: number; sourceHash: string; authorInstruction: string }
  storyforge_work_character_driven_run_get: { runId: number }
  storyforge_work_character_driven_run_read: RequestKey & { runId: number; expectedLastSequence: number;
    part: { kind: 'candidate'; candidateHash: string } | { kind: 'response'; responseHash: string } }
  storyforge_work_character_driven_run_change: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string;
    change: { kind: 'adopt' | 'reject' } | { kind: 'revise'; draft: string } }
  storyforge_work_character_revision_source: { worldGroupId?: number; planId?: number }
  storyforge_work_character_revision_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_character_revision_source'] & { request: {
    changeType: 'add-character' | 'revise-arc' | 'revise-ending' | 'remove-or-demote'; characterId: number | null;
    changeDescription: string; protectedThroughOrdinal: number; transitionChapterCount: number; strategy: 'light' | 'balanced' | 'deep';
    anchorNodeIds: number[]; extraRequirements: string } }
  storyforge_work_character_revision_get: { runId: number }
  storyforge_work_character_revision_read: McpToolArguments['storyforge_work_character_driven_run_read']
  storyforge_work_character_revision_plan_copy: Pick<McpToolArguments['storyforge_work_character_revision_change'], 'requestKey' | 'runId' | 'expectedLastSequence' | 'candidateHash'>
  storyforge_work_character_revision_change: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string;
    decision: { kind: 'apply'; optionId: string; outlineNodeIds: number[] } | { kind: 'reject' } }
  storyforge_work_character_driven_change: RequestKey & ExpectedRevision & { change:
    | { action: 'create'; name?: string }
    | { action: 'copy'; planId: number }
    | { action: 'rename'; planId: number; name: string }
    | { action: 'set-active'; planId: number | null }
    | { action: 'set-note'; planId: number; note: string }
    | { action: 'add-character'; planId: number; characterId: number }
    | { action: 'fill-arc' | 'remove-arc'; planId: number; arcIndex: number }
    | { action: 'set-arc'; planId: number; arcIndex: number; fields: { initialState?: string; targetState?: string } } }
  storyforge_world_rules_state: { worldGroupId?: number }
  storyforge_world_rules_read: RequestKey & ExpectedRevision & { worldGroupId?: number; part: 'profile' | 'manifest' | 'draft' }
  storyforge_world_rules_change: RequestKey & ExpectedRevision & { worldGroupId?: number; change:
    Extract<import('../../src/lib/world-rules/authoring').WorldRulesChangeV1, { action: 'set-entry' | 'set-note' | 'add-node' | 'edit-node' }> }
  storyforge_world_rules_remove: RequestKey & ExpectedRevision & { worldGroupId?: number; change:
    Extract<import('../../src/lib/world-rules/authoring').WorldRulesChangeV1, { action: 'clear-entry' | 'remove-node' }> }
  storyforge_world_rules_draft_retry: RequestKey & ExpectedRevision & { worldGroupId?: number }
  storyforge_world_rules_draft_discard: McpToolArguments['storyforge_world_rules_draft_retry']
  storyforge_world_power_list: PowerRecord & { afterRecordId?: number }
  storyforge_world_power_record_read: RequestKey & ExpectedRevision & PowerRecord & { recordId: number }
  storyforge_world_power_change: RequestKey & ExpectedRevision & { worldGroupId?: number; change:
    | { action: 'save-overview'; recordId?: number; value: string }
    | { action: 'save-rules'; recordId?: number; fields: Partial<Record<'name' | 'description' | 'levels' | 'rules', string>> }
    | { action: 'create-path'; name: string }
    | { action: 'edit-path'; recordId: number; fields: Partial<Record<'name' | 'description', string>> }
    | { action: 'add-stage'; recordId: number }
    | { action: 'edit-stage'; recordId: number; stageId: string; fields: Partial<Pick<CultivationStage, PowerStageFieldV1>> } }
  storyforge_world_power_remove: RequestKey & ExpectedRevision & { worldGroupId?: number; change:
    | { action: 'remove-stage'; recordId: number; stageId: string }
    | { action: 'remove-path'; recordId: number } }
  storyforge_world_power_run_source: { worldGroupId?: number; powerTarget: PowerAuthoringTargetV1 }
  storyforge_world_power_run_status: McpToolArguments['storyforge_history_text_run_status']
  storyforge_world_power_run_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_world_power_run_source'] & { newStageCount?: number; instruction?: string }
  storyforge_world_power_run_read: McpToolArguments['storyforge_history_text_run_read']
  storyforge_world_power_run_change: McpToolArguments['storyforge_history_text_run_change']
  storyforge_history_analysis_source: HistoryAnalysisTarget
  storyforge_history_analysis_status: { target: { runId: number } | Pick<HistoryAnalysisTarget, 'worldGroupId' | 'mode'> }
  storyforge_history_analysis_start: RequestKey & HistoryAnalysisTarget & { sourceHash: string }
  storyforge_history_analysis_read: RequestKey & LocationRun & { part: { kind: 'candidate'; candidateHash: string } | { kind: 'response'; responseHash: string } }
  storyforge_history_analysis_control: RequestKey & LocationRun & { change: { kind: 'end' } | { kind: 'adopt' | 'reject'; candidateHash: string } }
  storyforge_history_drafts_list: { worldGroupId?: number }
  storyforge_history_drafts_read: RequestKey & HistoryDraftRevision
  storyforge_history_drafts_change: RequestKey & HistoryDraftRevision & { change: HistoryDraftChange }
  storyforge_history_list: { kind: HistoryKind; afterItemId?: number }
  storyforge_history_read: RequestKey & ExpectedRevision & { kind: HistoryKind; itemId: number }
  storyforge_history_create: RequestKey & ExpectedRevision & { worldGroupId?: number; entry: HistoryFields }
  storyforge_history_edit: RequestKey & ExpectedRevision & { itemId: number; entry: HistoryFieldChanges }
  storyforge_history_remove: McpToolArguments['storyforge_history_read']
  storyforge_world_structure_list: { kind: WorldStructureKind; afterItemId?: number }
  storyforge_world_structure_read: RequestKey & ExpectedRevision & { kind: WorldStructureKind; itemId: number }
  storyforge_world_structure_change: RequestKey & ExpectedRevision & { change: WorldStructureChange }
  storyforge_world_structure_select_group: RequestKey & { groupId: number; expectedSelectionRevision: string }
  storyforge_world_structure_generation_source: { target: { kind: 'suggest' } | { kind: 'expand'; worldGroupId: number } }
  storyforge_world_structure_generation_status: { target: { runId: number } | McpToolArguments['storyforge_world_structure_generation_source']['target'] }
  storyforge_world_structure_generation_start: RequestKey & ExpectedRevision & {
    target: { kind: 'suggest'; concept?: string } | { kind: 'expand'; worldGroupId: number } }
  storyforge_world_structure_generation_read: RequestKey & { runId: number; expectedLastSequence: number;
    part: { kind: 'candidate' | 'response'; hash: string } }
  storyforge_world_structure_generation_change: RequestKey & { runId: number; expectedLastSequence: number;
    change: { kind: 'adopt'; candidateHash: string; selectedIndexes?: number[] }
      | { kind: 'reject' | 'recover' | 'resume-adoption'; candidateHash: string } | { kind: 'abandon' } }
  storyforge_location_list: { afterLocationId?: number }
  storyforge_geography_get: { worldGroupId?: number; afterNodeId?: string; expectedRevision?: string }
  storyforge_geography_read: RequestKey & { worldGroupId?: number; expectedRevision: string }
  storyforge_geography_change: McpToolArguments['storyforge_geography_read'] & { change: GeographyChange }
  storyforge_geography_preview_status: { worldGroupId?: number }
  storyforge_geography_concept_generate: McpToolArguments['storyforge_geography_read']
  storyforge_geography_concept_export: RequestKey & { worldGroupId?: number; sha256: string }
  storyforge_geography_image_prompt_export: McpToolArguments['storyforge_geography_read']
  storyforge_geography_image_prompt_copy: McpToolArguments['storyforge_geography_image_prompt_export']
  storyforge_codex_catalog: { category?: CodexCategorySelector; offset?: number; expectedRevision?: string }
  storyforge_codex_category_read: RequestKey & { categoryId: number; expectedRevision: string }
  storyforge_codex_category_change: RequestKey & { change: CodexCategoryChange }
  storyforge_codex_entries: { worldGroupId?: number; category?: CodexCategorySelector; query?: string; afterEntryId?: number }
  storyforge_codex_entry_read: RequestKey & { worldGroupId?: number; entryId: number; expectedRevision: string }
  storyforge_codex_entry_change: RequestKey & { worldGroupId?: number; change: CodexEntryChange }
  storyforge_codex_production_status: { target: { runId: number } | CodexProductionTarget }
  storyforge_codex_production_start: RequestKey & CodexProductionTarget & { categoryRevision: string; text: string; supplementTags?: boolean }
  storyforge_codex_production_read: RequestKey & LocationRun & { part: { kind: 'candidate'; candidateHash: string }
    | { kind: 'draft'; draftHash: string } | { kind: 'source' } | { kind: 'response'; responseHash: string } }
  storyforge_codex_production_control: RequestKey & LocationRun & { change: { kind: 'resume' } | { kind: 'end' }
    | { kind: 'reject'; candidateHash: string }
    | ({ candidateHash: string; draftHash?: string; selectedIndexes: number[] } & ({ kind: 'adopt' }
      | { kind: 'revise'; edits: Array<{ index: number; fields: Partial<Omit<import('../../src/lib/ai/adapters/structured-extract-adapter').ExtractedCodexEntry, 'provenance'>> }> })) }
  storyforge_places_links: { worldGroupId?: number; offset?: number; expectedRevision?: string }
  storyforge_location_read: RequestKey & ExpectedRevision & { locationId: number }
  storyforge_location_write: RequestKey & ExpectedRevision & { change: LocationChange }
  storyforge_location_extraction_status: { runId?: number }
  storyforge_location_extraction_generate: RequestKey & { sourceHash: string }
  storyforge_location_extraction_resume: RequestKey & LocationRun & { sourceHash: string }
  storyforge_location_extraction_candidate_read: RequestKey & LocationCandidate
  storyforge_location_extraction_response_read: RequestKey & LocationRun & { responseHash: string }
  storyforge_location_extraction_decide: RequestKey & LocationCandidate & { decision: 'adopt' | 'reject'; selectedIndexes?: number[] }
  storyforge_location_extraction_end: RequestKey & LocationRun
  storyforge_work_retrieval_status: Record<string, never>
  storyforge_work_retrieval_read: RequestKey & { view: 'catalog' | 'field' | 'recalls'; worldGroupId?: number; fieldKey?: string }
  storyforge_work_retrieval_policy: RequestKey & { expectedRevision: string; fieldKey: string; worldGroupId?: number;
    change: { target: 'document' | 'field'; enabled: boolean } | { target: 'document'; weight: number } }
  storyforge_work_retrieval_index: RequestKey & { indexRevision: string; action: 'clear' | 'rebuild' }
  storyforge_fact_memory_export: RequestKey
  storyforge_fact_candidate_import: RequestKey & { factRevision: string;
    facts: import('../../src/lib/fact-ledger/human-readable-io').FactCandidateDiffRow[] }
  storyforge_work_constitution_get: { runId?: number }
  storyforge_work_constitution_generate: RequestKey
  storyforge_work_constitution_read: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_work_constitution_change: RequestKey & { runId: number; expectedLastSequence: number; decision:
    { kind: 'adopt' | 'reject'; candidateHash: string } | { kind: 'abandon' } }
  storyforge_work_annotation_get: { runId?: number }
  storyforge_work_annotation_generate: RequestKey & { instruction: string; targetKey: string; entryKeys: string[]; worldGroupId?: number }
  storyforge_work_annotation_read: McpToolArguments['storyforge_work_constitution_read']
  storyforge_work_annotation_change: RequestKey & { runId: number; expectedLastSequence: number; decision:
    McpToolArguments['storyforge_work_constitution_change']['decision'] | { kind: 'revise'; candidateHash: string; draft: string } }
  storyforge_fact_list: { status?: TemporalFact['status']; afterFactId?: number }
  storyforge_fact_read: RequestKey & { factId: number; expectedRevision: string }
  storyforge_fact_decide: McpToolArguments['storyforge_fact_read'] & { decision: 'confirm' | 'reject' | 'replace-constitution' }
  storyforge_work_knowledge_list: { characterId?: number; status?: KnowledgeEventStatus; afterEventId?: number }
  storyforge_work_knowledge_read: RequestKey & { eventId: number; expectedRevision: string }
  storyforge_work_knowledge_create: RequestKey & { characterId: number; knowledgeKey: string; statement: string; action: KnowledgeAction;
    belief?: string; sourceChapterId?: number }
  storyforge_work_knowledge_decide: McpToolArguments['storyforge_work_knowledge_read'] & { decision: 'confirm' | 'reject' }
  storyforge_work_knowledge_projection_status: { characterId: number; chapterId: number }
  storyforge_work_knowledge_projection_read: RequestKey & McpToolArguments['storyforge_work_knowledge_projection_status'] & { expectedRevision: string }
  storyforge_work_inventory_list: { characterId?: number; afterEntryId?: number }
  storyforge_work_inventory_totals: { characterId?: number; afterGroupEntryId?: number }
  storyforge_work_inventory_read: RequestKey & { entryId: number; expectedRevision: string }
  storyforge_work_inventory_write: RequestKey & { change:
    | { action: 'create'; characterId: number; itemName?: string; note?: string }
    | { action: 'edit'; entryId: number; expectedRevision: string; fields: { itemName?: string; note?: string; action?: 'gain' | 'consume';
        quantity?: number; holder?: { characterId: number } | { name: string } } }
    | { action: 'remove'; entryId: number; expectedRevision: string } }
  storyforge_work_inventory_source: { range: InventoryExtractionRange }
  storyforge_work_inventory_generate: RequestKey & McpToolArguments['storyforge_work_inventory_source'] & { sourceHash: string }
  storyforge_work_inventory_resume: RequestKey & { runId: number; expectedLastSequence: number; sourceHash: string }
  storyforge_work_inventory_run_get: { runId: number }
  storyforge_work_inventory_candidate_read: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_work_inventory_response_read: RequestKey & { runId: number; expectedLastSequence: number; responseHash: string }
  storyforge_work_inventory_adopt: McpToolArguments['storyforge_work_inventory_candidate_read'] & { selectedIndexes: number[] }
  storyforge_work_inventory_abandon: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_work_state_list: { afterCardId?: number }
  storyforge_work_state_read: RequestKey & { cardId: number; expectedRevision: string; view?: 'record' | 'fields-original' }
  storyforge_work_state_write: RequestKey & { change:
    | { action: 'create'; characterId: number; fields: StateField[] }
    | { action: 'edit'; cardId: number; expectedRevision: string; fields: StateField[] }
    | { action: 'repair'; cardId: number; expectedRevision: string; fieldsJson: string } }
  storyforge_work_state_export_status: Record<string, never>
  storyforge_work_state_export: RequestKey & { expectedRevision: string }
  storyforge_work_emotion_status: { chapterId: number }
  storyforge_work_emotion_read: RequestKey & { chapterId: number; expectedRevision: string }
  storyforge_work_emotion_write: McpToolArguments['storyforge_work_emotion_read'] & { change:
    | { action: 'save'; overallArc: string; beats: EmotionBeat[] } | { action: 'remove' } }
  storyforge_work_emotion_source: { chapterId: number }
  storyforge_work_emotion_generate: RequestKey & { chapterId: number; sourceHash: string }
  storyforge_work_emotion_run_get: { runId: number }
  storyforge_work_emotion_candidate_read: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_work_emotion_response_read: RequestKey & { runId: number; expectedLastSequence: number; responseHash: string }
  storyforge_work_emotion_decide: McpToolArguments['storyforge_work_emotion_candidate_read'] & { decision: 'adopt' | 'reject' }
  storyforge_work_emotion_abandon: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_scene_verify_report_status: { worldGroupId?: number | null }
  storyforge_scene_verify_source: McpToolArguments['storyforge_scene_verify_report_status'] & SceneVerificationInput
  storyforge_scene_verify_generate: RequestKey & McpToolArguments['storyforge_scene_verify_source'] & { sourceHash: string }
  storyforge_scene_verify_report_read: RequestKey & McpToolArguments['storyforge_scene_verify_report_status'] & { reportId: string; expectedRevision: string }
  storyforge_scene_verify_stop: RequestKey & McpToolArguments['storyforge_scene_verify_report_status'] & { reportId: string }
  storyforge_work_consistency_source: { chapterId: number; mode: 'fast' | 'deep' }
  storyforge_work_consistency_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_consistency_source']
  storyforge_work_consistency_get: { chapterId: number; runId: number }
  storyforge_work_consistency_read: RequestKey & McpToolArguments['storyforge_work_consistency_get'] & { expectedLastSequence: number;
    part: { kind: 'report'; candidateHash: string } | { kind: 'response'; responseHash: string } }
  storyforge_work_consistency_resume: RequestKey & McpToolArguments['storyforge_work_consistency_get'] & { expectedLastSequence: number; candidateHash: string }
  storyforge_work_creative_rules_status: Record<string, never>
  storyforge_work_creative_rules_read: RequestKey & ExpectedRevision
  storyforge_work_creative_rules_write: RequestKey & ExpectedRevision & { patch: Partial<{
    writingStyle: string; narrativePOV: import('../../src/lib/types/creative-rules').NarrativePOV; atmosphere: string; specialRequirements: string;
    prohibitions: string[]; consistencyRules: string[]; citedReferenceIds: number[];
    systemFictionElements: import('../../src/lib/types/creative-rules').SystemFictionElementsV1;
  }> }
  storyforge_work_creative_rules_run_source: { worldGroupId?: number }
  storyforge_work_creative_rules_run_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_creative_rules_run_source'] & {
    sourceHash: string; field: import('../../src/lib/agent/creative-rules-copilot').CreativeRulesField; authorInstruction?: string }
  storyforge_work_creative_rules_run_get: { runId: number }
  storyforge_work_creative_rules_run_read: RequestKey & { runId: number; expectedLastSequence: number; part: { kind: 'candidate' | 'response'; contentHash: string } }
  storyforge_work_creative_rules_run_change: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string;
    change: { kind: 'revise'; draft: string } | { kind: 'adopt' } | { kind: 'reject' } }
  storyforge_work_inspiration_list: { fragmentOffset?: number; versionOffset?: number; expectedRevision?: string }
  storyforge_work_inspiration_read: RequestKey & { item: { id: string; kind: 'fragment' | 'version'; contentHash: string } }
  storyforge_work_inspiration_version_export: RequestKey & { versionId: string; versionHash: string; sourceFragmentId?: string }
  storyforge_work_inspiration_version_apply: RequestKey & { versionId: string; versionHash: string; selection:
    { kind: 'single'; worldview: boolean; storyCore: boolean; characterIndexes: number[] } | { kind: 'multiworld' } }
  storyforge_work_inspiration_prompt_status: { module: 'inspiration.reverse' | 'inspiration.reverse.multiworld' }
  storyforge_work_inspiration_prompt_read: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_inspiration_prompt_status']
  storyforge_work_inspiration_prompt_change: McpToolArguments['storyforge_work_inspiration_prompt_read'] & { change:
    { kind: 'follow-default' } | { kind: 'bound'; templateId: number; templateRevision: string; parameterValues?: Record<string, unknown> } }
  storyforge_work_inspiration_prompt_draft_change: McpToolArguments['storyforge_work_inspiration_prompt_read'] & {
    change: import('../../src/lib/inspiration/prompt-draft').InspirationPromptTextDraftChangeV1 }
  storyforge_work_inspiration_fragment_change: RequestKey & ExpectedRevision & { change:
    { kind: 'add'; text: string; label?: string; sourceKind?: 'author' | 'reference' | 'research' | 'other' } | { kind: 'remove'; fragmentId: string } }
  storyforge_work_inspiration_start: RequestKey & ExpectedRevision & { mode: 'organize' | 'compare' | 'deepen' | 'position-open' | 'position-defined' | 'single' | 'multiworld';
    fragmentIds: string[]; authorHint?: string; directionIndex?: number }
  storyforge_work_inspiration_run_get: { runId: number }
  storyforge_work_inspiration_run_read: RequestKey & { runId: number; expectedLastSequence: number; part: { kind: 'candidate' | 'response'; contentHash: string } }
  storyforge_work_inspiration_run_change: RequestKey & { runId: number; expectedLastSequence: number; candidateHash: string;
    change: { kind: 'revise'; draft: string } | { kind: 'adopt' } | { kind: 'reject' } }
  storyforge_work_quality_source: { chapterId: number; mode: 'quality' | 'style' | 'readability' }
  storyforge_work_quality_start: RequestKey & ExpectedRevision & McpToolArguments['storyforge_work_quality_source'] & { authorRequest?: string }
  storyforge_work_quality_get: { chapterId: number; runId: number; kind: 'review' | 'revision' }
  storyforge_work_quality_read: RequestKey & McpToolArguments['storyforge_work_quality_get'] & { expectedLastSequence: number;
    part: { kind: 'report' | 'draft' | 'candidate' | 'response'; contentHash: string } }
  storyforge_work_quality_revise: McpToolArguments['storyforge_work_quality_start'] & { reportRunId: number; reportHash: string;
    selectedIssueIds: string[]; additionalParagraphs?: number[]; protectedQuotes?: string[] }
  storyforge_work_quality_abandon: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number }
  storyforge_work_quality_decide: McpToolArguments['storyforge_work_quality_abandon'] & { candidateHash: string; decision: 'adopt' | 'reject' }
  storyforge_work_impact_status: { chapterId: number }
  storyforge_work_impact_read: RequestKey & { chapterId: number; expectedRevision: string }
  storyforge_work_impact_review: McpToolArguments['storyforge_work_impact_read'] & {
    itemId: string; decision: 'acknowledged' | 'needs-manual-action'; note: string }
  storyforge_work_impact_handoff_source: { chapterId: number; reviewRunId: number }
  storyforge_work_impact_handoff_start: RequestKey & McpToolArguments['storyforge_work_impact_handoff_source'] & { expectedRevision: string }
  storyforge_work_impact_handoff_status: { chapterId: number; runId: number }
  storyforge_work_impact_handoff_complete: RequestKey & McpToolArguments['storyforge_work_impact_handoff_status'] & { expectedLastSequence: number; expectedTargetHash: string }
  storyforge_work_impact_handoff_plan_read: RequestKey & McpToolArguments['storyforge_work_impact_handoff_status'] & { outputHash: string }
  storyforge_work_impact_stale_preview: { chapterId: number }
  storyforge_work_impact_stale_apply: McpToolArguments['storyforge_work_impact_read']
  storyforge_work_impact_patch_target: { chapterId: number; targetOutlineNodeId: number }
  storyforge_work_impact_patch_create: RequestKey & McpToolArguments['storyforge_work_impact_patch_target'] & {
    expectedRevision: string; summary: string; reason: string }
  storyforge_work_impact_patch_status: { chapterId: number; runId?: number }
  storyforge_work_impact_patch_candidate_read: RequestKey & { chapterId: number; runId: number; candidateHash: string }
  storyforge_work_impact_patch_decide: McpToolArguments['storyforge_work_impact_patch_candidate_read'] & { decision: 'adopt' | 'reject' }
  storyforge_work_impact_rebuild_source: { chapterId: number }
  storyforge_work_impact_rebuild_start: RequestKey & { chapterId: number; expectedRevision: string }
  storyforge_work_impact_rebuild_status: { chapterId: number; runId: number }
  storyforge_work_impact_rebuild_resume: RequestKey & McpToolArguments['storyforge_work_impact_rebuild_status'] & { expectedLastSequence: number }
  storyforge_work_impact_regeneration_source: { chapterId: number; itemId?: string }
  storyforge_work_impact_regeneration_start: RequestKey & ExpectedRevision & { chapterId: number; itemId: string }
  storyforge_work_impact_regeneration_status: { chapterId: number; runId: number }
  storyforge_work_impact_regeneration_read: RequestKey & McpToolArguments['storyforge_work_impact_regeneration_status'] & { expectedLastSequence: number;
    part: { kind: 'candidate'; candidateHash: string } | { kind: 'response'; artifactHash: string } }
  storyforge_work_impact_regeneration_decide: RequestKey & McpToolArguments['storyforge_work_impact_regeneration_status'] & { expectedLastSequence: number;
    candidateHash: string; decision: 'adopt' | 'reject' | 'resume-adoption' }
  storyforge_work_memory_status: { chapterId: number }
  storyforge_work_memory_read: RequestKey & { chapterId: number; expectedRevision: string }
  storyforge_work_memory_review: McpToolArguments['storyforge_work_memory_read'] & { selections: Array<{
    section: 'completedGoals' | 'unfinishedGoals' | 'deviations' | 'newConstraints' | 'nextChapterImpacts' | 'foreshadowingRevealed' | 'delayedPlot';
    index: number; action: 'confirm' | 'apply' | 'dismiss' }> }
  storyforge_work_memory_foreshadow: McpToolArguments['storyforge_work_memory_read'] &
    Pick<McpToolArguments['storyforge_work_memory_review']['selections'][number], 'section' | 'index'>
  storyforge_work_memory_source: { chapterId: number }
  storyforge_work_memory_generate: RequestKey & { chapterId: number; sourceHash: string }
  storyforge_work_memory_run_get: { chapterId: number; runId: number }
  storyforge_work_memory_abandon: RequestKey & McpToolArguments['storyforge_work_memory_run_get'] & { expectedLastSequence: number }
  storyforge_work_memory_candidate_read: McpToolArguments['storyforge_work_memory_abandon'] & { candidateHash: string }
  storyforge_work_memory_response_read: McpToolArguments['storyforge_work_memory_abandon'] & { responseHash: string }
  storyforge_work_memory_decide: McpToolArguments['storyforge_work_memory_candidate_read'] & { decision: 'adopt' | 'reject' }
  storyforge_work_chapter_organization_status: { chapterId: number; runId?: number }
  storyforge_work_chapter_organization_focus_get: { chapterId: number; afterCardId?: number }
  storyforge_work_chapter_organization_focus_change: RequestKey & ExpectedRevision & { chapterId: number; cardId: number; selected: boolean }
  storyforge_work_chapter_organization_start: RequestKey & ExpectedRevision & { chapterId: number; mode: 'run' | 'rerun' }
  storyforge_work_chapter_organization_read: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number;
    part: { kind: 'candidate' | 'response'; hash: string } }
  storyforge_work_chapter_organization_selection_save: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number;
    candidateHash: string; selectionRevision: string; selection: Partial<ChapterOrganizationSelection> }
  storyforge_work_chapter_organization_adopt: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number; candidateHash: string;
    decision: { kind: 'adopt'; selection: Partial<ChapterOrganizationSelection> } | { kind: 'resume'; originalOperationId: string } }
  storyforge_work_chapter_after_status: { chapterId: number; parentRunId: number }
  storyforge_work_chapter_after_settings_get: Record<string, never>
  storyforge_work_chapter_after_settings_change: RequestKey & ExpectedRevision & { settings: ResolvedPostAdoptionSettingsV1 }
  storyforge_work_foreshadow_list: { status?: Foreshadow['status']; afterForeshadowId?: number }
  storyforge_work_foreshadow_read: RequestKey & { foreshadowId: number; expectedRevision: string }
  storyforge_work_foreshadow_write: RequestKey & { expectedRevision: string; change:
    { action: 'create'; fields: ForeshadowFields } | { action: 'edit'; foreshadowId: number; fields: ForeshadowFields } | { action: 'remove'; foreshadowId: number } }
  storyforge_work_foreshadow_source: Record<string, never>
  storyforge_work_foreshadow_generate: RequestKey & { sourceHash: string }
  storyforge_work_foreshadow_run_get: { runId: number }
  storyforge_work_foreshadow_candidate_read: RequestKey & StoryCoreRun & { candidateHash: string }
  storyforge_work_foreshadow_response_read: RequestKey & StoryCoreRun & { responseHash: string }
  storyforge_work_foreshadow_candidate_decide: McpToolArguments['storyforge_work_foreshadow_candidate_read'] & { decision:
    { action: 'adopt'; selectedIndexes: number[] } | { action: 'reject' } }
  storyforge_work_foreshadow_abandon: RequestKey & StoryCoreRun
  storyforge_work_cultivation_progress_list: { characterId?: number; afterEventId?: number }
  storyforge_work_cultivation_progress_read: RequestKey & { eventId: number; expectedRevision: string }
  storyforge_work_cultivation_progress_remove: McpToolArguments['storyforge_work_cultivation_progress_read']
  storyforge_work_cultivation_progress_source: { chapterId: number }
  storyforge_work_cultivation_progress_generate: RequestKey & { chapterId: number; sourceHash: string }
  storyforge_work_cultivation_progress_run_get: { runId: number }
  storyforge_work_cultivation_progress_candidate_read: RequestKey & StoryCoreRun & { candidateHash: string }
  storyforge_work_cultivation_progress_response_read: RequestKey & StoryCoreRun & { responseHash: string }
  storyforge_work_cultivation_progress_decide: McpToolArguments['storyforge_work_cultivation_progress_candidate_read'] & { decision:
    { action: 'adopt'; selectedIndexes: number[] } | { action: 'reject' } }
  storyforge_work_cultivation_progress_abandon: RequestKey & StoryCoreRun
  storyforge_work_cultivation_progress_context: RequestKey & { expectedUpdatedAt: number; enabled: boolean }
  storyforge_work_story_timeline_list: { chapterId?: number; afterEventId?: number }
  storyforge_work_story_timeline_read: RequestKey & { eventId: number; expectedRevision: string }
  storyforge_work_story_timeline_write: RequestKey & { expectedRevision: string; change:
    { action: 'create'; fields: StoryTimelineFields } | { action: 'edit'; eventId: number; fields: StoryTimelineFields } | { action: 'remove'; eventId: number } }
  storyforge_work_story_timeline_source: Record<string, never>
  storyforge_work_story_timeline_generate: RequestKey & { sourceHash: string }
  storyforge_work_story_timeline_resume: RequestKey & StoryCoreRun & { sourceHash: string }
  storyforge_work_story_timeline_run_get: { runId: number }
  storyforge_work_story_timeline_candidate_read: RequestKey & StoryCoreRun & { candidateHash: string }
  storyforge_work_story_timeline_response_read: RequestKey & StoryCoreRun & { responseHash: string }
  storyforge_work_story_timeline_adopt: McpToolArguments['storyforge_work_story_timeline_candidate_read'] & { selectedIndexes: number[] }
  storyforge_work_story_timeline_abandon: RequestKey & StoryCoreRun
  storyforge_work_chapter_after_candidate_read: RequestKey & McpToolArguments['storyforge_work_chapter_after_status'] & {
    childRunId: number; candidateHash: string }
  storyforge_work_chapter_after_candidate_adopt: McpToolArguments['storyforge_work_chapter_after_candidate_read'] & {
    selection: Partial<ChapterOrganizationSelection> }
  storyforge_work_chapter_after_response_read: RequestKey & McpToolArguments['storyforge_work_chapter_after_status'] & {
    childRunId: number; expectedLastSequence: number; responseHash: string }
  storyforge_work_chapter_after_run: RequestKey & McpToolArguments['storyforge_work_chapter_after_status'] & {
    expectedRevision: string; parentReceiptHash: string }
  storyforge_work_chapter_after_skip: RequestKey & McpToolArguments['storyforge_work_chapter_after_status'] & {
    childRunId: number; expectedLastSequence: number; parentReceiptHash: string }
  storyforge_work_prose_selection_get: { chapterId: number; runId?: number }
  storyforge_work_prose_selection_start: RequestKey & ExpectedRevision & { chapterId: number; action: 'polish' | 'expand' | 'condense' | 'rewrite' | 'check' | 'deai';
    target: { kind: 'quote'; text: string; occurrence?: number } | { kind: 'editor-range'; from: number; to: number; text: string }
      | { kind: 'approved-editor-selection'; operationId: string } | { kind: 'chapter' }; instruction?: string }
  storyforge_work_prose_selection_read: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number;
    part: { kind: 'source' | 'candidate'; candidateHash: string } | { kind: 'response'; artifactHash: string } }
  storyforge_work_prose_selection_change: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number;
    decision: { kind: 'adopt' | 'reject' | 'acknowledge'; candidateHash: string } | { kind: 'recover' | 'stop' | 'abandon' } }
  storyforge_work_prose_generate: RequestKey & { chapterId: number; expectedRevision: string; operation: 'generate' | 'continue';
    length?: ProseLength; authorInstruction?: string }
  storyforge_work_prose_task_get: { chapterId: number; runId?: number }
  storyforge_work_prose_task_stop: RequestKey & { chapterId: number; runId: number; expectedLastSequence: number }
  storyforge_work_prose_task_end: McpToolArguments['storyforge_work_prose_task_stop']
  storyforge_work_prose_task_resume: McpToolArguments['storyforge_work_prose_task_stop']
  storyforge_work_prose_candidate_read: RequestKey & { chapterId: number; runId: number; candidateHash: string }
  storyforge_work_prose_response_read: RequestKey & { chapterId: number; runId: number; responseHash: string; expectedLastSequence: number }
  storyforge_work_prose_candidate_revise: McpToolArguments['storyforge_work_prose_candidate_read'] & { draft: string }
  storyforge_work_prose_candidate_decide: McpToolArguments['storyforge_work_prose_candidate_read'] & { decision: 'adopt' | 'reject' }
  storyforge_work_scene_outline_generate: RequestKey & ExpectedRevision & { nodeId: number; mode: 'scenes' | 'enhanced' }
  storyforge_work_scene_outline_candidate_get: { nodeId: number }
  storyforge_work_scene_outline_candidate_read: RequestKey & { nodeId: number; runId: number; candidateHash: string }
  storyforge_work_scene_outline_candidate_revise: McpToolArguments['storyforge_work_scene_outline_candidate_read'] & { draft: string }
  storyforge_work_scene_outline_candidate_decide: McpToolArguments['storyforge_work_scene_outline_candidate_read'] & { decision: 'adopt' | 'reject' }
  storyforge_work_scene_outline_response_read: RequestKey & { nodeId: number; runId: number; expectedLastSequence: number }
  storyforge_screenplay_status: Record<string, never>
  storyforge_screenplay_start: RequestKey & { adaptationRevision: number; manifestHash: string }
  storyforge_screenplay_scene_read: RequestKey & { sceneId: number; revision: number }
  storyforge_screenplay_scene_status: McpToolArguments['storyforge_screenplay_scene_read'] & { status: 'reviewed' | 'locked' | 'draft' }
  storyforge_screenplay_scene_edit: RequestKey & { adaptationRevision: number; manifestHash: string; change: ScreenplaySceneEdit }
  storyforge_screenplay_release_preview: { adaptationRevision: number; label?: string }
  storyforge_screenplay_release_publish: RequestKey & McpToolArguments['storyforge_screenplay_release_preview'] & { previewHash: string }
  storyforge_screenplay_generate: RequestKey & { stage: ScreenplayStage; adaptationRevision: number; manifestHash: string;
    sourceUnitKeys?: string[]; targetSceneKeys?: string[]; targetIssueKeys?: string[]; authorInstruction?: string }
  storyforge_screenplay_candidate_get: { runId: number }
  storyforge_screenplay_task_get: { runId: number }
  storyforge_screenplay_task_close: RequestKey & { runId: number; generation: number; lastSequence: number }
  storyforge_screenplay_candidate_read: RequestKey & { runId: number; candidateHash: string; format: 'candidate' | 'model-response' | 'working-draft' | 'frozen-author-payload' }
  storyforge_screenplay_candidate_draft_save: SelectedCandidateDraftSave
  storyforge_screenplay_candidate_decide: RequestKey & { runId: number; candidateHash: string; decision: 'adopt' | 'reject';
    authorPayload?: string; workingDraftHash?: string; allowReplaceDownstream?: boolean; recoverOperationId?: string }
  storyforge_comic_media_generate: RequestKey & { target: ComicMediaTarget; rights: ComicMediaRights; imageModel?: string;
    allowLimitedConsistency?: boolean; regenerate?: boolean }
  storyforge_comic_media_list: Record<string, never>
  storyforge_comic_media_upload: RequestKey & { target: ComicMediaTarget; rights: ComicMediaRights }
  storyforge_comic_media_select: RequestKey & ComicMediaAsset & { target: ComicMediaTarget }
  storyforge_comic_media_read: RequestKey & ComicMediaAsset
  storyforge_comic_media_remove: RequestKey & ComicMediaAsset & { adaptationRevision: number; manifestHash: string; clearReferences?: boolean }
  storyforge_comic_status: Record<string, never>
  storyforge_comic_quality_read: RequestKey & { adaptationRevision: number; manifestHash: string }
  storyforge_comic_draft_export: RequestKey & { adaptationRevision: number; manifestHash: string;
    format: 'storyboard-markdown' | 'structure-json' | 'png-zip' | 'webp-zip' | 'cbz' | 'print-html' }
  storyforge_comic_visual_subject_read: RequestKey & { adaptationRevision: number; manifestHash: string; subject?: ComicVisualSubjectReferenceV1 }
  storyforge_comic_visual_subject_change: RequestKey & { adaptationRevision: number; manifestHash: string; change: ComicVisualSubjectChangeV1 }
  storyforge_comic_page_read: RequestKey & { adaptationRevision: number; manifestHash: string } & ComicPageEditorReferenceV1
  storyforge_comic_editor_apply: RequestKey & { adaptationRevision: number; manifestHash: string; change: ComicEditorChangeV1 }
  storyforge_comic_start: RequestKey & { adaptationRevision: number; manifestHash: string }
  storyforge_comic_release_preview: { adaptationRevision: number; tier: 'storyboard' | 'visual'; label?: string }
  storyforge_comic_release_publish: RequestKey & McpToolArguments['storyforge_comic_release_preview'] & { previewHash: string }
  storyforge_comic_generate: RequestKey & { stage: ComicStage; adaptationRevision: number; manifestHash: string;
    sourceUnitKeys?: string[]; targetPageKeys?: string[]; targetPanelKeys?: string[]; targetIssueKeys?: string[]; authorInstruction?: string }
  storyforge_comic_task_get: { runId: number }
  storyforge_comic_task_stop_waiting: RequestKey & { runId: number; generation: number; lastSequence: number }
  storyforge_comic_task_recover: RequestKey & { runId: number; generation: number; lastSequence: number; candidateHash: string }
  storyforge_comic_candidate_read: RequestKey & { runId: number; candidateHash: string; includeWorkingDraft?: true }
  storyforge_comic_candidate_draft_save: SelectedCandidateDraftSave
  storyforge_comic_response_read: RequestKey & { runId: number; expectedLastSequence: number; attempt: number }
  storyforge_comic_candidate_decide: Omit<McpToolArguments['storyforge_comic_candidate_read'], 'includeWorkingDraft'> & {
    decision: 'adopt' | 'reject'; authorPayload?: string; workingDraftHash?: string; allowReplaceDownstream?: boolean; recoverOperationId?: string }
  storyforge_motion_status: Record<string, never>
  storyforge_motion_episode_set: RequestKey & { episodeNumber: number; productionRevision: number }
  storyforge_motion_manual_read: RequestKey & MotionRevision & { stage: MotionStage }
  storyforge_motion_manual_save: RequestKey & MotionRevision & {
    stage: Exclude<MotionStage, 'quality-review'>; authorPayload: string; allowReplaceDownstream?: boolean
  }
  storyforge_motion_media_list: { target: MotionReferenceTarget; offset?: number }
  storyforge_motion_media_read: RequestKey & { target: MotionReferenceTarget; reference: MotionReference }
  storyforge_motion_media_upload: RequestKey & MotionRevision & { target: MotionReferenceTarget;
    rights: Omit<ComicMediaRights, 'commercialUse' | 'redistribution'> & { commercialUse: 'allowed'; redistribution: 'allowed' }; note?: string }
  storyforge_motion_media_select: RequestKey & MotionRevision & { target: MotionReferenceTarget; reference: MotionReference | null }
  storyforge_motion_material_remove: RequestKey & MotionRevision & { subjectKey: string }
  storyforge_motion_quality_report: RequestKey & MotionRevision
  storyforge_motion_review_decide: RequestKey & MotionRevision & { issueId: number; status: 'resolved' | 'dismissed' }
  storyforge_motion_prompt_read: RequestKey & MotionPromptSlot
  storyforge_motion_prompt_edit: RequestKey & MotionPromptSlot & { expectedPromptHash: string; change: MotionPromptChange }
  storyforge_motion_generate: RequestKey & { stage: MotionStage; episodeNumber: number; adaptationRevision: number;
    productionRevision: number; manifestHash: string; authorInstruction?: string }
  storyforge_motion_task_get: { runId: number }
  storyforge_motion_task_stop_waiting: RequestKey & { runId: number; generation: number; lastSequence: number }
  storyforge_motion_task_recover: RequestKey & { runId: number; generation: number; lastSequence: number; candidateHash: string }
  storyforge_motion_candidate_read: RequestKey & { runId: number; candidateHash: string; includeWorkingDraft?: true }
  storyforge_motion_candidate_draft_save: CandidateDraftSave
  storyforge_motion_response_read: RequestKey & { runId: number; expectedLastSequence: number; attempt: number }
  storyforge_motion_candidate_decide: Omit<McpToolArguments['storyforge_motion_candidate_read'], 'includeWorkingDraft'> & {
    decision: 'adopt' | 'reject'; authorPayload?: string; workingDraftHash?: string; allowReplaceDownstream?: boolean; recoverOperationId?: string
  }
  storyforge_motion_prompt_pack_compile: McpToolArguments['storyforge_motion_episode_set'] & { provider: MotionProvider; providerProfileId?: string }
  storyforge_motion_prompt_pack_read: RequestKey & { packId: number; contentHash: string }
  storyforge_motion_prompt_pack_shot_copy: McpToolArguments['storyforge_motion_prompt_pack_read'] & { shotKey: string }
  storyforge_motion_release_preview: { productionRevision: number; episodeNumbers: number[]; providers: MotionProvider[]; tier: 'prompt-only' | 'reference-ready'; label?: string }
  storyforge_motion_release_publish: RequestKey & McpToolArguments['storyforge_motion_release_preview'] & { previewHash: string }
  storyforge_work_text_replace_targets: Record<string, never>
  storyforge_work_text_replace_preview: RequestKey & TextReplacement
  storyforge_work_text_replace_apply: RequestKey & TextReplacement & { previewHash: string }
  storyforge_work_text_replace_history: { beforeSnapshotId?: number }
  storyforge_work_text_replace_undo: RequestKey & { snapshotId: number; postStateHash: string }
  storyforge_work_manuscript_replace_preview: RequestKey & ManuscriptFind & { replacement?: string }
  storyforge_work_manuscript_replace_apply: RequestKey & ManuscriptFind & { replacement: string; previewOperationId: string; previewHash: string }
  storyforge_work_entity_rename_list: { kind?: EntityRenameInput['entity']['kind']; offset?: number }
  storyforge_work_entity_rename_preview: RequestKey & EntityRenameInput
  storyforge_work_entity_rename_apply: RequestKey & EntityRenameInput & { previewOperationId: string; previewHash: string }
  storyforge_work_entity_rename_history: { beforeSnapshotId?: number }
  storyforge_work_entity_rename_undo: RequestKey & { snapshotId: number; postStateHash: string }
  storyforge_work_run_list: { beforeRunId?: number }
  storyforge_work_run_get: { runId: number }
  storyforge_work_world_preview: Record<string, never>
  storyforge_work_world_derive: RequestKey & { sourcePreviewHash: string; targetName?: string; publish?: boolean }
  storyforge_work_release_list: { beforeVersion?: number }
  storyforge_worldview_fields: { worldGroupId?: number }
  storyforge_worldview_field_read: RequestKey & WorldviewField & { sourceHash: string }
  storyforge_worldview_field_save: RequestKey & WorldviewField & { expectedRevision: string; value: string | Record<string, string | boolean> }
  storyforge_worldview_field_generate: RequestKey & WorldviewField & { sourceHash: string; mode: 'expand' | 'rewrite' | 'polish'; authorInstruction?: string }
  storyforge_worldview_candidate_get: { runId: number }
  storyforge_worldview_run_received_read: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_worldview_run_end: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_worldview_candidate_read: RequestKey & WorldviewCandidate
  storyforge_worldview_candidate_revise: RequestKey & WorldviewCandidate & { draft: string }
  storyforge_worldview_candidate_adopt: RequestKey & WorldviewCandidate
  storyforge_worldview_candidate_reject: RequestKey & WorldviewCandidate
  storyforge_short_novel_release_preview: Record<string, never>
  storyforge_short_novel_get: Record<string, never>
  storyforge_short_novel_authoring_read: RequestKey & { sourceHash: string; stage: ShortNovelAuthoringStage }
  storyforge_short_novel_authoring_write: RequestKey & { sourceHash: string; change: ShortNovelAuthoringChange }
  storyforge_short_novel_candidate_generate: RequestKey & {
    stage: ShortNovelArtifactKindV1; sourceHash: string; authorInstruction?: string; chapterKey?: string; issueKey?: string
  }
  storyforge_short_novel_candidate_read: RequestKey & { runId: number; candidateHash: string; includeWorkingDraft?: true }
  storyforge_short_novel_candidate_draft_save: CandidateDraftSave
  storyforge_short_novel_candidate_adopt: RequestKey & { runId: number; candidateHash: string;
    edit?: { source: 'proposal'; value: Json } | { source: 'workbench'; draftHash: string } }
  storyforge_short_novel_candidate_reject: RequestKey & { runId: number; candidateHash: string }
  storyforge_short_novel_task_get: { runId: number }
  storyforge_short_novel_task_change: RequestKey & { runId: number; expectedLastSequence: number; action: 'close' | 'resume-adoption' }
  storyforge_short_novel_release_publish: RequestKey & { previewHash: string; label?: string }
  storyforge_work_release_export: RequestKey & Release & { format: ReleaseExportFormat }
  storyforge_adaptation_source_options: { kind: 'chapters' | 'outline'; offset?: number }
  storyforge_adaptation_source_preview: { selection: AdaptationSourceSelectionV1 }
  storyforge_adaptation_create: RequestKey & { sourceHash: string; selection: AdaptationSourceSelectionV1; target: AdaptationTarget; title: string }
  storyforge_adaptation_get: { offset?: number }
  storyforge_adaptation_reopen: RequestKey & { adaptationRevision: number }
  storyforge_adaptation_planning_read: RequestKey & { adaptationRevision: number; manifestHash: string; stage: AdaptationPlanningStageV1 }
  storyforge_adaptation_planning_save: McpToolArguments['storyforge_adaptation_planning_read'] & { authorPayload: string; allowReplaceDownstream?: boolean }
  storyforge_adaptation_issue_read: RequestKey & { adaptationRevision: number; manifestHash: string; issueId: number; issueHash: string }
  storyforge_adaptation_issue_dismiss: McpToolArguments['storyforge_adaptation_issue_read'] & { reason?: string }
  storyforge_adaptation_author_review: RequestKey & { adaptationRevision: number; manifestHash: string; target: AdaptationAuthorReviewTargetV1 }
  storyforge_adaptation_source_read: RequestKey & { manifestVersion: number; manifestHash: string; sourceUnitKeys: string[] }
  storyforge_adaptation_source_sync_preview: { adaptationRevision: number; manifestHash: string; productionRevision?: number }
  storyforge_adaptation_source_sync: RequestKey & McpToolArguments['storyforge_adaptation_source_sync_preview'] & { previewHash: string }
  storyforge_product_permissions_get: Record<string, never>
  storyforge_product_permissions_set: RequestKey & { expectedRevision: string; change:
    | { setting: 'production'; enabled: true } | { setting: 'experimental-gm'; enabled: boolean } }
  storyforge_product_catalog_list: Record<string, never>
  storyforge_product_production_source_list: { productType: StudioProduct; offset?: number }
  storyforge_product_production_consult: RequestKey & SelectedProductSource
  storyforge_product_production_brief_preview: RequestKey & ProductBriefRequest
  storyforge_product_production_brief_save: RequestKey & ProductBriefRequest & { previewHash: string; existing?: { productionId: number; expectedStateRevision: number } }
  storyforge_product_production_start_preview: { productionId: number }
  storyforge_product_production_authorize: RequestKey & { productionId: number; briefHash: string; sourcePlanHash: string; expectedStateRevision: number }
  storyforge_product_production_progress: { productionId: number; buildId: number; offset?: number }
  storyforge_product_production_run: RequestKey & { productionId: number; buildId: number; briefHash: string; expectedStateRevision: number }
  storyforge_product_production_release_preview: { productionId: number; buildId: number }
  storyforge_product_production_publish: RequestKey & {
    productionId: number; buildId: number; adoptionIntentHash: string; expectedPackageHash: string; label?: string
  }
  storyforge_product_runtime_list: { beforeSessionId?: number }
  storyforge_product_runtime_get: { sessionId: number }
  storyforge_product_runtime_create: RequestKey & Release & { title: string; worldGroupId?: number }
  storyforge_avg_authoring_get: Record<string, never>
  storyforge_avg_authoring_consult_get: { runId?: number; offset?: number }
  storyforge_avg_authoring_consult_generate: RequestKey & ExpectedRevision & { question: string }
  storyforge_avg_authoring_consult_read: RequestKey & ExpectedRevision & { part:
    { kind: 'turn'; turnId: string } | { kind: 'candidate'; runId: number; expectedLastSequence: number; candidateHash: string }
    | { kind: 'response'; runId: number; expectedLastSequence: number; responseHash: string } }
  storyforge_avg_authoring_consult_adopt: RequestKey & ExpectedRevision & { runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_avg_authoring_consult_archive: RequestKey & ExpectedRevision
  storyforge_avg_authoring_read: RequestKey & { expectedRevision: string }
  storyforge_avg_authoring_save: RequestKey & { expectedRevision: string; title: string; settings: import('../../src/lib/avg/authoring-contract').AvgAuthoringSettingsV1 }
  storyforge_avg_authoring_world_choices: RequestKey & { expectedRevision: string; beforeChoiceKey?: string }
  storyforge_avg_authoring_world_select: RequestKey & { expectedRevision: string; releaseId: number; releaseHash: string; sourceDeclarationHash?: string }
  storyforge_avg_revision_get: { productionId: number }
  storyforge_avg_revision_read: RequestKey & { productionId: number; expectedRevision: string }
  storyforge_avg_revision_save: McpToolArguments['storyforge_avg_revision_read'] & { change: Partial<
    Pick<import('../../src/lib/types').FrozenProductNarrativeV1, 'nodes' | 'beats' | 'choices'> & {
      initialVariables: Record<string, unknown>; cues: import('../../src/lib/types/avg').AvgPresentationCue[]
      assets: { assetKey: string; assetHash: string; altText: string; characterTag: string }[]
    }> }
  storyforge_avg_revision_prepare: McpToolArguments['storyforge_avg_revision_read']
  storyforge_avg_authoring_editor_read: RequestKey & { expectedRevision: string }
  storyforge_avg_authoring_editor_save: RequestKey & { expectedRevision: string; source:
    { kind: 'preset'; preset: 'evidence' | 'linear' } | { kind: 'configuration'; configuration: Record<string, unknown> }
    | { kind: 'adopted-media'; domain: 'image' | 'voice' | 'sound'; productionId: number; buildId: number; expectedBuildRevision: number; planHash: string }
    | { kind: 'media'; change: { action: 'remove'; assetKey: string; assetHash: string }
      | { action: 'include'; assetKey: string; assetHash: string; placement?: { kind: 'replace'; assetKey: string }
        | { kind: 'item'; itemKey: string } | { kind: 'stage'; sceneKey: string } } } }
  storyforge_avg_authoring_media_list: { beforeId?: number }
  storyforge_avg_authoring_media_import: RequestKey & { expectedRevision: string; expectedSha256?: string; name: string;
    kind: 'background' | 'character-pose' | 'character-expression' | 'cg' | 'bgm' | 'ambience' | 'sfx' | 'voice' | 'ui';
    license: string; altText?: string; characterTag?: string }
  storyforge_avg_authoring_media_read: RequestKey & { assetKey: string; assetHash: string }
  storyforge_avg_authoring_sound_get: Record<string, never>
  storyforge_avg_authoring_sound_change: RequestKey & { expectedRevision: string; change:
    { kind: 'requirements'; templates: Record<string, unknown>[] } | { kind: 'processing'; plan: Record<string, unknown> | null }
    | { kind: 'clear' | 'cancel-repair' } | { kind: 'retain'; buildId: number; buildRevision: number; previewHash: string }
    | { kind: 'repair-local'; buildId: number; buildRevision: number; previewHash: string; assetKey: string; assetHash: string; recipe: Record<string, unknown> } }
  storyforge_avg_authoring_voice_get: Record<string, never>
  storyforge_avg_authoring_voice_change: RequestKey & { expectedRevision: string; change:
    { kind: 'requirements'; profile: import('../../src/lib/avg/voice-draft-service').AvgVoiceDraftProfileV1;
      rows: import('../../src/lib/avg/voice-draft-service').AvgVoiceDraftSelectionV1[] }
    | { kind: 'processing'; plan: Record<string, unknown> | null } | { kind: 'clear' | 'cancel-repair' }
    | { kind: 'retain'; buildId: number; buildRevision: number; previewHash: string | null }
    | { kind: 'repair-local'; buildId: number; buildRevision: number; previewHash: string; assetKey: string; assetHash: string; recipe: Record<string, unknown> } }
  storyforge_avg_authoring_voice_recovery_options: { productionId: number; buildId: number; buildRevision: number }
  storyforge_avg_authoring_voice_recovery_prepare: RequestKey & McpToolArguments['storyforge_avg_authoring_voice_recovery_options'] & {
    expectedRevision: string; retainVoices: Array<{ requirementKey: string; artifactHash: string; bytesHash: string }>;
    retainImages?: Array<{ requirementKey: string; artifactHash: string; bytesHash: string }>; declaration: string }
  storyforge_avg_authoring_image_recovery_options: McpToolArguments['storyforge_avg_authoring_voice_recovery_options']
  storyforge_avg_authoring_image_recovery_prepare: RequestKey & McpToolArguments['storyforge_avg_authoring_image_recovery_options'] & {
    expectedRevision: string; retainImages: NonNullable<McpToolArguments['storyforge_avg_authoring_voice_recovery_prepare']['retainImages']>;
    declaration: string }
  storyforge_avg_authoring_image_draft: RequestKey & ExpectedRevision & { change:
    { kind: 'requirements'; requirements: Record<string, unknown>[] } | { kind: 'clear' }
    | { kind: 'processing'; plan: Record<string, unknown> | null }
    | { kind: 'family'; plan: Record<string, unknown>; imageProcessing?: Record<string, unknown> | null } }
  storyforge_avg_authoring_reference_list: { beforeId?: number }
  storyforge_avg_authoring_reference_read: RequestKey & { choiceId: number; contentHash: string; format: 1 | 2 }
  storyforge_avg_authoring_visual_history_read: RequestKey & { productionId: number; buildId: number; buildRevision: number; planHash: string; kind: 'proposals' | 'images' }
  storyforge_avg_authoring_visual_plan_change: RequestKey & { productionId: number; expectedRevision: string; briefHash: string;
    parentBuild: { id: number; revision: number } | null; change:
      | { kind: 'image-model'; adapterId: 'agnes.image-2.1-flash.v1' | 'agnes.image-2.5-flash.v1' }
      | { kind: 'proposals'; selections: Array<{ buildNumber: number; buildRevision: number; artifact: { artifactKey: string; version: number; contentHash: string } }> }
      | { kind: 'images'; sources: Record<string, unknown>[] } }
  storyforge_avg_authoring_visual_processing_save: RequestKey & { productionId: number; expectedRevision: string; briefHash: string;
    parentBuild: { id: number; revision: number } | null; plan: Record<string, unknown> | null }
  storyforge_avg_authoring_visual_restart_prepare: RequestKey & McpToolArguments['storyforge_avg_authoring_image_recovery_options'] & {
    expectedRevision: string }
  storyforge_avg_authoring_image_retain: McpToolArguments['storyforge_avg_authoring_visual_restart_prepare'] & { previewHash: string | null }
  storyforge_avg_authoring_visual_retain: McpToolArguments['storyforge_avg_authoring_image_retain']
  storyforge_avg_authoring_media_candidate_list: { productionId: number; buildId: number; offset?: number }
  storyforge_avg_authoring_media_candidate_read: RequestKey & { productionId: number; buildId: number; expectedBuildRevision: number;
    planHash: string; artifactKey: string; version: number; contentHash: string }
  storyforge_avg_authoring_media_candidate_stage: RequestKey & { productionId: number; buildId: number; expectedBuildRevision: number;
    planHash: string; raw: { artifactKey: string; version: number; contentHash: string }; processed?: { artifactKey: string; version: number; contentHash: string };
    change: { kind: 'choice' } | { kind: 'review'; report: Record<string, unknown> }; declaration: string }
  storyforge_avg_authoring_assembly_prepare: RequestKey & { expectedRevision: string; visualPlanning?: Record<string, unknown> }
  storyforge_avg_authoring_assembly_brief_read: RequestKey & { productionId: number; briefRevision: number; briefHash: string; sourcePlanHash: string }
  storyforge_avg_authoring_assembly_start: RequestKey & { expectedRevision: string; productionId: number; expectedStateRevision: number; briefHash: string; sourcePlanHash: string }
  storyforge_avg_authoring_assembly_inputs: { productionId: number; buildId: number }
  storyforge_avg_authoring_design_proposal_read: RequestKey & { productionId: number; buildId: number;
    artifactKey: string; version: number; contentHash: string; file?: 'proposal' | 'raw-response' }
  storyforge_avg_authoring_design_proposal_stage: RequestKey & { productionId: number; buildId: number; expectedBuildRevision: number;
    artifactKey: string; version: number; contentHash: string; declaration: string; payload?: Record<string, unknown> }
  storyforge_avg_authoring_design_proposal_refuse: RequestKey & { productionId: number; buildId: number; expectedBuildRevision: number;
    artifactKey: string; version: number; contentHash: string; reason: string }
  storyforge_avg_authoring_assembly_input_stage: RequestKey & { expectedRevision: string; productionId: number; buildId: number;
    expectedBuildRevision: number; controlEpoch: number; artifactKey: string; declaration: string }
  storyforge_avg_authoring_assembly_candidate_read: RequestKey & { productionId: number; buildId: number; artifactKey: string; version: number; candidateHash: string }
  storyforge_avg_authoring_assembly_candidate_adopt: RequestKey & { productionId: number; buildId: number; expectedBuildRevision: number;
    artifactKey: string; version: number; candidateHash: string }
  storyforge_avg_authoring_assembly_compile: RequestKey & { productionId: number; buildId: number; expectedBuildRevision: number; planHash: string }
  storyforge_avg_authoring_assembly_preview_read: RequestKey & { productionId: number; buildId: number; previewHash: string }
  storyforge_avg_authoring_assembly_preview_play: RequestKey & { productionId: number; buildId: number; previewHash: string }
  storyforge_avg_authoring_prototype_evidence: { productionId: number; buildId: number; previewHash: string }
  storyforge_avg_authoring_prototype_route_confirm: RequestKey & { productionId: number; buildId: number; previewHash: string; sessionId: number; eventStreamHash: string }
  storyforge_avg_authoring_prototype_media_verify: RequestKey & { productionId: number; buildId: number; previewHash: string }
  storyforge_avg_player_view: { sessionId: number }
  storyforge_avg_player_open: RuntimePlayerOpen
  storyforge_avg_player_action: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string;
    action: { type: 'reach-beat'; beatKey: string } | { type: 'choose'; choiceKey: string } | { type: 'item'; actionKey: string } }
  storyforge_avg_player_history: RequestKey & RuntimeSaveHead & { sessionId: number; throughSequence?: number; beforeIndex?: number }
  storyforge_avg_player_media_list: { sessionId: number; historyIndex?: number }
  storyforge_avg_player_media_read: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string; assetKey: string; assetHash: string; historyIndex?: number }
  storyforge_avg_player_checkpoint_list: CheckpointList
  storyforge_avg_player_checkpoint_save: CheckpointSave
  storyforge_avg_player_fork: RequestKey & { sessionId: number; checkpointId: number; checkpointHash: string; title: string }
  storyforge_avg_player_save_delete_preview: { sessionId: number }
  storyforge_avg_player_save_delete: RequestKey & { sessionId: number; expectedRevision: string }
  storyforge_open_world_player_archive_read: RequestKey & { sessionId: number }
  storyforge_open_world_player_view: { sessionId: number; view?: 'scene' | 'map' | 'quests' | 'character' | 'inventory' | 'economy' | 'combat' | 'world-record' | 'notifications' | 'versions' }
  storyforge_open_world_player_open: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string }
  storyforge_open_world_player_media_list: { sessionId: number }
  storyforge_open_world_player_media_read: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string; slotKey: string; assetHash: string }
  storyforge_open_world_player_experience: { sessionId: number }
  storyforge_open_world_player_experience_feedback_export: RequestKey & McpToolArguments['storyforge_open_world_player_experience'] & { summaryHash: string }
  storyforge_open_world_player_tutorial_get: { sessionId: number;
    help?: { kind: 'list'; offset?: number } | { kind: 'replay'; stepKey: string } }
  storyforge_open_world_player_tutorial_change: RequestKey & { sessionId: number; expectedRevision: string;
    action: 'pause' | 'resume' | 'reset' | { kind: 'complete' | 'skip'; stepKey: string; expectedStepHash: string } }
  storyforge_open_world_player_pending: { sessionId: number }
  storyforge_open_world_player_resume: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string; commandId: string; requestFingerprint: string }
  storyforge_open_world_player_head_inspect: { sessionId: number }
  storyforge_open_world_player_head_repair: RequestKey & { sessionId: number; expectedRevision: string }
  storyforge_open_world_player_action: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string; consultDirector?: boolean; action:
    { surface: 'scene'; actionKey: string; targetKey: string | null; choiceKey?: string } |
    { surface: 'map' | 'quests' | 'inventory' | 'combat'; actionKey: string; targetKey: string | null } |
    { surface: 'economy'; kind: 'craft'; actionKey: string; targetKey: string; quantity: number } |
    { surface: 'economy'; kind: 'buy' | 'sell'; actionKey: string; targetKey: string; itemKey: string; quantity: number } }
  storyforge_open_world_player_preferences_get: { sessionId: number }
  storyforge_open_world_player_preferences_change: RequestKey & { sessionId: number; expectedRevision: string; change:
    | { setting: 'fontSizePx' | 'lineHeight' | 'volume'; value: number }
    | { setting: 'highContrast' | 'reducedMotion' | 'muted'; value: boolean }
    | { setting: 'reset' } }
  storyforge_open_world_player_director_get: { sessionId: number }
  storyforge_open_world_player_director_change: RequestKey & { sessionId: number; expectedRevision: string; enabled: boolean }
  storyforge_open_world_player_model_status: { sessionId: number; runId?: number }
  storyforge_open_world_player_model_start: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string;
    target: { kind: 'expression'; commandId: string; receiptHash: string }
      | { kind: 'quest-packaging'; questInstanceKey: string; sourceContentHash: string }
      | { kind: 'intent'; sceneKey: string; utterance: string }
      | { kind: 'dialogue'; intentRunId: number; intentCandidateHash: string; utterance: string; recentDialogueRunIds?: number[] }
      | { kind: 'memory'; sceneKey: string; dialogueRunIds: number[]; outcome?: { commandId: string; receiptHash: string } } }
  storyforge_open_world_player_model_read: RequestKey & { sessionId: number; runId: number;
    artifact: { kind: 'presentation'; candidateHash: string } | { kind: 'original'; contentHash: string } }
  storyforge_open_world_player_model_apply: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string;
    runId: number; candidateHash: string; optionKey: string; consultDirector?: boolean }
  storyforge_open_world_player_saves: { sessionId: number }
  storyforge_open_world_player_checkpoint_list: CheckpointList
  storyforge_open_world_player_checkpoint_inspect: { sessionId: number; checkpointId: number }
  storyforge_open_world_player_checkpoint_save: CheckpointSave
  storyforge_open_world_player_checkpoint_repair: RequestKey & { sessionId: number; checkpointId: number; expectedRevision: string }
  storyforge_open_world_player_checkpoint_delete: RequestKey & { sessionId: number; checkpointId: number; expectedRevision: string }
  storyforge_open_world_player_fork: RequestKey & { sessionId: number; checkpointId: number; checkpointHash: string; title: string }
  storyforge_open_world_player_save_delete_preview: { sessionId: number }
  storyforge_open_world_player_save_delete: RequestKey & { sessionId: number; expectedRevision: string }
  storyforge_open_world_player_migration_preview: { sessionId: number; targetReleaseId: number }
  storyforge_open_world_player_migrate: RequestKey & { sessionId: number; targetReleaseId: number; previewHash: string; title?: string }
  storyforge_open_world_creator_source_list: Record<string, never>
  storyforge_open_world_creator_source_inspect: { worldReleaseId: number; releaseHash: string }
  storyforge_open_world_creator_open: RequestKey & { worldReleaseId: number; releaseHash: string }
  storyforge_open_world_creator_get: { conversationId?: number }
  storyforge_open_world_creator_protagonists: { conversationId: number }
  storyforge_open_world_creator_draft_read: RequestKey & { conversationId: number; sequence: number; draftHash: string }
  storyforge_open_world_creator_draft_save: RequestKey & { conversationId: number; sequence: number; draftHash: string; draft: Record<string, unknown> }
  storyforge_open_world_creator_brief_confirm: RequestKey & { conversationId: number; sequence: number; draftHash: string }
  storyforge_open_world_creator_brief_read: RequestKey & { conversationId: number; revision: number; briefHash: string }
  storyforge_open_world_creator_consultation_list: { conversationId?: number; beforeRunId?: number }
  storyforge_open_world_creator_consultation_read: RequestKey & { conversationId: number; evidence:
    { kind: 'conversation'; sequence: number; snapshotHash: string }
    | { kind: 'run'; runId: number; runSequence: number }
    | { kind: 'candidate'; runId: number; runSequence: number; candidateHash: string }
    | { kind: 'response' | 'observation'; runId: number; runSequence: number; evidenceHash: string } }
  storyforge_open_world_creator_consultation_generate: RequestKey & { conversationId: number; sequence: number; draftHash: string;
    draft?: Record<string, unknown>; followUp?: string }
  storyforge_open_world_creator_consultation_change: RequestKey & { conversationId: number; sequence: number; draftHash: string;
    runId: number; runSequence: number; candidateHash: string; action: 'restore' | 'apply' }
  storyforge_open_world_creator_preflight: OpenWorldCreatorPreflight
  storyforge_open_world_creator_preflight_confirm: RequestKey & { preflightHash: string } & OpenWorldCreatorPreflight
  storyforge_open_world_creator_plan_preview: OpenWorldCreatorPlan
  storyforge_open_world_creator_start: RequestKey & OpenWorldCreatorPlan & { authorizedAt: number; planHash: string; startHash: string }
  storyforge_open_world_creator_build_evidence: RequestKey & { productionId: number; buildId: number; kind: 'source-plan' | 'task-plan'; evidenceHash: string }
  storyforge_open_world_creator_run: RequestKey & { productionId: number; buildId: number; planHash: string; briefHash: string;
    expectedStateRevision: number; execution: 'next-ready' | 'until-blocked' }
  storyforge_open_world_creator_artifacts: { productionId: number; buildId: number; mode?: 'content' | 'artifacts' | 'diagnostics';
    snapshotHash?: string; query?: string; kind?: string; health?: 'all' | 'verified' | 'pending' | 'stale' | 'invalid' | 'corrupt' | 'dangling';
    entityStatus?: 'all' | 'verified' | 'pending-reference' | 'dangling'; page?: number; pageSize?: number }
  storyforge_open_world_creator_artifact_read: RequestKey & { productionId: number; buildId: number; rowId: number; snapshotHash: string;
    contentHash: string; file?: 'json' | 'media' }
  storyforge_open_world_creator_task_evidence: { productionId: number; buildId: number; taskKey: string; offset?: number }
  storyforge_open_world_creator_task_evidence_read: RequestKey & { productionId: number; buildId: number; taskKey: string; index: number; evidenceHash: string }
  storyforge_open_world_creator_tracks: { productionId: number; buildId: number }
  storyforge_open_world_creator_tracks_read: RequestKey & McpToolArguments['storyforge_open_world_creator_tracks'] & { reportHash: string }
  storyforge_open_world_creator_quality: { productionId: number; buildId: number }
  storyforge_open_world_creator_quality_read: RequestKey & { productionId: number; buildId: number; snapshotHash: string }
  storyforge_open_world_creator_issue_export: McpToolArguments['storyforge_open_world_creator_quality_read'] & { issueReceiptHash: string }
  storyforge_open_world_creator_calibration_preview: { productionId: number; buildId: number }
  storyforge_open_world_creator_calibration_failure_read: RequestKey & { productionId: number; buildId: number; calibrationOperationId: string; outputHash: string }
  storyforge_open_world_creator_quality_change: RequestKey & { productionId: number; buildId: number; snapshotHash: string;
    change: { kind: 'report-issue'; severity: 'advisory' | 'blocking'; category: TextOpenWorldCreatorIssueCategoryV1;
      summary: string; preconditions: string[]; reproductionSteps: string[]; expected: string; actual: string;
      affectedStableKeys: string[]; sessionId?: number } | { kind: 'waive-advisory'; issueReceiptHash: string; reason: string }
      | { kind: 'graybox'; sessionIds: number[]; authorNote: string }
      | { kind: 'calibrate'; reuseReceiptHash?: string }
      | { kind: 'full-playtest'; routes: Array<{ sessionId: number; reportedActiveMinutes: number }>; authorNote: string;
        assessments: TextOpenWorldCreatorFullPlaytestAssessmentV1[]; costObservation: { source: 'provider-dashboard'; runtimeCostUsd: number; note: string }
          | { source: 'not-available'; runtimeCostUsd: null; note: string } }
      | { kind: 'verify-update'; sourceSessionId: number; sourceStateHash: string;
        save: { mode: 'continued-on-source-release' } | { mode: 'explicit-migration-child'; migratedSessionId: number; migratedStateHash: string };
        issueResolutions: Array<{ sourceIssueReceiptHash: string; targetRouteWitnessKeys: string[]; verificationNote: string }>;
        lowScoreResolutions: Array<{ criterionKey: TextOpenWorldCreatorFullPlaytestCriterionV1; targetRouteWitnessKeys: string[]; verificationNote: string }>;
        authorNote: string }
      | { kind: 'finalize'; semanticWaivers: TextOpenWorldCreatorSemanticWaiverV1[]; authorNote: string } }
  storyforge_open_world_creator_release_preview: { productionId: number; buildId: number }
  storyforge_open_world_creator_publish: RequestKey & { productionId: number; buildId: number; adoptionIntentHash: string;
    expectedPackageHash: string; qualityReceiptHash: string; label: string }
  storyforge_open_world_creator_play_preview: { productionId: number; buildId: number; worldGroupId?: number }
  storyforge_open_world_creator_play: RequestKey & { productionId: number; buildId: number; worldGroupId?: number;
    previewHash: string; expectedPackageHash: string }
  storyforge_open_world_creator_visual_review: { productionId: number; buildId: number }
  storyforge_open_world_creator_visual_read: RequestKey & { productionId: number; buildId: number; assetsHash: string; artifactKey: string; contentHash: string }
  storyforge_open_world_creator_visual_confirm: RequestKey & { productionId: number; buildId: number; assetsHash: string; decisions: TextOpenWorldVisualDecisionV1[] }
  storyforge_open_world_creator_media_workspace: { productionId: number; buildId: number }
  storyforge_open_world_creator_media_stage: RequestKey & { productionId: number; buildId: number; mediaRequirementsHash: string;
    artifactKey: string; expectedSha256?: string }
  storyforge_open_world_creator_media_plan: CreatorMediaPlanInput
  storyforge_open_world_creator_media_start: RequestKey & CreatorMediaPlanInput & { mediaPlanHash: string; targetPlanHash: string }
  storyforge_open_world_creator_rebuild_preview: { productionId: number; buildId: number; kind: 'budget-recovery' | 'artifact-repair' }
  storyforge_open_world_creator_rebuild: RequestKey & { productionId: number; buildId: number; kind: 'budget-recovery' | 'artifact-repair';
    expectedStateRevision: number; basePlanHash: string; targetPlanHash: string; evidenceHash: string }
  storyforge_open_world_creator_paused_options: { productionId: number; buildId: number }
  storyforge_open_world_creator_resume: RequestKey & { productionId: number; buildId: number; pauseHash: string;
    accounting?: 'confirmed-not-charged' | 'charge-reservation-upper-bound'; change: { kind: 'resume' }
      | { kind: 'continue-revision'; revisionHash: string }
      | { kind: 'revise'; targetHash: string; note: string; authorDraftJson: string } }
  storyforge_open_world_creator_edit_target: CreatorEditKey
  storyforge_open_world_creator_edit_basis_read: RequestKey & CreatorEditKey & { baseDraftHash: string }
  storyforge_open_world_creator_edit_generate: RequestKey & CreatorEditKey & { baseDraftHash: string;
    edit: { mode: 'direct'; operations: TextOpenWorldCreatorEditPatchOperationV1[] } | { mode: 'agent'; authorInstruction: string } }
  storyforge_open_world_creator_edit_state: { productionId: number; buildId: number; runId: number }
  storyforge_open_world_creator_edit_evidence: RequestKey & { productionId: number; buildId: number; runId: number;
    kind: 'candidate' | 'raw-response'; evidenceHash: string }
  storyforge_open_world_creator_edit_control: RequestKey & { productionId: number; buildId: number; runId: number; expectedSequence: number;
    decision: { kind: 'revise'; candidateHash: string; operations: TextOpenWorldCreatorEditPatchOperationV1[] }
      | { kind: 'confirm' | 'reject'; candidateHash: string }
      | { kind: 'resume' | 'cancel-intake' | 'abandon-unknown'; intakeHash: string } }
  storyforge_adventure_author_review_list: { productionId: number; buildId: number; panel: 'artifacts' | 'media'; offset?: number }
  storyforge_adventure_author_review_read: RequestKey & Omit<McpToolArguments['storyforge_adventure_author_review_list'], 'offset'>
    & { artifactKey: string; version: number; contentHash: string }
  storyforge_adventure_author_media_revise: Omit<McpToolArguments['storyforge_adventure_author_review_read'], 'panel'> & {
    expectedStateRevision: number
    change: { kind: 'lock' } | { kind: 'unlock' } | { kind: 'regenerate'; reviewReceiptHash: string }
      | { kind: 'upload-replacement'; expectedSha256?: string; altText?: string; license: string; declaration: string;
        attribution?: string; commercialUse: boolean; redistribution: boolean }
  }
  storyforge_adventure_author_content_revise: RequestKey & { productionId: number; buildId: number; expectedStateRevision: number;
    revisions?: Array<Omit<import('../../src/lib/types').TextAdventureContentRevisionV1, 'artifactKey'> & { artifactKey: string }>
    expectedFileSha256?: string }
  storyforge_adventure_author_visual_review: { productionId: number; buildId: number }
  storyforge_adventure_author_visual_confirm: RequestKey & { productionId: number; buildId: number; reviewHash: string;
    decisions: Array<{ assetKey: string; contentHash: string; decision: 'approved' | 'rejected'; note: string }> }
  storyforge_adventure_player_view: { sessionId: number }
  storyforge_adventure_player_open: RuntimePlayerOpen
  storyforge_adventure_player_action: RequestKey & RuntimeSaveHead & { sessionId: number; action:
    { type: 'act'; actionKey: string } | { type: 'choose'; choiceKey: string } | { type: 'allocate-skill-point'; abilityKey: string } }
  storyforge_adventure_player_history: RequestKey & RuntimeSaveHead & { sessionId: number; throughSequence?: number; beforeCommandId?: string }
  storyforge_adventure_player_map: { sessionId: number }
  storyforge_adventure_player_media_list: { sessionId: number }
  storyforge_adventure_player_media_read: RequestKey & RuntimeSaveHead & { sessionId: number; runtimeSourceHash: string; assetKey: string; assetHash: string }
  storyforge_adventure_player_checkpoint_list: CheckpointList
  storyforge_adventure_player_checkpoint_inspect: { sessionId: number; checkpointId: number }
  storyforge_adventure_player_checkpoint_save: CheckpointSave
  storyforge_adventure_player_checkpoint_repair: RequestKey & { sessionId: number; checkpointId: number; expectedRevision: string }
  storyforge_adventure_player_fork: RuntimeSaveBranch & { title: string }
  storyforge_adventure_player_save_delete_preview: { sessionId: number }
  storyforge_adventure_player_save_delete: RequestKey & { sessionId: number; expectedRevision: string }
  storyforge_adventure_player_model_start: RequestKey & RuntimeSaveHead & { sessionId: number; task: { type: 'intent'; text: string } | { type: 'narration' } }
  storyforge_adventure_player_model_list: { sessionId: number; beforeRunId?: number }
  storyforge_adventure_player_model_get: { sessionId: number; runId: number }
  storyforge_adventure_player_model_candidate_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_adventure_player_model_response_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; responseHash: string }
  storyforge_adventure_player_model_decide: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; candidateHash: string; decision: 'adopt' | 'discard' }
  storyforge_adventure_player_model_cancel: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number }
  storyforge_adventure_package_export: RequestKey & Release & { format: 'community-json' | 'web-zip' }
  storyforge_adventure_package_import: RequestKey & { expectedSha256?: string }
  storyforge_adventure_package_list: { beforeReleaseId?: number }
  storyforge_adventure_package_delete_preview: { releaseId: number }
  storyforge_adventure_package_delete: RequestKey & { releaseId: number; expectedRevision: string }
  storyforge_chat_authoring_get: Record<string, never>
  storyforge_chat_authoring_read: RequestKey & { expectedRevision: string }
  storyforge_chat_authoring_save: McpToolArguments['storyforge_chat_authoring_read'] & { title?: string; settings: Record<string, Json> }
  storyforge_chat_authoring_world_choices: McpToolArguments['storyforge_chat_authoring_read'] & { afterReleaseId?: number }
  storyforge_chat_authoring_world_select: McpToolArguments['storyforge_chat_authoring_read'] & Release & { sourceDeclarationHash?: string }
  storyforge_chat_authoring_source_options: McpToolArguments['storyforge_chat_authoring_read']
  storyforge_chat_authoring_source_review_read: McpToolArguments['storyforge_chat_authoring_read']
  storyforge_chat_authoring_source_review_confirm: McpToolArguments['storyforge_chat_authoring_read'] & { review: Record<string, Json> }
  storyforge_chat_authoring_source_run_get: { task: ChatSourceTask; runId?: number }
  storyforge_chat_authoring_source_run_start: RequestKey & { expectedRevision: string; action:
    { task: 'source-suggestions'; source: ChatSourceSelection & { actorKey?: string } }
    | { task: 'role-profile'; source: ChatSourceActorSelection }
    | { task: 'source-units'; source: ChatSourceSelection }
    | { task: 'source-units-review'; source: ChatSourceSelection; candidate: ChatSourceJson }
    | { task: 'source-unit-confirmation'; source: ChatSourceSelection; candidate: ChatSourceJson; permissions: ChatSourceJson[] } }
  storyforge_chat_authoring_source_run_read: RequestKey & ChatSourceRunHead & { output: 'response' | 'candidate' | 'failure'; expectedHash: string }
  storyforge_chat_authoring_source_run_control: RequestKey & ChatSourceRunHead & { action: 'recover' | 'end' }
  storyforge_chat_authoring_source_state_read: RequestKey & { expectedRevision: string; kind: 'role-profiles' | 'source-units' }
  storyforge_chat_authoring_source_edit: RequestKey & { expectedRevision: string; action:
    { kind: 'confirm-role-profile'; source: ChatSourceActorSelection; candidate: ChatSourceJson }
    | { kind: 'remove-role-profile'; actorKey: string }
    | { kind: 'remove-source-units'; fragmentKeys: string[] }
    | { kind: 'adopt-role-profile'; runId: number; expectedLastSequence: number; candidateHash: string; candidate: ChatSourceJson }
    | { kind: 'adopt-source-units'; runId: number; expectedLastSequence: number; candidateHash: string } }
  storyforge_chat_authoring_card_import: McpToolArguments['storyforge_chat_authoring_read'] & { identity: string; expectedSha256?: string }
  storyforge_chat_authoring_consult_get: { runId?: number }
  storyforge_chat_authoring_consult_generate: McpToolArguments['storyforge_chat_authoring_read'] & { question: string; priorRunId?: number;
    source?: { projectionHash: string; fragmentKeys: string[] } }
  storyforge_chat_authoring_consult_recover: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_chat_authoring_consult_end: McpToolArguments['storyforge_chat_authoring_consult_recover']
  storyforge_chat_authoring_consult_candidate_read: McpToolArguments['storyforge_chat_authoring_consult_recover'] & { candidateHash: string }
  storyforge_chat_authoring_consult_response_read: McpToolArguments['storyforge_chat_authoring_consult_recover'] & { responseHash: string }
  storyforge_chat_authoring_consult_adopt: McpToolArguments['storyforge_chat_authoring_consult_candidate_read'] & { expectedRevision: string;
    fields: import('../../src/lib/character-interaction/consultation-plan').ChatPlanFieldV1[] }
  storyforge_chat_authoring_consult_legacy_read: McpToolArguments['storyforge_chat_authoring_read'] & { beforeTurnId?: string }
  storyforge_chat_author_build_get: { productionId: number }
  storyforge_chat_author_consultation_evidence_read: RequestKey & { productionId: number; expectedStateRevision: number; briefRevision: number; briefHash: string; sourcePlanHash: string }
  storyforge_chat_author_build_read: RequestKey & { productionId: number; buildId: number; previewHash: string; page: 'characters' | 'scenes' | 'media' }
  storyforge_chat_author_build_asset_read: Omit<McpToolArguments['storyforge_chat_author_build_read'], 'page'> & { assetKey: string; assetHash: string }
  storyforge_chat_author_situation_read: RequestKey & { productionId: number; buildId: number; expectedStateRevision: number }
  storyforge_chat_author_situation_confirm: McpToolArguments['storyforge_chat_author_situation_read'] & { sourceHash: string; candidatesHash: string; selectedOptionKey: string }
  storyforge_chat_author_media_review: McpToolArguments['storyforge_chat_author_situation_read']
  storyforge_chat_author_media_confirm: McpToolArguments['storyforge_chat_author_media_review'] & { sourceHash: string }
  storyforge_chat_author_media_review_asset: McpToolArguments['storyforge_chat_author_media_confirm'] & { assetKey: string; assetHash: string }
  storyforge_chat_experience_export: RequestKey & Release
  storyforge_chat_experience_import: RequestKey & { expectedSha256?: string }
  storyforge_chat_player_upgrade_preview: { sessionId: number; targetReleaseId: number; targetReleaseHash: string }
  storyforge_chat_player_upgrade_copy: RequestKey & McpToolArguments['storyforge_chat_player_upgrade_preview'] & { planHash: string; title: string }
  storyforge_ttrpg_design_list: { runId?: number }
  storyforge_ttrpg_design_generate: RequestKey & { expectedRevision: string; instruction: string; sections: string[] }
  storyforge_ttrpg_design_read: RequestKey & { runId: number; expectedLastSequence: number; artifact: 'original' | 'candidate'; contentHash: string }
  storyforge_ttrpg_design_resolve: RequestKey & { runId: number; expectedLastSequence: number; decision:
    | { kind: 'adopt'; candidateHash: string; selection: Record<string, string>; confirmedFactKeys: string[] }
    | { kind: 'dismiss'; acknowledgeUnknown: boolean } | { kind: 'recover-original' } | { kind: 'recover-adoption' } }
  storyforge_ttrpg_authoring_get: Record<string, never>
  storyforge_ttrpg_authoring_read: RequestKey & { expectedRevision: string }
  storyforge_ttrpg_authoring_rules: RequestKey & { expectedRevision: string; saved?: { id: number; contentHash: string } }
  storyforge_ttrpg_authoring_rule_import: RequestKey & { expectedRevision: string; rule: 'standard' | Record<string, unknown> }
  storyforge_ttrpg_authoring_save: RequestKey & { expectedRevision: string; title: string; settings: Record<string, unknown> }
  storyforge_ttrpg_authoring_world_choices: McpToolArguments['storyforge_ttrpg_authoring_read']
  storyforge_ttrpg_authoring_world_select: RequestKey & Release & { expectedRevision: string; sourceDeclarationHash?: string }
  storyforge_ttrpg_authoring_sources: McpToolArguments['storyforge_ttrpg_authoring_read']
  storyforge_ttrpg_authoring_source_save: RequestKey & { expectedRevision: string; suggestionKey: string;
    selection: import('../../src/lib/types').ProductProductionSourceSelectionV1 }
  storyforge_ttrpg_authoring_brief_preview: McpToolArguments['storyforge_ttrpg_authoring_read']
  storyforge_ttrpg_authoring_brief_prepare: RequestKey & { expectedRevision: string; briefHash: string }
  storyforge_town_authoring_get: Record<string, never>
  storyforge_town_authoring_read: RequestKey & { expectedRevision: string }
  storyforge_town_authoring_save: RequestKey & { expectedRevision: string; title: string;
    settings: import('../../src/lib/ai-town/authoring-contract').AiTownAuthoringSettingsV1 }
  storyforge_town_authoring_world_select: RequestKey & Release & { expectedRevision: string; sourceDeclarationHash?: string }
  storyforge_town_authoring_sources: McpToolArguments['storyforge_town_authoring_read']
  storyforge_town_authoring_source_save: RequestKey & { expectedRevision: string; suggestionKey: string;
    selection: import('../../src/lib/types/product-production').ProductProductionSourceSelectionV1 }
  storyforge_town_authoring_brief_preview: McpToolArguments['storyforge_town_authoring_read']
  storyforge_town_authoring_brief_prepare: McpToolArguments['storyforge_town_authoring_read'] & { briefHash: string }
  storyforge_town_authoring_consult_generate: McpToolArguments['storyforge_town_authoring_read'] & { question: string }
  storyforge_town_authoring_consult_get: { runId: number }
  storyforge_town_authoring_consult_candidate_read: McpToolArguments['storyforge_town_authoring_consult_end'] & { candidateHash: string }
  storyforge_town_authoring_consult_response_read: McpToolArguments['storyforge_town_authoring_consult_end'] & { responseHash: string }
  storyforge_town_authoring_consult_adopt: McpToolArguments['storyforge_town_authoring_consult_candidate_read'] & { expectedRevision: string }
  storyforge_town_authoring_consult_end: RequestKey & { runId: number; expectedLastSequence: number }
  storyforge_town_authoring_consult_history: McpToolArguments['storyforge_town_authoring_read'] & { archived: boolean; beforeTurnId?: string }
  storyforge_town_authoring_consult_archive: McpToolArguments['storyforge_town_authoring_read']
  storyforge_town_author_build_get: { productionId: number }
  storyforge_town_author_build_read: RequestKey & { productionId: number; buildId: number; previewHash: string;
    page: 'characters' | 'schedule' | 'media' | 'media-all' }
  storyforge_town_author_build_asset: RequestKey & Omit<McpToolArguments['storyforge_town_author_build_read'], 'requestKey' | 'page'> & { assetKey: string; assetHash: string }
  storyforge_town_author_build_revise: McpToolArguments['storyforge_town_author_build_read'] & { expectedStateRevision: number; instruction: string }
  storyforge_town_player_view: { sessionId: number }
  storyforge_town_player_open: RuntimePlayerOpen
  storyforge_town_player_history: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string; beforeDay?: number; throughSequence?: number }
  storyforge_town_player_checkpoint_list: CheckpointList
  storyforge_town_player_checkpoint_save: CheckpointSave
  storyforge_town_player_fork: RuntimeSaveBranch & { title: string }
  storyforge_town_player_save_delete_preview: { sessionId: number }
  storyforge_town_player_save_delete: RequestKey & { sessionId: number; expectedRevision: string }
  storyforge_town_player_media_list: { sessionId: number }
  storyforge_town_player_media_read: RequestKey & { sessionId: number; assetKey: string; assetHash: string; runtimeSourceHash: string }
  storyforge_town_player_send: RequestKey & RuntimeSaveHead & { sessionId: number; residentKey: string; text: string }
  storyforge_town_player_conversation_integrate: RequestKey & RuntimeSaveHead & { sessionId: number; residentKey: string; messageSequence: number; replySequence?: number }
  storyforge_town_player_reply_generate: RequestKey & RuntimeSaveHead & { sessionId: number; residentKey: string; messageSequence: number }
  storyforge_town_player_reply_get: { sessionId: number; runId: number }
  storyforge_town_player_reply_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_town_player_reply_decide: McpToolArguments['storyforge_town_player_reply_read'] & { decision: 'adopt' | 'discard' }
  storyforge_town_player_reply_end: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number }
  storyforge_town_player_director_generate: RequestKey & RuntimeSaveHead & { sessionId: number }
  storyforge_town_player_director_get: { sessionId: number; runId: number }
  storyforge_town_player_director_candidate_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_town_player_director_response_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; responseHash: string }
  storyforge_town_player_director_decide: McpToolArguments['storyforge_town_player_director_candidate_read'] & { decision: 'adopt' | 'discard' }
  storyforge_town_player_director_end: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number }
  storyforge_town_player_action: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string; action:
    { type: 'enter' } | { type: 'move'; locationKey: string } |
    { type: 'act'; kind: 'talk' | 'help' | 'work' | 'gift' | 'cook' | 'care' | 'observe'; residentKey?: string; note?: string } |
    { type: 'wait' } | { type: 'event'; seedKey: string } | { type: 'offline'; days: number } |
    { type: 'major-change'; candidateKey: string; decision: 'accepted' | 'rejected' } }
  storyforge_chat_player_view: { sessionId: number }
  storyforge_chat_player_open: RequestKey & RuntimeSaveHead & { sessionId: number }
  storyforge_chat_player_history: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string; beforeSequence?: number }
  storyforge_chat_player_message_plan: RequestKey & RuntimeSaveHead & { sessionId: number; target:
    { kind: 'retrieval' | 'edit' | 'continue' | 'option'; messageId: string } | { kind: 'pending' } }
  storyforge_chat_player_message_change: RequestKey & RuntimeSaveHead & { sessionId: number; planHash: string; action:
    { kind: 'retrieval'; messageId: string; excluded: boolean } | { kind: 'edit'; messageId: string; text: string } |
    { kind: 'continue'; messageId: string } | { kind: 'option'; messageId: string; optionKey: 'option-1' | 'option-2' } }
  storyforge_chat_player_edit_apply: RequestKey & RuntimeSaveHead & { sessionId: number; planHash: string; action:
    { kind: 'cancel' } | { kind: 'player' | 'generate'; text?: string } }
  storyforge_chat_player_edit_run_get: { sessionId: number; runId: number }
  storyforge_chat_player_edit_run_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_chat_player_edit_run_decide: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; action:
    { kind: 'adopt'; candidateHash: string } | { kind: 'cancel' | 'resume-review' } }
  storyforge_chat_player_send: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string;
    text: string; audienceKeys: string[] | null }
  storyforge_chat_player_draft_get: { sessionId: number }
  storyforge_chat_player_draft_read: RequestKey & { sessionId: number; expectedRevision: number }
  storyforge_chat_player_draft_save: McpToolArguments['storyforge_chat_player_draft_read'] & { text: string; audienceKeys?: string[] | null }
  storyforge_chat_player_draft_send: McpToolArguments['storyforge_chat_player_draft_read'] & McpToolArguments['storyforge_chat_player_scene_get']
  storyforge_chat_player_checkpoint_list: CheckpointList
  storyforge_chat_player_checkpoint_save: CheckpointSave
  storyforge_chat_player_fork: RuntimeSaveBranch & { title: string }
  storyforge_chat_player_reply_generate: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string;
    replyToSequence: number; participantKey: string }
  storyforge_chat_player_reply_get: { sessionId: number; runId: number }
  storyforge_chat_player_reply_read: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number; candidateHash: string }
  storyforge_chat_player_reply_decide: McpToolArguments['storyforge_chat_player_reply_read'] & { decision: 'adopt' | 'discard' }
  storyforge_chat_player_narrative_compare: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string;
    participantKey: string; source: { kind: 'scene-start' | 'continue' | 'return' } |
      { kind: 'player-response'; replyToSequence: number } | { kind: 'resume'; triggerSequence: number }; audienceKeys?: string[] | null }
  storyforge_chat_player_run_progress: { sessionId: number; runId: number }
  storyforge_chat_player_narrative_context_list: { sessionId: number; offset?: number }
  storyforge_chat_player_narrative_context_read: RequestKey & { sessionId: number; runId: number }
  storyforge_chat_player_narrative_get: { sessionId: number; runId: number }
  storyforge_chat_player_narrative_resume_review: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number }
  storyforge_chat_player_narrative_read: McpToolArguments['storyforge_chat_player_narrative_resume_review'] & { candidateHash: string }
  storyforge_chat_player_narrative_select: McpToolArguments['storyforge_chat_player_narrative_read'] & { optionKey: 'option-1' | 'option-2' }
  storyforge_chat_player_narrative_cancel: McpToolArguments['storyforge_chat_player_narrative_resume_review']
  storyforge_chat_player_records_list: { sessionId: number; baseSequence: number; baseStateHash: string; kind: 'memory' | 'relationship' | 'commitment'; offset?: number }
  storyforge_chat_player_records_read: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string; record:
    { kind: 'memory'; memoryId: string; sources?: 'original' | 'candidates'; offset?: number } |
    { kind: 'relationship'; participantKey: string; dimensionKey: string; offset?: number } | { kind: 'commitment'; commitmentKey: string } }
  storyforge_chat_player_memory_change: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string; memoryId: string; action:
    { kind: 'accept' | 'reject' | 'disable' | 'enable' | 'revoke' | 'pin' | 'unpin' } |
    { kind: 'correct'; content: string; sourceEventSequences: number[]; evidenceExcerpt: string; reason: string } }
  storyforge_chat_player_memory_generate: RequestKey & McpToolArguments['storyforge_chat_player_scene_get'] & { participantKey: string }
  storyforge_chat_player_memory_run_get: { sessionId: number; runId: number }
  storyforge_chat_player_memory_review_resume: RequestKey & { sessionId: number; runId: number; expectedLastSequence: number }
  storyforge_chat_player_memory_run_cancel: McpToolArguments['storyforge_chat_player_memory_review_resume']
  storyforge_chat_player_memory_candidate_read: McpToolArguments['storyforge_chat_player_memory_review_resume'] & { candidateHash: string }
  storyforge_chat_player_memory_candidate_record: McpToolArguments['storyforge_chat_player_memory_candidate_read']
  storyforge_chat_player_scene_get: { sessionId: number; baseSequence: number; baseStateHash: string }
  storyforge_chat_player_scene_change: RequestKey & McpToolArguments['storyforge_chat_player_scene_get'] & { action:
    { kind: 'start'; sceneKey: string } | { kind: 'end'; reason?: string } |
    { kind: 'presence'; participantKey: string; present: boolean } | { kind: 'choice'; choiceKey: string } | { kind: 'fixed'; ruleKey: string } }
  storyforge_chat_player_save_delete_preview: { sessionId: number }
  storyforge_chat_player_save_delete: RequestKey & { sessionId: number; expectedRevision: string }
  storyforge_chat_player_media_list: McpToolArguments['storyforge_chat_player_scene_get']
  storyforge_chat_player_media_read: RequestKey & McpToolArguments['storyforge_chat_player_media_list'] & { assetKey: string; assetHash: string }
  storyforge_chat_player_media_preview: McpToolArguments['storyforge_chat_player_media_list'] & { retryFailed: boolean }
  storyforge_chat_player_media_generate: RequestKey & McpToolArguments['storyforge_chat_player_media_preview'] & { expectedRevision: string }
  storyforge_chat_player_media_auto: RequestKey & McpToolArguments['storyforge_chat_player_media_list'] & { expectedPaused: boolean; paused: boolean }
  storyforge_chat_player_voice_get: { sessionId: number }
  storyforge_chat_player_voice_change: RequestKey & { sessionId: number; expectedRevision: string; change:
    { kind: 'volume'; volume: number } | { kind: 'voice'; participantKey: string; voiceURI: string } }
  storyforge_chat_player_voice_session_get: { sessionId: number; messageId?: string }
  storyforge_chat_player_voice_session_control: RequestKey & RuntimeSaveHead & { sessionId: number; expectedRevision: string;
    action: { kind: 'listen' | 'finish' | 'pause' | 'resume' | 'stop' | 'confirm-transcript' | 'discard-transcript' }
      | { kind: 'speak'; messageId: string; sourceHash: string } }
  storyforge_chat_player_voice_transcript_read: RequestKey & RuntimeSaveHead & { sessionId: number; expectedRevision: string; transcriptHash: string }
  storyforge_ttrpg_player_open: RuntimePlayerOpen
  storyforge_ttrpg_scripted_table_catalog: { sessionId: number }
  storyforge_ttrpg_scripted_table_read: RequestKey & ScriptedTableHead & { viewer: ScriptedTableHuman | { role: 'owner' } | { role: 'spectator' } }
  storyforge_ttrpg_scripted_table_change: RequestKey & ScriptedTableHead & { seat: ScriptedTableHuman | { role: 'owner' }; change: ScriptedTableChange }
  storyforge_ttrpg_scripted_character_options: RequestKey & ScriptedTableHead & { seat: ScriptedTableHuman | { role: 'owner' }; actorKey: string }
  storyforge_ttrpg_scripted_media_list: RequestKey & ScriptedTableHead & { seat: ScriptedSeat }
  storyforge_ttrpg_scripted_media_read: RequestKey & ScriptedTableHead & { seat: ScriptedSeat; slotKey: string; contentHash: string }
  storyforge_ttrpg_scripted_media_change: RequestKey & ScriptedTableHead & { seat: ScriptedSeat;
    change: { kind: 'generate'; slotKey: string; promptAddition?: string; maximumCostUsd: number }
      | { kind: 'resume' | 'retry' | 'cancel'; requestId: number; expectedRevision: number } }
  storyforge_ttrpg_scripted_decision_generate: RequestKey & ScriptedTableHead & { seat: ScriptedSeat; objective: string;
    task: { kind: 'director'; actionSequence: number } | { kind: 'private-guidance' } | { kind: 'npc-action' | 'companion-action'; actorKey: string } }
  storyforge_ttrpg_scripted_decision_get: ScriptedDecisionRun
  storyforge_ttrpg_scripted_decision_read: RequestKey & ScriptedDecisionRun & { expectedLastSequence: number;
    artifact: { kind: 'candidate'; candidateHash: string } | { kind: 'original'; responseHash: string } }
  storyforge_ttrpg_scripted_decision_decide: RequestKey & ScriptedTableHead & ScriptedDecisionRun & { expectedLastSequence: number;
    candidateHash: string; decision: 'adopt' | 'reject' }
  storyforge_ttrpg_scripted_kp_generate: RequestKey & ScriptedTableHead & { seat: ScriptedTableHuman; actionSequence: number; objective: string }
  storyforge_ttrpg_scripted_kp_get: ScriptedKpRun
  storyforge_ttrpg_scripted_kp_read: RequestKey & ScriptedKpRun & { expectedLastSequence: number;
    artifact: { kind: 'candidate'; candidateHash: string } | { kind: 'original'; responseHash: string } }
  storyforge_ttrpg_scripted_kp_decide: RequestKey & ScriptedTableHead & ScriptedKpRun & { expectedLastSequence: number;
    candidateHash: string; decision: 'adopt' | 'reject' }
  storyforge_ttrpg_scripted_continuation_options: { sessionId: number }
  storyforge_ttrpg_scripted_continuation_preview: RequestKey & ScriptedContinuation
  storyforge_ttrpg_scripted_continuation_create: RequestKey & ScriptedContinuation & { planHash: string }
  storyforge_ttrpg_open_table_catalog: { sessionId: number }
  storyforge_ttrpg_open_desk_read: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    panel: 'context-trace' | 'memories' | 'brief' | 'situation' | 'public-situation' | 'consultation' | 'common-oracle' | 'entity' | 'facts'
      | 'identities' | 'world-patch' | 'sound' | 'voice' | 'oracle-model' | 'entity-model' | 'normalization-model'
    nativeRequestKey?: string; includePrivate?: boolean; includeGmOnly?: boolean }
  storyforge_ttrpg_open_audio: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    action: { kind: 'play' | 'stop'; sourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1; fade?: number }
      | { kind: 'listen-track'; sourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1; clipKey: string }
      | { kind: 'prepare-upload'; channel: 'music' | 'sfx' | 'ambience' | 'voice'; audience: 'private' | 'party' | 'public' | 'gm-only'
          privateActorKey: string | null; narrationSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1
          source: string; license: string; durationMs: number | null; fade: number }
      | { kind: 'script'; audience: 'private' | 'party' | 'gm-only'; privateActorKey: string | null
          narrationSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1 }
      | { kind: 'preview-reading'; audience: 'private' | 'party' | 'gm-only'; privateActorKey: string | null
          narrationSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1
          part: { textOffset: number; textLength: number }; overrides: Array<{ textOffset: number; textLength: number; spokenText: string }> }
      | { kind: 'confirm-audio' | 'reserve-voice'; ticket: string }
      | { kind: 'prepare-generated'; nativeRequestKey: string; candidateHash: string; name: string; source: string; license: string }
      | { kind: 'recover-intent' | 'cancel-unsent' | 'prepare-voice' | 'generate' | 'stop-job' | 'job' | 'recover-raw' | 'candidate'
          | 'prepare-candidate' | 'rejection' | 'adoption'; nativeRequestKey: string }
      | { kind: 'quality' | 'audition' | 'accept' | 'resume-review' | 'prepared-files'; nativeRequestKey: string; candidateHash: string }
      | { kind: 'reject'; nativeRequestKey: string; candidateHash: string; reason: string }
  }
  storyforge_ttrpg_open_model_desk: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    reviewHash: string
    action: { panel: 'brief'; kind: 'request'; maximumCostUsd: number; rawInput: string }
      | { panel: 'situation'; kind: 'request'; maximumCostUsd: number; rawInput: string; includeRuntimeEntities: boolean }
      | { panel: 'public-situation'; kind: 'request'; maximumCostUsd: number; rawInput: string; includeRuntimeEntities: boolean; sharingDecision: 'share-this-request-with-current-party'; delegationDecision: 'adopt-this-one-candidate' }
      | { panel: 'common-oracle'; kind: 'request'; maximumCostUsd: number; oracleSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1; contentHash: string; snapshotHash: string | null }
      | { panel: 'entity-model'; kind: 'request'; maximumCostUsd: number; selection: import('../../src/lib/ttrpg/open-entity-model-contract').TtrpgOpenEntityModelSelectionV1 }
      | { panel: 'oracle-model'; kind: 'request'; maximumCostUsd: number; oracleSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1; snapshotHash: string }
      | { panel: 'normalization-model'; kind: 'request'; maximumCostUsd: number; reviewSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1; reviewHash: string; snapshotHash: string }
      | { panel: 'brief' | 'situation' | 'public-situation'; kind: 'resume' }
      | { panel: 'brief' | 'situation'; kind: 'recover' | 'cancel-prepared' }
      | { panel: 'brief' | 'situation'; kind: 'decline' | 'repair-adoption'; candidateHash: string }
      | { panel: 'brief'; kind: 'adopt'; candidateHash: string }
      | { panel: 'situation'; kind: 'adopt'; candidateHash: string; templateHash: string; disclosure: 'player-and-discovery-text-reviewed' }
      | { panel: 'brief'; kind: 'finish'; epochKey: string }
      | { panel: 'situation' | 'public-situation'; kind: 'finish' | 'repair-response' }
      | { panel: 'situation' | 'public-situation'; kind: 'abandon-wait'; decision: 'abandon-wait-as-unknown' }
      | { panel: 'situation' | 'public-situation'; kind: 'enable'; templateKey: string }
      | { panel: 'public-situation'; kind: 'finalize'; delegationDecision: 'adopt-this-one-candidate' }
      | { panel: 'common-oracle' | 'entity-model' | 'oracle-model' | 'normalization-model'; kind: 'resume' | 'repair'; nativeRequestKey: string }
      | { panel: 'common-oracle' | 'entity-model' | 'oracle-model' | 'normalization-model'; kind: 'discard'; nativeRequestKey: string }
      | { panel: 'common-oracle'; kind: 'close-reviewed' | 'archive-unresumable'; nativeRequestKey: string }
      | { panel: 'entity-model'; kind: 'adopt'; nativeRequestKey: string; candidateHash: string }
      | { panel: 'oracle-model' | 'normalization-model' | 'common-oracle'; kind: 'review'; nativeRequestKey: string; candidateHash: string; interpretationDecision: 'accept' | 'reject'; interpretationReason: string | null
          choices: Array<{ proposalIndex: number; decision: 'adopt' | 'discard'; reason: string | null }> }
      | { panel: 'oracle-model' | 'normalization-model' | 'entity-model'; kind: 'close-window'; epochKey: string }
  }
  storyforge_ttrpg_open_patch_export: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    reviewBasisHash: string; selectedFactKeys: string[]; includePrivate?: boolean; includeGmOnly?: boolean }
  storyforge_ttrpg_open_desk_change: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    change: { kind: 'start-consultation' } | { kind: 'close-consultation' } | { kind: 'start-facts' } | { kind: 'close-facts' }
      | { kind: 'start-entities' } | { kind: 'close-entities' }
      | { kind: 'assert-fact'; oracleSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1
        proposal: import('../../src/lib/ttrpg/open-fact-ledger').TtrpgOpenOracleFactProposalV1; includeRuntimeEntities: boolean }
      | { kind: 'retire-fact'; factKey: string; reason: string }
      | { kind: 'propose-entities'; oracleSourceRef: import('../../src/lib/ttrpg/open-coordination').TtrpgOpenSourceRefV1
        proposals: import('../../src/lib/ttrpg/open-entity-contract').TtrpgOpenEntityProposalV1[] }
      | { kind: 'review-entities'; operationKey: string; planHash: string; actorKey: string; decision: 'approve' | 'reject' }
      | { kind: 'create-entities'; operationKey: string; planHash: string }
      | { kind: 'dispose-entities'; operationKey: string; planHash: string; reason: string }
      | ({ kind: 'observe-identities' | 'share-identities' } & Omit<import('../../src/lib/ttrpg/open-identity-knowledge-contract').TtrpgOpenIdentityKnowledgeRequestV1, 'mode'>)
      | { kind: 'consult' | 'consult-facts' | 'consult-entities'; oracleKey: string; question: string; likelihoodTierKey: string | null }
      | { kind: 'share-clue'; actorKey: string; sourceKnowledgeKey: string; audience: 'party' | 'private' | 'public'; recipientActorKeys: string[] }
      | { kind: 'record-memory'; draft: Omit<import('../../src/lib/ttrpg/open-memory-contract').TtrpgOpenMemoryDraftV1, 'revisionKey'> } }
  storyforge_ttrpg_open_table_recover: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    repair: { kind: 'gates' | 'human-narration'; operationKey: string }
      | { kind: 'response'; runId: number; nativeRequestKey: string }
      | { kind: 'intent' | 'model-narration'; runId: number; nativeRequestKey: string; candidateHash: string }
  }
  storyforge_ttrpg_open_table_read: RequestKey & { sessionId: number; baseSequence: number; baseStateHash: string;
    viewerKey: string; role: 'player' | 'host' }
  storyforge_ttrpg_open_seat_claim: McpToolArguments['storyforge_ttrpg_open_table_read'] & { seatRevision: number; aiAdviceAllowed: boolean }
  storyforge_ttrpg_open_start: McpToolArguments['storyforge_ttrpg_open_table_read'] & { acceptedItemKeys: string[] }
  storyforge_ttrpg_open_continuation_options: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    target?: { productReleaseId: number; releaseHash: string } }
  storyforge_ttrpg_open_continuation_start: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    target: { productReleaseId: number; releaseHash: string }; openingTemplateKeys: string[]; reason: string }
  storyforge_ttrpg_open_stage_options: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    target: { kind: 'open' } | { kind: 'close'; operationKey: string } }
  storyforge_ttrpg_open_stage_change: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    change: { kind: 'open'; templateKeys: string[] } | { kind: 'close'; operationKey: string; frozenPlanHash: string; summary: string } }
  storyforge_ttrpg_open_checkpoint_list: CheckpointList
  storyforge_ttrpg_open_checkpoint_save: CheckpointSave
  storyforge_ttrpg_open_fork: RuntimeSaveBranch & { title?: string }
  storyforge_ttrpg_open_discussion_read: McpToolArguments['storyforge_ttrpg_open_table_read'] & { beforeMessageKey?: string }
  storyforge_ttrpg_open_discussion_send: McpToolArguments['storyforge_ttrpg_open_table_read'] & { message: TtrpgOpenTableMessageRequestV1 }
  storyforge_ttrpg_open_manual_catalog: Omit<McpToolArguments['storyforge_ttrpg_open_table_read'], 'role'>
  storyforge_ttrpg_open_manual_propose: McpToolArguments['storyforge_ttrpg_open_manual_catalog'] & {
    basisHash: string; rawInput: string; rule: Omit<TtrpgOpenRuleRequestV1, 'actorKey' | 'controllerMode'> }
  storyforge_ttrpg_open_manual_resume: McpToolArguments['storyforge_ttrpg_open_manual_catalog'] & { epochKey: string }
  storyforge_ttrpg_open_intent_generate: McpToolArguments['storyforge_ttrpg_open_manual_catalog'] & { rawInput: string; maximumCostUsd: number }
  storyforge_ttrpg_open_intent_review: McpToolArguments['storyforge_ttrpg_open_manual_catalog'] & { runId: number; nativeRequestKey: string; candidateHash: string }
  storyforge_ttrpg_open_intent_clarify: McpToolArguments['storyforge_ttrpg_open_intent_review'] & {
    expectedCount: number; selection: { goal: string; method: string | null; targetRefs: string[]; requestedOutcome: string | null };
    effectBindings?: TtrpgOpenRuleRequestV1['effectBindings']; discovery?: TtrpgOpenRuleRequestV1['discovery'] }
  storyforge_ttrpg_open_intent_adopt: McpToolArguments['storyforge_ttrpg_open_intent_review'] & { clarificationHash?: string }
  storyforge_ttrpg_open_intent_reject: McpToolArguments['storyforge_ttrpg_open_intent_review'] & {
    change: { kind: 'reject' } | { kind: 'finish-receipt'; rejectionSequence: number } }
  storyforge_ttrpg_open_model_cancel: McpToolArguments['storyforge_ttrpg_open_manual_catalog'] & {
    nativeRequestKey: string; change: 'cancel' | 'finish-receipt' }
  storyforge_ttrpg_open_risk_decide: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    operationKey: string; actorKey: string; riskHash: string; decision: 'approve' | 'reject' }
  storyforge_ttrpg_open_private_choice_preview: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    operationKey: string; kind: 'effect' | 'knowledge'; templateKey: string }
  storyforge_ttrpg_open_private_choice_disclose: McpToolArguments['storyforge_ttrpg_open_private_choice_preview'] & { reviewHash: string }
  storyforge_ttrpg_open_consequence_choose: McpToolArguments['storyforge_ttrpg_open_private_choice_preview'] & {
    alternativeKey: string; riskHash: string; disclosureHash?: string }
  storyforge_ttrpg_open_effect_review: McpToolArguments['storyforge_ttrpg_open_table_read'] & {
    owner: 'pressure' | 'situations' | 'stage'; operationKey: string; cycleKey: string; workKey: string;
    request?: import('../../src/lib/ttrpg/open-pressure-effect').TtrpgOpenPressureEffectRequestV1 }
  storyforge_ttrpg_open_effect_propose: McpToolArguments['storyforge_ttrpg_open_effect_review'] & {
    request: import('../../src/lib/ttrpg/open-pressure-effect').TtrpgOpenPressureEffectRequestV1; reviewKey: string; riskHash: string }
  storyforge_ttrpg_open_effect_decide: Omit<McpToolArguments['storyforge_ttrpg_open_effect_review'], 'role' | 'request'> & {
    actorKey: string; reviewKey: string; riskHash: string; decision: 'approve' | 'reject' }
  storyforge_ttrpg_open_settle: McpToolArguments['storyforge_ttrpg_open_table_read'] & { operationKey: string; frozenPlanHash: string }
  storyforge_ttrpg_open_host_narrate: Omit<McpToolArguments['storyforge_ttrpg_open_settle'], 'role'> & { text: string }
  storyforge_ttrpg_open_kp_generate: Omit<McpToolArguments['storyforge_ttrpg_open_settle'], 'role'> & { maximumCostUsd: number }
  storyforge_ttrpg_open_kp_adopt: Omit<McpToolArguments['storyforge_ttrpg_open_settle'], 'role'> & { runId: number; nativeRequestKey: string; candidateHash: string }
  storyforge_ttrpg_open_kp_response_read: McpToolArguments['storyforge_ttrpg_open_settle'] & { runId: number; nativeRequestKey: string; rawResponseHash: string }
  storyforge_ttrpg_open_hosting_change: Omit<McpToolArguments['storyforge_ttrpg_open_table_read'], 'role'> & { epochKey: string; change:
    { kind: 'delegate'; maximumCostUsdPerCall: number } | { kind: 'resume' | 'stop'; delegationSequence: number } }
  storyforge_ttrpg_open_finish_turn: McpToolArguments['storyforge_ttrpg_open_table_read'] & { epochKey: string }
  storyforge_ttrpg_open_safety_change: McpToolArguments['storyforge_ttrpg_open_table_read'] & { status: 'active' | 'paused'; reason: string }
  storyforge_product_production_list: { productType?: ProductType; beforeProductionId?: number }
  storyforge_product_production_get: { productionId: number }
  storyforge_product_production_control: RequestKey & {
    productionId: number; expectedStateRevision: number; action: 'pause' | 'stop' | 'archive' | 'restore' | 'delete-adventure-draft' | 'revalidate-import'
  }
  storyforge_product_production_paused_get: { productionId: number; buildId: number }
  storyforge_product_production_task_evidence: { productionId: number; buildId: number; taskKey: string; offset?: number }
  storyforge_product_production_task_evidence_read: RequestKey & Omit<McpToolArguments['storyforge_product_production_task_evidence'], 'offset'> & {
    runId: number; runAttempt: number; index: number; evidenceHash: string }
  storyforge_product_production_quality: { productionId: number; buildId: number; playthroughOffset?: number }
  storyforge_product_production_quality_read: RequestKey & Omit<McpToolArguments['storyforge_product_production_quality'], 'playthroughOffset'> & {
    gate: 'browser-performance' | 'main-route' | 'media-runtime' | 'human-playtest' | 'human-visual'; receiptHash: string }
  storyforge_product_production_playtest_confirm: RequestKey & { productionId: number; buildId: number; previewHash: string;
    sessionId: number; eventStreamHash: string; review: { kind: 'main-route' } | { kind: 'adventure-human'; participantRole: 'author' | 'independent-player' } }
  storyforge_product_production_performance_start: RequestKey & { productionId: number; buildId: number; previewHash: string }
  storyforge_product_production_media_verify: McpToolArguments['storyforge_product_production_performance_start'] & { packageHash: string }
  storyforge_product_production_preview_open: RequestKey & { productionId: number; buildId: number; previewHash: string;
    packageHash: string; worldGroupId?: number }
  storyforge_product_production_resume: RequestKey & McpToolArguments['storyforge_product_production_paused_get'] & {
    pauseHash: string; accounting?: 'confirmed-not-charged' | 'charge-reservation-upper-bound' }
  storyforge_product_production_blocker_options: { productionId: number; buildId: number }
  storyforge_product_production_repair_candidates: McpToolArguments['storyforge_product_production_blocker_options'] & {
    blockerHash: string; section: string; page?: number }
  storyforge_ttrpg_campaign_proposals_options: { productionId: number }
  storyforge_ttrpg_campaign_proposals_generate: RequestKey & TtrpgCampaignDesignHead & {
    sections?: import('../../src/lib/types').TtrpgCampaignProposalSectionV2[] }
  storyforge_ttrpg_campaign_proposals_get: { productionId: number; startOperationId: string }
  storyforge_ttrpg_campaign_proposals_read: RequestKey & TtrpgCampaignDesignHead & { artifact: { kind: 'brief' }
    | (TtrpgCampaignProposalRun & { kind: 'candidate'; candidateHash: string }) | (TtrpgCampaignProposalRun & { kind: 'original'; responseHash: string }) }
  storyforge_ttrpg_campaign_proposals_change: RequestKey & TtrpgCampaignDesignHead & { change:
    | (TtrpgCampaignProposalRun & { kind: 'stage'; candidateHash: string })
    | import('../../src/lib/ttrpg/campaign-proposal').TtrpgCampaignSelectionChangeV2 }
  storyforge_ttrpg_production_diagnostics: { productionId: number; sessionId?: number }
  storyforge_ttrpg_production_diagnostics_read: RequestKey & ExpectedRevision & { productionId: number; sessionId: number; part: 'report' | 'revision-draft' }
  storyforge_ttrpg_production_original_options: { productionId: number; buildId: number }
  storyforge_ttrpg_production_original_query: RequestKey & McpToolArguments['storyforge_ttrpg_production_original_options'] & { taskKey: string; runId: number; attempt: number }
  storyforge_ttrpg_production_original_retain: RequestKey & McpToolArguments['storyforge_ttrpg_production_original_options'] & { recoveryHash: string }
  storyforge_ttrpg_production_original_book: McpToolArguments['storyforge_ttrpg_production_original_retain'] & {
    captureRunId: number; captureReceiptHash: string; disposition: 'use-native-token-usage' | 'charge-reservation-upper-bound' }
  storyforge_ttrpg_production_original_read: McpToolArguments['storyforge_ttrpg_production_original_retain'] & {
    captureRunId: number; captureReceiptHash: string; view: 'raw-response' | 'author-draft' }
  storyforge_ttrpg_production_revision_options: { productionId: number; buildId: number }
  storyforge_ttrpg_production_revision_source: RequestKey & McpToolArguments['storyforge_ttrpg_production_revision_options'] & TtrpgProductionRevisionAnchor & { stateHash: string }
  storyforge_ttrpg_production_revision_preview: McpToolArguments['storyforge_ttrpg_production_revision_options'] & { stateHash: string;
    change: (TtrpgProductionRevisionAnchor & ({ kind: 'content'; authorDraftJson: string; note: string } | { kind: 'book-no-dispatch' }))
      | { kind: 'budget'; maximumModelCalls: number; maximumInputTokens: number; maximumOutputTokens: number } }
  storyforge_ttrpg_production_revision_apply: RequestKey & McpToolArguments['storyforge_ttrpg_production_revision_preview'] & { proposalHash: string }
  storyforge_product_production_resolve_blocker: RequestKey & McpToolArguments['storyforge_product_production_blocker_options'] & {
    blockerHash: string; note?: string; accounting?: 'confirmed-not-charged' | 'charge-reservation-upper-bound';
    change: { kind: 'retry' } | { kind: 'change-capability' }
      | { kind: 'accept-product-private-expansion' | 'retry-source-review' | 'confirm-character-anchors' | 'cancel-build' } | { kind: 'author-edit'; authorDraftJson: string;
      candidates?: { section: string; page: number; contextSelectionHash: string };
      originalResponse?: { captureRunId: number; captureReceiptHash: string } } }
  storyforge_product_release_list: { productType?: ProductType; beforeReleaseId?: number }
  storyforge_product_release_export: RequestKey & Release
  storyforge_world_map_get: { worldNodeId?: number; afterNodeId?: number }
  storyforge_world_map_view_status: Record<string, never>
  storyforge_world_map_view_change: RequestKey & WorldNode & { expectedViewRevision: string;
    change: import('../../src/lib/world-map/mounted-map-view').MapViewChange }
  storyforge_world_map_view_export_png: RequestKey & WorldNode & { expectedExportRevision: string }
  storyforge_world_map_view_offshore_read: RequestKey & WorldNode & { expectedOffshoreRevision: string }
  storyforge_world_map_manual_change: RequestKey & ExpectedRevision & { change:
    | { action: 'create-node'; parentId: number | null; worldGroupId?: number; name: string }
    | (WorldNode & { action: 'rename-node'; name: string })
    | (WorldNode & { action: 'remove-node' | 'regenerate' })
    | (WorldNode & { action: 'scale'; kmPerPixel: number }) }
  storyforge_world_map_generate: RequestKey & WorldNode & ExpectedRevision & { mode: 'voronoi' | 'atlas' }
  storyforge_world_map_recover: RequestKey & WorldNode & { runId: number; expectedLastSequence: number;
    change: { action: 'restore-candidate'; candidateHash: string } | { action: 'abandon-run' } }
  storyforge_world_map_candidate_read: RequestKey & Candidate & { format: 'png' | 'json' }
  storyforge_world_map_adopt: RequestKey & Candidate
  storyforge_world_map_reject: RequestKey & Candidate
  storyforge_world_map_export_native: RequestKey & WorldNode & ExpectedRevision & { format: 'png' | 'json' }
  storyforge_world_map_atlas_describe: AtlasView
  storyforge_world_map_atlas_png: RequestKey & AtlasView & { layers?: Partial<AtlasLayers>; textScale?: number; artHash?: string }
  storyforge_world_map_basemap_export: RequestKey & AtlasView & { artHash: string; artworkState?: 'adopted' | 'stale' | 'temporary' }
  storyforge_world_map_paint_state: AtlasView
  storyforge_world_map_paint_mode_change: RequestKey & AtlasView & { expectedModeRevision: string; mode: 'procedural' | 'artwork' }
  storyforge_world_map_paint_generate: RequestKey & AtlasView
  storyforge_world_map_paint_import: RequestKey & AtlasView
  storyforge_world_map_paint_read: RequestKey & AtlasPaintCandidate
  storyforge_world_map_paint_adopt: RequestKey & AtlasPaintCandidate
  storyforge_world_map_paint_reject: RequestKey & AtlasPaintCandidate
  storyforge_world_map_paint_cache_status: AtlasView
  storyforge_world_map_paint_cache_clear: RequestKey & AtlasView & { expectedCacheRevision: string }
  storyforge_world_map_paint_remove: RequestKey & AtlasView & { artHash: string }
  storyforge_world_map_reference_import: RequestKey & WorldNode & ExpectedRevision
  storyforge_world_release_list: { beforeVersion?: number }
  storyforge_world_release_describe: Release
  storyforge_world_release_search: Release & { query?: string; cursor?: string }
  storyforge_world_release_read: RequestKey & Release & { resourceKey: string; evidenceIndex?: number }
  storyforge_world_narrative_query_options: WorldNarrativeQuery & { kind?: 'character' | 'location' | 'codex-entry' | 'world' | 'story-arc'; cursor?: string }
  storyforge_world_narrative_query: WorldNarrativeQuery & { filters?: AuthorWorldQueryPageInputV1 }
  storyforge_world_narrative_query_read: WorldNarrativeQuery & { scopeFingerprint: string; semanticId: string; revisionHash: string }
  storyforge_world_narrative_compile_preview: { sections?: ('foundation' | 'characters' | 'narrative' | 'outline')[];
    includeWorkSources?: boolean; base?: { revisionId: number; revisionHash: string } }
  storyforge_world_narrative_compile_list: { beforeRunId?: number }
  storyforge_world_narrative_compile_get: { runId: number }
  storyforge_world_narrative_compile_start: RequestKey & McpToolArguments['storyforge_world_narrative_compile_preview'] & { expectedInputHash: string }
  storyforge_world_narrative_compile_read: RequestKey & { runId: number; part: { kind: 'receipt' | 'manifest' | 'update'; hash: string } }
  storyforge_world_narrative_compile_control: RequestKey & { runId: number; expectedLastSequence: number;
    expectedInputHash: string; action: 'resume' | 'cancel' }
  storyforge_world_narrative_compile_seal: RequestKey & { runId: number; expectedLastSequence: number; expectedReceiptHash: string;
    label: string; parent?: { revisionId: number; revisionHash: string } }
  storyforge_world_revision_list: { beforeRevision?: number }
  storyforge_world_revision_compare: { before: Revision; after: Revision }
  storyforge_world_revision_preview: Sections
  storyforge_world_revision_freeze: RequestKey & Sections & { revisionHash: string; label: string; parentRevisionId?: number }
  storyforge_world_release_publish: RequestKey & Revision & { label?: string }
  storyforge_world_release_open_product: RequestKey & Release & { productType: 'ttrpg' | 'text-adventure' | 'text-open-world' }
  storyforge_world_release_export_package: RequestKey & Release & {
    authorName: string; attribution?: string; license: CommunityWorldLicense;
    allowedUses: Record<WorldPackageUse, boolean>; contentWarnings?: string[]
  }
  storyforge_world_source_attach: RequestKey
  storyforge_world_source_list: { afterReceiptId?: number }
  storyforge_world_source_export: RequestKey & { declarationHash: string }
  storyforge_operation_get: { operationId: string }
  storyforge_operation_find: { toolName: string; originalRequestKey: string }
  storyforge_operation_cancel: { operationId: string }
  storyforge_attachment_read: { attachmentId: string; offset: number; length: number }
  storyforge_attachment_release: { attachmentId: string }
}
// Keep the tool name first so TypeScript can index the large dispatch union by its unique discriminant.
export type ParsedMcpTool = {
  [Name in keyof McpToolArguments]: { name: Name; ok: true; args: McpToolArguments[Name] }
}[keyof McpToolArguments]
export type McpToolIssue = { ok: false; state: 'not_available' | 'invalid_input'; message: string }

export function mcpProjectLibraryKind(product: unknown): LibraryKind | undefined
export function isMcpProjectProduct(product: unknown): boolean
// eslint-disable-next-line no-unused-vars -- This declaration has no runtime implementation.
export function isProjectMcpTool(name: string): boolean
export function parseMcpTool(scope: McpGrantScope, name: string, input: unknown, product?: string, narrativePreview?: boolean): ParsedMcpTool | McpToolIssue
// eslint-disable-next-line no-unused-vars -- This declaration has no runtime implementation.
export function listMcpTools(scope: McpGrantScope, product?: string, narrativePreview?: boolean): {
  name: keyof McpToolArguments
  title: string
  description: string
  inputSchema: Record<string, unknown> & { type: 'object' }
  annotations: { readOnlyHint: boolean; destructiveHint: boolean; idempotentHint: boolean; openWorldHint: boolean }
}[]
