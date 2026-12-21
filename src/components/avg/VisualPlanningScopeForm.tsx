import { getLang } from '../../i18n'
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfProjectCopy3 } from "../../i18n/project-copy-react"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect, useState } from 'react'
import type { WorkspaceScope } from '../../lib/types'
import type { AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import type { AvgVisualPlanningDraftV4,AvgVisualPlanningDraftV5 } from '../../lib/avg/visual-planning-workspace'
import type { AvgVisualPlanningScopeV2 } from '../../lib/avg/visual-planning-contract-v2'
import { parseAvgMediaReferencesV2 } from '../../lib/avg/media-reference-contract-v2'
import type { AvgVisualPlanningScopeV1, AvgVisualRequirementTemplateV1 } from '../../lib/avg/visual-planning-contract'
import type { readAvgAssemblyWorkspaceV1 } from '../../lib/avg/assembly-service'
import { parseAvgMediaReferencesV1 } from '../../lib/avg/media-reference-contract'
import { avgVisualFormReferenceV4,avgVisualFormReferenceV5,createAvgVisualFormTemplateV4,pruneAvgVisualFormReferences,replaceAvgVisualFormReference,type AvgVisualFormDraft, type AvgVisualFormPurposeV4 } from '../../lib/avg/visual-planning-form'
import GeneratedReferencePicker from './GeneratedReferencePicker'

type View=Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
const lines=(s:string)=>s.split('\n')
const sameFamily=(a:AvgVisualRequirementTemplateV1,b:AvgVisualRequirementTemplateV1)=>a.subjectKind===b.subjectKind
  &&a.parameters.family.subjectKey===b.parameters.family.subjectKey&&a.parameters.family.familyKey===b.parameters.family.familyKey
function initial(workspace:AvgAuthorWorkspaceV1,prepared:AvgVisualPlanningScopeV1|AvgVisualPlanningScopeV2|undefined,version:4|5):AvgVisualFormDraft {
  if(prepared&&prepared.version!==(version===5?2:1))throw new SfProjectCopyError("/source_9b656c38fa9f7a611b2fedee", '[avg-visual-form] 保存方案与表单版本不一致')
  if(prepared){const {sourceInputHash:_hash,aspectRatio:_ratio,...value}=structuredClone(prepared);return value}
  return {schema:'storyforge.avg.visual-planning-scope',version:version===5?2:1,batchKey:`visual.batch.${crypto.randomUUID()}`,revision:1,
    templates:[createAvgVisualFormTemplateV4(workspace,'background', {}, getLang())],referenceCatalog:[]}
}

/** Author intent form only; no provider, formal adoption or media binding. */
export default function VisualPlanningScopeForm({scope,workspace,view,prepared,version=4,disabled,visible,onPending,onPrepare,onAction,onCancel}:{
  scope:WorkspaceScope;workspace:AvgAuthorWorkspaceV1;view:View;prepared?:AvgVisualPlanningScopeV1|AvgVisualPlanningScopeV2;version?:4|5;disabled:boolean;visible:boolean;
  onPending:(value:boolean)=>void;onPrepare:(value:AvgVisualPlanningDraftV4|AvgVisualPlanningDraftV5)=>Promise<void>;onAction:(action:()=>Promise<void>)=>Promise<void>;onCancel:()=>void
}){
  const sfProjectCopy3 = useSfProjectCopy3()

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [draft,setDraft]=useState(()=>initial(workspace,prepared,version)),[pending,setPending]=useState(false)
  const [external,setExternal]=useState(false),[derivative,setDerivative]=useState(false),[generatedFor,setGeneratedFor]=useState<string|null>(null)
  useEffect(()=>{onPending(pending);return()=>onPending(false)},[pending,onPending])
  const change=(value:AvgVisualFormDraft)=>{setDraft(value);setPending(true);setExternal(false);setDerivative(false);setGeneratedFor(null)}
  const edit=(key:string,mutate:(t:AvgVisualRequirementTemplateV1)=>void)=>{
    const next=structuredClone(draft);mutate(next.templates.find(t=>t.parameters.requirementKey===key)!);change(next)
  }
  const images=view.media.items.map(r=>r.asset).filter(a=>['image/png','image/jpeg','image/webp'].includes(a.mimeType))
  const items=workspace.systemPlan.version===2?workspace.systemPlan.inventory.items:[]
  const nextItem=(slots:('icon'|'detail')[])=>items.flatMap(item=>[null,...item.variants.map(v=>v.key)].map(itemVariantKey=>({subjectKey:item.key,itemVariantKey})))
    .find(target=>!draft.templates.some(t=>t.subjectKind==='prop'&&t.parameters.consumer.subjectKey===target.subjectKey
      &&t.parameters.itemVariantKey===target.itemVariantKey&&slots.includes(t.parameters.consumer.slot as 'icon'|'detail')))
  const commonStyle=draft.referenceCatalog.find(r=>r.reference.purpose==='style'&&draft.templates.every(t=>t.allowedReferenceKeys.includes(r.referenceKey)))
  const familyKeys=(key:string)=>{const selected=draft.templates.find(t=>t.parameters.requirementKey===key)!
    return draft.templates.filter(t=>sameFamily(t,selected)).map(t=>t.parameters.requirementKey)}
  const replaceReference=(key:string,reference:ReturnType<typeof avgVisualFormReferenceV4>|ReturnType<typeof avgVisualFormReferenceV5>|null)=>change(replaceAvgVisualFormReference(draft,
    key==='style'?draft.templates.map(t=>t.parameters.requirementKey):familyKeys(key),key==='style'?'style':'identity',reference))
  const add=(purpose:AvgVisualFormPurposeV4,paired=false)=>{
    const next=structuredClone(draft),kind=purpose==='pose'||purpose==='expression'?'character':purpose==='background'?'environment':'prop'
    const itemTarget=kind==='prop'?nextItem(paired?['icon','detail']:[purpose as 'icon'|'detail']):undefined
    const subject=kind==='character'?workspace.systemPlan.characters[0]?.key:itemTarget?.subjectKey
    if(kind==='prop'&&!subject)return
    const available=workspace.scripts.flatMap(s=>s.lines.map(l=>({sceneKey:s.sceneKey,lineKey:l.lineKey}))).find(beat=>!next.templates.some(t=>t.parameters.consumer.slot===(kind==='character'?'actor':'background')
      &&t.parameters.consumer.subjectKey===(kind==='character'?subject:beat.sceneKey)&&t.parameters.triggerBeatKey===beat.lineKey))
    for(const target of paired?['icon','detail'] as const:[purpose]){
      const t=createAvgVisualFormTemplateV4(workspace,target,{subjectKey:subject,sceneKey:available?.sceneKey,lineKey:available?.lineKey??null,itemVariantKey:itemTarget?.itemVariantKey}, getLang())
      const family=next.templates.find(other=>sameFamily(other,t))
      if(family&&kind==='character')Object.assign(t.parameters,{width:family.parameters.width,height:family.parameters.height,resolutionTier:family.parameters.resolutionTier,alpha:family.parameters.alpha})
      const refs=[...(commonStyle?[commonStyle.referenceKey]:[]),...(family?.allowedReferenceKeys.filter(k=>next.referenceCatalog.find(r=>r.referenceKey===k)?.reference.purpose==='identity')??[])]
      t.allowedReferenceKeys=t.requiredReferenceKeys=[...new Set(refs)];next.templates.push(t)
    }
    change(next)
  }
  const makeReference=version===5?avgVisualFormReferenceV5:avgVisualFormReferenceV4
  const valid=draft.templates.length>0&&draft.templates.every(t=>t.requiredDetails.some(v=>v.trim())&&t.parameters.name.trim()&&t.parameters.altText.trim()
    &&(t.parameters.consumer.domain!=='stage'||!!t.parameters.triggerBeatKey))
    &&draft.referenceCatalog.every(r=>!!r.reference.allowedChange.trim()&&(version!==5||'contentPolicy' in r.reference&&r.reference.contentPolicy.permittedFeatures.some(v=>v.trim())))&&(!draft.referenceCatalog.length||external&&derivative)
  return <fieldset className="avg-form" disabled={disabled}>
    <legend><SfProjectMessage id="/source_d903c13b8a7a82aeba30bc56" /></legend>
    <p><SfProjectMessage id="/source_02474602e4c16cb789a9b89e" params={{p0: (draft.templates.length)}} /></p>
    <label><SfProjectMessage id="/source_963dc3e932754902d4e6ebfc" params={{p0: (<select aria-label={sfProjectCopy.text("/source_7832359f4b1bc7e1863671c3")} value={commonStyle&&!commonStyle.reference.generatedSource?commonStyle.reference.assetKey:''} onChange={e=>{
      const asset=images.find(a=>a.assetKey===e.target.value);replaceReference('style',asset?makeReference(asset,'style'):null)
    }}><option value=""><SfProjectMessage id="/source_6dec0924a1c0457d75772317" /></option>{images.map(a=><option key={a.assetKey} value={a.assetKey}>{a.name}</option>)}</select>)}} /></label>
    <p><SfProjectMessage id="/source_53df6e3a8e01b84bdb1b661e" /></p>
    <button className="lf-action" onClick={()=>setGeneratedFor(generatedFor==='style'?null:'style')}><SfProjectMessage id="/source_bb10fa60d12be432193b2485" /></button>
    {commonStyle&&<label><SfProjectMessage id="/source_597f2b32201266373dae3d27" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_c36eff4c1fe2c24f1ab0a8dc")} value={commonStyle.reference.allowedChange} onChange={e=>{
      const next=structuredClone(draft);next.referenceCatalog.find(r=>r.referenceKey===commonStyle.referenceKey)!.reference.allowedChange=e.target.value;change(next)
    }}/>)}} /></label>}
    {draft.templates.map((t,index)=>{
      const p=t.parameters,c=p.consumer,key=p.requirementKey,stage=c.domain==='stage',character=t.subjectKind==='character',environment=t.subjectKind==='environment'
      const subjectOptions=character?workspace.systemPlan.characters.map(v=>({key:v.key,name:v.displayName})):environment?workspace.systemPlan.scenes.map(v=>({key:v.key,name:v.title})):items
      const item=items.find(v=>v.key===c.subjectKey),identity=draft.referenceCatalog.find(r=>r.reference.purpose==='identity'&&t.allowedReferenceKeys.includes(r.referenceKey))
      return <article className="avg-input-card" aria-label={sfProjectCopy2.text("/source_cea27644b75c4ef7bc9a4638", {p0: (`${(index+1)}`)})} key={key}><h5>{p.name}</h5>
        <label><SfProjectMessage id="/source_d4464218149b7d61ff43accb" params={{p0: (<input aria-label={sfProjectCopy.text("/source_d3977edbf604cf27c744b30d")} value={p.name} onChange={e=>edit(key,n=>{n.parameters.name=e.target.value})}/>)}} /></label>
        <label><SfProjectMessage id="/source_46dc4d9222d6f17e4372e802" params={{p0: (<input aria-label={sfProjectCopy.text("/source_4048bfe0d6a4f732ca5135e3")} value={p.altText} onChange={e=>edit(key,n=>{n.parameters.altText=e.target.value})}/>)}} /></label>
        <label>{environment?<SfProjectMessage2 id="/source_9242ccbd6b90a70ea1e4936b" />:character?<SfProjectMessage2 id="/source_1c5217daab8366310fea190f" />:<SfProjectMessage2 id="/source_29e8878c5708cbb424525e19" />}<select aria-label={environment?sfProjectCopy3.text("/source_9242ccbd6b90a70ea1e4936b"):character?sfProjectCopy3.text("/source_1c5217daab8366310fea190f"):sfProjectCopy3.text("/source_29e8878c5708cbb424525e19")} value={c.subjectKey} onChange={e=>edit(key,n=>{
          const q=n.parameters;q.consumer.subjectKey=q.family.subjectKey=e.target.value;q.family.familyKey=`visual.${n.subjectKind}.${e.target.value}`
          if(environment){q.consumer.sceneKey=e.target.value;q.triggerBeatKey=null}else if(!character)q.itemVariantKey=null
        })}>{subjectOptions.map(o=><option key={o.key} value={o.key}>{o.name}</option>)}</select></label>
        {character&&<><label><SfProjectMessage id="/source_755087257d35e6d1405842ed" params={{p0: (<select aria-label={sfProjectCopy.text("/source_9468433d13c874f76d154196")} value={p.mediaKind} onChange={e=>edit(key,n=>{n.parameters.mediaKind=e.target.value as 'character-pose'|'character-expression'})}><option value="character-pose"><SfProjectMessage id="/source_c8228f7c40cd1384d00b6abd" /></option><option value="character-expression"><SfProjectMessage id="/source_c762ed73d49bee83bae7d83a" /></option></select>)}} /></label>
          <label><SfProjectMessage id="/source_91ba95fff6c9cef5f0902bfe" params={{p0: (<select aria-label={sfProjectCopy.text("/source_e5fa17b252624b62ee422fa6")} value={c.sceneKey??''} onChange={e=>edit(key,n=>{n.parameters.consumer.sceneKey=e.target.value;n.parameters.triggerBeatKey=null})}>{workspace.systemPlan.scenes.map(s=><option key={s.key} value={s.key}>{s.title}</option>)}</select>)}} /></label></>}
        {stage&&<label><SfProjectMessage id="/source_1d14a9bd9cc8944b6e89584d" params={{p0: (<select aria-label={sfProjectCopy.text("/source_863f3b0ea421f08e42928ddf")} value={p.triggerBeatKey??''} onChange={e=>edit(key,n=>{n.parameters.triggerBeatKey=e.target.value||null})}><option value=""><SfProjectMessage id="/source_e808bd5dff8e0daa18f2649c" /></option>{workspace.scripts.find(s=>s.sceneKey===c.sceneKey)?.lines.map(l=><option key={l.lineKey} value={l.lineKey}>{l.text}</option>)}</select>)}} /></label>}
        {!stage&&<><p><SfProjectMessage id="/source_bd4eda5cd0d31ee9c45fe8c1" params={{p0: (c.slot==='icon'?getSfHelperCopy().text("/source_5630f14a37a5bce45d2fe0ec"):getSfHelperCopy().text("/source_3bc3ecece6a7a5444395c562"))}} /></p><label><SfProjectMessage id="/source_937657a04af8115426eeafdd" params={{p0: (<select aria-label={sfProjectCopy.text("/source_fa9c43da0033fb62700e070c")} value={p.itemVariantKey??''} onChange={e=>edit(key,n=>{n.parameters.itemVariantKey=e.target.value||null})}><option value=""><SfProjectMessage id="/source_3b1bc91ffedc7de030e93664" /></option>{item?.variants.map(v=><option key={v.key} value={v.key}>{v.name}</option>)}</select>)}} /></label></>}
        <label>{environment?<SfProjectMessage2 id="/source_c17cb28dac27f324b43dfad7" />:<SfProjectMessage2 id="/source_70bfd2ca9b1401b5ce57255a" />}<textarea aria-label={environment?sfProjectCopy3.text("/source_c17cb28dac27f324b43dfad7"):sfProjectCopy3.text("/source_70bfd2ca9b1401b5ce57255a")} value={t.requiredDetails.join('\n')} onChange={e=>edit(key,n=>{n.requiredDetails=lines(e.target.value)})}/></label>
        <label>{environment?<SfProjectMessage2 id="/source_818402e5646224b58dc3585c" />:<SfProjectMessage2 id="/source_a9958308595c20f950e1cfe8" />}<textarea aria-label={environment?sfProjectCopy3.text("/source_818402e5646224b58dc3585c"):sfProjectCopy3.text("/source_a9958308595c20f950e1cfe8")} value={t.forbiddenDepictions.join('\n')} onChange={e=>edit(key,n=>{n.forbiddenDepictions=lines(e.target.value)})}/></label>
        {(['width','height'] as const).map((field,i)=><label key={field}>{[getSfHelperCopy().text("/source_da287e734eed91757dae5a78"),getSfHelperCopy().text("/source_d616356f1a06f062f96d6d57")][i]}<input aria-label={[getSfHelperCopy().text("/source_da287e734eed91757dae5a78"),getSfHelperCopy().text("/source_d616356f1a06f062f96d6d57")][i]} type="number" min={320} max={8192} value={p[field]} onChange={e=>{
          const next=structuredClone(draft);for(const v of next.templates.filter(v=>character?sameFamily(v,t):v.parameters.requirementKey===key))v.parameters[field]=Number(e.target.value);change(next)
        }}/></label>)}
        <label><SfProjectMessage id="/source_15e02cf5de4d0ed866ff875c" params={{p0: (<select aria-label={sfProjectCopy.text("/source_95a99b0dd200b6f87e879b9a")} value={p.resolutionTier} onChange={e=>{const next=structuredClone(draft);for(const v of next.templates.filter(v=>character?sameFamily(v,t):v.parameters.requirementKey===key))v.parameters.resolutionTier=e.target.value as '1K'|'2K';change(next)}}><option>1K</option><option>2K</option></select>)}} /></label>
        {character&&<><label><SfProjectMessage id="/source_e1eccd44b533dab4f77fcf8d" params={{p0: (<input type="checkbox" checked={p.alpha==='required'} onChange={e=>{const next=structuredClone(draft);for(const v of next.templates.filter(v=>sameFamily(v,t)))v.parameters.alpha=e.target.checked?'required':'not-required';change(next)}}/>)}} /></label><p><SfProjectMessage id="/source_a5844a865d161060d7aa48fa" /></p></>}
        {!environment&&<><label><SfProjectMessage id="/source_c90fe54d4dbdaaf8194836c5" params={{p0: (<select aria-label={sfProjectCopy.text("/source_772ae72660426c23d25f5870")} value={identity&&!identity.reference.generatedSource?identity.reference.assetKey:''} onChange={e=>{const asset=images.find(a=>a.assetKey===e.target.value);replaceReference(key,asset?makeReference(asset,'identity'):null)}}><option value=""><SfProjectMessage id="/source_0a8522643d94d81702da1a47" /></option>{images.map(a=><option key={a.assetKey} value={a.assetKey}>{a.name}</option>)}</select>)}} /></label>
          <p><SfProjectMessage id="/source_bbe9cbf03f49c8cad33415a8" /></p>
          <button className="lf-action" onClick={()=>setGeneratedFor(generatedFor===key?null:key)}><SfProjectMessage id="/source_32472998d3b966e0a6d76a56" /></button>
          {identity&&<label><SfProjectMessage id="/source_230b5f9b0e7c1ad00ecffe6c" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_9fc31d4909b9f08a8c1aa4be")} value={identity.reference.allowedChange} onChange={e=>{const next=structuredClone(draft);next.referenceCatalog.find(r=>r.referenceKey===identity.referenceKey)!.reference.allowedChange=e.target.value;change(next)}}/>)}} /></label>}</>}
        {t.allowedReferenceKeys.map(k=>{const r=draft.referenceCatalog.find(r=>r.referenceKey===k);return r?<p key={k}><SfProjectMessage id="/source_27c6194daa60a66e000adcab" params={{p0: (r.reference.purpose), p1: (r.reference.assetKey), p2: (r.reference.contentHash.slice(0,12)), p3: (r.reference.license)}} /></p>:<p role="alert" key={k}><SfProjectMessage id="/source_2906ae7b51711c75eea07000" /></p>})}
        <button className="lf-action" onClick={()=>change(pruneAvgVisualFormReferences({...draft,templates:draft.templates.filter(v=>v.parameters.requirementKey!==key)}))}><SfProjectMessage id="/source_628144b2ae9c0c6cac52fa6b" /></button>
      </article>
    })}
    <div className="avg-actions"><button className="lf-action" disabled={draft.templates.length>=8} onClick={()=>add('background')}><SfProjectMessage id="/source_f00ae63a2673b4a9a2af48c1" /></button>
      <button className="lf-action" disabled={draft.templates.length>=8||!workspace.systemPlan.characters.length} onClick={()=>add('pose')}><SfProjectMessage id="/source_69d1fe917ebb1bd37be649cf" /></button>
      <button className="lf-action" disabled={draft.templates.length>=8||!workspace.systemPlan.characters.length} onClick={()=>add('expression')}><SfProjectMessage id="/source_631b9e324024f3dfc09235f9" /></button>
      <button className="lf-action" disabled={draft.templates.length>=8||!nextItem(['icon'])} onClick={()=>add('icon')}><SfProjectMessage id="/source_00b3b774fcd8183f3099c898" /></button>
      <button className="lf-action" disabled={draft.templates.length>=8||!nextItem(['detail'])} onClick={()=>add('detail')}><SfProjectMessage id="/source_869200c339fd79d8fab7f2f9" /></button>
      <button className="lf-action" disabled={draft.templates.length>6||!nextItem(['icon','detail'])} onClick={()=>add('icon',true)}><SfProjectMessage id="/source_c7ec8fd3e4390664e78e9281" /></button></div>
    {generatedFor&&<section aria-label={sfProjectCopy.text("/source_c7520e63cd7aa753953715fc")}>{version===5?<GeneratedReferencePicker version={2} scope={scope} disabled={disabled} visible={visible}
      refreshKey={`${view.details?.build?.id??''}:${view.details?.build?.stateRevision??''}:${generatedFor}`} onAction={onAction}
      onSelect={selected=>{if(selected)replaceReference(generatedFor,avgVisualFormReferenceV5(selected.asset,generatedFor==='style'?'style':'identity',selected.source))}}/>
      :<GeneratedReferencePicker scope={scope} disabled={disabled} visible={visible}
      refreshKey={`${view.details?.build?.id??''}:${view.details?.build?.stateRevision??''}:${generatedFor}`} onAction={onAction}
      onSelect={selected=>{if(selected)replaceReference(generatedFor,avgVisualFormReferenceV4(selected.asset,generatedFor==='style'?'style':'identity',selected.source))}}/>}
      <button className="lf-action" onClick={()=>setGeneratedFor(null)}><SfProjectMessage id="/source_906e686e817f59c836801a75" /></button></section>}
    {version===5&&draft.referenceCatalog.map(entry=>{const ref=entry.reference;if(!('contentPolicy' in ref))throw new SfProjectCopyError("/source_378e89634a1a7c5be9ad7257", '[avg-visual-form] 新版表单缺少参考范围')
      return <fieldset key={entry.referenceKey} aria-label={sfProjectCopy2.text("/source_2ad99463ef92944b3cc3bf4b", {p0: (`${(entry.referenceKey)}`)})}><legend><SfProjectMessage id="/source_28b169f4ee317c1e743293ec" params={{p0: (ref.purpose), p1: (ref.assetKey)}} /></legend>
        <p><SfProjectMessage id="/source_d7bfe8c4a37ea2d44a015eeb" /></p>
        {(['permittedFeatures','excludedFeatures'] as const).map((field,i)=><label key={field}>{i===0?<SfProjectMessage2 id="/source_213bfa7fe093a784bd09b297" />:<SfProjectMessage2 id="/source_bea54202aeff8d72ce2addb1" />}<textarea aria-label={`${i===0?getSfHelperCopy().text("/source_da15909e0e99db0687efc3e3"):getSfHelperCopy().text("/source_32f7ec423360065ceb7d8a67")}：${entry.referenceKey}`} value={ref.contentPolicy[field].join('\n')} onChange={e=>{
          const next=structuredClone(draft),reference=next.referenceCatalog.find(r=>r.referenceKey===entry.referenceKey)!.reference
          if('contentPolicy' in reference)reference.contentPolicy[field]=lines(e.target.value)
          change(next)
        }}/></label>)}
      </fieldset>})}
    {!!draft.referenceCatalog.length&&<><p><SfProjectMessage id="/source_ada6639fea682b1346f93c2d" /></p>
      <label><SfProjectMessage id="/source_e1385012262b28a89747fbe2" params={{p0: (<input type="checkbox" checked={external} onChange={e=>{setExternal(e.target.checked);setPending(true)}}/>)}} /></label>
      <label><SfProjectMessage id="/source_42d2cdbf32c93fbcafd4c340" params={{p0: (<input type="checkbox" checked={derivative} onChange={e=>{setDerivative(e.target.checked);setPending(true)}}/>)}} /></label></>}
    <button className="lf-action" disabled={!valid||!view.draft.worldReleaseId} onClick={()=>void onAction(async()=>{
      if(!valid)throw new SfProjectCopyError("/source_8434102aaf4f9a31c4f71a76", '请核对全部用途、准确台词和本次参考授权')
      const value=pruneAvgVisualFormReferences({...draft,revision:(prepared?.revision??0)+1})
      for(const t of value.templates){t.requiredDetails=t.requiredDetails.map(v=>v.trim()).filter(Boolean);t.forbiddenDepictions=t.forbiddenDepictions.map(v=>v.trim()).filter(Boolean)}
      if(version===5){
        const referenceCatalog=value.referenceCatalog.map(entry=>({...entry,reference:parseAvgMediaReferencesV2(['contentPolicy' in entry.reference?{...entry.reference,contentPolicy:{permittedFeatures:entry.reference.contentPolicy.permittedFeatures.map(v=>v.trim()).filter(Boolean),excludedFeatures:entry.reference.contentPolicy.excludedFeatures.map(v=>v.trim()).filter(Boolean)}}:entry.reference])[0]}))
        await onPrepare({...value,version:2,referenceCatalog})
      }else{
        const referenceCatalog=value.referenceCatalog.map(entry=>({...entry,reference:parseAvgMediaReferencesV1([entry.reference])[0]}))
        await onPrepare({...value,version:1,referenceCatalog})
      }
      setPending(false)
    })}><SfProjectMessage id="/source_9186d7cb4a9e91479a9fcd50" /></button>
    {pending&&<button className="lf-action" onClick={()=>{setDraft(initial(workspace,prepared,version));setExternal(false);setDerivative(false);setGeneratedFor(null);setPending(false);onCancel()}}><SfProjectMessage id="/source_b8cd5261722db5906b6f5dda" /></button>}
  </fieldset>
}
