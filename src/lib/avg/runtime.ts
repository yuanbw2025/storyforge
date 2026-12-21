import { appendIssue } from '../../i18n/validation-issues'
import { ProjectCopyText as IssueText } from '../../i18n/project-copy-value'
import { ProjectCopyText as SfProjectCopyText, captureProjectCopyParameter as sfCopyParameter, type ProjectCopyFragment as SfProjectCopyFragment } from "../../i18n/project-copy-value"
import { ProjectCopyError as SfProjectCopyError } from "../../i18n/project-copy-value"
import { parseAvgOnceAudioStateV1 } from './once-audio-runtime'
import type {
  AvgCueType,
  AvgPresentationContentV1,
  AvgPresentationCue,
  AvgStageState,
  AvgValidationReport,
  FrozenProductMediaAsset,
  ProductMediaKind,
  FrozenNarrativeBeat,
  AvgRuntimePresentationState,
  ProductRuntimeEvent,
} from '../types'
import { AVG_CUE_TYPES, AVG_STAGE_LAYERS } from '../types'
import { freezeProductMediaAsset } from '../product-production/media-contracts'

const STABLE_KEY = /^[a-zA-Z0-9._:-]+$/
const VISUAL_KINDS = new Set<ProductMediaKind>(['background', 'character-pose', 'character-expression', 'cg', 'ui'])
const AUDIO_KINDS = new Set<ProductMediaKind>(['bgm', 'ambience', 'sfx', 'voice'])
const SUPPORTED_MIME_PREFIXES: Partial<Record<ProductMediaKind, string[]>> = {
  background: ['image/'], 'character-pose': ['image/'], 'character-expression': ['image/'], cg: ['image/'], ui: ['image/'],
  bgm: ['audio/'], ambience: ['audio/'], sfx: ['audio/'], voice: ['audio/'],
}

function object(value: unknown, label: string | SfProjectCopyFragment): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw ((sfErrorP08) => new SfProjectCopyError("/source_3d4d4de3f7dfb0b4bf63b3fa", `[avg] ${sfErrorP08} 必须是对象`, {p0: sfErrorP08}))(sfCopyParameter(label))
  return value as Record<string, unknown>
}

function stableKey(value: unknown, label: string | SfProjectCopyFragment): string {
  const key = String(value ?? '').trim()
  if (!key || key.length > 200 || !STABLE_KEY.test(key)) throw ((sfErrorP07) => new SfProjectCopyError("/source_aff25907476db9cea960c80f", `[avg] ${sfErrorP07} 无效`, {p0: sfErrorP07}))(sfCopyParameter(label))
  return key
}

function optionalKey(value: unknown, label: string | SfProjectCopyFragment): string | null {
  return value == null || String(value).trim() === '' ? null : stableKey(value, label)
}

function numberIn(value: unknown, label: string | SfProjectCopyFragment, minimum: number, maximum: number): number {
  const parsed = Number(value)
  if (!Number.isFinite(parsed) || parsed < minimum || parsed > maximum) throw ((sfErrorP06) => new SfProjectCopyError("/source_aff25907476db9cea960c80f", `[avg] ${sfErrorP06} 无效`, {p0: sfErrorP06}))(sfCopyParameter(label))
  return parsed
}

function parseCue(value: unknown): AvgPresentationCue {
  const row = object(value, new SfProjectCopyText("/source_49776ed97313751b81739326",'Cue'))
  const type = String(row.type ?? '') as AvgCueType
  if (!AVG_CUE_TYPES.includes(type)) throw ((sfErrorP05) => new SfProjectCopyError("/source_5147a36b50813e8c5b4c1618", `[avg] Cue 类型无效:${sfErrorP05}`, {p0: sfErrorP05}))(`${(String(row.type ?? ''))}`)
  const phase = String(row.phase ?? '')
  if (!['before', 'during', 'after'].includes(phase)) throw new SfProjectCopyError("/source_b9d471f5a2fb40efe5895fbf", '[avg] Cue phase 无效')
  const layer = row.layer == null || String(row.layer).trim() === '' ? null : String(row.layer)
  if (layer != null && !AVG_STAGE_LAYERS.includes(layer as never)) throw new SfProjectCopyError("/source_05940dd6b824420112852c1a", '[avg] Cue layer 无效')
  const easing = String(row.easing ?? 'ease')
  if (!['linear', 'ease', 'ease-in', 'ease-out', 'ease-in-out'].includes(easing)) throw new SfProjectCopyError("/source_3f16900ffdb187781ff8cf59", '[avg] Cue easing 无效')
  const tone = row.tone == null ? null : String(row.tone).trim()
  const cue: AvgPresentationCue = {
    cueKey: stableKey(row.cueKey, 'cueKey'),
    beatKey: stableKey(row.beatKey, 'beatKey'),
    phase: phase as AvgPresentationCue['phase'],
    type,
    assetKey: optionalKey(row.assetKey, 'assetKey'),
    actorKey: optionalKey(row.actorKey, 'actorKey'),
    slot: optionalKey(row.slot, 'slot'),
    layer: layer as AvgPresentationCue['layer'],
    x: row.x == null ? null : numberIn(row.x, 'x', -4, 4),
    y: row.y == null ? null : numberIn(row.y, 'y', -4, 4),
    scale: row.scale == null ? null : numberIn(row.scale, 'scale', 0.05, 8),
    opacity: row.opacity == null ? null : numberIn(row.opacity, 'opacity', 0, 1),
    tone,
    durationMs: numberIn(row.durationMs ?? 0, 'durationMs', 0, 60_000),
    easing: easing as AvgPresentationCue['easing'],
    volume: row.volume == null ? null : numberIn(row.volume, 'volume', 0, 1),
    loop: Boolean(row.loop),
    snapshotKey: optionalKey(row.snapshotKey, 'snapshotKey'),
    order: numberIn(row.order ?? 0, 'order', 0, 1_000_000),
  }
  validateCueShape(cue)
  return cue
}

function validateCueShape(cue: AvgPresentationCue): void {
  const assetRequired = new Set<AvgCueType>(['set-background', 'set-overlay', 'show-actor', 'show-cg', 'play-audio'])
  if (assetRequired.has(cue.type) && !cue.assetKey) throw ((sfErrorP04, sfErrorP12) => new SfProjectCopyError("/source_f10101f241da3c2eade104ba", `[avg] ${sfErrorP04} 缺少 assetKey:${sfErrorP12}`, {p0: sfErrorP04, p1: sfErrorP12}))(`${(cue.type)}`, `${(cue.cueKey)}`)
  if (['show-actor', 'hide-actor', 'move-actor'].includes(cue.type) && !cue.actorKey) {
    throw ((sfErrorP03, sfErrorP1) => new SfProjectCopyError("/source_baadcb7ef1f3dbdc3036ffa3", `[avg] ${sfErrorP03} 缺少 actorKey:${sfErrorP1}`, {p0: sfErrorP03, p1: sfErrorP1}))(`${(cue.type)}`, `${(cue.cueKey)}`)
  }
  if (cue.type === 'restore-snapshot' && !cue.snapshotKey) throw ((sfErrorP02) => new SfProjectCopyError("/source_95016ed2b47ce8483d9584a3", `[avg] restore-snapshot 缺少 snapshotKey:${sfErrorP02}`, {p0: sfErrorP02}))(`${(cue.cueKey)}`)
}

export function parseAvgPresentationContent(value: string | unknown): AvgPresentationContentV1 {
  let raw: unknown = value
  if (typeof value === 'string') {
    try { raw = JSON.parse(value) } catch { throw new SfProjectCopyError("/source_10ae18a93ddbe22ac087be1f", '[avg] 演出内容不是合法 JSON') }
  }
  const parsed = object(raw, new SfProjectCopyText("/source_7d0c643c3c6a01010af780c1",'演出内容'))
  if (parsed.version !== 1 || !Array.isArray(parsed.cues)) throw new SfProjectCopyError("/source_5c5d96b9eaed8d6cbdf5259b", '[avg] 不支持的演出内容版本')
  return { version: 1, cues: parsed.cues.map(parseCue) }
}

export function validateAvgPresentation(input: {
  content: AvgPresentationContentV1
  beats: FrozenNarrativeBeat[]
  assets: FrozenProductMediaAsset[]
  allWorkAssets?: FrozenProductMediaAsset[]
}): AvgValidationReport {
  const errors: string[] = []
  const warnings: string[] = []
  const beatKeys = new Set(input.beats.map(beat => beat.beatKey))
  const assetByKey = new Map(input.assets.map(asset => [asset.assetKey, asset]))
  const cueKeys = new Set<string>()
  const missingAssetKeys = new Set<string>()
  const orphanCueKeys: string[] = []
  const longWaitCueKeys: string[] = []
  for (const cue of input.content.cues) {
    if (cueKeys.has(cue.cueKey)) appendIssue(errors, ((p0) => new IssueText("/source_31523046f040eb9b05961150", `[avg] cueKey 重复:${p0}`, { p0: p0 }))(String(cue.cueKey)))
    cueKeys.add(cue.cueKey)
    if (!beatKeys.has(cue.beatKey)) orphanCueKeys.push(cue.cueKey)
    if (cue.assetKey && !assetByKey.has(cue.assetKey)) missingAssetKeys.add(cue.assetKey)
    if (cue.type === 'wait' && cue.durationMs > 10_000) longWaitCueKeys.push(cue.cueKey)
    const asset = cue.assetKey ? assetByKey.get(cue.assetKey) : null
    if (asset && cue.type === 'set-background' && asset.kind !== 'background') appendIssue(errors, ((p0) => new IssueText("/source_d351884c2ce6355d6f8a92c0", `[avg] 背景 Cue 引用了错误类型:${p0}`, { p0: p0 }))(String(cue.cueKey)))
    if (asset && cue.type === 'set-overlay' && asset.kind !== 'ui') appendIssue(errors, ((p0) => new IssueText("/source_61a62d92cdc8587bb14842f1", `[avg] 覆盖层 Cue 引用了错误类型:${p0}`, { p0: p0 }))(String(cue.cueKey)))
    if (asset && cue.type === 'show-cg' && asset.kind !== 'cg') appendIssue(errors, ((p0) => new IssueText("/source_65b152a173778f0950ac157c", `[avg] CG Cue 引用了错误类型:${p0}`, { p0: p0 }))(String(cue.cueKey)))
    if (asset && cue.type === 'show-actor' && !['character-pose', 'character-expression'].includes(asset.kind)) appendIssue(errors, ((p0) => new IssueText("/source_9c989d4192632cd5212cbc63", `[avg] 角色 Cue 引用了错误类型:${p0}`, { p0: p0 }))(String(cue.cueKey)))
    if (asset && cue.type === 'play-audio' && !AUDIO_KINDS.has(asset.kind)) appendIssue(errors, ((p0) => new IssueText("/source_1e7713c72945d0e8b9bcd119", `[avg] 音频 Cue 引用了错误类型:${p0}`, { p0: p0 }))(String(cue.cueKey)))
  }
  const referenced = new Set(input.content.cues.flatMap(cue => cue.assetKey ? [cue.assetKey] : []))
  const orphanAssetKeys = (input.allWorkAssets ?? input.assets).map(asset => asset.assetKey).filter(key => !referenced.has(key)).sort()
  const unsupportedMimeAssetKeys = input.assets.filter(asset => !(SUPPORTED_MIME_PREFIXES[asset.kind] ?? [])
    .some(prefix => asset.mimeType.startsWith(prefix))).map(asset => asset.assetKey).sort()
  const missingAltTextAssetKeys = input.assets.filter(asset => VISUAL_KINDS.has(asset.kind) && !asset.altText.trim())
    .map(asset => asset.assetKey).sort()
  if (orphanCueKeys.length) appendIssue(errors, ((p0) => new IssueText("/source_f61f36ae52ba24445fe84a2c", `[avg] Cue 绑定不存在 Beat:${p0}`, { p0: p0 }))(String(orphanCueKeys.join(','))))
  if (missingAssetKeys.size) appendIssue(errors, ((p0) => new IssueText("/source_122dc22745f12c45b534cde0", `[avg] 缺失媒资:${p0}`, { p0: p0 }))(String([...missingAssetKeys].join(','))))
  if (unsupportedMimeAssetKeys.length) appendIssue(errors, ((p0) => new IssueText("/source_4f2b38685d173679f086495a", `[avg] 不支持的媒资格式:${p0}`, { p0: p0 }))(String(unsupportedMimeAssetKeys.join(','))))
  if (missingAltTextAssetKeys.length) appendIssue(errors, ((p0) => new IssueText("/source_f4c2d1a1f4c4e3079a51ae76", `[avg] 视觉媒资缺少替代文本:${p0}`, { p0: p0 }))(String(missingAltTextAssetKeys.join(','))))
  if (longWaitCueKeys.length) appendIssue(warnings, ((p0) => new IssueText("/source_ef5e38bfd1ec410edc87036a", `[avg] 等待超过 10 秒:${p0}`, { p0: p0 }))(String(longWaitCueKeys.join(','))))
  if (orphanAssetKeys.length) appendIssue(warnings, ((p0) => new IssueText("/source_f2c615e0823d370dffc9b6dc", `[avg] 未被引用的媒资:${p0}`, { p0: p0 }))(String(orphanAssetKeys.join(','))))
  return { valid: errors.length === 0, errors, warnings, missingAssetKeys: [...missingAssetKeys].sort(), orphanAssetKeys, orphanCueKeys: orphanCueKeys.sort(), unsupportedMimeAssetKeys, missingAltTextAssetKeys, longWaitCueKeys: longWaitCueKeys.sort() }
}

export const EMPTY_AVG_STAGE: AvgStageState = {
  backgroundAssetKey: null, cgAssetKey: null, actors: [], overlayAssetKey: null, tone: 'normal',
  camera: { x: 0, y: 0, scale: 1 }, activeAudio: [], mask: null, lastTransition: null,
}

function audioChannel(kind: ProductMediaKind): 'bgm' | 'ambience' | 'sfx' | 'voice' {
  if (!AUDIO_KINDS.has(kind)) throw ((sfErrorP0) => new SfProjectCopyError("/source_a5f88d7ee7e97b4ccc773678", `[avg] ${sfErrorP0} 不是音频类型`, {p0: sfErrorP0}))(`${(kind)}`)
  return kind as 'bgm' | 'ambience' | 'sfx' | 'voice'
}

export function applyAvgCue(stage: AvgStageState, cue: AvgPresentationCue, assets: FrozenProductMediaAsset[], snapshots: Record<string, AvgStageState>): AvgStageState {
  let next = structuredClone(stage)
  const asset = cue.assetKey ? assets.find(item => item.assetKey === cue.assetKey) : null
  if (cue.assetKey && !asset) return next
  switch (cue.type) {
    case 'set-background': next.backgroundAssetKey = cue.assetKey!; break
    case 'clear-background': next.backgroundAssetKey = null; break
    case 'set-overlay': next.overlayAssetKey = cue.assetKey!; break
    case 'clear-overlay': next.overlayAssetKey = null; break
    case 'show-cg': next.cgAssetKey = cue.assetKey!; break
    case 'clear-cg': next.cgAssetKey = null; break
    case 'show-actor': {
      const actor = {
        actorKey: cue.actorKey!, assetKey: cue.assetKey!, slot: cue.slot ?? 'center',
        layer: cue.layer === 'actor-back' ? 'actor-back' as const : 'actor-front' as const,
        x: cue.x ?? 0, y: cue.y ?? 0, scale: cue.scale ?? 1, opacity: cue.opacity ?? 1,
      }
      next.actors = [...next.actors.filter(item => item.actorKey !== actor.actorKey), actor]
      break
    }
    case 'hide-actor': next.actors = next.actors.filter(item => item.actorKey !== cue.actorKey); break
    case 'move-actor': next.actors = next.actors.map(item => item.actorKey === cue.actorKey ? {
      ...item, slot: cue.slot ?? item.slot, layer: cue.layer === 'actor-back' || cue.layer === 'actor-front' ? cue.layer : item.layer,
      x: cue.x ?? item.x, y: cue.y ?? item.y, scale: cue.scale ?? item.scale, opacity: cue.opacity ?? item.opacity,
    } : item); break
    case 'set-tone': next.tone = cue.tone || 'normal'; break
    case 'camera': next.camera = { x: cue.x ?? next.camera.x, y: cue.y ?? next.camera.y, scale: cue.scale ?? next.camera.scale }; break
    case 'mask': next.mask = cue.tone || null; break
    case 'transition': case 'shake': case 'flash': next.lastTransition = cue.type; break
    case 'play-audio': {
      const channel = audioChannel(asset!.kind)
      next.activeAudio = [...next.activeAudio.filter(item => item.channel !== channel), { channel, assetKey: asset!.assetKey, volume: cue.volume ?? 1, loop: Boolean(cue.loop) }]
      break
    }
    case 'stop-audio': {
      const channel = asset ? audioChannel(asset.kind) : (cue.tone as 'bgm' | 'ambience' | 'sfx' | 'voice' | null)
      next.activeAudio = channel ? next.activeAudio.filter(item => item.channel !== channel) : []
      break
    }
    case 'restore-snapshot': next = structuredClone(snapshots[cue.snapshotKey!] ?? next); break
    case 'wait': break
  }
  return next
}

export function createInitialAvgPresentationState(input: {
  contentHash: string
  assets: FrozenProductMediaAsset[]
  content: AvgPresentationContentV1
  entryNodeKey: string
}): AvgRuntimePresentationState {
  return {
    schema: 'storyforge.avg-presentation', version: 1, contentHash: input.contentHash,
    // RuntimePackage v2 media additionally carries blobContentHash for the
    // resolver. Session state intentionally stores only the canonical frozen
    // AVG metadata so serialization/parsing cannot change its shape.
    assets: input.assets.map(freezeProductMediaAsset), cues: structuredClone(input.content.cues), currentNodeKey: input.entryNodeKey,
    currentBeatKey: null, reachedBeatKeys: [], readBeatKeys: [], stage: structuredClone(EMPTY_AVG_STAGE),
    snapshots: {}, mediaFailures: [],
  }
}

export function parseAvgPresentationState(value: unknown): AvgRuntimePresentationState | null {
  if (value == null) return null
  const row = object(value, new SfProjectCopyText("/source_7656c60fc6f15dc0460d29d0",'演出状态'))
  if (row.schema !== 'storyforge.avg-presentation' || row.version !== 1 || typeof row.contentHash !== 'string'
    || !Array.isArray(row.assets) || !Array.isArray(row.cues) || !Array.isArray(row.readBeatKeys)
    || !Array.isArray(row.reachedBeatKeys) || !row.stage || typeof row.currentNodeKey !== 'string') {
    throw new SfProjectCopyError("/source_a88570f9685f01ca9c9b17bc", '[avg] 演出状态无效')
  }
  const assets = (row.assets as FrozenProductMediaAsset[]).map(freezeProductMediaAsset)
  const cues = (row.cues as unknown[]).map(parseCue)
  const stage = structuredClone(row.stage) as AvgStageState
  if (!stage || !Array.isArray(stage.actors) || !Array.isArray(stage.activeAudio)) throw new SfProjectCopyError("/source_c7cefbc2234d68557acc7bd8", '[avg] 舞台状态无效')
  const snapshots = object(row.snapshots ?? {}, new SfProjectCopyText("/source_0ab286df4ae943f1c3bb7b5f",'舞台快照')) as Record<string, AvgStageState>
  const failures = Array.isArray(row.mediaFailures) ? row.mediaFailures.map(item => {
    const entry = object(item, new SfProjectCopyText("/source_ea1cb0e965eba1791a3eea7d",'媒资失败记录'))
    return { assetKey: stableKey(entry.assetKey, 'assetKey'), reason: String(entry.reason ?? ''), eventSequence: numberIn(entry.eventSequence, 'eventSequence', 1, Number.MAX_SAFE_INTEGER) }
  }) : []
  return {
    schema: 'storyforge.avg-presentation', version: 1, contentHash: row.contentHash,
    assets, cues, currentNodeKey: stableKey(row.currentNodeKey, 'currentNodeKey'),
    currentBeatKey: optionalKey(row.currentBeatKey, 'currentBeatKey'),
    reachedBeatKeys: (row.reachedBeatKeys as unknown[]).map(item => stableKey(item, 'reachedBeatKey')),
    readBeatKeys: (row.readBeatKeys as unknown[]).map(item => stableKey(item, 'readBeatKey')),
    stage, snapshots: structuredClone(snapshots), mediaFailures: failures,
    ...(Object.prototype.hasOwnProperty.call(row, 'onceAudio') ? { onceAudio: parseAvgOnceAudioStateV1(row.onceAudio) } : {}),
  }
}

export function applyAvgPresentationEvent(current: AvgRuntimePresentationState | null, event: ProductRuntimeEvent, currentNodeKey: string | null, beats: FrozenNarrativeBeat[]): AvgRuntimePresentationState {
  if (!current) throw new SfProjectCopyError("/source_1b7cfb4fbfe54d50e842e30d", '[avg] 演出事件缺少冻结状态')
  const state = structuredClone(current)
  const payload = object(JSON.parse(event.payloadJson), new SfProjectCopyText("/source_8f94ff031a77e6cb63441505",'演出事件 payload'))
  if (event.type === 'presentation.media.failed') {
    const assetKey = stableKey(payload.assetKey, new SfProjectCopyText("/source_34d1de69fb6817eea15ea72b",'失败媒资 key'))
    if (!state.assets.some(asset => asset.assetKey === assetKey)) throw new SfProjectCopyError("/source_37a0f09c22730a02e47658df", '[avg] 失败媒资不在冻结发布中')
    state.mediaFailures.push({ assetKey, reason: String(payload.reason ?? '').trim() || '资源不可用', eventSequence: event.sequence })
    return state
  }
  if (event.type !== 'presentation.beat.reached') throw new SfProjectCopyError("/source_f87db2b321c3f3c538be0b89", '[avg] 未知演出事件')
  const beatKey = stableKey(payload.beatKey, 'beatKey')
  if (!currentNodeKey) throw new SfProjectCopyError("/source_77dedd966799e25ca3074b63", '[avg] 当前叙事节点不存在')
  const ordered = beats.filter(beat => beat.nodeKey === currentNodeKey).sort((a, b) => a.order - b.order || a.beatKey.localeCompare(b.beatKey))
  const priorIndex = state.currentNodeKey === currentNodeKey && state.currentBeatKey
    ? ordered.findIndex(beat => beat.beatKey === state.currentBeatKey)
    : -1
  const expected = ordered[priorIndex + 1]
  if (!expected || expected.beatKey !== beatKey) throw new SfProjectCopyError("/source_76b11cd8050a7bff5f3ccb7d", '[avg] Beat 必须按冻结顺序到达')
  let stage = state.currentNodeKey === currentNodeKey ? state.stage : structuredClone(state.stage)
  const cues = state.cues.filter(cue => cue.beatKey === beatKey)
    .sort((a, b) => ['before', 'during', 'after'].indexOf(a.phase) - ['before', 'during', 'after'].indexOf(b.phase) || a.order - b.order || a.cueKey.localeCompare(b.cueKey))
  for (const cue of cues) stage = applyAvgCue(stage, cue, state.assets, state.snapshots)
  state.currentNodeKey = currentNodeKey
  state.currentBeatKey = beatKey
  state.reachedBeatKeys = [...new Set([...state.reachedBeatKeys, beatKey])]
  state.readBeatKeys = [...new Set([...state.readBeatKeys, beatKey])]
  state.stage = stage
  state.snapshots[`beat:${beatKey}`] = structuredClone(stage)
  const snapshotKey = typeof payload.snapshotKey === 'string' && payload.snapshotKey.trim() ? payload.snapshotKey.trim() : null
  if (snapshotKey) state.snapshots[snapshotKey] = structuredClone(stage)
  return state
}
