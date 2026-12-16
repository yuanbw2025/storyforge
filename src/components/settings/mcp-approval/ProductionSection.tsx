import { ProjectCopyMessage as SfProjectMessage2 } from "../../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage } from "../../../i18n/project-copy-react"
import { SHORT_NOVEL_STAGES } from './labels'
import { ApprovalMediaPreview } from './Media'
import { ProductResumeReview, ProductRuntimeApproval, CreatorEditFields } from './Production'
import type { ApprovalView } from './use-approval'

export function ProductionSection({
  productionReview, approval, zh, creatorResume, creatorAcknowledgements, setCreatorAcknowledgements,
}: ApprovalView['production']) {
  return <>
    {productionReview && <div className="mt-2 max-h-72 space-y-2 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.name === 'storyforge_motion_prompt_pack_shot_copy'
        ? (zh ? '写入当前窗口的剪贴板' : 'Copy to this window’s clipboard')
        : productionReview.stage}{productionReview.episodeNumber !== undefined && <> · {zh ? '集号' : <SfProjectMessage2 id="/source_937aae1a9da2ebaaab230f95" />} {productionReview.episodeNumber}</>}
        {productionReview.provider && <> · {productionReview.provider}</>}</p>
      {productionReview.providerProfile && <p>{productionReview.providerProfile.label} · {productionReview.providerProfile.id}</p>}
      {productionReview.sourceCount !== undefined && <p>{zh ? '冻结来源单元数' : 'Frozen source units'} · {productionReview.sourceCount}</p>}
      {productionReview.promptVersionHash && <p className="break-all">{zh ? '提示词版本校验值' : 'Prompt version hash'} · {productionReview.promptVersionHash}</p>}
      {approval.model && <p>{zh ? '所列模型将读取下面的冻结来源，可能产生费用。格式有误时，原生流程最多尝试修复一次。'
        : 'The listed model receives the frozen source below and may incur charges. The native workflow may make one format repair attempt.'}</p>}
      {(approval.name === 'storyforge_motion_task_stop_waiting' || approval.name === 'storyforge_comic_task_stop_waiting') && <p>{zh ? '应用将停止等待，并阻止任务继续调用模型。供应方已经收到的请求仍可能返回。'
        : 'StoryForge will stop waiting and prevent any further model calls for this task. A request already sent to the provider may still return.'}</p>}
      {approval.name === 'storyforge_screenplay_task_close' && <p>{zh ? '确认后结束上述任务并保留运行记录。'
        : 'Approval ends this task and keeps its run evidence.'}</p>}
      {approval.name === 'storyforge_comic_task_recover' && <p>{zh ? '确认后恢复已保存的候选，采纳仍需单独确认。'
        : 'Approval restores the saved candidate for a separate adoption decision.'}</p>}
      {productionReview.instruction && <p>{productionReview.instruction}</p>}
      {productionReview.manifestHash && <p className="break-all">{zh ? '冻结来源校验值' : 'Frozen source hash'} · {productionReview.manifestHash}</p>}
      {!!productionReview.sourceUnits?.length && <ul>{productionReview.sourceUnits.map(unit =>
        <li key={unit.key}>{unit.label} · {unit.key}</li>)}</ul>}
      {!!productionReview.targets?.length && <p>{zh ? '本次操作目标' : 'Selected targets'} · {productionReview.targets.join('，')}</p>}
      {productionReview.publication && <div>
        <p>{productionReview.publication.label} · v{productionReview.publication.version}
          {productionReview.publication.sceneCount !== undefined && <> · {productionReview.publication.sceneCount} {zh ? <SfProjectMessage2 id="/source_c1ccd5f761e7d4aad3f99623" /> : 'scenes'}</>}
          {productionReview.publication.pageCount !== undefined && <> · {productionReview.publication.pageCount} {zh ? <SfProjectMessage2 id="/source_5741bf1e5dd0460a7eee4151" /> : 'pages'}</>}</p>
        {!!productionReview.publication.warnings.length && <ul>{productionReview.publication.warnings.map(warning => <li key={warning}>{warning}</li>)}</ul>}
      </div>}
      {productionReview.recovery && <p>{zh ? '续验原有作者确认' : 'Resume the original author decision'}</p>}
      {productionReview.decision && <p>{productionReview.decision === 'adopt' ? (zh ? '采纳下列内容' : 'Adopt this content') : (zh ? '拒绝此候选' : 'Reject this candidate')}</p>}
      {productionReview.replaceDownstream && <p className="font-medium">{approval.name === 'storyforge_motion_candidate_decide'
        ? (zh ? '确认后先备份当前项目，再重建本集受影响的场次、分镜、参考帧关联和工具包。' : 'Approval backs up the project and rebuilds the affected scenes, shots, frame links and packs for this episode.')
        : (zh ? '本次确认允许替换受影响的下游规划或场次。' : 'This approval permits replacement of affected downstream planning or scenes.')}</p>}
      {productionReview.image && <ApprovalMediaPreview media={productionReview.image}
        label={approval.name === 'storyforge_comic_media_select'
          ? (zh ? '本次确认所用漫画图片' : 'Comic image selected for this approval')
          : (zh ? '本次确认所用图片' : 'Image selected for this approval')} />}
      {productionReview.imageGeneration && <div>
        <p>{productionReview.imageGeneration.count} {zh ? '张候选' : 'image candidates'} · {productionReview.imageGeneration.width} × {productionReview.imageGeneration.height}</p>
        <p>{zh ? '本次实际发送的参考图' : 'Reference images in this request'} · {productionReview.imageGeneration.sentReferences}</p>
        {productionReview.imageGeneration.regenerate && <p>{zh ? '本次明确发起新请求，可能产生新费用。' : 'This starts a new provider request that can incur charges.'}</p>}
        {productionReview.imageGeneration.warnings.map(warning => <p key={warning} className="font-medium">{warning}</p>)}
      </div>}
      {productionReview.rights && <div>
        <p>{zh ? '作者声明' : 'Author declaration'} · {productionReview.rights.declaration}</p>
        {productionReview.rights.attribution && <p>{zh ? '署名' : 'Attribution'} · {productionReview.rights.attribution}</p>}
        <p>{zh ? '商用及再分发权利' : 'Commercial and redistribution rights'} · {productionReview.rights.commercialUse} / {productionReview.rights.redistribution}</p>
      </div>}
      {productionReview.draft && <pre className="whitespace-pre-wrap">{productionReview.draft}</pre>}
    </div>}
    {approval.model && <p className="mt-2 break-words text-sm">
      {approval.model.model} · {approval.model.provider} · {approval.model.destination} · {approval.mapMode}
    </p>}
    {approval.shortNovel && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{zh ? SHORT_NOVEL_STAGES[approval.shortNovel.stage] : approval.shortNovel.stage}</p>
      {approval.shortNovel.runId && <p>{zh ? '原任务' : 'Original task'} · #{approval.shortNovel.runId}</p>}
      {approval.shortNovel.chapterKey && <p>{zh ? <SfProjectMessage2 id="/source_f3cf056a6a4cebb1d064ee2d" /> : 'Chapter'} · {approval.shortNovel.chapterKey}</p>}
      {approval.shortNovel.issueKey && <p>{zh ? '审校问题' : 'Review issue'} · {approval.shortNovel.issueKey}</p>}
      {approval.shortNovel.authorInstruction && <p>{approval.shortNovel.authorInstruction}</p>}
      {approval.shortNovel.workbenchInput && <details open>
        <summary>{zh ? '将提交模型的工作台草稿和要求' : 'Workbench draft and instructions for the model'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.workbenchInput}</pre>
      </details>}
      {approval.shortNovel.sourceHash && <p className="break-all">{zh ? '短篇来源校验' : 'Short novel source hash'} <code>{approval.shortNovel.sourceHash}</code></p>}
      {approval.shortNovel.taskAction && <p className="font-medium">{approval.shortNovel.taskAction === 'close'
        ? (zh ? <SfProjectMessage2 id="/source_41b6d51e1441d22ab3abee76" /> : 'Close this task')
        : (zh ? '继续采纳已经确认的内容' : 'Continue adoption of the confirmed content')}</p>}
      {approval.shortNovel.original && <details>
        <summary>{zh ? '原候选' : 'Original candidate'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.original}</pre>
      </details>}
      {approval.shortNovel.workingDraft !== undefined && <details open={!approval.shortNovel.proposed}>
        <summary>{zh ? '工作台已保存的修改' : 'Saved workbench edit'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.workingDraft ?? (zh ? '没有已保存的修改' : 'No saved edit')}</pre>
      </details>}
      {approval.shortNovel.proposed && <details open>
        <summary>{zh ? '确认后采纳的内容' : 'Content to be adopted'}</summary>
        <pre className="whitespace-pre-wrap break-words">{approval.shortNovel.proposed}</pre>
      </details>}
    </div>}
    {approval.shortNovelAuthoring && <div className="mt-2 space-y-2 text-sm">
      <p className="font-medium">{approval.shortNovelAuthoring.action === 'reopen'
        ? (<SfProjectMessage id="/source_d64b97c803a8d33c7990568c" />)
        : approval.shortNovelAuthoring.action === 'decide-issue'
          ? (zh ? '处理审校问题' : 'Decide review issue')
          : (zh ? SHORT_NOVEL_STAGES[approval.shortNovelAuthoring.stage] : approval.shortNovelAuthoring.stage)}</p>
      <p>{approval.shortNovelAuthoring.action === 'read'
        ? (zh ? '确认后向已授权的客户端发送下方表单内容。' : 'Approval shares the form below with the authorized client.')
        : (zh ? '确认后先保存项目快照，再通过短篇工作台保存修改。' : 'Approval saves a workspace snapshot, then applies the change through the short-novel workbench.')}</p>
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words">{approval.shortNovelAuthoring.detail}</pre>
    </div>}
    {approval.worldview && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{[approval.worldview.field, approval.worldview.worldGroupName, approval.worldview.mode].filter(Boolean).join(' · ')}</p>
      {approval.worldview.instruction && <p>{approval.worldview.instruction}</p>}
      {approval.worldview.sourceHash && <p className="break-all">{zh ? '来源校验' : 'Source hash'} <code>{approval.worldview.sourceHash}</code></p>}
      {approval.worldview.authorEdit && <>
        <p>{zh ? '当前字段内容' : 'Current field value'}<br />{approval.worldview.authorEdit.before}</p>
        <p>{zh ? '拟保存的字段内容' : 'Proposed field value'}<br />{approval.worldview.authorEdit.after}</p>
      </>}
      {approval.worldview.draft && <p>{zh ? <SfProjectMessage2 id="/source_711193dea267612f9b62c0de" /> : 'Current candidate'}<br />{approval.worldview.draft}</p>}
      {approval.worldview.revisedDraft && <p>{zh ? '修改后的候选' : 'Revised candidate'}<br />{approval.worldview.revisedDraft}</p>}
    </div>}
    {approval.productBrief && <div className="mt-2 max-h-56 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.productBrief.productType} · {approval.productBrief.source}</p>
      <p className="break-all">{zh ? <SfProjectMessage2 id="/source_da28ec208e6fe32d4d2abd55" /> : 'Frozen source'} <code>{approval.productBrief.releaseHash}</code></p>
      <p>{[approval.productBrief.authorName, approval.productBrief.license, approval.productBrief.attribution].filter(Boolean).join(' · ')}</p>
      {approval.productBrief.contentWarnings?.length ? <p>{approval.productBrief.contentWarnings.join('；')}</p> : null}
      {approval.productBrief.previewHash && <p className="break-all">{zh ? 'Brief 校验' : 'Brief hash'} <code>{approval.productBrief.previewHash}</code></p>}
      {approval.productBrief.brief && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(approval.productBrief.brief, null, 2)}</pre>}
    </div>}
    {approval.productStart && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.name === 'storyforge_product_production_run'
        ? (zh ? '确认后会执行当前 Build，直到原生调度器停止或需要作者处理。模型及媒资服务可能收费。'
          : 'Confirmation runs this Build until the native scheduler stops or needs author input. Model and media services may incur charges.')
        : (zh ? '确认后会生成正式 Build，并允许产品制作使用所列预算。模型及媒资服务可能收费。'
          : 'Confirmation creates the production Build and permits the stated production budget. Model and media services may incur charges.')}</p>
      <p className="break-all">Brief · <code>{approval.productStart.briefHash}</code></p>
      <p className="break-all">{zh ? '来源计划' : 'Source plan'} · <code>{approval.productStart.sourcePlanHash}</code></p>
      {approval.productStart.revisionBaseHash && <p>{zh ? 'AVG 作者修订 · 无模型或媒资调用 · 原版本' : 'AVG author revision · No model or media requests · Original package'}
        {' · '}<code>{approval.productStart.revisionBaseHash}</code></p>}
      {approval.productStart.avgBuild && <p>Build #{approval.productStart.avgBuild.buildId} · {zh ? <SfProjectMessage2 id="/source_71fa2ce89be16bee46b03e88" /> : 'Revision'} {approval.productStart.avgBuild.expectedBuildRevision}
        {' · '}<code>{approval.productStart.avgBuild.planHash}</code></p>}
      {approval.productStart.publicProviders?.image && <p>{approval.productStart.publicProviders.image.model} · {approval.productStart.publicProviders.image.destination}</p>}
      {approval.productStart.publicProviders?.voice && <p>{approval.productStart.publicProviders.voice.model} · {approval.productStart.publicProviders.voice.destination}</p>}
      {approval.productStart.publicProviders?.music && <p>{approval.productStart.publicProviders.music.model} · {approval.productStart.publicProviders.music.destination}</p>}
      {approval.productStart.publicProviders?.relay && <p>{zh ? '媒资中继' : 'Media relay'} · {approval.productStart.publicProviders.relay}</p>}
      {approval.productStart.budget && <pre className="whitespace-pre-wrap break-words">{JSON.stringify(approval.productStart.budget, null, 2)}</pre>}
    </div>}
    {approval.productPublish && <div className="mt-2 space-y-1 break-words text-sm">
      <p>Build #{approval.productPublish.buildNumber} · v{approval.productPublish.releaseVersion}</p>
      {approval.productPublish.label && <p>{approval.productPublish.label}</p>}
      <p className="break-all">{zh ? <SfProjectMessage2 id="/source_1cfcdaa84bee0b58608dd919" /> : 'Runtime package'} · <code>{approval.productPublish.packageHash}</code></p>
      <p className="break-all">{zh ? '发布确认' : 'Release intent'} · <code>{approval.productPublish.adoptionIntentHash}</code></p>
    </div>}
    <ProductRuntimeApproval review={approval.productRuntime} zh={zh} />
    {approval.ttrpgSave && <div className="mt-2 space-y-1 break-words text-sm">
      <p>{approval.ttrpgSave.title} · #{approval.ttrpgSave.sequence}</p>
      {approval.ttrpgSave.source && <p>{zh ? '源检查点' : 'Source checkpoint'} · {approval.ttrpgSave.source}</p>}
      <p>{approval.ttrpgSave.name}</p>
      {approval.ttrpgSave.action === 'fork' && <p>{zh ? '新分支将重新确认开局约定和席位授权。' : 'The new branch requires fresh agreement and seat consent.'}</p>}
    </div>}
    {approval.openWorldCreator && <div className="mt-2 max-h-72 space-y-1 overflow-auto whitespace-pre-wrap break-words text-sm">
      <p>{approval.openWorldCreator.label}{approval.openWorldCreator.worldName && ` · ${approval.openWorldCreator.worldName}`}</p>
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
      {approval.openWorldCreator.evidence && <p className="break-all">{approval.openWorldCreator.evidence.kind} · <code>{approval.openWorldCreator.evidence.hash}</code></p>}
      {approval.openWorldCreator.editProposal && <>
        <p className="break-all">{approval.openWorldCreator.editProposal.target.entityIdentity} · {approval.openWorldCreator.editProposal.baseDraftHash}</p>
        {approval.openWorldCreator.editProposal.fields && <CreatorEditFields fields={approval.openWorldCreator.editProposal.fields} zh={zh} />}
        {approval.openWorldCreator.editProposal.edit.mode === 'agent' && <p className="whitespace-pre-wrap break-words">
          {approval.openWorldCreator.editProposal.edit.authorInstruction}</p>}
      </>}
      {approval.openWorldCreator.run && <pre className="whitespace-pre-wrap">{JSON.stringify(approval.openWorldCreator.run, null, 2)}</pre>}
      {approval.openWorldCreator.plan && <div className="space-y-1">
        <p>{approval.openWorldCreator.plan.rightsBasis} · {approval.openWorldCreator.plan.rightsNote}</p>
        <p>{zh ? '正式计划任务数' : 'Tasks in the frozen plan'} · {approval.openWorldCreator.plan.taskCount}</p>
        <p className="break-all">{zh ? '来源方案' : 'Source plan'} · <code>{approval.openWorldCreator.plan.sourcePlanHash}</code></p>
        <p className="break-all">{zh ? '制作计划' : 'Production plan'} · <code>{approval.openWorldCreator.plan.planHash}</code></p>
      </div>}
    </div>}
    {creatorResume && <div className="mt-2 max-h-72 space-y-2 overflow-auto break-words text-sm">
      <p>{creatorResume.action === 'revise' ? (zh ? '保存完整任务修订并恢复制作' : 'Save the complete task revision and resume production')
        : creatorResume.action === 'continue-revision' ? (zh ? '恢复原已授权的修订' : 'Continue the originally authorized revision')
          : (zh ? '恢复暂停的制作' : 'Resume paused production')}</p>
      <ProductResumeReview review={creatorResume} zh={zh} restored={creatorResume.revision ? 'building' : undefined} />
      {creatorResume.revision && <div className="space-y-1">
        <p>{creatorResume.revision.taskKey} · {creatorResume.revision.note}</p>
        <ul>{creatorResume.revision.expectedArtifacts.map(item => <li className="break-all" key={item.artifactKey}><SfProjectMessage id="/source_4b52757a242e057ede2abb64" params={{p0: (item.artifactKey), p1: (item.version), p2: (<code>{item.contentHash}</code>)}} /></li>)}</ul>
        <pre className="whitespace-pre-wrap break-words">{creatorResume.revision.authorDraftJson}</pre>
      </div>}
    </div>}
    {approval.openWorldCreator?.confirmBrief && <fieldset className="mt-2 space-y-1 text-sm">
      <legend>{zh ? '确认简报' : 'Review the Brief'}</legend>
      {([
        ['sourceIdentityReviewed', zh ? '我确认当前来源身份与 Hash' : 'I verified the source identity and hash'],
        ['productBoundaryReviewed', zh ? '我理解首版的演绎边界与主线保护' : 'I reviewed the creative boundaries and mainline protections'],
        ['unresolvedItemsClosed', zh ? '我确认未决问题已经清空或转为接受的假设' : 'I resolved open questions or accepted them as assumptions'],
        ['directPublishWorkflowReviewed', zh ? '我理解质量门通过后的发布与新版本修复流程' : 'I reviewed the gated publication and revision workflow'],
      ] as const).map(([key, label]) => <label key={key} className="flex items-start gap-2">
        <input type="checkbox" checked={creatorAcknowledgements[key]}
          onChange={event => setCreatorAcknowledgements({ ...creatorAcknowledgements, [key]: event.currentTarget.checked })} />
        <span>{label}</span>
      </label>)}
    </fieldset>}
  </>
}
