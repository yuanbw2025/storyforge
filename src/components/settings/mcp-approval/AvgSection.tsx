import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { Suspense } from 'react'
import { AvgReferencePreview, AvgAudioApproval, AvgRecoveryOriginal } from './Media'
import type { ApprovalView } from './use-approval'

export function AvgSection({
  approval, zh, avgFamily, avgRights, setAvgRights, avgRecovery, app, setAvgRecoveryViewed, avgReference,
  setAvgReferenceHash, setAvgAuditionReady,
}: ApprovalView['avg']) {
  return <>
    {approval.avgAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.avgAuthoring.title}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : 'Draft revision'} {approval.avgAuthoring.revision}</p>
      {approval.avgAuthoring.imageDraft && <>
        <p>{zh ? '仅保存图片草稿。生成、评审与选用需要另行确认。' : 'Save the image draft only. Production, review and selection require separate approval.'}</p>
        <pre className="whitespace-pre-wrap">{approval.avgAuthoring.imageDraft.json}</pre>
        {avgFamily && <fieldset className="grid gap-2">
          <legend>{zh ? '人物家族授权' : 'Character reference permissions'}</legend>
          <label className="grid gap-1">{zh ? '本批基准与衍生授权声明' : 'Reference and derivative rights declaration'}
            <textarea maxLength={2000} value={avgRights.declaration} onChange={event =>
              setAvgRights({ declaration: event.target.value, providerInputAllowed: false, derivativeUseAllowed: false })} />
          </label>
          <label><input type="checkbox" checked={avgRights.providerInputAllowed} onChange={event =>
            setAvgRights({ ...avgRights, providerInputAllowed: event.target.checked })} />
            {zh ? '我有权将此基准发送给本批全部图片请求' : 'I can send this reference for every image in the batch'}</label>
          <label><input type="checkbox" checked={avgRights.derivativeUseAllowed} onChange={event =>
            setAvgRights({ ...avgRights, derivativeUseAllowed: event.target.checked })} />
            {zh ? '我有权以此基准制作本批全部变体' : 'I can use this reference for every proposed variant'}</label>
        </fieldset>}
      </>}
      {approval.avgAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.settings, null, 2)}</pre>}
      {approval.avgAuthoring.revisionSource && <div>
        <p>{zh ? <SfProjectMessage2 id="/source_da2dadcd3ff9c5bc455a1fb2" /> : <SfProjectMessage2 id="/source_13a7c655a7d4213c0c7e77e8" />} #{approval.avgAuthoring.revisionSource.productionId} · Build #{approval.avgAuthoring.revisionSource.buildId}</p>
        <p>{zh ? '原预览' : 'Original preview'} · <code>{approval.avgAuthoring.revisionSource.previewHash}</code></p>
        {approval.avgAuthoring.revisionSource.replacesPrior && <p>{zh ? '保存后，前一版本的编辑草稿将保留在备份中。' : 'The previous version’s draft will remain in the backup.'}</p>}
        {!approval.avgAuthoring.revisionSource.valid && <p>{zh ? '结构校验未通过，仅能保留草稿。' : 'Structural validation failed. Only a draft can be saved.'}</p>}
        {approval.avgAuthoring.revisionSource.preparing && <p>{zh ? '提交后仍须单独授权制作。旧版本和存档保留。' : 'A new Build needs separate authorization. Existing versions and saves are preserved.'}</p>}
      </div>}
      {approval.avgAuthoring.editor && <div>
        <p>{approval.avgAuthoring.editor.persisted ? (zh ? '已有工作台草稿' : 'Existing workbench draft') : (zh ? '工作台尚无已保存的草稿' : 'No saved workbench draft yet')}</p>
        <code className="text-xs">{approval.avgAuthoring.editor.hash}</code>
        {approval.avgAuthoring.editor.json && <pre className="whitespace-pre-wrap">{approval.avgAuthoring.editor.json}</pre>}
      </div>}
      {approval.avgAuthoring.assembly && <div>
        {approval.avgAuthoring.assembly.productionId != null && <p>{zh ? '既有制作' : <SfProjectMessage2 id="/source_b4dea4ae8bcff4cfa3c0fc54" />} #{approval.avgAuthoring.assembly.productionId}</p>}
        <p>{zh ? '冻结世界' : 'Frozen world'} <code className="text-xs">{approval.avgAuthoring.assembly.sourceHash}</code></p>
        {approval.avgAuthoring.assembly.editorHash && <p>{zh ? '已保存配置' : 'Saved configuration'} <code className="text-xs">{approval.avgAuthoring.assembly.editorHash}</code></p>}
        {approval.avgAuthoring.assembly.briefHash && <p>Brief <code className="text-xs">{approval.avgAuthoring.assembly.briefHash}</code></p>}
        {approval.avgAuthoring.assembly.sourcePlanHash && <p>{zh ? '来源计划' : 'SourcePlan'} <code className="text-xs">{approval.avgAuthoring.assembly.sourcePlanHash}</code></p>}
        <ul>{approval.avgAuthoring.assembly.scenes.map((scene, index) => <li key={index}>{scene}</li>)}</ul>
        {approval.avgAuthoring.assembly.visualPlanning && <details open><summary>{zh ? '专业视觉制作需求' : 'Professional visual production requirements'}</summary>
          <pre className="whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.assembly.visualPlanning, null, 2)}</pre></details>}
      </div>}
      {approval.avgAuthoring.soundDraft && <div className="space-y-1">
        {approval.avgAuthoring.soundDraft.change === 'clear' && <p>{zh ? '清除以下未进入演出的声音需求和加工设置。' : 'Clear these sound requirements and processing settings before stage adoption.'}</p>}
        {approval.avgAuthoring.soundDraft.retained && <div>
          <p>{zh ? '保留原版本已采用声音' : 'Keep the audio adopted in the original build'} · #{approval.avgAuthoring.soundDraft.retained.buildNumber}</p>
          <ul>{approval.avgAuthoring.soundDraft.retained.assets.map(asset => <li key={asset.assetKey}>
            {asset.label} · <code className="text-xs">{asset.audioHash}</code>
          </li>)}</ul>
        </div>}
        {approval.avgAuthoring.soundDraft.repair && <div>
          <p>{approval.avgAuthoring.soundDraft.change === 'cancel-repair'
            ? (zh ? '撤销这项本地返修要求' : 'Withdraw this local repair') : (zh ? '保存此声音的本地返修要求' : 'Save this local sound repair')}
          {' · '}#{approval.avgAuthoring.soundDraft.repair.buildNumber} · {approval.avgAuthoring.soundDraft.repair.asset}</p>
          <p>{approval.avgAuthoring.soundDraft.repair.purpose} · {approval.avgAuthoring.soundDraft.repair.recipe.gainMilliDb / 1000} dB</p>
          <p>{approval.avgAuthoring.soundDraft.repair.recipe.declaration}</p>
          {approval.avgAuthoring.soundDraft.repair.originalHash && <code className="text-xs">{approval.avgAuthoring.soundDraft.repair.originalHash}</code>}
        </div>}
        {approval.avgAuthoring.soundDraft.requirements && <details open>
          <summary>{zh ? '声音用途、触发位置与来源' : 'Sound purposes, cues and sources'}</summary>
          <ul>{approval.avgAuthoring.soundDraft.requirements.templates.map(item => <li key={item.requirementKey} className="mt-1">
            {item.channel} · {item.consumer.sceneKey} · {item.cue.beatKey} · {item.cue.phase} · {item.purpose}
          </li>)}</ul>
          <details><summary>{zh ? '查看完整声音要求' : 'Review exact sound requirements'}</summary>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.soundDraft.requirements, null, 2)}</pre>
          </details>
        </details>}
        {approval.avgAuthoring.soundDraft.processing ? <details open>
          <summary>{zh ? '本地音频加工设置' : 'Local audio processing settings'}</summary>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.soundDraft.processing, null, 2)}</pre>
        </details> : approval.avgAuthoring.soundDraft.change === 'processing' && <p>{zh ? '清除已有加工设置。' : 'Clear the saved processing settings.'}</p>}
      </div>}
      {approval.avgAuthoring.voiceDraft && <div className="space-y-1">
        {approval.avgAuthoring.voiceDraft.change === 'clear' && <p>{zh ? '移除以下尚未进入演出的配音批次及音量设置。' : 'Remove these unused voice requirements and volume settings.'}</p>}
        {approval.avgAuthoring.voiceDraft.change === 'cancel-repair' && <p>{zh ? '撤销已保存的这项单句音量返修。' : 'Withdraw this saved local volume repair.'}</p>}
        {approval.avgAuthoring.voiceDraft.retained && <div>
          <p>{approval.avgAuthoring.voiceDraft.change === 'retain'
            ? (zh ? '结束本批需求并保留以下已采用配音' : 'Close this batch and retain the adopted voices below')
            : (zh ? '以这句配音原件为来源保存本地返修要求' : 'Use this original dialogue file for the local repair draft')}
          {' · '}{<SfProjectMessage id="/source_efdb5a3cd4d5216023e8bd86" />} #{approval.avgAuthoring.voiceDraft.retained.buildNumber}</p>
          <ul>{approval.avgAuthoring.voiceDraft.retained.assets.map(asset => <li key={asset.assetKey} className="mt-1">
            <p className="whitespace-pre-wrap">{asset.text}</p>
            <p>{asset.assetKey} · <code className="text-xs">{asset.audioHash}</code></p>
          </li>)}</ul>
        </div>}
        {approval.avgAuthoring.voiceDraft.requirements && <details open>
          <summary>{zh ? '准确台词、音色和使用权' : 'Exact dialogue, voices and usage rights'}</summary>
          <ul>{approval.avgAuthoring.voiceDraft.requirements.batch.requirements.map(line => <li key={line.requirementKey} className="mt-1">
            <p className="whitespace-pre-wrap">{line.text}</p>
            <p>{line.sceneKey} · {line.speakerKey ?? (<SfProjectMessage id="/source_d7ccc83c58b44901a7d25417" />)} · {line.presetKey}</p>
          </li>)}</ul>
          <ul>{approval.avgAuthoring.voiceDraft.requirements.batch.presets.map(preset => <li key={preset.presetKey} className="mt-1">
            {preset.presetKey} · {preset.voiceId} · {preset.rights.declaration} · {preset.rights.reference}
          </li>)}</ul>
          <details><summary>{zh ? '查看完整演法与服务能力' : 'Review exact performance and service capabilities'}</summary>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.voiceDraft.requirements, null, 2)}</pre>
          </details>
        </details>}
        {approval.avgAuthoring.voiceDraft.processing ? <details open>
          <summary>{zh ? '本地配音音量设置' : 'Local voice volume settings'}</summary>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.voiceDraft.processing, null, 2)}</pre>
        </details> : approval.avgAuthoring.voiceDraft.change === 'processing' && <p>{zh ? '清除已有配音音量设置。' : 'Clear the saved voice volume settings.'}</p>}
      </div>}
      {avgRecovery && <div className="space-y-2">
        <p>{zh ? '原制作版本' : 'Original build'} #{avgRecovery.buildId} · {zh ? <SfProjectMessage2 id="/source_71fa2ce89be16bee46b03e88" /> : 'Revision'} {avgRecovery.buildRevision}</p>
        <p>{avgRecovery.declaration}</p>
        {avgRecovery.maximumVoiceRequests == null
          ? <p>{zh ? '另行确认开始后，图片允许的最高请求数' : 'Maximum image requests after a separate start approval'} · {avgRecovery.maximumImageRequests}</p>
          : <p>{zh ? '另行确认开始后，配音和图片允许的最高请求数' : 'Maximum voice and image requests after a separate start approval'}
            {' · '}{avgRecovery.maximumVoiceRequests} / {avgRecovery.maximumImageRequests}</p>}
        <ul className="max-h-64 space-y-2 overflow-auto">
          {avgRecovery.items.map(item => <li key={`${item.kind}:${item.requirementKey}`}>
            <p>{item.label} · {item.retained ? (zh ? '保留原件' : 'Retain original') : (zh ? <SfProjectMessage2 id="/source_1b195efb42674709d728442f" /> : 'Regenerate')}
              {item.voiceId && ` · ${item.voiceId}`}</p>
            {item.kind === 'voice' && <p>{zh ? '原始费用' : 'Original cost'} · {item.costUsd == null ? (<SfProjectMessage id="/source_f1632d9b47563ba85c183880" />) : `USD ${item.costUsd}`}</p>}
            {item.retained && <AvgRecoveryOriginal app={app} operationId={approval.operationId} item={item} zh={zh}
              onViewed={key => setAvgRecoveryViewed(loaded => new Set([...loaded, key]))} />}
          </li>)}
        </ul>
      </div>}
      {approval.avgAuthoring.visualSource && <div className="space-y-2 break-words">
        <p>V{approval.avgAuthoring.visualSource.version}
          {approval.avgAuthoring.visualSource.buildNumber > 0 && ' · Build #' + approval.avgAuthoring.visualSource.buildNumber}</p>
        <p>{zh ? '只核对或准备方案。开始制作和采用作品均需单独确认。' : 'Review or prepare only. Starting production and adopting results require separate confirmation.'}</p>
        <code>{approval.avgAuthoring.visualSource.hash}</code>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{approval.avgAuthoring.visualSource.json}</pre>
      </div>}
      {avgReference && <>
        <p>{avgReference.asset.name} · {avgReference.asset.license}</p>
        <p>{zh ? '仅向本次连接披露原图和来源。外发或衍生使用需要另行确认。' : 'Disclose the original image and source to this connection. Sending or adapting it needs separate permission.'}</p>
        <Suspense fallback={<p>{zh ? '核对原图…' : <SfProjectMessage2 id="/source_79d8f147a7f30794ea76fda7" />}</p>}>
          <AvgReferencePreview key={avgReference.hash} scope={avgReference.scope} asset={avgReference.asset} generatedSource={avgReference.source}
            onObserved={() => { if (app.observeAvgReference(approval.operationId, avgReference.hash)) setAvgReferenceHash(avgReference.hash) }} />
        </Suspense>
      </>}
      {approval.avgAuthoring.visualPreparation && <div className="space-y-2 break-words">
        <p>{zh ? '原视觉方案' : 'Original visual Brief'} V{approval.avgAuthoring.visualPreparation.version}
          {approval.avgAuthoring.visualPreparation.sourceBuildId != null && ` · Build #${approval.avgAuthoring.visualPreparation.sourceBuildId}`}</p>
        <code className="break-all">{approval.avgAuthoring.visualPreparation.sourceBriefHash}</code>
        {approval.avgAuthoring.visualPreparation.requirements?.map(item => <p key={item.key}>{item.label}</p>)}
        {approval.avgAuthoring.visualPreparation.plan
          ? <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.visualPreparation.plan, null, 2)}</pre>
          : <p>{zh ? '本地加工设置为空' : 'No local processing is configured'}</p>}
        {approval.avgAuthoring.visualPreparation.budget && <p>
          {zh ? '图片请求上限' : 'Image request limit'} · {approval.avgAuthoring.visualPreparation.budget.maximumMediaCalls}
        </p>}
      </div>}
      {approval.avgAuthoring.retainedStageImages && <div className="space-y-2">
        <p><SfProjectMessage id="/source_f0c4507b08b834d956a0fbc4" params={{p0: (approval.avgAuthoring.retainedStageImages.buildNumber), p1: (approval.avgAuthoring.retainedStageImages.preparesBrief
          ? (zh ? '沿用图片并准备零生成调用方案' : 'Keep the images and prepare a zero-generation Brief')
          : (zh ? '沿用图片并结束已使用的批次' : 'Keep the images and retire the consumed batch'))}} /></p>
        <ul className="max-h-48 overflow-auto">{approval.avgAuthoring.retainedStageImages.images.map(item => <li key={item.assetKey} className="break-all">
          <p>{item.label}</p>
          <p>{zh ? '演出文件' : 'Stage file'} · <code>{item.bytesHash}</code></p>
          <p>{zh ? '原工件' : 'Original artifact'} · <code>{item.artifactHash}</code></p>
        </li>)}</ul>
      </div>}
      {approval.avgAuthoring.artifact && <div>
        <p><SfProjectMessage id="/source_ff748ad2a5766e287a9c4a12" params={{p0: (approval.avgAuthoring.artifact.buildId), p1: (approval.avgAuthoring.artifact.artifactKey), p2: (approval.avgAuthoring.artifact.version != null && ` v${approval.avgAuthoring.artifact.version}`)}} /></p>
        <code className="text-xs">{approval.avgAuthoring.artifact.hash}</code>
        {approval.avgAuthoring.artifact.mediaReview === 'visual' && <p>{zh ? '请核对这份记录是否准确反映你对原图、加工图和参考图的实际观察。'
          : 'Confirm that this record reflects your actual observations of the original, processed and reference images.'}</p>}
        {approval.avgAuthoring.artifact.mediaReview === 'audio' && <AvgAudioApproval app={app} operationId={approval.operationId}
          onReady={setAvgAuditionReady} zh={zh} />}
        <p>{approval.avgAuthoring.artifact.declaration}</p>
        {approval.avgAuthoring.artifact.json && <pre className="whitespace-pre-wrap">{approval.avgAuthoring.artifact.json}</pre>}
      </div>}
      {approval.avgAuthoring.assemblyBuild && <div>
        <p><SfProjectMessage id="/source_6af06334a966e1e6e415cf55" params={{p0: (approval.avgAuthoring.assemblyBuild.buildNumber)}} /></p>
        <code className="text-xs">{approval.avgAuthoring.assemblyBuild.hash}</code>
        {approval.avgAuthoring.assemblyBuild.acceptedInputs != null && <p>{zh ? '已采用的输入项' : 'Adopted inputs'} {approval.avgAuthoring.assemblyBuild.acceptedInputs}</p>}
      </div>}
      {approval.avgAuthoring.media && <div>
        <p>{approval.avgAuthoring.media.name} · {approval.avgAuthoring.media.kind}</p>
        {approval.avgAuthoring.media.change && <p>{approval.avgAuthoring.media.change === 'remove'
          ? (zh ? '从当前组装移出。原件仍归此作品。' : 'Remove from this assembly. The original stays with this Work.')
          : (zh ? '把这份原件用于当前组装草稿。' : 'Use this original in the current assembly draft.')}</p>}
        {approval.avgAuthoring.media.hash && <code className="text-xs">{approval.avgAuthoring.media.hash}</code>}
        <p>{approval.avgAuthoring.media.license}</p>
        {approval.avgAuthoring.media.altText && <p>{approval.avgAuthoring.media.altText}</p>}
        {approval.avgAuthoring.media.characterTag && <p>{approval.avgAuthoring.media.characterTag}</p>}
      </div>}
      {approval.avgAuthoring.prototype && <div>
        <p><SfProjectMessage id="/source_6af06334a966e1e6e415cf55" params={{p0: (approval.avgAuthoring.prototype.buildNumber)}} /></p>
        <code className="text-xs">{approval.avgAuthoring.prototype.previewHash}</code>
        {approval.avgAuthoring.prototype.route ? <>
          <p>{zh ? '完整试玩存档' : 'Completed playtest save'} #{approval.avgAuthoring.prototype.route.sessionId} · {approval.avgAuthoring.prototype.route.endingKey}</p>
          <p>{zh ? '路线选择次数' : 'Route choices'} {approval.avgAuthoring.prototype.route.choiceCount}</p>
        </> : <p>{zh ? '需实际解码的冻结媒资' : 'Frozen media to decode'} {approval.avgAuthoring.prototype.assetCount}</p>}
      </div>}
      {approval.avgAuthoring.choices && <ul>{approval.avgAuthoring.choices.labels.map((label, index) => <li key={index}>{label}</li>)}</ul>}
      {approval.avgAuthoring.source && <div>
        <p>{approval.avgAuthoring.source.label}</p>
        <code className="text-xs">{approval.avgAuthoring.source.hash}</code>
        <p>{[approval.avgAuthoring.source.authorName, approval.avgAuthoring.source.license].filter(Boolean).join(' · ')}</p>
        {approval.avgAuthoring.source.attribution && <p>{approval.avgAuthoring.source.attribution}</p>}
        {approval.avgAuthoring.source.warnings?.map((warning, index) => <p key={index}>{warning}</p>)}
      </div>}
    </div>}
  </>
}
