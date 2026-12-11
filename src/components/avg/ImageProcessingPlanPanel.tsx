import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import { parseAvgImageProcessingPlan,type AvgImageProcessingRecipe,type AvgImageProcessingPlan } from '../../lib/avg/image-processing-contract'
import { supportsAvgForegroundRequirementV1 } from '../../lib/avg/image-foreground-contract'
import { DECLARED_MAGENTA_ALPHA_MATTING_ID_V1 } from '../../lib/product-production/character-alpha-matting'
import { AVG_FOREGROUND_BOUNDARY_UNMIX_ID_V2 } from '../../lib/avg/image-foreground-boundary-unmix'
import { AVG_FOREGROUND_ESTIMATED_MAGENTA_ID_V3 } from '../../lib/avg/image-foreground-estimated-magenta-v3'
import { AVG_FOREGROUND_SAM2_CHECKPOINT_SHA256_V4, AVG_FOREGROUND_SAM2_MATTING_ID_V4,
  AVG_FOREGROUND_SAM2_MATTING_METHOD_V4, AVG_FOREGROUND_SAM2_MODEL_REVISION_V4,
  AVG_FOREGROUND_SAM2_PROMPT_STRATEGY_V4, AVG_FOREGROUND_SAM2_MATTING_ID_V5,
  AVG_FOREGROUND_SAM2_PROMPT_STRATEGY_V5, AVG_FOREGROUND_SAM2_QUALITY_GATE_V5, AVG_FOREGROUND_SAM2_MATTING_ID_V6,
  AVG_FOREGROUND_SAM2_MATTING_METHOD_V6, AVG_FOREGROUND_SAM2_QUALITY_GATE_V6, AVG_FOREGROUND_SAM2_NEUTRAL_RULE_V6,
  supportsAvgSam2ForegroundRequirementV4 } from '../../lib/avg/image-foreground-contract'
import { saveAvgImageProcessingDraftV1 } from '../../lib/avg/assembly-service'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import type { AvgVisualProductionRequirementV1 } from '../../lib/avg/media-production-contract'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import RegionCompositeRecipeEditor from './RegionCompositeRecipeEditor'

type Requirement=Pick<AvgVisualProductionRequirementV1,'requirementKey'|'name'|'width'|'height'|'alpha'|'mediaKind'|'consumer'>
function initial(requirements:Requirement[],plan:AvgImageProcessingPlan|undefined,key:string):AvgImageProcessingRecipe{
  const saved=plan?.entries.find(e=>e.requirementKey===key)
  const r=requirements.find(r=>r.requirementKey===key)!
  return saved?.recipe??{schema:'storyforge.avg.image-processing-recipe',version:1,crop:null,width:r.width,height:r.height,fit:'contain',anchor:{x:5000,y:5000},background:null,declaration:''}
}
export default function ImageProcessingPlanPanel({scope,workspace,draftRevision,view,disabled,canEdit,onPending,onAction,onReload,onNotice}:{
  scope:WorkspaceScope;workspace:AvgAuthorWorkspaceV1;draftRevision:number;disabled:boolean;canEdit:boolean;onPending:(value:boolean)=>void;
  view?:Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>;
  onAction:(task:()=>Promise<void>)=>Promise<void>;onReload:()=>Promise<void>;onNotice:(message:SfNoticeMessage)=>void
}){
  const sfProjectCopy = useSfProjectCopy()

  const details=view?.details,visual=details?.brief?parseProductProductionBriefV3(details.brief.briefJson).avgVisualPlanning:undefined
  const requirements:Requirement[]=visual?visual.scope.templates.map(t=>t.parameters):workspace.mediaBatch?.requirements??[]
  const plan=visual?visual.imageProcessing:workspace.imageProcessing
  const editAllowed=canEdit&&(!visual||details!.production.status==='brief-ready'&&(!details!.build||details!.brief!.revision>details!.build.briefRevision))
  const revisionKey=`${scope.projectId}:${scope.worldId}:${scope.workId}:${draftRevision}:${visual?`${details!.production.id}:${details!.brief!.briefHash}:${details!.build?.id??0}:${details!.build?.stateRevision??0}`:'legacy'}`
  const [key,setKey]=useState(requirements[0]?.requirementKey??''),[recipe,setRecipe]=useState<AvgImageProcessingRecipe|null>(null)
  const [dirty,setDirty]=useState(false),[editRevision,setEditRevision]=useState(revisionKey)
  const [editDraftRevision,setEditDraftRevision]=useState(draftRevision)
  const [regionValid,setRegionValid]=useState(false),[regionPending,setRegionPending]=useState(false)
  const savedJson=JSON.stringify(plan??null),batchJson=JSON.stringify(requirements)
  useEffect(()=>{
    if(dirty)return
    const list=JSON.parse(batchJson) as Requirement[],saved=JSON.parse(savedJson) as AvgImageProcessingPlan|null
    const r=list.find(r=>r.requirementKey===key)??list[0]
    setKey(r?.requirementKey??'');setRecipe(r?initial(list,saved??undefined,r.requirementKey):null);setEditRevision(revisionKey);setEditDraftRevision(draftRevision)
  },[key,savedJson,batchJson,revisionKey,dirty,draftRevision])
  useEffect(()=>{onPending(dirty||regionPending)},[dirty,regionPending,onPending])
  useEffect(()=>()=>onPending(false),[onPending])
  if(!requirements.length||!recipe)return null
  const r=requirements.find(r=>r.requirementKey===key)
  if(!r)return <section aria-label={sfProjectCopy.text("/source_5ea765ad6f6871515cb8f864")}><p role="alert"><SfProjectMessage id="/source_abda7dbfe32d50b36c46f423" /></p><button className="lf-action" onClick={()=>setDirty(false)}><SfProjectMessage id="/source_4cdbf6ed296996e7f5c97271" /></button></section>
  const edit=(next:AvgImageProcessingRecipe)=>{if(!dirty){setEditRevision(revisionKey);setEditDraftRevision(draftRevision)}setRecipe(next);setDirty(true)}
  const regionTemplate=visual?.version===5?visual.scope.templates.find(t=>t.parameters.requirementKey===key&&t.parameters.mediaKind==='character-expression'):undefined
  const sam2=recipe.version===2&&(recipe.foreground.version===4||recipe.foreground.version===5||recipe.foreground.version===6)
  const save=(remove=false)=>void onAction(async()=>{
    if(dirty&&editRevision!==revisionKey)throw new SfProjectCopyError("/source_f91776bce46d5895e591a626", '[avg-process] 编辑期间草稿或专业方案已变化，请撤销未保存的加工后重新核对')
    const entries:Array<AvgImageProcessingPlan['entries'][number]>=(plan?.entries??[]).filter(e=>e.requirementKey!==key)
    if(!remove)entries.push({requirementKey:key,recipe})
    const next=entries.length?parseAvgImageProcessingPlan({schema:'storyforge.avg.image-processing-plan',version:entries.some(e=>e.recipe.version===3)?3:entries.some(e=>e.recipe.version===2)?2:1,entries}):null
    if(visual){
      const {prepareAvgVisualImageProcessingV4,prepareAvgVisualImageProcessingV5}=await import('../../lib/avg/visual-processing-workspace')
      await (visual.version===5?prepareAvgVisualImageProcessingV5:prepareAvgVisualImageProcessingV4)({scope,productionId:details!.production.id!,expectedBriefHash:details!.brief!.briefHash,expectedDraftRevision:draftRevision,
        expectedBuild:details!.build?{id:details!.build.id!,revision:details!.build.stateRevision}:null,plan:next})
    }else await saveAvgImageProcessingDraftV1({scope,expectedDraftRevision:dirty?editDraftRevision:draftRevision,plan:next})
    setDirty(false);await onReload();onNotice(visual ? new SfProjectCopyText("/source_cc444db3b5a7d5094d459d75", '加工配方已保存到尚未开始的专业制作方案；尚未执行或采用，历史原图与请求保留。') : new SfProjectCopyText("/source_0530d3056b6e0b3095e22473", '加工配方已保存为下次制作方案草稿；尚未执行或采用，历史原图与请求保留。'))
  })
  return <section aria-label={sfProjectCopy.text("/source_5ea765ad6f6871515cb8f864")} className="avg-processing-plan"><h5><SfProjectMessage id="/source_5ea765ad6f6871515cb8f864" /></h5>
    <p><SfProjectMessage id="/source_ef4ed565e6f08f917bcf678c" /></p>
    {!editAllowed&&<p><SfProjectMessage id="/source_fa3d237eb6253d0340cb2d07" /></p>}
    <fieldset className="avg-form" disabled={disabled||!editAllowed}>
      <label><SfProjectMessage id="/source_7285e664663569d96061d3c8" params={{p0: (<select aria-label={sfProjectCopy.text("/source_f1bc77720b99d797967a9e74")} value={key} disabled={dirty} onChange={e=>setKey(e.target.value)}>{requirements.map(r=><option key={r.requirementKey} value={r.requirementKey}>{r.name}</option>)}</select>)}} /></label>
      {regionTemplate&&<label style={{gridColumn:'1 / -1'}}><SfProjectMessage id="/source_226317233094933e3eeb513a" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_a3f59ee90caaee52da4a6be3")} value={recipe.declaration} maxLength={2000} onChange={e=>edit({...recipe,declaration:e.target.value})}/>)}} /></label>}
      {visual?.version===5&&regionTemplate&&<RegionCompositeRecipeEditor key={key} scope={scope}
        references={visual.scope.referenceCatalog.filter(entry=>regionTemplate.allowedReferenceKeys.includes(entry.referenceKey)).map(entry=>entry.reference)}
        source={visual.rawReuse?.find(source=>source.requirementKey===key)} recipe={recipe.version===3?recipe:null}
        disabled={disabled||!editAllowed} onChange={edit} onValid={setRegionValid} onPending={setRegionPending}/>}
      {recipe.version===3&&<button className="lf-action" onClick={()=>edit({...initial(requirements,undefined,key),declaration:recipe.declaration})}><SfProjectMessage id="/source_e0d98241a58cf1bfedb61e65" /></button>}
      {recipe.version!==3&&(canEdit||recipe.version===2)&&supportsAvgForegroundRequirementV1(r)&&<label><input type="checkbox" checked={recipe.version===2} onChange={e=>{
        if(e.target.checked)edit({...recipe,version:2,background:null,foreground:{schema:'storyforge.avg.foreground-policy',version:1,
          method:'reserved-magenta',reservedColor:'#FF00FF',subjectUsesReservedColor:false,algorithm:DECLARED_MAGENTA_ALPHA_MATTING_ID_V1,declaration:''}})
        else if(recipe.version===2){const {foreground:_foreground,...canvas}=recipe;edit({...canvas,version:1})}
      }}/>{sam2?<SfProjectMessage2 id="/source_5cb08fc4e9802221410734a0" />:<SfProjectMessage2 id="/source_84bd7f22eeeb266866922a26" />}</label>}
      {recipe.version===2&&<>{sam2
        ?<p><SfProjectMessage id="/source_201b7e5930e1428a8dddb184" /></p>
        :<p><SfProjectMessage id="/source_93af67b4ee6c085e9db77903" /></p>}
        <label><SfProjectMessage id="/source_c50d558c371d7fa1ac82f007" params={{p0: (<select value={recipe.foreground.version} onChange={e=>{
          if(recipe.version!==2)return
          const declaration=recipe.foreground.declaration
          if(e.target.value==='1')edit({...recipe,foreground:{schema:'storyforge.avg.foreground-policy',version:1,method:'reserved-magenta',reservedColor:'#FF00FF',subjectUsesReservedColor:false,algorithm:DECLARED_MAGENTA_ALPHA_MATTING_ID_V1,declaration}})
          else if(e.target.value==='2')edit({...recipe,foreground:{schema:'storyforge.avg.foreground-policy',version:2,method:'reserved-magenta',reservedColor:'#FF00FF',subjectUsesReservedColor:false,algorithm:AVG_FOREGROUND_BOUNDARY_UNMIX_ID_V2,declaration}})
          else if(e.target.value==='3')edit({...recipe,foreground:{schema:'storyforge.avg.foreground-policy',version:3,method:'estimated-magenta-family',reservedColor:'#FF00FF',subjectUsesReservedColor:false,algorithm:AVG_FOREGROUND_ESTIMATED_MAGENTA_ID_V3,declaration}})
          else if(e.target.value==='4')edit({...recipe,foreground:{schema:'storyforge.avg.foreground-policy',version:4,method:'local-sam2-box-matting',algorithm:AVG_FOREGROUND_SAM2_MATTING_ID_V4,
            model:'sam2.1-hiera-tiny',modelRevision:AVG_FOREGROUND_SAM2_MODEL_REVISION_V4,checkpointSha256:AVG_FOREGROUND_SAM2_CHECKPOINT_SHA256_V4,
            promptStrategy:AVG_FOREGROUND_SAM2_PROMPT_STRATEGY_V4,mattingMethod:AVG_FOREGROUND_SAM2_MATTING_METHOD_V4,declaration}})
          else if(e.target.value==='5')edit({...recipe,foreground:{schema:'storyforge.avg.foreground-policy',version:5,method:'local-sam2-box-anchor-matting',algorithm:AVG_FOREGROUND_SAM2_MATTING_ID_V5,
            model:'sam2.1-hiera-tiny',modelRevision:AVG_FOREGROUND_SAM2_MODEL_REVISION_V4,checkpointSha256:AVG_FOREGROUND_SAM2_CHECKPOINT_SHA256_V4,
            promptStrategy:AVG_FOREGROUND_SAM2_PROMPT_STRATEGY_V5,mattingMethod:AVG_FOREGROUND_SAM2_MATTING_METHOD_V4,qualityGate:AVG_FOREGROUND_SAM2_QUALITY_GATE_V5,declaration}})
          else if(e.target.value==='6')edit({...recipe,foreground:{schema:'storyforge.avg.foreground-policy',version:6,method:'local-sam2-neutral-background-matting',algorithm:AVG_FOREGROUND_SAM2_MATTING_ID_V6,
            model:'sam2.1-hiera-tiny',modelRevision:AVG_FOREGROUND_SAM2_MODEL_REVISION_V4,checkpointSha256:AVG_FOREGROUND_SAM2_CHECKPOINT_SHA256_V4,
            promptStrategy:AVG_FOREGROUND_SAM2_PROMPT_STRATEGY_V5,mattingMethod:AVG_FOREGROUND_SAM2_MATTING_METHOD_V6,qualityGate:AVG_FOREGROUND_SAM2_QUALITY_GATE_V6,backgroundRule:AVG_FOREGROUND_SAM2_NEUTRAL_RULE_V6,declaration}})
        }}><option value={1}><SfProjectMessage id="/source_7a2d9d8bc5089ca7844d11e9" /></option><option value={2}><SfProjectMessage id="/source_ccb6448fe51c5433fab34393" /></option>
          <option value={3}><SfProjectMessage id="/source_08bbfc3d85ebccc5827e97b7" /></option><option value={4} disabled={!supportsAvgSam2ForegroundRequirementV4(r)}><SfProjectMessage id="/source_185dd9c185dc3e8ec1e6334f" /></option>
          <option value={5} disabled={!supportsAvgSam2ForegroundRequirementV4(r)}><SfProjectMessage id="/source_5f83c5402d885ca70376f91a" /></option>
          <option value={6} disabled={!supportsAvgSam2ForegroundRequirementV4(r)}><SfProjectMessage id="/source_2e16e2a221d74345543e03a3" /></option></select>)}} /></label>
        {recipe.foreground.version===2&&<p><SfProjectMessage id="/source_d06ff29c4649bf82be9e01bd" /></p>}
        {recipe.foreground.version===3&&<p><SfProjectMessage id="/source_9bbbfe06addfb09b1ed65ee9" /></p>}
        {recipe.foreground.version===4&&<p><SfProjectMessage id="/source_8a98e296318f233ce250b511" /></p>}
        {recipe.foreground.version===5&&<p><SfProjectMessage id="/source_1ef5c4c72624f3d32abc29c4" /></p>}
        {recipe.foreground.version===6&&<p><SfProjectMessage id="/source_a9d6f8ad3969a35a609561eb" /></p>}
        <label>{sam2?<SfProjectMessage2 id="/source_49cfa6cb61f4ebca03ceefb5" />:<SfProjectMessage2 id="/source_933197d0e31602230096bb73" />}<textarea maxLength={2000} value={recipe.foreground.declaration}
          onChange={e=>{if(recipe.version===2)edit({...recipe,foreground:{...recipe.foreground,declaration:e.target.value}})}}/></label></>}
      {recipe.version===3?<p><SfProjectMessage id="/source_e0289171d66f9536fb386aa9" params={{p0: (recipe.baseReference.assetVersion), p1: (recipe.width), p2: (recipe.height), p3: (recipe.regions.length)}} /></p>:<>
      <label><SfProjectMessage id="/source_d3f9ae418f79405d611999bb" params={{p0: (<input type="number" min={32} max={4096} value={recipe.width} onChange={e=>edit({...recipe,width:Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_2a10540cc9086a6a15b268c8" params={{p0: (<input type="number" min={32} max={4096} value={recipe.height} onChange={e=>edit({...recipe,height:Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_e9d6c5515c68c2f2809eac91" params={{p0: (<select value={recipe.fit} onChange={e=>edit({...recipe,fit:e.target.value as 'contain'|'cover'})}><option value="contain"><SfProjectMessage id="/source_25371b137dfcb24e4e685b14" /></option><option value="cover"><SfProjectMessage id="/source_1b4b925c5a2142f0939f6efb" /></option></select>)}} /></label>
      <label><SfProjectMessage id="/source_f2ba7dda8586a9375330bed4" params={{p0: (<select value={recipe.anchor.x} onChange={e=>edit({...recipe,anchor:{...recipe.anchor,x:Number(e.target.value)}})}><option value={0}><SfProjectMessage id="/source_6548f6b58c5bd73739b33ee5" /></option><option value={5000}><SfProjectMessage id="/source_4cc3885c182e419c8710d684" /></option><option value={10000}><SfProjectMessage id="/source_be92a99ec4485816f5743fe8" /></option></select>)}} /></label>
      <label><SfProjectMessage id="/source_333a16d18152f87852986113" params={{p0: (<select value={recipe.anchor.y} onChange={e=>edit({...recipe,anchor:{...recipe.anchor,y:Number(e.target.value)}})}><option value={0}><SfProjectMessage id="/source_c40d3bf9f2326547e4eb474b" /></option><option value={5000}><SfProjectMessage id="/source_4cc3885c182e419c8710d684" /></option><option value={10000}><SfProjectMessage id="/source_91c7473cf87b663c2aeb7265" /></option></select>)}} /></label>
      <label><SfProjectMessage id="/source_4370f5d9c536929667dcfc92" params={{p0: (<input type="checkbox" checked={!!recipe.crop} onChange={e=>edit({...recipe,crop:e.target.checked?{x:0,y:0,width:10000,height:10000}:null})}/>)}} /></label>
      {recipe.crop&&(['x','y','width','height'] as const).map((field,index)=><label key={field}>{[getSfHelperCopy().text("/source_445816fcdf4e61a257f811a0"),getSfHelperCopy().text("/source_a5e05c820c9e26bfae54a887"),getSfHelperCopy().text("/source_b57e8f9aa49104de9687dffc"),getSfHelperCopy().text("/source_b79a5726ee926d72144a97ea")][index]}<input type="number" min={field==='width'||field==='height'?0.01:0} max={100} step={0.01} value={recipe.crop![field]/100} onChange={e=>edit({...recipe,crop:{...recipe.crop!,[field]:Math.round(Number(e.target.value)*100)}})}/></label>)}
      <label><SfProjectMessage id="/source_d174204d84e4362db9f734ff" params={{p0: (<input type="checkbox" checked={!!recipe.background} disabled={recipe.version===2} onChange={e=>edit({...recipe,background:e.target.checked?{red:255,green:255,blue:255,alpha:255}:null})}/>)}} /></label>
      {recipe.background&&(['red','green','blue','alpha'] as const).map((field,index)=><label key={field}>{[getSfHelperCopy().text("/source_be40a45f997ebd8070a871bd"),getSfHelperCopy().text("/source_fad68e060ff8a2a7128eacd0"),getSfHelperCopy().text("/source_afd93bb32bae7aa340aaf260"),getSfHelperCopy().text("/source_96036711e1fdc859f197493a")][index]}<input type="number" min={0} max={255} value={recipe.background![field]} onChange={e=>edit({...recipe,background:{...recipe.background!,[field]:Number(e.target.value)}})}/></label>)}
      </>}
      {!regionTemplate&&<label><SfProjectMessage id="/source_226317233094933e3eeb513a" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_a3f59ee90caaee52da4a6be3")} value={recipe.declaration} maxLength={2000} onChange={e=>edit({...recipe,declaration:e.target.value})}/>)}} /></label>}
      <p><SfProjectMessage id="/source_356054e8dcac59f846fb3cdb" params={{p0: (r.width), p1: (r.height)}} /></p>
      <button className="lf-action" disabled={!dirty||!recipe.declaration.trim()||recipe.version===2&&!recipe.foreground.declaration.trim()||recipe.version===3&&!regionValid} onClick={()=>save()}><SfProjectMessage id="/source_a10ddf31dae9bc0d9e0add0a" /></button>
      <button className="lf-action" disabled={dirty||!plan?.entries.some(e=>e.requirementKey===key)} onClick={()=>save(true)}><SfProjectMessage id="/source_8acf90501c8fa27b37e6dd31" /></button>
      <button className="lf-action" disabled={!dirty} onClick={()=>{setDirty(false);setRecipe(initial(requirements,plan,key))}}><SfProjectMessage id="/source_4cdbf6ed296996e7f5c97271" /></button>
    </fieldset>
    {!!plan?.entries.length&&<details><summary><SfProjectMessage id="/source_c883b09d9565e4bc2ce08d77" params={{p0: (plan.entries.length)}} /></summary><pre>{savedJson}</pre></details>}
  </section>
}
