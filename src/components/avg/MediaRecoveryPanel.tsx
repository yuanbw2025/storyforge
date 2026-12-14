import { useTranslation } from '../../i18n'
import { mediaReviewText } from '../../i18n/product-media-failure'
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import { prepareAvgImageRecoveryBriefV1, readAvgImageRecoveryOptionsV1, type readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { avgMediaProductionEnabledV2 } from '../../lib/avg/assembly-contract'
import MediaAssetPreview from './MediaAssetPreview'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Options=Awaited<ReturnType<typeof readAvgImageRecoveryOptionsV1>>
export default function MediaRecoveryPanel({scope,view,disabled,visible,onAction,onReload,onNotice}:{scope:WorkspaceScope;view:View;disabled:boolean;visible:boolean;
  onAction:(action:()=>Promise<void>)=>Promise<void>;onReload:()=>Promise<void>;onNotice:(notice:SfNoticeMessage)=>void}){
  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const build=view.details?.build,productionId=view.details?.production.id
  const eligible=!!build&&!build.previewHash&&['cancelled','failed','recovery-required'].includes(build.status)
  const pendingBrief=!!build&&view.details?.production.status==='brief-ready'&&view.details.brief?.revision!==build.briefRevision
  const [options,setOptions]=useState<Options|null>(null),[error,setError]=useSfProjectMessageState(''),[selected,setSelected]=useState<string[]>([]),[observed,setObserved]=useState<Record<string,string>>({}),[expanded,setExpanded]=useState(''),[reviewed,setReviewed]=useState(false)
  useEffect(()=>{
    let active=true;setOptions(null);setSelected([]);setObserved({});setReviewed(false);setError('')
    if(eligible&&productionId)void readAvgImageRecoveryOptionsV1(scope,productionId).then(value=>{if(active)setOptions(value)}).catch(cause=>{if(active)setError(preserveSfProjectMessage(cause, String(cause), "string"))})
    return()=>{active=false}
  },[scope, productionId, build?.id, build?.stateRevision, eligible, setError])
  if(!eligible||!productionId||!build)return null
  if(pendingBrief){
    const assembly=view.details?.executionBrief?.avgAssembly
    if(assembly?.version!==2||!assembly.imageRecovery)return null
    return <section aria-label={sfProjectCopy.text("/source_b97b5881d4e1ed51d3019233")}><h5><SfProjectMessage id="/source_c99e27f248d671285524fb99" /></h5><p><SfProjectMessage id="/source_efe94aba45766be8a5e7c705" /></p></section>
  }
  const rerun=options?.items.filter(r=>!selected.includes(r.requirementKey))??[]
  return <section aria-label={sfProjectCopy.text("/source_b97b5881d4e1ed51d3019233")}><h5><SfProjectMessage id="/source_a4fa48ea98b9b353b14a7c9c" /></h5><p><SfProjectMessage id="/source_d51d2da419ef39c57846d931" /></p>
    {error&&<p role="alert">{error}</p>}{!options&&!error&&<p><SfProjectMessage id="/source_fbadd800509dc2275b649514" /></p>}
    {options?.items.map(r=><article key={r.requirementKey}><strong>{r.name}</strong>{r.asset&&r.proof?<><button className="lf-action" onClick={()=>setExpanded(expanded===r.requirementKey?'':r.requirementKey)}><SfProjectMessage id="/source_2a056325bd0385b1051149cb" params={{p0: (r.name)}} /></button>
      {visible&&expanded===r.requirementKey&&<MediaAssetPreview scope={scope} productionId={productionId} asset={r.asset} raw={{requirementKey:r.requirementKey,version:r.proof.artifactVersion,contentHash:r.proof.contentHash,retained:true}}
        onObserved={()=>setObserved(old=>({...old,[r.requirementKey]:r.proof!.contentHash}))}/>}
      <label><SfProjectMessage id="/source_de5eb7f58ae6f75d291d324f" params={{p0: (<input type="checkbox" checked={selected.includes(r.requirementKey)} disabled={disabled||observed[r.requirementKey]!==r.proof.contentHash} onChange={event=>{setSelected(event.target.checked?[...selected,r.requirementKey]:selected.filter(key=>key!==r.requirementKey));setReviewed(false)}}/>), p1: (r.name)}} /></label></>:<p><SfProjectMessage id="/source_8ac25d86cef002b41a801c1f" params={{p0: (mediaReviewText(r, 'issue', lang))}} /></p>}
      {!selected.includes(r.requirementKey)&&r.retryBlocker&&<p role="alert">{mediaReviewText(r, 'retryBlocker', lang)}</p>}</article>)}
    <p><SfProjectMessage id="/source_7df5d34c07999d51dcd2f2af" params={{p0: (selected.length), p1: (rerun.length)}} /></p>
    <label><SfProjectMessage id="/source_d3c198730e7c912bc7f4acf2" params={{p0: (<input type="checkbox" checked={reviewed} disabled={disabled||!selected.length} onChange={event=>setReviewed(event.target.checked)}/>)}} /></label>
    <button className="lf-action" disabled={disabled||!avgMediaProductionEnabledV2()||!options||!selected.length||!reviewed||rerun.some(r=>!!r.retryBlocker)} onClick={()=>void onAction(async()=>{
      await prepareAvgImageRecoveryBriefV1({scope,productionId,expectedDraftRevision:view.draft.revision,expectedBuildId:options!.buildId,expectedBuildRevision:options!.buildRevision,
        retainedRequirementKeys:selected,declaration:'作者已查看并明确保留所选原图；未保留项在新版本明确开始后至多一次请求；原账单和未知费用记录保留，不代表商业艺术验收'})
      await onReload();onNotice(new SfProjectCopyText("/source_6b7fa5a74bace43df91b691a", '图片恢复方案已保存，尚未开始。请到制作页核对保留/重做清单并明确开始新版本。'))
    })}><SfProjectMessage id="/source_4f94d731fc4d3040d4f0d02f" /></button>
  </section>
}
