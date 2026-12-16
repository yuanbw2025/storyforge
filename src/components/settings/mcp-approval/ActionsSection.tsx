import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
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
  return <>
    {productionReview?.visualInspection && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={visualInspectionConfirmed}
        onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
      {zh ? '我已在漫画制作台查看目标页的每一张实际成图。' : 'I inspected every selected panel image on the target pages in the comic studio.'}
    </label>}
    {otherCharacterWorkReferences && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" checked={characterReferencesConfirmed}
        onChange={event => setCharacterReferencesConfirmed(event.currentTarget.checked)} />
      {zh ? '我同意本次删除涉及以上其他作品中的已列引用。'
        : 'I approve the listed effects of this deletion on the other works.'}
    </label>}
    {reading && <p role="status" className="mt-3 text-sm">{approval.pastedImport
      ? (zh ? '正在校验原文…' : 'Validating source text…')
      : (zh ? '正在校验文件…' : 'Validating file…')}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-error">{error}</p>}
    <div className="mt-5 flex flex-wrap gap-2">
      <button type="button" className="lf-action" autoFocus onClick={withdraw}>{zh ? '拒绝请求' : 'Decline request'}</button>
      {approval.mapPath && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(approval.mapPath!)
      }}>{zh ? '打开地图查看' : 'Open the map to review'}</button>}
      {approval.prose?.path && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(approval.prose!.path!)
      }}>{zh ? '打开正文查看' : 'Open chapter to review'}</button>}
      {productionReview?.visualReviewPath && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate(productionReview.visualReviewPath!)
      }}>{zh ? '在漫画预览查看实际成图' : 'Inspect the original art in comic preview'}</button>}
      {(approval.shortNovel || approval.shortNovelAuthoring) && <button type="button" className="lf-action" onClick={() => {
        dialog.current?.close()
        onReview()
        navigate((approval.shortNovelAuthoring ?? approval.shortNovel)!.path)
      }}>{zh ? '打开短篇工作台查看' : 'Open the short novel to review'}</button>}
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
          .catch(() => setError(zh ? '操作已不可用。' : 'The operation is unavailable.'))
          if (extensionToolToken) setExtensionToolToken('')
          if (connectingGitHub) setGitHubConnectionDraft({ token: '', rememberOnDevice: false }) }}>
        {appending ? (zh ? '确认追加' : 'Confirm append') : attachingSource ? (zh ? '确认保存' : 'Confirm storage')
          : restoringDocumentOriginal ? (zh ? '确认恢复原件' : 'Confirm source restore')
          : archivingDocument ? (zh ? '只保存原件' : 'Keep original only')
          : choosingCover ? (zh ? '保存封面' : 'Save cover') : choosingReferenceSource ? (zh ? '保存原文' : 'Save source')
            : approval.folderBinding?.permissionMode ? (zh ? '重新授权原目录' : 'Renew access to the bound folder')
            : approval.communityCreator ? (approval.communityCreator.upload ? (zh ? '确认提交审核' : 'Submit for review') : (zh ? '确认撤回发行' : 'Withdraw submission'))
            : approval.communitySubmission ? (zh ? '确认投稿' : 'Submit for review')
            : approval.communityAction ? (approval.communityAction.action.kind === 'withdraw'
              ? (zh ? '确认撤回投稿' : 'Withdraw submission') : (zh ? '确认提交申诉' : 'Submit appeal'))
            : approval.communityLfgChange ? COMMUNITY_LFG_ACTIONS[approval.communityLfgChange.action.kind][zh ? 'zh' : 'en']
            : approval.communityLfgRoom ? (zh ? '打开跑团页核对席位' : 'Open tabletop page to review the seat')
            : approval.onlineSetup ? ONLINE_SETUP_BUTTONS[approval.onlineSetup.mode][zh ? 'zh' : 'en']
            : approval.onlineCommand ? (zh ? '发送房间命令' : 'Send tabletop command')
            : approval.onlineConnection ? (approval.onlineConnection.action === 'recover'
              ? (zh ? '恢复房间连接' : 'Recover room connection') : (zh ? '确认离开房间' : 'Leave the room'))
            : approval.onlineManagement ? ONLINE_MANAGEMENT_BUTTONS[approval.onlineManagement.action.kind][zh ? 'zh' : 'en']
            : approval.feedbackReport ? (zh ? '发送反馈' : 'Send feedback')
            : approval.openWorldExperienceFeedback ? (zh ? '确认导出反馈文件' : 'Export the feedback file')
            : (approval.name === 'storyforge_geography_image_prompt_copy' || approval.name === 'storyforge_motion_prompt_pack_shot_copy'
              || approval.name === 'storyforge_work_character_revision_plan_copy' || approval.name === 'storyforge_work_markdown_source_copy' || approval.comparisonClipboard)
              ? (zh ? '复制到本机剪贴板' : 'Copy to the local clipboard')
            : approval.feedbackDiagnostics ? (zh ? '共享故障摘要' : 'Share failure summary')
            : approval.feedbackAction ? FEEDBACK_ACTION_BUTTONS[approval.feedbackAction.action.kind][zh ? 'zh' : 'en']
            : approval.extensionChange ? EXTENSION_CHANGE_BUTTONS[approval.extensionChange.kind][zh ? 'zh' : 'en']
            : approval.extensionRecord ? (zh ? '披露记录 JSON' : 'Disclose record JSON')
            : approval.extensionTool ? EXTENSION_TOOL_BUTTONS[approval.extensionTool.kind][zh ? 'zh' : 'en']
            : approval.extensionAi ? EXTENSION_AI_BUTTONS[approval.extensionAi.kind][zh ? 'zh' : 'en']
            : approval.extensionPublication ? (approval.extensionPublication.kind === 'world-semantics'
              ? (zh ? '导入世界词条' : 'Import world entries') : (zh ? '导入跑团规则' : 'Import tabletop rules'))
            : approval.extensionPublicationRead ? (zh ? '披露已保存内容' : 'Disclose saved content')
            : approval.workshopWorkflow ? (zh ? '创建可编辑节点流程' : 'Create editable node workflow')
            : choosingWorkshopPackage || approval.workshop?.kind === 'install-catalog' ? (zh ? '安装插件包' : 'Install plugin package')
            : approval.workshop?.kind === 'uninstall' ? (zh ? '卸载插件包' : 'Uninstall plugin package')
            : approval.workshop?.kind === 'safe-mode' ? (approval.workshop.enabled ? (zh ? '开启工坊安全模式' : 'Enable Workshop safe mode')
              : (zh ? '退出工坊安全模式' : 'Exit Workshop safe mode'))
            : approval.shortNovelExpansion ? (<SfProjectMessage id="/source_050308b369755b6ae970b1ea" />)
            : approval.name === 'storyforge_longform_completion_commit' ? (zh ? '确认作品完成并备份' : 'Confirm completion and back up')
            : approval.workspaceDeletion ? (zh ? '查看备份选项' : 'Review backup options')
            : approval.liveEditor ? ({ selection: zh ? '共享选中文字' : 'Share selected text',
              context: zh ? '共享预览材料' : 'Share preview materials',
              replace: zh ? '确认替换选区' : 'Replace selection',
              insert: zh ? '确认插入' : 'Insert text',
              format: zh ? '确认排版' : 'Confirm formatting',
              mode: zh ? '确认切换编辑模式' : 'Switch editor mode',
              position: zh ? '确认定位' : 'Confirm location',
              undo: zh ? '撤销一步' : 'Undo one step', redo: zh ? '重做一步' : 'Redo one step' })[approval.liveEditor.action]
            : approval.usageClear ? (zh ? '确认清空' : 'Confirm clear')
            : approval.account?.action === 'sign-out' ? (zh ? '确认退出' : 'Confirm sign-out')
            : approval.longformCandidate ? LONGFORM_CANDIDATE_BUTTONS[approval.longformCandidate.action][zh ? 'zh' : 'en']
            : approval.authorText?.entityRename?.snapshotId ? (zh ? '撤销改名' : 'Undo rename')
            : adventureReplacement ? (zh ? '确认替换原图' : 'Replace with this image')
            : adventureVisual ? (zh ? '保存逐图审查' : 'Save image review')
            : approval.name === 'storyforge_adventure_author_content_revise' ? (zh ? '确认创建修订版' : 'Create revised Build')
            : approval.authorText?.replacementUndo ? (zh ? '撤销本次替换' : 'Undo this replacement')
            : LONGFORM_DRAFT_APPROVAL_BUTTONS[approval.name]?.[zh ? 'zh' : 'en']
              ?? (filePicker || approval.pastedImport || importingBackupFolder
                ? (zh ? '确认导入' : 'Confirm import') : (zh ? '确认执行' : 'Confirm action'))}
      </button>
    </div>
  </>
}
