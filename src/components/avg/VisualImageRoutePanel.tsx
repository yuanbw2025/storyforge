import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import { prepareAvgVisualImageRouteV4,prepareAvgVisualImageRouteV5 } from '../../lib/avg/visual-image-route-workspace'
import type { AvgImageAdapterIdV4 } from '../../lib/avg/media-reference-contract'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
export default function VisualImageRoutePanel({scope,view,disabled,onAction,onReload,onNotice,onPending}:{
  scope:WorkspaceScope;view:View;disabled:boolean;onAction:(task:()=>Promise<void>)=>Promise<void>;
  onReload:()=>Promise<void>;onNotice:(text:SfNoticeMessage)=>void;onPending:(pending:boolean)=>void
}){
  const sfProjectCopy = useSfProjectCopy()

  const details=view.details!,brief=parseProductProductionBriefV3(details.brief!.briefJson),saved=brief.avgVisualPlanning!.imageBinding.adapterId
  const [selected,setSelected]=useState<AvgImageAdapterIdV4>(saved),changed=selected!==saved
  useEffect(()=>{setSelected(saved)},[saved])
  useEffect(()=>{onPending(changed);return()=>onPending(false)},[changed,onPending])
  return <section className="avg-input-card" aria-label={sfProjectCopy.text("/source_39757a2b7fc5291a32187fdc")}><h5><SfProjectMessage2 id="/source_2cd1e46297c22b509e30ff2e" /></h5>
    <p><SfProjectMessage id="/source_d26075f36579e5898006f26b" /></p>
    <label><SfProjectMessage id="/source_23f71d5afe5013db5409584d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_39757a2b7fc5291a32187fdc")} value={selected} disabled={disabled} onChange={e=>setSelected(e.target.value as AvgImageAdapterIdV4)}>
      <option value="agnes.image-2.1-flash.v1"><SfProjectMessage id="/source_255262fd6185e28143e40e5e" /></option>
      <option value="agnes.image-2.5-flash.v1"><SfProjectMessage id="/source_b316f0492d99b79b631962ff" /></option>
    </select>)}} /></label>
    <button className="lf-action" disabled={disabled} onClick={()=>void onAction(async()=>{
      await (brief.avgVisualPlanning!.version===5?prepareAvgVisualImageRouteV5:prepareAvgVisualImageRouteV4)({scope,productionId:details.production.id!,expectedBriefHash:details.brief!.briefHash,
        expectedDraftRevision:view.draft.revision,expectedBuild:details.build?{id:details.build.id!,revision:details.build.stateRevision}:null,adapterId:selected})
      await onReload();onNotice(new SfProjectCopyText("/source_8f11365769805b2a7b202873", '图片模型与当前配置已核对并保存；方案尚未开始。'))
    })}><SfProjectMessage id="/source_ae0f484d48be134ace867fa7" /></button>
    {changed&&<button className="lf-action" disabled={disabled} onClick={()=>setSelected(saved)}><SfProjectMessage id="/source_15255fe4e92892f23c0e0adc" /></button>}
  </section>
}
