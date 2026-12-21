import { ProjectCopyMessage as SfProjectMessage3 } from "../../../i18n/project-copy-react"
import { useTranslation } from '../../../i18n'
import { useProjectCopy as useSfDisplayCopy } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import CommunitySnapshotPreview from '../../community-works/CommunitySnapshotPreview'
import { feedbackStageLabel } from '../../../lib/feedback/followup-contract'
import { PRODUCTION_ACTIONS } from './labels'
import { FEEDBACK_ACTION_BUTTONS, CommunityLfgApproval, FeedbackReportPreview } from './Community'
import { ProductResumeReview, ProductTaskEvidenceReview, ProductBlockerReview } from './Production'
import type { ApprovalView } from './use-approval'

export function CommunitySection({
  approval, zh, connectingGitHub, githubConnectionDraft, setGitHubConnectionDraft, cloudBackupChange,
  communityRightsConfirmed, setCommunityRightsConfirmed, feedbackImages, reading, setError, setReading, app,
  feedbackFollowupConfirmed, setFeedbackFollowupConfirmed,
}: ApprovalView['community']) {
  const { lang } = useTranslation()
  const sfDisplayCopy = useSfDisplayCopy()


  return <>
    {approval.cloudBackupUpload && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{sfDisplayCopy.text('/source_9503d1a7266a053c96eeb653')}</p>
      <p>{approval.cloudBackupUpload.projectName} · GitHub @{approval.cloudBackupUpload.account}</p>
      <p>{new Date(approval.cloudBackupUpload.capturedAt).toLocaleString()}</p>
      <p>{approval.cloudBackupUpload.filename} · {approval.cloudBackupUpload.size.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupUpload.sourceSha256}</code></p>
      <p className="break-all">{approval.cloudBackupUpload.previousRevision ? <>
        {sfDisplayCopy.text('/source_22f65539556d571f22217cc8')} · <code>{approval.cloudBackupUpload.previousRevision}</code>
      </> : (sfDisplayCopy.text('/source_01182bdafc6595859bb7404d'))}</p>
    </div>}
    {approval.cloudBackupEndWaiting && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{sfDisplayCopy.text('/source_fa5aa227aa211a25a6e1492b')}</p>
      <p>GitHub @{approval.cloudBackupEndWaiting.account} · {new Date(approval.cloudBackupEndWaiting.dispatchedAt).toLocaleString()}</p>
      <p className="break-all">SHA-256 <code>{approval.cloudBackupEndWaiting.sourceSha256}</code></p>
    </div>}
    {approval.cloudBackupControl && <div className="mt-2 space-y-2 text-sm">
      {approval.cloudBackupControl.account && <p>GitHub @{approval.cloudBackupControl.account}</p>}
      {connectingGitHub && <>
        <label className="grid gap-1"><SfProjectMessage3 id="/source_38d7d45674a32eda844c99ba" params={{p0: (<input type="password" autoComplete="off" spellCheck={false} value={githubConnectionDraft.token}
            onChange={event => setGitHubConnectionDraft({ ...githubConnectionDraft, token: event.target.value })} />)}} /></label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={githubConnectionDraft.rememberOnDevice}
            onChange={event => setGitHubConnectionDraft({ ...githubConnectionDraft, rememberOnDevice: event.target.checked })} />
          {sfDisplayCopy.text('/source_f089eb356ce16c85e0a2da33')}
        </label>
      </>}
      {cloudBackupChange?.kind === 'disconnect' && <p>{sfDisplayCopy.text('/source_b4d58b925ea2c19087c092bf')}</p>}
      {cloudBackupChange?.kind === 'automatic' && <>
        <p>{cloudBackupChange.enabled ? (sfDisplayCopy.text('/source_f94a0cb0d819b2ceb89516ed'))
          : (sfDisplayCopy.text('/source_2d73d6d995ac6435c05edb32'))}</p>
        {cloudBackupChange.enabled && <p>{sfDisplayCopy.text('/source_198825c08231f23c375d6955')}</p>}
      </>}
    </div>}
    {approval.communitySubmission && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{sfDisplayCopy.text('/source_a7d72d0772b6969de9c065f4')}</p>
      <p>{approval.communitySubmission.account} · {approval.communitySubmission.destination}</p>
      <p>{approval.communitySubmission.publicPenName} · {approval.communitySubmission.license === 'cc-by-4.0'
        ? 'CC BY 4.0' : <SfProjectMessage id="/source_488c89ffafe9c0d775697e86" />}</p>
      <p className="break-all">SHA-256 <code>{approval.communitySubmission.sha256}</code> · {approval.communitySubmission.byteLength.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></p>
      <CommunitySnapshotPreview snapshot={approval.communitySubmission.snapshot} />
      <label className="flex items-start gap-2">
        <input type="checkbox" checked={communityRightsConfirmed} onChange={event => setCommunityRightsConfirmed(event.target.checked)} />
        {sfDisplayCopy.text('/source_f9b0fa8c770c8eaf8c19afde')}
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
        <p>{approval.communityCreator.current ? (sfDisplayCopy.text('/source_ad1763ed8598eba91dab3c9e')) : (sfDisplayCopy.text('/source_63f55b9a8bb40756d0516654'))}</p>
        <strong>{approval.communityCreator.terms.title}</strong>
        <p className="whitespace-pre-wrap">{approval.communityCreator.terms.summary}</p>
        <p>CNY {(approval.communityCreator.terms.amountMinor / 100).toFixed(2)} · {sfDisplayCopy.text('/source_7be26440258aaf08299c9411')} {approval.communityCreator.terms.creatorShareBps / 100}%</p>
        <p>{approval.communityCreator.terms.license.allowRemix ? (sfDisplayCopy.text('/source_512fd1d6b52ad5197fb9b5e1')) : (sfDisplayCopy.text('/source_5c3649d622c99372fd76e425'))}
          {' · '}{approval.communityCreator.terms.license.requiresAttribution ? (sfDisplayCopy.text('/source_1a8f33a26fee60257d4ece8f')) : (sfDisplayCopy.text('/source_83deb82fa843953f0aaffbaa'))}
          {' · '}{sfDisplayCopy.text('/source_e448ec448fc281f3d0c48362')}
          {' · '}{approval.communityCreator.terms.license.licenseId} {approval.communityCreator.terms.license.licenseVersion}</p>
        <p className="break-all">{sfDisplayCopy.text('/source_6f2b8eb80fec1efcadf16a72')} · {approval.communityCreator.upload.bundleHash}
          {' · '}{approval.communityCreator.upload.mediaCount} {sfDisplayCopy.text('/source_36e356ff2f08b332e359cb42')} · {approval.communityCreator.upload.mediaBytes} B</p>
        {approval.communityCreator.upload.candidate && <p className="break-all">{sfDisplayCopy.text('/source_fe8e46f5aca5206f86be7659')} · {approval.communityCreator.upload.candidate.hash}</p>}
        <label className="flex items-start gap-2">
          <input type="checkbox" checked={communityRightsConfirmed} onChange={event => setCommunityRightsConfirmed(event.target.checked)} />
          {sfDisplayCopy.text('/source_f60e616c74756b6bc4c3839c')}
        </label>
      </> : <p>{sfDisplayCopy.text('/source_ba52771a29ff3dddb0d5de89')}</p>}
    </div>}
    {approval.communityLfgChange && <CommunityLfgApproval review={approval.communityLfgChange} zh={zh} />}
    {approval.communityLfgRoom && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.communityLfgRoom.baseUrl}</p>
      <p>{approval.communityLfgRoom.postTitle} · {approval.communityLfgRoom.applicationId}</p>
      <p>{approval.communityLfgRoom.workTitle} · {approval.communityLfgRoom.releaseTitle} · <code>{approval.communityLfgRoom.releaseHash}</code></p>
      <p>{sfDisplayCopy.text('/source_9155ac85a135b74a8380f6e5')}</p>
    </div>}
    {approval.onlineSetup && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineSetup.workTitle} · {approval.onlineSetup.roomId}</p>
      {approval.onlineSetup.displayName && <p>{sfDisplayCopy.text('/source_b9ed877821db862a213838d1')} · {approval.onlineSetup.displayName}</p>}
      <p>{sfDisplayCopy.text('/source_801ef54f7cea3c5aae169cb2')} · <code>{approval.onlineSetup.releaseHash}</code></p>
      {approval.onlineSetup.mode === 'create' && <p>{sfDisplayCopy.text('/source_ebd3cffaf5394f3229294866')} · {approval.onlineSetup.selectedCharacterKeys.join(' · ')}</p>}
    </div>}
    {approval.onlineCommand && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{approval.onlineCommand.room.roomId} · {approval.onlineCommand.room.member?.displayName} · {approval.onlineCommand.room.member?.role}</p>
      <p>{approval.onlineCommand.kind} · {sfDisplayCopy.text('/source_5813f1d5e753ea3270711ca4')} #{approval.onlineCommand.cursor}{approval.onlineCommand.actorKey && ` · ${approval.onlineCommand.actorKey}`}</p>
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
        <p>{approval.onlineManagement.action.role === 'spectator' ? (sfDisplayCopy.text('/source_d1f15b34dc2b1430526ec953'))
          : `${sfDisplayCopy.text('/source_4d9fb9f3e16c900b96f9aa86')} · ${approval.onlineManagement.action.actorKey}`}</p>
        <p>{sfDisplayCopy.text('/source_51f54f5c5cb1c46b1d3111b7')}</p>
      </>}
      {approval.onlineManagement.targetMember && <p>{sfDisplayCopy.text('/source_82ff56f4c09d526835870488')} · {approval.onlineManagement.targetMember.displayName} · {approval.onlineManagement.targetMember.actorKey}</p>}
      {approval.onlineManagement.action.kind !== 'invite' && approval.onlineManagement.pending && <p>
        {sfDisplayCopy.text('/source_8e419129841010bedaa8de66')} · {approval.onlineManagement.pending.fromDisplayName} → {approval.onlineManagement.pending.targetDisplayName} · {approval.onlineManagement.pending.transferId}
      </p>}
      {approval.onlineManagement.action.kind === 'propose-transfer' && approval.onlineManagement.pending && <p>
        {sfDisplayCopy.text('/source_49303a3a0d33e8c3cfb93a4a')}
      </p>}
      {approval.onlineManagement.action.kind === 'accept-transfer' && <p>{sfDisplayCopy.text('/source_e11e21e4c95abbaf7126a1aa')}</p>}
    </div>}
    {approval.feedbackDiagnostics && <pre className="mt-2 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-bg-base p-3 text-xs"
      aria-label={sfDisplayCopy.text('/source_56888119f789fd9760fecb2c')}>{approval.feedbackDiagnostics}</pre>}
    {approval.feedbackReport && <div className="mt-2 space-y-3 text-sm">
      <FeedbackReportPreview review={approval.feedbackReport} zh={zh} />
      {approval.feedbackReport.screenshotCount > 0 && <>
        <label className="block">{sfDisplayCopy.text('/source_2ab0c44aef20c1bbc8252ac8')} · {feedbackImages.length}/{approval.feedbackReport.screenshotCount}
          <input className="block" type="file" multiple accept="image/png,image/jpeg,image/gif,image/webp"
            disabled={reading || feedbackImages.length === approval.feedbackReport.screenshotCount} onChange={event => {
              const files = Array.from(event.target.files ?? [])
              event.target.value = ''
              if (!files.length) return
              setError('')
              setReading(true)
              void app.addFeedbackImages(approval.operationId, files)
                .catch(cause => setError(cause instanceof Error ? cause.message : (sfDisplayCopy.text('/source_592aca633eb2bb17ff991ad2'))))
                .finally(() => setReading(false))
            }} />
        </label>
        <ul className="flex flex-wrap gap-2">{feedbackImages.map((image, index) => <li key={`${image.name}-${index}`} className="max-w-44 rounded border border-border p-2">
          <img src={`data:${image.mime};base64,${image.data}`} alt={sfDisplayCopy.text('/source_63ce79502131693d8b4186ba', { p0: String(index + 1) })} className="max-h-28 max-w-full object-contain" />
          <button type="button" className="lf-action" disabled={reading} onClick={() => {
            try { app.removeFeedbackImage(approval.operationId, index) } catch { setError(sfDisplayCopy.text('/source_2409268e624f6a57bf779542')) }
          }}>{sfDisplayCopy.text('/source_6441aed279fcdbe4dcedb854', { p0: String(index + 1) })}</button>
        </li>)}</ul>
      </>}
      {approval.feedbackReport.followup && <label className="flex items-start gap-2">
        <input type="checkbox" checked={feedbackFollowupConfirmed} onChange={event => setFeedbackFollowupConfirmed(event.target.checked)} />
        {sfDisplayCopy.text('/source_f21ac095122e635e6ff3d7e4')}
      </label>}
    </div>}
    {approval.feedbackAction && <div className="mt-2 space-y-2 break-words text-sm">
      <p>{FEEDBACK_ACTION_BUTTONS[approval.feedbackAction.action.kind](lang)}</p>
      <ul>{approval.feedbackAction.records.map(row => <li key={row.feedbackId}>
        {row.title} · {row.stage ? feedbackStageLabel(row.stage, lang) : row.state} · {row.feedbackId}
      </li>)}</ul>
      {approval.feedbackAction.progress && <p className="whitespace-pre-wrap">{approval.feedbackAction.progress.message}</p>}
    </div>}
    {approval.snapshot && <div className="mt-2 space-y-1 break-words text-sm">
      <p><strong>{approval.snapshot.label}</strong></p>
      {approval.snapshot.createdAt != null && <p>{new Date(approval.snapshot.createdAt).toLocaleString(lang)}
        {approval.snapshot.type && <> · {(approval.snapshot.type === 'auto' ? <SfProjectMessage2 id="/source_7eb336e42cb5076b0eac0305" /> : <SfProjectMessage2 id="/source_65b96c4fe53d25e2ba6ac9b2" />)}</>}
        {approval.snapshot.size != null && <> · {approval.snapshot.size.toLocaleString()} <SfProjectMessage2 id="/source_277089d91c0bdf4f2e6862ba" /></>}</p>}
      {approval.snapshot.sourceSha256 && <p className="break-all">SHA-256 <code>{approval.snapshot.sourceSha256}</code></p>}
      {approval.name === 'storyforge_project_auto_snapshot_retry' && <>
        {approval.snapshot.problem && <p>{sfDisplayCopy.text('/source_807101d0d8d3c6dbf7f79420')} · {({
          quota: sfDisplayCopy.text('/source_395bbbb1bfd701894d97213c'), export: sfDisplayCopy.text('/source_505f18e7e4938e9147d10ca5'),
          serialize: sfDisplayCopy.text('/source_6ec68bd83d349d44f0adea65'), write: sfDisplayCopy.text('/source_facb1101f938981fe42b8bfd'),
        } as Record<string, string>)[approval.snapshot.problem]}</p>}
        {!!approval.snapshot.maintenance?.length && <p>{sfDisplayCopy.text('/source_b3ba28555c3fbb81d63233f2')} · {approval.snapshot.maintenance.map(task =>
          task === 'prune' ? (sfDisplayCopy.text('/source_336452b9b8573d8778bd3bbf')) : (sfDisplayCopy.text('/source_be5b7237125c263f16017a6a'))).join(' · ')}</p>}
      </>}
      {approval.name === 'storyforge_project_snapshot_restore' && <p>{sfDisplayCopy.text('/source_0b16ac4e6774c2c36707d854')}</p>}
      {approval.name === 'storyforge_project_snapshot_delete' && <p>{sfDisplayCopy.text('/source_061da42b5d009e5ac8f1fe1b')}</p>}
    </div>}
    {approval.production && <p className="mt-2 text-sm">
      {PRODUCTION_ACTIONS[approval.production.action]?.(lang) ?? approval.production.action}
      {' · '}{sfDisplayCopy.text('/source_23755198683f37079603ae9a')} {approval.production.expectedStateRevision}
    </p>}
    <ProductBlockerReview review={approval.productBlocker} zh={zh} />
    <ProductResumeReview review={approval.productResume} zh={zh} />
    <ProductTaskEvidenceReview evidence={approval.productTaskEvidence} zh={zh} />
    {approval.productQuality && <div className="mt-2 space-y-1 break-words text-sm">
      <p><SfProjectMessage3 id="/source_33611da5e38d1555e798b42f" params={{p0: (approval.productQuality.buildNumber), p1: (approval.productQuality.gateId), p2: (approval.productQuality.status)}} /></p>
      <p>{sfDisplayCopy.text('/source_dc8e63e50f25f2bc2f22d91d')} · <code>{approval.productQuality.receiptHash}</code></p>
    </div>}
  </>
}
