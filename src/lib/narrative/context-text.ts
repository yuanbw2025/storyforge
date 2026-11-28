import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { parseAuthorStoryStagesV1 } from '../types/story-arc'
import type { StoryArc } from '../types/story-arc'
import type { StoryTimelineEvent } from '../types/story-timeline'
import type { CharacterRelation } from '../types/character-relation'

export function formatStoryTimelineContext(rows: StoryTimelineEvent[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!rows.length) return ''
  return [t('timelineHeading'), ...rows.map(row => t('timelineRow', { id: String(row.id ?? 0), time: row.storyTime ? t('timelineTimePrefix', { time: row.storyTime }) : '', title: row.title, description: row.description ? t('narrativeDescriptionSuffix', { description: row.description }) : '', chapter: row.chapterTitle ?? t('narrativeChapterId', { id: String(row.chapterId ?? '?') }) }))].join('\n')
}
export function formatStoryTimelineTargetContext(row: StoryTimelineEvent, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return [t('timelineTargetHeading'), `#${row.id} ${row.title}`, t('timelineStoryTime', { text: row.storyTime ?? '' }), t('timelineImportance', { value: String(row.importance) }), t('timelineDescription', { text: row.description ?? '' }), t('timelineChapter', { id: String(row.chapterId ?? '?'), title: row.chapterTitle ?? '' }), t('timelineOrder', { value: String(row.order) })].join('\n')
}
export function formatCharacterRelationsContext(rows: CharacterRelation[], names: ReadonlyMap<number, string>, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!rows.length) return ''
  const name = (id: number) => names.get(id) ?? t('relationCharacterId', { id: String(id) })
  return [t('relationsHeading'), ...rows.map(row => t('relationRow', { id: String(row.id ?? 0), from: name(row.fromCharacterId), to: name(row.toCharacterId), label: row.label, description: row.description ? t('relationDescription', { text: row.description }) : '' }))].join('\n')
}
export function formatStoryArcsContext(arcs: StoryArc[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!arcs.length) return ''
  const parts = [t('arcsHeading')]
  for (const arc of arcs) {
    if (typeof arc.name !== 'string' || !['main', 'sub'].includes(arc.type) || (arc.description !== undefined && typeof arc.description !== 'string')) throw new Error(t('arcInvalid'))
    const stages = parseAuthorStoryStagesV1(arc.stages, t)
    parts.push(t('arcRow', { type: t(arc.type === 'main' ? 'arcMain' : 'arcSub'), name: arc.name, description: arc.description ? t('narrativeDescriptionSuffix', { description: arc.description }) : '' }))
    stages.forEach((stage, index) => parts.push(t('arcStageRow', { index: String(index+1), title: stage.title, description: stage.description, events: stage.keyEvents.length ? t('arcStageEvents', { text: stage.keyEvents.join(' → ') }) : '', turning: stage.turningPoint ? t('arcStageTurning', { text: stage.turningPoint }) : '', volumes: stage.startVolume !== undefined || stage.endVolume !== undefined ? t('arcStageVolumes', { start: String(stage.startVolume ?? t('narrativeUnspecified')), end: String(stage.endVolume ?? t('narrativeUnspecified')) }) : '' })))
  }
  return parts.join('\n')
}
export interface PassageDisplayV1 { title?: string; text: string }
export function formatRetrievedPassagesContext(hierarchy: string, passages: PassageDisplayV1[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!passages.length) return hierarchy
  return [hierarchy, t('retrievedHeading'), ...passages.map(row => t('passageRow', { title: row.title ?? t('passagePrevious'), text: row.text }))].filter(Boolean).join('\n\n')
}
export function formatCharacterPassagesContext(subject: string, passages: PassageDisplayV1[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!passages.length) return ''
  return [t('characterPassagesHeading', { subject }), ...passages.map(row => t('passageRow', { title: row.title ?? t('passageBody'), text: row.text }))].join('\n\n')
}
