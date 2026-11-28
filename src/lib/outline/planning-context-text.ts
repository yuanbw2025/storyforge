import { DETAILED_SCENE_TASK_LABEL_KEYS, translateRegisteredContextSource, type RegisteredContextTranslator } from '../../i18n/registered-context-source'
import { DETAILED_SCENE_TASK_FIELDS, type DetailedOutline, type DetailedScene } from '../types/detailed-outline'
import type { OutlineNode } from '../types/outline'

export function formatChapterOutlineContext(node: Pick<OutlineNode, 'title' | 'summary'>, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  return `${t('chapterOutlineHeading')}\n${node.title}${node.summary ? `\n${node.summary}` : ''}`
}

export function formatAdjacentOutlineContext(previous: Pick<OutlineNode, 'title' | 'summary'> | undefined, next: Pick<OutlineNode, 'title' | 'summary'> | undefined, t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!previous && !next) return ''
  return [t('adjacentOutlineHeading'),
    previous ? t('adjacentPrevious', { title: previous.title, summary: previous.summary || t('outlineSummaryMissing') }) : '',
    next ? t('adjacentNext', { title: next.title, summary: next.summary || t('outlineSummaryMissing') }) : '',
  ].filter(Boolean).join('\n')
}

export function formatVolumeOutlinesContext(volumes: readonly Pick<OutlineNode, 'title' | 'summary'>[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!volumes.length) return ''
  return [t('volumeOutlineHeading'), ...volumes.map((volume, index) => t('volumeOutlineRow', {
    index: String(index + 1), title: volume.title, summary: volume.summary || t('volumeOutlineMissing'),
  }))].join('\n')
}

/** Receives already normalized scenes; field selection/order and original data
 * remain identical to the registered reader. No parsing or writes occur here. */
export function formatDetailedOutlineContext(detail: DetailedOutline, scenes: readonly DetailedScene[], t: RegisteredContextTranslator = translateRegisteredContextSource): string {
  if (!scenes.length) return ''
  const parts = [t('detailHeading')]
  if (detail.openingHook) parts.push(t('detailOpening', { text: detail.openingHook }))
  scenes.forEach((scene, index) => {
    const bits = [scene.summary, scene.conflict ? t('detailConflict', { text: scene.conflict }) : '', scene.location ? t('detailLocation', { text: scene.location }) : ''].filter(Boolean).join(' / ')
    parts.push(t('detailSceneRow', { index: String(index + 1), title: scene.title || '', text: bits }))
    for (const { key, label } of DETAILED_SCENE_TASK_FIELDS) {
      const text = scene[key], labelKey = DETAILED_SCENE_TASK_LABEL_KEYS[key]
      if (typeof text === 'string' && text.trim()) parts.push(t('detailTaskRow', { label: labelKey ? t(labelKey) : label, text }))
    }
    if (typeof scene.notes === 'string' && scene.notes.trim()) parts.push(t('detailAuthorNotes', { text: scene.notes }))
  })
  if (detail.prohibitions?.length) parts.push(t('detailProhibitions', { text: detail.prohibitions.join(t('continuityListSeparator')) }))
  if (detail.endingCliffhanger) parts.push(t('detailEnding', { text: detail.endingCliffhanger }))
  return parts.join('\n')
}
