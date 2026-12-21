import { getProjectCopy } from '../../../i18n/project-copy-browser'
import { usesAuthorPastedText } from './commands'
import type { PreparedImport, PendingRequest, McpApproval } from './requests'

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
  if (file.kind === 'comic-media' || file.kind === 'creator-media') {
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
  if (file.kind === 'adventure-package') {
    const { candidate: _candidate, ...preview } = file
    return preview
  }
  if (file.kind === 'avg-author-media') {
    const { data: _data, ...preview } = file
    return preview
  }
  const { original: _original, ...preview } = file
  return preview
}

export function presentApprovals(pending: ReadonlyMap<string, PendingRequest>): McpApproval[] {
  return [...pending.values()].map(({
    command, receipt, title, target, ttrpgCampaignProposal, libraryOpen, mapPath, model, appearance, account,
    clientUpdate, liveEditor, comparisonClipboard, modelSettings, usageClear, experiment, libraryChange,
    libraryExport, promptAsset, promptWorkflow, styleLearning, styleProfile, referenceAnalysis,
    referenceSource, styleCalibration, workCoverImage, coverImageReview, candidateDraftSave, shortNovel,
    shortNovelAuthoring, shortNovelExpansion, workspaceDeletion, worldWorkSelection, workshop,
    extensionChange, extensionRecord, extensionTool, extensionAi, extensionPublication,
    extensionPublicationRead, workshopWorkflow, longformDraft, longformBook, longformConversation,
    longformCandidate, worldview, adaptation, importedAdaptation, document, authorText, outline,
    outlineGeneration, outlineBatch, detailedScene, sceneOutlineBatch, chunkedOutline, chapterOpening,
    sceneGeneration, selectionEdit, prose, fact, knowledge, inventory, inventoryExtraction, stateCard,
    emotionBeat, sceneVerification, chapterImpact, impactHandoff, impactPatch, impactRebuild,
    impactRegeneration, consistencyAudit, qualityReview, inspiration, creativeRules, chapterMemory,
    chapterMemoryGeneration, location, geography, geographyPreview, codex, codexCategory, codexProduction,
    character, characterDriven, storyArc, nodeFlow, history, historyDraft, historyAnalysis, historyText,
    worldOriginRun, foreshadow, foreshadowSuggestion, cultivationProgress, storyTimeline,
    storyTimelineExtraction, worldStructure, worldMapManual, worldMapRecovery, powerManual, worldRules,
    locationExtraction, screenplay, comic, comicImageReview, motion, snapshot, atlasPaint, sharing,
    folderBinding, folderReviewPaths, folderProposedText, folderChapterDeletion, folderRestore, backupFolder,
    cloudBackupRestore, cloudBackupUpload, cloudBackupControl, cloudBackupEndWaiting, communitySubmission,
    communityAction, feedbackReport, feedbackDiagnostics, feedbackAction, feedbackImages, chatVisualModel,
    productBrief, productStart, productPublish, productRuntime, productBlocker, productResume,
    productTaskEvidence, productQuality, productPlaytest, productPerformance, productMedia,
    ttrpgProductionOriginal, ttrpgProductionRevision, openWorldPlayer, openWorldExperienceFeedback,
    openWorldCreator, avgAction, avgAuthoring, adventurePlayer, adventureAuthorReview,
    adventureContentRevision, adventureVisual, adventurePackage, townPlayer, townAuthoring, townBuild,
    chatAuthoring, chatConsultation, chatBuild, chatExperience, chatUpgrade, chatPlayer, ttrpgOpen,
    ttrpgScripted, ttrpgSave, communityCreator, communityLfgChange, communityLfgRoom, onlineSetup,
    onlineCommand, onlineConnection, onlineManagement, file,
  }) => ({
    operationId: receipt.id, name: command.name, title, target, mapPath,
    pastedImport: usesAuthorPastedText(command) || undefined,
    libraryOpen: libraryOpen && { destination: libraryOpen.destination,
      activeWorkTitle: libraryOpen.item.itemType === 'world' ? libraryOpen.row.work.title : undefined },
    model: modelPreview(model ?? chatVisualModel ?? comicImageReview?.model),
    mapMode: command.name === 'storyforge_world_map_generate' ? command.args.mode : undefined,
    candidate: 'candidateHash' in command.args && 'runId' in command.args ? { runId: command.args.runId, hash: command.args.candidateHash } : undefined,
    candidateDraftSave: candidateDraftSave?.review,
    creation: command.name === 'storyforge_workspace_create' ? {
      product: command.args.product, description: command.args.description, targetWordCount: command.args.targetWordCount,
      tabletopFormat: command.args.product === 'ttrpg' ? command.args.tabletopFormat ?? 'scripted' : undefined,
      chatMode: command.args.product === 'character-interaction' ? command.args.chatMode ?? 'classic' : undefined,
    } : undefined,
    worldRevision: 'revisionHash' in command.args ? {
      hash: command.args.revisionHash, sections: 'sections' in command.args ? command.args.sections : undefined,
    } : command.name === 'storyforge_short_novel_release_publish' ? { hash: command.args.previewHash } : undefined,
    format: 'format' in command.args && typeof command.args.format === 'string' ? command.args.format : undefined,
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
      worldName: command.args.targetName ?? (target ? getProjectCopy().text('/source_72d22874e0b10b391c6bab10', { p0: target }) : ''), publish: command.args.publish === true,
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
    ttrpgCampaignProposal,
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
    comparisonClipboard,
    modelSettings,
    usageClear,
    experiment,
    libraryChange,
    libraryExport,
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
    backupFolder: backupFolder?.review,
    cloudBackupRestore: cloudBackupRestore?.review,
    cloudBackupUpload: cloudBackupUpload?.review,
    cloudBackupControl: cloudBackupControl?.review,
    cloudBackupEndWaiting,
    communitySubmission: communitySubmission?.review,
    communityAction: communityAction?.review,
    communityCreator,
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
  }))
}
