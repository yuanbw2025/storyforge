import type { LangCode } from '../../i18n/catalog'
import { motionPackTextV1 } from '../../i18n/motion-pack'
import { MotionMessageErrorV1 } from '../../i18n/motion-diagnostics'
import JSZip from 'jszip'
import { db } from '../db/schema'
import { prepareAudioBlobV1, prepareMediaBlobV1 } from '../media/blob-store'
import { readMediaBlobObjectData } from '../product-production/media-blob-store'
import type { CreationReleaseAssetV1, MotionDramaReleaseManifestV1, WorkspaceScope } from '../types'
import { assertMotionDramaPromptPackManifest } from './prompt-pack-contracts'
import { motionReleaseSubjectKeys, readMotionDramaReleaseManifestV1 } from './release'

function requiredReferences(manifest: MotionDramaReleaseManifestV1) {
  const required = new Map<string, { contentHash: string; mimeType: string; role: CreationReleaseAssetV1['role'] }>()
  for (const pack of manifest.promptPacks) {
    assertMotionDramaPromptPackManifest(pack)
    for (const reference of pack.references) {
      if (reference.contentHash == null || reference.mimeType == null) {
        if (manifest.tier === 'reference-ready') throw new MotionMessageErrorV1('msg_e5b75f498f')
        continue
      }
      const expected = { contentHash: reference.contentHash, mimeType: reference.mimeType,
        role: reference.kind === 'subject' ? 'motion-subject-reference' as const : 'motion-shot-reference' as const }
      const prior = required.get(reference.stableKey)
      if (prior && (prior.contentHash !== expected.contentHash || prior.mimeType !== expected.mimeType || prior.role !== expected.role)) {
        throw new MotionMessageErrorV1('msg_a3d7393072', { p0: String(reference.stableKey) })
      }
      required.set(reference.stableKey, expected)
    }
  }
  return required
}

/** Export only the frozen release and its pinned bytes, never current draft assets. */
export async function exportMotionMaterialBundle(scopeInput: WorkspaceScope, releaseId: number, locale: LangCode='zh-CN'): Promise<Blob> {
  const scope = { ...scopeInput }
  const manifest = await readMotionDramaReleaseManifestV1(scope, releaseId)
  const required = requiredReferences(manifest)
  const zip = new JSZip()
  zip.file('manifest.json', JSON.stringify(manifest, null, 2))
  const assets = await db.creationReleaseAssets.where('releaseId').equals(releaseId).toArray()
  if (manifest.tier === 'prompt-only' && assets.length) throw new MotionMessageErrorV1('msg_01bc27586c')
  const selected = new Map<string, 'audio' | 'image'>()
  if (manifest.tier === 'reference-ready') {
    const used = motionReleaseSubjectKeys(manifest.shots, manifest.assets)
    for (const { stableKey, selectedVersionKey, kind } of manifest.assets) {
      if (typeof stableKey !== 'string' || !used.has(stableKey) || typeof selectedVersionKey !== 'string') continue
      if (selected.has(selectedVersionKey)) throw new MotionMessageErrorV1('msg_be28a173d4')
      selected.set(selectedVersionKey, kind === 'voice' || kind === 'sound' ? 'audio' : 'image')
    }
  }
  const pinned = new Set<string>()
  for (const asset of assets) {
    if (asset.projectId !== scope.projectId || asset.worldId !== scope.worldId || asset.workId !== scope.workId) throw new MotionMessageErrorV1('msg_b1de8ba30e')
    if (pinned.has(asset.assetKey)) throw new MotionMessageErrorV1('msg_50c23ee19e', { p0: String(asset.assetKey) })
    pinned.add(asset.assetKey)
  }
  if (manifest.tier === 'reference-ready') {
    for (const key of new Set([...required.keys(), ...selected.keys()])) {
      if (!pinned.has(key)) throw new MotionMessageErrorV1('msg_6ef8dd0425', { p0: String(key) })
    }
  }
  const index: Array<{key:string;file:string;hash:string}> = []
  for (const asset of assets) {
    const expected = required.get(asset.assetKey)
    let audio: boolean
    if (expected) {
      if (asset.role !== expected.role || asset.contentHash !== expected.contentHash) throw new MotionMessageErrorV1('msg_0cf8641773')
      audio = expected.mimeType.startsWith('audio/')
    } else {
      // Some historical packs omitted subjects that their publisher nevertheless pinned.
      const media = selected.get(asset.assetKey)
      if (!media || asset.role !== 'motion-subject-reference') throw new MotionMessageErrorV1('msg_513a463c45')
      audio = media === 'audio'
    }
    const blob = await db.mediaBlobObjects.get(asset.blobObjectId)
    if (!blob || blob.projectId !== scope.projectId || blob.worldId !== scope.worldId || blob.workId !== scope.workId || blob.contentHash !== asset.contentHash
      || (expected && blob.mimeType !== expected.mimeType)) throw new MotionMessageErrorV1('msg_f13c68b172')
    const data = await readMediaBlobObjectData({scope,blobObjectId:asset.blobObjectId,expected:{contentHash:asset.contentHash,byteSize:blob.byteSize,mimeType:blob.mimeType}})
    const prepared = audio ? await prepareAudioBlobV1(data) : await prepareMediaBlobV1(data)
    if (prepared.mimeType !== blob.mimeType || prepared.contentHash !== asset.contentHash) throw new MotionMessageErrorV1('msg_f213a56648')
    const extension: Record<string,string> = {'image/png':'png','image/jpeg':'jpg','image/webp':'webp','audio/wav':'wav','audio/mpeg':'mp3','audio/ogg':'ogg','audio/mp4':'m4a'}
    const file=`references/${asset.contentHash}.${extension[blob.mimeType]??'bin'}`
    zip.file(file,data);index.push({key:asset.assetKey,file,hash:asset.contentHash})
  }
  zip.file('references.json',JSON.stringify(index,null,2))
  for(const pack of manifest.promptPacks){
    const label=`EP${pack.episodeNumber}-${pack.provider}`
    zip.file(`${label}/pack.json`,JSON.stringify(pack,null,2))
    const shots=pack.shots as Array<{shotKey:string;providerPrompt:string}>
    zip.file(motionPackTextV1(locale,'msg_bd96f0329f',{p0:label}),shots.map(shot=>`${shot.shotKey}\n${shot.providerPrompt}`).join('\n\n'))
  }
  zip.file(motionPackTextV1(locale,'msg_891afcfa2d'),motionPackTextV1(locale,'msg_4f8b9d415c', {p0:String(manifest.tier==='prompt-only'?motionPackTextV1(locale,'msg_b7617172bc'):motionPackTextV1(locale,'msg_5171f27899'))}))
  return zip.generateAsync({type:'blob'})
}
