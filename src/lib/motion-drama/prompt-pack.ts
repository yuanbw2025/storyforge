import type { LangCode } from '../../i18n/catalog'
import { motionPackTextV1 } from '../../i18n/motion-pack'
import { prepareMotionGenerationLocaleV1 } from '../../i18n/motion-generation'
import { MotionMessageErrorV1 } from '../../i18n/motion-diagnostics'
import { canonicalStringify, hashCanonicalValue } from '../agent/run/hash'
import { db } from '../db/schema'
import { readMediaBlobObjectData } from '../product-production/media-blob-store'
import { assertStoredRasterImageV1 } from '../media/blob-store'
import type {
  MotionDramaAssetSubjectV1,
  MotionDramaAssetVersionV1,
  MotionDramaPromptPackMaturityV1,
  MotionDramaPromptPackV1,
  MotionDramaPromptStageV1,
  MotionDramaProviderTargetV1,
  MotionDramaShotReferenceV1,
  MotionDramaShotV1,
  MotionDramaTargetSpecV1,
  WorkspaceScope,
} from '../types'
import { MOTION_DRAMA_PROMPT_STAGES_V1 } from '../types'
import { scopeTransactionTables, stampNewRecord } from '../workspace/scope'
import {
  assertMotionDramaPromptPackManifest,
  type MotionDramaContinuityHandoffV2,
  type MotionDramaPromptPackManifest,
  type MotionDramaPromptPackManifestV2,
  type MotionDramaPromptPackReferenceV1,
  type MotionDramaProviderInputV2,
} from './prompt-pack-contracts'
import { resolveMotionDramaPromptV1 } from './prompts'
import { requireMotionDramaRootsV1 } from './service'

export type { MotionDramaPromptPackManifest, MotionDramaPromptPackManifestV1, MotionDramaPromptPackManifestV2 } from './prompt-pack-contracts'

export const SEEDANCE_PROVIDER_PROFILE_IDS = ['seedance-2.5-2026-07', 'seedance-2.0-2026-02'] as const
export type SeedanceProviderProfileId = typeof SEEDANCE_PROVIDER_PROFILE_IDS[number]

function motionPackCompilerV1(locale:LangCode){
const SEEDANCE_PROFILES: Record<SeedanceProviderProfileId, MotionDramaPromptPackManifestV2['providerProfile']> = {
  'seedance-2.5-2026-07': {
    id: 'seedance-2.5-2026-07',
    label: motionPackTextV1(locale, 'msg_3c35beb02e'),
    verifiedAt: '2026-09-09',
    limits: { maxDurationSeconds: 30, maxImages: 30, maxVideos: 10, maxAudios: 10 },
    supportsTailContinuation: true,
    sourceUrl: 'https://seed.bytedance.com/en/blog/one-take-creation-flexible-referencing-introducing-seedance-2-5',
  },
  'seedance-2.0-2026-02': {
    id: 'seedance-2.0-2026-02',
    label: motionPackTextV1(locale, 'msg_39b1465314'),
    verifiedAt: '2026-09-09',
    limits: { maxDurationSeconds: 15, maxImages: 9, maxVideos: 3, maxAudios: 3 },
    supportsTailContinuation: true,
    sourceUrl: 'https://seed.bytedance.com/en/blog/seedance-2-0-official-launch',
  },
}

const PROVIDER_PROFILES: Record<Exclude<MotionDramaProviderTargetV1, 'seedance'>, MotionDramaPromptPackManifestV2['providerProfile']> = {
  runway: {
    id: 'runway-current-interface', label: motionPackTextV1(locale, 'msg_570b7d2755'), verifiedAt: '2026-09-09',
    limits: { maxDurationSeconds: null, maxImages: null, maxVideos: null, maxAudios: null }, supportsTailContinuation: true, sourceUrl: null,
  },
  ltx: {
    id: 'ltx-current-interface', label: 'LTX Elements + Storyboard', verifiedAt: '2026-09-09',
    limits: { maxDurationSeconds: null, maxImages: null, maxVideos: null, maxAudios: null }, supportsTailContinuation: true, sourceUrl: null,
  },
  generic: {
    id: 'provider-neutral-v1', label: motionPackTextV1(locale, 'msg_e96bbcbf9f'), verifiedAt: '2026-09-09',
    limits: { maxDurationSeconds: null, maxImages: null, maxVideos: null, maxAudios: null }, supportsTailContinuation: false, sourceUrl: null,
  },
}

function resolveProviderProfile(provider: MotionDramaProviderTargetV1, requested?: string): MotionDramaPromptPackManifestV2['providerProfile'] {
  if (provider !== 'seedance') return structuredClone(PROVIDER_PROFILES[provider])
  const id = requested ?? SEEDANCE_PROVIDER_PROFILE_IDS[0]
  if (!SEEDANCE_PROVIDER_PROFILE_IDS.includes(id as SeedanceProviderProfileId)) throw new MotionMessageErrorV1('msg_9007b4f204')
  return structuredClone(SEEDANCE_PROFILES[id as SeedanceProviderProfileId])
}

function stableKeyTail(stableKey: string): string {
  const segments = stableKey.split('.')
  return (segments[segments.length - 1] || stableKey).toLocaleLowerCase()
}

function voiceMatchesCharacter(voice: MotionDramaAssetSubjectV1, character: MotionDramaAssetSubjectV1): boolean {
  if (stableKeyTail(voice.stableKey) === stableKeyTail(character.stableKey)) return true
  const voiceLabel = voice.label.replace(/(?:角色)?(?:音色|声音|声线|配音)$/u, '').trim()
  const characterLabel = character.label.replace(/角色$/u, '').trim()
  return Boolean(voiceLabel && characterLabel && (voiceLabel === characterLabel || voiceLabel.includes(characterLabel)))
}

function inferredVoiceSubjectKeys(subjects: MotionDramaAssetSubjectV1[], shot: MotionDramaShotV1): string[] {
  if (!shot.dialogue.trim()) return []
  const voices = subjects.filter(subject => subject.kind === 'voice')
  const shotCharacters = subjects.filter(subject => subject.kind === 'character' && shot.subjectKeys.includes(subject.stableKey))
  const namedSpeakers = shotCharacters.filter(character => {
    const escaped = character.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
    return new RegExp(`(?:^|[\\n；;])\\s*${escaped}\\s*[：:]`, 'u').test(shot.dialogue)
  })
  const speakers = namedSpeakers.length ? namedSpeakers : shotCharacters.length === 1 ? shotCharacters : []
  return unique(speakers.flatMap(character => voices.filter(voice => voiceMatchesCharacter(voice, character)).map(voice => voice.stableKey)))
}

function shotSubjectKeys(subjects: MotionDramaAssetSubjectV1[], shot: MotionDramaShotV1): string[] {
  return unique([
    ...shot.subjectKeys,
    ...inferredVoiceSubjectKeys(subjects, shot),
    ...shot.soundPlan.flatMap(cue => cue.subjectKey ? [cue.subjectKey] : []),
  ])
}

function usedSubjects(subjects: MotionDramaAssetSubjectV1[], shots: MotionDramaShotV1[]): MotionDramaAssetSubjectV1[] {
  const used = new Set(shots.flatMap(shot => shotSubjectKeys(subjects, shot)))
  return subjects.filter(subject => used.has(subject.stableKey))
}

function selectedActualVersion(subject: MotionDramaAssetSubjectV1, versions: MotionDramaAssetVersionV1[]): MotionDramaAssetVersionV1 | null {
  return versions.find(version => version.stableKey === subject.selectedVersionKey && version.blobObjectId != null && version.origin !== 'prompt-only') ?? null
}

function allowed(rights: { commercialUse: string; redistribution: string } | null): boolean {
  return rights?.commercialUse === 'allowed' && rights.redistribution === 'allowed'
}

function inspectMotionDramaPackMaturityV1(input: { subjects: MotionDramaAssetSubjectV1[]; versions: MotionDramaAssetVersionV1[]; shots: MotionDramaShotV1[]; references: MotionDramaShotReferenceV1[] }): { maturity: MotionDramaPromptPackMaturityV1; missing: string[] } {
  const missing: string[] = []
  for (const subject of usedSubjects(input.subjects, input.shots)) {
    const version = selectedActualVersion(subject, input.versions)
    const mediaLabel = subject.kind === 'voice' || subject.kind === 'sound' ? motionPackTextV1(locale, 'msg_75df8644a5') : motionPackTextV1(locale, 'msg_e8a1ec9934')
    if (!version || !allowed(version.rights)) missing.push(motionPackTextV1(locale, 'msg_a6d5adeaee', { p0: String(subject.label), p1: String(mediaLabel) }))
  }
  for (const shot of input.shots) {
    if (shot.dialogue.trim() && !shotSubjectKeys(input.subjects, shot).some(key => input.subjects.some(subject => subject.stableKey === key && subject.kind === 'voice'))) {
      missing.push(motionPackTextV1(locale, 'msg_2677f1ae59', { p0: String(shot.shotNumber) }))
    }
    const start = input.references.find(reference => reference.shotKey === shot.stableKey && reference.role === 'start-frame' && reference.selected && reference.blobObjectId != null)
    if (!start || !allowed(start.rights)) missing.push(motionPackTextV1(locale, 'msg_453f4a1aa1', { p0: String(shot.shotNumber) }))
  }
  return { maturity: missing.length ? 'prompt-only' : 'reference-ready', missing }
}

function providerNotes(provider: MotionDramaProviderTargetV1, profile: MotionDramaPromptPackManifestV2['providerProfile']): string[] {
  if (provider === 'seedance') return [
    motionPackTextV1(locale, 'msg_3d35743f74'),
    motionPackTextV1(locale, 'msg_8c9ae441c6'),
    motionPackTextV1(locale, 'msg_c6812b764c'),
    motionPackTextV1(locale, 'msg_3786096589', { p0: String(profile.label), p1: String(profile.limits.maxImages), p2: String(profile.limits.maxVideos), p3: String(profile.limits.maxAudios), p4: String(profile.limits.maxDurationSeconds) }),
  ]
  if (provider === 'runway') return [
    motionPackTextV1(locale, 'msg_80940dc19e'),
    motionPackTextV1(locale, 'msg_f3043b9c43'),
  ]
  if (provider === 'ltx') return [
    motionPackTextV1(locale, 'msg_f735377186'),
    motionPackTextV1(locale, 'msg_047d0592db'),
  ]
  return [motionPackTextV1(locale, 'msg_450a700207')]
}

function referencePurpose(reference: MotionDramaPromptPackReferenceV1): string {
  const labels: Record<string, string> = {
    character: motionPackTextV1(locale, 'msg_190b31bd8a'), costume: motionPackTextV1(locale, 'msg_957b56d1b4'), location: motionPackTextV1(locale, 'msg_a8044c0625'),
    prop: motionPackTextV1(locale, 'msg_e6b15457fc'), style: motionPackTextV1(locale, 'msg_7f1d46860f'), voice: motionPackTextV1(locale, 'msg_5cedaf1e2e'), sound: motionPackTextV1(locale, 'msg_ca369078da'),
    'start-frame': motionPackTextV1(locale, 'msg_602ebec72e'), 'key-frame': motionPackTextV1(locale, 'msg_ef5a328401'), 'end-frame': motionPackTextV1(locale, 'msg_41cf9634ff'),
  }
  return labels[reference.role] ?? motionPackTextV1(locale, 'msg_f3bc6488f9', { p0: String(reference.role) })
}

function referenceMediaType(reference: MotionDramaPromptPackReferenceV1): 'image' | 'audio' {
  return reference.mimeType?.startsWith('audio/') || ['voice', 'sound'].includes(reference.role) ? 'audio' : 'image'
}

function providerInputs(provider: MotionDramaProviderTargetV1, aliases: string[], references: MotionDramaPromptPackReferenceV1[], rightsReadyAliases: ReadonlySet<string>, subjectLabels: ReadonlyMap<string, string>): MotionDramaProviderInputV2[] {
  let image = 0; let audio = 0
  return aliases.map((alias, index) => {
    const reference = references.find(row => row.alias === alias)!
    const mediaType = referenceMediaType(reference)
    const number = mediaType === 'image' ? ++image : ++audio
    const prefix = provider === 'seedance' ? mediaType === 'image' ? motionPackTextV1(locale, 'msg_d24c10d37d') : motionPackTextV1(locale, 'msg_296c632ec8') : mediaType === 'image' ? 'IMAGE_' : 'AUDIO_'
    return {
      // Official English examples use @Image 1; keep machine aliases stable across foreign UI languages.
      // https://seed.bytedance.com/en/blog/one-take-creation-flexible-referencing-introducing-seedance-2-5
      slot: provider==='seedance'&&locale!=='zh-CN' ? (mediaType==='image'?'Image ':'Audio ')+number : `${prefix}${number}`,
      uploadOrder: index + 1,
      referenceAlias: alias,
      mediaType,
      purpose: `${reference.subjectKey ? `${subjectLabels.get(reference.subjectKey) ?? reference.subjectKey}：` : ''}${referencePurpose(reference)}`,
      ready: reference.contentHash !== null && reference.mimeType !== null && rightsReadyAliases.has(alias),
    }
  })
}

function unique(values: Array<string | undefined>): string[] {
  return [...new Set(values.filter((value): value is string => Boolean(value)))]
}

function handoffStrategy(previous: MotionDramaShotV1 | null, current: MotionDramaShotV1): MotionDramaContinuityHandoffV2['strategy'] {
  if (!previous) return 'independent-start'
  const transition = `${previous.transitionOut} ${current.transitionIn}`.toLowerCase()
  if (/match|匹配|同形|同动作/.test(transition)) return 'match-cut'
  if (/continu|接续|动作接|尾帧|接着/.test(transition)) return 'tail-frame-chain'
  if (previous.sceneKey === current.sceneKey && !/hard|jump|smash|cutaway|dissolve|fade|硬切|跳切|闪回|叠化|淡/.test(transition)) return 'tail-frame-chain'
  return 'independent-cut'
}

function continuityHandoff(shots: MotionDramaShotV1[], index: number): MotionDramaContinuityHandoffV2 {
  const current = shots[index]; const previous = shots[index - 1] ?? null; const next = shots[index + 1] ?? null
  const strategy = handoffStrategy(previous, current)
  const lockedSubjectKeys = previous ? current.subjectKeys.filter(key => previous.subjectKeys.includes(key)) : [...current.subjectKeys]
  const transition = previous ? `${previous.transitionOut || motionPackTextV1(locale, 'msg_97cdcdb8a9')} → ${current.transitionIn || motionPackTextV1(locale, 'msg_97cdcdb8a9')}` : current.transitionIn || motionPackTextV1(locale, 'msg_f9eed7ffd8')
  const isChained = strategy === 'tail-frame-chain'
  return {
    strategy,
    previousShotKey: previous?.stableKey ?? null,
    nextShotKey: next?.stableKey ?? null,
    transition,
    previousEndState: previous?.lastFramePrompt ?? '',
    currentStartState: current.firstFramePrompt,
    lockedSubjectKeys,
    positionAndGazeLock: previous ? motionPackTextV1(locale, 'msg_1ff0d8b4d8', { p0: String(current.composition) }) : motionPackTextV1(locale, 'msg_422a6cbc5d', { p0: String(current.composition) }),
    motionHandoff: previous ? motionPackTextV1(locale, 'msg_40bb53bd5c', { p0: String(previous.visibleAction), p1: String(current.visibleAction) }) : motionPackTextV1(locale, 'msg_b39c46bf55', { p0: String(current.visibleAction) }),
    lightingAndPaletteLock: previous?.sceneKey === current.sceneKey ? motionPackTextV1(locale, 'msg_d2b162dee0', { p0: String(current.lighting) }) : motionPackTextV1(locale, 'msg_d0ea742743', { p0: String(current.lighting) }),
    allowedChanges: [motionPackTextV1(locale, 'msg_3e897d8192'), motionPackTextV1(locale, 'msg_b9d1af96bc')],
    operatorInstruction: isChained
      ? motionPackTextV1(locale, 'msg_8c9589830c')
      : strategy === 'match-cut'
        ? motionPackTextV1(locale, 'msg_f23fc3992e')
        : previous
          ? motionPackTextV1(locale, 'msg_a4fbd186f8')
          : motionPackTextV1(locale, 'msg_55a48ed5ae'),
  }
}

function isHeroShot(shot: MotionDramaShotV1): boolean {
  return /hook|climax|cliff|reveal|reversal|钩|高潮|反转|揭示|悬念/.test(shot.narrativeFunction.toLowerCase()) || ['extreme-close-up', 'insert'].includes(shot.shotSize)
}

function selectionChecks(shot: MotionDramaShotV1, continuity: MotionDramaContinuityHandoffV2): string[] {
  return [
    motionPackTextV1(locale, 'msg_1e96b089b5', { p0: String(shot.subjectKeys.length ? shot.subjectKeys.join('、') : motionPackTextV1(locale, 'msg_14a5e34a3b')) }),
    motionPackTextV1(locale, 'msg_73771c9aa1', { p0: String(shot.visibleAction) }),
    motionPackTextV1(locale, 'msg_d82d77bf4f', { p0: String(shot.cameraMovement), p1: String(shot.shotSize), p2: String(shot.cameraAngle) }),
    motionPackTextV1(locale, 'msg_b57bfc6f9e', { p0: String(shot.lastFramePrompt), p1: String(continuity.nextShotKey ? motionPackTextV1(locale, 'msg_96fe942448', { p0: String(continuity.nextShotKey) }) : motionPackTextV1(locale, 'msg_62e7580eb1')) }),
    motionPackTextV1(locale, 'msg_24ae35c231', { p0: String(shot.targetSeconds) }),
  ]
}

function retryPrompts(shot: MotionDramaShotV1, continuity: MotionDramaContinuityHandoffV2) {
  const subjects = shot.subjectKeys.join('、') || motionPackTextV1(locale, 'msg_7c771ffbeb')
  return {
    identityDrift: motionPackTextV1(locale, 'msg_2322822e0b', { p0: String(subjects) }),
    motionFailure: motionPackTextV1(locale, 'msg_403d180670', { p0: String(shot.visibleAction), p1: String(shot.cameraMovement) }),
    continuityFailure: motionPackTextV1(locale, 'msg_5a8ebf0ce7', { p0: String(continuity.positionAndGazeLock), p1: String(continuity.motionHandoff), p2: String(continuity.lightingAndPaletteLock) }),
  }
}

function seedancePrompt(shot: MotionDramaShotV1, inputs: MotionDramaProviderInputV2[], continuity: MotionDramaContinuityHandoffV2, aspectRatio: MotionDramaTargetSpecV1['aspectRatio']): string {
  const firstEnd = Number((shot.targetSeconds * 0.2).toFixed(1))
  const actionEnd = Number((shot.targetSeconds * 0.75).toFixed(1))
  const shotSize = ({ 'extreme-wide': motionPackTextV1(locale, 'msg_6c8fdaea6b'), wide: motionPackTextV1(locale, 'msg_813c670d5c'), full: motionPackTextV1(locale, 'msg_3daa593fc1'), medium: motionPackTextV1(locale, 'msg_9f5579e35c'), 'close-up': motionPackTextV1(locale, 'msg_4c5520c4cf'), 'extreme-close-up': motionPackTextV1(locale, 'msg_1ea74a0fc8'), insert: motionPackTextV1(locale, 'msg_ba46018732') } as const)[shot.shotSize]
  const refs = inputs.length ? [
    motionPackTextV1(locale, 'msg_fae5a2ced4'),
    ...inputs.map(input => `@${input.slot}：${input.purpose}${input.ready ? '' : motionPackTextV1(locale, 'msg_df9785aefe')}`),
  ] : [motionPackTextV1(locale, 'msg_5af2b331b7')]
  const sound = shot.soundPlan.map(cue => `${cue.timing} ${cue.kind}：${cue.cue}`).join('；')
  return [
    motionPackTextV1(locale, 'msg_a1ddd63cc6', { p0: String(shot.targetSeconds), p1: String(aspectRatio), p2: String(shotSize) }),
    ...refs,
    motionPackTextV1(locale, 'msg_28464bfec8'),
    `${continuity.strategy}；${continuity.positionAndGazeLock}`,
    `${continuity.motionHandoff} ${continuity.lightingAndPaletteLock}`,
    motionPackTextV1(locale, 'msg_7d85aff2c3'),
    motionPackTextV1(locale, 'msg_5ffdd3d87d', { p0: String(firstEnd.toFixed(1)), p1: String(shot.firstFramePrompt) }),
    motionPackTextV1(locale, 'msg_fed5109132', { p0: String(firstEnd.toFixed(1)), p1: String(actionEnd.toFixed(1)), p2: String(shot.videoPrompt), p3: String(shot.keyFramePrompt) }),
    motionPackTextV1(locale, 'msg_642c121ffd', { p0: String(actionEnd.toFixed(1)), p1: String(shot.targetSeconds.toFixed(1)), p2: String(shot.lastFramePrompt) }),
    shot.dialogue ? motionPackTextV1(locale, 'msg_340bde8fff', { p0: String(shot.dialogue) }) : '',
    shot.narration ? motionPackTextV1(locale, 'msg_19ac532412', { p0: String(shot.narration) }) : '',
    sound ? motionPackTextV1(locale, 'msg_c6d6affd61', { p0: String(sound) }) : '',
    motionPackTextV1(locale, 'msg_d0010b988b', { p0: String(shot.cameraMovement) }),
    motionPackTextV1(locale, 'msg_a117a37d60', { p0: String(shot.negativeVideoPrompt) }),
  ].filter(Boolean).join('\n')
}

function providerPrompt(provider: MotionDramaProviderTargetV1, shot: MotionDramaShotV1, inputs: MotionDramaProviderInputV2[], continuity: MotionDramaContinuityHandoffV2, aspectRatio: MotionDramaTargetSpecV1['aspectRatio']): string {
  if (provider === 'seedance') return seedancePrompt(shot, inputs, continuity, aspectRatio)
  const refs = inputs.length ? motionPackTextV1(locale, 'msg_03c8838348', { p0: String(inputs.map(input => `${input.slot}=${input.purpose}`).join('；')) }) : ''
  const sound = shot.soundPlan.map(cue => `${cue.timing} ${cue.kind}: ${cue.cue}`).join('；')
  if (provider === 'runway') return [refs, motionPackTextV1(locale, 'msg_597efccfdf', { p0: String(continuity.operatorInstruction) }), motionPackTextV1(locale, 'msg_08a83dcad9', { p0: String(shot.videoPrompt) }), motionPackTextV1(locale, 'msg_e8b38404c8', { p0: String(shot.cameraMovement), p1: String(shot.cameraAngle), p2: String(shot.shotSize) }), motionPackTextV1(locale, 'msg_a918854436', { p0: String(shot.lastFramePrompt) }), motionPackTextV1(locale, 'msg_bad4ae5d30', { p0: String(shot.negativeVideoPrompt) })].filter(Boolean).join('\n')
  if (provider === 'ltx') return [refs, motionPackTextV1(locale, 'msg_fff14011eb', { p0: String(shot.shotNumber), p1: String(shot.targetSeconds), p2: String(shot.shotSize) }), motionPackTextV1(locale, 'msg_cc735200ce', { p0: String(continuity.operatorInstruction) }), motionPackTextV1(locale, 'msg_93387af668', { p0: String(shot.imagePrompt) }), motionPackTextV1(locale, 'msg_4f7e48ce77', { p0: String(shot.videoPrompt) }), shot.dialogue ? motionPackTextV1(locale, 'msg_38c31716d7', { p0: String(shot.dialogue) }) : '', shot.narration ? motionPackTextV1(locale, 'msg_a558b013ed', { p0: String(shot.narration) }) : '', sound ? motionPackTextV1(locale, 'msg_9502308f9a', { p0: String(sound) }) : '', motionPackTextV1(locale, 'msg_2dbbb3e635', { p0: String(shot.negativeVideoPrompt) })].filter(Boolean).join('\n')
  return [refs, motionPackTextV1(locale, 'msg_597efccfdf', { p0: String(continuity.operatorInstruction) }), shot.videoPrompt, motionPackTextV1(locale, 'msg_b5199daf8a', { p0: String(shot.firstFramePrompt) }), motionPackTextV1(locale, 'msg_063dd1938d', { p0: String(shot.lastFramePrompt) }), sound ? motionPackTextV1(locale, 'msg_8873a549cd', { p0: String(sound) }) : '', motionPackTextV1(locale, 'msg_156d5e2357', { p0: String(shot.negativeVideoPrompt) })].filter(Boolean).join('\n')
}

function assertProviderBudget(provider: MotionDramaProviderTargetV1, profile: MotionDramaPromptPackManifestV2['providerProfile'], shot: MotionDramaShotV1, inputs: MotionDramaProviderInputV2[]) {
  const limits = profile.limits
  const images = inputs.filter(input => input.mediaType === 'image').length
  const audios = inputs.filter(input => input.mediaType === 'audio').length
  if (limits.maxDurationSeconds !== null && shot.targetSeconds > limits.maxDurationSeconds) throw new MotionMessageErrorV1('msg_5db9148f54', { p0: String(shot.shotNumber), p1: String(shot.targetSeconds), p2: String(provider), p3: String(limits.maxDurationSeconds) })
  if (limits.maxImages !== null && images > limits.maxImages) throw new MotionMessageErrorV1('msg_60b8be45d0', { p0: String(shot.shotNumber), p1: String(images), p2: String(provider), p3: String(limits.maxImages) })
  if (limits.maxAudios !== null && audios > limits.maxAudios) throw new MotionMessageErrorV1('msg_4b43c63d53', { p0: String(shot.shotNumber), p1: String(audios), p2: String(provider), p3: String(limits.maxAudios) })
}


return {resolveProviderProfile,stableKeyTail,voiceMatchesCharacter,inferredVoiceSubjectKeys,shotSubjectKeys,usedSubjects,selectedActualVersion,allowed,inspectMotionDramaPackMaturityV1,providerNotes,referencePurpose,referenceMediaType,providerInputs,unique,handoffStrategy,continuityHandoff,isHeroShot,selectionChecks,retryPrompts,seedancePrompt,providerPrompt,assertProviderBudget}
}
export function resolveMotionDramaProviderProfileV1(provider: MotionDramaProviderTargetV1, requested?: string, locale: LangCode = 'zh-CN') {
  return motionPackCompilerV1(locale).resolveProviderProfile(provider, requested)
}
export function inspectMotionDramaPackMaturityV1(input:Parameters<ReturnType<typeof motionPackCompilerV1>['inspectMotionDramaPackMaturityV1']>[0],locale:LangCode='zh-CN'){return motionPackCompilerV1(locale).inspectMotionDramaPackMaturityV1(input)}

export async function compileMotionDramaPromptPackV1(input: { locale?: LangCode; scope: WorkspaceScope; episodeNumber: number; provider: MotionDramaProviderTargetV1; providerProfileId?: string; expectedProductionRevision: number;
  recordPack?: (pack: MotionDramaPromptPackV1 & { id: number }) => Promise<void> }): Promise<MotionDramaPromptPackV1 & { id: number }> {
  const locale=input.locale??'zh-CN'
  const {inspectMotionDramaPackMaturityV1,usedSubjects,selectedActualVersion,allowed,resolveProviderProfile,unique,shotSubjectKeys,providerInputs,assertProviderBudget,continuityHandoff,isHeroShot,providerPrompt,selectionChecks,retryPrompts,providerNotes}=motionPackCompilerV1(locale)
  await prepareMotionGenerationLocaleV1(locale)
  const roots = await requireMotionDramaRootsV1(input.scope, true)
  if (roots.production.revision !== input.expectedProductionRevision) throw new MotionMessageErrorV1('msg_b6bff74eb6')
  const [subjects, versions, shots, references] = await Promise.all([
    db.motionDramaAssetSubjects.where('adaptationProjectId').equals(roots.adaptation.id).toArray(),
    db.motionDramaAssetVersions.where('adaptationProjectId').equals(roots.adaptation.id).toArray(),
    db.motionDramaShots.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber).sortBy('order'),
    db.motionDramaShotReferences.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.selected).toArray(),
  ])
  if (!shots.length || shots.some(shot => !shot.imagePrompt.trim() || !shot.videoPrompt.trim())) throw new MotionMessageErrorV1('msg_c78a2e200d')
  const maturity = inspectMotionDramaPackMaturityV1({ subjects, versions, shots, references })
  const refRows: MotionDramaPromptPackReferenceV1[] = []
  const aliasByStableKey = new Map<string, string>()
  const rightsReadyAliases = new Set<string>()
  for (const subject of usedSubjects(subjects, shots)) {
    const version = selectedActualVersion(subject, versions)
    const blob = version?.blobObjectId == null ? null : await db.mediaBlobObjects.get(version.blobObjectId)
    if (version && (!blob || blob.contentHash !== version.contentHash || blob.workId !== roots.scope.workId
      || (subject.kind === 'voice' || subject.kind === 'sound' ? !blob.mimeType.startsWith('audio/') : !blob.mimeType.startsWith('image/')))) {
      throw new MotionMessageErrorV1('msg_1b974cca76', { p0: String(subject.label) })
    }
    if (version && blob) {
      const data = await readMediaBlobObjectData({ scope: roots.scope, blobObjectId: blob.id!, expected: { contentHash: blob.contentHash, byteSize: blob.byteSize, mimeType: blob.mimeType } })
      if (blob.mimeType.startsWith('image/')) await assertStoredRasterImageV1(data, blob)
    }
    const alias = `subject_${refRows.length + 1}`
    aliasByStableKey.set(subject.stableKey, alias)
    if (version && allowed(version.rights)) rightsReadyAliases.add(alias)
    refRows.push({ alias, kind: 'subject', stableKey: version?.stableKey ?? subject.stableKey, role: subject.kind, subjectKey: subject.stableKey, contentHash: version?.contentHash ?? null, mimeType: blob?.mimeType ?? null })
  }
  for (const reference of references.filter(row => shots.some(shot => shot.stableKey === row.shotKey) && row.blobObjectId != null)) {
    const blob = await db.mediaBlobObjects.get(reference.blobObjectId!)
    if (!blob?.id || blob.workId !== roots.scope.workId || !blob.mimeType.startsWith('image/')) throw new MotionMessageErrorV1('msg_3b22a2cc4d')
    const data = await readMediaBlobObjectData({ scope: roots.scope, blobObjectId: blob.id, expected: { contentHash: blob.contentHash, byteSize: blob.byteSize, mimeType: blob.mimeType } })
    await assertStoredRasterImageV1(data, blob)
    const alias = `frame_${refRows.length + 1}`
    aliasByStableKey.set(reference.stableKey, alias)
    if (allowed(reference.rights)) rightsReadyAliases.add(alias)
    refRows.push({ alias, kind: 'frame', stableKey: reference.stableKey, role: reference.role, subjectKey: reference.subjectKey, contentHash: blob.contentHash, mimeType: blob.mimeType })
  }
  const startAliasByShot = new Map<string, string>()
  for (const shot of shots) {
    const start = references.find(reference => reference.shotKey === shot.stableKey && reference.role === 'start-frame' && reference.blobObjectId != null)
    if (start) startAliasByShot.set(shot.stableKey, aliasByStableKey.get(start.stableKey)!)
    else {
      const alias = `frame_${refRows.length + 1}`
      refRows.push({ alias, kind: 'frame', stableKey: `planned.${shot.stableKey}.start-frame`, role: 'start-frame', subjectKey: null, contentHash: null, mimeType: null })
      startAliasByShot.set(shot.stableKey, alias)
    }
  }
  const promptVersions = Object.fromEntries(await Promise.all(MOTION_DRAMA_PROMPT_STAGES_V1.map(async stage => [stage, (await resolveMotionDramaPromptV1(roots.scope, stage, input.episodeNumber,locale)).contentHash]))) as Record<MotionDramaPromptStageV1, string>
  const target = structuredClone(roots.adaptation.targetSpec as MotionDramaTargetSpecV1)
  const profile = resolveProviderProfile(input.provider, input.providerProfileId)
  const subjectLabels = new Map(subjects.map(subject => [subject.stableKey, subject.label]))
  const compiledShots: MotionDramaPromptPackManifestV2['shots'] = shots.map((shot, index) => {
    const shotReferences = references.filter(row => row.shotKey === shot.stableKey && row.role !== 'start-frame')
    const referenceAliases = unique([
      startAliasByShot.get(shot.stableKey),
      ...shotSubjectKeys(subjects, shot).map(key => aliasByStableKey.get(key)),
      ...shotReferences.map(row => aliasByStableKey.get(row.stableKey)),
    ])
    const inputs = providerInputs(input.provider, referenceAliases, refRows, rightsReadyAliases, subjectLabels)
    assertProviderBudget(input.provider, profile, shot, inputs)
    const continuity = continuityHandoff(shots, index)
    const candidateCount = isHeroShot(shot) ? 4 : 3
    const hasBoundVoice = !shot.dialogue.trim() || inputs.some(row => row.mediaType === 'audio' && refRows.find(reference => reference.alias === row.referenceAlias)?.role === 'voice')
    const directUseReady = input.provider === 'seedance' && inputs.length > 0 && inputs.every(row => row.ready) && hasBoundVoice
    return {
      shotKey: shot.stableKey,
      durationSeconds: shot.targetSeconds,
      imagePrompt: shot.imagePrompt,
      negativeImagePrompt: shot.negativeImagePrompt,
      firstFramePrompt: shot.firstFramePrompt,
      keyFramePrompt: shot.keyFramePrompt,
      lastFramePrompt: shot.lastFramePrompt,
      videoPrompt: shot.videoPrompt,
      negativeVideoPrompt: shot.negativeVideoPrompt,
      providerPrompt: providerPrompt(input.provider, shot, inputs, continuity, target.aspectRatio),
      referenceAliases,
      dialogue: shot.dialogue,
      narration: shot.narration,
      sound: shot.soundPlan.map(cue => `${cue.timing} ${cue.kind}: ${cue.cue}`),
      directUseReady,
      providerInputs: inputs,
      continuity,
      generation: {
        mode: inputs.some(row => row.ready && row.mediaType === 'image') ? inputs.some(row => row.ready && row.mediaType === 'audio') ? 'multimodal-reference' : 'image-to-video' : 'text-to-video',
        durationSeconds: shot.targetSeconds,
        aspectRatio: target.aspectRatio,
        candidateCount,
        selectionChecks: selectionChecks(shot, continuity),
      },
      retryPrompts: retryPrompts(shot, continuity),
    }
  })
  const createdAt = Date.now()
  const manifest: MotionDramaPromptPackManifestV2 = {
    schema: 'storyforge.motion-drama-prompt-pack',
    version: 2,
    provider: input.provider,
    episodeNumber: input.episodeNumber,
    maturity: maturity.maturity,
    directUseReady: compiledShots.every(shot => shot.directUseReady),
    target,
    providerProfile: profile,
    executionPlan: {
      generationUnit: 'one-shot-per-generation',
      assemblyOrder: shots.map(shot => shot.stableKey),
      defaultCandidateCount: 3,
      heroShotCandidateCount: 4,
      selectBeforeNextShot: true,
      operatorChecklist: [
        motionPackTextV1(locale, 'msg_68028b2c37'),
        motionPackTextV1(locale, 'msg_324a1edce5'),
        motionPackTextV1(locale, 'msg_eaee5f5e57'),
        motionPackTextV1(locale, 'msg_a8033523a3'),
        motionPackTextV1(locale, 'msg_a7a769e535'),
      ],
    },
    providerNotes: providerNotes(input.provider, profile),
    references: refRows,
    shots: compiledShots,
    createdAt,
  }
  assertMotionDramaPromptPackManifest(manifest)
  const manifestJson = canonicalStringify(manifest)
  const contentHash = await hashCanonicalValue(manifest)
  return db.transaction('rw', scopeTransactionTables(db.motionDramaPromptPacks, db.motionDramaProductions, ...(input.recordPack ? [db.snapshots] : [])), async () => {
    const production = await db.motionDramaProductions.get(roots.production.id)
    if (!production || production.revision !== input.expectedProductionRevision) throw new MotionMessageErrorV1('msg_cbd62b491d')
    const existing = await db.motionDramaPromptPacks.where('adaptationProjectId').equals(roots.adaptation.id).filter(row => row.episodeNumber === input.episodeNumber && row.provider === input.provider).toArray()
    const version = Math.max(0, ...existing.map(row => row.version)) + 1
    const row: MotionDramaPromptPackV1 = stampNewRecord(roots.scope, 'motionDramaPromptPacks', { projectId: roots.scope.projectId, workId: roots.scope.workId, adaptationProjectId: roots.adaptation.id, episodeNumber: input.episodeNumber, provider: input.provider, version, maturity: maturity.maturity, sourceManifestVersion: roots.adaptation.activeSourceManifestVersion, sourceRevision: production.revision, promptVersions, manifestJson, contentHash, createdAt }, { owner: 'work' })
    const id = await db.motionDramaPromptPacks.add(row) as number
    await db.motionDramaProductions.update(production.id!, { phase: 'review', revision: production.revision + 1, updatedAt: createdAt })
    const pack = { ...row, id }
    await input.recordPack?.(pack)
    return pack
  })
}

export function parseMotionDramaPromptPackManifestV1(row: MotionDramaPromptPackV1): MotionDramaPromptPackManifest {
  let value: MotionDramaPromptPackManifest
  try { value = JSON.parse(row.manifestJson) as MotionDramaPromptPackManifest } catch { throw new MotionMessageErrorV1('msg_1cf885049c') }
  assertMotionDramaPromptPackManifest(value)
  if (value.schema !== 'storyforge.motion-drama-prompt-pack' || ![1, 2].includes(value.version) || value.provider !== row.provider || value.episodeNumber !== row.episodeNumber || value.maturity !== row.maturity) throw new MotionMessageErrorV1('msg_5b67cbb1a5')
  return value
}

export async function verifyMotionDramaPromptPackV1(row: MotionDramaPromptPackV1): Promise<MotionDramaPromptPackManifest> {
  const manifest = parseMotionDramaPromptPackManifestV1(row)
  if (await hashCanonicalValue(manifest) !== row.contentHash) throw new MotionMessageErrorV1('msg_8a7449b4f6')
  return manifest
}

export function selectLatestMotionDramaPromptPacksV1(rows: readonly MotionDramaPromptPackV1[], episodeNumber: number) {
  const latest = new Map<MotionDramaProviderTargetV1, MotionDramaPromptPackV1>()
  for (const pack of rows) {
    if (pack.episodeNumber !== episodeNumber) continue
    const previous = latest.get(pack.provider)
    if (!previous || pack.version > previous.version) latest.set(pack.provider, pack)
  }
  return latest
}
