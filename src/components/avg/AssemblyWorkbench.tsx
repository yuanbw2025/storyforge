import { productProductionText } from '../../i18n/product-production'
import { useProjectMessageState as useSfProjectMessageState2 } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText2, captureProjectCopyParameter as captureSfFeedbackParameter } from "../../i18n/project-copy-value"
import {getProjectCopy as getSfInitialCopy} from "../../i18n/project-copy-browser"
import {getProjectCopy as getSfHelperCopy} from "../../i18n/project-copy-browser"
import { ProjectCopyMessage as SfProjectMessage4 } from "../../i18n/project-copy-react"
import { useProjectCopy as useSfDisplayCopy } from "../../i18n/project-copy-react"
import { useProjectMessageState as useSfProjectMessageState, preserveProjectUiMessage as preserveSfProjectMessage } from "../../i18n/project-message-state"
import { ProjectCopyText as SfProjectCopyText } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { ProjectCopyMessage as SfProjectMessage3 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage2, useProjectCopy as useSfProjectCopy2 } from "../../i18n/project-copy-react"
import { ProjectCopyMessage as SfProjectMessage, useProjectCopy as useSfProjectCopy } from "../../i18n/project-copy-react"
import { useTranslation } from '../../i18n'
import { avgAudioProcessingExecutionReadyV1 } from '../../lib/avg/audio-production-brief'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import type { AvgPresentationCue, FrozenRuntimeMediaAssetV2, ProductMediaKind, WorkspaceScope } from '../../lib/types'
import { PRODUCT_MEDIA_KINDS } from '../../lib/types'
import { AVG_AUTHORING_PRESETS_V1, createAvgAuthoringPresetV1 } from '../../lib/avg/authoring-presets'
import { parseAvgAuthorWorkspaceV1, type AvgAuthorWorkspaceV1 } from '../../lib/avg/author-workspace-contract'
import { saveAvgAuthorWorkspaceV1, importAvgMediaForAssemblyV1, listAvgDraftMediaV1 } from '../../lib/avg/editor-service'
import { readAvgAssemblyWorkspaceV1, prepareAvgAssemblyBriefV1, startAvgAssemblyV1, stageAvgWorkspaceInputV1, confirmAvgWorkspaceInputV1, runAvgAssemblyV1, restartAvgAssemblyFromDraftV1, saveAvgVisualBatchDraftV1, clearAvgVisualBatchDraftV1, keepAvgGeneratedSoundStageDraftV1 } from '../../lib/avg/assembly-service'
import { startProductProductionPreviewV1, stopProductProductionV1, recoverImportedProductProductionProofsV1 } from '../../lib/product-production/service'
import { parseProductProductionBriefV3 } from '../../lib/product-production/contracts'
import { canonicalProductProductionJsonV2 } from '../../lib/product-production/hash'
import { exportProjectJSON, downloadJSON } from '../../lib/export/json-export'
import { useBeforeUnload } from '../../hooks/useBeforeUnload'
import PrototypeReleasePanel from './PrototypeReleasePanel'
import MediaPreview, { AVG_MEDIA_KIND_LABELS as MEDIA_NAMES } from './MediaAssetPreview'
import MediaProductionPanel from './MediaProductionPanel'
import VoiceProductionPanel from './VoiceProductionPanel'
import { avgMediaProductionEnabledV2, avgVoiceProductionEnabledV3 } from '../../lib/avg/assembly-contract'
import { avgVisualPlanningExecutionReadyV5 } from '../../lib/avg/visual-planning-brief-v5'
import { avgVisualPlanningExecutionReadyV4 } from '../../lib/avg/visual-planning-brief'
import { readAvgOptionalImageDefinitionV3 } from '../../lib/avg/media-production-definition'
import { parseAvgStoredAssemblyBriefV3 } from '../../lib/avg/voice-assembly-storage'
import { avgVoiceChoiceArtifactKeyV1 } from '../../lib/avg/voice-assembly-contract'
import { avgSoundPreparationEnabledV1, avgSoundProductionExecutionReadyV1, avgSoundProductionTemplates } from '../../lib/avg/sound-production-brief'
import { classifyAvgAuthorPrototypeBriefV1 } from '../../lib/avg/prototype-contract'
import { avgMediaChoiceArtifactKeyV1, avgRawMediaArtifactKeyV1 } from '../../lib/avg/media-production-contract'
import { type AvgModuleNameV1, avgNativeModuleSwitchesV1 } from '../../lib/avg/module-capabilities'

type View = Awaited<ReturnType<typeof readAvgAssemblyWorkspaceV1>>
type Section = 'dialogue' | 'system' | 'stage' | 'media' | 'production'


const sectionForPage = (page: string): Section => page === 'variables' ? 'system' : ['visual','audio'].includes(page) ? 'stage' : page === 'media-all' ? 'media' : page === 'narrative' ? 'dialogue' : 'production'
const VisualPlanningPanel = lazy(()=>import('./VisualPlanningPanel'))
const SoundRequirementsPanel = lazy(()=>import('./SoundRequirementsPanel'))
const SoundProcessingDraftPanel = lazy(()=>import('./SoundProcessingDraftPanel'))
const SoundProductionPanel = lazy(()=>import('./SoundProductionPanel'))
const SoundLocalRepairPanel = lazy(()=>import('./SoundLocalRepairPanel'))

export default function AssemblyWorkbench({scope,productionId,page,onSource,onPreviewStarted,onRegisterFlush,soundLocalRepairEnabled=avgSoundProductionExecutionReadyV1()&&avgAudioProcessingExecutionReadyV1()}: {
  scope:WorkspaceScope;productionId:number|null;page:string;onSource:()=>void;onPreviewStarted:(sessionId:number)=>void;
  onRegisterFlush?:(flush:(()=>Promise<void>)|null)=>void;soundLocalRepairEnabled?:boolean
}) {
 const sfDisplayCopy=useSfDisplayCopy()
const CUE_NAMES: Partial<Record<AvgPresentationCue['type'],string>> = { 'set-tone':sfDisplayCopy.text("/source_5bddf6a1c0f552c1a386eb48"),'set-background':sfDisplayCopy.text('/source_86e680b4050db8a4c104b5cd'),'show-actor':sfDisplayCopy.text("/source_8797e8c0b84ba7fb0dd5fa81"),'show-cg':'CG','play-audio':sfDisplayCopy.text('/source_f68c4faf0bc6b3d5d3fc9652'),wait:sfDisplayCopy.text("/source_cdcc102d1aab0f3ad61d7b16") }
const SECTIONS: Array<[Section,string]> = [['dialogue',sfDisplayCopy.text("/source_719c7b86b04c0237f29dde2a")],['system',sfDisplayCopy.text("/source_e4bb74f83b57ec65278e6258")],['stage',sfDisplayCopy.text("/source_50e7d015b01220c3946b3d02")],['media',sfDisplayCopy.text("/source_2575cf565ab49d1936afa87a")],['production',sfDisplayCopy.text("/source_7cab2814af6027be3e6ad9ba")]]

  const sfProjectCopy2 = useSfProjectCopy2()

  const sfProjectCopy = useSfProjectCopy()

  const { lang } = useTranslation()
  const presetLabels: Record<typeof AVG_AUTHORING_PRESETS_V1[number]['key'], string> = {
    evidence: sfProjectCopy.text('/source_589e166531383972a0477d24'),
    linear: sfProjectCopy.text('/source_c2112377f26c08feb41ae1bf'),
  }
  const moduleLabels: Record<AvgModuleNameV1, string> = {
    narrative: sfProjectCopy.text('/source_a578dbe5e67fdc9587931112'),
    inventory: productProductionText(lang, 'production592'),
    evidence: sfProjectCopy.text('/source_6cd0d4f37f7efbdf1ee24781'),
    hotspots: sfProjectCopy.text('/source_284357d98ed34e87bd1f1561'),
    topics: sfProjectCopy.text('/source_33ee4fbd0bbed8446e7e251e'),
    messages: sfProjectCopy.text('/source_5bf9dda3c5a8528d13316420'),
    archive: sfProjectCopy.text('/source_b03d2fbde90316fb6a6a2c18'),
    gallery: sfProjectCopy.text('/source_aa8a1598e9705a874c98ca80'),
    progress: sfProjectCopy.text('/source_f6be7ccde2eb55da7e5f1ae7'),
    assist: sfProjectCopy.text('/source_1e3c19b8f3026bc6e40f288d'),
  }
  const [view,setView]=useState<View|null>(null),[model,setModel]=useState<AvgAuthorWorkspaceV1>(()=>createAvgAuthoringPresetV1())
  const [section,setSection]=useState<Section>(sectionForPage(page)),[dirty,setDirty]=useState(false),[busy,setBusy]=useState(false)
  const [error,setError]=useSfProjectMessageState(''),[notice,setNotice]=useSfProjectMessageState2(''),[sceneKey,setSceneKey]=useState('')
  const [progressReadError,setProgressReadError]=useState('')
  const [advanced,setAdvanced]=useState(''),[jsonPending,setJsonPending]=useState(false),[reviewed,setReviewed]=useState<Record<string,boolean>>({})
  const [declaration,setDeclaration]=useState(() => getSfInitialCopy().text("/source_6cb3c556a74f3edc61103bc6"))
  const [selectedAsset,setSelectedAsset]=useState<FrozenRuntimeMediaAssetV2|null>(null)
  const [file,setFile]=useState<File|null>(null),[mediaKind,setMediaKind]=useState<ProductMediaKind>('background')
  const [mediaName,setMediaName]=useState(''),[license,setLicense]=useState(''),[alt,setAlt]=useState(''),[character,setCharacter]=useState('')
  const [autoConfigure,setAutoConfigure]=useState(true),[itemTarget,setItemTarget]=useState('')
  const [replaceAssetKey,setReplaceAssetKey]=useState('')
  const [imagePending,setImagePending]=useState(false),[voicePending,setVoicePending]=useState(false),[mediaRunning,setMediaRunning]=useState(false)
  const [visualPending,setVisualPending]=useState(false)
  const [soundDraftPending,setSoundDraftPending]=useState(false),[soundWorkPending,setSoundWorkPending]=useState(false)
  const [soundProcessingPending,setSoundProcessingPending]=useState(false)
  const [soundLocalRepairPending,setSoundLocalRepairPending]=useState(false)
  const soundPending=soundDraftPending||soundWorkPending||soundProcessingPending||soundLocalRepairPending
  const mediaPending=imagePending||voicePending||visualPending||soundPending
  const mediaAbort=useRef<AbortController|null>(null)
  const alive=useRef(false),busyRef=useRef(false),loadSequence=useRef(0)
  useBeforeUnload(dirty||jsonPending||mediaPending||mediaRunning)
  const reload=useCallback(async()=>{
    const sequence=++loadSequence.current
    const next=await readAvgAssemblyWorkspaceV1(scope,productionId)
    const workspace=next.draft.editorJson?parseAvgAuthorWorkspaceV1(next.draft.editorJson):createAvgAuthoringPresetV1()
    if(!alive.current||sequence!==loadSequence.current)return
    setView(next);setModel(workspace);setAdvanced(JSON.stringify(workspace,null,2));setJsonPending(false);setDirty(false)
    setSceneKey(current=>workspace.systemPlan.scenes.some(scene=>scene.key===current)?current:workspace.systemPlan.entrySceneKey)
  },[scope,productionId])
  useEffect(()=>{alive.current=true;void reload().catch(cause=>{if(alive.current)setError(preserveSfProjectMessage(cause, String(cause), "string"))});return()=>{alive.current=false;mediaAbort.current?.abort()}},[reload, setError])
  useEffect(()=>{
    if(!mediaRunning){setProgressReadError('');return}
    let active=true,reading=false
    const sequence=loadSequence.current
    const timer=window.setInterval(()=>{if(reading)return;reading=true;void readAvgAssemblyWorkspaceV1(scope,productionId).then(next=>{
      if(active&&alive.current&&sequence===loadSequence.current){setView(next);setProgressReadError('')}
    }).catch(cause=>{if(active&&alive.current&&sequence===loadSequence.current)setProgressReadError(String(cause))}).finally(()=>{reading=false})},4000)
    return()=>{active=false;window.clearInterval(timer)}
  },[mediaRunning,scope,productionId])
  useEffect(()=>setSection(sectionForPage(page)),[page])
  const run=async(task:()=>Promise<void>)=>{
    if(busyRef.current)return
    busyRef.current=true;setBusy(true);setError('');setNotice('')
    try{await task()}catch(cause){if(alive.current)setError(preserveSfProjectMessage(cause, cause instanceof Error ? cause.message : String(cause)))}
    finally{busyRef.current=false;if(alive.current)setBusy(false)}
  }
  const edit=(change:(next:AvgAuthorWorkspaceV1)=>void)=>{
    const next=structuredClone(model);change(next);setModel(next);setAdvanced(JSON.stringify(next,null,2));setDirty(true)
  }
  const persist=useCallback(async()=>{
    if(jsonPending)throw new SfProjectCopyError("/source_3d3dd917a2241f79c4170c00", '请先应用或撤销高级配置，再保存或切换页面')
    if(!view)throw new SfProjectCopyError("/source_c19dc7cb2233b7a9be5344c7", '编辑草稿尚未读取')
    const parsed=parseAvgAuthorWorkspaceV1(model)
    const draft=await saveAvgAuthorWorkspaceV1(scope,view.draft.revision,parsed)
    if(alive.current){setView({...view,draft});setModel(parsed);setAdvanced(JSON.stringify(parsed,null,2));setDirty(false);setNotice(new SfProjectCopyText2("/source_80f0f9e5334f6a67757833d6", '编辑草稿已保存；正式采用状态见制作步骤。'))}
  },[jsonPending, view, model, scope, setNotice])
  const flush=useCallback(async()=>{
    if(busyRef.current)throw new SfProjectCopyError("/source_11d9f7f26b10850bcf0406aa", '当前操作正在完成，请稍后切换页面')
    if(mediaPending)throw new SfProjectCopyError("/source_229927d2c639ef9b914209be", '请先保存或撤销媒资需求及审听观察，再切换页面')
    if(!dirty&&!jsonPending)return
    busyRef.current=true;setBusy(true)
    try{await persist()}catch(cause){if(alive.current)setError(preserveSfProjectMessage(cause, String(cause), "string"));throw cause}
    finally{busyRef.current=false;if(alive.current)setBusy(false)}
  },[dirty, jsonPending, mediaPending, persist, setError])
  useEffect(()=>{onRegisterFlush?.(flush);return()=>onRegisterFlush?.(null)},[onRegisterFlush,flush])

  const build=view?.details?.build,details=view?.details
  const frozen=!!build?.previewHash
  const inheritedSound=!!model.presentation.inheritedSounds?.length
  const inheritedVoice=!!model.presentation.inheritedVoices?.length
  const canAdopt=!!build&&['authorized','building'].includes(build.status)&&(!details?.executionBrief?.avgSoundPlanning&&!inheritedSound||avgSoundProductionExecutionReadyV1())
  const activeBuild=!!build&&!frozen&&details?.production.status!=='brief-ready'
  const canEditMediaDomain=!activeBuild
  const currentScene=model.systemPlan.scenes.find(scene=>scene.key===sceneKey)??model.systemPlan.scenes[0]
  const script=model.scripts.find(script=>script.sceneKey===currentScene?.key)
  const lines=model.scripts.flatMap(script=>script.lines)
  const assets=model.presentation.stage.assets
  const moduleSwitches=avgNativeModuleSwitchesV1({systemPlan:model.systemPlan,reading:model.presentation.reading})
  const accepted=(key:string)=>view?.artifacts.find(row=>row.artifactKey===key&&row.status==='accepted')
  const imageDefinition=view?.imageDefinition??(details?.executionBrief&&!details.executionBrief.avgVisualPlanning?readAvgOptionalImageDefinitionV3(details.executionBrief):null)
  const mediaBatch=imageDefinition?.mediaBatch??null
  const storedAssembly=details?.executionBrief?.avgAssembly
  const preparedVisual=details?.brief?parseProductProductionBriefV3(details.brief.briefJson).avgVisualPlanning:undefined
  const visualPlanning=details?.executionBrief?.avgVisualPlanning??preparedVisual
  const visualStartReady=!preparedVisual||(preparedVisual.version===5?avgVisualPlanningExecutionReadyV5():avgVisualPlanningExecutionReadyV4())
  const preparedSound=details?.brief?parseProductProductionBriefV3(details.brief.briefJson).avgSoundPlanning:undefined
  const soundPlanning=details?.executionBrief?.avgSoundPlanning??preparedSound
  const prototypeKind=details?.executionBrief?classifyAvgAuthorPrototypeBriefV1(details.executionBrief):null
  const soundPrototype=prototypeKind==='sound',visualPrototype=prototypeKind==='visual-v5'
  const soundStartReady=(!model.soundProduction&&!model.soundLocalRepair||!!preparedSound)&&(!soundPlanning&&!inheritedSound||avgSoundProductionExecutionReadyV1())
  const soundProofRecoveryRequired=!!soundPlanning&&frozen&&view?.soundProgress!=null&&!view.soundProgress.terminal
  const visualProofRecoveryRequired=!!view?.visualProofRecoveryRequired
  const assembly=storedAssembly??visualPlanning?.assembly??soundPlanning?.assembly
  const voiceBatch=storedAssembly?.version===3?parseAvgStoredAssemblyBriefV3(storedAssembly).assembly.voice.batch:null
  const choiceKeys=[...(mediaBatch?.requirements.map(r=>avgMediaChoiceArtifactKeyV1(r.requirementKey))??[]),
    ...(voiceBatch?.requirements.map(r=>avgVoiceChoiceArtifactKeyV1(r.requirementKey))??[]),
    ...(soundPlanning?[...(soundPlanning.version===1?['avg.media.sound-plan']:[]),...avgSoundProductionTemplates(soundPlanning).flatMap(t=>[`avg.review.audio.${t.requirementKey}`,`avg.sound.choice.${t.requirementKey}`])]:[])]
  const sourceLocked=!!(mediaBatch||voiceBatch||visualPlanning||soundPlanning)&&Object.keys((JSON.parse(build?.budgetLedgerJson??'{}') as {tasks?:object}).tasks??{}).length>0
  const humanKeys=assembly?['avg.system.plan',...assembly.sceneKeys.map((key:string)=>`avg.content.scene-script.${key}`),'avg.author.stage']:[]
  const sourcesReady=humanKeys.length>0&&humanKeys.filter(key=>key!=='avg.author.stage').every(key=>!!accepted(key))
  const allAccepted=humanKeys.length>0&&[...humanKeys,...choiceKeys].every(key=>!!accepted(key))
  const imagesConfigured=visualPlanning&&!mediaBatch?false:!mediaBatch||mediaBatch.requirements.every(r=>{
    const choice=accepted(avgMediaChoiceArtifactKeyV1(r.requirementKey));if(!choice)return false
    if(r.consumer.domain==='reference')return !assets.some(a=>a.assetKey===r.assetKey)
    try{if(!assets.some(a=>canonicalProductProductionJsonV2(a)===canonicalProductProductionJsonV2(JSON.parse(choice.payloadJson).asset)))return false}catch{return false}
    if(r.consumer.domain!=='stage')return true
    const type=r.consumer.slot==='actor'?'show-actor':r.consumer.slot==='background'?'set-background':'show-cg'
    return model.presentation.stage.cues.some(cue=>cue.type===type&&cue.assetKey===r.assetKey&&cue.beatKey===r.triggerBeatKey&&(type!=='show-actor'||cue.actorKey===r.consumer.subjectKey))
  })
  const voicesConfigured=!voiceBatch||voiceBatch.requirements.every(r=>{
    const choice=accepted(avgVoiceChoiceArtifactKeyV1(r.requirementKey));if(!choice)return false
    try{
      const asset=JSON.parse(choice.payloadJson).asset
      if(!assets.some(a=>canonicalProductProductionJsonV2(a)===canonicalProductProductionJsonV2(asset)))return false
      return model.presentation.reading?.voices.some(v=>v.assetKey===r.assetKey&&v.lineKey===r.lineKey&&v.text===r.text&&v.textRevision===r.textRevision&&v.speakerKey===r.speakerKey&&v.locale===r.locale)??false
    }catch{return false}
  })
  const soundsConfigured=!soundPlanning||avgSoundProductionTemplates(soundPlanning).every(t=>{
    const choice=accepted(`avg.sound.choice.${t.requirementKey}`);if(!choice)return false
    try{const selected=JSON.parse(choice.payloadJson).asset
      return assets.some(a=>a.assetKey===t.assetKey&&a.contentHash===selected.contentHash&&a.blobContentHash===selected.blobContentHash)
        &&model.presentation.stage.cues.some(c=>c.cueKey===t.cue.cueKey&&c.type==='play-audio'&&c.assetKey===t.assetKey&&c.beatKey===t.cue.beatKey
          &&c.phase===t.cue.phase&&c.order===t.cue.order&&c.volume===t.cue.volume&&c.loop===t.cue.loop)
    }catch{return false}
  })
  const mediaConfigured=imagesConfigured&&voicesConfigured&&soundsConfigured
  const selectedRequirement=mediaBatch?.requirements.find(r=>r.assetKey===selectedAsset?.assetKey)
  const selectedRaw=selectedRequirement?accepted(avgRawMediaArtifactKeyV1(selectedRequirement.requirementKey)):undefined
  const selectedInherited=model.presentation.inheritedImages?.find(entry=>entry.assetKey===selectedAsset?.assetKey)
  const selectedInheritedVoice = model.presentation.inheritedVoices?.find(entry => entry.assetKey === selectedAsset?.assetKey)
  const selectedSoundTemplate=(soundPlanning?avgSoundProductionTemplates(soundPlanning):[]).find(t=>t.assetKey===selectedAsset?.assetKey)
  const selectedSoundRaw=selectedSoundTemplate?accepted(`avg.sound.raw.${selectedSoundTemplate.requirementKey}`):undefined
  const updateCue=(index:number,patch:Partial<AvgPresentationCue>)=>edit(next=>Object.assign(next.presentation.stage.cues[index],patch))
  const addCue=(type:'set-background'|'show-actor'|'show-cg'|'play-audio'|'wait')=>{
    const beatKey=script?.lines[0]?.lineKey??lines[0]?.lineKey
    if(!beatKey){setError(new SfProjectCopyText("/source_520ab4bc5c2592a493028749", '请先添加场景对白，再配置演出位置'));return}
    edit(next=>{
    const asset=next.presentation.stage.assets.find(asset=>type==='set-background'?asset.kind==='background':type==='show-actor'?asset.kind.startsWith('character-'):type==='show-cg'?asset.kind==='cg':['bgm','ambience','sfx'].includes(asset.kind))
    next.presentation.stage.cues.push({cueKey:`cue.${crypto.randomUUID()}`,beatKey,type,phase:'before',
      durationMs:type==='wait'?500:0,easing:'linear',order:next.presentation.stage.cues.length,...(type==='wait'?{}:{assetKey:asset?.assetKey??null}),
      ...(type==='show-actor'?{actorKey:next.systemPlan.characters[0]?.key??null,x:0.65,y:1,scale:1,layer:'actor-front' as const}:{}),
      ...(type==='play-audio'?{volume:0.8,loop:asset?.kind==='bgm'||asset?.kind==='ambience'}:{})})
    })
  }
  const readyForStage=!!view&&!dirty&&!jsonPending&&!busy&&!mediaPending&&(!soundPlanning&&!inheritedSound||avgSoundProductionExecutionReadyV1())
  const bindVoice=(lineKey:string,assetKey:string)=>{
    if(!script) return
    const source=accepted(`avg.content.scene-script.${script.sceneKey}`)
    if(!source||canonicalProductProductionJsonV2(script)!==canonicalProductProductionJsonV2(JSON.parse(source.payloadJson)))throw new SfProjectCopyError("/source_e4c22740ac52d1fca0a01aa4", '请先确认当前场景脚本，再绑定准确台词配音')
    const line=script.lines.find(line=>line.lineKey===lineKey)!
    edit(next=>{
      const reading=next.presentation.reading??{schema:'storyforge.avg.reading-plan' as const,version:1 as const,manualVoice:'wait' as const,voiceFailure:'pause' as const,maximumVoiceWaitMs:30_000,autoDelayMs:800,voices:[]}
      reading.voices=reading.voices.filter(voice=>voice.lineKey!==lineKey)
      if(assetKey)reading.voices.push({lineKey,assetKey,text:line.text,textRevision:source.version,speakerKey:line.speakerKey,locale:'zh-CN'})
      next.presentation.reading=reading
    })
  }
  const importFile=async()=>{
    if(!file||!view)throw new SfProjectCopyError("/source_efa8075f670ba53512ee27bc", '请先选择文件')
    if(file.size<1||file.size>32*1024*1024)throw new SfProjectCopyError("/source_13d8aed6f5bfa5e38916a60a", '单个素材需为 1 字节～32 MiB')
    const aliases:Record<string,string>={'audio/x-wav':'audio/wav','audio/wave':'audio/wav','audio/x-m4a':'audio/mp4','audio/mp3':'audio/mpeg'}
    const extension=file.name.split('.').pop()?.toLowerCase()??''
    const byExtension:Record<string,string>={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',wav:'audio/wav',mp3:'audio/mpeg',ogg:'audio/ogg',m4a:'audio/mp4'}
    const asset=await importAvgMediaForAssemblyV1({scope,data:await file.arrayBuffer(),mimeType:(aliases[file.type]??file.type)||byExtension[extension]||'',name:mediaName||file.name,
      kind:mediaKind,license,altText:alt||mediaName||file.name,characterTag:character})
    if(!alive.current)return
    edit(next=>{
      const replaced=next.presentation.stage.assets.find(row=>row.assetKey===replaceAssetKey&&row.kind===asset.kind)
      if(replaced){
        next.presentation.stage.assets=next.presentation.stage.assets.map(row=>row.assetKey===replaced.assetKey?asset:row)
        if(next.presentation.inheritedImages)next.presentation.inheritedImages=next.presentation.inheritedImages.filter(row=>row.assetKey!==replaced.assetKey)
        for(const cue of next.presentation.stage.cues)if(cue.assetKey===replaced.assetKey)cue.assetKey=asset.assetKey
        for(const voice of next.presentation.reading?.voices??[])if(voice.assetKey===replaced.assetKey)voice.assetKey=asset.assetKey
        if(next.systemPlan.version===2)for(const item of next.systemPlan.inventory.items)for(const variant of [item,...item.variants]){
          if(variant.iconAssetKey===replaced.assetKey)variant.iconAssetKey=asset.assetKey
          if(variant.detailAssetKey===replaced.assetKey)variant.detailAssetKey=asset.assetKey
        }
      }else next.presentation.stage.assets.push(asset)
      if(replaced){ /* Keep existing timing/line bindings; stale text still requires explicit rebinding. */ }
      else if(itemTarget&&next.systemPlan.version===2&&['ui','cg'].includes(asset.kind)){
        const item=next.systemPlan.inventory.items.find(item=>item.key===itemTarget)
        if(item)for(const variant of [item,...item.variants])variant[asset.kind==='ui'?'iconAssetKey':'detailAssetKey']=asset.assetKey
      }else if(autoConfigure&&(script?.lines[0]?.lineKey??lines[0]?.lineKey)&&['background','character-pose','character-expression','cg','bgm','ambience','sfx'].includes(asset.kind)){
        const type=asset.kind==='background'?'set-background':asset.kind.startsWith('character-')?'show-actor':asset.kind==='cg'?'show-cg':'play-audio'
        next.presentation.stage.cues.push({cueKey:`cue.${crypto.randomUUID()}`,beatKey:script?.lines[0]?.lineKey??lines[0].lineKey,type,phase:'before',durationMs:0,
          easing:'linear',order:next.presentation.stage.cues.length,assetKey:asset.assetKey,
          ...(type==='show-actor'?{actorKey:character,x:0.65,y:1,scale:1,layer:'actor-front' as const}:{}),
          ...(type==='play-audio'?{volume:0.8,loop:asset.kind==='bgm'||asset.kind==='ambience'}:{})})
      }
    });setSelectedAsset(asset);setReplaceAssetKey('')
    const media=await listAvgDraftMediaV1(scope)
    if(alive.current){setView(current=>current?{...current,media}:current);setNotice(new SfProjectCopyText2("/source_4bafddd2b2e4d7edddeefa79", '实际文件已解码并保留在导入历史。请保存草稿，再确认演出采用。'))}
  }

  return <section className="avg-assembly" aria-label={sfProjectCopy.text("/source_936aa861327b8172bed1137e")}>
    <section className="lf-paper"><h3><SfProjectMessage id="/source_7290079e6d7a677e48ba6e20" params={{p0: (<small><SfProjectMessage id="/source_5e42855db36df8e95a65b4c8" /></small>)}} /></h3>
      <p><SfProjectMessage id="/source_1c9de325ddec117dcc0108a8" /></p>
      {error&&<p role="alert" className="avg-assembly-error">{error}</p>}{notice&&<p role="status">{notice}</p>}
      {progressReadError&&<p role="status" aria-label={sfProjectCopy.text("/source_e00b7946fa7bafc0e7db3fbb")}><SfProjectMessage id="/source_34250cde1761413f2063a0ff" params={{p0: (progressReadError)}} /></p>}
      {(soundPlanning||inheritedSound)&&!avgSoundProductionExecutionReadyV1()&&<p role="status"><SfProjectMessage id="/source_8cf6918ad8a54e99c8d7b3e1" /></p>}
      {(voiceBatch||inheritedVoice)&&!avgVoiceProductionEnabledV3()&&<p role="status"><SfProjectMessage id="/source_023aad17d06ebaabe8d7924b" /></p>}
      {!view?<p>{error?<SfProjectMessage2 id="/source_092cc4139addedc98ec4c7f8" />:<SfProjectMessage2 id="/source_2cb5cc4089448c2756252a63" />}</p>:<><div className="avg-actions">
        <button className="lf-action lf-action-primary" disabled={busy||jsonPending||mediaPending} onClick={()=>void run(persist)}><SfProjectMessage id="/source_fefa13bef4c315d580cc958b" /></button>
        <button className="lf-action" disabled={busy||dirty||jsonPending||mediaPending} onClick={()=>void run(reload)}><SfProjectMessage id="/source_b2c0394bb6e0438c10b6c585" /></button>
        <button className="lf-action" disabled={busy||mediaPending} onClick={onSource}>{view.draft.worldReleaseId?<SfProjectMessage2 id="/source_528ca565732dd64156d15960" />:<SfProjectMessage2 id="/source_6a9cd193644ac18baebdbf75" />}</button>
        <span>{dirty||jsonPending?<SfProjectMessage2 id="/source_2fb2610a095540acf9e7ba3c" />:view.draft.editorJson?<SfProjectMessage2 id="/source_ed6341cbd5113515a47118a6" />:<SfProjectMessage2 id="/source_aa824dcebef0c08b796cff3d" />}{build?` · Build #${build.buildNumber}`:''}</span>
      </div>
      <label><SfProjectMessage id="/source_e3d6f3acb03263b47fa642ff" params={{p0: (<select disabled={busy||activeBuild||jsonPending||mediaPending} value={model.systemPlan.key==='avg.author.envelope'?'evidence':model.systemPlan.key==='avg.author.lights'?'linear':'custom'} onChange={event=>{
        const next=createAvgAuthoringPresetV1(event.target.value as 'evidence'|'linear');next.basePreviewHash=build?.previewHash||model.basePreviewHash
        setModel(next);setAdvanced(JSON.stringify(next,null,2));setDirty(true);setSceneKey(next.systemPlan.entrySceneKey)
      }}><option value="custom" disabled><SfProjectMessage id="/source_cb1e0e22c7dec823ac33b624" /></option>{AVG_AUTHORING_PRESETS_V1.map(preset=><option key={preset.key} value={preset.key}>{presetLabels[preset.key]}</option>)}</select>)}} /></label>
      <nav className="avg-actions" aria-label={sfProjectCopy.text("/source_b0e8fe4e3cc58eb4824d24e3")}>{SECTIONS.map(([key,label])=><button className="lf-action" key={key} aria-current={section===key?'page':undefined} disabled={mediaPending||mediaRunning} onClick={()=>setSection(key)}>{label}</button>)}</nav></>}
    </section>
    {view&&<section className="lf-paper" aria-label={sfProjectCopy.text("/source_25c6412c9bd29c4f795c47e2")}><details><summary><SfProjectMessage id="/source_deba3289ecc6dfeb3f152940" /></summary>
      <p><SfProjectMessage id="/source_f423c06656daef399968e2ac" /></p>
      <ul>{moduleSwitches.map(module=><li key={module.name}><label><input type="checkbox" checked={module.enabled} disabled/>{moduleLabels[module.name]} · {module.reason==='not-implemented'?<SfProjectMessage2 id="/source_a65577895ec83227312c601a" />:module.enabled?<SfProjectMessage2 id="/source_de8184da1ef88d03d171fd54" />:<SfProjectMessage2 id="/source_80a57e03f0717f9106a3154e" />}</label></li>)}</ul>
      <p><SfProjectMessage id="/source_00a50428c9cc0840bb338e1a" /></p>
    </details></section>}
    {view&&<>
      {section==='dialogue'&&<section className="lf-paper"><h4><SfProjectMessage id="/source_ed7952115220219fc4db8f62" /></h4><fieldset disabled={busy||jsonPending}>
        <label><SfProjectMessage id="/source_0ec67b1e047f111202dd4f5a" params={{p0: (<select value={currentScene?.key??''} onChange={event=>setSceneKey(event.target.value)}>{model.systemPlan.scenes.map(scene=><option key={scene.key} value={scene.key}>{scene.title}</option>)}</select>)}} /></label>
        {script?.lines.map((line,index)=><div className="avg-assembly-row" key={line.lineKey}>
          <label><SfProjectMessage id="/source_011d0768072211e89bf26474" params={{p0: (index+1), p1: (<textarea aria-label={sfProjectCopy2.text("/source_73985c32f09a97e5f6ce8dce", {p0: (`${(currentScene.title)}`), p1: (`${(index+1)}`)})} value={line.text} onChange={event=>edit(next=>{next.scripts.find(row=>row.sceneKey===script.sceneKey)!.lines[index].text=event.target.value})}/>)}} /></label>
          <label><SfProjectMessage id="/source_fe74a13d6ab0b20817202c85" params={{p0: (<select value={line.speakerKey??''} onChange={event=>edit(next=>{next.scripts.find(row=>row.sceneKey===script.sceneKey)!.lines[index].speakerKey=event.target.value||null})}><option value=""><SfProjectMessage3 id="/source_d7ccc83c58b44901a7d25417" /></option>{model.systemPlan.characters.map(character=><option key={character.key} value={character.key}>{character.displayName}</option>)}</select>)}} /></label>
          <button className="lf-action" disabled={script.lines.length<2} onClick={()=>edit(next=>{next.scripts.find(row=>row.sceneKey===script.sceneKey)!.lines.splice(index,1)})}><SfProjectMessage id="/source_f28bc7e88658141d6e76135e" /></button>
        </div>)}
        <button className="lf-action" disabled={!script} onClick={()=>edit(next=>{const key=`line.${crypto.randomUUID()}`;next.scripts.find(row=>row.sceneKey===script!.sceneKey)!.lines.push({lineKey:key,beatKey:key,speakerKey:null,text:sfDisplayCopy.text('/source_a47534abeed6db05d341a253'),informationKeys:[],actionKeys:[]})})}><SfProjectMessage id="/source_1901f05c358f371cd717f7d7" /></button>
        {script?.choices.map((choice,index)=><label key={choice.choiceKey}><SfProjectMessage id="/source_70e0c32c0375bf76386632bb" params={{p0: (index+1), p1: (<input value={choice.text} onChange={event=>edit(next=>{next.scripts.find(row=>row.sceneKey===script.sceneKey)!.choices[index].text=event.target.value})}/>)}} /></label>)}
      </fieldset></section>}
      {section==='system'&&<section className="lf-paper"><h4><SfProjectMessage id="/source_31fb882097741a4a719eb6d0" /></h4><fieldset disabled={busy||jsonPending}>
        <p><SfProjectMessage id="/source_c2e03f21a616026bed5f3af8" /></p>
        {model.systemPlan.variables.map((variable,index)=><div className="avg-assembly-row" key={variable.key}><strong>{variable.key}</strong>
          <label><SfProjectMessage id="/source_48f9fb2c3975a3f99f151cea" params={{p0: (variable.kind==='boolean'?<input type="checkbox" checked={variable.initial} onChange={event=>edit(next=>{const row=next.systemPlan.variables[index];if(row.kind==='boolean')row.initial=event.target.checked})}/>:
            variable.kind==='enum'?<select value={variable.initial} onChange={event=>edit(next=>{const row=next.systemPlan.variables[index];if(row.kind==='enum')row.initial=event.target.value})}>{variable.values.map(value=><option key={value}>{value}</option>)}</select>:
            <input type={variable.kind==='number'?'number':'text'} value={variable.initial} onChange={event=>edit(next=>{const row=next.systemPlan.variables[index];if(row.kind==='number')row.initial=Number(event.target.value);else if(row.kind==='string')row.initial=event.target.value})}/>)}} /></label>
          {variable.kind==='number'&&<><label><SfProjectMessage id="/source_507ae4fb1490d47722f80814" params={{p0: (<input type="number" value={variable.minimum} onChange={event=>edit(next=>{const row=next.systemPlan.variables[index];if(row.kind==='number')row.minimum=Number(event.target.value)})}/>)}} /></label><label><SfProjectMessage id="/source_8574a680c6492bd4d6a9872f" params={{p0: (<input type="number" value={variable.maximum} onChange={event=>edit(next=>{const row=next.systemPlan.variables[index];if(row.kind==='number')row.maximum=Number(event.target.value)})}/>)}} /></label></>}
        </div>)}
        {model.systemPlan.scenes.map((scene,index)=><label key={scene.key}><SfProjectMessage id="/source_2e4394ae94f08a2db8440057" params={{p0: (<input value={scene.title} onChange={event=>edit(next=>{next.systemPlan.scenes[index].title=event.target.value})}/>)}} /></label>)}
        <p><SfProjectMessage id="/source_ae16149bb49c2925338eb251" params={{p0: (model.systemPlan.knowledge.length), p1: (model.systemPlan.relationships.length), p2: (model.systemPlan.version===2?getSfHelperCopy().text("/source_98c01121bb99bedf1ca8bd7a",{p0:(`${(model.systemPlan.inventory.items.length)}`)}):getSfHelperCopy().text("/source_b152afb43ce2d2c994773a0f"))}} /></p>
        <p><SfProjectMessage id="/source_47e099e3b7584b295e9b708e" /></p>
      </fieldset></section>}
      {section==='stage'&&<section className="lf-paper"><h4><SfProjectMessage id="/source_0f86a77881f99bb199678607" /></h4><fieldset disabled={busy||jsonPending}>
        <label><SfProjectMessage id="/source_1064cd52d3d57d6f5b90009a" params={{p0: (<select value={model.presentation.aspectRatio} onChange={event=>edit(next=>{next.presentation.aspectRatio=event.target.value as '16:9'|'4:3'})}><option>16:9</option><option>4:3</option></select>)}} /></label>
        <div className="avg-actions"><button className="lf-action" disabled={!assets.some(asset=>asset.kind==='background')} onClick={()=>addCue('set-background')}><SfProjectMessage id="/source_f7fb3ca82fc089d2091975c7" /></button>
          <button className="lf-action" disabled={!assets.some(asset=>asset.kind.startsWith('character-'))||!model.systemPlan.characters.length} onClick={()=>addCue('show-actor')}><SfProjectMessage id="/source_efca3b17df116eec4b566478" /></button>
          <button className="lf-action" disabled={!assets.some(asset=>asset.kind==='cg')} onClick={()=>addCue('show-cg')}><SfProjectMessage id="/source_df2f2d1171af92c951fc97fb" /></button>
          <button className="lf-action" disabled={!assets.some(asset=>['bgm','ambience','sfx'].includes(asset.kind))} onClick={()=>addCue('play-audio')}><SfProjectMessage id="/source_3bdf191ec69a4893978509e4" /></button><button className="lf-action" onClick={()=>addCue('wait')}><SfProjectMessage id="/source_9ac9859408ef07b35e855a77" /></button></div>
        {model.presentation.stage.cues.map((cue,index)=><div className="avg-assembly-row" key={cue.cueKey}><strong>{CUE_NAMES[cue.type]??cue.type}</strong>
          <label><SfProjectMessage id="/source_df031d3e972692cc4503aecc" params={{p0: (<select value={cue.beatKey} onChange={event=>updateCue(index,{beatKey:event.target.value})}>{lines.map(line=><option key={line.lineKey} value={line.lineKey}>{line.text.slice(0,40)}</option>)}</select>)}} /></label>
          <label><SfProjectMessage id="/source_29e1983a952f213570f2247f" params={{p0: (<select value={cue.phase} onChange={event=>updateCue(index,{phase:event.target.value as AvgPresentationCue['phase']})}><option value="before"><SfProjectMessage id="/source_ddd0ab3a5e1a74cd3ddfc487" /></option><option value="during"><SfProjectMessage id="/source_3702cdb9f102426642718476" /></option><option value="after"><SfProjectMessage id="/source_a83826355427b1e6f1b572e0" /></option></select>)}} /></label>
          {cue.assetKey!==undefined&&<label><SfProjectMessage id="/source_076f2c266c4d695ad59a8512" params={{p0: (<select value={cue.assetKey??''} onChange={event=>updateCue(index,{assetKey:event.target.value||null})}><option value=""><SfProjectMessage id="/source_1ec8b306f4c83ad0f2be94bc" /></option>{assets.filter(asset=>cue.type==='set-background'?asset.kind==='background':cue.type==='show-actor'?asset.kind.startsWith('character-'):cue.type==='show-cg'?asset.kind==='cg':cue.type==='play-audio'?['bgm','ambience','sfx'].includes(asset.kind):true).map(asset=><option key={asset.assetKey} value={asset.assetKey}>{asset.name}</option>)}</select>)}} /></label>}
          {cue.type==='set-tone'&&<label><SfProjectMessage id="/source_38e920cd0149739b228e1cc3" params={{p0: (<input value={cue.tone??''} onChange={event=>updateCue(index,{tone:event.target.value})}/>)}} /></label>}
          {cue.type==='show-actor'&&<><label><SfProjectMessage id="/source_b9ca5405df47458c75eb3785" params={{p0: (<select value={cue.actorKey??''} onChange={event=>updateCue(index,{actorKey:event.target.value})}>{model.systemPlan.characters.map(character=><option key={character.key} value={character.key}>{character.displayName}</option>)}</select>)}} /></label><label><SfProjectMessage id="/source_e87b658320e5718adf0c3421" params={{p0: (<input type="number" step="0.05" value={cue.x??0.5} onChange={event=>updateCue(index,{x:Number(event.target.value)})}/>)}} /></label></>}
          <label><SfProjectMessage id="/source_43b3a0a9b5e9a6110d76b102" params={{p0: (<input type="number" min="0" max="60000" value={cue.durationMs} onChange={event=>updateCue(index,{durationMs:Number(event.target.value)})}/>)}} /></label>
          <button className="lf-action" onClick={()=>edit(next=>{next.presentation.stage.cues.splice(index,1)})}><SfProjectMessage id="/source_5ed6d871a8ca9e6cac6e0c26" /></button>
        </div>)}
        <h4><SfProjectMessage id="/source_414a0c6733a6e7bd9366b6cd" /></h4><p><SfProjectMessage id="/source_fc7cc2d56e9416be0a3a7fe9" /></p>
        <label><SfProjectMessage id="/source_671e366ce2b8bfc343d6a6f2" params={{p0: (<select value={currentScene?.key??''} onChange={event=>setSceneKey(event.target.value)}>{model.systemPlan.scenes.map(scene=><option key={scene.key} value={scene.key}>{scene.title}</option>)}</select>)}} /></label>
        <label><SfProjectMessage id="/source_4cdfaf06e5869976d5d713b0" params={{p0: (<select value={model.presentation.reading?.manualVoice??'wait'} onChange={event=>edit(next=>{if(next.presentation.reading)next.presentation.reading.manualVoice=event.target.value as 'wait'|'interrupt'})}><option value="wait"><SfProjectMessage id="/source_e94fb701b58d3b919aff409d" /></option><option value="interrupt"><SfProjectMessage id="/source_3ec17a34b85f25fb1f0e0083" /></option></select>)}} /></label>
        {script?.lines.map(line=>{const voice=model.presentation.reading?.voices.find(voice=>voice.lineKey===line.lineKey);return <div className="avg-assembly-row" key={line.lineKey}><span>{line.text}</span><label><SfProjectMessage id="/source_9561b63279c241bdaea0c33b" params={{p0: (<select value={voice?.assetKey??''} disabled={!accepted(`avg.content.scene-script.${script.sceneKey}`)} onChange={event=>{try{bindVoice(line.lineKey,event.target.value)}catch(cause){setError(preserveSfProjectMessage(cause, String(cause), "string"))}}}><option value=""><SfProjectMessage id="/source_f75038290e3836fe29de5531" /></option>{assets.filter(asset=>asset.kind==='voice').map(asset=><option key={asset.assetKey} value={asset.assetKey}>{asset.name}</option>)}</select>)}} /></label>{voice&&<button className="lf-action" onClick={()=>{try{bindVoice(line.lineKey,voice.assetKey)}catch(cause){setError(preserveSfProjectMessage(cause, String(cause), "string"))}}}><SfProjectMessage id="/source_40d84e5c1c59829ac917fe0e" /></button>}</div>})}
      </fieldset></section>}
      {(avgVisualPlanningExecutionReadyV4()||visualPlanning)&&<div hidden={section!=='media'}><Suspense fallback={<p><SfProjectMessage id="/source_f0f2c86ea91fb7bf6f9ec8e4" /></p>}><VisualPlanningPanel scope={scope} view={view} workspace={model} visible={section==='media'}
        disabled={busy||dirty||jsonPending||imagePending||voicePending||soundPending} activeBuild={activeBuild} sourcesReady={sourcesReady} declaration={declaration} generating={mediaRunning}
        onPending={setVisualPending} onAction={run} onReload={reload} onNotice={setNotice} onCancel={()=>mediaAbort.current?.abort()}
        onPrepare={async value=>{await prepareAvgAssemblyBriefV1({scope,locale:lang,expectedDraftRevision:view.draft.revision,visualPlanning:value});await reload();setNotice(new SfProjectCopyText2("/source_668e2dc06e88e80cd4025a6a", '专业视觉方案已准备，请到制作页核对并明确开始。'))}}
        onGenerate={()=>run(async()=>{if(!details?.production.id)throw new SfProjectCopyError("/source_1b7a241c4888566115d4d60e", '请先核对方案并明确开始');const controller=new AbortController();mediaAbort.current=controller;setMediaRunning(true)
          try{const result=await runAvgAssemblyV1({scope,productionId:details.production.id,signal:controller.signal});await reload();setNotice(((sfFeedbackP0) => new SfProjectCopyText2("/source_bbe0d16239651e8ee61e5315", `专业视觉步骤已执行，当前状态：${sfFeedbackP0}。请查看方案或图片并逐项确认。`, {p0:sfFeedbackP0}))(captureSfFeedbackParameter(result.buildStatus)))}finally{mediaAbort.current=null;if(alive.current)setMediaRunning(false)}})}/></Suspense></div>}
      {(avgMediaProductionEnabledV2()||model.mediaBatch||mediaBatch)&&<div hidden={section!=='media'}><MediaProductionPanel scope={scope} view={view} workspace={model}
        disabled={busy||dirty||jsonPending||voicePending||visualPending||soundPending} canEdit={canEditMediaDomain&&!visualPlanning} canImportReference={canEditMediaDomain} canPrepareProcessing={canEditMediaDomain} canAdopt={canAdopt} sourcesReady={sourcesReady} declaration={declaration} generating={mediaRunning} visible={section==='media'}
        onPending={setImagePending} onAction={run} onReload={reload} onClear={async()=>{await clearAvgVisualBatchDraftV1({scope,expectedDraftRevision:view.draft.revision});await reload();setNotice(new SfProjectCopyText2("/source_d39b62c595c94e1c8285deac", '未使用的生成批次已移除，参考图与制作记录仍保留。'))}} onNotice={setNotice} onCancel={()=>mediaAbort.current?.abort()}
        onSave={async requirements=>{
          await saveAvgVisualBatchDraftV1({scope,expectedDraftRevision:view.draft.revision,batchKey:model.mediaBatch?.batchKey??`batch.${crypto.randomUUID()}`,
            revision:(model.mediaBatch?.revision??0)+1,requirements,visualReviewPolicy:'author-visual-v1'})
          await reload();setNotice(new SfProjectCopyText2("/source_69e16f3995022bb7879641a1", '图片需求和准确来源已保存，请到制作页核对方案后明确开始。'))
        }} onGenerate={()=>run(async()=>{
          if(!details?.production.id)throw new SfProjectCopyError("/source_1b7a241c4888566115d4d60e", '请先核对方案并明确开始')
          const controller=new AbortController();mediaAbort.current=controller;setMediaRunning(true)
          try{const result=await runAvgAssemblyV1({scope,productionId:details.production.id,signal:controller.signal});await reload();setNotice(result.buildStatus==='building' ? new SfProjectCopyText2("/source_a6e883e0573db22e370cd2d2", '本批媒资步骤已执行，请逐项查看图片或审听配音并确认。') : ((sfFeedbackP02) => new SfProjectCopyText2("/source_f995359116ca1e62b3193985", `当前媒资生产状态：${sfFeedbackP02}`, {p0:sfFeedbackP02}))(captureSfFeedbackParameter(result.buildStatus)))}
          finally{mediaAbort.current=null;if(alive.current)setMediaRunning(false)}
        })}/></div>}
      {avgMediaProductionEnabledV2()&&!visualPlanning&&<div hidden={section!=='media'}><VoiceProductionPanel scope={scope} view={view} workspace={model}
        visible={section==='media'} disabled={busy||dirty||jsonPending||imagePending||visualPending||soundPending} canEdit={canEditMediaDomain} canAdopt={canAdopt}
        sourcesReady={sourcesReady} declaration={declaration} generating={mediaRunning} onPending={setVoicePending} onAction={run} onReload={reload}
        onNotice={setNotice} onCancel={()=>mediaAbort.current?.abort()} onGenerate={()=>run(async()=>{
          if(!details?.production.id)throw new SfProjectCopyError("/source_1b7a241c4888566115d4d60e", '请先核对方案并明确开始')
          const controller=new AbortController();mediaAbort.current=controller;setMediaRunning(true)
          try{const result=await runAvgAssemblyV1({scope,productionId:details.production.id,signal:controller.signal});await reload();setNotice(((sfFeedbackP03) => new SfProjectCopyText2("/source_f995359116ca1e62b3193985", `当前媒资生产状态：${sfFeedbackP03}`, {p0:sfFeedbackP03}))(captureSfFeedbackParameter(result.buildStatus)))}
          finally{mediaAbort.current=null;if(alive.current)setMediaRunning(false)}
        })}/></div>}
      {(avgSoundPreparationEnabledV1()||model.soundProduction||soundPlanning)&&<div hidden={section!=='media'}><Suspense fallback={<p><SfProjectMessage id="/source_6fbb21ad493ab1c04140c8c1" /></p>}><SoundRequirementsPanel
        key={`${scope.workId}:${view.draft.revision}`} scope={scope} workspace={model} expectedDraftRevision={view.draft.revision}
        disabled={busy||dirty||jsonPending||imagePending||voicePending||visualPending||soundWorkPending||soundProcessingPending||soundLocalRepairPending}
        canEdit={!build||frozen||details?.production.status==='brief-ready'||['cancelled','failed','recovery-required'].includes(build.status)}
        onPending={setSoundDraftPending} onAction={run} onReload={reload} onNotice={setNotice}/></Suspense></div>}
      {model.soundProduction&&(model.soundProcessing||import.meta.env.VITE_STORYFORGE_AVG_AUDIO_PROCESSING==='1')&&<div hidden={section!=='media'}><Suspense fallback={<p><SfProjectMessage id="/source_686f60329442c2dbdcef3596" /></p>}><SoundProcessingDraftPanel
        key={`${scope.workId}:${view.draft.revision}`} scope={scope} workspace={model} expectedDraftRevision={view.draft.revision}
        disabled={busy||dirty||jsonPending||imagePending||voicePending||visualPending||soundDraftPending||soundWorkPending||soundLocalRepairPending}
        canEdit={!build||frozen||details?.production.status==='brief-ready'||['cancelled','failed','recovery-required'].includes(build.status)}
        onPending={setSoundProcessingPending} onAction={run} onReload={reload} onNotice={setNotice}/></Suspense></div>}
      {soundPlanning&&(model.soundProduction||model.soundLocalRepair)&&frozen&&build?.id&&<div hidden={section!=='media'}><p><SfProjectMessage id="/source_71f84d7a10cc9e4f53bf4c8a" /></p>
        <button className="lf-action" disabled={busy||dirty||mediaPending||mediaRunning||!avgSoundProductionExecutionReadyV1()} onClick={()=>void run(async()=>{
          await keepAvgGeneratedSoundStageDraftV1({scope,productionId:details!.production.id!,expectedDraftRevision:view.draft.revision,expectedBuildId:build.id!})
          await reload();setNotice(new SfProjectCopyText2("/source_4cc38a6e75003fa3e6336e5b", '已保留原声音与播放用途；新版本仍需独立确认演出和验收。'))
        })}><SfProjectMessage id="/source_78e38794f35762cd0ea6b622" /></button></div>}
      {(model.soundLocalRepair||soundLocalRepairEnabled)&&<div hidden={section!=='media'}><Suspense fallback={<p><SfProjectMessage id="/source_f7a5c59823739c8c2293b5b9" /></p>}><SoundLocalRepairPanel
        key={`${scope.workId}:${view.draft.revision}`} scope={scope} workspace={model} view={view} enabled={soundLocalRepairEnabled}
        disabled={busy||dirty||jsonPending||imagePending||voicePending||visualPending||soundDraftPending||soundProcessingPending||soundWorkPending||mediaRunning}
        canEdit={canEditMediaDomain} onPending={setSoundLocalRepairPending} onAction={run} onReload={reload} onNotice={setNotice}/></Suspense></div>}
      {soundPlanning&&<div hidden={section!=='media'}><Suspense fallback={<p><SfProjectMessage id="/source_9111e01338f53a3bcc7c258c" /></p>}><SoundProductionPanel scope={scope} view={view}
        disabled={busy||dirty||jsonPending||imagePending||voicePending||visualPending||soundDraftPending||soundProcessingPending||soundLocalRepairPending} canAdopt={canAdopt} sourcesReady={sourcesReady}
        declaration={declaration} visible={section==='media'} generating={mediaRunning} onPending={setSoundWorkPending} onAction={run} onReload={reload} onNotice={setNotice}
        onCancel={()=>mediaAbort.current?.abort()} onGenerate={()=>run(async()=>{
          if(!details?.production.id)throw new SfProjectCopyError("/source_db6b2c0a0b7b7259ab9681b5", '请先核对声音方案并明确开始')
          const controller=new AbortController();mediaAbort.current=controller;setMediaRunning(true)
          try{const result=await runAvgAssemblyV1({scope,productionId:details.production.id,signal:controller.signal});await reload();setNotice(((sfFeedbackP04) => new SfProjectCopyText2("/source_ab2155f81eacd35b7aa9b2ea", `声音步骤已执行，当前状态：${sfFeedbackP04}。请分别确认方案、观察和声音选择。`, {p0:sfFeedbackP04}))(captureSfFeedbackParameter(result.buildStatus)))}
          finally{mediaAbort.current=null;if(alive.current)setMediaRunning(false)}
        })}/></Suspense></div>}
      {section==='media'&&<section className="lf-paper"><h4><SfProjectMessage id="/source_7064e7f50bd29b11883b102d" /></h4><p><SfProjectMessage id="/source_9eeea809452d3e807315a5a2" /></p>
        <fieldset disabled={busy||jsonPending||mediaPending||!canEditMediaDomain} className="avg-form"><label><SfProjectMessage id="/source_a67b29384fb3656522f51170" params={{p0: (<input type="file" accept="image/png,image/jpeg,image/webp,audio/mpeg,audio/wav,audio/ogg,audio/mp4" onChange={event=>{const next=event.target.files?.[0]??null;setFile(next);if(next&&!mediaName)setMediaName(next.name)}}/>)}} /></label>
          <label><SfProjectMessage id="/source_ac8f7be109c84f4d8859994e" params={{p0: (<input value={mediaName} onChange={event=>setMediaName(event.target.value)}/>)}} /></label><label><SfProjectMessage id="/source_3cd0485a9a5f0c4e821a63ed" params={{p0: (<select value={mediaKind} onChange={event=>{const kind=event.target.value as ProductMediaKind;if(kind!==mediaKind){setMediaKind(kind);setReplaceAssetKey('');setItemTarget('')}}}>{PRODUCT_MEDIA_KINDS.map(kind=><option key={kind} value={kind}>{MEDIA_NAMES[kind]}</option>)}</select>)}} /></label>
          <label><SfProjectMessage id="/source_403767bd0a9414943dad4434" params={{p0: (<select value={replaceAssetKey} onChange={event=>setReplaceAssetKey(event.target.value)}><option value=""><SfProjectMessage id="/source_0984d4e38f67ebe0acd6f4b1" /></option>{assets.filter(asset=>asset.kind===mediaKind).map(asset=><option key={asset.assetKey} value={asset.assetKey}>{asset.name}</option>)}</select>)}} /></label>
          <p><SfProjectMessage id="/source_affc33180ecd1d18db49f741" /></p>
          <label><SfProjectMessage id="/source_cb4610851f024562897e4bba" params={{p0: (<input value={license} onChange={event=>setLicense(event.target.value)}/>)}} /></label><label><SfProjectMessage id="/source_bdc7056d9c96ca1fc7efba2e" params={{p0: (<input value={alt} onChange={event=>setAlt(event.target.value)}/>)}} /></label>
          <label><SfProjectMessage id="/source_8beb4af27756b44b028c6748" params={{p0: (<select value={character} onChange={event=>setCharacter(event.target.value)}><option value=""><SfProjectMessage id="/source_600fb9593ca8917a5d9f2ec0" /></option>{model.systemPlan.characters.map(character=><option key={character.key} value={character.key}>{character.displayName}</option>)}</select>)}} /></label>
          <label><SfProjectMessage id="/source_9ea28b07d64a43ab5db8e6ca" params={{p0: (<input type="checkbox" checked={autoConfigure} onChange={event=>setAutoConfigure(event.target.checked)}/>)}} /></label>
          {model.systemPlan.version===2&&['ui','cg'].includes(mediaKind)&&<label><SfProjectMessage id="/source_56eaf2b5e790e219b453c850" params={{p0: (<select value={itemTarget} onChange={event=>setItemTarget(event.target.value)}><option value=""><SfProjectMessage id="/source_7690a5e9bf9d186d35b92faf" /></option>{model.systemPlan.inventory.items.map(item=><option key={item.key} value={item.key}>{item.name} · {mediaKind==='ui'?<SfProjectMessage3 id="/source_8e33c86adf3b57726413392b" />:<SfProjectMessage2 id="/source_5c967e6033ff72b8d1994cc3" />}</option>)}</select>)}} /></label>}
          <button className="lf-action" disabled={!file||!license.trim()} onClick={()=>void run(importFile)}><SfProjectMessage id="/source_14ce6da084f98946940bcd78" /></button>
        </fieldset>
        <h4><SfProjectMessage id="/source_458c0ca36f471fccf1f65e00" /></h4>{assets.length===0&&<p><SfProjectMessage id="/source_cda58e4741e7bcfe301ce9d8" /></p>}
        {assets.map(asset=><div className="avg-assembly-media-row" key={asset.assetKey}><button className="lf-action" onClick={()=>setSelectedAsset(asset)}>{asset.name} · {MEDIA_NAMES[asset.kind]}</button><span>{asset.license}</span><button className="lf-action" disabled={busy||mediaPending||!canEditMediaDomain||jsonPending} onClick={()=>{
          edit(next=>{
            next.presentation.stage.assets=next.presentation.stage.assets.filter(row=>row.assetKey!==asset.assetKey)
            if(next.presentation.inheritedImages)next.presentation.inheritedImages=next.presentation.inheritedImages.filter(row=>row.assetKey!==asset.assetKey)
            if(next.presentation.inheritedVoices)next.presentation.inheritedVoices=next.presentation.inheritedVoices.filter(row=>row.assetKey!==asset.assetKey)
            if(asset.kind==='voice'&&next.presentation.reading)next.presentation.reading.voices=next.presentation.reading.voices.filter(row=>row.assetKey!==asset.assetKey)
          })
          if(selectedAsset?.assetKey===asset.assetKey)setSelectedAsset(null)
        }}><SfProjectMessage id="/source_3519db22cdcf44d5b753f412" /></button></div>)}
        {selectedAsset&&<MediaPreview key={`${scope.workId}:${selectedAsset.assetKey}:${selectedAsset.blobContentHash}`} scope={scope} asset={selectedAsset} productionId={details?.production.id} generatedSource={selectedRaw?undefined:selectedInherited?.source} generatedVoiceSource={selectedInheritedVoice?.source} rawSound={selectedSoundRaw?{artifactKey:selectedSoundRaw.artifactKey,version:selectedSoundRaw.version,contentHash:selectedSoundRaw.contentHash}:undefined} raw={selectedRequirement&&selectedRaw?{requirementKey:selectedRequirement.requirementKey,version:selectedRaw.version,contentHash:selectedRaw.contentHash}:undefined}/>}
        {model.systemPlan.version===2&&<><h4><SfProjectMessage id="/source_8f27655f1cab896ac77aee42" /></h4><fieldset disabled={busy||jsonPending||mediaPending}>{model.systemPlan.inventory.items.flatMap((item,itemIndex)=>[item,...item.variants].map((variant,variantIndex)=><div className="avg-assembly-row" key={`${item.key}:${variantIndex}`}><strong>{variant.name}</strong>{(['iconAssetKey','detailAssetKey'] as const).map(field=><label key={field}>{field==='iconAssetKey'?<SfProjectMessage3 id="/source_8e33c86adf3b57726413392b" />:<SfProjectMessage2 id="/source_5c967e6033ff72b8d1994cc3" />}<select value={variant[field]??''} onChange={event=>edit(next=>{if(next.systemPlan.version!==2)return;const target=variantIndex===0?next.systemPlan.inventory.items[itemIndex]:next.systemPlan.inventory.items[itemIndex].variants[variantIndex-1];target[field]=event.target.value||null})}><option value=""><SfProjectMessage4 id="/source_030b6e817d46a1f57ec1c1aa" /></option>{assets.filter(asset=>field==='iconAssetKey'?asset.kind==='ui':['ui','cg'].includes(asset.kind)).map(asset=><option key={asset.assetKey} value={asset.assetKey}>{asset.name}</option>)}</select></label>)}</div>))}</fieldset></>}
        <details><summary><SfProjectMessage id="/source_10a9ecbff68b5bba2f5a2e4c" /></summary><p><SfProjectMessage id="/source_5c2ae8f1d246dc1b763dd19c" /></p>{view.media.items.map(({asset})=><div className="avg-assembly-media-row" key={asset.assetKey}><button className="lf-action" onClick={()=>setSelectedAsset(asset)}>{asset.name}</button><button className="lf-action" disabled={busy||mediaPending||!canEditMediaDomain||jsonPending||assets.some(row=>row.assetKey===asset.assetKey)} onClick={()=>edit(next=>next.presentation.stage.assets.push(asset))}><SfProjectMessage id="/source_007c93b22a216d53013d60a8" /></button></div>)}{view.media.nextCursor&&<button className="lf-action" disabled={busy} onClick={()=>void run(async()=>{const media=await listAvgDraftMediaV1(scope,view.media.nextCursor!);if(alive.current)setView({...view,media})})}><SfProjectMessage id="/source_cb2cf119fc82be84e4ac822e" /></button>}</details>
      </section>}
      {section==='production'&&<section className="lf-paper"><h4><SfProjectMessage id="/source_4465e07e8e8f9ec8657366fb" /></h4>
        <ol><li><SfProjectMessage id="/source_5d254e45731695c3d280930a" /></li><li><SfProjectMessage id="/source_3c81d4e9b7f219f36a2902fd" /></li><li><SfProjectMessage id="/source_c7f003d81a229e4f3b1e53ab" /></li></ol>
        <p><SfProjectMessage id="/source_4f05457f09f2d08709717c8f" params={{p0: (model.systemPlan.scenes.length), p1: (assets.length), p2: (visualPlanning?getSfHelperCopy().text("/source_d50e297490575171aa2c190f",{p0:(`${(visualPlanning.scope.templates.length)}`)}):soundPlanning?getSfHelperCopy().text("/source_bee7e9ffcb5d1f26d2fd498b",{p0:(`${(avgSoundProductionTemplates(soundPlanning).length)}`)}):model.mediaBatch||model.voiceProduction?getSfHelperCopy().text("/source_77bc3f3fe3aabe6ff08ade7c",{p0:(`${(model.mediaBatch?.requirements.length??0)}`),p1:(`${(model.voiceProduction?getSfHelperCopy().text("/source_2b62a2f2be4091982e829c2d"):'')}`)}):getSfHelperCopy().text("/source_3eeccaa598ef3598a27b664a"))}} /></p>
        <div className="avg-actions"><button className="lf-action" disabled={!!visualPlanning||!!(model.soundProduction||model.soundLocalRepair)&&!avgSoundProductionExecutionReadyV1()||!readyForStage||!view.draft.editorJson||!view.draft.worldReleaseId||activeBuild||mediaPending||!!model.voiceProduction&&!avgVoiceProductionEnabledV3()} onClick={()=>void run(async()=>{await prepareAvgAssemblyBriefV1({scope,locale:lang,expectedDraftRevision:view.draft.revision});await reload();setNotice(new SfProjectCopyText2("/source_ac275ad1f5fb2b57b9f5aa0a", '制作方案已准备，请核对后明确开始。'))})}>{frozen?<SfProjectMessage2 id="/source_fab93524861d6eedaf575d2b" />:<SfProjectMessage2 id="/source_135da5268f75bf62749c9531" />}</button>
          <button className="lf-action lf-action-primary" disabled={!visualStartReady||!soundStartReady||!readyForStage||details?.production.status!=='brief-ready'||!!model.voiceProduction&&!avgVoiceProductionEnabledV3()} onClick={()=>void run(async()=>{await startAvgAssemblyV1({scope,productionId:details!.production.id!,expectedBriefHash:details!.brief!.briefHash,locale:lang});await reload();setNotice(new SfProjectCopyText2("/source_ecb4fa1f28a3b73c7eb7b79b", '已明确开始，等待逐项作者确认。'))})}><SfProjectMessage id="/source_863023c5bf6372fe7384bbe4" /></button>
          {frozen&&<button className="lf-action" disabled={busy||jsonPending} onClick={()=>edit(next=>{next.basePreviewHash=build!.previewHash})}><SfProjectMessage id="/source_76ea5399f948576cf3921722" /></button>}
        </div>
        {(mediaBatch||visualPlanning||soundPlanning)&&<p><SfProjectMessage id="/source_d415556f90d426d4ad895179" /></p>}{details?.brief&&<details><summary><SfProjectMessage id="/source_cd37548f3d08ff63ac6c8923" /></summary><pre>{JSON.stringify(JSON.parse(details.brief.briefJson),null,2)}</pre></details>}
        {build&&!frozen&&visualPlanning&&<button className="lf-action" disabled={busy||jsonPending||!activeBuild} onClick={()=>void run(async()=>{await stopProductProductionV1({scope,production:details!.production});await reload();setNotice(new SfProjectCopyText2("/source_491b9c1ed18ad0301eab2aae", '本次专业视觉制作已停止，原始证据和账单保留，不会自动重发。'))})}><SfProjectMessage id="/source_3a89a0f349e2f347a6608b64" /></button>}
        {build&&!frozen&&!visualPlanning&&<div className="avg-actions"><button className="lf-action" disabled={busy||jsonPending} onClick={()=>void run(async()=>{
          if(dirty)await persist()
          const actual=await readAvgAssemblyWorkspaceV1(scope,details!.production.id!)
          await restartAvgAssemblyFromDraftV1({scope,productionId:details!.production.id!,expectedBuildId:build.id!,expectedDraftRevision:actual.draft.revision})
          await reload();setNotice(new SfProjectCopyText2("/source_01d3a9879918fb679aa761c5", '旧组装与输入已保留，新方案等待明确开始和重新确认。'))
        })}><SfProjectMessage id="/source_48ec95366fec1501741bf76a" /></button>
          {!build.planRevision&&<button className="lf-action" disabled={busy||dirty||jsonPending} onClick={()=>void run(async()=>{await runAvgAssemblyV1({scope,productionId:details!.production.id!});await reload();setNotice(new SfProjectCopyText2("/source_70873558bf62471dc7820d66", '已恢复制作计划，等待作者确认。'))})}><SfProjectMessage id="/source_3321b3f6575ea1ea806e85b9" /></button>}
        </div>}
        {humanKeys.map(key=>{const current=accepted(key),pending=view.artifacts.find(row=>row.artifactKey===key&&row.status==='pending'),hash=pending?String(JSON.parse(pending.metadataJson).candidateHash):''
          const label=key==='avg.system.plan'?sfDisplayCopy.text('/source_e4bb74f83b57ec65278e6258'):key==='avg.author.stage'?sfDisplayCopy.text('/source_b60615ec1132a4b1db50884f'):sfDisplayCopy.text('/source_a50194baf4e92722f794724a', { p0: model.systemPlan.scenes.find(scene => key === `avg.content.scene-script.${scene.key}`)?.title ?? key })
          const upstreamReady=key==='avg.system.plan'?!sourceLocked:key==='avg.author.stage'?sourcesReady&&mediaConfigured:!sourceLocked&&!!accepted('avg.system.plan')
          return <article className="avg-assembly-candidate" aria-label={sfProjectCopy2.text("/source_b072a092ddc315e68a380fc2", {p0: (`${(label)}`)})} key={key}><h4>{label}</h4><p>{current?<SfProjectMessage2 id="/source_d9b4de78b0da9e073f1da1db" params={{p0: (`${(current.version)}`)}} />:<SfProjectMessage2 id="/source_3009a0eeac33960eaf21fe9c" />}{pending?<SfProjectMessage2 id="/source_8d1b170b0f5930df8b979d79" params={{p0: (`${(pending.version)}`)}} />:''}</p>
            <button className="lf-action" disabled={!readyForStage||!canAdopt||!upstreamReady} onClick={()=>void run(async()=>{await stageAvgWorkspaceInputV1({scope,productionId:details!.production.id!,expectedDraftRevision:view.draft.revision,artifactKey:key,declaration});await reload();setNotice(new SfProjectCopyText2("/source_d23992b526d4465095724371", '候选已保存，请查看准确内容后确认。'))})}><SfProjectMessage id="/source_02b788d75866ff4c185c44b3" params={{p0: (label)}} /></button>
            {pending&&<><details><summary><SfProjectMessage id="/source_cc9e6d39d10695f9c5e2acef" params={{p0: (pending.version)}} /></summary><pre>{JSON.stringify(JSON.parse(pending.payloadJson),null,2)}</pre></details><label><SfProjectMessage id="/source_f4af2f6178c097ee3d504913" params={{p0: (<input type="checkbox" checked={reviewed[hash]??false} disabled={!canAdopt||busy} onChange={event=>setReviewed({...reviewed,[hash]:event.target.checked})}/>)}} /></label><button className="lf-action" disabled={!readyForStage||!canAdopt||!reviewed[hash]} onClick={()=>void run(async()=>{await confirmAvgWorkspaceInputV1({scope,productionId:details!.production.id!,artifactKey:key,candidateVersion:pending.version,candidateHash:hash});await reload();setNotice(new SfProjectCopyText2("/source_7f19cff119133f3d23ad13f5", '该准确版本已确认采用。'))})}><SfProjectMessage id="/source_b7fb659004937f96d4b69ddc" params={{p0: (label)}} /></button></>}
          </article>})}
        <label><SfProjectMessage id="/source_2a660ba4f1606f96039e29a3" params={{p0: (<textarea value={declaration} disabled={busy} onChange={event=>setDeclaration(event.target.value)} maxLength={2000}/>)}} /></label>
        <div className="avg-actions"><button className="lf-action lf-action-primary" disabled={!readyForStage||!allAccepted||!build||!['authorized','building','integrating'].includes(build.status)} onClick={()=>void run(async()=>{const result=await runAvgAssemblyV1({scope,productionId:details!.production.id!});await reload();setNotice(result.buildStatus==='preview-ready' ? new SfProjectCopyText2("/source_4300f2ab48dcdde62c399deb", '新预览已冻结，可以开始试玩。') : ((sfFeedbackP05) => new SfProjectCopyText2("/source_cc993bd44e6a3c51cff9bbd0", `当前组装状态：${sfFeedbackP05}`, {p0:sfFeedbackP05}))(captureSfFeedbackParameter(result.buildStatus)))})}><SfProjectMessage id="/source_35f2e641b8921b23ea18f408" /></button>
          {soundProofRecoveryRequired&&<button className="lf-action" disabled={busy||dirty||jsonPending||mediaPending} onClick={()=>void run(async()=>{
            await recoverImportedProductProductionProofsV1({scope,productionId:details!.production.id!});await reload();setNotice(new SfProjectCopyText2("/source_4009ac117b1cfbda2bbe63dd", '导入声音完成记录已在当前作品复验；原音频和预览保持，没有调用模型或授予新的采用。'))
          })}><SfProjectMessage id="/source_21fdad93de3b62de099a4d22" /></button>}
          {visualProofRecoveryRequired&&<button className="lf-action" disabled={busy||dirty||jsonPending||mediaPending} onClick={()=>void run(async()=>{
            await recoverImportedProductProductionProofsV1({scope,productionId:details!.production.id!});await reload();setNotice(new SfProjectCopyText2("/source_13f2c087b4b942efaac2eb3a", '导入视觉完成记录已在当前作品复验；原图片、加工图和版本保持，没有调用模型或授予新的采用。'))
          })}><SfProjectMessage id="/source_538ea079135b6e042767301a" /></button>}
          <button className="lf-action" disabled={busy||jsonPending||!frozen||soundProofRecoveryRequired||visualProofRecoveryRequired} onClick={()=>void run(async()=>{if(dirty)await persist();const result=await startProductProductionPreviewV1({scope,productionId:details!.production.id!,expectedBuildId:build!.id,expectedPreviewHash:build!.previewHash});if(alive.current)onPreviewStarted(result.sessionId)})}><SfProjectMessage id="/source_612a66130220c6e5be23ca77" /></button>
          <button className="lf-action" disabled={busy} onClick={()=>void run(async()=>{downloadJSON(await exportProjectJSON(scope.projectId),'avg-workspace-backup.json')})}><SfProjectMessage id="/source_9c282c5440897ca30d4692c3" /></button>
        </div>
        {build&&<><p><SfProjectMessage id="/source_ff748ad2a5766e287a9c4a12" params={{p0: (build.buildNumber), p1: (build.status), p2: (build.previewHash?getSfHelperCopy().text("/source_cd52131a7770fe68ef621332",{p0:(`${(build.previewHash.slice(0,12))}`)}):'')}} /></p>{build.failureJson!=='{}'&&<pre role="status">{build.failureJson}</pre>}<details><summary><SfProjectMessage id="/source_a651babc5ea41d1aa296abb8" /></summary><p><SfProjectMessage id="/source_407432c8281a223c42408f54" params={{p0: (build.rootTerminalReceiptHash||getSfHelperCopy().text("/source_6b1bafb35cd779207d555953"))}} /></p><pre>{build.qualityReportJson}</pre></details></>}
        {frozen&&visualPlanning&&<p>{visualPrototype?<SfProjectMessage2 id="/source_c732348255cff9b7685ffdd6" />:<SfProjectMessage2 id="/source_ec807c874d9592788c5f7458" />}</p>}
        {visualPlanning?.version===5&&!avgVisualPlanningExecutionReadyV5()&&<p role="status"><SfProjectMessage id="/source_e43fb6de2687d385a4a59e53" /></p>}
        {visualProofRecoveryRequired&&<p role="status"><SfProjectMessage id="/source_cddd13ed21eaa04b65fb533d" /></p>}
        {frozen&&(!visualPlanning||visualPrototype)&&(!soundPlanning||soundPrototype)&&details?.production.id&&<PrototypeReleasePanel key={`${scope.workId}:${build!.id}:${build!.previewHash}`} scope={scope} productionId={details.production.id} build={build!} disabled={busy||dirty||jsonPending} writesEnabled={(!voiceBatch&&!inheritedVoice||avgVoiceProductionEnabledV3())&&!visualProofRecoveryRequired&&((!soundPlanning&&!inheritedSound)||avgSoundProductionExecutionReadyV1())&&(!visualPlanning||visualPrototype&&avgVisualPlanningExecutionReadyV5())} onChanged={reload} onStarted={onPreviewStarted} onBusyChange={value=>{busyRef.current=value;setBusy(value)}}/>}
      </section>}
      <section className="lf-paper"><details><summary><SfProjectMessage id="/source_ade72fb1f836411c7b3a47c0" /></summary><p><SfProjectMessage id="/source_2d4d40156cab9ba3cca48860" /></p>
        <textarea aria-label={sfProjectCopy.text("/source_ed5e8ca0dbc05364ab015912")} className="avg-assembly-json" spellCheck={false} disabled={busy||mediaPending} value={advanced} onChange={event=>{setAdvanced(event.target.value);setJsonPending(true)}}/>
        <div className="avg-actions"><button className="lf-action" disabled={busy||!jsonPending} onClick={()=>{try{const next=parseAvgAuthorWorkspaceV1(advanced);setModel(next);setDirty(true);setJsonPending(false);setError('')}catch(cause){setError(preserveSfProjectMessage(cause, String(cause), "string"))}}}><SfProjectMessage id="/source_45753d5b08edf87d1e05da47" /></button><button className="lf-action" disabled={busy||!jsonPending} onClick={()=>{setAdvanced(JSON.stringify(model,null,2));setJsonPending(false)}}><SfProjectMessage id="/source_440bcfa83e6d0ce45a7551b4" /></button></div>
      </details></section>
    </>}
  </section>
}
