import type { ChapterStatus } from '../types/outline'
import type { MessageDomainTranslator } from '../../i18n/message-domain'

export function formatCanonWrittenBoundaryV1(input: { title: string; chapterId: string; outlineId: string; status: string; characters: string; hash: string }, t: MessageDomainTranslator) {
  const statusKeys: Record<ChapterStatus, string> = { outline: 'chapterStatusOutline', draft: 'chapterStatusDraft', revised: 'chapterStatusRevised', polished: 'chapterStatusPolished', final: 'chapterStatusFinal' }
  const status = Object.prototype.hasOwnProperty.call(statusKeys, input.status) ? `${t(statusKeys[input.status as ChapterStatus])} (${input.status})` : input.status
  return {
    title: `${input.title} · ${t('boundaryTitle')}`,
    shortSummary: t('boundarySummary', { count: input.characters, id: input.outlineId }),
    fullContent: [t('boundaryHeading'), t('boundaryChapter', { title: input.title }), t('boundaryChapterId', { id: input.chapterId }), t('boundaryOutlineId', { id: input.outlineId }), t('boundaryStatus', { status }), t('boundaryCount', { count: input.characters }), t('boundaryHash', { hash: input.hash }), t('boundaryConstraint')].join('\n'),
  }
}

const CONTINUITY_KEYS: Record<string, string> = { summary: 'continuitySummaryLabel', continuityHandoff: 'continuityHandoffLabel', planReconciliation: 'continuityPlanLabel' }
export function formatCanonContinuityV1(input: { title: string; derived: Array<{ field: string; value: string }>; disabled: string[]; omitted: string[]; tail: string }, t: MessageDomainTranslator) {
  const label = (field: string) => {
    if (!Object.prototype.hasOwnProperty.call(CONTINUITY_KEYS, field)) throw new Error('I18N_CANON_CONTINUITY_FIELD')
    return t(CONTINUITY_KEYS[field])
  }
  // Keep every admitted structured value and author handling field verbatim.
  // A compact human summary would discard source hashes, actions and evidence.
  return {
    title: `${input.title} · ${t('continuityTitle')}`,
    shortSummary: input.tail.slice(-360),
    fullContent: [t('continuityHeading'), t('boundaryChapter', { title: input.title }), ...input.derived.map(row => t('fieldLine', { label: label(row.field), value: row.value })),
      input.disabled.length ? t('continuityDisabled', { labels: input.disabled.map(label).join(t('continuityLabelSeparator')) }) : '',
      input.omitted.length ? t('continuityStale', { labels: input.omitted.map(label).join(t('continuityLabelSeparator')) }) : '',
      t('continuityTail', { text: input.tail })].filter(Boolean).join('\n'),
  }
}

export function formatCanonWorldLinkV1(input: {
  name: string; fromTitle: string; toTitle: string; bidirectional: boolean; type: string; description: string
  from: { entry: string; exit: string; power: string; cargo: string }
  to: { entry: string; exit: string; power: string; cargo: string }
}, t: MessageDomainTranslator) {
  const title = `${input.fromTitle} → ${input.toTitle}`, unset = (value: string) => value || t('unset')
  return {
    title,
    shortSummary: t('linkSummary', { direction: t(input.bidirectional ? 'linkTwoWay' : 'linkOneWay'), description: input.description || input.type }),
    fullContent: [t('linkHeading', { name: input.name.trim() ? input.name : title }), t('linkDirection', { from: input.fromTitle, to: input.toTitle }), t('linkBidirectional', { value: t(input.bidirectional ? 'yes' : 'no') }),
      t('linkType', { value: unset(input.type) }), t('linkDescription', { value: unset(input.description) }), t('linkSourceExit', { value: unset(input.from.exit) }), t('linkTargetEntry', { value: unset(input.to.entry) }), t('linkTargetPower', { value: unset(input.to.power) }), t('linkTargetCargo', { value: unset(input.to.cargo) }),
      ...(input.bidirectional ? [t('linkReverseExit', { value: unset(input.to.exit) }), t('linkReverseEntry', { value: unset(input.from.entry) }), t('linkReversePower', { value: unset(input.from.power) }), t('linkReverseCargo', { value: unset(input.from.cargo) })] : [])].join('\n'),
  }
}
