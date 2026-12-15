import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import type { ProjectUiMessage as SfNoticeMessage } from '../../i18n/project-message-state'
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { FrozenRuntimeMediaAssetV2, WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { AvgCharacterFamilyPlanV1, AvgCharacterFamilyProposalV1 } from '../../lib/avg/character-family-contract'
import { prepareAvgCharacterFamilyProposalV1, saveAvgCharacterFamilyBatchDraftV1 } from '../../lib/avg/character-family-service'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { readAvgGeneratedReferenceImageV1 } from '../../lib/avg/media-generated-reference'
import GeneratedReferencePicker from './GeneratedReferencePicker'
import MediaAssetPreview from './MediaAssetPreview'
import { hasAvgCharacterFamilyReservedBackdropV1,setAvgCharacterFamilyReservedBackdropV1,buildAvgCharacterFamilyForegroundProcessingPlan } from '../../lib/avg/character-family-foreground'
import { AVG_RESERVED_MAGENTA_INVARIANT_V1,AVG_RESERVED_MAGENTA_FORBIDDEN_V1 } from '../../lib/avg/image-foreground-contract'
import { parseAvgImageProcessingPlan,type AvgImageProcessingPlan } from '../../lib/avg/image-processing-contract'

type Form=Omit<AvgCharacterFamilyPlanV1,'baseline'>&{baseline:AvgCharacterFamilyPlanV1['baseline']|null}
function initial(workspace:AvgAuthorWorkspaceV1):Form{
  const saved=workspace.mediaBatch?.characterFamily?.proposal.plan
  if(saved)return structuredClone(saved)
  const character=workspace.systemPlan.characters[0],script=workspace.scripts[0]
  return {schema:'storyforge.avg.character-family-plan',version:1,familyKey:`character.${character?.key??'new'}`,revision:1,subjectKey:character?.key??'',
    name:character?.displayName??'',baseline:null,stylePrompt:'',identityInvariants:[''],negativePrompt:'',forbiddenDepictions:[],allowedChange:'',
    width:576,height:768,resolutionTier:'1K',alpha:'required',variants:[{variantKey:'v1',name:'',mediaKind:'character-expression',changeDescription:'',sceneKey:script?.sceneKey??'',lineKey:script?.lines[0]?.lineKey??''}]}
}
function baselineOf(asset:FrozenRuntimeMediaAssetV2):NonNullable<Form['baseline']>{
  if(!['image/png','image/jpeg','image/webp'].includes(asset.mimeType))throw new SfProjectCopyError("/source_0849a117525d37adab4b9e59", '家族基准只接受 PNG、JPEG 或 WebP')
  return {assetKey:asset.assetKey,assetVersion:asset.version,contentHash:asset.contentHash,mimeType:asset.mimeType as NonNullable<Form['baseline']>['mimeType'],byteSize:asset.byteSize,license:asset.license}
}
function savedForegroundDeclaration(workspace:AvgAuthorWorkspaceV1){
  const keys=new Set(workspace.mediaBatch?.characterFamily?workspace.mediaBatch.requirements.map(r=>r.requirementKey):[])
  const entry=workspace.imageProcessing?.entries.find(e=>keys.has(e.requirementKey)&&e.recipe.version===2)
  return entry?.recipe.version===2?entry.recipe.foreground.declaration:''
}
function savedForegroundVersion(workspace:AvgAuthorWorkspaceV1):0|1|2|3{
  const keys=new Set(workspace.mediaBatch?.characterFamily?workspace.mediaBatch.requirements.map(r=>r.requirementKey):[])
  const versions=new Set((workspace.imageProcessing?.entries??[]).filter(e=>keys.has(e.requirementKey)&&e.recipe.version===2)
    .map(e=>e.recipe.version===2?e.recipe.foreground.version:1))
  if(versions.size>1)return 0
  if(versions.has(3))return 3
  return versions.has(2)?2:1
}

/** An author-owned shared identity plan. No professional story/art generation
 * role is implied; provider work continues through the ordinary media Harness. */
export default function CharacterFamilyPanel({scope,view,workspace,disabled,visible,onPending,onAction,onReload,onNotice}:{
  scope:WorkspaceScope;view:Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>;workspace:AvgAuthorWorkspaceV1;disabled:boolean;visible:boolean;
  onPending:(pending:boolean)=>void;onAction:(task:()=>Promise<void>)=>Promise<void>;onReload:()=>Promise<void>;onNotice:(notice:SfNoticeMessage)=>void
}){
  const sfProjectCopy = useSfProjectCopy()

  const savedJson=JSON.stringify(workspace.mediaBatch?.characterFamily??null)
  const [form,setForm]=useState<Form>(()=>initial(workspace)),[pending,setPending]=useState(false)
  const [proposal,setProposal]=useState<AvgCharacterFamilyProposalV1|null>(null),[external,setExternal]=useState(false),[derivative,setDerivative]=useState(false)
  const [preview,setPreview]=useState<FrozenRuntimeMediaAssetV2|null>(null),[declaration,setDeclaration]=useState('')
  const [foregroundDeclaration,setForegroundDeclaration]=useState(()=>savedForegroundDeclaration(workspace))
  const [foregroundVersion,setForegroundVersion]=useState<0|1|2|3>(()=>savedForegroundVersion(workspace))
  useEffect(()=>{setForm(initial(workspace));setPending(false);setProposal(null);setExternal(false);setDerivative(false);setPreview(null);setForegroundDeclaration(savedForegroundDeclaration(workspace))},[savedJson,scope.workId]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{onPending(pending)},[pending,onPending])
  useEffect(()=>{if(!pending)setForegroundVersion(savedForegroundVersion(workspace))},[workspace,pending])
  const change=(patch:Partial<Form>)=>{setForm(old=>({...old,...patch}));setPending(true);setProposal(null);setExternal(false);setDerivative(false)}
  const variant=(index:number,patch:Partial<Form['variants'][number]>)=>change({variants:form.variants.map((value,i)=>i===index?{...value,...patch}:value)})
  const images=view.media.items.map(row=>row.asset).filter(asset=>asset.mimeType.startsWith('image/')&&asset.byteSize<=8*1024*1024)
  const makePlan=()=>({...form,baseline:form.baseline!,identityInvariants:form.identityInvariants.map(s=>s.trim()).filter(Boolean),forbiddenDepictions:form.forbiddenDepictions.map(s=>s.trim()).filter(Boolean)})
  const foreground=hasAvgCharacterFamilyReservedBackdropV1(form)
  const proposedProcessing=proposal&&foreground&&foregroundVersion!==0?buildAvgCharacterFamilyForegroundProcessingPlan(proposal.plan,foregroundDeclaration,foregroundVersion):undefined
  const processingForSave=():AvgImageProcessingPlan|null|undefined=>{
    if(proposedProcessing)return proposedProcessing
    const old=workspace.mediaBatch?.characterFamily?.proposal.plan,processing=workspace.imageProcessing
    if(!old||!hasAvgCharacterFamilyReservedBackdropV1(old)||!processing)return undefined
    const keys=new Set(workspace.mediaBatch!.requirements.map(r=>r.requirementKey))
    if(!processing.entries.some(e=>keys.has(e.requirementKey)&&e.recipe.version===2))return undefined
    const entries=processing.entries.filter(e=>!keys.has(e.requirementKey)||e.recipe.version===1)
    return entries.length?parseAvgImageProcessingPlan({schema:processing.schema,version:entries.some(e=>e.recipe.version===2)?2:1,entries}):null
  }
  return <section aria-label={sfProjectCopy.text("/source_c91a95d3b2da68218f025b4a")}><h5><SfProjectMessage id="/source_3e59f536a87e1931806a8b35" /></h5>
    <p><SfProjectMessage id="/source_a7dda68ed77aba3b0c1a464c" /></p>
    <fieldset className="avg-form" disabled={disabled}>
      <label><SfProjectMessage id="/source_a01e8dabe5469186968e7099" params={{p0: (<select value={form.subjectKey} onChange={e=>{const person=workspace.systemPlan.characters.find(c=>c.key===e.target.value);change({subjectKey:e.target.value,name:person?.displayName??'',familyKey:`character.${e.target.value}`})}}>{workspace.systemPlan.characters.map(c=><option key={c.key} value={c.key}>{c.displayName}</option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_b69d8c3a50d509c12aa9e499" params={{p0: (<input value={form.familyKey} maxLength={50} onChange={e=>change({familyKey:e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_88969eeca0f824c84c139b5e" params={{p0: (<input type="number" min={1} max={1000000} value={form.revision} onChange={e=>change({revision:Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_41a8e11c1fa83af2ac4d52c3" params={{p0: (<input value={form.name} maxLength={100} onChange={e=>change({name:e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_6546d5398c5cf09e7c076c68" params={{p0: (<select value={form.baseline&&!form.baseline.generatedSource?form.baseline.assetKey:''} onChange={e=>{const asset=images.find(asset=>asset.assetKey===e.target.value);change({baseline:asset?baselineOf(asset):null});setPreview(asset??null)}}><option value=""><SfProjectMessage2 id="/source_fee1e44469747a3414d3adcc" /></option>{images.map(asset=><option key={asset.assetKey} value={asset.assetKey}>{asset.name}</option>)}</select>)}} /></label>
      <GeneratedReferencePicker scope={scope} disabled={disabled} visible={visible} refreshKey={`${view.details?.build?.id??''}:${view.details?.build?.stateRevision??''}`} onAction={onAction}
        onSelect={value=>{change({baseline:value?{...baselineOf(value.asset),generatedSource:value.source}:null});setPreview(value?.asset??null)}}/>
      {form.baseline&&<><p><SfProjectMessage id="/source_e131b39734b07e323e8b97cf" params={{p0: (form.baseline.assetKey), p1: (form.baseline.contentHash.slice(0,12)), p2: (form.baseline.license)}} /></p>
        {form.baseline.generatedSource&&!preview&&<button className="lf-action" onClick={()=>void onAction(async()=>{const image=await readAvgGeneratedReferenceImageV1({scope,source:form.baseline!.generatedSource!});setPreview(image.asset)})}><SfProjectMessage id="/source_c969dca0d564ebc96534ee1c" /></button>}</>}
      {visible&&preview&&<MediaAssetPreview key={`${preview.assetKey}:${preview.contentHash}`} scope={scope} asset={preview} generatedSource={form.baseline?.generatedSource}/>}
      <label><SfProjectMessage id="/source_6632d84985cd3ec2ab6d3cbd" params={{p0: (<textarea value={form.stylePrompt} maxLength={7000} onChange={e=>change({stylePrompt:e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_cd55825eaaa9e76eec61f3a9" params={{p0: (<textarea value={form.identityInvariants.filter(text=>!foreground||text!==AVG_RESERVED_MAGENTA_INVARIANT_V1).join('\n')}
        onChange={e=>change({identityInvariants:[...e.target.value.split('\n'),...(foreground?[AVG_RESERVED_MAGENTA_INVARIANT_V1]:[])]})}/>)}} /></label>
      <label><SfProjectMessage id="/source_52525b019a0b0e3bfc50ea06" params={{p0: (<textarea value={form.allowedChange} maxLength={300} onChange={e=>change({allowedChange:e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_bc26def27abfb6a421696aec" params={{p0: (<textarea value={form.negativePrompt} maxLength={3000} onChange={e=>change({negativePrompt:e.target.value})}/>)}} /></label>
      <label><SfProjectMessage id="/source_e39a082d2dfc168186c14312" params={{p0: (<textarea value={form.forbiddenDepictions.filter(text=>!foreground||text!==AVG_RESERVED_MAGENTA_FORBIDDEN_V1).join('\n')}
        onChange={e=>change({forbiddenDepictions:[...e.target.value.split('\n'),...(foreground?[AVG_RESERVED_MAGENTA_FORBIDDEN_V1]:[])]})}/>)}} /></label>
      <label><SfProjectMessage id="/source_68c6220a8fde46fad8d4159e" params={{p0: (<input type="number" min={320} max={8192} value={form.width} onChange={e=>change({width:Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_9b865a5a136534e10008bb25" params={{p0: (<input type="number" min={320} max={8192} value={form.height} onChange={e=>change({height:Number(e.target.value)})}/>)}} /></label>
      <label><SfProjectMessage id="/source_03fe85388f24c6509b3467de" params={{p0: (<select value={form.resolutionTier} onChange={e=>change({resolutionTier:e.target.value as Form['resolutionTier']})}><option>1K</option><option>2K</option></select>)}} /></label>
      <label><SfProjectMessage id="/source_c64ed405ef41fce303456218" params={{p0: (<input type="checkbox" checked={form.alpha==='required'} onChange={e=>change(e.target.checked?{alpha:'required'}:setAvgCharacterFamilyReservedBackdropV1({...form,alpha:'not-required'},false))}/>)}} /></label>
      <label><SfProjectMessage id="/source_74908be69d485b13e50076fa" params={{p0: (<input type="checkbox" checked={foreground} disabled={form.alpha!=='required'}
        onChange={e=>change(setAvgCharacterFamilyReservedBackdropV1(form,e.target.checked))}/>)}} /></label>
      {foreground&&<><p><SfProjectMessage id="/source_2d977e819d8b1218f447d238" /></p>
        <label><SfProjectMessage id="/source_a0917b5754711ba1a348fa7b" params={{p0: (<select value={foregroundVersion} onChange={e=>{
          if(e.target.value!=='1'&&e.target.value!=='2'&&e.target.value!=='3')return
          setForegroundVersion(Number(e.target.value) as 1|2|3);change({})
        }}>{foregroundVersion===0&&<option value={0}><SfProjectMessage id="/source_75d0eac9c89b279d544ef7ea" /></option>}
          <option value={1}><SfProjectMessage id="/source_7a2d9d8bc5089ca7844d11e9" /></option><option value={2}><SfProjectMessage id="/source_ccb6448fe51c5433fab34393" /></option>
          <option value={3}><SfProjectMessage id="/source_08bbfc3d85ebccc5827e97b7" /></option></select>)}} /></label>
        {foregroundVersion===2&&<p><SfProjectMessage id="/source_b45d1a29c757993ca034e44b" /></p>}
        {foregroundVersion===3&&<p><SfProjectMessage id="/source_058ae2a45d0bf77be98feea1" /></p>}
        <label><SfProjectMessage id="/source_d935af64019bdf25417bf50e" params={{p0: (<textarea maxLength={2000} value={foregroundDeclaration}
          onChange={e=>{setForegroundDeclaration(e.target.value);change({})}}/>)}} /></label></>}
      {!foreground&&workspace.imageProcessing?.entries.some(e=>e.recipe.version===2)&&workspace.mediaBatch?.characterFamily
        &&<p><SfProjectMessage id="/source_225ddd86f2324d86b7917053" /></p>}
      {form.variants.map((v,index)=><fieldset key={index} className="avg-form"><legend><SfProjectMessage id="/source_e9d54540b12d1bc68abbea6d" params={{p0: (index+1)}} /></legend>
        <label><SfProjectMessage id="/source_adf595c3985f4770762b6e07" params={{p0: (<input value={v.variantKey} onChange={e=>variant(index,{variantKey:e.target.value})}/>)}} /></label>
        <label><SfProjectMessage id="/source_17fdb156af68316e774d67c4" params={{p0: (<input value={v.name} maxLength={80} onChange={e=>variant(index,{name:e.target.value})}/>)}} /></label>
        <label><SfProjectMessage id="/source_c70e11985cf19743c7ce2dc7" params={{p0: (<select value={v.mediaKind} onChange={e=>variant(index,{mediaKind:e.target.value as typeof v.mediaKind})}><option value="character-expression"><SfProjectMessage id="/source_c762ed73d49bee83bae7d83a" /></option><option value="character-pose"><SfProjectMessage id="/source_c8228f7c40cd1384d00b6abd" /></option></select>)}} /></label>
        <label><SfProjectMessage id="/source_777b9aeaff118d5143091374" params={{p0: (<textarea value={v.changeDescription} maxLength={1500} onChange={e=>variant(index,{changeDescription:e.target.value})}/>)}} /></label>
        <label><SfProjectMessage id="/source_358911fce1ed589989cf1e8b" params={{p0: (<select value={v.sceneKey} onChange={e=>variant(index,{sceneKey:e.target.value,lineKey:workspace.scripts.find(s=>s.sceneKey===e.target.value)?.lines[0]?.lineKey??''})}>{workspace.systemPlan.scenes.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_2ffe927814635cb027eafe57" params={{p0: (<select value={v.lineKey} onChange={e=>variant(index,{lineKey:e.target.value})}>{workspace.scripts.find(s=>s.sceneKey===v.sceneKey)?.lines.map(line=><option key={line.lineKey} value={line.lineKey}>{line.text}</option>)}</select>)}} /></label>
        <button className="lf-action" onClick={()=>change({variants:form.variants.filter((_,i)=>i!==index)})}><SfProjectMessage id="/source_69a3a04c6ba2cc779fb80e47" /></button>
      </fieldset>)}
      <button className="lf-action" disabled={form.variants.length>=8} onClick={()=>{let key=`v${form.variants.length+1}`;while(form.variants.some(v=>v.variantKey===key))key=`${key}a`;const next=workspace.scripts.flatMap(s=>s.lines.map(line=>({sceneKey:s.sceneKey,lineKey:line.lineKey}))).find(line=>!form.variants.some(v=>v.sceneKey===line.sceneKey&&v.lineKey===line.lineKey));change({variants:[...form.variants,{variantKey:key,name:'',mediaKind:'character-expression',changeDescription:'',sceneKey:next?.sceneKey??'',lineKey:next?.lineKey??''}]})}}><SfProjectMessage id="/source_32d61d4e4ffdcd280ac2bf59" /></button>
      <button className="lf-action" disabled={!form.baseline||foreground&&(!foregroundDeclaration.trim()||foregroundVersion===0)} onClick={()=>void onAction(async()=>{
        const plan=makePlan();if(foreground){if(foregroundVersion===0)throw new SfProjectCopyError("/source_6c8bcdefa265a30f7675eb32", '[avg-family] 请明确选择本批边缘处理方式');buildAvgCharacterFamilyForegroundProcessingPlan(plan,foregroundDeclaration,foregroundVersion)}
        const reviewed=await prepareAvgCharacterFamilyProposalV1({scope,expectedDraftRevision:view.draft.revision,plan});setProposal(reviewed);setExternal(false);setDerivative(false);setPending(true)
      })}><SfProjectMessage id="/source_d1ec006111a1ef114e752eba" /></button>
      {proposal&&<section aria-label={sfProjectCopy.text("/source_9163982d2acbd3b3e9246867")}><p><SfProjectMessage id="/source_698a03b6fa2cfd6a5df18426" params={{p0: (proposal.plan.variants.length), p1: (proposal.proposalHash.slice(0,12))}} /></p>
        {workspace.mediaBatch&&!workspace.mediaBatch.characterFamily&&<p><SfProjectMessage id="/source_e9b47dc0e254393c40c818bd" /></p>}
        {workspace.mediaBatch?.characterFamily?.proposal.plan.familyKey===proposal.plan.familyKey&&<p><SfProjectMessage id="/source_1fb6f625e997e91e7eb30db2" /></p>}
        <details><summary><SfProjectMessage id="/source_e750d5f795eae4a557b37dd2" /></summary><pre>{JSON.stringify(proposal,null,2)}</pre></details>
        {proposedProcessing&&<p><SfProjectMessage id="/source_6d731273824e27eec1f6f7f3" params={{p0: (proposedProcessing.entries.length), p1: (proposal.plan.width), p2: (proposal.plan.height)}} /></p>}
        <label><SfProjectMessage id="/source_6d0eb6b46cda73008929831d" params={{p0: (<input type="checkbox" checked={external} onChange={e=>setExternal(e.target.checked)}/>)}} /></label>
        <label><SfProjectMessage id="/source_1a7266d8f8eb7dd7de34edc2" params={{p0: (<input type="checkbox" checked={derivative} onChange={e=>setDerivative(e.target.checked)}/>)}} /></label>
        <label><SfProjectMessage id="/source_32fd5959bb84397855b4cd38" params={{p0: (<textarea value={declaration} maxLength={2000} onChange={e=>{setDeclaration(e.target.value);setExternal(false);setDerivative(false)}}/>)}} /></label>
        <button className="lf-action" disabled={!external||!derivative||!declaration.trim()} onClick={()=>void onAction(async()=>{
          const imageProcessing=processingForSave()
          await saveAvgCharacterFamilyBatchDraftV1({scope,expectedDraftRevision:view.draft.revision,proposal,...(imageProcessing===undefined?{}:{imageProcessing}),approval:{proposalHash:proposal.proposalHash,providerInputAllowed:external,derivativeUseAllowed:derivative,declaration}})
          await onReload();setPending(false);setProposal(null);setExternal(false);setDerivative(false);onNotice(new SfProjectCopyText("/source_6a4d19b81f0f8ffe5e9d24b3", '人物家族需求与准确授权已保存；到制作页核对方案并开始后，再逐张生成、选用与确认演出。'))
        })}><SfProjectMessage id="/source_7a47c77c7229e61016bacd19" /></button>
      </section>}
    </fieldset>
    <button className="lf-action" disabled={disabled||!pending} onClick={()=>{setForm(initial(workspace));setProposal(null);setExternal(false);setDerivative(false);setPending(false);setPreview(null);setForegroundDeclaration(savedForegroundDeclaration(workspace));setForegroundVersion(savedForegroundVersion(workspace))}}><SfProjectMessage id="/source_501d725a792b2049e63a5eba" /></button>
  </section>
}
