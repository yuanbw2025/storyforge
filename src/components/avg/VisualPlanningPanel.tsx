import { getProjectCopy as getSfPendingCopy } from "../../i18n/project-copy-browser"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback, useEffect, useState } from 'react'
import type { ProductBuildArtifactRecordV1, WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import { parseProductProductionPlanV3 } from '../../lib/product-production/plan'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { confirmAvgWorkspaceInputV1, restartAvgVisualPlanningFromDraftV4,restartAvgVisualPlanningFromDraftV5 } from '../../lib/avg/assembly-service'
import { avgVisualPlanningExecutionReadyV5 } from '../../lib/avg/visual-planning-brief-v5'
import { avgVisualPlanningExecutionReadyV4 } from '../../lib/avg/visual-planning-brief'
import { stageAvgVisualPlanningAuthorInputV4, refuseAvgVisualPlanningBatchV4,stageAvgVisualPlanningAuthorInputV5,refuseAvgVisualPlanningBatchV5,type AvgVisualPlanningDraftV5,type AvgVisualPlanningDraftV4 } from '../../lib/avg/visual-planning-workspace'
import type { AvgVisualBibleV1, AvgMediaBriefV1 } from '../../lib/avg/visual-planning-contract'
import VisualPlanningScopeForm from './VisualPlanningScopeForm'
import VisualProposalReusePanel from './VisualProposalReusePanel'
import VisualProposalReusePanelV5 from './VisualProposalReusePanelV5'
import VisualImageRoutePanel from './VisualImageRoutePanel'

type View = Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Semantic = AvgVisualBibleV1 | AvgMediaBriefV1
const list = (text: string) => text.split('\n').map(s => s.trim()).filter(Boolean)

function proposalProducerSettled(view:View,proposal:ProductBuildArtifactRecordV1):boolean{
  const details=view.details,build=details?.build,brief=details?.executionBrief
  if(!build?.id||!brief)return false
  try{
    const task=parseProductProductionPlanV3(build.planJson,brief,build.briefHash).tasks.find(row=>row.outputArtifactKeys.includes(proposal.artifactKey))
    if(!task)return false
    const entry=(JSON.parse(build.budgetLedgerJson) as {tasks?:Record<string,{status?:unknown;runId?:unknown;terminalReceiptHash?:unknown;errorCode?:unknown}>}).tasks?.[task.taskKey]
    return entry?.status==='settled'&&entry.runId===proposal.producerRunId
      &&entry.terminalReceiptHash===proposal.producerReceiptHash&&entry.errorCode===null
  }catch{return false}
}

function ProposalCard({scope,view,proposal,workspace,disabled,declaration,onAction,onReload,onNotice,onPending,onContinue,continueDisabled}: {
  scope:WorkspaceScope;view:View;proposal:ProductBuildArtifactRecordV1;workspace:AvgAuthorWorkspaceV1;disabled:boolean;declaration:string;
  onAction:(task:()=>Promise<void>)=>Promise<void>;onReload:()=>Promise<void>;onNotice:(text:SfNoticeMessage)=>void;onPending:(key:string,value:boolean)=>void
  onContinue:()=>Promise<void>;continueDisabled:boolean
}) {
  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const original = JSON.parse(proposal.payloadJson) as {targetArtifactKey:string;payload:Semantic;modelPayload?:Semantic}
  const modelPayload=original.modelPayload??original.payload
  const [value,setValue]=useState<Semantic>(()=>{
    const saved=view.artifacts.filter(a=>a.artifactKey===original.targetArtifactKey&&['accepted','pending'].includes(a.status)).sort((a,b)=>b.version-a.version)[0]
    return saved?JSON.parse(saved.payloadJson):structuredClone(original.payload)
  }),[changed,setChanged]=useState(false)
  const [reviewed,setReviewed]=useState(false),[reason,setReason]=useState('')
  const build=view.details!.build!,productionId=view.details!.production.id!,key=original.targetArtifactKey
  const accepted=view.artifacts.find(a=>a.artifactKey===key&&a.status==='accepted')
  const producerSettled=proposalProducerSettled(view,proposal)
  const pending=view.artifacts.filter(a=>a.artifactKey===key&&a.status==='pending'&&a.version>(accepted?.version??0)).sort((a,b)=>b.version-a.version)[0]
  const candidateHash=pending?String(JSON.parse(pending.metadataJson).candidateHash??''):''
  const canEdit=build.status==='building'&&view.details!.production.status==='producing'&&!accepted&&producerSettled
  const subjectName=(key:string)=>workspace.systemPlan.scenes.find(s=>s.key===key)?.title??workspace.systemPlan.characters.find(c=>c.key===key)?.displayName??(workspace.systemPlan.version===2?workspace.systemPlan.inventory.items.find(i=>i.key===key)?.name:undefined)??key
  const label=value.schema==='storyforge.avg.visual-bible'?getSfPendingCopy().text("/source_538f7bfa05cf8a405aa6c7bb"):`${{environment:getSfPendingCopy().text("/source_6c5970f847786b5d0a2de16f"),character:getSfPendingCopy().text("/source_2a5bb66e955c09f30b0f097a"),prop:getSfPendingCopy().text("/source_b82fd0598ed5b56fd4a6eb75")}[value.subjectKind]}：${subjectName(value.subjectKey)}`
  useEffect(()=>{setReviewed(false)},[candidateHash])
  useEffect(()=>{onPending(key,changed||!!reason.trim());return()=>onPending(key,false)},[changed,reason,key,onPending])
  const change=(update:(next:Semantic)=>void)=>{const next=structuredClone(value);update(next);setValue(next);setChanged(true);setReviewed(false)}
  const selection={scope,productionId,expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision,artifactKey:key,
    proposal:{artifactKey:proposal.artifactKey,version:proposal.version,contentHash:proposal.contentHash}}
  return <article className="avg-input-card" aria-label={sfProjectCopy3.text("/source_5b1b2f8330ba53a96c76ece9", {p0: (`${(label)}`)})}><h5>{label}</h5>
    <p><SfProjectMessage id="/source_3e25c7b09452ec5067050845" params={{p0: (accepted?getSfHelperCopy().text("/source_77bf567293f9e21423815ec7"):pending?getSfHelperCopy().text("/source_b69427a5de64bb4516c3da14"):original.modelPayload?getSfHelperCopy().text("/source_13bb6bd8d6218fc4e35ab59c"):getSfHelperCopy().text("/source_7e0a3becd124018c152be871"))}} /></p>
    {!accepted&&!producerSettled&&<div role="status"><p><SfProjectMessage id="/source_fc69e3c54885d3e098fcac08" /></p>
      <button className="lf-action" disabled={continueDisabled} onClick={()=>void onContinue()}><SfProjectMessage id="/source_df5b115ce92c77d802f7f52d" /></button></div>}
    {original.modelPayload&&<p><SfProjectMessage id="/source_59f72d17f589165cd738c624" params={{p0: (accepted?getSfHelperCopy().text("/source_0b91f904a530abe1ac441237"):getSfHelperCopy().text("/source_e40923fe0071c889f9110ca6"))}} /></p>}
    <details><summary><SfProjectMessage id="/source_42d7aa4ceeca311216b5d299" /></summary>{modelPayload.schema==='storyforge.avg.visual-bible'?<><p>{Object.values(modelPayload.style).map(v=>Array.isArray(v)?v.join('、'):v).join('；')}</p>{modelPayload.subjects.map(s=><p key={s.subjectKey}><SfProjectMessage id="/source_164dc69246f52f073c67257c" params={{p0: (s.identityInvariants.join('；')), p1: (s.allowedChanges.join('；')), p2: (s.forbiddenDepictions.join('；'))}} /></p>)}</>:<><p>{modelPayload.designIntent}</p>{modelPayload.outputs.map(o=><p key={o.requirementKey}><SfProjectMessage id="/source_4337fbd4e2d24aed1f75defa" params={{p0: (o.prompt), p1: (o.invariants.join('；')), p2: ([o.negativePrompt,...o.forbiddenDepictions].filter(Boolean).join('；'))}} /></p>)}</>}</details>
    <fieldset className="avg-form" disabled={disabled||!canEdit}>
      {value.schema==='storyforge.avg.visual-bible'?<>
        {(['medium','rendering','lighting','composition'] as const).map((field,i)=><label key={field}>{[getSfHelperCopy().text("/source_abe1932c891aa3c2153605b7"),getSfHelperCopy().text("/source_ee44ca687c0c4e1c72657ae3"),getSfHelperCopy().text("/source_a0e25a5c1fb9cabf860e0e24"),getSfHelperCopy().text("/source_b0e2cc9d8d6dda7105dea69f")][i]}<textarea aria-label={[getSfHelperCopy().text("/source_abe1932c891aa3c2153605b7"),getSfHelperCopy().text("/source_ee44ca687c0c4e1c72657ae3"),getSfHelperCopy().text("/source_a0e25a5c1fb9cabf860e0e24"),getSfHelperCopy().text("/source_b0e2cc9d8d6dda7105dea69f")][i]} value={value.style[field]} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.visual-bible')p.style[field]=e.target.value})}/></label>)}
        <label><SfProjectMessage id="/source_95fced0a4825f91b1acf585b" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_29a114ef61a0494508f49172")} value={value.style.palette.join('\n')} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.visual-bible')p.style.palette=list(e.target.value)})}/>)}} /></label>
        {value.subjects.map((subject,i)=><fieldset key={subject.subjectKey}><legend><SfProjectMessage id="/source_6c0638425e8220b56b19a37c" params={{p0: (subjectName(subject.subjectKey))}} /></legend>
          {(['identityInvariants','allowedChanges','forbiddenDepictions'] as const).map((field,j)=><label key={field}><SfProjectMessage id="/source_c0d674a13bcd9ff2d9670209" params={{p0: ([getSfHelperCopy().text("/source_bb7c68135f2b1457c92163d4"),getSfHelperCopy().text("/source_aee885bba0fdef094d209acc"),getSfHelperCopy().text("/source_0793d1ce6de5423dc3a9d62b")][j]), p1: (<textarea aria-label={sfProjectCopy3.text("/source_7a35263cdcef10d466579544", {p0: (`${([getSfPendingCopy().text("/source_bb7c68135f2b1457c92163d4"),getSfPendingCopy().text("/source_aee885bba0fdef094d209acc"),getSfPendingCopy().text("/source_0793d1ce6de5423dc3a9d62b")][j])}`)})} value={subject[field].join('\n')} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.visual-bible')p.subjects[i][field]=list(e.target.value)})}/>)}} /></label>)}
        </fieldset>)}
      </>:<>
        <label><SfProjectMessage id="/source_aa1e5377e9c1d06d70dcbb25" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_0b29782d0570060faadabc26")} value={value.designIntent} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.media-brief')p.designIntent=e.target.value})}/>)}} /></label>
        {value.outputs.map((output,i)=>{const template=view.details!.executionBrief!.avgVisualPlanning!.scope.templates.find(t=>t.parameters.requirementKey===output.requirementKey)!;return <fieldset key={output.requirementKey}><legend>{template.parameters.name}</legend>
          <label><SfProjectMessage id="/source_a9d0098f086968f706efb21a" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_8c16c5212f31cfdb515096a2")} value={output.prompt} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.media-brief')p.outputs[i].prompt=e.target.value})}/>)}} /></label>
          <label><SfProjectMessage id="/source_07e23347f61d36f4865de60e" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_7085854dfbec9ac4065c92bf")} value={output.negativePrompt} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.media-brief')p.outputs[i].negativePrompt=e.target.value})}/>)}} /></label>
          {(['invariants','forbiddenDepictions'] as const).map((field,j)=><label key={field}><SfProjectMessage id="/source_c0d674a13bcd9ff2d9670209" params={{p0: ([getSfHelperCopy().text("/source_67edd363fc7a5a7ad5273946"),getSfHelperCopy().text("/source_2539d5b08d4ae97aeb237f9d")][j]), p1: (<textarea aria-label={sfProjectCopy3.text("/source_7a35263cdcef10d466579544", {p0: (`${([getSfPendingCopy().text("/source_67edd363fc7a5a7ad5273946"),getSfPendingCopy().text("/source_2539d5b08d4ae97aeb237f9d")][j])}`)})} value={output[field].join('\n')} onChange={e=>change(p=>{if(p.schema==='storyforge.avg.media-brief')p.outputs[i][field]=list(e.target.value)})}/>)}} /></label>)}
          <p><SfProjectMessage id="/source_7f8d51fd88bb53b7acc1fb39" /></p>
        </fieldset>})}
      </>}
      <button className="lf-action" disabled={!declaration.trim()} onClick={()=>void onAction(async()=>{await (view.details!.executionBrief!.avgVisualPlanning!.version===5?stageAvgVisualPlanningAuthorInputV5:stageAvgVisualPlanningAuthorInputV4)({...selection,payload:value,declaration});setChanged(false);await onReload();onNotice(new SfProjectCopyText("/source_ab9391acc35cc482344d4ce2", '方案已保存为待确认版本；尚未采用或发送图片请求。'))})}><SfProjectMessage id="/source_f09c72033b6671d53663c99e" params={{p0: (label)}} /></button>
      {pending&&<><label><SfProjectMessage id="/source_61941bea4f86376de9d280ed" params={{p0: (<input type="checkbox" checked={reviewed} onChange={e=>setReviewed(e.target.checked)}/>)}} /></label><button className="lf-action" disabled={changed||!reviewed} onClick={()=>void onAction(async()=>{await confirmAvgWorkspaceInputV1({scope,productionId,artifactKey:key,candidateVersion:pending.version,candidateHash});setReason('');await onReload();onNotice(new SfProjectCopyText("/source_abc26ecb93eeeb773db776bf", '该准确方案已采用；下一步仍需明确执行。'))})}><SfProjectMessage id="/source_b7fb659004937f96d4b69ddc" params={{p0: (label)}} /></button></>}
      <label><SfProjectMessage id="/source_eaa3f281fd997aeb5082eeeb" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_34314dc5fbcd80fd60308a40")} value={reason} onChange={e=>setReason(e.target.value)}/>)}} /></label><button className="lf-action" disabled={!reason.trim()} onClick={()=>void onAction(async()=>{await (view.details!.executionBrief!.avgVisualPlanning!.version===5?refuseAvgVisualPlanningBatchV5:refuseAvgVisualPlanningBatchV4)({...selection,reason});setChanged(false);setReason('');await onReload();onNotice(new SfProjectCopyText("/source_69e52f7d1111a373fab22d86", '已记录退回依据并停止本批；原方案、账单和图片均保留，不会自动重发。'))})}><SfProjectMessage id="/source_9d34ad5a1ade3df7e302c9e6" /></button>
    </fieldset>
    {changed&&<button className="lf-action" disabled={disabled} onClick={()=>{setValue(structuredClone(original.payload));setChanged(false)}}><SfProjectMessage id="/source_6104106ea39306aca2f8d528" /></button>}
    {!!reason.trim()&&<button className="lf-action" disabled={disabled} onClick={()=>setReason('')}><SfProjectMessage id="/source_b5bc582fabc11883d1f477f3" /></button>}
  </article>
}

export default function VisualPlanningPanel({scope,view,workspace,disabled,visible,activeBuild,sourcesReady,declaration,generating,onAction,onPrepare,onGenerate,onCancel,onReload,onNotice,onPending}: {
  scope:WorkspaceScope;view:View;workspace:AvgAuthorWorkspaceV1;disabled:boolean;visible:boolean;activeBuild:boolean;sourcesReady:boolean;declaration:string;generating:boolean;
  onAction:(task:()=>Promise<void>)=>Promise<void>;onPrepare:(value:AvgVisualPlanningDraftV4|AvgVisualPlanningDraftV5)=>Promise<void>;onGenerate:()=>Promise<void>;onCancel:()=>void;
  onReload:()=>Promise<void>;onNotice:(text:SfNoticeMessage)=>void;onPending:(pending:boolean)=>void
}) {
  const sfProjectCopy2 = useSfProjectCopy()

  const brief=view.details?.brief?parseProductProductionBriefV3(view.details.brief.briefJson):null
  const planning=brief?.avgVisualPlanning,prepared=planning?.scope
  const version=planning?.version??5
  const [edited,setEdited]=useState(false),[cardsPending,setCardsPending]=useState<Record<string,boolean>>({}),[editPrepared,setEditPrepared]=useState(false),[reusePending,setReusePending]=useState(false),[routePending,setRoutePending]=useState(false)
  const pendingCards=Object.values(cardsPending).some(Boolean)
  const enabled=version===5?avgVisualPlanningExecutionReadyV5():avgVisualPlanningExecutionReadyV4()
  const build=view.details?.build,closed=!!build&&!['authorized','building','integrating'].includes(build.status)
  const failed=!!build&&['failed','recovery-required'].includes(build.status)
  const recordedUsage=view.visualRecordedUsage??view.visualProgress?.budget.usage
  const pendingVersion=!!build&&!!view.details?.brief&&view.details.brief.revision!==build.briefRevision&&view.details.production.status==='brief-ready'
  const canDeclareScope=!build?.previewHash||!view.details?.executionBrief?.avgVisualPlanning
  const needsPreviewRevision=!!build?.previewHash&&workspace.basePreviewHash!==build.previewHash
  const proposals=view.artifacts.filter(a=>a.artifactKey.startsWith('avg.proposal.')&&a.status==='accepted')
  const available=!workspace.mediaBatch&&!workspace.voiceProduction&&!workspace.imageProcessing&&!workspace.presentation.stage.assets.some(a=>!a.mimeType.startsWith('image/'))
  useEffect(()=>{onPending(edited||pendingCards||reusePending||routePending);return()=>onPending(false)},[edited,pendingCards,reusePending,routePending,onPending])
  const cardPending=useCallback((key:string,value:boolean)=>setCardsPending(old=>old[key]===value?old:{...old,[key]:value}),[])
  if(!enabled&&!planning)return null
  return <section className="lf-paper" aria-label={sfProjectCopy2.text("/source_35f1d00385032fdbda6c6a2b")}><h4><SfProjectMessage id="/source_cd2e621c3e83b532d1bc54ee" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h4>
    <p><SfProjectMessage id="/source_0e254dc9e5b3c2b1bc484cdd" /></p>
    {!planning&&<p><SfProjectMessage id="/source_e279cb9eac73ddab63ec4902" /></p>}
    {!available&&!planning&&<p><SfProjectMessage id="/source_924deca516905cebca7f5668" /></p>}
    {enabled&&available&&!activeBuild&&canDeclareScope&&needsPreviewRevision&&<p><SfProjectMessage id="/source_8e6395e96a0b58406e08f6ee" /></p>}
    {enabled&&available&&!activeBuild&&canDeclareScope&&(!prepared||editPrepared)&&<VisualPlanningScopeForm
      version={version} key={view.details?.brief?.briefHash??`new.${version}`} {...{scope,workspace,view,prepared,visible,onAction}} disabled={disabled||pendingCards||needsPreviewRevision}
      onPending={setEdited} onCancel={()=>setEditPrepared(false)} onPrepare={async value=>{await onPrepare(value);setEdited(false);setEditPrepared(false)}}/>}
    {prepared&&<><p><SfProjectMessage id="/source_650a1a13914bdb469e0414a2" params={{p0: (prepared.templates.map(t=>t.parameters.name).join('、')), p1: (prepared.referenceCatalog.length)}} /></p>
      <p><SfProjectMessage id="/source_dadb4f08dd03eb272315ca70" params={{p0: (pendingVersion?getSfHelperCopy().text("/source_32a9879b93670ef418b06aa1"):getSfHelperCopy().text("/source_e709351067cca17d25750225")), p1: (brief!.productionBudget.maximumModelCalls), p2: (brief!.productionBudget.maximumMediaCalls), p3: (recordedUsage?getSfHelperCopy().text("/source_677b161009202f55c414e9d3",{p0:(`${(pendingVersion?getSfHelperCopy().text("/source_496aa1083f8a61c23133609c"):getSfHelperCopy().text("/source_5ebeeb543bc60d3cacf5bb84"))}`),p1:(`${(recordedUsage.modelCalls)}`),p2:(`${(recordedUsage.mediaCalls)}`),p3:(`${(recordedUsage.costUsd===null?getSfHelperCopy().text("/source_f1632d9b47563ba85c183880"):` $${recordedUsage.costUsd}`)}`)}):getSfHelperCopy().text("/source_6efa92b747e74afbbccc82c0"))}} /></p>
      {pendingVersion&&<p role="status"><SfProjectMessage id="/source_122c0c8ddac45db09944f33d" params={{p0: (view.details!.brief!.revision)}} /></p>}
      {pendingVersion&&planning?.version===4&&<VisualProposalReusePanel {...{scope,view,workspace,onAction,onReload,onNotice}} disabled={!enabled||disabled||edited} onPending={setReusePending}/>}
      {pendingVersion&&planning?.version===5&&<VisualProposalReusePanelV5 {...{scope,view,workspace,onAction,onReload,onNotice}} disabled={!enabled||disabled||edited} onPending={setReusePending}/>}
      {planning&&!activeBuild&&(!build||pendingVersion)&&<VisualImageRoutePanel {...{scope,view,onAction,onReload,onNotice}} disabled={!enabled||disabled||edited||reusePending} onPending={setRoutePending}/>}
      {!activeBuild&&(!build||pendingVersion)&&!edited&&<button className="lf-action" disabled={!enabled||disabled} onClick={()=>setEditPrepared(true)}><SfProjectMessage id="/source_69534723b8063b41448b33a8" /></button>}
      {build&&<><p><SfProjectMessage id="/source_b6c16bf587dba61ed9cd8045" /></p>
        {!sourcesReady&&!closed&&<p><SfProjectMessage id="/source_82543f13725e5560cc3e3480" /></p>}
        {!closed&&<button className="lf-action lf-action-primary" disabled={!enabled||disabled||edited||pendingCards||!sourcesReady||!declaration.trim()} onClick={()=>void onGenerate()}><SfProjectMessage id="/source_94d12a0f8e3df5e23f96fbbd" /></button>}
        {generating&&<button className="lf-action" onClick={onCancel}><SfProjectMessage id="/source_4b9c0cf9731310f9f951dfa5" /></button>}
        {proposals.map(proposal=><ProposalCard key={`${build.id}:${proposal.artifactKey}:${proposal.contentHash}`} {...{scope,view,proposal,workspace,declaration,onAction,onReload,onNotice,onPending:cardPending,
          onContinue:onGenerate,continueDisabled:!enabled||disabled||edited||pendingCards||!sourcesReady||!declaration.trim()||generating||closed}} disabled={!enabled||disabled||edited||closed}/>)}
        {closed&&<p role={failed&&!pendingVersion?'alert':undefined}>{pendingVersion?<SfProjectMessage2 id="/source_b07c52ee4180bead0dd2cf26" />:failed?<SfProjectMessage2 id="/source_b28ed14b0a563a67e7bfb201" />:<SfProjectMessage2 id="/source_3ab44a9c3059ffb6522290f4" />}{build.previewHash&&<SfProjectMessage2 id="/source_68eda02cde76838eb185db87" />}</p>}
        {enabled&&!pendingVersion&&!build.previewHash&&['cancelled','failed','recovery-required'].includes(build.status)&&<>
          <p><SfProjectMessage id="/source_2c4c49b4e6569420addd5caa" /></p>
          <button className="lf-action" disabled={disabled||edited||pendingCards||generating} onClick={()=>void onAction(async()=>{
            await (version===5?restartAvgVisualPlanningFromDraftV5:restartAvgVisualPlanningFromDraftV4)({scope,productionId:view.details!.production.id!,expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision,expectedDraftRevision:view.draft.revision})
            await onReload();onNotice(new SfProjectCopyText("/source_c76923490215d69c4e12d0bc", '新版本方案已准备，未发送请求；请到制作页核对并明确开始。'))
          })}><SfProjectMessage id="/source_fb694e79e3f8412f2da46c9e" /></button>
        </>}
      </>}
    </>}
  </section>
}
