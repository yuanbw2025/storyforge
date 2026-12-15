import {getProjectCopy as getSfMappedCopy} from "../../i18n/project-copy-browser"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useEffect,useState,type ReactNode } from 'react'
import type { ProductBuildArtifactRecordV1,WorkspaceScope } from '../../lib/types'
import type { AvgVisualProductionRequirementV2 } from '../../lib/avg/media-production-contract-v2'
import { parseAvgVisualProductionRequirementV2 } from '../../lib/avg/media-production-contract-v2'
import type { AvgMediaReferenceV2 } from '../../lib/avg/media-reference-contract-v2'
import type { AvgReviewIssuesV2 } from '../../lib/avg/visual-review-contract-v2'
import { hashProductProductionValueV2 } from '../../lib/product-production/hash'
import { stageAvgVisualReviewV2 } from '../../lib/avg/visual-review-service-v5'
import type { AvgVisualProductionRequirementV1 } from '../../lib/avg/media-production-contract'
import type { AvgMediaReferenceV1 } from '../../lib/avg/media-reference-contract'
import type { AvgReviewIssuesV1 } from '../../lib/avg/artifact-contract'
import { AVG_VISUAL_REVIEW_CRITERIA_V1,type AvgAuthorVisualEvidenceV1,type AvgVisualReviewCriterionV1 } from '../../lib/avg/visual-review-contract'
import { readAvgDraftReferenceImageV1,readAvgDraftReferenceImageV2 } from '../../lib/avg/editor-service'
import { confirmAvgWorkspaceInputV1,stageAvgVisualReviewV1 } from '../../lib/avg/assembly-service'

type Requirement=AvgVisualProductionRequirementV1|AvgVisualProductionRequirementV2
type Reference=AvgMediaReferenceV1|AvgMediaReferenceV2
type PolicyAnswer=Pick<AvgReviewIssuesV2['referencePolicy']['checks'][number],'permittedFeatures'|'excludedFeatures'|'note'>
const policyDefaults=(r:Requirement):PolicyAnswer[]=>r.references.map(()=>({permittedFeatures:'unknown',excludedFeatures:'unknown',note:''}))
const reference2=(r:Reference):r is AvgMediaReferenceV2=>'version' in r&&r.version===2&&'schema' in r&&r.schema==='storyforge.avg.media-reference'

const LABELS:Record<AvgVisualReviewCriterionV1,string>={get identity() { return getSfMappedCopy().text("/source_7ff7973f6894e887ae7ac625") },get continuity() { return getSfMappedCopy().text("/source_46bba3452425d0775c6c65d7") },get composition() { return getSfMappedCopy().text("/source_0935c8bcbf2e7b61996bea5d") },get legibility() { return getSfMappedCopy().text("/source_c8096996a4ff348137201bb2") }, get 'alpha-edge'() { return getSfMappedCopy().text("/source_368178168856cbfc635369ac") }}
function applicable(r:Requirement,c:AvgVisualReviewCriterionV1){return c==='identity'?r.references.some(ref=>ref.purpose==='identity'):c==='continuity'?r.references.length>0:c==='alpha-edge'?r.alpha==='required':true}
function defaults(r:Requirement):AvgAuthorVisualEvidenceV1['checks']{return AVG_VISUAL_REVIEW_CRITERIA_V1.map(criterion=>({criterion,result:applicable(r,criterion)?'unknown':'not-applicable',note:''}))}

function ReferenceView({scope,reference,ratio,family,onObserved}:{scope:WorkspaceScope;reference:Reference;ratio:number;family:AvgVisualProductionRequirementV1['family'];onObserved:(hash:string,available:boolean)=>void}){
  const sfProjectCopy2 = useSfProjectCopy2()

  const [url,setUrl]=useState(''),[error,setError]=useSfProjectMessageState('')
  const json=JSON.stringify(reference)
  useEffect(()=>{
    let active=true,created='';setUrl('');setError('')
    const ref=JSON.parse(json) as Reference
    void (reference2(ref)?readAvgDraftReferenceImageV2(scope,ref,family):readAvgDraftReferenceImageV1(scope,ref)).then(image=>{if(active){created=URL.createObjectURL(new Blob([image.data],{type:image.asset.mimeType}));setUrl(created)}}).catch(cause=>{if(active)setError(preserveSfProjectMessage(cause, String(cause), "string"))})
    return()=>{active=false;if(created)URL.revokeObjectURL(created)}
  },[scope, json, family, setError])
  return <figure className="avg-review-reference"><figcaption><SfProjectMessage id="/source_2bdbfc634a7798ee115919bc" params={{p0: (reference.purpose), p1: (reference.contentHash.slice(0,12))}} /></figcaption>
    {error?<p role="alert">{error}</p>:url?<img src={url} alt={sfProjectCopy2.text("/source_1b0d470487aa346eec675649", {p0: (`${(reference.purpose)}`)})} style={{aspectRatio:ratio}} onLoad={()=>onObserved(reference.contentHash,true)} onError={()=>{setError(new SfProjectCopyText("/source_9a2be0beadbeb0e880d6a38e", '参考图片无法解码，请重新打开并核对准确文件。'));onObserved(reference.contentHash,false)}}/>:<p><SfProjectMessage id="/source_bb91b692005aa9feb757ca2b" /></p>}
    <p>{reference.allowedChange}</p>{reference2(reference)&&<><p><SfProjectMessage id="/source_5fdc368a7da2bf0d5ab22ef3" params={{p0: (reference.contentPolicy.permittedFeatures.join('；'))}} /></p><p><SfProjectMessage id="/source_5d64452018409f6f9714b04f" params={{p0: (reference.contentPolicy.excludedFeatures.join('；')||getSfHelperCopy().text("/source_4becd611f783cda59a6dccdc"))}} /></p></>}<p><SfProjectMessage id="/source_277c7c21633dbf4989a99f10" params={{p0: (reference.license)}} /></p>
  </figure>
}

/** Author observations become a separate pending/accepted issue Artifact.
 * A decoder callback proves display availability, never artistic correctness. */
export default function VisualReviewPanel({scope,productionId,requirement:r,raw,reviewedImage=raw,policyVersion,accepted,pending,image,rawObserved,disabled,canAdopt,locked,declaration,onPending,onAction,onReload}:{
  scope:WorkspaceScope;productionId:number;requirement:Requirement;policyVersion?:2;raw:ProductBuildArtifactRecordV1;accepted?:ProductBuildArtifactRecordV1;pending?:ProductBuildArtifactRecordV1;
  image:ReactNode;rawObserved:boolean;disabled:boolean;canAdopt:boolean;locked:boolean;declaration:string;onPending:(value:boolean)=>void;
  reviewedImage?:ProductBuildArtifactRecordV1;
  onAction:(task:()=>Promise<void>)=>Promise<void>;onReload:()=>Promise<void>
}){
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const [observed,setObserved]=useState<string[]>([]),[checks,setChecks]=useState(()=>defaults(r)),[dirty,setDirty]=useState(false)
  const [repair,setRepair]=useState(''),[reviewed,setReviewed]=useState('')
  const [note,setNote]=useState(''),[policy,setPolicy]=useState<PolicyAnswer[]>(()=>policyDefaults(r))
  const policyRequirement=policyVersion===2?parseAvgVisualProductionRequirementV2(r):null
  const needsRepair=checks.some(c=>c.result==='fail')||!!policyRequirement&&policy.some(c=>c.permittedFeatures==='fail'||c.excludedFeatures==='fail')
  const identity=`${scope.projectId}:${scope.worldId}:${scope.workId}:${policyVersion??1}:${JSON.stringify(r)}:${raw.version}:${raw.contentHash}:${reviewedImage.version}:${reviewedImage.contentHash}:${JSON.stringify(r.references)}`
  useEffect(()=>{setObserved([]);setChecks(defaults(r));setDirty(false);setRepair('');setReviewed('');setNote('');setPolicy(policyDefaults(r))},[identity]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(()=>{onPending(dirty)},[dirty,onPending])
  useEffect(()=>()=>onPending(false),[onPending])
  const refsReady=r.references.every(ref=>observed.includes(ref.contentHash))
  let candidateHash='';try{candidateHash=pending?String(JSON.parse(pending.metadataJson).candidateHash):''}catch{/* authority service rejects damaged records */}
  const report=():Omit<AvgReviewIssuesV1,'visualEvidence'|'audioEvidence'>&{visualEvidence:AvgAuthorVisualEvidenceV1}=>{
    const unavailable=[...(!rawObserved?[getSfMappedCopy().text("/source_1473b9c6b4539c35a75efe62")]:[]),...r.references.filter(ref=>!observed.includes(ref.contentHash)).map(ref=>getSfMappedCopy().text("/source_9ea49f37ffc484adc86fabbc", {p0: (`${(ref.contentHash.slice(0,12))}`)})),...checks.filter(c=>c.result==='unknown').map(c=>getSfMappedCopy().text("/source_67a21481b94efdad66edc670", {p0: (`${(LABELS[c.criterion])}`)}))]
    const issues=checks.filter(c=>c.result==='fail').map(c=>({issueKey:`visual.${c.criterion}`,locationKey:r.assetKey,evidence:c.note,severity:'blocking' as const,owner:'media' as const,
      allowedChange:repair,impact:getSfMappedCopy().text("/source_642f04598f6702c0a3fdb9f9"),recheck:getSfMappedCopy().text("/source_f7ae0f8737e9f8343326121d", {p0: (`${(LABELS[c.criterion])}`)})}))
    return {schema:'storyforge.avg.review-issues',version:1,targetKey:r.requirementKey,observations:rawObserved?['visual']:[],unobserved:unavailable,issues,
      visualEvidence:{imageHash:rawObserved?reviewedImage.contentHash:null,referenceHashes:r.references.filter(ref=>observed.includes(ref.contentHash)).map(ref=>ref.contentHash),checks,note}}
  }
  const saveReport=async()=>{
    const base=report(),common={scope,productionId,requirementKey:r.requirementKey,rawVersion:raw.version,rawContentHash:raw.contentHash,declaration}
    if(!policyRequirement){await stageAvgVisualReviewV1({...common,report:base});return}
    const extra=policy.flatMap((answer,index)=>(['permittedFeatures','excludedFeatures'] as const).filter(field=>answer[field]==='fail').map(field=>({
      issueKey:`reference.${index}.${field==='permittedFeatures'?'permitted':'excluded'}`,locationKey:policyRequirement.references[index].assetKey,
      evidence:answer.note,severity:'blocking' as const,owner:'media' as const,allowedChange:repair,impact:getSfMappedCopy().text("/source_b619666281d172d7614255f7"),recheck:getSfMappedCopy().text("/source_00df2f097ab0288d00f5ae41")})))
    const value:AvgReviewIssuesV2={...base,version:2,
      unobserved:[...base.unobserved,...policy.flatMap((p,i)=>p.permittedFeatures==='unknown'||p.excludedFeatures==='unknown'?[getSfMappedCopy().text("/source_9ecc0e97d2b4d15057324bb9", {p0: (`${(i+1)}`)})]:[])],
      issues:[...base.issues,...extra],referencePolicy:{requirementHash:await hashProductProductionValueV2(policyRequirement),
        checks:await Promise.all(policyRequirement.references.map(async(ref,i)=>({assetKey:ref.assetKey,assetVersion:ref.assetVersion,contentHash:ref.contentHash,
          policyHash:await hashProductProductionValueV2(ref.contentPolicy),...policy[i]})))}}
    await stageAvgVisualReviewV2({...common,report:value})
  }
  return <section className="avg-visual-review" aria-label={sfProjectCopy3.text("/source_3d6b5c3e1d4efe8433a14066", {p0: (`${(r.name)}`)})}><h6><SfProjectMessage id="/source_ce4e64399609a3fa8e9c55f1" /></h6>
    <p><SfProjectMessage id="/source_218e1a4ff2dfbd3c4977a579" /></p>
    <div className="avg-visual-review-grid">{image}{r.references.map((reference,i)=><ReferenceView key={`${identity}:${reference.assetKey}:${i}`} scope={scope} reference={reference} ratio={r.width/r.height} family={r.family}
      onObserved={(hash,available)=>setObserved(old=>available?old.includes(hash)?old:[...old,hash]:old.filter(value=>value!==hash))}/>)}</div>
    <p><SfProjectMessage id="/source_5f403c3d7fc472155acc2e80" params={{p0: (rawObserved?getSfHelperCopy().text("/source_e531b21405d799c006e0e92d"):getSfHelperCopy().text("/source_cddd2e509096ddba886e302c")), p1: (observed.length), p2: (new Set(r.references.map(ref=>ref.contentHash)).size), p3: (!r.references.length&&getSfHelperCopy().text("/source_f121def06b1a8d1d67c337f8"))}} /></p>
    {accepted&&<details><summary><SfProjectMessage id="/source_113e0e1dc4960fb4a51fb29d" params={{p0: (accepted.version)}} /></summary><pre>{accepted.payloadJson}</pre><p><SfProjectMessage id="/source_3ecdef7382fb7671d553c62d" /></p></details>}
    {locked&&<p><SfProjectMessage id="/source_ecf9b40d5deae898990fe476" /></p>}
    <fieldset disabled={disabled||!canAdopt||locked} className="avg-form">
      {checks.map((c,index)=><label key={c.criterion}>{LABELS[c.criterion]}<select aria-label={sfProjectCopy3.text("/source_2f56c67497b922ac4e248076", {p0: (`${(LABELS[c.criterion])}`)})} value={c.result} onChange={event=>{setChecks(old=>old.map((entry,i)=>i===index?{...entry,result:event.target.value as typeof c.result,note:''}:entry));setDirty(true)}}>
        <option value="unknown"><SfProjectMessage id="/source_d23a8968c6603e4d54854f15" /></option><option value="pass" disabled={!rawObserved||!refsReady||['identity','continuity'].includes(c.criterion)&&!applicable(r,c.criterion)}><SfProjectMessage id="/source_29b5fe92810ecfe22c7ec7d6" /></option><option value="fail"><SfProjectMessage id="/source_0d977b65d7696fdec4251445" /></option><option value="not-applicable" disabled={applicable(r,c.criterion)}><SfProjectMessage id="/source_4ce2f80da8deed9585b0e4cf" /></option>
      </select>{c.result==='fail'&&<textarea aria-label={sfProjectCopy3.text("/source_22dd5ca9eb1e9e2a564e23be", {p0: (`${(LABELS[c.criterion])}`)})} value={c.note} maxLength={2000} onChange={event=>{setChecks(old=>old.map((entry,i)=>i===index?{...entry,note:event.target.value}:entry));setDirty(true)}}/>}</label>)}
      {policyRequirement&&<fieldset aria-label={sfProjectCopy.text("/source_4d596b998dff1c8f2367ab3b")}><legend><SfProjectMessage id="/source_74db3fc8e44f6debfe01ba22" /></legend><p><SfProjectMessage id="/source_69a8130a073124e7ce6431da" /></p>
        {policyRequirement.references.map((ref,index)=><fieldset key={`${ref.assetKey}:${ref.assetVersion}:${ref.contentHash}`}><legend><SfProjectMessage id="/source_aeb3e8718e602632d1a67b9e" params={{p0: (index+1)}} /></legend>
          <p><SfProjectMessage id="/source_5fdc368a7da2bf0d5ab22ef3" params={{p0: (ref.contentPolicy.permittedFeatures.join('；'))}} /></p><p><SfProjectMessage id="/source_e0ec1c44693519997b35656e" params={{p0: (ref.contentPolicy.excludedFeatures.join('；')||getSfHelperCopy().text("/source_4becd611f783cda59a6dccdc"))}} /></p>
          {(['permittedFeatures','excludedFeatures'] as const).map((field,i)=><label key={field}>{i===0?<SfProjectMessage2 id="/source_3ccc1f60475b093383de6c78" />:<SfProjectMessage2 id="/source_d062afba740dee86f74129d4" />}<select aria-label={sfProjectCopy3.text("/source_51c9db097453b991cd392829", {p0: (`${(index+1)}`), p1: (`${(i===0?sfDisplayCopy.text("/source_2ce47f40444bc076697361dd"):sfDisplayCopy.text("/source_ee8b8161b7d38e7d5b00349b"))}`)})} value={policy[index]?.[field]??'unknown'} onChange={event=>{setPolicy(old=>old.map((p,j)=>j===index?{...p,[field]:event.target.value}:p));setDirty(true)}}>
            <option value="unknown"><SfProjectMessage id="/source_d23a8968c6603e4d54854f15" /></option><option value="pass" disabled={!rawObserved||!observed.includes(ref.contentHash)}><SfProjectMessage id="/source_52a567e4b6dd7be851667782" /></option><option value="fail" disabled={!rawObserved||!observed.includes(ref.contentHash)}><SfProjectMessage id="/source_acfaf97d491f1c4b9241b61b" /></option>
          </select></label>)}
          <label><SfProjectMessage id="/source_4efee9b98f45c4eabf190041" params={{p0: (<textarea aria-label={sfProjectCopy3.text("/source_ca1c9fb9eb32d51861db9e55", {p0: (`${(index+1)}`)})} maxLength={2000} value={policy[index]?.note??''} onChange={event=>{setPolicy(old=>old.map((p,j)=>j===index?{...p,note:event.target.value}:p));setDirty(true)}}/>)}} /></label>
        </fieldset>)}
      </fieldset>}
      {needsRepair&&<label><SfProjectMessage id="/source_9ab6506455baa94ac57efad6" params={{p0: (<textarea value={repair} maxLength={2000} onChange={event=>{setRepair(event.target.value);setDirty(true)}}/>)}} /></label>}
      <label><SfProjectMessage id="/source_b0690bebbbd693e86e1cffa5" params={{p0: (<textarea value={note} maxLength={4000} onChange={event=>{setNote(event.target.value);setDirty(true)}}/>)}} /></label>
      <button className="lf-action" disabled={!note.trim()||!dirty&&!!(accepted||pending)||checks.some(c=>c.result==='fail'&&!c.note.trim())||needsRepair&&!repair.trim()||!!policyRequirement&&policy.some(c=>!c.note.trim())} onClick={()=>void onAction(async()=>{
        await saveReport()
        setDirty(false);await onReload()
      })}><SfProjectMessage id="/source_10a4225526555d34c293f360" params={{p0: (r.name)}} /></button>
      <button className="lf-action" disabled={!dirty} onClick={()=>{setChecks(defaults(r));setRepair('');setNote('');setPolicy(policyDefaults(r));setDirty(false)}}><SfProjectMessage id="/source_a6568585fcc323f16152f7ea" /></button>
    </fieldset>
    {pending&&<><details><summary><SfProjectMessage id="/source_2be6f8e6818d7cdc2d1cc30d" params={{p0: (pending.version)}} /></summary><pre>{pending.payloadJson}</pre></details>
      <label><SfProjectMessage id="/source_4bea8cf4990f8eb71c842b82" params={{p0: (<input type="checkbox" disabled={disabled||dirty||!canAdopt||locked} checked={reviewed===candidateHash&&!!candidateHash} onChange={event=>setReviewed(event.target.checked?candidateHash:'')}/>)}} /></label>
      <button className="lf-action" disabled={disabled||dirty||!canAdopt||locked||!candidateHash||reviewed!==candidateHash} onClick={()=>void onAction(async()=>{
        await confirmAvgWorkspaceInputV1({scope,productionId,artifactKey:pending.artifactKey,candidateVersion:pending.version,candidateHash});await onReload()
      })}><SfProjectMessage id="/source_2db0741484c92d5f9b79958c" params={{p0: (r.name)}} /></button></>}
  </section>
}
