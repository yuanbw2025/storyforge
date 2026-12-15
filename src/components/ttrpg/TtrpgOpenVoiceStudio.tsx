import { creativeIssueText } from '../../i18n/creative-issues'
import {ProjectCopyText as SfMappedCopyText, type ProjectCopyFragment as SfMappedCopyFragment} from "../../i18n/project-copy-value"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import {ProjectCopyText as SfFeedbackText} from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useCallback,useEffect,useLayoutEffect,useRef,useState } from 'react'
import { useTranslation } from '../../i18n'
import * as api from '../../lib/ttrpg/open-audio-service'
import type { TtrpgOpenVoiceScriptReviewV1 } from '../../lib/ttrpg/open-voice-script-service'
import type { TtrpgOpenVoiceReadingReviewV1 } from '../../lib/ttrpg/open-voice-reading-service'
import type { TtrpgOpenVoicePronunciationV1 } from '../../lib/ttrpg/open-voice-reading-contract'
import type { TtrpgOpenVoiceCandidateV1 } from '../../lib/ttrpg/open-voice-candidate'
import type { TtrpgOpenVoiceAuditionV1 } from '../../lib/ttrpg/open-voice-audition'
import TtrpgOpenVoiceAuditionPlayer from './TtrpgOpenVoiceAuditionPlayer'
import TtrpgOpenGeneratedVoiceAdoption from './TtrpgOpenGeneratedVoiceAdoption'
import { readTtrpgNarratorVoiceV1, TTRPG_NARRATOR_VOICES_V1, useTtrpgNarratorVoiceV1, type TtrpgNarratorVoiceV1 } from '../../lib/ttrpg/narration-listening-preferences'
import { currentTtrpgOpenVoiceProductProfileV1, ttrpgOpenOriginalVoiceLabelV1 } from '../../lib/ttrpg/open-voice-product-profile'
import { probeTtrpgOpenLocalVoiceProfileV1 } from '../../lib/ttrpg/open-local-voice-transport'

type Desk=Awaited<ReturnType<typeof api.readTtrpgOpenVoiceRequestDeskV1>>
type QualityReview=Awaited<ReturnType<typeof api.readTtrpgOpenVoiceCandidateReviewV1>>
type Rejection=Awaited<ReturnType<typeof api.readTtrpgOpenVoiceCandidateRejectionV1>>
type Generation={controller:AbortController;key:string;phase:'checking'|'reserving'|'preparing'|'running';stopRequested:boolean;voice:TtrpgNarratorVoiceV1}
const jobLabels:Record<string,SfMappedCopyFragment>={'not-found': new SfMappedCopyText("/source_e3cf8069bc0a00481732287c", '本机尚未发现任务'),'waiting-for-slot': new SfMappedCopyText("/source_f272b467cf13e872103a1724", '等待本机资源'),'launch-recorded': new SfMappedCopyText("/source_5d6c3ee7cdb313fef03c0412", '启动已记账'),'running': new SfMappedCopyText("/source_0ed9f1fb0c9a35cb5d2ab1a6", '正在生成'),'running-observed': new SfMappedCopyText("/source_72841f749e34b63cd0825f39", '观察到原任务仍在运行'),'unknown': new SfMappedCopyText("/source_bf3abe4451c1423eabbda058", '结果未知，需核对原任务'),'generated': new SfMappedCopyText("/source_3b925bf961a2130a4874623a", '原结果已生成'),'failed': new SfMappedCopyText("/source_81e8a1420aa72c0d79537405", '原任务失败'),'cancelled-before-start': new SfMappedCopyText("/source_edc9e1b80b36adf541f85626", '启动前已取消'),'cancelled-before-spawn': new SfMappedCopyText("/source_f9ea864bbf355df3d5596b5f", '进程创建前已取消'),'cancelled-confirmed': new SfMappedCopyText("/source_2903a644faf74331536fe7cc", '已确认停止'),'stop-requested-without-job': new SfMappedCopyText("/source_04437b189a9984f411019ac8", '已阻止后续启动，未确认进程关闭')}
export default function TtrpgOpenVoiceStudio(props:{input:api.TtrpgOpenAudioDeskInputV1;view:api.TtrpgOpenAudioDeskV1;enabled:boolean;busy:boolean;sequence:number;registerStop:(stop:(()=>void)|null)=>void;onChanged:()=>Promise<void>}) {
 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy = useSfProjectCopy()
  const { lang } = useTranslation()

  const narratorVoice=useTtrpgNarratorVoiceV1()
  const live=useRef(false),revision=useRef(0),previewEpoch=useRef(0),locked=useRef(false),stopLocked=useRef(false),previewStop=useRef<()=>void>(()=>undefined)
  const life=useRef<{url:string;dispose:()=>void}|null>(null),generation=useRef<Generation|null>(null)
  const previewAbort=useRef<AbortController|null>(null)
  const [desk,setDesk]=useState<Desk|null>(null),[selected,setSelected]=useState(''),[message,setMessage]=useSfProjectMessageState(''),[working,setWorking]=useState(false),[sending,setSending]=useState(false),[stopping,setStopping]=useState(false)
  const [cause,setCause]=useState(''),[audience,setAudience]=useState<'party'|'private'|'gm-only'>('party'),[actor,setActor]=useState('')
  const [source,setSource]=useState<TtrpgOpenVoiceScriptReviewV1|null>(null),[part,setPart]=useState<{textOffset:number;textLength:number}|null>(null),[overrides,setOverrides]=useState<TtrpgOpenVoicePronunciationV1[]>([])
  const [reading,setReading]=useState<TtrpgOpenVoiceReadingReviewV1|null>(null),[agreed,setAgreed]=useState(false),[spoken,setSpoken]=useState('')
  const originalBox=useRef<HTMLTextAreaElement|null>(null),partBox=useRef<HTMLTextAreaElement|null>(null)
  const [candidate,setCandidate]=useState<TtrpgOpenVoiceCandidateV1|null>(null),[job,setJob]=useSfProjectMessageState(''),[audition,setAudition]=useState<{value:TtrpgOpenVoiceAuditionV1;url:string}|null>(null)
  const [quality,setQuality]=useState<QualityReview>(null),[listened,setListened]=useState(false)
  const [rejection,setRejection]=useState<Rejection>(null),[rejectReason,setRejectReason]=useState('')
  const current=useRef(props);current.current=props
  const stop=useCallback(()=>{previewEpoch.current++;previewStop.current();const old=life.current;life.current=null;old?.dispose();if(old)URL.revokeObjectURL(old.url);if(live.current){setAudition(null);setListened(false)}},[])
  const registerPlayer=useCallback((handle:(()=>void)|null)=>{previewStop.current=handle??(()=>undefined)},[])
  const disposeStudio=useCallback(()=>{live.current=false;revision.current++;generation.current?.controller.abort();previewAbort.current?.abort();stop()},[stop])
  const {registerStop}=props
  useLayoutEffect(()=>{live.current=true;registerStop(stop);return()=>{disposeStudio();registerStop(null)}},[registerStop,stop,disposeStudio])
  useLayoutEffect(()=>{if(!props.enabled)stop()},[props.enabled,stop])
  useEffect(()=>{const close=()=>{if(document.hidden)stop()};document.addEventListener('visibilitychange',close);window.addEventListener('pagehide',stop);return()=>{document.removeEventListener('visibilitychange',close);window.removeEventListener('pagehide',stop)}},[stop])
  const refresh=useCallback(async()=>{const token=++revision.current;try{const value=await api.readTtrpgOpenVoiceRequestDeskV1(current.current.input);if(live.current&&revision.current===token)setDesk(value)}catch{if(live.current&&revision.current===token){setDesk(null);stop();setMessage(new SfProjectCopyText("/source_9e82c6f148d0cb0399202100", '配音记录暂不可读取，请核对当前身份。'))}}},[stop, setMessage])
  useEffect(()=>{void refresh()},[props.sequence,refresh])
  const row=desk?.requests.find(r=>r.requestKey===selected),busy=working||sending||props.busy
  const clearDraft=()=>{setSource(null);setPart(null);setOverrides([]);setReading(null);setAgreed(false);setSpoken('')}
  const changedPart=(selection:{textOffset:number;textLength:number})=>{setPart(selection);setOverrides([]);setReading(null);setAgreed(false)}
  const partText=part&&source?source.script.text.slice(part.textOffset,part.textOffset+part.textLength):''
  async function perform(job:()=>Promise<void>){if(locked.current||!live.current)return;locked.current=true;setWorking(true);setMessage('');try{await job()}catch(error){if(live.current)setMessage(error instanceof Error&&error.message.startsWith('本机')?error.message:new SfFeedbackText("/source_c3323a5c2c392146e56d51ca", '操作未完成，请读取原记录并核对本机服务与读法；不会自动重新生成。'))}finally{if(live.current){locked.current=false;setWorking(false)}}}
  const choose=(key:string)=>{stop();setSelected(key);setCandidate(null);setQuality(null);setRejection(null);setRejectReason('');setJob('');setMessage('')}
  async function preview(){const selectedCause=props.view.causes.find(c=>JSON.stringify(c.sourceRef)===cause);if(!selectedCause)return
    const reviewed=source??await api.prepareTtrpgOpenVoiceScriptV1({...props.input,narrationSourceRef:selectedCause.sourceRef,audience,privateActorKey:audience==='private'?actor:null,decision:'review-original-narration-for-voice'})
    if(!live.current)return
    setSource(reviewed)
    const selection=part??(reviewed.script.text.length<=2000?{textOffset:0,textLength:reviewed.script.text.length}:null)
    if(!selection){setMessage(new SfProjectCopyText("/source_b4c50eb31e434f898ff3197f", '请在原文中选取本次朗读片段，最多 2000 字符。'));return}
    setPart(selection);previewAbort.current?.abort();const controller=new AbortController();previewAbort.current=controller
    const result=await api.previewTtrpgOpenVoiceReadingV1({...props.input,sourceReview:reviewed,part:selection,overrides,decision:'preview-this-original-voice-reading',signal:controller.signal})
    if(live.current&&!controller.signal.aborted){setReading(result);setAgreed(false)}
  }
  async function continueGeneration(operation:Generation){
    operation.phase='preparing';await api.prepareTtrpgOpenLocalVoiceExecutionV1({...props.input,requestKey:operation.key,decision:'prepare-this-confirmed-local-voice-execution',voice:operation.voice})
    if(operation.stopRequested||operation.controller.signal.aborted){await api.stopTtrpgOpenLocalVoiceJobV1({...props.input,requestKey:operation.key,decision:'stop-this-original-local-voice-execution'});return}
    operation.phase='running';await refresh()
    const result=await api.generateTtrpgOpenLocalVoiceV1({...props.input,requestKey:operation.key,decision:'generate-this-original-confirmed-local-voice',signal:operation.controller.signal})
    if(result.result.status==='raw-response-recorded'&&!operation.stopRequested&&!operation.controller.signal.aborted&&live.current){const review=await api.prepareTtrpgOpenVoiceCandidateV1({...props.input,requestKey:operation.key,decision:'review-this-original-local-voice-result'});if(live.current){setCandidate(review.candidate);setQuality(null)}}
    if(live.current&&!operation.stopRequested)setMessage(new SfProjectCopyText("/source_fadd9a3d93fe11101756b714", '原任务状态已保存，请核对候选；播放仍须单独准备。'))
  }
  async function finishGeneration(operation:Generation){if(generation.current===operation)generation.current=null;if(live.current){setSending(false);setAgreed(false);await refresh();try{await props.onChanged()}catch{if(live.current)setMessage(new SfProjectCopyText("/source_26d706431315d6bdaa3a5d34", '原记录已保存，桌面尚未刷新，请重新读取。'))}}}
  async function generate(){if(!source||!part||!reading||!agreed||generation.current)return
    const operation:Generation={controller:new AbortController(),key:'',phase:'checking',stopRequested:false,voice:readTtrpgNarratorVoiceV1()};generation.current=operation;setSending(true);setMessage('')
    try{
      await probeTtrpgOpenLocalVoiceProfileV1(currentTtrpgOpenVoiceProductProfileV1(operation.voice),operation.controller.signal)
      operation.phase='reserving'
      const reserved=await api.reserveTtrpgOpenVoiceRequestV1({...props.input,review:source,part,submissionKey:`voice.ui.${crypto.randomUUID()}`,readingConfirmation:{review:reading,decision:'confirm-this-exact-local-voice-reading'},decision:'reserve-this-original-voice-part'})
      operation.key=reserved.requestKey
      if(live.current)choose(reserved.requestKey)
      if(operation.controller.signal.aborted){await api.cancelTtrpgOpenVoiceRequestV1({...props.input,requestKey:operation.key,decision:'cancel-this-unsent-voice-request'});return}
      await continueGeneration(operation)
    }catch{if(live.current&&!operation.stopRequested)setMessage(operation.phase==='checking'?new SfFeedbackText("/source_6138b9e539b3299e0d5d6eec", '所选声线的本机生成器尚未就绪，请先准备本机配音服务，或继续文字游玩。本次未预留配音任务。'):new SfFeedbackText("/source_3bc6aeac1ccdf7b23a8105b6", '生成已结束等待或结果未知，请核对原记录；不会自动重发。'))}
    finally{await finishGeneration(operation)}
  }
  async function generateExisting(){if(generation.current||locked.current||!selected||!live.current)return
    const operation:Generation={controller:new AbortController(),key:selected,phase:'preparing',stopRequested:false,voice:readTtrpgNarratorVoiceV1()};generation.current=operation;setSending(true);setMessage('')
    try{await continueGeneration(operation)}catch{if(live.current&&!operation.stopRequested)setMessage(new SfProjectCopyText("/source_5bfece4260b510387d0488fb", '原生成已结束等待或结果未知，请读取原任务，不会自动重发。'))}finally{await finishGeneration(operation)}
  }
  async function requestStop(){const operation=generation.current,key=operation?.key||selected;if(!key&&!operation)return
    if(stopLocked.current)return
    if(operation){operation.stopRequested=true;if(operation.phase!=='running'){operation.controller.abort();setMessage(new SfProjectCopyText("/source_e51f1fe400606131c2793d7c", '正在停止本次准备，原记录会保留。'));return}}
    stopLocked.current=true;setStopping(true);stop();try{const result=await api.stopTtrpgOpenLocalVoiceJobV1({...props.input,requestKey:key,decision:'stop-this-original-local-voice-execution'});if(live.current){setJob(jobLabels[result.backend.status]??new SfMappedCopyText("/source_af11113c1802d7588b8346c0", '原任务需要核对'));setMessage(result.cancellationConfirmed?new SfFeedbackText("/source_c890eef027f8a9ca09494343", '原任务已确认停止。'):new SfFeedbackText("/source_da0dd974f7864e47a3ff0605", '已请求停止，请核对是否实际关闭。'))}}catch{if(live.current)setMessage(new SfProjectCopyText("/source_0b2499500890095aca9f4b79", '停止结果尚需核对，请保留原任务。'))}finally{operation?.controller.abort();stopLocked.current=false;if(live.current){setStopping(false);await refresh()}}}
  async function prepareAudition(){if(!candidate||!props.enabled)return;stop();const token=previewEpoch.current
    const value=await api.prepareTtrpgOpenVoiceAuditionV1({...props.input,requestKey:selected,candidateHash:candidate.candidateHash,decision:'prepare-audition-for-this-original-voice-candidate'})
    if(!live.current||!current.current.enabled||previewEpoch.current!==token)return
    const observer=api.observeTtrpgOpenVoiceAuditionV1(value,()=>{stop();if(live.current)setMessage(new SfProjectCopyText("/source_6d83e5378b2a42d22b92e91c", '本次试听已关闭，请重新核对权限或原记录。'))})
    try{await observer.ready;if(!live.current||!current.current.enabled||previewEpoch.current!==token){observer.dispose();return}const url=URL.createObjectURL(value.blob);life.current={url,dispose:observer.dispose};setAudition({value,url})}catch(error){observer.dispose();throw error}
  }
  async function readRejection(){const saved=await api.readTtrpgOpenVoiceCandidateRejectionV1({...props.input,requestKey:selected})
    if(!live.current)return
    if(saved){stop();setRejection(saved);setRejectReason(saved.rejection.reason);setCandidate(null);setQuality(null)}
    else setMessage(new SfProjectCopyText("/source_929f5d2a99af7e7b96445f9f", '未发现原拒绝决定；可继续核对原音频候选。'))
    await refresh();return saved
  }
  async function readCandidate(){
    const rejected=await api.readTtrpgOpenVoiceCandidateRejectionV1({...props.input,requestKey:selected})
    if(!live.current)return
    if(rejected){stop();setRejection(rejected);setRejectReason(rejected.rejection.reason);setCandidate(null);setQuality(null);await refresh();return}
    const value=await api.prepareTtrpgOpenVoiceCandidateV1({...props.input,requestKey:selected,decision:'review-this-original-local-voice-result'})
    const saved=await api.readTtrpgOpenVoiceCandidateReviewV1({...props.input,requestKey:selected,candidateHash:value.candidate.candidateHash})
    if(live.current){setCandidate(value.candidate);setQuality(saved);setRejection(null);setListened(false)}await refresh()
  }
  async function confirmQuality(){if(!candidate)return
    stop()
    const saved=await api.acceptTtrpgOpenVoiceCandidateReviewV1({...props.input,requestKey:selected,candidateHash:candidate.candidateHash,
      decision:'accept-this-original-voice-candidate-for-review',listening:'self-reported-original-listening',judgment:'acceptable-to-me'})
    if(live.current){setQuality(saved);setListened(false);setMessage(new SfProjectCopyText("/source_ad22bb4633f03991e4d4b589", '本人试听确认已保存，原生成任务已核验完成；尚未加入本局音轨。'));await refresh();await props.onChanged()}
  }
  async function rejectQuality(){const candidateHash=rejection?.rejection.candidateHash??candidate?.candidateHash;if(!candidateHash)return
    stop()
    const saved=await api.rejectTtrpgOpenVoiceCandidateReviewV1({...props.input,requestKey:selected,candidateHash,
      decision:'reject-this-original-voice-candidate-for-session-use',listening:'self-reported-original-listening',judgment:'not-acceptable-to-me',reason:rejection?.rejection.reason??rejectReason})
    if(live.current){setRejection(saved);setRejectReason(saved?.rejection.reason??rejectReason);setCandidate(null);setQuality(null);setListened(false)
      setMessage(saved?.complete?new SfFeedbackText("/source_5c98530ff60a2e30572f8f4f", '本人拒绝已保存，原音频保留，未加入音轨。'):new SfFeedbackText("/source_d864b00d5435d09946f9f194", '原拒绝决定已保存，请读取并补齐原回执。'));await refresh();await props.onChanged()}
  }
  const reviewCandidateHash=rejection?.rejection.candidateHash??candidate?.candidateHash??quality?.review.candidateHash
  const rejectionInterrupted=!!rejection&&!rejection.complete&&['failed','cancelled','completed','recovery_required'].includes(rejection.runState)
  const rejectionPaused=!!rejection&&['paused','recovering'].includes(rejection.runState)
  async function resumeReview(){if(!reviewCandidateHash)return;stop()
    await api.resumeTtrpgOpenVoiceCandidateReviewV1({...props.input,requestKey:selected,candidateHash:reviewCandidateHash,decision:'resume-this-original-voice-review-without-inference'})
    if(live.current){await readCandidate();setMessage(new SfProjectCopyText("/source_5f53e17bd5d1317daf1e5831", '原审阅已恢复，不会重新生成或自动确认听感。'))}
  }
  return <details data-testid="ttrpg-open-voice-studio"><summary><SfProjectMessage id="/source_60d3acd323be1f9bfe3ae20a" /></summary>
    <p><SfProjectMessage id="/source_e6abb48742a1fab5719ee177" params={{p0: (TTRPG_NARRATOR_VOICES_V1.find(v=>v.id===narratorVoice)!.label.formatNative(lang))}} /></p>{message&&<p role="status">{message}</p>}
    <button disabled={busy||!props.view.canPlay} onClick={()=>void perform(async()=>{
      await probeTtrpgOpenLocalVoiceProfileV1(currentTtrpgOpenVoiceProductProfileV1(narratorVoice))
      if(live.current)setMessage(new SfProjectCopyText("/source_67af304fa9a2a29b76a76f99", '所选声线已就绪。检查没有生成配音；选择原文并确认读法后才能开始。'))
    })}><SfProjectMessage id="/source_59c5b18af1c5c05ea14103d4" /></button>
    <aside aria-label={sfProjectCopy.text("/source_60f920efd1fe41b719955039")}><p><strong><SfProjectMessage id="/source_60f920efd1fe41b719955039" /></strong></p>
      <p><SfProjectMessage id="/source_b488cab9c0a2cc27f8cf10f2" /></p>
      <p><SfProjectMessage id="/source_e402889276f87b12956c0c01" /></p>
    </aside>
    <fieldset disabled={busy||!props.view.canPlay}><legend><SfProjectMessage id="/source_6757bcfd279d9dd704607cf0" /></legend>
      <label><SfProjectMessage id="/source_224353e29898f8cd2580d332" params={{p0: (<select aria-label={sfProjectCopy.text("/source_12d2db1240262503e25b8030")} value={cause} onChange={e=>{clearDraft();setCause(e.target.value)}}><option value=""><SfProjectMessage id="/source_0fe7edb740e2df68a5971df4" /></option>{props.view.causes.map(c=><option key={JSON.stringify(c.sourceRef)} value={JSON.stringify(c.sourceRef)}>{c.text.slice(0,60)}</option>)}</select>)}} /></label>
      <label><SfProjectMessage id="/source_fa66775dfc7987aa76890ce2" params={{p0: (<select aria-label={sfProjectCopy.text("/source_ab12aad4874d488f33b490a3")} value={audience} onChange={e=>{clearDraft();setAudience(e.target.value as typeof audience)}}><option value="party"><SfProjectMessage id="/source_bf2a3a827a295fce11c9c870" /></option>{props.view.privateControlAllowed&&<><option value="private"><SfProjectMessage id="/source_237ee2bfd4076bf61d7a0c4d" /></option><option value="gm-only"><SfProjectMessage id="/source_9ab8b5dd3c9df866756d2b86" /></option></>}</select>)}} /></label>
      {audience==='private'&&<label><SfProjectMessage id="/source_1835913d881feebedb436ff1" params={{p0: (<select aria-label={sfProjectCopy.text("/source_65f4b453d22f6024d5bfb3fd")} value={actor} onChange={e=>{clearDraft();setActor(e.target.value)}}><option value=""><SfProjectMessage id="/source_48712c79752e942d9725ae3d" /></option>{props.view.players.map(p=><option key={p.actorKey} value={p.actorKey}>{p.name}</option>)}</select>)}} /></label>}
      {source&&<><textarea ref={originalBox} readOnly aria-label={sfProjectCopy.text("/source_2223119ce8b26c824b5a1dcc")} value={source.script.text}/><button onClick={()=>{const box=originalBox.current;if(box&&box.selectionEnd>box.selectionStart)changedPart({textOffset:box.selectionStart,textLength:box.selectionEnd-box.selectionStart})}}><SfProjectMessage id="/source_bed46824b38dc9a8ce4f6c15" /></button></>}
      {partText&&<><p><SfProjectMessage id="/source_d9a1c6f2090bac743b0348a6" params={{p0: (partText.length)}} /></p><textarea ref={partBox} readOnly aria-label={sfProjectCopy.text("/source_2341cfb7d59c8d5a18ef3062")} value={partText}/>
        <label><SfProjectMessage id="/source_5ba88f180e94dca9c4d8216d" params={{p0: (<input aria-label={sfProjectCopy.text("/source_bcb6046ab632d10424b7dcfe")} value={spoken} maxLength={4000} onChange={e=>setSpoken(e.target.value)}/>)}} /></label><button disabled={!spoken.trim()} onClick={()=>{const box=partBox.current;if(!box||box.selectionEnd<=box.selectionStart)return;setOverrides(old=>[...old,{textOffset:box.selectionStart,textLength:box.selectionEnd-box.selectionStart,spokenText:spoken}].sort((a,b)=>a.textOffset-b.textOffset));setSpoken('');setReading(null);setAgreed(false)}}><SfProjectMessage id="/source_1ec21b6a35a3e9847dcdc558" /></button>
        {overrides.map((o,i)=><p key={i}>{partText.slice(o.textOffset,o.textOffset+o.textLength)} → {o.spokenText}<button onClick={()=>{setOverrides(rows=>rows.filter((_,n)=>n!==i));setReading(null);setAgreed(false)}}><SfProjectMessage id="/source_a367e54eb9645dc9e41e3422" /></button></p>)}</>}
      <button disabled={!cause||audience==='private'&&!actor||!!part&&part.textLength>2000} onClick={()=>void perform(preview)}><SfProjectMessage id="/source_15f2222a7d3eccd5f386875d" /></button>
      {reading&&<><p aria-label={sfProjectCopy.text("/source_ecc585746c13eed6118cac27")}>{reading.preview.normalizedText??reading.preview.readingText}</p>{reading.preview.issues.map((issue,i)=><p key={i}><SfProjectMessage id="/source_e32a819fdde2f0b77568da8b" params={{p0: (reading.preview.readingText.slice(issue.textOffset,issue.textOffset+issue.textLength))}} /></p>)}
        <p><SfProjectMessage id="/source_a4548061052de410076fdd32" params={{p0: (source?.script.scope.recipients.map(r=>r.role==='gm'?sfDisplayCopy.text("/source_1561e3b8c8fd136785b0c1a3"):props.view.players.find(p=>p.actorKey===r.actorKey)?.name??sfDisplayCopy.text("/source_c27b77a43264f93caecf9032")).join('、'))}} /></p>
        <label><SfProjectMessage id="/source_1ac212dbe0e670f585b52e7a" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy.text("/source_86a559ffe17a7213e592f806")} checked={agreed} onChange={e=>setAgreed(e.target.checked)}/>)}} /></label><button disabled={!agreed||reading.preview.status!=='ready-for-reading-review'} onClick={()=>void generate()}><SfProjectMessage id="/source_110bc46aad7cd889829db391" /></button></>}
    </fieldset>
    {desk?.budget&&<p><SfProjectMessage id="/source_099f0b2745bfc2f01c239ed3" params={{p0: (desk.budget.requests), p1: (desk.budget.characters)}} /></p>}
    <button disabled={working} onClick={()=>void refresh()}><SfProjectMessage id="/source_58b5a6cc19fa29578d2c37ef" /></button>
    <select aria-label={sfProjectCopy.text("/source_96e7963f8136f257e8a58369")} value={selected} disabled={sending||working} onChange={e=>choose(e.target.value)}><option value=""><SfProjectMessage id="/source_a89a22212a631fbde32a948a" /></option>{desk?.requests.map(r=><option key={r.requestKey} value={r.requestKey}>{r.script.text.slice(r.part.textOffset,r.part.textOffset+r.part.textLength).slice(0,50)} · {r.status==='history-only'?<SfProjectMessage4 id="/source_ed765ef62edc158375a13c2d" />:r.status==='cancelled-before-send'?<SfProjectMessage4 id="/source_1f09917d209d3af7bbcd9e65" />:r.execution?.dispatchRecorded?<SfProjectMessage2 id="/source_9d6ce8288b2d8f2b796343dc" />:<SfProjectMessage2 id="/source_b0877147ec08a6881b2b51c0" />}</option>)}</select>
    {row&&<section><p className="sf-open-audio-caption">{row.script.text.slice(row.part.textOffset,row.part.textOffset+row.part.textLength)}</p>{row.reading&&<p><SfProjectMessage id="/source_b53f0f38f3af3be19498b415" params={{p0: (row.reading.normalizedText)}} /></p>}
      {row.status==='history-only'?<p><SfProjectMessage id="/source_abf4744ba0e17d3980b3ac20" /></p>:row.status!=='cancelled-before-send'&&<div className="sf-open-audio-actions">
        {!row.intentComplete&&<button disabled={busy} onClick={()=>void perform(async()=>{await api.recoverTtrpgOpenVoiceIntentV1({...props.input,requestKey:selected,decision:'verify-original-voice-intent-only'});await refresh()})}><SfProjectMessage id="/source_079aec4f705bc6f352025397" /></button>}
        {!row.execution&&<button disabled={busy} onClick={()=>void perform(async()=>{await api.cancelTtrpgOpenVoiceRequestV1({...props.input,requestKey:selected,decision:'cancel-this-unsent-voice-request'});await refresh()})}><SfProjectMessage id="/source_df1e296c36d3e506433a3340" /></button>}
        {!row.execution?.dispatchRecorded&&row.reading&&<button disabled={busy||!row.intentComplete} onClick={()=>void perform(async()=>{await api.prepareTtrpgOpenLocalVoiceExecutionV1({...props.input,requestKey:selected,decision:'prepare-this-confirmed-local-voice-execution',voice:readTtrpgNarratorVoiceV1()});await refresh()})}><SfProjectMessage id="/source_f3144126f939399e3befdd15" /></button>}
        {row.execution&&!row.execution.dispatchRecorded&&row.reading&&<button disabled={busy} onClick={()=>void generateExisting()}><SfProjectMessage id="/source_4cf590f7850a83279673a288" /></button>}
        {row.execution&&<><button disabled={stopping} onClick={()=>void requestStop()}><SfProjectMessage id="/source_372b8f0fdaa92dd320e4dbc6" /></button><button disabled={working} onClick={()=>void perform(async()=>{const result=await api.readTtrpgOpenLocalVoiceJobV1({...props.input,requestKey:selected});if(live.current)setJob(jobLabels[result.backend.status]??new SfMappedCopyText("/source_cf9ce8f32b5cf39a43b18ad5", '原状态需要核对'))})}><SfProjectMessage id="/source_a9eb06557eb443947d86f16a" /></button></>}
        {row.execution?.dispatchRecorded&&<><button disabled={busy} onClick={()=>void perform(async()=>{await api.recoverTtrpgOpenLocalVoiceRawV1({...props.input,requestKey:selected,decision:'recover-this-original-local-voice-raw-without-resending'});await refresh()})}><SfProjectMessage id="/source_ffb70420880b73c46f494a15" /></button><button disabled={busy||!row.execution?.rawResponseEvidenceRecorded} onClick={()=>void perform(readCandidate)}><SfProjectMessage id="/source_93cbd17cf602859c4d93a077" /></button></>}
        {row.execution?.rawResponseEvidenceRecorded&&<button disabled={busy} onClick={()=>void perform(async()=>{await readRejection()})}><SfProjectMessage id="/source_48c7e197dfa3d831e2c63e25" /></button>}
        {row.execution&&['paused','recovering'].includes(row.execution.runState)&&<button disabled={busy||!props.view.canPlay||!reviewCandidateHash} onClick={()=>void perform(resumeReview)}><SfProjectMessage id="/source_1225f35cdf836032aa85c1aa" /></button>}
      </div>}{job&&<p role="status">{job}</p>}</section>}
    {(sending||generation.current)&&<button disabled={stopping} onClick={()=>void requestStop()}><SfProjectMessage3 id="/source_d76434cccefd228e8085c9e4" /></button>}
    {candidate&&<section data-testid="ttrpg-voice-candidate"><h4>{candidate.artifact.status==='blocked'?<SfProjectMessage2 id="/source_f3216d4d7ecea3de10848493" />:quality?.complete?<SfProjectMessage2 id="/source_2bcd0ffcde16b9ecceab605c" />:quality?<SfProjectMessage2 id="/source_51c0fcb8cbfa8f0ba20ec414" />:<SfProjectMessage2 id="/source_5ec5bd2e886fadfbba3836a3" />}</h4><p><SfProjectMessage id="/source_b62e9b80576c2e7e823c3242" params={{p0: (ttrpgOpenOriginalVoiceLabelV1(candidate.artifact.requestEvidence.model))}} /></p>{candidate.artifact.issues.map(issue=><p key={issue.code}>{creativeIssueText(lang, issue)}</p>)}
      <p>{quality?<SfProjectMessage2 id="/source_032f7168c1bf9c4902428e47" />:<SfProjectMessage2 id="/source_77eb51ccd9029b9e95098ad7" />}</p><button disabled={busy||!props.enabled||candidate.artifact.status==='blocked'} onClick={()=>void perform(prepareAudition)}><SfProjectMessage id="/source_be8de0a64a64473cc081558b" /></button>{!props.enabled&&<p><SfProjectMessage id="/source_cfd3291a0fab8c177a57af08" /></p>}
      {!quality&&!rejection&&candidate.artifact.status!=='blocked'&&<><p><SfProjectMessage id="/source_05352de6b6aaa6e604198c24" /></p><label><SfProjectMessage id="/source_e4d18f86ac5fec3658cf6015" params={{p0: (<input type="checkbox" aria-label={sfProjectCopy.text("/source_3e89ae317d94458f06a3cd2e")} disabled={busy||!audition} checked={listened} onChange={e=>setListened(e.target.checked)}/>)}} /></label><button disabled={busy||!audition||!listened} onClick={()=>void perform(confirmQuality)}><SfProjectMessage id="/source_90114731a52bc3a750a300b6" /></button>
        <label><SfProjectMessage id="/source_8df48933bbab1853fa89bf99" params={{p0: (<textarea aria-label={sfProjectCopy.text("/source_3d1f690f3b16eaaa260c0037")} value={rejectReason} maxLength={2000} disabled={busy} onChange={e=>setRejectReason(e.target.value)}/>)}} /></label>
        <button disabled={busy||!audition||!listened||!rejectReason.trim()} onClick={()=>void perform(rejectQuality)}><SfProjectMessage id="/source_34b52485005a8439a9cab980" /></button></>}
      {quality&&!quality.complete&&<button disabled={busy} onClick={()=>void perform(confirmQuality)}><SfProjectMessage id="/source_a71070c60ff2fd3c5b549098" /></button>}
    </section>}
    {rejection&&<section data-testid="ttrpg-voice-rejection"><h4>{rejection.complete?<SfProjectMessage2 id="/source_75c4c4a330b52cf4b73a0e9d" />:rejectionInterrupted?<SfProjectMessage2 id="/source_0eb3e9105f18c9deb44637bb" />:<SfProjectMessage2 id="/source_b73f79b248ad627e0fc744a8" />}</h4><p>{rejection.rejection.reason}</p>
      <p><SfProjectMessage id="/source_5c5fa414259f0cc4e4c107af" /></p>
      {rejectionInterrupted&&<p><SfProjectMessage id="/source_7b07c7432b36041bdc2fe124" /></p>}
      {rejectionPaused&&<p><SfProjectMessage id="/source_a63b1ac98d790506ed429913" /></p>}
      {!rejection.complete&&!rejectionInterrupted&&<button disabled={busy||rejectionPaused} onClick={()=>void perform(rejectQuality)}><SfProjectMessage id="/source_3b50b362df0bf2c24f61f52c" /></button>}
    </section>}
    {selected&&!rejection&&<TtrpgOpenGeneratedVoiceAdoption key={JSON.stringify([props.input.scope,props.input.sessionId,props.input.viewerKey,selected])}
      input={props.input} requestKey={selected} candidateHash={candidate?.candidateHash} reviewed={!!quality?.complete} canPlay={props.view.canPlay}
      busy={busy} sequence={props.sequence} stopAudition={stop} onChanged={props.onChanged}/>}
    {audition&&<TtrpgOpenVoiceAuditionPlayer audition={audition.value} url={audition.url} register={registerPlayer} onFailure={()=>{stop();setMessage(new SfProjectCopyText("/source_42232fd3b7c42116992285c9", '本次音频无法播放，原候选保留。'))}}/>}
  </details>
}
