import { characterAuthoringTranslator, characterStatusLabel } from './character-authoring-source'
import type { LangCode } from './catalog'
import type { MasterCandidatePayload } from '../lib/agent/orchestrator'
import { masterUITranslator } from './master-ui'
import { storyCoreFieldLabelV1 } from './story-core-presentation'
import { worldFieldLabelV1 } from './world-field-labels'
import { storyArcCandidateLabelV1 } from './story-arc-generation-source'

/** Project only known target identities. Never translate authored values, parse
 * labels as authority, or mutate the saved candidate. Other producers retain
 * their original labels until their own target presentation is migrated. */
export function masterCandidateLabelV1(locale: LangCode, payload: Pick<MasterCandidatePayload, 'skillId' | 'label' | 'storyCoreField' | 'worldviewField' | 'characterSupplementRequest' | 'characterLifecycleRequest' | 'storyArcKind' | 'storyArcMutationRequest'>): string {
  if (['world-origin.worldview-field', 'world-origin.worldview-field.v2'].includes(payload.skillId ?? '') && payload.worldviewField) {
    return worldFieldLabelV1(locale, payload.worldviewField)
  }
  if (payload.skillId === 'world-origin.story-core' && payload.storyCoreField) {
    return storyCoreFieldLabelV1(locale, payload.storyCoreField)
  }
  if (payload.skillId === 'character.supplement') return payload.characterSupplementRequest
    ? characterAuthoringTranslator(locale)('supplementTargetCandidate', { id: String(payload.characterSupplementRequest.characterId) })
    : characterAuthoringTranslator(locale)('supplementCandidate')
  if (payload.skillId === 'character.lifecycle') return payload.characterLifecycleRequest
    ? characterAuthoringTranslator(locale)('lifecycleTargetCandidate', { id: String(payload.characterLifecycleRequest.characterId), status: characterStatusLabel(locale, payload.characterLifecycleRequest.targetStatus) })
    : characterAuthoringTranslator(locale)('lifecycleCandidate')
  if (payload.skillId === 'character.create') return masterUITranslator(locale)('characterCandidateLabel')
  if (payload.skillId === 'inspiration.prepare') return masterUITranslator(locale)('inspirationPreparationCandidate')
  if (payload.skillId === 'inspiration.reverse') return masterUITranslator(locale)('inspirationReverseCandidate')
  if (payload.skillId === 'outline.story-arcs') return storyArcCandidateLabelV1(locale, payload.storyArcKind,
    payload.storyArcMutationRequest?.operation, payload.storyArcMutationRequest?.stageEvents?.kind) ?? payload.label
  return payload.label
}
