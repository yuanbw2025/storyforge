import { ProjectCopyError } from '../../i18n/project-copy-value'
import type { FrozenRuntimeMediaAssetV2 } from '../types'
import type { AvgAuthorWorkspaceV1 } from './author-workspace-contract'

function setAvgAuthorItemMedia(workspace: AvgAuthorWorkspaceV1, itemKey: string, field: 'iconAssetKey' | 'detailAssetKey', assetKey: string) {
  if (workspace.systemPlan.version !== 2) return
  const item = workspace.systemPlan.inventory.items.find(entry => entry.key === itemKey)
  if (item) for (const variant of [item, ...item.variants]) variant[field] = assetKey
}

function discardRetainedMediaSource(workspace: AvgAuthorWorkspaceV1, assetKey: string) {
  const presentation = workspace.presentation
  if (presentation.inheritedImages) presentation.inheritedImages = presentation.inheritedImages.filter(row => row.assetKey !== assetKey)
  if (presentation.inheritedVoices) presentation.inheritedVoices = presentation.inheritedVoices.filter(row => row.assetKey !== assetKey)
  if (presentation.inheritedSounds) presentation.inheritedSounds = presentation.inheritedSounds.filter(row => row.assetKey !== assetKey)
}

export function removeAvgAuthorWorkspaceMediaV1(workspace: AvgAuthorWorkspaceV1, asset: FrozenRuntimeMediaAssetV2) {
  const { stage, reading } = workspace.presentation
  stage.assets = stage.assets.filter(row => row.assetKey !== asset.assetKey)
  discardRetainedMediaSource(workspace, asset.assetKey)
  if (asset.kind === 'voice' && reading) reading.voices = reading.voices.filter(row => row.assetKey !== asset.assetKey)
}

type Placement = { kind: 'replace'; assetKey: string } | { kind: 'item'; itemKey: string }
  | { kind: 'stage'; cueKey: string; beatKey: string; characterKey: string }

export function addAvgAuthorWorkspaceMediaV1(workspace: AvgAuthorWorkspaceV1, asset: FrozenRuntimeMediaAssetV2, placement?: Placement) {
  const { stage, reading } = workspace.presentation
  if (placement?.kind === 'replace') {
    const prior = stage.assets.find(row => row.assetKey === placement.assetKey && row.kind === asset.kind)
    if (!prior) throw new ProjectCopyError('/source_68f4c80cae61d579b1079304', '请选择用途相同的已选素材')
    stage.assets = stage.assets.map(row => row.assetKey === prior.assetKey ? asset : row)
    discardRetainedMediaSource(workspace, prior.assetKey)
    for (const cue of stage.cues) if (cue.assetKey === prior.assetKey) cue.assetKey = asset.assetKey
    for (const voice of reading?.voices ?? []) if (voice.assetKey === prior.assetKey) voice.assetKey = asset.assetKey
    if (workspace.systemPlan.version === 2) for (const item of workspace.systemPlan.inventory.items) for (const variant of [item, ...item.variants]) {
      if (variant.iconAssetKey === prior.assetKey) variant.iconAssetKey = asset.assetKey
      if (variant.detailAssetKey === prior.assetKey) variant.detailAssetKey = asset.assetKey
    }
    return
  }
  stage.assets.push(asset)
  if (placement?.kind === 'item' && (asset.kind === 'ui' || asset.kind === 'cg')) {
    setAvgAuthorItemMedia(workspace, placement.itemKey, asset.kind === 'ui' ? 'iconAssetKey' : 'detailAssetKey', asset.assetKey)
  }
  if (placement?.kind !== 'stage') return
  const type = asset.kind === 'background' ? 'set-background' : asset.kind.startsWith('character-') ? 'show-actor'
    : asset.kind === 'cg' ? 'show-cg' : ['bgm', 'ambience', 'sfx'].includes(asset.kind) ? 'play-audio' : null
  if (type) stage.cues.push({ cueKey: placement.cueKey, beatKey: placement.beatKey, type, phase: 'before', durationMs: 0,
    easing: 'linear', order: stage.cues.length, assetKey: asset.assetKey,
    ...(type === 'show-actor' ? { actorKey: placement.characterKey, x: 0.65, y: 1, scale: 1, layer: 'actor-front' as const } : {}),
    ...(type === 'play-audio' ? { volume: 0.8, loop: asset.kind === 'bgm' || asset.kind === 'ambience' } : {}) })
}
