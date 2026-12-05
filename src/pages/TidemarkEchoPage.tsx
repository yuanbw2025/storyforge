import {getProjectCopy as getSfHelperCopy} from "../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage5, useProjectCopy as useSfProjectCopy3 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage4 } from "../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../i18n/project-copy-react"
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, BookOpen, Check, ChevronRight, Compass, Flag, Package, RotateCcw, Save, Settings2, X } from 'lucide-react'
import { useAdventureGamePlayerStore } from '../stores/adventure-game-player'
import { availableAdventureActions } from '../lib/adventure/runtime'
import { readBoundInstances } from '../lib/product/runtime-instances'
import { builtinAdventureSessions, selectBuiltinAdventureSession } from '../lib/builtin-adventure/player'
import { createBuiltinAdventurePreferences } from '../lib/builtin-adventure/preferences'
import { installEcho, findInstalledEcho, openEchoPlayer } from '../lib/tidemark-echo/production'
import { CAST, ECHO_ID, ENDINGS, ITEMS, PLACES, SCENES, hasItem, type PlaceKey, type Speaker } from '../lib/tidemark-echo/definition'
import { createEchoScene, type EchoScene } from '../lib/tidemark-echo/scene'
import '../components/text-game/tidemark-echo.css'

type Panel = 'dialogue' | 'place' | 'bag' | 'journal' | 'saves' | 'settings' | null
const preferences = createBuiltinAdventurePreferences('tidemark-echo')
const checkpointName = '救援方式决定前'

function Sheet({ title, children, onClose, kind = '' }: { title: string; children: ReactNode; onClose(): void; kind?: string }) {
  const sfProjectCopy = useSfProjectCopy()

  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => { ref.current?.showModal(); const node = ref.current; return () => node?.close() }, [])
  return <dialog ref={ref} className={`echo-sheet ${kind}`} aria-label={title} onCancel={event => { event.preventDefault(); onClose() }}>
    <header><span>{title}</span><button aria-label={sfProjectCopy.text("/source_e35560d7d011e9b81efbaa9d")} onClick={onClose}><X size={18}/></button></header>
    {children}
  </dialog>
}

export default function TidemarkEchoPage() {
  const sfProjectCopy4 = useSfProjectCopy3()

 const sfDisplayCopy=useSfDisplayCopy()


  const sfProjectCopy3 = useSfProjectCopy2()

  const sfProjectCopy2 = useSfProjectCopy()

  const store = useAdventureGamePlayerStore()
  const [prefs, setPrefs] = useState(preferences.read)
  const [playing, setPlaying] = useState(false)
  const [working, setWorking] = useState(false)
  const [hasSave, setHasSave] = useState(false)
  const [installed, setInstalled] = useState<Awaited<ReturnType<typeof installEcho>> | null>(null)
  const [panel, setPanel] = useState<Panel>(null)
  const [beat, setBeat] = useState(0)
  const [message, setMessage] = useState('')
  const [error, setError] = useSfProjectMessageState('')
  const [traveling, setTraveling] = useState<PlaceKey | null>(null)
  const [endingRead, setEndingRead] = useState(false)
  const [labels, setLabels] = useState<Array<{ key: PlaceKey; x: number; y: number }>>([])
  const host = useRef<HTMLDivElement>(null)
  const scene = useRef<EchoScene | null>(null)
  const operation = useRef(false)
  const shown = useRef(new Set<string>())
  const arrival = useRef<(place: PlaceKey) => void>(() => {})
  const isOwn = store.selectedManifest?.definition.productKey === ECHO_ID
  const state = isOwn ? store.runtimeState : null
  const pkg = isOwn ? store.selectedManifest : null
  const adventure = state?.adventure
  const narrative = state?.narrative
  const nodeKey = narrative?.currentNodeKey ?? 'intro'
  const story = SCENES.find(row => row.key === nodeKey)
  const ending = ENDINGS.find(row => row.key === nodeKey)
  const currentPlace = (adventure?.currentLocationKey ?? 'quay') as PlaceKey
  const place = PLACES.find(row => row.key === currentPlace) ?? PLACES[0]
  const has = (key: string) => hasItem(adventure?.inventory, key)
  const busy = working || store.busy
  const beats = pkg?.narrative.beats.filter(row => row.nodeKey === nodeKey).sort((a,b) => a.order-b.order) ?? []
  const choices = pkg?.narrative.choices.filter(row => row.sourceNodeKey === nodeKey) ?? []
  const actions = pkg && adventure ? availableAdventureActions(pkg.adventure, adventure, narrative?.variables ?? {}) : []
  const visibleActions = actions.filter(row => !['move','talk'].includes(row.action.kind) && !row.action.key.startsWith('look.') && row.action.requirements.every(requirement => !requirement.narrativePath || requirement.narrativeEquals === nodeKey))
  const completed = adventure?.completedActionKeys ?? []
  const route = narrative?.variables.route
  const ownSessions = installed ? builtinAdventureSessions(store.sessions, installed.releaseId) : []

  const run = useCallback(async (fn: () => Promise<void>) => {
    if (operation.current) return
    operation.current = true; setWorking(true); setError(''); setMessage('')
    try { await fn() } catch (cause) { setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) }
    finally { operation.current = false; setWorking(false) }
  }, [setError])

  useEffect(() => {
    let active = true
    void findInstalledEcho().then(async found => {
      if (!found) return
      const saves = builtinAdventureSessions(await readBoundInstances(found.scope), found.releaseId)
      if (active) { setInstalled(found); setHasSave(saves.length > 0) }
    }).catch(cause => { if (active) setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause))) })
    return () => { active = false }
  }, [setError])
  useEffect(() => { preferences.save(prefs) }, [prefs])

  useEffect(() => {
    if (!host.current || prefs.fallback) return
    try {
      scene.current = createEchoScene(host.current, {
        initialPlace: 'quay', reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
        onArrive: destination => arrival.current(destination), onBlocked: text => { setError(text); setTraveling(null) },
        onLabels: setLabels, onFailure: () => { setPrefs(previous => ({ ...previous, fallback: true })); setMessage('画面已切换为文字探索，进度仍在。') },
      })
    } catch { setPrefs(previous => ({ ...previous, fallback: true })); setMessage('使用文字探索继续这次接应。') }
    return () => { scene.current?.dispose(); scene.current = null }
  }, [prefs.fallback, setError])

  useEffect(() => {
    scene.current?.update({ inlet:hasItem(adventure?.inventory,'state_inlet'), pressure:hasItem(adventure?.inventory,'state_pressure'), gate:hasItem(adventure?.inventory,'state_gate'), harness:hasItem(adventure?.inventory,'state_harness'), counterweight:hasItem(adventure?.inventory,'state_counterweight'), paper:hasItem(adventure?.inventory,'state_locker'), rescued:hasItem(adventure?.inventory,'state_rescued'), ending:Boolean(ending), fast:route==='fast' })
  }, [adventure?.inventory, ending, route, prefs.fallback])
  useEffect(() => { scene.current?.pause(!playing || Boolean(panel) || busy || endingRead); if (panel || busy) setTraveling(null) }, [playing, panel, busy, endingRead, prefs.fallback])
  useEffect(() => { scene.current?.quality(prefs.low) }, [prefs.low, prefs.fallback])
  useEffect(() => { scene.current?.reset(currentPlace) }, [store.selectedSessionId, currentPlace, prefs.fallback])
  useEffect(() => {
    if (!playing || !state || !pkg) return
    const key = `${store.selectedSessionId}:${nodeKey}`
    if ((!story || story.place === currentPlace) && !shown.current.has(key)) {
      shown.current.add(key); setBeat(0); setEndingRead(false); setPanel('dialogue')
    }
  }, [playing, state, pkg, store.selectedSessionId, nodeKey, story, currentPlace])

  const restoreReading = () => {
    const latest = useAdventureGamePlayerStore.getState()
    const node = latest.runtimeState.narrative?.currentNodeKey
    const location = latest.runtimeState.adventure?.currentLocationKey
    shown.current.clear(); shown.current.add(`${latest.selectedSessionId}:${node}`)
    setBeat(0); setEndingRead(false)
    setPanel(SCENES.find(row=>row.key===node)?.place===location || ENDINGS.some(row=>row.key===node) ? 'dialogue' : null)
  }
  const start = (fresh: boolean) => void run(async () => {
    setPanel(null); setEndingRead(false)
    const game = await installEcho(setMessage)
    await openEchoPlayer(game, fresh)
    setInstalled(game); setHasSave(true); restoreReading(); setPlaying(true); setMessage('')
  })
  const choose = (key: string) => void run(async () => {
    setPanel(null); setBeat(0)
    await useAdventureGamePlayerStore.getState().choose(key)
    const latest = useAdventureGamePlayerStore.getState()
    if (latest.runtimeState.narrative?.currentNodeKey === 'plan' && !latest.checkpoints.some(row => row.name === checkpointName)) await latest.saveCheckpoint(checkpointName)
  })
  const act = (key: string) => void run(async () => {
    const latest = useAdventureGamePlayerStore.getState()
    await latest.act(key)
    const after = useAdventureGamePlayerStore.getState().runtimeState.adventure
    setMessage(after?.actionHistory[after.actionHistory.length - 1]?.narrative ?? '已完成。')
  })
  const arrive = useCallback((destination: PlaceKey) => void run(async () => {
    const latest = useAdventureGamePlayerStore.getState()
    if (latest.selectedManifest?.definition.productKey !== ECHO_ID) throw new SfProjectCopyError("/source_98cb110e706a87eb6f4bb4b5", '当前存档不属于两声之间。')
    const from = latest.runtimeState.adventure!.currentLocationKey
    const node = latest.runtimeState.narrative?.currentNodeKey
    const showStory = SCENES.find(row=>row.key===node)?.place===destination && !shown.current.has(`${latest.selectedSessionId}:${node}`)
    try {
      if (from !== destination) await latest.act(`move.${from}.${destination}`)
      if (showStory) { shown.current.add(`${latest.selectedSessionId}:${node}`); setBeat(0) }
      setPanel(showStory ? 'dialogue' : 'place')
    } catch (cause) { scene.current?.reset(from as PlaceKey); throw cause }
    finally { setTraveling(null) }
  }), [run])
  arrival.current = arrive
  const travel = (destination: PlaceKey) => {
    if (busy) return
    setError(''); setMessage(''); setPanel(null)
    if (destination === 'boat' && !has('state_gate')) { setError(new SfProjectCopyText("/source_4ee9a1f3b42ba778d1b4dd27", '回流还没退去。先打开回流闸，让栈桥露出来。')); return }
    if (prefs.fallback || destination === currentPlace) { arrive(destination); return }
    setTraveling(destination)
    // Resume before issuing a path: React's modal cleanup runs after this click.
    scene.current?.pause(false); scene.current?.travel(destination)
  }
  const close = () => { setPanel(null); setError(''); setMessage('') }
  const openPanel = (next: Panel) => { setTraveling(null); setError(''); setMessage(''); setPanel(next) }
  const nextPlace: PlaceKey = nodeKey === 'survey' ? !has('gauge') ? 'gauge' : !has('crank') ? 'shed' : !has('state_gate') ? 'sluice' : 'quay' : story?.place ?? 'quay'
  const targetText = nodeKey === 'survey' ? !has('gauge') ? getSfHelperCopy().text("/source_9502fa2ccdc057c020b3f3d0") : !has('crank') ? getSfHelperCopy().text("/source_5766ff30388464d7d942e71c") : !has('state_gate') ? getSfHelperCopy().text("/source_3fe7c983c077a93ba21680b1") : getSfHelperCopy().text("/source_b875ebb055d05d7f1e2f222f") : story?.objective ?? ending?.title ?? getSfHelperCopy().text("/source_45dd2f4094f6884897b1c002")
  const permittedChoices = choices.filter(choice => narrative?.availableChoiceKeys.includes(choice.choiceKey))
  const showEnd = Boolean(ending && endingRead)
  const dialogueDone = prefs.fullText || beat >= beats.length - 1
  const nextBeat = () => setBeat(index => Math.min(index + 1, beats.length - 1))
  const selectSave = (id: number) => void run(async () => {
    await selectBuiltinAdventureSession(id, installed!.releaseId)
    restoreReading()
  })
  const fork = (id: number) => void run(async () => {
    await useAdventureGamePlayerStore.getState().forkCheckpoint(id, '两声之间 · 另一种接应')
    restoreReading()
  })

  return <main className={`echo-game ${prefs.fallback ? 'echo-text-mode' : ''}`} aria-label={sfProjectCopy2.text("/source_2a77952a2b33561adb9b4261")} aria-busy={busy} data-gate={has('state_gate') ? 'open' : 'closed'} data-rescued={has('state_rescued')}>
    <div ref={host} className="echo-canvas"/>
    <div className="echo-vignette" aria-hidden="true"/>
    {!playing ? <section className="echo-title">
      <Link to="/openworld" className="echo-back"><SfProjectMessage id="/source_77bae955670e15b9322a41a2" /></Link>
      <div className="echo-title-copy"><span className="echo-kicker"><SfProjectMessage id="/source_70158558811c947fc7a45473" /></span><h1><SfProjectMessage id="/source_44f0cbd88a2fe0d9730f2c8a" /></h1><h2><SfProjectMessage id="/source_56ecaf58a7d07de7cba647a6" /></h2><div className="echo-title-line"/>
        <p><SfProjectMessage id="/source_a3c0bd24c188ae1e675cbc4b" params={{p0: (<br/>)}} /></p>
        <div className="echo-facts"><span><SfProjectMessage id="/source_4b000565b4bb6e1103f241fa" /></span><span><SfProjectMessage id="/source_1a3b3bdd6fe651c01b5d53be" /></span><span><SfProjectMessage id="/source_d77d6af822785552ce8f51e8" /></span></div>
        <button className="echo-primary" disabled={busy} onClick={() => start(false)}>{busy ? <SfProjectMessage2 id="/source_a7f455d4d6809b3d38a5e64a" /> : hasSave ? <SfProjectMessage2 id="/source_3e220838c74e4e704cdd4398" /> : <SfProjectMessage2 id="/source_e5da41d5c0fabd737dd74c83" />}<ArrowRight size={18}/></button>
        {hasSave && <button className="echo-subtle" disabled={busy} onClick={() => start(true)}><SfProjectMessage id="/source_94618a5b8f7e7c4c54dcefef" /></button>}
        <Link className="echo-original" to="/play/tidemark"><SfProjectMessage id="/source_9158aa14d6b0a52cd700f718" /></Link>
      </div><span className="echo-title-foot"><SfProjectMessage id="/source_d6c14d7e7d8212f881d9dd6c" /></span>
      <button className="echo-title-settings" aria-label={sfProjectCopy2.text("/source_1ae7db24d1dca78464fe95af")} onClick={() => openPanel('settings')}><Settings2 size={18}/></button>
    </section> : <>
      <header className="echo-hud"><Link to="/openworld" className="echo-brand"><SfProjectMessage id="/source_0d57c5c0c535cc55f647e7fa" params={{p0: (<span><SfProjectMessage id="/source_56ecaf58a7d07de7cba647a6" /></span>)}} /></Link><nav aria-label={sfProjectCopy2.text("/source_1e0c0c58eedfc0d7fd8423d4")}>
        <button onClick={() => openPanel('journal')} aria-label={sfProjectCopy2.text("/source_c9cd4f75da2453848e40eafc")}><BookOpen size={18}/><span><SfProjectMessage id="/source_fc8460803697be338d5c67f7" /></span></button>
        <button onClick={() => openPanel('bag')} aria-label={sfProjectCopy2.text("/source_c34ced7676e9c9447b44cfa5")}><Package size={18}/><span><SfProjectMessage id="/source_5cdda1e78577ea66ae2e453b" params={{p0: (ITEMS.filter(item => item.tag !== 'state' && has(item.key)).length)}} /></span></button>
        <button onClick={() => openPanel('saves')} aria-label={sfProjectCopy2.text("/source_4bcf87f2210688df0accd759")}><Save size={18}/><span><SfProjectMessage id="/source_c73a6774d91ca0f610a2d634" /></span></button>
        <button onClick={() => openPanel('settings')} aria-label={sfProjectCopy2.text("/source_1ae7db24d1dca78464fe95af")}><Settings2 size={18}/><span><SfProjectMessage3 id="/source_b2eff15c5c4bb3cfe731be39" /></span></button>
      </nav></header>
      {!showEnd && <aside className="echo-mission" aria-label={sfProjectCopy2.text("/source_75db758deaee45a01eb8ad03")}><div className="echo-progress">{[['让水退下去',sfDisplayCopy.text("/source_48600b1630ad3c777ba19f40")] as const,['接回眼前的人',sfDisplayCopy.text("/source_45dd2f4094f6884897b1c002")] as const,['把这一程交还',sfDisplayCopy.text("/source_861162571fe7de5d19383eb6")] as const].map(([title,sfDisplayLabel],index)=><span key={title} className={adventure?.quests[index]?.status === 'completed' ? 'done' : adventure?.quests[index]?.status === 'active' ? 'active' : ''}>{adventure?.quests[index]?.status === 'completed' ? <Check size={12}/> : <i>{index+1}</i>}<b>{sfDisplayLabel}</b></span>)}</div><button onClick={() => travel(nextPlace)} disabled={busy}><Flag size={15}/><span>{targetText}</span><ChevronRight size={16}/></button>
        {has('state_gate') && <small><SfProjectMessage id="/source_e7990521bfecc56ce56994a0" params={{p0: (has('state_rescued') ? getSfHelperCopy().text("/source_25e0269bcc2d1289c62f9f63") : '')}} /></small>}
      </aside>}
      {!panel && !showEnd && <>
        {!prefs.fallback && <div className="echo-labels">{labels.map(label => <button key={label.key} style={{left:label.x,top:label.y}} className={label.key === nextPlace ? 'is-target' : ''} onClick={() => travel(label.key)} aria-label={sfProjectCopy3.text("/source_7581e30d057a72f5e1da1350", {p0: (`${(PLACES.find(row=>row.key===label.key)!.title)}`)})}><i/>{PLACES.find(row=>row.key===label.key)!.title}{label.key === nextPlace && <span><SfProjectMessage4 id="/source_5ff3eb2b714fce20590d97d4" /></span>}</button>)}</div>}
        {prefs.fallback && <section className="echo-text-scene"><span className="echo-kicker"><SfProjectMessage id="/source_d24317d3582dbd4c697aa2ac" /></span><h2>{place.title}</h2><p>{place.description}</p><p>{has('state_rescued') ? <SfProjectMessage2 id="/source_f5f2df30c0a52b51985a932a" /> : has('state_gate') ? <SfProjectMessage2 id="/source_67401eef3db032c0ba46b72c" /> : <SfProjectMessage2 id="/source_d5ea89ec7a3eeab02189f3bb" />}</p><button className="echo-primary" onClick={() => arrive(currentPlace)}><SfProjectMessage id="/source_b92a568d1de98f783121a2c7" params={{p0: (<Compass size={18}/>)}} /></button></section>}
        <div className="echo-location"><Compass size={15}/><span>{traveling ? <SfProjectMessage2 id="/source_70246504fecf259b3180629b" params={{p0: (`${(PLACES.find(row=>row.key===traveling)!.title)}`)}} /> : place.title}</span><button onClick={()=>arrive(currentPlace)} disabled={busy}><SfProjectMessage id="/source_57a62a93594c9066959670be" params={{p0: (<kbd><SfProjectMessage id="/source_a9f51566bd6705f7ea6ad54b" /></kbd>)}} /></button></div>
        <nav className="echo-dock-nav" aria-label={sfProjectCopy2.text("/source_dc66af8419d61b632012d6d8")}>{PLACES.map(point=><button key={point.key} onClick={()=>travel(point.key)} disabled={busy} aria-current={point.key===currentPlace?'location':undefined} aria-label={sfProjectCopy3.text("/source_f109ca0133ea307f1697f1fe", {p0: (`${(point.title)}`)})}><span>{point.title}</span>{point.key==='boat'&&!has('state_gate')?<small><SfProjectMessage id="/source_3bd1b6ac2b8ccf0f3f69be63" /></small>:point.key===nextPlace?<small><SfProjectMessage id="/source_d1672f5617feea027dcbf1cb" /></small>:null}</button>)}</nav>
        {!prefs.fallback && <div className="echo-controls"><span><SfProjectMessage id="/source_5b06c119363359d9c5747670" /></span><div className="echo-dpad">{[{name:'向前',x:0,z:-1,symbol:'↑'},{name:'向左',x:-1,z:0,symbol:'←'},{name:'向后',x:0,z:1,symbol:'↓'},{name:'向右',x:1,z:0,symbol:'→'}].map(direction=><button key={direction.name} aria-label={direction.name} onPointerDown={event=>{event.currentTarget.setPointerCapture(event.pointerId);scene.current?.input(direction.x,direction.z)}} onPointerUp={()=>scene.current?.input(0,0)} onPointerCancel={()=>scene.current?.input(0,0)} onLostPointerCapture={()=>scene.current?.input(0,0)}>{direction.symbol}</button>)}</div></div>}
      </>}
      {showEnd && <section className="echo-ending"><span className="echo-kicker"><SfProjectMessage id="/source_1c7a119e1b3f9bb069447710" /></span><h2>{ending?.title}</h2><p>{ending?.subtitle}</p><div className="echo-ending-record"><p><SfProjectMessage id="/source_fa079935950f54715fbff61b" params={{p0: (<Check size={16}/>)}} /></p><p><Check size={16}/>{route==='careful'?<SfProjectMessage2 id="/source_b6478fc0eff925383ade0107" />:<SfProjectMessage2 id="/source_8f383ffc742d11e9f3b6f889" />}</p><p><Check size={16}/>{narrative?.variables.listened ? <SfProjectMessage2 id="/source_d76ae5b3364c8f1bff2669c4" /> : <SfProjectMessage2 id="/source_76954ae65bfd39269c993515" />}</p><p><SfProjectMessage id="/source_31b43bc5e347c88ca5fff919" params={{p0: (<Package size={16}/>)}} /></p></div><button className="echo-primary" onClick={()=>openPanel('saves')}><SfProjectMessage id="/source_df453596335c95099bb1a0c8" params={{p0: (<RotateCcw size={16}/>)}} /></button><button className="echo-subtle" onClick={()=>start(true)}><SfProjectMessage id="/source_b23f72f3bb646653c2085202" /></button><Link to="/play/tidemark"><SfProjectMessage id="/source_79bd112beaabf8d62fef19d7" /></Link></section>}
    </>}
    {panel === 'dialogue' && <Sheet title={story?.title ?? ending?.title ?? sfProjectCopy4.text("/source_56ecaf58a7d07de7cba647a6")} onClose={close} kind="echo-dialogue">
      <div className="echo-beats" aria-label={sfProjectCopy2.text("/source_a01f7722ed7817ec6aae52f8")}>{(prefs.fullText ? beats : beats.slice(beat,beat+1)).map(line=><article key={line.beatKey} className={line.kind==='narration'?'echo-narration':''}><span>{line.speakerKey ? CAST[line.speakerKey as Speaker]?.name : <SfProjectMessage2 id="/source_3e70b54e9ff7bd4ecdeafe6b" />}</span><p>{line.text}</p></article>)}</div>
      {!dialogueDone ? <footer><span>{beat+1} / {beats.length}</span><button className="echo-primary" onClick={nextBeat} autoFocus><SfProjectMessage id="/source_9c626bb4fc64d3a2aad38a81" params={{p0: (<ChevronRight size={17}/>)}} /></button></footer> : <div className="echo-choices">
        {ending ? <button className="echo-primary" onClick={()=>{setEndingRead(true);setPanel(null)}}><SfProjectMessage id="/source_016d67876b2f07d39620d04f" params={{p0: (<ArrowRight size={17}/>)}} /></button> : permittedChoices.map(choice=><button key={choice.choiceKey} disabled={busy} onClick={()=>choose(choice.choiceKey)}><span>{choice.text}</span><small>{choice.description}</small><ArrowRight size={16}/></button>)}
        {!ending && !permittedChoices.length && <button className="echo-primary" onClick={()=>{setPanel(nodeKey==='fast'||nodeKey==='careful'?'place':null)}}>{nodeKey==='survey'?<SfProjectMessage2 id="/source_deaad93feb9a1db86d7fa30d" />:<SfProjectMessage2 id="/source_e58ae02c5845aeeffc96cd41" />}<ArrowRight size={17}/></button>}
      </div>}
    </Sheet>}
    {panel === 'place' && <Sheet title={place.title} onClose={close} kind={`echo-interaction ${currentPlace==='boat'?'echo-boat-interaction':''}`}>
      <p className="echo-place-description">{place.description}</p>
      {currentPlace==='sluice' && has('gauge') && <div className="echo-note"><BookOpen size={16}/><span><SfProjectMessage id="/source_315e2268fafacda7115d4e58" /></span></div>}
      {currentPlace==='boat' && has('state_counterweight') && <div className="echo-note"><SfProjectMessage id="/source_549390fc001a7297eea7f3df" params={{p0: (has('state_locker')?getSfHelperCopy().text("/source_7fc2f9d6171b1136d94d28cf"):'')}} /></div>}
      <div className="echo-actions">{visibleActions.map(({action,available,reason})=><button key={action.key} disabled={busy||completed.includes(action.key)} className={!available&&!completed.includes(action.key)?'echo-unready':''} onClick={()=>{if(!available){setError(reason || action.unavailableText);setMessage('')}else act(action.key)}}><span>{completed.includes(action.key)?<Check size={16}/>:<ChevronRight size={16}/>} {action.label}</span><small>{completed.includes(action.key)?<SfProjectMessage5 id="/source_33d8af75535e9295398dd96d" />:action.kind==='inspect'?<SfProjectMessage2 id="/source_06dcbc71cf8cea3701757995" />:action.kind==='take'?<SfProjectMessage2 id="/source_fa7f1e44bdd46a88433f9a40" />:available?<SfProjectMessage2 id="/source_1ee89052b3bafd1a9d856d8e" />:<SfProjectMessage2 id="/source_5103626f4d7d281cbe4aa655" />}</small></button>)}</div>
      {story?.place===currentPlace && <div className="echo-choices">{permittedChoices.map(choice=><button key={choice.choiceKey} disabled={busy} onClick={()=>choose(choice.choiceKey)}><span>{choice.text}</span><small>{choice.description}</small><ArrowRight size={16}/></button>)}</div>}
      {story?.place===currentPlace && !['survey','fast','careful'].includes(nodeKey) && <button className="echo-subtle" onClick={()=>{setBeat(0);setPanel('dialogue')}}><SfProjectMessage id="/source_3b2aba60e3e8128cbbcdf6c0" params={{p0: (CAST[story.speaker].name)}} /></button>}
      {error && <p className="echo-feedback error" role="alert">{error}</p>}{message && <p className="echo-feedback" role="status">{message}</p>}
      {nodeKey==='survey' && ((currentPlace==='gauge'&&has('gauge'))||(currentPlace==='shed'&&has('crank'))||(currentPlace==='sluice'&&has('state_gate'))) && <button className="echo-primary" onClick={()=>travel(nextPlace)}>{targetText}<ArrowRight size={16}/></button>}
      {!visibleActions.length && !permittedChoices.length && <button className="echo-subtle" onClick={()=>act(`look.${currentPlace}`)}><SfProjectMessage id="/source_7d338df9c0dcf4798212662b" /></button>}
    </Sheet>}
    {panel === 'bag' && <Sheet title={sfProjectCopy2.text("/source_4e5f0a0439493cc717796590")} onClose={close}><div className="echo-items">{ITEMS.filter(item=>item.tag!=='state'&&has(item.key)).map(item=><article key={item.key}><span>{item.tag==='clue'?<SfProjectMessage2 id="/source_43a1f7c83387c5533ab819d3" />:item.tag==='tool'?<SfProjectMessage2 id="/source_5ca6730d441522017552bf30" />:<SfProjectMessage2 id="/source_0d7fa0150ca5030cdb48a194" />}</span><h3>{item.title}</h3><p>{item.description}</p>{item.tag==='tool' && <button onClick={()=>travel(nodeKey==='survey'?'sluice':'boat')}><SfProjectMessage id="/source_72f4b08341efeb32034e62a7" params={{p0: (nodeKey==='survey'?getSfHelperCopy().text("/source_48ace7d693ecd5d0bfa9de9a"):getSfHelperCopy().text("/source_c584a21da8c9e052dea7d2fb"))}} /></button>}</article>)}{!ITEMS.some(item=>item.tag!=='state'&&has(item.key))&&<p className="echo-empty"><SfProjectMessage id="/source_8cc36e02bda900ce3072b41d" /></p>}{adventure?.inventory.some(item=>item.itemKey==='paper'&&item.ownerKey==='zhao')&&<p className="echo-note"><SfProjectMessage id="/source_f59b06e6da8fcb6ff294ce07" /></p>}</div></Sheet>}
    {panel === 'journal' && <Sheet title={sfProjectCopy2.text("/source_d7b8a1b33af7b84f23417324")} onClose={close}><div className="echo-journal">
      {adventure?.quests.filter(quest=>quest.status!=='locked').map(quest=><section key={quest.questKey}><h3>{pkg?.adventure.quests.find(row=>row.key===quest.questKey)?.title} <small>{quest.status==='completed'?<SfProjectMessage5 id="/source_33d8af75535e9295398dd96d" />:<SfProjectMessage2 id="/source_dc9591e56d502b436c29bdd2" />}</small></h3>{quest.objectives.map(objective=><p key={objective.objectiveKey}>{objective.completed?'✓':'○'} {pkg?.adventure.quests.find(row=>row.key===quest.questKey)?.objectives.find(row=>row.key===objective.objectiveKey)?.title}</p>)}</section>)}
      <section><h3><SfProjectMessage id="/source_4dc5c9cc2efddf137f2b00e2" /></h3>{ITEMS.filter(item=>item.tag==='clue'&&has(item.key)).map(item=><p key={item.key}><strong>{item.title}</strong> · {item.description}</p>)}{!has('gauge')&&!has('letter')&&<p><SfProjectMessage id="/source_c3f6c6d7f265f6ef261d9acc" /></p>}</section>
      <section><h3><SfProjectMessage id="/source_8e54f57ea454293bb47964b6" /></h3>{pkg?.narrative.nodes.filter(node=>narrative?.visitedNodeKeys.includes(node.key)).map(node=><details key={node.key}><summary>{node.title}</summary>{pkg.narrative.beats.filter(line=>line.nodeKey===node.key).map(line=><p key={line.beatKey}>{line.speakerKey?`${CAST[line.speakerKey as Speaker].name}：`:''}{line.text}</p>)}</details>)}</section>
    </div></Sheet>}
    {panel === 'saves' && <Sheet title={sfProjectCopy2.text("/source_b813321ab114b2d9af1511bd")} onClose={close}><p className="echo-place-description"><SfProjectMessage id="/source_4c4e4ddbb7a815e36770a1b5" /></p><button className="echo-primary" disabled={busy} onClick={()=>void run(async()=>{await store.saveCheckpoint(`手动留存 · ${story?.title??ending?.title}`);setMessage('已留下当前检查点。')})}><SfProjectMessage id="/source_146b75e18521c7260f47e02d" params={{p0: (<Save size={16}/>)}} /></button>
      <div className="echo-save-list">{[...store.checkpoints].sort((a,b)=>Number(b.name===checkpointName)-Number(a.name===checkpointName)||b.createdAt-a.createdAt).filter(row=>row.name===checkpointName||!row.name.startsWith('自动')).slice(0,8).map(row=><article key={row.id}><span>{row.name}</span><button disabled={busy} onClick={()=>fork(row.id!)}><SfProjectMessage id="/source_cf9367b10edc4a27f3ef82ec" /></button></article>)}</div>
      <h3><SfProjectMessage id="/source_4a99945f066ff3aec41954cb" /></h3><div className="echo-save-list">{ownSessions.map(session=><article key={session.id}><span>{session.title}{session.id===store.selectedSessionId?<SfProjectMessage2 id="/source_4b2232f71f258db393281cf1" />:''}</span><button disabled={busy||session.id===store.selectedSessionId} onClick={()=>selectSave(session.id!)}><SfProjectMessage id="/source_7d7ff70932ecbda3af7cc49b" /></button></article>)}</div>
      {message&&<p role="status" className="echo-feedback">{message}</p>}{error&&<p role="alert" className="echo-feedback error">{error}</p>}
    </Sheet>}
    {panel === 'settings' && <Sheet title={sfProjectCopy2.text("/source_328eacc19b9449c43379f1cd")} onClose={close}><div className="echo-settings">{[{key:'low' as const,title:'轻量画面',description:'降低阴影与水面效果。'},{key:'fallback' as const,title:'文字探索',description:'通过地点按钮完成同一段故事与机关。'},{key:'fullText' as const,title:'整幕阅读',description:'一次显示当前场景的几句对白。'}].map(option=><label key={option.key}><input type="checkbox" checked={prefs[option.key]} onChange={event=>setPrefs(previous=>({...previous,[option.key]:event.target.checked}))}/><span><strong>{option.title}</strong><small>{option.description}</small></span></label>)}<p><SfProjectMessage id="/source_aad9368d2d9710bfcf27f47d" /></p></div></Sheet>}
    {!panel && (error||message) && <div className={`echo-toast ${error?'error':''}`} role={error?'alert':'status'}>{error||message}<button aria-label={sfProjectCopy2.text("/source_fc06733cf134b844f6132f46")} onClick={()=>{setError('');setMessage('')}}><X size={16}/></button></div>}
  </main>
}
