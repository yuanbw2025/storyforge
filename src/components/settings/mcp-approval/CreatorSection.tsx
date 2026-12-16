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
  return <>
    {approval.openWorldCreator?.confirmPreflight && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{zh ? '核对模型与预算' : 'Review the model and budget'}</legend>
      {([
        ['credentialPolicyReviewed', zh ? '我确认凭证的使用方式' : 'I reviewed the credential policy'],
        ['providerAndModelReviewed', zh ? '我确认本次制作的提供商与模型' : 'I verified the provider and model for this Build'],
        ['priceAndBudgetReviewed', zh ? '我确认报价、调用次数和预算上限' : 'I reviewed the quote, call limit and budget cap'],
        ['mediaCostBoundaryReviewed', zh ? '我确认媒资费用需要另行核对' : 'I reviewed the separate media cost approval'],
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
          [zh ? '来源凭据' : 'Source pin', creatorRelease.sourcePinHash],
          [zh ? '实际来源清单' : 'Source manifest', creatorRelease.sourceManifestHash],
          [zh ? '装配报告' : 'Integration report', creatorRelease.integrationReportHash],
          [zh ? '治理快照' : 'Governance snapshot', creatorRelease.governanceSnapshotHash],
          [zh ? '运行包' : 'Runtime package', creatorRelease.packageHash],
          [zh ? '最终质量回执' : 'Final quality receipt', creatorRelease.releaseQualityReceiptHash],
          [zh ? '媒资数量' : 'Media count', creatorRelease.mediaAssetCount],
        ] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd><code>{value}</code></dd></div>)}
      </dl>
      {([
        ['sourceAndRightsReviewed', zh ? '我已复核来源与权利' : 'I verified the source and rights'],
        ['buildAndQualityReviewed', zh ? '我已复核 Build 与质量证据' : 'I verified the Build and quality evidence'],
        ['immutableReleaseReviewed', zh ? '我理解发布版本不可变' : 'I understand that the release is immutable'],
        ['publishNow', zh ? '我确认立即正式发布' : 'I authorize publication now'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorPublication[key]}
          onChange={event => setCreatorPublication({ ...creatorPublication, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorQuality && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{qualityChangeLabels[creatorQuality.kind]}</legend>
      {creatorQuality.kind === 'calibrate' && <p>{creatorQuality.reuseReceiptHash
        ? (zh ? '复用已保存的评分并复核当前制作账本。' : 'Reuse the saved assessment and verify the current production ledger.')
        : (zh ? '所列审查模型会读取此 Build 的冻结校准资料，调用可能产生费用。' : 'The listed review model receives this Build’s frozen calibration context and may incur charges.')}</p>}
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words">{JSON.stringify(creatorQuality, null, 2)}</pre>
      {CREATOR_QUALITY_CHECKS[creatorQuality.kind].map(key => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorQualityChecks[key] ?? false}
          onChange={event => setCreatorQualityChecks({ ...creatorQualityChecks, [key]: event.currentTarget.checked })} />
        <span>{qualityCheckLabels[key]}</span>
      </label>)}
    </fieldset>}
    {creatorVisual && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{zh ? '逐图确认' : 'Review each image'} · {reviewImagesViewed.size}/{creatorVisual.assets.length}</legend>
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
        <span>{zh ? '我已亲自查看全部图片，核对角色一致性并确认每张图的判断，未使用自动化工具或模型代签。' : 'I personally viewed every image, checked character consistency and confirmed each decision. No automation or model signed off for me.'}</span>
      </label>
    </fieldset>}
    {creatorMedia && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{zh ? '媒资子 Build' : 'Media Build'} #{creatorMedia.targetBuildNumber}</legend>
      <p>{creatorMedia.capability.adapterId} · {zh ? '费用上限' : 'Cost cap'} US${creatorMedia.capability.maximumCostUsd}</p>
      <p>{zh ? '头像' : 'Portraits'} {creatorMedia.requiredCoverage.portraitSlotCount} · {zh ? '背景' : 'Backgrounds'} {creatorMedia.requiredCoverage.backgroundSlotCount}</p>
      <p className="break-all"><code>{creatorMedia.mediaPlanHash}</code></p>
      {creatorMedia.imports.length > 0 && <ul className="max-h-48 overflow-auto break-words">
        {creatorMedia.imports.map(item => <li key={item.artifactKey}>
          {item.altText} · {item.name} · {item.width}×{item.height}
          <div>{item.source} · {item.license} · {item.rightsBasis} · {item.rightsNote}</div>
        </li>)}
      </ul>}
      {([
        ['completeBundle', zh ? '我确认替换完整媒资组' : 'I confirm the full media replacement'],
        ['rightsAndProvenance', zh ? '我已核对来源、许可和产品使用权' : 'I verified media sources, licenses and product usage rights'],
        ['costAndProvider', zh ? '我已核对媒资提供商与费用上限' : 'I verified the media provider and cost cap'],
        ['oldBuildImmutable', zh ? '我确认创建独立的媒资子 Build' : 'I confirm creation of a new media Build'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorMediaReview[key]}
          onChange={event => setCreatorMediaReview({ ...creatorMediaReview, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
    {creatorRebuild && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{creatorRebuild.kind === 'budget-recovery' ? (zh ? '预算续建' : 'Budget recovery') : (zh ? '工件修复' : 'Artifact repair')}</legend>
      <p>{zh ? '待执行任务' : 'Remaining tasks'} {creatorRebuild.remainingTasks.length} · {zh ? '复用任务' : 'Reused tasks'} {creatorRebuild.reusedTasks.length}</p>
      <p>{zh ? '预留模型调用' : 'Reserved model calls'} {creatorRebuild.estimatedRerunBudget.modelCalls} · {zh ? '费用上界' : 'Cost cap'} {creatorRebuild.estimatedRerunBudget.maximumCostUsd === null
        ? (zh ? <SfProjectMessage2 id="/source_86d04e56cb0fdba5b3281993" /> : 'Unpriced') : `US$${creatorRebuild.estimatedRerunBudget.maximumCostUsd}`}</p>
      <p className="break-all"><code>{creatorRebuild.evidenceHash}</code></p>
      <details><summary>{zh ? '待执行任务' : 'Remaining tasks'}</summary><p className="break-all">{creatorRebuild.remainingTasks.join(' · ')}</p></details>
      {creatorRebuild.kind === 'artifact-repair' && <label className="flex items-start gap-2">
        <input type="checkbox" checked={creatorRepairAcknowledged} onChange={event => setCreatorRepairAcknowledged(event.currentTarget.checked)} />
        <span>{zh ? '我确认在新 Build 采用修订，重新执行受影响任务，并逐项复验复用任务。'
          : 'I approve the edits for a new Build, rerunning affected tasks and revalidating reused tasks.'}</span>
      </label>}
    </fieldset>}
    {creatorEdit && <fieldset className="mt-2 space-y-2 text-sm">
      <legend>{creatorEditLabels[creatorEdit.decision.kind]}</legend>
      {creatorEdit.unavailableBase && <p>{zh ? '原草稿已无法核对，仅可拒绝候选。' : 'The original draft is no longer available. You can only reject this candidate.'}</p>}
      {creatorEdit.proposedFields && <>
        <p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}</p>
        <CreatorEditFields fields={creatorEdit.proposedFields} zh={zh} />
      </>}
      {creatorEdit.revisedFields && <>
        <p>{zh ? '修订后的候选' : 'Revised candidate'}</p>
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
        <span>{zh ? '我确认该请求可能已经计费，仍决定放弃。' : 'I acknowledge the request may have incurred a charge and choose to abandon it.'}</span>
      </label>}
    </fieldset>}
    {approval.openWorldPlayer && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.openWorldPlayer.location} · #{approval.openWorldPlayer.baseSequence}</p>
      {approval.openWorldPlayer.archiveCounts && <p>{zh ? '已核验的事件' : 'Verified events'} · {approval.openWorldPlayer.archiveCounts.events}
        {' · '}{zh ? <SfProjectMessage2 id="/source_199a0dbda6dd07453efc5591" /> : 'Checkpoints'} · {approval.openWorldPlayer.archiveCounts.checkpoints}</p>}
      <p>{approval.openWorldPlayer.label}{approval.openWorldPlayer.subject && ` · ${approval.openWorldPlayer.subject}`}{approval.openWorldPlayer.quantity != null && ` × ${approval.openWorldPlayer.quantity}`}</p>
      {approval.openWorldPlayer.price && <p>{approval.openWorldPlayer.price.amount} {approval.openWorldPlayer.price.currency}</p>}
      {approval.openWorldPlayer.branchCount != null && <p>{zh ? '保留的独立分支数' : 'Independent branches preserved'} {approval.openWorldPlayer.branchCount}</p>}
      {approval.openWorldPlayer.description && <p>{approval.openWorldPlayer.description}</p>}
      {approval.openWorldPlayer.media && <p>{approval.openWorldPlayer.media.mimeType} · {approval.openWorldPlayer.media.byteSize} bytes · <code>{approval.openWorldPlayer.media.assetHash}</code></p>}
    </div>}
    {approval.avgAction && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.avgAction.scene}</p>
      <p>{{ choose: zh ? '选择剧情分支' : 'Choose this branch', 'reach-beat': zh ? '读完并继续' : 'Advance after reading',
        item: zh ? '操作当前证物' : 'Use the selected evidence', history: zh ? '披露已读历史' : 'Disclose reading history',
        media: zh ? '披露原始媒资' : 'Disclose original media', checkpoint: zh ? '保存阅读检查点' : 'Save reading checkpoint',
        fork: zh ? '从检查点另起存档' : 'Fork from checkpoint', 'save-delete': zh ? '备份并删除存档' : 'Back up and delete save' }[approval.avgAction.action]} · #{approval.avgAction.baseSequence}</p>
      {approval.avgAction.text && <p>{approval.avgAction.text}</p>}
      {approval.avgAction.entryCount != null && <p>{zh ? '历史条数' : 'History entries'} {approval.avgAction.entryCount}</p>}
      {approval.avgAction.branchCount != null && <p>{zh ? '保留的独立分支数' : 'Independent branches preserved'} {approval.avgAction.branchCount}</p>}
    </div>}
  </>
}
