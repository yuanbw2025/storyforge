import type { ProjectUiMessage } from '../i18n/project-message-state'
import { ProjectCopyText } from '../i18n/project-copy-value'
import { useBuiltinGameCopy } from '../i18n/builtin-game-copy-react'
import { useBuiltinStoryCopy } from '../i18n/builtin-story-copy-react'
import {getProjectCopy as getSfHelperCopy} from "../i18n/project-copy-browser"
import {getLang as getSfDisplayLocale} from "../i18n"
import { useProjectCopy as useSfProjectCopy2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage3 } from "../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyMessage as SfProjectMessage2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowLeft, ArrowRight, BookOpen, Check, ChevronRight, Compass, Eye, Flag, Headphones, Map, MessageCircle, Pause, Play, RotateCcw, Save, Settings2, VolumeX, X } from 'lucide-react'
import { useAdventureGamePlayerStore } from '../stores/adventure-game-player'
import { readBoundInstances } from '../lib/product/runtime-instances'
import { findInstalledTidemark, installTidemark } from '../lib/tidemark/production'
import { PLACES as CANONICAL_PLACES, type PlaceKey, type CastKey } from '../lib/tidemark/definition'
import { openTidemarkPlayer, tidemarkSessions } from '../lib/tidemark/player'
import { readTidemarkPreferences, saveTidemarkPreferences } from '../lib/tidemark/preferences'
import { createTidemarkScene, type TidemarkScene } from '../lib/tidemark/scene'
import '../components/text-game/tidemark.css'

function Modal({ title, onClose, children }: { title: string; onClose(): void; children: ReactNode }) {
  const sfProjectCopy = useSfProjectCopy()

  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { const element=ref.current; element?.showModal(); return () => element?.close() }, [])
  return <dialog ref={ref} className="tm-modal" aria-label={title} onCancel={event => { event.preventDefault(); onClose() }}>
    <header><div><small><SfProjectMessage id="/source_71849ee25f16f29812e51d03" /></small><h2>{title}</h2></div><button className="tm-icon" aria-label={sfProjectCopy.text("/source_e453bb7ac8e1856af3f803a2")} onClick={onClose}><X /></button></header>{children}
  </dialog>
}

function TidemarkCanvas({ playing, initialPlace, paused, low, quest, speaker, ending, onNearby, onFailure, apiRef, onInteract }: {
  playing: boolean; initialPlace: PlaceKey; paused: boolean; low: boolean; quest: PlaceKey; speaker: CastKey; ending: boolean;
  onNearby(place: PlaceKey|null): void; onFailure(message: ProjectUiMessage): void; onInteract(): void; apiRef: React.MutableRefObject<TidemarkScene|null>;
}) {
  const host=useRef<HTMLDivElement>(null)
  const callbacks=useRef({onNearby,onFailure,onInteract});callbacks.current={onNearby,onFailure,onInteract}
  useEffect(()=>{
    if(!host.current)return
    let arrival=Promise.resolve();let active=true
    try {
      const api=createTidemarkScene(host.current,{initialPlace, preview:!playing,reducedMotion:window.matchMedia('(prefers-reduced-motion: reduce)').matches,
        onNearby:place=>callbacks.current.onNearby(place),onFailure:(message,copy)=>callbacks.current.onFailure(copy??message),onInteract:()=>callbacks.current.onInteract(),
        onArrive:place=>{const sessionId=useAdventureGamePlayerStore.getState().selectedSessionId;arrival=arrival.then(async()=>{const store=useAdventureGamePlayerStore.getState();if(!active||store.selectedSessionId!==sessionId)return;const current=store.runtimeState.adventure?.currentLocationKey;if(current&&current!==place)await store.act(`move.${current}.${place}`)}).catch(error=>{if(active)callbacks.current.onFailure(error instanceof Error?preserveSfProjectMessage(error,error.message):new ProjectCopyText("/source_9029793f7639983a49409215", '地点保存失败'))})},
      });apiRef.current=api
      return()=>{active=false;api.dispose();apiRef.current=null}
    }catch(error){callbacks.current.onFailure(error instanceof Error?preserveSfProjectMessage(error,error.message):new ProjectCopyText("/source_43d699cdf41a190c355b51ab", '此设备无法创建三维场景。'))}
    // A mounted view owns a single scene. Navigation is sent through its API.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  },[])
  useEffect(()=>apiRef.current?.setPaused(paused),[paused,apiRef])
  useEffect(()=>apiRef.current?.setQuality(low),[low,apiRef])
  useEffect(()=>apiRef.current?.setQuest(quest,speaker),[quest,speaker,apiRef])
  useEffect(()=>apiRef.current?.setEnding(ending),[ending,apiRef])
  return <div ref={host} className="tm-canvas" />
}

function useSeaSound() {
  const [enabled,setEnabled]=useState(false);const audio=useRef<AudioContext|null>(null)
  useEffect(()=>()=>{void audio.current?.close()},[])
  const toggle=()=>{
    if(audio.current){void audio.current.close();audio.current=null;setEnabled(false);return}
    const context=new AudioContext();audio.current=context
    const master=context.createGain();master.gain.value=.045;master.connect(context.destination)
    ;[130.81,196,261.63,293.66].forEach((frequency,index)=>{const oscillator=context.createOscillator();oscillator.type='sine';oscillator.frequency.value=frequency;const gain=context.createGain();gain.gain.value=.17;oscillator.connect(gain);gain.connect(master);const lfo=context.createOscillator();lfo.frequency.value=.035+index*.008;const depth=context.createGain();depth.gain.value=.1;lfo.connect(depth);depth.connect(gain.gain);oscillator.start();lfo.start()})
    const length=context.sampleRate*4,buffer=context.createBuffer(1,length,context.sampleRate);const data=buffer.getChannelData(0);let brown=0
    for(let i=0;i<length;i++){brown=(brown+(Math.random()*2-1)*.02)/1.02;data[i]=brown*3.5}
    const noise=context.createBufferSource();noise.buffer=buffer;noise.loop=true;const filter=context.createBiquadFilter();filter.type='lowpass';filter.frequency.value=450;noise.connect(filter);filter.connect(master);noise.start();setEnabled(true)
  }
  useEffect(()=>{const visibility=()=>{if(document.hidden)void audio.current?.suspend();else if(enabled)void audio.current?.resume()};document.addEventListener('visibilitychange',visibility);return()=>document.removeEventListener('visibilitychange',visibility)},[enabled])
  return {enabled,toggle}
}

export default function TidemarkPage() {
  const gameCopy = useBuiltinGameCopy('tidemark')
  const { CAST, CHAPTERS, CLUES, ENDINGS, PLACES, SCENES } = gameCopy
  const speakerName = (key: string) => CAST[key as CastKey]?.name ?? key
  const storyCopy = useBuiltinStoryCopy('tidemark')
  const sfProjectCopy3 = useSfProjectCopy2()

 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy2 = useSfProjectCopy()

  const store=useAdventureGamePlayerStore();const api=useRef<TidemarkScene|null>(null);const dialogueRef=useRef<HTMLElement|null>(null)
  const [playing,setPlaying]=useState(false),[installing,setInstalling]=useState(false),[progress,setProgress]=useSfProjectMessageState(''),[error,setError]=useSfProjectMessageState('')
  const [checkingSave,setCheckingSave]=useState(true)
  const [preferences] = useState(readTidemarkPreferences)
  const [releaseId,setReleaseId] = useState<number|null>(null)
  const operationInFlight = useRef(false)
  const [hasSave,setHasSave]=useState(false),[nearby,setNearby]=useState<PlaceKey|null>(null),[fallback,setFallback]=useState(preferences.fallback),[low,setLow]=useState(preferences.low)
  const [panel,setPanel]=useState<'map'|'journal'|'saves'|'settings'|null>(null),[story,setStory]=useState(false),[reading,setReading]=useState(0),[fullText,setFullText]=useState(preferences.fullText)
  const [showAutomatic,setShowAutomatic]=useState(false),[performing,setPerforming]=useState(false)
  const [toast,setToast]=useSfProjectMessageState(''),[puzzle,setPuzzle]=useState(false),[notes,setNotes]=useState<number[]>([]),[puzzleMessage,setPuzzleMessage]=useSfProjectMessageState('')
  const sound=useSeaSound()
  const narrative=store.runtimeState.narrative,adventure=store.runtimeState.adventure,manifest=store.selectedManifest
  const currentScene=SCENES.find(scene=>scene.key===narrative?.currentNodeKey)??SCENES[narrative?.completed?SCENES.length-1:0]
  const finished=Boolean(narrative?.completed),ending=ENDINGS.find(item=>item.key===narrative?.endingKey)
  const currentPlace=PLACES.find(place=>place.key===adventure?.currentLocationKey)??PLACES[0]
  const beats=manifest?.narrative.beats.filter(beat=>beat.nodeKey===narrative?.currentNodeKey).sort((a,b)=>a.order-b.order)??[]
  const beat=beats[reading],readAll=fullText||reading>=beats.length-1
  const choices=manifest?.narrative.choices.filter(choice=>choice.sourceNodeKey===narrative?.currentNodeKey).map(gameCopy.choice)??[]
  const inventory=adventure?.inventory.filter(item=>item.ownerKey==='player'&&item.quantity>0)??[]
  const atQuest=fallback?currentPlace.key===currentScene.place:nearby===currentScene.place&&currentPlace.key===nearby
  const busy=store.busy||store.loading||performing
  const run=async(operation:()=>Promise<unknown>)=>{if(operationInFlight.current||useAdventureGamePlayerStore.getState().busy)return;operationInFlight.current=true;setPerforming(true);setError('');try{await operation()}catch(problem){setError(preserveSfProjectMessage(problem, problem instanceof Error ? problem.message : String(problem)))}finally{operationInFlight.current=false;setPerforming(false)}}
  const interact=useCallback(()=>{if(!playing)return;if(finished||atQuest){setStory(true)}else if(nearby){setToast(gameCopy.metadataMessage('/PLACES/'+PLACES.findIndex(place=>place.key===nearby)+'/description')??'')}},[playing,finished,atQuest,nearby,PLACES,gameCopy,setToast])
  useEffect(() => {
    let active = true
    void (async () => {
      const installed = await findInstalledTidemark()
      if (!installed || !active) return
      // The title only needs a save index. Replay and integrity verification of
      // the selected session belong to the explicit Continue action.
      const sessions = await readBoundInstances(installed.scope)
      if (active) setHasSave(tidemarkSessions(sessions, installed.releaseId).length > 0)
    })().catch(problem => { if (active) setError(preserveSfProjectMessage(problem, problem instanceof Error ? problem.message : String(problem))) })
      .finally(() => { if (active) setCheckingSave(false) })
    return () => { active = false }
  }, [setError])
  useEffect(()=>{if(!toast)return;const timer=window.setTimeout(()=>setToast(''),5000);return()=>window.clearTimeout(timer)},[toast,setToast])
  useEffect(() => { saveTidemarkPreferences({ low, fallback, fullText }) }, [low, fallback, fullText])
  useEffect(() => {
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented || busy || installing || checkingSave) return
      if (event.key === 'Escape') {
        event.preventDefault()
        // Close only the top layer; a puzzle must not reopen Settings, and
        // closing Settings over a conversation must preserve that conversation.
        if (puzzle) setPuzzle(false)
        else if (panel) setPanel(null)
        else if (story) setStory(false)
        else if (playing) setPanel('settings')
        return
      }
      if (panel || puzzle || (event.target as HTMLElement)?.closest('input,textarea,select,[contenteditable=true]')) return
      if (playing && !story && event.key.toLowerCase() === 'm') { event.preventDefault(); setPanel('map') }
      if (story && !event.repeat && [' ', 'Enter'].includes(event.key) && !(event.target as HTMLElement)?.closest('button')) {
        event.preventDefault(); setReading(index => Math.min(beats.length - 1, index + 1))
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [story, panel, puzzle, beats.length, playing, busy, installing, checkingSave])
  const start = async (fresh: boolean) => {
    if (operationInFlight.current) return
    operationInFlight.current = true; setInstalling(true); setError('')
    try {
      const installed = await installTidemark((original,copy)=>setProgress(copy??original))
      setProgress(new ProjectCopyText("/source_cd445c0f54f28f8b528a5558", '正在载入旅程与存档…'))
      await openTidemarkPlayer(installed, fresh)
      setReleaseId(installed.releaseId); setPlaying(true); setHasSave(true); setStory(false); setReading(0)
    } catch (problem) { setError(preserveSfProjectMessage(problem, problem instanceof Error ? problem.message : String(problem))) }
    finally { operationInFlight.current = false; setInstalling(false) }
  }
  const go=(place:PlaceKey)=>{if(finished){setPanel('journal');return}setPanel(null);if(place===currentPlace.key&&atQuest){interact();return}setStory(false);if(fallback)void run(()=>store.act(`move.${currentPlace.key}.${place}`));else{api.current?.travel(place);setToast(((p0: string | ProjectCopyText) => new ProjectCopyText("/source_bdf7e035a5b7663e370ae0ea", `正在前往${p0}`, {p0}))(gameCopy.metadataMessage('/PLACES/'+PLACES.findIndex(item=>item.key===place)+'/title')??'undefined'))}}
  const collect=async(key:string)=>{await run(async()=>{await store.act(`inspect.${key}`);setToast(((p0: string | ProjectCopyText) => new ProjectCopyText("/source_cd3911d1f91bd5176ea582ab", `已收录：${p0}`, {p0}))(gameCopy.metadataMessage('/CLUES/'+CLUES.findIndex(clue=>clue.key===key)+'/title')??'undefined'))})}
  const choose=(choiceKey:string)=>void run(async()=>{await store.choose(choiceKey);const next=useAdventureGamePlayerStore.getState().runtimeState.narrative;setReading(0);const nextScene=SCENES.find(scene=>scene.key===next?.currentNodeKey);setStory(Boolean(next?.completed)||nextScene?.place===currentPlace.key)})
  useEffect(()=>{if(dialogueRef.current){dialogueRef.current.scrollTop=0;const script=dialogueRef.current.querySelector('.tm-script');if(script)script.scrollTop=0}},[narrative?.currentNodeKey])
  const sceneFailure=useCallback((message:ProjectUiMessage)=>{setError(message);setFallback(true)},[setError])
  return <main aria-busy={busy||installing||checkingSave} className={`tm-game ${playing?'tm-playing':'tm-title-screen'}`}>
    {!fallback&&<TidemarkCanvas key={playing?`play-${store.selectedSessionId}`:'preview'} playing={playing} initialPlace={currentPlace.key} paused={Boolean(panel||story||puzzle||installing||busy||checkingSave)} low={low} quest={currentScene.place} speaker={currentScene.speaker} ending={finished} onNearby={setNearby} onFailure={sceneFailure} apiRef={api} onInteract={interact}/>}
    <div className="tm-vignette"/>
    <header className="tm-topbar"><Link to="/openworld" className="tm-back"><ArrowLeft size={15}/><span><SfProjectMessage3 id="/source_78aae56382b0cb425ad90007" /></span></Link><span className="tm-edition"><SfProjectMessage id="/source_336afc0f5983566b3dedd71c" params={{p0: (<i/>)}} /></span><div><button className="tm-icon" title={sound.enabled?sfProjectCopy3.text("/source_e006e51cb9c93b2ce7e8521a"):sfProjectCopy3.text("/source_c7f2806cc8316971c152cf60")} aria-label={sound.enabled?sfProjectCopy3.text("/source_e006e51cb9c93b2ce7e8521a"):sfProjectCopy3.text("/source_c7f2806cc8316971c152cf60")} onClick={sound.toggle}>{sound.enabled?<Headphones/>:<VolumeX/>}</button><button className="tm-icon" aria-label={sfProjectCopy2.text("/source_57444f5c18aea99609f17f1f")} disabled={busy||installing} onClick={()=>setPanel('settings')}><Settings2/></button></div></header>
    {!playing?<section className="tm-title-content"><div className="tm-overline"><SfProjectMessage id="/source_b321db7e90e29d3d7dc4e22b" params={{p0: (<span/>)}} /></div><h1><SfProjectMessage id="/source_28e117e1950e7947dd9d6960" params={{p0: (<span><SfProjectMessage id="/source_b98f70857c8814cb0dcadd33" /></span>)}} /></h1><h2><SfProjectMessage id="/source_a30c20b5b65f6afce65f42c3" /></h2><p className="tm-title-copy"><SfProjectMessage id="/source_8ed2ccce3c3b4f9229daf940" params={{p0: (<br/>)}} /></p><div className="tm-title-actions">{hasSave&&<button className="tm-primary" disabled={installing||checkingSave} onClick={()=>void start(false)}><SfProjectMessage id="/source_7b99a03bf789b44616f504fd" params={{p0: (<Play size={16}/>), p1: (<ArrowRight size={17}/>)}} /></button>}<button className={hasSave?'tm-secondary':'tm-primary'} disabled={installing||checkingSave} onClick={()=>void start(true)}>{installing?<SfProjectMessage2 id="/source_6c3e04c47c4c0cd5e8af3466" />:<SfProjectMessage2 id="/source_a1ee6f3d61bb8bb9e644b55c" />}<ArrowRight size={17}/></button></div><div className="tm-title-facts"><span><SfProjectMessage id="/source_cce287365eabdd43473c6ed2" /></span><i/><span><SfProjectMessage id="/source_60dbfbbd69f3857c08a1c16c" /></span><i/><span><SfProjectMessage id="/source_085a3cdbb870e0d1c82cbf0b" /></span></div>{(installing||checkingSave)&&<p role="status" className="tm-progress">{checkingSave?<SfProjectMessage2 id="/source_25d9c2892cf59a15cd365bbd" />:progress}</p>}<Link to="/play/tidemark-echo" className="tm-content-note" style={{display:'block',marginTop:18,color:'#e4c797'}}><SfProjectMessage id="/source_c94b2ab7dc7ebd397e7ad6c4" /></Link><p className="tm-content-note"><SfProjectMessage id="/source_3806ef80730d3547e14ffa31" params={{p0: (<br/>)}} /></p></section>:<>
      <section className="tm-objective"><div className="tm-overline"><SfProjectMessage id="/source_8d9a6600f9d58c4cec4ba604" params={{p0: (currentScene.chapter+1)}} /></div><h2>{finished?ending?.title:CHAPTERS[currentScene.chapter]}</h2><button disabled={busy} onClick={()=>go(currentScene.place)}><span className="tm-diamond"/><span>{finished?<SfProjectMessage2 id="/source_e85b58f434212f5dfa0f423f" />:currentScene.title}<small>{finished?<SfProjectMessage2 id="/source_830ec1f4edab568f2fd19ac6" />:<SfProjectMessage2 id="/source_395da575f6b702922df00bb2" params={{p0: (`${(PLACES.find(place=>place.key===currentScene.place)?.title)}`), p1: (`${(CAST[currentScene.speaker].name)}`)}} />}</small></span><ChevronRight size={15}/></button><div className="tm-chapter-track">{CHAPTERS.map((title,index)=><i key={title} className={index<=currentScene.chapter?'active':''}/>)}</div></section>
      <nav className="tm-toolbar" aria-label={sfProjectCopy2.text("/source_c27a2cb2415fd5b4bb0af891")}><button disabled={busy} onClick={()=>setPanel('map')}><Map/><span><SfProjectMessage id="/source_41ab2e0ecbec6674679cf06c" /></span><kbd>M</kbd></button><button disabled={busy} onClick={()=>setPanel('journal')}><BookOpen/><span><SfProjectMessage id="/source_fc8460803697be338d5c67f7" /></span><small>{inventory.length}</small></button><button disabled={busy} onClick={()=>setPanel('saves')}><Save/><span><SfProjectMessage id="/source_c73a6774d91ca0f610a2d634" /></span></button></nav>
      <div className="tm-place-name"><small><SfProjectMessage id="/source_f6b295ad0a8d80d252fba012" /></small><span>{currentPlace.title}</span><i/></div>
      {!story&&!panel&&<div className="tm-bottom-hud"><div className="tm-control-help"><span><SfProjectMessage id="/source_f5a45793e583b5629e0398b1" params={{p0: (<kbd><SfProjectMessage id="/source_fcb5f40df9be6bae66c1d77a" /></kbd>), p1: (<kbd><SfProjectMessage id="/source_559aead08264d5795d390971" /></kbd>), p2: (<kbd><SfProjectMessage id="/source_8de0b3c47f112c59745f717a" /></kbd>), p3: (<kbd><SfProjectMessage id="/source_3f39d5c348e5b79d06e842c1" /></kbd>)}} /></span><span><SfProjectMessage id="/source_624d927cd26d2fe72ae37284" /></span></div><div className="tm-interaction">{(atQuest||finished)&&<button className="tm-primary" disabled={busy} onClick={interact}><MessageCircle size={18}/>{finished?<SfProjectMessage2 id="/source_db93b4495c5a7b3e297fdda0" />:<SfProjectMessage2 id="/source_3b2aba60e3e8128cbbcdf6c0" params={{p0: (`${(CAST[currentScene.speaker].name)}`)}} />}<kbd><SfProjectMessage id="/source_a9f51566bd6705f7ea6ad54b" /></kbd></button>}{CLUES.filter(clue=>clue.place===currentPlace.key&&(fallback||nearby===currentPlace.key)&&!inventory.some(item=>item.itemKey===clue.key)).map(clue=><button key={clue.key} className="tm-secondary" disabled={busy} onClick={()=>clue.key==='circuit'?(setPuzzle(true),setNotes([]),setPuzzleMessage('')):void collect(clue.key)}><Eye size={15}/>{clue.title}</button>)}</div><small className="tm-saved"><SfProjectMessage id="/source_15cd5b24102a315693d34351" params={{p0: (<span/>)}} /></small></div>}
      {!story&&!panel&&!fallback&&<div className="tm-touch-controls" aria-label={sfProjectCopy2.text("/source_f992ae82c2062ed6aa1586f7")}>{[{label:sfDisplayCopy.text("/source_c0fe0d7bbc3730730aa81f6d"),x:0,z:-1,s:'↑'},{label:sfDisplayCopy.text("/source_233b5e712d1788626bef78e7"),x:-1,z:0,s:'←'},{label:sfDisplayCopy.text("/source_7d506bd0c8d2ec2b661d6966"),x:0,z:1,s:'↓'},{label:sfDisplayCopy.text("/source_09ea06dc6b2b90e8962bbff6"),x:1,z:0,s:'→'}].map(direction=><button key={direction.s} aria-label={direction.label} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);api.current?.setInput(direction.x,direction.z)}} onPointerUp={()=>api.current?.setInput(0,0)} onPointerCancel={()=>api.current?.setInput(0,0)}>{direction.s}</button>)}</div>}
      {fallback&&!story&&<section className="tm-fallback"><Compass/><h2>{currentPlace.title}</h2><p>{currentPlace.description}</p><button className="tm-secondary" onClick={()=>setPanel('map')}><SfProjectMessage id="/source_2e57423335c80b73ebcc0fd1" /></button></section>}
      {story&&<section ref={dialogueRef} className={`tm-dialogue ${fullText?'tm-reading-all':''}`} aria-label={sfProjectCopy2.text("/source_a01f7722ed7817ec6aae52f8")}><header><div><small>{finished?<SfProjectMessage2 id="/source_a070b71f52050290a3ed14ad" />:`${CHAPTERS[currentScene.chapter]} · ${currentScene.order+1}/40`}</small><span>{finished?ending?.title:currentScene.title}</span></div><div><button onClick={()=>setFullText(value=>!value)}>{fullText?<SfProjectMessage2 id="/source_b5e09b6f2bd329d1b17ebd79" />:<SfProjectMessage2 id="/source_0297938e22b6a316b1021fd7" />}</button><button aria-label={sfProjectCopy2.text("/source_19c7123dfb2f1b2997ed7815")} disabled={busy} onClick={()=>setStory(false)}><X size={17}/></button></div></header>{fullText?<div className="tm-script">{beats.map(line=><p key={line.beatKey} className={line.kind==='dialogue'?'is-dialogue':''}>{line.speakerKey&&<b>{speakerName(line.speakerKey)}</b>}{storyCopy(line)}</p>)}</div>:<div className="tm-beat" key={beat?.beatKey}>{beat?.speakerKey&&<span className="tm-speaker">{speakerName(beat.speakerKey)}<small>{CAST[beat.speakerKey as keyof typeof CAST]?.role}</small></span>}<p>{storyCopy(beat)}</p></div>}<footer><small>{fullText?<SfProjectMessage2 id="/source_fce91d556768d1ab12bc74e0" params={{p0: (`${(beats.length)}`)}} />:String(reading+1).padStart(2,'0')+` / ${beats.length}`}</small>{!readAll?<button className="tm-next" onClick={()=>setReading(index=>index+1)}><SfProjectMessage id="/source_711183133be52c95ddf53016" params={{p0: (<ArrowRight size={17}/>), p1: (<kbd><SfProjectMessage id="/source_bfa4a6e0fe42ac287793cd53" /></kbd>)}} /></button>:finished?<button className="tm-next" onClick={()=>{setStory(false);setPanel('journal')}}><SfProjectMessage id="/source_ebdd1a544c4f64ca43dbfc75" params={{p0: (<ArrowRight size={17}/>)}} /></button>:null}</footer>{readAll&&!finished&&<div className="tm-choices">{choices.map(choice=>{const available=narrative?.availableChoiceKeys?.includes(choice.choiceKey);return <button key={choice.choiceKey} disabled={busy||!available} onClick={()=>choose(choice.choiceKey)}><span>{choice.text}<small>{available?choice.description:choice.unavailableReason}</small></span><ArrowRight size={17}/></button>})}{choices.some(choice=>!narrative?.availableChoiceKeys?.includes(choice.choiceKey))&&<button className="tm-leave" disabled={busy} onClick={()=>setStory(false)}><SfProjectMessage id="/source_a42a9018f2f6d8d142ba4364" /></button>}</div>}</section>}
    </>}
    {busy&&!toast&&<div className="tm-toast" role="status"><SfProjectMessage id="/source_50a71673df8af47ab63942d6" /></div>}
    {toast&&<div className="tm-toast" role="status"><Check size={16}/>{toast}</div>}
    {(error||store.error)&&<div className="tm-error" role="alert"><span>{error||store.error}</span><button aria-label={sfProjectCopy2.text("/source_aa311aeac505c3cce1038a59")} onClick={()=>{setError('');useAdventureGamePlayerStore.setState({error:''})}}><X size={15}/></button></div>}
    {panel&&<Modal title={{map:sfDisplayCopy.text("/source_1a1aa5041b68e8d26b7a2881"),journal:sfDisplayCopy.text("/source_4a2cd401109049b0048197d6"),saves:sfDisplayCopy.text("/source_5afb05e7b51fd6281acdd4b6"),settings:sfDisplayCopy.text("/source_18d629819d146dff7b2f1c69")}[panel]} onClose={()=>setPanel(null)}>
      {panel==='map'&&<><div className="tm-map-art"><svg viewBox="0 0 280 310" role="img" aria-label={sfProjectCopy2.text("/source_d7847c3b95b2a53c812d5459")}><ellipse cx="140" cy="155" rx="110" ry="142" fill="#263e44" stroke="#72847a" strokeWidth="1"/>{PLACES.map(place=><g key={place.key}><line x1="140" y1="170" x2={140+place.x*2} y2={205+place.z*2.5} stroke="#716e59" strokeWidth="1"/><circle cx={140+place.x*2} cy={205+place.z*2.5} r={place.key===currentScene.place?5:3} fill={place.key===currentScene.place?'#ecc786':'#a4b7b5'}/><text x={140+place.x*2} y={195+place.z*2.5} fill="#d7dacf" fontSize="9" textAnchor="middle">{place.title}</text></g>)}</svg><span><SfProjectMessage id="/source_32e1253af90928e6c24e26e3" /></span></div><div className="tm-place-list">{PLACES.map(place=><button key={place.key} disabled={!playing||busy||place.key===currentPlace.key} onClick={()=>go(place.key)}><span>{place.title}<small>{place.key===currentScene.place?<SfProjectMessage2 id="/source_52dffe31bef8983847355eaa" />:place.description}</small></span>{place.key===currentPlace.key?<Check size={16}/>:<ArrowRight size={16}/>}</button>)}</div></>}
      {panel==='journal'&&<><div className="tm-journal-summary"><Flag/><p>{finished?`${ending?.title} · ${ending?.subtitle}`:<SfProjectMessage2 id="/source_718085e54b24456a1af0798e" />}<small><SfProjectMessage id="/source_a840f4c7558ab4bc6c7f4645" params={{p0: (inventory.length), p1: (CLUES.length), p2: (adventure?.quests.filter(quest=>quest.status==='completed').length??0)}} /></small></p></div><h3><SfProjectMessage id="/source_ca838a2661b63c4d0366a615" /></h3>{CLUES.map(clue=>{const found=inventory.some(item=>item.itemKey===clue.key);return <article className={`tm-evidence ${found?'found':''}`} key={clue.key}><small>{PLACES.find(place=>place.key===clue.place)?.title}</small><h4>{found?clue.title:<SfProjectMessage2 id="/source_cb15e5f56435777143e4f6f0" />}</h4><p>{found?clue.description:<SfProjectMessage2 id="/source_91c328b3ef9cf4589b1633c9" />}</p></article>})}<h3><SfProjectMessage id="/source_8b2df72d30144e284ca06b48" /></h3>{(adventure?.actionHistory??[]).filter(action=>action.actionKey.startsWith('answer.')).map(action=><article className="tm-history" key={action.eventSequence}><span>{gameCopy.choiceText(action.actionKey.slice('answer.'.length), 'text', manifest?.adventure.actions.find(definition=>definition.key===action.actionKey)?.label)}</span><p>{gameCopy.choiceText(action.actionKey.slice('answer.'.length), 'description', action.narrative)}</p></article>)}<h3><SfProjectMessage id="/source_fca49a42716f265bcdefdbfe" /></h3>{SCENES.filter(scene=>scene.order<=currentScene.order&&manifest).map(scene=><details key={scene.key}><summary>{scene.title}</summary>{manifest?.narrative.beats.filter(line=>line.nodeKey===scene.key).map(line=><p key={line.beatKey}>{line.speakerKey&&<b>{speakerName(line.speakerKey)}：</b>}{storyCopy(line)}</p>)}</details>)}</>}
      {panel==='saves'&&<><p className="tm-panel-intro"><SfProjectMessage id="/source_0ec42db8a47d2080338e15fc" /></p><button className="tm-primary" disabled={!playing||busy} onClick={()=>void run(async()=>{await store.saveCheckpoint(`${currentScene.title} · ${new Date().toLocaleTimeString(getSfDisplayLocale(),{hour:'2-digit',minute:'2-digit'})}`);setToast(new ProjectCopyText("/source_1fe002122a1a123dcf0038d3", '检查点已保存'))})}><SfProjectMessage id="/source_342aa4219eb2cd527af85bc7" params={{p0: (<Save size={16}/>)}} /></button><button className="tm-setting-button" onClick={()=>setShowAutomatic(value=>!value)}><SfProjectMessage id="/source_e8a36890ecc1716c30e98e15" params={{p0: (showAutomatic?getSfHelperCopy().text("/source_7f524904aed1e1dcd37a819a"):getSfHelperCopy().text("/source_db8db0530432bd1596cd1ef2")), p1: (store.checkpoints.filter(item=>item.name.startsWith('自动 · ')).length)}} /></button>{store.checkpoints.filter(checkpoint=>showAutomatic||!checkpoint.name.startsWith('自动 · ')).map(checkpoint=><article className="tm-save-row" key={checkpoint.id}><div><strong>{CANONICAL_PLACES.reduce((name,place)=>name.replace(` · ${place.key} · `,` · ${place.title} · `),checkpoint.name)}</strong><small>{new Date(checkpoint.createdAt).toLocaleString(getSfDisplayLocale())}</small></div><button disabled={busy} onClick={()=>void run(async()=>{await store.forkCheckpoint(checkpoint.id!);setPanel(null);setStory(false);setReading(0);setNearby(null)})}><SfProjectMessage id="/source_a6e07b1f4b822a008bf42bb8" params={{p0: (<RotateCcw size={15}/>)}} /></button></article>)}<h3><SfProjectMessage id="/source_96000b7234f201ddf82f9432" /></h3>{tidemarkSessions(store.sessions,releaseId??-1).map(session=><button className="tm-session-row" key={session.id} disabled={busy||session.id===store.selectedSessionId} onClick={()=>void run(async()=>{await store.select(session.id!);setPlaying(true);setStory(false);setPanel(null);setReading(0)})}><span>{session.title}<small>{new Date(session.updatedAt).toLocaleString(getSfDisplayLocale())}</small></span>{session.id===store.selectedSessionId?<Check size={16}/>:<Play size={16}/>}</button>)}</>}
      {panel==='settings'&&<><p className="tm-panel-intro"><SfProjectMessage id="/source_c28fd09ff68a9c6acdc4324b" /></p><label className="tm-toggle"><span><SfProjectMessage id="/source_89cb5c022250d6ee95b8ef25" params={{p0: (<small><SfProjectMessage id="/source_2c2f4b192c647b6f89f6b4e6" /></small>)}} /></span><input type="checkbox" checked={low} onChange={event=>setLow(event.target.checked)}/></label><label className="tm-toggle"><span><SfProjectMessage id="/source_a57098047ae30a43148af276" params={{p0: (<small><SfProjectMessage id="/source_ae8c68413e945349b82bc3ea" /></small>)}} /></span><input type="checkbox" checked={fallback} onChange={event=>{setFallback(event.target.checked);setNearby(null)}}/></label><label className="tm-toggle"><span><SfProjectMessage id="/source_8787fa6a4083d08c6e32f150" params={{p0: (<small><SfProjectMessage id="/source_f4d4b34789007f3a4fd4fbbf" /></small>)}} /></span><input type="checkbox" checked={fullText} onChange={event=>setFullText(event.target.checked)}/></label><button className="tm-setting-button" onClick={sound.toggle}><SfProjectMessage id="/source_02eae700d6902c9e4dec060b" params={{p0: (sound.enabled?<VolumeX size={18}/>:<Headphones size={18}/>), p1: (sound.enabled?getSfHelperCopy().text("/source_476db5f2210925ceb48e650b"):getSfHelperCopy().text("/source_8da97ddda990e7c4a3388944"))}} /></button><p className="tm-panel-intro"><SfProjectMessage id="/source_636645111bad4ba5c10b7e4d" /></p>{playing&&<button className="tm-secondary" onClick={()=>{setPlaying(false);setStory(false);setPanel(null)}}><SfProjectMessage id="/source_f4766ac6f2a0ab00f0ec3744" params={{p0: (<Pause size={16}/>)}} /></button>}<p className="tm-credits"><SfProjectMessage id="/source_8d328843371aa0d4ecb5a95b" params={{p0: (<br/>), p1: (<br/>)}} /></p></>}
    </Modal>}
    {puzzle&&<Modal title={sfProjectCopy2.text("/source_206b2f0a41f6f977847c9dd0")} onClose={()=>setPuzzle(false)}><p className="tm-panel-intro"><SfProjectMessage id="/source_4b90365cba08ca3d5000fd90" /></p><p className="tm-puzzle-hint"><SfProjectMessage id="/source_02f7fac12cae0a11a8fae4a7" /></p><div className="tm-bells">{[1,2,3].map(note=><button key={note} onClick={()=>{const next=[...notes,note];setNotes(next);if(next.length===3){if(next.join(',')==='1,3,2'){setPuzzle(false);void collect('circuit')}else{setPuzzleMessage(new ProjectCopyText("/source_eec4e5972950d0aafd5d5de7", '铜舌没有咬合。循着刻字的顺序，再试一次。'));setNotes([])}}}}>{[getSfHelperCopy().text("/source_0e81b8be7001cf0f39a48fe2"),getSfHelperCopy().text("/source_2a15eed179f675b648fe764f"),getSfHelperCopy().text("/source_28307e8b1e7148f04e500312")][note-1]}<small>{note}</small></button>)}</div><div className="tm-note-sequence">{[0,1,2].map(index=><i key={index}>{notes[index]?[getSfHelperCopy().text("/source_0e81b8be7001cf0f39a48fe2"),getSfHelperCopy().text("/source_2a15eed179f675b648fe764f"),getSfHelperCopy().text("/source_28307e8b1e7148f04e500312")][notes[index]-1]:'·'}</i>)}</div><p role="status">{puzzleMessage}</p></Modal>}
    {!playing&&<footer className="tm-title-footer"><span><SfProjectMessage id="/source_c4b39ccbb165720c0eb1baf5" /></span><span><SfProjectMessage id="/source_70158558811c947fc7a45473" /></span></footer>}
  </main>
}
