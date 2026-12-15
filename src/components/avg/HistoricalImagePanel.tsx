import { useTranslation } from '../../i18n'
import { mediaReviewText } from '../../i18n/product-media-failure'
import { ProjectCopyText as SfProjectCopyText2 } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useRef,useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import type { readAvgHistoricalImageCandidatesV4 } from '../../lib/avg/visual-image-history'
import type { AvgVisualRawReuseSourceV4 } from '../../lib/avg/visual-image-reuse-contract'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import MediaAssetPreview from './MediaAssetPreview'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Snapshot=Awaited<ReturnType<typeof readAvgHistoricalImageCandidatesV4>>

/** Reading remains explicit and local. Source selection only revises an
 * unstarted Brief; current production, review and adoption are separate. */
export default function HistoricalImagePanel({scope,view,disabled=false,onAction,onReload,onNotice,onPending}:{
  scope:WorkspaceScope;view:View;disabled?:boolean;onAction?:(task:()=>Promise<void>)=>Promise<void>;
  onReload?:()=>Promise<void>;onNotice?:(notice:SfNoticeMessage)=>void;onPending?:(value:boolean)=>void
}){
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const details=view.details!,build=details.build!
  const next=details.brief?parseProductProductionBriefV3(details.brief.briefJson):null
  const canSelect=!!onAction&&!!onReload&&details.production.status==='brief-ready'&&!!next?.avgVisualPlanning
    &&details.brief!.revision>build.briefRevision&&!build.previewHash
  const initial=next?.avgVisualPlanning?.version===4?next.avgVisualPlanning.rawReuse??[]:[]
  const [selected,setSelected]=useState<AvgVisualRawReuseSourceV4[]>(initial)
  const [sourceNumber,setSourceNumber]=useState(build.buildNumber)
  const sourceBuild=(details.buildHistory??[]).find(b=>b.buildNumber===sourceNumber)??build
  const owner=`${scope.projectId}:${scope.worldId}:${scope.workId}:${details.production.id}:${build.id}:${build.stateRevision}:${details.brief?.briefHash??''}:${view.draft?.revision??0}`
  const identity=`${owner}:${sourceBuild.id}:${sourceBuild.stateRevision}:${sourceBuild.briefHash}:${sourceBuild.planHash}`
  const fence=useRef({request:0}),identityRef=useRef(identity);identityRef.current=identity
  const [saved,setSaved]=useState<{identity:string;snapshot:Snapshot}|null>(null),[loading,setLoading]=useState(false),[error,setError]=useSfProjectMessageState(''),[expanded,setExpanded]=useState('')
  const changed=canSelect&&JSON.stringify(selected)!==JSON.stringify(initial)
  const initialJson=JSON.stringify(initial)
  useEffect(()=>{setSelected(JSON.parse(initialJson) as AvgVisualRawReuseSourceV4[])},[owner,initialJson])
  useEffect(()=>{setSourceNumber(build.buildNumber)},[owner,build.buildNumber])
  useEffect(()=>{onPending?.(changed);return()=>onPending?.(false)},[changed,onPending])
  useEffect(()=>{const state=fence.current;state.request++;setSaved(null);setError('');setExpanded('');setLoading(false);return()=>{state.request++}},[identity, setError])
  const snapshot=saved?.identity===identity?saved.snapshot:null
  const read=async()=>{
    const ticket=++fence.current.request,currentIdentity=identity
    setLoading(true);setError('')
    try{
      const {readAvgHistoricalImageCandidatesV4}=await import('../../lib/avg/visual-image-history')
      const result=await readAvgHistoricalImageCandidatesV4({scope,productionId:details.production.id!,buildId:sourceBuild.id!,
        expectedBuildRevision:sourceBuild.stateRevision,expectedBriefHash:sourceBuild.briefHash,expectedPlanHash:sourceBuild.planHash})
      if(fence.current.request===ticket&&identityRef.current===currentIdentity){setSaved({identity:currentIdentity,snapshot:result});setExpanded('')}
    }catch(cause){if(fence.current.request===ticket&&identityRef.current===currentIdentity)setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : new SfProjectCopyText("/source_17212ce6cfe28677f4183198", '原图来源读取失败')))}
    finally{if(fence.current.request===ticket&&identityRef.current===currentIdentity)setLoading(false)}
  }
  const save=()=>onAction?.(async()=>{
    const {prepareAvgVisualRawReuseV4}=await import('../../lib/avg/visual-image-reuse-workspace')
    await prepareAvgVisualRawReuseV4({scope,productionId:details.production.id!,expectedBriefHash:details.brief!.briefHash,
      expectedDraftRevision:view.draft.revision,expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision,
      sources:[...selected].sort((a,b)=>a.requirementKey.localeCompare(b.requirementKey))})
    await onReload!();onNotice?.(new SfProjectCopyText2("/source_0889f93d256445c1eff49916", '已保存原图沿用方案；到制作页核对并明确开始，本版仍需评审、选图和演出确认。'))
  })
  return <section className="avg-input-card" aria-label={sfProjectCopy.text("/source_8c71cbcac1d5eaf79ac9d15d")}><h5><SfProjectMessage id="/source_8c71cbcac1d5eaf79ac9d15d" /></h5>
    <p><SfProjectMessage id="/source_f00d3b9e59441e221f98b1e1" /></p>
    {(details.buildHistory??[]).filter(b=>['cancelled','failed','recovery-required','preview-ready','release-ready','released'].includes(b.status)).length>1&&<label><SfProjectMessage id="/source_4cc9e59d61bf1488985ff55d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_7b37b374679e9a9a321a470b")} value={sourceBuild.buildNumber} disabled={loading||disabled} onChange={e=>setSourceNumber(Number(e.target.value))}>
      {details.buildHistory.filter(b=>['cancelled','failed','recovery-required','preview-ready','release-ready','released'].includes(b.status)).map(b=><option key={b.id} value={b.buildNumber}><SfProjectMessage id="/source_d2b44a8ea2ce877528e23c39" params={{p0: (b.buildNumber)}} /></option>)}
    </select>)}} /></label>}
    <button className="lf-action" disabled={loading||disabled} onClick={()=>void read()}>{loading?<SfProjectMessage2 id="/source_80f2dc53c47c977bb9e368d7" />:<SfProjectMessage2 id="/source_aef6cf664da8de07ad6f39bd" />}</button>
    {error&&<p role="alert">{error}</p>}
    {snapshot&&<><p role="status"><SfProjectMessage id="/source_c19674f767776ddcc7cf7e4c" params={{p0: (snapshot.buildNumber), p1: (snapshot.candidates.filter(c=>c.available).length)}} /></p>
      {snapshot.candidates.map(candidate=><article className="avg-input-card" key={candidate.requirement.requirementKey} aria-label={sfProjectCopy2.text("/source_8611b4579f4e413dde070e9d", {p0: (`${(candidate.requirement.name)}`)})}>
        <h5>{candidate.requirement.name}</h5>
        {candidate.available?<><p><SfProjectMessage id="/source_a777d4272a71886599e792a7" params={{p0: (candidate.asset.source==='agnes.image-2.5-flash.v1'?sfDisplayCopy.text("/source_b316f0492d99b79b631962ff"):sfDisplayCopy.text("/source_255262fd6185e28143e40e5e")), p1: (candidate.asset.width), p2: (candidate.asset.height), p3: (candidate.costUsd===null?getSfHelperCopy().text("/source_f1632d9b47563ba85c183880"):`$${candidate.costUsd}`)}} /></p>
          {canSelect&&next!.avgVisualPlanning!.scope.templates.some(t=>t.parameters.requirementKey===candidate.requirement.requirementKey)&&<label><SfProjectMessage id="/source_17f1781b367b995435f98087" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy2.text("/source_37b5b0a1084d5b02b66b7ff4", {p0: (`${(candidate.requirement.name)}`)})} disabled={disabled||loading}
            checked={selected.some(s=>s.requirementKey===candidate.reuseSource.requirementKey&&s.raw.proofHash===candidate.reuseSource.raw.proofHash)} onChange={e=>setSelected(previous=>[...previous.filter(s=>s.requirementKey!==candidate.reuseSource.requirementKey),...(e.target.checked?[candidate.reuseSource]:[])])}/>)}} /></label>}
          <button className="lf-action" onClick={()=>setExpanded(expanded===candidate.requirement.requirementKey?'':candidate.requirement.requirementKey)}>{expanded===candidate.requirement.requirementKey?<SfProjectMessage2 id="/source_869b2522bb0c2afbad893ec8" />:<SfProjectMessage2 id="/source_3bf80228de8cb64171a5a76e" />}</button>
          {expanded===candidate.requirement.requirementKey&&<MediaAssetPreview scope={scope} productionId={details.production.id!} asset={candidate.asset}
            raw={{requirementKey:candidate.requirement.requirementKey,version:candidate.raw.version,contentHash:candidate.raw.contentHash,historical:snapshot.boundary,historicalSource:candidate.reuseSource}}/>}
        </>:<p>{mediaReviewText(candidate, 'issue', lang)}</p>}
      </article>)}
    </>}
    {canSelect&&<><p><SfProjectMessage id="/source_f9bf21b7f98fff8edf1f9b50" params={{p0: (selected.length), p1: (next!.avgVisualPlanning!.scope.templates.length-selected.length)}} /></p>
      {selected.map(source=><p key={source.requirementKey}><SfProjectMessage id="/source_b90ecd4af14389a44f966d3c" params={{p0: (source.raw.buildNumber), p1: (source.requirementKey), p2: (<button className="lf-action" disabled={disabled} onClick={()=>setSelected(previous=>previous.filter(s=>s.requirementKey!==source.requirementKey))}><SfProjectMessage id="/source_cf9f2673bac3949a3d8e6134" /></button>)}} /></p>)}
      <button className="lf-action" disabled={disabled||loading||!changed} onClick={()=>void save()}><SfProjectMessage id="/source_7c609fd9e4b2a83a87f43d26" /></button></>}
  </section>
}
