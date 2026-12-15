import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { getProjectCopy as getSfNativeCaptionCopy } from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import { prepareAvgVisualProposalReuseV5,readAvgVisualReuseOptionsV5,type AvgVisualReuseSelectionV5 } from '../../lib/avg/visual-planning-reuse-workspace-v5'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Options=Awaited<ReturnType<typeof readAvgVisualReuseOptionsV5>>
const key=(items:AvgVisualReuseSelectionV5[])=>JSON.stringify([...items].sort((a,b)=>a.artifact.artifactKey.localeCompare(b.artifact.artifactKey)))


/** Historical V5 proposals become fresh candidates in a new Build. The old
 * author adoption and model request remain immutable historical evidence. */
export default function VisualProposalReusePanelV5({scope,view,workspace,disabled,onAction,onReload,onNotice,onPending}:{
  scope:WorkspaceScope;view:View;workspace:AvgAuthorWorkspaceV1;disabled:boolean;onAction:(task:()=>Promise<void>)=>Promise<void>;
  onReload:()=>Promise<void>;onNotice:(message:SfNoticeMessage)=>void;onPending:(pending:boolean)=>void
}){
 const sfDisplayCopy=useSfDisplayCopy()
const statusLabel:Record<string,string>={cancelled:sfDisplayCopy.text("/source_66b0fa12f6f0bcb22abe382d"),failed:sfDisplayCopy.text('/source_f6d42bb982b81577676a7092'),'recovery-required':sfDisplayCopy.text("/source_6784a00991bf71cab7132f6e"),paused:sfDisplayCopy.text('/source_403697b177162c200116c36c'),
  'preview-ready':sfDisplayCopy.text("/source_f4a5399c61b5b7295af43cdf"),'release-ready':sfDisplayCopy.text("/source_44e09340202d8fdcabc8932e"),released:sfDisplayCopy.text("/source_c8062b50346684c9768cd532")}

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const details=view.details!,brief=parseProductProductionBriefV3(details.brief!.briefJson),build=details.build!
  const saved=(brief.avgVisualPlanning?.version===5?brief.avgVisualPlanning.proposalReuse??[]:[]).map(r=>({buildNumber:r.buildNumber,buildRevision:r.buildRevision,artifact:r.artifact}))
  const savedKey=key(saved),[choices,setChoices]=useState<AvgVisualReuseSelectionV5[]>(saved),[sourceNumber,setSourceNumber]=useState(String(build.buildNumber))
  const [read,setRead]=useState<Options|null>(null)
  const changed=key(choices)!==savedKey
  useEffect(()=>{setChoices(JSON.parse(savedKey) as AvgVisualReuseSelectionV5[])},[savedKey])
  useEffect(()=>{onPending(changed);return()=>onPending(false)},[changed,onPending])
  const histories=details.buildHistory.filter(b=>['cancelled','failed','recovery-required','paused','preview-ready','release-ready','released'].includes(b.status))
  const selected=histories.find(b=>String(b.buildNumber)===sourceNumber)
  const subjectName=(subjectKey:string)=>workspace.systemPlan.scenes.find(s=>s.key===subjectKey)?.title
    ??workspace.systemPlan.characters.find(c=>c.key===subjectKey)?.displayName
    ??(workspace.systemPlan.version===2?workspace.systemPlan.inventory.items.find(i=>i.key===subjectKey)?.name:undefined)??subjectKey
  const label=(artifactKey:string)=>artifactKey==='avg.media.visual-bible'?getSfNativeCaptionCopy().text("/source_538f7bfa05cf8a405aa6c7bb"):
    artifactKey.startsWith('avg.media.environment-brief.')?getSfNativeCaptionCopy().text("/source_186ac442b024eb314d79d75b", {p0: (`${(subjectName(artifactKey.slice('avg.media.environment-brief.'.length)))}`)}):
      artifactKey.startsWith('avg.media.character-brief.')?getSfNativeCaptionCopy().text("/source_b6ea53b73b6dbb262c4c0360", {p0: (`${(subjectName(artifactKey.slice('avg.media.character-brief.'.length)))}`)}):
        artifactKey.startsWith('avg.media.prop-brief.')?getSfNativeCaptionCopy().text("/source_4314f5d46388aefbe20260ab", {p0: (`${(subjectName(artifactKey.slice('avg.media.prop-brief.'.length)))}`)}):getSfNativeCaptionCopy().text("/source_535efeb9d8403eab8c9d61bc")
  return <section className="avg-input-card" aria-label={sfProjectCopy.text("/source_a6dc979f47c78b9be1d5018b")}>
    <h5><SfProjectMessage id="/source_a742aec346bdb5d7e1a81f08" /></h5>
    <p><SfProjectMessage id="/source_4120fff7e00d57795810b668" /></p>
    <label><SfProjectMessage id="/source_4cc9e59d61bf1488985ff55d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_4d67e62d05c93219dde1e50f")} value={sourceNumber} disabled={disabled} onChange={e=>{setSourceNumber(e.target.value);setRead(null)}}>
      {histories.map(b=><option key={b.buildNumber} value={b.buildNumber}><SfProjectMessage id="/source_0ba88e76626b7d929e358213" params={{p0: (b.buildNumber), p1: (statusLabel[b.status]??b.status)}} /></option>)}
    </select>)}} /></label>
    <button className="lf-action" disabled={disabled||!selected} onClick={()=>void onAction(async()=>{
      setRead(await readAvgVisualReuseOptionsV5({scope,productionId:details.production.id!,buildNumber:selected!.buildNumber,expectedBuildRevision:selected!.stateRevision}))
    })}><SfProjectMessage id="/source_c401f8533c575c668f4abba0" /></button>
    {read?.options.map(option=><article key={option.artifactKey} aria-label={sfProjectCopy2.text("/source_cc3cf0e0cda1c96ba63eeedb", {p0: (`${(label(option.artifactKey))}`)})}>
      <p>{label(option.artifactKey)}</p>
      {option.available?<>
        <details><summary><SfProjectMessage id="/source_9d819694f59d36f0aaedc6ea" /></summary>
          <h6><SfProjectMessage id="/source_474b018cb9d8d7e1d6473980" params={{p0: (option.authorEdited?getSfHelperCopy().text("/source_96c1e1f7ad8e643ba1a57483"):'')}} /></h6><pre>{JSON.stringify(option.payload,null,2)}</pre>
          <h6><SfProjectMessage id="/source_ab096ab8eb5802b42627fce4" /></h6><pre>{JSON.stringify(option.modelPayload,null,2)}</pre>
        </details>
        <label><SfProjectMessage id="/source_869f7a7f7d38052f7fd0bc8c" params={{p0: (<input type="checkbox" disabled={disabled} checked={choices.some(c=>key([c])===key([option.selection]))} onChange={e=>{
          setChoices(old=>[...old.filter(c=>c.artifact.artifactKey!==option.artifactKey),...(e.target.checked?[option.selection]:[])])
        }}/>), p1: (label(option.artifactKey))}} /></label>
      </>:<p role="status"><SfProjectMessage id="/source_5eaf2085e199e6524d8053ab" params={{p0: (option.reason)}} /></p>}
    </article>)}
    <p><SfProjectMessage id="/source_62a72c8a940e1873a6a9bbde" params={{p0: (choices.length)}} /></p>
    {choices.map(choice=><p key={choice.artifact.artifactKey}><SfProjectMessage id="/source_bb0c294831e59f341d3df7de" params={{p0: (choice.buildNumber), p1: (label(choice.artifact.artifactKey)), p2: (<button className="lf-action" disabled={disabled}
      onClick={()=>setChoices(old=>old.filter(c=>c.artifact.artifactKey!==choice.artifact.artifactKey))}><SfProjectMessage id="/source_4f99a45ae0438b82676ea71a" /></button>)}} /></p>)}
    <button className="lf-action" disabled={disabled||!changed} onClick={()=>void onAction(async()=>{
      await prepareAvgVisualProposalReuseV5({scope,productionId:details.production.id!,expectedBriefHash:details.brief!.briefHash,
        expectedDraftRevision:view.draft.revision,expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision,selections:choices})
      await onReload();onNotice(new SfProjectCopyText("/source_82598e193fa1e4431a13b473", 'V5 历史方案来源与预算已保存；尚未开始新制作。'))
    })}><SfProjectMessage id="/source_0aa3b787cf300f55024c3fa2" /></button>
    {changed&&<button className="lf-action" disabled={disabled} onClick={()=>setChoices(JSON.parse(savedKey) as AvgVisualReuseSelectionV5[])}><SfProjectMessage id="/source_775d42e3124ef3ad8dde8e09" /></button>}
  </section>
}
