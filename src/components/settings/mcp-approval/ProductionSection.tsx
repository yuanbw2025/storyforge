import { ProjectCopyFragment } from '../../../i18n/project-copy-value'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { useTranslation } from '../../../i18n'
import { useProjectCopy as useConsentCopy } from '../../../i18n/project-copy-react'
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { SHORT_NOVEL_STAGES } from './labels'
import { ApprovalMediaPreview } from './Media'
import { ProductResumeReview, ProductRuntimeApproval, CreatorEditFields } from './Production'
import type { ApprovalView } from './use-approval'

export function ProductionSection({
  productionReview, approval, zh, creatorResume, creatorAcknowledgements, setCreatorAcknowledgements,
}: ApprovalView['production']) {
  const { lang } = useTranslation()
  const display = (text: string | ProjectCopyFragment) =>
    text instanceof ProjectCopyFragment ? text.formatNative(lang) : text
  const consentCopy = useConsentCopy()
  return <>
    {productionReview && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.name === 'storyforge_motion_prompt_pack_shot_copy'
        ? (consentCopy.text('/source_83436e34a44e271b641f3e0f'))
        : productionReview.stage}{productionReview.episodeNumber !== undefined && <> · {consentCopy.text('/source_aed1051494455bd8b18531d7')} {productionReview.episodeNumber}</>}
        {productionReview.provider && <> · {productionReview.provider}</>}</p>
      {productionReview.providerProfile && <p>{productionReview.providerProfile.label} · {productionReview.providerProfile.id}</p>}
      {productionReview.sourceCount !== undefined && <p>{consentCopy.text('/source_26a7d2a1f227f4ec2a64df68')} · {productionReview.sourceCount}</p>}
      {productionReview.promptVersionHash && <p className="break-all">{consentCopy.text('/source_cec3008f24018a9a488ebdf1')} · {productionReview.promptVersionHash}</p>}
      {approval.model && <p>{consentCopy.text('/source_24f85b278d1d12f23f5dbbe0')}</p>}
      {(approval.name === 'storyforge_motion_task_stop_waiting' || approval.name === 'storyforge_comic_task_stop_waiting') && <p>{consentCopy.text('/source_ea224aef3c6322d47c19d37d')}</p>}
      {approval.name === 'storyforge_screenplay_task_close' && <p>{consentCopy.text('/source_0390f12a3f58b18292ac37bb')}</p>}
      {approval.name === 'storyforge_comic_task_recover' && <p>{consentCopy.text('/source_4fe609ff5197a5ffd5141f04')}</p>}
      {productionReview.instruction && <p>{productionReview.instruction}</p>}
      {productionReview.manifestHash && <p className="break-all">{consentCopy.text('/source_2cd7cd347e3c13bea6a85e6a')} · {productionReview.manifestHash}</p>}
      {!!productionReview.sourceUnits?.length && <ul>{productionReview.sourceUnits.map(unit =>
        <li key={unit.key}>{unit.label} · {unit.key}</li>)}</ul>}
      {!!productionReview.targets?.length && <p>{consentCopy.text('/source_b69bcf498b8d3c50af872f12')} · {productionReview.targets.join('，')}</p>}
      {productionReview.publication && <div>
        <p>{productionReview.publication.label} · v{productionReview.publication.version}
          {productionReview.publication.sceneCount !== undefined && <> · {productionReview.publication.sceneCount} {consentCopy.text('/source_3e5a325c7b398bb8647fa262')}</>}
          {productionReview.publication.pageCount !== undefined && <> · {productionReview.publication.pageCount} {consentCopy.text('/source_2620191c9f95246f8c71ade4')}</>}</p>
        {!!productionReview.publication.warnings.length && <ul>{productionReview.publication.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      </div>}
      {productionReview.recovery && <p>{consentCopy.text('/source_58bd886376d2328e5f4875d0')}</p>}
      {productionReview.decision && <p>{productionReview.decision === 'adopt' ? (consentCopy.text('/source_8ecdb511a5835f19e36d0965')) : (consentCopy.text('/source_13098aaf27217723f33d05fc'))}</p>}
      {productionReview.replaceDownstream && <p className="font-medium">{approval.name === 'storyforge_motion_candidate_decide'
        ? (consentCopy.text('/source_8a5d64bbf6258012ab0280d5'))
        : (consentCopy.text('/source_529c506ec01aa4498ef0b9f9'))}</p>}
      {productionReview.image && <ApprovalMediaPreview media={productionReview.image}
        label={approval.name === 'storyforge_comic_media_select'
          ? (consentCopy.text('/source_cebbe9e4597cbc2f2ad9224f'))
          : (consentCopy.text('/source_5006d4b33daf59745ec7bd59'))} />}
      {productionReview.imageGeneration && <div>
        <p>{productionReview.imageGeneration.count} {consentCopy.text('/source_4435a1ef6dfc2ee0c26bf7e3')} · {productionReview.imageGeneration.width} × {productionReview.imageGeneration.height}</p>
        <p>{consentCopy.text('/source_25c0a6e0cafd414ca643aa47')} · {productionReview.imageGeneration.sentReferences}</p>
        {productionReview.imageGeneration.regenerate && <p>{consentCopy.text('/source_56ce765db442ad581af9b65c')}</p>}
        {productionReview.imageGeneration.warnings.map(warning => <p key={warning} className="font-medium">{warning}</p>)}
      </div>}
      {productionReview.rights && <div>
        <p>{consentCopy.text('/source_cbcefc8e4f7e60ec05b33344')} · {productionReview.rights.declaration}</p>
        {productionReview.rights.attribution && <p>{consentCopy.text('/source_ec7ca115e8e44b8912312213')} · {productionReview.rights.attribution}</p>}
        <p>{consentCopy.text('/source_4486916a4a089a715cfe6ee0')} · {productionReview.rights.commercialUse} / {productionReview.rights.redistribution}</p>
      </div>}
      {productionReview.draft && <pre className="whitespace-pre-wrap">{productionReview.draft}</pre>}
    </div>}
    {approval.model && <p className="mt-2 break-words text-sm">
      {approval.model.model} · {approval.model.provider} · {approval.model.destination} · {approval.mapMode}
    </p>}
    {approval.shortNovel && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{SHORT_NOVEL_STAGES[approval.shortNovel.stage](lang)}</p>
      {approval.shortNovel.runId && <p>{consentCopy.text('/source_e9105ccb053d1e642e9c9661')} · #{approval.shortNovel.runId}</p>}
      {approval.shortNovel.chapterKey && <p>{consentCopy.text('/source_f3cf056a6a4cebb1d064ee2d')} · {approval.shortNovel.chapterKey}</p>}
      {approval.shortNovel.issueKey && <p>{consentCopy.text('/source_5be4e72c7ccd8dad904aa73c')} · {approval.shortNovel.issueKey}</p>}
      {approval.shortNovel.authorInstruction && <p>{approval.shortNovel.authorInstruction}</p>}
      {approval.shortNovel.workbenchInput && <details open>
        <summary>{consentCopy.text('/source_49462d1119dfdf441187cebd')}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.workbenchInput}</pre>
      </details>}
      {approval.shortNovel.sourceHash && <p className="break-all">{consentCopy.text('/source_194578d9bebc8cd64f4fddc3')} <code>{approval.shortNovel.sourceHash}</code></p>}
      {approval.shortNovel.taskAction && <p className="font-medium">{approval.shortNovel.taskAction === 'close'
        ? (consentCopy.text('/source_41b6d51e1441d22ab3abee76'))
        : (consentCopy.text('/source_4dea29734ecfe983a06b7d7c'))}</p>}
      {approval.shortNovel.original && <details>
        <summary>{consentCopy.text('/source_c92cf887a5b065bd63da10be')}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.original}</pre>
      </details>}
      {approval.shortNovel.workingDraft !== undefined && <details open={!approval.shortNovel.proposed}>
        <summary>{consentCopy.text('/source_3841deecf046a871556f1a88')}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.workingDraft ?? (consentCopy.text('/source_e5a18a581e94ff450ba7201c'))}</pre>
      </details>}
      {approval.shortNovel.proposed && <details open>
        <summary>{consentCopy.text('/source_edbf131f0ad532799a7caaad')}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.proposed}</pre>
      </details>}
    </div>}
    {approval.shortNovelAuthoring && <div className="mt-2 space-y-2 text-sm">
      <p className="font-medium">{approval.shortNovelAuthoring.action === 'reopen'
        ? (<SfProjectMessage id="/source_d64b97c803a8d33c7990568c" />)
        : approval.shortNovelAuthoring.action === 'decide-issue'
          ? (consentCopy.text('/source_ae3b2d425fcafbfdc1b108e2'))
          : (SHORT_NOVEL_STAGES[approval.shortNovelAuthoring.stage](lang))}</p>
      <p>{approval.shortNovelAuthoring.action === 'read'
        ? (consentCopy.text('/source_abc45b5baa3f072ccb77ddfa'))
        : (consentCopy.text('/source_abbaedaa744a9e6dc3123d9e'))}</p>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words">{approval.shortNovelAuthoring.detail}</pre>
    </div>}
    {approval.worldview && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{[approval.worldview.field, approval.worldview.worldGroupName, approval.worldview.mode].filter(Boolean).join(' · ')}</p>
      {approval.worldview.instruction && <p>{approval.worldview.instruction}</p>}
      {approval.worldview.sourceHash && <p className="break-all">{consentCopy.text('/source_d1d233a309b36cec02a66ef0')} <code>{approval.worldview.sourceHash}</code></p>}
      {approval.worldview.authorEdit && <>
        <p>{consentCopy.text('/source_25f74898312f7c87f2f5270d')}<br />{approval.worldview.authorEdit.before}</p>
        <p>{consentCopy.text('/source_c1e9e63ca6deb8976be22c61')}<br />{approval.worldview.authorEdit.after}</p>
      </>}
      {approval.worldview.draft && <p>{consentCopy.text('/source_711193dea267612f9b62c0de')}<br />{approval.worldview.draft}</p>}
      {approval.worldview.revisedDraft && <p>{consentCopy.text('/source_90e6f522c529db686b33c530')}<br />{approval.worldview.revisedDraft}</p>}
    </div>}
    {approval.productBrief && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.productBrief.productType} · {approval.productBrief.source}</p>
      <p className="break-all">{consentCopy.text('/source_da28ec208e6fe32d4d2abd55')} <code>{approval.productBrief.releaseHash}</code></p>
      <p>{[approval.productBrief.authorName, approval.productBrief.license, approval.productBrief.attribution].filter(Boolean).join(' · ')}</p>
      {approval.productBrief.contentWarnings?.length ? <p>{approval.productBrief.contentWarnings.join('；')}</p> : null}
      {approval.productBrief.previewHash && <p className="break-all">{consentCopy.text('/source_2032914f814830401d1292d3')} <code>{approval.productBrief.previewHash}</code></p>}
      {approval.productBrief.brief && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(approval.productBrief.brief, null, 2)}</pre>}
    </div>}
    {approval.productStart && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.name === 'storyforge_product_production_run'
        ? (consentCopy.text('/source_b33594838ed3b47909aecaa7'))
        : (consentCopy.text('/source_52033cabc087ca807959213f'))}</p>
      <p className="break-all"><SfProjectMessage2 id="/source_70af95af2bf8d1ee390b0430" params={{p0: (<code>{approval.productStart.briefHash}</code>)}} /></p>
      <p className="break-all">{consentCopy.text('/source_6abd2eb8e9dad4e0263df606')} · <code>{approval.productStart.sourcePlanHash}</code></p>
      {approval.productStart.revisionBaseHash && <p>{consentCopy.text('/source_04c25190cca4c1f286ad7b96')}
        {' · '}<code>{approval.productStart.revisionBaseHash}</code></p>}
      {approval.productStart.avgBuild && <p><SfProjectMessage2 id="/source_e33da05fd62802b1e2eaa0c7" params={{p0: (approval.productStart.avgBuild.buildId), p1: (consentCopy.text('/source_30a531f5b8a637a4ea738294')), p2: (approval.productStart.avgBuild.expectedBuildRevision), p3: (' · '), p4: (<code>{approval.productStart.avgBuild.planHash}</code>)}} /></p>}
      {approval.productStart.publicProviders?.image && <p>{approval.productStart.publicProviders.image.model} · {approval.productStart.publicProviders.image.destination}</p>}
      {approval.productStart.publicProviders?.voice && <p>{approval.productStart.publicProviders.voice.model} · {approval.productStart.publicProviders.voice.destination}</p>}
      {approval.productStart.publicProviders?.music && <p>{approval.productStart.publicProviders.music.model} · {approval.productStart.publicProviders.music.destination}</p>}
      {approval.productStart.publicProviders?.relay && <p>{consentCopy.text('/source_3b1c34721032ef01fb6a40df')} · {approval.productStart.publicProviders.relay}</p>}
      {approval.productStart.budget && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(approval.productStart.budget, null, 2)}</pre>}
    </div>}
    {approval.productPublish && <div className="mt-2 space-y-1 break-words text-sm">
      <p><SfProjectMessage2 id="/source_67cbf5f0b14872d9a5c0cc14" params={{p0: (approval.productPublish.buildNumber), p1: (approval.productPublish.releaseVersion)}} /></p>
      {approval.productPublish.label && <p>{approval.productPublish.label}</p>}
      <p className="break-all">{consentCopy.text('/source_1cfcdaa84bee0b58608dd919')} · <code>{approval.productPublish.packageHash}</code></p>
      <p className="break-all">{consentCopy.text('/source_e039226f4753b60967f09d0d')} · <code>{approval.productPublish.adoptionIntentHash}</code></p>
    </div>}
    <ProductRuntimeApproval review={approval.productRuntime} zh={zh} />
    {approval.ttrpgSave && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgSave.title} · #{approval.ttrpgSave.sequence}</p>
      {approval.ttrpgSave.source && <p>{consentCopy.text('/source_2bf482bb3bd805cd4c02bf92')} · {approval.ttrpgSave.source}</p>}
      <p>{approval.ttrpgSave.name}</p>
      {approval.ttrpgSave.action === 'fork' && <p>{consentCopy.text('/source_76f621a1424b0514080f3789')}</p>}
    </div>}
    {approval.openWorldCreator && <div className="mt-2 max-h-72 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{display(approval.openWorldCreator.label)}{approval.openWorldCreator.worldName && ` · ${approval.openWorldCreator.worldName}`}</p>
      {approval.openWorldCreator.buildNumber != null && <p><SfProjectMessage id="/source_6af06334a966e1e6e415cf55" params={{p0: (approval.openWorldCreator.buildNumber)}} /></p>}
      {approval.openWorldCreator.license && <p>{approval.openWorldCreator.license}</p>}
      {approval.openWorldCreator.releaseHash && <p className="break-all"><code>{approval.openWorldCreator.releaseHash}</code></p>}
      {approval.openWorldCreator.draftHash && <p className="break-all">#{approval.openWorldCreator.sequence} · <code>{approval.openWorldCreator.draftHash}</code></p>}
      {approval.openWorldCreator.briefHash && <p className="break-all"><SfProjectMessage id="/source_cc6d4ea1e502c5fdddb707ad" params={{p0: (approval.openWorldCreator.briefRevision), p1: (<code>{approval.openWorldCreator.briefHash}</code>)}} /></p>}
      {approval.openWorldCreator.warnings?.map(warning => <p key={warning}>{warning}</p>)}
      {!!approval.openWorldCreator.changes?.length && <p>{approval.openWorldCreator.changes.join(' · ')}</p>}
      {approval.openWorldCreator.draft && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.draft, null, 2)}</pre>}
      {approval.openWorldCreator.productBoundary && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.productBoundary, null, 2)}</pre>}
      {approval.openWorldCreator.preflight && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.preflight, null, 2)}</pre>}
      {approval.openWorldCreator.evidence && <p className="break-all">{display(approval.openWorldCreator.evidence.kind)} · <code>{approval.openWorldCreator.evidence.hash}</code></p>}
      {approval.openWorldCreator.editProposal && <>
        <p className="break-all">{approval.openWorldCreator.editProposal.target.entityIdentity} · {approval.openWorldCreator.editProposal.baseDraftHash}</p>
        {approval.openWorldCreator.editProposal.fields && <CreatorEditFields fields={approval.openWorldCreator.editProposal.fields} zh={zh} />}
        {approval.openWorldCreator.editProposal.edit.mode === 'agent' && <p className="whitespace-pre-wrap break-words">
          {approval.openWorldCreator.editProposal.edit.authorInstruction}</p>}
      </>}
      {approval.openWorldCreator.run && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.run, null, 2)}</pre>}
      {approval.openWorldCreator.plan && <div className="space-y-1">
        <p>{approval.openWorldCreator.plan.rightsBasis} · {approval.openWorldCreator.plan.rightsNote}</p>
        <p>{consentCopy.text('/source_92e602e29602bdce773a7f78')} · {approval.openWorldCreator.plan.taskCount}</p>
        <p className="break-all">{consentCopy.text('/source_5194dcbd73f76120051f3a3e')} · <code>{approval.openWorldCreator.plan.sourcePlanHash}</code></p>
        <p className="break-all">{consentCopy.text('/source_70f0aad9b5fd4c6817e4473b')} · <code>{approval.openWorldCreator.plan.planHash}</code></p>
      </div>}
    </div>}
    {creatorResume && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{creatorResume.action === 'revise' ? (consentCopy.text('/source_4e2f7322952b2e72b4d1f981'))
        : creatorResume.action === 'continue-revision' ? (consentCopy.text('/source_e49c85af9ec7a30f5572770b'))
          : (consentCopy.text('/source_62c68e2e58fad95cbd09358c'))}</p>
      <ProductResumeReview review={creatorResume} zh={zh} restored={creatorResume.revision ? 'building' : undefined} />
      {creatorResume.revision && <div className="space-y-1">
        <p>{creatorResume.revision.taskKey} · {creatorResume.revision.note}</p>
        <ul>{creatorResume.revision.expectedArtifacts.map(item => <li className="break-all" key={item.artifactKey}><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (item.artifactKey), p1: (item.version), p2: (<code>{item.contentHash}</code>)}} /></li>)}</ul>
        <pre className="whitespace-pre-wrap break-words">{creatorResume.revision.authorDraftJson}</pre>
      </div>}
    </div>}
    {approval.openWorldCreator?.confirmBrief && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{consentCopy.text('/source_91f8180a45158ffc40866b6b')}</legend>
      {([
        ['sourceIdentityReviewed', consentCopy.text('/source_6898cf98b184002f5329a49c')],
        ['productBoundaryReviewed', consentCopy.text('/source_35be41bc1a109ed6653beb1b')],
        ['unresolvedItemsClosed', consentCopy.text('/source_4c0da3281f1ff44e389d6ccd')],
        ['directPublishWorkflowReviewed', consentCopy.text('/source_4063418c9bf07c7f5576f52c')],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorAcknowledgements[key]}
          onChange={event => setCreatorAcknowledgements({ ...creatorAcknowledgements, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
  </>
}
