import { ProjectCopyMessage as SfProjectMessage } from "../../i18n/project-copy-react"
import { screenplayOwnedDiagnosticTextV1, ScreenplayValidationErrorV1 } from '../../i18n/screenplay-diagnostics'
import { screenplayDialogNoticeV1 } from '../../i18n/screenplay-ui'
import { getLang, useTranslation } from '../../i18n'
import type { LangCode } from '../../i18n/catalog'
import { screenplayUiTextV1, screenplayFailureTextV1, screenplayUiNoticeV1, ScreenplayUiErrorV1 } from '../../i18n/screenplay-ui'
import ScreenplayPlanning, { type PlanningStage } from './ScreenplayPlanning'
import ScreenplaySource from './ScreenplaySource'
import type { ScreenplayProfessionalStageV1 } from '../../lib/screenplay/durable-production'
import { readScreenplayAuthorDraft, saveScreenplayAuthorDraft } from '../../lib/screenplay/author-drafts'
import { queueCandidateDraftV1, flushCandidateDraftsV1 } from '../../lib/agent/candidate-draft-coordinator'
import { registerPendingDraftFlusherV1, flushPendingEditsV1 } from '../../lib/authoring/pending-edit-coordinator'
import { useDialog } from '../shared/Dialog'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Check, Copy, Download, FileText, Lock, Merge, Plus, Printer, RefreshCw, Save, Scissors, Trash2, Undo2, Unlock } from 'lucide-react'
import { nanoid } from 'nanoid'
import { db } from '../../lib/db/schema'
import type { AdaptationFreshnessReport } from '../../lib/adaptation/source-manifest'
import { inspectAdaptationFreshness, listActiveSourceUnits, resyncAdaptationSource } from '../../lib/adaptation/source-manifest'
import { reopenAdaptationProductionV1 } from '../../lib/adaptation/completion'
import type { AdaptationProject, AdaptationSourceUnit, CreationReleaseV1, ScreenplayBlock, ScreenplayScene, Work, WorkspaceScope } from '../../lib/types'
import {
  createScreenplayScene,
  deleteScreenplayScene,
  duplicateScreenplayScene,
  listScreenplayScenes,
  mergeScreenplayScenes,
  reorderScreenplayScenes,
  setScreenplaySceneLocked,
  splitScreenplayScene,
  updateScreenplayScene,
} from '../../lib/screenplay/service'
import { renderScreenplayFdxV1, renderScreenplayFountainV1, renderScreenplayPrintHtmlV1, screenplayRenderDocumentFromReleaseV1 } from '../../lib/screenplay/renderers'
import { validateScreenplayBlocksV1 } from '../../lib/screenplay/contracts'
import { inspectScreenplayCompletionV1, type ScreenplayCompletionReportV1 } from '../../lib/screenplay/production'
import { listScreenplayReleasesV1, publishScreenplayReleaseV1, readScreenplayReleaseManifestV1 } from '../../lib/screenplay/release'
import ScreenplayPipelinePanel from './ScreenplayPipelinePanel'
import ScreenplayShowcase from './ScreenplayShowcase'
import './screenplay-studio.css'

interface Props { scope: WorkspaceScope; page?: string }
const BLOCK_TYPES: ScreenplayBlock['type'][] = ['action', 'character', 'parenthetical', 'dialogue', 'transition', 'shot', 'note']
const BLOCK_LABEL = (ownedLocale: LangCode): Record<ScreenplayBlock['type'], string> => ({ action: screenplayUiTextV1(ownedLocale, 'msg_be37d84119'), character: screenplayUiTextV1(ownedLocale, 'msg_c47b54e84e'), parenthetical: screenplayUiTextV1(ownedLocale, 'msg_a32fdc79ca'), dialogue: screenplayUiTextV1(ownedLocale, 'msg_8b42c4b64e'), transition: screenplayUiTextV1(ownedLocale, 'msg_12bb64579c'), shot: screenplayUiTextV1(ownedLocale, 'msg_bec5dd6e90'), note: screenplayUiTextV1(ownedLocale, 'msg_cbc87f369c') })

function download(filename: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const anchor = document.createElement('a'); anchor.href = url; anchor.download = filename; anchor.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function newBlock(type: ScreenplayBlock['type']): ScreenplayBlock {
  const id = `block_${nanoid(12)}`
  return type === 'character' ? { id, type, name: '' } : { id, type, text: '' } as ScreenplayBlock
}

function convertBlock(block: ScreenplayBlock, type: ScreenplayBlock['type']): ScreenplayBlock {
  const value = block.type === 'character' ? block.name : block.text
  return type === 'character' ? { id: block.id, type, name: value } : { id: block.id, type, text: value } as ScreenplayBlock
}

function editableScene(scene:ScreenplayScene) {
  return {planSectionKey:scene.planSectionKey,episodeNumber:scene.episodeNumber,sceneNumber:scene.sceneNumber,intExt:scene.intExt,location:scene.location,timeOfDay:scene.timeOfDay,summary:scene.summary,estimatedSeconds:scene.estimatedSeconds,sourceUnitIds:scene.sourceUnitIds,blocks:scene.blocks,status:scene.status}
}

function portableSceneDraft(scene:ScreenplayScene) {
  const {sourceUnitIds:_sourceIds,...body}=editableScene(scene)
  return {...body,blocks:scene.blocks.map(block=>{if(block.type!=='character')return block;const {characterId:_id,...cue}=block;return cue})}
}
function restoreSceneDraft(scene:ScreenplayScene,draft:ReturnType<typeof portableSceneDraft>):ScreenplayScene {
  return {...scene,...editableScene({...scene,...draft}),sourceUnitIds:scene.sourceUnitIds,blocks:draft.blocks.map(block=>{const current=scene.blocks.find(row=>row.id===block.id);return block.type==='character'&&current?.type==='character'?{...block,characterId:current.characterId}:block})}
}

export default function ScreenplayStudio({ scope, page }: Props) {
  useTranslation()

  const dialog = useDialog()
  const [sub,setSub] = useState('')
  const sections: Record<string, [string,string][]> = {source:[['source',screenplayUiTextV1(getLang(), 'msg_153a3e5639')],['facts',screenplayUiTextV1(getLang(), 'msg_7ac525d7f6')],['edges',screenplayUiTextV1(getLang(), 'msg_73daecac2c')]],brief:[['brief',screenplayUiTextV1(getLang(), 'msg_f541bad282')],['decisions',screenplayUiTextV1(getLang(), 'msg_821efeb148')],['settings',screenplayUiTextV1(getLang(), 'msg_db710b5db7')]],structure:[['beats',screenplayUiTextV1(getLang(), 'msg_5cf57eea9a')]],scenes:[['cards',screenplayUiTextV1(getLang(), 'msg_3b060af012')],['scenes',screenplayUiTextV1(getLang(), 'msg_f0d2ca2ab5')]]}
  const activeSub = sections[page??'']?.some(([id])=>id===sub)?sub:sections[page??'']?.[0]?.[0]
  const allowed: Record<string,ScreenplayProfessionalStageV1[]> = {source:['source-analysis','causal-graph'],brief:['adaptation-brief','decision-pass'],structure:['beat-sheet'],scenes:['scene-card'],editor:['scene-draft'],grounding:['grounding-review','targeted-rewrite'],review:['dramaturgy-review','targeted-rewrite']}
  const draftPrefix=`screenplay:${scope.workId}:scene:`
  const editCounter=useRef(0)
  useEffect(()=>registerPendingDraftFlusherV1(()=>flushCandidateDraftsV1(draftPrefix)),[draftPrefix])
  const [adaptation, setAdaptation] = useState<AdaptationProject | null>(null)
  const [work, setWork] = useState<Work | null>(null)
  const [units, setUnits] = useState<AdaptationSourceUnit[]>([])
  const [scenes, setScenes] = useState<ScreenplayScene[]>([])
  const [releases, setReleases] = useState<CreationReleaseV1[]>([])
  const [selectedReleaseId, setSelectedReleaseId] = useState<number | null>(null)
  const [completion, setCompletion] = useState<ScreenplayCompletionReportV1 | null>(null)
  const [freshness, setFreshness] = useState<AdaptationFreshnessReport | null>(null)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [editing, setEditingRaw] = useState<ScreenplayScene | null>(null)
  const setEditing = (next:ScreenplayScene|null) => {
    editCounter.current++;setEditingRaw(next)
    if(next)queueCandidateDraftV1({key:draftPrefix+next.id,draft:JSON.stringify(portableSceneDraft(next)),debounceMs:250,persist:text=>saveScreenplayAuthorDraft(scope,`scene:${next.stableKey}:r${next.revision}`,text),onError:c=>setError(c)})
  }
  const assertSaved = () => {
    const stored=scenes.find(scene=>scene.id===editing?.id)
    if(editing&&stored&&JSON.stringify(editableScene(editing))!==JSON.stringify(editableScene(stored)))throw new ScreenplayUiErrorV1('msg_5b61ab1eaf')
  }
  const [history, setHistory] = useState<ScreenplayBlock[][]>([])
  const [future, setFuture] = useState<ScreenplayBlock[][]>([])
  const [dragId, setDragId] = useState<number | null>(null)
  const [busy, setBusy] = useState(false)
  const [failure, setError] = useState<unknown>('')
  const error = screenplayFailureTextV1(getLang(), failure)

  const reload = useCallback(async () => {
    const [root, targetWork] = await Promise.all([db.adaptationProjects.where('workId').equals(scope.workId).first(), db.works.get(scope.workId)])
    if (!root || root.medium !== 'screenplay' || !targetWork) throw new ScreenplayUiErrorV1('msg_0d2f6d4af4')
    const [sourceUnits, rows, fresh, releaseRows, completionReport] = await Promise.all([listActiveSourceUnits(root.id!), listScreenplayScenes(scope), inspectAdaptationFreshness(root.id!), listScreenplayReleasesV1(scope), inspectScreenplayCompletionV1(scope)])
    setAdaptation(root); setWork(targetWork); setUnits(sourceUnits); setScenes(rows); setFreshness(fresh); setReleases(releaseRows); setCompletion(completionReport)
    setSelectedReleaseId(current => current != null && releaseRows.some(row => row.id === current) ? current : releaseRows[releaseRows.length - 1]?.id ?? null)
    setSelectedId(current => current != null && rows.some(row => row.id === current) ? current : rows[0]?.id ?? null)
  }, [scope])
  useEffect(() => { void reload().catch(cause => setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_2dd98045b4'))) }, [reload])
  const selectedScene=scenes.find(scene=>scene.id===selectedId)
  useEffect(() => {
    let cancelled=false;const initial=editCounter.current
    setEditingRaw(selectedScene?structuredClone(selectedScene):null);setHistory([]);setFuture([])
    if(selectedScene)void readScreenplayAuthorDraft(scope,`scene:${selectedScene.stableKey}:r${selectedScene.revision}`).then(text=>{
      if(!cancelled&&initial===editCounter.current&&text)setEditingRaw(restoreSceneDraft(selectedScene,JSON.parse(text)))
    }).catch(c=>setError(c))
    return()=>{cancelled=true}
  // Reloads with the same scene revision must not replace unsaved author text.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[selectedScene?.id,selectedScene?.revision,scope])

  const act = async (action: () => Promise<unknown>, allowDirty = false) => { if (busy) return; setBusy(true); setError(''); try { if(!allowDirty)assertSaved(); await flushPendingEditsV1(); await action(); await reload() } catch (cause) { setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_0c3b4cf7aa')) } finally { setBusy(false) } }
  const pushBlocks = (blocks: ScreenplayBlock[]) => { if (!editing) return; setHistory(current => [...current.slice(-39), structuredClone(editing.blocks)]); setFuture([]); setEditing({ ...editing, blocks }) }
  const updateBlock = (index: number, block: ScreenplayBlock) => pushBlocks(editing!.blocks.map((item, itemIndex) => itemIndex === index ? block : item))
  const undo = () => { if (!editing || !history.length) return; const previous = history[history.length - 1]; setFuture(current => [structuredClone(editing.blocks), ...current]); setHistory(current => current.slice(0, -1)); setEditing({ ...editing, blocks: previous }) }
  const redo = () => { if (!editing || !future.length) return; const next = future[0]; setHistory(current => [...current, structuredClone(editing.blocks)]); setFuture(current => current.slice(1)); setEditing({ ...editing, blocks: next }) }

  const stats = useMemo(() => {
    const blocks = scenes.flatMap(scene => scene.blocks)
    const dialogueChars = blocks.filter(block => block.type === 'dialogue').reduce((sum, block) => sum + block.text.length, 0)
    return {
      seconds: scenes.reduce((sum, scene) => sum + scene.estimatedSeconds, 0),
      dialogueChars,
      locations: new Set(scenes.map(scene => `${scene.intExt}:${scene.location}:${scene.timeOfDay}`)).size,
      cues: blocks.filter(block => block.type === 'character').length,
    }
  }, [scenes])

  if (!adaptation || !work) return <div className="screenplay-loading">{error || screenplayUiTextV1(getLang(), 'msg_262c87a877')}</div>
  if (adaptation.medium !== 'screenplay') return <div className="screenplay-loading">{screenplayUiTextV1(getLang(), 'msg_11532cc3a8')}</div>
  const productionReady = !page || ['editor','versions'].includes(page) || activeSub==='scenes'
  const isComplete = adaptation.status === 'complete'
  const sourceLabel = freshness?.status === 'unchanged' ? screenplayUiTextV1(getLang(), 'msg_23b19ec48b') : freshness?.status === 'changed' ? screenplayUiTextV1(getLang(), 'msg_dfc5fae191') : freshness?.status === 'missing' ? screenplayUiTextV1(getLang(), 'msg_3373b8a3f1') : screenplayUiTextV1(getLang(), 'msg_74f8ed3d02')

  const createScene = () => {
    void act(async () => {
 const ownedRequestLocale = getLang()

      const cards = await db.screenplaySceneCards.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id!, adaptation.activeSourceManifestVersion]).sortBy('order')
      const card = cards.find(item => !scenes.some(scene => scene.stableKey === item.stableKey))
      if (!card) throw new ScreenplayUiErrorV1('msg_e1a983e57f')
      const beat = await db.screenplayBeats.where('[adaptationProjectId+manifestVersion]').equals([adaptation.id!, adaptation.activeSourceManifestVersion]).filter(item => item.stableKey === card.beatKey).first()
      if (!beat) throw new ScreenplayUiErrorV1('msg_07ab9c8681')
      const unitByKey = new Map(units.map(unit => [unit.sourceUnitKey, unit]))
      const sourceUnitIds = card.sourceUnitKeys.map(key => unitByKey.get(key)?.id).filter((id): id is number => Number.isInteger(id))
      return createScreenplayScene(scope, { stableKey: card.stableKey, planSectionKey: beat.sectionKey, episodeNumber: card.episodeNumber, sceneNumber: card.sceneNumber, order: card.order, intExt: 'INT', location: screenplayUiTextV1(ownedRequestLocale, 'msg_a01fb61357'), timeOfDay: screenplayUiTextV1(ownedRequestLocale, 'msg_85217f7aff'), summary: card.purpose, estimatedSeconds: card.estimatedSeconds, sourceUnitIds, blocks: [{ id: `block_${nanoid(12)}`, type: 'action', text: card.visibleAction }] })
    })
  }

  const save = () => {
    if (!editing?.id) return
    const report = validateScreenplayBlocksV1(editing.blocks)
    if (!report.valid) { setError(new ScreenplayValidationErrorV1(report.issues.filter(item => item.level === 'error'))); return }
    void act(() => updateScreenplayScene({ scope, sceneId: editing.id!, expectedRevision: editing.revision, patch: { planSectionKey: editing.planSectionKey, episodeNumber: editing.episodeNumber, sceneNumber: editing.sceneNumber, intExt: editing.intExt, location: editing.location, timeOfDay: editing.timeOfDay, summary: editing.summary, estimatedSeconds: editing.estimatedSeconds, sourceUnitIds: editing.sourceUnitIds, blocks: editing.blocks, status: editing.status === 'card' ? 'draft' : editing.status } }), true)
  }

  const reorder = (fromId: number, toId: number) => {
    const ids = scenes.map(scene => scene.id!)
    const from = ids.indexOf(fromId); const to = ids.indexOf(toId)
    if (from < 0 || to < 0 || from === to) return
    ids.splice(to, 0, ids.splice(from, 1)[0])
    void act(() => reorderScreenplayScenes({ scope, orderedSceneIds: ids }))
  }
  const exportRelease = async (format: 'fountain' | 'fdx' | 'print') => {
    if (!selectedReleaseId) { setError(screenplayUiNoticeV1('msg_2abdd66fdf')); return }
    try {
      const manifest = await readScreenplayReleaseManifestV1(scope, selectedReleaseId)
      const document = screenplayRenderDocumentFromReleaseV1(manifest)
      if (format === 'fountain') download(`${work.title}-v${releases.find(row => row.id === selectedReleaseId)?.version}.fountain`, renderScreenplayFountainV1(document, getLang()), 'text/plain;charset=utf-8')
      else if (format === 'fdx') download(`${work.title}-v${releases.find(row => row.id === selectedReleaseId)?.version}.fdx`, renderScreenplayFdxV1(document), 'application/xml;charset=utf-8')
      else { const popup = window.open('', '_blank'); if (popup) { popup.document.write(renderScreenplayPrintHtmlV1(document)); popup.document.close(); popup.focus(); setTimeout(() => popup.print(), 250) } }
    } catch (cause) { setError(cause instanceof Error ? cause : screenplayUiNoticeV1('msg_2ebea32806')) }
  }
  return <div className="screenplay-studio">
    <header className="screenplay-top"><div><h2>{work.title}</h2><p>{adaptation.targetSpec.format === 'film' ? screenplayUiTextV1(getLang(), 'msg_03a3a327af') : adaptation.targetSpec.format === 'series' ? screenplayUiTextV1(getLang(), 'msg_cb9a207762') : screenplayUiTextV1(getLang(), 'msg_fc43d4bf61')}</p></div><div className={`screenplay-source ${freshness?.status ?? ''}`}><strong>{isComplete ? screenplayUiTextV1(getLang(), 'msg_477036e214') : sourceLabel}</strong><small><SfProjectMessage id="/source_01340aefab7cf308a8e77810" params={{p0: (adaptation.activeSourceManifestVersion)}} /></small>{isComplete ? <button onClick={() => void act(() => reopenAdaptationProductionV1({ scope, expectedRevision: adaptation.revision }))}><Unlock className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_09b03e8aeb')}</button> : freshness?.status === 'changed' && <button onClick={() => void act(() => resyncAdaptationSource({ adaptationProjectId: adaptation.id!, expectedRevision: adaptation.revision }))}><RefreshCw className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_8e26a7b7a9')}</button>}</div></header>
    {page&&sections[page]&&<nav className="sp-subnav" aria-label={screenplayUiTextV1(getLang(), 'msg_ab49952ca0')}>{sections[page].map(([id,label])=><button key={id} className={activeSub===id?'active':''} onClick={()=>{void flushPendingEditsV1().then(()=>setSub(id)).catch(c=>setError(c))}}>{label}</button>)}</nav>}
    {activeSub==='source'&&<ScreenplaySource scope={scope} root={adaptation} units={units}/>}
    {activeSub&&activeSub!=='source'&&activeSub!=='scenes'&&<ScreenplayPlanning key={`${scope.projectId}:${scope.worldId}:${scope.workId}:${adaptation.id}:${adaptation.revision}:${activeSub}`} scope={scope} root={adaptation} units={units} stage={activeSub as PlanningStage} onChanged={reload}/>}

    {productionReady && <>
      <nav className="screenplay-toolbar">
        <button hidden={page==='versions'} onClick={createScene} disabled={isComplete || busy || freshness?.status !== 'unchanged'}><Plus className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_3c0f1f466f')}</button>
        <details className="screenplay-export-tools" open={page==='versions'}><summary>{screenplayUiTextV1(getLang(), 'msg_3083a59536')}</summary><div className="screenplay-export-actions">
        <label className="screenplay-release-picker">{screenplayUiTextV1(getLang(), 'msg_5f76b2bf82')}<select value={selectedReleaseId ?? ''} onChange={event => setSelectedReleaseId(event.target.value ? Number(event.target.value) : null)}><option value="">{screenplayUiTextV1(getLang(), 'msg_98d5200f51')}</option>{releases.map(release => <option key={release.id} value={release.id}><SfProjectMessage id="/source_aa7c5ba4306fc018ca7ba4f8" params={{p0: (release.version)}} /></option>)}</select></label>
        <button onClick={() => void exportRelease('fountain')} disabled={!selectedReleaseId}><SfProjectMessage id="/source_1065114b626b07d6dadfd0af" params={{p0: (<Download className="h-4 w-4" />)}} /></button>
        <button onClick={() => void exportRelease('fdx')} disabled={!selectedReleaseId}><SfProjectMessage id="/source_5f1a4cc1497a962098a07155" params={{p0: (<FileText className="h-4 w-4" />)}} /></button>
        <button onClick={() => void exportRelease('print')} disabled={!selectedReleaseId}><Printer className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_efed5ff970')}</button>
        <button className="primary" onClick={() => void act(() => publishScreenplayReleaseV1({ scope, expectedAdaptationRevision: adaptation.revision }))} disabled={busy || isComplete || !completion?.ready}><Check className="h-4 w-4" />{isComplete ? screenplayUiTextV1(getLang(), 'msg_5cc169de24', { p0: String(releases[releases.length - 1]?.version ?? 1) }) : screenplayUiTextV1(getLang(), 'msg_d05205fb28')}</button>
        </div></details>
        <span>{screenplayUiTextV1(getLang(), 'msg_70b8b91237', { p0: String(Math.round(stats.seconds / 60)), p1: String(stats.locations), p2: String(stats.cues), p3: String(stats.dialogueChars) })}</span>
      </nav>
      {completion && !completion.ready && <details className="screenplay-completion" open={page==='versions'}><summary>{screenplayUiTextV1(getLang(), 'msg_52c5a0ecc8', { p0: String(completion.blockers.length) })}</summary>{completion.blockers.map(item => <p key={item}>{screenplayOwnedDiagnosticTextV1(getLang(), item)}</p>)}{completion.warnings.map(item => <small key={item}>{screenplayOwnedDiagnosticTextV1(getLang(), item)}</small>)}</details>}
      {page!=='versions'&&<div className="screenplay-layout">
        <aside className="screenplay-tree"><header><strong>{screenplayUiTextV1(getLang(), 'msg_2dd6b4f69e')}</strong><small>{screenplayUiTextV1(getLang(), 'msg_1f94ac4fe5', { p0: String(scenes.length) })}</small></header>{scenes.map((scene, index) => <button key={scene.id} draggable onDragStart={() => setDragId(scene.id!)} onDragOver={event => event.preventDefault()} onDrop={() => { if (dragId) reorder(dragId, scene.id!); setDragId(null) }} className={scene.id === selectedId ? 'active' : ''} onClick={() => void flushPendingEditsV1().then(()=>setSelectedId(scene.id!)).catch(c=>setError(c))}><span>{index + 1}</span><div><strong>{scene.intExt === 'INT_EXT' ? 'INT./EXT.' : scene.intExt} {scene.location} - {scene.timeOfDay}</strong><small>{screenplayUiTextV1(getLang(), 'msg_e58d4cf9c6', { p0: String(scene.episodeNumber), p1: String(scene.sceneNumber), p2: String(Math.round(scene.estimatedSeconds / 60)) })}</small></div>{scene.status === 'locked' && <Lock className="h-3.5 w-3.5" />}</button>)}</aside>
        <main className="screenplay-editor"><fieldset disabled={isComplete||editing?.status==='locked'}>{editing ? <><div className="screenplay-scene-meta"><select value={editing.planSectionKey} onChange={event => setEditing({ ...editing, planSectionKey: event.target.value })}>{adaptation.plan?.sections.map(section => <option key={section.stableKey} value={section.stableKey}>{section.title}</option>)}</select><label>{screenplayUiTextV1(getLang(), 'msg_5bbadd8f8c')}<input type="number" min={1} value={editing.episodeNumber} onChange={event => setEditing({ ...editing, episodeNumber: Number(event.target.value) })} /></label><label>{screenplayUiTextV1(getLang(), 'msg_62e299326e')}<input type="number" min={1} value={editing.sceneNumber} onChange={event => setEditing({ ...editing, sceneNumber: Number(event.target.value) })} /></label><select value={editing.intExt} onChange={event => setEditing({ ...editing, intExt: event.target.value as ScreenplayScene['intExt'] })}><option value="INT"><SfProjectMessage id="/source_cf9c0552cf3ae3b632f2012b" /></option><option value="EXT"><SfProjectMessage id="/source_ad395176e27ded018f30ecb4" /></option><option value="INT_EXT"><SfProjectMessage id="/source_fe3b56d4e0892fd377f5b5ac" /></option></select><input value={editing.location} onChange={event => setEditing({ ...editing, location: event.target.value })} placeholder={screenplayUiTextV1(getLang(), 'msg_253ac66fb8')} /><input value={editing.timeOfDay} onChange={event => setEditing({ ...editing, timeOfDay: event.target.value })} placeholder={screenplayUiTextV1(getLang(), 'msg_8b6ff49851')} /><label>{screenplayUiTextV1(getLang(), 'msg_9dcdc2b289')}<input type="number" min={1} value={editing.estimatedSeconds} onChange={event => setEditing({ ...editing, estimatedSeconds: Number(event.target.value) })} /></label></div><textarea className="screenplay-summary" value={editing.summary} onChange={event => setEditing({ ...editing, summary: event.target.value })} placeholder={screenplayUiTextV1(getLang(), 'msg_c572fad984')} />
          <div className="screenplay-edit-actions"><button onClick={undo} disabled={!history.length}><Undo2 className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_926a50b98e')}</button><button onClick={redo} disabled={!future.length}><Undo2 className="h-4 w-4 rotate-180" />{screenplayUiTextV1(getLang(), 'msg_03717b6f10')}</button><button onClick={() => pushBlocks([...editing.blocks, newBlock('action')])}><Plus className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_fd570a48f0')}</button><button onClick={save} disabled={isComplete || busy || editing.status === 'locked'}><Save className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_a1ba711ae3')}</button></div>
          <div className="screenplay-blocks">{editing.blocks.map((block, index) => <article key={block.id} className={block.type}><div><select value={block.type} onChange={event => updateBlock(index, convertBlock(block, event.target.value as ScreenplayBlock['type']))}>{BLOCK_TYPES.map(type => <option key={type} value={type}>{BLOCK_LABEL(getLang())[type]}</option>)}</select><button onClick={() => pushBlocks(editing.blocks.filter((_, itemIndex) => itemIndex !== index))}><Trash2 className="h-3.5 w-3.5" /></button></div>{block.type === 'character' ? <div className="screenplay-cue-edit"><input value={block.name} onChange={event => updateBlock(index, { ...block, name: event.target.value })} placeholder={screenplayUiTextV1(getLang(), 'msg_c0362bdb59')} /><select value={block.extension ?? ''} onChange={event => updateBlock(index, { ...block, extension: event.target.value ? event.target.value as any : undefined })}><option value="">{screenplayUiTextV1(getLang(), 'msg_42297abc3e')}</option><option value="V.O.">V.O.</option><option value="O.S.">O.S.</option><option value="O.C.">O.C.</option><option value="CONT'D"><SfProjectMessage id="/source_35dd3a9965fdfc19d4ebb32a" /></option></select><label><input type="checkbox" checked={block.dualDialogue === true} onChange={event => updateBlock(index, { ...block, dualDialogue: event.target.checked })} />{screenplayUiTextV1(getLang(), 'msg_573706f741')}</label></div> : <textarea value={block.text} onChange={event => updateBlock(index, { ...block, text: event.target.value } as ScreenplayBlock)} onKeyDown={event => { if (event.key === 'Tab') { event.preventDefault(); const next = BLOCK_TYPES[(BLOCK_TYPES.indexOf(block.type) + (event.shiftKey ? BLOCK_TYPES.length - 1 : 1)) % BLOCK_TYPES.length]; updateBlock(index, convertBlock(block, next)) } if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) { event.preventDefault(); save() } }} />}</article>)}</div>
        </> : <div className="screenplay-empty">{screenplayUiTextV1(getLang(), 'msg_b0b2054e2b')}</div>}</fieldset></main>
        <aside className="screenplay-inspector"><section><h3>{screenplayUiTextV1(getLang(), 'msg_c1ef66481c')}</h3><p>{sourceLabel}</p>{editing?.sourceUnitIds.map(id => { const unit = units.find(item => item.id === id); return unit ? <div key={id}><strong>{unit.label}</strong><small>{unit.summary}</small></div> : <div key={id}>{screenplayUiTextV1(getLang(), 'msg_f47e3d9fba', { p0: String(id) })}</div> })}</section>{editing && <section><h3>{screenplayUiTextV1(getLang(), 'msg_03d53bbd81')}</h3><button onClick={() => void act(() => updateScreenplayScene({ scope, sceneId: editing.id!, expectedRevision: editing.revision, patch: { status: 'reviewed' } }))} disabled={isComplete || editing.status === 'locked' || editing.status === 'reviewed'}><Check className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_e74acde522')}</button><button onClick={() => void act(() => setScreenplaySceneLocked({ scope, sceneId: editing.id!, expectedRevision: editing.revision, locked: editing.status !== 'locked' }))} disabled={isComplete}>{editing.status === 'locked' ? <Unlock className="h-4 w-4" /> : <Lock className="h-4 w-4" />}{editing.status === 'locked' ? screenplayUiTextV1(getLang(), 'msg_70fba17fff') : screenplayUiTextV1(getLang(), 'msg_ff9872a023')}</button><button onClick={() => void act(() => duplicateScreenplayScene({ scope, sceneId: editing.id!, locale:getLang() }))} disabled={isComplete}><Copy className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_63d90d9773')}</button><button onClick={() => void act(async () => {
 const ownedSplitLocale=getLang();const index=await dialog.prompt({title:screenplayDialogNoticeV1('msg_3b4e66a368'),message:screenplayDialogNoticeV1('msg_ef8e5c42a2', { p0: String(editing.blocks.length), p1: String(editing.blocks.length) }),defaultValue:String(Math.max(2,Math.floor(editing.blocks.length/2)+1))}); if(index!==null)await splitScreenplayScene({scope,sceneId:editing.id!,blockIndex:Number(index)-1,expectedRevision:editing.revision,locale:ownedSplitLocale}) })} disabled={isComplete || editing.blocks.length < 2}><Scissors className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_afbe69d8c5')}</button>{(() => { const index = scenes.findIndex(scene => scene.id === editing.id); const next = scenes[index + 1]; return next ? <button onClick={() => void act(() => mergeScreenplayScenes({ scope, firstSceneId: editing.id!, secondSceneId: next.id!, expectedFirstRevision: editing.revision, expectedSecondRevision: next.revision }))} disabled={isComplete}><Merge className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_0487222b56')}</button> : null })()}<button className="danger" onClick={() => void act(async () => {
 if(await dialog.confirm({title:screenplayDialogNoticeV1('msg_5c1c842cc6'),message:screenplayDialogNoticeV1('msg_5e7ae06652'),confirmText:screenplayDialogNoticeV1('msg_da99b62edb')}))await deleteScreenplayScene({scope,sceneId:editing.id!}) })} disabled={isComplete}><Trash2 className="h-4 w-4" />{screenplayUiTextV1(getLang(), 'msg_2f9daa8289')}</button></section>}</aside>
      </div>}
    </>}
    {(!page||allowed[page])&&<details className="sp-ai-tools" open={page!=='editor'}><summary>{screenplayUiTextV1(getLang(), 'msg_db889d05d2')}</summary><ScreenplayPipelinePanel scope={scope} adaptation={adaptation} sourceUnits={units} scenes={scenes} onChanged={reload} beforeAction={assertSaved} allowedStages={page?allowed[page]:undefined}/></details>}
    {error && <div className="screenplay-error" role="alert">{error}</div>}
    {!page&&<ScreenplayShowcase />}
  </div>
}
