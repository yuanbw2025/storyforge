import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { Suspense } from 'react'
import { AvgReferencePreview, AvgAudioApproval, AvgRecoveryOriginal } from './Media'
import type { ApprovalView } from './use-approval'

export function AvgSection({
  approval, zh, avgFamily, avgRights, setAvgRights, avgRecovery, app, setAvgRecoveryViewed, avgReference,
  setAvgReferenceHash, setAvgAuditionReady,
}: ApprovalView['avg']) {
  const consentCopy = useConsentCopy()
  return <>
    {approval.avgAuthoring && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p className="font-medium">{approval.avgAuthoring.title}</p>
      <p>{zh ? <SfProjectMessage2 id="/source_38c87384e1640b5c67ab2707" /> : 'Draft revision'} {approval.avgAuthoring.revision}</p>
      {approval.avgAuthoring.imageDraft && <>
        <p>{consentCopy.text('/source_a7a3b39b839af7ecb744e40e')}</p>
        <pre className="whitespace-pre-wrap">{approval.avgAuthoring.imageDraft.json}</pre>
        {avgFamily && <fieldset className="grid gap-2">
          <legend>{consentCopy.text('/source_593919858ef65df2a7234b08')}</legend>
          <label className="grid gap-1">{consentCopy.text('/source_d4d0a7146d9339f5a789bed1')}
            <textarea maxLength={2000} value={avgRights.declaration} onChange={event =>
              setAvgRights({ declaration: event.target.value, providerInputAllowed: false, derivativeUseAllowed: false })} />
          </label>
          <label><input type="checkbox" checked={avgRights.providerInputAllowed} onChange={event =>
            setAvgRights({ ...avgRights, providerInputAllowed: event.target.checked })} />
            {consentCopy.text('/source_235aebce9f7481a7922d324f')}</label>
          <label><input type="checkbox" checked={avgRights.derivativeUseAllowed} onChange={event =>
            setAvgRights({ ...avgRights, derivativeUseAllowed: event.target.checked })} />
            {consentCopy.text('/source_75ba190836037d4d76baa210')}</label>
        </fieldset>}
      </>}
      {approval.avgAuthoring.settings && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.settings, null, 2)}</pre>}
      {approval.avgAuthoring.revisionSource && <div>
        <p>{zh ? <SfProjectMessage2 id="/source_da2dadcd3ff9c5bc455a1fb2" /> : <SfProjectMessage2 id="/source_13a7c655a7d4213c0c7e77e8" />} #{approval.avgAuthoring.revisionSource.productionId} · Build #{approval.avgAuthoring.revisionSource.buildId}</p>
        <p>{consentCopy.text('/source_0754893162e73f22e6b3bf8d')} · <code>{approval.avgAuthoring.revisionSource.previewHash}</code></p>
        {approval.avgAuthoring.revisionSource.replacesPrior && <p>{consentCopy.text('/source_08646e6a445ca1de20cbc430')}</p>}
        {!approval.avgAuthoring.revisionSource.valid && <p>{consentCopy.text('/source_472561796b3b53d5068d4bde')}</p>}
        {approval.avgAuthoring.revisionSource.preparing && <p>{consentCopy.text('/source_2e7069ff9d39b8be19561580')}</p>}
      </div>}
      {approval.avgAuthoring.editor && <div>
        <p>{approval.avgAuthoring.editor.persisted ? (consentCopy.text('/source_7e5bae2356bde6c0254baf7b')) : (consentCopy.text('/source_427711a308023565212bac61'))}</p>
        <code className="text-xs">{approval.avgAuthoring.editor.hash}</code>
        {approval.avgAuthoring.editor.json && <pre className="whitespace-pre-wrap">{approval.avgAuthoring.editor.json}</pre>}
      </div>}
      {approval.avgAuthoring.assembly && <div>
        {approval.avgAuthoring.assembly.productionId != null && <p>{zh ? '既有制作' : <SfProjectMessage2 id="/source_b4dea4ae8bcff4cfa3c0fc54" />} #{approval.avgAuthoring.assembly.productionId}</p>}
        <p>{consentCopy.text('/source_4b45223f8f6ec14eca4bc941')} <code className="text-xs">{approval.avgAuthoring.assembly.sourceHash}</code></p>
        {approval.avgAuthoring.assembly.editorHash && <p>{consentCopy.text('/source_9bfca665658290b2bd8dd59f')} <code className="text-xs">{approval.avgAuthoring.assembly.editorHash}</code></p>}
        {approval.avgAuthoring.assembly.briefHash && <p>Brief <code className="text-xs">{approval.avgAuthoring.assembly.briefHash}</code></p>}
        {approval.avgAuthoring.assembly.sourcePlanHash && <p>{consentCopy.text('/source_72dc45419de71eb9195b6dc7')} <code className="text-xs">{approval.avgAuthoring.assembly.sourcePlanHash}</code></p>}
        <ul>{approval.avgAuthoring.assembly.scenes.map((scene, index) => <li key={index}>{scene}</li>)}</ul>
        {approval.avgAuthoring.assembly.visualPlanning && <details open><summary>{consentCopy.text('/source_903490aa0170c267f812bf9d')}</summary>
          <pre className="whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.assembly.visualPlanning, null, 2)}</pre></details>}
      </div>}
      {approval.avgAuthoring.soundDraft && <div className="space-y-1">
        {approval.avgAuthoring.soundDraft.change === 'clear' && <p>{consentCopy.text('/source_d0607341a04f69886cdd9dd3')}</p>}
        {approval.avgAuthoring.soundDraft.retained && <div>
          <p>{consentCopy.text('/source_ae2390213a6477852088d35b')} · #{approval.avgAuthoring.soundDraft.retained.buildNumber}</p>
          <ul>{approval.avgAuthoring.soundDraft.retained.assets.map(asset => <li key={asset.assetKey}>
            {asset.label} · <code className="text-xs">{asset.audioHash}</code>
          </li>)}</ul>
        </div>}
        {approval.avgAuthoring.soundDraft.repair && <div>
          <p>{approval.avgAuthoring.soundDraft.change === 'cancel-repair'
            ? (consentCopy.text('/source_52c0980de368939901a9de63')) : (consentCopy.text('/source_678ad731f08758d51d8e0701'))}
          {' · '}#{approval.avgAuthoring.soundDraft.repair.buildNumber} · {approval.avgAuthoring.soundDraft.repair.asset}</p>
          <p>{approval.avgAuthoring.soundDraft.repair.purpose} · {approval.avgAuthoring.soundDraft.repair.recipe.gainMilliDb / 1000} dB</p>
          <p>{approval.avgAuthoring.soundDraft.repair.recipe.declaration}</p>
          {approval.avgAuthoring.soundDraft.repair.originalHash && <code className="text-xs">{approval.avgAuthoring.soundDraft.repair.originalHash}</code>}
        </div>}
        {approval.avgAuthoring.soundDraft.requirements && <details open>
          <summary>{consentCopy.text('/source_86d10a9daa47d2cdbd52bca8')}</summary>
          <ul>{approval.avgAuthoring.soundDraft.requirements.templates.map(item => <li key={item.requirementKey} className="mt-1">
            {item.channel} · {item.consumer.sceneKey} · {item.cue.beatKey} · {item.cue.phase} · {item.purpose}
          </li>)}</ul>
          <details><summary>{consentCopy.text('/source_d5d11870d514fe4fc9901e33')}</summary>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.soundDraft.requirements, null, 2)}</pre>
          </details>
        </details>}
        {approval.avgAuthoring.soundDraft.processing ? <details open>
          <summary>{consentCopy.text('/source_6c2800e2482c13b142f8b2df')}</summary>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.soundDraft.processing, null, 2)}</pre>
        </details> : approval.avgAuthoring.soundDraft.change === 'processing' && <p>{consentCopy.text('/source_30307c118678c8c14600a85f')}</p>}
      </div>}
      {approval.avgAuthoring.voiceDraft && <div className="space-y-1">
        {approval.avgAuthoring.voiceDraft.change === 'clear' && <p>{consentCopy.text('/source_86bfff5d4256f95bfae70bba')}</p>}
        {approval.avgAuthoring.voiceDraft.change === 'cancel-repair' && <p>{consentCopy.text('/source_99a4c2f733368b62fe05661a')}</p>}
        {approval.avgAuthoring.voiceDraft.retained && <div>
          <p>{approval.avgAuthoring.voiceDraft.change === 'retain'
            ? (consentCopy.text('/source_6e6292716bec5e9cd86919e6'))
            : (consentCopy.text('/source_21f6f0106cf093ff9239421e'))}
          {' · '}{<SfProjectMessage id="/source_efdb5a3cd4d5216023e8bd86" />} #{approval.avgAuthoring.voiceDraft.retained.buildNumber}</p>
          <ul>{approval.avgAuthoring.voiceDraft.retained.assets.map(asset => <li key={asset.assetKey} className="mt-1">
            <p className="whitespace-pre-wrap">{asset.text}</p>
            <p>{asset.assetKey} · <code className="text-xs">{asset.audioHash}</code></p>
          </li>)}</ul>
        </div>}
        {approval.avgAuthoring.voiceDraft.requirements && <details open>
          <summary>{consentCopy.text('/source_12d46769fe2dcf435a2b8ca7')}</summary>
          <ul>{approval.avgAuthoring.voiceDraft.requirements.batch.requirements.map(line => <li key={line.requirementKey} className="mt-1">
            <p className="whitespace-pre-wrap">{line.text}</p>
            <p>{line.sceneKey} · {line.speakerKey ?? (<SfProjectMessage id="/source_d7ccc83c58b44901a7d25417" />)} · {line.presetKey}</p>
          </li>)}</ul>
          <ul>{approval.avgAuthoring.voiceDraft.requirements.batch.presets.map(preset => <li key={preset.presetKey} className="mt-1">
            {preset.presetKey} · {preset.voiceId} · {preset.rights.declaration} · {preset.rights.reference}
          </li>)}</ul>
          <details><summary>{consentCopy.text('/source_c9e84b89ef760b4f7e92c135')}</summary>
            <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.voiceDraft.requirements, null, 2)}</pre>
          </details>
        </details>}
        {approval.avgAuthoring.voiceDraft.processing ? <details open>
          <summary>{consentCopy.text('/source_0751f9c476a12968a65d53e9')}</summary>
          <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.voiceDraft.processing, null, 2)}</pre>
        </details> : approval.avgAuthoring.voiceDraft.change === 'processing' && <p>{consentCopy.text('/source_23f63f4f4791f4a48fcd8564')}</p>}
      </div>}
      {avgRecovery && <div className="space-y-2">
        <p>{consentCopy.text('/source_0e404ef7b8bbc14159c1fc72')} #{avgRecovery.buildId} · {zh ? <SfProjectMessage2 id="/source_71fa2ce89be16bee46b03e88" /> : 'Revision'} {avgRecovery.buildRevision}</p>
        <p>{avgRecovery.declaration}</p>
        {avgRecovery.maximumVoiceRequests == null
          ? <p>{consentCopy.text('/source_bb176e40a9fd56e01b50d531')} · {avgRecovery.maximumImageRequests}</p>
          : <p>{consentCopy.text('/source_1b739e11d369a2e4d2006f19')}
            {' · '}{avgRecovery.maximumVoiceRequests} / {avgRecovery.maximumImageRequests}</p>}
        <ul className="max-h-64 space-y-2 overflow-auto">
          {avgRecovery.items.map(item => <li key={`${item.kind}:${item.requirementKey}`}>
            <p>{item.label} · {item.retained ? (consentCopy.text('/source_794571ce00bff8c28ad7e1da')) : (zh ? <SfProjectMessage2 id="/source_1b195efb42674709d728442f" /> : 'Regenerate')}
              {item.voiceId && ` · ${item.voiceId}`}</p>
            {item.kind === 'voice' && <p>{consentCopy.text('/source_954c971c8c3c687ab27742fe')} · {item.costUsd == null ? (<SfProjectMessage id="/source_f1632d9b47563ba85c183880" />) : `USD ${item.costUsd}`}</p>}
            {item.retained && <AvgRecoveryOriginal app={app} operationId={approval.operationId} item={item} zh={zh}
              onViewed={key => setAvgRecoveryViewed(loaded => new Set([...loaded, key]))} />}
          </li>)}
        </ul>
      </div>}
      {approval.avgAuthoring.visualSource && <div className="space-y-2 break-words">
        <p>V{approval.avgAuthoring.visualSource.version}
          {approval.avgAuthoring.visualSource.buildNumber > 0 && ' · Build #' + approval.avgAuthoring.visualSource.buildNumber}</p>
        <p>{consentCopy.text('/source_7f8b4f4d02664225f8c786c3')}</p>
        <code>{approval.avgAuthoring.visualSource.hash}</code>
        <pre className="max-h-56 overflow-auto whitespace-pre-wrap">{approval.avgAuthoring.visualSource.json}</pre>
      </div>}
      {avgReference && <>
        <p>{avgReference.asset.name} · {avgReference.asset.license}</p>
        <p>{consentCopy.text('/source_40629384e5bef3658ed2aa88')}</p>
        <Suspense fallback={<p>{zh ? '核对原图…' : <SfProjectMessage2 id="/source_79d8f147a7f30794ea76fda7" />}</p>}>
          <AvgReferencePreview key={avgReference.hash} scope={avgReference.scope} asset={avgReference.asset} generatedSource={avgReference.source}
            onObserved={() => { if (app.observeAvgReference(approval.operationId, avgReference.hash)) setAvgReferenceHash(avgReference.hash) }} />
        </Suspense>
      </>}
      {approval.avgAuthoring.visualPreparation && <div className="space-y-2 break-words">
        <p>{consentCopy.text('/source_e5a23cabd84e4619e57462e5')} V{approval.avgAuthoring.visualPreparation.version}
          {approval.avgAuthoring.visualPreparation.sourceBuildId != null && ` · Build #${approval.avgAuthoring.visualPreparation.sourceBuildId}`}</p>
        <code className="break-all">{approval.avgAuthoring.visualPreparation.sourceBriefHash}</code>
        {approval.avgAuthoring.visualPreparation.requirements?.map(item => <p key={item.key}>{item.label}</p>)}
        {approval.avgAuthoring.visualPreparation.plan
          ? <pre className="max-h-48 overflow-auto whitespace-pre-wrap">{JSON.stringify(approval.avgAuthoring.visualPreparation.plan, null, 2)}</pre>
          : <p>{consentCopy.text('/source_63b743d74875ed5d72b1049e')}</p>}
        {approval.avgAuthoring.visualPreparation.budget && <p>
          {consentCopy.text('/source_d3c19a7900dabcf659ce7515')} · {approval.avgAuthoring.visualPreparation.budget.maximumMediaCalls}
        </p>}
      </div>}
      {approval.avgAuthoring.retainedStageImages && <div className="space-y-2">
        <p><SfProjectMessage id="/source_f0c4507b08b834d956a0fbc4" params={{p0: (approval.avgAuthoring.retainedStageImages.buildNumber), p1: (approval.avgAuthoring.retainedStageImages.preparesBrief
          ? (consentCopy.text('/source_a98db37bfb2ef48fc640369e'))
          : (consentCopy.text('/source_322b00a2f4a534bd3c1d6320')))}} /></p>
        <ul className="max-h-48 overflow-auto">{approval.avgAuthoring.retainedStageImages.images.map(item => <li key={item.assetKey} className="break-all">
          <p>{item.label}</p>
          <p>{consentCopy.text('/source_9e0edd744a5438c02fc17337')} · <code>{item.bytesHash}</code></p>
          <p>{consentCopy.text('/source_079625ce9d3255f0cf779802')} · <code>{item.artifactHash}</code></p>
        </li>)}</ul>
      </div>}
      {approval.avgAuthoring.artifact && <div>
        <p><SfProjectMessage id="/source_ff748ad2a5766e287a9c4a12" params={{p0: (approval.avgAuthoring.artifact.buildId), p1: (approval.avgAuthoring.artifact.artifactKey), p2: (approval.avgAuthoring.artifact.version != null && ` v${approval.avgAuthoring.artifact.version}`)}} /></p>
        <code className="text-xs">{approval.avgAuthoring.artifact.hash}</code>
        {approval.avgAuthoring.artifact.mediaReview === 'visual' && <p>{consentCopy.text('/source_8aafac6b722d8f8f9b4e5e37')}</p>}
        {approval.avgAuthoring.artifact.mediaReview === 'audio' && <AvgAudioApproval app={app} operationId={approval.operationId}
          onReady={setAvgAuditionReady} zh={zh} />}
        <p>{approval.avgAuthoring.artifact.declaration}</p>
        {approval.avgAuthoring.artifact.json && <pre className="whitespace-pre-wrap">{approval.avgAuthoring.artifact.json}</pre>}
      </div>}
      {approval.avgAuthoring.assemblyBuild && <div>
        <p><SfProjectMessage id="/source_6af06334a966e1e6e415cf55" params={{p0: (approval.avgAuthoring.assemblyBuild.buildNumber)}} /></p>
        <code className="text-xs">{approval.avgAuthoring.assemblyBuild.hash}</code>
        {approval.avgAuthoring.assemblyBuild.acceptedInputs != null && <p>{consentCopy.text('/source_c5f8376cf72d42f83fb661c5')} {approval.avgAuthoring.assemblyBuild.acceptedInputs}</p>}
      </div>}
      {approval.avgAuthoring.media && <div>
        <p>{approval.avgAuthoring.media.name} · {approval.avgAuthoring.media.kind}</p>
        {approval.avgAuthoring.media.change && <p>{approval.avgAuthoring.media.change === 'remove'
          ? (consentCopy.text('/source_b4407107056d80cc62bbbaef'))
          : (consentCopy.text('/source_541d07ec5e2cd0380c715c9b'))}</p>}
        {approval.avgAuthoring.media.hash && <code className="text-xs">{approval.avgAuthoring.media.hash}</code>}
        <p>{approval.avgAuthoring.media.license}</p>
        {approval.avgAuthoring.media.altText && <p>{approval.avgAuthoring.media.altText}</p>}
        {approval.avgAuthoring.media.characterTag && <p>{approval.avgAuthoring.media.characterTag}</p>}
      </div>}
      {approval.avgAuthoring.prototype && <div>
        <p><SfProjectMessage id="/source_6af06334a966e1e6e415cf55" params={{p0: (approval.avgAuthoring.prototype.buildNumber)}} /></p>
        <code className="text-xs">{approval.avgAuthoring.prototype.previewHash}</code>
        {approval.avgAuthoring.prototype.route ? <>
          <p>{consentCopy.text('/source_53d3db836425ef802180c58a')} #{approval.avgAuthoring.prototype.route.sessionId} · {approval.avgAuthoring.prototype.route.endingKey}</p>
          <p>{consentCopy.text('/source_86a79a400830ed55ac8d76d1')} {approval.avgAuthoring.prototype.route.choiceCount}</p>
        </> : <p>{consentCopy.text('/source_d012d254b6b0e5707b7fcbe6')} {approval.avgAuthoring.prototype.assetCount}</p>}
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
