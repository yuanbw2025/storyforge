import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { CREATOR_QUALITY_CHECKS } from '../../../lib/storyforge-mcp/open-world-creator-quality-checks'
import { VisualApprovalImage } from './Media'
import { CreatorEditFields } from './Production'
import type { ApprovalView } from './use-approval'

export function CreatorSection({
  approval, zh, creatorBudgetReview, setCreatorBudgetReview, creatorRelease, creatorPublication,
  setCreatorPublication, creatorQuality, qualityChangeLabels, creatorQualityChecks, setCreatorQualityChecks,
  qualityCheckLabels, creatorVisual, reviewImagesViewed, app, setReviewImagesViewed, creatorImagesComplete,
  visualInspectionConfirmed, setVisualInspectionConfirmed, creatorMedia, creatorMediaReview,
  setCreatorMediaReview, creatorRebuild, creatorRepairAcknowledged, setCreatorRepairAcknowledged, creatorEdit,
  creatorEditLabels, creatorWarnings, setCreatorWarnings, creatorPossibleCharge, setCreatorPossibleCharge,
}: ApprovalView['creator']) {
  const consentCopy = useConsentCopy()
  return <>
    {approval.openWorldCreator?.confirmPreflight && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{consentCopy.text('/source_1c738c3a8128e6f8e011a5b1')}</legend>
      {([
        ['credentialPolicyReviewed', consentCopy.text('/source_2d3a27b62f633c60adc92541')],
        ['providerAndModelReviewed', consentCopy.text('/source_cc99090146dc8e7f0f488995')],
        ['priceAndBudgetReviewed', consentCopy.text('/source_9467faf24cebd73595d5411a')],
        ['mediaCostBoundaryReviewed', consentCopy.text('/source_e637bd545a62679a1388db2b')],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorBudgetReview[key]}
          onChange={event => setCreatorBudgetReview({ ...creatorBudgetReview, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorRelease && <fieldset className="mt-2 space-y-1 text-sm">
      <legend><SfProjectMessage id="/source_fe985ae40a56044f9712d862" params={{p0: (creatorRelease.label), p1: (creatorRelease.releaseVersion)}} /></legend>
      <dl className="max-h-40 overflow-auto break-all">
        {([
          [consentCopy.text('/source_0e4e56439b51007d8fc4330e'), creatorRelease.sourcePinHash],
          [consentCopy.text('/source_5cd472ba009fa3284003ce17'), creatorRelease.sourceManifestHash],
          [consentCopy.text('/source_507d694b30320b7025b37eb7'), creatorRelease.integrationReportHash],
          [consentCopy.text('/source_20cbc96f1af3a217474b8a30'), creatorRelease.governanceSnapshotHash],
          [consentCopy.text('/source_1cfcdaa84bee0b58608dd919'), creatorRelease.packageHash],
          [consentCopy.text('/source_5efc8798447b9d609e7065eb'), creatorRelease.releaseQualityReceiptHash],
          [consentCopy.text('/source_ea02516ef3f8b8dd6bc8ffd6'), creatorRelease.mediaAssetCount],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}
      </dl>
      {([
        ['sourceAndRightsReviewed', consentCopy.text('/source_cc71cdfcc116b238a086d723')],
        ['buildAndQualityReviewed', consentCopy.text('/source_160626049aca9fe9cabc2a8f')],
        ['immutableReleaseReviewed', consentCopy.text('/source_ebbde0bdc5bf04946281ea5d')],
        ['publishNow', consentCopy.text('/source_29381b81e6e4dd1dc7eee97a')],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorPublication[key]}
          onChange={event => setCreatorPublication({ ...creatorPublication, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorQuality && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{qualityChangeLabels[creatorQuality.kind]}</legend>
      {creatorQuality.kind === 'calibrate' && <p>{creatorQuality.reuseReceiptHash
        ? (consentCopy.text('/source_edd333dad09ae383ce745273'))
        : (consentCopy.text('/source_131682eda9651131dde881ac'))}</p>}
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(creatorQuality, null, 2)}</pre>
      {CREATOR_QUALITY_CHECKS[creatorQuality.kind].map(key => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorQualityChecks[key] ?? false}
          onChange={event => setCreatorQualityChecks({ ...creatorQualityChecks, [key]: event.currentTarget.checked })} />
        <span>{qualityCheckLabels[key]}</span>
      </label>)}
    </fieldset>}
    {creatorVisual && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{consentCopy.text('/source_f3600319409d88b91929b048')} · {reviewImagesViewed.size}/{creatorVisual.assets.length}</legend>
      <div className="max-h-80 space-y-2 overflow-auto break-words">
        {creatorVisual.characterGroups.filter(group => group.artifactKeys.length > 1).map(group => <p key={group.characterKey}>
          {group.characterKey} · {group.artifactKeys.join(' · ')}
        </p>)}
        {creatorVisual.assets.map(asset => <VisualApprovalImage key={asset.artifactKey} imageKey={asset.artifactKey} asset={asset} app={app}
          operationId={approval.operationId} zh={zh} onViewed={key => setReviewImagesViewed(current => current.has(key) ? current : new Set([...current, key]))} />)}
      </div>
      <label className="flex items-start gap-2">
        <input type="checkbox" disabled={!creatorImagesComplete} checked={visualInspectionConfirmed}
          onChange={event => setVisualInspectionConfirmed(event.currentTarget.checked)} />
        <span>{consentCopy.text('/source_29237fc94d14e22b658e0398')}</span>
      </label>
    </fieldset>}
    {creatorMedia && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{consentCopy.text('/source_136edc99961291a550ea920a')} #{creatorMedia.targetBuildNumber}</legend>
      <p>{creatorMedia.capability.adapterId} · {consentCopy.text('/source_03d58438d7c10bf5a9945051')} US${creatorMedia.capability.maximumCostUsd}</p>
      <p>{consentCopy.text('/source_19f27fe93d26abb63f621bf0')} {creatorMedia.requiredCoverage.portraitSlotCount} · {consentCopy.text('/source_1042b2acbb668b5aa46f9483')} {creatorMedia.requiredCoverage.backgroundSlotCount}</p>
      <p className="break-all"><code>{creatorMedia.mediaPlanHash}</code></p>
      {creatorMedia.imports.length > 0 && <ul className="max-h-48 overflow-auto break-words">
        {creatorMedia.imports.map(item => <li key={item.artifactKey}>
          {item.altText} · {item.name} · {item.width}×{item.height}
          <div>{item.source} · {item.license} · {item.rightsBasis} · {item.rightsNote}</div>
        </li>)}
      </ul>}
      {([
        ['completeBundle', consentCopy.text('/source_19fd86b6d5c7917820aefcf0')],
        ['rightsAndProvenance', consentCopy.text('/source_7a1522df0dc1d28047581a65')],
        ['costAndProvider', consentCopy.text('/source_4dd8ded82feb10b9db12b9bc')],
        ['oldBuildImmutable', consentCopy.text('/source_090797586b4b1746e496482d')],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorMediaReview[key]}
          onChange={event => setCreatorMediaReview({ ...creatorMediaReview, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorRebuild && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{creatorRebuild.kind === 'budget-recovery' ? (consentCopy.text('/source_d124d7993c6ad5cffe5250b9')) : (consentCopy.text('/source_052d687c8305859ab400cc50'))}</legend>
      <p>{consentCopy.text('/source_e0abad6ded445b366ec128f9')} {creatorRebuild.remainingTasks.length} · {consentCopy.text('/source_3d87ff762b63202b0e5267bf')} {creatorRebuild.reusedTasks.length}</p>
      <p>{consentCopy.text('/source_5fd101692433f71593986524')} {creatorRebuild.estimatedRerunBudget.modelCalls} · {consentCopy.text('/source_5267555f4b6122a3fee206b0')} {creatorRebuild.estimatedRerunBudget.maximumCostUsd === null
        ? (zh ? <SfProjectMessage2 id="/source_86d04e56cb0fdba5b3281993" /> : 'Unpriced') : `US$${creatorRebuild.estimatedRerunBudget.maximumCostUsd}`}</p>
      <p className="break-all"><code>{creatorRebuild.evidenceHash}</code></p>
      <details><summary>{consentCopy.text('/source_e0abad6ded445b366ec128f9')}</summary><p className="break-all">{creatorRebuild.remainingTasks.join(' · ')}</p></details>
      {creatorRebuild.kind === 'artifact-repair' && <label className="flex items-start gap-2">
        <input type="checkbox" checked={creatorRepairAcknowledged} onChange={event => setCreatorRepairAcknowledged(event.currentTarget.checked)} />
        <span>{consentCopy.text('/source_332efa320dd6c7464865b985')}</span>
      </label>}
    </fieldset>}
    {creatorEdit && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{creatorEditLabels[creatorEdit.decision.kind]}</legend>
      {creatorEdit.unavailableBase && <p>{consentCopy.text('/source_ae6aa45b1e012179b39fcfc9')}</p>}
      {creatorEdit.proposedFields && <>
        <p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>
        <CreatorEditFields fields={creatorEdit.proposedFields} zh={zh} />
      </>}
      {creatorEdit.revisedFields && <>
        <p>{consentCopy.text('/source_2b0ca060070d94d0504841d9')}</p>
        <CreatorEditFields fields={creatorEdit.revisedFields} zh={zh} />
      </>}
      {creatorEdit.warnings.map(warning => <label key={warning.code} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorWarnings.includes(warning.code)} onChange={event => {
          const checked = event.currentTarget.checked
          setCreatorWarnings(current => checked ? [...current, warning.code] : current.filter(code => code !== warning.code))
        }} />
        <span>{warning.messages.join(' · ')}</span>
      </label>)}
      {creatorEdit.decision.kind === 'abandon-unknown' && <label className="flex items-start gap-2">
        <input type="checkbox" checked={creatorPossibleCharge} onChange={event => setCreatorPossibleCharge(event.currentTarget.checked)} />
        <span>{consentCopy.text('/source_a3cc7a99d162938771796cb6')}</span>
      </label>}
    </fieldset>}
    {approval.openWorldPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.openWorldPlayer.location} · #{approval.openWorldPlayer.baseSequence}</p>
      {approval.openWorldPlayer.archiveCounts && <p>{consentCopy.text('/source_3ed44e2d052e80056c5491cc')} · {approval.openWorldPlayer.archiveCounts.events}
        {' · '}{zh ? <SfProjectMessage2 id="/source_199a0dbda6dd07453efc5591" /> : 'Checkpoints'} · {approval.openWorldPlayer.archiveCounts.checkpoints}</p>}
      <p>{approval.openWorldPlayer.label}{approval.openWorldPlayer.subject && ` · ${approval.openWorldPlayer.subject}`}{approval.openWorldPlayer.quantity != null && ` × ${approval.openWorldPlayer.quantity}`}</p>
      {approval.openWorldPlayer.price && <p>{approval.openWorldPlayer.price.amount} {approval.openWorldPlayer.price.currency}</p>}
      {approval.openWorldPlayer.branchCount != null && <p>{consentCopy.text('/source_f597f0b7c771abe7ce395adf')} {approval.openWorldPlayer.branchCount}</p>}
      {approval.openWorldPlayer.description && <p>{approval.openWorldPlayer.description}</p>}
      {approval.openWorldPlayer.media && <p>{approval.openWorldPlayer.media.mimeType} · {approval.openWorldPlayer.media.byteSize} bytes · <code>{approval.openWorldPlayer.media.assetHash}</code></p>}
    </div>}
    {approval.avgAction && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.avgAction.scene}</p>
      <p>{{ choose: consentCopy.text('/source_e6a4653acfff4bc3143dd5cd'), 'reach-beat': consentCopy.text('/source_e21f5b77dbc12c241836b30f'),
        item: consentCopy.text('/source_34a997cbe6c32a3e683f5a13'), history: consentCopy.text('/source_966e5bf72620c53902e13945'),
        media: consentCopy.text('/source_130308c4a9f2300c8a2b020c'), checkpoint: consentCopy.text('/source_5be0f27f4e51c9ddfe8e33ee'),
        fork: consentCopy.text('/source_9aafdcbc4a3b33839a0b8b48'), 'save-delete': consentCopy.text('/source_1c960038854c0715baff17c4') }[approval.avgAction.action]} · #{approval.avgAction.baseSequence}</p>
      {approval.avgAction.text && <p>{approval.avgAction.text}</p>}
      {approval.avgAction.entryCount != null && <p>{consentCopy.text('/source_648af54a14f3bcce2f2939bf')} {approval.avgAction.entryCount}</p>}
      {approval.avgAction.branchCount != null && <p>{consentCopy.text('/source_f597f0b7c771abe7ce395adf')} {approval.avgAction.branchCount}</p>}
    </div>}
  </>
}
