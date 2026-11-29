import type { LangCode } from './catalog'
import { masterGenerationTranslator } from './master-generation'
import { INSPIRATION_PREPARATION_MODES } from '../lib/inspiration/preparation-contract'
import type { InspirationResultMode } from '../lib/types/inspiration-workspace'
import { parseInspirationDirectionChoiceV1, type InspirationDirectionChoiceV1 } from '../lib/inspiration/direction-choice'

export function formatInspirationGenerationRequestV1(input: {
  mode: InspirationResultMode
  userHint?: string
  locale?: LangCode
  directionChoice?: InspirationDirectionChoiceV1 | null
}): string {
  const preparation = INSPIRATION_PREPARATION_MODES.some(mode => mode === input.mode)
  if (!preparation && input.mode !== 'single' && input.mode !== 'multiworld') throw new Error('I18N_UNSUPPORTED_INSPIRATION_MODE')
  const t = masterGenerationTranslator(input.locale ?? 'zh-CN')
  const choice = input.directionChoice == null ? null : parseInspirationDirectionChoiceV1(input.directionChoice)
  if (input.directionChoice != null && !choice) throw new Error('I18N_INVALID_INSPIRATION_DIRECTION')
  const direction = choice && input.mode === (choice.kind === 'position-open' ? 'position-defined' : 'deepen')
    ? t(choice.kind === 'position-open' ? 'inspirationPositionDirectionRequest' : 'inspirationComparedDirectionRequest', { index: choice.index, title: choice.title }) : ''
  const hint = [input.userHint ?? '', direction].filter(Boolean).join('\n').trim()
  return [t(preparation ? 'inspirationPreparationRequest' : 'inspirationReverseRequest', { mode: input.mode }),
    ...(hint ? [t('inspirationAuthorRequirements', { hint })] : []),
    ...(direction && choice ? [`inspirationDirectionIndex=${choice.index}`] : []),
  ].join('\n')
}
