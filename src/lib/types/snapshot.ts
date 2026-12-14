import type { ChapterOrganizationCandidate, ChapterOrganizationDomain } from '../agent/chapter-organization'
import type { CharacterRoleWeight } from './character'
import type { AuthoringCandidate } from '../node-authoring/contracts'
import type { ScreenplaySceneStatus } from './screenplay'
import type { AdaptationPlanningStageV1 } from './adaptation'
import type { ComicEditorChangeV1, ComicPageStatus, ComicPanelStatus } from './comic'
import type { MotionDramaProductionPhaseV1, MotionDramaPromptStageV1 } from './motion-drama'
import type { ShortNovelProductionV1 } from './short-novel'
import type { ChapterStatus } from './outline'
import type { ChapterPostAdoptionInvalidationV1, ChapterPostAdoptionPlanV1 } from '../prose/post-adoption-policy'

export interface SnapshotAuthorEditReceiptV1 {
  characterDrivenChange?: { action: 'create' | 'copy' | 'rename' | 'set-active' | 'set-note' | 'add-character' | 'fill-arc'
    | 'remove-arc' | 'set-arc' | 'remove-plan' | 'adopt-volumes'; recordId: number | null; activePlanId: number | null;
    expectedRevision: string; volumeIds?: number[]; chapterIds?: number[]; detachedPlanIds?: number[] }
  worldRulesChange?: { action: 'set-entry' | 'set-note' | 'add-node' | 'edit-node' | 'clear-entry' | 'remove-node' | 'retry-draft';
    recordId: number; worldGroupId: number | null; expectedRevision: string; nodeId?: string; removedNodeIds?: string[] }
  comparePolish?: { chapterId: number; styleSampleId: string | null }
  chapterSave?: { path: string; chapter: { chapterId: number; outlineNodeId: number; resourceUid?: string;
    title: string; words: number; status: ChapterStatus; updatedAt: number; expectedRevision: string } }
  styleProfileChange?: { profileId: number;
    action: 'text' | 'enabled' | 'note' | 'remove-pair' | 'clear' | 'capture-pair' | 'record-feedback'; pairId?: string; feedbackId?: string }
  referenceAnalysisActivation?: { referenceId: number; runId: number; version: number; previousRunId: number | null }
  referenceRecordEdit?: { referenceId: number; updatedAt: number; valueHash: string }
  referenceRecordRemoval?: { referenceId: number; runId: number | null; removedRunIds: number[];
    removedChunkCount: number; removedLocalSourceCount: number; updatedRuleIds: number[] }
  shortNovelExpansion?: { previousTargetWordCount: number; targetWordCount: number; workUpdatedAt: number; chapterCount: number;
    manuscriptHash: string; productionId: number | null; productionRevision: number | null; sourceReleaseId: number | null; backupSha256: string }
  operationId: string
  worldId: number
  workId: number
  changedRecords: number
  changeCount: number
  postStateHash: string
  cultivationProgressDelete?: { eventId: number; remainingEventIds: number[] }
  cultivationProgressContext?: { enabled: boolean; updatedAt: number }
  powerRecordChange?: { table: 'worldviews' | 'powerSystems' | 'cultivationSystems'; recordId: number; worldGroupId: number | null;
    action: 'save-overview' | 'save-rules' | 'create-path' | 'edit-path' | 'add-stage' | 'edit-stage' | 'remove-stage' | 'remove-path';
    expectedRevision: string | null; stageId?: string; affected: { table: string; id: number; fields: string[] }[] }
  townSaveRemoval?: { sessionId: number; title: string; detachedSessionIds: number[] }
  chatSaveRemoval?: { sessionId: number; title: string; detachedSessionIds: number[] }
  adventureSaveRemoval?: { sessionId: number; title: string; detachedSessionIds: number[] }
  avgSaveRemoval?: { sessionId: number; title: string; detachedSessionIds: number[] }
  textOpenWorldSaveRemoval?: { sessionId: number; title: string; detachedSessionIds: number[] }
    | { sessionId: number; checkpointId: number; name: string }
  avgDraftChange?: { draftId: number; title: string; revision: number; expectedRevision: string; productionId: number | null;
    worldReleaseId: number | null; worldReleaseHash: string | null; sourcePurposeHash: string | null; editorHash?: string }
  adventurePackageRemoval?: { releaseId: number; releaseHash: string; title: string; sessionIds: number[];
    deletedMediaAssetCount: number; deletedMediaBindingCount: number; blobObjectIds: number[] }
  productPermissionChange?: { setting: 'production' | 'experimental-gm'; productionEnabled: boolean; experimentalGmEnabled: boolean; expectedRevision: string }
  ttrpgRuleImport?: {
    id: number; title: string; ruleSystemId: string; ruleSystemVersion: string; contentHash: string; changed: boolean
  }
  ttrpgDraftChange?: {
    draftId: number; title: string; revision: number; expectedRevision: string; runFormat: 'scripted' | 'open'
    worldReleaseId: number | null; worldReleaseHash: string | null; sourcePurposeHash: string | null
    suggestionKey: string | null; productionId: number | null; preparedRevision: number | null; briefHash?: string
  }
  townDraftChange?: { draftId: number; title: string; revision: number; expectedRevision: string;
    worldReleaseId: number | null; worldReleaseHash: string | null; sourcePurposeHash: string | null; suggestionKey: string | null;
    productionId: number | null; preparedRevision: number | null }
  townConsultCandidate?: { runId: number; candidateHash: string }
  chatDraftChange?: { draftId: number; title: string; revision: number; expectedRevision: string; settingsVersion: 1 | 2 | 3;
    worldReleaseId: number | null; worldReleaseHash: string | null; sourcePurposeHash: string | null; productionId: number | null;
    reviewedProjectionHash: string | null; importedCard?: { characterKey: string; name: string; origin: import('../character-interaction/private-character').ChatCharacterCardOriginV1 } }
  chatExperienceInstall?: { releaseId: number; releaseHash: string; releaseVersion: number; bundleHash: string; sourceSha256: string;
    title: string; reused: boolean; assetCount: number }
  outlineChange?: { changedNodeIds: number[]; removedNodeIds: number[] }
  locationChange?: { locationId: number; removedLocationIds: number[] }
  worldMapManualChange?: {
    action: 'create-node' | 'rename-node' | 'remove-node' | 'regenerate' | 'scale'
    worldGroupId: number | null
    worldNodeId: number
    deletedNodeIds: number[]
    updatedPortalNodeIds: number[]
    seed?: string
    kmPerPixel?: number
  }
  geographyChange?: { recordId: number; worldGroupId: number | null; nodeId: string | null; removedNodeIds: string[]; locationCount: number }
  codexEntryChange?: { entryId: number; categoryId: number; worldGroupId: number | null; action: 'add' | 'edit' | 'remove';
    affected: { table: string; id: number }[] }
  codexCategoryChange?: { categoryId: number; action: 'add' | 'edit' | 'remove'; removedCategoryIds: number[]; removedEntryIds: number[];
    affected: { table: string; id: number }[] }
  characterChange?: { characterId: number; action: 'create' | 'update'; roleWeight: CharacterRoleWeight }
    | { characterId: number; action: 'remove'; roleWeight: CharacterRoleWeight;
      affected: { table: string; id: number; action: 'delete' | 'detach'; fields: string[] }[]
      otherWorks?: { workCount: number; deletedRecords: number; detachedRecords: number } }
  characterRelationChange?: { relationId: number; action: 'create' | 'update' | 'remove' }
  storyArcChange?: { arcId: number; action: 'create' | 'update' | 'remove' | 'stage-add' | 'stage-patch' | 'stage-remove' | 'stage-repair'; stageId?: string;
    affected?: { table: string; id: number; action: 'delete' | 'detach' }[] }
  storyArcCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  characterDrivenCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  characterSupplementCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  characterGenerationCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  inspirationFragmentChange?: { fragmentId: string; action: 'add' | 'remove'; changed: boolean; expectedRevision: string }
  inspirationCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  inspirationVersionAdoption?: { versionId: string; versionHash: string; mode: 'single' | 'multiworld';
    records: { table: 'worldviews' | 'histories' | 'storyCores' | 'characters' | 'worldGroups'; id: number; fields: string[] }[] }
  inspirationPromptChange?: { module: 'inspiration.reverse' | 'inspiration.reverse.multiworld'; kind: 'bound' | 'follow-default'; configurationRevision: number; selectionHash: string }
  creativeRulesChange?: { recordId: number; fields: string[]; expectedRevision: string }
  creativeRulesCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  characterRevisionSelection?: { runId: number; candidateHash: string; outlineNodeIds: number[] }
  nodeFlowChange?: { flowId: number; action: 'create' | 'edit' | 'remove'; nodeId?: string; edgeId?: string; groupId?: string; copiedNodeIds?: string[];
    officialTemplateId?: string; affected?: { table: string; id: number; action: 'delete' | 'detach' }[] }
  nodeRunStarted?: { flowId: number; runId: number; planHash: string; modelExecution?: boolean; resumedFromRevision?: string;
    rerun?: { mode: 'stale' | 'target'; runId: number; expectedRevision: string } }
  nodeRunRecovered?: { flowId: number; runId: number; previousRevision: string; status: import('./node-flow').NodeRunStatus;
    pendingNodeIds: string[]; changed: boolean }
  nodeCandidateChange?: { flowId: number; runId: number; nodeId: string; action: 'revise' | 'adopt' | 'reject'; candidateHash: string;
    canonReceipt?: AuthoringCandidate['canonReceipt']; chapterId?: number; characterId?: number; storyArcIds?: number[];
    outlineNodeIds?: number[]; detailedOutlineId?: number; factLedger?: { ids: number[]; status: 'candidate'; skippedDuplicate: number };
    organization?: NodeOrganizationReceiptV1 }
  nodeRelationshipDecision?: { runId: number; candidateHash: string; originalOperationId: string }
  historyChange?: { kind: 'event' | 'keyword'; itemId: number; action: 'create' | 'edit' | 'remove';
    affected?: { table: string; id: number; action: 'delete' | 'detach' }[] }
  historyTextChange?: { recordId: number; worldGroupId: number | null; fields: ('overview' | 'eraSystem')[] }
  foreshadowChange?: { foreshadowId: number; action: 'create' | 'edit' | 'remove';
    affected?: { table: string; id: number; action: 'delete' | 'detach' }[] }
  storyTimelineChange?: { eventId: number; action: 'create' | 'edit' | 'remove';
    affected?: { table: string; id: number; action: 'delete' | 'detach' }[] }
  knowledgeChange?: { eventId: number; action: 'create' | 'confirm' | 'reject'; status: 'candidate' | 'confirmed' | 'rejected' }
  itemLedgerChange?: { entryId: number; action: 'create' | 'edit' | 'remove';
    totals: { characterId: number | null; heldByName: string; itemName: string; quantity: number }[] }
  stateCardChange?: { cardId: number; action: 'create' | 'edit' | 'repair' }
  emotionBeatChange?: { cardId: number; chapterId: number; outlineNodeId: number; action: 'create' | 'edit' | 'remove' }
  impactStaleChange?: { chapterId: number; affectedFactIds: number[] }
  chapterReconciliationReview?: { chapterId: number; outlineNodeId: number; outlineChanged: boolean; reviewStatus: string;
    reviewedReportHash: string; foreshadowId?: number; foreshadowCreated?: boolean }
  worldStructureChange?: { action: 'enable' | 'disable' | 'create-group' | 'edit-group' | 'remove-group' | 'reorder-groups' | 'create-link' | 'edit-link' | 'remove-link';
    itemIds: number[]; modeEnabled?: boolean; migratedWorldCount?: number; migratedRecordCount?: number;
    affected?: { table: string; id: number; action: 'delete' | 'detach' }[] }
  storyCoreChange?: { field: string; recordId: number; valueHash: string }
  worldviewFieldChange?: { field: string; worldGroupId: number | null; recordId: number; valueHash: string }
  storyCoreCandidateRevision?: { runId: number; previousCandidateHash: string; candidateHash: string }
  detailedSceneChange?: { outlineNodeId: number; detailId: number; sceneId: string; action: 'add' | 'edit' | 'remove' }
  detailedOutlineDecision?: { outlineNodeId: number; runId: number; candidateHash: string; action: 'adopt' | 'reject'; receiptHash: string | null }
  detailedOutlineRevision?: { outlineNodeId: number; runId: number; previousCandidateHash: string; candidateHash: string }
  deletedAdventureDraft?: { productionId: number; stateRevision: number; title: string }
  retrievalChange?:
    | { action: 'clear' | 'rebuild'; chapters: number; chunks: number; summaries: number; indexRevision: string }
    | { action: 'policy'; key: string; revision: number; policyHash: string; expectedRevision: string; enabled?: boolean; weight?: number }
    | { action: 'import'; written: number; skippedInvalid: number; skippedDuplicate: number; candidateIds: number[]; factRevision: string }
  factDecision?: { factId: number; decision: 'confirm' | 'reject' | 'replace-constitution'; savedStatus: string;
    savedRevision: string; affectedFactIds: number[] }
  proseRevision?: { chapterId: number; runId: number; previousCandidateHash: string; candidateHash: string }
  proseDecision?: { chapterId: number; runId: number; candidateHash: string; decision: 'adopt' | 'reject'; receiptHash: string | null
    postAdoption?: { plan: ChapterPostAdoptionPlanV1; invalidation: ChapterPostAdoptionInvalidationV1 } }
  comicStart?: { adaptationId: number; revision: number; manifestHash: string }
  comicMedia?: { assetKey: string; contentHash: string; target: { kind: 'panel' | 'subject'; id: number; revision: number };
    action: 'upload' | 'select' }
  comicMediaRemoval?: { adaptationId: number; assetKey: string; contentHash: string; blobObjectId: number;
    clearedPanelIds: number[]; clearedSubjectIds: number[]; clearedReferenceKeys: string[] }
  comicVisualSubjectChange?: { adaptationId: number; adaptationRevision: number; kind: 'save' | 'delete'; subjectId: number;
    subjectKey: string; subjectRevision: number | null; changedPanelIds: number[]; removedAssetKeys: string[]; clearedReferenceKeys: string[] }
  comicRelease?: { releaseId: number; previewHash: string; releaseHash: string }
  comicEditorChange?: { adaptationId: number; adaptationRevision: number; kind: ComicEditorChangeV1['kind'];
    pages: { pageId: number; key: string; chapterNumber: number; order: number; revision: number; status: ComicPageStatus }[];
    panels: { panelId: number; pageId: number; key: string; revision: number; order: number; status: ComicPanelStatus; letteringCount: number }[];
    deletedPageIds: number[]; deletedPanelIds: number[]; deletedAssetKeys: string[] }
  screenplayStart?: { adaptationId: number; revision: number; manifestHash: string }
  screenplaySceneStatus?: { sceneId: number; revision: number; status: 'reviewed' | 'locked' | 'draft' }
  screenplaySceneEdit?: { adaptationId: number; kind: 'create-from-card' | 'save' | 'duplicate' | 'split' | 'merge' | 'reorder' | 'delete';
    scenes: { sceneId: number; key: string; revision: number; order: number; episodeNumber: number; sceneNumber: number;
      status: ScreenplaySceneStatus; location: string }[];
    deletedSceneIds: number[]; changedCardIds: number[]; deletedCardIds: number[]; deletedReviewIssueIds: number[] }
  screenplayRelease?: { releaseId: number; previewHash: string; releaseHash: string }
  adaptationReopen?: { adaptationId: number; adaptationRevision: number; state: 'review'; workStatus: 'ongoing';
    releases: { releaseId: number; version: number; label: string; releaseHash: string }[] }
  adaptationSourceSync?: { adaptationId: number; adaptationRevision: number; medium: 'screenplay' | 'comic' | 'motion-drama';
    manifestVersion: number; manifestHash: string; sourceCoverage: 'full-text' | 'outline-only'; unitCount: number;
    productionRevision: number | null; resetDraftRecords: number; releaseHashes: string[] }
  adaptationPlanning?: { adaptationId: number; adaptationRevision: number; medium: 'screenplay' | 'comic';
    stage: AdaptationPlanningStageV1; manifestHash: string; valueHash: string; recordIds: number[] }
  adaptationDismissal?: { adaptationId: number; medium: 'screenplay' | 'comic'; issueId: number;
    issueKey: string; issueHash: string; status: 'dismissed'; reasonHash: string | null }
  adaptationAuthorReview?: { adaptationId: number; adaptationRevision: number; medium: 'screenplay' | 'comic';
    category: 'grounding' | 'dramaturgy' | 'page'; targetId: number; targetKey: string; targetRevision: number;
    reviewedPanels: { panelId: number; revision: number }[]; removedIssueIds: number[] }
  motionDramaEpisode?: { productionId: number; episodeNumber: number; revision: number }
  motionDramaManual?: { productionId: number; adaptationId: number; productionRevision: number; adaptationRevision: number;
    episodeNumber: number; stage: MotionDramaPromptStageV1; phase: MotionDramaProductionPhaseV1; recordIds: number[]; stageHash: string }
  motionDramaMedia?: { productionId: number; adaptationId: number; productionRevision: number;
    target: { kind: 'material'; subjectKey: string } | { kind: 'frame'; shotKey: string; role: 'start-frame' | 'key-frame' | 'end-frame' };
    action: 'upload' | 'select' | 'remove'; selectedKey: string | null; contentHash: string | null; removedVersionIds: number[] }
  motionDramaReview?: { productionId: number; adaptationId: number; productionRevision: number; episodeNumber: number;
    issueId: number; issueKey: string; status: 'resolved' | 'dismissed' }
  shortNovelAuthoring?: { productionId: number; productionRevision: number; phase: ShortNovelProductionV1['phase'];
    action: 'brief' | 'story-design' | 'scene-plan' | 'continuity-review' | 'decide-issue' | 'reopen';
    sourceHash: string; currentReleaseId: number | null; issue?: { issueKey: string; status: 'resolved' | 'dismissed' } }
  motionDramaPrompt?: { productionId: number; adaptationId: number; productionRevision: number; episodeNumber: number; stage: MotionDramaPromptStageV1;
    action: 'save' | 'restore' | 'reset' | 'set-instruction'; overrideScope: 'work' | 'episode'; resolvedFrom: 'built-in' | 'work' | 'episode';
    overrideRevision: number | null; historyCount: number; promptHash: string; authorInstructionHash: string | null }
  motionDramaPack?: { packId: number; episodeNumber: number; contentHash: string }
  motionDramaRelease?: { releaseId: number; previewHash: string; releaseHash: string }
}

export interface NodeOrganizationReceiptV1 {
  originalOperationId: string
  candidateEventId: number
  conversationId: number
  confirmationEventId: number
  chapterId: number
  written: Partial<Record<ChapterOrganizationDomain, number>>
  domainStatus: ChapterOrganizationCandidate['domainStatus']
  postStateHash: string
}

/** 原生手动快照中的批量文字替换恢复凭据。 */
export interface SnapshotRegisteredReplacementV1 {
  version: 1
  worldGroupId: number | null
  beforeStateHash: string
  changes: {
    target: string
    id: number
    count: number
    before: Record<string, unknown>
    worldGroupId: unknown
    homeWorldGroupId: unknown
    category?: { id: number; schemaHash: string }
  }[]
  undo?: { operationId: string; savedAt: number; postStateHash: string }
}

/** 原生智能改名写回同一快照的精确撤销补丁与本机回执。 */
export interface SnapshotEntityRenameV1 {
  version: 1
  patch: import('../editor/entity-rename').EntityRenameUndoPatch
  patchHash: string
  chapterReplacements: number
  undo?: { operationId: string; savedAt: number; postStateHash: string }
}

/** 项目快照 — 自动/手动备份 */
export interface Snapshot {
  id?: number
  projectId: number
  /** 快照名称（自动备份 / 手动命名） */
  label: string
  /** 快照类型 */
  type: 'auto' | 'manual'
  /** 序列化后的完整项目数据（JSON string） */
  data: string
  /** 数据大小（字节） */
  size: number
  createdAt: number
  creationOperationId?: string
  authorEditReceipt?: SnapshotAuthorEditReceiptV1
  registeredReplacement?: SnapshotRegisteredReplacementV1
  entityRename?: SnapshotEntityRenameV1
}
