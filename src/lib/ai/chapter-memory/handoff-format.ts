import { translateRegisteredContextSource, type RegisteredContextTranslator } from '../../../i18n/registered-context-source'
import type { ChapterContinuityHandoff } from '../../types'

/** Shared passive handoff serialization. Only owned labels, separators and
 * quotation marks vary; source values and the Chinese legacy output stay exact. */
export function formatHandoff(handoff: ChapterContinuityHandoff, t: RegisteredContextTranslator = translateRegisteredContextSource): string[] {
  const lines: string[] = []
  const scene = handoff.finalScene
  if (scene.location) lines.push(t('handoffLocation', { text: scene.location }))
  if (scene.storyTime) lines.push(t('handoffTime', { text: scene.storyTime }))
  if (scene.activeCharacters.length) lines.push(t('handoffCharacters', { text: scene.activeCharacters.join(t('characterListSeparator')) }))
  if (scene.lastAction) lines.push(t('handoffLastAction', { text: scene.lastAction }))
  if (handoff.stateChanges.length) lines.push(t('handoffState', { text: handoff.stateChanges.join(t('continuityListSeparator')) }))
  if (handoff.knowledgeChanges.length) lines.push(t('handoffKnowledge', { text: handoff.knowledgeChanges.join(t('continuityListSeparator')) }))
  if (handoff.commitments.length) lines.push(t('handoffCommitments', { text: handoff.commitments.join(t('continuityListSeparator')) }))
  if (handoff.openLoops.length) lines.push(t('handoffOpenLoops', { text: handoff.openLoops.join(t('continuityListSeparator')) }))
  if (handoff.immediateNextIntent) lines.push(t('handoffNextIntent', { text: handoff.immediateNextIntent }))
  if (handoff.evidenceQuotes.length) {
    lines.push(t('handoffEvidence', { text: handoff.evidenceQuotes.map(item => t('handoffQuote', { quote: item.quote })).join(t('continuityListSeparator')) }))
  }
  return lines
}
