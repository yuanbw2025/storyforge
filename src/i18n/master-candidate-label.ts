import type { LangCode } from './catalog'
import type { MasterCandidatePayload } from '../lib/agent/orchestrator'
import { masterUITranslator } from './master-ui'
import { storyCoreFieldLabelV1 } from './story-core-presentation'

/** Project only known target identities. Never translate authored values, parse
 * labels as authority, or mutate the saved candidate. Other producers retain
 * their original labels until their own target presentation is migrated. */
export function masterCandidateLabelV1(locale: LangCode, payload: Pick<MasterCandidatePayload, 'skillId' | 'label' | 'storyCoreField'>): string {
  if (payload.skillId === 'world-origin.story-core' && payload.storyCoreField) {
    return storyCoreFieldLabelV1(locale, payload.storyCoreField)
  }
  if (payload.skillId === 'character.create') return masterUITranslator(locale)('characterCandidateLabel')
  if (payload.skillId === 'inspiration.prepare') return masterUITranslator(locale)('inspirationPreparationCandidate')
  if (payload.skillId === 'inspiration.reverse') return masterUITranslator(locale)('inspirationReverseCandidate')
  return payload.label
}
