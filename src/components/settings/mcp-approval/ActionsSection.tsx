import { ProjectCopyMessage as SfProjectMessage, useProjectCopy } from "../../../i18n/project-copy-react"
import { isTextOpenWorldExperienceFeedbackConfirmedV1 } from '../../../lib/open-world/experience-feedback-form'
import { creatorQualityChecksComplete } from '../../../lib/storyforge-mcp/open-world-creator-quality-checks'
import { isMcpProductPlaytestConfirmed } from '../../../lib/storyforge-mcp/production-playtest-attestation'
import { EXTENSION_CHANGE_BUTTONS } from './labels'
import { LONGFORM_DRAFT_APPROVAL_BUTTONS, LONGFORM_CANDIDATE_BUTTONS } from './Manuscript'
import { FEEDBACK_ACTION_BUTTONS, COMMUNITY_LFG_ACTIONS, ONLINE_SETUP_BUTTONS, ONLINE_MANAGEMENT_BUTTONS } from './Community'
import { EXTENSION_AI_BUTTONS, EXTENSION_TOOL_BUTTONS } from './Extensions'
import type { ApprovalView } from './use-approval'

export function ActionsSection({
  productionReview, visualInspectionConfirmed, setVisualInspectionConfirmed, zh, otherCharacterWorkReferences,
  characterReferencesConfirmed, setCharacterReferencesConfirmed, reading, approval, error, withdraw, dialog,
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
}: ApprovalView['actions']) {
  const copy = useProjectCopy()
  return <>
    {productionReview?.visualInspection && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={visualInspectionConfirmed}
        onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
      {copy.text('/source_c9a2ad4ee03e5e2fb81ed6ec')}
    </label>}
    {otherCharacterWorkReferences && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={characterReferencesConfirmed}
        onChange={event => setCharacterReferencesConfirmed(event.currentTarget.checked)} />
      {copy.text('/source_7d908636e4a4155467649b3a')}
    </label>}
    {reading && <p role="status" className="mt-3 text-sm">{approval.pastedImport
      ? copy.text('/source_52b31115bf368731a17ecf6f')
      : copy.text('/source_1e7ec457ee59865927cb2f09')}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    <div className="mt-5 flex flex-wrap gap-2">
      <button type="button" className="lf-action" autoFocus onClick={withdraw}>{copy.text('/source_2d3f5c13800d816215e379a6')}</button>
      {approval.mapPath && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(approval.mapPath!)
      }}>{copy.text('/source_043bdc0d9405d9a43c5a393e')}</button>}
      {approval.prose?.path && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(approval.prose!.path!)
      }}>{copy.text('/source_c28e523734a980011779bf68')}</button>}
      {productionReview?.visualReviewPath && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(productionReview.visualReviewPath!)
      }}>{copy.text('/source_a04ae12fc07117e5f3ec7d88')}</button>}
      {(approval.shortNovel || approval.shortNovelAuthoring) && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate((approval.shortNovelAuthoring ?? approval.shortNovel)!.path)
      }}>{copy.text('/source_754ac15ef34b4a7e9f9bd031')}</button>}
      <button type="button" className="lf-action lf-action-primary" disabled={reading || Boolean((filePicker || approval.pastedImport) && !approval.file) ||
        (Boolean(approval.ttrpgOpen?.audio) && !tableAudio.confirmed) ||
        (importingBackupFolder && (!backupFolder || !selectedBackups.length)) ||
        (choosingReferenceSource && !referenceRightsConfirmed) ||
        (Boolean(approval.communitySubmission || approval.communityCreator?.terms) && !communityRightsConfirmed) ||
        (approval.feedbackReport && (feedbackImages.length !== approval.feedbackReport.screenshotCount ||
          approval.feedbackReport.followup && !feedbackFollowupConfirmed)) ||
        (choosingFolder && approval.folderBinding?.selectedName === undefined) ||
        (restoringFolder && (!approval.folderRestore || approval.folderRestore.alreadyExists && !approval.folderRestore.resumePhase)) ||
        (productionReview?.visualInspection === true && !visualInspectionConfirmed) ||
        (approval.experiment && !experimentEnabled) ||
        (otherCharacterWorkReferences && !characterReferencesConfirmed) ||
        (Boolean(chatPictures) && (!chatPicturesComplete || !visualInspectionConfirmed)) ||
        (approval.openWorldCreator?.confirmBrief && !Object.values(creatorAcknowledgements).every(Boolean)) ||
        (approval.openWorldCreator?.confirmPreflight && !Object.values(creatorBudgetReview).every(Boolean)) ||
        (approval.openWorldCreator?.publication && !Object.values(creatorPublication).every(Boolean)) ||
        (creatorQuality && !creatorQualityChecksComplete(creatorQuality.kind, creatorQualityChecks)) ||
        (creatorVisual && (!visualInspectionConfirmed || !creatorImagesComplete)) ||
        (adventureVisual && (!visualInspectionConfirmed || !adventureImagesComplete)) ||
        (productPlaytest && !isMcpProductPlaytestConfirmed(productPlaytest.review, playtestAttestation)) ||
        (approval.openWorldExperienceFeedback && !isTextOpenWorldExperienceFeedbackConfirmedV1(openWorldFeedbackDraft)) ||
        (avgFamily && (!avgRights.providerInputAllowed || !avgRights.derivativeUseAllowed || !avgRights.declaration.trim())) ||
        (!!avgReference && avgReferenceHash !== avgReference.hash) ||
        (approval.avgAuthoring?.artifact?.requiresAudition === true && !avgAuditionReady) || avgRecoveryPending ||
        (creatorMedia && !Object.values(creatorMediaReview).every(Boolean)) ||
        (creatorRebuild?.kind === 'artifact-repair' && !creatorRepairAcknowledged) ||
        !creatorEditComplete ||
        (modelConnectionDraft?.provider !== 'codex' && Boolean(modelConnectionDraft &&
          (!modelConnectionDraft.baseUrl.trim() || !modelConnectionDraft.model.trim() ||
            (modelConnectionDraft.credential === 'replace' && !modelConnectionDraft.apiKey.trim())))) ||
        (connectingGitHub && !githubConnectionDraft.token.trim()) ||
        (approval.file?.kind === 'chat-experience' && approval.file.preview.blocked) ||
        (approval.file?.kind === 'workspace-package' && approval.file.preview.alreadyExists && !approval.file.preview.resuming)}
        onClick={() => { void app.approve(approval.operationId, {
          experimentEnabled,
          creatorAcknowledgements: {
            brief: creatorAcknowledgements, preflight: creatorBudgetReview, publication: creatorPublication,
            quality: creatorQualityChecks, media: creatorMediaReview, repair: creatorRepairAcknowledged,
            edit: { warningCodes: creatorWarnings, possibleCharge: creatorPossibleCharge },
          },
          productPlaytestAttestation: playtestAttestation, openWorldExperienceFeedbackDraft: openWorldFeedbackDraft,
          ttrpgAudioConsent: tableAudio,
          avgFamilyConsent: avgFamily ? avgRights : undefined,
          visualInspectionConfirmed, modelConnectionDraft, referenceRightsConfirmed,
          extensionToolToken: extensionToolToken || undefined,
          githubConnectionDraft: connectingGitHub ? githubConnectionDraft : undefined,
          backupFolderSelection: backupFolder && { reviewId: backupFolder.id, files: selectedBackups },
          communityRightsConfirmed, feedbackFollowupConfirmed, characterReferencesConfirmed,
        })
          .catch(() => setError(copy.text('/source_2409268e624f6a57bf779542')))
          if (extensionToolToken) setExtensionToolToken('')
          if (connectingGitHub) setGitHubConnectionDraft({ token: '', rememberOnDevice: false }) }}>
        {appending ? copy.text('/source_a65bae2a097be81916ad503d') : attachingSource ? copy.text('/source_fe8beec4a54ecd3525e0eee9')
          : restoringDocumentOriginal ? copy.text('/source_ba0d499725d598169e91f120')
          : archivingDocument ? copy.text('/source_66ae5dc55edad9d321fc03da')
          : choosingCover ? copy.text('/source_76be3496460925d9245a0451') : choosingReferenceSource ? copy.text('/source_6ac562eed1a76116c52cf57f')
            : approval.folderBinding?.permissionMode ? copy.text('/source_cd84182c45fbd04ba08b27eb')
            : approval.communityCreator ? (approval.communityCreator.upload ? copy.text('/source_0e952f79ce4c00c8c4bc6b81') : copy.text('/source_8471d5958279a0611ea51c1b'))
            : approval.communitySubmission ? copy.text('/source_89c5966be72572d2e60f1198')
            : approval.communityAction ? (approval.communityAction.action.kind === 'withdraw'
              ? copy.text('/source_ba6327038470befee2a255ed') : copy.text('/source_066b229bb7b7f4f3faf9b36d'))
            : approval.communityLfgChange ? COMMUNITY_LFG_ACTIONS[approval.communityLfgChange.action.kind][zh ? 'zh' : 'en']
            : approval.communityLfgRoom ? copy.text('/source_0fe392bb7b2b3dc487d1d344')
            : approval.onlineSetup ? ONLINE_SETUP_BUTTONS[approval.onlineSetup.mode][zh ? 'zh' : 'en']
            : approval.onlineCommand ? copy.text('/source_7a95343639b6aa9beeabf574')
            : approval.onlineConnection ? (approval.onlineConnection.action === 'recover'
              ? copy.text('/source_669e625bb6f2939f0f90bb95') : copy.text('/source_94354751ebf8918a3263120b'))
            : approval.onlineManagement ? ONLINE_MANAGEMENT_BUTTONS[approval.onlineManagement.action.kind][zh ? 'zh' : 'en']
            : approval.feedbackReport ? copy.text('/source_57fd7e734a9b58a8a2a7dce0')
            : approval.openWorldExperienceFeedback ? copy.text('/source_9a097a07ee4bd31d7bd67141')
            : (approval.name === 'storyforge_geography_image_prompt_copy' || approval.name === 'storyforge_motion_prompt_pack_shot_copy'
              || approval.name === 'storyforge_work_character_revision_plan_copy' || approval.name === 'storyforge_work_markdown_source_copy' || approval.comparisonClipboard)
              ? copy.text('/source_4ef1b0d4611396b0b0739c08')
            : approval.feedbackDiagnostics ? copy.text('/source_d2e3f82d7d5fa348d910dbbc')
            : approval.feedbackAction ? FEEDBACK_ACTION_BUTTONS[approval.feedbackAction.action.kind][zh ? 'zh' : 'en']
            : approval.extensionChange ? EXTENSION_CHANGE_BUTTONS[approval.extensionChange.kind][zh ? 'zh' : 'en']
            : approval.extensionRecord ? copy.text('/source_ad5cff70fb9a87c0fc2d3483')
            : approval.extensionTool ? EXTENSION_TOOL_BUTTONS[approval.extensionTool.kind][zh ? 'zh' : 'en']
            : approval.extensionAi ? EXTENSION_AI_BUTTONS[approval.extensionAi.kind][zh ? 'zh' : 'en']
            : approval.extensionPublication ? (approval.extensionPublication.kind === 'world-semantics'
              ? copy.text('/source_b08a0f5d09bd6574570641be') : copy.text('/source_081d09b146da4c40b70370e7'))
            : approval.extensionPublicationRead ? copy.text('/source_309a9c215343a31fbf5add42')
            : approval.workshopWorkflow ? copy.text('/source_8865987eda744c2ef91fe496')
            : choosingWorkshopPackage || approval.workshop?.kind === 'install-catalog' ? copy.text('/source_cb2e27ac1fe8ed39af5f8562')
            : approval.workshop?.kind === 'uninstall' ? copy.text('/source_6e672023b570513bfe2d8f78')
            : approval.workshop?.kind === 'safe-mode' ? (approval.workshop.enabled ? copy.text('/source_716e1c0fbfd69ceb19847570')
              : copy.text('/source_396138e7eda89fcc434e0e4d'))
            : approval.shortNovelExpansion ? (<SfProjectMessage id="/source_050308b369755b6ae970b1ea" />)
            : approval.name === 'storyforge_longform_completion_commit' ? copy.text('/source_05a4f89ac70119bee9e4b858')
            : approval.workspaceDeletion ? copy.text('/source_cdccb6244bd57e000a742ef3')
            : approval.liveEditor ? ({ selection: copy.text('/source_3ba7fbed7f24fc3ece9d7ebf'),
              context: copy.text('/source_45b86307bce7b614ae753e1a'),
              replace: copy.text('/source_1908e012039583c2760720b0'),
              insert: copy.text('/source_aeea9cfca044521a4a5d282c'),
              format: copy.text('/source_df9ba304f0abc0ff9a875a85'),
              mode: copy.text('/source_bb07b2358f8906a683f692d1'),
              position: copy.text('/source_0a3171ec3830cd761a99457e'),
              undo: copy.text('/source_414e8970e30c9b0d58a4fad0'), redo: copy.text('/source_408d4d2538921500aba07565') })[approval.liveEditor.action]
            : approval.usageClear ? copy.text('/source_d76b8cbc30d10afde70951e4')
            : approval.account?.action === 'sign-out' ? copy.text('/source_e9fc0c4f86b53c780d43e09f')
            : approval.longformCandidate ? LONGFORM_CANDIDATE_BUTTONS[approval.longformCandidate.action][zh ? 'zh' : 'en']
            : approval.authorText?.entityRename?.snapshotId ? copy.text('/source_3fae11a1da5a6f4e16a8ad21')
            : adventureReplacement ? copy.text('/source_1cbdf5be59874b2657038cfa')
            : adventureVisual ? copy.text('/source_cf22b0572adb2d2acf4061b4')
            : approval.name === 'storyforge_adventure_author_content_revise' ? copy.text('/source_9414da2e7b0c53f78fff35d5')
            : approval.authorText?.replacementUndo ? copy.text('/source_e93bf5ca80bfb562e6c0c83c')
            : LONGFORM_DRAFT_APPROVAL_BUTTONS[approval.name]?.[zh ? 'zh' : 'en']
              ?? (filePicker || approval.pastedImport || importingBackupFolder
                ? copy.text('/source_4a8d6841b4023edfd4415685') : copy.text('/source_cd0ecbc89f28ce63194a3a06'))}
      </button>
    </div>
  </>
}
