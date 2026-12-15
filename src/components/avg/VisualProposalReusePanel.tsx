import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { AvgVisualBibleV1, AvgMediaBriefV1 } from '../../lib/avg/visual-planning-contract'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import { prepareAvgVisualProposalReuseV4, readAvgVisualReuseOptionsV4, type AvgVisualReuseSelectionV4 } from '../../lib/avg/visual-planning-reuse-workspace'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
const selectionKey=(items:AvgVisualReuseSelectionV4[])=>JSON.stringify([...items].sort((a,b)=>a.artifact.artifactKey.localeCompare(b.artifact.artifactKey)))


function DesignPreview({value,subjectName,outputName}:{value:unknown;subjectName:(key:string)=>string;outputName:(key:string)=>string}){
  // Display only. All source schemas and exact payloads were verified by the
  // reader; this view grants no candidate/adoption authority.
  const p=value as AvgVisualBibleV1|AvgMediaBriefV1
  return p.schema==='storyforge.avg.visual-bible'?<>
    <p><SfProjectMessage id="/source_d9897d70f46a33dbc8cbe088" params={{p0: (p.style.medium), p1: (p.style.rendering), p2: (p.style.palette.join('、'))}} /></p>
    <p><SfProjectMessage id="/source_6bcbb200b2ff709f44870608" params={{p0: (p.style.lighting), p1: (p.style.composition)}} /></p>
    {p.subjects.map(s=><p key={s.subjectKey}><SfProjectMessage id="/source_9b887af035478e73a071cc1a" params={{p0: (subjectName(s.subjectKey)), p1: (s.identityInvariants.join('；')), p2: (s.allowedChanges.join('；')), p3: (s.forbiddenDepictions.join('；'))}} /></p>)}
  </>:<><p>{p.designIntent}</p>{p.outputs.map(o=><p key={o.requirementKey}><SfProjectMessage id="/source_786f1178f2d38499d635ce36" params={{p0: (outputName(o.requirementKey)), p1: (o.prompt), p2: (o.invariants.join('；')), p3: ([o.negativePrompt,...o.forbiddenDepictions].filter(Boolean).join('；')), p4: (o.referenceKeys.length)}} /></p>)}</>
}

export default function VisualProposalReusePanel({scope,view,workspace,disabled,onAction,onReload,onNotice,onPending}:{
  scope:WorkspaceScope;view:View;workspace:AvgAuthorWorkspaceV1;disabled:boolean;onAction:(task:()=>Promise<void>)=>Promise<void>;
  onReload:()=>Promise<void>;onNotice:(message:SfNoticeMessage)=>void;onPending:(pending:boolean)=>void
}){
 const sfDisplayCopy=useSfDisplayCopy()
const statusLabel:Record<string,string>={cancelled:sfDisplayCopy.text("/source_66b0fa12f6f0bcb22abe382d"),failed:sfDisplayCopy.text('/source_f6d42bb982b81577676a7092'), 'recovery-required':sfDisplayCopy.text("/source_6784a00991bf71cab7132f6e"),paused:sfDisplayCopy.text('/source_403697b177162c200116c36c'),
  'preview-ready':sfDisplayCopy.text("/source_f4a5399c61b5b7295af43cdf"),'release-ready':sfDisplayCopy.text("/source_44e09340202d8fdcabc8932e"),released:sfDisplayCopy.text("/source_c8062b50346684c9768cd532")}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const details=view.details!,brief=parseProductProductionBriefV3(details.brief!.briefJson),build=details.build!
  const saved=(brief.avgVisualPlanning?.proposalReuse??[]).map(r=>({buildNumber:r.buildNumber,buildRevision:r.buildRevision,artifact:r.artifact}))
  const savedKey=selectionKey(saved)
  const [choices,setChoices]=useState<AvgVisualReuseSelectionV4[]>(saved)
  const [sourceNumber,setSourceNumber]=useState(String(build.buildNumber))
  const [read,setRead]=useState<Awaited<ReturnType<typeof readAvgVisualReuseOptionsV4>>|null>(null)
  const changed=selectionKey(choices)!==savedKey
  useEffect(()=>{setChoices(JSON.parse(savedKey))},[savedKey])
  useEffect(()=>{onPending(changed);return()=>onPending(false)},[changed,onPending])
  const histories=details.buildHistory.filter(b=>['cancelled','failed','recovery-required','paused','preview-ready','release-ready','released'].includes(b.status))
  const selected=histories.find(b=>String(b.buildNumber)===sourceNumber)
  const subjectName=(key:string)=>workspace.systemPlan.scenes.find(s=>s.key===key)?.title??workspace.systemPlan.characters.find(c=>c.key===key)?.displayName
    ??(workspace.systemPlan.version===2?workspace.systemPlan.inventory.items.find(i=>i.key===key)?.name:undefined)??getSfNativeCaptionCopy().text("/source_7ac17c9261d01ec1fd7737a2")
  const outputName=(key:string)=>brief.avgVisualPlanning!.scope.templates.find(t=>t.parameters.requirementKey===key)?.parameters.name??getSfNativeCaptionCopy().text("/source_2e58f01514f67f121a8cdcde")
  const label=(key:string)=>{
    if(key==='avg.media.visual-bible')return getSfNativeCaptionCopy().text("/source_538f7bfa05cf8a405aa6c7bb")
    for(const [kind,title] of [['environment',getSfNativeCaptionCopy().text("/source_6c5970f847786b5d0a2de16f")],['character',getSfNativeCaptionCopy().text("/source_2a5bb66e955c09f30b0f097a")],['prop',getSfNativeCaptionCopy().text("/source_b82fd0598ed5b56fd4a6eb75")]]){
      const prefix=`avg.media.${kind}-brief.`
      if(key.startsWith(prefix))return `${title}：${subjectName(key.slice(prefix.length))}`
    }
    return getSfNativeCaptionCopy().text("/source_3f23971d5ab6b94e034c6d93")
  }
  return <section className="avg-input-card" aria-label={sfProjectCopy.text("/source_5c350a43dbdf49d1f2e67e7b")}><h5><SfProjectMessage id="/source_72d7e35d4d146c8262a458c8" /></h5>
    <p><SfProjectMessage id="/source_c373c1d38ef2c7b56bdb3689" /></p>
    <label><SfProjectMessage id="/source_4cc9e59d61bf1488985ff55d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_122d045149e30f6217542ea1")} value={sourceNumber} disabled={disabled} onChange={e=>{setSourceNumber(e.target.value);setRead(null)}}>
      {histories.map(b=><option key={b.buildNumber} value={b.buildNumber}><SfProjectMessage id="/source_0ba88e76626b7d929e358213" params={{p0: (b.buildNumber), p1: (statusLabel[b.status])}} /></option>)}
    </select>)}} /></label>
    <button className="lf-action" disabled={disabled||!selected} onClick={()=>void onAction(async()=>{
      setRead(await readAvgVisualReuseOptionsV4({scope,productionId:details.production.id!,buildNumber:selected!.buildNumber,expectedBuildRevision:selected!.stateRevision}))
    })}><SfProjectMessage id="/source_c9deb25d12f63e42ea3ada24" /></button>
    {read?.options.map(option=><article key={option.artifactKey} aria-label={sfProjectCopy2.text("/source_e56c2b222a030f61dce8b449", {p0: (`${(label(option.artifactKey))}`)})}>
      <p>{label(option.artifactKey)}</p>
      {option.available?<>
        <details><summary><SfProjectMessage id="/source_16bf851bfdeff101ac8080d1" /></summary><p><SfProjectMessage id="/source_a2621a949616c06deab07b74" params={{p0: (option.authorEdited?getSfHelperCopy().text("/source_aafb1b3b1820707bea24e3f2"):'')}} /></p><DesignPreview value={option.payload} {...{subjectName,outputName}}/><p><SfProjectMessage id="/source_61109bd14d2a6f15671ca6e2" /></p><DesignPreview value={option.modelPayload} {...{subjectName,outputName}}/></details>
        <label><SfProjectMessage id="/source_278796dd1053f120cdeac48b" params={{p0: (<input type="checkbox" disabled={disabled} checked={choices.some(c=>selectionKey([c])===selectionKey([option.selection]))} onChange={e=>{
          setChoices(old=>[...old.filter(c=>c.artifact.artifactKey!==option.artifactKey),...(e.target.checked?[option.selection]:[])])
        }}/>), p1: (label(option.artifactKey))}} /></label>
      </>:<p role="status"><SfProjectMessage id="/source_5eaf2085e199e6524d8053ab" params={{p0: (option.reason)}} /></p>}
    </article>)}
    <p><SfProjectMessage id="/source_db28a59f60b8377b766b706b" params={{p0: (choices.length)}} /></p>
    {choices.map(choice=><p key={choice.artifact.artifactKey}><SfProjectMessage id="/source_bb0c294831e59f341d3df7de" params={{p0: (choice.buildNumber), p1: (label(choice.artifact.artifactKey)), p2: (<button className="lf-action" disabled={disabled} onClick={()=>setChoices(old=>old.filter(c=>c.artifact.artifactKey!==choice.artifact.artifactKey))}><SfProjectMessage id="/source_f5ae60c66184c45278f02e9f" params={{p0: (label(choice.artifact.artifactKey))}} /></button>)}} /></p>)}
    <button className="lf-action" disabled={disabled||!changed} onClick={()=>void onAction(async()=>{
      await prepareAvgVisualProposalReuseV4({scope,productionId:details.production.id!,expectedBriefHash:details.brief!.briefHash,
        expectedDraftRevision:view.draft.revision,expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision,selections:choices})
      await onReload();onNotice(new SfProjectCopyText("/source_7db060ee81e9987d9d81c3c5", '复用来源与新版本预算已保存，尚未开始；请核对后明确开始。'))
    })}><SfProjectMessage id="/source_b7a509a5bf2df8cc6c8d29c6" /></button>
    {changed&&<button className="lf-action" disabled={disabled} onClick={()=>setChoices(saved)}><SfProjectMessage id="/source_160112ad528189c3f9ef5a6a" /></button>}
  </section>
}
