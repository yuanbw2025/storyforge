import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback,useEffect,useRef,useState } from 'react'
import * as api from '../../lib/ttrpg/open-audio-service'
import { TTRPG_GENERATED_AUDIO_RIGHTS_V1 } from '../../lib/ttrpg/open-generated-audio-contract'

type Adoption=Awaited<ReturnType<typeof api.readTtrpgOpenGeneratedAudioAdoptionV1>>
type Choice=Awaited<ReturnType<typeof api.readTtrpgOpenPreparedGeneratedAudioV1>>['choices'][number]
/** Human rights/file review is separate from listening and generation. Reads
 * can reconcile a committed cue; only an explicit final button adopts it. */
export default function TtrpgOpenGeneratedVoiceAdoption(props:{input:api.TtrpgOpenAudioDeskInputV1;requestKey:string;candidateHash?:string;
  reviewed:boolean;canPlay:boolean;busy:boolean;sequence:number;stopAudition:()=>void;onChanged:()=>Promise<void>}) {
  const sfProjectCopy = useSfProjectCopy()

  const live=useRef(false),epoch=useRef<symbol|null>(null),locked=useRef(false),latest=useRef(props);latest.current=props
  const [adopted,setAdopted]=useState<Adoption>(null),[choices,setChoices]=useState<Choice[]>([]),[pending,setPending]=useState<api.TtrpgOpenAudioReviewV1|null>(null)
  const [name,setName]=useState(''),[source,setSource]=useState(''),[license,setLicense]=useState(''),[rights,setRights]=useState(false),[working,setWorking]=useState(false),[message,setMessage]=useSfProjectMessageState('')
  const reviewedSequence=useRef(props.sequence)
  const refresh=useCallback(async()=>{
    const token=Symbol(),p=latest.current;epoch.current=token
    const result=await api.readTtrpgOpenGeneratedAudioAdoptionV1({...p.input,requestKey:p.requestKey})
    if(live.current&&token===epoch.current){setAdopted(result);setMessage('');if(result){setPending(null);setRights(false)}}
  },[setMessage])
  useEffect(()=>{live.current=true;return()=>{live.current=false;epoch.current=null}},[])
  useEffect(()=>{void refresh().catch(()=>{if(live.current)setMessage(new SfProjectCopyText("/source_c57229fcc4463ece020b5482", '采用记录暂不可读取，请核对当前身份。'))})},[props.sequence, props.reviewed, props.candidateHash, refresh, setMessage])
  useEffect(()=>{if(reviewedSequence.current!==props.sequence){reviewedSequence.current=props.sequence;setPending(null);setRights(false)}},[props.sequence])
  const resetPermission=()=>{setPending(null);setRights(false);setMessage('')}
  async function perform(job:()=>Promise<void>){if(locked.current||!live.current)return;locked.current=true;setWorking(true);setMessage('')
    try{await job()}catch{if(live.current){setPending(null);setRights(false);setMessage(new SfProjectCopyText("/source_269f0ff857cb498467f088d0", '本次操作尚未确认，请读取采用记录或重新核对原文件与使用权；不会自动重复加入音轨。'))}}
    finally{locked.current=false;if(live.current)setWorking(false)}}
  async function prepare(){const p=latest.current;if(!rights||!p.candidateHash||!p.reviewed)return
    p.stopAudition()
    const result=await api.prepareTtrpgOpenGeneratedAudioV1({...p.input,requestKey:p.requestKey,candidateHash:p.candidateHash,name,source,license,
      rightsDeclaration:TTRPG_GENERATED_AUDIO_RIGHTS_V1,decision:'prepare-this-original-generated-voice-for-session-use'})
    if(!live.current)return
    if(result.status==='already-adopted'){setAdopted(result.adopted);resetPermission()}
    else{setPending(result.review);setMessage(new SfProjectCopyText("/source_4b32f703f7f3b8aa00bbec51", '文件已准备，尚未加入音轨。请核对来源、许可和接收范围后确认。'))}
  }
  async function readChoices(){const p=latest.current;if(!p.candidateHash)return
    const result=await api.readTtrpgOpenPreparedGeneratedAudioV1({...p.input,requestKey:p.requestKey,candidateHash:p.candidateHash})
    if(live.current){setChoices(result.choices);setAdopted(result.adopted);resetPermission()}}
  async function adoptAudio(){if(!pending||!rights)return;const p=latest.current,review=pending
    p.stopAudition()
    await api.confirmTtrpgOpenAudioReviewV1({...p.input,review,decision:'confirm-this-audio-and-audience'})
    if(!live.current)return
    resetPermission();await refresh();await p.onChanged()
  }
  const busy=working||props.busy
  return <section data-testid="ttrpg-generated-voice-adoption"><h4>{adopted?<SfProjectMessage2 id="/source_2e72d7c6f82f6691a95d1357" />:<SfProjectMessage2 id="/source_008ca7da30e0be10f4c38849" />}</h4>
    <button disabled={busy} onClick={()=>void perform(refresh)}><SfProjectMessage id="/source_a4307f27035051e354ff1289" /></button>
    {message&&<p role="status">{message}</p>}
    {adopted?<><p>{adopted.name}</p><p><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (adopted.source)}} /></p><p><SfProjectMessage id="/source_343da6d05bea99cb7a2c94cc" params={{p0: (adopted.license)}} /></p><p><SfProjectMessage id="/source_90e7d09ac8b42de3477ce749" /></p></>:props.reviewed&&props.candidateHash?<>
      <p><SfProjectMessage id="/source_d57753890f72e006bf483b27" /></p>
      <button disabled={busy} onClick={()=>void perform(readChoices)}><SfProjectMessage id="/source_29568ba9ae81b9c10fbaf4a4" /></button>
      {choices.map(choice=><button key={choice.assetKey+':'+choice.version} disabled={busy} onClick={()=>{setName(choice.name);setSource(choice.source);setLicense(choice.license);resetPermission()}}><SfProjectMessage id="/source_c93cd938887d0e1b978be9cd" params={{p0: (choice.name)}} /></button>)}
      <fieldset disabled={busy||!props.canPlay}><legend><SfProjectMessage id="/source_56966f5e8db69e6d96f36de1" /></legend>
        <label><SfProjectMessage id="/source_7f83f45229a94a9508d1bbbe" params={{p0: (<input aria-label={sfProjectCopy.text("/source_8317fb05e9ad8c5787206d51")} value={name} onChange={e=>{setName(e.target.value);resetPermission()}}/>)}} /></label>
        <label><SfProjectMessage id="/source_ea0c25d3b0d5677228ba74aa" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_658b8f1a32f5be7e45934740")} value={source} onChange={e=>{setSource(e.target.value);resetPermission()}}/>)}} /></label>
        <label><SfProjectMessage id="/source_f36302f4c4ceb35314dd99d8" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_2189dbd2c7c4a305223e419e")} value={license} onChange={e=>{setLicense(e.target.value);resetPermission()}}/>)}} /></label>
        <label><SfProjectMessage id="/source_3051792f97f9a123338d3520" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy.text("/source_a674895f61f4f48da5fa7c4d")} checked={rights} onChange={e=>{setRights(e.target.checked);if(!e.target.checked)setPending(null)}}/>)}} /></label>
        <button disabled={!rights||!name.trim()||!source.trim()||!license.trim()} onClick={()=>void perform(prepare)}><SfProjectMessage id="/source_f9eb3877e5a36470a627dd15" /></button>
        {pending&&<div data-testid="ttrpg-generated-audio-review"><p><SfProjectMessage id="/source_6bed42267287ff14be4a0846" params={{p0: (pending.asset!.name)}} /></p><p><SfProjectMessage3 id="/source_4adccd598c048015c0275a23" params={{p0: (pending.asset!.source)}} /></p><p><SfProjectMessage id="/source_343da6d05bea99cb7a2c94cc" params={{p0: (pending.asset!.license)}} /></p><p><SfProjectMessage id="/source_671b23b13257b17262c777a5" params={{p0: (pending.recipients.join('、'))}} /></p>
          <button disabled={!rights} onClick={()=>void perform(adoptAudio)}><SfProjectMessage id="/source_d05387f59ff57ed863ec496a" /></button></div>}
      </fieldset>
    </>:<p><SfProjectMessage id="/source_1fc81f238e0558cdf7223ce9" /></p>}
  </section>
}
