import { useProjectCopy } from '../../../i18n/project-copy-react'
import { projectUiFailure, projectUiMessageText } from '../../../i18n/project-message-state'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useTranslation } from '../../../i18n'
import type { TextOpenWorldCreatorBriefAcknowledgementsV1 } from '../../../lib/open-world/creator-brief'
import type { TextOpenWorldCreatorPreflightAcknowledgementV1 } from '../../../lib/open-world/creator-production-preflight'
import type { TextOpenWorldCreatorPublicationAcknowledgementV1 } from '../../../lib/open-world/creator-release'
import type { TextOpenWorldExperienceFeedbackDraftV1 } from '../../../lib/open-world/experience-feedback-form'
import type { McpCreatorMediaAcknowledgement } from '../../../lib/storyforge-mcp/open-world-creator-media'
import type { McpModelConnectionDraft } from '../../../lib/storyforge-mcp/model-settings'
import type { McpGitHubConnectionDraft } from '../../../lib/storyforge-mcp/device-cloud-backup'
import type { McpCreatorQualityChecks } from '../../../lib/storyforge-mcp/open-world-creator-quality-checks'
import { createTextAdventurePlaytestAssessmentDraft, prepareTextAdventurePlaytestAssessment } from '../../../lib/product-production/playtest-assessment'
import type { McpApplication, McpApproval } from '../../../lib/storyforge-mcp/application'
import { approvalTitle } from './titles'
import { FILE_CHOOSERS } from './labels'

export type ApprovalProps = { approval: McpApproval; app: McpApplication; onReview: () => void }

// Consent and transient inputs stay local to this operation. Only pass each section its own fields.
export function useApproval({ approval, app, onReview }: ApprovalProps) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [failure, setError] = useState<null | { kind: 'unavailable' | 'screenshots' } | { cause: unknown }>(null)
  const [reading, setReading] = useState(false)
  const [pastedSource, setPastedSource] = useState('')
  const [tableAudio, setTableAudio] = useState<import('../../../lib/storyforge-mcp/ttrpg-audio').AudioConsent>({})
  const [visualInspectionConfirmed, setVisualInspectionConfirmed] = useState(false)
  const [playtestConfirmed, setPlaytestConfirmed] = useState(false)
  const [playtestParticipant, setPlaytestParticipant] = useState('')
  const [playtestDraft, setPlaytestDraft] = useState(createTextAdventurePlaytestAssessmentDraft)
  const productPlaytest = approval.productPlaytest
  const playtestAttestation = productPlaytest && {
    confirmed: playtestConfirmed, participantLabel: playtestParticipant,
    assessment: prepareTextAdventurePlaytestAssessment(playtestDraft),
  }
  const [avgRights, setAvgRights] = useState({ declaration: '', providerInputAllowed: false, derivativeUseAllowed: false })
  const avgFamily = approval.avgAuthoring?.imageDraft?.kind === 'family'
  const avgReference = approval.avgAuthoring?.referenceImage
  const [avgReferenceHash, setAvgReferenceHash] = useState<string>()
  const [avgAuditionReady, setAvgAuditionReady] = useState(false)
  const [avgRecoveryViewed, setAvgRecoveryViewed] = useState<ReadonlySet<string>>(() => new Set())
  const avgRecovery = approval.avgAuthoring?.mediaRecovery
  const avgRecoveryPending = avgRecovery?.items.some(item => item.retained && !avgRecoveryViewed.has(`${item.kind}:${item.requirementKey}`)) === true
  const [chatImagesViewed, setChatImagesViewed] = useState<ReadonlySet<string>>(() => new Set())
  const [referenceRightsConfirmed, setReferenceRightsConfirmed] = useState(false)
  const [selectedBackups, setSelectedBackups] = useState<string[]>([])
  const [communityRightsConfirmed, setCommunityRightsConfirmed] = useState(false)
  const [experimentEnabled, setExperimentEnabled] = useState(false)
  const [feedbackFollowupConfirmed, setFeedbackFollowupConfirmed] = useState(false)
  const [characterReferencesConfirmed, setCharacterReferencesConfirmed] = useState(false)
  const otherCharacterWorkReferences = approval.character?.otherWorkReferences
  const [openWorldFeedbackDraft, setOpenWorldFeedbackDraft] = useState<TextOpenWorldExperienceFeedbackDraftV1>({
    category: 'narrative', note: '', sourceTextExcluded: false,
  })
  const feedbackImages = approval.feedbackImages ?? []
  const editorFormat = approval.liveEditor?.format
  const editorInsertion = approval.liveEditor?.insertion
  const editorPosition = approval.liveEditor?.position
  const chapterContext = approval.liveEditor?.context
  const [extensionToolToken, setExtensionToolToken] = useState('')
  const [githubConnectionDraft, setGitHubConnectionDraft] = useState<McpGitHubConnectionDraft>({ token: '', rememberOnDevice: false })
  const cloudBackupChange = approval.cloudBackupControl?.change
  const connectingGitHub = cloudBackupChange?.kind === 'connect'
  const connectionEdit = approval.modelSettings?.kind === 'connection-edit' ? approval.modelSettings : undefined
  const [modelConnectionDraft, setModelConnectionDraft] = useState<McpModelConnectionDraft | undefined>(() => connectionEdit
    ? { ...connectionEdit.initial, credential: 'keep', apiKey: '' } : undefined)
  const [creatorAcknowledgements, setCreatorAcknowledgements] = useState<TextOpenWorldCreatorBriefAcknowledgementsV1>({
    sourceIdentityReviewed: false, productBoundaryReviewed: false, unresolvedItemsClosed: false, directPublishWorkflowReviewed: false,
  })
  const [creatorBudgetReview, setCreatorBudgetReview] = useState<TextOpenWorldCreatorPreflightAcknowledgementV1>({
    credentialPolicyReviewed: false, providerAndModelReviewed: false, priceAndBudgetReviewed: false, mediaCostBoundaryReviewed: false,
  })
  const [creatorPublication, setCreatorPublication] = useState<TextOpenWorldCreatorPublicationAcknowledgementV1>({
    sourceAndRightsReviewed: false, buildAndQualityReviewed: false, immutableReleaseReviewed: false, publishNow: false,
  })
  const [creatorQualityChecks, setCreatorQualityChecks] = useState<McpCreatorQualityChecks>({})
  const [reviewImagesViewed, setReviewImagesViewed] = useState<ReadonlySet<string>>(() => new Set())
  const [creatorMediaReview, setCreatorMediaReview] = useState<McpCreatorMediaAcknowledgement>({
    completeBundle: false, rightsAndProvenance: false, costAndProvider: false, oldBuildImmutable: false,
  })
  const [creatorRepairAcknowledged, setCreatorRepairAcknowledged] = useState(false)
  const [creatorWarnings, setCreatorWarnings] = useState<string[]>([])
  const [creatorPossibleCharge, setCreatorPossibleCharge] = useState(false)
  const navigate = useNavigate()
  const { lang } = useTranslation()
  const zh = lang === 'zh-CN'
  const copy = useProjectCopy()
  const characterAffectedLabel = approval.name === 'storyforge_character_relation_remove'
    ? (copy.text('/source_9d903c0c53f1034db267a47e'))
    : (copy.text('/source_c6b43cda5f085c7d07fb87fd'))
  const chatPictures = approval.chatBuild?.pictures
  const chatPicturesComplete = !!chatPictures?.length && chatPictures.every(image => chatImagesViewed.has(image.asset.assetKey))
  const chapterExtraction = approval.inventoryExtraction ?? approval.storyTimelineExtraction
  const creatorRelease = approval.openWorldCreator?.publication
  const creatorQuality = approval.openWorldCreator?.quality
  const creatorVisual = approval.openWorldCreator?.visual
  const adventureVisual = approval.adventureVisual
  const creatorMedia = approval.openWorldCreator?.media
  const creatorRebuild = approval.openWorldCreator?.rebuild
  const creatorEdit = approval.openWorldCreator?.editControl
  const creatorResume = approval.openWorldCreator?.pausedResume
  const creatorEditComplete = !creatorEdit || creatorEdit.warnings.every(warning => creatorWarnings.includes(warning.code))
    && (creatorEdit.decision.kind !== 'abandon-unknown' || creatorPossibleCharge)
  const creatorEditLabels = {
    revise: copy.text('/source_42709b65d8e05d48d1e91e7a'), confirm: copy.text('/source_464dcc77e461842e3af1c59c'),
    reject: copy.text('/source_e96c3d616350c183069e0b42'), resume: copy.text('/source_15d3782a1cb7bec9157a4aac'),
    'cancel-intake': copy.text('/source_1c5d7f8409072e2ed7ffcd3d'),
    'abandon-unknown': copy.text('/source_7c73b7b097d130bff4d728d9'),
  }
  const creatorImagesComplete = creatorVisual?.assets.every(asset => reviewImagesViewed.has(asset.artifactKey)) ?? false
  const adventureImagesComplete = adventureVisual?.assets.every(asset => reviewImagesViewed.has(asset.assetKey)) ?? false
  const qualityCheckLabels: Record<keyof McpCreatorQualityChecks, string> = {
    sourceTextExcluded: copy.text('/source_d5b3f04ccfc2f126fd1111c0'),
    acceptAdvisoryRisk: copy.text('/source_d18a727d5524c95fb1a12f24'),
    narrativeAndGuidanceReviewed: copy.text('/source_fe0deb855497e444db413c30'),
    regionalAndQuestVarietyReviewed: copy.text('/source_ad47e8c7df306405bb4ef939'),
    dialogueAndKnowledgeReviewed: copy.text('/source_d88d081a5fd23290bfe96138'),
    mediaAndAccessibilityReviewed: copy.text('/source_7986fc8e64fb8d6f7c4ca690'),
    issueListComplete: copy.text('/source_41692c11edc8c80006e6c878'),
    refreshedAndRecovered: copy.text('/source_3985b47bc3201eb216a52bc1'),
    guidanceWasUnderstandable: copy.text('/source_d9b31f007b6b222f4607e836'),
    narrativeExperienceReviewed: copy.text('/source_384b4f6ef948bc9ff0202331'),
    mediaAndFallbacksReviewed: copy.text('/source_0a55bd15154515fd1979b630'),
    allObservedProblemsReported: copy.text('/source_2bd209025d9244c1089c165b'),
    personallyPlayedAllRoutes: copy.text('/source_331f96a00edd1c7cd3b9d4ec'),
    noAutomationOrModelProxy: copy.text('/source_b17eb75c442a238e2bae2875'),
    freeInputActuallyTested: copy.text('/source_71f1d4453c7e44dff2c1164c'),
    reviewCalibration: copy.text('/source_b83228d0e47b3ec7ab2d3bf4'),
    repairedBehaviorRetested: copy.text('/source_09492b052b6285a7121cf5b7'),
    oldVersionStillAvailable: copy.text('/source_3a8c30fd3d315896035f245a'),
    savePolicyActuallyVerified: copy.text('/source_9b4d1d4ca8e2ff6f124a7519'),
  }
  const qualityChangeLabels = {
    'report-issue': copy.text('/source_1f4fabf6f42e502afd91e7b9'),
    'waive-advisory': copy.text('/source_3edd5b0c7b46255b4a99e6ab'),
    finalize: copy.text('/source_d7f94de2fca1deadce3e43e4'),
    graybox: copy.text('/source_7168481cda328f2993279cf4'),
    'full-playtest': copy.text('/source_880c32b7c8f30b661213d599'),
    calibrate: copy.text('/source_7156d56be26ea449276b485e'),
    'verify-update': copy.text('/source_f95ac424ec2f5c481fb32b64'),
  }
  useEffect(() => { if (dialog.current && !dialog.current.open) dialog.current.showModal() }, [])
  const importingBackup = approval.name === 'storyforge_project_import_backup'
  const importingBackupFolder = approval.name === 'storyforge_project_import_backup_folder'
  const backupFolder = approval.backupFolder
  const recoveringPackage = approval.name === 'storyforge_project_import_workspace_package'
  const appending = approval.name === 'storyforge_work_append_original'
  const attachingSource = approval.name === 'storyforge_world_source_attach'
  const choosingWorldPackage = approval.name === 'storyforge_project_import_world_package' || attachingSource
  const importingOriginal = approval.name === 'storyforge_project_import_original' || appending
  const choosingAtlasReference = approval.name === 'storyforge_world_map_reference_import'
  const choosingAtlasPaint = approval.name === 'storyforge_world_map_paint_import'
  const choosingDocument = approval.name === 'storyforge_document_import_prepare'
  const archivingDocument = approval.file?.kind === 'document' && approval.file.preview.textLayer === 'empty'
  const restoringDocumentOriginal = approval.name === 'storyforge_document_import_original_restore'
  const choosingReferenceSource = approval.name === 'storyforge_document_reference_analysis_prepare'
  const choosingComicMedia = approval.name === 'storyforge_comic_media_upload'
  const choosingMotionMedia = approval.name === 'storyforge_motion_media_upload'
  const choosingMotionNovel = approval.name === 'storyforge_workspace_create_motion_drama_from_file'
  const choosingAdventurePackage = approval.name === 'storyforge_adventure_package_import'
  const choosingAvgMedia = approval.name === 'storyforge_avg_authoring_media_import'
  const choosingChatCard = approval.name === 'storyforge_chat_authoring_card_import'
  const choosingChatExperience = approval.name === 'storyforge_chat_experience_import'
  const choosingCreatorMedia = approval.name === 'storyforge_open_world_creator_media_stage'
  const choosingCover = approval.name === 'storyforge_work_cover_upload'
  const choosingWorkshopPackage = approval.name === 'storyforge_workshop_install_file'
  const restoringFolder = approval.name === 'storyforge_project_import_folder'
  const choosingFolder = approval.name === 'storyforge_project_folder_bind' || restoringFolder
  const adventureReplacement = approval.adventureAuthorReview?.replacementRights
  const filePicker = approval.pastedImport ? undefined
    : approval.importedAdaptation?.mode === 'file' ? FILE_CHOOSERS['adaptation-original']
    : adventureReplacement ? FILE_CHOOSERS['adventure-media-replacement']
    : approval.selectAdventureContentRevisionFile ? FILE_CHOOSERS['adventure-content-revision']
    : choosingChatExperience ? FILE_CHOOSERS['chat-experience']
    : choosingChatCard ? FILE_CHOOSERS['chat-card']
    : choosingCreatorMedia ? FILE_CHOOSERS['creator-media']
    : choosingAvgMedia ? FILE_CHOOSERS['avg-author-media']
    : choosingAdventurePackage ? FILE_CHOOSERS['adventure-package']
    : choosingMotionNovel ? FILE_CHOOSERS['motion-novel']
    : choosingMotionMedia ? FILE_CHOOSERS['motion-media']
    : choosingWorkshopPackage ? FILE_CHOOSERS['workshop-package']
    : choosingCover ? FILE_CHOOSERS['work-cover']
    : choosingComicMedia ? FILE_CHOOSERS['comic-media']
    : importingBackup ? FILE_CHOOSERS['backup']
    : recoveringPackage ? FILE_CHOOSERS['workspace-package']
    : importingOriginal ? FILE_CHOOSERS['original']
    : choosingWorldPackage ? FILE_CHOOSERS['world-package']
    : choosingAtlasReference ? FILE_CHOOSERS['atlas-reference']
    : choosingDocument || restoringDocumentOriginal ? FILE_CHOOSERS['document']
    : choosingReferenceSource ? FILE_CHOOSERS['reference-source']
    : choosingAtlasPaint ? FILE_CHOOSERS['atlas-paint'] : undefined
  const title = approvalTitle(approval, lang)
  const productionReview = approval.screenplay ?? approval.comic ?? approval.motion
  const adventureRevision = approval.adventureContentRevision ?? (approval.file?.kind === 'adventure-content-revision' ? approval.file.preview : undefined)
  const error = !failure ? '' : 'cause' in failure ? projectUiMessageText(projectUiFailure(failure.cause), lang)
    : failure.kind === 'unavailable' ? copy.text('/source_2409268e624f6a57bf779542')
    : copy.text('/source_592aca633eb2bb17ff991ad2')
  const showUnavailable = () => setError({ kind: 'unavailable' })
  const withdraw = () => { void app.cancel(approval.operationId).catch(showUnavailable) }
  return {
    dialog, withdraw, zh,
    header: {
      title, approval, zh, choosingFolder, reading, setReading, setError, restoringFolder, app,
      importingBackupFolder, setSelectedBackups, backupFolder, selectedBackups,
    },
    extension: {
      approval, zh, extensionToolToken, setExtensionToolToken,
    },
    writing: {
      approval, zh, characterAffectedLabel, otherCharacterWorkReferences, chapterExtraction,
    },
    production: {
      productionReview, approval, zh, creatorResume, creatorAcknowledgements, setCreatorAcknowledgements,
    },
    creator: {
      approval, zh, creatorBudgetReview, setCreatorBudgetReview, creatorRelease, creatorPublication,
      setCreatorPublication, creatorQuality, qualityChangeLabels, creatorQualityChecks, setCreatorQualityChecks,
      qualityCheckLabels, creatorVisual, reviewImagesViewed, app, setReviewImagesViewed, creatorImagesComplete,
      visualInspectionConfirmed, setVisualInspectionConfirmed, creatorMedia, creatorMediaReview,
      setCreatorMediaReview, creatorRebuild, creatorRepairAcknowledged, setCreatorRepairAcknowledged, creatorEdit,
      creatorEditLabels, creatorWarnings, setCreatorWarnings, creatorPossibleCharge, setCreatorPossibleCharge,
    },
    avg: {
      approval, zh, avgFamily, avgRights, setAvgRights, avgRecovery, app, setAvgRecoveryViewed, avgReference,
      setAvgReferenceHash, setAvgAuditionReady,
    },
    adventure: {
      approval, zh, adventureReplacement, adventureRevision, adventureVisual, reviewImagesViewed, app,
      setReviewImagesViewed, adventureImagesComplete, visualInspectionConfirmed, setVisualInspectionConfirmed,
      chatPictures, setChatImagesViewed, chatPicturesComplete, setTableAudio,
    },
    device: {
      approval, zh, experimentEnabled, setExperimentEnabled, referenceRightsConfirmed, setReferenceRightsConfirmed,
    },
    editor: {
      approval, zh, chapterContext, editorPosition, editorInsertion, editorFormat, connectionEdit,
      modelConnectionDraft, setModelConnectionDraft, archivingDocument, choosingDocument,
      restoringDocumentOriginal,
    },
    community: {
      approval, zh, connectingGitHub, githubConnectionDraft, setGitHubConnectionDraft, cloudBackupChange,
      communityRightsConfirmed, setCommunityRightsConfirmed, feedbackImages, reading, setError, showUnavailable, setReading, app,
      feedbackFollowupConfirmed, setFeedbackFollowupConfirmed,
    },
    evidence: {
      approval, zh, openWorldFeedbackDraft, setOpenWorldFeedbackDraft, productPlaytest, playtestParticipant,
      setPlaytestParticipant, playtestDraft, setPlaytestDraft, playtestConfirmed, setPlaytestConfirmed,
      pastedSource, reading, app, setError, setPastedSource, setReading, filePicker, choosingReferenceSource,
      setReferenceRightsConfirmed, attachingSource, archivingDocument, appending,
    },
    actions: {
      productionReview, visualInspectionConfirmed, setVisualInspectionConfirmed, zh, otherCharacterWorkReferences,
      characterReferencesConfirmed, setCharacterReferencesConfirmed, reading, approval,
      error, withdraw, dialog,
      onReview, navigate, filePicker, tableAudio, importingBackupFolder, backupFolder, selectedBackups,
      choosingReferenceSource, referenceRightsConfirmed, communityRightsConfirmed, feedbackImages,
      feedbackFollowupConfirmed, choosingFolder, restoringFolder, experimentEnabled, chatPictures,
      chatPicturesComplete, creatorAcknowledgements, creatorBudgetReview, creatorPublication, creatorQuality,
      creatorQualityChecks, creatorVisual, creatorImagesComplete, adventureVisual, adventureImagesComplete,
      productPlaytest, playtestAttestation, openWorldFeedbackDraft, avgFamily, avgRights, avgReference,
      avgReferenceHash, avgAuditionReady, avgRecoveryPending, creatorMedia, creatorMediaReview, creatorRebuild,
      creatorRepairAcknowledged, creatorEditComplete, modelConnectionDraft, connectingGitHub,
      githubConnectionDraft, app, creatorWarnings, creatorPossibleCharge, extensionToolToken, showUnavailable,
      setExtensionToolToken, setGitHubConnectionDraft, appending, attachingSource, restoringDocumentOriginal,
      archivingDocument, choosingCover, choosingWorkshopPackage, adventureReplacement,
    },
  }
}

export type ApprovalView = ReturnType<typeof useApproval>
