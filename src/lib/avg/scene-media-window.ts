import type { AnyProductRuntimePackage, AvgStageState } from '../types'
import type { AvgInventoryEntryV1 } from './inventory-runtime'
import { avgExecutableModule, avgRuntimeStage } from './executable-module'

/** Ephemeral read selection only. Current persisted/clock-projected stage assets
 * survive a scene change; future scenes, hidden items and unrelated history do
 * not become a preload requirement. Legacy packages keep their existing path. */
export function selectAvgSceneMediaWindowV1(input: {
  runtimePackage: AnyProductRuntimePackage
  sceneKey: string | null
  currentLineKey: string | null
  stage: AvgStageState | null
  images: boolean
  audio: boolean
  inventoryEntries: readonly Pick<AvgInventoryEntryV1,'iconAssetKey'|'detailAssetKey'>[]
  historyAssetKey: string | null
  preloadScene?: boolean
}): string[] | null {
  const module=avgExecutableModule(input.runtimePackage)
  if(!module&&input.preloadScene!==false)return null
  const assets=new Map((avgRuntimeStage(input.runtimePackage)?.assets??[]).map(asset=>[asset.assetKey,asset]))
  const selected=new Set<string>()
  const add=(key:string|null|undefined,retainMutedTransport=false)=>{
    if(!key)return
    const asset=assets.get(key)
    if(asset?.mimeType.startsWith('image/')&&!input.images)return
    // Mute changes gain, not Cue identity or a current transport's source.
    // Future non-voice sounds can stay unloaded; active channels and native
    // voice retain their bounded resources and real transport position.
    if(asset?.mimeType.startsWith('audio/')&&asset.kind!=='voice'&&!input.audio&&!retainMutedTransport)return
    selected.add(key)
  }
  // Actual currently playing voice and the requested replay take priority.
  add(module?.reading?.voices.find(voice=>voice.lineKey===input.currentLineKey)?.assetKey)
  add(input.historyAssetKey)
  for(const sound of input.stage?.activeAudio??[]){
    if(sound.channel!=='voice'||!module?.reading)add(sound.assetKey,true)
  }
  add(input.stage?.backgroundAssetKey);add(input.stage?.cgAssetKey);add(input.stage?.overlayAssetKey)
  for(const actor of input.stage?.actors??[])add(actor.assetKey)
  for(const entry of input.inventoryEntries){add(entry.iconAssetKey);add(entry.detailAssetKey)}
  if (!module || input.preloadScene === false) return [...selected]
  const lines=new Set(module.lines.filter(line=>line.sceneKey===input.sceneKey).map(line=>line.lineKey))
  // Prepare this scene's Cue changes and lines; snapshot restore is additionally
  // covered by the actual stage projection above when its clock reaches it.
  for(const cue of module.stage.cues){
    if(!lines.has(cue.beatKey))continue
    if(module.reading&&assets.get(cue.assetKey??'')?.kind==='voice')continue
    add(cue.assetKey)
  }
  for(const voice of module.reading?.voices??[])if(lines.has(voice.lineKey))add(voice.assetKey)
  return [...selected]
}
