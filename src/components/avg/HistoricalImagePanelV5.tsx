import { useTranslation } from '../../i18n'
import { mediaReviewText } from '../../i18n/product-media-failure'
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useRef,useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { parseProductProductionPlanV3 } from '../../lib/product-production/plan'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import type { AvgVisualRawReuseSourceV5 } from '../../lib/avg/visual-image-reuse-contract'
import { readAvgHistoricalImageCandidatesV5 } from '../../lib/avg/media-candidate-preview-v5'
import MediaAssetPreview from './MediaAssetPreview'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Snapshot=Awaited<ReturnType<typeof readAvgHistoricalImageCandidatesV5>>
/** V5 history is read-only until the author explicitly selects an exact raw
 * source for a newer Brief. Selection creates no Run, adoption or provider call. */
export default function HistoricalImagePanelV5({scope,view,disabled,visible,onAction,onReload,onNotice,onPending}:{scope:WorkspaceScope;view:View;disabled:boolean;visible:boolean;
  onAction:(task:()=>Promise<void>)=>Promise<void>;onReload:()=>Promise<void>;onNotice:(notice:SfNoticeMessage)=>void;onPending:(value:boolean)=>void}){
  const sfProjectCopy2 = useSfProjectCopy2()

  const { lang } = useTranslation()
  const sfProjectCopy = useSfProjectCopy()

  const details=view.details!,build=details.build!
  const next=details.brief?parseProductProductionBriefV3(details.brief.briefJson):null
  const canSelect=details.production.status==='brief-ready'&&!!next?.avgVisualPlanning&&next.avgVisualPlanning.version===5
    &&details.brief!.revision>build.briefRevision&&!build.previewHash
  const initial=next?.avgVisualPlanning?.version===5?next.avgVisualPlanning.rawReuse??[]:[]
  const [number,setNumber]=useState(build.buildNumber),[saved,setSaved]=useState<{identity:string;snapshot:Snapshot}|null>(null),[error,setError]=useSfProjectMessageState(''),[loading,setLoading]=useState(false),[expanded,setExpanded]=useState('')
  const [selected,setSelected]=useState<AvgVisualRawReuseSourceV5[]>(initial)
  const candidates=details.buildHistory.filter(b=>['paused','cancelled','failed','recovery-required','preview-ready','release-ready','released'].includes(b.status)
    &&details.briefHistory.some(row=>row.revision===b.briefRevision&&row.briefHash===b.briefHash&&parseProductProductionBriefV3(row.briefJson).avgVisualPlanning?.version===5))
  const source=candidates.find(row=>row.buildNumber===number)??build
  const owner=`${scope.projectId}:${scope.worldId}:${scope.workId}:${details.production.id}:${build.id}:${build.stateRevision}:${details.brief?.briefHash??''}:${view.draft?.revision??0}`
  const identity=`${owner}:${source.id}:${source.stateRevision}:${source.briefHash}:${source.planHash}`
  const initialJson=JSON.stringify(initial),changed=canSelect&&JSON.stringify(selected)!==initialJson
  const snapshot=saved?.identity===identity?saved.snapshot:null
  const fence=useRef({request:0})
  useEffect(()=>{setSelected(JSON.parse(initialJson) as AvgVisualRawReuseSourceV5[])},[owner,initialJson])
  useEffect(()=>{onPending(changed);return()=>onPending(false)},[changed,onPending])
  useEffect(()=>{const state=fence.current;state.request++;setSaved(null);setError('');setExpanded('');setLoading(false);return()=>{state.request++}},[identity, setError])
  useEffect(()=>setNumber(build.buildNumber),[build.id,build.buildNumber])
  const read=async()=>{
    const ticket=++fence.current.request;setSaved(null);setLoading(true);setError('')
    try{
      const briefRow=details.briefHistory.find(row=>row.revision===source.briefRevision&&row.briefHash===source.briefHash)
      if(!briefRow)throw new SfProjectCopyError("/source_ca2a95719b8696ab3f912ed3", '原制作方案不存在')
      const brief=parseProductProductionBriefV3(briefRow.briefJson),plan=parseProductProductionPlanV3(source.planJson,brief,source.briefHash)
      const result=await readAvgHistoricalImageCandidatesV5({scope,productionId:details.production.id!,historical:{buildId:source.id!,expectedBuildRevision:source.stateRevision,
        expectedBriefHash:source.briefHash,expectedPlanHash:source.planHash,controlEpoch:plan.controlEpoch}})
      if(fence.current.request===ticket)setSaved({identity,snapshot:result})
    }catch(cause){if(fence.current.request===ticket)setError(preserveSfProjectMessage(cause, String(cause), "string"))}
    finally{if(fence.current.request===ticket)setLoading(false)}
  }
  const save=()=>onAction(async()=>{
    const {prepareAvgVisualRawReuseV5}=await import('../../lib/avg/visual-image-reuse-workspace')
    await prepareAvgVisualRawReuseV5({scope,productionId:details.production.id!,expectedBriefHash:details.brief!.briefHash,
      expectedDraftRevision:view.draft.revision,expectedBuildId:build.id!,expectedBuildRevision:build.stateRevision,
      sources:[...selected].sort((a,b)=>a.requirementKey.localeCompare(b.requirementKey))})
    await onReload();onNotice(new SfProjectCopyText("/source_83f786e3d845bd8c44f4279b", '已保存 V5 原图沿用方案；明确开始后会先核对新编译需求，再执行零图片请求的本地复验/加工。本版本仍需独立评审和选用。'))
  })
  return <section aria-label={sfProjectCopy.text("/source_94386347ce9762bb3b7551f1")}><h5><SfProjectMessage id="/source_e25a53e2e5ebe57cf5a01718" /></h5>
    <p><SfProjectMessage id="/source_72900707c7e721b9531c37f1" /></p>
    {candidates.length>1&&<label><SfProjectMessage id="/source_8d5c9a5f972ddb485344d9bf" params={{p0: (<select aria-label={sfProjectCopy.text("/source_c865b942f09eef24f4dbde51")} value={source.buildNumber} disabled={loading||disabled} onChange={e=>setNumber(Number(e.target.value))}>{candidates.map(b=><option key={b.id} value={b.buildNumber}><SfProjectMessage id="/source_d2b44a8ea2ce877528e23c39" params={{p0: (b.buildNumber)}} /></option>)}</select>)}} /></label>}
    <button className="lf-action" disabled={disabled||loading} onClick={()=>void read()}>{loading?<SfProjectMessage2 id="/source_449dd37ac40a1612bc762f2a" />:<SfProjectMessage2 id="/source_70bba91822368e5da58a2385" />}</button>
    {error&&<p role="alert">{error}</p>}
    {snapshot&&<><p role="status"><SfProjectMessage id="/source_e1c6e4ca343ce1ffaae9e619" params={{p0: (snapshot.buildNumber), p1: (snapshot.candidates.filter(c=>c.available).length)}} /></p>
      {snapshot.candidates.map(c=><article key={c.requirement.requirementKey} aria-label={sfProjectCopy2.text("/source_f58ce98bfb74211ad2e422ad", {p0: (`${(c.requirement.name)}`)})}><h6>{c.requirement.name}</h6>
        {c.available?<><p>{c.asset.source} · {c.asset.width} × {c.asset.height}</p>
          {canSelect&&next!.avgVisualPlanning!.scope.templates.some(t=>t.parameters.requirementKey===c.requirement.requirementKey)&&<label><SfProjectMessage id="/source_17f1781b367b995435f98087" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy2.text("/source_7e3a2870b3daabdae300f788", {p0: (`${(c.requirement.name)}`)})} disabled={disabled||loading}
            checked={selected.some(s=>s.requirementKey===c.requirement.requirementKey&&s.raw.proofHash===c.reuseSource.raw.proofHash)}
            onChange={e=>setSelected(previous=>[...previous.filter(s=>s.requirementKey!==c.requirement.requirementKey),...(e.target.checked?[c.reuseSource]:[])])}/>)}} /></label>}
          {c.processingIssue&&<p><SfProjectMessage id="/source_b6eba016db421429c85d441f" params={{p0: (mediaReviewText(c, 'processingIssue', lang))}} /></p>}
          <button className="lf-action" onClick={()=>setExpanded(expanded===c.requirement.requirementKey?'':c.requirement.requirementKey)}>{expanded===c.requirement.requirementKey?<SfProjectMessage2 id="/source_1417bae3d17d6405b3af8809" />:<SfProjectMessage2 id="/source_3e975d2c325d8caf5096d620" />}</button>
          {visible&&expanded===c.requirement.requirementKey&&<div className="avg-visual-review-grid">
            <MediaAssetPreview scope={scope} productionId={details.production.id!} asset={c.asset} caption={sfProjectCopy2.text("/source_f2ab2187a0ed08a9cf408557")} raw={{visualVersion:5,historicalV5:snapshot.boundary,requirementKey:c.requirement.requirementKey,version:c.raw.version,contentHash:c.raw.contentHash}}/>
            {c.processed&&<MediaAssetPreview scope={scope} productionId={details.production.id!} asset={c.processed.asset} caption={sfProjectCopy2.text("/source_68f09e5dc13cc05bf4da04d9")} raw={{visualVersion:5,historicalV5:snapshot.boundary,processed:true,requirementKey:c.requirement.requirementKey,version:c.processed.row.version,contentHash:c.processed.row.contentHash}}/>}
          </div>}
        </>:<p role="alert">{mediaReviewText(c, 'issue', lang)}</p>}
      </article>)}
    </>}
    {canSelect&&<><p><SfProjectMessage id="/source_c2077881f2c6d99eaea40311" params={{p0: (selected.length), p1: (next!.avgVisualPlanning!.scope.templates.length-selected.length)}} /></p>
      {selected.map(source=><p key={source.requirementKey}><SfProjectMessage id="/source_b90ecd4af14389a44f966d3c" params={{p0: (source.raw.buildNumber), p1: (source.requirementKey), p2: (<button className="lf-action" disabled={disabled} onClick={()=>setSelected(previous=>previous.filter(s=>s.requirementKey!==source.requirementKey))}><SfProjectMessage id="/source_cf9f2673bac3949a3d8e6134" /></button>)}} /></p>)}
      <button className="lf-action" disabled={disabled||loading||!changed} onClick={()=>void save()}><SfProjectMessage id="/source_b2250c8421c097a64c90c714" /></button></>}
  </section>
}
