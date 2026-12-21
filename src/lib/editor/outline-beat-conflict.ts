import type { LangCode } from '../../i18n/catalog'
import { readPreparedProjectCopy } from '../../i18n/project-copy-value'
import type { DetailedOutline, EmotionBeatCard, ScenePace } from '../types'

export interface ConflictWarning {
  type: 'emotion' | 'structure' | 'location'
  severity: 'warning' | 'conflict'
  message: string
  detail?: string
}

const EMOTION_CONFLICT_MAP: Record<string, string[]> = {
  '紧张': ['平静', '温馨', '轻松'],
  '悲伤': ['欢乐', '轻松', '热血'],
  '愤怒': ['平静', '温馨', '悲伤'],
  '恐惧': ['平静', '欢乐', '热血'],
  '欢乐': ['悲伤', '恐惧', '愤怒'],
  '平静': ['紧张', '愤怒', '恐惧'],
  '温馨': ['悲伤', '愤怒', '恐惧'],
  '震撼': ['平静', '温馨'],
  '期待': ['悲伤', '恐惧'],
  '热血': ['悲伤', '恐惧', '平静'],
}

export function detectOutlineBeatConflicts(
  detailed: DetailedOutline | undefined,
  beatCard: EmotionBeatCard | undefined,
  locale: LangCode,
): ConflictWarning[] {
  if (!detailed?.scenes.length || !beatCard?.beats.length) return []
  const warnings: ConflictWarning[] = []
  const copy = readPreparedProjectCopy(locale)

  const scenesText = detailed.scenes.map(s => s.summary + ' ' + s.conflict).join(' ')
  const beatsText = beatCard.beats.map(b => b.emotionTone + ' ' + b.readerFeeling).join(' ')

  for (const [emotion, conflicts] of Object.entries(EMOTION_CONFLICT_MAP)) {
    const hasEmotion = beatsText.includes(emotion)
    const conflict = conflicts.find(c => scenesText.includes(c))
    if (hasEmotion && conflict) {
      warnings.push({
        type: 'emotion',
        severity: 'conflict',
        message: copy.text('/source_cdd0d991f6b483c545df24d4', { p0: conflict, p1: emotion }),
      })
    }
  }

  const sceneCount = detailed.scenes.length
  const beatCount = beatCard.beats.length
  if (sceneCount > 0 && beatCount > 0 && Math.abs(sceneCount - beatCount) >= 2) {
    warnings.push({
      type: 'structure',
      severity: 'warning',
      message: copy.text('/source_c1b0c6283c2f3ce37f1e2ac6', { p0: sceneCount, p1: beatCount }),
      detail: copy.text('/source_a5045b3b812b75105a343536'),
    })
  }

  const sceneLocations = new Set(detailed.scenes.filter(s => s.location).map(s => s.location))
  const beatLocations = new Set(beatCard.beats.filter(b => b.sceneGoal?.includes('地点') || b.sceneGoal?.includes('在')).map(b => b.sceneGoal))

  if (sceneLocations.size > 0 && beatLocations.size > 0) {
    const allLocations = [...sceneLocations]
    const beatsMentionOtherLoc = beatCard.beats.some(b =>
      b.sceneGoal && !allLocations.some(loc => b.sceneGoal?.includes(loc))
    )
    if (beatsMentionOtherLoc) {
      warnings.push({
        type: 'location',
        severity: 'warning',
        message: copy.text('/source_a3b24e6a8dcf6bf0077311db'),
      })
    }
  }

  return warnings
}

export function adaptOutlineToBeat(
  detailed: DetailedOutline,
  beatCard: EmotionBeatCard,
  locale: LangCode,
): DetailedOutline {
  const copy = readPreparedProjectCopy(locale)
  const newScenes = structuredClone(detailed.scenes)
  const beatCount = beatCard.beats.length
  const sceneCount = newScenes.length

  if (beatCount > sceneCount) {
    for (let i = sceneCount; i < beatCount; i++) {
      const beat = beatCard.beats[i]
      newScenes.push({
        sceneId: `scene-${Date.now()}-${i}`,
        title: beat.sceneGoal || copy.text('/source_0ec67b1e047f111202dd4f5a', { p0: i + 1 }),
        summary: beat.sceneGoal || copy.text('/source_5256d69908cdb3ab7f57efe4'),
        location: '',
        conflict: '',
        pace: beat.emotionTone.includes('紧张') || beat.emotionTone.includes('热血') || beat.emotionTone === copy.text('/source_df4bd567af49b5e475d933d8') ? 'fast' as ScenePace : 'medium',
        characterIds: [],
        estimatedWords: 1500,
        notes: '',
      })
    }
  } else if (beatCount < sceneCount) {
    newScenes.splice(beatCount)
  }

  newScenes.forEach((scene, idx) => {
    if (idx < beatCard.beats.length) {
      const beat = beatCard.beats[idx]
      if (beat.emotionTone) {
        if (beat.emotionTone.includes('紧张') || beat.emotionTone.includes('热血') || beat.emotionTone === copy.text('/source_df4bd567af49b5e475d933d8')) {
          scene.pace = 'fast' as ScenePace
        } else if (beat.emotionTone.includes('悲伤') || beat.emotionTone.includes('平静') || beat.emotionTone === copy.text('/source_1b6b6045743030debccd8ec0')) {
          scene.pace = 'slow' as ScenePace
        } else {
          scene.pace = 'medium' as ScenePace
        }
      }
    }
  })

  return { ...detailed, scenes: newScenes }
}

export function adaptBeatToOutline(
  beatCard: EmotionBeatCard,
  detailed: DetailedOutline,
  locale: LangCode,
): EmotionBeatCard {
  const copy = readPreparedProjectCopy(locale)
  const newBeats = structuredClone(beatCard.beats)
  const sceneCount = detailed.scenes.length
  const beatCount = newBeats.length

  if (sceneCount > beatCount) {
    for (let i = beatCount; i < sceneCount; i++) {
      const scene = detailed.scenes[i]
      let emotionTone = copy.text('/source_1b6b6045743030debccd8ec0')
      let readerFeeling = copy.text('/source_574ce385b86dddcc4d2d007d')

      if (scene.pace === 'fast') {
        emotionTone = copy.text('/source_df4bd567af49b5e475d933d8')
        readerFeeling = copy.text('/source_df4bd567af49b5e475d933d8')
      } else if (scene.pace === 'slow') {
        emotionTone = copy.text('/source_1b6b6045743030debccd8ec0')
        readerFeeling = copy.text('/source_82cee9739b2c84a9a3981d72')
      } else {
        emotionTone = copy.text('/source_068608ee2a87e6178d784e0a')
        readerFeeling = copy.text('/source_068608ee2a87e6178d784e0a')
      }

      newBeats.push({
        label: copy.text('/source_fc1b8b2bd3e755e120334c79', { p0: i + 1 }),
        sceneGoal: scene.title || copy.text('/source_a288d452ea7ca1ce723f29a3'),
        emotionTone,
        readerFeeling,
        characterGrowth: '',
      })
    }
  } else if (sceneCount < beatCount) {
    newBeats.splice(sceneCount)
  }

  newBeats.forEach((beat, idx) => {
    if (idx < detailed.scenes.length) {
      const scene = detailed.scenes[idx]
      beat.label = copy.text('/source_fc1b8b2bd3e755e120334c79', { p0: idx + 1 })
      beat.sceneGoal = scene.title || beat.sceneGoal

      if (scene.pace === 'fast') {
        beat.emotionTone = beat.emotionTone.includes('紧张') || beat.emotionTone.includes('热血') ? beat.emotionTone : copy.text('/source_df4bd567af49b5e475d933d8')
        beat.readerFeeling = copy.text('/source_df4bd567af49b5e475d933d8')
      } else if (scene.pace === 'slow') {
        beat.emotionTone = beat.emotionTone.includes('平静') || beat.emotionTone.includes('悲伤') ? beat.emotionTone : copy.text('/source_1b6b6045743030debccd8ec0')
        beat.readerFeeling = copy.text('/source_82cee9739b2c84a9a3981d72')
      }
    }
  })

  return { ...beatCard, beats: newBeats }
}