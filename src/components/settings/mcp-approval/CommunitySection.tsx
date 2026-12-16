import { useProjectCopy as useSfDisplayCopy } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import CommunitySnapshotPreview from '../../community-works/CommunitySnapshotPreview'
import { feedbackStageLabels } from '../../../lib/feedback/followup-contract'
import { PRODUCTION_ACTIONS } from './labels'
import { FEEDBACK_ACTION_BUTTONS, CommunityLfgApproval, FeedbackReportPreview } from './Community'
import { ProductResumeReview, ProductTaskEvidenceReview, ProductBlockerReview } from './Production'
import type { ApprovalView } from './use-approval'

export function CommunitySection({
  approval, zh, connectingGitHub, githubConnectionDraft, setGitHubConnectionDraft, cloudBackupChange,
  communityRightsConfirmed, setCommunityRightsConfirmed, feedbackImages, reading, setError, setReading, app,
  feedbackFollowupConfirmed, setFeedbackFollowupConfirmed,
}: ApprovalView['community']) {
 const sfDisplayCopy=useSfDisplayCopy()


  return <>
    {approval.cloudBackupUpload && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '将以明文把以下完整工作区 JSON 上传到 GitHub 私密 Gist。' : 'StoryForge will upload this full workspace as plaintext JSON to a secret GitHub Gist.'}</p>
      <p>{approval.cloudBackupUpload.projectName} · GitHub @{approval.cloudBackupUpload.account}</p>
      <p>{new Date(approval.cloudBackupUpload.capturedAt).toLocaleString()}</p>
      <p>{approval.cloudBackupUpload.filename} · {approval.cloudBackupUpload.size.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupUpload.sourceSha256}</code></p>
      <p className="break-all">{approval.cloudBackupUpload.previousRevision ? <>
        {zh ? '更新当前云备份' : 'Update the existing backup'} · <code>{approval.cloudBackupUpload.previousRevision}</code>
      </> : (zh ? '创建新的云备份' : 'Create a new cloud backup')}</p>
    </div>}
    {approval.cloudBackupEndWaiting && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{zh ? '结束等待后可以另行批准新备份。GitHub 可能已经收到了这次上传。' : 'Ending the wait permits a separate new backup approval. GitHub may have already accepted this upload.'}</p>
      <p>GitHub @{approval.cloudBackupEndWaiting.account} · {new Date(approval.cloudBackupEndWaiting.dispatchedAt).toLocaleString()}</p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupEndWaiting.sourceSha256}</code></p>
    </div>}
    {approval.cloudBackupControl && <div className="mt-2 space-y-2 text-sm">
      {approval.cloudBackupControl.account && <p>GitHub @{approval.cloudBackupControl.account}</p>}
      {connectingGitHub && <>
        <label className="grid gap-1">GitHub Personal Access Token
          <input type="password" autoComplete="off" spellCheck={false} value={githubConnectionDraft.token}
            onChange={event => setGitHubConnectionDraft({ ...githubConnectionDraft, token: event.target.value })} />
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={githubConnectionDraft.rememberOnDevice}
            onChange={event => setGitHubConnectionDraft({ ...githubConnectionDraft, rememberOnDevice: event.target.checked })} />
          {zh ? '在本机记住 GitHub Token' : 'Remember the GitHub token on this device'}
        </label>
      </>}
      {cloudBackupChange?.kind === 'disconnect' && <p>{zh ? '在本机断开 GitHub，并关闭自动云备份。' : 'Disconnect GitHub on this device and turn off automatic cloud backups.'}</p>}
      {cloudBackupChange?.kind === 'automatic' && <>
        <p>{cloudBackupChange.enabled ? (zh ? '开启本机自动云备份' : 'Turn on automatic cloud backups')
          : (zh ? '关闭本机自动云备份' : 'Turn off automatic cloud backups')}</p>
        {cloudBackupChange.enabled && <p>{zh ? '应用会定时将当前作品的完整工作区 JSON 推送到此 GitHub 账户。' : 'StoryForge will periodically send the active workspace’s full JSON to this GitHub account.'}</p>}
      </>}
    </div>}
    {approval.communitySubmission && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{zh ? '以下内容将送交社区作品集审核。' : 'The community works collection will receive the following content for review.'}</p>
      <p>{approval.communitySubmission.account} · {approval.communitySubmission.destination}</p>
      <p>{approval.communitySubmission.publicPenName} · {approval.communitySubmission.license === 'cc-by-4.0'
        ? 'CC BY 4.0' : <SfProjectMessage id="/source_488c89ffafe9c0d775697e86" />}</p>
      <p className="break-all">SHA-256 <code>{approval.communitySubmission.sha256}</code> · {approval.communitySubmission.byteLength.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
      <CommunitySnapshotPreview snapshot={approval.communitySubmission.snapshot} />
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={communityRightsConfirmed} onChange={event => setCommunityRightsConfirmed(event.target.checked)} />
        {zh ? '我有权提交并按所选许可公开这份内容。' : 'I have the rights to submit and publish this content under the selected license.'}
      </label>
    </div>}
    {approval.communityAction && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityAction.account} · {approval.communityAction.destination}</p>
      <p>{approval.communityAction.row.id} · {approval.communityAction.row.status} · {approval.communityAction.row.updated_at}</p>
      <p className="break-all">SHA-256 <code>{approval.communityAction.row.sha256}</code></p>
      {approval.communityAction.action.kind === 'appeal' && <p className="whitespace-pre-wrap">{approval.communityAction.action.reason}</p>}
    </div>}
    {approval.communityCreator && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityCreator.workTitle} · {approval.communityCreator.release.title} · v{approval.communityCreator.release.version}</p>
      <p className="break-all">{approval.communityCreator.destination} · {approval.communityCreator.release.releaseHash}</p>
      {approval.communityCreator.current && <p>{approval.communityCreator.current.title} · {approval.communityCreator.current.listingId}
        {' · '}{approval.communityCreator.current.status} · {approval.communityCreator.current.releaseHash}</p>}
      {approval.communityCreator.terms && approval.communityCreator.upload ? <>
        <p>{approval.communityCreator.current ? (zh ? '修订后重新送审' : 'Revise and resubmit') : (zh ? '新建发行申请' : 'Create submission')}</p>
        <strong>{approval.communityCreator.terms.title}</strong>
        <p className="whitespace-pre-wrap">{approval.communityCreator.terms.summary}</p>
        <p>CNY {(approval.communityCreator.terms.amountMinor / 100).toFixed(2)} · {zh ? '作者分成' : 'Creator share'} {approval.communityCreator.terms.creatorShareBps / 100}%</p>
        <p>{approval.communityCreator.terms.license.allowRemix ? (zh ? '允许派生' : 'Remix allowed') : (zh ? '禁止派生' : 'No remix')}
          {' · '}{approval.communityCreator.terms.license.requiresAttribution ? (zh ? '要求署名' : 'Attribution required') : (zh ? <SfProjectMessage2 id="/source_83deb82fa843953f0aaffbaa" /> : 'Attribution optional')}
          {' · '}{zh ? '允许离线导出，禁止商业复用' : 'Offline export allowed, no commercial reuse'}
          {' · '}{approval.communityCreator.terms.license.licenseId} {approval.communityCreator.terms.license.licenseVersion}</p>
        <p className="break-all">{zh ? '完整分发包' : 'Full package'} · {approval.communityCreator.upload.bundleHash}
          {' · '}{approval.communityCreator.upload.mediaCount} {zh ? '项媒资' : 'media assets'} · {approval.communityCreator.upload.mediaBytes} B</p>
        {approval.communityCreator.upload.candidate && <p className="break-all">{zh ? '随包上传候选证据' : 'Included candidate evidence'} · {approval.communityCreator.upload.candidate.hash}</p>}
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={communityRightsConfirmed} onChange={event => setCommunityRightsConfirmed(event.target.checked)} />
          {zh ? '我确认拥有分发权，同意按上述许可上传完整发行物，审核通过后公开。' : 'I hold distribution rights and consent to upload under these terms and publication after review.'}
        </label>
      </> : <p>{zh ? '撤回该发行申请。已导出的合法副本会保留。' : 'Withdraw this submission. Previously exported copies will remain.'}</p>}
    </div>}
    {approval.communityLfgChange && <CommunityLfgApproval review={approval.communityLfgChange} zh={zh} />}
    {approval.communityLfgRoom && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityLfgRoom.baseUrl}</p>
      <p>{approval.communityLfgRoom.postTitle} · {approval.communityLfgRoom.applicationId}</p>
      <p>{approval.communityLfgRoom.workTitle} · {approval.communityLfgRoom.releaseTitle} · <code>{approval.communityLfgRoom.releaseHash}</code></p>
      <p>{zh ? 'StoryForge 将在跑团页加载获准的席位。请在跑团页核对房间并确认加入。'
        : 'StoryForge loads the accepted seat in the tabletop page. Review the room there and confirm joining.'}</p>
    </div>}
    {approval.onlineSetup && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineSetup.workTitle} · {approval.onlineSetup.roomId}</p>
      {approval.onlineSetup.displayName && <p>{zh ? '房间显示名' : 'Room display name'} · {approval.onlineSetup.displayName}</p>}
      <p>{zh ? '战役发行版本' : 'Published campaign'} · <code>{approval.onlineSetup.releaseHash}</code></p>
      {approval.onlineSetup.mode === 'create' && <p>{zh ? '选定角色' : 'Selected characters'} · {approval.onlineSetup.selectedCharacterKeys.join(' · ')}</p>}
    </div>}
    {approval.onlineCommand && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineCommand.room.roomId} · {approval.onlineCommand.room.member?.displayName} · {approval.onlineCommand.room.member?.role}</p>
      <p>{approval.onlineCommand.kind} · {zh ? '游标' : 'Cursor'} #{approval.onlineCommand.cursor}{approval.onlineCommand.actorKey && ` · ${approval.onlineCommand.actorKey}`}</p>
      <pre className="max-h-60 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.onlineCommand.payload, null, 2)}</pre>
    </div>}
    {approval.onlineConnection && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineConnection.roomId} · {approval.onlineConnection.member?.displayName} · {approval.onlineConnection.connection}</p>
      {approval.onlineConnection.pendingRequestIds.length > 0 && <ul>{approval.onlineConnection.pendingRequestIds.map(requestId => <li key={requestId}>{requestId}</li>)}</ul>}
    </div>}
    {approval.onlineManagement && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineManagement.workTitle} · {approval.onlineManagement.roomId} · #{approval.onlineManagement.cursor}</p>
      <p>{approval.onlineManagement.member?.displayName} · {approval.onlineManagement.member?.role}</p>
      {approval.onlineManagement.action.kind === 'invite' && <>
        <p>{approval.onlineManagement.action.role === 'spectator' ? (zh ? '观战席位' : 'Spectator seat')
          : `${zh ? sfDisplayCopy.text("/source_4d9fb9f3e16c900b96f9aa86") : 'Player character'} · ${approval.onlineManagement.action.actorKey}`}</p>
        <p>{zh ? '邀请 30 分钟内可用一次。请在跑团房间内复制凭据。' : 'The invitation is single-use and expires after 30 minutes. Copy it in the tabletop room.'}</p>
      </>}
      {approval.onlineManagement.targetMember && <p>{zh ? '新主持人' : 'New GM'} · {approval.onlineManagement.targetMember.displayName} · {approval.onlineManagement.targetMember.actorKey}</p>}
      {approval.onlineManagement.action.kind !== 'invite' && approval.onlineManagement.pending && <p>
        {zh ? '当前待确认移交' : 'Current pending handover'} · {approval.onlineManagement.pending.fromDisplayName} → {approval.onlineManagement.pending.targetDisplayName} · {approval.onlineManagement.pending.transferId}
      </p>}
      {approval.onlineManagement.action.kind === 'propose-transfer' && approval.onlineManagement.pending && <p>
        {zh ? '新移交会取代这项待确认移交。' : 'This proposal will replace the pending handover.'}
      </p>}
      {approval.onlineManagement.action.kind === 'accept-transfer' && <p>{zh
        ? '接任后，旧主持人接管你的角色，未使用邀请失效。请重新授权你的主持席位。'
        : 'The former GM takes over your character and outstanding invitations expire. Reauthorize your new GM seat.'}</p>}
    </div>}
    {approval.feedbackDiagnostics && <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
      aria-label={zh ? '将共享的故障摘要' : 'Failure summary to share'}>{approval.feedbackDiagnostics}</pre>}
    {approval.feedbackReport && <div className="mt-2 space-y-3 text-sm">
      <FeedbackReportPreview review={approval.feedbackReport} zh={zh} />
      {approval.feedbackReport.screenshotCount > 0 && <>
        <label className="block">{zh ? '选择要发送的反馈截图' : 'Select screenshots to send'} · {feedbackImages.length}/{approval.feedbackReport.screenshotCount}
          <input className="block" type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp"
            disabled={reading || feedbackImages.length === approval.feedbackReport.screenshotCount} onChange={event => {
              const files = Array.from(event.target.files ?? [])
              event.target.value = ''
              if (!files.length) return
              setError('')
              setReading(true)
              void app.addFeedbackImages(approval.operationId, files)
                .catch(cause => setError(cause instanceof Error ? cause.message : (zh ? '截图读取失败。' : 'Could not read the screenshots.')))
                .finally(() => setReading(false))
            }} />
        </label>
        <ul className="flex flex-wrap gap-2">{feedbackImages.map((image, index) => <li key={`${image.name}-${index}`} className="max-w-44 rounded border border-border p-2">
          <img src={`data:${image.mime};base64,${image.data}`} alt={zh ? `待发送截图 ${index + 1}` : `Screenshot ${index + 1} to send`} className="max-h-28 max-w-full object-contain" />
          <button type="button" className="lf-action" disabled={reading} onClick={() => {
            try { app.removeFeedbackImage(approval.operationId, index) } catch { setError(zh ? '操作已不可用。' : 'The operation is unavailable.') }
          }}>{zh ? `移除截图 ${index + 1}` : `Remove screenshot ${index + 1}`}</button>
        </li>)}</ul>
      </>}
      {approval.feedbackReport.followup && <label className="flex items-start gap-2">
        <input type="checkbox" checked={feedbackFollowupConfirmed} onChange={event => setFeedbackFollowupConfirmed(event.target.checked)} />
        {zh ? '接收本条反馈的处理进展，凭据保存在当前浏览器。' : 'Receive progress on this report and keep its credential in this browser.'}
      </label>}
    </div>}
    {approval.feedbackAction && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{FEEDBACK_ACTION_BUTTONS[approval.feedbackAction.action.kind][zh ? 'zh' : 'en']}</p>
      <ul>{approval.feedbackAction.records.map(row => <li key={row.feedbackId}>
        {row.title} · {row.stage && zh ? feedbackStageLabels[row.stage] : row.stage ?? row.state} · {row.feedbackId}
      </li>)}</ul>
      {approval.feedbackAction.progress && <p className="whitespace-pre-wrap">{approval.feedbackAction.progress.message}</p>}
    </div>}
    {approval.snapshot && <div className="mt-2 space-y-1 break-words text-sm">
      <p><strong>{approval.snapshot.label}</strong></p>
      {approval.snapshot.createdAt != null && <p>{new Date(approval.snapshot.createdAt).toLocaleString(zh ? 'zh-CN' : 'en')}
        {approval.snapshot.type && <> · {zh ? (approval.snapshot.type === 'auto' ? <SfProjectMessage2 id="/source_7eb336e42cb5076b0eac0305" /> : <SfProjectMessage2 id="/source_65b96c4fe53d25e2ba6ac9b2" />) : approval.snapshot.type}</>}
        {approval.snapshot.size != null && <> · {approval.snapshot.size.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></>}</p>}
      {approval.snapshot.sourceSha256 && <p className="break-all">SHA-256 <code>{approval.snapshot.sourceSha256}</code></p>}
      {approval.name === 'storyforge_project_auto_snapshot_retry' && <>
        {approval.snapshot.problem && <p>{zh ? '上次出现问题的步骤' : 'Previous failure'} · {({
          quota: zh ? '本机储存空间' : 'Local storage space', export: zh ? '导出原稿' : 'Export the manuscript',
          serialize: zh ? '保存快照数据' : 'Serialize the snapshot', write: zh ? '写入本机快照' : 'Write the local snapshot',
        } as Record<string, string>)[approval.snapshot.problem]}</p>}
        {!!approval.snapshot.maintenance?.length && <p>{zh ? '待完成快照维护' : 'Pending snapshot maintenance'} · {approval.snapshot.maintenance.map(task =>
          task === 'prune' ? (zh ? '清理旧自动快照' : 'Prune old automatic snapshots') : (zh ? '刷新快照列表' : 'Refresh the snapshot list')).join(' · ')}</p>}
      </>}
      {approval.name === 'storyforge_project_snapshot_restore' && <p>{zh ? '将使用该快照创建独立的工作区副本。' : 'StoryForge will restore this snapshot into a separate workspace.'}</p>}
      {approval.name === 'storyforge_project_snapshot_delete' && <p>{zh ? '所选快照会永久移出版本历史。' : 'The selected snapshot will be removed permanently from history.'}</p>}
    </div>}
    {approval.production && <p className="mt-2 text-sm">
      {zh ? PRODUCTION_ACTIONS[approval.production.action] : approval.production.action}
      {' · '}{zh ? '状态修订' : 'State revision'} {approval.production.expectedStateRevision}
    </p>}
    <ProductBlockerReview review={approval.productBlocker} zh={zh} />
    <ProductResumeReview review={approval.productResume} zh={zh} />
    <ProductTaskEvidenceReview evidence={approval.productTaskEvidence} zh={zh} />
    {approval.productQuality && <div className="mt-2 space-y-1 break-words text-sm">
      <p>Build #{approval.productQuality.buildNumber} · {approval.productQuality.gateId} · {approval.productQuality.status}</p>
      <p>{zh ? '原回执' : 'Original receipt'} · <code>{approval.productQuality.receiptHash}</code></p>
    </div>}
  </>
}
