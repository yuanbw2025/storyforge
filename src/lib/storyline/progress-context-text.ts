import { translateRegisteredContextSource, type RegisteredContextKey, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import type { StorylineProgressStatus } from '../types/storyline-progress'

export const STORY_PROGRESS_STATUS_KEYS: Record<StorylineProgressStatus, RegisteredContextKey> = {
  dormant: 'progressDormant', active: 'progressActive', climax: 'progressClimax',
  resolved: 'progressResolved', abandoned: 'progressAbandoned',
}
export interface StoryProgressPresentationV1 {
  progress: Array<{ name: string; status: StorylineProgressStatus; stage?: string; note: string; entities: string[]; recent?: string }>
  crossings: Array<{ a: string; b: string; chapter?: string; note: string }>
  showCrossings: boolean
}

/** Selection, chapter boundaries and crossing limits belong to the reader. */
export function formatStoryProgressContext(p: StoryProgressPresentationV1, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  const lines = [t('progressStoryHeading')]
  for (const row of p.progress) {
    lines.push(t('progressStoryRow', {
      name: row.name,
      status: Object.prototype.hasOwnProperty.call(STORY_PROGRESS_STATUS_KEYS, row.status) ? t(STORY_PROGRESS_STATUS_KEYS[row.status]) : row.status,
      stage: row.stage !== undefined ? t('progressStageSuffix', { title: row.stage }) : '',
      note: row.note,
      entities: row.entities.length ? t('progressEntitiesSuffix', { names: row.entities.join(t('characterListSeparator')) }) : '',
      recent: row.recent ? t('progressRecentSuffix', { title: row.recent }) : '',
    }))
  }
  if (p.showCrossings) {
    lines.push(t('progressCrossingHeading'))
    for (const row of p.crossings) {
      lines.push(t('progressCrossingRow', {
        a: row.a, b: row.b,
        chapter: row.chapter ? t('progressCrossingChapter', { title: row.chapter }) : '',
        note: row.note,
      }))
    }
  }
  return lines.join('\n')
}
