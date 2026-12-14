import type { ChatPlanFieldV1, ChatPlanRequirementV1 } from '../lib/character-interaction/consultation-plan'
import type { LangCode } from './catalog'
import { characterInteractionText } from './character-interaction'
import { productProductionText } from './product-production'
import { projectCopyTranslator } from './project-copy'

/** Presentation only. The plan and past decisions keep their original field keys and values. */
export function chatConsultationLabels(locale: LangCode) {
  const copy = projectCopyTranslator(locale)
  const fields: Record<ChatPlanFieldV1, string> = {
    playerRole: characterInteractionText(locale, 'chatPage44'),
    openingSituation: copy.text('/source_7928f2cd78f13bcd50f4dd28'),
    experience: characterInteractionText(locale, 'chatPage46'),
    contentBoundaries: productProductionText(locale, 'contentBoundaries455'),
    targetPlayMinutes: copy.text('/source_ecfc08c8b5a3c750a08d7b55'),
    maxTurns: copy.text('/source_49d7334d16a780ac4d529508'),
    replyBudget: copy.text('/source_a2328c87e019e75d021493e8'),
    maxMemoryEntries: copy.text('/source_20c308d6003004e807d5465e'),
    relationshipThreshold: characterInteractionText(locale, 'chatPage58'),
    'narrative.personaName': productProductionText(locale, 'playerName407'),
    'narrative.location': copy.text('/source_fc8afded888a040f5a9ef581'),
    'narrative.timeLabel': copy.text('/source_f598d3fbdc98de16638290cb'),
  }
  const requirements: Record<ChatPlanRequirementV1, string> = {
    world: characterInteractionText(locale, 'chatPage33'),
    playerRole: copy.text('/source_466ce96b567f3dd8a41c8912'),
    openingSituation: copy.text('/source_4aecc02d35a3aa13605818e0'),
    characters: copy.text('/source_a8cae3ef310d2868be371130'),
    sourceReview: copy.text('/source_f9e78e916544e93efb198d51'),
  }
  return { fields, requirements, listSeparator: productProductionText(locale, 'listSeparator'),
    labelSeparator: productProductionText(locale, 'labelSeparator') }
}
