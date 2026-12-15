import type { LangCode } from './catalog'
import type { MessageParams } from './types'
import { getLang } from './index'
import { authorSaveFailureText, authorSaveOriginalDiagnostic, isKnownAuthorSaveFailure } from './author-save'
import { detailUiTranslator, type DetailUiKey } from './detail-ui-source'
import { DETAILED_SCENE_TASK_FIELDS } from '../lib/types/detailed-outline'
import type { ScenePace, EmotionArc } from '../lib/types'
import type { BatchProgress } from '../lib/ai/batch-detail-runner'

export type DetailUiFallbackKey = Extract<DetailUiKey, `error${string}`>
export interface DetailUiFailure { cause: unknown; fallback: DetailUiFallbackKey }
export function detailUiFailureText(locale: LangCode, cause: unknown, fallback: DetailUiFallbackKey = 'errorOperation'): string {
  return isKnownAuthorSaveFailure(cause) ? authorSaveFailureText(locale, cause) : detailUiTranslator(locale)(fallback)
}
export function detailUiText(key: DetailUiKey, params?: MessageParams): () => string {
  const captured = params ? { ...params } : undefined
  return () => detailUiTranslator(getLang())(key, captured)
}
export function detailUiToastFailure(cause: unknown, fallback: DetailUiFallbackKey = 'errorOperation') {
  return { render: () => detailUiFailureText(getLang(), cause, fallback), diagnostic: authorSaveOriginalDiagnostic(cause) }
}
const PACE_KEYS = { slow: 'paceSlow', medium: 'paceMedium', fast: 'paceFast', climax: 'paceClimax' } as const satisfies Record<ScenePace, DetailUiKey>
const EMOTION_KEYS = { rising: 'emotionRising', falling: 'emotionFalling', flat: 'emotionFlat', wave: 'emotionWave', climax: 'emotionClimax' } as const satisfies Record<EmotionArc, DetailUiKey>
export function detailScenePacesPresentation(locale: LangCode) {
  const u = detailUiTranslator(locale)
  return Object.entries(PACE_KEYS).map(([value, key]) => ({ value, label: u(key) }))
}
export function detailEmotionLabel(locale: LangCode, value: string): string {
  return Object.prototype.hasOwnProperty.call(EMOTION_KEYS, value) ? detailUiTranslator(locale)(EMOTION_KEYS[value as EmotionArc]) : value
}
export function detailSceneTaskPresentation(locale: LangCode) {
  const u = detailUiTranslator(locale), source = detailUiTranslator('zh-CN')
  return DETAILED_SCENE_TASK_FIELDS.map(field => {
    const key = ('task_' + field.key) as Extract<DetailUiKey, `task_${string}`>
    if (source(key) !== field.label) throw new Error('I18N_DETAIL_TASK_SOURCE_CHANGED:' + field.key)
    return { ...field, label: u(key) }
  })
}
/** Use producer-owned phase metadata; never infer it from translated text. */
export function detailBatchProgressText(locale: LangCode, progress: BatchProgress): string {
  const u = detailUiTranslator(locale)
  if (progress.stageKind === 'generating') return u('batchGenerating', { title: progress.currentTitle })
  if (progress.stageKind === 'awaiting-confirmation') return u('batchAwaiting', { title: progress.currentTitle })
  if (progress.stageKind === 'complete' && progress.resultCounts) return u('batchFinished', progress.resultCounts)
  return locale === 'zh-CN' ? progress.stage : u('batchWorking')
}
