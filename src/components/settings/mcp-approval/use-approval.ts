import { useProjectCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyError } from '../../../i18n/project-copy-value'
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
  const [error, setError] = useState<string | ProjectCopyError>('')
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
    ? (zh ? '将标为来源已移除的引用' : 'References whose source will be marked as removed')
    : (zh ? '受影响的原生记录' : 'Affected native records')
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
    revise: zh ? '修订候选' : 'Revise the candidate', confirm: zh ? '确认修改意图' : 'Confirm the edit intent',
    reject: zh ? '拒绝候选' : 'Reject the candidate', resume: zh ? '续接原任务' : 'Resume the original Run',
    'cancel-intake': zh ? '取消未派发任务' : 'Cancel the undispatched Run',
    'abandon-unknown': zh ? '放弃结果未知的请求' : 'Abandon the request with an unknown outcome',
  }
  const creatorImagesComplete = creatorVisual?.assets.every(asset => reviewImagesViewed.has(asset.artifactKey)) ?? false
  const adventureImagesComplete = adventureVisual?.assets.every(asset => reviewImagesViewed.has(asset.assetKey)) ?? false
  const qualityCheckLabels: Record<keyof McpCreatorQualityChecks, string> = {
    sourceTextExcluded: zh ? '我确认问题报告没有引用来源原文' : 'I verified the report excludes original source text',
    acceptAdvisoryRisk: zh ? '我接受此非阻断问题的风险' : 'I accept the risk for this advisory issue',
    narrativeAndGuidanceReviewed: zh ? '我已检查叙事与玩家引导' : 'I reviewed narrative and player guidance',
    regionalAndQuestVarietyReviewed: zh ? '我已检查地区与任务差异' : 'I reviewed regional and quest variety',
    dialogueAndKnowledgeReviewed: zh ? '我已检查对话与知识边界' : 'I reviewed dialogue and knowledge boundaries',
    mediaAndAccessibilityReviewed: zh ? '我已检查媒资与无障碍体验' : 'I reviewed media and accessibility',
    issueListComplete: zh ? '我已提交所有发现的问题' : 'I reported all observed issues',
    refreshedAndRecovered: zh ? '我已刷新并验证存档恢复' : 'I verified recovery after refreshing',
    guidanceWasUnderstandable: zh ? '我确认试玩引导清楚' : 'I verified that play guidance was understandable',
    narrativeExperienceReviewed: zh ? '我已检查叙事体验' : 'I reviewed the narrative experience',
    mediaAndFallbacksReviewed: zh ? '我已检查媒资和回退表现' : 'I reviewed media and fallback behavior',
    allObservedProblemsReported: zh ? '我已记录试玩遇到的问题' : 'I reported every problem found during play',
    personallyPlayedAllRoutes: zh ? '我亲手完成了所选路线' : 'I personally played every selected route',
    noAutomationOrModelProxy: zh ? '我亲自完成了本次试玩或核验，没有让脚本、测试样本或模型代替我判断。' : 'I completed the playtest or verification myself. No script, test fixture or model made the judgment for me.',
    freeInputActuallyTested: zh ? '我实际测试了自由输入' : 'I tested free input during play',
    reviewCalibration: zh ? '我确认本次独立质量校准' : 'I authorize this independent quality calibration',
    repairedBehaviorRetested: zh ? '我已复测修复后的行为' : 'I retested the repaired behavior',
    oldVersionStillAvailable: zh ? '我已验证旧版本仍可使用' : 'I verified the old release is still available',
    savePolicyActuallyVerified: zh ? '我已验证所选存档策略' : 'I verified the selected save policy',
  }
  const qualityChangeLabels = {
    'report-issue': zh ? '提交问题' : 'File a problem report',
    'waive-advisory': zh ? '接受非阻断风险' : 'Accept advisory risk',
    finalize: zh ? '冻结发布质量结论' : 'Finalize release quality',
    graybox: zh ? '冻结隔离灰盒试玩' : 'Record the isolated graybox playtest',
    'full-playtest': zh ? '冻结真人完整试玩' : 'Record the full human playtest',
    calibrate: zh ? '独立质量校准' : 'Independent quality calibration',
    'verify-update': zh ? '冻结修复版更新验证' : 'Record the repair release update verification',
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
  const withdraw = () => { void app.cancel(approval.operationId).catch(() => setError(copy.text('/source_2409268e624f6a57bf779542'))) }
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
      communityRightsConfirmed, setCommunityRightsConfirmed, feedbackImages, reading, setError, setReading, app,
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
      error: typeof error === 'string' ? error : error.formatNative(lang), withdraw, dialog,
      onReview, navigate, filePicker, tableAudio, importingBackupFolder, backupFolder, selectedBackups,
      choosingReferenceSource, referenceRightsConfirmed, communityRightsConfirmed, feedbackImages,
      feedbackFollowupConfirmed, choosingFolder, restoringFolder, experimentEnabled, chatPictures,
      chatPicturesComplete, creatorAcknowledgements, creatorBudgetReview, creatorPublication, creatorQuality,
      creatorQualityChecks, creatorVisual, creatorImagesComplete, adventureVisual, adventureImagesComplete,
      productPlaytest, playtestAttestation, openWorldFeedbackDraft, avgFamily, avgRights, avgReference,
      avgReferenceHash, avgAuditionReady, avgRecoveryPending, creatorMedia, creatorMediaReview, creatorRebuild,
      creatorRepairAcknowledged, creatorEditComplete, modelConnectionDraft, connectingGitHub,
      githubConnectionDraft, app, creatorWarnings, creatorPossibleCharge, extensionToolToken, setError,
      setExtensionToolToken, setGitHubConnectionDraft, appending, attachingSource, restoringDocumentOriginal,
      archivingDocument, choosingCover, choosingWorkshopPackage, adventureReplacement,
    },
  }
}

export type ApprovalView = ReturnType<typeof useApproval>
