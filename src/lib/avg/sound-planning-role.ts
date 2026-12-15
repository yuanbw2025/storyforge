import type { LangCode } from '../../i18n/catalog'
import { productProductionText, type ProductProductionKey } from '../../i18n/product-production'
import type { MessageParams } from '../../i18n/types'
import type { AvgSoundPlanV1 } from './sound-plan-contract'

export const AVG_SOUND_AGENT_IDS_V1 = ['avg-sound-director', 'avg-sound-operator'] as const
export function avgSoundPlanOutputExampleV1(locale: LangCode = 'zh-CN'): AvgSoundPlanV1 {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)

  return { schema: 'storyforge.avg.sound-plan', version: 1,
    direction: { goal: pt('avgPlanning29'), dialogueSpace: pt('avgPlanning30'), continuity: pt('avgPlanning31') },
    entries: [{ requirementKey: 'requirement.from-input', designIntent: pt('avgPlanning32'),
      prompt: pt('avgPlanning33'), librarySourceKey: null, acceptanceNotes: [pt('avgPlanning34')] }] }
}
export function avgSoundPlanningMethodV1(locale: LangCode = 'zh-CN'): string {
  const pt = (key: ProductProductionKey, params?: MessageParams) => productProductionText(locale, key, params)

  return pt('avgPlanning35')
    + pt('avgPlanning36')
    + pt('avgPlanning37')
    + pt('avgPlanning38')
    + pt('avgPlanning39')
    + pt('avgPlanning40')
    + pt('avgPlanning41', { p0: JSON.stringify(avgSoundPlanOutputExampleV1(locale), null, 2) })
}
