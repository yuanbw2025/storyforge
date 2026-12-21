import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { TableAudioApproval, VisualApprovalImage, ChatBuildOriginalImage } from './Media'
import { InteractiveWorkReviewDetails } from './Interactive'
import type { ApprovalView } from './use-approval'

export function AdventureSection({
  approval, zh, adventureReplacement, adventureRevision, adventureVisual, reviewImagesViewed, app,
  setReviewImagesViewed, adventureImagesComplete, visualInspectionConfirmed, setVisualInspectionConfirmed,
  chatPictures, setChatImagesViewed, chatPicturesComplete, setTableAudio,
}: ApprovalView['adventure']) {
  const consentCopy = useConsentCopy()
  return <>
    {approval.adventureAuthorReview && <div className="mt-2 space-y-1 break-words text-sm">
      <p className="font-medium">{approval.adventureAuthorReview.title}</p>
      <p>{<SfProjectMessage id="/source_efdb5a3cd4d5216023e8bd86" />} {approval.adventureAuthorReview.buildNumber} · {approval.adventureAuthorReview.artifactKey} v{approval.adventureAuthorReview.version}</p>
      {approval.adventureAuthorReview.label && <p>{approval.adventureAuthorReview.label}</p>}
      {approval.adventureAuthorReview.license && <p>{<SfProjectMessage id="/source_2e1ad00d88a33ad10fac47d2" />} · {approval.adventureAuthorReview.license}</p>}
      <p className="break-all"><code>{approval.adventureAuthorReview.contentHash}</code></p>
      {approval.adventureAuthorReview.action && <>
        <p>{zh ? ({ lock: '锁定图片', unlock: '解锁图片', regenerate: '按原评审意见准备重生成', 'upload-replacement': '上传作者原图替换' })[approval.adventureAuthorReview.action]
          : ({ lock: 'Lock image', unlock: 'Unlock image', regenerate: 'Prepare regeneration from the author review', 'upload-replacement': 'Replace with an original author image' })[approval.adventureAuthorReview.action]}</p>
        {approval.adventureAuthorReview.reason && <p>{approval.adventureAuthorReview.reason}</p>}
        <p>{consentCopy.text('/source_5ed30a79fcc949c0b4bf39d8')}</p>
      </>}
      {adventureReplacement && <div className="mt-2 space-y-1">
        <p>{consentCopy.text('/source_6011d594e413858b0831857f')} · {adventureReplacement.license}</p>
        <p>{<SfProjectMessage id="/source_dec1838814be097734dca142" />} · {adventureReplacement.declaration}</p>
        {adventureReplacement.attribution && <p>{consentCopy.text('/source_ec7ca115e8e44b8912312213')} · {adventureReplacement.attribution}</p>}
        {adventureReplacement.altText && <p>{consentCopy.text('/source_3629c60952c5a53f32e449fb')} · {adventureReplacement.altText}</p>}
        <p>{zh ? <SfProjectMessage2 id="/source_ce6d7926b0bfaa2e2af24d29" /> : 'Commercial use'} · {adventureReplacement.commercialUse ? (<SfProjectMessage id="/source_d808f124af1f005a2bb4b9a8" />) : (<SfProjectMessage id="/source_9186c19174b82230df4ed7c8" />)}</p>
        <p>{zh ? <SfProjectMessage2 id="/source_96c1dc8c7973ae38b6a3fde5" /> : <SfProjectMessage2 id="/source_089b54d9433b3869c39f609a" />} · {adventureReplacement.redistribution ? (<SfProjectMessage id="/source_d808f124af1f005a2bb4b9a8" />) : (<SfProjectMessage id="/source_9186c19174b82230df4ed7c8" />)}</p>
      </div>}
    </div>}
    {adventureRevision && <div className="mt-2 max-h-64 space-y-2 overflow-auto break-words text-sm">
      {!approval.selectAdventureContentRevisionFile && <p>{adventureRevision.title} · {consentCopy.text('/source_3230700755337f3a7e6b5b29')} {adventureRevision.buildNumber}</p>}
      <p>{consentCopy.text('/source_f155533c32a0beb1f8d453c0')}</p>
      <ul>{adventureRevision.images.map(image => <li key={image.artifactKey}>
        {image.artifactKey} · <code>{image.contentHash}</code>
      </li>)}</ul>
      {adventureRevision.changes.map(({ revision, proposedHash }) => <details key={revision.artifactKey}>
        <summary>{revision.artifactKey} · {revision.note}</summary>
        <p>{consentCopy.text('/source_a663e0367ba2d63ee9b10b00')} · <code>{revision.expectedArtifactHash}</code></p>
        <p>{consentCopy.text('/source_8b07eb7c275f3f55218981c8')} · <code>{proposedHash}</code></p>
        <pre className="whitespace-pre-wrap">{revision.authorDraftJson}</pre>
      </details>)}
    </div>}
    {adventureVisual && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{consentCopy.text('/source_f3600319409d88b91929b048')} · {reviewImagesViewed.size}/{adventureVisual.assets.length}</legend>
      <p>{adventureVisual.title} · {<SfProjectMessage id="/source_efdb5a3cd4d5216023e8bd86" />} {adventureVisual.buildNumber}</p>
      <div className="max-h-80 space-y-2 overflow-auto">
        {adventureVisual.assets.map(asset => <VisualApprovalImage key={asset.assetKey} imageKey={asset.assetKey}
          asset={asset} app={app} operationId={approval.operationId} zh={zh}
          onViewed={key => setReviewImagesViewed(current => current.has(key) ? current : new Set([...current, key]))} />)}
      </div>
      <label className="flex items-start gap-2">
        <input type="checkbox" disabled={!adventureImagesComplete} checked={visualInspectionConfirmed}
          onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
        {consentCopy.text('/source_9fa2372dbd7649f89c14dcaa')}
      </label>
    </fieldset>}
    {approval.adventurePlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.adventurePlayer.title}</p>
      <p>{approval.adventurePlayer.location} · #{approval.adventurePlayer.baseSequence}</p>
      {approval.adventurePlayer.target && <p>{approval.adventurePlayer.target}</p>}
      {approval.adventurePlayer.continuingChoice && <p>{consentCopy.text('/source_b86cc0e579c0e6f15adf8d85')}</p>}
      {approval.adventurePlayer.entryCount != null && <p>{consentCopy.text('/source_31d4df72b7ac89c4fb8965f3')} {approval.adventurePlayer.entryCount}</p>}
      {approval.adventurePlayer.detail && <p>{approval.adventurePlayer.detail}</p>}
      {approval.adventurePlayer.branchCount != null && <p>{consentCopy.text('/source_b51a83e13f6c7ff6f4288d9f')} {approval.adventurePlayer.branchCount}</p>}
      {approval.adventurePlayer.modelTask === 'intent' && <p>{consentCopy.text('/source_dca3f3b8a9196817d63f00e2')}</p>}
      {approval.adventurePlayer.modelTask === 'narration' && <p>{consentCopy.text('/source_f79d6897dc42be9cbe587e2f')}</p>}
      {approval.adventurePlayer.modelDecision === 'adopt' && <p>{consentCopy.text('/source_3d30d2669ee661e6c7891b69')}</p>}
      {approval.adventurePlayer.modelDecision === 'discard' && <p><SfProjectMessage2 id="/source_c05f133fd5b0d1ea8278e86d" /></p>}
    </div>}
    {approval.adventurePackage && <div className="mt-2 space-y-1 text-sm">
      <p className="font-medium"><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (approval.adventurePackage.title), p1: (approval.adventurePackage.releaseVersion)}} /></p>
      {'format' in approval.adventurePackage ? <>
        <p>{approval.adventurePackage.format === 'web-zip'
          ? (consentCopy.text('/source_850af4edc93d73338bc98403'))
          : (consentCopy.text('/source_3ca8c18ec426bfd8665deb1b'))}</p>
        <p className="break-all"><SfProjectMessage2 id="/source_58c71da84f410e74e02e630a" /> <code>{approval.adventurePackage.candidateHash}</code></p>
      </> : <>
        <p>{consentCopy.text('/source_8ae7fde29c366dd24d186193')} {approval.adventurePackage.saveCount}</p>
        <p>{consentCopy.text('/source_03c750fd1d4cdb899553cd37')} {approval.adventurePackage.mediaCount}</p>
      </>}
    </div>}
    {approval.chatAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.chatAuthoring.title}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : 'Draft revision'} {approval.chatAuthoring.revision}</p>
      {approval.chatAuthoring.cardIdentity && <><p>{consentCopy.text('/source_2648cc964cb6644d9446fbb3')}</p>
        <p>{approval.chatAuthoring.cardIdentity}</p></>}
      {approval.chatAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatAuthoring.settings, null, 2)}</pre>}
      {approval.chatAuthoring.source && <div>
        <p>{approval.chatAuthoring.source.label}</p>
        <code className="text-xs">{approval.chatAuthoring.source.hash}</code>
        <p>{[approval.chatAuthoring.source.authorName, approval.chatAuthoring.source.license].filter(Boolean).join(' · ')}</p>
        {approval.chatAuthoring.source.attribution && <p>{approval.chatAuthoring.source.attribution}</p>}
        {approval.chatAuthoring.source.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
      </div>}
      {approval.chatAuthoring.disclosure && <p>{consentCopy.text('/source_1d48b432be7bfe949b5b8cdc')} {approval.chatAuthoring.disclosure.count}</p>}
      {approval.chatAuthoring.review && <>
        <code className="text-xs">{approval.chatAuthoring.review.projectionHash}</code>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatAuthoring.review.decisions, null, 2)}</pre>
      </>}
    </div>}
    {approval.chatConsultation && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.chatConsultation.title}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : 'Draft revision'} {approval.chatConsultation.revision}
        {approval.chatConsultation.runId && ` · #${approval.chatConsultation.runId}`}</p>
      {approval.chatConsultation.question && <p>{approval.chatConsultation.question}</p>}
      {approval.chatConsultation.priorRunId && <p>{consentCopy.text('/source_66732941334695e18b802655')} #{approval.chatConsultation.priorRunId}</p>}
      {approval.chatConsultation.fragments?.map(fragment => <blockquote key={fragment.key} className="border-l-2 pl-2">{fragment.value}</blockquote>)}
      {!!approval.chatConsultation.history?.length && <pre>{JSON.stringify(approval.chatConsultation.history, null, 2)}</pre>}
      {approval.chatConsultation.answer && <p>{approval.chatConsultation.answer}</p>}
      {approval.chatConsultation.changes && <pre>{JSON.stringify(approval.chatConsultation.changes, null, 2)}</pre>}
      {approval.chatConsultation.responseHash && <code className="text-xs">{approval.chatConsultation.responseHash}</code>}
      {approval.chatConsultation.frozen && <>
        <p>{zh ? '制作记录' : <SfProjectMessage2 id="/source_13a7c655a7d4213c0c7e77e8" />} #{approval.chatConsultation.frozen.productionId}</p>
        <p>{consentCopy.text('/source_4c1d4afde9891c8f1d7ccd3a')} {approval.chatConsultation.frozen.rows.length} / {approval.chatConsultation.frozen.total}</p>
        {approval.chatConsultation.frozen.rows.length < approval.chatConsultation.frozen.total &&
          <p>{consentCopy.text('/source_2f530165b057dfdbd57d5086')}</p>}
        <p>{consentCopy.text('/source_9bff321c33b240547f1a8ae5')}</p>
        <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatConsultation.frozen.rows, null, 2)}</pre>
      </>}
      {approval.chatConsultation.legacyTurns !== undefined && <p>{consentCopy.text('/source_8f6efdc1691602a7134ff048')} {approval.chatConsultation.legacyTurns}</p>}
    </div>}
    {approval.chatBuild && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.chatBuild.title} · #{approval.chatBuild.buildNumber}</p>
      {approval.chatBuild.previewHash && <code className="text-xs">{approval.chatBuild.previewHash}</code>}
      {approval.chatBuild.page && <p>{({ characters: consentCopy.text('/source_8280c00f1951c0783b70703a'), scenes: consentCopy.text('/source_939e9253357e566990647d33'),
        media: consentCopy.text('/source_f4cfd57877013cb5ba377472') })[approval.chatBuild.page]}</p>}
      {approval.chatBuild.asset && <p>{approval.chatBuild.asset.name} · {approval.chatBuild.asset.source} · {approval.chatBuild.asset.license}</p>}
      {approval.chatBuild.opening && <>
        <p className="font-medium">{approval.chatBuild.opening.title}</p><p>{approval.chatBuild.opening.pitch}</p>
        <details><summary>{consentCopy.text('/source_467f564a673190f7233ad52f')}</summary>
          <pre className="whitespace-pre-wrap">{JSON.stringify(approval.chatBuild.opening.situation, null, 2)}</pre>
        </details>
      </>}
      {chatPictures?.map(({ asset, original, uses }) => <article key={asset.assetKey} className="space-y-1 rounded border border-border p-2">
        <p className="font-medium">{asset.name}</p>
        <p>{uses.map(use => `${use.subject} · ${({ avatar: consentCopy.text('/source_f17ff9aa4eaf46dad920e7d4'), portrait: consentCopy.text('/source_c11b496293fab73db875404a'),
          background: consentCopy.text('/source_aa5557ef66032a2451809519') })[use.kind]}`).join(' / ')}</p>
        <ChatBuildOriginalImage original={original} alt={asset.altText} onLoad={() => setChatImagesViewed(previous => new Set([...previous, asset.assetKey]))}
          onError={() => setChatImagesViewed(previous => new Set([...previous].filter(key => key !== asset.assetKey)))} />
        <p>{asset.source} · {asset.license}</p>
      </article>)}
    </div>}
    {chatPictures && <label className="mt-3 flex items-start gap-2 text-sm">
      <input type="checkbox" className="mt-1" disabled={!chatPicturesComplete} checked={visualInspectionConfirmed}
        onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
      {consentCopy.text('/source_fd52e00eec25dcdd3f9ca4e9')}
    </label>}
    <InteractiveWorkReviewDetails approval={approval} zh={zh} />
    {approval.ttrpgOpen?.audio && <TableAudioApproval app={app} id={approval.operationId} mode={approval.ttrpgOpen.audio}
      zh={zh} onChange={setTableAudio} />}
  </>
}
